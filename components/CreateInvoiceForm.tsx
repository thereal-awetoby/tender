"use client";

import { useState } from "react";
import { isValidPubkey } from "@/lib/solana-address";

type Currency = "USD" | "NGN" | "EUR" | "GBP";

const CURRENCIES: { value: Currency; label: string; symbol: string }[] = [
  { value: "USD", label: "USD", symbol: "$" },
  { value: "NGN", label: "NGN", symbol: "₦" },
  { value: "EUR", label: "EUR", symbol: "€" },
  { value: "GBP", label: "GBP", symbol: "£" },
];

interface CreatedInvoice {
  id: string;
  payUrl: string;
  currency: Currency;
  amount_fiat: string;
  usd_micros: number;
  fx_rate: string;
  freelancer_name: string;
  client_name: string;
}

export default function CreateInvoiceForm() {
  const [freelancerName, setFreelancerName] = useState("");
  const [clientName, setClientName] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [wallet, setWallet] = useState("");
  const [autoConvert, setAutoConvert] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<CreatedInvoice | null>(null);
  const [copied, setCopied] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmedWallet = wallet.trim();
    const trimmedAmount = amount.trim();

    if (!freelancerName.trim()) return setError("Enter your name.");
    if (!clientName.trim()) return setError("Enter your client's name.");
    if (!trimmedAmount || !/^\d+(\.\d{1,2})?$/.test(trimmedAmount) || Number(trimmedAmount) <= 0) {
      return setError("Enter a valid amount (up to 2 decimal places).");
    }
    if (!isValidPubkey(trimmedWallet)) {
      return setError("Enter a valid Solana wallet address.");
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          freelancerName: freelancerName.trim(),
          clientName: clientName.trim(),
          description: description.trim(),
          currency,
          amount: trimmedAmount,
          freelancerWallet: trimmedWallet,
          autoConvertUsdc: autoConvert,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create invoice.");
      }
      setCreated({
        id: data.invoice.id,
        payUrl: data.payUrl,
        currency: data.invoice.currency,
        amount_fiat: data.invoice.amount_fiat,
        usd_micros: data.invoice.usd_micros,
        fx_rate: data.invoice.fx_rate,
        freelancer_name: data.invoice.freelancer_name,
        client_name: data.invoice.client_name,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSubmitting(false);
    }
  }

  async function copyLink() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.payUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const el = document.createElement("textarea");
      el.value = created.payUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  if (created) {
    const usd = (Number(created.usd_micros) / 1_000_000).toFixed(2);
    return (
      <div className="rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-card">
        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-full bg-emerald-50 text-ok flex items-center justify-center">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 6L9 17l-5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-semibold text-ink">Invoice created</h2>
            <p className="text-sm text-muted">The USD value is locked. Share this link with your client.</p>
          </div>
        </div>

        <div className="rounded-xl bg-surface border border-line p-4 mb-5 space-y-2">
          <div className="flex justify-between text-sm gap-4">
            <span className="text-muted">To</span>
            <span className="font-medium text-ink text-right">{created.client_name}</span>
          </div>
          <div className="flex justify-between text-sm gap-4">
            <span className="text-muted">Amount</span>
            <span className="font-medium text-ink text-right">
              {created.amount_fiat} {created.currency}
              {created.currency !== "USD" && (
                <span className="text-muted font-normal"> (${usd} USD)</span>
              )}
            </span>
          </div>
          <div className="flex justify-between text-sm gap-4">
            <span className="text-muted">FX rate locked</span>
            <span className="font-mono text-xs text-ink text-right">
              1 USD = {Number(created.fx_rate).toLocaleString("en-US", { maximumFractionDigits: 6 })} {created.currency}
            </span>
          </div>
        </div>

        <label className="block text-sm font-medium text-ink mb-2">Payment link</label>
        <div className="flex gap-2">
          <input
            readOnly
            value={created.payUrl}
            className="flex-1 min-w-0 rounded-xl border border-line bg-surface px-3 py-3 text-sm text-ink font-mono"
            onFocus={(e) => e.target.select()}
          />
          <button
            type="button"
            onClick={copyLink}
            className="shrink-0 inline-flex items-center justify-center rounded-xl bg-brand px-4 py-3 text-sm font-semibold text-white hover:bg-brand-dark transition-colors"
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>

        <div className="mt-6 flex flex-col sm:flex-row gap-3">
          <a
            href={created.payUrl}
            className="inline-flex items-center justify-center rounded-xl border border-line bg-white px-5 py-3 text-sm font-semibold text-ink hover:bg-surface transition-colors"
          >
            Open payment page
          </a>
          <button
            type="button"
            onClick={() => {
              setCreated(null);
              setAmount("");
              setDescription("");
              setClientName("");
              setError(null);
            }}
            className="inline-flex items-center justify-center rounded-xl px-5 py-3 text-sm font-semibold text-muted hover:text-ink transition-colors"
          >
            Create another
          </button>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="rounded-2xl border border-line bg-white p-6 sm:p-8 shadow-card space-y-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Your name" htmlFor="freelancerName">
          <input
            id="freelancerName"
            type="text"
            required
            maxLength={80}
            value={freelancerName}
            onChange={(e) => setFreelancerName(e.target.value)}
            placeholder="e.g. Adaeze Okonkwo"
            className={inputClass}
            autoComplete="name"
          />
        </Field>
        <Field label="Client name" htmlFor="clientName">
          <input
            id="clientName"
            type="text"
            required
            maxLength={80}
            value={clientName}
            onChange={(e) => setClientName(e.target.value)}
            placeholder="e.g. Acme Inc."
            className={inputClass}
          />
        </Field>
      </div>

      <Field label="What is this for?" htmlFor="description" hint="A short description of the work.">
        <input
          id="description"
          type="text"
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="e.g. Website redesign — milestone 1"
          className={inputClass}
        />
      </Field>

      <div>
        <label className="block text-sm font-medium text-ink mb-1.5">Amount</label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <input
              id="amount"
              type="text"
              inputMode="decimal"
              required
              value={amount}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "" || /^\d*\.?\d{0,2}$/.test(v)) setAmount(v);
              }}
              placeholder="0.00"
              className={`${inputClass} pr-16`}
            />
            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-muted pointer-events-none">
              {currency}
            </span>
          </div>
          <select
            id="currency"
            value={currency}
            onChange={(e) => setCurrency(e.target.value as Currency)}
            className="rounded-xl border border-line bg-white px-3 py-3 text-sm text-ink font-medium focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand"
            aria-label="Currency"
          >
            {CURRENCIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.symbol} {c.label}
              </option>
            ))}
          </select>
        </div>
        <p className="mt-1.5 text-xs text-muted">
          The USD value is locked at the live CoinGecko rate when you create the invoice.
        </p>
      </div>

      <Field label="Your Solana wallet address" htmlFor="wallet" hint="Payments go directly here. Non-custodial.">
        <input
          id="wallet"
          type="text"
          required
          value={wallet}
          onChange={(e) => setWallet(e.target.value)}
          placeholder="e.g. 7xKX...your address"
          className={`${inputClass} font-mono text-[13px]`}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
      </Field>

      <div className="rounded-xl border border-line bg-surface/60 p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={autoConvert}
            onChange={(e) => setAutoConvert(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-line text-brand focus:ring-brand/30"
          />
          <div>
            <span className="block text-sm font-medium text-ink">
              Auto-convert to USDC
            </span>
            <span className="block text-xs text-muted mt-0.5 leading-relaxed">
              When on, whatever token your client pays with is swapped to USDC and delivered to
              your wallet in the same transaction (via Jupiter). You always receive USDC.
            </span>
          </div>
        </label>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
      >
        {submitting ? "Locking rate & creating invoice..." : "Create invoice"}
      </button>

      <p className="text-[11px] text-muted text-center leading-relaxed">
        By creating an invoice you lock the USD value at the current CoinGecko exchange rate.
        Rate data by{" "}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          className="underline underline-offset-2"
        >
          CoinGecko API
        </a>
        .
      </p>
    </form>
  );
}

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3.5 py-3 text-sm text-ink placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand transition-shadow";

function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="block text-sm font-medium text-ink mb-1.5">
        {label}
      </label>
      {children}
      {hint && <p className="mt-1.5 text-xs text-muted">{hint}</p>}
    </div>
  );
}
