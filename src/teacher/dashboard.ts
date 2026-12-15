/**
 * Teacher Dashboard MVP (spec §12). Pure TypeScript.
 *
 * Data source (D4): the learner on this device plus learner report files the
 * teacher imports. Everything is stored on the teacher's device only.
 *
 * Kept strictly apart:
 *  - game progress (stages, XP, stars, mission completion), from the report
 *  - speaking evidence (how speaking was observed), from the report
 *  - the speaking assessment (four-dimension rubric), entered here by a teacher
 * "Speaking passed" is never inferred from the mission or from XP (spec §12).
 */
import { z } from 'zod';
import { CRITERION, checkScores, meetsCriterion, RUBRIC_DIMENSIONS, totalOf, type RubricError, type RubricScores } from '../assessment/rubric';
import { EVIDENCE_MODES, type EvidenceMode } from '../assessment/speakingEvidence';
import { STAGES, STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
import { learnerReportSchema, type LearnerReport } from '../report/report';

export const TEACHER_SCHEMA_VERSION = 1;
export const MAX_LEARNERS = 200;
export const NOTE_MAX = 300;

const isoDate = z.iso.datetime();
/** Teacher-typed text: letters, numbers, spaces and simple punctuation. Rendered as text only. */
const NOTE_RE = /^[\p{L}\p{M}\p{N} ,.?!:;'’()/+-]*$/u;
const noteSchema = z.string().max(NOTE_MAX).regex(NOTE_RE);
const CLASS_RE = /^[A-Za-z0-9ก-๙ ./-]{1,20}$/u;

const scoreSchema = z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]);
export const ATTEMPT_TYPES = ['first', 'latest'] as const;
export type AttemptType = (typeof ATTEMPT_TYPES)[number];

/** Spec §13 SpeakingAssessment, plus the evidence the teacher based it on. */
export const speakingAssessmentSchema = z
  .object({
    assessmentId: z.uuid(),
    learnerId: z.uuid(),
    sessionId: z.uuid().nullable(),
    attemptType: z.enum(ATTEMPT_TYPES),
    pronunciationScore: scoreSchema,
    vocabularyScore: scoreSchema,
    interactionScore: scoreSchema,
    taskAchievementScore: scoreSchema,
    totalScore: z.number().int().min(4).max(16),
    basis: z.enum(EVIDENCE_MODES),
    assessorId: z.string().regex(/^T-[A-Z0-9]{6}$/),
    note: noteSchema,
    assessedAt: isoDate,
  })
  .strict();
export type SpeakingAssessment = z.infer<typeof speakingAssessmentSchema>;

export const teacherLearnerSchema = z
  .object({
    learnerId: z.uuid(),
    report: learnerReportSchema,
    source: z.enum(['this-device', 'file']),
    updatedAt: isoDate,
    classCode: z.string().regex(CLASS_RE).nullable(),
    assessments: z.object({ first: speakingAssessmentSchema.nullable(), latest: speakingAssessmentSchema.nullable() }).strict(),
    note: noteSchema,
  })
  .strict();
export type TeacherLearner = z.infer<typeof teacherLearnerSchema>;

export const teacherStateSchema = z
  .object({
    schemaVersion: z.literal(TEACHER_SCHEMA_VERSION),
    /** Pseudonymous assessor id written on each assessment. */
    assessorId: z.string().regex(/^T-[A-Z0-9]{6}$/),
    pin: z.object({ salt: z.string().regex(/^[0-9a-f]{32}$/), hash: z.string().regex(/^[0-9a-f]{64}$/) }).nullable(),
    failedPins: z.number().int().min(0),
    lockedUntil: isoDate.nullable(),
    learners: z.record(z.uuid(), teacherLearnerSchema),
  })
  .strict();
export type TeacherState = z.infer<typeof teacherStateSchema>;

export function newTeacherState(random: () => number = Math.random): TeacherState {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const id = Array.from({ length: 6 }, () => chars[Math.floor(random() * chars.length)]).join('');
  return { schemaVersion: TEACHER_SCHEMA_VERSION, assessorId: `T-${id}`, pin: null, failedPins: 0, lockedUntil: null, learners: {} };
}

// ---------- roster ----------

export type UpsertResult = 'added' | 'updated' | 'older-ignored' | 'roster-full';
/** Add or refresh a learner. Assessments, class and notes are kept. An older report never replaces a newer one. */
export function upsertReport(s: TeacherState, report: LearnerReport, source: TeacherLearner['source'], at: string): { state: TeacherState; result: UpsertResult } {
  const old = s.learners[report.learnerId];
  if (!old && Object.keys(s.learners).length >= MAX_LEARNERS) return { state: s, result: 'roster-full' };
  if (old && old.report.generatedAt > report.generatedAt) return { state: s, result: 'older-ignored' };
  const entry: TeacherLearner = old
    ? { ...old, report, source: old.source === 'this-device' ? 'this-device' : source, updatedAt: at }
    : { learnerId: report.learnerId, report, source, updatedAt: at, classCode: null, assessments: { first: null, latest: null }, note: '' };
  return { state: { ...s, learners: { ...s.learners, [report.learnerId]: entry } }, result: old ? 'updated' : 'added' };
}

export function removeLearner(s: TeacherState, learnerId: string): TeacherState {
  const { [learnerId]: _gone, ...rest } = s.learners;
  return { ...s, learners: rest };
}

export type TextError = 'TOO_LONG' | 'CHARACTERS';
export function cleanNote(text: string): { ok: true; value: string } | { ok: false; error: TextError } {
  const v = text.replace(/\s+/g, ' ').trim();
  if (v.length > NOTE_MAX) return { ok: false, error: 'TOO_LONG' };
  if (!NOTE_RE.test(v)) return { ok: false, error: 'CHARACTERS' };
  return { ok: true, value: v };
}
export function cleanClass(text: string): { ok: true; value: string | null } | { ok: false; error: TextError } {
  const v = text.trim();
  if (!v) return { ok: true, value: null };
  if (v.length > 20) return { ok: false, error: 'TOO_LONG' };
  return CLASS_RE.test(v) ? { ok: true, value: v } : { ok: false, error: 'CHARACTERS' };
}

export function setNote(s: TeacherState, learnerId: string, note: string): TeacherState {
  const l = s.learners[learnerId];
  const c = cleanNote(note);
  if (!l || !c.ok) return s;
  return { ...s, learners: { ...s.learners, [learnerId]: { ...l, note: c.value } } };
}
export function setClass(s: TeacherState, learnerId: string, classCode: string): TeacherState {
  const l = s.learners[learnerId];
  const c = cleanClass(classCode);
  if (!l || !c.ok) return s;
  return { ...s, learners: { ...s.learners, [learnerId]: { ...l, classCode: c.value } } };
}

// ---------- assessment ----------

export type AssessmentError = RubricError | 'UNKNOWN_LEARNER' | 'FIRST_NEEDED' | 'BAD_NOTE';
/**
 * Save a rubric entry. "first" can be corrected; "latest" needs a first attempt.
 * The rubric is entered by the teacher, whatever the game progress says.
 */
export function saveAssessment(
  s: TeacherState,
  input: { learnerId: string; attemptType: AttemptType; scores: Partial<RubricScores>; basis: EvidenceMode; note: string },
  ids: { assessmentId: string; at: string },
): { ok: true; state: TeacherState; assessment: SpeakingAssessment } | { ok: false; errors: AssessmentError[] } {
  const l = s.learners[input.learnerId];
  if (!l) return { ok: false, errors: ['UNKNOWN_LEARNER'] };
  const errors: AssessmentError[] = [...checkScores(input.scores)];
  if (input.attemptType === 'latest' && !l.assessments.first) errors.push('FIRST_NEEDED');
  const note = cleanNote(input.note);
  if (!note.ok) errors.push('BAD_NOTE');
  if (errors.length || !note.ok) return { ok: false, errors };
  const sc = input.scores as RubricScores;
  const a: SpeakingAssessment = {
    assessmentId: ids.assessmentId,
    learnerId: l.learnerId,
    sessionId: l.report.sessionId,
    attemptType: input.attemptType,
    pronunciationScore: sc.pronunciation,
    vocabularyScore: sc.vocabulary,
    interactionScore: sc.interaction,
    taskAchievementScore: sc.taskAchievement,
    totalScore: totalOf(sc),
    basis: input.basis,
    assessorId: s.assessorId,
    note: note.value,
    assessedAt: ids.at,
  };
  const assessments = { ...l.assessments, [input.attemptType]: a };
  return { ok: true, state: { ...s, learners: { ...s.learners, [l.learnerId]: { ...l, assessments } } }, assessment: a };
}

export const scoresOf = (a: SpeakingAssessment): RubricScores => ({
  pronunciation: a.pronunciationScore,
  vocabulary: a.vocabularyScore,
  interaction: a.interactionScore,
  taskAchievement: a.taskAchievementScore,
});
/** The most recent assessment: latest if there is one, else first. */
export const currentAssessment = (l: TeacherLearner) => l.assessments.latest ?? l.assessments.first;

// ---------- status ----------

export type SpeakingStatus = 'assessed' | 'not-assessed' | 'no-evidence';
/** Missing-evidence status (PROMPT 08). A finished mission alone is NOT speaking evidence. */
export function speakingStatus(l: TeacherLearner): SpeakingStatus {
  if (currentAssessment(l)) return 'assessed';
  return l.report.speaking.evidenceModes.length > 0 ? 'not-assessed' : 'no-evidence';
}
export const SPEAKING_STATUS_TEXT: Record<SpeakingStatus, string> = {
  assessed: 'Assessed',
  'not-assessed': 'Speaking not assessed',
  'no-evidence': 'No speaking evidence · not assessed',
};

export type CompletionStatus = 'not-started' | 'in-progress' | 'map-completed';
export function completionStatus(r: LearnerReport): CompletionStatus {
  if (r.progress.mapCompleted) return 'map-completed';
  return r.progress.stagesCompleted.length === 0 ? 'not-started' : 'in-progress';
}

export type SupportReason = 'retrieval' | 'build' | 'speaking-criterion' | 'can-do';
export const SUPPORT_TEXT: Record<SupportReason, string> = {
  retrieval: 'Fewer than half the words right on the first try',
  build: 'Fewer than half the sentences right on the first try',
  'speaking-criterion': `Speaking below the lesson criterion (${CRITERION.minTotal}/16, Interaction and Task ≥ ${CRITERION.minInteraction})`,
  'can-do': 'Says "Not yet" to the map Can-do statement',
};
/** Developer rule for "needs support" (asked at Gate 08). Uses first attempts, the teacher's rubric and the learner's own Can-do answer. */
export function supportReasons(l: TeacherLearner): SupportReason[] {
  const r = l.report;
  const out: SupportReason[] = [];
  if (r.retrieval.attempted === r.retrieval.words && r.retrieval.firstCorrect * 2 < r.retrieval.words) out.push('retrieval');
  if (r.build.attempted === r.build.tasks && r.build.firstCorrect * 2 < r.build.tasks) out.push('build');
  const a = currentAssessment(l);
  if (a && !meetsCriterion(scoresOf(a))) out.push('speaking-criterion');
  if (r.reflection?.cd0 === 'not-yet') out.push('can-do');
  return out;
}

// ---------- filters ----------

export interface Filters {
  classCode: string | 'all' | 'none';
  completion: CompletionStatus | 'all';
  stage: StageId | 'all';
  needsSupport: 'all' | 'yes' | 'no';
  missingSpeaking: boolean;
}
export const NO_FILTERS: Filters = { classCode: 'all', completion: 'all', stage: 'all', needsSupport: 'all', missingSpeaking: false };

export function applyFilters(learners: readonly TeacherLearner[], f: Filters): TeacherLearner[] {
  return learners.filter((l) => {
    if (f.classCode === 'none' ? l.classCode !== null : f.classCode !== 'all' && l.classCode !== f.classCode) return false;
    if (f.completion !== 'all' && completionStatus(l.report) !== f.completion) return false;
    if (f.stage !== 'all' && l.report.progress.currentStage !== f.stage) return false;
    const support = supportReasons(l).length > 0;
    if (f.needsSupport === 'yes' && !support) return false;
    if (f.needsSupport === 'no' && support) return false;
    if (f.missingSpeaking && speakingStatus(l) === 'assessed') return false;
    return true;
  });
}

export const classesOf = (learners: readonly TeacherLearner[]) => [...new Set(learners.map((l) => l.classCode).filter((c): c is string => c !== null))].sort();

/** Stable order: class, then display label. */
export function sortLearners(learners: readonly TeacherLearner[]): TeacherLearner[] {
  return [...learners].sort((a, b) => (a.classCode ?? '~').localeCompare(b.classCode ?? '~') || labelOf(a, false).localeCompare(labelOf(b, false)));
}
/** Pseudonymous label; the nickname only when the learner allowed it and the teacher chose to show names. */
export const labelOf = (l: TeacherLearner, showNames: boolean) => (showNames && l.report.displayName ? l.report.displayName : `Learner ${l.learnerId.slice(0, 8)}`);

// ---------- CSV ----------

/** Quote a CSV cell and stop spreadsheet formulas (=, +, -, @ at the start). */
export function csvCell(v: string | number | boolean | null): string {
  if (v === null) return '';
  let s = String(v);
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) || s !== s.trim() ? `"${s.replace(/"/g, '""')}"` : s;
}

export const CSV_COLUMNS = [
  'learner_id',
  'display_name',
  'class',
  'current_stage',
  'stages_completed',
  'map_completed',
  'words_viewed',
  'retrieval_first_correct',
  'retrieval_latest_correct',
  'sentence_first_correct',
  'sentence_latest_correct',
  'hints_requested',
  'customer_role_completed',
  'vendor_role_completed',
  'transfer_completed',
  'speaking_evidence',
  'recording_status',
  'speaking_status',
  'first_P',
  'first_V',
  'first_I',
  'first_T',
  'first_total',
  'latest_P',
  'latest_V',
  'latest_I',
  'latest_T',
  'latest_total',
  'meets_lesson_criterion',
  'needs_support',
  'teacher_note',
  'xp_motivation_only',
  'report_generated_at',
] as const;

function rubricCells(a: SpeakingAssessment | null): (number | null)[] {
  return a ? [a.pronunciationScore, a.vocabularyScore, a.interactionScore, a.taskAchievementScore, a.totalScore] : [null, null, null, null, null];
}

export function toCsv(learners: readonly TeacherLearner[], opts: { includeNames: boolean }): string {
  const rows = learners.map((l) => {
    const r = l.report;
    const a = currentAssessment(l);
    const status = speakingStatus(l);
    return [
      l.learnerId,
      opts.includeNames ? r.displayName : null,
      l.classCode,
      STAGE_META[r.progress.currentStage].label,
      r.progress.stagesCompleted.length,
      r.progress.mapCompleted,
      r.words.viewed,
      `${r.retrieval.firstCorrect}/${r.retrieval.attempted}`,
      `${r.retrieval.latestCorrect}/${r.retrieval.attempted}`,
      `${r.build.firstCorrect}/${r.build.attempted}`,
      `${r.build.latestCorrect}/${r.build.attempted}`,
      r.hints.total,
      r.roles.customer,
      r.roles.vendor,
      r.transfer.completed,
      r.speaking.evidenceModes.join(' ') || 'none',
      r.speaking.recording,
      SPEAKING_STATUS_TEXT[status],
      ...rubricCells(l.assessments.first),
      ...rubricCells(l.assessments.latest),
      a ? (meetsCriterion(scoresOf(a)) ? 'yes' : 'no') : 'not assessed',
      supportReasons(l).join(' ') || 'no',
      l.note,
      r.motivation.xp,
      r.generatedAt,
    ].map(csvCell);
  });
  // Byte-order mark so spreadsheet apps read Thai text as UTF-8.
  return '﻿' + [CSV_COLUMNS.join(','), ...rows.map((r) => r.join(','))].join('\r\n') + '\r\n';
}

export { RUBRIC_DIMENSIONS, STAGES };

// ---------- teacher PIN (a light lock for a shared device, not account security) ----------

export const PIN_RE = /^\d{4,8}$/;
export const PIN_MAX_FAILS = 5;
export const PIN_LOCK_MS = 30_000;

const hex = (b: ArrayBuffer | Uint8Array) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
export async function hashPin(pin: string, salt: string): Promise<string> {
  return hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${pin}`)));
}
export async function setPin(s: TeacherState, pin: string): Promise<TeacherState | null> {
  if (!PIN_RE.test(pin)) return null;
  const salt = hex(crypto.getRandomValues(new Uint8Array(16)));
  return { ...s, pin: { salt, hash: await hashPin(pin, salt) }, failedPins: 0, lockedUntil: null };
}
export type PinResult = { ok: true; state: TeacherState } | { ok: false; state: TeacherState; error: 'WRONG' | 'LOCKED' | 'NO_PIN' };
export async function checkPin(s: TeacherState, pin: string, now: Date): Promise<PinResult> {
  if (!s.pin) return { ok: false, state: s, error: 'NO_PIN' };
  if (s.lockedUntil && new Date(s.lockedUntil) > now) return { ok: false, state: s, error: 'LOCKED' };
  if ((await hashPin(pin, s.pin.salt)) === s.pin.hash) return { ok: true, state: { ...s, failedPins: 0, lockedUntil: null } };
  const failed = s.failedPins + 1;
  if (failed >= PIN_MAX_FAILS) return { ok: false, state: { ...s, failedPins: 0, lockedUntil: new Date(now.getTime() + PIN_LOCK_MS).toISOString() }, error: 'LOCKED' };
  return { ok: false, state: { ...s, failedPins: failed }, error: 'WRONG' };
}

// ---------- persistence ----------

export const TEACHER_KEY = 'sanor-word2world:teacher';
export interface KV {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}
/** Load the teacher's data. Unreadable data is not deleted silently: `reset` says so, and the UI offers a fresh start. */
export function loadTeacher(store: KV | null): { state: TeacherState; reset: boolean } {
  const text = store?.getItem(TEACHER_KEY) ?? null;
  if (!text) return { state: newTeacherState(), reset: false };
  try {
    const r = teacherStateSchema.safeParse(JSON.parse(text));
    if (r.success) return { state: r.data, reset: false };
  } catch {
    /* fall through */
  }
  // Keep a copy so a reset never destroys the only copy of a teacher's notes and scores.
  try {
    store?.setItem(`${TEACHER_KEY}-backup`, text);
  } catch {
    /* storage full */
  }
  return { state: newTeacherState(), reset: true };
}
export function saveTeacher(store: KV | null, s: TeacherState): boolean {
  try {
    store?.setItem(TEACHER_KEY, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}
