/**
 * Teacher Dashboard store: wires the pure rules in dashboard.ts to storage.
 * Kept apart from the learner's store and storage key: game progress and the
 * teacher's speaking assessments never share a record.
 */
import { create } from 'zustand';
import type { EvidenceMode } from '../assessment/speakingEvidence';
import type { RubricScores } from '../assessment/rubric';
import { parseReportFile, type ImportError, type LearnerReport } from '../report/report';
import * as D from './dashboard';
import { readRecordingApproval, writeRecordingApproval, type RecordingApproval } from '../assessment/recordingApproval';

export interface ImportOutcome {
  file: string;
  result: D.UpsertResult | ImportError;
}

export interface TeacherStore {
  state: D.TeacherState;
  /** Unreadable teacher data was set aside (a backup copy was kept). */
  wasReset: boolean;
  /** Unlocked for this page only; never stored. */
  unlocked: boolean;
  showNames: boolean;
  setupPin(pin: string): Promise<boolean>;
  unlock(pin: string): Promise<'ok' | 'WRONG' | 'LOCKED' | 'NO_PIN'>;
  lock(): void;
  /** Refresh (or add) the learner on this device. */
  syncThisDevice(report: LearnerReport | null): void;
  /** `text: null` = the file was too large to read. */
  importFiles(files: { name: string; text: string | null }[]): ImportOutcome[];
  setClass(learnerId: string, classCode: string): void;
  setNote(learnerId: string, note: string): void;
  saveAssessment(input: { learnerId: string; attemptType: D.AttemptType; scores: Partial<RubricScores>; basis: EvidenceMode; note: string }): D.AssessmentError[];
  removeLearner(learnerId: string): void;
  setShowNames(show: boolean): void;
  /** School approval for recording on this device (Gate 08, option C). */
  recordingApproval: RecordingApproval | null;
  /** Only while unlocked. */
  setRecordingApproval(on: boolean): void;
  eraseTeacherData(): void;
}

const browserStore = (): D.KV | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

export const createTeacherStore = (storage: D.KV | null = browserStore()) =>
  create<TeacherStore>()((set, get) => {
    const loaded = D.loadTeacher(storage);
    const commit = (state: D.TeacherState) => {
      set({ state });
      D.saveTeacher(storage, state);
    };
    const now = () => new Date().toISOString();
    return {
      state: loaded.state,
      wasReset: loaded.reset,
      unlocked: false,
      showNames: false,
      recordingApproval: readRecordingApproval(storage),

      setRecordingApproval(on) {
        if (!get().unlocked) return;
        const approval = on ? { approvedAt: now(), assessorId: get().state.assessorId } : null;
        writeRecordingApproval(storage, approval);
        set({ recordingApproval: approval });
      },

      async setupPin(pin) {
        if (get().state.pin) return false;
        const next = await D.setPin(get().state, pin);
        if (!next) return false;
        commit(next);
        set({ unlocked: true, wasReset: false });
        return true;
      },

      async unlock(pin) {
        const r = await D.checkPin(get().state, pin, new Date());
        commit(r.state);
        if (r.ok) set({ unlocked: true });
        return r.ok ? 'ok' : r.error;
      },

      lock() {
        set({ unlocked: false, showNames: false });
      },

      syncThisDevice(report) {
        if (!report || !get().unlocked) return;
        commit(D.upsertReport(get().state, report, 'this-device', now()).state);
      },

      importFiles(files) {
        let state = get().state;
        const out: ImportOutcome[] = [];
        for (const f of files) {
          if (f.text === null) {
            out.push({ file: f.name, result: 'TOO_LARGE' });
            continue;
          }
          const p = parseReportFile(f.text);
          if (!p.ok) {
            out.push({ file: f.name, result: p.error });
            continue;
          }
          const r = D.upsertReport(state, p.report, 'file', now());
          state = r.state;
          out.push({ file: f.name, result: r.result });
        }
        commit(state);
        return out;
      },

      setClass(learnerId, classCode) {
        commit(D.setClass(get().state, learnerId, classCode));
      },

      setNote(learnerId, note) {
        commit(D.setNote(get().state, learnerId, note));
      },

      saveAssessment(input) {
        const r = D.saveAssessment(get().state, input, { assessmentId: crypto.randomUUID(), at: now() });
        if (!r.ok) return r.errors;
        commit(r.state);
        return [];
      },

      removeLearner(learnerId) {
        commit(D.removeLearner(get().state, learnerId));
      },

      setShowNames(show) {
        set({ showNames: show });
      },

      eraseTeacherData() {
        try {
          storage?.removeItem(D.TEACHER_KEY);
          storage?.removeItem(`${D.TEACHER_KEY}-backup`);
        } catch {
          /* ignore */
        }
        writeRecordingApproval(storage, null);
        set({ state: D.newTeacherState(), unlocked: false, showNames: false, wasReset: false, recordingApproval: null });
      },
    };
  });

export const useTeacher = createTeacherStore();
