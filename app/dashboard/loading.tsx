/** Shown at once while the dashboard reads your invoices. */
export default function LoadingDashboard() {
  return (
    <div className="page-quiet" aria-busy="true" aria-label="Loading your dashboard">
      <header className="wrap page-head">
        <span className="bone" style={{ width: 110, height: 26, borderRadius: 999 }} />
        <span className="bone bone-title" style={{ width: 'min(380px, 70%)' }} />
        <span className="bone" style={{ width: 130, height: 32, marginTop: 14, borderRadius: 999 }} />
      </header>
      <div className="wrap dash-tabs">
        <span className="bone" style={{ width: 'min(330px, 100%)', height: 44, borderRadius: 999 }} />
      </div>
      <div className="wrap page-body">
        <div className="stats accounting">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="stat">
              <span className="bone bone-line" style={{ width: 80 }} />
              <span className="bone" style={{ width: 130, height: 30, marginTop: 14 }} />
            </div>
          ))}
        </div>
        <div className="app-grid dash-grid">
          <div className="dash-main">
            <section className="card">
              <span className="bone bone-line" style={{ width: 90 }} />
              <div className="bone-rows">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="bone-row">
                    <div>
                      <span className="bone bone-line" style={{ width: 'min(260px, 70%)' }} />
                      <span className="bone bone-line" style={{ width: 'min(160px, 45%)', marginTop: 8, height: 12 }} />
                    </div>
                    <span className="bone bone-line" style={{ width: 90 }} />
                  </div>
                ))}
              </div>
            </section>
          </div>
          <aside className="dash-aside">
            <section className="card">
              <span className="bone bone-line" style={{ width: 130 }} />
              <span className="bone" style={{ height: 42, marginTop: 22, borderRadius: 999 }} />
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
