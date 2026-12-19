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
 * Add or replace (same attempt id: never a duplicate), oldest first. At most MAX_HISTORY are kept:
 * the very first attempt is always kept, then the newest ones.
 */
export function withAttempt<T extends MissionAttemptSummary>(history: readonly T[], s: T): T[] {
  const i = history.findIndex((h) => h.attemptId === s.attemptId);
  const all = i >= 0 ? history.map((h, k) => (k === i ? s : h)) : [...history, s];
  return all.length <= MAX_HISTORY ? all : [all[0]!, ...all.slice(-(MAX_HISTORY - 1))];
}

export interface MissionHistoryView {
  attempts: MissionAttemptSummary[];
  firstAttemptId: string | null;
  latestStartedAttemptId: string | null;
  latestCompletedAttemptId: string | null;
  /** Best for ONE defined metric: learner turns understood first time without a hint. Never merged across attempts. */
  best: { metric: 'learnerTurnsUnaided'; attemptId: string; value: number } | null;
}

/** First = oldest kept; latest started = the newest (may be in progress); latest completed = newest completed. */
export function historyView(archived: readonly MissionAttemptSummary[], current: MissionAttemptSummary | null): MissionHistoryView {
  const attempts: MissionAttemptSummary[] = current ? withAttempt<MissionAttemptSummary>(archived, current) : [...archived];
  const completed = attempts.filter((a) => a.status === 'completed');
  let best: MissionHistoryView['best'] = null;
  for (const a of completed) if (!best || a.learnerTurnsUnaided > best.value) best = { metric: 'learnerTurnsUnaided', attemptId: a.attemptId, value: a.learnerTurnsUnaided };
  return {
    attempts,
    firstAttemptId: attempts[0]?.attemptId ?? null,
    latestStartedAttemptId: attempts.at(-1)?.attemptId ?? null,
    latestCompletedAttemptId: completed.at(-1)?.attemptId ?? null,
    best,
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
export function archiveCurrent(history: readonly ArchivedAttempt[], pair: PairLike, now: Date): ArchivedAttempt[] {
  const a = currentAttemptOf(pair);
  if (!a) return [...history];
  const touched = pair.mission!.rounds.some((r) => r.turns.some((t) => t.attempts.length > 0 || t.revealed || t.hintLevel > 0));
  if (a.status !== 'completed' && !touched) return [...history];
  return withAttempt<ArchivedAttempt>(history, a.status === 'completed' ? { ...a, status: 'completed' } : { ...a, status: 'abandoned', endedAt: now.toISOString() });
}
