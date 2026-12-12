import Link from 'next/link';
import AndroidApp from '@/components/AndroidApp';
import { HeroSecondary } from '@/components/AppLinks';
import CoinGeckoCredit from '@/components/CoinGeckoCredit';
import HeroSheet from '@/components/HeroSheet';
import PaidWith from '@/components/PaidWith';
import Reveal from '@/components/Reveal';
import Ticker from '@/components/Ticker';
import { ArrowIcon, BankIcon, ChartIcon, DropIcon, LockIcon, ReceiptIcon, SearchIcon, ShieldIcon, SwapIcon } from '@/components/icons';
import { getCuratedTokens, getFiatRates } from '@/lib/coingecko';
import { APK_URL, APP_URL, CURATED_TOKENS, SOL_MINT } from '@/lib/config';
import { formatFiat, formatPrice, formatRate, formatRateValue, formatUsdMicros } from '@/lib/format';
import { usdMicrosFromFiat } from '@/lib/rate-lock';
import { getPaidStats } from '@/lib/stats';
import type { TokenOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

const EXAMPLE_NGN = '150000';

export default async function Home() {
  const [tokensResult, ratesResult, paidResult] = await Promise.allSettled([
    getCuratedTokens(),
    getFiatRates(),
    getPaidStats(),
  ]);
  const paid = paidResult.status === 'fulfilled' ? paidResult.value : null;
  const tokens: TokenOption[] =
    tokensResult.status === 'fulfilled'
      ? tokensResult.value
      : CURATED_TOKENS.map((t) => ({ ...t, name: null, image: null, priceUsd: null, change24h: null }));
  const rates = ratesResult.status === 'fulfilled' ? ratesResult.value : null;
  const sol = tokens.find((t) => t.mint === SOL_MINT);

  const features = [
    {
      n: '01',
      icon: <LockIcon />,
      kicker: 'Locked value',
      title: "The value can't drift.",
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
      icon: <ShieldIcon />,
      kicker: 'Token safety',
      title: 'Every token is checked.',
      rows: [
        ['GT Score', '0 to 100'],
        ['Freeze authority', 'None or active'],
        ['Honeypot check', 'Flagged or not'],
      ],
    },
    {
      n: '03',
      icon: <DropIcon />,
      kicker: 'Liquidity',
      title: 'Thin markets are called out.',
      rows: [
        ['Pools', 'Dollars in liquidity'],
        ['24h volume', 'Traded in the last day'],
        ['Price impact', 'Lost converting this payment'],
      ],
    },
    {
      n: '04',
      icon: <SwapIcon />,
      kicker: 'USDC on arrival',
      title: 'Dollars, whatever they send.',
      rows: [
        ['Client pays', 'Any token'],
        ['You receive', 'USDC'],
        ['Swap', 'Jupiter, same transaction'],
      ],
    },
    {
      n: '05',
      icon: <SearchIcon />,
      kicker: 'Any token',
      title: "Pay from what's in the wallet.",
      rows: [
        ['Search', 'Name, ticker or address'],
        ['Wallet balances', 'From CoinGecko'],
        ['Listed first', 'Tokens that cover it'],
      ],
    },
    {
      n: '06',
      icon: <ReceiptIcon />,
      kicker: 'Your records',
      title: 'Due dates, PDFs and totals.',
      rows: [
        ['Overdue', 'Flagged on the dashboard'],
        ['Activity', 'Opened, tokens tried, paid'],
        ['Export', 'Statements, PDFs and CSV'],
      ],
    },
    {
      n: '07',
      icon: <ChartIcon />,
      kicker: 'Rates',
      title: 'Check the rate before you bill.',
      rows: [
        ['Converter', 'Naira, dollars, euros, pounds, tokens'],
        ['Dollar rate', 'Last 30 days'],
        ['Any token', 'Chart, pools and safety'],
      ],
    },
    {
      n: '08',
      icon: <BankIcon />,
      kicker: 'Your money',
      title: 'Clients, balance and cash out.',
      rows: [
        ['Clients', 'Paid, owed, days to pay'],
        ['Wallet', 'Valued in your currency'],
        ['Cash out', 'Send USDC to an exchange or off-ramp'],
      ],
    },
  ];

  return (
    <>
      <Reveal />
      <section className="hero">
        <div className="wrap hero-grid">
          <div className="hero-copy">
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
              <HeroSecondary appAvailable={!!APK_URL} />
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
          <div className="section-head reveal">
            <p className="eyebrow">On every invoice</p>
            <h2 className="section-title">What each side gets.</h2>
            <p className="section-lede">
              The facts your client needs before paying with a token, and the records you need after.
            </p>
          </div>
          <div className="features">
            {features.map((f) => (
              <article key={f.n} className="card feature reveal">
                <div className="feature-top">
                  <span className="feature-icon">{f.icon}</span>
                  <span className="sheet-k">{f.kicker}</span>
                </div>
                <h3>{f.title}</h3>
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
          <div className="section-head reveal">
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
              <div key={s.n} className="card step reveal">
                <div className="step-num">{s.n}</div>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {paid && <PaidWith stats={paid} />}

      {APK_URL ? (
        <section className="section" id="android">
          <div className="wrap">
            <AndroidApp
              className="reveal"
              link={`${APP_URL}/apk`}
              eyebrow="Android"
              title="Tender on your phone."
              lede="Built for Solana Seeker and any Android phone with a Solana wallet. Pay through Mobile Wallet Adapter, scan invoices with the camera or shake the phone to scan, and get an alert when a client pays."
            />
          </div>
        </section>
      ) : null}

      <section className="section">
        <div className="wrap">
          <div className="cta-panel reveal">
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
