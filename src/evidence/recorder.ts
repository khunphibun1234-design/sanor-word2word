/**
 * Local evidence log. Events are validated against the contract, appended to
 * their own storage key (separate from app state, so a large log never blocks
 * saving progress) and never leave the device in this phase.
 *
 * Writes are best-effort: if storage is full, the in-memory log still holds
 * the event for this session and `record` reports `persisted: false`.
 */
import { STORAGE_PREFIX } from '../data/brand';
import type { KeyValueStore } from '../storage/persist';
import { evidenceEventSchema, type EventPayload, type EvidenceEvent, type EvidenceEventName } from './eventContract';
import type { StageId } from '../learning/cycle/wordLinkLife';

export const EVENTS_KEY = `${STORAGE_PREFIX}:events`;
/**
 * Oldest events are dropped beyond this many. A full Map 01 run is a few
 * hundred events (~400 bytes each), so 3,000 stays far below the usual 5 MB
 * localStorage quota while every write still re-serialises the log quickly.
 */
export const MAX_EVENTS = 3000;

export interface EnvelopeContext {
  sessionId: string;
  learnerId: string;
  appVersion: string;
  contentVersion: string;
}

export type RecordResult = { ok: true; event: EvidenceEvent; persisted: boolean } | { ok: false; reason: 'invalid'; issues: string[] };

export interface EvidenceRecorder {
  record(name: EvidenceEventName, stage: StageId, payload: EventPayload, at?: string): RecordResult;
  all(): readonly EvidenceEvent[];
  clear(): void;
}

function readLog(store: KeyValueStore | null): EvidenceEvent[] {
  if (!store) return [];
  try {
    const text = store.getItem(EVENTS_KEY);
    if (!text) return [];
    const raw: unknown = JSON.parse(text);
    if (!Array.isArray(raw)) return [];
    // Keep only events that still match the contract; a damaged entry never breaks the log.
    return raw.flatMap((e) => {
      const p = evidenceEventSchema.safeParse(e);
      return p.success ? [p.data] : [];
    });
  } catch {
    return [];
  }
}

export function createRecorder(
  store: KeyValueStore | null,
  context: () => EnvelopeContext | null,
  { newId = () => crypto.randomUUID(), max = MAX_EVENTS }: { newId?: () => string; max?: number } = {},
): EvidenceRecorder {
  let log = readLog(store);
  const persist = () => {
    if (!store) return false;
    try {
      store.setItem(EVENTS_KEY, JSON.stringify(log));
      return true;
    } catch {
      return false;
    }
  };
  return {
    record(name, stage, payload, at = new Date().toISOString()) {
      const ctx = context();
      if (!ctx) return { ok: false, reason: 'invalid', issues: ['no active learner session'] };
      const candidate = {
        eventId: newId(),
        eventName: name,
        timestamp: at,
        sessionId: ctx.sessionId,
        learnerId: ctx.learnerId,
        mapId: 'map01-canteen' as const,
        stage,
        appVersion: ctx.appVersion,
        contentVersion: ctx.contentVersion,
        payload,
      };
      const parsed = evidenceEventSchema.safeParse(candidate);
      if (!parsed.success) return { ok: false, reason: 'invalid', issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`) };
      log = [...log, parsed.data].slice(-max);
      return { ok: true, event: parsed.data, persisted: persist() };
    },
    all: () => log,
    clear() {
      log = [];
      try {
        store?.removeItem(EVENTS_KEY);
      } catch {
        /* ignore */
      }
    },
  };
}
