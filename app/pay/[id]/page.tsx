import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import PayFlow from '@/components/PayFlow';
import ShareCard from '@/components/ShareCard';
import { getCuratedTokens } from '@/lib/coingecko';
import { CURATED_TOKENS } from '@/lib/config';
import { getInvoice, getPaidDetails, toPublicInvoice } from '@/lib/db';
import { formatFiat } from '@/lib/format';
import type { TokenOption } from '@/lib/types';

export const dynamic = 'force-dynamic';

type Props = { params: { id: string }; searchParams: { created?: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const invoice = await getInvoice(params.id).catch(() => null);
  return {
    title: invoice ? `Invoice from ${invoice.freelancer_name}` : 'Invoice not found',
    description: invoice?.description,
  };
}

export default async function PayPage({ params, searchParams }: Props) {
  const invoice = await getInvoice(params.id);
  if (!invoice) notFound();

  const paid = await getPaidDetails(invoice);

  let tokens: TokenOption[];
  let pricesAvailable = true;
  try {
    tokens = await getCuratedTokens();
  } catch {
    pricesAvailable = false;
    tokens = CURATED_TOKENS.map((t) => ({ ...t, name: null, image: null, priceUsd: null, change24h: null }));
  }

  // Right after creating it, the freelancer lands here: show the share card, and don't count it as opened.
  const justCreated = searchParams.created === '1';
  return (
    <PayFlow
      invoice={toPublicInvoice(invoice)}
      initialPaid={paid}
      tokens={tokens}
      pricesAvailable={pricesAvailable}
      trackView={!justCreated}
      share={
        justCreated && invoice.status === 'pending' ? (
          <ShareCard
            invoiceId={invoice.id}
            freelancerName={invoice.freelancer_name}
            amount={formatFiat(invoice.fiat_amount, invoice.fiat_currency)}
          />
        ) : null
      }
    />
  );
}
