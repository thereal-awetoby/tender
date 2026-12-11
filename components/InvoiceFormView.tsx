import type { FormEvent, ReactNode } from 'react';
import CoinGeckoCredit from './CoinGeckoCredit';
import InvoicePreview from './InvoicePreview';
import { ArrowIcon } from './icons';
import { FIAT_CURRENCIES, FIAT_SYMBOLS, type FiatCurrency } from '@/lib/config';
import { dueDateIn } from '@/lib/accounting';
import { formatDate, formatFiat, formatRate, formatUsdMicros } from '@/lib/format';
import { usdMicrosFromFiat } from '@/lib/rate-lock';
import type { FiatRates } from '@/lib/types';

export interface InvoiceFormValues {
  freelancerName: string;
  clientName: string;
  description: string;
  currency: FiatCurrency;
  amount: string;
  autoConvert: boolean;
  /** 0 means due on receipt. */
  dueInDays: number;
}

export const DUE_OPTIONS = [
  { days: 0, label: 'On receipt' },
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
];

const AMOUNT = /^\d{1,12}(\.\d{1,2})?$/;

/** "150000.5" -> "150,000.5" for display; the stored value has no commas. */
export function groupAmount(value: string): string {
  const [int, frac] = value.split('.');
  const grouped = int.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac === undefined ? grouped : `${grouped}.${frac}`;
}

/** Keep digits and the first dot, at most 2 decimals. */
export function cleanAmount(input: string): string {
  const [int, ...rest] = input.replace(/[^\d.]/g, '').split('.');
  return rest.length ? `${int}.${rest.join('').slice(0, 2)}` : int;
}

/** Derived state shared by the form view and its container. */
export function formState(values: InvoiceFormValues, rates: FiatRates | null, walletAddress: string | null) {
  const rate = values.currency === 'USD' ? '1' : (rates?.perUsd[values.currency] ?? null);
  const ratesMissing = values.currency !== 'USD' && !rate;
  const validAmount = AMOUNT.test(values.amount) && Number(values.amount) > 0;
  const usdMicros = validAmount && rate ? usdMicrosFromFiat(values.amount, rate) : null;
  const canSubmit =
    !!walletAddress && validAmount && !ratesMissing && !!values.freelancerName.trim() && !!values.description.trim();
  return { rate, ratesMissing, validAmount, usdMicros, canSubmit };
}

export default function InvoiceFormView({
  values,
  onChange,
  walletAddress,
  walletSlot,
  walletNote,
  addressSlot,
  clientSuggestions = [],
  templatesSlot,
  saveSlot,
  rates,
  submitting,
  error,
  onSubmit,
}: {
  values: InvoiceFormValues;
  onChange: (patch: Partial<InvoiceFormValues>) => void;
  /** Where payments go: the connected wallet or a pasted address. */
  walletAddress: string | null;
  walletSlot: ReactNode;
  /** Replaces the line under "Get paid to". */
  walletNote?: string;
  /** Pasting an address instead of connecting, shown under the wallet row. */
  addressSlot?: ReactNode;
  /** Clients from earlier invoices, offered as the client name is typed. */
  clientSuggestions?: string[];
  /** Saved templates (or a prompt to sign in), shown above the fields. */
  templatesSlot?: ReactNode;
  /** "Save as a template" switch, shown under the USDC switch. */
  saveSlot?: ReactNode;
  rates: FiatRates | null;
  submitting: boolean;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
}) {
  const { rate, ratesMissing, usdMicros, canSubmit } = formState(values, rates, walletAddress);
  const { currency } = values;

  let hint = 'The dollar value locks when you create the invoice.';
  if (usdMicros != null && rate) {
    hint =
      currency === 'USD'
        ? `Locks at ${formatFiat(values.amount, 'USD')} when you create the invoice.`
        : `Locks at ${formatUsdMicros(usdMicros)} (${formatRate(rate, currency)}) when you create the invoice.`;
  }

  return (
    <div className="app-grid">
      <div className="card app-main">
        <div className="wallet-block">
          <div className="wallet-row">
            <div>
              <p className="t">Get paid to</p>
              <p className="d">
                {walletNote ??
                  (walletAddress
                    ? 'Every payment on this invoice goes to this wallet.'
                    : 'Connect the wallet that should receive the money.')}
              </p>
            </div>
            {walletSlot}
          </div>
          {addressSlot}
        </div>

        {templatesSlot}

        <form className="form" onSubmit={onSubmit}>
          <div className="field">
            <label className="label" htmlFor="f-name">
              Your name or business
            </label>
            <input
              id="f-name"
              className="input"
              value={values.freelancerName}
              onChange={(e) => onChange({ freelancerName: e.target.value })}
              maxLength={80}
              placeholder="Ada Okafor Studio"
              autoComplete="organization"
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="f-client">
              Client <span className="opt">Optional</span>
            </label>
            <input
              id="f-client"
              className="input"
              value={values.clientName}
              onChange={(e) => onChange({ clientName: e.target.value })}
              maxLength={80}
              placeholder="Northwind Ltd"
              list={clientSuggestions.length > 0 ? 'f-client-list' : undefined}
              autoComplete="off"
            />
            {clientSuggestions.length > 0 && (
              <datalist id="f-client-list">
                {clientSuggestions.map((name) => (
                  <option key={name} value={name} />
                ))}
              </datalist>
            )}
          </div>

          <div className="field">
            <label className="label" htmlFor="f-desc">
              What is this for?
            </label>
            <textarea
              id="f-desc"
              className="input"
              value={values.description}
              onChange={(e) => onChange({ description: e.target.value })}
              maxLength={280}
              placeholder="Brand identity, final files"
            />
          </div>

          <div className="field">
            <span className="label">Amount</span>
            <div className="seg" role="radiogroup" aria-label="Currency">
              {FIAT_CURRENCIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={c === currency}
                  className={c === currency ? 'on' : undefined}
                  onClick={() => onChange({ currency: c })}
                >
                  {c}
                </button>
              ))}
            </div>
            <label className="amount-field">
              <span className="sym">{FIAT_SYMBOLS[currency]}</span>
              <input
                inputMode="decimal"
                placeholder="0.00"
                value={groupAmount(values.amount)}
                onChange={(e) => onChange({ amount: cleanAmount(e.target.value) })}
                aria-label={`Amount in ${currency}`}
              />
              <span className="code">{currency}</span>
            </label>
            {ratesMissing ? (
              <p className="notice">
                Live {currency} rates from CoinGecko are unavailable right now, so this invoice can&apos;t be locked.
                Invoice in USD, or reload in a minute.
              </p>
            ) : (
              <p className="hint">{hint}</p>
            )}
          </div>

          <div className="field">
            <span className="label">Payment due</span>
            <div className="seg" role="radiogroup" aria-label="Payment due">
              {DUE_OPTIONS.map((o) => (
                <button
                  key={o.days}
                  type="button"
                  role="radio"
                  aria-checked={o.days === values.dueInDays}
                  className={o.days === values.dueInDays ? 'on' : undefined}
                  onClick={() => onChange({ dueInDays: o.days })}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <p className="hint">
              {values.dueInDays > 0
                ? `Due by ${formatDate(dueDateIn(values.dueInDays))}. After that it shows as overdue.`
                : 'Due as soon as your client opens it.'}
            </p>
          </div>

          <label className="switch-row">
            <span>
              <span className="t">Receive USDC</span>
              <span className="d">
                Whatever token your client pays with is swapped to USDC inside the payment, so you get the exact
                invoice value.
              </span>
            </span>
            <span className="switch">
              <input
                type="checkbox"
                role="switch"
                checked={values.autoConvert}
                onChange={(e) => onChange({ autoConvert: e.target.checked })}
              />
              <span />
            </span>
          </label>

          {saveSlot}

          {error && <p className="form-error">{error}</p>}

          <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!canSubmit || submitting}>
            {submitting ? (
              <>
                <span className="spinner" />
                Creating invoice
              </>
            ) : (
              <>
                Create invoice
                <ArrowIcon />
              </>
            )}
          </button>

          {currency !== 'USD' && <CoinGeckoCredit />}
        </form>
      </div>

      <aside className="app-aside">
        <p className="aside-label">What your client sees</p>
        <InvoicePreview
          freelancerName={values.freelancerName}
          description={values.description}
          currency={currency}
          amount={values.amount}
          rate={rate}
          usdMicros={usdMicros}
          autoConvert={values.autoConvert}
          dueInDays={values.dueInDays}
        />
      </aside>
    </div>
  );
}
