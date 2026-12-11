import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap page-body">
      <div className="card empty">
        <p className="eyebrow">404</p>
        <h1>Nothing here</h1>
        <p>This link doesn&apos;t match an invoice. Check it with the person who sent it.</p>
        <Link href="/" className="btn btn-ghost">
          Go to Tender
        </Link>
      </div>
    </div>
  );
}
