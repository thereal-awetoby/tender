import Link from "next/link";

const steps = [
  {
    title: "Create an invoice",
    body: "Set the amount in your currency. We lock the USD value at the live CoinGecko rate.",
  },
  {
    title: "Share the link",
    body: "Send your client a payment link. They pick any Solana token to pay with.",
  },
  {
    title: "Get paid directly",
    body: "Funds land in your wallet. Non-custodial, no middleman. Auto-convert to USDC if you want.",
  },
];

export default function HomePage() {
  return (
    <div className="mx-auto max-w-3xl">
      <section className="pt-10 pb-10 sm:pt-16 sm:pb-14">
        <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide uppercase text-brand mb-5">
          <span className="w-1.5 h-1.5 rounded-full bg-brand" />
          Built on Solana
        </p>
        <h1 className="text-4xl sm:text-5xl font-semibold tracking-tight text-ink leading-[1.1] text-balance max-w-2xl">
          Invoice in your currency.
          <span className="text-brand"> Get paid in crypto.</span>
        </h1>
        <p className="mt-5 text-base sm:text-lg text-muted max-w-xl leading-relaxed">
          A simple invoicing tool for freelancers. Create an invoice in USD, NGN, EUR or GBP,
          share a link, and let your client pay with any Solana token — safely.
        </p>
        <div className="mt-8 flex flex-col sm:flex-row gap-3">
          <Link
            href="/create"
            className="inline-flex items-center justify-center rounded-xl bg-brand px-6 py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-brand-dark transition-colors"
          >
            Create an invoice
          </Link>
          <a
            href="#how-it-works"
            className="inline-flex items-center justify-center rounded-xl border border-line bg-white px-6 py-3.5 text-sm font-semibold text-ink hover:bg-surface transition-colors"
          >
            How it works
          </a>
        </div>
      </section>

      <section id="how-it-works" className="py-8 border-t border-line/70">
        <h2 className="text-sm font-semibold tracking-wide uppercase text-muted mb-6">
          How it works
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map((s, i) => (
            <div
              key={s.title}
              className="rounded-2xl border border-line bg-white p-5 shadow-card"
            >
              <div className="w-8 h-8 rounded-lg bg-brand-light text-brand flex items-center justify-center text-sm font-semibold mb-4">
                {i + 1}
              </div>
              <h3 className="font-semibold text-ink mb-1.5">{s.title}</h3>
              <p className="text-sm text-muted leading-relaxed">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="py-8 border-t border-line/70">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-ok" />
              <h3 className="font-semibold text-ink text-sm">Locked rates</h3>
            </div>
            <p className="text-sm text-muted leading-relaxed">
              Invoice value is locked in USD at creation. The token amount is locked for 5 minutes
              at payment time, so nobody gets surprised.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-ok" />
              <h3 className="font-semibold text-ink text-sm">Safety checks</h3>
            </div>
            <p className="text-sm text-muted leading-relaxed">
              Every token shows a CoinGecko GT Score, mint/freeze authority status, honeypot flag,
              and an estimated execution loss before the client pays.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-ok" />
              <h3 className="font-semibold text-ink text-sm">Any Solana token</h3>
            </div>
            <p className="text-sm text-muted leading-relaxed">
              Clients can pay with SOL, USDC, USDT, JUP, BONK, WIF, JTO, PYTH — or paste any SPL
              token mint.
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5">
            <div className="flex items-center gap-2 mb-2">
              <span className="inline-block w-2 h-2 rounded-full bg-ok" />
              <h3 className="font-semibold text-ink text-sm">Non-custodial</h3>
            </div>
            <p className="text-sm text-muted leading-relaxed">
              Payments go straight to your wallet. Optional auto-convert to USDC via Jupiter happens
              in the same transaction.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
