/**
 * Spaced review (spec §10.2): immediate review after Notice, a short review
 * near the end of the lesson, then next-day, three-day and seven-day reviews.
 *
 * - "Immediate" is Stage 3 Retrieve. When Retrieve completes, every word waits
 *   for the end-of-lesson review.
 * - The end-of-lesson review becomes due when the Lunch Mission (Interact) is
 *   complete, i.e. near the end of the lesson.
 * - After a review, a word answered right on its first attempt moves to the next
 *   step: +1 day, then +2 days (day 3), then +4 days (day 7) after the previous
 *   review. A word answered wrong stays on its step and comes back tomorrow.
 *
 * Days are local calendar days ("YYYY-MM-DD"), so "next day" means tomorrow on
 * the learner's device, not 24 hours later. Pure: the clock is passed in.
 */
import { WORD_IDS, type WordId } from '../../missions/map01-canteen/content';

export const REVIEW_STEPS = ['immediate', 'lesson-end', 'day-1', 'day-3', 'day-7'] as const;
export type ReviewStep = (typeof REVIEW_STEPS)[number];
/** Days after the previous review at which each step becomes due. */
export const STEP_GAP_DAYS: Record<ReviewStep, number> = { immediate: 0, 'lesson-end': 0, 'day-1': 1, 'day-3': 2, 'day-7': 4 };
/** A step that counts as "after a delay" for the retainedAfterDelay dimension. */
export const DELAYED_STEPS: readonly ReviewStep[] = ['day-1', 'day-3', 'day-7'];

export interface ReviewWord {
  wordId: WordId;
  /** The next review to do; null = all five done. */
  step: ReviewStep | null;
  /** Local day it is due, or null while waiting for the end of the lesson. */
  dueOn: string | null;
  lastReviewedAt: string | null;
  /**
   * `correct` = right on the first attempt with no help. For the immediate
   * review (Stage 3 Retrieve) it is the word's first retrieval attempt; null
   * = unknown (saved by an older build, which wrote "true" for every word).
   */
  reviews: { step: ReviewStep; at: string; correct: boolean | null }[];
}
export type ReviewWords = Partial<Record<WordId, ReviewWord>>;

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return dayKey(new Date(y, m - 1, d + n));
}
export const isDue = (w: ReviewWord | undefined, today: string) => !!w && w.step !== null && w.dueOn !== null && w.dueOn <= today;

const nextStep = (s: ReviewStep): ReviewStep | null => REVIEW_STEPS[REVIEW_STEPS.indexOf(s) + 1] ?? null;

/**
 * Retrieve (the immediate review) is done: every word waits for the
 * end-of-lesson review. `firstUnaided` = each word's real first retrieval
 * result (right, no help); a word without one is recorded as unknown (null).
 */
export function afterImmediate(words: ReviewWords, at: string, firstUnaided: Partial<Record<WordId, boolean | null>> = {}): ReviewWords {
  const out = { ...words };
  for (const id of WORD_IDS) {
    if (out[id]) continue;
    out[id] = { wordId: id, step: 'lesson-end', dueOn: null, lastReviewedAt: at, reviews: [{ step: 'immediate', at, correct: firstUnaided[id] ?? null }] };
  }
  return out;
}

/** The lesson's mission is done: the end-of-lesson review is due today. Returns the words that were scheduled. */
export function openLessonEnd(words: ReviewWords, now: Date): { words: ReviewWords; scheduled: WordId[] } {
  const today = dayKey(now);
  const out = { ...words };
  const scheduled: WordId[] = [];
  for (const id of WORD_IDS) {
    const w = out[id];
    if (w?.step === 'lesson-end' && w.dueOn === null) {
      out[id] = { ...w, dueOn: today };
      scheduled.push(id);
    }
  }
  return { words: out, scheduled };
}

export const dueWords = (words: ReviewWords, now: Date): WordId[] => WORD_IDS.filter((id) => isDue(words[id], dayKey(now)));

/**
 * Record a review of one word. `correct` is the first attempt in this review.
 * Returns the new record and whether this was a retention success after a delay.
 */
export function recordReview(w: ReviewWord, correct: boolean, now: Date): { word: ReviewWord; retained: boolean } {
  if (w.step === null || w.dueOn === null) return { word: w, retained: false };
  const at = now.toISOString();
  const today = dayKey(now);
  const reviews = [...w.reviews, { step: w.step, at, correct }];
  if (!correct) return { word: { ...w, reviews, lastReviewedAt: at, dueOn: addDays(today, 1) }, retained: false };
  const step = nextStep(w.step);
  return {
    word: { ...w, reviews, lastReviewedAt: at, step, dueOn: step ? addDays(today, STEP_GAP_DAYS[step]) : null },
    retained: DELAYED_STEPS.includes(w.step),
  };
}

export interface QueueRow {
  wordId: WordId;
  step: ReviewStep | null;
  dueOn: string | null;
  due: boolean;
  lastReviewedAt: string | null;
}
/** The in-app review queue (no push notifications): due words first, then by date. */
export function queue(words: ReviewWords, now: Date): QueueRow[] {
  const today = dayKey(now);
  return WORD_IDS.filter((id) => words[id])
    .map((id) => {
      const w = words[id]!;
      return { wordId: id, step: w.step, dueOn: w.dueOn, due: isDue(w, today), lastReviewedAt: w.lastReviewedAt };
    })
    .sort((a, b) => Number(b.due) - Number(a.due) || (a.dueOn ?? '9999').localeCompare(b.dueOn ?? '9999'));
}

/** The next day with something due (for "Next review: …"), or null. */
export function nextDueDay(words: ReviewWords): string | null {
  const days = WORD_IDS.map((id) => words[id]).filter((w) => w?.step && w.dueOn).map((w) => w!.dueOn!);
  return days.length ? days.sort()[0]! : null;
}
