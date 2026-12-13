import 'server-only';
import { createHmac, createPublicKey, randomBytes, timingSafeEqual, verify } from 'crypto';
import { cookies, headers } from 'next/headers';
import { PublicKey } from '@solana/web3.js';
import { APP_URL } from './config';

/**
 * Sign in with Solana, without a database table: the server seals a challenge, the wallet signs a
 * readable message, the server checks the Ed25519 signature and sets a sealed, httpOnly cookie.
 */

export const SESSION_COOKIE = 'tender_session';
export const SESSION_MAX_AGE = 30 * 24 * 60 * 60;
const CHALLENGE_TTL_MS = 10 * 60 * 1000;

function secret(): Buffer {
  const own = process.env.SESSION_SECRET;
  if (own && own.length >= 32) return Buffer.from(own, 'utf8');
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error('Set SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY');
  return createHmac('sha256', base).update('tender-session-v1').digest();
}

function mac(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url');
}

function seal(data: object): string {
  const payload = Buffer.from(JSON.stringify(data), 'utf8').toString('base64url');
  return `${payload}.${mac(payload)}`;
}

function unseal<T>(token: string | null | undefined): T | null {
  if (!token) return null;
  const [payload, tag] = token.split('.');
  if (!payload || !tag) return null;
  const expected = Buffer.from(mac(payload));
  const given = Buffer.from(tag);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as T;
  } catch {
    return null;
  }
}

export function signInMessage(wallet: string, nonce: string, issuedAt: string): string {
  const host = new URL(APP_URL).host;
  return [
    `${host} wants you to sign in with your Solana account:`,
    wallet,
    '',
    'Sign in to Tender to see your invoices. This is free and does not send a transaction.',
    '',
    `URI: ${APP_URL}`,
    'Version: 1',
    'Chain ID: mainnet',
    `Nonce: ${nonce}`,
    `Issued At: ${issuedAt}`,
  ].join('\n');
}

export function createChallenge(wallet: string): { message: string; token: string } {
  // Letters and digits only: the sign-in format allows nothing else in a nonce.
  const nonce = randomBytes(16).toString('hex');
  const issuedAt = new Date().toISOString();
  return { message: signInMessage(wallet, nonce, issuedAt), token: seal({ w: wallet, n: nonce, t: issuedAt }) };
}

/** Returns the wallet if the signature over the sealed challenge is valid and fresh. */
export function verifyChallenge(token: unknown, signatureBase64: unknown): string | null {
  if (typeof token !== 'string' || typeof signatureBase64 !== 'string') return null;
  const c = unseal<{ w: string; n: string; t: string }>(token);
  if (!c || typeof c.w !== 'string' || typeof c.t !== 'string') return null;
  const age = Date.now() - Date.parse(c.t);
  if (!(age >= 0 && age <= CHALLENGE_TTL_MS)) return null;
  let pub: PublicKey;
  try {
    pub = new PublicKey(c.w);
  } catch {
    return null;
  }
  const signature = Buffer.from(signatureBase64, 'base64');
  if (signature.length !== 64) return null;
  const key = createPublicKey({
    key: { kty: 'OKP', crv: 'Ed25519', x: Buffer.from(pub.toBytes()).toString('base64url') },
    format: 'jwk',
  });
  return verify(null, Buffer.from(signInMessage(c.w, c.n, c.t), 'utf8'), key, signature) ? c.w : null;
}

export function sessionToken(wallet: string): string {
  return seal({ w: wallet, e: Date.now() + SESSION_MAX_AGE * 1000 });
}

/**
 * The signed-in wallet, or null. The website sends the session as a cookie; the Android app sends
 * the same sealed token as `Authorization: Bearer <token>`.
 */
export function getSessionWallet(): string | null {
  const bearer = /^Bearer\s+(\S+)$/i.exec(headers().get('authorization') ?? '')?.[1];
  const s = unseal<{ w: string; e: number }>(bearer ?? cookies().get(SESSION_COOKIE)?.value);
  if (!s || typeof s.w !== 'string' || typeof s.e !== 'number' || s.e < Date.now()) return null;
  return s.w;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: APP_URL.startsWith('https://'),
  path: '/',
  maxAge: SESSION_MAX_AGE,
};
