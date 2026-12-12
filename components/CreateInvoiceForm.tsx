'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useWallet } from '@solana/wallet-adapter-react';
import InvoiceFormView, { formState, type InvoiceFormValues } from './InvoiceFormView';
import { useSignIn } from './SignIn';
import TemplatePicker from './TemplatePicker';
import WalletButton from './WalletButton';
import type { FiatRates, PublicTemplate } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

const ADDRESS = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

const EMPTY: InvoiceFormValues = {
  freelancerName: '',
  clientName: '',
  description: '',
  currency: 'USD',
  amount: '',
  autoConvert: false,
  dueInDays: 0,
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
  initialValues = null,
  prefill = null,
  clientNames = [],
}: {
  rates: FiatRates | null;
  signedInWallet?: string | null;
  templates?: PublicTemplate[];
  profileName?: string | null;
  initialTemplateId?: string | null;
  /** Fields of an earlier invoice, when duplicating it. */
  initialValues?: InvoiceFormValues | null;
  /** Some fields filled from a link, e.g. "Invoice this amount" on the rates page. */
  prefill?: Partial<InvoiceFormValues> | null;
  /** Clients from the signed-in freelancer's earlier invoices, newest first. */
  clientNames?: string[];
}) {
  const router = useRouter();
  const { publicKey } = useWallet();
  const walletAddress = publicKey ? publicKey.toBase58() : null;
  const signedIn = !!walletAddress && walletAddress === signedInWallet;
  const { signIn, busy: signingIn } = useSignIn();

  const initialTemplate = templates.find((t) => t.id === initialTemplateId) ?? null;
  const [values, setValues] = useState<InvoiceFormValues>(
    () =>
      initialValues ?? {
        ...EMPTY,
        freelancerName: profileName ?? '',
        ...(initialTemplate ? fromTemplate(initialTemplate) : {}),
        ...prefill,
      },
  );
  const [templateId, setTemplateId] = useState<string | null>(initialTemplate?.id ?? null);
  const [saveTemplate, setSaveTemplate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // No wallet in this browser (a phone, say): the freelancer can paste where to get paid.
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState('');
  const pastedAddress = pasted.replace(/\s+/g, '');
  const pastedValid = ADDRESS.test(pastedAddress);
  const recipient = walletAddress ?? (pasting && pastedValid ? pastedAddress : null);

  function onChange(patch: Partial<InvoiceFormValues>) {
    setValues((v) => ({ ...v, ...patch }));
    // Editing what a template filled in makes it a new invoice.
    if (patch.description !== undefined || patch.amount !== undefined || patch.currency !== undefined) {
      setTemplateId(null);
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!recipient || submitting || !formState(values, rates, recipient).canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/invoices`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient, ...values }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not create the invoice.');
      if (saveTemplate && signedIn && !templateId) {
        await fetch(`${BASE_PATH}/api/templates`, {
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
          <span className="d">Reuse it next time. It also shows on your Pay Me page.</span>
        </span>
        <span className="switch">
          <input type="checkbox" role="switch" checked={saveTemplate} onChange={(e) => setSaveTemplate(e.target.checked)} />
          <span />
        </span>
      </label>
    ) : null;

  let addressSlot = null;
  if (!walletAddress) {
    addressSlot = pasting ? (
      <div className="field">
        <label className="label" htmlFor="f-address">
          Wallet address
        </label>
        {/* A textarea so the whole address stays visible on a phone, where it wraps. */}
        <textarea
          id="f-address"
          className="input input-mono address-input"
          rows={2}
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.preventDefault();
          }}
          placeholder="The Solana address that gets paid"
          spellCheck={false}
          autoCapitalize="off"
          autoCorrect="off"
          autoComplete="off"
        />
        <p className="hint">
          {pastedAddress && !pastedValid
            ? 'That is not a Solana address. Copy it again from your wallet.'
            : 'Use a wallet you control. An exchange deposit address may not accept every token.'}
        </p>
      </div>
    ) : (
      <button type="button" className="text-btn paste-toggle" onClick={() => setPasting(true)}>
        No wallet on this device? Paste an address
      </button>
    );
  }

  return (
    <InvoiceFormView
      values={values}
      onChange={onChange}
      walletAddress={recipient}
      walletSlot={<WalletButton />}
      walletNote={
        !walletAddress && pasting ? 'Payments go to the address below. Check it before you send the link.' : undefined
      }
      addressSlot={addressSlot}
      clientSuggestions={signedIn ? clientNames : []}
      templatesSlot={templatesSlot}
      saveSlot={saveSlot}
      rates={rates}
      submitting={submitting}
      error={error}
      onSubmit={onSubmit}
    />
  );
}
