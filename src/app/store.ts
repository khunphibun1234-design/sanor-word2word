/**
 * Application store. Thin Zustand wrapper around the pure machines:
 * all rules live in learning/, app/screens.ts and storage/. This file only
 * wires them together and persists after every committed change.
 */
import { create } from 'zustand';
import { APP_VERSION, CONTENT_VERSION, MAP01 } from '../data/brand';
import { displayNameSchema, type AppState, type Settings } from '../data/schemas';
import type { PlayResult } from '../audio/audio';
import type { EventPayload, EvidenceEventName } from '../evidence/eventContract';
import { createRecorder, type EvidenceRecorder } from '../evidence/recorder';
import { completeStage, enterStage, frontier, STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
import { encounterReady, exploredCount, predict, viewClue, type Prediction } from '../learning/encounter/encounter';
import { exposedCount, noticeReady, openCard, recordAudio, recordExampleDwell } from '../learning/vocabulary/exposure';
import { word, type WordId } from '../missions/map01-canteen/content';
import { XP } from '../rewards/xp';
import { clearBackup, createInitialState, loadState, saveState, STATE_KEY, type KeyValueStore, type LoadResult } from '../storage/persist';
import { navigate, screenFromHash, SCREEN_META, STAGE_SCREEN, type NavError, type ScreenId } from './screens';

export type BootPhase = 'loading' | 'ready' | 'resetOffered';

export interface Notice {
  id: number;
  text: string;
}

export interface AppStore {
  boot: BootPhase;
  resetReason: Extract<LoadResult, { kind: 'reset' }>['reason'] | null;
  data: AppState;
  screen: ScreenId;
  notice: Notice | null;
  /** Read storage and decide where to start. `hash` is location.hash. */
  start(hash: string): void;
  /** React to a URL hash typed while the app is open. Only #teacher is honoured. */
  handleHash(hash: string): void;
  acceptReset(): void;
  createLearner(input: { displayName?: string; languageLevel: 'A1' | 'A2' | 'unspecified' }): void;
  acknowledgeBriefing(): void;
  go(screen: ScreenId): boolean;
  openStage(stage: StageId): boolean;
  updateSettings(patch: Partial<Settings>): void;
  showNotice(text: string): void;
  dismissNotice(): void;
  eraseAllData(): void;

  // Stage 1 Encounter
  viewClue(wordId: WordId): void;
  predictClue(wordId: WordId, prediction: Prediction): void;
  // Stage 2 Notice
  openWordCard(wordId: WordId): void;
  wordAudioPlayed(wordId: WordId, clip: 'word' | 'example', result: PlayResult, rate: 'normal' | 'slow'): void;
  exampleDwell(wordId: WordId, dwellMs: number): void;
  /** Read-only access to the local evidence log (tests, teacher export later). */
  evidence: EvidenceRecorder;
}

export function describeNavError(e: NavError): string {
  switch (e.code) {
    case 'STAGE_LOCKED':
      return `${STAGE_META[e.stage].label} is locked. Finish the earlier stages first.`;
    case 'NEEDS_LEARNER':
      return 'Please start your profile first.';
    case 'MAP_NOT_COMPLETED':
      return 'The Learning Summary opens when you finish Map 01.';
    case 'UNKNOWN_SCREEN':
      return 'That page does not exist.';
  }
}

function deviceCategory(): 'phone' | 'tablet' | 'desktop' | 'unknown' {
  if (typeof window === 'undefined' || !window.matchMedia) return 'unknown';
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const w = Math.min(window.screen?.width ?? window.innerWidth, window.screen?.height ?? window.innerHeight);
  if (!coarse) return 'desktop';
  return w < 600 ? 'phone' : 'tablet';
}

const browserStore = (): KeyValueStore | null => {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

let noticeSeq = 0;

export const createAppStore = (storage: KeyValueStore | null = browserStore()) =>
  create<AppStore>()((set, get) => {
    const commit = (data: AppState) => {
      set({ data });
      if (storage) saveState(storage, data);
    };

    const evidence = createRecorder(storage, () => {
      const { session } = get().data;
      return session ? { sessionId: session.sessionId, learnerId: session.learnerId, appVersion: APP_VERSION, contentVersion: CONTENT_VERSION } : null;
    });
    /** Record an evidence event; returns its id (used as the stage-completion evidence reference). */
    const record = (name: EvidenceEventName, stage: StageId, payload: EventPayload): string | null => {
      const r = evidence.record(name, stage, payload);
      return r.ok ? r.event.eventId : null;
    };

    /** Complete `stage` if it is the frontier and `ready`; records the completion event first (spec §15.4: no completion without evidence). */
    const completeIfReady = (data: AppState, stage: StageId, ready: boolean, name: EvidenceEventName, payload: EventPayload, xp: number): AppState => {
      if (!ready || frontier(data.cycle) !== stage) return data;
      const ref = record(name, stage, payload);
      if (!ref) return data;
      const r = completeStage(data.cycle, stage, ref, new Date().toISOString());
      if (!r.ok) return data;
      const session = data.session ? { ...data.session, currentStage: r.state.current } : null;
      return { ...data, cycle: r.state, session, rewards: { ...data.rewards, xp: data.rewards.xp + xp } };
    };

    return {
      boot: 'loading',
      resetReason: null,
      data: createInitialState(),
      screen: 'splash',
      notice: null,

      start(hash) {
        const result: LoadResult = storage ? loadState(storage) : { kind: 'fresh', state: createInitialState() };
        if (result.kind === 'reset') {
          set({ boot: 'resetOffered', resetReason: result.reason, data: result.state, screen: 'splash' });
          return;
        }
        set({ boot: 'ready', data: result.state, screen: 'splash' });
        if (result.kind === 'loaded' && storage) saveState(storage, result.state);
        get().handleHash(hash);
      },

      handleHash(hash) {
        const fromHash = screenFromHash(hash);
        if (!fromHash) return;
        if ('screen' in fromHash) get().go(fromHash.screen);
        else get().showNotice('That link cannot open a stage. Stages unlock as you learn.');
      },

      acceptReset() {
        const fresh = createInitialState();
        if (storage) saveState(storage, fresh);
        set({ boot: 'ready', resetReason: null, data: fresh, screen: 'splash' });
      },

      createLearner({ displayName, languageLevel }) {
        const now = new Date().toISOString();
        const name = displayName === undefined ? undefined : displayNameSchema.safeParse(displayName);
        const learnerId = crypto.randomUUID();
        const data = get().data;
        commit({
          ...data,
          learner: {
            learnerId,
            ...(name?.success && name.data ? { displayName: name.data } : {}),
            languageLevel,
            createdAt: now,
            updatedAt: now,
          },
          session: {
            sessionId: crypto.randomUUID(),
            learnerId,
            mapId: MAP01.id,
            appVersion: APP_VERSION,
            contentVersion: CONTENT_VERSION,
            startedAt: now,
            deviceCategory: deviceCategory(),
            offlineMode: typeof navigator !== 'undefined' ? !navigator.onLine : false,
            currentStage: data.cycle.current,
          },
        });
        set({ screen: 'briefing' });
      },

      acknowledgeBriefing() {
        const data = get().data;
        if (!data.briefingAcknowledged && !data.cycle.completed.encounter) record('encounter_started', 'encounter', { storyAcknowledged: true });
        commit({ ...data, briefingAcknowledged: true });
        get().go('explore');
      },

      go(screen) {
        const { data } = get();
        const r = navigate({ hasLearner: data.learner !== null, cycle: data.cycle }, screen);
        if (!r.ok) {
          get().showNotice(describeNavError(r.error));
          return false;
        }
        set({ screen: r.screen });
        return true;
      },

      openStage(stage) {
        const { data } = get();
        const r = enterStage(data.cycle, stage);
        if (!r.ok) {
          get().showNotice(`${STAGE_META[stage].label} is locked. Finish the earlier stages first.`);
          return false;
        }
        const session = data.session ? { ...data.session, currentStage: r.state.current } : null;
        commit({ ...data, cycle: r.state, session });
        return get().go(STAGE_SCREEN[stage]);
      },

      updateSettings(patch) {
        const data = get().data;
        commit({ ...data, settings: { ...data.settings, ...patch } });
      },

      showNotice(text) {
        set({ notice: { id: ++noticeSeq, text } });
      },

      dismissNotice() {
        set({ notice: null });
      },

      eraseAllData() {
        evidence.clear();
        if (storage) {
          storage.removeItem(STATE_KEY);
          clearBackup(storage);
        }
        set({ boot: 'ready', data: createInitialState(), screen: 'splash', notice: null });
      },

      evidence,

      viewClue(wordId) {
        const data = get().data;
        if (!data.learner) return;
        const first = !data.encounter.clues[wordId];
        const encounter = viewClue(data.encounter, wordId, new Date().toISOString());
        record('scene_clue_viewed', 'encounter', { wordId, objectId: word(wordId).sceneObjectId, firstView: first });
        if (first) commit({ ...data, encounter });
      },

      predictClue(wordId, prediction) {
        const data = get().data;
        if (!data.learner) return;
        const r = predict(data.encounter, wordId, prediction, new Date().toISOString());
        if (!r.ok) return;
        // Prior knowledge only: `matches` is evidence for the teacher, never mastery or a score shown as right/wrong.
        record('prior_word_prediction', 'encounter', { wordId, prediction, matches: prediction === 'unsure' ? null : prediction === wordId });
        let next: AppState = { ...data, encounter: r.state, rewards: { ...data.rewards, xp: data.rewards.xp + XP.encounterClue } };
        next = completeIfReady(next, 'encounter', encounterReady(r.state, next.briefingAcknowledged), 'encounter_completed', { cluesExplored: exploredCount(r.state) }, XP.encounterComplete);
        commit(next);
      },

      openWordCard(wordId) {
        const data = get().data;
        if (!data.learner) return;
        const vocabulary = openCard(data.vocabulary, data.learner.learnerId, wordId);
        record('word_card_opened', 'notice', { wordId, openCount: vocabulary[wordId]!.cardOpenedCount });
        commit({ ...data, vocabulary });
      },

      wordAudioPlayed(wordId, clip, result, rate) {
        // Only audio that really played counts. Muted or unavailable audio is not evidence of listening.
        if (result.mode !== 'tts' && result.mode !== 'recorded') return;
        const data = get().data;
        const r = recordAudio(data.vocabulary, wordId, new Date().toISOString());
        if (!r.ok) return;
        record('word_audio_played', 'notice', { wordId, clip, mode: result.mode, voiceLang: result.voiceLang, rate });
        afterExposure({ ...data, vocabulary: r.state });
      },

      exampleDwell(wordId, dwellMs) {
        const data = get().data;
        const before = data.vocabulary[wordId];
        if (!before || before.exampleViewed) return;
        const r = recordExampleDwell(data.vocabulary, wordId, dwellMs, new Date().toISOString());
        if (!r.ok || !r.state[wordId]?.exampleViewed) return;
        record('word_example_viewed', 'notice', { wordId, dwellMs: Math.round(dwellMs) });
        afterExposure({ ...data, vocabulary: r.state });
      },
    };

    // Declared after `return` but hoisted: completes Notice once all ten words are exposed.
    function afterExposure(next: AppState) {
      commit(completeIfReady(next, 'notice', noticeReady(next.vocabulary), 'notice_completed', { wordsExposed: exposedCount(next.vocabulary) }, XP.noticeComplete));
    }
  });

export const useApp = createAppStore();

/** Title shown in the browser tab for the current screen. */
export const screenTitle = (s: ScreenId) => SCREEN_META[s].title;
