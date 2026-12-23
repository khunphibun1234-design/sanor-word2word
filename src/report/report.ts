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
 *
 * Report version 2 (SWW-DEV-001 STEP 01) adds, without removing anything:
 * - retrieval: first attempt right WITHOUT help (`firstUnaided`, out of
 *   `firstUnaidedKnown` words whose help history is known) and item-level
 *   counts for the current Retrieve round (15 items, not 10 words);
 * - build: first attempt right without a hint, sentences finished before /
 *   after the model, and after a hint (first pass of each task);
 * - hints: `interact` is now only the learner's own turns; the partner's
 *   (or guest's) hints are `interactPartner`, pair-level, not in `total`;
 * - roles: read from the learner's own player (p1 or p2), not always p1;
 * - transfer: whether the talk card (model lines) was shown;
 * - pair: one device or two, and which player the learner was.
 * - evidenceAudit: for a learner whose data came from an older build (schema ≤ 7), which values
 *   the migration re-derived and which legacy values it could not verify (null = none migrated).
 * Version-1 files (older builds) still import; the new fields are then absent
 * and shown as "unavailable", never guessed.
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
import { learnerPlayerOf, pairModeOf } from '../evidence/ownership';
import { currentAttemptOf, historyView, HISTORY_COVERAGES } from '../learning/mission/history';
import { MAP01_SUPPORT_RULE } from '../missions/map01-canteen/support';
import { classifySupport, type SupportResult } from '../learning/support/supportStatus';
import { reportInconsistencies } from './consistency';

export const REPORT_KIND = 'sanor-word2world.learner-report';
/** Largest export file the dashboard accepts. */
export const MAX_REPORT_BYTES = 64 * 1024;

const isoDate = z.iso.datetime();
const count = (max: number) => z.number().int().min(0).max(max);
/**
 * STEP 01 closure (GPT-F05): a count that accumulates over the learner's lifetime (repeated Lunch Missions and
 * their hints, retention totals, motivation XP). It has no activity-based ceiling, so the only limit is the
 * largest exact integer: still a non-negative, finite, whole, safe number. Never clamped or truncated.
 */
export const cumulativeCount = z.number().int().min(0).max(Number.MAX_SAFE_INTEGER);
const levelSchema = z.enum(CAN_DO_LEVELS);
const dimsSchema = z.object(Object.fromEntries(DIMENSIONS.map((d) => [d, z.boolean()])) as Record<(typeof DIMENSIONS)[number], z.ZodBoolean>).strict();

export const REPORT_VERSION = 2;

export const learnerReportSchema = z
  .object({
    kind: z.literal(REPORT_KIND),
    reportVersion: z.union([z.literal(1), z.literal(2)]),
    generatedAt: isoDate,
    appVersion: z.string().regex(/^\d+\.\d+\.\d+$/),
    contentVersion: z.string().regex(/^[a-z0-9.-]{1,20}$/),
    learnerId: z.uuid(),
    sessionId: z.uuid().nullable(),
    displayName: displayNameSchema.nullable(),
    languageLevel: z.enum(['A1', 'A2', 'unspecified']),
    progress: z.object({ currentStage: z.enum(STAGES), stagesCompleted: z.array(z.enum(STAGES)).max(7), mapCompleted: z.boolean() }).strict(),
    words: z.object({ viewed: count(10), dimensions: z.partialRecord(z.enum(WORD_IDS), dimsSchema) }).strict(),
    retrieval: z
      .object({
        words: count(10),
        attempted: count(10),
        firstCorrect: count(10),
        latestCorrect: count(10),
        // v2
        firstUnaided: count(10).optional(),
        firstUnaidedKnown: count(10).optional(),
        // STEP 01.2 (GPT-F02): `attempted`, `unanswered` and `latestCorrect` added; files without them have no item accuracy (unavailable).
        items: z
          .object({ total: count(60), attempted: count(60).optional(), unanswered: count(60).optional(), firstCorrect: count(60), firstUnaided: count(60), latestCorrect: count(60).optional() })
          .strict()
          .optional(),
      })
      .strict(),
    build: z
      .object({
        tasks: count(20),
        attempted: count(20),
        firstCorrect: count(20),
        latestCorrect: count(20),
        // v2
        firstUnaided: count(20).optional(),
        beforeModel: count(20).optional(),
        afterHint: count(20).optional(),
        afterModel: count(20).optional(),
      })
      .strict(),
    /**
     * GPT-F05: `retrieve`, `build` and `transfer` are bounded by the current round's activities (retrieve ≤ 15 items +
     * 10 review words × hint level ≤ 3; build ≤ 20 tasks × 3; transfer 0/1), so their old limit stays. `interact` and
     * `interactPartner` are lifetime Lunch Mission totals (39 per mission at most, any number of missions) and `total`
     * includes `interact`, so these three are cumulative. total = retrieve + build + interact + transfer (partner hints
     * never included) is checked by `reportInconsistencies`.
     */
    hints: z.object({ retrieve: count(999), build: count(999), interact: cumulativeCount, transfer: count(999), total: cumulativeCount, interactPartner: cumulativeCount.optional() }).strict(),
    roles: z.object({ customer: z.boolean(), vendor: z.boolean() }).strict(),
    transfer: z.object({ completed: z.boolean(), partnerType: z.enum(PARTNER_TYPES).nullable(), changedCount: count(6), functions: count(7), talkCardUsed: z.boolean().optional() }).strict(),
    pair: z.object({ mode: z.enum(['local', 'realtime']).nullable(), learnerPlayer: z.enum(['p1', 'p2']).nullable() }).strict().optional(),
    /**
     * STEP 01.1: every Lunch Mission attempt kept on the device (one attempt = one room; the role swap is
     * round 2 of the same attempt). First, latest started, latest completed and the best attempt for ONE
     * defined metric are named separately; values are never merged across attempts.
     */
    missions: z
      .object({
        coverage: z.enum(HISTORY_COVERAGES),
        attempts: z
          .array(
            z
              .object({
                attemptId: z.string().min(1).max(64),
                mode: z.enum(['local', 'realtime']),
                learnerPlayer: z.enum(['p1', 'p2']),
                status: z.enum(['completed', 'abandoned', 'in-progress']),
                startedAt: isoDate.nullable(),
                endedAt: isoDate.nullable(),
                roundsPlayed: z.number().int().min(1).max(2),
                roles: z.object({ customer: z.boolean(), vendor: z.boolean() }).strict(),
                learnerTurns: count(40),
                learnerTurnsUnderstood: count(40),
                learnerTurnsUnaided: count(40),
                learnerHints: count(200),
                partnerHints: count(200),
                wordsCredited: z.array(z.enum(WORD_IDS)).max(10),
              })
              .strict(),
          )
          .max(21),
        firstAttemptId: z.string().max(64).nullable(),
        latestStartedAttemptId: z.string().max(64).nullable(),
        latestCompletedAttemptId: z.string().max(64).nullable(),
        best: z.object({ metric: z.literal('learnerTurnsUnaided'), attemptId: z.string().max(64), value: count(40) }).strict().nullable(),
        // STEP 01.2 (GPT-F01): stored vs lifetime. Older 0.13.0 files without these show "unavailable".
        stored: count(21).optional(),
        removedByRetention: cumulativeCount.nullable().optional(),
        lifetime: z
          .object({
            scope: z.enum(['all-attempts', 'since-history-began', 'stored-attempts-only']),
            started: cumulativeCount,
            completed: cumulativeCount,
            abandoned: cumulativeCount,
            inProgress: count(1),
            learnerHints: cumulativeCount,
            partnerHints: cumulativeCount,
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
    /** STEP 01: null = every value was recorded under the corrected rules; otherwise what the v8 migration could and could not verify. */
    evidenceAudit: z
      .object({
        migratedFromSchema: count(99),
        firstUnaided: z.enum(['derived', 'partly-unknown', 'none']),
        interactionUse: z.enum(['recomputed', 'legacy-unverified', 'none']),
        transferUse: z.enum(['recomputed', 'legacy-unverified', 'none']),
      })
      .strict()
      .nullable()
      .optional(),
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
    // GPT-F05 related: XP grows with every repeated mission (3 per understood turn), so it is cumulative; stars (≤ 3) and badges stay bounded.
    motivation: z.object({ xp: cumulativeCount, stars: count(3), badges: count(50) }).strict(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if (r.reportVersion !== 2) return;
    const missing = [
      r.retrieval.firstUnaided === undefined && 'retrieval.firstUnaided',
      r.retrieval.firstUnaidedKnown === undefined && 'retrieval.firstUnaidedKnown',
      r.retrieval.items === undefined && 'retrieval.items',
      r.build.firstUnaided === undefined && 'build.firstUnaided',
      r.build.beforeModel === undefined && 'build.beforeModel',
      r.build.afterHint === undefined && 'build.afterHint',
      r.build.afterModel === undefined && 'build.afterModel',
      r.hints.interactPartner === undefined && 'hints.interactPartner',
      r.transfer.talkCardUsed === undefined && 'transfer.talkCardUsed',
      r.pair === undefined && 'pair',
    ].filter(Boolean);
    if (missing.length) ctx.addIssue({ code: 'custom', message: `version-2 report misses ${missing.join(', ')}` });
  });
export type LearnerReport = z.infer<typeof learnerReportSchema>;

/**
 * Per WORD (unit: the 10 target words): first and latest retrieval results
 * (spec §10.1). "First" = the first answer ever given for the word, in any
 * Retrieve or review item. `firstUnaided` = that answer was right with no hint
 * and no model before it; words saved by an older build without this
 * information are left out of `firstUnaidedKnown`. Words never attempted are
 * left out of every count (never counted as wrong).
 *
 * Per ITEM (unit: the items of the current Retrieve round, 15): items attempted
 * (at least one submitted answer), unanswered, first attempt right, first attempt
 * right without help, latest attempt right. Accuracy is out of the ATTEMPTED items;
 * progress is attempted out of total (see `itemMetrics`). An item not answered yet
 * is never counted as wrong.
 */
function retrievalCounts(s: AppState) {
  let attempted = 0;
  let first = 0;
  let latest = 0;
  let unaided = 0;
  let known = 0;
  for (const id of WORD_IDS) {
    const p = s.vocabulary[id];
    if (!p || p.firstRetrievalCorrect === null) continue;
    attempted++;
    if (p.firstRetrievalCorrect) first++;
    if (p.latestRetrievalCorrect) latest++;
    if (p.firstRetrievalUnaided !== null && p.firstRetrievalUnaided !== undefined) {
      known++;
      if (p.firstRetrievalUnaided) unaided++;
    }
  }
  const items = { total: s.retrieve?.items.length ?? 0, attempted: 0, unanswered: 0, firstCorrect: 0, firstUnaided: 0, latestCorrect: 0 };
  for (const it of s.retrieve?.items ?? []) {
    const attempts = s.retrieve!.records[it.id]?.attempts ?? [];
    if (attempts.length === 0) continue; // unanswered: never counted as wrong (GPT-F02)
    items.attempted++;
    if (attempts.at(-1)!.correct) items.latestCorrect++;
    const a0 = attempts[0]!;
    if (!a0.correct) continue;
    items.firstCorrect++;
    if (a0.hintLevel === 0 && !a0.afterModel) items.firstUnaided++;
  }
  items.unanswered = items.total - items.attempted;
  return { words: WORD_IDS.length, attempted, firstCorrect: first, latestCorrect: latest, firstUnaided: unaided, firstUnaidedKnown: known, items };
}

/**
 * Per sentence TASK (unit: the 6 tasks): first attempt of the first pass, and
 * the last attempt of the latest pass. From the first pass also:
 * - firstUnaided: first attempt right with no hint (the model only appears after two wrong answers);
 * - beforeModel: the sentence was finished correctly before the model was shown;
 * - afterHint: finished before the model, but with at least one hint;
 * - afterModel: finished only after the model was shown (not independent).
 * A task not attempted is left out (never counted as wrong).
 */
function buildCounts(s: AppState) {
  let attempted = 0;
  let first = 0;
  let latest = 0;
  let unaided = 0;
  let beforeModel = 0;
  let afterHint = 0;
  let afterModel = 0;
  const records = Object.values(s.build?.records ?? {});
  for (const t of BUILD_TASKS) {
    const passes = records.filter((r) => r.taskId === t.id && r.attempts.length > 0).sort((a, b) => a.pass - b.pass);
    if (passes.length === 0) continue;
    attempted++;
    const p1 = passes[0]!;
    const a0 = p1.attempts[0]!;
    if (a0.correct) first++;
    if (a0.correct && a0.hintLevel === 0 && !a0.afterModel) unaided++;
    const closing = p1.closed ? p1.attempts.at(-1)! : null;
    if (closing && !closing.afterModel) {
      beforeModel++;
      if (closing.hintLevel > 0) afterHint++;
    }
    if (closing?.afterModel) afterModel++;
    const last = passes[passes.length - 1]!;
    if (last.attempts[last.attempts.length - 1]!.correct) latest++;
  }
  return { tasks: BUILD_TASKS.length, attempted, firstCorrect: first, latestCorrect: latest, firstUnaided: unaided, beforeModel, afterHint, afterModel };
}

/**
 * Hint requests per stage, from stored state (the evidence log may drop old
 * events). Every hint raises a record's level by exactly one, so the stored
 * level equals the number of requests for that item, task or turn.
 * - retrieve: the current Retrieve round and the current/last review session
 *   (an earlier Retrieve round replaced by "replay" is not kept in state);
 * - interact: only turns the LEARNER spoke (the speaker asks for the hint), lifetime over
 *   every mission attempt (see missions.lifetime.scope); the other player's hints are
 *   `interactPartner`, pair-level, not in total;
 * - transfer: 1 if the talk card (model lines) was shown.
 */
/** The mission history view of this state (pure; computing it again never changes a counter). */
const missionView = (s: AppState) =>
  historyView({ history: s.pair.history, coverage: s.pair.historyCoverage, retired: s.pair.historyRetired }, currentAttemptOf(s.pair));

/** GPT-F05: adds counts and refuses a result that is no longer an exact integer (never rounds or clamps). */
export function checkedSum(...xs: number[]): number {
  const n = xs.reduce((a, x) => a + x, 0);
  if (!xs.every(Number.isSafeInteger) || !Number.isSafeInteger(n)) throw new RangeError('count is not a safe integer');
  return n;
}

function hintCounts(s: AppState) {
  const sum = (xs: { hintLevel: number }[]) => xs.reduce((n, x) => n + x.hintLevel, 0);
  const retrieve = sum(Object.values(s.retrieve?.records ?? {})) + sum(Object.values(s.review.session?.records ?? {}));
  const build = sum(Object.values(s.build?.records ?? {}));
  // Lunch Mission (STEP 01.2): lifetime totals over every attempt (current, stored, and removed by the
  // retention cap), own and partner hints apart. Time scope = report.missions.lifetime.scope.
  const { learnerHints: interact, partnerHints: interactPartner } = missionView(s).lifetime;
  const transfer = s.transfer.sentencesShown ? 1 : 0;
  return { retrieve, build, interact, transfer, total: checkedSum(retrieve, build, interact, transfer), interactPartner };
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

/**
 * Provisional learner-support band (owner decision 01) from the report's own numbers, so every view
 * (report page, dashboard, CSV) shows the same result. Version-1 files → 'unavailable'.
 */
export function supportOf(r: LearnerReport): SupportResult {
  const res = classifySupport({ attempted: r.retrieval.attempted, known: r.retrieval.firstUnaidedKnown, unaided: r.retrieval.firstUnaided, firstCorrect: r.retrieval.firstCorrect }, MAP01_SUPPORT_RULE);
  // STEP 01.2 (GPT-F04): a report whose numbers contradict each other anywhere gets no band (defence in depth:
  // such files are refused on import, but a teacher device may hold one imported by an earlier build).
  const issues = reportInconsistencies(r);
  if (!issues.length || res.status === 'data-inconsistent') return res;
  return { ...res, status: 'data-inconsistent', unaided: null, known: null, unknown: null, practiceSuggested: false, issues };
}

export function buildReport(s: AppState, now = new Date()): LearnerReport | null {
  if (!s.learner) return null;
  const dimensions = Object.fromEntries(WORD_IDS.map((id) => [id, dimensionsOf(s.vocabulary[id])]));
  const reflection = s.reflections.at(-1)?.canDoResponses ?? null;
  // Roles this learner completed: their own player's results (p1 or p2), never the partner's.
  const me = learnerPlayerOf(s.pair);
  // Roles this learner completed in ANY mission attempt (lifetime, incl. attempts removed by the retention cap),
  // each from the learner's own player then.
  const mv = missionView(s);
  const roles = mv.lifetime.roles;
  const { roles: _lifetimeRoles, ...lifetime } = mv.lifetime;
  const report: LearnerReport = {
    kind: REPORT_KIND,
    reportVersion: REPORT_VERSION as 2,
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
      talkCardUsed: s.transfer.evidence?.talkCardUsed ?? s.transfer.sentencesShown,
    },
    pair: { mode: pairModeOf(s.pair), learnerPlayer: me },
    missions: {
      coverage: mv.coverage,
      attempts: mv.attempts,
      firstAttemptId: mv.firstAttemptId,
      latestStartedAttemptId: mv.latestStartedAttemptId,
      latestCompletedAttemptId: mv.latestCompletedAttemptId,
      best: mv.best,
      stored: mv.stored,
      removedByRetention: mv.removedByRetention,
      lifetime,
    },
    evidenceAudit: s.evidenceAudit
      ? { migratedFromSchema: s.evidenceAudit.migratedFromSchema, firstUnaided: s.evidenceAudit.firstUnaided, interactionUse: s.evidenceAudit.interactionUse, transferUse: s.evidenceAudit.transferUse }
      : null,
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

export type ImportError = 'TOO_LARGE' | 'NOT_JSON' | 'NOT_A_REPORT' | 'INVALID' | 'INCONSISTENT';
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
  if (!r.success) return { ok: false, error: 'INVALID' };
  // STEP 01.2 (GPT-F04): numbers that contradict each other never enter teacher analytics. The file is not changed.
  if (reportInconsistencies(r.data).length) return { ok: false, error: 'INCONSISTENT' };
  return { ok: true, report: r.data };
}

/** File name without personal data: the first 8 characters of the pseudonymous id and the date. */
export const reportFileName = (r: LearnerReport) => `word2word-${r.learnerId.slice(0, 8)}-${r.generatedAt.slice(0, 10)}.json`;
