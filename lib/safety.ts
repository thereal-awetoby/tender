import { SOL_MINT, STABLECOIN_ISSUERS, USDC_MINT } from './config';
import { formatPct } from './format';
import type { Level, LiquidityReport, SafetyCheck, SafetyReport, TokenSafetyData } from './types';

const RANK: Record<Level, number> = { green: 0, yellow: 1, red: 2 };
const SAFETY_TITLES: Record<Level, string> = { green: 'Looks safe', yellow: 'Use caution', red: 'High risk' };
const LIQUIDITY_TITLES: Record<Level, string> = { green: 'Deep', yellow: 'Thin', red: 'Very thin' };

/** Facts read straight from the mint account, used when CoinGecko has no data. */
export interface OnchainMintFacts {
  mintAuthority: string | null;
  freezeAuthority: string | null;
  permanentDelegate: string | null;
  transferFeeBps: number;
  hasTransferHook: boolean;
}

function worst(checks: SafetyCheck[]): Level {
  let level: Level = 'green';
  for (const c of checks) {
    if (c.level !== 'info' && RANK[c.level] > RANK[level]) level = c.level;
  }
  return level;
}

export function assessSafety(
  mint: string,
  symbol: string,
  cg: TokenSafetyData | null,
  chain: OnchainMintFacts | null,
): SafetyReport {
  const checks: SafetyCheck[] = [];
  const gt = cg?.gtScore ?? null;
  const report = (level: Level, blocked: string | null): SafetyReport => ({
    level,
    title: SAFETY_TITLES[level],
    gtScore: gt,
    checks,
    blocked,
    dataAvailable: cg != null,
  });

  if (mint === SOL_MINT) {
    checks.push({
      id: 'native',
      label: 'Issuer',
      value: 'None, native token',
      detail: "SOL is Solana's own token. No one can mint more, freeze it or block transfers.",
      level: 'green',
    });
    if (gt != null) {
      checks.push({
        id: 'gt',
        label: 'GT Score',
        value: `${Math.round(gt)}/100`,
        detail: "CoinGecko's score for the token's pools, trading activity, age and holders.",
        level: 'green',
      });
    }
    return report('green', null);
  }

  const issuer = STABLECOIN_ISSUERS[mint];
  const established = !!cg?.gtVerified && (gt ?? 0) >= 80;
  let blocked: string | null = null;

  if (gt == null) {
    checks.push({
      id: 'gt',
      label: 'GT Score',
      value: 'Not rated',
      detail: 'CoinGecko has no trust score for this token yet. It may be new or rarely traded.',
      level: 'yellow',
    });
  } else {
    checks.push({
      id: 'gt',
      label: 'GT Score',
      value: `${Math.round(gt)}/100`,
      detail:
        gt >= 70
          ? "CoinGecko's score for the token's pools, trading activity, age and holders."
          : 'A low score from CoinGecko for the pools, trading activity, age and holders of this token.',
      level: gt >= 70 ? 'green' : gt >= 40 ? 'yellow' : 'red',
    });
  }

  if (cg?.honeypot === true) {
    checks.push({
      id: 'honeypot',
      label: 'Honeypot check',
      value: 'Flagged',
      detail: 'CoinGecko flags this token as one that can be bought but not sold.',
      level: 'red',
    });
    blocked = `${symbol} is flagged as a honeypot, so it can't be used to pay. Choose another token.`;
  } else if (cg?.honeypot === false) {
    checks.push({
      id: 'honeypot',
      label: 'Honeypot check',
      value: 'Not flagged',
      detail: 'CoinGecko found no sign that selling is blocked.',
      level: 'green',
    });
  }

  const freeze = cg?.freezeAuthority ?? (chain ? (chain.freezeAuthority ? 'yes' : 'no') : null);
  if (freeze === 'yes') {
    checks.push(
      issuer
        ? {
            id: 'freeze',
            label: 'Freeze authority',
            value: issuer,
            detail: `${issuer} can freeze accounts, as regulated stablecoins do.`,
            level: 'info',
          }
        : {
            id: 'freeze',
            label: 'Freeze authority',
            value: 'Active',
            detail: "The issuer can freeze any holder's tokens, including the freelancer's.",
            level: 'red',
          },
    );
  } else if (freeze === 'no') {
    checks.push({
      id: 'freeze',
      label: 'Freeze authority',
      value: 'None',
      detail: 'No one can freeze these tokens.',
      level: 'green',
    });
  }

  const mintAuth = cg?.mintAuthority ?? (chain ? (chain.mintAuthority ? 'yes' : 'no') : null);
  if (mintAuth === 'yes') {
    if (issuer) {
      checks.push({
        id: 'mint',
        label: 'Mint authority',
        value: issuer,
        detail: `${issuer} issues new tokens as dollars are deposited.`,
        level: 'info',
      });
    } else if (established) {
      checks.push({
        id: 'mint',
        label: 'Mint authority',
        value: 'Active',
        detail: 'The issuer can still create new tokens. CoinGecko verifies this token and scores it highly.',
        level: 'info',
      });
    } else {
      checks.push({
        id: 'mint',
        label: 'Mint authority',
        value: 'Active',
        detail: 'The issuer can still create new tokens, which can push the price down.',
        level: 'yellow',
      });
    }
  } else if (mintAuth === 'no') {
    checks.push({
      id: 'mint',
      label: 'Mint authority',
      value: 'Fixed supply',
      detail: 'No one can create more of this token.',
      level: 'green',
    });
  }

  if (!issuer && cg?.top10Pct != null) {
    const pct = cg.top10Pct;
    const concentrated = pct >= 80 && !established;
    checks.push({
      id: 'holders',
      label: 'Top 10 holders',
      value: `${pct.toFixed(0)}% of supply`,
      detail: concentrated
        ? 'A few large holders could crash the price by selling.'
        : cg.holdersCount
          ? `${cg.holdersCount.toLocaleString('en-US')} holders in total.`
          : '',
      level: concentrated ? 'yellow' : 'green',
    });
  }

  if (chain?.permanentDelegate && !issuer) {
    checks.push({
      id: 'delegate',
      label: 'Permanent delegate',
      value: 'Set',
      detail: 'The issuer can move tokens out of any wallet at any time.',
      level: 'red',
    });
  }
  if (chain && chain.transferFeeBps > 0) {
    checks.push({
      id: 'fee',
      label: 'Transfer fee',
      value: `${chain.transferFeeBps / 100}%`,
      detail: 'Every transfer of this token pays a fee to the issuer.',
      level: 'yellow',
    });
  }
  if (chain?.hasTransferHook) {
    checks.push({
      id: 'hook',
      label: 'Transfer hook',
      value: 'Set',
      detail: 'Transfers of this token run extra code chosen by the issuer.',
      level: 'yellow',
    });
  }

  return report(worst(checks), blocked);
}

/**
 * `title` is a short level label for the badge; `detail` is the plain-English cost.
 * Pool size, volume and impact are returned as numbers for the UI to show.
 */
export function assessLiquidity(p: {
  mint: string;
  symbol: string;
  autoConvert: boolean;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  impactPct: number | null;
  routeFound: boolean;
}): LiquidityReport {
  const base = {
    reserveUsd: p.reserveUsd,
    volume24hUsd: p.volume24hUsd,
    impactPct: p.impactPct,
    routeFound: p.routeFound,
  };

  if (p.mint === USDC_MINT) {
    return {
      ...base,
      reserveUsd: null,
      volume24hUsd: null,
      level: 'green',
      title: 'Stablecoin',
      detail: 'USDC is already a dollar stablecoin, so nothing needs converting.',
      blocked: null,
    };
  }

  if (!p.routeFound) {
    return {
      ...base,
      level: 'red',
      title: 'No route',
      detail: p.autoConvert
        ? `Jupiter can't find a route from ${p.symbol} to USDC right now, so this payment can't be converted.`
        : `Jupiter can't find a route to sell ${p.symbol} for USDC right now. The freelancer may not be able to cash it out.`,
      blocked: p.autoConvert ? `${p.symbol} can't be converted to USDC right now. Choose another token.` : null,
    };
  }

  const impact = p.impactPct ?? 0;
  let level: Level = 'green';
  if (impact >= 5 || (p.reserveUsd != null && p.reserveUsd < 10_000)) level = 'red';
  else if (
    impact >= 1 ||
    (p.reserveUsd != null && p.reserveUsd < 100_000) ||
    (p.volume24hUsd != null && p.volume24hUsd < 10_000)
  ) {
    level = 'yellow';
  }

  const parts: string[] = [];
  if (p.impactPct != null) {
    parts.push(
      p.autoConvert
        ? `Converting this payment to USDC costs ${formatPct(impact)} in price impact and fees.`
        : `Selling this amount for USDC would lose ${formatPct(impact)} to price impact and fees.`,
    );
  }
  if (level === 'red') {
    parts.push(
      p.autoConvert
        ? 'You would pay noticeably more than the invoice is worth.'
        : 'Prices this thin can drop sharply before the freelancer can sell.',
    );
  } else if (level === 'yellow') {
    parts.push('Fine for small amounts, but expect some loss.');
  } else if (parts.length === 0) {
    parts.push('Plenty of liquidity for a payment this size.');
  }

  return { ...base, level, title: LIQUIDITY_TITLES[level], detail: parts.join(' '), blocked: null };
}
