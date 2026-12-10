"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { KNOWN_TOKENS, USDC_MINT } from "@/lib/tokens";
import { isValidPubkey } from "@/lib/solana-address";
import type { Invoice, QuoteResponse } from "@/lib/types";

type PayState =
  | { kind: "select" }
  | { kind: "quoting"; mint: string }
  | { kind: "quoted"; data: QuoteResponse }
  | { kind: "error"; message: string };

function formatUsdMicros(micros: number | string): string {
  const n = typeof micros === "string" ? Number(micros) : micros;
  return (n / 1_000_000).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function formatFiatAmount(amount: string | number, currency: string): string {
  const n = typeof amount === "string" ? Number(amount) : amount;
  return `${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${currency}`;
}

function shortAddr(addr: string): string {
  if (addr.length <= 12) return addr;
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

export default function PayInvoice({ initialInvoice }: { initialInvoice: Invoice }) {
  const [invoice, setInvoice] = useState<Invoice>(initialInvoice);
  const [state, setState] = useState<PayState>({ kind: "select" });
  const [customMint, setCustomMint] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  const paid = invoice.status === "paid";

  // Poll for payment status.
  useEffect(() => {
    if (paid) return;
    let cancelled = false;

    async function check() {
      try {
        const res = await fetch(`/api/invoices/${invoice.id}/status`, { cache: "no-store" });
        const data = await res.json();
        if (!cancelled && data.paid && data.invoice) {
          setInvoice(data.invoice as Invoice);
        }
      } catch {
        // ignore polling errors
      }
    }

    check();
    const id = setInterval(check, 4000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [invoice.id, paid]);

  const requestQuote = useCallback(
    async (mint: string) => {
      setState({ kind: "quoting", mint });
      try {
        const res = await fetch(`/api/invoices/${invoice.id}/quote`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mint }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not get a quote for this token.");
        }
        setState({ kind: "quoted", data: data as QuoteResponse });
      } catch (err) {
        setState({
          kind: "error",
          message: err instanceof Error ? err.message : "Something went wrong.",
        });
      }
    },
    [invoice.id],
  );

  function onSelectToken(mint: string) {
    requestQuote(mint);
  }

  function onSubmitCustom(e: React.FormEvent) {
    e.preventDefault();
    const m = customMint.trim();
    if (!isValidPubkey(m)) {
      setState({ kind: "error", message: "That doesn't look like a valid Solana token mint address." });
      return;
    }
    requestQuote(m);
  }

  return (
    <div className="space-y-5">
      <InvoiceHeader invoice={invoice} />

      {paid ? (
        <PaidPanel invoice={invoice} />
      ) : (
        <>
          <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-card">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-base font-semibold text-ink">Pay this invoice</h2>
                <p className="text-sm text-muted mt-1">
                  Choose the token you want to pay with. The amount locks for 5 minutes.
                </p>
              </div>
            </div>

            <TokenPicker
              selectedMint={state.kind === "quoted" ? state.data.quote.token_mint : state.kind === "quoting" ? state.mint : null}
              loading={state.kind === "quoting"}
              onSelect={onSelectToken}
            />

            <div className="mt-4">
              {!showCustom ? (
                <button
                  type="button"
                  onClick={() => setShowCustom(true)}
                  className="text-sm text-brand hover:text-brand-dark font-medium"
                >
                  Pay with a different token (paste mint address)
                </button>
              ) : (
                <form onSubmit={onSubmitCustom} className="flex gap-2">
                  <input
                    type="text"
                    value={customMint}
                    onChange={(e) => setCustomMint(e.target.value)}
                    placeholder="Paste SPL token mint address"
                    className="flex-1 min-w-0 rounded-xl border border-line bg-white px-3.5 py-3 text-sm font-mono text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
                    autoCapitalize="off"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                  <button
                    type="submit"
                    disabled={state.kind === "quoting"}
                    className="shrink-0 rounded-xl bg-ink px-4 py-3 text-sm font-semibold text-white hover:bg-slate-800 transition-colors disabled:opacity-60"
                  >
                    Quote
                  </button>
                </form>
              )}
            </div>

            {state.kind === "error" && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {state.message}
              </div>
            )}

            {state.kind === "quoting" && (
              <div className="mt-5 flex items-center gap-3 text-sm text-muted">
                <Spinner />
                <span>Fetching live price, safety checks, and liquidity estimate...</span>
              </div>
            )}
          </div>

          {state.kind === "quoted" && (
            <QuotePanel
              key={state.data.quote.id}
              data={state.data}
              onRefresh={() => requestQuote(state.data.quote.token_mint)}
            />
          )}
        </>
      )}
    </div>
  );
}

function InvoiceHeader({ invoice }: { invoice: Invoice }) {
  const usd = formatUsdMicros(invoice.usd_micros);
  const isUsd = invoice.currency === "USD";
  return (
    <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-card">
      <div className="flex items-start justify-between gap-4 mb-4">
        <div>
          <p className="text-xs font-semibold tracking-wide uppercase text-muted mb-1">Invoice</p>
          <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-ink">
            {formatFiatAmount(invoice.amount_fiat, invoice.currency)}
          </h1>
          {!isUsd && (
            <p className="mt-1 text-sm text-muted">
              Locked at <span className="font-medium text-ink">${usd} USD</span>
            </p>
          )}
        </div>
        <StatusPill status={invoice.status} />
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-sm">
        <div>
          <dt className="text-muted">From</dt>
          <dd className="font-medium text-ink mt-0.5">{invoice.freelancer_name}</dd>
        </div>
        <div>
          <dt className="text-muted">Bill to</dt>
          <dd className="font-medium text-ink mt-0.5">{invoice.client_name}</dd>
        </div>
        {invoice.description && (
          <div className="sm:col-span-2">
            <dt className="text-muted">For</dt>
            <dd className="font-medium text-ink mt-0.5">{invoice.description}</dd>
          </div>
        )}
        <div>
          <dt className="text-muted">Pay to</dt>
          <dd className="font-mono text-xs text-ink mt-0.5 break-all">
            {invoice.freelancer_wallet}
          </dd>
        </div>
        <div>
          <dt className="text-muted">Settlement</dt>
          <dd className="font-medium text-ink mt-0.5">
            {invoice.auto_convert_usdc ? (
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-brand" />
                Auto-convert to USDC
              </span>
            ) : (
              "Received as the token you pay with"
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-4 pt-4 border-t border-line/70 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          FX locked: 1 USD ={" "}
          {Number(invoice.fx_rate).toLocaleString("en-US", { maximumFractionDigits: 6 })}{" "}
          {invoice.currency}
        </span>
        <span className="hidden sm:inline">·</span>
        <span>USD value locked at creation (source of truth: {invoice.usd_micros.toLocaleString("en-US")} micros)</span>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: Invoice["status"] }) {
  if (status === "paid") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
        Paid
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-semibold text-amber-700">
      <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
      Pending
    </span>
  );
}

function TokenPicker({
  selectedMint,
  loading,
  onSelect,
}: {
  selectedMint: string | null;
  loading: boolean;
  onSelect: (mint: string) => void;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {KNOWN_TOKENS.map((t) => {
        const selected = selectedMint === t.mint;
        return (
          <button
            key={t.mint}
            type="button"
            onClick={() => onSelect(t.mint)}
            disabled={loading}
            className={[
              "flex items-center gap-2.5 rounded-xl border px-3 py-3 text-left transition-all",
              selected
                ? "border-brand bg-brand-light ring-1 ring-brand/30"
                : "border-line bg-white hover:border-slate-300 hover:bg-surface",
              loading ? "opacity-60 cursor-not-allowed" : "cursor-pointer",
            ].join(" ")}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={t.logo}
              alt=""
              width={28}
              height={28}
              className="w-7 h-7 rounded-full bg-slate-100 object-cover"
              loading="lazy"
            />
            <div className="min-w-0">
              <div className="text-sm font-semibold text-ink leading-tight">{t.symbol}</div>
              <div className="text-[11px] text-muted truncate">{t.name}</div>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function QuotePanel({
  data,
  onRefresh,
}: {
  data: QuoteResponse;
  onRefresh: () => void;
}) {
  const { quote, token, safety, liquidity, invoice } = data;
  const expiresAtMs = new Date(quote.expires_at).getTime();
  const [remainingMs, setRemainingMs] = useState(() => Math.max(0, expiresAtMs - Date.now()));

  useEffect(() => {
    function tick() {
      setRemainingMs(Math.max(0, expiresAtMs - Date.now()));
    }
    tick();
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [expiresAtMs]);

  const expired = remainingMs <= 0;
  const totalMs = 5 * 60 * 1000;
  const progress = Math.max(0, Math.min(1, remainingMs / totalMs));

  const origin = typeof window !== "undefined" ? window.location.origin : (process.env.NEXT_PUBLIC_APP_URL || "");
  const solanaPayUrl = `solana:${origin}/api/pay/${quote.id}`;
  const httpPayUrl = `${origin}/api/pay/${quote.id}`;

  const minutes = Math.floor(remainingMs / 60000);
  const seconds = Math.floor((remainingMs % 60000) / 1000);
  const countdown = `${minutes}:${seconds.toString().padStart(2, "0")}`;

  const isAutoConvert = invoice.auto_convert_usdc && quote.token_mint !== USDC_MINT;
  const isUsdc = quote.token_mint === USDC_MINT;

  return (
    <div className="rounded-2xl border border-line bg-white p-5 sm:p-6 shadow-card space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          {token.logoURI ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={token.logoURI}
              alt=""
              width={40}
              height={40}
              className="w-10 h-10 rounded-full bg-slate-100 object-cover"
            />
          ) : (
            <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-500">
              {token.symbol.slice(0, 4)}
            </div>
          )}
          <div>
            <p className="text-xs text-muted mb-0.5">You pay</p>
            <p className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
              {quote.token_amount_display}{" "}
              <span className="text-brand">{token.symbol}</span>
            </p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-xs text-muted mb-1">Rate lock</p>
          <div className={`font-mono text-lg font-semibold ${expired ? "text-red-600" : remainingMs < 60_000 ? "text-amber-600" : "text-ink"}`}>
            {expired ? "Expired" : countdown}
          </div>
        </div>
      </div>

      {/* Countdown bar */}
      <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full rounded-full transition-[width] duration-300 ${expired ? "bg-red-400" : remainingMs < 60_000 ? "bg-amber-400" : "bg-brand"}`}
          style={{ width: `${progress * 100}%` }}
        />
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          1 {token.symbol} = ${formatPrice(Number(token.priceUsd))}
        </span>
        <span className="hidden sm:inline">·</span>
        <span>Locked for 5 min</span>
        {isAutoConvert && (
          <>
            <span className="hidden sm:inline">·</span>
            <span className="text-brand font-medium">Auto-converts to USDC on payment</span>
          </>
        )}
      </div>

      {/* Safety + liquidity */}
      <div className="space-y-3">
        <SafetyBadge safety={safety} symbol={token.symbol} />
        <LiquidityWarning liquidity={liquidity} isUsdc={isUsdc} autoConvert={isAutoConvert} />
      </div>

      {expired ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-amber-900">This rate lock has expired.</p>
            <p className="text-xs text-amber-700 mt-0.5">Refresh to get a new locked amount at the latest price.</p>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center justify-center rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 transition-colors"
          >
            Refresh rate
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-[auto_1fr] items-start">
            <div className="order-2 sm:order-1 flex justify-center sm:justify-start">
              <div className="rounded-2xl border border-line bg-white p-3 inline-block">
                <QRCodeSVG
                  value={solanaPayUrl}
                  size={200}
                  level="M"
                  includeMargin={false}
                  bgColor="#ffffff"
                  fgColor="#0f172a"
                />
              </div>
            </div>
            <div className="order-1 sm:order-2 space-y-3">
              <div>
                <p className="text-sm font-semibold text-ink">Pay from your wallet</p>
                <p className="text-xs text-muted mt-1 leading-relaxed">
                  On mobile, tap the button to open Phantom or Solflare. On desktop, scan the QR code with your wallet.
                  The transaction sends the exact locked amount.
                </p>
              </div>
              <a
                href={solanaPayUrl}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-brand px-5 py-3.5 text-sm font-semibold text-white hover:bg-brand-dark transition-colors"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M7 7h10v10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M7 17L17 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                Open in wallet
              </a>
              <p className="text-[11px] text-muted leading-relaxed">
                Works with Phantom, Solflare, and other Solana Pay wallets.
                {isAutoConvert && " Your payment will be auto-converted to USDC for the freelancer."}
              </p>
            </div>
          </div>

          <details className="text-xs text-muted">
            <summary className="cursor-pointer hover:text-ink">Payment details</summary>
            <div className="mt-2 rounded-xl bg-surface border border-line p-3 space-y-1.5 font-mono break-all">
              <p><span className="font-sans text-muted">Solana Pay URL: </span>{solanaPayUrl}</p>
              <p><span className="font-sans text-muted">Transaction endpoint: </span>{httpPayUrl}</p>
              <p><span className="font-sans text-muted">Reference: </span>{quote.reference_key}</p>
              <p><span className="font-sans text-muted">Quote expires: </span>{new Date(quote.expires_at).toLocaleString()}</p>
            </div>
          </details>
        </div>
      )}

      <p className="text-[11px] text-muted">
        Price, safety and liquidity data by{" "}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2 hover:text-ink"
        >
          CoinGecko API
        </a>
        . Execution loss estimate via Jupiter.
      </p>
    </div>
  );
}

function formatPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) return "—";
  if (price >= 1) return price.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  if (price >= 0.01) return price.toLocaleString("en-US", { minimumFractionDigits: 4, maximumFractionDigits: 6 });
  if (price >= 0.0001) return price.toLocaleString("en-US", { minimumFractionDigits: 6, maximumFractionDigits: 8 });
  return price.toExponential(4);
}

function SafetyBadge({ safety, symbol }: { safety: QuoteResponse["safety"]; symbol: string }) {
  const gt = safety.gtScore;
  const gtColor =
    gt === null
      ? "bg-slate-100 text-slate-600 border-slate-200"
      : gt >= 70
        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
        : gt >= 40
          ? "bg-amber-50 text-amber-700 border-amber-200"
          : "bg-red-50 text-red-700 border-red-200";

  const gtLabel = gt === null ? "N/A" : gt.toFixed(0);

  return (
    <div className="rounded-xl border border-line bg-surface/50 p-4">
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <p className="text-sm font-semibold text-ink">Token safety</p>
          <p className="text-[11px] text-muted mt-0.5">
            Checks from CoinGecko for {symbol}
          </p>
        </div>
        <div className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${gtColor}`}>
          <span className="text-[10px] font-semibold uppercase tracking-wide">GT Score</span>
          <span className="text-sm font-bold">{gtLabel}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <SafetyRow
          label="Mint authority"
          ok={safety.mintAuthority === null}
          value={safety.mintAuthority ? `Active (${shortAddr(safety.mintAuthority)})` : "Revoked"}
          note={safety.mintAuthority ? "Issuer can mint more tokens" : "No one can mint more"}
        />
        <SafetyRow
          label="Freeze authority"
          ok={safety.freezeAuthority === null}
          value={safety.freezeAuthority ? `Active (${shortAddr(safety.freezeAuthority)})` : "Revoked"}
          note={safety.freezeAuthority ? "Issuer can freeze token accounts" : "No one can freeze your tokens"}
        />
        <SafetyRow
          label="Honeypot"
          ok={safety.isHoneypot === false || safety.isHoneypot === null}
          value={
            safety.isHoneypot === true
              ? "Flagged"
              : safety.isHoneypot === false
                ? "No"
                : "Unknown"
          }
          note={
            safety.isHoneypot === true
              ? "Token may not be sellable"
              : safety.isHoneypot === false
                ? "No honeypot flag detected"
                : "No data available"
          }
        />
        <SafetyRow
          label="Top 10 holders"
          ok={safety.top10HolderPct === null ? null : safety.top10HolderPct < 50}
          value={safety.top10HolderPct === null ? "Unknown" : `${safety.top10HolderPct.toFixed(1)}%`}
          note={
            safety.top10HolderPct === null
              ? "Holder data unavailable"
              : safety.top10HolderPct >= 70
                ? "Very concentrated — higher dump risk"
                : safety.top10HolderPct >= 50
                  ? "Concentrated — moderate risk"
                  : "Reasonably distributed"
          }
        />
      </div>

      {safety.flags.length > 0 && (
        <div className="mt-3 space-y-1.5">
          {safety.flags.map((f, i) => (
            <div key={i} className="flex items-start gap-2 text-[11px] text-amber-800">
              <span className="mt-0.5 shrink-0">⚠</span>
              <span>{f}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function SafetyRow({
  label,
  ok,
  value,
  note,
}: {
  label: string;
  ok: boolean | null;
  value: string;
  note: string;
}) {
  const dot =
    ok === null
      ? "bg-slate-300"
      : ok
        ? "bg-emerald-500"
        : "bg-amber-500";
  const warn = ok === false;
  return (
    <div className="rounded-lg bg-white border border-line/70 px-3 py-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs text-muted">{label}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
          <span className={`text-xs font-medium ${warn ? "text-amber-700" : "text-ink"}`}>{value}</span>
        </span>
      </div>
      <p className="text-[11px] text-muted mt-1 leading-snug">{note}</p>
    </div>
  );
}

function LiquidityWarning({
  liquidity,
  isUsdc,
  autoConvert,
}: {
  liquidity: QuoteResponse["liquidity"];
  isUsdc: boolean;
  autoConvert: boolean;
}) {
  const loss = liquidity.executionLossBps;
  const impact = liquidity.priceImpactBps;
  const hasNumbers = loss !== null || impact !== null;

  let level: "green" | "amber" | "red" = "green";
  if (liquidity.warning === "high" || (loss !== null && loss > 500)) level = "red";
  else if (liquidity.warning === "moderate" || (loss !== null && loss > 100)) level = "amber";

  const styles = {
    green: {
      wrap: "border-emerald-200 bg-emerald-50/60",
      dot: "bg-emerald-500",
      title: "text-emerald-900",
      body: "text-emerald-800",
    },
    amber: {
      wrap: "border-amber-200 bg-amber-50",
      dot: "bg-amber-500",
      title: "text-amber-900",
      body: "text-amber-800",
    },
    red: {
      wrap: "border-red-200 bg-red-50",
      dot: "bg-red-500",
      title: "text-red-900",
      body: "text-red-800",
    },
  }[level];

  const title =
    isUsdc
      ? "No conversion loss"
      : level === "red"
        ? "Thin liquidity — high execution loss"
        : level === "amber"
          ? "Moderate liquidity"
          : "Good liquidity";

  return (
    <div className={`rounded-xl border p-4 ${styles.wrap}`}>
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${styles.dot}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={`text-sm font-semibold ${styles.title}`}>{title}</p>
            {hasNumbers && (
              <span className={`text-xs font-mono ${styles.body}`}>
                {loss !== null ? `${loss.toFixed(0)} bps` : `${impact?.toFixed(0)} bps impact`}
              </span>
            )}
          </div>

          <div className={`mt-1.5 text-xs leading-relaxed space-y-1.5 ${styles.body}`}>
            {isUsdc ? (
              <p>USDC is a dollar stablecoin. No swap or conversion needed for this amount.</p>
            ) : (
              <>
                {loss !== null ? (
                  <p>
                    <span className="font-semibold">
                      Estimated execution loss: {loss.toFixed(0)} bps ({(loss / 100).toFixed(2)}%)
                    </span>
                    {impact !== null && impact !== loss && (
                      <span className="opacity-80"> (price impact: {impact.toFixed(0)} bps)</span>
                    )}
                    .
                    {liquidity.estimatedOutputUsd && (
                      <>
                        {" "}
                        Swapping this locked amount to USDC would return about{" "}
                        <span className="font-semibold">${liquidity.estimatedOutputUsd} USDC</span>{" "}
                        right now.
                      </>
                    )}
                  </p>
                ) : (
                  <p>
                    <span className="font-semibold">Estimated execution loss: unavailable.</span>{" "}
                    We couldn&apos;t get a reliable swap quote for this token.
                  </p>
                )}

                {liquidity.warningMessage && <p>{liquidity.warningMessage}</p>}

                {!liquidity.routeFound && !liquidity.warningMessage && (
                  <p>
                    No swap route found. This token may be illiquid or hard to convert.
                  </p>
                )}

                {autoConvert ? (
                  <p className="opacity-80">
                    Auto-convert is on: the freelancer will receive USDC. The loss above is an
                    estimate of the swap cost for this payment.
                  </p>
                ) : (
                  <p className="opacity-80">
                    The freelancer will receive this token directly. The loss above estimates what
                    it would cost to convert it to USDC now.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PaidPanel({ invoice }: { invoice: Invoice }) {
  const explorer = invoice.paid_signature
    ? `https://explorer.solana.com/tx/${invoice.paid_signature}`
    : null;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-white p-6 sm:p-8 shadow-card">
      <div className="flex items-center gap-3 mb-5">
        <div className="w-11 h-11 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </div>
        <div>
          <h2 className="text-xl font-semibold text-ink">Payment received</h2>
          <p className="text-sm text-muted">This invoice has been paid.</p>
        </div>
      </div>

      <div className="rounded-xl bg-surface border border-line p-4 space-y-2 text-sm">
        {invoice.paid_amount_display && (
          <div className="flex justify-between gap-4">
            <span className="text-muted">Amount paid</span>
            <span className="font-medium text-ink text-right">{invoice.paid_amount_display}</span>
          </div>
        )}
        {invoice.paid_at && (
          <div className="flex justify-between gap-4">
            <span className="text-muted">Paid at</span>
            <span className="font-medium text-ink text-right">
              {new Date(invoice.paid_at).toLocaleString()}
            </span>
          </div>
        )}
        {invoice.paid_signature && (
          <div className="flex justify-between gap-4">
            <span className="text-muted">Transaction</span>
            <span className="font-mono text-xs text-ink text-right break-all">
              {shortAddr(invoice.paid_signature)}
            </span>
          </div>
        )}
      </div>

      {explorer && (
        <a
          href={explorer}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark transition-colors"
        >
          View on Solana Explorer
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M7 7h10v10M7 17L17 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        </a>
      )}
    </div>
  );
}

function Spinner() {
  return (
    <svg className="animate-spin h-4 w-4 text-brand" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v3a5 5 0 00-5 5H4z" />
    </svg>
  );
}
