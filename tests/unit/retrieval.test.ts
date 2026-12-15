import { describe, expect, it } from 'vitest';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import * as R from '../../src/learning/retrieval/retrieval';

const T = '2026-12-15T03:00:00.000Z';
const wrongFor = (item: R.RetrievalItem) => (item.type === 'typed-recall' ? 'zzz' : item.options.find((o) => o !== item.wordId)!);
const rightFor = (item: R.RetrievalItem) => (item.type === 'typed-recall' ? word(item.wordId).en : item.wordId);

describe('Retrieval set (spec §10.1, Gate 01: 10 + 5 revisits)', () => {
  const s = R.createRetrieveSet('session-a');

  it('has 15 items: every word once, then 5 delayed revisits of earlier words with a different type', () => {
    expect(s.items).toHaveLength(R.SET_SIZE);
    const primary = s.items.slice(0, 10);
    expect(primary.map((i) => i.wordId).sort()).toEqual([...WORD_IDS]);
    expect(primary.every((i) => !i.revisit)).toBe(true);
    const revisits = s.items.slice(10);
    expect(revisits.every((i) => i.revisit)).toBe(true);
    expect(new Set(revisits.map((i) => i.wordId)).size).toBe(R.REVISITS);
    for (const r of revisits) {
      const first = primary.find((p) => p.wordId === r.wordId)!;
      expect(r.type).not.toBe(first.type);
      expect(primary.indexOf(first)).toBeLessThan(7);
    }
  });

  it('mixes six item types including productive (typed) recall, audio and cloze', () => {
    const types = s.items.slice(0, 10).map((i) => i.type);
    for (const t of R.RETRIEVAL_TYPES) expect(types).toContain(t);
    expect(types.filter((t) => t === 'typed-recall')).toHaveLength(2);
  });

  it('never uses the taught order, is stable for a seed and changes on replay', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e']) {
      const set = R.createRetrieveSet(seed);
      expect(set.items.slice(0, 10).map((i) => i.wordId)).not.toEqual([...WORD_IDS]);
    }
    expect(R.createRetrieveSet('session-a')).toEqual(s);
    expect(R.createRetrieveSet('session-a', 2).items.map((i) => i.wordId)).not.toEqual(s.items.map((i) => i.wordId));
  });

  it('choice items have four different options including the answer', () => {
    for (const it of s.items) {
      if (it.type === 'typed-recall') expect(it.options).toEqual([]);
      else {
        expect(new Set(it.options).size).toBe(4);
        expect(it.options).toContain(it.wordId);
      }
    }
  });

  it('the view shown before commitment carries no answer key', () => {
    for (const it of s.items) {
      const v = R.presentItem(it);
      expect(Object.keys(v)).not.toContain('wordId');
      expect(Object.keys(v)).not.toContain('answer');
      if (it.type === 'typed-recall' || it.type === 'meaning-to-word' || it.type === 'cloze') expect(JSON.stringify(v)).not.toContain(`"${word(it.wordId).en}"`);
    }
  });
});

describe('Retrieval item: commitment, feedback ladder, first and latest attempts', () => {
  it('records the first attempt separately and keeps it after a retry', () => {
    let s = R.startItem(R.createRetrieveSet('x'), T);
    const item = R.currentItem(s)!;
    const a = R.commit(s, wrongFor(item), T, 3200);
    if (!a.ok) throw new Error();
    s = a.state;
    expect(R.feedbackFor(R.recordOf(s, item.id))).toEqual({ kind: 'clue' });
    expect(R.next(s, T)).toBe(s); // cannot move on while the item is open
    const b = R.commit(s, rightFor(item), T, 1500);
    if (!b.ok) throw new Error();
    const rec = R.recordOf(b.state, item.id);
    expect(rec.attempts[0]).toMatchObject({ correct: false, responseTimeMs: 3200 });
    expect(rec.attempts.at(-1)).toMatchObject({ correct: true, afterModel: false });
    expect(R.feedbackFor(rec)).toEqual({ kind: 'correct', firstTry: false, unaided: false });
    expect(R.next(b.state, T).index).toBe(1);
  });

  it('a second wrong answer shows the model; the next correct answer is marked as after the model', () => {
    let s = R.createRetrieveSet('y');
    const item = R.currentItem(s)!;
    for (let i = 0; i < 2; i++) {
      const r = R.commit(s, wrongFor(item), T, 900);
      if (!r.ok) throw new Error();
      s = r.state;
    }
    expect(R.feedbackFor(R.recordOf(s, item.id))).toEqual({ kind: 'model' });
    const r = R.commit(s, rightFor(item), T, 900);
    if (!r.ok) throw new Error();
    expect(r.attempt.afterModel).toBe(true);
    expect(R.commit(r.state, rightFor(item), T, 1)).toEqual({ ok: false, error: 'CLOSED' });
  });

  it('a hint is recorded on the attempt, and the answer is no longer unaided', () => {
    const s = R.createRetrieveSet('z');
    const item = R.currentItem(s)!;
    const h = R.requestHint(s)!;
    expect(h.level).toBe(1);
    expect(R.requestHint(h.state)).toBeNull(); // one focused clue only
    const r = R.commit(h.state, rightFor(item), T, 1000);
    if (!r.ok) throw new Error();
    expect(r.attempt.hintLevel).toBe(1);
    expect(R.feedbackFor(r.record)).toEqual({ kind: 'correct', firstTry: true, unaided: false });
  });

  it('typed recall ignores case, spaces and a final full stop, but needs the right spelling', () => {
    const item: R.RetrievalItem = { id: 'R1-01', wordId: 'W06', type: 'typed-recall', options: [], revisit: false };
    expect(R.isCorrect(item, '  Spicy. ')).toBe(true);
    expect(R.isCorrect(item, 'spicey')).toBe(false);
    expect(R.isCorrect(item, '')).toBe(false);
  });

  it('rejects an empty commitment', () => {
    expect(R.commit(R.createRetrieveSet('e'), '  ', T, 1)).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('finishes after all 15 items and summarises without the word "mastered"', () => {
    let s = R.createRetrieveSet('full');
    for (let i = 0; i < R.SET_SIZE; i++) {
      const item = R.currentItem(s)!;
      if (i === 0) {
        const w = R.commit(s, wrongFor(item), T, 1);
        if (!w.ok) throw new Error();
        s = w.state;
      }
      const r = R.commit(s, rightFor(item), T, 1);
      if (!r.ok) throw new Error();
      s = R.next(r.state, T);
    }
    expect(s.finishedAt).toBe(T);
    const sum = R.summarise(s);
    expect(sum).toMatchObject({ items: 15, firstAttemptCorrect: 14, unaidedFirstAttempt: 14 });
    expect(sum.reviewWords).toEqual([s.items[0]!.wordId]);
    expect(JSON.stringify(sum)).not.toMatch(/master/i);
  });
});
