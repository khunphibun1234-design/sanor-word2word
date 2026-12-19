import { describe, expect, it } from 'vitest';
import { WORD_IDS } from '../../src/missions/map01-canteen/content';
import * as S from '../../src/learning/review/scheduler';
import * as R from '../../src/learning/retrieval/retrieval';

const day = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h);

describe('spaced review scheduler (spec §10.2)', () => {
  it('local day keys and adding days across month and year ends', () => {
    expect(S.dayKey(day(2026, 12, 15))).toBe('2026-12-15');
    expect(S.addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(S.addDays('2027-02-27', 2)).toBe('2027-03-01');
  });

  it('Retrieve (immediate) puts every word on the end-of-lesson step, not yet due', () => {
    const w = S.afterImmediate({}, day(2026, 12, 15).toISOString());
    expect(Object.keys(w)).toHaveLength(10);
    // STEP 01 (D8): without Retrieve results the immediate outcome is unknown (null), never a fabricated true.
    for (const id of WORD_IDS) expect(w[id]).toMatchObject({ step: 'lesson-end', dueOn: null, reviews: [{ step: 'immediate', correct: null }] });
    expect(S.dueWords(w, day(2026, 12, 15))).toEqual([]);
    expect(S.queue(w, day(2026, 12, 15)).every((r) => !r.due)).toBe(true);
  });

  it('the immediate review records each word’s real unaided first Retrieve answer', () => {
    const w = S.afterImmediate({}, day(2026, 12, 15).toISOString(), { W01: true, W02: false });
    expect(w.W01!.reviews).toEqual([{ step: 'immediate', at: expect.any(String), correct: true }]);
    expect(w.W02!.reviews[0]!.correct).toBe(false);
    expect(w.W03!.reviews[0]!.correct).toBeNull();
  });

  it('the end of the lesson makes the review due today, once', () => {
    const w = S.afterImmediate({}, day(2026, 12, 15).toISOString());
    const a = S.openLessonEnd(w, day(2026, 12, 15, 11));
    expect(a.scheduled).toHaveLength(10);
    expect(S.dueWords(a.words, day(2026, 12, 15, 11))).toEqual([...WORD_IDS]);
    expect(S.openLessonEnd(a.words, day(2026, 12, 15, 12)).scheduled).toEqual([]);
  });

  it('right answers move through next-day, three-day and seven-day reviews', () => {
    let w = S.openLessonEnd(S.afterImmediate({}, day(2026, 12, 15).toISOString()), day(2026, 12, 15)).words.W01!;
    let r = S.recordReview(w, true, day(2026, 12, 15, 12));
    expect(r.word).toMatchObject({ step: 'day-1', dueOn: '2026-12-16' });
    expect(r.retained).toBe(false); // same day: not a delayed review

    w = r.word;
    expect(S.isDue(w, '2026-12-15')).toBe(false);
    expect(S.isDue(w, '2026-12-16')).toBe(true);
    r = S.recordReview(w, true, day(2026, 12, 16));
    expect(r.word).toMatchObject({ step: 'day-3', dueOn: '2026-12-18' });
    expect(r.retained).toBe(true);

    r = S.recordReview(r.word, true, day(2026, 12, 18));
    expect(r.word).toMatchObject({ step: 'day-7', dueOn: '2026-12-22' });
    r = S.recordReview(r.word, true, day(2026, 12, 22));
    expect(r.word).toMatchObject({ step: null, dueOn: null });
    expect(r.word.reviews.map((x) => x.step)).toEqual(['immediate', 'lesson-end', 'day-1', 'day-3', 'day-7']);
    // Finished: nothing more to record.
    expect(S.recordReview(r.word, true, day(2026, 12, 30)).word).toBe(r.word);
  });

  it('a wrong answer keeps the step and brings the word back tomorrow', () => {
    const w = S.openLessonEnd(S.afterImmediate({}, day(2026, 12, 15).toISOString()), day(2026, 12, 15)).words.W06!;
    const r1 = S.recordReview(w, true, day(2026, 12, 15));
    const r2 = S.recordReview(r1.word, false, day(2026, 12, 17)); // came back a day late, then got it wrong
    expect(r2.word).toMatchObject({ step: 'day-1', dueOn: '2026-12-18' });
    expect(r2.retained).toBe(false);
  });

  it('a late learner is still due (no review is lost)', () => {
    const w = S.recordReview(S.openLessonEnd(S.afterImmediate({}, day(2026, 12, 15).toISOString()), day(2026, 12, 15)).words.W02!, true, day(2026, 12, 15)).word;
    expect(S.isDue(w, '2027-01-10')).toBe(true);
  });

  it('queue lists due words first, then by date; nextDueDay', () => {
    const base = S.openLessonEnd(S.afterImmediate({}, day(2026, 12, 15).toISOString()), day(2026, 12, 15)).words;
    const words = { ...base, W01: S.recordReview(base.W01!, true, day(2026, 12, 15)).word };
    const q = S.queue(words, day(2026, 12, 15));
    expect(q).toHaveLength(10);
    expect(q.at(-1)).toMatchObject({ wordId: 'W01', due: false, dueOn: '2026-12-16' });
    expect(q.slice(0, 9).every((r) => r.due)).toBe(true);
    expect(S.nextDueDay(words)).toBe('2026-12-15');
    expect(S.nextDueDay({})).toBeNull();
  });
});

describe('review set', () => {
  it('one item per due word, shuffled, with productive recall and listening in the mix', () => {
    const due = [...WORD_IDS];
    const st = R.createReviewSet('learner-1', due, 1);
    expect(st.items.map((i) => i.wordId).sort()).toEqual(due);
    expect(st.items.every((i) => i.id.startsWith('V1-'))).toBe(true);
    const types = new Set(st.items.map((i) => i.type));
    expect(types.has('typed-recall')).toBe(true);
    expect(types.has('audio-to-word')).toBe(true);
    expect(st.items.map((i) => i.wordId)).not.toEqual(due);
    // Each item can be presented without its answer.
    for (const it of st.items) expect(JSON.stringify(R.presentItem(it))).not.toContain('"answer"');
  });

  it('a different round gives a different order', () => {
    const a = R.createReviewSet('learner-1', [...WORD_IDS], 1).items.map((i) => i.wordId).join();
    const b = R.createReviewSet('learner-1', [...WORD_IDS], 2).items.map((i) => i.wordId).join();
    expect(a).not.toBe(b);
  });
});
