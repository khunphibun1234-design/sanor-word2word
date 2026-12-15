/**
 * Stage 1 Encounter rules (spec §3.4).
 *
 * A clue counts as *explored* only when the learner opened it and answered the
 * meaning prediction (a guess or "not sure"). Opening alone is not enough, and
 * nothing here gives vocabulary credit: predictions are prior knowledge, not
 * mastery. Completion = three explored clues + the mission story acknowledged.
 */
import { WORD_IDS, type WordId } from '../../missions/map01-canteen/content';

export const REQUIRED_CLUES = 3;

export type Prediction = WordId | 'unsure';

export interface ClueRecord {
  viewedAt: string;
  prediction: Prediction | null;
  predictedAt: string | null;
}
export type EncounterState = { clues: Partial<Record<WordId, ClueRecord>> };

export const initialEncounter = (): EncounterState => ({ clues: {} });

export type EncounterError = { code: 'CLUE_NOT_VIEWED'; wordId: WordId } | { code: 'ALREADY_PREDICTED'; wordId: WordId };

export function viewClue(s: EncounterState, wordId: WordId, at: string): EncounterState {
  if (s.clues[wordId]) return s;
  return { clues: { ...s.clues, [wordId]: { viewedAt: at, prediction: null, predictedAt: null } } };
}

/** The first prediction is kept as evidence of prior knowledge; it cannot be changed later. */
export function predict(s: EncounterState, wordId: WordId, prediction: Prediction, at: string): { ok: true; state: EncounterState } | { ok: false; error: EncounterError } {
  const c = s.clues[wordId];
  if (!c) return { ok: false, error: { code: 'CLUE_NOT_VIEWED', wordId } };
  if (c.prediction !== null) return { ok: false, error: { code: 'ALREADY_PREDICTED', wordId } };
  return { ok: true, state: { clues: { ...s.clues, [wordId]: { ...c, prediction, predictedAt: at } } } };
}

export const exploredCount = (s: EncounterState) => Object.values(s.clues).filter((c) => c?.prediction != null).length;

export const encounterReady = (s: EncounterState, storyAcknowledged: boolean) => storyAcknowledged && exploredCount(s) >= REQUIRED_CLUES;

/**
 * Three meaning options for a word: the correct one and two others, in an
 * order that does not always put the answer first. Deterministic (no
 * randomness) so the same learner sees the same card after a reload.
 */
export function predictionOptions(wordId: WordId): [WordId, WordId, WordId] {
  const i = WORD_IDS.indexOf(wordId);
  const n = WORD_IDS.length;
  const a = WORD_IDS[(i + 3) % n]!;
  const b = WORD_IDS[(i + 7) % n]!;
  const options: [WordId, WordId, WordId] = [wordId, a, b];
  const shift = i % 3;
  return [options[shift]!, options[(shift + 1) % 3]!, options[(shift + 2) % 3]!];
}
