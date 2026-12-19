/**
 * SWW-DEV-002 · CNT-060 with a real store: the c0.3 → c0.4 content bump keeps old evidence as it was.
 * A synthetic learner finishes Stages 1–4 and is then turned into a "c0.3 learner" (state and events stamped
 * map01-c0.3, as a device on the previous build would have stored them). The c0.4 build loads it.
 */
import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import { CONTENT_VERSION } from '../../src/data/brand';
import { EVENTS_KEY } from '../../src/evidence/recorder';
import { buildReport } from '../../src/report/report';
import { STATE_KEY } from '../../src/storage/persist';
import { atPersonalise, events } from './flowHelpers';

describe('STEP 02 · content version (CNT-060)', () => {
  it('CNT-060 [AUTOMATED] a c0.3 learner keeps progress, responses and c0.3 labels; only new events say c0.4', () => {
    const { storage } = atPersonalise();
    const state = JSON.parse(storage.getItem(STATE_KEY)!);
    state.contentVersion = 'map01-c0.3';
    storage.setItem(STATE_KEY, JSON.stringify(state));
    const old = events(storage).map((e) => ({ ...e, contentVersion: 'map01-c0.3' }));
    storage.setItem(EVENTS_KEY, JSON.stringify(old));
    const before = JSON.parse(storage.getItem(STATE_KEY)!);

    const app = createAppStore(storage);
    app.getState().start('');
    const d = app.getState().data;
    expect(CONTENT_VERSION).toBe('map01-c0.4');
    // Not reset, not relabelled.
    expect(d.contentVersion).toBe('map01-c0.3');
    expect(d.vocabulary).toEqual(before.vocabulary);
    expect(d.responses).toEqual(before.responses);
    expect(d.cycle).toEqual(before.cycle);
    expect(buildReport(d)!.contentVersion).toBe('map01-c0.3');

    // Old events keep their label; events recorded by this build carry c0.4.
    app.getState().openWordCard('W01');
    const after = events(storage);
    expect(after.slice(0, old.length)).toEqual(old);
    const fresh = after.slice(old.length);
    expect(fresh.length).toBeGreaterThan(0);
    for (const e of fresh) expect(e.contentVersion).toBe('map01-c0.4');
  });
});
