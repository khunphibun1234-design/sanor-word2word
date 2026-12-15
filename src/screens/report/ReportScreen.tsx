import { useMemo, useState } from 'react';
import { useApp } from '../../app/store';
import { buildReport } from '../../report/report';
import { downloadText } from '../../report/download';
import { ReportView } from './ReportView';

/**
 * The learner's printable report and the file they give their teacher (D4).
 * The file holds ids, counts and yes/no answers; the nickname only if the learner ticks it.
 */
export function ReportScreen({ onBack, onSpeaking }: { onBack(): void; onSpeaking: (() => void) | null }) {
  const data = useApp((s) => s.data);
  const report = useMemo(() => buildReport(data), [data]);
  const [saved, setSaved] = useState<string | null>(null);
  if (!report) return null;
  const label = data.learner?.displayName ? data.learner.displayName : `Learner ${report.learnerId.slice(0, 8)}`;
  return (
    <div className="page report-page">
      <div className="page-inner report-inner">
        <section className="card ticket no-print">
          <span className="eyebrow">My learning report</span>
          <h1 tabIndex={-1} data-autofocus>
            Learning Report
          </h1>
          <p className="muted small" lang="th">
            รายงานการเรียนรู้ของฉัน
          </p>
          <div className="report-actions">
            <button type="button" className="btn btn-primary" onClick={() => window.print()} data-testid="print-report">
              Print or save as PDF
            </button>
            {onSpeaking && (
              <button type="button" className="btn btn-ghost" onClick={onSpeaking} data-testid="open-speaking">
                Show my speaking
              </button>
            )}
          </div>
          <h2 className="h-small">Give my file to my teacher</h2>
          <p className="small">The file has your progress as numbers and yes/no answers. No recordings, no card name, no comments.</p>
          <label className="check">
            <input type="checkbox" checked={data.speaking.showNameToTeacher} onChange={(e) => useApp.getState().setShowNameToTeacher(e.target.checked)} data-testid="share-name" />
            <span>Show my nickname to my teacher{data.learner?.displayName ? ` (“${data.learner.displayName}”)` : ''}</span>
          </label>
          <button
            type="button"
            className="btn btn-emerald btn-block"
            onClick={() => {
              const out = useApp.getState().exportReport();
              if (!out) return;
              downloadText(out.fileName, out.json, 'application/json');
              setSaved(out.fileName);
            }}
            data-testid="export-report"
          >
            Save my file
          </button>
          {saved && (
            <p className="small" role="status" data-testid="export-done">
              Saved as {saved}. Give it to your teacher (for example by the school’s file sharing).
            </p>
          )}
        </section>
        <section className="card ticket print-area">
          <ReportView report={report} teacher={null} label={label} />
        </section>
        <button type="button" className="btn btn-ghost btn-block no-print" onClick={onBack} data-testid="report-back">
          Back to the game
        </button>
      </div>
    </div>
  );
}
