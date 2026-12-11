/** Shown at once while the invoice and live prices load. */
export default function LoadingInvoice() {
  return (
    <div className="page-quiet" aria-busy="true" aria-label="Loading invoice">
      <header className="wrap page-head">
        <span className="bone" style={{ width: 160, height: 26, borderRadius: 999 }} />
        <span className="bone bone-title" style={{ width: 'min(420px, 70%)' }} />
        <span className="bone bone-line" style={{ width: 'min(340px, 60%)', marginTop: 14 }} />
        <span className="bone" style={{ width: 'min(380px, 80%)', height: 58, marginTop: 34, borderRadius: 12 }} />
      </header>
      <div className="wrap page-body">
        <div className="app-grid">
          <div className="app-main">
            <section className="card">
              <span className="bone bone-line" style={{ width: 90 }} />
              <div className="tokens" style={{ marginTop: 22 }}>
                {Array.from({ length: 8 }, (_, i) => (
                  <span key={i} className="bone" style={{ height: 104, borderRadius: 14 }} />
                ))}
              </div>
            </section>
          </div>
          <aside className="app-aside">
            <section className="card">
              <span className="bone bone-line" style={{ width: 80 }} />
              <div className="bone-rows">
                {Array.from({ length: 7 }, (_, i) => (
                  <div key={i} className="bone-row">
                    <span className="bone bone-line" style={{ width: 70 }} />
                    <span className="bone bone-line" style={{ width: 110 }} />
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
