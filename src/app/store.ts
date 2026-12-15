/**
 * Application store. Thin Zustand wrapper around the pure machines:
 * all rules live in learning/, app/screens.ts and storage/. This file only
 * wires them together and persists after every committed change.
 */
import { create } from 'zustand';
import { APP_VERSION, CONTENT_VERSION, MAP01 } from '../data/brand';
import { displayNameSchema, type AppState, type Settings } from '../data/schemas';
import { enterStage, STAGE_META, type StageId } from '../learning/cycle/wordLinkLife';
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
        commit({ ...get().data, briefingAcknowledged: true });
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
        if (storage) {
          storage.removeItem(STATE_KEY);
          clearBackup(storage);
        }
        set({ boot: 'ready', data: createInitialState(), screen: 'splash', notice: null });
      },
    };
  });

export const useApp = createAppStore();

/** Title shown in the browser tab for the current screen. */
export const screenTitle = (s: ScreenId) => SCREEN_META[s].title;
