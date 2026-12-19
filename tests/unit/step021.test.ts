/**
 * SWW-DEV-002A · STEP 02.1 regression tests, CNT-061 onward (response to SWW-QA-003).
 *
 * These tests were written first and run against the STEP 02 code (logs/step021-before-fix.log in the corrections
 * package): CNT-061, 062, 064, 067, 069 and 070 failed on the diagnosis (the 23 wrong orders of the short B05 answer
 * were reported as "missing-words"; a duplicated tile as "wrong-order"), and CNT-071, 072, 074, 075 failed because the
 * language corrections were not made yet. CNT-076 and CNT-076b were added after the fix to test the generic rule on
 * synthetic tasks; CNT-076b found a fault in the first version of the fix (a repeated tile in an accepted answer), which
 * was corrected before the final run. CNT-077 is the E2E check of the message on screen (tests/e2e/practice.spec.ts).
 */
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import * as B from '../../src/learning/build/builder';
import { BUILD_TASKS, buildTask, CLOZES, type BuildTask } from '../../src/missions/map01-canteen/practice';
import { WORDS, WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import * as R from '../../src/learning/retrieval/retrieval';
import { masterRecord, VOCABULARY_MASTER } from '../../src/missions/map01-canteen/vocabularyMaster';
import { MemoryStore, named, tts } from './flowHelpers';
import sentenceBuilderSource from '../../src/screens/practice/SentenceBuilder.tsx?raw';

type OrderTask = Extract<BuildTask, { kind: 'order' }>;
const orderTasks = BUILD_TASKS.filter((t): t is OrderTask => t.kind === 'order');
const b05 = buildTask('B05') as OrderTask;

function permutations<T>(xs: readonly T[]): T[][] {
  if (xs.length <= 1) return [[...xs]];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}
const key = (ids: readonly string[]) => ids.join('-');
const isAccepted = (t: OrderTask, ids: readonly string[]) => t.accepted.some((a) => key(a) === key(ids));

describe('STEP 02.1 · GPT-F06 Sentence Builder diagnosis (CNT-061 – CNT-070)', () => {
  it('CNT-061 [AUTOMATED] the QA reproduction: both B05 answers are right; a swapped short answer is wrong-order', () => {
    expect(B.diagnose(b05, 't1-t2-t3-t4')).toBeNull();
    expect(B.diagnose(b05, 't1-t2-t3-t6-t4')).toBeNull();
    expect(B.diagnose(b05, 't1-t3-t2-t4')).toBe('wrong-order');
  });
  it('CNT-062 [AUTOMATED] all 24 orders of the four-tile short answer: 1 right, 23 wrong-order', () => {
    const perms = permutations(['t1', 't2', 't3', 't4']);
    expect(perms).toHaveLength(24);
    const out = perms.map((p) => B.diagnose(b05, key(p)));
    expect(out.filter((d) => d === null)).toHaveLength(1);
    expect(out.filter((d) => d === 'wrong-order')).toHaveLength(23);
  });
  it('CNT-063 [AUTOMATED] all 120 orders of the five-tile full answer: 1 right, 119 wrong-order', () => {
    const perms = permutations(['t1', 't2', 't3', 't6', 't4']);
    expect(perms).toHaveLength(120);
    const out = perms.map((p) => B.diagnose(b05, key(p)));
    expect(out.filter((d) => d === null)).toHaveLength(1);
    expect(out.filter((d) => d === 'wrong-order')).toHaveLength(119);
  });
  it('CNT-064 [AUTOMATED] generic: for every order task, every order of every accepted tile set is right or wrong-order', () => {
    let checked = 0;
    for (const t of orderTasks)
      for (const a of t.accepted)
        for (const p of permutations(a)) {
          expect(B.diagnose(t, key(p)), `${t.id} ${key(p)}`).toBe(isAccepted(t, p) ? null : 'wrong-order');
          checked++;
        }
    expect(checked).toBe(720 * 2 + 120 + 120 + 24); // B01 (two 6-tile orders), B03, B05 full, B05 short
  });
  it('CNT-065 [AUTOMATED] incomplete answers are missing-words (any subset of an accepted answer, in any order)', () => {
    expect(B.diagnose(b05, 't1-t2-t3')).toBe('missing-words');
    expect(B.diagnose(b05, 't3-t1')).toBe('missing-words');
    expect(B.diagnose(b05, 't1-t2-t3-t6')).toBe('missing-words'); // "Do you have any"
    expect(B.diagnose(b05, 't6-t4')).toBe('missing-words');
    expect(B.diagnose(buildTask('B03'), 't1-t2-t3')).toBe('missing-words');
    expect(B.diagnose(buildTask('B01'), 't1-t2-t5')).toBe('missing-words');
    expect(B.diagnose(b05, '')).toBe('missing-words');
  });
  it('CNT-066 [AUTOMATED] distractor tiles are extra-word, even with all the right tiles or in a short answer', () => {
    expect(B.diagnose(b05, 't1-t2-t3-t4-t5')).toBe('extra-word');
    expect(B.diagnose(b05, 't5-t2-t3-t4')).toBe('extra-word'); // "does you have noodles"
    expect(B.diagnose(b05, 't5')).toBe('extra-word');
    expect(B.diagnose(buildTask('B03'), 't1-t2-t6-t4-t5')).toBe('extra-word'); // "How much are the noodle soup"
  });
  it('CNT-067 [AUTOMATED] a duplicated tile is extra-word (never accepted, never wrong-order)', () => {
    expect(B.diagnose(b05, 't1-t2-t3-t4-t4')).toBe('extra-word');
    expect(B.diagnose(b05, 't1-t1-t2-t3-t4')).toBe('extra-word');
    expect(B.diagnose(buildTask('B01'), 't1-t2-t3-t4-t5-t6-t6')).toBe('extra-word');
  });
  it('CNT-068 [AUTOMATED] every alternative is checked: B01 "rice and chicken" and both B05 answers stay right', () => {
    expect(B.diagnose(buildTask('B01'), 't1-t2-t3-t4-t5-t6')).toBeNull();
    expect(B.diagnose(buildTask('B01'), 't1-t2-t5-t4-t3-t6')).toBeNull();
    expect(B.diagnose(buildTask('B01'), 't2-t1-t5-t4-t3-t6')).toBe('wrong-order');
    for (const t of orderTasks) for (const a of t.accepted) expect(B.diagnose(t, key(a))).toBeNull();
  });
  it('CNT-069 [AUTOMATED] saved attempts keep their correctness; feedback for an old wrong attempt is now specific', () => {
    // A B05 record as a c0.3 device saved it: a swapped short answer, then the right short answer.
    const r: B.BuildRecord = {
      taskId: 'B05', pass: 1, startedAt: '2026-12-01T02:59:50.000Z', hintLevel: 0, closed: true,
      attempts: [
        { value: 't2-t1-t3-t4', correct: false, hintLevel: 0, afterModel: false, responseTimeMs: 4000, at: '2026-12-01T03:00:00.000Z' },
        { value: 't1-t2-t3-t4', correct: true, hintLevel: 0, afterModel: false, responseTimeMs: 3000, at: '2026-12-01T03:00:10.000Z' },
      ],
    };
    expect(r.attempts.map((a) => B.diagnose(b05, a.value) === null)).toEqual(r.attempts.map((a) => a.correct));
    expect(B.buildFeedbackFor(b05, { ...r, attempts: r.attempts.slice(0, 1), closed: false })).toEqual({ kind: 'problem', problem: 'wrong-order' });
    expect(B.builtUnaidedByModel(r)).toBe(true);
  });
  it('CNT-070 [AUTOMATED] the store records wrong-order for a swapped B05 answer, and the right answer still closes the task', () => {
    const storage = new MemoryStore();
    const app = createAppStore(storage);
    const s = app.getState();
    s.start('');
    s.createLearner({ languageLevel: 'A2' });
    s.acknowledgeBriefing();
    for (const id of ['W01', 'W02', 'W03'] as const) { s.viewClue(id); s.predictClue(id, 'unsure'); }
    for (const id of WORD_IDS) { s.openWordCard(id); s.wordAudioPlayed(id, 'word', tts, 'normal'); }
    s.ensureRetrieve();
    while (R.currentItem(app.getState().data.retrieve!)) {
      const it = R.currentItem(app.getState().data.retrieve!)!;
      s.retrievalAnswer(it.type === 'typed-recall' ? word(it.wordId).en : it.wordId, 1000);
      s.retrievalNext();
    }
    s.ensureBuild();
    const right = (t: BuildTask) => (t.kind === 'order' ? t.accepted[0]!.join('-') : t.kind === 'missing' ? t.answer : t.patternId);
    while (B.currentTask(app.getState().data.build!)!.id !== 'B05') { s.buildSubmit(right(B.currentTask(app.getState().data.build!)!), 1000); s.buildNext(); }
    s.buildSubmit('t1-t3-t2-t4', 1000);
    s.buildSubmit('t1-t2-t3-t4', 1000);
    const sub = named(storage, 'sentence_submitted').filter((e) => e.payload.taskId === 'B05');
    expect(sub.map((e) => [e.payload.correct, e.payload.problem])).toEqual([[false, 'wrong-order'], [true, null]]);
    expect(named(storage, 'sentence_feedback_viewed').filter((e) => e.payload.taskId === 'B05')[0]!.payload).toMatchObject({ feedback: 'problem', problem: 'wrong-order' });
  });
});

describe('STEP 02.1 · generic rule on a synthetic task (CNT-076)', () => {
  it('CNT-076 [AUTOMATED] two answers with different tiles: mixed tiles are extra-word, a reordered answer is wrong-order', () => {
    const t = { ...b05, id: 'BX', tokens: [{ id: 't1', text: 'a' }, { id: 't2', text: 'b' }, { id: 't3', text: 'c' }, { id: 't4', text: 'd' }], accepted: [['t1', 't2', 't3'], ['t1', 't2', 't4']] } as OrderTask;
    expect(B.diagnose(t, 't1-t2-t4')).toBeNull();
    expect(B.diagnose(t, 't2-t1-t3')).toBe('wrong-order');
    expect(B.diagnose(t, 't4-t2-t1')).toBe('wrong-order');
    expect(B.diagnose(t, 't1-t2')).toBe('missing-words');
    expect(B.diagnose(t, 't3-t4')).toBe('extra-word');
    expect(B.diagnose(t, 't1-t2-t3-t4')).toBe('extra-word');
  });
  it('CNT-076b [AUTOMATED] a tile that an answer really repeats is not called a duplicate (generic rule)', () => {
    const t = { ...b05, id: 'BY', tokens: [{ id: 't1', text: 'no' }, { id: 't2', text: 'thanks' }], accepted: [['t1', 't1', 't2']] } as OrderTask;
    expect(B.diagnose(t, 't1-t1-t2')).toBeNull();
    expect(B.diagnose(t, 't1-t2-t1')).toBe('wrong-order');
    expect(B.diagnose(t, 't1-t2')).toBe('missing-words');
    expect(B.diagnose(t, 't1-t1-t1-t2')).toBe('extra-word');
  });
});

describe('STEP 02.1 · language corrections (CNT-071 – CNT-075)', () => {
  it('CNT-071 [COMBINED] GPT-F07: W07 Challenge example and Thai are the reviewer wording (naturalness: MANUAL LANGUAGE REVIEW)', () => {
    expect(masterRecord('W07').challenge).toEqual({ en: 'I’m not ready to order yet. Could I have one more minute, please?', th: 'ฉันยังไม่พร้อมสั่งอาหาร ขอเวลาอีกหนึ่งนาทีได้ไหมครับ/คะ' });
    expect(masterRecord('W07').challenge.en).toMatch(/\border\b/);
  });
  it('CNT-072 [AUTOMATED] GPT-F08: the W10 cloze has one grammatical answer; W05 is retained', () => {
    const w10 = CLOZES.find((c) => c.wordId === 'W10')!;
    expect(w10.text).toBe('I only have 10 baht. I don’t have ___ money for lunch.');
    expect(w10.options).toEqual(['W10', 'W06', 'W08', 'W01']);
    expect(w10.text.toLowerCase()).not.toContain('enough');
    expect(CLOZES.find((c) => c.wordId === 'W05')).toEqual({ wordId: 'W05', text: 'I don’t eat meat, so no ___ for me, please.', options: ['W05', 'W01', 'W10', 'W08'] });
  });
  it('CNT-073 [AUTOMATED] no new assessed vocabulary: every cloze option is one of the ten target words', () => {
    for (const c of CLOZES) for (const o of c.options) expect(WORD_IDS as readonly string[]).toContain(o);
    expect(WORDS).toHaveLength(10);
  });
  it('CNT-074 [AUTOMATED] pronunciation stays PENDING EXTERNAL VERIFICATION; the AI-assisted cross-check is recorded as such', () => {
    for (const w of VOCABULARY_MASTER) {
      expect(w.verificationStatus).toBe('PENDING EXTERNAL VERIFICATION');
      expect(w.externalCrossCheck).toMatch(/AI-assisted/);
      expect(w.externalCrossCheck).toMatch(/not human-verified/);
    }
    expect(masterRecord('W03').externalCrossCheck).toMatch(/headword checked was "noodle"/);
    for (const id of ['W04', 'W07']) expect(masterRecord(id).teacherNotes.join(' ') + masterRecord(id).externalCrossCheck).toMatch(/linking \/r\//);
  });
  it('CNT-075 [AUTOMATED] the Sentence Builder wrong-order message tells the learner they have all the words (UI check: E2E practice spec)', () => {
    expect(sentenceBuilderSource).toContain("'wrong-order': 'You have all the words you need. Check the word order.'");
  });
});
