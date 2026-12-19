/**
 * SWW-DEV-001A · STEP 01.1: provisional support classification, unaided column, repeated mission
 * attempts (DATA-048) and the SWW-051 … SWW-075 regression cases.
 *
 * Synthetic learners, partners and devices only. Repeated missions use the real store actions
 * (join, turns, swap, replay, reload); remote cases use the in-memory realtime adapter, which runs the
 * same room rules as the Edge Function (a simulation, not the live backend).
 */
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import * as R from '../../src/learning/retrieval/retrieval';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import { MAP01_SUPPORT_RULE } from '../../src/missions/map01-canteen/support';
import { classifySupport, unaidedText, SUPPORT_LABEL } from '../../src/learning/support/supportStatus';
import { buildReport, parseReportFile, supportOf, type LearnerReport } from '../../src/report/report';
import * as D from '../../src/teacher/dashboard';
import { STATE_KEY, loadState, migrate } from '../../src/storage/persist';
import { RealtimePairAdapter } from '../../src/pair/realtime/adapter';
import { MemoryRoomRepo, MemoryTransport } from '../../src/pair/realtime/memory';
import { atInteract, atPersonalise, MemoryStore, named, type App } from './flowHelpers';

const view = (a: App) => a.getState().data.pair;
const flush = async () => {
  for (let i = 0; i < 6; i++) await new Promise((r) => setTimeout(r, 0));
};
const T = (min: number) => new Date(Date.UTC(2026, 11, 19, 3, min));
const rule = MAP01_SUPPORT_RULE;
const cls = (attempted: number, known: number | undefined, unaided: number | undefined) => classifySupport({ attempted, known, unaided }, rule);

function csvRow(l: D.TeacherLearner) {
  const [head, row] = D.toCsv([l], { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
  const cols = head!.split(',');
  const cells = row!.split(',');
  return (c: string) => cells[cols.indexOf(c)];
}
const importOne = (rep: LearnerReport, s = D.newTeacherState(() => 0.5)) => D.upsertReport(s, rep, 'file', rep.generatedAt).state;

/** Play the open round on one device. `hintOn`: turn ids where the speaker asks one hint first. `stopAfter`: turns to play. */
function playLocalRound(app: App, hintOn: string[] = [], stopAfter = 99) {
  const s = app.getState();
  const r = M.currentRound(view(app).mission!);
  if (r.briefing !== 'done') {
    s.briefingNext();
    s.briefingNext();
  }
  for (let n = 0; n < stopAfter; n++) {
    const m = view(app).mission!;
    const t = M.openTurn(m);
    if (!t) break;
    if (hintOn.includes(t.turnId) && t.hintLevel === 0) s.missionHint();
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(view(app).mission!), turn(t.turnId)));
  }
}
function playLocalMission(app: App, hintOn: string[] = []) {
  app.getState().joinPairRoom(view(app).room!.visibleCode);
  playLocalRound(app, hintOn);
  app.getState().swapRoles();
  playLocalRound(app, hintOn);
  expect(view(app).mission!.completedAt).not.toBeNull();
}
// ---------------------------------------------------------------- Owner decision 01

describe('Provisional support classification (owner decision 01)', () => {
  const cases: [string, number, string][] = [
    ['SWW-051', 10, 'highly-independent'],
    ['SWW-052', 9, 'highly-independent'],
    ['SWW-053', 8, 'independent'],
    ['SWW-054', 7, 'developing'],
    ['SWW-055', 6, 'developing'],
    ['SWW-056', 5, 'needs-support'],
    ['SWW-057', 4, 'needs-support'],
    ['SWW-058', 3, 'needs-more-support'],
    ['SWW-059', 0, 'needs-more-support'],
  ];
  for (const [id, n, status] of cases)
    it(`${id} ${n}/10 unaided with complete evidence → ${status}`, () => {
      const r = cls(10, 10, n);
      expect(r.status).toBe(status);
      expect(unaidedText(r)).toBe(`${n}/10`);
      expect(r.practiceSuggested).toBe(n < 8);
    });

  it('SWW-060 six words done (6/6 unaided), four not attempted → Not Enough Data, never Highly Independent', () => {
    const r = cls(6, 6, 6);
    expect(r.status).toBe('not-enough-data');
    expect(r.practiceSuggested).toBe(false);
    expect(unaidedText(r)).toBe('6/6 known · 4 not attempted');
  });

  it('SWW-061 ten attempts, two with unknown (legacy) help history → Not Enough Data; unknown is neither aided nor unaided', () => {
    const r = cls(10, 8, 8);
    expect(r.status).toBe('not-enough-data');
    expect(r).toMatchObject({ unaided: 8, known: 8, unknown: 2, notAttempted: 0 });
    expect(unaidedText(r)).toBe('8/8 known · 2 unknown');
    expect(cls(10, undefined, undefined).status).toBe('unavailable');
  });

  it('the denominator is the 10 unique words from the map rule, not the 15 practice items; bands are percentages', () => {
    expect(rule.totalWords).toBe(WORD_IDS.length);
    // A future map with 20 words would use the same percentages: 18/20 = 90%.
    expect(classifySupport({ attempted: 20, known: 20, unaided: 18 }, { ...rule, totalWords: 20 }).status).toBe('highly-independent');
    expect(classifySupport({ attempted: 20, known: 20, unaided: 15 }, { ...rule, totalWords: 20 }).status).toBe('developing');
  });

  it('SWW-062 a hint before the first correct answer: First Attempt Correct true, Unaided false; a retry never replaces it', () => {
    const storage = new MemoryStore();
    const app = createAppStore(storage);
    const s = app.getState();
    s.start('');
    s.createLearner({ languageLevel: 'A2' });
    s.acknowledgeBriefing();
    for (const id of WORD_IDS) s.openWordCard(id);
    s.ensureRetrieve();
    const it0 = R.currentItem(app.getState().data.retrieve!)!;
    s.retrievalHint();
    s.retrievalAnswer(it0.type === 'typed-recall' ? word(it0.wordId).en : it0.wordId, 1200);
    const v = app.getState().data.vocabulary[it0.wordId]!;
    expect(v.firstRetrievalCorrect).toBe(true);
    expect(v.firstRetrievalUnaided).toBe(false);
    const rep = buildReport(app.getState().data)!;
    expect(rep.retrieval).toMatchObject({ attempted: 1, firstCorrect: 1, firstUnaided: 0, firstUnaidedKnown: 1 });
    expect(supportOf(rep).status).toBe('not-enough-data'); // 9 words not attempted yet: no judgement
  });

  it('accessibility support (audio fallback to text) is not instructional help', () => {
    const r0 = { round: 1, seed: 1, index: 0, finishedAt: null, records: {}, items: [{ id: 'x', wordId: 'W01' as const, type: 'audio-to-word' as const, options: ['W01', 'W02'] as ('W01' | 'W02')[], revisit: false }] };
    const fallback = R.chooseAudioFallback(r0 as never);
    expect(R.recordOf(fallback, 'x')).toMatchObject({ audioFallback: true, hintLevel: 0 });
  });

  it('SWW-073 missing values stay words, not zero, in the CSV and on screen', async () => {
    const { app } = atPersonalise();
    const rep = buildReport(app.getState().data)!;
    // Remove the unaided record, as for a version-1 file.
    const { firstUnaided: _a, firstUnaidedKnown: _b, items: _c, ...retrieval } = rep.retrieval;
    const { firstUnaided: _d, beforeModel: _e, afterHint: _f, afterModel: _g, ...build } = rep.build;
    const { interactPartner: _h, ...hints } = rep.hints;
    const { talkCardUsed: _i, ...transfer } = rep.transfer;
    const { pair: _j, evidenceAudit: _k, missions: _l, ...rest } = rep;
    const v1 = { ...rest, reportVersion: 1 as const, retrieval, build, hints, transfer };
    const cell = csvRow(importOne(v1 as LearnerReport).learners[rep.learnerId]!);
    for (const c of ['retrieval_first_unaided', 'sentence_first_unaided', 'hints_mission_partner', 'mission_attempts', 'support_rule']) expect(cell(c), c).toBe('unavailable');
    expect(cell('support_status')).toBe('Unavailable');
    // A learner with nothing done yet: "not attempted" / "not started", never 0/0.
    const fresh = createAppStore(new MemoryStore());
    fresh.getState().start('');
    fresh.getState().createLearner({ languageLevel: 'A2' });
    const r0 = buildReport(fresh.getState().data)!;
    const c0 = csvRow(importOne(r0).learners[r0.learnerId]!);
    expect(c0('retrieval_first_unaided')).toBe('not attempted');
    expect(c0('sentence_first_unaided')).toBe('not attempted');
    expect(c0('pair_mode')).toBe('not started');
    expect(c0('support_status')).toBe('Not Enough Data');
    expect(c0('mission_attempts')).toBe('0'); // a real zero: no attempt kept
  });
});

// ---------------------------------------------------------------- Owner decision 02

describe('Unaided column: report, dashboard, CSV, JSON (owner decision 02)', () => {
  it('SWW-063 / SWW-064 / SWW-065 the same unaided values and status in the report, dashboard, CSV and after JSON export → import', async () => {
    const { app } = atPersonalise();
    // Make two words first-wrong and one first-hinted, through the stored first-attempt fields.
    const d = app.getState().data;
    const v = { ...d.vocabulary };
    v.W01 = { ...v.W01!, firstRetrievalCorrect: false, firstRetrievalUnaided: false };
    v.W02 = { ...v.W02!, firstRetrievalCorrect: false, firstRetrievalUnaided: false };
    v.W03 = { ...v.W03!, firstRetrievalUnaided: false };
    app.setState({ data: { ...d, vocabulary: v } });
    const json = app.getState().exportReport()!.json;
    const parsed = parseReportFile(json);
    expect(parsed.ok).toBe(true);
    const rep = parsed.ok ? parsed.report : (null as never);
    expect(rep.retrieval).toMatchObject({ attempted: 10, firstCorrect: 8, firstUnaided: 7, firstUnaidedKnown: 10, latestCorrect: 10 });
    const s = supportOf(rep);
    expect(s.status).toBe('developing');
    const l = importOne(rep).learners[rep.learnerId]!;
    const cell = csvRow(l);
    expect(cell('retrieval_first_correct')).toBe('8/10');
    expect(cell('retrieval_first_unaided')).toBe('7/10');
    expect(cell('retrieval_latest_correct')).toBe('10/10');
    expect(cell('support_status')).toBe('Developing');
    expect(cell('support_rule')).toBe('map01-provisional-v1');
    expect(D.supportReasons(l)).toContain('retrieval'); // below 80%: practice suggested, nothing blocked
    expect(SUPPORT_LABEL[supportOf(l.report).status]).toBe('Developing');
    expect(unaidedText(supportOf(l.report))).toBe('7/10');
  });
});

// ---------------------------------------------------------------- Owner decision 03 + DATA-048

describe('Repeated Lunch Mission attempts (owner decision 03, DATA-048)', () => {
  it('DATA-048 / SWW-066 / SWW-067 / SWW-068 / SWW-070 two missions, reload between: first mission and first results kept, partner evidence apart, report → teacher → CSV agree', async () => {
    // 1–2. Synthetic learner with initial evidence (Stages 1–5 done).
    const { app, storage } = await atInteract();
    const firstResults = () => Object.fromEntries(WORD_IDS.map((w) => [w, [app2().getState().data.vocabulary[w]!.firstRetrievalCorrect, app2().getState().data.vocabulary[w]!.firstRetrievalUnaided]]));
    let current = app;
    const app2 = () => current;
    const before = firstResults();
    // 3–4. First mission, both roles; the GUEST (Player 2) asks hints in round 1, the learner in round 2.
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    const attempt1Id = view(app).room!.roomId;
    playLocalRound(app, ['T02', 'T04', 'T09']); // round 1: P1 Customer, guest P2 Vendor
    app.getState().swapRoles();
    expect(view(app).mission!.rounds).toHaveLength(2); // SWW-067: the swap is round 2 of the SAME attempt
    expect(view(app).room!.roomId).toBe(attempt1Id);
    playLocalRound(app, ['T03']);
    // 5. Capture the first mission's evidence.
    const r1 = buildReport(app.getState().data, T(1))!;
    expect(r1.missions!.attempts).toHaveLength(1);
    const a1 = r1.missions!.attempts[0]!;
    expect(a1).toMatchObject({ attemptId: attempt1Id, status: 'completed', learnerPlayer: 'p1', roundsPlayed: 2, roles: { customer: true, vendor: true } });
    // 6–7. Save and reload: no new attempt, no duplicate history (SWW-068).
    current = createAppStore(storage);
    current.getState().start('');
    expect(buildReport(current.getState().data, T(1))!.missions).toEqual(r1.missions);
    expect(view(current).history).toEqual([]);
    // 8. A deliberate replay: the finished attempt is archived once, then a new room = a new attempt.
    expect(current.getState().replayMission()).toBe(true);
    expect(view(current).history).toHaveLength(1);
    expect(view(current).history[0]).toEqual({ ...a1, status: 'completed' });
    expect(named(storage, 'mission_attempt_archived')).toHaveLength(1);
    await current.getState().createPairRoom();
    current.getState().joinPairRoom(view(current).room!.visibleCode);
    const attempt2Id = view(current).room!.roomId;
    expect(attempt2Id).not.toBe(attempt1Id);
    // 9–10. Part of round 1; the current role is Customer for Player 1 again (round 1 of attempt 2).
    playLocalRound(current, [], 3);
    const mid = buildReport(current.getState().data, T(2))!;
    expect(M.currentRound(view(current).mission!).customer).toBe('p1');
    expect(mid.missions).toMatchObject({ firstAttemptId: attempt1Id, latestStartedAttemptId: attempt2Id, latestCompletedAttemptId: attempt1Id });
    expect(mid.missions!.attempts[1]).toMatchObject({ status: 'in-progress', roundsPlayed: 1 });
    expect(mid.roles).toEqual({ customer: true, vendor: true }); // cumulative over attempts, not wiped
    // 11–12. Finish the second mission.
    playLocalRound(current, ['T06']);
    current.getState().swapRoles();
    playLocalRound(current);
    const r2 = buildReport(current.getState().data, T(3))!;
    // 13. The first mission is preserved exactly.
    expect(r2.missions!.attempts[0]).toEqual(a1);
    expect(r2.missions!.attempts.map((a) => a.status)).toEqual(['completed', 'completed']);
    expect(r2.missions!.latestCompletedAttemptId).toBe(attempt2Id);
    // First-attempt vocabulary results never change because of a mission replay.
    expect(firstResults()).toEqual(before);
    // 14. Partner evidence stays apart (SWW-070): guest hints counted as partner hints only; the guest's words are not the learner's.
    expect(a1.partnerHints).toBeGreaterThan(0);
    expect(r2.hints.interact).toBe(r2.missions!.attempts.reduce((n, a) => n + a.learnerHints, 0));
    expect(r2.hints.interactPartner).toBe(r2.missions!.attempts.reduce((n, a) => n + a.partnerHints, 0));
    expect(r2.hints.total).toBe(r2.hints.retrieve + r2.hints.build + r2.hints.interact + r2.hints.transfer);
    for (const a of r2.missions!.attempts) expect(a.wordsCredited).not.toContain('W04'); // "water": the guest's order
    expect(current.getState().data.vocabulary.W04!.interactionUseObserved).toBe(false);
    // SWW-074: the best attempt is named for ONE metric and never overwrites first or latest.
    const best = r2.missions!.best!;
    expect(best.metric).toBe('learnerTurnsUnaided');
    expect(best.value).toBe(Math.max(...r2.missions!.attempts.map((a) => a.learnerTurnsUnaided)));
    expect(r2.missions!.firstAttemptId).toBe(attempt1Id);
    expect(r2.missions!.latestCompletedAttemptId).toBe(attempt2Id);
    // 15–18. Teacher import: newer report replaces the older; individual values intact.
    let t = importOne(r1);
    t = D.upsertReport(t, r2, 'file', r2.generatedAt).state;
    const l = t.learners[r2.learnerId]!;
    expect(l.report.missions).toEqual(r2.missions);
    expect(l.report.roles).toEqual({ customer: true, vendor: true });
    // 19–20. CSV agrees with the teacher view.
    const cell = csvRow(l);
    expect(cell('mission_attempts')).toBe('2');
    expect(cell('mission_attempts_completed')).toBe('2');
    expect(cell('mission_history_coverage')).toBe('complete');
    expect(cell('hints_mission_own')).toBe(String(l.report.hints.interact));
    expect(cell('hints_mission_partner')).toBe(String(l.report.hints.interactPartner));
    expect(cell('customer_role_completed')).toBe('true');
    // Exactly one archived event per finished attempt so far (attempt 2 is still current).
    expect(named(storage, 'mission_attempt_archived')).toHaveLength(1);
  });

  it('SWW-069 an incomplete second mission (and a reload during it) does not erase or replace the completed first one', async () => {
    const { app, storage } = await atInteract();
    playLocalMission(app);
    const firstId = view(app).room!.roomId;
    expect(app.getState().replayMission()).toBe(true);
    await app.getState().createPairRoom();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app, [], 2);
    const again = createAppStore(storage);
    again.getState().start('');
    const rep = buildReport(again.getState().data, T(5))!;
    expect(rep.missions!.attempts.map((a) => a.status)).toEqual(['completed', 'in-progress']);
    expect(rep.missions!.latestCompletedAttemptId).toBe(firstId);
    expect(rep.roles).toEqual({ customer: true, vendor: true });
    expect(rep.progress.stagesCompleted).toContain('interact'); // nothing taken away
  });

  it('replay is refused while a mission is unfinished on one device, and nothing is reset by a replay', async () => {
    const { app } = await atInteract();
    app.getState().joinPairRoom(view(app).room!.visibleCode);
    playLocalRound(app, [], 2);
    expect(app.getState().replayMission()).toBe(false);
    playLocalRound(app);
    app.getState().swapRoles();
    playLocalRound(app);
    const before = app.getState().data;
    expect(app.getState().replayMission()).toBe(true);
    const after = app.getState().data;
    for (const k of ['cycle', 'rewards', 'vocabulary', 'review', 'responses', 'speaking'] as const) expect(after[k], k).toEqual(before[k]);
  });

  it('the history keeps at most 20 attempts, always including the very first; erase removes it', async () => {
    const { app } = await atInteract();
    playLocalMission(app);
    const firstId = view(app).room!.roomId;
    for (let i = 0; i < 21; i++) {
      app.getState().replayMission();
      await app.getState().createPairRoom();
      playLocalMission(app);
    }
    app.getState().replayMission();
    const h = view(app).history;
    expect(h).toHaveLength(20);
    expect(h[0]!.attemptId).toBe(firstId);
    expect(new Set(h.map((a) => a.attemptId)).size).toBe(20);
    app.getState().eraseAllData();
    expect(view(app).history).toEqual([]);
  });
});

// ---------------------------------------------------------------- Remote (simulated)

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
async function pairUp(hostApp: App, guestApp: App) {
  expect(await hostApp.getState().createRemoteRoom()).toBeNull();
  expect(await guestApp.getState().joinRemoteByCode(hostApp.getState().pairSecret!.code)).toBeNull();
  await flush();
}
function heard(a: App, b: App, turnId: string) {
  const round = M.currentRound(view(a).mission!);
  const customerApp = view(a).link!.me === round.customer ? a : b;
  return M.expectedValue(M.currentRound(view(customerApp).mission!), turn(turnId));
}
async function remoteRound(a: App, b: App, hintBy: 'p1' | 'p2' | null = null, stopAfter = 99) {
  a.getState().briefingNext();
  await flush();
  b.getState().briefingNext();
  await flush();
  for (let n = 0; n < stopAfter; n++) {
    const m = view(a).mission!;
    const t = M.openTurn(m);
    if (!t) break;
    const speaker = M.playerFor(M.currentRound(m), t.speaker);
    const [sp, li] = view(a).link!.me === speaker ? [a, b] : [b, a];
    if (hintBy === speaker && t.hintLevel === 0) {
      sp.getState().missionHint();
      await flush();
    }
    sp.getState().missionSpoken();
    await flush();
    li.getState().missionConfirm(heard(a, b, t.turnId));
    await flush();
  }
}
async function remoteMission(a: App, b: App, hintBy: 'p1' | 'p2' | null) {
  await remoteRound(a, b, hintBy);
  b.getState().swapRoles();
  await flush();
  await remoteRound(a, b, hintBy);
}

describe('Repeated missions on two devices (simulated remote)', () => {
  it('SWW-071 remote Player 2 keeps its own role history across two missions, even when it hosts (becomes Player 1) the second', async () => {
    const repo = new MemoryRoomRepo();
    const A = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
    const B = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');
    await pairUp(A.app, B.app); // A hosts: A = p1, B = p2
    await remoteMission(A.app, B.app, 'p2'); // only Player 2 (B) asks hints
    expect(view(B.app).link).toMatchObject({ status: 'closed', closedReason: 'completed' });
    const room1 = view(B.app).link!.roomId;
    // Both replay; this time B hosts, so B = p1 and A = p2.
    expect(A.app.getState().replayMission()).toBe(true);
    expect(B.app.getState().replayMission()).toBe(true);
    await pairUp(B.app, A.app);
    expect(view(B.app).link!.me).toBe('p1');
    await remoteMission(A.app, B.app, null);
    const rb = buildReport(B.app.getState().data, T(9))!;
    const ra = buildReport(A.app.getState().data, T(9))!;
    expect(rb.missions!.attempts.map((x) => [x.attemptId === room1, x.learnerPlayer, x.status])).toEqual([
      [true, 'p2', 'completed'],
      [false, 'p1', 'completed'],
    ]);
    expect(ra.missions!.attempts.map((x) => x.learnerPlayer)).toEqual(['p1', 'p2']);
    // B asked hints in the first mission: B's own hints; for A they are partner hints.
    expect(rb.missions!.attempts[0]!.learnerHints).toBeGreaterThan(0);
    expect(rb.missions!.attempts[0]!.partnerHints).toBe(0);
    expect(ra.missions!.attempts[0]!.learnerHints).toBe(0);
    expect(ra.missions!.attempts[0]!.partnerHints).toBe(rb.missions!.attempts[0]!.learnerHints);
    expect(rb.roles).toEqual({ customer: true, vendor: true });
    // The second room was a new attempt on both devices; no attempt was duplicated.
    expect(new Set(rb.missions!.attempts.map((x) => x.attemptId)).size).toBe(2);
  });

  it('an abandoned second mission (partner leaves, learner continues on one phone) is kept as abandoned; the first stays completed', async () => {
    const repo = new MemoryRoomRepo();
    const A = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaab');
    const B = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbc');
    await pairUp(A.app, B.app);
    await remoteMission(A.app, B.app, null);
    A.app.getState().replayMission();
    B.app.getState().replayMission();
    await pairUp(A.app, B.app);
    await remoteRound(A.app, B.app, null, 3);
    await B.app.getState().leaveRemote();
    await flush();
    expect(view(A.app).link).toMatchObject({ status: 'closed', closedReason: 'left' });
    A.app.getState().playOnOneDevice();
    expect(view(A.app).history.map((h) => h.status)).toEqual(['completed', 'abandoned']);
    const rep = buildReport(A.app.getState().data, T(10))!;
    expect(rep.missions!.latestCompletedAttemptId).toBe(rep.missions!.firstAttemptId);
    expect(rep.missions!.latestStartedAttemptId).toBe(view(A.app).history[1]!.attemptId);
  });

  it('a reconnection inside the second remote mission does not start another attempt', async () => {
    const repo = new MemoryRoomRepo();
    const A = device(repo, 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaac');
    const B = device(repo, 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbd');
    await pairUp(A.app, B.app);
    await remoteMission(A.app, B.app, null);
    A.app.getState().replayMission();
    B.app.getState().replayMission();
    await pairUp(A.app, B.app);
    await remoteRound(A.app, B.app, null, 2);
    B.transport.setOnline(false);
    await flush();
    B.transport.setOnline(true);
    await flush();
    await B.app.getState().resumeRemote();
    await B.app.getState().resumeRemote();
    await flush();
    const rep = buildReport(B.app.getState().data, T(11))!;
    expect(rep.missions!.attempts.map((a) => a.status)).toEqual(['completed', 'in-progress']);
  });
});

// ---------------------------------------------------------------- Migration and teacher assessment

describe('Schema v8 → v9 and assessment after a replay', () => {
  it('SWW-072 a v8 learner who finished the mission migrates once; a second migration changes nothing; nothing is invented', async () => {
    const { storage } = await atInteract();
    const st = createAppStore(storage);
    st.getState().start('');
    playLocalMission(st);
    const v9 = JSON.parse(storage.getItem(STATE_KEY)!);
    const v8 = JSON.parse(JSON.stringify(v9));
    v8.schemaVersion = 8;
    delete v8.pair.history;
    delete v8.pair.historyCoverage;
    delete v8.pair.historyRetired; // v10 field (STEP 01.2): a true v8 state has none
    const once = migrate(v8);
    expect(once.pair).toMatchObject({ history: [], historyCoverage: 'earlier-attempts-unknown' });
    const twice = migrate({ ...once, schemaVersion: 8 });
    expect(twice).toEqual(once);
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v8));
    const r = loadState(store);
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 8 });
    expect(r.state.pair.mission).toEqual(v9.pair.mission); // the current mission stays the current attempt
    expect(r.state.review).toEqual(v9.review);
    expect(r.state.vocabulary).toEqual(v9.vocabulary);
    const rep = buildReport(r.state, T(12))!;
    expect(rep.missions!.coverage).toBe('earlier-attempts-unknown');
    expect(rep.missions!.attempts).toHaveLength(1); // no historical attempt invented
    expect(csvRow(importOne(rep).learners[rep.learnerId]!)('mission_history_coverage')).toBe('earlier-attempts-unknown');
    // A learner who never reached the mission: complete coverage.
    const early = atPersonalise();
    const e9 = JSON.parse(early.storage.getItem(STATE_KEY)!);
    e9.schemaVersion = 8;
    delete e9.pair.history;
    delete e9.pair.historyCoverage;
    delete e9.pair.historyRetired; // v10 field (STEP 01.2): a true v8 state has none
    expect(migrate(e9).pair).toMatchObject({ history: [], historyCoverage: 'complete' });
  });

  it('SWW-075 a teacher assessment stays with the right learner and attempt type after a mission replay and a newer import', async () => {
    const { app } = await atInteract();
    playLocalMission(app);
    const r1 = buildReport(app.getState().data, T(20))!;
    let t = importOne(r1);
    const saved = D.saveAssessment(t, { learnerId: r1.learnerId, attemptType: 'first', scores: { pronunciation: 3, vocabulary: 3, interaction: 3, taskAchievement: 2 }, basis: 'teacher_observation', note: '' }, { assessmentId: '00000000-0000-4000-8000-000000000901', at: T(21).toISOString() });
    expect(saved.ok).toBe(true);
    t = saved.ok ? saved.state : t;
    app.getState().replayMission();
    await app.getState().createPairRoom();
    playLocalMission(app);
    const r2 = buildReport(app.getState().data, T(30))!;
    const up = D.upsertReport(t, r2, 'file', r2.generatedAt);
    expect(up.result).toBe('updated');
    const l = up.state.learners[r1.learnerId]!;
    expect(l.assessments.first).toMatchObject({ learnerId: r1.learnerId, sessionId: r1.sessionId, attemptType: 'first', totalScore: 11 });
    expect(l.assessments.latest).toBeNull();
    expect(l.report.missions!.attempts).toHaveLength(2);
    expect(D.speakingStatus(l)).toBe('assessed');
    // XP from the replay is motivation only: it does not touch the rubric.
    expect(l.assessments.first!.totalScore).toBe(11);
  });
});
