import { describe, expect, it } from 'vitest';
import { SCHEMA_VERSION } from '../../src/data/schemas';
import {
  BACKUP_KEY, createInitialState, loadState, migrate, MIGRATIONS, saveState, STATE_KEY, type KeyValueStore, type Migration,
} from '../../src/storage/persist';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

describe('versioned persistence', () => {
  it('starts fresh when nothing is stored', () => {
    expect(loadState(new MemoryStore()).kind).toBe('fresh');
  });

  it('round-trips a valid state', () => {
    const store = new MemoryStore();
    const s = createInitialState();
    s.rewards.xp = 40;
    saveState(store, s);
    const r = loadState(store);
    expect(r.kind).toBe('loaded');
    expect(r.state.rewards.xp).toBe(40);
  });

  it('uses the branded storage key', () => {
    expect(STATE_KEY).toBe('sanor-word2world:state');
  });

  it.each([
    ['unreadable', '{not json'],
    ['invalid', JSON.stringify({ schemaVersion: 1, learner: 'oops' })],
    ['invalid', JSON.stringify([1, 2])],
    ['invalid', JSON.stringify({ hello: 'world' })],
    ['future-version', JSON.stringify({ schemaVersion: SCHEMA_VERSION + 5 })],
  ])('offers a safe reset (%s) and keeps a backup copy', (reason, text) => {
    const store = new MemoryStore();
    store.setItem(STATE_KEY, text);
    const r = loadState(store);
    expect(r).toMatchObject({ kind: 'reset', reason });
    expect(store.getItem(BACKUP_KEY)).toBe(text);
    expect(r.state).toEqual(createInitialState());
  });

  it('rejects tampered XP (negative) as invalid instead of trusting it', () => {
    const store = new MemoryStore();
    const s = createInitialState();
    store.setItem(STATE_KEY, JSON.stringify({ ...s, rewards: { ...s.rewards, xp: -10 } }));
    expect(loadState(store)).toMatchObject({ kind: 'reset', reason: 'invalid' });
  });

  it('runs a migration chain in order', () => {
    const migrations: Record<number, Migration> = {
      0: (s) => ({ ...s, schemaVersion: 1, step0: true }),
      1: (s) => ({ ...s, schemaVersion: 2, step1: true }),
    };
    expect(migrate({ schemaVersion: 0 }, migrations, 2)).toEqual({ schemaVersion: 2, step0: true, step1: true });
  });

  it('fails safely when a migration step is missing', () => {
    expect(() => migrate({ schemaVersion: 0 }, {}, 1)).toThrow(/No migration/);
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify({ schemaVersion: 0 }));
    expect(loadState(store, {})).toMatchObject({ kind: 'reset', reason: 'migration-failed' });
  });

  it('migrates an older stored state to the current schema', () => {
    const store = new MemoryStore();
    const current = createInitialState();
    const { briefingAcknowledged: _drop, ...legacy } = current;
    store.setItem(STATE_KEY, JSON.stringify({ ...legacy, schemaVersion: 0 }));
    const r = loadState(store, { ...MIGRATIONS, 0: (s) => ({ ...s, schemaVersion: 1, briefingAcknowledged: false }) });
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 0 });
  });

  it('loads a real v1 state saved by Phases 02–03 and keeps the learner and progress (v1 → v2)', () => {
    const store = new MemoryStore();
    const learnerId = '6f1c2a54-3b0e-4f5e-9c8a-1d2e3f4a5b6c';
    const v1 = {
      schemaVersion: 1,
      appVersion: '0.3.0',
      contentVersion: 'map01-c0.1',
      learner: { learnerId, languageLevel: 'A2', createdAt: '2026-12-15T01:00:00.000Z', updatedAt: '2026-12-15T01:00:00.000Z' },
      session: null,
      briefingAcknowledged: true,
      cycle: { current: 'encounter', completed: {}, mapCompleted: false },
      rewards: { xp: 0, stars: 0, badges: [] },
      settings: { audioMuted: true, reducedMotion: 'system', highContrast: false, textSize: 'normal', tutorialSeen: true },
    };
    store.setItem(STATE_KEY, JSON.stringify(v1));
    const r = loadState(store);
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 1 });
    if (r.kind !== 'loaded') throw new Error('not loaded');
    expect(r.state.learner?.learnerId).toBe(learnerId);
    expect(r.state.settings.audioMuted).toBe(true);
    expect(r.state.encounter).toEqual({ clues: {} });
    expect(r.state.vocabulary).toEqual({}); // no word is marked seen or learned by migrating
  });

  it('never throws when storage itself is unavailable', () => {
    const broken: KeyValueStore = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('full'); }, removeItem() {} };
    expect(loadState(broken).kind).toBe('fresh');
    expect(saveState(broken, createInitialState())).toBe(false);
  });
});
