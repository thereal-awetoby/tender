import { DownloadIcon, ExternalIcon } from './icons';
import { formatFiat, formatTokenDisplay, formatUsdMicros, formatUtc, shortAddress } from '@/lib/format';
import type { PaidDetails, PublicInvoice } from '@/lib/types';
import { BASE_PATH } from '@/lib/config';

export default function PaidState({ paid, invoice }: { paid: PaidDetails | null; invoice: PublicInvoice }) {
  const solscan = paid ? `https://solscan.io/tx/${paid.signature}` : null;

  return (
    <section className="card paid">
      <p className="eyebrow">Receipt</p>
      <h2>Paid</h2>
      <p className="when">{paid ? formatUtc(paid.at) : 'This invoice has been paid.'}</p>

      {paid && solscan && (
        <>
          <dl className="kv">
            <div>
              <dt>Invoice value</dt>
              <dd className="mono">
                {formatFiat(invoice.fiatAmount, invoice.currency)}
                {invoice.currency !== 'USD' && ` (${formatUsdMicros(invoice.usdMicros)})`}
              </dd>
            </div>
            <div>
              <dt>Paid with</dt>
              <dd className="mono">
                {formatTokenDisplay(paid.paidRaw, paid.paidDecimals, paid.paidSymbol)} {paid.paidSymbol}
              </dd>
            </div>
            {paid.converted && (
              <div>
                <dt>Received</dt>
                <dd className="mono">
                  {formatTokenDisplay(paid.receivedRaw, paid.receivedDecimals, paid.receivedSymbol)} {paid.receivedSymbol}
                </dd>
              </div>
            )}
            <div>
              <dt>Paid to</dt>
              <dd>{invoice.freelancerName}</dd>
            </div>
            <div>
              <dt>Transaction</dt>
              <dd className="code">{shortAddress(paid.signature)}</dd>
            </div>
          </dl>
          <div className="paid-actions">
            <a href={`${BASE_PATH}/api/invoices/${invoice.id}/receipt`} className="btn btn-primary" download>
              <DownloadIcon />
              Receipt
            </a>
            <a href={solscan} target="_blank" rel="noreferrer" className="btn btn-ghost">
              <ExternalIcon />
              Solscan
            </a>
          </div>
        </>
      )}
    </section>
  );
}
