import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import ProfilePayForm from '@/components/ProfilePayForm';
import { getProfileByUsername, listTemplates, toPublicTemplate } from '@/lib/db';
import { shortAddress } from '@/lib/format';

export const dynamic = 'force-dynamic';

type Props = { params: { username: string } };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const profile = await getProfileByUsername(params.username).catch(() => null);
  if (!profile) return { title: 'Page not found' };
  return {
    title: `Pay ${profile.display_name}`,
    description: profile.bio ?? `Pay ${profile.display_name} with SOL, USDC or any Solana token.`,
  };
}

export default async function ProfilePage({ params }: Props) {
  const profile = await getProfileByUsername(params.username);
  if (!profile) notFound();
  const templates = await listTemplates(profile.wallet).catch(() => []);

  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">Pay with any Solana token</p>
        <h1 className="page-title">{profile.display_name}</h1>
        {profile.bio && <p className="page-sub">{profile.bio}</p>}
      </header>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            <ProfilePayForm
              username={profile.username}
              displayName={profile.display_name}
              services={templates.map(toPublicTemplate)}
              defaultCurrency={profile.default_currency}
            />
          </div>
          <aside className="app-aside">
            <section className="card">
              <div className="card-head">
                <h2 className="card-title">How paying works</h2>
              </div>
              <dl className="kv">
                <div>
                  <dt>Pays to</dt>
                  <dd className="code">{shortAddress(profile.wallet)}</dd>
                </div>
                <div>
                  <dt>Tokens</dt>
                  <dd>SOL, USDC or any Solana token</dd>
                </div>
                <div>
                  <dt>Price</dt>
                  <dd>Held 5 minutes once you pick a token</dd>
                </div>
                <div>
                  <dt>Checks</dt>
                  <dd>Token safety and liquidity, shown first</dd>
                </div>
              </dl>
              <p className="note">
                When you continue, the amount is locked in US dollars, so it doesn&apos;t move with the market.
              </p>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
