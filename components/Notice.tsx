'use client';

import { useEffect } from 'react';

export interface NoticeData {
  /** Changes for every notice, so the same text twice still restarts the timer. */
  key: number;
  title: string;
  body?: string;
}

/** A short message in the corner that clears itself, e.g. when a payment arrives. */
export default function Notice({ notice, onClose }: { notice: NoticeData | null; onClose: () => void }) {
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(onClose, notice.body ? 8000 : 2500);
    return () => clearTimeout(t);
  }, [notice, onClose]);

  return (
    <div className="notice-host" role="status" aria-live="polite">
      {notice && (
        <div className="toast" key={notice.key}>
          <div>
            <p className="toast-title">{notice.title}</p>
            {notice.body && <p className="toast-body">{notice.body}</p>}
          </div>
          <button type="button" className="toast-close" aria-label="Dismiss" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
              <path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}
