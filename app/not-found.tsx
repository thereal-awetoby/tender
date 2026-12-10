import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl py-16 text-center">
      <p className="text-sm font-semibold text-brand mb-2">404</p>
      <h1 className="text-2xl font-semibold text-ink mb-2">Page not found</h1>
      <p className="text-muted mb-6">This invoice link may be wrong, or the page has moved.</p>
      <Link
        href="/"
        className="inline-flex items-center justify-center rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-white hover:bg-brand-dark transition-colors"
      >
        Go home
      </Link>
    </div>
  );
}
