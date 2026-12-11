/** Shown at once while the token’s market data loads. */
export default function LoadingToken() {
  return (
    <div className="page-quiet" aria-busy="true" aria-label="Loading token">
      <header className="wrap page-head">
        <span className="bone" style={{ width: 80, height: 26, borderRadius: 999 }} />
        <span className="bone bone-title" style={{ width: 'min(420px, 75%)' }} />
        <span className="bone bone-line" style={{ width: 'min(360px, 80%)', marginTop: 16 }} />
      </header>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main rates-main">
            <section className="card">
              <span className="bone bone-line" style={{ width: 100 }} />
              <span className="bone" style={{ height: 60, marginTop: 20, borderRadius: 12 }} />
              <div className="bone-rows">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="bone-row">
                    <span className="bone bone-line" style={{ width: 'min(180px, 55%)' }} />
                    <span className="bone bone-line" style={{ width: 100 }} />
                  </div>
                ))}
              </div>
            </section>
          </div>
          <aside className="app-aside">
            <section className="card">
              <span className="bone bone-line" style={{ width: 110 }} />
              <div className="bone-rows">
                {Array.from({ length: 8 }, (_, i) => (
                  <div key={i} className="bone-row">
                    <span className="bone bone-line" style={{ width: 90 }} />
                    <span className="bone bone-line" style={{ width: 70 }} />
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
