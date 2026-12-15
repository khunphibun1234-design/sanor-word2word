import { describe, expect, it } from 'vitest';
import {
  canEnter, completeStage, enterStage, frontier, initialCycle, STAGE_META, STAGES, stageStatus, type CycleState,
} from '../../src/learning/cycle/wordLinkLife';

const T = '2026-12-15T08:00:00.000Z';
function completeThrough(n: number): CycleState {
  let s = initialCycle();
  for (const stage of STAGES.slice(0, n)) {
    const r = completeStage(s, stage, `evt-${stage}`, T);
    if (!r.ok) throw new Error(r.error.code);
    s = r.state;
  }
  return s;
}

describe('WORD–LINK–LIFE cycle', () => {
  it('has seven stages in the locked order, each mapped to a SANOR MODEL phase', () => {
    expect(STAGES).toEqual(['encounter', 'notice', 'retrieve', 'build', 'personalise', 'interact', 'transfer']);
    expect(STAGES.map((s) => STAGE_META[s].sanor)).toEqual(['Stimulate', 'Access', 'Navigate', 'Navigate', 'Navigate', 'Output', 'Reflect']);
  });

  it('starts with only Encounter open', () => {
    const s = initialCycle();
    expect(STAGES.map((st) => stageStatus(s, st))).toEqual(['available', 'locked', 'locked', 'locked', 'locked', 'locked', 'locked']);
  });

  it('rejects entering a locked stage', () => {
    const r = enterStage(initialCycle(), 'transfer');
    expect(r).toEqual({ ok: false, error: { code: 'STAGE_LOCKED', stage: 'transfer' } });
  });

  it('rejects unknown stage names (e.g. from a typed URL)', () => {
    expect(enterStage(initialCycle(), 'boss-level')).toEqual({ ok: false, error: { code: 'UNKNOWN_STAGE', value: 'boss-level' } });
  });

  it('rejects completing a stage out of order', () => {
    const r = completeStage(initialCycle(), 'interact', 'evt', T);
    expect(r).toEqual({ ok: false, error: { code: 'OUT_OF_ORDER', stage: 'interact', expected: 'encounter' } });
  });

  it('rejects completion without an evidence reference', () => {
    expect(completeStage(initialCycle(), 'encounter', '  ', T)).toEqual({ ok: false, error: { code: 'MISSING_EVIDENCE', stage: 'encounter' } });
  });

  it('rejects completing the same stage twice', () => {
    const s = completeThrough(1);
    expect(completeStage(s, 'encounter', 'evt', T)).toEqual({ ok: false, error: { code: 'ALREADY_COMPLETED', stage: 'encounter' } });
  });

  it('unlocks exactly the next stage after completion and moves focus there', () => {
    const s = completeThrough(1);
    expect(s.current).toBe('notice');
    expect(stageStatus(s, 'encounter')).toBe('completed');
    expect(stageStatus(s, 'notice')).toBe('available');
    expect(stageStatus(s, 'retrieve')).toBe('locked');
  });

  it('allows revisiting a completed stage', () => {
    const s = completeThrough(3);
    const r = enterStage(s, 'notice');
    expect(r.ok && r.state.current).toBe('notice');
    expect(frontier(s)).toBe('build');
  });

  it('Transfer unlocks only after Interact is completed', () => {
    expect(canEnter(completeThrough(5), 'transfer')).toBe(false);
    expect(canEnter(completeThrough(6), 'transfer')).toBe(true);
  });

  it('marks the map completed only after Transfer', () => {
    expect(completeThrough(6).mapCompleted).toBe(false);
    const done = completeThrough(7);
    expect(done.mapCompleted).toBe(true);
    expect(frontier(done)).toBeNull();
  });
});
