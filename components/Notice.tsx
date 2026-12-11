'use client';

import { useEffect } from 'react';
import { CloseIcon } from './icons';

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
            <CloseIcon size={16} />
          </button>
        </div>
      )}
    </div>
  );
}
