import { describe, expect, it } from 'vitest';
import { createAppStore } from '../../src/app/store';
import { STATE_KEY, loadState, type KeyValueStore } from '../../src/storage/persist';
import type { EvidenceEvent } from '../../src/evidence/eventContract';
import { EVENTS_KEY } from '../../src/evidence/recorder';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import * as R from '../../src/learning/retrieval/retrieval';
import * as B from '../../src/learning/build/builder';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import type { BuildTask } from '../../src/missions/map01-canteen/practice';

class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
type App = ReturnType<typeof createAppStore>;
const events = (s: MemoryStore) => JSON.parse(s.getItem(EVENTS_KEY) ?? '[]') as EvidenceEvent[];
const named = (s: MemoryStore, n: string) => events(s).filter((e) => e.eventName === n);
const tts = { mode: 'tts' as const, voiceLang: 'en-GB' };

/** A learner who finished Stages 1–4. */
function atPersonalise(storage = new MemoryStore()) {
  const app = createAppStore(storage);
  const s = app.getState();
  s.start('');
  s.createLearner({ displayName: 'Ploy', languageLevel: 'A2' });
  s.acknowledgeBriefing();
  for (const id of ['W01', 'W02', 'W03'] as const) {
    s.viewClue(id);
    s.predictClue(id, 'unsure');
  }
  for (const id of WORD_IDS) {
    s.openWordCard(id);
    s.wordAudioPlayed(id, 'word', tts, 'normal');
  }
  s.ensureRetrieve();
  while (R.currentItem(app.getState().data.retrieve!)) {
    const it = R.currentItem(app.getState().data.retrieve!)!;
    s.retrievalAnswer(it.type === 'typed-recall' ? word(it.wordId).en : it.wordId, 1000);
    s.retrievalNext();
  }
  s.ensureBuild();
  const right = (t: BuildTask) => (t.kind === 'order' ? t.accepted[0]!.join('-') : t.kind === 'missing' ? t.answer : t.patternId);
  while (B.currentTask(app.getState().data.build!)) {
    s.buildSubmit(right(B.currentTask(app.getState().data.build!)!), 1000);
    s.buildNext();
  }
  expect(app.getState().data.cycle.current).toBe('personalise');
  return { app, storage };
}

function playRound(app: App) {
  const s = app.getState();
  s.briefingNext();
  s.briefingNext();
  let m = app.getState().data.pair.mission!;
  let guard = 0;
  while (M.openTurn(m) && guard++ < 40) {
    const t = M.openTurn(m)!;
    s.missionSpoken();
    s.missionConfirm(M.expectedValue(M.currentRound(app.getState().data.pair.mission!), turn(t.turnId)));
    m = app.getState().data.pair.mission!;
  }
}

async function atInteract() {
  const ctx = atPersonalise();
  const s = ctx.app.getState();
  s.setChoice('cardName', 'Ploy');
  s.setChoice('foodNote', 'No pork please');
  s.setChoice('drinkId', 'orange-juice');
  expect(s.generateMissionCard()).toBe(true);
  s.confirmMissionCard();
  expect(ctx.app.getState().data.cycle.current).toBe('interact');
  await s.createPairRoom();
  return ctx;
}

describe('Personalise through the store', () => {
  it('Personalise is locked before Build and Interact is locked before Personalise', () => {
    const { app } = atPersonalise();
    expect(app.getState().openStage('interact')).toBe(false);
    expect(app.getState().go('pairRoom')).toBe(false);
  });

  it('records choices as codes only; free text never reaches evidence', () => {
    const { app, storage } = atPersonalise();
    const s = app.getState();
    s.setChoice('cardName', 'Ploy');
    s.setChoice('foodNote', 'No pork please');
    s.setChoice('spice', 'spicy-ok');
    s.setChoice('backupMealId', 'curry-rice');
    expect(named(storage, 'profile_choice_changed').map((e) => e.payload)).toEqual([
      { field: 'cardName', provided: true },
      { field: 'foodNote', provided: true },
      { field: 'spice', value: 'spicy-ok' },
      { field: 'backupMealId', value: 'curry-rice' },
    ]);
    expect(JSON.stringify(events(storage))).not.toMatch(/Ploy|pork/);
    expect(app.getState().data.personalise.choices).toMatchObject({ cardName: 'Ploy', foodNote: 'No pork please' });
  });

  it('an impossible plan cannot become a card; a good plan completes Personalise once', () => {
    const { app, storage } = atPersonalise();
    const s = app.getState();
    s.setChoice('backupMealId', 'curry-rice'); // spicy, but the card says no spicy
    expect(s.generateMissionCard()).toBe(false);
    s.confirmMissionCard();
    expect(app.getState().data.cycle.completed.personalise).toBeUndefined();
    s.setChoice('spice', 'spicy-ok');
    expect(s.generateMissionCard()).toBe(true);
    s.confirmMissionCard();
    s.confirmMissionCard();
    expect(named(storage, 'mission_card_generated')).toHaveLength(1);
    expect(named(storage, 'personalise_completed')).toHaveLength(1);
    expect(app.getState().data.cycle.current).toBe('interact');
  });
});

describe('Interact through the store (local pass-and-play)', () => {
  it('pair room: wrong code is refused, right code pairs and assigns roles; no code or name in evidence', async () => {
    const { app, storage } = await atInteract();
    const room = app.getState().data.pair.room!;
    expect(room.status).toBe('open');
    expect(app.getState().joinPairRoom(room.visibleCode === 'ZZZZZZ' ? 'YYYYYY' : 'ZZZZZZ')).toBe('CODE_MISMATCH');
    expect(app.getState().data.pair.mission).toBeNull();
    expect(app.getState().joinPairRoom(room.visibleCode.toLowerCase())).toBeNull();
    const d = app.getState().data;
    expect(d.pair.room!.status).toBe('paired');
    expect(M.currentRound(d.pair.mission!)).toMatchObject({ round: 1, customer: 'p1', briefing: 'customer' });
    expect(M.currentRound(d.pair.mission!).card).toMatchObject({ source: 'personal', drinkId: 'orange-juice', cardName: 'Ploy' });
    expect(named(storage, 'role_assigned').map((e) => e.payload)).toEqual([
      { round: 1, player: 'p1', role: 'customer' },
      { round: 1, player: 'p2', role: 'vendor' },
    ]);
    const all = JSON.stringify(events(storage));
    expect(all).not.toContain(room.visibleCode);
    expect(all).not.toContain(room.internalTokenHash);
    expect(all).not.toContain('Ploy');
  });

  it('round 1 alone does not pass Interact; after the swap round 2 completes it with a star', async () => {
    const { app, storage } = await atInteract();
    const s = app.getState();
    s.joinPairRoom(app.getState().data.pair.room!.visibleCode);
    const stars0 = app.getState().data.rewards.stars;
    playRound(app);
    let d = app.getState().data;
    // Personal card: chicken and rice + orange juice = 35 baht, pay 50, change 15.
    expect(M.currentRound(d.pair.mission!).result).toEqual({ ok: true, total: 35, change: 15, failures: [] });
    expect(d.cycle.completed.interact).toBeUndefined();
    expect(named(storage, 'interact_completed')).toHaveLength(0);
    expect(named(storage, 'role_completed').map((e) => e.payload.role)).toEqual(['customer', 'vendor']);
    s.swapRoles();
    expect(named(storage, 'roles_swapped')).toHaveLength(1);
    playRound(app);
    d = app.getState().data;
    // Default card (spec §4.5): chicken and rice + water = 30, change 20.
    expect(d.pair.mission!.rounds[1]!.result).toEqual({ ok: true, total: 30, change: 20, failures: [] });
    expect(d.cycle.completed.interact).toBeDefined();
    expect(d.cycle.current).toBe('transfer');
    expect(d.rewards.stars).toBe(stars0 + 1);
    expect(d.pair.room!.status).toBe('closed');
    expect(named(storage, 'interact_completed')).toHaveLength(1);
    expect(named(storage, 'mission_result_submitted').map((e) => e.payload)).toEqual([
      expect.objectContaining({ round: 1, ok: true, total: 35, change: 15 }),
      expect.objectContaining({ round: 2, ok: true, total: 30, change: 20 }),
    ]);
    const turns = named(storage, 'speaking_turn_marked');
    expect(turns).toHaveLength(26);
    expect(turns.every((e) => e.payload.listenerCorrect === true)).toBe(true);
    // Both players initiated in both roles.
    for (const p of ['p1', 'p2']) for (const role of ['customer', 'vendor']) expect(turns.some((e) => e.payload.speaker === p && e.payload.speakerRole === role)).toBe(true);
  });

  it('hints and a revealed turn are recorded separately from correctness', async () => {
    const { app, storage } = await atInteract();
    const s = app.getState();
    s.joinPairRoom(app.getState().data.pair.room!.visibleCode);
    s.briefingNext();
    s.briefingNext();
    s.missionHint();
    s.missionHint();
    for (let i = 0; i < 3; i++) {
      s.missionSpoken();
      s.missionConfirm('Goodbye');
    }
    s.missionReveal();
    expect(named(storage, 'hint_requested').filter((e) => e.stage === 'interact').map((e) => e.payload.level)).toEqual([1, 2]);
    const marks = named(storage, 'speaking_turn_marked');
    expect(marks.map((e) => [e.payload.listenerCorrect, e.payload.revealed, e.payload.hintLevel])).toEqual([
      [false, false, 2],
      [false, false, 2],
      [false, false, 2],
      [false, true, 2],
    ]);
    expect(M.openTurn(app.getState().data.pair.mission!)?.turnId).toBe('T02');
  });

  it('mission state survives a reload; private cards are not left open (briefing step is stored, not visibility)', async () => {
    const { app, storage } = await atInteract();
    app.getState().joinPairRoom(app.getState().data.pair.room!.visibleCode);
    app.getState().briefingNext();
    const again = createAppStore(storage);
    again.getState().start('');
    expect(M.currentRound(again.getState().data.pair.mission!).briefing).toBe('vendor');
    expect(again.getState().data.pair.room!.status).toBe('paired');
  });
});

describe('Schema v3 → v4 migration', () => {
  it('adds empty personalise and pair state and keeps earlier progress', () => {
    const { storage } = atPersonalise();
    const raw = JSON.parse(storage.getItem(STATE_KEY)!);
    const v3 = { ...raw, schemaVersion: 3 };
    delete v3.personalise;
    delete v3.pair;
    const store = new MemoryStore();
    store.setItem(STATE_KEY, JSON.stringify(v3));
    const r = loadState(store);
    expect(r).toMatchObject({ kind: 'loaded', migratedFrom: 3 });
    if (r.kind !== 'loaded') throw new Error();
    expect(r.state.cycle.current).toBe('personalise');
    expect(r.state.personalise).toEqual({ choices: null, cardGeneratedAt: null });
    expect(r.state.pair).toEqual({ room: null, mission: null });
  });
});
