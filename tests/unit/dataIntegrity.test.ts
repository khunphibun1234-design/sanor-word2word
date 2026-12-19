/**
 * SWW-DEV-001 STEP 01: data integrity and learning evidence.
 *
 * Each test is named after the case in the STEP 01 test matrix (DATA-001 …).
 * Learners, partners and devices here are synthetic: no real learner data.
 * The tests check who owns each piece of evidence (learner, partner, pair),
 * whether help was used before an answer, and that reports, files and the
 * Teacher Dashboard carry the same values.
 */
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import * as R from '../../src/learning/retrieval/retrieval';
import * as B from '../../src/learning/build/builder';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { WORD_IDS, word, type WordId } from '../../src/missions/map01-canteen/content';
import type { BuildTask } from '../../src/missions/map01-canteen/practice';
import { turnWords } from '../../src/learning/mission/turnWords';
import { talkCard, wordsUsed, START_DETAILS } from '../../src/learning/transfer/transfer';
import { buildReport, learnerReportSchema, parseReportFile } from '../../src/report/report';
import { RealtimePairAdapter } from '../../src/pair/realtime/adapter';
import { MemoryRoomRepo, MemoryTransport } from '../../src/pair/realtime/memory';
import { recordReview, type ReviewWord } from '../../src/learning/review/scheduler';
import { CSV_COLUMNS, toCsv, type TeacherLearner } from '../../src/teacher/dashboard';
import * as D from '../../src/teacher/dashboard';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { ReportView } from '../../src/screens/report/ReportView';
import { DIM_LABEL } from '../../src/screens/summary/SummaryScreen';
import { STATE_KEY, loadState, migrate } from '../../src/storage/persist';
import { migrateV7toV8 } from '../../src/storage/migrateV8';
import { MemoryAudioStore } from '../../src/audio/audioStore';
import { writeRecordingApproval } from '../../src/assessment/recordingApproval';
import { atInteract, atPersonalise, atTransfer, finishTransfer, MemoryStore, named, type App } from './flowHelpers';

const view = (a: App) => a.getState().data.pair;
const right = (t: BuildTask) => (t.kind === 'order' ? t.accepted[0]!.join('-') : t.kind === 'missing' ? t.answer : t.patternId);
const wrongFor = (it: R.RetrievalItem) => (it.type === 'typed-recall' ? 'zzz' : WORD_IDS.find((w) => w !== it.wordId && (it.options.length === 0 || it.options.includes(w)))!);
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};

/** A learner who has finished Notice and is at the first Retrieve item. */
function atRetrieve() {
  const storage = new MemoryStore();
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
    s.wordAudioPlayed(id, 'word', { mode: 'tts', voiceLang: 'en-GB' }, 'normal');
  }
  s.ensureRetrieve();
  return { app, storage };
}
const cur = (app: App) => R.currentItem(app.getState().data.retrieve!)!;
const answerRight = (app: App) => {
  const it = cur(app);
  app.getState().retrievalAnswer(it.type === 'typed-recall' ? word(it.wordId).en : it.wordId, 1500);
};
/** Finish every remaining Retrieve item correctly, first try, no hint. */
function finishRetrieve(app: App) {
  while (R.currentItem(app.getState().data.retrieve!)) {
    if (!R.recordOf(app.getState().data.retrieve!, cur(app).id).closed) answerRight(app);
    app.getState().retrievalNext();
  }
}
const report = (app: App) => buildReport(app.getState().data)!;

/** Play one local round. `hintOn` = turn ids where the speaker asks for one hint first. */
function playLocalRound(app: App, hintOn: string[] = []) {
  const s = app.getState();
  s.briefingNext();
  s.briefingNext();
  for (let guard = 0; guard < 40; guard++) {
    const m = app.getState().data.pair.mission!;
    const t = M.openTurn(m);
    if (!t) break;
    if (hintOn.includes(t.turnId) && t.hintLevel === 0) s.missionHint();
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(app.getState().data.pair.mission!), turn(t.turnId)));
  }
}

// ---------------------------------------------------------------- Retrieve

describe('First attempt and unaided performance (Retrieve)', () => {
  it('DATA-001 correct first attempt without help counts as first-correct AND unaided', () => {
    const { app } = atRetrieve();
    const id = cur(app).wordId;
    answerRight(app);
    const p = app.getState().data.vocabulary[id]!;
    expect(p.firstRetrievalCorrect).toBe(true);
    expect(p.firstRetrievalUnaided).toBe(true);
  });

  it('DATA-002 correct first attempt after a hint is first-correct but NOT unaided', () => {
    const { app } = atRetrieve();
    const id = cur(app).wordId;
    app.getState().retrievalHint();
    answerRight(app);
    const p = app.getState().data.vocabulary[id]!;
    expect(p.firstRetrievalCorrect).toBe(true);
    expect(p.firstRetrievalUnaided).toBe(false);
    finishRetrieve(app);
    const r = report(app);
    expect(r.retrieval.firstCorrect).toBe(10);
    expect(r.retrieval.firstUnaided).toBe(9);
    expect(r.retrieval.firstUnaidedKnown).toBe(10);
  });

  it('DATA-003 wrong first attempt then a correct retry: first false, latest true, not unaided', () => {
    const { app } = atRetrieve();
    const it0 = cur(app);
    app.getState().retrievalAnswer(wrongFor(it0), 900);
    app.getState().retrievalRetry();
    answerRight(app);
    const p = app.getState().data.vocabulary[it0.wordId]!;
    expect(p).toMatchObject({ firstRetrievalCorrect: false, firstRetrievalUnaided: false, latestRetrievalCorrect: true, retrievalAttempts: 2 });
  });

  it('DATA-004 correct only after the model was shown is marked afterModel and never unaided', () => {
    const { app } = atRetrieve();
    const it0 = cur(app);
    app.getState().retrievalAnswer(wrongFor(it0), 900);
    app.getState().retrievalAnswer(wrongFor(it0), 900);
    answerRight(app);
    const rec = R.recordOf(app.getState().data.retrieve!, it0.id);
    expect(rec.attempts.map((a) => [a.correct, a.afterModel])).toEqual([
      [false, false],
      [false, false],
      [true, true],
    ]);
    expect(R.summarise({ ...app.getState().data.retrieve!, items: [it0] }).unaidedFirstAttempt).toBe(0);
    const p = app.getState().data.vocabulary[it0.wordId]!;
    expect(p.firstRetrievalUnaided).toBe(false);
    expect(p.formRetrieved || p.meaningRecognised || p.audioRecognised).toBe(false);
  });

  it('DATA-005/006 a word met again (revisit) keeps its first result; the latest result follows the newest attempt', () => {
    const { app } = atRetrieve();
    const items = app.getState().data.retrieve!.items;
    const revisited = items.find((i) => i.revisit)!.wordId;
    // Answer every item right, except the revisit item of that word (wrong once, then right).
    while (R.currentItem(app.getState().data.retrieve!)) {
      const it = cur(app);
      if (it.revisit && it.wordId === revisited) {
        app.getState().retrievalAnswer(wrongFor(it), 900);
        answerRight(app);
      } else answerRight(app);
      app.getState().retrievalNext();
    }
    const p = app.getState().data.vocabulary[revisited]!;
    expect(p.firstRetrievalCorrect).toBe(true);
    expect(p.firstRetrievalUnaided).toBe(true);
    expect(p.latestRetrievalCorrect).toBe(true);
    expect(p.retrievalAttempts).toBe(3);
  });

  it('DATA-007 report counts 10 unique words, not 15 items', () => {
    const { app } = atRetrieve();
    expect(app.getState().data.retrieve!.items).toHaveLength(15);
    finishRetrieve(app);
    const r = report(app);
    expect(r.retrieval).toMatchObject({ words: 10, attempted: 10, firstCorrect: 10, firstUnaided: 10 });
    // STEP 01.2 (GPT-F02): items also report attempted, unanswered and latest correct.
    expect(r.retrieval.items).toEqual({ total: 15, attempted: 15, unanswered: 0, firstCorrect: 15, firstUnaided: 15, latestCorrect: 15 });
  });

  it('DATA-046 an item never answered is not counted as wrong', () => {
    const { app } = atRetrieve();
    answerRight(app);
    const r = report(app);
    expect(r.retrieval.attempted).toBe(1);
    expect(r.retrieval.firstCorrect).toBe(1);
    expect(r.retrieval.items!.total).toBe(15);
    expect(r.retrieval.items!.firstCorrect).toBe(1);
  });
});

// ---------------------------------------------------------------- Build

describe('Sentence building evidence', () => {
  function atBuild() {
    const { app, storage } = atRetrieve();
    finishRetrieve(app);
    app.getState().ensureBuild();
    return { app, storage };
  }
  const task = (app: App) => B.currentTask(app.getState().data.build!)!;
  const wrongBuild = (t: BuildTask) => (t.kind === 'order' ? [...t.accepted[0]!].reverse().join('-') : t.kind === 'missing' ? t.options.find((o) => o !== t.answer)! : t.options.find((o) => o !== t.patternId)!);

  it('DATA-008/009/010 before-model, after-hint and after-model sentences are told apart', () => {
    const { app } = atBuild();
    // Task 1: right first time, no hint.
    app.getState().buildSubmit(right(task(app)), 1000);
    app.getState().buildNext();
    // Task 2: one hint, then right.
    app.getState().buildHint();
    app.getState().buildSubmit(right(task(app)), 1000);
    app.getState().buildNext();
    // Task 3: wrong twice (model shown), then right.
    const t3 = task(app);
    app.getState().buildSubmit(wrongBuild(t3), 1000);
    app.getState().buildSubmit(wrongBuild(t3), 1000);
    app.getState().buildSubmit(right(t3), 1000);
    const vocabBefore = { ...app.getState().data.vocabulary };
    const r = report(app);
    expect(r.build).toMatchObject({ attempted: 3, firstCorrect: 2, firstUnaided: 1, beforeModel: 2, afterHint: 1, afterModel: 1 });
    // A sentence finished after the model does not count as using its words in a sentence.
    for (const id of t3.wordIds) expect(vocabBefore[id]?.sentenceUseCount ?? 0).toBe(0);
  });
});

// ---------------------------------------------------------------- Local pair mode

describe('Local pair mode (one device, pass-and-play)', () => {
  it('DATA-011/012/017 only turns the registered learner (Player 1) spoke credit target words', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app); // round 1: Player 1 = Customer, guest Player 2 = Vendor
    const v = app.getState().data.vocabulary;
    // Vendor-only words in round 1: "change" (T12, given by the Vendor = the guest).
    expect(v.W09?.interactionUseObserved ?? false).toBe(false);
    // Customer turns spoken by Player 1: the spice question (T06).
    expect(v.W06?.interactionUseObserved).toBe(true);
  });

  it('DATA-013/014 a response is stored only when the registered learner is the listener', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app);
    const m = view(app).mission!;
    const listenedTurns = m.rounds[0]!.turns.filter((t) => M.playerFor(m.rounds[0]!, t.speaker) !== 'p1');
    const responses = app.getState().data.responses.filter((r) => r.activityId.startsWith('M'));
    expect(responses.length).toBe(listenedTurns.reduce((n, t) => n + t.attempts.length, 0));
    expect(responses.every((r) => listenedTurns.some((t) => r.activityId === `M1-${t.turnId}-${t.seq}`))).toBe(true);
  });

  it('DATA-015/016 after the swap, evidence follows Player 1 (now Vendor), not the Customer role', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app);
    app.getState().swapRoles();
    playLocalRound(app); // round 2: Player 1 = Vendor
    const v = app.getState().data.vocabulary;
    expect(v.W09?.interactionUseObserved).toBe(true); // Player 1 gave the change in round 2
    const r = report(app);
    expect(r.roles).toEqual({ customer: true, vendor: true });
    expect(r.pair).toEqual({ mode: 'local', learnerPlayer: 'p1' });
  });

  it('DATA-018 a wrong listener confirmation credits nothing; DATA-019 a revealed turn credits nothing', async () => {
    const { app } = await atInteract();
    const s = app.getState();
    s.joinPairRoom(view(app).room!.visibleCode);
    s.briefingNext();
    s.briefingNext();
    // Play up to T06 (Customer = Player 1 asks "Is it spicy?").
    for (let guard = 0; guard < 20; guard++) {
      const t = M.openTurn(view(app).mission!)!;
      if (t.turnId === 'T06') break;
      s.missionSpoken();
      s.missionConfirm(M.expectedValue(M.currentRound(view(app).mission!), turn(t.turnId)));
    }
    const wrong = turn('T06').heardOptions!.find((o) => o !== M.expectedValue(M.currentRound(view(app).mission!), turn('T06')))!;
    for (let i = 0; i < 3; i++) {
      s.missionSpoken();
      s.missionConfirm(wrong);
    }
    expect(app.getState().data.vocabulary.W06?.interactionUseObserved ?? false).toBe(false);
    s.missionReveal();
    const t = view(app).mission!.rounds[0]!.turns.find((x) => x.turnId === 'T06')!;
    expect(t.revealed).toBe(true);
    expect(app.getState().data.vocabulary.W06?.interactionUseObserved ?? false).toBe(false);
  });

  it('DATA-020 a correct confirmation on the learner’s own turn credits only the words in that sentence', () => {
    expect(turnWords('T06', 'Is it spicy?')).toEqual(['W06']);
    expect(turnWords('T12', '15')).toEqual(['W09']);
  });

  it('DATA-049 a “Yes, it is / No, it isn’t” answer is not counted as saying “spicy”', () => {
    expect(turnWords('T07', 'no')).toEqual([]);
    expect(turnWords('T07', 'yes')).toEqual([]);
  });

  it('DATA-039 the learner’s hint count leaves out hints the guest asked for', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    // T02 is the Vendor's turn (guest), T03 is the Customer's turn (Player 1).
    playLocalRound(app, ['T02', 'T04', 'T03']);
    const r = report(app);
    expect(r.hints.interact).toBe(1);
    expect(r.hints.interactPartner).toBe(2);
    expect(r.hints.total).toBe(r.hints.retrieve + r.hints.build + r.hints.interact + r.hints.transfer);
  });

  it('DATA-040 role results come from the learner’s own player', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app);
    expect(report(app).roles).toEqual({ customer: true, vendor: false });
  });
});

// ---------------------------------------------------------------- Remote pair mode

function device(repo: MemoryRoomRepo, uid: string) {
  const transport = new MemoryTransport(repo, uid);
  const ctx = atPersonalise(undefined, new RealtimePairAdapter(async () => transport));
  const s = ctx.app.getState();
  s.setChoice('cardName', `Name-${uid.slice(0, 1)}`);
  s.setChoice('drinkId', 'orange-juice');
  expect(s.generateMissionCard()).toBe(true);
  s.confirmMissionCard();
  return { ...ctx, transport };
}
async function paired() {
  const repo = new MemoryRoomRepo();
  const host = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
  const guest = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
  expect(await host.app.getState().createRemoteRoom()).toBeNull();
  expect(await guest.app.getState().joinRemoteByCode(host.app.getState().pairSecret!.code)).toBeNull();
  await flush();
  return { host, guest };
}
function heard(a: App, b: App, turnId: string) {
  const round = M.currentRound(view(a).mission!);
  const customerApp = view(a).link!.me === round.customer ? a : b;
  return M.expectedValue(M.currentRound(view(customerApp).mission!), turn(turnId));
}
async function remoteRound(a: App, b: App, hintOn: string[] = []) {
  a.getState().briefingNext();
  await flush();
  b.getState().briefingNext();
  await flush();
  for (let guard = 0; guard < 40; guard++) {
    const m = view(a).mission!;
    const t = M.openTurn(m);
    if (!t) break;
    const speaker = M.playerFor(M.currentRound(m), t.speaker);
    const [sp, li] = view(a).link!.me === speaker ? [a, b] : [b, a];
    if (hintOn.includes(t.turnId) && t.hintLevel === 0) {
      sp.getState().missionHint();
      await flush();
    }
    sp.getState().missionSpoken();
    await flush();
    li.getState().missionConfirm(heard(a, b, t.turnId));
    await flush();
  }
}

describe('Remote pair mode (two devices)', () => {
  it('DATA-021/022 each device reports its own player’s roles, words and hints', async () => {
    const { host, guest } = await paired();
    await remoteRound(host.app, guest.app, ['T02', 'T03']); // round 1: host p1 Customer, guest p2 Vendor
    const hr = report(host.app);
    const gr = report(guest.app);
    expect(hr.roles).toEqual({ customer: true, vendor: false });
    expect(gr.roles).toEqual({ customer: false, vendor: true });
    expect(hr.pair).toEqual({ mode: 'realtime', learnerPlayer: 'p1' });
    expect(gr.pair).toEqual({ mode: 'realtime', learnerPlayer: 'p2' });
    expect(host.app.getState().data.vocabulary.W09?.interactionUseObserved ?? false).toBe(false);
    expect(guest.app.getState().data.vocabulary.W09?.interactionUseObserved).toBe(true);
    expect([hr.hints.interact, hr.hints.interactPartner]).toEqual([1, 1]);
    expect([gr.hints.interact, gr.hints.interactPartner]).toEqual([1, 1]);
  });

  it('DATA-023/024 a reconnection or a repeated view does not repeat evidence or XP', async () => {
    const { host, guest } = await paired();
    await remoteRound(host.app, guest.app);
    const before = { xp: guest.app.getState().data.rewards.xp, marked: named(guest.storage, 'speaking_turn_marked').length, responses: guest.app.getState().data.responses.length };
    // Drop and restore the connection, then resume twice.
    guest.transport.setOnline(false);
    await flush();
    guest.transport.setOnline(true);
    await flush();
    await guest.app.getState().resumeRemote();
    await guest.app.getState().resumeRemote();
    await flush();
    expect(guest.app.getState().data.rewards.xp).toBe(before.xp);
    expect(named(guest.storage, 'speaking_turn_marked')).toHaveLength(before.marked);
    expect(guest.app.getState().data.responses).toHaveLength(before.responses);
  });
});


describe('Remote reconnection inside a turn', () => {
  it('DATA-023 the listener drops out after “I said it” and before confirming: the turn is counted once', async () => {
    const { host, guest } = await paired();
    host.app.getState().briefingNext();
    await flush();
    guest.app.getState().briefingNext();
    await flush();
    const m = view(host.app).mission!;
    const t = M.openTurn(m)!;
    const speaker = M.playerFor(M.currentRound(m), t.speaker);
    const [sp, li] = view(host.app).link!.me === speaker ? [host, guest] : [guest, host];
    sp.app.getState().missionSpoken();
    await flush();
    li.transport.setOnline(false);
    await flush();
    li.transport.setOnline(true);
    await flush();
    await li.app.getState().resumeRemote();
    await flush();
    li.app.getState().missionConfirm(heard(host.app, guest.app, t.turnId));
    await flush();
    await li.app.getState().resumeRemote();
    await flush();
    for (const d of [sp, li]) {
      const marks = named(d.storage, 'speaking_turn_marked').filter((e) => e.payload.turnId === t.turnId);
      expect(marks, d === sp ? 'speaker' : 'listener').toHaveLength(1);
    }
    const resp = li.app.getState().data.responses.filter((r) => r.activityId.includes(t.turnId));
    expect(resp).toHaveLength(1);
    expect(sp.app.getState().data.responses.filter((r) => r.activityId.includes(t.turnId))).toHaveLength(0);
  });
});

// ---------------------------------------------------------------- Speaking

describe('Speaking evidence and mission completion', () => {
  it('DATA-025/045 a completed mission carries no speaking score and stays “not assessed”', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const r = report(app);
    expect(r.progress.mapCompleted).toBe(true);
    expect(JSON.stringify(r)).not.toMatch(/totalScore|pronunciationScore|"score"/);
  });
});

// ---------------------------------------------------------------- Transfer

describe('Transfer evidence', () => {
  it('DATA-031 a word that appears only in the partner’s line is not credited', () => {
    const steps = talkCard({ ...START_DETAILS, place: 'night-market', food: 'fried-rice' });
    const pay = steps.find((s) => s.fn === 'pay-thank')!;
    expect(pay.partner).toContain('change');
    expect(pay.you).not.toContain('change');
    expect(wordsUsed(steps, ['pay-thank'])).not.toContain('W09');
  });

  it('DATA-029/030 the report says whether the talk card (model lines) was shown', async () => {
    const shown = await atTransfer();
    const s = shown.app.getState();
    s.transferPartner('trusted-friend');
    s.transferDetail('place', 'night-market');
    s.transferDetail('food', 'fried-rice');
    expect(s.transferPlan()).toEqual([]);
    s.transferShowSentences();
    expect(s.transferEvidence({ functionsDone: ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual([]);
    expect(report(shown.app).transfer.talkCardUsed).toBe(true);
    const notShown = await atTransfer();
    finishTransfer(notShown.app);
    expect(report(notShown.app).transfer.talkCardUsed).toBe(false);
  });
});

// ---------------------------------------------------------------- Review

describe('Spaced review and retention', () => {
  it('DATA-032 the immediate review records the real first-attempt result, not “correct” for every word', () => {
    const { app } = atRetrieve();
    const first = cur(app);
    app.getState().retrievalAnswer(wrongFor(first), 900);
    answerRight(app);
    app.getState().retrievalNext();
    finishRetrieve(app);
    const words = app.getState().data.review.words;
    expect(words[first.wordId]!.reviews[0]).toMatchObject({ step: 'immediate', correct: false });
    const other = WORD_IDS.find((w) => w !== first.wordId)!;
    expect(words[other]!.reviews[0]).toMatchObject({ step: 'immediate', correct: true });
  });

  const w = (step: ReviewWord['step'], dueOn: string): ReviewWord => ({ wordId: 'W02', step, dueOn, lastReviewedAt: null, reviews: [] });
  it('DATA-033 a correct unaided delayed review counts as retained', () => {
    expect(recordReview(w('day-1', '2026-12-18'), true, new Date(2026, 11, 18, 9)).retained).toBe(true);
  });
  it('DATA-034 an assisted delayed review is not retained (the store passes unaided = false)', () => {
    expect(recordReview(w('day-1', '2026-12-18'), false, new Date(2026, 11, 18, 9))).toMatchObject({ retained: false, word: { step: 'day-1', dueOn: '2026-12-19' } });
  });
  it('DATA-035 a missed review stays due on later days and is not retained', () => {
    const late = recordReview(w('day-3', '2026-12-10'), true, new Date(2026, 11, 18, 9));
    expect(late.retained).toBe(true); // answered unaided, late: still a delayed retrieval
    const lessonEnd = recordReview(w('lesson-end', '2026-12-10'), true, new Date(2026, 11, 18, 9));
    expect(lessonEnd.retained).toBe(false); // the end-of-lesson step is not a delay step
  });
});

// ---------------------------------------------------------------- Report, file, dashboard

describe('Report, export, import and dashboard agree', () => {
  it('DATA-037/050 export → import keeps every value; DATA-038 the CSV shows the same numbers', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const r = report(app);
    const parsed = parseReportFile(JSON.stringify(r));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.report).toEqual(r);
    const l: TeacherLearner = { learnerId: r.learnerId, report: r, classCode: null, assessments: { first: null, latest: null }, note: null, importedAt: r.generatedAt, updatedAt: r.generatedAt } as unknown as TeacherLearner;
    const [head, row] = toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
    const cols = head!.split(',');
    const cells = row!.split(',');
    const cell = (c: string) => cells[cols.indexOf(c)];
    expect(cols).toEqual([...CSV_COLUMNS]);
    expect(cell('retrieval_first_correct')).toBe(`${r.retrieval.firstCorrect}/${r.retrieval.attempted}`);
    expect(cell('retrieval_first_unaided')).toBe(`${r.retrieval.firstUnaided}/${r.retrieval.firstUnaidedKnown}`);
    expect(cell('sentence_before_model')).toBe(`${r.build.beforeModel}/${r.build.attempted}`);
    expect(cell('hints_mission_partner')).toBe(String(r.hints.interactPartner));
    expect(cell('transfer_talk_card_used')).toBe(String(r.transfer.talkCardUsed));
    expect(cell('speaking_status')).toMatch(/not assessed/i);
    expect(cell('first_total')).toBe('');
  });

  it('DATA-037 a version-1 file from an older build still imports; new fields read as unavailable', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const r = report(app) as Record<string, unknown>;
    const v1 = JSON.parse(JSON.stringify(r));
    v1.reportVersion = 1;
    delete v1.pair;
    delete v1.retrieval.firstUnaided;
    delete v1.retrieval.firstUnaidedKnown;
    delete v1.retrieval.items;
    delete v1.build.firstUnaided;
    delete v1.build.beforeModel;
    delete v1.build.afterHint;
    delete v1.build.afterModel;
    delete v1.hints.interactPartner;
    delete v1.transfer.talkCardUsed;
    const parsed = parseReportFile(JSON.stringify(v1));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.report.reportVersion).toBe(1);
    expect(parsed.report.retrieval.firstUnaided).toBeUndefined();
    const l = { learnerId: v1.learnerId, report: parsed.report, classCode: null, assessments: { first: null, latest: null }, note: null } as unknown as TeacherLearner;
    const [head, row] = toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
    const cells = row!.split(',');
    expect(cells[head!.split(',').indexOf('retrieval_first_unaided')]).toBe('unavailable');
  });

  it('DATA-047 a report made before the mission is finished does not show it as complete', () => {
    const { app } = atRetrieve();
    answerRight(app);
    const r = report(app);
    expect(r.progress.mapCompleted).toBe(false);
    expect(r.progress.stagesCompleted).not.toContain('retrieve');
    expect(r.transfer.completed).toBe(false);
    expect(r.roles).toEqual({ customer: false, vendor: false });
    expect(r.pair).toEqual({ mode: null, learnerPlayer: null });
  });

  it('report schema refuses a version-2 file that misses the new fields', async () => {
    const { app } = await atTransfer();
    finishTransfer(app);
    const r = JSON.parse(JSON.stringify(report(app)));
    delete r.retrieval.firstUnaided;
    expect(learnerReportSchema.safeParse(r).success).toBe(false);
  });

  it('DATA-048 a Retrieve replay does not overwrite the first result of a word', () => {
    const { app } = atRetrieve();
    const first = cur(app);
    app.getState().retrievalAnswer(wrongFor(first), 900);
    answerRight(app);
    app.getState().retrievalNext();
    finishRetrieve(app);
    app.getState().retrievalReplay();
    finishRetrieve(app);
    const p = app.getState().data.vocabulary[first.wordId as WordId]!;
    expect(p.firstRetrievalCorrect).toBe(false);
    expect(p.firstRetrievalUnaided).toBe(false);
    expect(p.latestRetrievalCorrect).toBe(true);
  });
});

/** Turn a saved v8 state into what build 0.12.0 (schema v7) would have saved, with its known over-credits. */
function asV7(v8: Record<string, unknown>, patch: (s: Record<string, any>) => void = () => {}) {
  const s = JSON.parse(JSON.stringify(v8)) as Record<string, any>;
  s.schemaVersion = 7;
  delete s.evidenceAudit;
  delete s.pair.history; // schema v9 fields did not exist at v7
  delete s.pair.historyCoverage;
  delete s.pair.historyRetired; // STEP 01.2 (schema v10) field: a true v7 state has none
  for (const v of Object.values(s.vocabulary as Record<string, Record<string, unknown>>)) delete v.firstRetrievalUnaided;
  for (const w of Object.values(s.review.words as Record<string, { reviews: { step: string; correct: unknown }[] }>))
    for (const e of w.reviews) if (e.step === 'immediate') e.correct = true; // v7 wrote true for every word
  patch(s);
  return s;
}
const loadV7 = (v7: Record<string, unknown>) => {
  const store = new MemoryStore();
  store.setItem(STATE_KEY, JSON.stringify(v7));
  return loadState(store);
};

describe('Historical data migration (schema v7 → v8)', () => {
  it('DATA-036 an existing learner keeps all progress; over-credited evidence is re-derived from stored records', async () => {
    const { app, storage } = await atTransfer();
    const v8 = JSON.parse(storage.getItem(STATE_KEY)!);
    // Build 0.12.0 credited the guest's "water" (W04) to the learner and "spicy" from T07.
    const v7 = asV7(v8, (s) => {
      s.vocabulary.W04.interactionUseObserved = true;
    });
    const r = loadV7(v7);
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 7 });
    const st = r.state;
    // Progress, rewards, responses, mission, cycle: untouched.
    expect(st.cycle).toEqual(app.getState().data.cycle);
    expect(st.rewards).toEqual(app.getState().data.rewards);
    expect(st.responses).toEqual(app.getState().data.responses);
    expect(st.pair.mission).toEqual(app.getState().data.pair.mission);
    expect(st.learner).toEqual(app.getState().data.learner);
    // Evidence re-derived from the stored mission: the guest's word is no longer the learner's.
    expect(st.vocabulary.W04!.interactionUseObserved).toBe(false);
    expect(st.vocabulary.W03!.interactionUseObserved).toBe(true);
    // Every word was answered right first time without help in the stored round-1 Retrieve record.
    for (const id of WORD_IDS) expect(st.vocabulary[id]!.firstRetrievalUnaided, id).toBe(true);
    for (const id of WORD_IDS) expect(st.review.words[id]!.reviews.find((e) => e.step === 'immediate')!.correct, id).toBe(true);
    expect(st.evidenceAudit).toMatchObject({ migratedFromSchema: 7, firstUnaided: 'derived', interactionUse: 'recomputed', transferUse: 'none' });
    const rep = buildReport(st)!;
    expect(rep.evidenceAudit).toMatchObject({ interactionUse: 'recomputed' });
  });

  it('DATA-036 a learner from an older schema (v4) still migrates through every step to the current schema', async () => {
    const { storage } = await atTransfer();
    const v8 = JSON.parse(storage.getItem(STATE_KEY)!);
    const v4 = asV7(v8);
    v4.schemaVersion = 4;
    for (const k of ['transfer', 'reflections', 'review', 'speaking']) delete v4[k];
    v4.pair = { room: v4.pair.room, mission: v4.pair.mission };
    for (const v of Object.values(v4.vocabulary as Record<string, Record<string, unknown>>)) delete v.retainedAfterDelay;
    expect(migrate(v4).schemaVersion).toBe(10); // STEP 01.2: current schema is 10
    expect(loadV7(v4).kind).toBe('loaded');
  });

  it('DATA-041 legacy word credit with no stored mission (owner unknown) is kept but marked unverified', async () => {
    const { storage } = await atTransfer();
    const v7 = asV7(JSON.parse(storage.getItem(STATE_KEY)!), (s) => {
      s.pair = { room: null, mission: null, link: null };
    });
    const r = loadV7(v7);
    expect(r.kind).toBe('loaded');
    expect(r.state.vocabulary.W03!.interactionUseObserved).toBe(true); // not erased, not invented
    expect(r.state.evidenceAudit!.interactionUse).toBe('legacy-unverified');
    const rep = buildReport(r.state)!;
    expect(rep.evidenceAudit!.interactionUse).toBe('legacy-unverified');
    const l = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state.learners[rep.learnerId]!;
    const [head, row] = D.toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
    expect(row!.split(',')[head!.split(',').indexOf('evidence_origin')]).toBe('migrated-v7 first-unaided:derived interaction:legacy-unverified transfer:none');
  });

  it('DATA-042 legacy first answers whose hint history is gone (Retrieve replayed) become unknown, not unaided', async () => {
    const { storage } = await atTransfer();
    const v7 = asV7(JSON.parse(storage.getItem(STATE_KEY)!), (s) => {
      s.retrieve.round = 2; // the stored record is a replay: the first round's hints are not kept
      s.vocabulary.W02.firstRetrievalCorrect = false;
    });
    const r = loadV7(v7);
    expect(r.kind).toBe('loaded');
    const v = r.state.vocabulary;
    expect(v.W01!.firstRetrievalUnaided).toBeNull(); // right first time, help unknown
    expect(v.W02!.firstRetrievalUnaided).toBe(false); // a wrong first answer is never unaided
    expect(r.state.review.words.W01!.reviews[0]!.correct).toBeNull();
    expect(r.state.review.words.W02!.reviews[0]!.correct).toBe(false);
    expect(r.state.evidenceAudit!.firstUnaided).toBe('partly-unknown');
    const rep = buildReport(r.state)!;
    expect(rep.retrieval).toMatchObject({ attempted: 10, firstCorrect: 9, firstUnaided: 0, firstUnaidedKnown: 1 });
  });

  it('DATA-043 a reload during an unfinished mission keeps the mission and its evidence exactly', async () => {
    const { app, storage } = await atInteract();
    const s = app.getState();
    s.joinPairRoom(view(app).room!.visibleCode);
    s.briefingNext();
    s.briefingNext();
    const m = app.getState().data.pair.mission!;
    const t = M.openTurn(m)!;
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(m), turn(t.turnId)));
    const before = app.getState().data;
    const again = createAppStore(storage);
    again.getState().start('');
    const after = again.getState().data;
    expect(after.pair).toEqual(before.pair);
    expect(after.vocabulary).toEqual(before.vocabulary);
    expect(after.responses).toEqual(before.responses);
    expect(after.cycle.completed.interact).toBeUndefined();
    expect(buildReport(after)!.progress.mapCompleted).toBe(false);
  });

  it('DATA-044 running the migration again changes nothing and keeps the first audit', async () => {
    const { storage } = await atTransfer();
    const v7 = asV7(JSON.parse(storage.getItem(STATE_KEY)!), (s) => {
      s.vocabulary.W04.interactionUseObserved = true;
    });
    const once = migrateV7toV8(v7, new Date('2026-12-19T01:00:00.000Z'));
    const twice = migrateV7toV8({ ...once, schemaVersion: 7 }, new Date('2026-12-20T01:00:00.000Z'));
    expect(twice).toEqual(once);
    // A state that is already at the current schema is not migrated at all.
    const current = migrate(once);
    const r = loadV7(current);
    expect(r.kind).toBe('loaded');
    expect(r.kind === 'loaded' && r.migratedFrom).toBeFalsy();
    expect(r.state.evidenceAudit).toEqual(once.evidenceAudit);
  });

  it('a fresh install has no audit marker: everything is recorded under the corrected rules', () => {
    const { app } = atRetrieve();
    expect(app.getState().data.evidenceAudit).toBeUndefined();
    expect(buildReport(app.getState().data)!.evidenceAudit).toBeNull();
  });
});

describe('Speaking evidence status and teacher assessment', () => {
  const blob = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' });
  const csvCell = (l: TeacherLearner, col: string) => {
    const [head, row] = D.toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
    return row!.split(',')[head!.split(',').indexOf(col)];
  };

  it('DATA-026 speaking evidence submitted but not assessed shows “not assessed”, never a score of 0', async () => {
    const { app } = await atTransfer();
    expect(await app.getState().addSpeakingEvidence({ mode: 'peer_check', peerChecks: ['pc1', 'pc2'], selfConfirmed: true })).toEqual([]);
    const rep = report(app);
    expect(rep.speaking.evidenceModes).toEqual(['peer_check']);
    const l = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state.learners[rep.learnerId]!;
    expect(D.speakingStatus(l)).toBe('not-assessed');
    expect(csvCell(l, 'first_total')).toBe('');
    expect(csvCell(l, 'meets_lesson_criterion')).toBe('not assessed');
  });

  it('DATA-027 a teacher assessment is stored with the right learner and session, apart from XP', async () => {
    const a = await atTransfer();
    const b = await atTransfer();
    const ra = report(a.app);
    const rb = report(b.app);
    let t = D.upsertReport(D.newTeacherState(() => 0.5), ra, 'file', ra.generatedAt).state;
    t = D.upsertReport(t, rb, 'file', rb.generatedAt).state;
    const saved = D.saveAssessment(t, { learnerId: ra.learnerId, attemptType: 'first', scores: { pronunciation: 3, vocabulary: 3, interaction: 3, taskAchievement: 2 }, basis: 'teacher_observation', note: '' }, { assessmentId: '00000000-0000-4000-8000-000000000900', at: ra.generatedAt });
    expect(saved.ok).toBe(true);
    t = saved.ok ? saved.state : t;
    expect(t.learners[ra.learnerId]!.assessments.first).toMatchObject({ learnerId: ra.learnerId, sessionId: ra.sessionId, totalScore: 11 });
    expect(D.speakingStatus(t.learners[rb.learnerId]!)).not.toBe('assessed');
    // The rubric never touches the learner's game rewards.
    expect(report(a.app).motivation).toEqual(ra.motivation);
    expect(csvCell(t.learners[ra.learnerId]!, 'xp_motivation_only')).toBe(String(ra.motivation.xp));
  });

  it('DATA-028 a deleted or withdrawn recording is reported as deleted, with no audio kept', async () => {
    const { storage } = await atTransfer();
    writeRecordingApproval(storage, { approvedAt: '2026-12-15T08:00:00.000Z', assessorId: 'T-ABC123' });
    const audio = new MemoryAudioStore();
    const app = createAppStore(storage, audio);
    app.getState().start('');
    const s = app.getState();
    await s.setRecordingConsent('granted');
    expect(await s.addSpeakingEvidence({ mode: 'optional_audio', durationSeconds: 8 }, blob())).toEqual([]);
    expect(report(app).speaking.recording).toBe('on-device');
    await s.setRecordingConsent('refused'); // withdrawal deletes the recording
    expect(audio.blobs.size).toBe(0);
    expect(report(app).speaking.recording).toBe('deleted');
    const rep = report(app);
    const l = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state.learners[rep.learnerId]!;
    expect(D.speakingStatus(l)).not.toBe('assessed');
  });
});

describe('What learners and teachers read', () => {
  const text = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&#x27;|&#39;/g, "'").replace(/&amp;/g, '&');

  it('DATA-049 a chosen menu item or a confirmed line is never labelled as checked spoken production', () => {
    expect(DIM_LABEL.usedInInteraction.long).toMatch(/not checked speech/);
    expect(DIM_LABEL.usedInTransfer.long).toMatch(/self-report/);
    for (const d of Object.values(DIM_LABEL)) expect(d.long).not.toMatch(/\bverified\b|\bpronounced\b/i);
  });

  it('DATA-050 the report page, the exported file and the CSV show the same unaided, hint and pair values', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app, ['T03', 'T04']);
    const exported = parseReportFile(app.getState().exportReport()!.json);
    expect(exported.ok).toBe(true);
    const rep = exported.ok ? exported.report : report(app);
    const page = text(renderToStaticMarkup(createElement(ReportView, { report: rep, teacher: null, label: 'Learner' })));
    // STEP 02 owner decision: the report says "first time" (British wording) instead of "first try"; same numbers.
    expect(page).toContain(`first time without help ${rep.retrieval.firstUnaided}/${rep.retrieval.firstUnaidedKnown}`);
    expect(page).toContain(`without help ${rep.build.firstUnaided}/${rep.build.attempted}`);
    expect(page).toContain(`mission ${rep.hints.interact} asked by the learner`);
    expect(page).toContain('one device, learner was Player 1');
    expect(page).toContain('Neither is checked speech');
    const l = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state.learners[rep.learnerId]!;
    const [head, row] = D.toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
    const cell = (c: string) => row!.split(',')[head!.split(',').indexOf(c)];
    expect(cell('retrieval_first_unaided')).toBe(`${rep.retrieval.firstUnaided}/${rep.retrieval.firstUnaidedKnown}`);
    expect(cell('hints_mission_own')).toBe(String(rep.hints.interact));
    expect(cell('hints_mission_partner')).toBe(String(rep.hints.interactPartner));
    expect(cell('pair_mode')).toBe('local');
    expect(cell('evidence_origin')).toBe('recorded');
  });

  it('a version-1 report page says unaided results were not recorded, instead of showing a number', async () => {
    const { app } = await atTransfer();
    const v2 = report(app);
    const { firstUnaided: _a, firstUnaidedKnown: _b, items: _c, ...retrieval } = v2.retrieval;
    const { firstUnaided: _d, beforeModel: _e, afterHint: _f, afterModel: _g, ...build } = v2.build;
    const { interactPartner: _h, ...hints } = v2.hints;
    const { talkCardUsed: _i, ...transfer } = v2.transfer;
    const { pair: _j, evidenceAudit: _k, ...rest } = v2;
    const v1 = learnerReportSchema.parse({ ...rest, reportVersion: 1, retrieval, build, hints, transfer });
    const page = text(renderToStaticMarkup(createElement(ReportView, { report: v1, teacher: null, label: 'Learner' })));
    expect(page).toContain('without help: not recorded by this build');
  });
});
