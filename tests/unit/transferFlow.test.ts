import { afterEach, describe, expect, it, vi } from 'vitest';
import { createAppStore } from '../../src/app/store';
import { STATE_KEY, loadState, migrate } from '../../src/storage/persist';
import * as R from '../../src/learning/retrieval/retrieval';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import { dayKey } from '../../src/learning/review/scheduler';
import { MemoryStore, atInteract, atPersonalise, events, named, playRound, type App } from './flowHelpers';

const LEVELS = { cd0: 'can', cd1: 'can', cd2: 'with-help', cd3: 'not-yet', cd4: 'can', cd5: 'with-help' } as const;

async function atTransfer() {
  const ctx = await atInteract();
  const s = ctx.app.getState();
  s.joinPairRoom(ctx.app.getState().data.pair.room!.visibleCode);
  playRound(ctx.app);
  s.swapRoles();
  playRound(ctx.app);
  expect(ctx.app.getState().data.cycle.current).toBe('transfer');
  return ctx;
}

function finishTransfer(app: App, partner: 'trusted-friend' | 'classroom' = 'trusted-friend') {
  const s = app.getState();
  s.transferPartner(partner);
  s.transferDetail('place', 'night-market');
  s.transferDetail('food', 'fried-rice');
  if (partner === 'classroom') s.transferDetail('drink', 'iced-tea');
  expect(s.transferPlan()).toEqual([]);
  expect(s.transferEvidence({ functionsDone: ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual([]);
  expect(s.submitReflection(LEVELS, null)).toEqual([]);
}

/** Answer the current review set: right on the first try, except words in `wrong`. */
function answerReview(app: App, wrong: string[] = []) {
  const s = app.getState();
  expect(s.startReview()).toBe(true);
  for (;;) {
    const st = app.getState().data.review.session!;
    const it = R.currentItem(st);
    if (!it) break;
    const right = it.type === 'typed-recall' ? word(it.wordId).en : it.wordId;
    if (wrong.includes(it.wordId)) {
      s.retrievalAnswer(it.type === 'typed-recall' ? 'zzz' : it.options.find((o) => o !== it.wordId)!, 900, 'review');
      s.retrievalRetry('review');
    }
    s.retrievalAnswer(right, 900, 'review');
    s.retrievalNext('review');
  }
  s.closeReview();
}

afterEach(() => vi.useRealTimers());

describe('Stage 7 unlock rules', () => {
  it('Transfer is locked until Interact is complete; Transfer actions do nothing before that', () => {
    const { app } = atPersonalise();
    expect(app.getState().openStage('transfer')).toBe(false);
    expect(app.getState().go('transferChallenge')).toBe(false);
    app.getState().transferPartner('classmate');
    expect(app.getState().data.transfer.partnerType).toBeNull();
  });

  it('Interact completion opens Transfer and makes the end-of-lesson review due today', async () => {
    const { app, storage } = await atTransfer();
    expect(app.getState().openStage('transfer')).toBe(true);
    const words = app.getState().data.review.words;
    for (const id of WORD_IDS) expect(words[id]).toMatchObject({ step: 'lesson-end', dueOn: dayKey(new Date()) });
    expect(named(storage, 'review_scheduled').filter((e) => e.payload.nextStep === 'lesson-end')).toHaveLength(10);
  });

  it('words used in understood mission turns are marked as used in interaction', async () => {
    const { app } = await atTransfer();
    const v = app.getState().data.vocabulary;
    // noodle soup (asked), chicken and rice (chosen), spicy (checked), water (round 2), change (given)
    for (const id of ['W03', 'W05', 'W02', 'W06', 'W04', 'W09'] as const) expect(v[id]!.interactionUseObserved, id).toBe(true);
    for (const id of ['W01', 'W07', 'W08', 'W10'] as const) expect(v[id]!.interactionUseObserved, id).toBe(false);
  });
});

describe('Transfer challenge', () => {
  it('needs a partner and two changed details; records them as codes', async () => {
    const { app, storage } = await atTransfer();
    const s = app.getState();
    expect(s.transferPlan()).toEqual(['NO_PARTNER']);
    s.transferPartner('classmate');
    s.transferDetail('place', 'cafe');
    expect(s.transferPlan()).toEqual(['NEED_TWO_CHANGES']);
    s.transferDetail('soldOut', 'nothing');
    expect(s.transferPlan()).toEqual([]);
    const e = named(storage, 'transfer_details_changed');
    expect(e).toHaveLength(1);
    expect(e[0]!.payload).toMatchObject({ changedCount: 2, changed: 'place.available', place: 'cafe', soldOut: 'nothing' });
    expect(named(storage, 'transfer_partner_selected')[0]!.payload).toEqual({ partnerType: 'classmate', classroom: false });
    // Changing a detail un-confirms the plan.
    s.transferDetail('food', 'pizza' as never);
    expect(app.getState().data.transfer.plannedAt).toBeNull();
  });

  it('evidence is refused before the plan and without the partner’s confirmation', async () => {
    const { app } = await atTransfer();
    const s = app.getState();
    expect(s.transferEvidence({ functionsDone: ['greet', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual(['NOT_PLANNED']);
    s.transferPartner('junior-buddy');
    s.transferDetail('food', 'sandwich');
    expect(s.transferPlan()).toEqual([]);
    expect(s.transferEvidence({ functionsDone: ['greet', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: false })).toEqual(['NOT_CONFIRMED']);
    expect(app.getState().data.transfer.evidence).toBeNull();
  });

  it('the map completes only after the reflection; reflection is stored apart from XP and persists', async () => {
    const { app, storage } = await atTransfer();
    const s = app.getState();
    s.transferPartner('trusted-friend');
    s.transferDetail('place', 'night-market');
    s.transferDetail('food', 'fried-rice');
    s.transferPlan();
    s.transferShowSentences();
    const stars = app.getState().data.rewards.stars;
    expect(s.transferEvidence({ functionsDone: ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual([]);
    let d = app.getState().data;
    expect(d.rewards.stars).toBe(stars + 1);
    expect(d.transfer.evidence).toMatchObject({ mode: 'partner', talkCardUsed: true });
    expect(d.cycle.completed.transfer).toBeUndefined();
    expect(d.cycle.mapCompleted).toBe(false);
    // Words in the steps done: menu (greet), rice (fried rice), enough (price), change (pay).
    for (const id of ['W01', 'W02', 'W10', 'W09'] as const) expect(d.vocabulary[id]!.transferUseObserved, id).toBe(true);
    expect(d.vocabulary.W06!.transferUseObserved).toBe(false);

    expect(s.submitReflection({ cd0: 'can' }, null)).toEqual(['INCOMPLETE']);
    expect(s.submitReflection(LEVELS, 'I want to try at the market!')).toEqual([]);
    d = app.getState().data;
    expect(d.cycle.completed.transfer).toBeDefined();
    expect(d.cycle.mapCompleted).toBe(true);
    expect(d.rewards.badges).toContain('map01-reflection');
    expect(d.reflections).toHaveLength(1);
    expect(d.reflections[0]).toMatchObject({ canDoResponses: LEVELS, transferPartnerType: 'trusted-friend', changedDetails: ['partner', 'place', 'food'], learnerComment: 'I want to try at the market!' });
    expect(named(storage, 'can_do_reflected')[0]!.payload).toMatchObject({ ...LEVELS, commentProvided: true });
    expect(named(storage, 'map_completed')).toHaveLength(1);
    expect(JSON.stringify(events(storage))).not.toContain('market!');

    const again = createAppStore(storage);
    again.getState().start('');
    expect(again.getState().data.reflections[0]!.canDoResponses).toEqual(LEVELS);
    expect(again.getState().data.cycle.mapCompleted).toBe(true);
    expect(again.getState().go('summary')).toBe(true);
  });

  it('XP and stars do not depend on the Can-do answers, and the classroom activity earns the same', async () => {
    const a = await atTransfer();
    finishTransfer(a.app, 'trusted-friend');
    const b = await atTransfer();
    const s = b.app.getState();
    s.transferPartner('classroom');
    s.transferDetail('place', 'night-market');
    s.transferDetail('food', 'fried-rice');
    s.transferDetail('drink', 'iced-tea');
    s.transferPlan();
    s.transferEvidence({ functionsDone: ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true });
    s.submitReflection({ cd0: 'not-yet', cd1: 'not-yet', cd2: 'not-yet', cd3: 'not-yet', cd4: 'not-yet', cd5: 'not-yet' }, null);
    const ra = a.app.getState().data.rewards;
    const rb = b.app.getState().data.rewards;
    expect(rb.xp).toBe(ra.xp);
    expect(rb.stars).toBe(ra.stars);
    expect(b.app.getState().data.cycle.mapCompleted).toBe(true);
    expect(b.app.getState().data.transfer.evidence!.mode).toBe('classroom');
  });
});

describe('spaced review through the store (scenario 12)', () => {
  it('end-of-lesson review → next day → three days; retention only after a delay; wrong comes back tomorrow', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 15, 9));
    const { app, storage } = await atTransfer();
    finishTransfer(app);
    expect(app.getState().startReview()).toBe(true);
    expect(app.getState().data.review.session!.items).toHaveLength(10);
    // Leave and come back: the same set resumes.
    const first = app.getState().data.review.session!.items.map((i) => i.id).join();
    expect(app.getState().startReview()).toBe(true);
    expect(app.getState().data.review.session!.items.map((i) => i.id).join()).toBe(first);
    answerReview(app, ['W07']);
    let d = app.getState().data;
    expect(d.review.session).toBeNull();
    expect(d.review.words.W01).toMatchObject({ step: 'day-1', dueOn: '2026-12-16' });
    expect(d.review.words.W07).toMatchObject({ step: 'lesson-end', dueOn: '2026-12-16' });
    expect(Object.values(d.vocabulary).some((v) => v.retainedAfterDelay)).toBe(false);
    expect(app.getState().startReview()).toBe(false); // nothing due today

    const ev = named(storage, 'retrieval_answered').filter((e) => e.payload.mode === 'review');
    expect(ev).toHaveLength(11);
    expect(ev.every((e) => e.payload.reviewStep === 'lesson-end')).toBe(true);

    // A returning learner the next day.
    vi.setSystemTime(new Date(2026, 11, 16, 8));
    const back = createAppStore(storage);
    back.getState().start('');
    answerReview(back);
    d = back.getState().data;
    expect(d.review.words.W01).toMatchObject({ step: 'day-3', dueOn: '2026-12-18' });
    expect(d.vocabulary.W01!.retainedAfterDelay).toBe(true);
    // W07 was wrong yesterday: today it was its (repeated) end-of-lesson review, not a delayed one.
    expect(d.review.words.W07).toMatchObject({ step: 'day-1', dueOn: '2026-12-17' });
    expect(d.vocabulary.W07!.retainedAfterDelay).toBe(false);
    expect(named(storage, 'review_scheduled').filter((e) => e.payload.dueOn === '2026-12-18')).toHaveLength(9);
  });

  it('reviews never change the reflection or stage completion', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const before = JSON.stringify([app.getState().data.reflections, app.getState().data.cycle]);
    answerReview(app);
    expect(JSON.stringify([app.getState().data.reflections, app.getState().data.cycle])).toBe(before);
  });
});

describe('schema v4 → v5', () => {
  it('a learner from Phase 06 keeps everything; finished Retrieve and Interact start the review schedule', async () => {
    const { app, storage } = await atTransfer();
    const v5 = JSON.parse(storage.getItem(STATE_KEY)!);
    const v4: Record<string, unknown> = { ...v5, schemaVersion: 4 };
    delete v4.transfer;
    delete v4.reflections;
    delete v4.review;
    for (const v of Object.values(v4.vocabulary as Record<string, Record<string, unknown>>)) delete v.retainedAfterDelay;
    expect(migrate(v4).schemaVersion).toBe(5);
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v4));
    const r = loadState(store);
    expect(r.kind).toBe('loaded');
    const st = r.state;
    expect(st.cycle).toEqual(app.getState().data.cycle);
    expect(st.transfer.partnerType).toBeNull();
    expect(st.reflections).toEqual([]);
    for (const id of WORD_IDS) expect(st.review.words[id]).toMatchObject({ step: 'lesson-end', dueOn: dayKey(new Date()) });
    expect(Object.values(st.vocabulary).every((v) => v.retainedAfterDelay === false)).toBe(true);
  });
});
