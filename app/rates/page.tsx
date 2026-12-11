import type { Metadata } from 'next';
import RateHistory from '@/components/RateHistory';
import RatesCalculator from '@/components/RatesCalculator';
import TokenPrices from '@/components/TokenPrices';
import { getCuratedTokens, getFiatRates, getTokenMarket, getUsdcHistory } from '@/lib/coingecko';
import { FIAT_CURRENCIES, type FiatCurrency } from '@/lib/config';
import { isFiat, parseAmount, type RatePoint } from '@/lib/rates';
import type { FiatRates, TokenOption } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Rates',
  description: 'Convert between naira, dollars, euros, pounds and any Solana token at live CoinGecko prices.',
};

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export default async function RatesPage({ searchParams }: { searchParams: { amount?: string; from?: string } }) {
  const others = FIAT_CURRENCIES.filter((c): c is Exclude<FiatCurrency, 'USD'> => c !== 'USD');
  const asked = searchParams.from ?? '';
  const askedToken = !isFiat(asked) && ADDRESS.test(asked) ? asked : null;
  const [rates, tokens, history, askedMarket] = await Promise.all([
    getFiatRates().catch((): FiatRates | null => null),
    getCuratedTokens().catch((): TokenOption[] => []),
    Promise.all(others.map((c) => getUsdcHistory(c).catch((): RatePoint[] => []))),
    askedToken ? getTokenMarket(askedToken).catch(() => null) : null,
  ]);

  // A token page links here with its mint; it joins the converter's list if it isn't listed already.
  const calcTokens =
    askedMarket?.priceUsd && !tokens.some((t) => t.mint === askedMarket.mint)
      ? [
          ...tokens,
          {
            mint: askedMarket.mint,
            symbol: askedMarket.symbol ?? 'TOKEN',
            name: askedMarket.name,
            image: askedMarket.image,
            priceUsd: askedMarket.priceUsd,
            change24h: null,
          },
        ]
      : tokens;
  const from = isFiat(asked) || (askedToken && calcTokens.some((t) => t.mint === askedToken)) ? asked : 'NGN';
  const amount = searchParams.amount && parseAmount(searchParams.amount) != null ? searchParams.amount : '150000';

  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">Rates</p>
        <h1 className="page-title">Rates and converter</h1>
        <p className="page-sub">Naira, dollars, euros, pounds and Solana tokens at live CoinGecko prices.</p>
      </header>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main rates-main">
            <RatesCalculator
              perUsd={rates?.perUsd ?? null}
              fetchedAt={rates?.fetchedAt ?? null}
              tokens={calcTokens}
              initialFrom={from}
              initialAmount={amount}
            />
            <RateHistory
              series={others.map((currency, i) => ({ currency, points: history[i] }))}
              initial={isFiat(from) && from !== 'USD' ? from : 'NGN'}
            />
          </div>
          <aside className="app-aside">
            <TokenPrices tokens={tokens} />
          </aside>
        </div>
      </div>
    </div>
  );
}
