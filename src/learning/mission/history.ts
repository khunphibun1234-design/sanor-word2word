/**
 * Lunch Mission attempt history (owner decision 03, SWW-DEV-001A §7–8).
 *
 * Concepts (never interchangeable):
 *   learner → map → learning session → MISSION ATTEMPT → round (1, 2) → turn → submission attempt.
 * One mission attempt = one pair room (its id is the room id, on one device or two). Round 1 and
 * round 2 (the role swap) belong to the same attempt. A reload or a reconnection keeps the same room,
 * so it never starts a new attempt. Only a deliberate replay (a new room) starts a new one.
 *
 * When an attempt ends (completed, or left unfinished when the learner starts again) a small summary is
 * kept: counts and codes for the LEARNER'S OWN player only, plus the partner's hint count kept apart.
 * The full turn record is not copied (storage on phones). Vocabulary practice is not repeated by a
 * mission replay, so a replay never creates a new vocabulary result.
 */
import { WORD_IDS, type WordId } from '../../missions/map01-canteen/content';
import { turnWords } from './turnWords';
import { playerFor, type MissionState, type Player } from './mission';

export const MAX_HISTORY = 20;
export type AttemptStatus = 'completed' | 'abandoned' | 'in-progress';

export interface MissionAttemptSummary {
  attemptId: string;
  mode: 'local' | 'realtime';
  learnerPlayer: Player;
  status: AttemptStatus;
  startedAt: string | null;
  endedAt: string | null;
  roundsPlayed: number;
  /** Roles the learner's own player completed in this attempt. */
  roles: { customer: boolean; vendor: boolean };
  /** Turns the learner spoke that were finished (understood or revealed). */
  learnerTurns: number;
  /** …understood by the partner (a revealed turn is not understood). */
  learnerTurnsUnderstood: number;
  /** …understood on the first try with no hint. */
  learnerTurnsUnaided: number;
  learnerHints: number;
  /** Pair-level: hints the partner asked for. Never added to the learner's own count. */
  partnerHints: number;
  /** Target words of learner turns the partner understood (association, not checked speech). */
  wordsCredited: WordId[];
}

/** An attempt that has ended: what the history stores. */
export type ArchivedAttempt = MissionAttemptSummary & { status: 'completed' | 'abandoned' };

export function summariseAttempt(
  m: MissionState,
  meta: { attemptId: string; mode: 'local' | 'realtime'; learnerPlayer: Player; startedAt: string | null; status: AttemptStatus; endedAt: string | null },
): MissionAttemptSummary {
  let learnerTurns = 0;
  let understood = 0;
  let unaided = 0;
  let learnerHints = 0;
  let partnerHints = 0;
  let firstAt: string | null = null;
  const words = new Set<WordId>();
  for (const r of m.rounds)
    for (const t of r.turns) {
      for (const a of t.attempts) if (!firstAt || a.at < firstAt) firstAt = a.at;
      if (playerFor(r, t.speaker) !== meta.learnerPlayer) {
        partnerHints += t.hintLevel;
        continue;
      }
      learnerHints += t.hintLevel;
      const ok = t.attempts.find((a) => a.correct);
      if (ok || t.revealed) learnerTurns++;
      if (ok && !t.revealed) {
        understood++;
        turnWords(t.turnId, ok.value).forEach((w) => words.add(w));
        const first = t.attempts[0]!;
        if (first.correct && first.hintLevel === 0) unaided++;
      }
    }
  const roles = m.rolesDone[meta.learnerPlayer];
  return {
    attemptId: meta.attemptId,
    mode: meta.mode,
    learnerPlayer: meta.learnerPlayer,
    status: meta.status,
    startedAt: meta.startedAt ?? firstAt,
    endedAt: meta.endedAt,
    roundsPlayed: m.rounds.length,
    roles: { customer: roles.customer, vendor: roles.vendor },
    learnerTurns,
    learnerTurnsUnderstood: understood,
    learnerTurnsUnaided: unaided,
    learnerHints,
    partnerHints,
    wordsCredited: WORD_IDS.filter((w) => words.has(w)),
  };
}

/**
 * History coverage (STEP 01.2, GPT-F01). Says which attempts the stored history can account for:
 *  - 'complete': every attempt since history began on this device is stored in detail;
 *  - 'truncated': the retention cap removed detailed summaries; their counts live on in `RetiredTotals`;
 *  - 'earlier-attempts-unknown': the learner updated from schema ≤ 8, an attempt replaced before then is lost;
 *  - 'truncated-and-earlier-attempts-unknown': both.
 * Truncated history is never called complete.
 */
export const HISTORY_COVERAGES = ['complete', 'truncated', 'earlier-attempts-unknown', 'truncated-and-earlier-attempts-unknown'] as const;
export type HistoryCoverage = (typeof HISTORY_COVERAGES)[number];
export const withTruncation = (c: HistoryCoverage): HistoryCoverage =>
  c === 'complete' || c === 'truncated' ? 'truncated' : 'truncated-and-earlier-attempts-unknown';
export const earlierUnknown = (c: HistoryCoverage) => c === 'earlier-attempts-unknown' || c === 'truncated-and-earlier-attempts-unknown';

/**
 * Lifetime totals of attempts whose detailed summaries the retention cap removed (counts only, no ids).
 * `null` = not known (a schema-9 history that may already have been cut by the earlier policy).
 */
export interface RetiredTotals {
  attempts: number;
  completed: number;
  abandoned: number;
  learnerHints: number;
  partnerHints: number;
  roles: { customer: boolean; vendor: boolean };
}
export const NO_RETIRED: RetiredTotals = { attempts: 0, completed: 0, abandoned: 0, learnerHints: 0, partnerHints: 0, roles: { customer: false, vendor: false } };

/** What the device keeps about ended attempts: detailed summaries (≤ MAX_HISTORY), coverage and removed totals. */
export interface MissionLog {
  history: ArchivedAttempt[];
  coverage: HistoryCoverage;
  retired: RetiredTotals | null;
}

/** Lifetime best for the ONE defined metric: the earliest completed attempt with the highest value. */
function bestOf(attempts: readonly MissionAttemptSummary[]): MissionAttemptSummary | null {
  let best: MissionAttemptSummary | null = null;
  for (const a of attempts) if (a.status === 'completed' && (!best || a.learnerTurnsUnaided > best.learnerTurnsUnaided)) best = a;
  return best;
}

/**
 * Retention policy (bounded storage, GPT-F01). At most MAX_HISTORY detailed summaries. Never removed:
 * the first attempt, the latest started (newest), the latest completed, and the lifetime best. Otherwise
 * the oldest summary goes first; its counts are added to `retired`, so lifetime counts and hint totals stay
 * exact, and coverage becomes 'truncated'. The lifetime best can never be removed, so it never decreases:
 * a removed attempt was not the best when it was removed, and later bests are at least as high.
 */
function retain(log: MissionLog): MissionLog {
  let { history, coverage, retired } = log;
  while (history.length > MAX_HISTORY) {
    const keep = new Set<string>([history[0]!.attemptId, history.at(-1)!.attemptId]);
    const lastDone = [...history].reverse().find((h) => h.status === 'completed');
    if (lastDone) keep.add(lastDone.attemptId);
    const best = bestOf(history);
    if (best) keep.add(best.attemptId);
    const i = history.findIndex((h) => !keep.has(h.attemptId));
    const gone = history[i]!;
    history = history.filter((_, k) => k !== i);
    coverage = withTruncation(coverage);
    retired = retired && {
      attempts: retired.attempts + 1,
      completed: retired.completed + (gone.status === 'completed' ? 1 : 0),
      abandoned: retired.abandoned + (gone.status === 'abandoned' ? 1 : 0),
      learnerHints: retired.learnerHints + gone.learnerHints,
      partnerHints: retired.partnerHints + gone.partnerHints,
      roles: { customer: retired.roles.customer || gone.roles.customer, vendor: retired.roles.vendor || gone.roles.vendor },
    };
  }
  return { history, coverage, retired };
}

/**
 * Add an ended attempt, or replace the stored one with the same id (never a duplicate, never counted twice).
 * Attempt ids are room ids (random UUIDs), so an id never comes back after its summary was removed.
 */
export function archiveAttempt(log: MissionLog, s: ArchivedAttempt): MissionLog {
  const i = log.history.findIndex((h) => h.attemptId === s.attemptId);
  if (i >= 0) return { ...log, history: log.history.map((h, k) => (k === i ? s : h)) };
  return retain({ ...log, history: [...log.history, s] });
}

/**
 * Time scope of lifetime numbers:
 *  - 'all-attempts': exact, every attempt the learner ever made on this device;
 *  - 'since-history-began': exact since the schema-9 update; earlier attempts are unknown;
 *  - 'stored-attempts-only': removed-attempt totals are unknown; numbers cover the stored summaries (and the current attempt).
 */
export type LifetimeScope = 'all-attempts' | 'since-history-began' | 'stored-attempts-only';

export interface MissionHistoryView {
  /** Detailed summaries kept (oldest first), plus the current attempt. */
  attempts: MissionAttemptSummary[];
  firstAttemptId: string | null;
  latestStartedAttemptId: string | null;
  latestCompletedAttemptId: string | null;
  /** Lifetime best for ONE defined metric: learner turns understood first time without a hint. Never merged across attempts. */
  best: { metric: 'learnerTurnsUnaided'; attemptId: string; value: number } | null;
  coverage: HistoryCoverage;
  /** Detailed summaries in `attempts` (incl. the current one). */
  stored: number;
  /** Summaries removed by the retention cap; null = unknown. */
  removedByRetention: number | null;
  lifetime: {
    scope: LifetimeScope;
    started: number;
    completed: number;
    abandoned: number;
    inProgress: number;
    learnerHints: number;
    partnerHints: number;
    roles: { customer: boolean; vendor: boolean };
  };
}

const emptyLog = (archived: readonly ArchivedAttempt[]): MissionLog => ({ history: [...archived], coverage: 'complete', retired: NO_RETIRED });

/**
 * Pure view: computing it any number of times changes nothing (no counter is stored by a report).
 * First = oldest stored (always the real first, never removed); latest started = the newest (may be in progress);
 * latest completed = newest completed (never removed, so a run of unfinished attempts cannot hide it).
 */
export function historyView(log: MissionLog | readonly ArchivedAttempt[], current: MissionAttemptSummary | null): MissionHistoryView {
  const l: MissionLog = Array.isArray(log) ? emptyLog(log as ArchivedAttempt[]) : (log as MissionLog);
  const i = current ? l.history.findIndex((h) => h.attemptId === current.attemptId) : -1;
  const attempts: MissionAttemptSummary[] = !current ? [...l.history] : i >= 0 ? l.history.map((h, k) => (k === i ? current : h)) : [...l.history, current];
  const completed = attempts.filter((a) => a.status === 'completed');
  const b = bestOf(attempts);
  const r = l.retired;
  const sum = (f: (a: MissionAttemptSummary) => number) => attempts.reduce((n, a) => n + f(a), 0);
  return {
    attempts,
    firstAttemptId: attempts[0]?.attemptId ?? null,
    latestStartedAttemptId: attempts.at(-1)?.attemptId ?? null,
    latestCompletedAttemptId: completed.at(-1)?.attemptId ?? null,
    best: b ? { metric: 'learnerTurnsUnaided', attemptId: b.attemptId, value: b.learnerTurnsUnaided } : null,
    coverage: l.coverage,
    stored: attempts.length,
    removedByRetention: r ? r.attempts : null,
    lifetime: {
      scope: r === null ? 'stored-attempts-only' : earlierUnknown(l.coverage) ? 'since-history-began' : 'all-attempts',
      started: (r?.attempts ?? 0) + attempts.length,
      completed: (r?.completed ?? 0) + completed.length,
      abandoned: (r?.abandoned ?? 0) + attempts.filter((a) => a.status === 'abandoned').length,
      inProgress: attempts.filter((a) => a.status === 'in-progress').length,
      learnerHints: (r?.learnerHints ?? 0) + sum((a) => a.learnerHints),
      partnerHints: (r?.partnerHints ?? 0) + sum((a) => a.partnerHints),
      roles: {
        customer: !!r?.roles.customer || attempts.some((a) => a.roles.customer),
        vendor: !!r?.roles.vendor || attempts.some((a) => a.roles.vendor),
      },
    },
  };
}

/** The pair part of the app state, as far as attempt identity needs it. */
export interface PairLike {
  room: { roomId: string; createdAt: string } | null;
  link: { roomId: string; me: Player } | null;
  mission: MissionState | null;
}

/** The current attempt (one room), summarised for this device's learner; null when there is no mission. */
export function currentAttemptOf(pair: PairLike): MissionAttemptSummary | null {
  const m = pair.mission;
  if (!m) return null;
  return summariseAttempt(m, {
    attemptId: pair.link?.roomId ?? pair.room?.roomId ?? 'current',
    mode: pair.link ? 'realtime' : 'local',
    learnerPlayer: pair.link?.me ?? 'p1',
    startedAt: pair.room?.createdAt ?? null,
    status: m.completedAt ? 'completed' : 'in-progress',
    endedAt: m.completedAt,
  });
}

/**
 * Before the current mission is replaced (a deliberate replay, or leaving a two-phone room for one phone):
 * keep its summary. An unfinished attempt is kept as 'abandoned'; an attempt with no activity at all has no
 * evidence and is not kept.
 */
export function archiveCurrent(log: MissionLog, pair: PairLike, now: Date): MissionLog {
  const a = currentAttemptOf(pair);
  if (!a) return log;
  const touched = pair.mission!.rounds.some((r) => r.turns.some((t) => t.attempts.length > 0 || t.revealed || t.hintLevel > 0));
  if (a.status !== 'completed' && !touched) return log;
  return archiveAttempt(log, a.status === 'completed' ? { ...a, status: 'completed' } : { ...a, status: 'abandoned', endedAt: now.toISOString() });
}
