import { describe, expect, it } from 'vitest';
import { EVIDENCE_EVENT_NAMES } from '../../src/evidence/eventContract';
import { createRecorder, EVENTS_KEY, MAX_EVENTS } from '../../src/evidence/recorder';
import type { KeyValueStore } from '../../src/storage/persist';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
const ctx = { sessionId: '0b9f6a3e-1c2d-4e5f-8a9b-0c1d2e3f4a5b', learnerId: '6f1c2a54-3b0e-4f5e-9c8a-1d2e3f4a5b6c', appVersion: '0.9.0', contentVersion: 'map01-c0.2' };

describe('evidence recorder', () => {
  it('covers every event name in spec §3.4 (36 names) plus 4 Phase 08 speaking/report names, 1 Phase 09 pairing name and 1 STEP 01.1 mission-history name, no duplicates', () => {
    expect(EVIDENCE_EVENT_NAMES).toHaveLength(42);
    expect(new Set(EVIDENCE_EVENT_NAMES).size).toBe(42);
    expect(EVIDENCE_EVENT_NAMES).toContain('mission_attempt_archived');
  });
  it('writes the full §14 envelope and persists it under its own key', () => {
    const store = new MemoryStore();
    const rec = createRecorder(store, () => ctx);
    const r = rec.record('word_card_opened', 'notice', { wordId: 'W01', openCount: 1 }, '2026-12-15T02:00:00.000Z');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.event).toMatchObject({ eventName: 'word_card_opened', stage: 'notice', mapId: 'map01-canteen', ...ctx, payload: { wordId: 'W01', openCount: 1 } });
    expect(r.event.eventId).toMatch(/^[0-9a-f-]{36}$/);
    expect(r.persisted).toBe(true);
    expect(JSON.parse(store.getItem(EVENTS_KEY)!)).toHaveLength(1);
    // Survives a reload.
    expect(createRecorder(store, () => ctx).all()).toHaveLength(1);
  });
  it('refuses free text, names and unknown events in the payload (privacy, spec §14)', () => {
    const rec = createRecorder(new MemoryStore(), () => ctx);
    expect(rec.record('word_card_opened', 'notice', { name: 'Ploy Saetang' }).ok).toBe(false);
    expect(rec.record('word_card_opened', 'notice', { note: 'x'.repeat(65) }).ok).toBe(false);
    expect(rec.record('not_an_event' as never, 'notice', {}).ok).toBe(false);
    expect(rec.all()).toHaveLength(0);
  });
  it('records nothing without an active learner session', () => {
    expect(createRecorder(new MemoryStore(), () => null).record('encounter_started', 'encounter', {}).ok).toBe(false);
  });
  it('drops damaged stored entries instead of failing, and caps the log', () => {
    const store = new MemoryStore();
    store.setItem(EVENTS_KEY, JSON.stringify([{ junk: true }]));
    const rec = createRecorder(store, () => ctx, { max: 20 });
    expect(rec.all()).toHaveLength(0);
    for (let i = 0; i < 23; i++) rec.record('scene_clue_viewed', 'encounter', { i });
    expect(rec.all()).toHaveLength(20);
    expect(MAX_EVENTS).toBeGreaterThanOrEqual(1000);
    expect(rec.all()[0]!.payload.i).toBe(3);
  });
  it('still records in memory when storage is full', () => {
    const full: KeyValueStore = { getItem: () => null, setItem() { throw new Error('quota'); }, removeItem() {} };
    const r = createRecorder(full, () => ctx).record('encounter_started', 'encounter', {});
    expect(r).toMatchObject({ ok: true, persisted: false });
  });
});
