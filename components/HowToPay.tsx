import { CheckIcon, CoinIcon, QrIcon } from './icons';

/** For clients new to paying on Solana: what happens, in three steps. */
export default function HowToPay() {
  return (
    <section className="card howto">
      <div className="card-head">
        <h2 className="card-title">How to pay</h2>
      </div>
      <ul className="howto-list">
        <li>
          <CoinIcon />
          <span>Pick a token you hold. Its amount is held for 5 minutes.</span>
        </li>
        <li>
          <QrIcon />
          <span>Open it in your wallet app, or scan the code.</span>
        </li>
        <li>
          <CheckIcon />
          <span>Approve. This page updates when it lands.</span>
        </li>
      </ul>
      <p className="note">New to Solana? Phantom and Solflare both work.</p>
    </section>
  );
}
