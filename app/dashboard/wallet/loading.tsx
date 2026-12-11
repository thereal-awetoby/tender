/** Shown at once while the wallet's balances load. */
export default function LoadingWallet() {
  return (
    <div className="page-quiet" aria-busy="true" aria-label="Loading your wallet">
      <header className="wrap page-head">
        <span className="bone" style={{ width: 110, height: 26, borderRadius: 999 }} />
        <span className="bone bone-title" style={{ width: 'min(380px, 70%)' }} />
        <span className="bone" style={{ width: 130, height: 32, marginTop: 14, borderRadius: 999 }} />
      </header>
      <div className="wrap dash-tabs">
        <span className="bone" style={{ width: 'min(330px, 100%)', height: 44, borderRadius: 999 }} />
      </div>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            <section className="card">
              <span className="bone bone-line" style={{ width: 90 }} />
              <span className="bone" style={{ width: 220, height: 34, marginTop: 22 }} />
              <div className="bone-rows">
                {Array.from({ length: 5 }, (_, i) => (
                  <div key={i} className="bone-row">
                    <span className="bone bone-line" style={{ width: 'min(200px, 60%)' }} />
                    <span className="bone bone-line" style={{ width: 90 }} />
                  </div>
                ))}
              </div>
            </section>
          </div>
          <aside className="app-aside">
            <section className="card">
              <span className="bone bone-line" style={{ width: 100 }} />
              {Array.from({ length: 2 }, (_, i) => (
                <span key={i} className="bone" style={{ height: 64, marginTop: 14, borderRadius: 14 }} />
              ))}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
