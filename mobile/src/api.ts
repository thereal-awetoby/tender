import { API_URL } from './config'
import type { FiatRates } from './rates'
import type { HistoryItem, HoldingsResult, InvoiceResponse, QuoteResult, SearchToken, StatusResult, TokenOption } from './types'

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message)
  }
}

let bearer: string | null = null

/** The session token from signing in. Sent as a bearer token; the app never relies on cookies. */
export function setBearer(token: string | null) {
  bearer = token
}

export async function api<T>(path: string, init: { method?: string; body?: unknown; signal?: AbortSignal } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (init.body !== undefined) headers['Content-Type'] = 'application/json'
  if (bearer) headers.Authorization = `Bearer ${bearer}`

  let res: Response
  try {
    res = await fetch(`${API_URL}${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers,
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      credentials: 'omit',
      signal: init.signal,
    })
  } catch {
    throw new ApiError(0, 'No connection. Check your internet and try again.')
  }

  const json = (await res.json().catch(() => null)) as { error?: unknown } | null
  if (!res.ok) {
    const message = json && typeof json.error === 'string' && json.error ? json.error : `Request failed (${res.status}).`
    throw new ApiError(res.status, message)
  }
  return json as T
}

export const getInvoice = (id: string) => api<InvoiceResponse>(`/api/invoices/${encodeURIComponent(id)}`)

export const getStatus = (id: string) => api<StatusResult>(`/api/invoices/${encodeURIComponent(id)}/status`)

/**
 * The invoice, after asking the server to look for its payment on-chain. A payment that landed
 * while nobody had the invoice open shows as paid straight away.
 */
export async function getInvoiceConfirmed(id: string): Promise<InvoiceResponse> {
  await getStatus(id).catch(() => null)
  return getInvoice(id)
}

export const getRates = () => api<{ rates: FiatRates; tokens: TokenOption[] }>('/api/rates')

export const getMyInvoices = () => api<{ invoices: HistoryItem[] }>('/api/invoices')

export const getHoldings = (id: string, owner: string) =>
  api<HoldingsResult>(`/api/invoices/${encodeURIComponent(id)}/holdings?owner=${encodeURIComponent(owner)}`)

export const getCuratedTokens = () => api<{ tokens: TokenOption[] }>('/api/tokens')

export const searchTokens = (q: string, signal?: AbortSignal) =>
  api<{ tokens: SearchToken[] }>(`/api/tokens/search?q=${encodeURIComponent(q)}`, { signal })

export const createQuote = (id: string, mint: string) =>
  api<QuoteResult>(`/api/invoices/${encodeURIComponent(id)}/quote`, { body: { mint } })

export const buildPayment = (quoteId: string, account: string) =>
  api<{ transaction: string; message?: string }>(`/api/build-payment-tx/${encodeURIComponent(quoteId)}`, {
    body: { account },
  })

export const markViewed = (id: string) =>
  api<{ ok: boolean }>(`/api/invoices/${encodeURIComponent(id)}/view`, { body: {} }).catch(() => null)

export const cancelInvoice = (id: string) =>
  api<{ status: string }>(`/api/invoices/${encodeURIComponent(id)}/cancel`, { body: {} })

export const refreshPayments = () => api<{ updated: number }>('/api/dashboard/refresh', { body: {} })

export const checkUpdates = (ids: string[]) =>
  api<{ paid: string[]; opened: string[] }>('/api/dashboard/status', { body: { ids } })

export interface NewInvoiceInput {
  recipient: string
  freelancerName: string
  clientName: string
  description: string
  currency: string
  amount: string
  autoConvert: boolean
  dueInDays: number
}

export const createInvoice = (input: NewInvoiceInput) => api<{ id: string }>('/api/invoices', { body: input })
