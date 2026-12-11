/** For clients new to paying on Solana: what happens, in three steps. */
export default function HowToPay() {
  return (
    <section className="card howto">
      <div className="card-head">
        <h2 className="card-title">How to pay</h2>
      </div>
      <ol className="howto-list">
        <li>Pick a token you hold. Tender checks it and holds the amount for 5 minutes.</li>
        <li>
          On a phone, tap Open in wallet app. On a computer, scan the code with your phone, or pay with a browser
          wallet.
        </li>
        <li>Approve the payment in your wallet. This page updates as soon as it lands on Solana.</li>
      </ol>
      <p className="note">No wallet yet? Phantom and Solflare both work. Keep a little SOL in it for the network fee.</p>
    </section>
  );
}
