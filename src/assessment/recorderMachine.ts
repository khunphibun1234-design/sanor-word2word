/**
 * Optional audio recording, as a pure state machine (spec §9.2):
 * explain → (user action) request microphone → recording with a visible timer
 * → stop (or the maximum is reached) → play back → save or delete / re-record.
 * Nothing is uploaded: a saved recording goes to the device's audio store only.
 */
import { MAX_RECORDING_SECONDS } from './speakingEvidence';

export type RecorderState =
  | { kind: 'explain' }
  | { kind: 'requesting' }
  | { kind: 'denied'; reason: 'permission' | 'unsupported' | 'error' }
  | { kind: 'recording'; startedAt: number; elapsed: number }
  | { kind: 'recorded'; seconds: number }
  | { kind: 'saved'; seconds: number };

export type RecorderEvent =
  | { type: 'start' }
  | { type: 'granted'; at: number }
  | { type: 'failed'; reason: 'permission' | 'unsupported' | 'error' }
  | { type: 'tick'; at: number }
  | { type: 'stop'; at: number }
  | { type: 'save' }
  | { type: 'discard' };

export const initialRecorder: RecorderState = { kind: 'explain' };

const seconds = (ms: number) => Math.max(0, Math.min(MAX_RECORDING_SECONDS, Math.round(ms / 1000)));

export function recorderStep(s: RecorderState, e: RecorderEvent): RecorderState {
  switch (e.type) {
    case 'start':
      return s.kind === 'explain' || s.kind === 'denied' || s.kind === 'recorded' || s.kind === 'saved' ? { kind: 'requesting' } : s;
    case 'granted':
      return s.kind === 'requesting' ? { kind: 'recording', startedAt: e.at, elapsed: 0 } : s;
    case 'failed':
      return s.kind === 'requesting' || s.kind === 'recording' ? { kind: 'denied', reason: e.reason } : s;
    case 'tick': {
      if (s.kind !== 'recording') return s;
      const elapsed = e.at - s.startedAt;
      // The maximum length stops the recording by itself.
      return elapsed >= MAX_RECORDING_SECONDS * 1000 ? { kind: 'recorded', seconds: MAX_RECORDING_SECONDS } : { ...s, elapsed };
    }
    case 'stop':
      return s.kind === 'recording' ? { kind: 'recorded', seconds: Math.max(1, seconds(e.at - s.startedAt)) } : s;
    case 'save':
      return s.kind === 'recorded' ? { kind: 'saved', seconds: s.seconds } : s;
    case 'discard':
      return s.kind === 'recorded' || s.kind === 'saved' ? { kind: 'explain' } : s;
  }
}

/** "0:07 / 1:00" */
export function timerText(elapsedMs: number): string {
  const s = Math.min(MAX_RECORDING_SECONDS, Math.floor(elapsedMs / 1000));
  const fmt = (n: number) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
  return `${fmt(s)} / ${fmt(MAX_RECORDING_SECONDS)}`;
}
