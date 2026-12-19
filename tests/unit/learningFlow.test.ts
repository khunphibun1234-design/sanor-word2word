import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import type { EvidenceEvent } from '../../src/evidence/eventContract';
import { EVENTS_KEY } from '../../src/evidence/recorder';
import { WORD_IDS } from '../../src/missions/map01-canteen/content';
import { XP } from '../../src/rewards/xp';
import type { KeyValueStore } from '../../src/storage/persist';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
const events = (s: MemoryStore) => JSON.parse(s.getItem(EVENTS_KEY) ?? '[]') as EvidenceEvent[];
const names = (s: MemoryStore) => events(s).map((e) => e.eventName);

function startedLearner(storage = new MemoryStore()) {
  const app = createAppStore(storage);
  app.getState().start('');
  app.getState().createLearner({ displayName: 'Ploy', languageLevel: 'A2' });
  app.getState().acknowledgeBriefing();
  return { app, storage };
}
const tts = { mode: 'tts' as const, voiceLang: 'en-GB' };

describe('Encounter → Notice flow (store + evidence)', () => {
  it('story acknowledgement records encounter_started; Encounter completes after three answered clues', () => {
    const { app, storage } = startedLearner();
    expect(names(storage)).toEqual(['encounter_started']);
    const s = app.getState();
    s.viewClue('W01');
    s.predictClue('W01', 'W01');
    s.viewClue('W04');
    s.predictClue('W04', 'unsure');
    expect(app.getState().data.cycle.completed.encounter).toBeUndefined();
    s.viewClue('W09');
    s.predictClue('W09', 'W02');
    const d = app.getState().data;
    expect(d.cycle.completed.encounter).toBeDefined();
    expect(d.cycle.current).toBe('notice');
    expect(d.rewards.xp).toBe(3 * XP.encounterClue + XP.encounterComplete);
    const done = events(storage).find((e) => e.eventName === 'encounter_completed')!;
    expect(done.payload).toEqual({ cluesExplored: 3 });
    expect(names(storage).filter((n) => n === 'prior_word_prediction')).toHaveLength(3);
    // Predictions are not mastery: no vocabulary progress was created.
    expect(d.vocabulary).toEqual({});
  });

  it('every event carries the §14 envelope and no personal data', () => {
    const { app, storage } = startedLearner();
    app.getState().viewClue('W01');
    const d = app.getState().data;
    for (const e of events(storage)) {
      expect(e).toMatchObject({ sessionId: d.session!.sessionId, learnerId: d.learner!.learnerId, mapId: 'map01-canteen', appVersion: expect.any(String), contentVersion: 'map01-c0.4' }); // STEP 02: content version bumped
      expect(JSON.stringify(e)).not.toContain('Ploy');
    }
  });

  it('Notice: opening alone does nothing; audio or 5 s reading exposes; all ten complete the stage', () => {
    const { app, storage } = startedLearner();
    const s = app.getState();
    for (const id of ['W01', 'W02', 'W03'] as const) {
      s.viewClue(id);
      s.predictClue(id, 'unsure');
    }
    for (const id of WORD_IDS) s.openWordCard(id);
    expect(app.getState().data.cycle.completed.notice).toBeUndefined();
    // Muted / unavailable audio is not counted.
    s.wordAudioPlayed('W01', 'word', { mode: 'muted', voiceLang: null }, 'normal');
    s.wordAudioPlayed('W01', 'word', { mode: 'unavailable', voiceLang: null }, 'normal');
    expect(app.getState().data.vocabulary.W01!.audioPlayedCount).toBe(0);
    s.exampleDwell('W01', 4999);
    expect(app.getState().data.vocabulary.W01!.exposedAt).toBeNull();
    for (const id of WORD_IDS.slice(0, 5)) s.wordAudioPlayed(id, 'word', tts, 'normal');
    for (const id of WORD_IDS.slice(5)) s.exampleDwell(id, 5000);
    const d = app.getState().data;
    expect(d.cycle.completed.notice).toBeDefined();
    expect(d.cycle.current).toBe('retrieve');
    expect(names(storage).filter((n) => n === 'notice_completed')).toHaveLength(1);
    expect(names(storage).filter((n) => n === 'word_audio_played')).toHaveLength(5);
    expect(names(storage).filter((n) => n === 'word_example_viewed')).toHaveLength(5);
    // Extra exposures after completion do not complete it again.
    s.wordAudioPlayed('W01', 'example', tts, 'slow');
    expect(names(storage).filter((n) => n === 'notice_completed')).toHaveLength(1);
  });

  it('progress survives a reload (same storage, new app instance)', () => {
    const { app, storage } = startedLearner();
    app.getState().viewClue('W06');
    app.getState().predictClue('W06', 'W06');
    const again = createAppStore(storage);
    again.getState().start('');
    expect(again.getState().data.encounter.clues.W06).toMatchObject({ prediction: 'W06' });
    expect(again.getState().evidence.all().map((e) => e.eventName)).toEqual(['encounter_started', 'scene_clue_viewed', 'prior_word_prediction']);
  });

  it('erasing data on this device also erases the evidence log', () => {
    const { app, storage } = startedLearner();
    app.getState().eraseAllData();
    expect(storage.getItem(EVENTS_KEY)).toBeNull();
    expect(app.getState().evidence.all()).toHaveLength(0);
  });
});
