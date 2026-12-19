import { useEffect, useMemo, useRef, useState } from 'react';
import { BRAND } from '../../data/brand';
import { LogoDesktop, LogoMain } from '../../components/Brand';
import { useApp } from '../../app/store';
import { CRITERION, meetsCriterion, RUBRIC, type RubricDimension, type RubricScores } from '../../assessment/rubric';
import { EVIDENCE_MODES, type EvidenceMode } from '../../assessment/speakingEvidence';
import { STAGES, STAGE_META } from '../../learning/cycle/wordLinkLife';
import { buildReport, MAX_REPORT_BYTES, supportOf, type LearnerReport } from '../../report/report';
import { SUPPORT_LABEL, unaidedText } from '../../learning/support/supportStatus';
import { downloadText } from '../../report/download';
import * as D from '../../teacher/dashboard';
import { useTeacher, type ImportOutcome } from '../../teacher/teacherStore';
import { ChoiceGroup } from '../practice/ChoiceGroup';
import { ReportView } from '../report/ReportView';
import { MODE_TEXT } from '../speaking/SpeakingScreen';

const IMPORT_TEXT: Record<ImportOutcome['result'], string> = {
  added: 'added',
  updated: 'updated',
  'older-ignored': 'older than the one you have: not changed',
  'roster-full': `not added: the dashboard holds ${D.MAX_LEARNERS} learners`,
  TOO_LARGE: 'refused: file too large',
  NOT_JSON: 'refused: not a learner file',
  NOT_A_REPORT: 'refused: not a SANOR WORD2WORD learner file',
  INVALID: 'refused: the file is damaged or changed',
  INCONSISTENT: 'not added: the numbers in this file contradict each other (for example more words right than words tried), so it cannot be used reliably. The file itself is not changed; ask the learner to export it again',
};
const ASSESS_ERROR: Record<D.AssessmentError, string> = {
  INCOMPLETE: 'Choose a level for all four parts.',
  OUT_OF_RANGE: 'Levels are 1 to 4.',
  UNKNOWN_LEARNER: 'This learner is no longer in the dashboard.',
  FIRST_NEEDED: 'Save the first attempt before a latest attempt.',
  BAD_NOTE: 'Use letters, numbers and simple punctuation (up to 300 characters).',
};

/**
 * Basic Teacher Dashboard (spec §12). Data: this device's learner plus learner
 * files the teacher imports (D4). Stored on this device only, behind a local PIN.
 */
export function TeacherDashboard({ onBack, backLabel }: { onBack(): void; backLabel: string }) {
  const t = useTeacher();
  // Loaded on demand: focus our own heading once it exists, and again when the dashboard unlocks or locks.
  useEffect(() => {
    const id = requestAnimationFrame(() => document.querySelector<HTMLElement>('.teacher-page [data-autofocus]')?.focus({ preventScroll: true }));
    return () => cancelAnimationFrame(id);
  }, [t.unlocked]);
  return (
    <div className="page teacher-page" data-testid="teacher-page">
      <div className="page-inner teacher-inner">
        {!t.unlocked ? <TeacherGate onBack={onBack} backLabel={backLabel} /> : <Dashboard onBack={onBack} backLabel={backLabel} />}
      </div>
    </div>
  );
}

function TeacherGate({ onBack, backLabel }: { onBack(): void; backLabel: string }) {
  const t = useTeacher();
  const hasPin = !!t.state.pin;
  const [pin, setPin] = useState('');
  const [pin2, setPin2] = useState('');
  const [error, setError] = useState<string | null>(null);
  return (
    <section className="card ticket" data-testid="teacher-gate" data-mode={hasPin ? 'unlock' : 'setup'}>
      <LogoDesktop className="teacher-logo" />
      <span className="eyebrow">For teachers</span>
      <h1 tabIndex={-1} data-autofocus>
        Teacher Dashboard
      </h1>
      {t.wasReset && (
        <p className="field-error small" role="alert" data-testid="teacher-reset">
          Saved teacher data could not be read. A copy was kept on this device; the dashboard starts empty.
        </p>
      )}
      <p className="small">
        {hasPin
          ? 'Enter your teacher PIN.'
          : 'Make a teacher PIN for this device (4–8 digits). It keeps learners out of the scores on a shared device. It is a simple lock, not an account.'}
      </p>
      <form
        className="answer"
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          if (!hasPin) {
            if (!D.PIN_RE.test(pin)) return setError('Use 4 to 8 digits.');
            if (pin !== pin2) return setError('The two PINs are different.');
            await t.setupPin(pin);
            return;
          }
          const r = await t.unlock(pin);
          if (r === 'WRONG') setError('Wrong PIN.');
          else if (r === 'LOCKED') setError('Too many tries. Wait 30 seconds.');
          setPin('');
        }}
      >
        <div className="field">
          <label htmlFor="teacher-pin">{hasPin ? 'PIN' : 'New PIN'}</label>
          <input id="teacher-pin" className="input" type="password" inputMode="numeric" autoComplete={hasPin ? 'current-password' : 'new-password'} maxLength={8} value={pin} onChange={(e) => setPin(e.target.value)} data-testid="pin" />
        </div>
        {!hasPin && (
          <div className="field">
            <label htmlFor="teacher-pin2">Type it again</label>
            <input id="teacher-pin2" className="input" type="password" inputMode="numeric" autoComplete="new-password" maxLength={8} value={pin2} onChange={(e) => setPin2(e.target.value)} data-testid="pin2" />
          </div>
        )}
        {error && (
          <p className="field-error" role="alert" data-testid="pin-error">
            {error}
          </p>
        )}
        <div className="answer-actions">
          <button type="button" className="btn btn-ghost" onClick={onBack}>
            {backLabel}
          </button>
          <button type="submit" className="btn btn-primary" data-testid="pin-submit">
            {hasPin ? 'Open' : 'Save PIN and open'}
          </button>
        </div>
      </form>
    </section>
  );
}

function Dashboard({ onBack, backLabel }: { onBack(): void; backLabel: string }) {
  const t = useTeacher();
  const appData = useApp((s) => s.data);
  const [filters, setFilters] = useState<D.Filters>(D.NO_FILTERS);
  const [selected, setSelected] = useState<string | null>(null);
  const [imports, setImports] = useState<ImportOutcome[]>([]);
  const [printing, setPrinting] = useState<'class' | string | null>(null);
  const [csvNames, setCsvNames] = useState(false);
  const [erasing, setErasing] = useState(false);

  // The learner on this device joins (or refreshes) the roster when the dashboard opens.
  useEffect(() => {
    useTeacher.getState().syncThisDevice(buildReport(appData));
  }, [appData]);
  useEffect(() => {
    if (!printing) return;
    const done = () => setPrinting(null);
    window.addEventListener('afterprint', done);
    const id = requestAnimationFrame(() => window.print());
    return () => {
      cancelAnimationFrame(id);
      window.removeEventListener('afterprint', done);
    };
  }, [printing]);

  const all = useMemo(() => D.sortLearners(Object.values(t.state.learners)), [t.state.learners]);
  const rows = useMemo(() => D.applyFilters(all, filters), [all, filters]);
  const classes = D.classesOf(all);
  const sel = selected ? t.state.learners[selected] : undefined;
  const label = (l: D.TeacherLearner) => D.labelOf(l, t.showNames);
  const counts = {
    total: rows.length,
    done: rows.filter((l) => l.report.progress.mapCompleted).length,
    missing: rows.filter((l) => D.speakingStatus(l) !== 'assessed').length,
    support: rows.filter((l) => D.supportReasons(l).length > 0).length,
  };
  const setF = <K extends keyof D.Filters>(k: K, v: D.Filters[K]) => setFilters((f) => ({ ...f, [k]: v }));

  return (
    <>
      <section className="card ticket no-print" data-testid="teacher-dashboard">
        <div className="teacher-top">
          <div>
            <LogoDesktop className="teacher-logo" />
            <span className="eyebrow">Map 01 · School Canteen</span>
            <h1 tabIndex={-1} data-autofocus>
              Teacher Dashboard
            </h1>
          </div>
          <button type="button" className="btn btn-ghost" onClick={() => t.lock()} data-testid="teacher-lock">
            Lock
          </button>
        </div>
        <p className="muted small">
          Assessor {t.state.assessorId}. Data stays on this device. Game progress, speaking evidence and your speaking scores are kept apart; a finished mission is never a speaking score.
        </p>

        <div className="teacher-tools">
          <label className="btn btn-emerald file-btn">
            Import learner files
            <input
              type="file"
              accept=".json,application/json"
              multiple
              className="sr-only"
              data-testid="import-files"
              onChange={async (e) => {
                const files = [...(e.target.files ?? [])];
                // Oversized files are not even read.
                const read = await Promise.all(files.map(async (f) => ({ name: f.name, text: f.size > MAX_REPORT_BYTES ? null : await f.text() })));
                const out = t.importFiles(read);
                setImports(out);
                e.target.value = '';
              }}
            />
          </label>
          <button type="button" className="btn btn-ghost" onClick={() => downloadText(`word2word-class-${new Date().toISOString().slice(0, 10)}.csv`, D.toCsv(rows, { includeNames: csvNames && t.showNames }), 'text/csv')} data-testid="export-csv" disabled={rows.length === 0}>
            Export CSV ({rows.length})
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => setPrinting('class')} data-testid="print-class" disabled={rows.length === 0}>
            Print class list
          </button>
        </div>
        {imports.length > 0 && (
          <div role="status">
            <ul className="small import-result" data-testid="import-result">
              {imports.map((r, i) => (
                <li key={i} data-result={r.result}>
                  {r.file}: {IMPORT_TEXT[r.result]}
                </li>
              ))}
            </ul>
          </div>
        )}
        <label className="check small">
          <input type="checkbox" checked={t.showNames} onChange={(e) => t.setShowNames(e.target.checked)} data-testid="show-names" />
          <span>Show nicknames (only learners who allowed it)</span>
        </label>
        {t.showNames && (
          <label className="check small">
            <input type="checkbox" checked={csvNames} onChange={(e) => setCsvNames(e.target.checked)} data-testid="csv-names" />
            <span>Include nicknames in the CSV</span>
          </label>
        )}

        <fieldset className="filters" data-testid="filters">
          <legend className="opts-legend">Filters</legend>
          <Select id="f-class" label="Class" value={filters.classCode} onChange={(v) => setF('classCode', v)} options={[['all', 'All classes'], ...classes.map((c) => [c, c] as [string, string]), ['none', 'No class yet']]} />
          <Select id="f-completion" label="Completion" value={filters.completion} onChange={(v) => setF('completion', v as D.Filters['completion'])} options={[['all', 'All'], ['not-started', 'Not started'], ['in-progress', 'In progress'], ['map-completed', 'Map completed']]} />
          <Select id="f-stage" label="Stage" value={filters.stage} onChange={(v) => setF('stage', v as D.Filters['stage'])} options={[['all', 'All stages'], ...STAGES.map((s) => [s, `${STAGE_META[s].number}. ${STAGE_META[s].label}`] as [string, string])]} />
          <Select id="f-support" label="Needs support" value={filters.needsSupport} onChange={(v) => setF('needsSupport', v as D.Filters['needsSupport'])} options={[['all', 'All'], ['yes', 'Needs support'], ['no', 'No flag']]} />
          <label className="check small">
            <input type="checkbox" checked={filters.missingSpeaking} onChange={(e) => setF('missingSpeaking', e.target.checked)} data-testid="f-missing" />
            <span>Missing speaking assessment</span>
          </label>
        </fieldset>
        <p className="small" role="status" data-testid="teacher-counts">
          {counts.total} learner{counts.total === 1 ? '' : 's'} · {counts.done} completed the map · <strong>{counts.missing} speaking not assessed</strong> · {counts.support} need support
        </p>

        {all.length === 0 ? (
          <p className="muted" data-testid="teacher-empty">
            No learners yet. Import learner files, or open the dashboard on a learner’s device.
          </p>
        ) : (
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Learners">
            <table className="teacher-table" data-testid="teacher-table">
              <thead>
                <tr>
                  <th scope="col">Learner</th>
                  <th scope="col">Class</th>
                  <th scope="col">Stage</th>
                  <th scope="col">Words viewed</th>
                  <th scope="col">
                    <abbr title={WORD_COL_HELP.first}>First Attempt</abbr>
                  </th>
                  <th scope="col">
                    <abbr title={WORD_COL_HELP.unaided}>Unaided</abbr>
                  </th>
                  <th scope="col">
                    <abbr title={WORD_COL_HELP.latest}>Latest</abbr>
                  </th>
                  <th scope="col">
                    <abbr title={WORD_COL_HELP.status}>Support Status</abbr>
                  </th>
                  <th scope="col">Sentences first / latest</th>
                  <th scope="col">Hints</th>
                  <th scope="col">Customer</th>
                  <th scope="col">Vendor</th>
                  <th scope="col">Transfer</th>
                  <th scope="col">Recording</th>
                  <th scope="col">Speaking</th>
                  <th scope="col">Support</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <Row key={l.learnerId} l={l} label={label(l)} onOpen={() => setSelected(l.learnerId)} selected={selected === l.learnerId} />
                ))}
              </tbody>
            </table>
          </div>
        )}
        {all.length > 0 && (
          <dl className="dim-legend small" data-testid="word-columns-help">
            <div>
              <dt>First Attempt</dt>
              <dd>{WORD_COL_HELP.first}</dd>
            </div>
            <div>
              <dt>Unaided</dt>
              <dd>{WORD_COL_HELP.unaided}</dd>
            </div>
            <div>
              <dt>Latest</dt>
              <dd>{WORD_COL_HELP.latest}</dd>
            </div>
            <div>
              <dt>Support Status</dt>
              <dd>{WORD_COL_HELP.status}</dd>
            </div>
          </dl>
        )}
      </section>

      {sel && <LearnerPanel key={sel.learnerId} l={sel} label={label(sel)} onClose={() => setSelected(null)} onPrint={() => setPrinting(sel.learnerId)} />}

      <section className="card ticket no-print">
        <h2 className="h-small">Recording on this device</h2>
        <label className="check small" data-testid="recording-approval-row">
          <input type="checkbox" checked={!!t.recordingApproval} onChange={(e) => t.setRecordingApproval(e.target.checked)} data-testid="recording-approval" />
          <span>My school allows learners to record their speaking on this device (school / guardian procedure done).</span>
        </label>
        <p className="small" role="status" data-testid="recording-approval-status">
          {t.recordingApproval
            ? `Recording is on (since ${new Date(t.recordingApproval.approvedAt).toLocaleDateString('en-GB')}). Each learner still chooses Yes or No; nothing is uploaded.`
            : 'Recording is off. Learners can still show speaking by teacher observation or the partner checklist. Recordings already made stay on the device until the learner deletes them.'}
        </p>
        <h2 className="h-small">Privacy</h2>
        <p className="small">Learner files hold ids, counts and yes/no answers. Recordings stay on learners’ devices and are never in a file. Remove a learner to delete their row, scores and note.</p>
        {!erasing ? (
          <button type="button" className="link-btn small" onClick={() => setErasing(true)} data-testid="teacher-erase">
            Erase all teacher data on this device
          </button>
        ) : (
          <p className="small" role="group" aria-label="Confirm erase">
            Erase every learner row, score, note, the PIN and the recording setting?{' '}
            <button type="button" className="link-btn" onClick={() => t.eraseTeacherData()} data-testid="teacher-erase-yes">
              Yes, erase
            </button>{' '}
            <button type="button" className="link-btn" onClick={() => setErasing(false)}>
              Keep
            </button>
          </p>
        )}
        <button type="button" className="btn btn-ghost btn-block" onClick={onBack} data-testid="teacher-back">
          {backLabel}
        </button>
      </section>

      {printing && (
        <section className="print-only" data-testid="print-area" data-printing={printing}>
          {printing === 'class' ? <ClassPrint rows={rows} label={label} /> : t.state.learners[printing] ? <ReportView report={t.state.learners[printing]!.report} teacher={t.state.learners[printing]!} label={label(t.state.learners[printing]!)} /> : null}
        </section>
      )}
    </>
  );
}

function Select({ id, label, value, onChange, options }: { id: string; label: string; value: string; onChange(v: string): void; options: [string, string][] }) {
  return (
    <div className="field filter">
      <label htmlFor={id}>{label}</label>
      <select id={id} className="select" value={value} onChange={(e) => onChange(e.target.value)} data-testid={id}>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </div>
  );
}

const tick = (b: boolean) => (b ? '✓' : '—');

/** What each word column counts (unit: the 10 target words; never the 15 practice items). */
const WORD_COL_HELP = {
  first: 'Right on the first submission for each word (a hint before it is allowed).',
  unaided: 'Right on the first submission with no hint and no model. Unknown help history is never counted as 0.',
  latest: 'Right on the most recent submission for each word.',
  status:
    'Provisional, from the Unaided result over all 10 words. For planning practice only: not a grade, not a CEFR level. Not Enough Data = not every word tried yet, or help history unknown. Data inconsistent — review required = the numbers in the file contradict each other, so no status is given.',
} as const;
/** "9/10", or the count over the words attempted so far with what is missing. */
function wordCount(n: number, r: LearnerReport) {
  const missing = r.retrieval.words - r.retrieval.attempted;
  return missing > 0 ? `${n}/${r.retrieval.attempted} · ${missing} not attempted` : `${n}/${r.retrieval.words}`;
}

function Row({ l, label, onOpen, selected }: { l: D.TeacherLearner; label: string; onOpen(): void; selected: boolean }) {
  const r = l.report;
  const status = D.speakingStatus(l);
  const a = D.currentAssessment(l);
  const support = D.supportReasons(l);
  return (
    <tr data-learner={l.learnerId} data-speaking={status} data-support={support.length > 0} aria-selected={selected}>
      <th scope="row">
        <button type="button" className="link-btn" onClick={onOpen} data-testid="open-learner">
          {label}
        </button>
        {l.source === 'this-device' && <span className="muted small"> · this device</span>}
      </th>
      <td>{l.classCode ?? '—'}</td>
      <td>
        {STAGE_META[r.progress.currentStage].number}. {STAGE_META[r.progress.currentStage].label}
        {r.progress.mapCompleted ? ' ✓' : ''}
      </td>
      <td>{r.words.viewed}/10</td>
      <td data-testid="first-cell">{wordCount(r.retrieval.firstCorrect, r)}</td>
      <td data-testid="unaided-cell">{unaidedText(supportOf(r))}</td>
      <td data-testid="latest-cell">{wordCount(r.retrieval.latestCorrect, r)}</td>
      <td data-testid="support-status-cell">{SUPPORT_LABEL[supportOf(r).status]}</td>
      <td>
        {r.build.firstCorrect}/{r.build.attempted} · {r.build.latestCorrect}/{r.build.attempted}
      </td>
      <td>{r.hints.total}</td>
      <td>{tick(r.roles.customer)}</td>
      <td>{tick(r.roles.vendor)}</td>
      <td>{tick(r.transfer.completed)}</td>
      <td>{r.speaking.recording === 'on-device' ? 'On learner device' : r.speaking.recording === 'deleted' ? 'Deleted' : '—'}</td>
      <td data-testid="speaking-cell">{status === 'assessed' && a ? `${a.totalScore}/16 (${a.attemptType})` : <strong className="unassessed-tag">{D.SPEAKING_STATUS_TEXT[status]}</strong>}</td>
      <td>{support.length ? <span title={support.map((s) => D.SUPPORT_TEXT[s]).join('; ')}>⚑ {support.length}</span> : '—'}</td>
    </tr>
  );
}

function LearnerPanel({ l, label, onClose, onPrint }: { l: D.TeacherLearner; label: string; onClose(): void; onPrint(): void }) {
  const t = useTeacher();
  const ref = useRef<HTMLHeadingElement>(null);
  const [cls, setCls] = useState(l.classCode ?? '');
  const [clsError, setClsError] = useState<string | null>(null);
  const [note, setNote] = useState(l.note);
  const [noteMsg, setNoteMsg] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  useEffect(() => ref.current?.focus(), []);
  const support = D.supportReasons(l);
  return (
    <section className="card ticket no-print learner-panel" data-testid="learner-panel" data-learner={l.learnerId} aria-labelledby="learner-panel-h">
      <div className="teacher-top">
        <h2 id="learner-panel-h" tabIndex={-1} ref={ref}>
          {label}
        </h2>
        <button type="button" className="btn btn-ghost" onClick={onClose} data-testid="close-learner">
          Close
        </button>
      </div>
      {support.length > 0 && (
        <ul className="small support-list" data-testid="support-reasons">
          {support.map((s) => (
            <li key={s}>⚑ {D.SUPPORT_TEXT[s]}</li>
          ))}
        </ul>
      )}
      <form
        className="inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          const c = D.cleanClass(cls);
          if (!c.ok) return setClsError('Up to 20 letters, numbers, spaces, . / or -');
          setClsError(null);
          t.setClass(l.learnerId, cls);
        }}
      >
        <div className="field">
          <label htmlFor="learner-class">Class / room</label>
          <input id="learner-class" className="input" value={cls} maxLength={20} onChange={(e) => setCls(e.target.value)} data-testid="learner-class" aria-invalid={clsError ? true : undefined} />
        </div>
        <button type="submit" className="btn btn-ghost" data-testid="save-class">
          Save class
        </button>
        {clsError && (
          <p className="field-error" role="alert">
            {clsError}
          </p>
        )}
      </form>

      <RubricForm l={l} />

      <form
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          const c = D.cleanNote(note);
          if (!c.ok) return setNoteMsg('Use letters, numbers and simple punctuation (up to 300 characters).');
          t.setNote(l.learnerId, note);
          setNoteMsg('Note saved.');
        }}
      >
        <div className="field">
          <label htmlFor="teacher-note">Teacher note</label>
          <textarea id="teacher-note" className="textarea" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} data-testid="teacher-note" />
        </div>
        {noteMsg && (
          <p className="small" role="status" data-testid="note-status">
            {noteMsg}
          </p>
        )}
        <button type="submit" className="btn btn-ghost" data-testid="save-note">
          Save note
        </button>
      </form>

      <details className="report-details">
        <summary>Full report</summary>
        <ReportView report={l.report} teacher={l} label={label} />
      </details>

      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={onPrint} data-testid="print-learner">
          Print this report
        </button>
        {!removing ? (
          <button type="button" className="link-btn small" onClick={() => setRemoving(true)} data-testid="remove-learner">
            Remove learner
          </button>
        ) : (
          <span className="small" role="group" aria-label="Confirm remove">
            Remove this learner, their scores and note?{' '}
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                t.removeLearner(l.learnerId);
                onClose();
              }}
              data-testid="remove-yes"
            >
              Yes, remove
            </button>
          </span>
        )}
      </div>
    </section>
  );
}

function RubricForm({ l }: { l: D.TeacherLearner }) {
  const t = useTeacher();
  const [attempt, setAttempt] = useState<D.AttemptType>(l.assessments.first ? 'latest' : 'first');
  const [scores, setScores] = useState<Partial<RubricScores>>({});
  const [basis, setBasis] = useState<EvidenceMode>(l.report.speaking.evidenceModes[0] ?? 'teacher_observation');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<D.AssessmentError[]>([]);
  const [saved, setSaved] = useState(false);
  const errRef = useRef<HTMLDivElement>(null);
  const total = RUBRIC.every((d) => scores[d.id]) ? RUBRIC.reduce((n, d) => n + scores[d.id]!, 0) : null;
  return (
    <form
      className="answer rubric-form"
      data-testid="rubric-form"
      onSubmit={(e) => {
        e.preventDefault();
        const errs = t.saveAssessment({ learnerId: l.learnerId, attemptType: attempt, scores, basis, note });
        setErrors(errs);
        setSaved(errs.length === 0);
        if (errs.length) requestAnimationFrame(() => errRef.current?.focus());
        else {
          setScores({});
          setNote('');
          setAttempt('latest');
        }
      }}
    >
      <h3 className="h-small">Speaking rubric</h3>
      <p className="muted small">Score what you observed (or a recording played on the learner’s device). Not the game result.</p>
      <p className="small" data-testid="rubric-status">
        First: {l.assessments.first ? `${l.assessments.first.totalScore}/16` : 'not assessed'} · Latest: {l.assessments.latest ? `${l.assessments.latest.totalScore}/16` : 'not assessed'}
      </p>
      <ChoiceGroup
        name="attempt"
        legend="Which attempt?"
        showLegend
        value={attempt}
        disabled={false}
        onChange={(v) => setAttempt(v as D.AttemptType)}
        choices={[
          { value: 'first', content: l.assessments.first ? 'First attempt (correct it)' : 'First attempt' },
          { value: 'latest', content: 'Latest attempt' },
        ]}
      />
      <div className="field">
        <label htmlFor="rubric-basis">Based on</label>
        <select id="rubric-basis" className="select" value={basis} onChange={(e) => setBasis(e.target.value as EvidenceMode)} data-testid="rubric-basis">
          {EVIDENCE_MODES.map((m) => (
            <option key={m} value={m}>
              {m === 'teacher_observation' ? 'My observation' : m === 'peer_check' ? 'Partner checklist + my check' : 'Recording (on the learner’s device)'}
              {l.report.speaking.evidenceModes.includes(m) ? ' ✓' : ''}
            </option>
          ))}
        </select>
      </div>
      {RUBRIC.map((d) => (
        <div className="field rubric-dim" key={d.id} data-testid={`rubric-${d.id}`}>
          <ChoiceGroup
            name={`rubric-${d.id}`}
            legend={`${d.label} · ${d.th}`}
            showLegend
            columns={1}
            value={scores[d.id] ? String(scores[d.id]) : null}
            disabled={false}
            onChange={(v) => setScores((s) => ({ ...s, [d.id as RubricDimension]: Number(v) as 1 | 2 | 3 | 4 }))}
            choices={d.levels.map((text, i) => ({
              value: String(i + 1),
              content: (
                <span>
                  <strong>{i + 1}</strong> · {text}
                </span>
              ),
            }))}
          />
        </div>
      ))}
      <div className="field">
        <label htmlFor="rubric-note">Assessor note (optional)</label>
        <textarea id="rubric-note" className="textarea" rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} data-testid="rubric-note" />
      </div>
      <p className="small" data-testid="rubric-total">
        Total: <strong>{total ?? '—'}/16</strong>
        {total !== null && ` · ${meetsCriterion(scores as RubricScores) ? 'meets' : 'below'} the lesson criterion (${CRITERION.minTotal}/16, Interaction and Task ≥ ${CRITERION.minInteraction})`}
      </p>
      {errors.length > 0 && (
        <div className="field-error" role="alert" tabIndex={-1} ref={errRef} data-testid="rubric-errors">
          {errors.map((e) => (
            <p key={e}>{ASSESS_ERROR[e]}</p>
          ))}
        </div>
      )}
      {saved && (
        <p className="feedback feedback-correct small" role="status" data-testid="rubric-saved">
          Saved.
        </p>
      )}
      <button type="submit" className="btn btn-primary btn-block" data-testid="save-rubric">
        Save {attempt} attempt
      </button>
      <p className="muted small">Evidence on file: {l.report.speaking.evidenceModes.length ? l.report.speaking.evidenceModes.map((m) => MODE_TEXT[m].label).join(', ') : 'none'}.</p>
    </form>
  );
}

function ClassPrint({ rows, label }: { rows: D.TeacherLearner[]; label: (l: D.TeacherLearner) => string }) {
  return (
    <article className="report">
      <LogoMain className="report-logo" decorative />
      <h2 className="report-title">{BRAND.name} · Map 01 class list · {new Date().toLocaleDateString('en-GB')}</h2>
      <table className="teacher-table print-table">
        <thead>
          <tr>
            <th scope="col">Learner</th>
            <th scope="col">Class</th>
            <th scope="col">Stage</th>
            <th scope="col">Words first · unaided · latest</th>
            <th scope="col">Support Status</th>
            <th scope="col">Sentences f/l</th>
            <th scope="col">Roles C/V</th>
            <th scope="col">Transfer</th>
            <th scope="col">Speaking</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((l) => {
            const a = D.currentAssessment(l);
            const r = l.report;
            return (
              <tr key={l.learnerId}>
                <th scope="row">{label(l)}</th>
                <td>{l.classCode ?? '—'}</td>
                <td>{STAGE_META[r.progress.currentStage].label}</td>
                <td>
                  {wordCount(r.retrieval.firstCorrect, r)} · {unaidedText(supportOf(r))} · {wordCount(r.retrieval.latestCorrect, r)}
                </td>
                <td>{SUPPORT_LABEL[supportOf(r).status]}</td>
                <td>
                  {r.build.firstCorrect}/{r.build.latestCorrect}
                </td>
                <td>
                  {tick(r.roles.customer)}/{tick(r.roles.vendor)}
                </td>
                <td>{tick(r.transfer.completed)}</td>
                <td>{a ? `${a.totalScore}/16` : D.SPEAKING_STATUS_TEXT[D.speakingStatus(l)]}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="small">Speaking scores come only from the teacher rubric. XP and mission completion are not speaking scores.</p>
    </article>
  );
}
