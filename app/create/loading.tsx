/** Shown at once while today's exchange rates load. */
export default function LoadingCreate() {
  return (
    <div className="page-quiet" aria-busy="true" aria-label="Loading">
      <header className="wrap page-head">
        <span className="bone" style={{ width: 110, height: 26, borderRadius: 999 }} />
        <span className="bone bone-title" style={{ width: 'min(380px, 70%)' }} />
        <span className="bone bone-line" style={{ width: 'min(420px, 80%)', marginTop: 14 }} />
      </header>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            <section className="card">
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} style={{ marginTop: i ? 26 : 0 }}>
                  <span className="bone bone-line" style={{ width: 110, height: 12 }} />
                  <span className="bone" style={{ height: 48, marginTop: 10, borderRadius: 14 }} />
                </div>
              ))}
            </section>
          </div>
          <aside className="app-aside">
            <section className="card">
              <span className="bone" style={{ height: 220, borderRadius: 14 }} />
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
