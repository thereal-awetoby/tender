import SignIn from './SignIn';

/** What a dashboard tab shows before the wallet has signed in. */
export default function DashSignIn({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="page-quiet">
      <header className="wrap page-head">
        <p className="eyebrow">Dashboard</p>
        <h1 className="page-title">{title}</h1>
        <p className="page-sub">{sub}</p>
      </header>
      <div className="wrap page-body">
        <div className="signin-wrap">
          <SignIn />
        </div>
      </div>
    </div>
  );
}
