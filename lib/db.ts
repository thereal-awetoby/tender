import 'server-only';
import { randomBytes } from 'crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { CURATED_TOKENS, USDC_MINT } from './config';
import type {
  HistoryItem,
  InvoiceRow,
  PaidDetails,
  ProfileRow,
  PublicInvoice,
  PublicProfile,
  PublicTemplate,
  QuoteRow,
  TemplateRow,
} from './types';

let client: SupabaseClient | null = null;

/** Service-role client. Tables have RLS on with no policies, so only the server can read or write. */
function db(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) throw new Error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY');
    client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      // Never let Next.js cache invoice reads.
      global: { fetch: (input: RequestInfo | URL, init?: RequestInit) => fetch(input, { ...init, cache: 'no-store' }) },
    });
  }
  return client;
}

const ID_ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

export function newInvoiceId(length = 10): string {
  let id = '';
  for (const b of randomBytes(length)) id += ID_ALPHABET[b % ID_ALPHABET.length];
  return id;
}

const INVOICE_ID = /^[1-9A-HJ-NP-Za-km-z]{6,20}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function insertInvoice(
  row: Omit<InvoiceRow, 'status' | 'paid_at' | 'paid_signature' | 'paid_quote_id' | 'viewed_at' | 'created_at'>,
): Promise<InvoiceRow> {
  const { data, error } = await db().from('invoices').insert(row).select().single();
  if (error) throw new Error(`Could not save invoice: ${error.message}`);
  return data as InvoiceRow;
}

export async function getInvoice(id: string): Promise<InvoiceRow | null> {
  if (!INVOICE_ID.test(id)) return null;
  const { data, error } = await db().from('invoices').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Could not load invoice: ${error.message}`);
  return (data as InvoiceRow | null) ?? null;
}

export async function insertQuote(row: Omit<QuoteRow, 'id' | 'status' | 'signature' | 'created_at'>): Promise<QuoteRow> {
  const { data, error } = await db().from('payment_quotes').insert(row).select().single();
  if (error) throw new Error(`Could not save quote: ${error.message}`);
  return data as QuoteRow;
}

export async function getQuote(id: string): Promise<QuoteRow | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await db().from('payment_quotes').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Could not load quote: ${error.message}`);
  return (data as QuoteRow | null) ?? null;
}

/** Quotes that could still have a payment landing on-chain (newest first). */
export async function getRecentQuotes(invoiceId: string, sinceIso: string, limit = 5): Promise<QuoteRow[]> {
  const { data, error } = await db()
    .from('payment_quotes')
    .select('*')
    .eq('invoice_id', invoiceId)
    .eq('status', 'open')
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load quotes: ${error.message}`);
  return (data as QuoteRow[]) ?? [];
}

/** Mint and symbol of every price lock that was paid, across all invoices. */
export async function listPaidQuoteTokens(limit = 5000): Promise<{ mint: string; symbol: string }[]> {
  const { data, error } = await db().from('payment_quotes').select('mint, symbol').eq('status', 'paid').limit(limit);
  if (error) throw new Error(`Could not load paid tokens: ${error.message}`);
  return (data as { mint: string; symbol: string }[]) ?? [];
}

/** The locked dollar value, in micros, of every paid invoice. */
export async function listPaidInvoiceValues(limit = 10000): Promise<string[]> {
  const { data, error } = await db().from('invoices').select('usd_micros').eq('status', 'paid').limit(limit);
  if (error) throw new Error(`Could not load paid invoices: ${error.message}`);
  return ((data as { usd_micros: number | string }[]) ?? []).map((r) => String(r.usd_micros));
}

/** Every price lock asked for on an invoice, newest first. */
export async function listQuotesFor(invoiceId: string, limit = 30): Promise<QuoteRow[]> {
  const { data, error } = await db()
    .from('payment_quotes')
    .select('*')
    .eq('invoice_id', invoiceId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load quotes: ${error.message}`);
  return (data as QuoteRow[]) ?? [];
}

/**
 * Marks the invoice paid once. Returns false if it was already paid. A cancelled invoice can
 * still become paid: a transaction signed before the cancel can land after it.
 */
export async function markPaid(invoiceId: string, quoteId: string, signature: string): Promise<boolean> {
  const at = new Date().toISOString();
  const { data, error } = await db()
    .from('invoices')
    .update({ status: 'paid', paid_at: at, paid_signature: signature, paid_quote_id: quoteId })
    .eq('id', invoiceId)
    .in('status', ['pending', 'cancelled'])
    .select('id');
  if (error) throw new Error(`Could not mark invoice paid: ${error.message}`);
  await db().from('payment_quotes').update({ status: 'paid', signature }).eq('id', quoteId);
  return (data ?? []).length > 0;
}

/** Of these invoices of this recipient: which are paid now, and which have been opened by the client. */
export async function getUpdates(recipient: string, ids: string[]): Promise<{ paid: string[]; opened: string[] }> {
  const clean = ids.filter((id) => INVOICE_ID.test(id)).slice(0, 200);
  if (clean.length === 0) return { paid: [], opened: [] };
  const { data, error } = await db()
    .from('invoices')
    .select('id, status, viewed_at')
    .eq('recipient', recipient)
    .in('id', clean);
  if (error) throw new Error(`Could not load invoice statuses: ${error.message}`);
  const rows = (data as Pick<InvoiceRow, 'id' | 'status' | 'viewed_at'>[]) ?? [];
  return {
    paid: rows.filter((r) => r.status === 'paid').map((r) => r.id),
    opened: rows.filter((r) => !!r.viewed_at).map((r) => r.id),
  };
}

/** Records the first time the client opened the payment page. */
export async function markViewed(invoiceId: string): Promise<void> {
  const { error } = await db()
    .from('invoices')
    .update({ viewed_at: new Date().toISOString() })
    .eq('id', invoiceId)
    .is('viewed_at', null);
  if (error) throw new Error(`Could not record the view: ${error.message}`);
}

/** Cancels a pending invoice of this recipient. Returns false if it was no longer pending. */
export async function cancelInvoice(invoiceId: string, recipient: string): Promise<boolean> {
  const { data, error } = await db()
    .from('invoices')
    .update({ status: 'cancelled' })
    .eq('id', invoiceId)
    .eq('recipient', recipient)
    .eq('status', 'pending')
    .select('id');
  if (error) throw new Error(`Could not cancel the invoice: ${error.message}`);
  return (data ?? []).length > 0;
}

export function toPublicInvoice(row: InvoiceRow): PublicInvoice {
  return {
    id: row.id,
    recipient: row.recipient,
    freelancerName: row.freelancer_name,
    clientName: row.client_name,
    description: row.description,
    currency: row.fiat_currency,
    fiatAmount: String(row.fiat_amount),
    fxRate: String(row.fx_rate),
    usdMicros: String(row.usd_micros),
    lockedAt: row.locked_at,
    autoConvert: row.auto_convert,
    status: row.status,
    dueDate: row.due_date ?? null,
  };
}

export async function getPaidDetails(row: InvoiceRow): Promise<PaidDetails | null> {
  if (row.status !== 'paid' || !row.paid_quote_id || !row.paid_signature) return null;
  const quote = await getQuote(row.paid_quote_id);
  if (!quote) return null;
  const receivedSymbol =
    quote.receive_mint === USDC_MINT
      ? 'USDC'
      : quote.receive_mint === quote.mint
        ? quote.symbol
        : (CURATED_TOKENS.find((t) => t.mint === quote.receive_mint)?.symbol ?? 'tokens');
  return {
    at: row.paid_at ?? row.created_at,
    signature: row.paid_signature,
    paidSymbol: quote.symbol,
    paidRaw: quote.amount_raw,
    paidDecimals: quote.decimals,
    receivedRaw: quote.receive_raw,
    receivedDecimals: quote.receive_decimals,
    receivedSymbol,
    converted: quote.receive_mint !== quote.mint,
  };
}

// ---------- freelancer data ----------

export async function listInvoices(recipient: string, limit = 500): Promise<InvoiceRow[]> {
  const { data, error } = await db()
    .from('invoices')
    .select('*')
    .eq('recipient', recipient)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load invoices: ${error.message}`);
  return (data as InvoiceRow[]) ?? [];
}

export function toHistoryItem(row: InvoiceRow): HistoryItem {
  return {
    id: row.id,
    freelancerName: row.freelancer_name,
    createdAt: row.created_at,
    status: row.status,
    clientName: row.client_name,
    description: row.description,
    currency: row.fiat_currency,
    fiatAmount: String(row.fiat_amount),
    usdMicros: String(row.usd_micros),
    autoConvert: row.auto_convert,
    paidAt: row.paid_at,
    dueDate: row.due_date ?? null,
    viewedAt: row.viewed_at ?? null,
  };
}

export async function getQuotesByIds(ids: string[]): Promise<Map<string, QuoteRow>> {
  const clean = ids.filter((id) => UUID.test(id));
  const out = new Map<string, QuoteRow>();
  for (let i = 0; i < clean.length; i += 100) {
    const { data, error } = await db().from('payment_quotes').select('*').in('id', clean.slice(i, i + 100));
    if (error) throw new Error(`Could not load quotes: ${error.message}`);
    for (const q of (data as QuoteRow[]) ?? []) out.set(q.id, q);
  }
  return out;
}

/** Open quotes from the last day for a set of pending invoices, newest first. */
export async function getOpenQuotesFor(invoiceIds: string[], sinceIso: string): Promise<QuoteRow[]> {
  if (invoiceIds.length === 0) return [];
  const { data, error } = await db()
    .from('payment_quotes')
    .select('*')
    .in('invoice_id', invoiceIds.slice(0, 100))
    .eq('status', 'open')
    .gte('created_at', sinceIso)
    .order('created_at', { ascending: false })
    .limit(60);
  if (error) throw new Error(`Could not load quotes: ${error.message}`);
  return (data as QuoteRow[]) ?? [];
}

export const USERNAME = /^[a-z0-9](?:[a-z0-9-]{1,28})[a-z0-9]$/;

export async function getProfileByWallet(wallet: string): Promise<ProfileRow | null> {
  const { data, error } = await db().from('profiles').select('*').eq('wallet', wallet).maybeSingle();
  if (error) throw new Error(`Could not load profile: ${error.message}`);
  return (data as ProfileRow | null) ?? null;
}

export async function getProfileByUsername(username: string): Promise<ProfileRow | null> {
  const name = username.toLowerCase();
  if (!USERNAME.test(name)) return null;
  const { data, error } = await db().from('profiles').select('*').eq('username', name).maybeSingle();
  if (error) throw new Error(`Could not load profile: ${error.message}`);
  return (data as ProfileRow | null) ?? null;
}

export class UsernameTakenError extends Error {}

export async function upsertProfile(row: Omit<ProfileRow, 'created_at' | 'updated_at'>): Promise<ProfileRow> {
  const { data, error } = await db()
    .from('profiles')
    .upsert({ ...row, updated_at: new Date().toISOString() }, { onConflict: 'wallet' })
    .select()
    .single();
  if (error) {
    if (error.code === '23505') throw new UsernameTakenError('That username is taken.');
    throw new Error(`Could not save profile: ${error.message}`);
  }
  return data as ProfileRow;
}

export function toPublicProfile(row: ProfileRow): PublicProfile {
  return {
    wallet: row.wallet,
    username: row.username,
    displayName: row.display_name,
    bio: row.bio,
    defaultCurrency: row.default_currency,
    autoConvert: row.auto_convert,
  };
}

export async function listTemplates(owner: string): Promise<TemplateRow[]> {
  const { data, error } = await db()
    .from('templates')
    .select('*')
    .eq('owner', owner)
    .order('created_at', { ascending: false })
    .limit(50);
  if (error) throw new Error(`Could not load templates: ${error.message}`);
  return (data as TemplateRow[]) ?? [];
}

export async function getTemplate(id: string): Promise<TemplateRow | null> {
  if (!UUID.test(id)) return null;
  const { data, error } = await db().from('templates').select('*').eq('id', id).maybeSingle();
  if (error) throw new Error(`Could not load template: ${error.message}`);
  return (data as TemplateRow | null) ?? null;
}

export async function insertTemplate(row: Omit<TemplateRow, 'id' | 'created_at'>): Promise<TemplateRow> {
  const { data, error } = await db().from('templates').insert(row).select().single();
  if (error) throw new Error(`Could not save template: ${error.message}`);
  return data as TemplateRow;
}

export async function deleteTemplate(id: string, owner: string): Promise<boolean> {
  if (!UUID.test(id)) return false;
  const { data, error } = await db().from('templates').delete().eq('id', id).eq('owner', owner).select('id');
  if (error) throw new Error(`Could not delete template: ${error.message}`);
  return (data ?? []).length > 0;
}

export function toPublicTemplate(row: TemplateRow): PublicTemplate {
  return {
    id: row.id,
    description: row.description,
    currency: row.fiat_currency,
    fiatAmount: String(row.fiat_amount),
    autoConvert: row.auto_convert,
  };
}

// ---------- push tokens (Android app) ----------

/** Saves an Expo push token for a wallet. A phone that switches wallets moves its token over. */
export async function savePushToken(token: string, wallet: string): Promise<void> {
  const { error } = await db().from('push_tokens').upsert({ token, wallet }, { onConflict: 'token' });
  if (error) throw new Error(`Could not save push token: ${error.message}`);
}

/** Removes push tokens. With a wallet, only that wallet's tokens are removed. */
export async function deletePushTokens(tokens: string[], wallet?: string): Promise<void> {
  if (tokens.length === 0) return;
  const query = db().from('push_tokens').delete().in('token', tokens);
  const { error } = wallet ? await query.eq('wallet', wallet) : await query;
  if (error) throw new Error(`Could not delete push tokens: ${error.message}`);
}

export async function listPushTokens(wallet: string): Promise<string[]> {
  const { data, error } = await db().from('push_tokens').select('token').eq('wallet', wallet).limit(20);
  if (error) throw new Error(`Could not load push tokens: ${error.message}`);
  return ((data ?? []) as { token: string }[]).map((row) => row.token);
}
