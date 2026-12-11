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

/** An invoice as a document, for the client's records or to print. */
export interface InvoicePdfData {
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
  /** YYYY-MM-DD, or null when due on receipt. */
  dueDate: string | null;
  status: 'pending' | 'paid' | 'cancelled';
  paidAt: string | null;
  autoConvert: boolean;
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

/** "24 Dec 2026" from YYYY-MM-DD. */
function day(date: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d} ${months[m - 1]} ${y}`;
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

const W = 595.28;
const H = 841.89;
const M = 56;
const RIGHT = W - M;

interface Common {
  invoiceId: string;
  freelancerName: string;
  recipient: string;
  clientName: string | null;
  description: string;
  currency: FiatCurrency;
  fiatAmount: string;
  usdMicros: string;
  lockedAt: string;
}

/** Logo, document title, amount, both parties and what it is for. Returns where the page continues. */
function top(p: Page, d: Common, title: string, sub: string, amountLabel: string): number {
  let y = H - M;

  // header
  p.mark(M, y + 2, 24);
  p.text(M + 31, y - 16, 'tender', 'F2', 15);
  p.right(RIGHT, y - 16, title, 'F2', 20);
  p.right(RIGHT, y - 32, sub, 'F1', 9.5, 0.42);

  // amount
  y -= 92;
  p.text(M, y, amountLabel, 'F1', 9.5, 0.42);
  y -= 32;
  p.text(M, y, money(d.fiatAmount, d.currency), 'F2', 28);
  y -= 20;
  const lockLine = d.currency === 'USD' ? `Locked ${utc(d.lockedAt)}` : `${usd(d.usdMicros)} locked ${utc(d.lockedAt)}`;
  p.text(M, y, lockLine, 'F1', 9.5, 0.42);

  // parties
  y -= 44;
  const col2 = M + (RIGHT - M) / 2;
  p.text(M, y, 'From', 'F1', 9.5, 0.42);
  p.text(col2, y, 'Billed to', 'F1', 9.5, 0.42);
  y -= 16;
  p.text(M, y, d.freelancerName, 'F2', 11);
  p.text(col2, y, d.clientName || 'Not named', 'F2', 11, d.clientName ? 0.07 : 0.42);
  y -= 14;
  p.text(M, y, d.recipient, 'F3', 7.6, 0.42);

  // description
  y -= 34;
  p.text(M, y, 'For', 'F1', 9.5, 0.42);
  y -= 16;
  for (const line of wrap(d.description, 'F1', 11, RIGHT - M).slice(0, 4)) {
    p.text(M, y, line, 'F1', 11);
    y -= 15;
  }
  return y;
}

/** Label and value rows between hairlines. */
function table(p: Page, y: number, rows: [string, string][]): number {
  y -= 18;
  p.line(M, y + 12, RIGHT, y + 12, 0.8, 0.8);
  for (const [k, v] of rows) {
    y -= 8;
    p.text(M, y, k, 'F1', 10, 0.42);
    p.right(RIGHT, y, v, 'F1', 10);
    y -= 12;
    p.line(M, y, RIGHT, y);
    y -= 4;
  }
  return y;
}

/** Small print above the bottom hairline, then the invoice link. */
function footer(p: Page, note: string, payUrl: string) {
  let fy = M + 22;
  for (const line of wrap(note, 'F1', 8, RIGHT - M)) {
    p.text(M, fy, line, 'F1', 8, 0.42);
    fy -= 11;
  }
  p.text(M, fy - 2, payUrl, 'F1', 8, 0.42);
  p.line(M, M + 38, RIGHT, M + 38);
}

/** Underlined text that opens a URL. */
function link(p: Page, x: number, y: number, label: string, uri: string, size: number) {
  p.text(x, y, label, 'F2', size);
  p.line(x, y - 2, x + width(label, 'F2', size), y - 2, 0.07, 0.6);
  p.links.push({ rect: [x, y - 4, x + width(label, 'F2', size), y + size + 0.5], uri });
}

function assemble(p: Page, title: string, author: string, generatedAt: string): Uint8Array {
  const content = p.ops.join('\n');
  const annots = p.links.map(
    (l) =>
      `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.rect.map((v) => v.toFixed(2)).join(' ')}] /A << /S /URI /URI ${pdfString(l.uri)} >> >>`,
  );
  const fontObj = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const d = new Date(generatedAt);
  const pdfDate = `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 4 0 R /F2 5 0 R /F3 6 0 R >> >> /Contents 7 0 R /Annots [${annots.map((_, i) => `${9 + i} 0 R`).join(' ')}] >>`,
    fontObj('Helvetica'),
    fontObj('Helvetica-Bold'),
    fontObj('Courier'),
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
    `<< /Title ${pdfString(title)} /Author ${pdfString(author)} /Producer (Tender) /CreationDate (${pdfDate}) >>`,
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

export function buildReceiptPdf(r: ReceiptData): Uint8Array {
  const p = new Page();
  let y = top(p, r, 'Receipt', `Paid ${utc(r.paidAt)}`, 'Amount paid');

  const rows: [string, string][] = [
    ['Invoice', r.invoiceId],
    ['Invoice value', money(r.fiatAmount, r.currency)],
  ];
  if (r.currency !== 'USD') rows.push(['Exchange rate', rate(r.fxRate, r.currency)], ['Value locked', usd(r.usdMicros)]);
  rows.push(['Locked at', utc(r.lockedAt)]);
  rows.push(['Paid with', `${r.paidAmount} ${r.paidSymbol}`]);
  if (r.receivedAmount && r.receivedSymbol) rows.push(['Received', `${r.receivedAmount} ${r.receivedSymbol}`]);
  rows.push(['Network', 'Solana mainnet'], ['Paid at', utc(r.paidAt)]);
  y = table(p, y, rows);

  // transaction
  y -= 24;
  p.text(M, y, 'Transaction', 'F1', 9.5, 0.42);
  y -= 15;
  p.text(M, y, r.signature, 'F3', 7.6);
  y -= 16;
  link(p, M, y, 'View on Solscan', `https://solscan.io/tx/${r.signature}`, 9.5);

  footer(
    p,
    'Tender generated this receipt from the payment recorded on Solana. Prices and exchange rates from CoinGecko API.',
    r.payUrl,
  );
  return assemble(p, `Receipt ${r.invoiceId}`, r.freelancerName, r.generatedAt);
}

export function buildInvoicePdf(i: InvoicePdfData): Uint8Array {
  const p = new Page();
  let sub = i.dueDate ? `Due by ${day(i.dueDate)}` : 'Due on receipt';
  if (i.status === 'paid') sub = i.paidAt ? `Paid ${utc(i.paidAt)}` : 'Paid';
  if (i.status === 'cancelled') sub = 'Cancelled';
  let y = top(p, i, 'Invoice', sub, i.status === 'paid' ? 'Amount paid' : 'Amount due');

  const rows: [string, string][] = [
    ['Invoice', i.invoiceId],
    ['Issued', utc(i.lockedAt)],
    ['Due', i.dueDate ? day(i.dueDate) : 'On receipt'],
    ['Invoice value', money(i.fiatAmount, i.currency)],
  ];
  if (i.currency !== 'USD') rows.push(['Exchange rate', rate(i.fxRate, i.currency)], ['Value locked', usd(i.usdMicros)]);
  rows.push(['Settles in', i.autoConvert ? 'USDC' : 'The token the client pays with']);
  rows.push(['Network', 'Solana mainnet']);
  y = table(p, y, rows);

  if (i.status === 'pending') {
    y -= 24;
    p.text(M, y, 'Pay online', 'F1', 9.5, 0.42);
    y -= 18;
    link(p, M, y, i.payUrl.replace(/^https?:\/\//, ''), i.payUrl, 11);
    y -= 18;
    for (const line of wrap(
      'Open the link and pay with SOL, USDC or any Solana token. The token amount is worked out at live prices when you pick a token, and held for 5 minutes.',
      'F1',
      9.5,
      RIGHT - M,
    )) {
      p.text(M, y, line, 'F1', 9.5, 0.42);
      y -= 13;
    }
  }

  footer(
    p,
    i.currency === 'USD'
      ? 'Tender generated this invoice. Token prices come from CoinGecko API at the moment the client pays.'
      : 'Tender generated this invoice. Its value in US dollars was locked when it was created, at the exchange rate from CoinGecko API.',
    i.payUrl,
  );
  return assemble(p, `Invoice ${i.invoiceId}`, i.freelancerName, i.generatedAt);
}

// ---------- Statements (several pages) ----------

export interface StatementPdfRow {
  id: string;
  date: string;
  client: string | null;
  description: string;
  currency: string;
  fiatAmount: string;
  usdMicros: string;
  status: 'paid' | 'pending' | 'overdue';
  dueDate: string | null;
  paidAt: string | null;
}

export interface StatementPdfData {
  /** Income: payments received in a period. Client: everything sent to one client. */
  kind: 'income' | 'client';
  freelancerName: string;
  recipient: string;
  clientName: string | null;
  /** "1 Jan 2026 to 11 Dec 2026" */
  period: string;
  rows: StatementPdfRow[];
  /** Face value per invoice currency, e.g. ["NGN", "1350000.00", 4]. */
  faceTotals: { currency: string; amount: string; count: number }[];
  generatedAt: string;
  appUrl: string;
}

/** Cut text to a width, ending with an ellipsis when it doesn't fit. */
function fit(text: string, font: Font, size: number, max: number): string {
  if (width(text, font, size) <= max) return text;
  let out = text;
  while (out.length > 1 && width(`${out}…`, font, size) > max) out = out.slice(0, -1);
  return `${out.trimEnd()}…`;
}

/** "10 Dec 2026" from an ISO time. */
function dayOf(iso: string): string {
  return utc(iso).split(',')[0];
}

const ROW_H = 30;
const COL = { date: M, id: M + 68, text: M + 142, amount: RIGHT - 92 };

function statementHead(p: Page, title: string, sub: string) {
  const y = H - M;
  p.mark(M, y + 2, 24);
  p.text(M + 31, y - 16, 'tender', 'F2', 15);
  p.right(RIGHT, y - 16, title, 'F2', 20);
  p.right(RIGHT, y - 32, sub, 'F1', 9.5, 0.42);
}

function columnTitles(p: Page, y: number, income: boolean): number {
  p.text(COL.date, y, income ? 'Paid' : 'Sent', 'F1', 8.5, 0.42);
  p.text(COL.id, y, 'Invoice', 'F1', 8.5, 0.42);
  p.text(COL.text, y, income ? 'Client and work' : 'Work and status', 'F1', 8.5, 0.42);
  p.right(COL.amount, y, 'Amount', 'F1', 8.5, 0.42);
  p.right(RIGHT, y, 'US dollars', 'F1', 8.5, 0.42);
  p.line(M, y - 8, RIGHT, y - 8, 0.8, 0.8);
  return y - 8;
}

function statusText(r: StatementPdfRow): string {
  if (r.status === 'paid') return r.paidAt ? `Paid ${dayOf(r.paidAt)}` : 'Paid';
  if (r.status === 'overdue') return r.dueDate ? `Overdue, was due ${day(r.dueDate)}` : 'Overdue';
  return r.dueDate ? `Due ${day(r.dueDate)}` : 'Due on receipt';
}

function statementFooter(p: Page, note: string, page: number, pages: number) {
  let fy = M + 22;
  for (const l of wrap(note, 'F1', 8, RIGHT - M - 70)) {
    p.text(M, fy, l, 'F1', 8, 0.42);
    fy -= 11;
  }
  p.right(RIGHT, M + 22, `Page ${page} of ${pages}`, 'F1', 8, 0.42);
  p.line(M, M + 38, RIGHT, M + 38);
}

function assemblePages(pages: Page[], title: string, author: string, generatedAt: string): Uint8Array {
  const fontObj = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const d = new Date(generatedAt);
  const pdfDate = `D:${d.toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;
  const objects: string[] = [];
  const add = (body: string) => objects.push(body); // returns the new object's number
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(''); // the page tree, filled in once the pages have numbers
  add(fontObj('Helvetica'));
  add(fontObj('Helvetica-Bold'));
  add(fontObj('Courier'));
  const info = add(`<< /Title ${pdfString(title)} /Author ${pdfString(author)} /Producer (Tender) /CreationDate (${pdfDate}) >>`);
  const kids: number[] = [];
  for (const p of pages) {
    const content = p.ops.join('\n');
    const stream = add(`<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`);
    const annots = p.links.map((l) =>
      add(
        `<< /Type /Annot /Subtype /Link /Border [0 0 0] /Rect [${l.rect.map((v) => v.toFixed(2)).join(' ')}] /A << /S /URI /URI ${pdfString(l.uri)} >> >>`,
      ),
    );
    kids.push(
      add(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${stream} 0 R /Annots [${annots.map((a) => `${a} 0 R`).join(' ')}] >>`,
      ),
    );
  }
  objects[1] = `<< /Type /Pages /Kids [${kids.map((k) => `${k} 0 R`).join(' ')}] /Count ${kids.length} >>`;

  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const o of offsets) out += `${String(o).padStart(10, '0')} 00000 n \n`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new Uint8Array(Buffer.from(out, 'latin1'));
}

/**
 * An A4 statement over as many pages as it needs: an income statement (what was received in a
 * period) or a client statement (everything sent to one client, paid and owed).
 */
export function buildStatementPdf(s: StatementPdfData): Uint8Array {
  const income = s.kind === 'income';
  const title = income ? 'Income statement' : 'Statement';
  const sum = (keep: (r: StatementPdfRow) => boolean) =>
    s.rows.filter(keep).reduce((t, r) => t + BigInt(r.usdMicros), BigInt(0));
  const paid = sum((r) => r.status === 'paid');
  const owed = sum((r) => r.status !== 'paid');
  const overdue = s.rows.filter((r) => r.status === 'overdue').length;
  const clients = new Set(s.rows.map((r) => (r.client ?? '').trim().toLowerCase())).size;

  const pages: Page[] = [];
  let p = new Page();
  pages.push(p);
  statementHead(p, title, s.period);

  // headline figure
  let y = H - M - 92;
  const headline = income ? 'Received' : owed > BigInt(0) ? 'Owed' : 'Paid';
  p.text(M, y, headline, 'F1', 9.5, 0.42);
  y -= 32;
  p.text(M, y, usd(String(income || owed === BigInt(0) ? paid : owed)), 'F2', 28);
  y -= 20;
  const n = s.rows.length;
  p.text(
    M,
    y,
    income
      ? `${n} payment${n === 1 ? '' : 's'} from ${clients} client${clients === 1 ? '' : 's'}`
      : `${n} invoice${n === 1 ? '' : 's'}, ${s.rows.filter((r) => r.status === 'paid').length} paid`,
    'F1',
    9.5,
    0.42,
  );

  // parties
  y -= 44;
  const col2 = M + (RIGHT - M) / 2;
  p.text(M, y, income ? 'Paid to' : 'From', 'F1', 9.5, 0.42);
  p.text(col2, y, income ? 'Issued' : 'Billed to', 'F1', 9.5, 0.42);
  y -= 16;
  p.text(M, y, fit(s.freelancerName, 'F2', 11, col2 - M - 12), 'F2', 11);
  p.text(col2, y, fit(income ? dayOf(s.generatedAt) : (s.clientName ?? 'Not named'), 'F2', 11, RIGHT - col2), 'F2', 11);
  y -= 14;
  p.text(M, y, s.recipient, 'F3', 7.6, 0.42);
  if (!income) p.text(col2, y, `Issued ${dayOf(s.generatedAt)}`, 'F1', 8.5, 0.42);

  // totals
  const rows: [string, string][] = s.faceTotals.map((t) => [
    `Invoiced in ${t.currency} (${t.count})`,
    money(t.amount, t.currency),
  ]);
  if (income) rows.push(['Received, at locked dollar values', usd(String(paid))]);
  else {
    rows.push(['Paid', usd(String(paid))], ['Owed', usd(String(owed))]);
    if (overdue > 0) rows.push(['Overdue', `${overdue} invoice${overdue === 1 ? '' : 's'}`]);
  }
  y = table(p, y - 10, rows);

  // the invoices
  y -= 30;
  y = columnTitles(p, y, income);
  if (n === 0) {
    p.text(M, y - 22, income ? 'No payments in this period.' : 'No invoices for this client.', 'F1', 10, 0.42);
  }
  for (const r of s.rows) {
    if (y - ROW_H < M + 50) {
      p = new Page();
      pages.push(p);
      statementHead(p, title, `${s.period}, continued`);
      y = columnTitles(p, H - M - 62, income);
    }
    const top = y - 14;
    p.text(COL.date, top, dayOf(r.date), 'F1', 9);
    link(p, COL.id, top, r.id, `${s.appUrl}/pay/${r.id}`, 8.5);
    const textW = COL.amount - 100 - COL.text;
    const first = income ? (r.client?.trim() || 'Not named') : r.description;
    const second = income ? r.description : statusText(r);
    p.text(COL.text, top, fit(first, 'F1', 9.5, textW), 'F1', 9.5);
    p.text(COL.text, top - 12, fit(second, 'F1', 8, textW), 'F1', 8, 0.42);
    p.right(COL.amount, top, money(r.fiatAmount, r.currency), 'F1', 9.5);
    p.right(RIGHT, top, usd(r.usdMicros), 'F2', 9.5);
    y -= ROW_H;
    p.line(M, y, RIGHT, y, 0.9, 0.5);
  }

  const note = income
    ? 'Each payment is a Solana transaction to the wallet above; open an invoice number to see it and its receipt. Dollar values were locked when each invoice was created, at CoinGecko API exchange rates.'
    : 'Open an invoice number to view it, or to pay one that is still open. Dollar values were locked when each invoice was created, at CoinGecko API exchange rates.';
  pages.forEach((page, i) => statementFooter(page, note, i + 1, pages.length));

  return assemblePages(pages, income ? `Income statement ${s.period}` : `Statement for ${s.clientName ?? 'client'}`, s.freelancerName, s.generatedAt);
}
