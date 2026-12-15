import { useEffect, useReducer, useRef, useState } from 'react';
import { useApp } from '../../app/store';
import { activeEvidence, MAX_RECORDING_SECONDS, MIN_PEER_CHECKS, PEER_CHECKS, type EvidenceError, type EvidenceMode, type PeerCheckId, type SpeakingEvidence } from '../../assessment/speakingEvidence';
import { initialRecorder, recorderStep, timerText } from '../../assessment/recorderMachine';
import { ChoiceGroup } from '../practice/ChoiceGroup';

export const MODE_TEXT: Record<EvidenceMode, { label: string; th: string; idea: string }> = {
  teacher_observation: { label: 'My teacher watches', th: 'ครูสังเกตการพูด', idea: 'Your teacher watches you and your partner do the Lunch Mission.' },
  peer_check: { label: 'Partner checklist', th: 'เพื่อนเช็กลิสต์', idea: 'Your partner ticks what you did. You confirm it.' },
  optional_audio: { label: 'Record (optional)', th: 'อัดเสียง (ไม่บังคับ)', idea: 'A short recording that stays on this device.' },
};
const ERROR_TEXT: Record<EvidenceError, string> = {
  NOT_READY: 'Finish the Lunch Mission first.',
  NO_SELF_CONFIRM: 'Please confirm that you spoke in English.',
  TOO_FEW_CHECKS: `Your partner needs to tick at least ${MIN_PEER_CHECKS} things.`,
  UNKNOWN_CHECK: 'Please tick items from the list.',
  NO_CONSENT: 'Choose whether you want to record first.',
  NOT_APPROVED: 'Recording is off on this device. Ask your teacher, or choose another way.',
  NO_RECORDING: 'The recording could not be saved. Try again, or choose another way.',
  TOO_LONG: `A recording can be ${MAX_RECORDING_SECONDS} seconds at most.`,
};

/**
 * Speaking evidence (spec §9.2). Three ways to show speaking; recording is
 * optional, needs the learner's own choice, stays on this device and can be
 * deleted. Refusing to record closes nothing (spec §20.3 scenario 9).
 * None of this is a speaking score: only the teacher's rubric is.
 */
export function SpeakingScreen({ onReport, onBack }: { onReport(): void; onBack(): void }) {
  const data = useApp((s) => s.data);
  const [mode, setMode] = useState<EvidenceMode | null>(null);
  const [saved, setSaved] = useState<EvidenceMode | null>(null);
  const list = activeEvidence(data.speaking);
  return (
    <div className="practice" data-testid="speaking-screen">
      <section className="practice-card">
        <header className="practice-head">
          <span className="eyebrow">After the Lunch Mission</span>
          <h1 tabIndex={-1} data-autofocus>
            Show your speaking
          </h1>
          <p className="muted small" lang="th">
            แสดงหลักฐานการพูดของฉัน
          </p>
        </header>
        <p className="small">
          Choose a way to show how you spoke. This is a <strong>record</strong>, not a score: only your teacher gives a speaking score.
        </p>
        <ChoiceGroup
          name="evidence-mode"
          legend="How will you show your speaking?"
          showLegend
          columns={1}
          value={mode}
          disabled={false}
          onChange={(v) => {
            setMode(v as EvidenceMode);
            setSaved(null);
          }}
          choices={(['teacher_observation', 'peer_check', 'optional_audio'] as const).map((m) => ({
            value: m,
            content: (
              <span className="partner-opt">
                <strong>{MODE_TEXT[m].label}</strong> <span lang="th" className="muted">· {MODE_TEXT[m].th}</span>
                <span className="small">{MODE_TEXT[m].idea}</span>
              </span>
            ),
          }))}
        />
        {saved && (
          <p className="feedback feedback-correct small" role="status" data-testid="evidence-saved">
            Saved: {MODE_TEXT[saved].label}.
          </p>
        )}
        {mode === 'teacher_observation' && <TeacherWay onSaved={() => setSaved('teacher_observation')} />}
        {mode === 'peer_check' && <PeerWay onSaved={() => setSaved('peer_check')} />}
        {mode === 'optional_audio' && <RecordWay onSaved={() => setSaved('optional_audio')} />}

        <h2 className="h-small">My speaking evidence</h2>
        {list.length === 0 ? (
          <p className="muted small" data-testid="evidence-empty">
            Nothing yet. You can finish the map without a recording.
          </p>
        ) : (
          <ul className="evidence-list" data-testid="evidence-list">
            {list.map((e) => (
              <EvidenceRow key={e.evidenceId} e={e} />
            ))}
          </ul>
        )}
        <p className="muted small">Speaking score: <strong data-testid="speaking-unassessed">not assessed in the app</strong>. Your teacher assesses speaking.</p>
        <div className="answer-actions">
          <button type="button" className="btn btn-ghost" onClick={onBack} data-testid="speaking-back">
            Back
          </button>
          <button type="button" className="btn btn-primary" onClick={onReport} data-testid="go-report">
            My learning report
          </button>
        </div>
      </section>
    </div>
  );
}

function TeacherWay({ onSaved }: { onSaved(): void }) {
  const [errors, setErrors] = useState<EvidenceError[]>([]);
  return (
    <div className="way" data-testid="way-teacher">
      <p className="small">Ask your teacher to watch you and your partner do the Lunch Mission (again). Your teacher writes the score in the Teacher Dashboard.</p>
      <Errors errors={errors} testId="teacher-errors" />
      <button
        type="button"
        className="btn btn-primary btn-block"
        data-testid="save-teacher"
        onClick={async () => {
          const e = await useApp.getState().addSpeakingEvidence({ mode: 'teacher_observation' });
          setErrors(e);
          if (!e.length) onSaved();
        }}
      >
        My teacher watched us
      </button>
    </div>
  );
}

function PeerWay({ onSaved }: { onSaved(): void }) {
  const [checks, setChecks] = useState<PeerCheckId[]>([]);
  const [self, setSelf] = useState(false);
  const [errors, setErrors] = useState<EvidenceError[]>([]);
  const toggle = (id: PeerCheckId) => setChecks((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));
  return (
    <form
      className="way answer"
      data-testid="way-peer"
      onSubmit={async (ev) => {
        ev.preventDefault();
        const e = await useApp.getState().addSpeakingEvidence({ mode: 'peer_check', peerChecks: checks, selfConfirmed: self });
        setErrors(e);
        if (!e.length) {
          setChecks([]);
          setSelf(false);
          onSaved();
        }
      }}
    >
      <fieldset className="checks">
        <legend className="opts-legend">Partner: tick what you saw and heard</legend>
        {PEER_CHECKS.map((c) => (
          <label key={c.id} className="check" data-check={c.id}>
            <input type="checkbox" checked={checks.includes(c.id)} onChange={() => toggle(c.id)} />
            <span>
              {c.en} <span lang="th" className="muted small">{c.th}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <fieldset className="checks">
        <legend className="opts-legend">You: please confirm</legend>
        <label className="check">
          <input type="checkbox" checked={self} onChange={() => setSelf((x) => !x)} data-testid="self-confirm" />
          <span>
            I spoke in English for my part. <span lang="th" className="muted small">ฉันพูดภาษาอังกฤษในส่วนของฉัน</span>
          </span>
        </label>
      </fieldset>
      <Errors errors={errors} testId="peer-errors" />
      <button type="submit" className="btn btn-primary btn-block" data-testid="save-peer">
        Save the checklist
      </button>
    </form>
  );
}

function RecordWay({ onSaved }: { onSaved(): void }) {
  const consent = useApp((s) => s.data.speaking.recordingConsent);
  const a = useApp.getState();
  // The teacher's setting is read when this screen opens (the dashboard is a different screen).
  const [approved] = useState(() => a.recordingApproved());
  const withdraw = (
    <button type="button" className="link-btn small" onClick={() => void a.setRecordingConsent('refused')} data-testid="consent-withdraw">
      Stop recording and delete my recording
    </button>
  );
  if (!approved)
    return (
      <div className="way" data-testid="way-record" data-consent={consent}>
        <div className="consent-box" data-testid="recording-off" role="status">
          <h3 className="h-small">Recording is off on this device</h3>
          <p className="small">
            Your teacher turns recording on when your school allows it. You can still use <strong>My teacher watches</strong> or <strong>Partner checklist</strong>.
          </p>
          <p className="muted small" lang="th">
            ยังไม่เปิดการอัดเสียงในเครื่องนี้ ครูจะเปิดให้เมื่อโรงเรียนอนุญาต ใช้วิธีอื่นแสดงการพูดได้
          </p>
        </div>
        {consent === 'granted' && withdraw}
      </div>
    );
  if (consent !== 'granted')
    return (
      <div className="way" data-testid="way-record" data-consent={consent}>
        <div className="consent-box" data-testid="consent-box">
          <h3 className="h-small">Before you record</h3>
          <ul className="small">
            <li>Your teacher has turned recording on for this device.</li>
            <li>Recording is <strong>optional</strong>. You can show your speaking without it.</li>
            <li>It stays on <strong>this device</strong>. It is never uploaded or shared by the app.</li>
            <li>At most {MAX_RECORDING_SECONDS} seconds. You can listen, delete and record again.</li>
          </ul>
          <p className="muted small" lang="th">
            ครูเปิดการอัดเสียงในเครื่องนี้แล้ว การอัดเสียงไม่บังคับ เสียงเก็บไว้ในเครื่องนี้เท่านั้น ไม่ถูกอัปโหลด และลบได้ทุกเมื่อ
          </p>
          {consent === 'refused' && (
            <p className="small" role="status" data-testid="consent-refused">
              You chose not to record. You can still use <strong>My teacher watches</strong> or <strong>Partner checklist</strong>.
            </p>
          )}
        </div>
        <div className="answer-actions">
          {consent !== 'refused' ? (
            <button type="button" className="btn btn-ghost" onClick={() => void a.setRecordingConsent('refused')} data-testid="consent-no">
              No recording
            </button>
          ) : (
            <span />
          )}
          <button type="button" className="btn btn-primary" onClick={() => void a.setRecordingConsent('granted')} data-testid="consent-yes">
            {consent === 'refused' ? 'I changed my mind: record' : 'Yes, I want to record'}
          </button>
        </div>
      </div>
    );
  return (
    <div className="way" data-testid="way-record" data-consent={consent}>
      <Recorder onSaved={onSaved} />
      {withdraw}
    </div>
  );
}

type Media = { stream: MediaStream; rec: MediaRecorder; chunks: Blob[] };

/** The microphone opens only after the learner presses Record. Nothing leaves the device. */
function Recorder({ onSaved }: { onSaved(): void }) {
  const [st, dispatch] = useReducer(recorderStep, initialRecorder);
  const media = useRef<Media | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<EvidenceError[]>([]);

  const release = () => {
    media.current?.stream.getTracks().forEach((t) => t.stop());
    media.current = null;
  };
  const stopMedia = () => {
    const m = media.current;
    if (m && m.rec.state !== 'inactive') m.rec.stop();
  };

  useEffect(() => () => {
    stopMedia();
    release();
  }, []);
  useEffect(() => {
    if (!blob) return setUrl(null);
    const u = URL.createObjectURL(blob);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  // Visible timer; the machine stops itself at the maximum length.
  useEffect(() => {
    if (st.kind !== 'recording') return;
    const id = window.setInterval(() => dispatch({ type: 'tick', at: Date.now() }), 250);
    return () => window.clearInterval(id);
  }, [st.kind]);
  useEffect(() => {
    if (st.kind === 'recorded') stopMedia();
  }, [st.kind]);

  const start = async () => {
    // Never open the microphone twice.
    if (st.kind === 'recording' || st.kind === 'requesting' || media.current) return;
    setErrors([]);
    setBlob(null);
    dispatch({ type: 'start' });
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') return dispatch({ type: 'failed', reason: 'unsupported' });
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const m: Media = { stream, rec, chunks: [] };
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) m.chunks.push(e.data);
      };
      rec.onstop = () => {
        setBlob(new Blob(m.chunks, { type: rec.mimeType || 'audio/webm' }));
        release();
      };
      media.current = m;
      rec.start();
      dispatch({ type: 'granted', at: Date.now() });
    } catch (e) {
      release();
      dispatch({ type: 'failed', reason: e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'SecurityError') ? 'permission' : 'error' });
    }
  };

  return (
    <div className="recorder" data-testid="recorder" data-state={st.kind}>
      {(st.kind === 'explain' || st.kind === 'saved') && (
        <>
          <p className="small">{st.kind === 'saved' ? 'Saved on this device. You can record again: the new recording replaces the old one.' : 'Press Record, say your Lunch Mission lines, then press Stop.'}</p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => void start()} data-testid="rec-start">
            ● Record
          </button>
        </>
      )}
      {st.kind === 'requesting' && <p className="small" role="status">Waiting for the microphone…</p>}
      {st.kind === 'denied' && (
        <div role="alert" className="field-error" data-testid="rec-denied">
          <p>
            {st.reason === 'permission'
              ? 'The microphone is blocked. You can allow it in the browser settings, or show your speaking another way.'
              : st.reason === 'unsupported'
                ? 'This browser cannot record. Please show your speaking another way.'
                : 'The microphone could not start. Try again, or show your speaking another way.'}
          </p>
          <button type="button" className="btn btn-ghost" onClick={() => void start()}>
            Try again
          </button>
        </div>
      )}
      {st.kind === 'recording' && (
        <>
          <p className="rec-live" role="status">
            <span className="rec-dot" aria-hidden="true" /> Recording · <span data-testid="rec-timer">{timerText(st.elapsed)}</span>
          </p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => dispatch({ type: 'stop', at: Date.now() })} data-testid="rec-stop">
            ■ Stop
          </button>
        </>
      )}
      {st.kind === 'recorded' && (
        <>
          <p className="small" role="status" data-testid="rec-done">
            Recorded {st.seconds} s. Listen before you save.
          </p>
          {url ? <audio controls src={url} data-testid="rec-playback" aria-label="Your recording" /> : <p className="muted small">Preparing playback…</p>}
          <Errors errors={errors} testId="rec-errors" />
          <div className="answer-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setBlob(null);
                dispatch({ type: 'discard' });
              }}
              data-testid="rec-discard"
            >
              Delete and record again
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!blob}
              onClick={async () => {
                const e = await useApp.getState().addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: st.seconds }, blob!);
                setErrors(e);
                if (!e.length) {
                  setBlob(null);
                  dispatch({ type: 'save' });
                  onSaved();
                }
              }}
              data-testid="rec-save"
            >
              Save on this device
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function EvidenceRow({ e }: { e: SpeakingEvidence }) {
  const [url, setUrl] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => {
    if (e.mode !== 'optional_audio') return;
    let u: string | null = null;
    let live = true;
    void useApp
      .getState()
      .loadRecording(e.evidenceId)
      .then((b) => {
        if (!live || !b) return;
        u = URL.createObjectURL(b);
        setUrl(u);
      });
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [e.evidenceId, e.mode]);
  const when = new Date(e.submittedAt).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return (
    <li className="evidence-row" data-mode={e.mode} data-testid="evidence-row">
      <span>
        <strong>{MODE_TEXT[e.mode].label}</strong> <span className="muted small">· {when}</span>
        {e.mode === 'peer_check' && <span className="small"> · {e.peerChecks.length} of {PEER_CHECKS.length} ticked</span>}
        {e.mode === 'optional_audio' && <span className="small"> · {e.durationSeconds} s · on this device</span>}
      </span>
      {e.mode === 'optional_audio' && url && <audio controls src={url} aria-label="My saved recording" data-testid="saved-playback" />}
      {!confirm ? (
        <button type="button" className="link-btn small" onClick={() => setConfirm(true)} data-testid="delete-evidence">
          Delete
        </button>
      ) : (
        <span className="small" role="group" aria-label="Confirm delete">
          Delete this?{' '}
          <button type="button" className="link-btn" onClick={() => void useApp.getState().deleteSpeakingEvidence(e.evidenceId)} data-testid="delete-yes">
            Yes, delete
          </button>{' '}
          <button type="button" className="link-btn" onClick={() => setConfirm(false)}>
            Keep
          </button>
        </span>
      )}
    </li>
  );
}

function Errors({ errors, testId }: { errors: EvidenceError[]; testId: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (errors.length) ref.current?.focus();
  }, [errors]);
  if (!errors.length) return null;
  return (
    <div className="field-error" role="alert" tabIndex={-1} ref={ref} data-testid={testId}>
      {errors.map((e) => (
        <p key={e}>{ERROR_TEXT[e]}</p>
      ))}
    </div>
  );
}
