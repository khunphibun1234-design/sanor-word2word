import { describe, expect, it } from 'vitest';
import * as D from '../../src/teacher/dashboard';
import { learnerReportSchema, parseReportFile, REPORT_KIND, type LearnerReport } from '../../src/report/report';
import { MemoryStore } from './flowHelpers';

const T0 = '2026-12-15T03:00:00.000Z';
const T1 = '2026-12-15T04:00:00.000Z';
const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

function report(n: number, patch: Partial<LearnerReport> = {}): LearnerReport {
  const base: LearnerReport = {
    kind: REPORT_KIND,
    reportVersion: 1,
    generatedAt: T0,
    appVersion: '0.8.0',
    contentVersion: 'map01-c0.2',
    learnerId: uuid(n),
    sessionId: uuid(100 + n),
    displayName: null,
    languageLevel: 'A2',
    progress: { currentStage: 'transfer', stagesCompleted: ['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact', 'transfer'], mapCompleted: true },
    words: { viewed: 10, dimensions: {} },
    retrieval: { words: 10, attempted: 10, firstCorrect: 8, latestCorrect: 10 },
    build: { tasks: 6, attempted: 6, firstCorrect: 5, latestCorrect: 6 },
    hints: { retrieve: 1, build: 2, interact: 3, transfer: 1, total: 7 },
    roles: { customer: true, vendor: true },
    transfer: { completed: true, partnerType: 'classroom', changedCount: 2, functions: 4 },
    reflection: { cd0: 'can', cd1: 'can', cd2: 'can', cd3: 'with-help', cd4: 'can', cd5: 'can' },
    review: { dueToday: 0, nextDue: '2026-12-16', retainedWords: 0 },
    speaking: { evidenceModes: [], recording: 'none', peerChecks: 0, selfConfirmed: false, lastEvidenceAt: null },
    motivation: { xp: 400, stars: 3, badges: 1 },
  };
  return learnerReportSchema.parse({ ...base, ...patch });
}
const fresh = () => D.newTeacherState(() => 0.5);
const scores = { pronunciation: 3, vocabulary: 3, interaction: 3, taskAchievement: 2 } as const;
const assess = (s: D.TeacherState, learnerId: string, attemptType: D.AttemptType, sc: Partial<Record<keyof typeof scores, number>> = scores, note = '') =>
  D.saveAssessment(s, { learnerId, attemptType, scores: sc as never, basis: 'teacher_observation', note }, { assessmentId: uuid(900), at: T1 });

describe('roster (D4: this device + imported files)', () => {
  it('adds, refreshes and never replaces a newer report with an older one; keeps assessments and notes', () => {
    let s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    const a = assess(s, uuid(1), 'first');
    expect(a.ok).toBe(true);
    s = a.ok ? a.state : s;
    s = D.setNote(s, uuid(1), 'Good turn-taking; check prices');
    const newer = D.upsertReport(s, report(1, { generatedAt: T1, motivation: { xp: 500, stars: 3, badges: 1 } }), 'file', T1);
    expect(newer.result).toBe('updated');
    expect(newer.state.learners[uuid(1)]!.assessments.first?.totalScore).toBe(11);
    expect(newer.state.learners[uuid(1)]!.note).toBe('Good turn-taking; check prices');
    expect(D.upsertReport(newer.state, report(1), 'file', T1).result).toBe('older-ignored');
  });
  it('class and notes accept plain text only', () => {
    let s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    s = D.setClass(s, uuid(1), 'M.2/3');
    expect(s.learners[uuid(1)]!.classCode).toBe('M.2/3');
    expect(D.setClass(s, uuid(1), '<script>')).toBe(s);
    expect(D.cleanNote('=HYPERLINK("x")').ok).toBe(false);
    expect(D.cleanNote('a'.repeat(301))).toEqual({ ok: false, error: 'TOO_LONG' });
    expect(D.cleanNote('  Needs   help with prices.  ')).toEqual({ ok: true, value: 'Needs help with prices.' });
  });
  it('remove deletes the learner with their assessments and note', () => {
    let s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    const a = assess(s, uuid(1), 'first');
    s = a.ok ? a.state : s;
    s = D.removeLearner(s, uuid(1));
    expect(s.learners).toEqual({});
  });
});

describe('speaking assessment: first and latest attempts', () => {
  it('stores first and latest separately; latest needs a first attempt', () => {
    let s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    const early = assess(s, uuid(1), 'latest');
    expect(early.ok ? [] : early.errors).toEqual(['FIRST_NEEDED']);
    const f = assess(s, uuid(1), 'first', { pronunciation: 2, vocabulary: 2, interaction: 2, taskAchievement: 2 });
    s = f.ok ? f.state : s;
    const l = assess(s, uuid(1), 'latest', { pronunciation: 3, vocabulary: 3, interaction: 3, taskAchievement: 3 }, 'Better after practice');
    s = l.ok ? l.state : s;
    const L = s.learners[uuid(1)]!;
    expect(L.assessments.first).toMatchObject({ attemptType: 'first', totalScore: 8, assessorId: s.assessorId, sessionId: uuid(101) });
    expect(L.assessments.latest).toMatchObject({ attemptType: 'latest', totalScore: 12, note: 'Better after practice' });
    expect(D.currentAssessment(L)?.attemptType).toBe('latest');
  });
  it('refuses incomplete or out-of-range scores and unknown learners', () => {
    const s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    const r1 = assess(s, uuid(1), 'first', { pronunciation: 3 });
    expect(r1.ok ? [] : r1.errors).toEqual(['INCOMPLETE']);
    const r2 = assess(s, uuid(1), 'first', { ...scores, interaction: 5 });
    expect(r2.ok ? [] : r2.errors).toEqual(['OUT_OF_RANGE']);
    const r3 = assess(s, uuid(9), 'first');
    expect(r3.ok ? [] : r3.errors).toEqual(['UNKNOWN_LEARNER']);
  });
});

describe('status, needs support and filters', () => {
  it('a finished mission is not speaking evidence: no evidence → not assessed; evidence → not assessed; rubric → assessed', () => {
    let s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    expect(report(1).roles).toEqual({ customer: true, vendor: true });
    expect(D.speakingStatus(s.learners[uuid(1)]!)).toBe('no-evidence');
    s = D.upsertReport(s, report(1, { generatedAt: T1, speaking: { evidenceModes: ['peer_check'], recording: 'none', peerChecks: 3, selfConfirmed: true, lastEvidenceAt: T1 } }), 'file', T1).state;
    expect(D.speakingStatus(s.learners[uuid(1)]!)).toBe('not-assessed');
    expect(D.SPEAKING_STATUS_TEXT['not-assessed']).toBe('Speaking not assessed');
    const a = assess(s, uuid(1), 'first');
    expect(D.speakingStatus((a.ok ? a.state : s).learners[uuid(1)]!)).toBe('assessed');
  });
  // STEP 01.1 owner decision 01: the words flag uses COMPLETE unaided first-attempt evidence (< 8/10 → practice suggested).
  // A file without unaided data (version 1) or with unknown/incomplete evidence is never flagged on words.
  it('needs support: unaided words below 80% (complete evidence only), sentences under half, speaking below the criterion, or "Not yet" for the map Can-do', () => {
    let s = fresh();
    s = D.upsertReport(s, report(1, { retrieval: { words: 10, attempted: 10, firstCorrect: 8, latestCorrect: 10, firstUnaided: 8, firstUnaidedKnown: 10 } }), 'file', T0).state;
    s = D.upsertReport(s, report(2, { retrieval: { words: 10, attempted: 10, firstCorrect: 9, latestCorrect: 9, firstUnaided: 7, firstUnaidedKnown: 10 } }), 'file', T0).state;
    s = D.upsertReport(s, report(3, { build: { tasks: 6, attempted: 6, firstCorrect: 2, latestCorrect: 6 }, reflection: { cd0: 'not-yet', cd1: 'can', cd2: 'can', cd3: 'can', cd4: 'can', cd5: 'can' } }), 'file', T0).state;
    s = D.upsertReport(s, report(4, { retrieval: { words: 10, attempted: 3, firstCorrect: 0, latestCorrect: 0 } }), 'file', T0).state; // not finished: no judgement yet
    const a = assess(s, uuid(1), 'first', { pronunciation: 4, vocabulary: 4, interaction: 1, taskAchievement: 4 });
    s = a.ok ? a.state : s;
    expect(D.supportReasons(s.learners[uuid(1)]!)).toEqual(['speaking-criterion']);
    expect(D.supportReasons(s.learners[uuid(2)]!)).toEqual(['retrieval']);
    expect(D.supportReasons(s.learners[uuid(3)]!)).toEqual(['build', 'can-do']);
    expect(D.supportReasons(s.learners[uuid(4)]!)).toEqual([]);
    // Version-1 file: first-try 4/10 but no unaided record → "Unavailable", not flagged.
    s = D.upsertReport(s, report(5, { retrieval: { words: 10, attempted: 10, firstCorrect: 4, latestCorrect: 9 } }), 'file', T0).state;
    expect(D.supportReasons(s.learners[uuid(5)]!)).toEqual([]);
    // Unknown help history for 2 words → Not Enough Data, not flagged even at 3 unaided.
    s = D.upsertReport(s, report(6, { retrieval: { words: 10, attempted: 10, firstCorrect: 9, latestCorrect: 9, firstUnaided: 3, firstUnaidedKnown: 8 } }), 'file', T0).state;
    expect(D.supportReasons(s.learners[uuid(6)]!)).toEqual([]);
  });
  it('filters by class, completion, stage, needs support and missing speaking evidence', () => {
    let s = fresh();
    s = D.upsertReport(s, report(1), 'file', T0).state;
    s = D.upsertReport(s, report(2, { progress: { currentStage: 'build', stagesCompleted: ['encounter', 'notice', 'retrieve'], mapCompleted: false }, retrieval: { words: 10, attempted: 10, firstCorrect: 3, latestCorrect: 8, firstUnaided: 3, firstUnaidedKnown: 10 } }), 'file', T0).state;
    s = D.upsertReport(s, report(3, { progress: { currentStage: 'encounter', stagesCompleted: [], mapCompleted: false } }), 'file', T0).state;
    s = D.setClass(D.setClass(s, uuid(1), 'M.2/1'), uuid(2), 'M.2/2');
    const a = assess(s, uuid(1), 'first');
    s = a.ok ? a.state : s;
    const all = Object.values(s.learners);
    const ids = (f: Partial<D.Filters>) => D.applyFilters(all, { ...D.NO_FILTERS, ...f }).map((l) => l.learnerId.slice(-1));
    expect(ids({})).toEqual(['1', '2', '3']);
    expect(ids({ classCode: 'M.2/2' })).toEqual(['2']);
    expect(ids({ classCode: 'none' })).toEqual(['3']);
    expect(ids({ completion: 'map-completed' })).toEqual(['1']);
    expect(ids({ completion: 'in-progress' })).toEqual(['2']);
    expect(ids({ completion: 'not-started' })).toEqual(['3']);
    expect(ids({ stage: 'build' })).toEqual(['2']);
    expect(ids({ needsSupport: 'yes' })).toEqual(['2']);
    expect(ids({ needsSupport: 'no' })).toEqual(['1', '3']);
    expect(ids({ missingSpeaking: true })).toEqual(['2', '3']);
    expect(D.classesOf(all)).toEqual(['M.2/1', 'M.2/2']);
  });
});

describe('CSV report', () => {
  it('one row per learner; no names unless asked; separates game, evidence and rubric; labels unassessed speaking', () => {
    let s = D.upsertReport(fresh(), report(1, { displayName: 'Ploy' }), 'file', T0).state;
    s = D.upsertReport(s, report(2), 'file', T0).state;
    const a = assess(s, uuid(1), 'first');
    s = a.ok ? a.state : s;
    s = D.setNote(s, uuid(2), 'Check, prices');
    const rows = D.sortLearners(Object.values(s.learners));
    const csv = D.toCsv(rows, { includeNames: false });
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines).toHaveLength(3);
    expect(lines[0]).toBe(D.CSV_COLUMNS.join(','));
    expect(csv).not.toContain('Ploy');
    const r1 = lines[1]!.split(',');
    const col = (n: string) => D.CSV_COLUMNS.indexOf(n as never);
    expect(r1[col('speaking_status')]).toBe('Assessed');
    expect(r1[col('first_total')]).toBe('11');
    expect(r1[col('meets_lesson_criterion')]).toBe('yes');
    expect(r1[col('customer_role_completed')]).toBe('true');
    expect(lines[2]).toContain('No speaking evidence · not assessed');
    expect(lines[2]).toContain(',not assessed,');
    expect(lines[2]).toContain(',"Check, prices",');
    expect(D.toCsv(rows, { includeNames: true })).toContain(',Ploy,');
  });
  it('stops spreadsheet formulas in text cells', () => {
    expect(D.csvCell('=1+1')).toBe("'=1+1");
    expect(D.csvCell('@SUM(A1)')).toBe("'@SUM(A1)");
    expect(D.csvCell('-2')).toBe("'-2");
    expect(D.csvCell(-2)).toBe('-2');
    expect(D.csvCell(null)).toBe('');
  });
});

describe('learner report files', () => {
  it('refuses files that are not a valid report, without importing any part', () => {
    expect(parseReportFile('not json')).toEqual({ ok: false, error: 'NOT_JSON' });
    expect(parseReportFile('{"kind":"other"}')).toEqual({ ok: false, error: 'NOT_A_REPORT' });
    expect(parseReportFile(JSON.stringify({ ...report(1), extra: 'x' }))).toEqual({ ok: false, error: 'INVALID' });
    expect(parseReportFile(JSON.stringify({ ...report(1), displayName: 'x'.repeat(31) }))).toEqual({ ok: false, error: 'INVALID' });
    expect(parseReportFile(' '.repeat(70_000))).toEqual({ ok: false, error: 'TOO_LARGE' });
    expect(parseReportFile(JSON.stringify(report(1)))).toEqual({ ok: true, report: report(1) });
  });
});

describe('teacher PIN and storage', () => {
  it('stores only a salted hash; 5 wrong PINs lock for 30 s', async () => {
    const s = (await D.setPin(fresh(), '2468'))!;
    expect(JSON.stringify(s)).not.toContain('2468');
    expect(await D.setPin(fresh(), '12')).toBeNull();
    expect((await D.checkPin(s, '2468', new Date(T0))).ok).toBe(true);
    let st = s;
    for (let i = 0; i < 4; i++) {
      const r = await D.checkPin(st, '0000', new Date(T0));
      expect(r.ok ? 'ok' : r.error).toBe('WRONG');
      st = r.state;
    }
    const locked = await D.checkPin(st, '0000', new Date(T0));
    expect(locked.ok ? 'ok' : locked.error).toBe('LOCKED');
    const still = await D.checkPin(locked.state, '2468', new Date(Date.parse(T0) + 10_000));
    expect(still.ok ? 'ok' : still.error).toBe('LOCKED');
    expect((await D.checkPin(locked.state, '2468', new Date(Date.parse(T0) + 31_000))).ok).toBe(true);
  });
  it('round-trips through storage; unreadable data is backed up, not silently lost', () => {
    const store = new MemoryStore();
    const s = D.upsertReport(fresh(), report(1), 'file', T0).state;
    D.saveTeacher(store, s);
    expect(D.loadTeacher(store)).toEqual({ state: s, reset: false });
    store.setItem(D.TEACHER_KEY, '{"broken"');
    const r = D.loadTeacher(store);
    expect(r.reset).toBe(true);
    expect(store.getItem(`${D.TEACHER_KEY}-backup`)).toBe('{"broken"');
  });
});
