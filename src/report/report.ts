/**
 * Learning Report (spec §6.1 screen 15, §12, §20.1 "report calculation").
 * Pure TypeScript.
 *
 * `buildReport(state)` turns the learner's stored state into a compact,
 * validated summary. The same summary is printed, shown in the Teacher
 * Dashboard and saved as the learner's export file (D4: same device + file
 * import). It holds ids, counts and booleans only: no free text (card name,
 * food note, reflection comment), no audio, no room data. The nickname is
 * included only when the learner allows it.
 *
 * Game progress (XP, stars, completion) and speaking evidence are reported
 * apart. A report NEVER contains a speaking score: only a teacher's rubric
 * entry, kept in the teacher's own store, is a speaking assessment.
 */
import { z } from 'zod';
import type { AppState } from '../data/schemas';
import { displayNameSchema } from '../data/schemas';
import { EVIDENCE_MODES, activeEvidence, recordingStatus, type SpeakingState } from '../assessment/speakingEvidence';
import { BUILD_TASKS } from '../missions/map01-canteen/practice';
import { STAGES } from '../learning/cycle/wordLinkLife';
import { CAN_DO_LEVELS, PARTNER_TYPES } from '../missions/map01-canteen/transfer';
import { DIMENSIONS, dimensionsOf } from '../learning/vocabulary/exposure';
import { dueWords, nextDueDay } from '../learning/review/scheduler';
import { WORD_IDS } from '../missions/map01-canteen/content';

export const REPORT_KIND = 'sanor-word2world.learner-report';
/** Largest export file the dashboard accepts. */
export const MAX_REPORT_BYTES = 64 * 1024;

const isoDate = z.iso.datetime();
const count = (max: number) => z.number().int().min(0).max(max);
const levelSchema = z.enum(CAN_DO_LEVELS);
const dimsSchema = z.object(Object.fromEntries(DIMENSIONS.map((d) => [d, z.boolean()])) as Record<(typeof DIMENSIONS)[number], z.ZodBoolean>).strict();

export const learnerReportSchema = z
  .object({
    kind: z.literal(REPORT_KIND),
    reportVersion: z.literal(1),
    generatedAt: isoDate,
    appVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    contentVersion: z.string().regex(/^[a-z0-9.-]{1,20}$/),
    learnerId: z.uuid(),
    sessionId: z.uuid().nullable(),
    displayName: displayNameSchema.nullable(),
    languageLevel: z.enum(['A1', 'A2', 'unspecified']),
    progress: z.object({ currentStage: z.enum(STAGES), stagesCompleted: z.array(z.enum(STAGES)).max(7), mapCompleted: z.boolean() }).strict(),
    words: z.object({ viewed: count(10), dimensions: z.partialRecord(z.enum(WORD_IDS), dimsSchema) }).strict(),
    retrieval: z.object({ words: count(10), attempted: count(10), firstCorrect: count(10), latestCorrect: count(10) }).strict(),
    build: z.object({ tasks: count(20), attempted: count(20), firstCorrect: count(20), latestCorrect: count(20) }).strict(),
    hints: z.object({ retrieve: count(999), build: count(999), interact: count(999), transfer: count(999), total: count(4000) }).strict(),
    roles: z.object({ customer: z.boolean(), vendor: z.boolean() }).strict(),
    transfer: z.object({ completed: z.boolean(), partnerType: z.enum(PARTNER_TYPES).nullable(), changedCount: count(6), functions: count(7) }).strict(),
    reflection: z.object({ cd0: levelSchema, cd1: levelSchema, cd2: levelSchema, cd3: levelSchema, cd4: levelSchema, cd5: levelSchema }).strict().nullable(),
    review: z.object({ dueToday: count(10), nextDue: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), retainedWords: count(10) }).strict(),
    speaking: z
      .object({
        evidenceModes: z.array(z.enum(EVIDENCE_MODES)).max(3),
        recording: z.enum(['none', 'on-device', 'deleted']),
        peerChecks: count(4),
        selfConfirmed: z.boolean(),
        lastEvidenceAt: isoDate.nullable(),
      })
      .strict(),
    motivation: z.object({ xp: count(100000), stars: count(3), badges: count(50) }).strict(),
  })
  .strict();
export type LearnerReport = z.infer<typeof learnerReportSchema>;

/** Per word: first and latest retrieval results (spec §10.1). Words never attempted are left out of both counts. */
function retrievalCounts(s: AppState) {
  let attempted = 0;
  let first = 0;
  let latest = 0;
  for (const id of WORD_IDS) {
    const p = s.vocabulary[id];
    if (!p || p.firstRetrievalCorrect === null) continue;
    attempted++;
    if (p.firstRetrievalCorrect) first++;
    if (p.latestRetrievalCorrect) latest++;
  }
  return { words: WORD_IDS.length, attempted, firstCorrect: first, latestCorrect: latest };
}

/** Per sentence task: first attempt of the first pass, and the last attempt of the latest pass. */
function buildCounts(s: AppState) {
  let attempted = 0;
  let first = 0;
  let latest = 0;
  const records = Object.values(s.build?.records ?? {});
  for (const t of BUILD_TASKS) {
    const passes = records.filter((r) => r.taskId === t.id && r.attempts.length > 0).sort((a, b) => a.pass - b.pass);
    if (passes.length === 0) continue;
    attempted++;
    if (passes[0]!.attempts[0]!.correct) first++;
    const last = passes[passes.length - 1]!;
    if (last.attempts[last.attempts.length - 1]!.correct) latest++;
  }
  return { tasks: BUILD_TASKS.length, attempted, firstCorrect: first, latestCorrect: latest };
}

/** Hints requested per stage, from stored state (the evidence log may drop old events). */
function hintCounts(s: AppState) {
  const sum = (xs: { hintLevel: number }[]) => xs.reduce((n, x) => n + x.hintLevel, 0);
  const retrieve = sum(Object.values(s.retrieve?.records ?? {})) + sum(Object.values(s.review.session?.records ?? {}));
  const build = sum(Object.values(s.build?.records ?? {}));
  const interact = sum((s.pair.mission?.rounds ?? []).flatMap((r) => r.turns));
  const transfer = s.transfer.sentencesShown ? 1 : 0;
  return { retrieve, build, interact, transfer, total: retrieve + build + interact + transfer };
}

function speakingSummary(sp: SpeakingState) {
  const active = activeEvidence(sp);
  const modes = EVIDENCE_MODES.filter((m) => active.some((e) => e.mode === m));
  const peer = active.filter((e) => e.mode === 'peer_check');
  const last = active.map((e) => e.submittedAt).sort().at(-1) ?? null;
  return {
    evidenceModes: modes,
    recording: recordingStatus(sp),
    peerChecks: Math.max(0, ...peer.map((e) => e.peerChecks.length)),
    selfConfirmed: peer.some((e) => e.selfConfirmed),
    lastEvidenceAt: last,
  };
}

export function buildReport(s: AppState, now = new Date()): LearnerReport | null {
  if (!s.learner) return null;
  const dimensions = Object.fromEntries(WORD_IDS.map((id) => [id, dimensionsOf(s.vocabulary[id])]));
  const reflection = s.reflections.at(-1)?.canDoResponses ?? null;
  const roles = s.pair.mission?.rolesDone.p1 ?? { customer: false, vendor: false };
  const report: LearnerReport = {
    kind: REPORT_KIND,
    reportVersion: 1,
    generatedAt: now.toISOString(),
    appVersion: s.appVersion,
    contentVersion: s.contentVersion,
    learnerId: s.learner.learnerId,
    sessionId: s.session?.sessionId ?? null,
    displayName: s.speaking.showNameToTeacher ? (s.learner.displayName ?? null) : null,
    languageLevel: s.learner.languageLevel,
    progress: { currentStage: s.cycle.current, stagesCompleted: STAGES.filter((st) => !!s.cycle.completed[st]), mapCompleted: s.cycle.mapCompleted },
    words: { viewed: WORD_IDS.filter((id) => s.vocabulary[id]?.meaningViewed).length, dimensions },
    retrieval: retrievalCounts(s),
    build: buildCounts(s),
    hints: hintCounts(s),
    roles: { customer: roles.customer, vendor: roles.vendor },
    transfer: {
      completed: !!s.cycle.completed.transfer,
      partnerType: s.transfer.partnerType,
      changedCount: s.reflections.at(-1)?.changedDetails.length ?? 0,
      functions: s.transfer.evidence?.functionsDone.length ?? 0,
    },
    reflection: reflection ? { ...reflection } : null,
    review: {
      dueToday: dueWords(s.review.words, now).length,
      nextDue: nextDueDay(s.review.words),
      retainedWords: WORD_IDS.filter((id) => s.vocabulary[id]?.retainedAfterDelay).length,
    },
    speaking: speakingSummary(s.speaking),
    motivation: { xp: s.rewards.xp, stars: s.rewards.stars, badges: s.rewards.badges.length },
  };
  return learnerReportSchema.parse(report);
}

export type ImportError = 'TOO_LARGE' | 'NOT_JSON' | 'NOT_A_REPORT' | 'INVALID';
/** Read a learner's export file. Anything unexpected is refused, never partly imported. */
export function parseReportFile(text: string): { ok: true; report: LearnerReport } | { ok: false; error: ImportError } {
  if (new Blob([text]).size > MAX_REPORT_BYTES) return { ok: false, error: 'TOO_LARGE' };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'NOT_JSON' };
  }
  if (typeof raw !== 'object' || raw === null || (raw as { kind?: unknown }).kind !== REPORT_KIND) return { ok: false, error: 'NOT_A_REPORT' };
  const r = learnerReportSchema.safeParse(raw);
  return r.success ? { ok: true, report: r.data } : { ok: false, error: 'INVALID' };
}

/** File name without personal data: the first 8 characters of the pseudonymous id and the date. */
export const reportFileName = (r: LearnerReport) => `word2world-${r.learnerId.slice(0, 8)}-${r.generatedAt.slice(0, 10)}.json`;
