/**
 * WORD–LINK–LIFE progression state machine (spec §3.4, §15.4).
 *
 * Pure TypeScript: no React, no storage. Every transition returns a Result so
 * invalid transitions are rejected explicitly (and tested), never silently.
 *
 * Phase 02 scope: the machine, its locks and its guards. The *completion
 * predicates* for each stage (e.g. "three clues viewed") are supplied by later
 * phases through `completeStage(..., evidence)`; this module only enforces order.
 */

export const STAGES = [
  'encounter',
  'notice',
  'retrieve',
  'build',
  'personalise',
  'interact',
  'transfer',
] as const;
export type StageId = (typeof STAGES)[number];

export type SanorPhase = 'Stimulate' | 'Access' | 'Navigate' | 'Output' | 'Reflect';

export interface StageMeta {
  id: StageId;
  number: number;
  label: string;
  /** SANOR MODEL phase this stage sits inside (spec §3.3). */
  sanor: SanorPhase;
  objective: string;
}

export const STAGE_META: Record<StageId, StageMeta> = {
  encounter: { id: 'encounter', number: 1, label: 'Encounter', sanor: 'Stimulate', objective: 'Explore the canteen and find three clues.' },
  notice: { id: 'notice', number: 2, label: 'Notice', sanor: 'Access', objective: 'Open, read and listen to all ten word cards.' },
  retrieve: { id: 'retrieve', number: 3, label: 'Retrieve', sanor: 'Navigate', objective: 'Remember the words without looking.' },
  build: { id: 'build', number: 4, label: 'Build', sanor: 'Navigate', objective: 'Build three useful sentences.' },
  personalise: { id: 'personalise', number: 5, label: 'Personalise', sanor: 'Navigate', objective: 'Make your own mission card.' },
  interact: { id: 'interact', number: 6, label: 'Interact', sanor: 'Output', objective: 'Complete the Lunch Mission with a partner, then swap roles.' },
  transfer: { id: 'transfer', number: 7, label: 'Transfer', sanor: 'Reflect', objective: 'Use the language in a new situation and reflect.' },
};

export type StageStatus = 'locked' | 'available' | 'completed';

export interface CycleState {
  /** Stage the learner is currently working in. */
  current: StageId;
  completed: Partial<Record<StageId, string>>; // stageId -> ISO timestamp
  mapCompleted: boolean;
}

export type CycleError =
  | { code: 'STAGE_LOCKED'; stage: StageId }
  | { code: 'OUT_OF_ORDER'; stage: StageId; expected: StageId }
  | { code: 'ALREADY_COMPLETED'; stage: StageId }
  | { code: 'MISSING_EVIDENCE'; stage: StageId }
  | { code: 'UNKNOWN_STAGE'; value: string };

export type Result<T> = { ok: true; state: T } | { ok: false; error: CycleError };

export const initialCycle = (): CycleState => ({ current: 'encounter', completed: {}, mapCompleted: false });

export const isStageId = (v: unknown): v is StageId => typeof v === 'string' && (STAGES as readonly string[]).includes(v);

export const stageIndex = (s: StageId): number => STAGES.indexOf(s);

/** The first stage that has not been completed (or null when all are). */
export function frontier(state: CycleState): StageId | null {
  return STAGES.find((s) => !state.completed[s]) ?? null;
}

export function stageStatus(state: CycleState, stage: StageId): StageStatus {
  if (state.completed[stage]) return 'completed';
  return stage === frontier(state) ? 'available' : 'locked';
}

export function canEnter(state: CycleState, stage: StageId): boolean {
  return stageStatus(state, stage) !== 'locked';
}

/** Move the learner's focus to a stage. Only completed stages (review) or the frontier are allowed. */
export function enterStage(state: CycleState, stage: unknown): Result<CycleState> {
  if (!isStageId(stage)) return { ok: false, error: { code: 'UNKNOWN_STAGE', value: String(stage) } };
  if (!canEnter(state, stage)) return { ok: false, error: { code: 'STAGE_LOCKED', stage } };
  return { ok: true, state: { ...state, current: stage } };
}

/**
 * Mark a stage complete. Must be the frontier stage and must carry an evidence
 * reference (the id of the evidence event that satisfied the stage's rule),
 * so a stage can never be completed without a recorded reason.
 */
export function completeStage(state: CycleState, stage: StageId, evidenceRef: string, at: string): Result<CycleState> {
  if (state.completed[stage]) return { ok: false, error: { code: 'ALREADY_COMPLETED', stage } };
  const expected = frontier(state);
  if (expected === null) return { ok: false, error: { code: 'ALREADY_COMPLETED', stage } };
  if (stage !== expected) return { ok: false, error: { code: 'OUT_OF_ORDER', stage, expected } };
  if (!evidenceRef.trim()) return { ok: false, error: { code: 'MISSING_EVIDENCE', stage } };
  const completed = { ...state.completed, [stage]: at };
  const next = frontier({ ...state, completed });
  return {
    ok: true,
    state: {
      current: next ?? stage,
      completed,
      // Map completion requires Transfer (which includes the reflection) (spec §11).
      mapCompleted: next === null,
    },
  };
}
