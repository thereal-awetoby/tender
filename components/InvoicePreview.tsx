import { dueDateIn } from '@/lib/accounting';
import type { FiatCurrency } from '@/lib/config';
import { formatDate, formatFiat, formatRate, formatUsdMicros } from '@/lib/format';

/** The create page's live preview of the invoice the client will open. */
export default function InvoicePreview({
  freelancerName,
  description,
  currency,
  amount,
  rate,
  usdMicros,
  autoConvert,
  dueInDays = 0,
}: {
  freelancerName: string;
  description: string;
  currency: FiatCurrency;
  amount: string;
  rate: string | null;
  usdMicros: bigint | null;
  autoConvert: boolean;
  dueInDays?: number;
}) {
  return (
    <div className="card preview">
      <div className="sheet-top">
        <span className="sheet-k">Invoice</span>
        <span className="badge">Due</span>
      </div>
      <div className="preview-head">
        <p className="sheet-from">{freelancerName.trim() || 'Your name'}</p>
        <p className="muted small">{description.trim() || 'What the invoice is for'}</p>
      </div>
      <p className="amount amount-lg">{formatFiat(amount || '0', currency)}</p>
      <dl className="kv">
        <div>
          <dt>Locks at</dt>
          <dd className="mono">{usdMicros != null ? formatUsdMicros(usdMicros) : 'Enter an amount'}</dd>
        </div>
        {currency !== 'USD' && rate && (
          <div>
            <dt>Rate today</dt>
            <dd className="mono">{formatRate(rate, currency)}</dd>
          </div>
        )}
        <div>
          <dt>Due</dt>
          <dd>{dueInDays > 0 ? formatDate(dueDateIn(dueInDays)) : 'On receipt'}</dd>
        </div>
        <div>
          <dt>You receive</dt>
          <dd>{autoConvert ? 'USDC' : 'The token your client picks'}</dd>
        </div>
      </dl>
      <p className="note">Your client picks a token and pays from any Solana wallet. The value above never changes.</p>
    </div>
  );
}
