import { readBackup } from '../storage/persist';

const REASONS = {
  unreadable: 'The saved file is damaged.',
  invalid: 'The saved progress does not match this version of the game.',
  'future-version': 'The saved progress was made by a newer version of the game.',
  'migration-failed': 'The saved progress could not be updated to this version.',
} as const;

/** Safe reset path (spec §13). The old data can be downloaded before starting fresh. */
export function ResetOffered({ reason, onAccept }: { reason: keyof typeof REASONS; onAccept(): void }) {
  const download = () => {
    const text = readBackup(window.localStorage) ?? '';
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sanor-word2world-old-progress.json';
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <main className="page" id="main">
      <div className="page-inner">
        <section className="ticket card status-panel" role="alert" data-testid="reset-offered">
          <span className="tag warn">Saved progress problem</span>
          <h1 tabIndex={-1} data-autofocus>
            We could not open your saved progress
          </h1>
          <p>{REASONS[reason]}</p>
          <p className="muted">A copy has been kept. You can download it for your teacher before starting again.</p>
          <p lang="th" className="muted">
            ระบบเก็บสำเนาไว้แล้ว ดาวน์โหลดเก็บไว้ให้ครูก่อนเริ่มใหม่ได้
          </p>
          <button type="button" className="btn btn-ghost" onClick={download}>
            Download the old data
          </button>
          <button type="button" className="btn btn-primary" onClick={onAccept}>
            Start fresh
          </button>
        </section>
      </div>
    </main>
  );
}
