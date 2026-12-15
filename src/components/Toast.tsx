import { useEffect } from 'react';
import type { Notice } from '../app/store';
import { CloseIcon } from './icons';

/** Polite live region. The region is always mounted so screen readers announce changes. */
export function Toast({ notice, onDismiss }: { notice: Notice | null; onDismiss(): void }) {
  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(onDismiss, 6000);
    return () => window.clearTimeout(t);
  }, [notice, onDismiss]);
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {notice && (
        <div className="toast" key={notice.id} data-testid="toast">
          <span>{notice.text}</span>
          <button type="button" className="icon-btn" aria-label="Dismiss message" onClick={onDismiss}>
            <CloseIcon />
          </button>
        </div>
      )}
    </div>
  );
}
