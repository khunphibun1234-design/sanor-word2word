/**
 * SWW-DEV-001B · STEP 01.2: independent-review corrections GPT-F01 … GPT-F04 and the SWW-076 … SWW-100
 * regression cases. The four findings were first reproduced against the STEP 01.1 code (commit 4bc315e)
 * before any correction (see the review package, REPRO-BEFORE).
 *
 * Synthetic learners only. Repeated missions use the real store (join, turns, swap, replay, reload);
 * history-retention edge cases also use the pure functions with synthetic summaries.
 */
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { WORD_IDS } from '../../src/missions/map01-canteen/content';
import { MAP01_SUPPORT_RULE } from '../../src/missions/map01-canteen/support';
import { classifySupport, SUPPORT_LABEL } from '../../src/learning/support/supportStatus';
import { archiveAttempt, currentAttemptOf, historyView, MAX_HISTORY, NO_RETIRED, type ArchivedAttempt, type MissionLog } from '../../src/learning/mission/history';
import { buildReport, learnerReportSchema, parseReportFile, supportOf, type LearnerReport } from '../../src/report/report';
import { itemMetrics, reportInconsistencies } from '../../src/report/consistency';
import * as D from '../../src/teacher/dashboard';
import { createTeacherStore } from '../../src/teacher/teacherStore';
import { firstUnaidedFromRetrieve, migrateV7toV8 } from '../../src/storage/migrateV8';
import { MIGRATIONS, STATE_KEY, loadState, migrate, BACKUP_KEY } from '../../src/storage/persist';
import { atInteract, MemoryStore, named, type App } from './flowHelpers';
import { atRetrieve, answerRight, answerWrong, currentItem, isClosed } from './retrieveHelpers';

const view = (a: App) => a.getState().data.pair;
const rule = MAP01_SUPPORT_RULE;
const T = (min: number) => new Date(Date.UTC(2026, 11, 19, 4, min));

function csvOf(rep: LearnerReport) {
  const s = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state;
  const [head, row] = D.toCsv(Object.values(s.learners), { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
  const cols = head!.split(',');
  // Split on commas outside quotes.
  const cells = row!.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
  return (c: string) => {
    expect(cols).toContain(c);
    return cells[cols.indexOf(c)];
  };
}

/** A synthetic ended attempt (pure-function tests). */
const att = (n: number, o: Partial<ArchivedAttempt> = {}): ArchivedAttempt => ({
  attemptId: `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`,
  mode: 'local',
  learnerPlayer: 'p1',
  status: 'completed',
  startedAt: null,
  endedAt: null,
  roundsPlayed: 2,
  roles: { customer: true, vendor: true },
  learnerTurns: 13,
  learnerTurnsUnderstood: 13,
  learnerTurnsUnaided: 4,
  learnerHints: 1,
  partnerHints: 2,
  wordsCredited: [],
  ...o,
});
const fresh = (): MissionLog => ({ history: [], coverage: 'complete', retired: NO_RETIRED });
const many = (n: number, f: (i: number) => Partial<ArchivedAttempt> = () => ({})) => {
  let log = fresh();
  for (let i = 1; i <= n; i++) log = archiveAttempt(log, att(i, f(i)));
  return log;
};

// ---------------------------------------------------------------- Real-store mission helpers

function playRound(app: App, hintOn: string[] = [], stopAfter = 99) {
  const s = app.getState();
  if (M.currentRound(view(app).mission!).briefing !== 'done') {
    s.briefingNext();
    s.briefingNext();
  }
  for (let n = 0; n < stopAfter; n++) {
    const t = M.openTurn(view(app).mission!);
    if (!t) break;
    if (hintOn.includes(t.turnId) && t.hintLevel === 0) s.missionHint();
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(view(app).mission!), turn(t.turnId)));
  }
}
/** One full local mission; round 1 hints on `r1`, round 2 hints on `r2`. Returns this attempt's own summary. */
function playMission(app: App, r1: string[] = [], r2: string[] = []) {
  app.getState().joinPairRoom(view(app).room!.visibleCode);
  playRound(app, r1);
  app.getState().swapRoles();
  playRound(app, r2);
  expect(view(app).mission!.completedAt).not.toBeNull();
  return currentAttemptOf(view(app))!;
}
async function replay(app: App) {
  expect(app.getState().replayMission()).toBe(true);
  await app.getState().createPairRoom();
}

// ================================================================ GPT-F01 history

describe('GPT-F01 mission history retention and lifetime metrics', () => {
  it('reviewer case: 20 completed (attempt 2 = 13 unaided, others 4), a 21st starts → best stays 13 from attempt 2, coverage truncated', () => {
    const log20 = many(20, (i) => ({ learnerTurnsUnaided: i === 2 ? 13 : 4 }));
    const best20 = historyView(log20, null).best;
    expect(best20).toMatchObject({ attemptId: att(2).attemptId, value: 13 });
    const log21 = archiveAttempt(log20, att(21));
    const v = historyView(log21, null);
    expect(v.best).toEqual(best20); // never decreases (was 13 → 4 before the correction)
    expect(log21.history.some((h) => h.attemptId === att(2).attemptId)).toBe(true);
    expect(v.coverage).toBe('truncated');
    // Also when the 21st is only STARTED (in progress, current): best unchanged, still 'complete' because nothing was removed yet.
    const startedOnly = historyView(log20, { ...att(21), status: 'in-progress' });
    expect(startedOnly.best).toEqual(best20);
    expect(startedOnly.coverage).toBe('complete');
    expect(startedOnly.lifetime).toMatchObject({ started: 21, completed: 20, inProgress: 1 });
  });

  it('SWW-076 twenty completed attempts: all stored, coverage complete, exact lifetime counts', () => {
    const v = historyView(many(20), null);
    expect(v.stored).toBe(20);
    expect(v.coverage).toBe('complete');
    expect(v.removedByRetention).toBe(0);
    expect(v.lifetime).toMatchObject({ scope: 'all-attempts', started: 20, completed: 20, abandoned: 0, inProgress: 0 });
  });

  it('SWW-077 the 21st ended attempt removes one summary and switches coverage to truncated (never "complete")', () => {
    const log = many(21);
    expect(log.history).toHaveLength(MAX_HISTORY);
    expect(log.coverage).toBe('truncated');
    expect(log.retired).toMatchObject({ attempts: 1, completed: 1 });
    const v = historyView(log, null);
    expect(v).toMatchObject({ stored: 20, removedByRetention: 1, coverage: 'truncated' });
    expect(v.lifetime.started).toBe(21);
    // An earlier-unknown history that is cut becomes the combined state.
    const unk = { ...many(20), coverage: 'earlier-attempts-unknown' as const };
    expect(archiveAttempt(unk, att(21)).coverage).toBe('truncated-and-earlier-attempts-unknown');
  });

  it('SWW-078 the lifetime best survives retention (best at attempt 2, 30 more attempts) and keeps its summary', () => {
    const log = many(32, (i) => ({ learnerTurnsUnaided: i === 2 ? 13 : 4 }));
    const v = historyView(log, null);
    expect(v.best).toEqual({ metric: 'learnerTurnsUnaided', attemptId: att(2).attemptId, value: 13 });
    expect(log.history.find((h) => h.attemptId === att(2).attemptId)).toMatchObject({ status: 'completed', learnerTurnsUnaided: 13, roundsPlayed: 2 });
    // A later, higher best replaces it as the pinned best; the value only goes up.
    const higher = archiveAttempt(log, att(33, { learnerTurnsUnaided: 14 }));
    expect(historyView(higher, null).best!.value).toBe(14);
  });

  it('SWW-083 a completed mission stays the latest completed after 25 later unfinished (abandoned) attempts', () => {
    let log = archiveAttempt(fresh(), att(1));
    log = archiveAttempt(log, att(2, { learnerTurnsUnaided: 9 }));
    for (let i = 3; i <= 27; i++) log = archiveAttempt(log, att(i, { status: 'abandoned', learnerTurns: 2, learnerTurnsUnderstood: 2, learnerTurnsUnaided: 1 }));
    const v = historyView(log, null);
    expect(v.latestCompletedAttemptId).toBe(att(2).attemptId);
    expect(v.latestStartedAttemptId).toBe(att(27).attemptId);
    expect(v.firstAttemptId).toBe(att(1).attemptId);
    expect(v.lifetime).toMatchObject({ started: 27, completed: 2, abandoned: 25 });
    expect(log.retired).toMatchObject({ attempts: 7, completed: 0, abandoned: 7 });
  });

  it('archiving the same attempt twice never adds or counts it twice (replace by id)', () => {
    const log = many(21);
    const again = archiveAttempt(log, log.history.at(-1)!);
    expect(again).toEqual(log);
  });

  it('SWW-079 / SWW-080 / SWW-081 / SWW-082 25 real missions: first kept, exact lifetime counts, hints apart, reports and reloads do not inflate', async () => {
    const { app, storage } = await atInteract();
    let own = 0;
    let partner = 0;
    const first = playMission(app, ['T01', 'T02'], ['T03']); // hints by both players
    own += first.learnerHints;
    partner += first.partnerHints;
    for (let i = 2; i <= 25; i++) {
      await replay(app);
      const a = playMission(app, i % 3 === 0 ? ['T01'] : [], i % 4 === 0 ? ['T02', 'T03'] : []);
      own += a.learnerHints;
      partner += a.partnerHints;
    }
    expect(own).toBeGreaterThan(0);
    expect(partner).toBeGreaterThan(0);
    expect(own).not.toBe(partner);
    const r = buildReport(app.getState().data, T(1))!;
    const m = r.missions!;
    // SWW-079 first attempt still stored after 25 attempts.
    expect(m.firstAttemptId).toBe(first.attemptId);
    expect(m.attempts[0]).toMatchObject({ attemptId: first.attemptId, status: 'completed' });
    // SWW-080 lifetime started/completed exact: 24 archived (20 kept, 4 removed) + the current completed one; started = removed + stored.
    expect(m).toMatchObject({ coverage: 'truncated', stored: 21, removedByRetention: 4 });
    expect(view(app).history).toHaveLength(MAX_HISTORY);
    expect(m.lifetime).toMatchObject({ scope: 'all-attempts', started: 25, completed: 25, abandoned: 0, inProgress: 0 });
    // SWW-081 learner and partner hints separate and exact after truncation.
    expect(m.lifetime).toMatchObject({ learnerHints: own, partnerHints: partner });
    expect(r.hints.interact).toBe(own);
    expect(r.hints.interactPartner).toBe(partner);
    expect(named(storage, 'mission_attempt_archived').map((e) => (e.payload as { attempt: number }).attempt)).toEqual(Array.from({ length: 24 }, (_, k) => k + 1));
    // SWW-082 generating the report again, reloading, and a refused second replay change nothing.
    expect(buildReport(app.getState().data, T(1))).toEqual(r);
    expect(buildReport(app.getState().data, T(1))).toEqual(r);
    const reloaded = createAppStore(storage);
    reloaded.getState().start('');
    expect(buildReport(reloaded.getState().data, T(1))).toEqual(r);
    expect(reloaded.getState().replayMission()).toBe(true);
    expect(reloaded.getState().replayMission()).toBe(false); // no mission left to archive: nothing counted twice
    const after = buildReport(reloaded.getState().data, T(1))!.missions!;
    expect(after.lifetime).toMatchObject({ started: 25, completed: 25, learnerHints: own, partnerHints: partner });
    expect(reportInconsistencies(r)).toEqual([]);
    // Lifetime roles include attempts removed by retention.
    expect(r.roles).toEqual({ customer: true, vendor: true });
  });

  it('schema v9 → v10: under the cap removed totals are exact zeros; at the cap the history may have been cut → truncated, totals unknown; idempotent', () => {
    const base = { schemaVersion: 9, pair: { room: null, mission: null, link: null, history: many(5).history, historyCoverage: 'complete' } };
    const small = MIGRATIONS[9]!(base);
    expect((small.pair as Record<string, unknown>).historyRetired).toEqual(NO_RETIRED);
    expect((small.pair as Record<string, unknown>).historyCoverage).toBe('complete');
    expect(MIGRATIONS[9]!({ ...small, schemaVersion: 9 })).toEqual(small);
    const full = MIGRATIONS[9]!({ ...base, pair: { ...base.pair, history: many(20).history } });
    expect(full.pair).toMatchObject({ historyCoverage: 'truncated', historyRetired: null });
    const fullUnk = MIGRATIONS[9]!({ ...base, pair: { ...base.pair, history: many(20).history, historyCoverage: 'earlier-attempts-unknown' } });
    expect(fullUnk.pair).toMatchObject({ historyCoverage: 'truncated-and-earlier-attempts-unknown', historyRetired: null });
    const p = full.pair as { history: ArchivedAttempt[]; historyCoverage: 'truncated'; historyRetired: null };
    const v = historyView({ history: p.history, coverage: p.historyCoverage, retired: p.historyRetired }, null);
    expect(v.removedByRetention).toBeNull(); // unknown, not 0
    expect(v.lifetime.scope).toBe('stored-attempts-only');
    expect(p.history).toEqual(many(20).history); // nothing removed, nothing invented
  });
});

// ================================================================ GPT-F02 item denominators

describe('GPT-F02 retrieval item accuracy vs completion progress', () => {
  it('SWW-084 one item answered right out of 15: accuracy 1/1 (100%), progress 1/15 (6.67%), 14 unanswered, incomplete', () => {
    const { app } = atRetrieve();
    answerRight(app);
    const r = buildReport(app.getState().data, T(2))!;
    expect(r.retrieval.items).toEqual({ total: 15, attempted: 1, unanswered: 14, firstCorrect: 1, firstUnaided: 1, latestCorrect: 1 });
    const im = itemMetrics(r.retrieval.items);
    expect(im.firstAttemptAccuracy).toEqual({ n: 1, d: 1, pct: 100 });
    expect(im.completionProgress).toEqual({ n: 1, d: 15, pct: 6.67 });
    expect(im).toMatchObject({ unansweredItems: 14, status: 'incomplete' });
    const c = csvOf(r);
    expect(c('retrieval_items_first_correct')).toBe('1/1');
    expect(c('retrieval_items_attempted')).toBe('1/15');
    expect(c('retrieval_items_first_accuracy_pct')).toBe('100.00');
    expect(c('retrieval_items_progress_pct')).toBe('6.67');
    expect(c('retrieval_items_unanswered')).toBe('14');
    expect(c('retrieval_items_status')).toBe('incomplete');
  });

  it('SWW-085 no item answered: accuracy "not attempted" (never 0%), progress 0/15', () => {
    const { app } = atRetrieve();
    const r = buildReport(app.getState().data, T(2))!;
    const im = itemMetrics(r.retrieval.items);
    expect(im.firstAttemptAccuracy).toBe('not attempted');
    expect(im.unaidedFirstAttemptAccuracy).toBe('not attempted');
    expect(im.completionProgress).toEqual({ n: 0, d: 15, pct: 0 });
    expect(im.status).toBe('not started');
    const c = csvOf(r);
    expect(c('retrieval_items_first_correct')).toBe('not attempted');
    expect(c('retrieval_items_first_accuracy_pct')).toBe('not attempted');
    expect(c('retrieval_items_attempted')).toBe('0/15');
    expect(supportOf(r).status).toBe('not-enough-data');
  });

  it('SWW-086 ten items attempted, six right first time: accuracy 6/10 (60%), progress 10/15 (66.67%), 5 unanswered', () => {
    const { app } = atRetrieve();
    for (let i = 0; i < 10; i++) {
      if (i < 4) answerWrong(app);
      while (!isClosed(app)) answerRight(app);
      app.getState().retrievalNext();
    }
    const r = buildReport(app.getState().data, T(2))!;
    expect(r.retrieval.items).toMatchObject({ total: 15, attempted: 10, unanswered: 5, firstCorrect: 6 });
    const im = itemMetrics(r.retrieval.items);
    expect(im.firstAttemptAccuracy).toEqual({ n: 6, d: 10, pct: 60 });
    expect(im.completionProgress).toEqual({ n: 10, d: 15, pct: 66.67 });
    expect(im.latestAttemptAccuracy).toEqual({ n: 10, d: 10, pct: 100 }); // the retries were right
    expect(csvOf(r)('retrieval_items_first_correct')).toBe('6/10');
    // Ten practice items are not the ten words: words are counted separately (unique words, revisits not new words).
    expect(r.retrieval.words).toBe(10);
    expect(r.retrieval.attempted).toBeLessThanOrEqual(10);
  });

  it('SWW-087 an incomplete session: report, item metrics, export → import and CSV agree; the file is consistent', () => {
    const { app } = atRetrieve();
    for (let i = 0; i < 7; i++) {
      if (i === 2) answerWrong(app);
      while (!isClosed(app)) answerRight(app);
      app.getState().retrievalNext();
    }
    const r = buildReport(app.getState().data, T(3))!;
    expect(reportInconsistencies(r)).toEqual([]);
    const back = parseReportFile(JSON.stringify(r));
    expect(back).toEqual({ ok: true, report: r });
    const c = csvOf(r);
    const it = r.retrieval.items!;
    expect(c('retrieval_items_first_correct')).toBe(`${it.firstCorrect}/${it.attempted}`);
    expect(c('retrieval_items_first_unaided')).toBe(`${it.firstUnaided}/${it.attempted}`);
    expect(c('retrieval_items_attempted')).toBe(`${it.attempted}/15`);
    expect(c('retrieval_items_unanswered')).toBe(String(15 - it.attempted!));
    expect(c('retrieval_items_status')).toBe('incomplete');
    expect(c('data_consistency')).toBe('consistent');
  });

  it('an older file without attempted item counts gets no item accuracy: "unavailable", never a made-up 1/15', () => {
    const { app } = atRetrieve();
    answerRight(app);
    const r = buildReport(app.getState().data, T(2))!;
    const old = JSON.parse(JSON.stringify(r)) as LearnerReport;
    old.retrieval.items = { total: 15, firstCorrect: 1, firstUnaided: 1 };
    const p = parseReportFile(JSON.stringify(old));
    expect(p.ok).toBe(true);
    const c = csvOf(old);
    expect(c('retrieval_items_first_correct')).toBe('unavailable');
    expect(c('retrieval_items_first_accuracy_pct')).toBe('unavailable');
    expect(c('retrieval_items_attempted')).toBe('unavailable');
    expect(c('retrieval_items_status')).toBe('unavailable');
  });
});

// ================================================================ GPT-F03 legacy assistance metadata

describe('GPT-F03 legacy assistance metadata', () => {
  const rec = (first?: Record<string, unknown>, round = 1) => ({ round, items: [{ id: 'i1', wordId: 'W01' }], records: { i1: { attempts: first ? [first] : [] } } });
  const fu = (first?: Record<string, unknown>, round = 1) => firstUnaidedFromRetrieve(rec(first, round)).W01;

  it.each([
    ['case 1 right, hint 0, no model → true', { correct: true, hintLevel: 0, afterModel: false }, true],
    ['case 2 right after a hint → false', { correct: true, hintLevel: 1, afterModel: false }, false],
    ['case 3 right after the model → false', { correct: true, hintLevel: 0, afterModel: true }, false],
    ['case 4 (SWW-088) right, hint level missing → unknown', { correct: true, afterModel: false }, null],
    ['case 5 (SWW-089) right, model flag missing → unknown', { correct: true, hintLevel: 0 }, null],
    ['case 6 (SWW-090) right, both help fields missing → unknown', { correct: true }, null],
    ['case 7 wrong → false (help history irrelevant)', { correct: false }, false],
  ] as const)('helper %s', (_n, first, expected) => {
    expect(fu(first as Record<string, unknown>)).toBe(expected);
  });

  it('case 8 no first submission → not attempted (absent); a replaced (round 2) record → nothing derived', () => {
    expect('W01' in firstUnaidedFromRetrieve(rec(undefined))).toBe(false);
    expect(firstUnaidedFromRetrieve(rec({ correct: true, hintLevel: 0, afterModel: false }, 2))).toEqual({});
  });

  /** A real learner's state saved by the app, turned back into a v7 state (fields that did not exist at v7 removed). */
  function asV7(storage: MemoryStore) {
    const s = JSON.parse(storage.getItem(STATE_KEY)!);
    s.schemaVersion = 7;
    delete s.evidenceAudit;
    delete s.pair.history;
    delete s.pair.historyCoverage;
    delete s.pair.historyRetired;
    for (const v of Object.values(s.vocabulary as Record<string, Record<string, unknown>>)) delete v.firstRetrievalUnaided;
    return s;
  }

  it('SWW-091 / SWW-092 / SWW-093 full pipeline v7 → v10: documented unaided stays true, a hinted answer stays false, a second migration changes nothing', () => {
    const { app, storage } = atRetrieve();
    const hinted = currentItem(app).wordId;
    app.getState().retrievalHint();
    answerRight(app); // right, but after a hint
    app.getState().retrievalNext();
    const clean = currentItem(app).wordId;
    answerRight(app); // right, no hint, no model
    const v7 = asV7(storage);
    const out = migrate(JSON.parse(JSON.stringify(v7)));
    const vocab = out.vocabulary as Record<string, { firstRetrievalUnaided: boolean | null }>;
    expect(vocab[clean]!.firstRetrievalUnaided).toBe(true); // SWW-091
    expect(vocab[hinted]!.firstRetrievalUnaided).toBe(false); // SWW-092
    expect(migrateV7toV8({ ...out, schemaVersion: 7 }).vocabulary).toEqual(out.vocabulary); // SWW-093 trustworthy values unchanged
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v7));
    const loaded = loadState(store);
    expect(loaded).toMatchObject({ kind: 'loaded', migratedFrom: 7 });
    expect(loaded.state.vocabulary[clean]!.firstRetrievalUnaided).toBe(true);
    expect(loaded.state.vocabulary[hinted]!.firstRetrievalUnaided).toBe(false);
    expect(loaded.state.evidenceAudit!.firstUnaided).toBe('derived');
  });

  it('invariant: incomplete help metadata cannot come from a supported build. Through the pipeline it migrates to unknown, and the state is not loaded (kept as backup)', () => {
    const { app, storage } = atRetrieve();
    const w = currentItem(app).wordId;
    answerRight(app);
    const v7 = asV7(storage);
    const rid = v7.retrieve.items[0].id as string;
    delete v7.retrieve.records[rid].attempts[0].hintLevel; // damaged / hand-edited record
    const out = migrate(JSON.parse(JSON.stringify(v7)));
    expect((out.vocabulary as Record<string, { firstRetrievalUnaided: unknown }>)[w]!.firstRetrievalUnaided).toBeNull(); // never true
    expect((out.evidenceAudit as { firstUnaided: string }).firstUnaided).toBe('partly-unknown');
    const store = new MemoryStore();
    const text = JSON.stringify(v7);
    store.setItem(STATE_KEY, text);
    expect(loadState(store)).toMatchObject({ kind: 'reset', reason: 'invalid' }); // the schema requires hintLevel and afterModel
    expect(store.getItem(BACKUP_KEY)).toBe(text); // original kept, not deleted
  });

  it('an already-migrated value is kept as it is on a repeated migration (not re-derived or upgraded)', () => {
    const { storage } = atRetrieve();
    const v7 = asV7(storage);
    v7.vocabulary.W01 = { ...v7.vocabulary.W01, firstRetrievalCorrect: true, firstRetrievalUnaided: null };
    expect((migrateV7toV8(v7).vocabulary as Record<string, { firstRetrievalUnaided: unknown }>).W01!.firstRetrievalUnaided).toBeNull();
  });
});

// ================================================================ GPT-F04 cross-field consistency

describe('GPT-F04 cross-field consistency', () => {
  it('reviewer case and SWW-094: attempted 6, known 10, unaided 10 → Data inconsistent, never Highly Independent', () => {
    const r = classifySupport({ attempted: 6, known: 10, unaided: 10 }, rule);
    expect(r.status).toBe('data-inconsistent');
    expect(r.issues).toContain('known help histories > attempted');
    expect(SUPPORT_LABEL[r.status]).toBe('Data inconsistent — review required');
    expect(r.practiceSuggested).toBe(false);
    expect(r.unaided).toBeNull(); // not turned into a score or a zero
  });

  it('SWW-095 unaided 9 with first correct 7 → no band', () => {
    expect(classifySupport({ attempted: 10, known: 10, unaided: 9, firstCorrect: 7 }, rule)).toMatchObject({ status: 'data-inconsistent', issues: ['unaided > first correct'] });
  });

  it('SWW-096 known histories above attempted → inconsistent; attempted above total words → inconsistent', () => {
    expect(classifySupport({ attempted: 8, known: 9, unaided: 5 }, rule).status).toBe('data-inconsistent');
    expect(classifySupport({ attempted: 11, known: 11, unaided: 9 }, rule).status).toBe('data-inconsistent');
    expect(classifySupport({ attempted: 10, known: 10, unaided: 11 }, rule).status).toBe('data-inconsistent');
  });

  it('SWW-098 incomplete but consistent data → Not Enough Data (incomplete ≠ inconsistent ≠ missing)', () => {
    expect(classifySupport({ attempted: 6, known: 6, unaided: 6, firstCorrect: 6 }, rule).status).toBe('not-enough-data');
    expect(classifySupport({ attempted: 10, known: 8, unaided: 8, firstCorrect: 9 }, rule).status).toBe('not-enough-data');
    expect(classifySupport({ attempted: 10, known: undefined, unaided: undefined, firstCorrect: 9 }, rule).status).toBe('unavailable');
  });

  async function goodReport() {
    const { app } = await atInteract();
    playMission(app);
    return buildReport(app.getState().data, T(5))!;
  }
  const mutate = (r: LearnerReport, f: (x: LearnerReport) => void) => {
    const x = JSON.parse(JSON.stringify(r)) as LearnerReport;
    f(x);
    return x;
  };

  it('SWW-097 item attempted above total, and other contradictions, are detected and refused on import', async () => {
    const r = await goodReport();
    expect(reportInconsistencies(r)).toEqual([]);
    const cases: [string, (x: LearnerReport) => void][] = [
      ['items: attempted > total', (x) => (x.retrieval.items = { ...x.retrieval.items!, total: 14 })],
      ['items: first correct > attempted', (x) => (x.retrieval.items = { ...x.retrieval.items!, attempted: 3, unanswered: 12, latestCorrect: 3 })],
      ['retrieval: unaided > first correct', (x) => (x.retrieval.firstCorrect = 7)],
      ['build: first correct > attempted', (x) => (x.build.attempted = 2)],
      ['build: before-model + after-model > attempted', (x) => (x.build.afterModel = 6)],
      ['hints: total ≠ sum of stages', (x) => (x.hints.total += 1)],
      ['missions: completed + abandoned + in progress ≠ started', (x) => (x.missions!.lifetime!.completed += 1)],
      ['unaided turns > understood turns', (x) => (x.missions!.attempts[0]!.learnerTurnsUnaided = 20)],
      ['missions: best is not a stored completed attempt with that value', (x) => (x.missions!.best = { ...x.missions!.best!, attemptId: 'gone' })],
      ['missions: hints.interact ≠ lifetime learner hints', (x) => (x.hints.interact += 1, (x.hints.total += 1))],
    ];
    for (const [issue, f] of cases) {
      const bad = mutate(r, f);
      expect(learnerReportSchema.safeParse(bad).success, issue).toBe(true); // each field alone is valid…
      expect(reportInconsistencies(bad).join(' | '), issue).toContain(issue); // …together they contradict
      expect(parseReportFile(JSON.stringify(bad)), issue).toEqual({ ok: false, error: 'INCONSISTENT' });
      expect(supportOf(bad).status, issue).toBe('data-inconsistent');
    }
  });

  it('SWW-099 an inconsistent report does not enter teacher analytics; one already on the device is labelled, not classified or zeroed', async () => {
    const r = await goodReport();
    const bad = mutate(r, (x) => {
      x.retrieval.attempted = 6;
    });
    const text = JSON.stringify(bad);
    const teacher = createTeacherStore(new MemoryStore());
    const out = teacher.getState().importFiles([{ name: 'bad.json', text }]);
    expect(out).toEqual([{ file: 'bad.json', result: 'INCONSISTENT' }]);
    expect(Object.keys(teacher.getState().state.learners)).toHaveLength(0);
    expect(text).toBe(JSON.stringify(bad)); // the file itself is untouched
    // A report imported earlier by an older build is shown as inconsistent, not as a band, not flagged for support, not 0.
    const s = D.upsertReport(D.newTeacherState(() => 0.5), bad, 'file', bad.generatedAt).state;
    const l = s.learners[bad.learnerId]!;
    expect(supportOf(l.report).status).toBe('data-inconsistent');
    expect(D.supportReasons(l)).not.toContain('retrieval');
    const c = csvOf(bad);
    expect(c('support_status')).toBe('Data inconsistent — review required');
    expect(c('data_consistency')).toMatch(/^inconsistent: /);
    expect(l.report).toEqual(bad); // original report kept as it was
  });
});

// ================================================================ End to end

describe('SWW-100 end-to-end consistency', () => {
  it('real learner, 22 missions: item denominators, support status, truncated coverage and lifetime counts agree in report, file import, dashboard and CSV', async () => {
    const { app } = await atInteract();
    playMission(app, [], ['T03']);
    for (let i = 2; i <= 22; i++) {
      await replay(app);
      playMission(app);
    }
    const r = buildReport(app.getState().data, T(9))!;
    const teacher = createTeacherStore(new MemoryStore());
    expect(teacher.getState().importFiles([{ name: 'a.json', text: JSON.stringify(r) }])).toEqual([{ file: 'a.json', result: 'added' }]);
    const l = teacher.getState().state.learners[r.learnerId]!;
    expect(l.report).toEqual(r);
    const c = csvOf(l.report);
    // Items: 15 practised, all answered → accuracy over attempted = over total here.
    expect(r.retrieval.items).toMatchObject({ total: 15, attempted: 15, unanswered: 0 });
    expect(c('retrieval_items_first_correct')).toBe(`${r.retrieval.items!.firstCorrect}/15`);
    expect(c('retrieval_items_status')).toBe('complete');
    // Support status: words, same everywhere.
    expect(supportOf(l.report).status).toBe('highly-independent');
    expect(c('support_status')).toBe('Highly Independent');
    expect(c('retrieval_first_unaided')).toBe('10/10');
    // Mission coverage and lifetime counts.
    // 21 archived (20 kept, 1 removed) + the current attempt = 21 stored.
    expect(r.missions).toMatchObject({ coverage: 'truncated', stored: 21, removedByRetention: 1 });
    expect(c('mission_history_coverage')).toBe('truncated');
    expect(c('mission_attempts')).toBe('22');
    expect(c('mission_attempts_completed')).toBe('22');
    expect(c('mission_attempts_stored')).toBe('21');
    expect(c('mission_attempts_removed_by_retention')).toBe('1');
    expect(c('mission_lifetime_scope')).toBe('all-attempts');
    expect(c('hints_mission_own')).toBe(String(r.missions!.lifetime!.learnerHints));
    expect(c('mission_best_unaided_turns')).toBe(String(r.missions!.best!.value));
    expect(c('data_consistency')).toBe('consistent');
    expect(WORD_IDS).toHaveLength(rule.totalWords);
  });
});
