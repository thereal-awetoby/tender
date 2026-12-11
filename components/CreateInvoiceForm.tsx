'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@solana/wallet-adapter-react';
import InvoiceFormView, { formState, type InvoiceFormValues } from './InvoiceFormView';
import { useSignIn } from './SignIn';
import TemplatePicker from './TemplatePicker';
import WalletButton from './WalletButton';
import type { FiatRates, PublicTemplate } from '@/lib/types';

const EMPTY: InvoiceFormValues = {
  freelancerName: '',
  clientName: '',
  description: '',
  currency: 'USD',
  amount: '',
  autoConvert: false,
};

function fromTemplate(t: PublicTemplate): Partial<InvoiceFormValues> {
  return {
    description: t.description,
    currency: t.currency,
    amount: String(Number(t.fiatAmount)),
    autoConvert: t.autoConvert,
  };
}

export default function CreateInvoiceForm({
  rates,
  signedInWallet = null,
  templates = [],
  profileName = null,
  initialTemplateId = null,
}: {
  rates: FiatRates | null;
  signedInWallet?: string | null;
  templates?: PublicTemplate[];
  profileName?: string | null;
  initialTemplateId?: string | null;
}) {
  const router = useRouter();
  const { publicKey } = useWallet();
  const walletAddress = publicKey ? publicKey.toBase58() : null;
  const signedIn = !!walletAddress && walletAddress === signedInWallet;
  const { signIn, busy: signingIn } = useSignIn();

  const initialTemplate = templates.find((t) => t.id === initialTemplateId) ?? null;
  const [values, setValues] = useState<InvoiceFormValues>(() => ({
    ...EMPTY,
    freelancerName: profileName ?? '',
    ...(initialTemplate ? fromTemplate(initialTemplate) : {}),
  }));
  const [templateId, setTemplateId] = useState<string | null>(initialTemplate?.id ?? null);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onChange(patch: Partial<InvoiceFormValues>) {
    setValues((v) => ({ ...v, ...patch }));
    // Editing what a template filled in makes it a new invoice.
    if (patch.description !== undefined || patch.amount !== undefined || patch.currency !== undefined) {
      setTemplateId(null);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!walletAddress || submitting || !formState(values, rates, walletAddress).canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch('/api/invoices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient: walletAddress, ...values }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create the invoice.');
      if (saveTemplate && signedIn && !templateId) {
        await fetch('/api/templates', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            description: values.description,
            currency: values.currency,
            amount: values.amount,
            autoConvert: values.autoConvert,
          }),
        }).catch(() => undefined);
      }
      router.push(`/pay/${json.id}?created=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create the invoice.');
      setSubmitting(false);
    }
  }

  let templatesSlot = null;
  if (walletAddress && signedIn && templates.length > 0) {
    templatesSlot = (
      <TemplatePicker
        templates={templates}
        selected={templateId}
        onPick={(t) => {
          setValues((v) => ({ ...v, ...fromTemplate(t) }));
          setTemplateId(t.id);
          setSaveTemplate(false);
        }}
      />
    );
  } else if (walletAddress && !signedIn) {
    templatesSlot = (
      <div className="templates-hint">
        <p>Sign in to reuse saved invoices and keep a history.</p>
        <button type="button" className="text-btn" onClick={signIn} disabled={signingIn}>
          {signingIn ? 'Confirm in wallet' : 'Sign in'}
        </button>
      </div>
    );
  }

  const saveSlot =
    signedIn && !templateId ? (
      <label className="switch-row">
        <span>
          <span className="t">Save as a template</span>
          <span className="d">Reuse this description and amount next time. It also appears on your Pay Me page.</span>
        </span>
        <span className="switch">
          <input type="checkbox" role="switch" checked={saveTemplate} onChange={(e) => setSaveTemplate(e.target.checked)} />
          <span />
        </span>
      </label>
    ) : null;

  return (
    <InvoiceFormView
      values={values}
      onChange={onChange}
      walletAddress={walletAddress}
      walletSlot={<WalletButton />}
      templatesSlot={templatesSlot}
      saveSlot={saveSlot}
      rates={rates}
      submitting={submitting}
      error={error}
      onSubmit={onSubmit}
    />
  );
}
