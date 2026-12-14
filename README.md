# Tender

Invoice in your currency. Get paid in any Solana token.

A freelancer creates an invoice in USD, NGN, EUR or GBP and shares a link. The client opens it on any phone, picks SOL, USDC or any SPL token, sees that token's safety and liquidity checks, and pays from their wallet. The value of the invoice is locked when it is created, so it doesn't move with the market.

Built for the CoinGecko × Solana Long Tail hackathon (Seeker Mobile Apps track): a native Android app for Solana Seeker (`mobile/`, Expo and Mobile Wallet Adapter) and the same product on the web (Next.js 14). Both use one server, Supabase, the CoinGecko API, Jupiter and Solana Pay. Non-custodial: payments go straight to the freelancer's wallet.

- **Android app:** [download tender.apk](https://github.com/thereal-awetoby/tender/releases/latest/download/tender.apk) from the latest release. Install steps: [awetoby.asgaya.org/tender/android](https://awetoby.asgaya.org/tender/android)
- **Web:** [awetoby.asgaya.org/tender](https://awetoby.asgaya.org/tender)

<p>
  <img src="docs/screenshots/dashboard.png" alt="Dashboard with totals, the Charge, Clients, Rates and Account shortcuts, and invoices" width="200">
  <img src="docs/screenshots/scan.png" alt="Scanning a printed invoice's QR code with the camera" width="200">
  <img src="docs/screenshots/pay.png" alt="Paying in BONK: CoinGecko price, price held for 4:37, token checks and market depth" width="200">
  <img src="docs/screenshots/paid.png" alt="Payment confirmed, with the transaction and a receipt" width="200">
</p>

The Android app's screens with sample data: the dashboard, scanning an invoice, paying in any token at a held CoinGecko price, and the confirmation.

## What it does

- **Create an invoice** (`/create`): connect the wallet that gets paid (or paste its address on a device without one), enter the amount in USD, NGN, EUR or GBP, pick when it's due (on receipt, 7, 14 or 30 days), and choose whether to receive USDC.
- **Two locks.** The invoice's value in US dollars is fixed at creation, at that moment's CoinGecko rate. When the client picks a token, the token amount is held for 5 minutes.
- **Pay in any token** (`/pay/[id]`): SOL, USDC, USDT, JUP, BONK, WIF, JTO, PYTH, or search any Solana token by name, ticker or address (CoinGecko on-chain search). Pay with a connected wallet, open in a wallet app, or scan the QR code.
- **Your tokens first**: with a wallet connected, the payment page lists what it holds, valued from CoinGecko's wallet balances, and marks which tokens cover the invoice.
- **Token safety**, from CoinGecko on-chain data: GT Score, mint and freeze authority, honeypot flag, and top-10 holder share. A flagged honeypot can't be used.
- **Liquidity warning**: pool depth, 24h volume and the price impact of the actual swap route. It stays on screen while the token is selected.
- **Receive USDC**: if the freelancer turns it on, the client's token is swapped to USDC inside the payment transaction (Jupiter), and the freelancer receives the exact invoice value.
- **Dashboard** (`/dashboard`): sign in with your wallet (a free signed message, no transaction). Totals received, pending and converted to USDC, a chart of what came in each month, invoice history with filters, due and overdue invoices, when each client opened their link, and CSV export. Cancel an unpaid invoice and its link stops taking payments.
- **Clients** (`/dashboard/clients`): every client with what they paid, what they owe, overdue invoices and how many days they usually take to pay. Remind them on WhatsApp, see their invoices, or start a new one for them.
- **Wallet and cash out** (`/dashboard/wallet`): the wallet's tokens valued in USD, NGN, EUR or GBP at CoinGecko prices, and services that turn USDC on Solana into bank money (PAJ Cash and Bitget Wallet for naira; Kraken and Coinbase for dollars, euros and pounds). Tender links to them and holds nothing.
- **Convert to USDC**: swap any token in the wallet to USDC through Jupiter, in one transaction the wallet signs, before cashing out.
- **Link previews**: pay links, Pay Me pages and token pages have their own preview image (amount, who it's from, status; or price and liquidity), so they read well when shared on WhatsApp or X.
- **Scan to pay in person**: any unpaid invoice opens as a large QR code from the dashboard, for a client standing in front of you.
- **Send**: send SOL or any token from the Wallet tab, for example USDC to an exchange or off-ramp deposit address. The server builds and test-runs the transfer (creating the recipient's token account if needed, or paying straight into a token account given as the address); the wallet app signs it. Addresses can be saved by name in the browser.
- **Statements**: an income statement for any year (every payment received, with totals per currency) and a statement per client (every invoice, paid and owed, with pay links), as multi-page PDFs.
- **Activity**: each invoice's timeline on the dashboard: sent, opened, each token the client picked, paid.
- **Rates** (`/rates`): convert any amount between naira, dollars, euros, pounds and Solana tokens, see what USDC was worth in each currency over the last 30 days, and start an invoice for the amount.
- **Token pages** (`/tokens/[mint]`): price chart for the last 30 days, liquidity, volume, holders, pools and the safety checks, for any Solana token CoinGecko tracks. The payment page links to them.
- **Live on Tender**: the landing page counts every invoice paid through Tender, the dollar total, and the tokens people paid with, each linking to its token page.
- **Templates**: save an invoice as a template and start the next one from it.
- **Pay Me page** (`/profile/[username]`): one link where clients pick one of your templates as a service, or enter an amount. The dashboard has a QR code for it to print or show.
- **PDFs**: every invoice downloads as a PDF with its pay link, and every paid invoice has a receipt.
- **Install it**: Tender has a web app manifest, so it can be added to a phone's home screen.
- **Blinks**: every invoice is also a Solana Action, so it can be paid from a post. `actions.json` maps `/pay/*` links to it.

## How Solana Mobile is used

`mobile/` is a native Android app built with Expo SDK 58, expo-router and Mobile Wallet Adapter. It uses the same API and database as the website, and the CoinGecko key stays on the server, never in the APK.

**Template.** The app uses the same stack as Solana Mobile's official `expo-web3js-wallet` template: Expo Router, Mobile Wallet Adapter through `@wallet-ui/react-native-web3js`, React Query and web3.js. It was set up by hand during the hackathon rather than generated with `npx solana-mobile@latest create`.

- **Connect and sign in** with any Mobile Wallet Adapter wallet, including Seed Vault Wallet on Seeker. Signing in is a free signed message; the app keeps the session as a bearer token in secure storage.
- **Pay any invoice in any token**: the wallet's tokens that cover it first, then the listed tokens, then search. Token checks, market depth and the 5-minute price lock show before paying; the wallet signs and sends the transaction the server builds, and the app waits for the payment to be confirmed.
- **Create invoices**, share the link or show the QR code, and follow every invoice's status on the dashboard: what you're owed, what came in this month, open and paid filters. Cancel unpaid ones.
- **Charge in person**: the number keyboard opens with the amount field, like a bank transfer. Type the amount in NGN, USD, EUR or GBP, tap Charge, and the customer scans the code and pays in any token. It is an invoice due on receipt, so it lands on the dashboard with the rest.
- **Clients**: everyone you've invoiced, overdue first, with what they've paid and owe, and a new invoice for any of them in one tap.
- **Rates**: convert between NGN, USD, EUR, GBP and the listed tokens at CoinGecko rates, then turn the amount into an invoice.
- **Scan** Tender invoice QR codes and Solana Pay transaction requests with the camera, or **shake the phone** on any screen to open the scanner.
- **Haptics** on taps, scans, token warnings and payments.
- **Alerts**: a push notification when a client pays, also with the app closed, and a reminder before a held price runs out if the payer leaves the app. Push goes through Expo's push service and Firebase Cloud Messaging; the server keeps each phone's push token in the `push_tokens` table. Setup: on expo.dev, add the Firebase project's `google-services.json` as a file environment variable named `GOOGLE_SERVICES_JSON`, and its FCM V1 service account key under the project's Android credentials.
- **Seeker identity**: the wallet's .skr name in place of its address, and a badge when it holds a Seeker Genesis Token, using Solana Mobile's `@solana-mobile/skr-domain` and `@solana-mobile/skr-genesis-token`. Payers see the freelancer's .skr name and badge too.

Build the APK on [expo.dev](https://expo.dev): create a project, put its owner and ID in `mobile/app.json`, connect this repository under the project's GitHub settings with base directory `mobile`, then run **Build from GitHub** for Android with the `preview` profile. With a computer: `cd mobile && npm install && npx eas-cli build -p android --profile preview`.

The `preview` profile signs with Android's default debug key, which installs and runs normally. Publishing to the Solana dApp Store needs your own release key (`release` profile).

Getting the app from the website:

- `/apk` redirects to `tender.apk` on the latest GitHub release (or to `NEXT_PUBLIC_APK_URL` if set), so the link and its QR code stay the same when a new release replaces the old one.
- `/android` has the download, a QR code for computers and the install steps.
- On Android phones the landing page offers the app next to Create invoice, and a payment link offers to open in the app. Without the app installed, that link goes to `/android`.

## How the money works

- `usd_micros` is the source of truth: 1 USD = 1,000,000 micros, the same scale as USDC base units. All amounts are integers (BigInt), no floats.
- At creation: `usd_micros = fiat_amount / fiat_per_usd`, rounded half-up. The rate and `usd_micros` never change after that.
- At quote time: `token_amount = usd_micros / token_price_usd`, rounded **up**, so the freelancer is never short.
- With USDC on, the swap is sized for the exact invoice value plus a buffer for price movement. Anything left over from the swap stays with the payer as USDC.
- Every quote has its own reference key. The payment transaction carries it, so Tender finds the payment on-chain and marks the invoice paid.

## How CoinGecko API is used

The key stays on the server. Responses are cached in memory for between 15 seconds and 30 minutes, depending on how fast the data changes.

| Endpoint | Used for |
| --- | --- |
| `/exchange_rates` | Locking an invoice's dollar value; the converter |
| `/simple/price` | 24h change of the listed tokens |
| `/coins/usd-coin/market_chart` | The 30-day dollar rate in NGN, EUR and GBP |
| `/onchain/networks/solana/tokens/{mint}` | A token's price, liquidity and volume |
| `/onchain/networks/solana/tokens/multi/{mints}` | Prices for the listed tokens and for wallet balances |
| `/onchain/networks/solana/tokens/{mint}/info` | GT Score, mint and freeze authority, honeypot flag, holders |
| `/onchain/networks/solana/tokens/{mint}/pools` | Pools on token pages; the pool for the price chart |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day` | The 30-day price chart on token pages |
| `/onchain/search/pools` | Finding any Solana token by name, ticker or address |
| `/onchain/wallets/{address}/balances` | The payer's tokens on the payment page; the freelancer's wallet |

## Project structure

```
app/
  page.tsx                          landing page
  create/page.tsx                   create an invoice
  pay/[id]/page.tsx                 payment page
  dashboard/page.tsx                history, totals, templates, Pay Me page settings
  dashboard/clients/page.tsx        clients: paid, owed, days to pay
  dashboard/wallet/page.tsx         balance in your currency, cash-out services
  rates/page.tsx                    converter and 30-day dollar rate
  tokens/[mint]/page.tsx            a token's chart, pools and safety
  profile/[username]/page.tsx       public Pay Me page
  actions.json/route.ts             Blink rules
  api/invoices/route.ts             POST: create and lock an invoice; GET: the signed-in wallet's invoices
  api/invoices/[id]/route.ts        GET: one invoice and its payment, for the Android app
  api/tokens/route.ts               GET: the listed tokens with prices
  api/push/route.ts                 POST/DELETE: the Android app's push token
  api/rates/route.ts                GET: currency rates and token prices for the app's converter
  api/invoices/[id]/quote/route.ts  POST: hold a token amount for 5 minutes
  api/invoices/[id]/status/route.ts GET: confirm the payment on-chain
  api/invoices/[id]/holdings/route.ts GET: the payer's tokens, priced
  api/invoices/[id]/cancel/route.ts POST: cancel an unpaid invoice
  api/invoices/[id]/view/route.ts   POST: the client opened the link
  api/invoices/[id]/pdf/route.ts    GET: the invoice as a PDF
  api/tokens/search/route.ts        GET: find Solana tokens by name, ticker or address
  api/wallet/send/route.ts          POST: an unsigned transfer from the signed-in wallet
  api/wallet/convert/route.ts       POST: an unsigned Jupiter swap to USDC in the same wallet
  pay/[id]/opengraph-image.tsx      link preview for a pay link (also profile/ and tokens/)
  api/dashboard/statement/route.ts  GET: income statement (?year=) or client statement (?client=), PDF
  api/invoices/[id]/activity/route.ts GET: an invoice's timeline
  api/invoices/[id]/receipt/route.ts GET: PDF receipt
  api/build-payment-tx/[quoteId]/route.ts  Solana Pay transaction request
  api/actions/pay/[id]/route.ts     Solana Action (Blink) for an invoice
  api/auth/*                        sign in with a wallet
  api/dashboard/*                   refresh payments, CSV export
  api/templates/*, api/profile/*    templates and Pay Me pages
components/                         UI
lib/
  rate-lock.ts      integer money math
  coingecko.ts      exchange rates, rate history, token prices, pools, price history, safety data
  rates.ts          converter maths and chart axes
  safety.ts         safety and liquidity verdicts
  quote.ts          5-minute token quotes
  holdings.ts       wallets priced: the payer's against an invoice, the freelancer's in full
  jupiter.ts        swap instructions for USDC conversion
  solana-pay.ts     builds payment transactions, finds payments
  session.ts        wallet sign-in (cookie on the web, bearer token in the app)
  push.ts           payment alerts to the Android app through Expo push
  receipt-pdf.ts    PDF invoices, receipts and statements
  statement.ts      what goes on a statement
  activity.ts       an invoice's timeline
  send.ts           transfers from the Wallet tab
  convert.ts        swaps to USDC from the Wallet tab
  og.tsx            the link preview card
  db.ts             Supabase access (server only)
supabase/
  migration.sql     database schema
public/backdrop/    the dotted colonnade, as dot grids
mobile/             the Android app
  app/              screens: home and dashboard, new invoice, invoice, pay, scan, Solana Pay, clients, rates, account
  src/              API client, wallet session, formatting, scanning, shake, haptics, alerts, .skr and Genesis Token
  app.json          Expo config (package org.asgaya.tender)
  eas.json          APK build profiles
```

## Setup

### 1. Install

```bash
npm install
```

### 2. Create the database

Create a [Supabase](https://supabase.com) project and run [`supabase/migration.sql`](./supabase/migration.sql) in the SQL editor. It creates `invoices`, `payment_quotes`, `profiles` and `templates`. If tables from the first build exist, it renames them to `invoices_v0` and `quotes_v0` first. It is safe to run again, and running it again after an update adds any new columns.

Row level security is on with no public policies; the app uses the service role key on the server only.

### 3. Environment variables

```bash
cp .env.example .env.local
```

| Variable | Required | Description |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | yes | Supabase service role key (server only) |
| `COINGECKO_API_KEY` | yes | CoinGecko API key |
| `COINGECKO_API_BASE` | no | Defaults to the Pro API. Use `https://api.coingecko.com/api/v3` for the Demo plan |
| `SOLANA_RPC_URL` | yes | Mainnet RPC (use a dedicated provider in production) |
| `NEXT_PUBLIC_APP_URL` | yes | Public https URL of the app. Wallets fetch payment transactions from it. With a path (`https://example.com/tender`), the whole site is served under that path |
| `NEXT_PUBLIC_RPC_URL` | no | RPC the browser uses if a wallet can't send the transaction itself |
| `JUPITER_API_KEY` | no | Raises Jupiter rate limits for USDC conversion |
| `SESSION_SECRET` | no | 32+ characters. Defaults to a key derived from the service role key |
| `NEXT_PUBLIC_APK_URL` | no | Where the Android APK downloads from. Defaults to `tender.apk` on the repository's latest GitHub release |

### 4. Run

```bash
npm run dev
```

## Deploy

Import the repo into Vercel, set the variables above with `NEXT_PUBLIC_APP_URL` as the production URL, and deploy. Invoices live in Supabase and payments settle on Solana mainnet.

For pay links to unfold as Blinks on X, register the domain at [dial.to/register](https://dial.to/register). Blinks work on dial.to without registering.

## Payment flow

1. The client picks a token. The server prices it with CoinGecko, checks safety and liquidity, and saves a 5-minute quote with a new reference key.
2. The page offers three ways to pay the same quote: the connected wallet, a wallet app link, or a Solana Pay QR code. All of them fetch the transaction from `/api/build-payment-tx/[quoteId]`.
3. The server builds the transaction: a direct transfer of the locked amount, or, with USDC on, a Jupiter swap into the payer's USDC account followed by a transfer of exactly the invoice value. The reference key is attached either way.
4. The wallet signs and sends it.
5. The payment page polls `/api/invoices/[id]/status`, which finds the reference key on-chain, checks the amount and recipient, and marks the invoice paid.

## Attribution

Prices, exchange rates and token safety data: [CoinGecko API](https://www.coingecko.com/en/api). Swap routing: [Jupiter](https://jup.ag).
