import { ImageResponse } from 'next/og';
import { isOverdue } from '@/lib/accounting';
import { getInvoice } from '@/lib/db';
import { formatDate, formatFiat } from '@/lib/format';
import { clip, OG_SIZE, OgCard, ogOptions, type OgDot } from '@/lib/og';

export const runtime = 'nodejs';
export const alt = 'A Tender invoice: the amount, who it is from, and its status';
export const size = OG_SIZE;
export const contentType = 'image/png';

/** The preview WhatsApp and X show for a pay link: amount, who it's from, and where it stands. */
export default async function Image({ params }: { params: { id: string } }) {
  const invoice = await getInvoice(params.id).catch(() => null);

  let card: { eyebrow: string; big: string; sub: string | null; status: string | null; dot: OgDot };
  if (!invoice) {
    card = { eyebrow: 'Invoice', big: 'Pay in any token', sub: null, status: null, dot: null };
  } else {
    const overdue = isOverdue({ status: invoice.status, dueDate: invoice.due_date });
    card = {
      eyebrow: clip(`Invoice from ${invoice.freelancer_name}`, 52),
      big: formatFiat(String(invoice.fiat_amount), invoice.fiat_currency),
      sub: clip(invoice.description, 52),
      status:
        invoice.status === 'paid'
          ? 'Paid'
          : invoice.status === 'cancelled'
            ? 'Cancelled'
            : overdue && invoice.due_date
              ? `Overdue since ${formatDate(invoice.due_date)}`
              : invoice.due_date
                ? `Due ${formatDate(invoice.due_date)}`
                : 'Due on receipt',
      dot: invoice.status === 'paid' ? 'solid' : invoice.status === 'cancelled' ? null : overdue ? 'accent' : 'hollow',
    };
  }
  const footLeft = 'Pay with SOL, USDC or any Solana token';
  const options = await ogOptions([card.eyebrow, card.big, card.sub ?? '', card.status ?? '', footLeft].join(''));

  return new ImageResponse(
    <OgCard eyebrow={card.eyebrow} big={card.big} sub={card.sub} footLeft={footLeft} footRight={card.status} dot={card.dot} />,
    options,
  );
}
