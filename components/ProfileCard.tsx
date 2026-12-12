'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { CheckIcon, CopyIcon, DownloadIcon, EditIcon, ExternalIcon, QrIcon } from './icons';
import { BASE_PATH, FIAT_CURRENCIES, type FiatCurrency } from '@/lib/config';
import type { PublicProfile } from '@/lib/types';

function slug(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 30);
}

export default function ProfileCard({
  profile,
  appUrl,
  suggestedName,
}: {
  profile: PublicProfile | null;
  appUrl: string;
  suggestedName: string | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(!profile);
  const [username, setUsername] = useState(profile?.username ?? slug(suggestedName ?? ''));
  const [displayName, setDisplayName] = useState(profile?.displayName ?? suggestedName ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [currency, setCurrency] = useState<FiatCurrency>(profile?.defaultCurrency ?? 'USD');
  const [autoConvert, setAutoConvert] = useState(profile?.autoConvert ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const url = profile ? `${appUrl}/profile/${profile.username}` : null;
  const host = appUrl.replace(/^https?:\/\//, '');

  async function save(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`${BASE_PATH}/api/profile`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, displayName, bio, defaultCurrency: currency, autoConvert }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not save your page.');
      setEditing(false);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save your page.');
    } finally {
      setSaving(false);
    }
  }

  const [showQr, setShowQr] = useState(false);
  const qrRef = useRef<HTMLDivElement>(null);

  /** The QR code as a PNG on white, large enough to print. */
  function downloadQr() {
    const svg = qrRef.current?.querySelector('svg');
    if (!svg || !profile) return;
    const img = new Image();
    img.onload = () => {
      const size = 1024;
      const pad = 96;
      const canvas = document.createElement('canvas');
      canvas.width = size + pad * 2;
      canvas.height = size + pad * 2;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, pad, pad, size, size);
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `tender-${profile.username}-qr.png`;
      a.click();
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
  }

  async function copy() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // clipboard blocked; the link is on screen
    }
  }

  if (profile && !editing && url) {
    return (
      <section className="card">
        <div className="card-head">
          <h2 className="card-title">Your Pay Me page</h2>
          <div className="head-end tight">
            <a
              href={url}
              target="_blank"
              rel="noreferrer"
              className="icon-btn icon-btn-sm"
              aria-label="Open your Pay Me page"
              data-tip="Open"
            >
              <ExternalIcon />
            </a>
            <button
              type="button"
              className="icon-btn icon-btn-sm"
              aria-label="QR code"
              aria-expanded={showQr}
              data-tip="QR code"
              onClick={() => setShowQr((v) => !v)}
            >
              <QrIcon />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn-sm tip-end"
              aria-label="Edit your Pay Me page"
              data-tip="Edit"
              onClick={() => setEditing(true)}
            >
              <EditIcon />
            </button>
          </div>
        </div>
        <p className="note flush">One link where clients pick a service or enter an amount.</p>
        <div className="copy-field">
          <span className="copy-text">{url.replace(/^https?:\/\//, '')}</span>
          <button
            type="button"
            className={copied ? 'icon-btn icon-btn-quiet tip-end is-done' : 'icon-btn icon-btn-quiet tip-end'}
            aria-label="Copy link"
            data-tip={copied ? 'Copied' : 'Copy link'}
            onClick={copy}
          >
            {copied ? <CheckIcon /> : <CopyIcon />}
          </button>
        </div>
        {showQr && (
          <div className="qr-panel">
            <div className="qr-tile" ref={qrRef}>
              <QRCodeSVG value={url} size={176} level="M" marginSize={0} fgColor="#0b0b0a" bgColor="#f1f0ed" />
            </div>
            <p className="hint-line">Scanning it opens your Pay Me page.</p>
            <button type="button" className="chip" onClick={downloadQr}>
              <DownloadIcon size={16} />
              Download PNG
            </button>
          </div>
        )}
      </section>
    );
  }

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">{profile ? 'Edit your Pay Me page' : 'Get a Pay Me page'}</h2>
        {profile && (
          <button type="button" className="text-btn" onClick={() => setEditing(false)}>
            Cancel
          </button>
        )}
      </div>
      {!profile && (
        <p className="note flush">One link for every client. They choose a service or an amount and pay in any token.</p>
      )}
      <form className="form form-tight" onSubmit={save}>
        <div className="field">
          <label className="label" htmlFor="p-user">
            Link
          </label>
          <div className="prefixed">
            <span>{host}/profile/</span>
            <input
              id="p-user"
              value={username}
              onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
              maxLength={30}
              placeholder="ada-okafor"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>
        </div>
        <div className="field">
          <label className="label" htmlFor="p-name">
            Name clients see
          </label>
          <input
            id="p-name"
            className="input"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={80}
            placeholder="Ada Okafor Studio"
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="p-bio">
            About <span className="opt">Optional</span>
          </label>
          <textarea
            id="p-bio"
            className="input"
            rows={2}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={200}
            placeholder="Brand identity and type design in Lagos."
          />
        </div>
        <div className="field">
          <span className="label">Currency for custom amounts</span>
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
        </div>
        <label className="switch-row">
          <span>
            <span className="t">Receive USDC</span>
            <span className="d">For custom amounts paid from this page.</span>
          </span>
          <span className="switch">
            <input type="checkbox" role="switch" checked={autoConvert} onChange={(e) => setAutoConvert(e.target.checked)} />
            <span />
          </span>
        </label>
        {error && <p className="form-error">{error}</p>}
        <button type="submit" className="btn btn-primary btn-block" disabled={saving || !username || !displayName.trim()}>
          {saving ? 'Saving' : profile ? 'Save changes' : 'Create my page'}
        </button>
      </form>
    </section>
  );
}
