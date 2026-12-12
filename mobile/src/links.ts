import { API_URL } from './config'

export type ScanTarget =
  | { kind: 'invoice'; id: string }
  | { kind: 'solana-pay'; link: string }
  | { kind: 'transfer' }
  | { kind: 'web'; url: string }
  | { kind: 'unknown' }

const INVOICE_ID = /^[1-9A-HJ-NP-Za-km-z]{6,20}$/
const API_HOST = hostOf(API_URL)
// The site can live under a path, like https://example.com/tender; its pages sit below that.
const API_BASE = pathOf(API_URL).replace(/\/+$/, '')

function hostOf(url: string): string | null {
  const m = /^https?:\/\/([^/?#]+)/i.exec(url)
  return m ? m[1].toLowerCase() : null
}

function pathOf(url: string): string {
  const m = /^[a-z][a-z0-9+.-]*:\/\/[^/?#]*([^?#]*)/i.exec(url)
  return m ? m[1] : ''
}

/**
 * What a scanned QR code or an opened link points at:
 * - a Tender invoice (https://<tender host>/pay/<id> or tender://pay/<id>)
 * - a Solana Pay transaction request (solana:https://...), paid through the wallet
 * - a Solana Pay transfer request (solana:<address>?amount=...), which belongs in a wallet app
 * - another page on the Tender site (a Pay Me page), opened in the browser
 */
export function parseScan(raw: string): ScanTarget {
  const text = raw.trim()

  const tender = /^tender:\/\/pay\/([^/?#]+)/i.exec(text)
  if (tender && INVOICE_ID.test(tender[1])) return { kind: 'invoice', id: tender[1] }

  if (/^solana:/i.test(text)) {
    let rest = text.slice('solana:'.length)
    if (/^https%3A/i.test(rest)) {
      try {
        rest = decodeURIComponent(rest)
      } catch {
        return { kind: 'unknown' }
      }
    }
    if (/^https:\/\//i.test(rest)) {
      const pay = invoiceFromUrl(rest)
      return pay ?? { kind: 'solana-pay', link: rest }
    }
    return /^[1-9A-HJ-NP-Za-km-z]{32,44}([?].*)?$/.test(rest) ? { kind: 'transfer' } : { kind: 'unknown' }
  }

  if (/^https:\/\//i.test(text)) {
    const pay = invoiceFromUrl(text)
    if (pay) return pay
    if (API_HOST && hostOf(text) === API_HOST) return { kind: 'web', url: text }
  }

  return { kind: 'unknown' }
}

function invoiceFromUrl(url: string): ScanTarget | null {
  if (!API_HOST || hostOf(url) !== API_HOST) return null
  let path = pathOf(url)
  if (API_BASE && path.startsWith(`${API_BASE}/`)) path = path.slice(API_BASE.length)
  const m = /^\/pay\/([^/]+)\/?$/.exec(path)
  return m && INVOICE_ID.test(m[1]) ? { kind: 'invoice', id: m[1] } : null
}

/** In-app route for a notification's link, e.g. tender://invoice/AbC123 -> /invoice/AbC123. */
export function routeFromUrl(url: string): string | null {
  const m = /^tender:\/\/(invoice|pay)\/([1-9A-HJ-NP-Za-km-z]{6,20})$/.exec(url.trim())
  return m ? `/${m[1]}/${m[2]}` : null
}
