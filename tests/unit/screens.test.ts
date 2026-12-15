import { describe, expect, it } from 'vitest';
import { navigate, SCREENS, SCREEN_META, screenFromHash, STAGE_SCREEN } from '../../src/app/screens';
import { completeStage, initialCycle, STAGES } from '../../src/learning/cycle/wordLinkLife';

const fresh = { hasLearner: true, cycle: initialCycle() };

describe('screen navigation locks', () => {
  it('defines all 16 required screens (spec §6.1) plus the review queue (§10.2)', () => {
    expect(SCREENS).toHaveLength(18);
    expect(SCREENS).toContain('review');
    expect(SCREENS).toContain('speaking');
    for (const s of SCREENS) expect(SCREEN_META[s].title.length).toBeGreaterThan(0);
  });

  it('maps every stage to a screen gated by that stage', () => {
    for (const st of STAGES) {
      const gate = SCREEN_META[STAGE_SCREEN[st]].gate;
      if (st === 'encounter') expect(gate.kind).toBe('learner');
      else expect(gate).toEqual({ kind: 'stage', stage: st });
    }
  });

  it('requires a learner profile before the briefing and game', () => {
    expect(navigate({ hasLearner: false, cycle: initialCycle() }, 'briefing')).toMatchObject({ ok: false, error: { code: 'NEEDS_LEARNER' } });
    expect(navigate({ hasLearner: false, cycle: initialCycle() }, 'explore')).toMatchObject({ ok: false });
  });

  it('blocks every stage-gated screen for a new learner', () => {
    const blocked = SCREENS.filter((s) => SCREEN_META[s].gate.kind === 'stage');
    expect(blocked.length).toBe(9);
    for (const s of blocked) expect(navigate(fresh, s)).toMatchObject({ ok: false, error: { code: 'STAGE_LOCKED' } });
  });

  it('opens a stage screen once the stage is unlocked', () => {
    const r = completeStage(initialCycle(), 'encounter', 'evt', '2026-12-15T08:00:00.000Z');
    if (!r.ok) throw new Error();
    expect(navigate({ hasLearner: true, cycle: r.state }, 'wordCard')).toEqual({ ok: true, screen: 'wordCard' });
    expect(navigate({ hasLearner: true, cycle: r.state }, 'retrieval')).toMatchObject({ ok: false });
  });

  it('keeps the Learning Summary closed until the map is completed', () => {
    expect(navigate(fresh, 'summary')).toMatchObject({ ok: false, error: { code: 'MAP_NOT_COMPLETED' } });
  });

  it('opens Speaking evidence only after Interact is complete, not when it is merely reachable', () => {
    let c = initialCycle();
    for (const st of ['encounter', 'notice', 'retrieve', 'build', 'personalise'] as const) {
      const r = completeStage(c, st, 'evt', '2026-12-15T08:00:00.000Z');
      if (!r.ok) throw new Error();
      c = r.state;
    }
    expect(navigate({ hasLearner: true, cycle: c }, 'pairRoom')).toEqual({ ok: true, screen: 'pairRoom' });
    expect(navigate({ hasLearner: true, cycle: c }, 'speaking')).toMatchObject({ ok: false, error: { code: 'STAGE_NOT_DONE', stage: 'interact' } });
    const done = completeStage(c, 'interact', 'evt', '2026-12-15T08:00:00.000Z');
    if (!done.ok) throw new Error();
    expect(navigate({ hasLearner: true, cycle: done.state }, 'speaking')).toEqual({ ok: true, screen: 'speaking' });
  });

  it('lets anyone open the teacher dashboard (it is not a learning stage)', () => {
    expect(navigate({ hasLearner: false, cycle: initialCycle() }, 'teacher')).toEqual({ ok: true, screen: 'teacher' });
  });

  it('rejects unknown screens', () => {
    expect(navigate(fresh, 'admin')).toMatchObject({ ok: false, error: { code: 'UNKNOWN_SCREEN' } });
  });
});

describe('URL hash handling', () => {
  it('honours only #teacher', () => {
    expect(screenFromHash('#teacher')).toEqual({ screen: 'teacher' });
    expect(screenFromHash('#/teacher')).toEqual({ screen: 'teacher' });
  });
  it('rejects stage and screen names in the URL', () => {
    expect(screenFromHash('#transferChallenge')).toEqual({ rejected: 'transferChallenge' });
    expect(screenFromHash('#/stage/transfer')).toEqual({ rejected: 'stage/transfer' });
  });
  it('ignores an empty hash', () => {
    expect(screenFromHash('')).toBeNull();
    expect(screenFromHash('#')).toBeNull();
  });
});
