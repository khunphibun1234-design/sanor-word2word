import { describe, expect, it } from 'vitest';
import * as B from '../../src/learning/build/builder';
import { BUILD_TASKS, buildTask, type BuildTask } from '../../src/missions/map01-canteen/practice';

const T = '2026-12-15T04:00:00.000Z';
const right = (t: BuildTask) => (t.kind === 'order' ? t.accepted[0]!.join('-') : t.kind === 'missing' ? t.answer : t.patternId);
const wrong = (t: BuildTask) => (t.kind === 'order' ? [...t.accepted[0]!].reverse().join('-') : t.kind === 'missing' ? t.options.find((o) => o !== t.answer)! : t.options.find((o) => o !== t.patternId)!);
function answer(s: B.BuildState, value: string) {
  const r = B.submit(s, value, T, 1000);
  if (!r.ok) throw new Error(r.error);
  return r.state;
}

describe('Sentence Builder (Stage 4)', () => {
  it('queues all six core-pattern tasks; word banks are shuffled and never already correct', () => {
    const s = B.createBuildSet('seed');
    expect(s.queue).toEqual(BUILD_TASKS.map((t) => `${t.id}.1`));
    for (const t of BUILD_TASKS) {
      if (t.kind !== 'order') continue;
      const bank = s.bankOrder[t.id]!;
      expect([...bank].sort()).toEqual(t.tokens.map((x) => x.id).sort());
      expect(t.accepted.some((seq) => seq.every((id, i) => bank[i] === id))).toBe(false);
    }
  });

  it('diagnoses the specific problem: wrong order, extra word, missing words, wrong choice', () => {
    const b01 = buildTask('B01');
    const b03 = buildTask('B03');
    expect(B.diagnose(b01, 't1-t2-t3-t4-t5-t6')).toBeNull();
    expect(B.diagnose(b01, 't1-t2-t5-t4-t3-t6')).toBeNull(); // "rice and chicken" is also accepted
    expect(B.diagnose(b01, 't2-t1-t3-t4-t5-t6')).toBe('wrong-order');
    expect(B.diagnose(b03, 't1-t2-t6-t4-t5')).toBe('extra-word'); // "are" is a distractor
    expect(B.diagnose(b03, 't1-t2-t3')).toBe('missing-words');
    expect(B.diagnose(buildTask('B02'), 'has')).toBe('wrong-choice');
    expect(B.diagnose(buildTask('B06'), 'P05')).toBe('wrong-choice');
  });

  it('rejects values that are not on the task (no free text)', () => {
    const s = B.createBuildSet('v');
    expect(B.submit(s, 't1-t99', T, 1)).toEqual({ ok: false, error: 'BAD_VALUE' });
    expect(B.submit(s, '', T, 1)).toEqual({ ok: false, error: 'EMPTY' });
  });

  it('hint ladder L1 keywords → L2 frame → L3 audio model, recorded on the attempt', () => {
    let s = B.createBuildSet('h');
    const levels: number[] = [];
    for (let i = 0; i < 4; i++) {
      const h = B.requestBuildHint(s);
      if (h) {
        levels.push(h.level);
        s = h.state;
      }
    }
    expect(levels).toEqual([1, 2, 3]);
    const r = B.submit(s, right(B.currentTask(s)!), T, 1);
    if (!r.ok) throw new Error();
    expect(r.attempt.hintLevel).toBe(3);
    expect(B.builtUnaidedByModel(r.record)).toBe(true); // hints are recorded separately from correctness
  });

  it('first wrong → problem; second wrong → model; correct after the model closes but does not count as built', () => {
    let s = B.createBuildSet('m');
    const t = B.currentTask(s)!;
    s = answer(s, wrong(t));
    expect(B.buildFeedbackFor(t, B.buildRecordOf(s, 'B01.1'))).toMatchObject({ kind: 'problem' });
    s = answer(s, wrong(t));
    expect(B.buildFeedbackFor(t, B.buildRecordOf(s, 'B01.1'))).toMatchObject({ kind: 'model' });
    s = answer(s, right(t));
    const rec = B.buildRecordOf(s, 'B01.1');
    expect(rec.closed).toBe(true);
    expect(rec.attempts.map((a) => a.correct)).toEqual([false, false, true]);
    expect(rec.attempts[2]!.afterModel).toBe(true);
    expect(B.builtUnaidedByModel(rec)).toBe(false);
  });

  it('completes when all tasks are closed and at least three were built before the model', () => {
    let s = B.createBuildSet('ok');
    for (let i = 0; i < 6; i++) {
      const t = B.currentTask(s)!;
      if (i >= 3) {
        s = answer(s, wrong(t));
        s = answer(s, wrong(t));
      }
      s = answer(s, right(t));
      s = B.nextTask(s, T);
    }
    expect(B.correctlyBuiltCount(s)).toBe(3);
    expect(B.buildReady(s)).toBe(true);
  });

  it('with fewer than three built, the model-only tasks come back once more (no dead end)', () => {
    let s = B.createBuildSet('few');
    for (let i = 0; i < 6; i++) {
      const t = B.currentTask(s)!;
      if (i >= 2) {
        s = answer(s, wrong(t));
        s = answer(s, wrong(t));
      }
      s = answer(s, right(t));
      s = B.nextTask(s, T);
    }
    expect(B.buildReady(s)).toBe(false);
    expect(s.finishedAt).toBeNull();
    expect(s.queue.slice(6)).toEqual(['B03.2', 'B04.2', 'B05.2', 'B06.2']);
    // The first-pass records are kept.
    expect(B.buildRecordOf(s, 'B03.1').attempts).toHaveLength(3);
    s = answer(s, right(B.currentTask(s)!));
    s = B.nextTask(s, T);
    expect(B.correctlyBuiltCount(s)).toBe(3);
    // Ready only once the queue is finished.
    expect(B.buildReady(s)).toBe(false);
    while (B.currentTask(s)) {
      s = answer(s, right(B.currentTask(s)!));
      s = B.nextTask(s, T);
    }
    expect(B.buildReady(s)).toBe(true);
  });
});
