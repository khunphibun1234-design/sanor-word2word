/** Shared store-flow helpers for unit tests (not a test file itself). */
import { expect } from 'vitest';
import { createAppStore } from '../../src/app/store';
import type { KeyValueStore } from '../../src/storage/persist';
import type { EvidenceEvent } from '../../src/evidence/eventContract';
import { EVENTS_KEY } from '../../src/evidence/recorder';
import { WORD_IDS, word } from '../../src/missions/map01-canteen/content';
import * as R from '../../src/learning/retrieval/retrieval';
import * as B from '../../src/learning/build/builder';
import * as M from '../../src/learning/mission/mission';
import { turn } from '../../src/missions/map01-canteen/interaction';
import type { BuildTask } from '../../src/missions/map01-canteen/practice';
import type { RealtimePairAdapter } from '../../src/pair/realtime/adapter';

export class MemoryStore implements KeyValueStore {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}
export type App = ReturnType<typeof createAppStore>;
export const events = (s: MemoryStore) => JSON.parse(s.getItem(EVENTS_KEY) ?? '[]') as EvidenceEvent[];
export const named = (s: MemoryStore, n: string) => events(s).filter((e) => e.eventName === n);
export const tts = { mode: 'tts' as const, voiceLang: 'en-GB' };

/** A learner who finished Stages 1–4. */
export function atPersonalise(storage = new MemoryStore(), remote?: RealtimePairAdapter) {
  const app = remote ? createAppStore(storage, undefined, remote) : createAppStore(storage);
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

export function playRound(app: App) {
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

export async function atInteract() {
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

export const LEVELS = { cd0: 'can', cd1: 'can', cd2: 'with-help', cd3: 'not-yet', cd4: 'can', cd5: 'with-help' } as const;

export async function atTransfer() {
  const ctx = await atInteract();
  const s = ctx.app.getState();
  s.joinPairRoom(ctx.app.getState().data.pair.room!.visibleCode);
  playRound(ctx.app);
  s.swapRoles();
  playRound(ctx.app);
  expect(ctx.app.getState().data.cycle.current).toBe('transfer');
  return ctx;
}

export function finishTransfer(app: App, partner: 'trusted-friend' | 'classroom' = 'trusted-friend') {
  const s = app.getState();
  s.transferPartner(partner);
  s.transferDetail('place', 'night-market');
  s.transferDetail('food', 'fried-rice');
  if (partner === 'classroom') s.transferDetail('drink', 'iced-tea');
  expect(s.transferPlan()).toEqual([]);
  expect(s.transferEvidence({ functionsDone: ['greet', 'ask-first', 'order-food', 'ask-price', 'pay-thank'], partnerConfirmed: true })).toEqual([]);
  expect(s.submitReflection(LEVELS, null)).toEqual([]);
}
