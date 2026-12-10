# Solana Invoice

A non-custodial crypto invoicing tool for freelancers. Create an invoice in your local currency, share a payment link, and get paid in any Solana token — with live rates, token safety checks, and an optional auto-convert to USDC.

Built with **Next.js 14 (App Router)**, **Supabase**, **CoinGecko API**, **Jupiter**, and **Solana Pay**.

## What it does

- **Create an invoice** (`/create`): enter your name, client name, description, amount + currency (USD / NGN / EUR / GBP), your Solana wallet address, and whether to auto-convert to USDC.
- **Lock the value at creation**: the app fetches the live fiat→USD rate from CoinGecko and stores the invoice value as `usd_micros` (integer micro-dollars). The FX rate and USD value are locked at creation time — no floats.
- **Share a payment link** (`/pay/[id]`): the client sees the invoice, picks a token to pay with (SOL, USDC, USDT, JUP, BONK, WIF, JTO, PYTH, or any SPL mint address).
- **Locked token quote (5 minutes)**: the app calculates the exact token amount for the locked USD value, shows a 5-minute countdown, and locks the quote.
- **Safety checks (CoinGecko)**: shows GT Score, mint authority, freeze authority, honeypot flag, and top-holder concentration for the selected token.
- **Liquidity warning with execution loss**: estimates execution loss in **bps** (and %) by quoting the swap on Jupiter — not just a vague "low liquidity" label.
- **Pay with Solana Pay**: desktop shows a QR code; mobile gets a wallet deep link (Phantom / Solflare / any Solana Pay wallet).
- **Non-custodial settlement**: the payment goes directly to the freelancer's wallet. If auto-convert is on, the client's token is swapped to USDC via Jupiter in the same transaction and delivered to the freelancer.
- **Paid status**: the app detects the on-chain payment (by reference key) and marks the invoice paid with a Solana Explorer link.

## How the money math works

- `usd_micros` is the source of truth. `1 USD = 1,000,000 micros` (same scale as USDC base units).
- At creation: `usd_micros = fiat_amount / fiat_per_usd` (integer BigInt math, rounded half-up).
- At quote time: `token_amount_raw = usd_micros / token_price_usd` (integer BigInt math, rounded **up** so the freelancer is never shorted).
- The fiat FX rate and `usd_micros` are stored on the invoice and never change.
- The token amount is locked per quote for 5 minutes.

## Project structure

```
app/
  page.tsx                      # landing page
  create/page.tsx               # invoice creation
  pay/[id]/page.tsx             # payment page (server-rendered)
  api/invoices/route.ts         # POST: create invoice
  api/invoices/[id]/route.ts    # GET: invoice
  api/invoices/[id]/quote/route.ts   # POST: lock a 5-min token quote
  api/invoices/[id]/status/route.ts  # GET: poll status + on-chain detection
  api/pay/[quoteId]/route.ts    # Solana Pay transaction request (GET + POST)
components/
  CreateInvoiceForm.tsx
  PayInvoice.tsx
lib/
  money.ts        # integer money math (usd_micros)
  coingecko.ts    # FX rates, token prices, safety data
  jupiter.ts      # swap quotes + swap transaction build
  solana.ts       # RPC, transfers, verification
  supabase.ts     # server-side Supabase client
  tokens.ts       # known token list
  types.ts
supabase/
  migration.sql   # database schema
```

## Setup

### 1. Install

```bash
npm install
```

### 2. Create the database

Create a [Supabase](https://supabase.com) project and run the SQL in [`supabase/migration.sql`](./supabase/migration.sql) in the Supabase SQL editor.

This creates two tables:
- `invoices` — the locked invoice (fiat amount, FX rate, `usd_micros`, wallet, status)
- `quotes` — 5-minute token quotes (locked token amount, price, reference key, execution loss estimate)

RLS is enabled with no public policies; the app reads/writes using the service role key server-side only.

### 3. Configure environment variables

Copy `.env.example` to `.env.local` and fill in the values:

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | yes | Supabase anon key (kept for completeness) |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase service role key (server-only) |
| `COINGECKO_API_KEY` | yes | CoinGecko Analyst/Pro API key |
| `COINGECKO_API_BASE` | no | Defaults to `https://pro-api.coingecko.com/api/v3` |
| `SOLANA_RPC_URL` | yes | Mainnet RPC URL (use Helius/Triton/QuickNode for production) |
| `NEXT_PUBLIC_APP_URL` | yes | Public URL of this app (e.g. `https://your-app.vercel.app`) |
| `JUPITER_API_BASE` | no | Defaults to `https://quote-api.jup.ag/v6` |

> **Important:** `NEXT_PUBLIC_APP_URL` must be the real public HTTPS URL in production. Solana Pay wallets use it to fetch the transaction.

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Deploy

Deploy to Vercel (or any Node.js host that supports Next.js):

1. Push the repo.
2. Import into Vercel.
3. Set the environment variables above (make sure `NEXT_PUBLIC_APP_URL` is your production URL).
4. Deploy.

The app uses no server-side filesystem state — invoices and quotes live in Supabase, and payments settle on Solana.

## Solana Pay flow

1. The client picks a token and the server creates a 5-minute quote (locked token amount).
2. The pay page renders a Solana Pay transaction-request QR / deep link pointing to `GET/POST /api/pay/[quoteId]`.
3. The wallet fetches the transaction from that endpoint.
4. The server builds a transaction:
   - **Direct transfer** (no auto-convert, or paying in USDC): transfers the locked token amount to the freelancer, with a reference key.
   - **Auto-convert to USDC**: builds a Jupiter swap (ExactIn, locked amount) to USDC with the freelancer's USDC ATA as the destination, and injects the reference key.
5. The wallet signs and broadcasts.
6. The pay page polls `/api/invoices/[id]/status`, which looks up the reference key on-chain, verifies the transfer, and marks the invoice paid.

## Notes

- **Non-custodial:** the app never holds funds or private keys.
- **Execution loss:** shown as bps and % based on a live Jupiter quote for the locked amount (token → USDC). This is the estimated cost of converting the payment, not just a label.
- **Rate lock:** the invoice USD value is locked at creation; the token amount is locked for 5 minutes per quote.
- **Token safety:** GT Score, mint/freeze authority, honeypot flag, and top-10 holder concentration are surfaced before payment. Data by CoinGecko API.
- **RPC:** the public Solana RPC works for light use but is rate-limited. Use a dedicated RPC provider for production.

## Attribution

Price, FX, market, and token safety data provided by [CoinGecko API](https://www.coingecko.com/en/api).
Swap routing by [Jupiter](https://jup.ag).
