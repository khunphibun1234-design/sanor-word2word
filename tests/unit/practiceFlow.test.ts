import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import { STATE_KEY, loadState, type KeyValueStore } from '../../src/storage/persist';
import type { EvidenceEvent } from '../../src/evidence/eventContract';
import { EVENTS_KEY } from '../../src/evidence/recorder';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import * as R from '../../src/learning/retrieval/retrieval';
import * as B from '../../src/learning/build/builder';
import type { BuildTask } from '../../src/missions/map01-canteen/practice';
import { XP } from '../../src/rewards/xp';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
const events = (s: MemoryStore) => JSON.parse(s.getItem(EVENTS_KEY) ?? '[]') as EvidenceEvent[];
const named = (s: MemoryStore, n: string) => events(s).filter((e) => e.eventName === n);
const tts = { mode: 'tts' as const, voiceLang: 'en-GB' };
const right = (t: BuildTask) => (t.kind === 'order' ? t.accepted[0]!.join('-') : t.kind === 'missing' ? t.answer : t.patternId);

/** A learner who finished Encounter and Notice. */
function atRetrieve(storage = new MemoryStore()) {
  const app = createAppStore(storage);
  const s = app.getState();
  s.start('');
  s.createLearner({ languageLevel: 'A2' });
  s.acknowledgeBriefing();
  for (const id of ['W01', 'W02', 'W03'] as const) {
    s.viewClue(id);
    s.predictClue(id, 'unsure');
  }
  for (const id of WORD_IDS) {
    s.openWordCard(id);
    s.wordAudioPlayed(id, 'word', tts, 'normal');
  }
  expect(app.getState().data.cycle.current).toBe('retrieve');
  return { app, storage };
}
const cur = (app: ReturnType<typeof createAppStore>) => R.currentItem(app.getState().data.retrieve!)!;
const rightValue = (item: R.RetrievalItem) => (item.type === 'typed-recall' ? word(item.wordId).en : item.wordId);
const wrongValue = (item: R.RetrievalItem) => (item.type === 'typed-recall' ? 'my name is ploy' : item.options.find((o) => o !== item.wordId)!);

function finishRetrieve(app: ReturnType<typeof createAppStore>) {
  const s = app.getState();
  while (app.getState().data.retrieve && R.currentItem(app.getState().data.retrieve!)) {
    s.retrievalItemShown();
    s.retrievalAnswer(rightValue(cur(app)), 1200);
    s.retrievalNext();
  }
}

describe('Retrieve stage through the store', () => {
  it('Build is locked until Retrieve is complete', () => {
    const { app } = atRetrieve();
    expect(app.getState().openStage('build')).toBe(false);
    expect(app.getState().go('sentenceBuilder')).toBe(false);
  });

  it('first and latest attempts, retry, XP, evidence and §13 ActivityResponse', () => {
    const { app, storage } = atRetrieve();
    const s = app.getState();
    s.ensureRetrieve();
    s.retrievalItemShown();
    s.retrievalItemShown(); // shown again (e.g. re-render): one start event only
    const item = cur(app);
    const xp0 = app.getState().data.rewards.xp;
    s.retrievalAnswer(wrongValue(item), 4000);
    s.retrievalRetry();
    s.retrievalAnswer(rightValue(item), 2000);
    const d = app.getState().data;
    const v = d.vocabulary[item.wordId]!;
    expect(v).toMatchObject({ firstRetrievalCorrect: false, latestRetrievalCorrect: true, retrievalAttempts: 2 });
    expect(v.meaningRecognised || v.audioRecognised || v.formRetrieved).toBe(false); // not unaided
    expect(d.rewards.xp - xp0).toBe(XP.practiceReduced);
    expect(named(storage, 'retrieval_item_started')).toHaveLength(1);
    expect(named(storage, 'retrieval_answered').map((e) => e.payload.correct)).toEqual([false, true]);
    expect(named(storage, 'retrieval_feedback_viewed').map((e) => e.payload.feedback)).toEqual(['clue', 'correct']);
    expect(named(storage, 'retrieval_retried')).toHaveLength(1);
    expect(d.responses.map((r) => [r.activityId, r.attemptNumber, r.correct])).toEqual([[item.id, 1, false], [item.id, 2, true]]);
    expect(d.responses[0]!.responseTimeMs).toBe(4000);
    // Free text typed by a learner never reaches storage or evidence.
    expect(JSON.stringify(d)).not.toContain('ploy');
    expect(JSON.stringify(events(storage))).not.toContain('ploy');
  });

  it('an unaided first-try success gives full XP and sets the matching dimension only', () => {
    const { app } = atRetrieve();
    app.getState().ensureRetrieve();
    const item = cur(app);
    const xp0 = app.getState().data.rewards.xp;
    app.getState().retrievalAnswer(rightValue(item), 900);
    const v = app.getState().data.vocabulary[item.wordId]!;
    expect(app.getState().data.rewards.xp - xp0).toBe(XP.practiceFull);
    const dim = R.TYPE_DIMENSION[item.type];
    expect(v[dim]).toBe(true);
    for (const other of ['meaningRecognised', 'audioRecognised', 'formRetrieved'] as const) if (other !== dim) expect(v[other]).toBe(false);
  });

  it('completes Retrieve after 15 items, unlocks Build, and resumes the same set after a reload', () => {
    const { app, storage } = atRetrieve();
    app.getState().ensureRetrieve();
    const s = app.getState();
    for (let i = 0; i < 4; i++) {
      s.retrievalItemShown();
      s.retrievalAnswer(rightValue(cur(app)), 1000);
      s.retrievalNext();
    }
    const again = createAppStore(storage);
    again.getState().start('');
    again.getState().ensureRetrieve(); // must not replace the stored set
    expect(again.getState().data.retrieve).toEqual(app.getState().data.retrieve);
    expect(again.getState().data.retrieve!.index).toBe(4);
    finishRetrieve(again);
    const d = again.getState().data;
    expect(d.cycle.completed.retrieve).toBeDefined();
    expect(d.cycle.current).toBe('build');
    expect(named(storage, 'retrieve_completed')).toHaveLength(1);
    expect(named(storage, 'retrieve_completed')[0]!.payload).toMatchObject({ items: 15, firstAttemptCorrect: 15 });
    // Replay: a new round with new order; completion is not recorded twice.
    const before = d.retrieve!.items.map((i) => i.wordId);
    again.getState().retrievalReplay();
    expect(again.getState().data.retrieve!.round).toBe(2);
    expect(again.getState().data.retrieve!.items.map((i) => i.wordId)).not.toEqual(before);
    finishRetrieve(again);
    expect(named(storage, 'retrieve_completed')).toHaveLength(1);
  });
});

describe('Build stage through the store', () => {
  function atBuild() {
    const ctx = atRetrieve();
    ctx.app.getState().ensureRetrieve();
    finishRetrieve(ctx.app);
    ctx.app.getState().ensureBuild();
    return ctx;
  }
  const task = (app: ReturnType<typeof createAppStore>) => B.currentTask(app.getState().data.build!)!;

  it('records tokens, hints, submissions and feedback, and completes after six tasks with ≥3 built', () => {
    const { app, storage } = atBuild();
    const s = app.getState();
    s.buildTaskShown();
    const t = task(app);
    if (t.kind !== 'order') throw new Error('B01 is an order task');
    s.tokenSelected('t1', 'add');
    s.tokenSelected('nope', 'add'); // ignored
    s.buildHint();
    s.buildSubmit('t2-t1-t3-t4-t5-t6', 5000);
    s.buildSubmit(right(t), 3000);
    s.buildNext();
    while (B.currentTask(app.getState().data.build!)) {
      s.buildTaskShown();
      s.buildSubmit(right(task(app)), 1000);
      s.buildNext();
    }
    const d = app.getState().data;
    expect(named(storage, 'token_selected').map((e) => e.payload.tokenId)).toEqual(['t1']);
    expect(named(storage, 'hint_requested').filter((e) => e.stage === 'build')).toHaveLength(1);
    expect(named(storage, 'sentence_submitted')[0]!.payload).toMatchObject({ taskId: 'B01', correct: false, problem: 'wrong-order', hintLevel: 1 });
    expect(named(storage, 'sentence_feedback_viewed').map((e) => e.payload.feedback).slice(0, 2)).toEqual(['problem', 'correct']);
    expect(named(storage, 'sentence_task_started')).toHaveLength(6);
    expect(named(storage, 'build_completed')).toHaveLength(1);
    expect(named(storage, 'build_completed')[0]!.payload).toMatchObject({ sentencesBuilt: 6 });
    expect(d.cycle.completed.build).toBeDefined();
    expect(d.cycle.current).toBe('personalise');
    expect(d.vocabulary.W05!.sentenceUseCount).toBe(1); // B01 uses chicken and rice
  });

  it('does not complete Build with fewer than three sentences built before the model', () => {
    const { app, storage } = atBuild();
    const s = app.getState();
    for (let i = 0; i < 6; i++) {
      const t = task(app);
      if (i >= 2) {
        const bad = t.kind === 'order' ? [...t.accepted[0]!].reverse().join('-') : t.kind === 'missing' ? t.options.find((o) => o !== t.answer)! : t.options.find((o) => o !== t.patternId)!;
        s.buildSubmit(bad, 1);
        s.buildSubmit(bad, 1);
      }
      s.buildSubmit(right(t), 1);
      s.buildNext();
    }
    expect(app.getState().data.cycle.completed.build).toBeUndefined();
    expect(named(storage, 'build_completed')).toHaveLength(0);
    expect(task(app).id).toBe('B03'); // model-only tasks come back
  });
});

describe('Schema v2 → v3 migration', () => {
  it('keeps Phase 04 progress and adds empty practice state with dimensions false', () => {
    const { storage } = atRetrieve();
    const raw = JSON.parse(storage.getItem(STATE_KEY)!);
    const v2 = { ...raw, schemaVersion: 2 };
    delete v2.retrieve;
    delete v2.build;
    delete v2.responses;
    for (const v of Object.values(v2.vocabulary) as Record<string, unknown>[]) {
      delete v.meaningRecognised;
      delete v.audioRecognised;
      delete v.formRetrieved;
    }
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v2));
    const r = loadState(store);
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 2 });
    if (r.kind !== 'loaded') throw new Error();
    expect(r.state.cycle.current).toBe('retrieve');
    expect(r.state.retrieve).toBeNull();
    expect(r.state.responses).toEqual([]);
    expect(r.state.vocabulary.W01).toMatchObject({ audioPlayedCount: 1, meaningRecognised: false, audioRecognised: false, formRetrieved: false });
  });
});
