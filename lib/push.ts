import 'server-only';
import { deletePushTokens, listPushTokens } from './db';
import { formatFiat } from './format';
import type { InvoiceRow } from './types';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

/** Expo push tokens look like ExponentPushToken[xxxx] (older) or ExpoPushToken[xxxx]. */
export const PUSH_TOKEN = /^Expo(nent)?PushToken\[[A-Za-z0-9_-]{8,}\]$/;

interface PushTicket {
  status?: 'ok' | 'error';
  details?: { error?: string };
}

/**
 * Tells the freelancer's phones that an invoice was paid, through Expo's push service. Never
 * throws and gives up after a few seconds: the payment is already recorded either way.
 */
export async function notifyPaid(invoice: InvoiceRow): Promise<void> {
  try {
    const tokens = await listPushTokens(invoice.recipient);
    if (tokens.length === 0) return;

    const from = invoice.client_name ? ` from ${invoice.client_name}` : '';
    const messages = tokens.map((to) => ({
      to,
      title: 'Payment received',
      body: `${formatFiat(invoice.fiat_amount, invoice.fiat_currency)}${from} · ${invoice.description}`,
      data: { url: `tender://invoice/${invoice.id}` },
      channelId: 'payments',
      priority: 'high',
      sound: 'default',
    }));

    const res = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(messages),
      cache: 'no-store',
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return;

    // Tokens of uninstalled apps come back as DeviceNotRegistered; stop sending to them.
    const json = (await res.json().catch(() => null)) as { data?: PushTicket[] } | null;
    const gone = (json?.data ?? []).flatMap((ticket, i) =>
      ticket?.details?.error === 'DeviceNotRegistered' && tokens[i] ? [tokens[i]] : [],
    );
    if (gone.length > 0) await deletePushTokens(gone);
  } catch (e) {
    console.error('Push notification failed', e);
  }
}
