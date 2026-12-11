import Link from 'next/link';
import CoinGeckoCredit from '@/components/CoinGeckoCredit';
import HeroSheet from '@/components/HeroSheet';
import Ticker from '@/components/Ticker';
import { ArrowIcon } from '@/components/icons';
import { getCuratedTokens, getFiatRates } from '@/lib/coingecko';
import { CURATED_TOKENS, SOL_MINT } from '@/lib/config';
import { formatFiat, formatPrice, formatRate, formatRateValue, formatUsdMicros } from '@/lib/format';
import { usdMicrosFromFiat } from '@/lib/rate-lock';
import type { TokenOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

const EXAMPLE_NGN = '150000';

export default async function Home() {
  const [tokensResult, ratesResult] = await Promise.allSettled([getCuratedTokens(), getFiatRates()]);
  const tokens: TokenOption[] =
    tokensResult.status === 'fulfilled'
      ? tokensResult.value
      : CURATED_TOKENS.map((t) => ({ ...t, name: null, image: null, priceUsd: null, change24h: null }));
  const rates = ratesResult.status === 'fulfilled' ? ratesResult.value : null;
  const sol = tokens.find((t) => t.mint === SOL_MINT);

  const features = [
    {
      n: '01',
      kicker: 'Locked value',
      title: "The value can't drift.",
      body: 'The invoice amount and its dollar value are fixed when you create it. Once your client picks a token, that amount is held for 5 minutes.',
      rows: rates
        ? [
            ['Invoice', formatFiat(EXAMPLE_NGN, 'NGN')],
            ['Locked at', formatUsdMicros(usdMicrosFromFiat(EXAMPLE_NGN, rates.perUsd.NGN))],
            ['Rate today', formatRate(rates.perUsd.NGN, 'NGN')],
          ]
        : [
            ['Invoice', '$250.00'],
            ['Locked at', '$250.00'],
            ['Token amount', 'Held for 5 minutes'],
          ],
    },
    {
      n: '02',
      kicker: 'Token safety',
      title: 'Every token is checked.',
      body: 'GT Score, mint and freeze authority, honeypot flags and holder spread from CoinGecko, shown before anyone pays.',
      rows: [
        ['GT Score', '0 to 100'],
        ['Freeze authority', 'None or active'],
        ['Honeypot check', 'Flagged or not'],
      ],
    },
    {
      n: '03',
      kicker: 'Liquidity',
      title: 'Thin markets are called out.',
      body: "Tender asks Jupiter what the payment would fetch in USDC and compares it with CoinGecko's price, so a thin market shows up as a real cost.",
      rows: [
        ['Pools', 'Dollars in liquidity'],
        ['24h volume', 'Traded in the last day'],
        ['Price impact', 'Lost converting this payment'],
      ],
    },
    {
      n: '04',
      kicker: 'USDC on arrival',
      title: 'Dollars, whatever they send.',
      body: "Turn on auto-convert and your client's token is swapped to USDC inside the same payment, so you receive the exact invoice value.",
      rows: [
        ['Client pays', 'Any token'],
        ['You receive', 'USDC'],
        ['Swap', 'Jupiter, same transaction'],
      ],
    },
    {
      n: '05',
      kicker: 'Any token',
      title: "Pay from what's in the wallet.",
      body: 'Clients can find any Solana token by name, ticker or address. With a wallet connected, the page lists what it holds, valued by CoinGecko, and marks the tokens that cover the invoice.',
      rows: [
        ['Search', 'Name, ticker or address'],
        ['Wallet balances', 'From CoinGecko'],
        ['Listed first', 'Tokens that cover it'],
      ],
    },
    {
      n: '06',
      kicker: 'Your records',
      title: 'Due dates, PDFs and totals.',
      body: 'Set when an invoice is due and see when your client opens it. Every invoice and receipt downloads as a PDF, and the dashboard adds up each month.',
      rows: [
        ['Overdue', 'Flagged on the dashboard'],
        ['Opened', 'When the client sees the link'],
        ['Export', 'PDF and CSV'],
      ],
    },
  ];

  return (
    <>
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
            <p className="eyebrow">Invoices on Solana</p>
            <h1 className="hero-title">
              Invoice in your currency. <span className="dim">Get paid in any token.</span>
            </h1>
            <p className="hero-sub">
              Bill in USD, NGN, EUR or GBP. Your client pays from their phone with SOL, USDC or any Solana token, and
              the value you invoiced is locked from the start.
            </p>
            <div className="hero-ctas">
              <Link href="/create" className="btn btn-primary btn-lg">
                Create invoice
                <ArrowIcon />
              </Link>
              <a href="#how-it-works" className="btn btn-ghost btn-lg">
                How it works
              </a>
            </div>
            <p className="hero-note">Live prices from CoinGecko · No sign-up · Settles on Solana</p>
          </div>
          <HeroSheet tokens={tokens} />
        </div>
      </section>

      {rates && (
        <div className="wrap">
          <div className="stats">
            <div className="stat">
              <div className="k">NGN per USD</div>
              <div className="v">{formatRateValue(rates.perUsd.NGN, 'NGN')}</div>
              <div className="d">Live from CoinGecko</div>
            </div>
            <div className="stat">
              <div className="k">EUR per USD</div>
              <div className="v">{formatRateValue(rates.perUsd.EUR, 'EUR')}</div>
              <div className="d">Live from CoinGecko</div>
            </div>
            <div className="stat">
              <div className="k">GBP per USD</div>
              <div className="v">{formatRateValue(rates.perUsd.GBP, 'GBP')}</div>
              <div className="d">Live from CoinGecko</div>
            </div>
            <div className="stat">
              <div className="k">SOL price</div>
              <div className="v">{sol?.priceUsd ? formatPrice(sol.priceUsd) : 'n/a'}</div>
              <div className="d">Live from CoinGecko</div>
            </div>
          </div>
        </div>
      )}

      <Ticker tokens={tokens} />
      <div className="wrap ticker-credit">
        <CoinGeckoCredit />
      </div>

      <section className="section">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">On every invoice</p>
            <h2 className="section-title">What each side gets.</h2>
            <p className="section-lede">
              The facts your client needs before paying with a token, and the records you need after.
            </p>
          </div>
          <div className="features">
            {features.map((f) => (
              <article key={f.n} className="card feature">
                <div className="feature-top">
                  <span className="sheet-k">
                    {f.n} · {f.kicker}
                  </span>
                </div>
                <h3>{f.title}</h3>
                <p>{f.body}</p>
                <dl className="kv">
                  {f.rows.map(([k, v]) => (
                    <div key={k}>
                      <dt>{k}</dt>
                      <dd className="mono">{v}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="how-it-works">
        <div className="wrap">
          <div className="section-head">
            <p className="eyebrow">How it works</p>
            <h2 className="section-title">From invoice to paid in one transaction.</h2>
          </div>
          <div className="steps">
            {[
              {
                n: '1',
                t: 'Create an invoice',
                d: 'Enter the amount in USD, NGN, EUR or GBP. Its dollar value locks the moment you create it.',
              },
              { n: '2', t: 'Share the link', d: 'Your client opens it on any phone. No account, no sign-up.' },
              {
                n: '3',
                t: 'Get paid',
                d: 'They pick a token, see its checks and pay from their wallet. Tender confirms the payment on Solana.',
              },
            ].map((s) => (
              <div key={s.n} className="card step">
                <div className="step-num">{s.n}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section">
        <div className="wrap">
          <div className="cta-panel">
            <p className="eyebrow">Get started</p>
            <h2 className="section-title">Send your first invoice.</h2>
            <p className="section-lede">You need a Solana wallet to receive the money. Your client needs one to pay.</p>
            <div className="cta-actions">
              <Link href="/create" className="btn btn-primary btn-lg">
                Create invoice
                <ArrowIcon />
              </Link>
              <a href="#how-it-works" className="btn btn-ghost btn-lg">
                How it works
              </a>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
