import { formatUnits } from './rate-lock';
import type { FiatCurrency } from './config';

/**
 * A one-page A4 receipt as a PDF, written by hand with the standard Helvetica and Courier fonts,
 * so there is no PDF library to install. Standard fonts have no naira sign, so amounts use ISO
 * codes ("NGN 150,000.00"), as receipts usually do.
 */

export interface ReceiptData {
  invoiceId: string;
  freelancerName: string;
  recipient: string;
  clientName: string | null;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  fxRate: string;
  usdMicros: string;
  lockedAt: string;
  paidAt: string;
  paidAmount: string;
  paidSymbol: string;
  receivedAmount: string | null;
  receivedSymbol: string | null;
  signature: string;
  payUrl: string;
  generatedAt: string;
}

// Helvetica and Helvetica-Bold advance widths for ASCII 32..126 (Adobe AFM, 1/1000 em).
const HELV = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833,
  722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556,
  556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334,
  260, 334, 584,
];
const HELV_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833,
  722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611,
  556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389,
  280, 389, 584,
];

type Font = 'F1' | 'F2' | 'F3'; // Helvetica, Helvetica-Bold, Courier

const WIN_EXTRA: Record<string, number> = {
  '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
};

/** Text to WinAnsi bytes; anything the standard fonts can't draw becomes '?'. */
function winAnsi(text: string): number[] {
  const out: number[] = [];
  for (const ch of text.normalize('NFC')) {
    const code = ch.codePointAt(0) ?? 63;
    if (code >= 32 && code <= 126) out.push(code);
    else if (WIN_EXTRA[ch] !== undefined) out.push(WIN_EXTRA[ch]);
    else if (code >= 0xa0 && code <= 0xff) out.push(code);
    else out.push(63);
  }
  return out;
}

function width(text: string, font: Font, size: number): number {
  let units = 0;
  for (const b of winAnsi(text)) {
    if (font === 'F3') units += 600;
    else if (b >= 32 && b <= 126) units += (font === 'F2' ? HELV_BOLD : HELV)[b - 32];
    else units += 556;
  }
  return (units / 1000) * size;
}

function wrap(text: string, font: Font, size: number, max: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (width(next, font, size) <= max || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function grouped(value: string, decimals = 2): string {
  const [i, f = ''] = value.split('.');
  const int = i.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return decimals > 0 ? `${int}.${(f + '0'.repeat(decimals)).slice(0, decimals)}` : int;
}

export function money(amount: string, currency: string): string {
  const fixed = Number(amount).toFixed(2);
  return `${currency} ${grouped(fixed)}`;
}

function usd(micros: string): string {
  const cents = (BigInt(micros) + BigInt(5000)) / BigInt(10000);
  return `USD ${grouped(formatUnits(cents, 2))}`;
}

function utc(iso: string): string {
  const d = new Date(iso);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const hh = String(d.getUTCHours()).padStart(2, '0');
  const mm = String(d.getUTCMinutes()).padStart(2, '0');
  return `${d.getUTCDate()} ${months[d.getUTCMonth()]} ${d.getUTCFullYear()}, ${hh}:${mm} UTC`;
}

function rate(fiatPerUsd: string, currency: string): string {
  const v = Number(fiatPerUsd);
  const shown = v < 10 ? v.toFixed(4) : grouped(v.toFixed(2));
  return `${currency} ${shown} per USD`;
}

class Page {
  ops: string[] = [];
  links: { rect: [number, number, number, number]; uri: string }[] = [];

  color(gray: number, stroke = false) {
    this.ops.push(`${gray.toFixed(3)} ${stroke ? 'G' : 'g'}`);
  }

  rgb(r: number, g: number, b: number, stroke = false) {
    this.ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} ${stroke ? 'RG' : 'rg'}`);
  }

  text(x: number, y: number, str: string, font: Font, size: number, gray = 0.07) {
    const hex = winAnsi(str)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    this.color(gray);
    this.ops.push(`BT /${font} ${size} Tf ${x.toFixed(2)} ${y.toFixed(2)} Td <${hex}> Tj ET`);
  }

  right(xRight: number, y: number, str: string, font: Font, size: number, gray = 0.07) {
    this.text(xRight - width(str, font, size), y, str, font, size, gray);
  }

  line(x1: number, y1: number, x2: number, y2: number, gray = 0.85, w = 0.6) {
    this.color(gray, true);
    this.ops.push(`${w} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  }

  /** Tender's mark: a t with two crossbars, drawn on a 32-unit grid. */
  mark(x0: number, yTop: number, size: number) {
    const s = size / 32;
    const X = (x: number) => (x0 + x * s).toFixed(2);
    const Y = (y: number) => (yTop - y * s).toFixed(2);
    const k = 6.5 * 0.5523;
    this.ops.push(`0 J 0 j ${(3.4 * s).toFixed(2)} w`);
    this.color(0.07, true);
    this.ops.push(
      `${X(13)} ${Y(3.5)} m ${X(13)} ${Y(20.5)} l ${X(13)} ${Y(20.5 + k)} ${X(19.5 - k)} ${Y(27)} ${X(19.5)} ${Y(27)} c ${X(24)} ${Y(27)} l S`,
    );
    this.rgb(0.992, 0.737, 0.267, true);
    this.ops.push(`${X(7.5)} ${Y(10.75)} m ${X(23.5)} ${Y(10.75)} l S ${X(7.5)} ${Y(17.25)} m ${X(23.5)} ${Y(17.25)} l S`);
  }
}

function pdfString(s: string): string {
  return `<${winAnsi(s)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')}>`;
}

export function buildReceiptPdf(r: ReceiptData): Uint8Array {
  const W = 595.28;
  const H = 841.89;
  const M = 56;
  const right = W - M;
  const p = new Page();
  let y = H - M;

  // header
  p.mark(M, y + 2, 24);
  p.text(M + 31, y - 16, 'tender', 'F2', 15);
  p.right(right, y - 16, 'Receipt', 'F2', 20);
  p.right(right, y - 32, `Paid ${utc(r.paidAt)}`, 'F1', 9.5, 0.42);

  // amount
  y -= 92;
  p.text(M, y, 'Amount paid', 'F1', 9.5, 0.42);
  y -= 32;
  p.text(M, y, money(r.fiatAmount, r.currency), 'F2', 28);
  y -= 20;
  const lockLine = r.currency === 'USD' ? `Locked ${utc(r.lockedAt)}` : `${usd(r.usdMicros)} locked ${utc(r.lockedAt)}`;
  p.text(M, y, lockLine, 'F1', 9.5, 0.42);

  // parties
  y -= 44;
  const col2 = M + (right - M) / 2;
  p.text(M, y, 'From', 'F1', 9.5, 0.42);
  p.text(col2, y, 'Billed to', 'F1', 9.5, 0.42);
  y -= 16;
  p.text(M, y, r.freelancerName, 'F2', 11);
  p.text(col2, y, r.clientName || 'Not named', 'F2', 11, r.clientName ? 0.07 : 0.42);
  y -= 14;
  p.text(M, y, r.recipient, 'F3', 7.6, 0.42);

  // description
  y -= 34;
  p.text(M, y, 'For', 'F1', 9.5, 0.42);
  y -= 16;
  for (const line of wrap(r.description, 'F1', 11, right - M).slice(0, 4)) {
    p.text(M, y, line, 'F1', 11);
    y -= 15;
  }

  // details
  y -= 18;
  const rows: [string, string][] = [
    ['Invoice', r.invoiceId],
    ['Invoice value', money(r.fiatAmount, r.currency)],
  ];
  if (r.currency !== 'USD') rows.push(['Exchange rate', rate(r.fxRate, r.currency)], ['Value locked', usd(r.usdMicros)]);
  rows.push(['Locked at', utc(r.lockedAt)]);
  rows.push(['Paid with', `${r.paidAmount} ${r.paidSymbol}`]);
  if (r.receivedAmount && r.receivedSymbol) rows.push(['Received', `${r.receivedAmount} ${r.receivedSymbol}`]);
  rows.push(['Network', 'Solana mainnet'], ['Paid at', utc(r.paidAt)]);
  p.line(M, y + 12, right, y + 12, 0.8, 0.8);
  for (const [k, v] of rows) {
    y -= 8;
    p.text(M, y, k, 'F1', 10, 0.42);
    p.right(right, y, v, 'F1', 10);
    y -= 12;
    p.line(M, y, right, y);
    y -= 4;
  }

  // transaction
  y -= 24;
  p.text(M, y, 'Transaction', 'F1', 9.5, 0.42);
  y -= 15;
  p.text(M, y, r.signature, 'F3', 7.6);
  y -= 16;
  const solscan = `https://solscan.io/tx/${r.signature}`;
  const label = 'View on Solscan';
  p.text(M, y, label, 'F2', 9.5);
  p.line(M, y - 2, M + width(label, 'F2', 9.5), y - 2, 0.07, 0.6);
  p.links.push({ rect: [M, y - 4, M + width(label, 'F2', 9.5), y + 10], uri: solscan });

  // footer
  let fy = M + 22;
  for (const line of wrap(
    'Tender generated this receipt from the payment recorded on Solana. Prices and exchange rates from CoinGecko API.',
    'F1',
    8,
    right - M,
  )) {
    p.text(M, fy, line, 'F1', 8, 0.42);
    fy -= 11;
  }
  p.text(M, fy - 2, r.payUrl, 'F1', 8, 0.42);
  p.line(M, M + 38, right, M + 38);

  // assemble
  const content = p.ops.join('\n');
  const annots = p.links.map(
    (l) =>
      `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.rect.map((v) => v.toFixed(2)).join(' ')}] /A << /S /URI /URI ${pdfString(l.uri)} >> >>`,
  );
  const fontObj = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const d = new Date(r.generatedAt);
  const pdfDate = `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R /Annots [${annots.map((_, i) => `${9 + i} 0 R`).join(' ')}] >>`,
    fontObj('Helvetica'),
    fontObj('Helvetica-Bold'),
    fontObj('Courier'),
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    `<< /Title ${pdfString(`Receipt ${r.invoiceId}`)} /Author ${pdfString(r.freelancerName)} /Producer (Tender) /CreationDate (${pdfDate}) >>`,
    ...annots,
  ];
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 8 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}
