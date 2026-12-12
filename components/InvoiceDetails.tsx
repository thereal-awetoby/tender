import { DownloadIcon } from './icons';
import { BASE_PATH } from '@/lib/config';
import { formatDate, formatFiat, formatRate, formatUsdMicros, formatUtc, shortAddress } from '@/lib/format';
import type { PublicInvoice } from '@/lib/types';

const BADGE: Record<PublicInvoice['status'], string> = { pending: 'Due', paid: 'Paid', cancelled: 'Cancelled' };

export default function InvoiceDetails({
  invoice,
  status,
  overdue = false,
}: {
  invoice: PublicInvoice;
  status: PublicInvoice['status'];
  overdue?: boolean;
}) {
  const nonUsd = invoice.currency !== 'USD';
  const kind = status === 'paid' ? 'paid' : status === 'cancelled' ? 'cancelled' : overdue ? 'overdue' : 'due';

  return (
    <section className="card">
      <div className="card-head">
        <h2 className="card-title">Invoice</h2>
        <div className="head-end">
          {status !== 'cancelled' && (
            <a
              className="icon-btn icon-btn-sm"
              href={`${BASE_PATH}/api/invoices/${invoice.id}/pdf`}
              download
              aria-label="Download the invoice as a PDF"
              data-tip="Download PDF"
            >
              <DownloadIcon />
            </a>
          )}
          <span className={`status status-${kind}`}>{overdue ? 'Overdue' : BADGE[status]}</span>
        </div>
      </div>
      <dl className="kv">
        <div>
          <dt>From</dt>
          <dd>{invoice.freelancerName}</dd>
        </div>
        {invoice.clientName && (
          <div>
            <dt>Billed to</dt>
            <dd>{invoice.clientName}</dd>
          </div>
        )}
        <div>
          <dt>Amount</dt>
          <dd className="mono">{formatFiat(invoice.fiatAmount, invoice.currency)}</dd>
        </div>
        {nonUsd && (
          <div>
            <dt>Rate</dt>
            <dd className="mono">{formatRate(invoice.fxRate, invoice.currency)}</dd>
          </div>
        )}
        <div>
          <dt>Value locked</dt>
          <dd className="mono">{formatUsdMicros(invoice.usdMicros)}</dd>
        </div>
        <div>
          <dt>Locked at</dt>
          <dd className="mono">{formatUtc(invoice.lockedAt)}</dd>
        </div>
        <div>
          <dt>Due</dt>
          <dd>{invoice.dueDate ? formatDate(invoice.dueDate) : 'On receipt'}</dd>
        </div>
        <div>
          <dt>Settles in</dt>
          <dd>{invoice.autoConvert ? 'USDC' : 'The token paid'}</dd>
        </div>
        <div>
          <dt>Pays to</dt>
          <dd className="code">{shortAddress(invoice.recipient)}</dd>
        </div>
      </dl>
    </section>
  );
}
