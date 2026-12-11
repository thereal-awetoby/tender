import 'server-only';
import {
  ComputeBudgetProgram,
  PublicKey,
  SystemProgram,
  TransactionInstruction,
  TransactionMessage,
  VersionedTransaction,
  type AddressLookupTableAccount,
  type TokenBalance,
  type TransactionError,
  type VersionedTransactionResponse,
} from '@solana/web3.js';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import { APP_URL, SLIPPAGE_BPS, SOL_MINT, USDC_DECIMALS, USDC_MINT } from './config';
import { formatTokenDisplay } from './format';
import { jupiterBuild, JupiterError, toInstruction, toLookupTables } from './jupiter';
import { connection } from './solana';
import type { InvoiceRow, QuoteRow } from './types';

const MEMO_PROGRAM_ID = new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr');
const MAX_COMPUTE_UNITS = 1_400_000;
const DEFAULT_CU_PRICE = 100_000; // micro-lamports; about 0.00002 SOL at 200k units
const MAX_TX_BYTES = 1232;

/** Solana Pay transaction request link. Wallets POST the payer's address to it. */
export function payLink(quoteId: string): string {
  return `solana:${APP_URL}/api/build-payment-tx/${quoteId}`;
}

export class PaymentBuildError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

function withReference(ix: TransactionInstruction, reference: PublicKey): TransactionInstruction {
  ix.keys.push({ pubkey: reference, isSigner: false, isWritable: false });
  return ix;
}

function explainSimulationError(err: TransactionError, logs: string[], symbol: string): string {
  const text = `${JSON.stringify(err)} ${logs.join(' ')}`.toLowerCase();
  if (text.includes('accountnotfound')) return 'This wallet has no SOL to pay network fees.';
  if (text.includes('insufficientfundsforrent')) {
    return 'Your wallet needs a little more SOL (about 0.002) to open a token account for this payment.';
  }
  if (text.includes('insufficient lamports') || text.includes('insufficientfundsforfee')) {
    return 'Your wallet does not have enough SOL for this payment and network fees.';
  }
  if (text.includes('insufficient funds')) return `Your wallet does not have enough ${symbol} for this payment.`;
  if (text.includes('0x1771') || text.includes('slippage')) {
    return 'The price moved during the swap. Get a new price and try again.';
  }
  return 'This payment would fail in your wallet. Check your balance and try again.';
}

interface Plan {
  budget: TransactionInstruction[];
  core: TransactionInstruction[];
  lookupTables: AddressLookupTableAccount[];
}

async function swapPlan(quote: QuoteRow, invoice: InvoiceRow, payer: PublicKey, maxAccounts: number): Promise<Plan> {
  const recipient = new PublicKey(invoice.recipient);
  const reference = new PublicKey(quote.reference);
  const usdc = new PublicKey(USDC_MINT);
  const receiveRaw = BigInt(quote.receive_raw);

  let build;
  try {
    build = await jupiterBuild({
      inputMint: quote.mint,
      outputMint: USDC_MINT,
      amount: BigInt(quote.amount_raw),
      taker: payer.toBase58(),
      slippageBps: SLIPPAGE_BPS,
      maxAccounts,
    });
  } catch (e) {
    if (e instanceof JupiterError && e.status < 500) {
      throw new PaymentBuildError(409, `Jupiter can't route ${quote.symbol} to USDC right now. Pick another token.`);
    }
    throw new PaymentBuildError(502, 'Could not reach Jupiter for a swap route. Try again in a moment.');
  }

  // The swap's worst case must still cover the invoice, or the transfer below would fail.
  if (BigInt(build.otherAmountThreshold) < receiveRaw) {
    throw new PaymentBuildError(409, 'The price moved more than the lock allows. Get a new price and try again.');
  }

  // Swap output lands in the payer's USDC account; exactly the invoice value moves on to the freelancer.
  // Any surplus stays with the payer as USDC.
  const payerUsdc = getAssociatedTokenAddressSync(usdc, payer, true);
  const recipientUsdc = getAssociatedTokenAddressSync(usdc, recipient, true);

  // Jupiter sends the compute unit price only; we set the limit ourselves after simulating.
  const budget = (build.computeBudgetInstructions ?? []).map(toInstruction).filter((ix) => ix.data[0] !== 2);
  if (budget.length === 0) budget.push(ComputeBudgetProgram.setComputeUnitPrice({ microLamports: DEFAULT_CU_PRICE }));

  return {
    budget,
    core: [
      ...build.setupInstructions.map(toInstruction),
      toInstruction(build.swapInstruction),
      ...(build.cleanupInstruction ? [toInstruction(build.cleanupInstruction)] : []),
      ...(build.otherInstructions ?? []).map(toInstruction),
      createAssociatedTokenAccountIdempotentInstruction(payer, recipientUsdc, recipient, usdc),
      withReference(
        createTransferCheckedInstruction(payerUsdc, usdc, recipientUsdc, payer, receiveRaw, USDC_DECIMALS),
        reference,
      ),
    ],
    lookupTables: toLookupTables(build.addressesByLookupTableAddress),
  };
}

function directPlan(quote: QuoteRow, invoice: InvoiceRow, payer: PublicKey): Plan {
  const recipient = new PublicKey(invoice.recipient);
  const reference = new PublicKey(quote.reference);
  const amount = BigInt(quote.amount_raw);
  const memo = new TransactionInstruction({
    programId: MEMO_PROGRAM_ID,
    keys: [],
    data: Buffer.from(`Tender invoice ${invoice.id}`, 'utf8'),
  });
  const budget = [ComputeBudgetProgram.setComputeUnitPrice({ microLamports: DEFAULT_CU_PRICE })];

  if (quote.mint === SOL_MINT) {
    const transfer = SystemProgram.transfer({ fromPubkey: payer, toPubkey: recipient, lamports: amount });
    return { budget, core: [withReference(transfer, reference), memo], lookupTables: [] };
  }

  const mint = new PublicKey(quote.mint);
  const programId = new PublicKey(quote.token_program);
  const payerAta = getAssociatedTokenAddressSync(mint, payer, true, programId);
  const recipientAta = getAssociatedTokenAddressSync(mint, recipient, true, programId);
  return {
    budget,
    core: [
      createAssociatedTokenAccountIdempotentInstruction(payer, recipientAta, recipient, mint, programId),
      withReference(
        createTransferCheckedInstruction(payerAta, mint, recipientAta, payer, amount, quote.decimals, [], programId),
        reference,
      ),
      memo,
    ],
    lookupTables: [],
  };
}

/**
 * Builds the unsigned payment transaction for a locked quote. The same transaction backs
 * the QR code, the "open in wallet" link and the in-page pay button.
 */
export async function buildPaymentTransaction(
  quote: QuoteRow,
  invoice: InvoiceRow,
  payer: PublicKey,
): Promise<{ transaction: string; message: string }> {
  const isSwap = quote.auto_convert && quote.mint !== quote.receive_mint;
  const { blockhash } = await connection().getLatestBlockhash('confirmed');

  const compile = (plan: Plan, units: number) =>
    new VersionedTransaction(
      new TransactionMessage({
        payerKey: payer,
        recentBlockhash: blockhash,
        instructions: [ComputeBudgetProgram.setComputeUnitLimit({ units }), ...plan.budget, ...plan.core],
      }).compileToV0Message(plan.lookupTables),
    );

  // Swap routes can be too big once our transfer is added; retry with a tighter account budget.
  let plan: Plan | null = null;
  let tx: VersionedTransaction | null = null;
  for (const maxAccounts of isSwap ? [32, 20] : [0]) {
    plan = isSwap ? await swapPlan(quote, invoice, payer, maxAccounts) : directPlan(quote, invoice, payer);
    try {
      tx = compile(plan, MAX_COMPUTE_UNITS);
      if (tx.serialize().length <= MAX_TX_BYTES) break;
    } catch {
      // too large to serialize
    }
    tx = null;
  }
  if (!plan || !tx) throw new PaymentBuildError(422, 'This swap route is too large for one transaction. Try another token.');

  // Simulate to size compute units and to catch problems (low balance, stale price) before the wallet does.
  let units: number | null = null;
  try {
    const sim = await connection().simulateTransaction(tx, {
      sigVerify: false,
      replaceRecentBlockhash: true,
      commitment: 'confirmed',
    });
    if (sim.value.err) {
      throw new PaymentBuildError(400, explainSimulationError(sim.value.err, sim.value.logs ?? [], quote.symbol));
    }
    units = sim.value.unitsConsumed ?? null;
  } catch (e) {
    if (e instanceof PaymentBuildError) throw e;
    // RPC hiccup: fall back to a fixed limit rather than blocking the payment.
  }
  const limit = units
    ? Math.min(MAX_COMPUTE_UNITS, Math.ceil(units * 1.2) + 5_000)
    : isSwap
      ? 600_000
      : 200_000;
  const final = compile(plan, limit);

  const amount = `${formatTokenDisplay(quote.amount_raw, quote.decimals, quote.symbol)} ${quote.symbol}`;
  const message = isSwap
    ? `Tender invoice ${invoice.id}: ${amount}, converted to USDC for ${invoice.freelancer_name}`
    : `Tender invoice ${invoice.id}: ${amount} to ${invoice.freelancer_name}`;

  return { transaction: Buffer.from(final.serialize()).toString('base64'), message };
}

// ---------- Verification ----------

function receivedEnough(tx: VersionedTransactionResponse, quote: QuoteRow, recipient: string): boolean {
  const meta = tx.meta;
  if (!meta || meta.err) return false;
  const need = BigInt(quote.receive_raw);

  if (quote.receive_mint === SOL_MINT) {
    const keys = [
      ...tx.transaction.message.staticAccountKeys,
      ...(meta.loadedAddresses?.writable ?? []),
      ...(meta.loadedAddresses?.readonly ?? []),
    ];
    const i = keys.findIndex((k) => k.toBase58() === recipient);
    if (i < 0) return false;
    return BigInt(meta.postBalances[i]) - BigInt(meta.preBalances[i]) >= need;
  }

  const total = (list: TokenBalance[] | null | undefined) =>
    (list ?? [])
      .filter((b) => b.owner === recipient && b.mint === quote.receive_mint)
      .reduce((sum, b) => sum + BigInt(b.uiTokenAmount.amount), BigInt(0));
  return total(meta.postTokenBalances) - total(meta.preTokenBalances) >= need;
}

/**
 * Looks for a confirmed transaction carrying this quote's reference key that paid the
 * freelancer at least the locked amount. Returns its signature.
 */
export async function findPayment(quote: QuoteRow, recipient: string): Promise<string | null> {
  const conn = connection();
  const signatures = await conn.getSignaturesForAddress(new PublicKey(quote.reference), { limit: 10 }, 'confirmed');
  for (const s of signatures) {
    if (s.err) continue;
    const tx = await conn.getTransaction(s.signature, {
      commitment: 'confirmed',
      maxSupportedTransactionVersion: 0,
    });
    if (tx && receivedEnough(tx, quote, recipient)) return s.signature;
  }
  return null;
}
