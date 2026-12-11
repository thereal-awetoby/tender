/** Tender's mark: a lowercase t with two crossbars, drawn like a currency sign. */
export function LogoMark({ size = 26 }: { size?: number }) {
  return (
    <svg className="logo-mark" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M13 3.5v17a6.5 6.5 0 0 0 6.5 6.5H24" stroke="currentColor" strokeWidth="3.4" />
      <path className="logo-bars" d="M7.5 10.75h16M7.5 17.25h16" strokeWidth="3.4" />
    </svg>
  );
}

export default function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="logo">
      <LogoMark size={size} />
      <span className="logo-word">tender</span>
    </span>
  );
}
