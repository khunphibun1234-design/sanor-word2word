import { useState } from 'react';
import { Dialog } from './Dialog';

export function MenuPanel({
  open,
  onClose,
  onHowToPlay,
  onReview,
  onReport,
  onSpeaking,
  onTeacher,
  onErase,
}: {
  open: boolean;
  onClose(): void;
  onHowToPlay(): void;
  onReview(): void;
  onReport(): void;
  /** Null until the Lunch Mission is complete. */
  onSpeaking: (() => void) | null;
  onTeacher(): void;
  onErase(): void;
}) {
  const [confirming, setConfirming] = useState(false);
  const close = () => {
    setConfirming(false);
    onClose();
  };
  return (
    <Dialog open={open} title="Paused" onClose={close} testId="menu-dialog">
      {!confirming ? (
        <div className="menu-list">
          <button type="button" className="btn btn-emerald" onClick={close}>
            Resume
          </button>
          <button type="button" className="btn btn-ghost" onClick={onHowToPlay}>
            How to play
          </button>
          <button type="button" className="btn btn-ghost" onClick={onReview} data-testid="menu-review">
            Review my words
          </button>
          {onSpeaking && (
            <button type="button" className="btn btn-ghost" onClick={onSpeaking} data-testid="menu-speaking">
              Show my speaking
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onReport} data-testid="menu-report">
            My learning report
          </button>
          <button type="button" className="btn btn-ghost" onClick={onTeacher} data-testid="menu-teacher">
            Teacher dashboard
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(true)}>
            Erase my data on this device
          </button>
        </div>
      ) : (
        <div className="menu-list" role="group" aria-label="Confirm erase">
          <p>
            This deletes your learner card and all progress saved on this device. It cannot be undone.{' '}
            <span lang="th">ข้อมูลทั้งหมดในเครื่องนี้จะถูกลบและกู้คืนไม่ได้</span>
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              setConfirming(false);
              onErase();
            }}
          >
            Yes, erase everything
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setConfirming(false)}>
            No, keep my data
          </button>
        </div>
      )}
    </Dialog>
  );
}
