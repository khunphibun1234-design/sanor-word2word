/**
 * Stage 2 Notice: vocabulary exposure (spec §3.4, §10.3, §13 VocabularyProgress).
 *
 * "Exposure" = the card was opened (meaning shown) AND either the audio was
 * played or the example stayed on screen for EXAMPLE_DWELL_MS. Nothing is
 * created on page load: a progress record exists only after the learner opens
 * the card. Exposure is not mastery; the mastery dimensions (retrieval,
 * sentence use, interaction, transfer, retention) stay untouched here.
 */
import { WORD_IDS, type WordId } from '../../missions/map01-canteen/content';

/** Accepted at Gate 01 (implementation defaults). */
export const EXAMPLE_DWELL_MS = 5000;

export interface VocabularyProgress {
  learnerId: string;
  wordId: WordId;
  meaningViewed: boolean;
  cardOpenedCount: number;
  audioPlayedCount: number;
  exampleViewed: boolean;
  exposedAt: string | null;
  firstRetrievalCorrect: boolean | null;
  latestRetrievalCorrect: boolean | null;
  retrievalAttempts: number;
  sentenceUseCount: number;
  interactionUseObserved: boolean;
  transferUseObserved: boolean;
  lastReviewedAt: string | null;
  nextReviewAt: string | null;
  /** Spec §10.3 dimensions, tracked separately. One correct tap never means "mastered". */
  meaningRecognised: boolean;
  audioRecognised: boolean;
  formRetrieved: boolean;
  retainedAfterDelay: boolean;
}
export type VocabularyState = Partial<Record<WordId, VocabularyProgress>>;

export const newProgress = (learnerId: string, wordId: WordId): VocabularyProgress => ({
  learnerId,
  wordId,
  meaningViewed: false,
  cardOpenedCount: 0,
  audioPlayedCount: 0,
  exampleViewed: false,
  exposedAt: null,
  firstRetrievalCorrect: null,
  latestRetrievalCorrect: null,
  retrievalAttempts: 0,
  sentenceUseCount: 0,
  interactionUseObserved: false,
  transferUseObserved: false,
  lastReviewedAt: null,
  nextReviewAt: null,
  meaningRecognised: false,
  audioRecognised: false,
  formRetrieved: false,
  retainedAfterDelay: false,
});

export const isExposed = (p: VocabularyProgress | undefined): boolean => !!p && p.meaningViewed && (p.audioPlayedCount > 0 || p.exampleViewed);

const withExposure = (p: VocabularyProgress, at: string): VocabularyProgress => (p.exposedAt === null && isExposed(p) ? { ...p, exposedAt: at } : p);

export function openCard(v: VocabularyState, learnerId: string, wordId: WordId): VocabularyState {
  const p = v[wordId] ?? newProgress(learnerId, wordId);
  return { ...v, [wordId]: { ...p, meaningViewed: true, cardOpenedCount: p.cardOpenedCount + 1 } };
}

export type ExposureError = { code: 'CARD_NOT_OPENED'; wordId: WordId };
type R = { ok: true; state: VocabularyState } | { ok: false; error: ExposureError };

export function recordAudio(v: VocabularyState, wordId: WordId, at: string): R {
  const p = v[wordId];
  if (!p?.meaningViewed) return { ok: false, error: { code: 'CARD_NOT_OPENED', wordId } };
  return { ok: true, state: { ...v, [wordId]: withExposure({ ...p, audioPlayedCount: p.audioPlayedCount + 1 }, at) } };
}

/** `dwellMs` = how long the example has been visible while the card was open and the page visible. */
export function recordExampleDwell(v: VocabularyState, wordId: WordId, dwellMs: number, at: string): R {
  const p = v[wordId];
  if (!p?.meaningViewed) return { ok: false, error: { code: 'CARD_NOT_OPENED', wordId } };
  if (dwellMs < EXAMPLE_DWELL_MS || p.exampleViewed) return { ok: true, state: v };
  return { ok: true, state: { ...v, [wordId]: withExposure({ ...p, exampleViewed: true }, at) } };
}

export const exposedCount = (v: VocabularyState) => WORD_IDS.filter((id) => isExposed(v[id])).length;
export const noticeReady = (v: VocabularyState) => exposedCount(v) === WORD_IDS.length;

export type MasteryDimension = 'meaningRecognised' | 'audioRecognised' | 'formRetrieved';

/**
 * Retrieval evidence for one word (Stage 3). The first attempt on the word's
 * first retrieval item is kept as `firstRetrievalCorrect`; every attempt
 * updates `latestRetrievalCorrect`. A dimension is set only by an unaided
 * first-attempt success (no hint, no retry, no model).
 */
export function recordRetrieval(
  v: VocabularyState,
  learnerId: string,
  wordId: WordId,
  a: { correct: boolean; at: string; unaidedFirst: boolean; dimension: MasteryDimension | null },
): VocabularyState {
  const p = v[wordId] ?? newProgress(learnerId, wordId);
  return {
    ...v,
    [wordId]: {
      ...p,
      firstRetrievalCorrect: p.firstRetrievalCorrect ?? a.correct,
      latestRetrievalCorrect: a.correct,
      retrievalAttempts: p.retrievalAttempts + 1,
      lastReviewedAt: a.at,
      ...(a.unaidedFirst && a.dimension ? { [a.dimension]: true } : {}),
    },
  };
}

/** A sentence the learner built correctly that uses these words (Stage 4). */
export function recordSentenceUse(v: VocabularyState, learnerId: string, wordIds: readonly WordId[]): VocabularyState {
  const out = { ...v };
  for (const id of wordIds) {
    const p = out[id] ?? newProgress(learnerId, id);
    out[id] = { ...p, sentenceUseCount: p.sentenceUseCount + 1 };
  }
  return out;
}

/** Words used in a confirmed Lunch Mission turn (spec §10.3 "used in paired interaction"). */
export function recordInteractionUse(v: VocabularyState, learnerId: string, wordIds: readonly WordId[]): VocabularyState {
  const out = { ...v };
  for (const id of wordIds) {
    const p = out[id] ?? newProgress(learnerId, id);
    if (!p.interactionUseObserved) out[id] = { ...p, interactionUseObserved: true };
  }
  return out;
}

/** Words the learner used in the Transfer conversation (spec §10.3 "used in transfer"). */
export function recordTransferUse(v: VocabularyState, learnerId: string, wordIds: readonly WordId[]): VocabularyState {
  const out = { ...v };
  for (const id of wordIds) {
    const p = out[id] ?? newProgress(learnerId, id);
    if (!p.transferUseObserved) out[id] = { ...p, transferUseObserved: true };
  }
  return out;
}

/** A spaced review a day or more after the lesson, right on the first attempt (spec §10.3 "retained after delay"). */
export function recordRetention(v: VocabularyState, learnerId: string, wordId: WordId, at: string, retained: boolean): VocabularyState {
  const p = v[wordId] ?? newProgress(learnerId, wordId);
  return { ...v, [wordId]: { ...p, lastReviewedAt: at, ...(retained ? { retainedAfterDelay: true } : {}) } };
}

/** The seven §10.3 dimensions for one word, never collapsed into a single "mastered" flag. */
export const DIMENSIONS = ['meaningRecognised', 'audioRecognised', 'formRetrieved', 'usedInSentence', 'usedInInteraction', 'usedInTransfer', 'retainedAfterDelay'] as const;
export type Dimension = (typeof DIMENSIONS)[number];
export function dimensionsOf(p: VocabularyProgress | undefined): Record<Dimension, boolean> {
  return {
    meaningRecognised: !!p?.meaningRecognised,
    audioRecognised: !!p?.audioRecognised,
    formRetrieved: !!p?.formRetrieved,
    usedInSentence: (p?.sentenceUseCount ?? 0) > 0,
    usedInInteraction: !!p?.interactionUseObserved,
    usedInTransfer: !!p?.transferUseObserved,
    retainedAfterDelay: !!p?.retainedAfterDelay,
  };
}
