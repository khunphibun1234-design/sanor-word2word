/**
 * Screen state machine (spec §6.1, §15.4).
 *
 * The app has no URL router. Screens change only through `navigate`, which
 * checks the WORD–LINK–LIFE locks. A typed URL can never unlock a later stage:
 * `screenFromHash` honours exactly one stage-free entry point (the teacher
 * dashboard) and rejects everything else.
 */
import { canEnter, type CycleState, type StageId } from '../learning/cycle/wordLinkLife';

export const SCREENS = [
  'splash',
  'welcome',
  'briefing',
  'explore',
  'wordCard',
  'retrieval',
  'sentenceBuilder',
  'missionCard',
  'pairRoom',
  'roleCard',
  'interaction',
  'roleSwap',
  'transferChallenge',
  'summary',
  'review',
  'speaking',
  'report',
  'teacher',
] as const;
export type ScreenId = (typeof SCREENS)[number];

type Gate =
  | { kind: 'none' }
  | { kind: 'learner' }
  | { kind: 'stage'; stage: StageId }
  /** Opens once a stage is COMPLETE (not just reachable). */
  | { kind: 'completed'; stage: StageId }
  | { kind: 'mapCompleted' };

export interface ScreenMeta {
  id: ScreenId;
  title: string;
  gate: Gate;
  /** Phase in which the screen's real content is built (for honest placeholders). */
  builtInPhase: number;
}

export const SCREEN_META: Record<ScreenId, ScreenMeta> = {
  splash: { id: 'splash', title: 'Welcome', gate: { kind: 'none' }, builtInPhase: 2 },
  welcome: { id: 'welcome', title: 'Your learner profile', gate: { kind: 'none' }, builtInPhase: 2 },
  briefing: { id: 'briefing', title: 'Mission briefing', gate: { kind: 'learner' }, builtInPhase: 2 },
  explore: { id: 'explore', title: 'School Canteen', gate: { kind: 'learner' }, builtInPhase: 3 },
  wordCard: { id: 'wordCard', title: 'Word cards', gate: { kind: 'stage', stage: 'notice' }, builtInPhase: 4 },
  retrieval: { id: 'retrieval', title: 'Retrieval practice', gate: { kind: 'stage', stage: 'retrieve' }, builtInPhase: 5 },
  sentenceBuilder: { id: 'sentenceBuilder', title: 'Sentence Builder', gate: { kind: 'stage', stage: 'build' }, builtInPhase: 5 },
  missionCard: { id: 'missionCard', title: 'Personal Mission Card', gate: { kind: 'stage', stage: 'personalise' }, builtInPhase: 6 },
  pairRoom: { id: 'pairRoom', title: 'Pair Room', gate: { kind: 'stage', stage: 'interact' }, builtInPhase: 6 },
  roleCard: { id: 'roleCard', title: 'Private Role Card', gate: { kind: 'stage', stage: 'interact' }, builtInPhase: 6 },
  interaction: { id: 'interaction', title: 'Lunch Mission', gate: { kind: 'stage', stage: 'interact' }, builtInPhase: 6 },
  roleSwap: { id: 'roleSwap', title: 'Swap roles', gate: { kind: 'stage', stage: 'interact' }, builtInPhase: 6 },
  transferChallenge: { id: 'transferChallenge', title: 'Transfer Challenge', gate: { kind: 'stage', stage: 'transfer' }, builtInPhase: 7 },
  summary: { id: 'summary', title: 'Learning Summary', gate: { kind: 'mapCompleted' }, builtInPhase: 7 },
  /** Spaced-review queue (spec §10.2: in-app queue with last/next review dates). Not one of the §6.1 screens. */
  review: { id: 'review', title: 'Word review', gate: { kind: 'learner' }, builtInPhase: 7 },
  /** Speaking evidence (spec §9.2): about the Lunch Mission, so it opens when Interact is complete. */
  speaking: { id: 'speaking', title: 'Speaking evidence', gate: { kind: 'completed', stage: 'interact' }, builtInPhase: 8 },
  report: { id: 'report', title: 'Learning Report', gate: { kind: 'learner' }, builtInPhase: 8 },
  teacher: { id: 'teacher', title: 'Teacher Dashboard', gate: { kind: 'none' }, builtInPhase: 8 },
};

/** Primary screen for each stage (what the stage rail opens). */
export const STAGE_SCREEN: Record<StageId, ScreenId> = {
  encounter: 'explore',
  notice: 'wordCard',
  retrieve: 'retrieval',
  build: 'sentenceBuilder',
  personalise: 'missionCard',
  interact: 'pairRoom',
  transfer: 'transferChallenge',
};

export interface NavContext {
  hasLearner: boolean;
  cycle: CycleState;
}

export type NavError =
  | { code: 'UNKNOWN_SCREEN'; value: string }
  | { code: 'NEEDS_LEARNER'; screen: ScreenId }
  | { code: 'STAGE_LOCKED'; screen: ScreenId; stage: StageId }
  | { code: 'MAP_NOT_COMPLETED'; screen: ScreenId }
  | { code: 'STAGE_NOT_DONE'; screen: ScreenId; stage: StageId };

export type NavResult = { ok: true; screen: ScreenId } | { ok: false; error: NavError };

export const isScreenId = (v: unknown): v is ScreenId => typeof v === 'string' && (SCREENS as readonly string[]).includes(v);

export function navigate(ctx: NavContext, target: unknown): NavResult {
  if (!isScreenId(target)) return { ok: false, error: { code: 'UNKNOWN_SCREEN', value: String(target) } };
  const { gate } = SCREEN_META[target];
  switch (gate.kind) {
    case 'none':
      return { ok: true, screen: target };
    case 'learner':
      return ctx.hasLearner ? { ok: true, screen: target } : { ok: false, error: { code: 'NEEDS_LEARNER', screen: target } };
    case 'stage':
      if (!ctx.hasLearner) return { ok: false, error: { code: 'NEEDS_LEARNER', screen: target } };
      return canEnter(ctx.cycle, gate.stage)
        ? { ok: true, screen: target }
        : { ok: false, error: { code: 'STAGE_LOCKED', screen: target, stage: gate.stage } };
    case 'completed':
      if (!ctx.hasLearner) return { ok: false, error: { code: 'NEEDS_LEARNER', screen: target } };
      return ctx.cycle.completed[gate.stage] ? { ok: true, screen: target } : { ok: false, error: { code: 'STAGE_NOT_DONE', screen: target, stage: gate.stage } };
    case 'mapCompleted':
      if (!ctx.hasLearner) return { ok: false, error: { code: 'NEEDS_LEARNER', screen: target } };
      return ctx.cycle.mapCompleted ? { ok: true, screen: target } : { ok: false, error: { code: 'MAP_NOT_COMPLETED', screen: target } };
  }
}

/**
 * The only URL entry point is `#teacher`. Any other hash (for example
 * `#transferChallenge` or `#/stage/transfer`) is reported as rejected so the
 * UI can say "That part is locked" instead of silently opening it.
 */
export function screenFromHash(hash: string): { screen: 'teacher' } | { rejected: string } | null {
  const value = hash.replace(/^#\/?/, '').trim();
  if (!value) return null;
  if (value === 'teacher') return { screen: 'teacher' };
  return { rejected: value };
}
