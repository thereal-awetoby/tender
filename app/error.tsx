'use client';

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="wrap page-body">
      <div className="card empty">
        <p className="eyebrow">Error</p>
        <h1>Something went wrong</h1>
        <p>The page couldn&apos;t load. Try again in a moment.</p>
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
