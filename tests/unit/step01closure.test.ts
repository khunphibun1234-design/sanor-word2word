/**
 * SWW-DEV-001C · STEP 01 closure: GPT-F05 (lifetime hint counts above the old report limit of 999) and the
 * SWW-101 … SWW-105 regression cases. GPT-F05 was first reproduced against the previous package snapshot
 * (SWW-STEP01-FINAL-REVIEW): 26 missions with every hint level → ZodError "expected number to be <=999" at
 * hints.interact and hints.interactPartner. A related cumulative counter (motivation XP, limit 100,000) was
 * reproduced the same way.
 *
 * Synthetic learners only. Missions are played through the real store (join, briefing, hints, spoken, listener
 * confirmation, role swap, replay); nothing is clamped, truncated, reset or made null to fit the schema.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import { buildReport, checkedSum, cumulativeCount, learnerReportSchema, parseReportFile, type LearnerReport } from '../../src/report/report';
import { reportInconsistencies } from '../../src/report/consistency';
import * as D from '../../src/teacher/dashboard';
import { createTeacherStore } from '../../src/teacher/teacherStore';
import { atInteract, MemoryStore, type App } from './flowHelpers';

const view = (a: App) => a.getState().data.pair;
const AT = new Date(Date.UTC(2026, 11, 19, 6, 0));
/** Turn-level hint ceiling of the Lunch Mission (3); 13 turns per player per mission → 39 hints each. */
const PER_MISSION = 13 * M.MAX_HINT;

/**
 * One round. Each speaker asks for up to three hint levels on each of their turns while their budget lasts
 * (`Infinity` = every level on every turn), then the turn is marked spoken and the listener confirms correctly.
 */
function playRound(app: App, budget: { p1: number; p2: number }) {
  const s = app.getState();
  if (M.currentRound(view(app).mission!).briefing !== 'done') {
    s.briefingNext();
    s.briefingNext();
  }
  for (;;) {
    const t = M.openTurn(view(app).mission!);
    if (!t) break;
    const who = M.playerFor(M.currentRound(view(app).mission!), t.speaker);
    for (let k = 0; k < M.MAX_HINT && budget[who] > 0; k++) {
      s.missionHint();
      budget[who] -= 1;
    }
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(view(app).mission!), turn(t.turnId)));
  }
}

/** One full local mission (two rounds, normal role swap). Player 1 = the learner, Player 2 = the guest partner. */
async function playMission(app: App, first: boolean, learner = Infinity, partner = Infinity) {
  if (!first) {
    expect(app.getState().replayMission()).toBe(true);
    await app.getState().createPairRoom();
  }
  app.getState().joinPairRoom(view(app).room!.visibleCode);
  const budget = { p1: learner, p2: partner };
  playRound(app, budget);
  app.getState().swapRoles();
  playRound(app, budget);
  expect(view(app).mission!.completedAt).not.toBeNull();
}

function csvCells(rep: LearnerReport) {
  const s = D.upsertReport(D.newTeacherState(() => 0.5), rep, 'file', rep.generatedAt).state;
  const [head, row] = D.toCsv(Object.values(s.learners), { includeNames: false }).replace('\ufeff', '').trim().split('\r\n');
  const cols = head!.split(',');
  const cells = row!.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'));
  return (c: string) => {
    expect(cols).toContain(c);
    return cells[cols.indexOf(c)];
  };
}
const mutate = (r: LearnerReport, f: (x: LearnerReport) => void) => {
  const x = structuredClone(r);
  f(x);
  return x;
};
const sumOfStages = (r: LearnerReport) => r.hints.retrieve + r.hints.build + r.hints.interact + r.hints.transfer;

// ---------------------------------------------------------------- SWW-101 / SWW-102: across the old limit

describe('GPT-F05 lifetime hint counts at and above 999', () => {
  let r999: LearnerReport;
  let r1000: LearnerReport;
  beforeAll(async () => {
    const { app } = await atInteract();
    for (let i = 1; i <= 25; i++) await playMission(app, i === 1); // 25 × 39 = 975 each
    await playMission(app, false, 24, 24); // + 24 → 999 each
    r999 = buildReport(app.getState().data, AT)!;
    await playMission(app, false, 1, 1); // + 1 → 1,000 each
    r1000 = buildReport(app.getState().data, AT)!;
  }, 180_000);

  it('SWW-101 999 learner hints and 999 partner hints: the report is generated and valid', () => {
    expect(r999.hints.interact).toBe(999);
    expect(r999.hints.interactPartner).toBe(999);
    expect(r999.missions!.lifetime).toMatchObject({ started: 26, completed: 26, learnerHints: 999, partnerHints: 999 });
    expect(learnerReportSchema.safeParse(r999).success).toBe(true);
    expect(reportInconsistencies(r999)).toEqual([]);
  });

  it('SWW-102 1,000 learner hints and 1,000 partner hints: the report is generated and valid (old limit 999)', () => {
    expect(r1000.hints.interact).toBe(1000);
    expect(r1000.hints.interactPartner).toBe(1000);
    expect(r1000.missions!.lifetime).toMatchObject({ started: 27, completed: 27, learnerHints: 1000, partnerHints: 1000 });
    expect(learnerReportSchema.safeParse(r1000).success).toBe(true);
    expect(reportInconsistencies(r1000)).toEqual([]);
    expect(parseReportFile(JSON.stringify(r1000))).toEqual({ ok: true, report: r1000 });
  });
});

// ---------------------------------------------------------------- SWW-103 / SWW-104: the reviewer's scenario

describe('GPT-F05 26 missions with every hint level (reviewer reproduction)', () => {
  let app: App;
  let r: LearnerReport;
  beforeAll(async () => {
    ({ app } = await atInteract());
    for (let i = 1; i <= 26; i++) {
      await playMission(app, i === 1);
      if (i === 25) {
        const at25 = buildReport(app.getState().data, AT)!;
        expect(at25.hints).toMatchObject({ interact: 975, interactPartner: 975 });
      }
    }
    r = buildReport(app.getState().data, AT)!;
  }, 180_000);

  it('SWW-103 real store: learner 1,014 and partner 1,014 mission hints; report generated; personal total excludes partner hints; teacher import keeps them', () => {
    expect(PER_MISSION).toBe(39);
    expect(r.hints.interact).toBe(26 * PER_MISSION);
    expect(r.hints.interact).toBe(1014);
    expect(r.hints.interactPartner).toBe(1014);
    expect(r.missions).toMatchObject({ coverage: 'truncated', stored: 21, removedByRetention: 5 });
    expect(r.missions!.lifetime).toMatchObject({ scope: 'all-attempts', started: 26, completed: 26, learnerHints: 1014, partnerHints: 1014 });
    // The learner's personal total is the sum of the learner's own stages: partner hints are not in it.
    expect(r.hints.total).toBe(sumOfStages(r));
    expect(r.hints.total).toBe(r.hints.retrieve + r.hints.build + 1014 + r.hints.transfer);
    expect(r.hints.total).not.toBe(sumOfStages(r) + r.hints.interactPartner!);
    expect(reportInconsistencies(r)).toEqual([]);
    // Teacher import keeps the values exactly.
    const teacher = createTeacherStore(new MemoryStore());
    expect(teacher.getState().importFiles([{ name: 'a.json', text: JSON.stringify(r) }])).toEqual([{ file: 'a.json', result: 'added' }]);
    const kept = teacher.getState().state.learners[r.learnerId]!.report;
    expect(kept).toEqual(r);
    expect(kept.hints).toMatchObject({ interact: 1014, interactPartner: 1014 });
  });

  it('SWW-104 JSON → parse → teacher import → dashboard data → CSV: both values stay 1,014 (never 0, null, 999 or unavailable)', () => {
    const text = JSON.stringify(r);
    const back = JSON.parse(text) as LearnerReport;
    expect(back.hints).toMatchObject({ interact: 1014, interactPartner: 1014 });
    const parsed = parseReportFile(text);
    expect(parsed).toEqual({ ok: true, report: r });
    const teacher = createTeacherStore(new MemoryStore());
    teacher.getState().importFiles([{ name: 'a.json', text }]);
    const learner = teacher.getState().state.learners[r.learnerId]!;
    // Dashboard data (what the table, filters and CSV read).
    expect(learner.report.hints.interact).toBe(1014);
    expect(learner.report.hints.interactPartner).toBe(1014);
    expect(learner.report.missions!.lifetime).toMatchObject({ learnerHints: 1014, partnerHints: 1014 });
    const c = csvCells(learner.report);
    for (const col of ['hints_mission_own', 'hints_mission_partner']) {
      expect(c(col), col).toBe('1014');
      expect(['0', '', 'null', '999', 'unavailable']).not.toContain(c(col));
    }
    expect(c('hints_requested')).toBe(String(r.hints.total));
    expect(c('mission_attempts')).toBe('26');
    expect(c('data_consistency')).toBe('consistent');
  });

  it('SWW-105 invalid counts are still rejected: negative, fractional, non-finite, unsafe, contradictory total, partner hints in the learner total', () => {
    const notValid: [string, (x: LearnerReport) => void][] = [
      ['negative', (x) => (x.hints.interact = -1)],
      ['negative partner', (x) => (x.hints.interactPartner = -5)],
      ['fractional', (x) => (x.hints.interact = 1014.5)],
      ['fractional lifetime', (x) => (x.missions!.lifetime!.partnerHints = 0.5)],
      ['non-finite', (x) => (x.hints.total = Number.POSITIVE_INFINITY)],
      ['NaN', (x) => (x.hints.interactPartner = Number.NaN)],
      ['unsafe integer', (x) => (x.hints.interact = Number.MAX_SAFE_INTEGER + 1)],
      ['unsafe total', (x) => (x.hints.total = 2 ** 60)],
      ['unsafe XP', (x) => (x.motivation.xp = 2 ** 53)],
      ['bounded stage above its limit', (x) => (x.hints.retrieve = 1000)],
    ];
    for (const [what, f] of notValid) {
      const bad = mutate(r, f);
      expect(learnerReportSchema.safeParse(bad).success, what).toBe(false);
    }
    for (const v of [-1, 0.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) expect(cumulativeCount.safeParse(v).success, String(v)).toBe(false);
    expect(cumulativeCount.safeParse(Number.MAX_SAFE_INTEGER).success).toBe(true);
    // Through the file path (JSON turns NaN/Infinity into null; still refused).
    for (const [what, f] of notValid) expect(parseReportFile(JSON.stringify(mutate(r, f))).ok, what).toBe(false);
    // Contradictions: every field valid alone, together inconsistent → refused on import with INCONSISTENT.
    const contradictory: [string, (x: LearnerReport) => void][] = [
      ['contradictory total', (x) => (x.hints.total += 1)],
      ['partner hints added to the learner total', (x) => (x.hints.total = sumOfStages(x) + x.hints.interactPartner!)],
      [
        'partner hints added to the learner mission count',
        (x) => {
          x.hints.interact += x.hints.interactPartner!;
          x.hints.total = sumOfStages(x);
        },
      ],
    ];
    for (const [what, f] of contradictory) {
      const bad = mutate(r, f);
      expect(learnerReportSchema.safeParse(bad).success, what).toBe(true);
      expect(reportInconsistencies(bad).length, what).toBeGreaterThan(0);
      expect(parseReportFile(JSON.stringify(bad)), what).toEqual({ ok: false, error: 'INCONSISTENT' });
    }
    // Checked addition: an inexact sum is refused, never rounded or clamped.
    expect(checkedSum(975, 39)).toBe(1014);
    expect(() => checkedSum(Number.MAX_SAFE_INTEGER, 1)).toThrow(RangeError);
    expect(() => checkedSum(1.5, 1)).toThrow(RangeError);
    expect(() => checkedSum(-1 * Number.MAX_SAFE_INTEGER - 2, 0)).toThrow(RangeError);
    // The genuine report itself is untouched and still valid.
    expect(learnerReportSchema.safeParse(r).success).toBe(true);
  });
});
