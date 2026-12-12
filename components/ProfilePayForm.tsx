'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import CoinGeckoCredit from './CoinGeckoCredit';
import { ArrowIcon } from './icons';
import { cleanAmount, groupAmount } from './InvoiceFormView';
import { BASE_PATH, FIAT_CURRENCIES, FIAT_SYMBOLS, type FiatCurrency } from '@/lib/config';
import { formatFiat } from '@/lib/format';
import type { PublicTemplate } from '@/lib/types';

/** On a freelancer's public page: pick a service or enter an amount, then go to the normal checkout. */
export default function ProfilePayForm({
  username,
  displayName,
  services,
  defaultCurrency,
}: {
  username: string;
  displayName: string;
  services: PublicTemplate[];
  defaultCurrency: FiatCurrency;
}) {
  const router = useRouter();
  const [clientName, setClientName] = useState('');
  const [currency, setCurrency] = useState<FiatCurrency>(defaultCurrency);
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canPay = Number(amount) > 0 && description.trim().length > 0 && !busy;

  async function start(body: Record<string, unknown>, key: string) {
    setBusy(key);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/profile/${username}/invoice`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...body, clientName }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not start the payment.');
      router.push(`/pay/${json.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start the payment.');
      setBusy(null);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (canPay) void start({ currency, amount, description }, 'custom');
  }

  return (
    <section className="card pay-card">
      <div className="field">
        <label className="label" htmlFor="c-name">
          Your name <span className="opt">Optional</span>
        </label>
        <input
          id="c-name"
          className="input"
          value={clientName}
          onChange={(e) => setClientName(e.target.value)}
          maxLength={80}
          placeholder={`So ${displayName} knows who paid`}
          autoComplete="name"
        />
      </div>

      {services.length > 0 && (
        <div className="services">
          <p className="label">Services</p>
          <ul>
            {services.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="service"
                  onClick={() => start({ templateId: s.id }, s.id)}
                  disabled={!!busy}
                >
                  <span className="t">{s.description}</span>
                  <span className="v">{formatFiat(s.fiatAmount, s.currency)}</span>
                  {busy === s.id ? <span className="spinner" /> : <ArrowIcon />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <form className="form" onSubmit={onSubmit}>
        {services.length > 0 && <p className="divider">or pay a custom amount</p>}
        <div className="field">
          <span className="label">Amount</span>
          <div className="seg" role="group" aria-label="Currency">
            {FIAT_CURRENCIES.map((c) => (
              <button
                key={c}
                type="button"
                className={currency === c ? 'on' : undefined}
                aria-pressed={currency === c}
                onClick={() => setCurrency(c)}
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
              value={groupAmount(amount)}
              onChange={(e) => setAmount(cleanAmount(e.target.value))}
              aria-label={`Amount in ${currency}`}
            />
            <span className="code">{currency}</span>
          </label>
        </div>
        <div className="field">
          <label className="label" htmlFor="c-for">
            What is this for?
          </label>
          <input
            id="c-for"
            className="input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={280}
            placeholder="Consultation, 1 hour"
          />
        </div>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-lg btn-block" disabled={!canPay}>
          {busy === 'custom' ? (
            <>
              <span className="spinner" />
              Locking the value
            </>
          ) : (
            <>
              Continue to payment
              <ArrowIcon />
            </>
          )}
        </button>
      </form>

      <div className="card-foot">
        <CoinGeckoCredit />
      </div>
    </section>
  );
}
