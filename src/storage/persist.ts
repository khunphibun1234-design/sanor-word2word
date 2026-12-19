/**
 * Versioned local persistence with migrations and a safe reset path
 * (spec §13 "Version stored state. Provide migrations or a safe reset path").
 *
 * Never throws on bad data: unreadable or unknown-version state is copied to a
 * backup key (so it can still be exported) and the app starts fresh.
 */
import { APP_VERSION, CONTENT_VERSION, STORAGE_PREFIX } from '../data/brand';
import { appStateSchema, SCHEMA_VERSION, type AppState } from '../data/schemas';
import { initialCycle } from '../learning/cycle/wordLinkLife';
import { afterImmediate, openLessonEnd, type ReviewWords } from '../learning/review/scheduler';
import { emptyTransfer } from '../learning/transfer/transfer';
import { emptySpeaking } from '../assessment/speakingEvidence';
import { migrateV7toV8 } from './migrateV8';

export const STATE_KEY = `${STORAGE_PREFIX}:state`;
export const BACKUP_KEY = `${STORAGE_PREFIX}:state-backup`;

/** Migration n converts a stored object at schemaVersion n into n+1. */
export type Migration = (old: Record<string, unknown>) => Record<string, unknown>;
export const MIGRATIONS: Record<number, Migration> = {
  // v1 (Phases 02–03) → v2 (Phase 04): no Encounter clues or vocabulary progress existed yet.
  // A learner whose stored cycle somehow shows Encounter/Notice complete keeps it; nothing is invented.
  1: (s) => ({ ...s, schemaVersion: 2, encounter: { clues: {} }, vocabulary: {} }),
  // v2 (Phase 04) → v3 (Phase 05): no retrieval or build work existed yet. New mastery dimensions start false.
  2: (s) => {
    const vocab = (s.vocabulary ?? {}) as Record<string, Record<string, unknown>>;
    const vocabulary = Object.fromEntries(Object.entries(vocab).map(([k, v]) => [k, { meaningRecognised: false, audioRecognised: false, formRetrieved: false, ...v }]));
    return { ...s, schemaVersion: 3, vocabulary, retrieve: null, build: null, responses: [] };
  },
  // v3 (Phase 05) → v4 (Phase 06): no personal card or pair room existed yet.
  3: (s) => ({ ...s, schemaVersion: 4, personalise: { choices: null, cardGeneratedAt: null }, pair: { room: null, mission: null } }),
  // v4 (Phase 06) → v5 (Phase 07): no Transfer, reflection or review existed yet. A learner who already finished
  // Retrieve starts the review schedule from then; one who finished the Lunch Mission has the end-of-lesson review due now.
  4: (s) => {
    const vocab = (s.vocabulary ?? {}) as Record<string, Record<string, unknown>>;
    const vocabulary = Object.fromEntries(Object.entries(vocab).map(([k, v]) => [k, { retainedAfterDelay: false, ...v }]));
    const completed = ((s.cycle as { completed?: Record<string, string> } | undefined)?.completed ?? {}) as Record<string, string>;
    let words: ReviewWords = {};
    if (completed.retrieve) words = afterImmediate(words, completed.retrieve);
    if (completed.interact) words = openLessonEnd(words, new Date()).words;
    return { ...s, schemaVersion: 5, vocabulary, transfer: emptyTransfer(), reflections: [], review: { words, session: null, sessionStep: { round: 0 } } };
  },
  // v5 (Phase 07) → v6 (Phase 08): no speaking evidence existed yet; the nickname is not shared until the learner allows it.
  5: (s) => ({ ...s, schemaVersion: 6, speaking: emptySpeaking() }),
  // v6 (Phase 08) → v7 (Phase 09): no two-device room existed yet.
  6: (s) => ({ ...s, schemaVersion: 7, pair: { ...(s.pair as object), link: null } }),
  // v7 (Phases 09–10, builds ≤ 0.12.0) → v8 (STEP 01): re-derive learning evidence from stored records;
  // unknown stays unknown (null) and an evidenceAudit marker records what could not be verified.
  7: (s) => migrateV7toV8(s),
  // v8 (STEP 01, build 0.13.0) → v9 (STEP 01.1): mission attempt history starts now. The current mission (if any)
  // stays the current attempt; an attempt replaced before this update cannot be recovered, so it is never invented:
  // a learner who had already reached the Lunch Mission is marked 'earlier-attempts-unknown'.
  8: (s) => {
    const pair = (s.pair ?? {}) as Record<string, unknown>;
    if (Array.isArray(pair.history) && typeof pair.historyCoverage === 'string') return { ...s, schemaVersion: 9 };
    const completed = ((s.cycle as { completed?: Record<string, string> } | undefined)?.completed ?? {}) as Record<string, string>;
    const reached = !!pair.mission || !!pair.link || !!pair.room || !!completed.interact;
    return { ...s, schemaVersion: 9, pair: { ...pair, history: [], historyCoverage: reached ? 'earlier-attempts-unknown' : 'complete' } };
  },
  // v9 (STEP 01.1) → v10 (STEP 01.2, GPT-F01): retention-aware coverage. The v9 policy cut the history to 20
  // without counting what it removed. A v9 history that holds fewer than 20 summaries was never cut: removed
  // totals are exactly zero. A history at the cap MAY have been cut, so it is marked truncated and its removed
  // totals are unknown (null): lifetime numbers then cover the stored attempts only. Nothing is invented.
  9: (s) => {
    const pair = (s.pair ?? {}) as Record<string, unknown>;
    if ('historyRetired' in pair) return { ...s, schemaVersion: 10 };
    const history = Array.isArray(pair.history) ? pair.history : [];
    const coverage = (pair.historyCoverage as string) ?? 'complete';
    const atCap = history.length >= 20;
    const cut = coverage === 'earlier-attempts-unknown' ? 'truncated-and-earlier-attempts-unknown' : 'truncated';
    return {
      ...s,
      schemaVersion: 10,
      pair: { ...pair, history, historyCoverage: atCap ? cut : coverage, historyRetired: atCap ? null : { attempts: 0, completed: 0, abandoned: 0, learnerHints: 0, partnerHints: 0, roles: { customer: false, vendor: false } } },
    };
  },
};

export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export function createInitialState(): AppState {
  return {
    schemaVersion: SCHEMA_VERSION,
    appVersion: APP_VERSION,
    contentVersion: CONTENT_VERSION,
    learner: null,
    session: null,
    briefingAcknowledged: false,
    cycle: initialCycle(),
    rewards: { xp: 0, stars: 0, badges: [] },
    settings: { audioMuted: false, reducedMotion: 'system', highContrast: false, textSize: 'normal', tutorialSeen: false },
    encounter: { clues: {} },
    vocabulary: {},
    retrieve: null,
    build: null,
    responses: [],
    personalise: { choices: null, cardGeneratedAt: null },
    pair: { room: null, mission: null, link: null, history: [], historyCoverage: 'complete', historyRetired: { attempts: 0, completed: 0, abandoned: 0, learnerHints: 0, partnerHints: 0, roles: { customer: false, vendor: false } } },
    transfer: emptyTransfer(),
    reflections: [],
    review: { words: {}, session: null, sessionStep: { round: 0 } },
    speaking: emptySpeaking(),
  };
}

export type LoadResult =
  | { kind: 'fresh'; state: AppState }
  | { kind: 'loaded'; state: AppState; migratedFrom?: number }
  | { kind: 'reset'; state: AppState; reason: 'unreadable' | 'invalid' | 'future-version' | 'migration-failed' };

export function migrate(raw: Record<string, unknown>, migrations: Record<number, Migration> = MIGRATIONS, target = SCHEMA_VERSION) {
  let current = raw;
  let version = typeof current.schemaVersion === 'number' ? current.schemaVersion : NaN;
  while (version < target) {
    const step = migrations[version];
    if (!step) throw new Error(`No migration from schema v${version}`);
    current = step(current);
    const next = current.schemaVersion;
    if (typeof next !== 'number' || next !== version + 1) throw new Error(`Migration from v${version} did not produce v${version + 1}`);
    version = next;
  }
  return current;
}

export function loadState(store: KeyValueStore, migrations: Record<number, Migration> = MIGRATIONS): LoadResult {
  let text: string | null;
  try {
    text = store.getItem(STATE_KEY);
  } catch {
    return { kind: 'fresh', state: createInitialState() };
  }
  if (text === null) return { kind: 'fresh', state: createInitialState() };

  const reset = (reason: Extract<LoadResult, { kind: 'reset' }>['reason']): LoadResult => {
    try {
      store.setItem(BACKUP_KEY, text);
    } catch {
      /* storage full: the original key is left untouched until the next save */
    }
    return { kind: 'reset', state: createInitialState(), reason };
  };

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return reset('unreadable');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return reset('invalid');
  const obj = raw as Record<string, unknown>;
  const version = obj.schemaVersion;
  if (typeof version !== 'number' || !Number.isInteger(version)) return reset('invalid');
  if (version > SCHEMA_VERSION) return reset('future-version');

  let migrated: Record<string, unknown>;
  try {
    migrated = migrate(obj, migrations);
  } catch {
    return reset('migration-failed');
  }
  const parsed = appStateSchema.safeParse(migrated);
  if (!parsed.success) return reset('invalid');
  return version < SCHEMA_VERSION ? { kind: 'loaded', state: parsed.data, migratedFrom: version } : { kind: 'loaded', state: parsed.data };
}

export function saveState(store: KeyValueStore, state: AppState): boolean {
  try {
    store.setItem(STATE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function readBackup(store: KeyValueStore): string | null {
  try {
    return store.getItem(BACKUP_KEY);
  } catch {
    return null;
  }
}

export function clearBackup(store: KeyValueStore): void {
  try {
    store.removeItem(BACKUP_KEY);
  } catch {
    /* ignore */
  }
}
