import type { ReactNode } from 'react';

/** The arrow on forward actions, with square ends to match the mark. */
export function ArrowIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      <path d="M4.5 12h14" />
      <path d="m12.5 6 6 6-6 6" />
    </svg>
  );
}

/*
 * Everything else: one line-icon family on a 24 grid, 1.5 stroke, round ends.
 * Icons are decoration only; the button around them carries the label.
 */
function Line({ size = 18, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

type P = { size?: number };

export const MoreIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="5.5" cy="12" r="1.35" fill="currentColor" stroke="none" />
    <circle cx="12" cy="12" r="1.35" fill="currentColor" stroke="none" />
    <circle cx="18.5" cy="12" r="1.35" fill="currentColor" stroke="none" />
  </Line>
);

export const TrashIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M4 6.5h16" />
    <path d="M9.5 6.5V5a1.5 1.5 0 0 1 1.5-1.5h2A1.5 1.5 0 0 1 14.5 5v1.5" />
    <path d="m6 6.5.8 12.13a2 2 0 0 0 2 1.87h6.4a2 2 0 0 0 2-1.87L18 6.5" />
    <path d="M10 10.5v6M14 10.5v6" />
  </Line>
);

export const CopyIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
    <path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />
  </Line>
);

export const DuplicateIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="8.5" y="8.5" width="12" height="12" rx="2.5" />
    <path d="M14.5 12v5M12 14.5h5" />
    <path d="M15.5 8.5V6A2.5 2.5 0 0 0 13 3.5H6A2.5 2.5 0 0 0 3.5 6v7A2.5 2.5 0 0 0 6 15.5h2.5" />
  </Line>
);

export const CheckIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Line>
);

export const CloseIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />
  </Line>
);

export const ExternalIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M14 4.5h5.5V10" />
    <path d="m19.5 4.5-8.5 8.5" />
    <path d="M18.5 14v3.5a2 2 0 0 1-2 2h-10a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2H10" />
  </Line>
);

export const LinkIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M10 14a4 4 0 0 0 5.66 0l3-3A4 4 0 0 0 13 5.34l-1 1" />
    <path d="M14 10a4 4 0 0 0-5.66 0l-3 3A4 4 0 0 0 11 18.66l1-1" />
  </Line>
);

export const DownloadIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M12 4v11" />
    <path d="m7.5 10.5 4.5 4.5 4.5-4.5" />
    <path d="M4.5 16v2a2.5 2.5 0 0 0 2.5 2.5h10a2.5 2.5 0 0 0 2.5-2.5v-2" />
  </Line>
);

export const ShareIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M12 14.5v-11" />
    <path d="m8 7.5 4-4 4 4" />
    <path d="M8.5 10.5H7.5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-1" />
  </Line>
);

export const QrIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <path d="M13.5 13.5h2.5v2.5M20.5 13.5v.01M18 16v4.5h2.5M13.5 18.5v2" />
  </Line>
);

export const EditIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M4.5 19.5h4L18.6 9.4a2.83 2.83 0 0 0-4-4L4.5 15.5v4z" />
    <path d="m13.5 6.5 4 4" />
  </Line>
);

export const LogoutIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M10 4.5H7A2.5 2.5 0 0 0 4.5 7v10A2.5 2.5 0 0 0 7 19.5h3" />
    <path d="m15.5 8 4 4-4 4" />
    <path d="M19.5 12H10" />
  </Line>
);

export const ChatIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M20.5 11.5c0 4.14-3.8 7.5-8.5 7.5a9.7 9.7 0 0 1-3.2-.54L4 19.5l1.2-3.5a7 7 0 0 1-1.7-4.5C3.5 7.36 7.3 4 12 4s8.5 3.36 8.5 7.5z" />
  </Line>
);

export const MailIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
  </Line>
);

export const BoltIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M13 3.5 5.5 13.5h6l-1 7 7.5-10h-6l1-7z" />
  </Line>
);

export const ReceiptIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M5.5 3.5h13v17l-2.2-1.5-2.1 1.5-2.2-1.5-2.2 1.5-2.1-1.5-2.2 1.5z" />
    <path d="M9 8.5h6M9 12h6M9 15.5h3.5" />
  </Line>
);

export const FileIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10z" />
    <path d="M13.5 3.5v5h5" />
    <path d="M9 13h6M9 16.5h4" />
  </Line>
);

export const FilePlusIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M13.5 3.5h-6a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-10z" />
    <path d="M13.5 3.5v5h5" />
    <path d="M12 11.5v6M9 14.5h6" />
  </Line>
);

export const BanIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="m6 6 12 12" />
  </Line>
);

export const SearchIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m20 20-4.2-4.2" />
  </Line>
);

export const EyeIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="3" />
  </Line>
);

export const WalletIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="3.5" y="5.5" width="17" height="13" rx="2.5" />
    <path d="M20.5 9.5h-4a2.5 2.5 0 0 0 0 5h4" />
    <path d="M16.5 12h.01" />
  </Line>
);

export const ChevronDownIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />
  </Line>
);

export const LockIcon = ({ size }: P) => (
  <Line size={size}>
    <rect x="5" y="10.5" width="14" height="10" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <path d="M12 14.5v2" />
  </Line>
);

export const ShieldIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M12 3.5 5 6.2v5.4c0 4.1 2.9 7.6 7 8.9 4.1-1.3 7-4.8 7-8.9V6.2z" />
    <path d="m9 12 2.2 2.2L15.5 10" />
  </Line>
);

export const DropIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M12 3.5S6 9.9 6 14a6 6 0 0 0 12 0c0-4.1-6-10.5-6-10.5z" />
    <path d="M9.2 14.6a2.9 2.9 0 0 0 2.6 2.6" />
  </Line>
);

export const SwapIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M4.5 8.5h15M16 5l3.5 3.5L16 12" />
    <path d="M19.5 15.5h-15M8 12l-3.5 3.5L8 19" />
  </Line>
);

export const CoinIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M14.5 9.2a2.7 2.7 0 0 0-2.5-1.2c-1.4 0-2.5.8-2.5 2s1.1 1.6 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2a2.7 2.7 0 0 1-2.5-1.2M12 6.5V8M12 16v1.5" />
  </Line>
);

export const UsersIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 19.5c.6-3.3 3.3-5.5 6.5-5.5s5.9 2.2 6.5 5.5" />
    <path d="M15.5 4.8a3.5 3.5 0 0 1 0 6.4" />
    <path d="M17.5 14.3c2.1.7 3.6 2.6 4 5.2" />
  </Line>
);

export const BankIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M3.5 9.5 12 4.5l8.5 5" />
    <path d="M5.5 10v7M10 10v7M14 10v7M18.5 10v7" />
    <path d="M3.5 19.5h17" />
  </Line>
);

export const ChartIcon = ({ size }: P) => (
  <Line size={size}>
    <path d="M3.5 4v16.5H20" />
    <path d="m7 15 4-4.5 3 3L19.5 7" />
  </Line>
);

export const ClockIcon = ({ size }: P) => (
  <Line size={size}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Line>
);
