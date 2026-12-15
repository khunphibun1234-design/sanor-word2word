/**
 * Vocabulary audio (spec §9.1; decision D5).
 *
 * Order of preference for every clip:
 *   1. a recorded British English file listed in RECORDED_AUDIO (none yet);
 *   2. Web Speech synthesis with an en-GB voice (prototype fallback);
 *   3. "unavailable": the UI shows the transcript instead, and the learner can
 *      still complete Notice by reading (no penalty, spec §11).
 *
 * `play` must be called inside a tap/click handler: iOS only allows audio
 * that starts from a user gesture. The result says what actually happened, so
 * evidence never claims audio was heard when it was not.
 */

/** Recorded clips by key (e.g. 'w01-menu', 'w01-menu-example'). Empty until approved recordings exist. */
export const RECORDED_AUDIO: Readonly<Record<string, string>> = {};

export type PlayMode = 'recorded' | 'tts' | 'unavailable' | 'muted';
export interface PlayResult {
  mode: PlayMode;
  /** BCP-47 language of the voice actually used, when known (e.g. 'en-GB', 'en-US'). */
  voiceLang: string | null;
}

export interface PlayRequest {
  key: string;
  text: string;
  rate?: 'normal' | 'slow';
}

/** Minimal slices of the browser APIs so tests can inject fakes. */
export interface SynthLike {
  speak(u: SpeechSynthesisUtterance): void;
  cancel(): void;
  getVoices(): SpeechSynthesisVoice[];
}
export interface AudioDeps {
  synth: SynthLike | null;
  makeUtterance: ((text: string) => SpeechSynthesisUtterance) | null;
  playFile: ((url: string) => Promise<void>) | null;
  recorded: Readonly<Record<string, string>>;
  /** How long to wait for speech to start before reporting "unavailable". */
  startTimeoutMs: number;
}

export function browserAudioDeps(): AudioDeps {
  const w = typeof window !== 'undefined' ? window : undefined;
  const synth = w && 'speechSynthesis' in w && w.speechSynthesis ? w.speechSynthesis : null;
  const Utter = w && 'SpeechSynthesisUtterance' in w ? w.SpeechSynthesisUtterance : null;
  return {
    synth,
    makeUtterance: Utter ? (t) => new Utter(t) : null,
    playFile: w && 'Audio' in w ? (url) => new w.Audio(url).play() : null,
    recorded: RECORDED_AUDIO,
    startTimeoutMs: 2500,
  };
}

/** Prefer an en-GB voice; otherwise any English voice (reported honestly); otherwise none. */
export function pickVoice(voices: readonly SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const norm = (l: string) => l.replace('_', '-').toLowerCase();
  return (
    voices.find((v) => norm(v.lang) === 'en-gb' && v.localService) ??
    voices.find((v) => norm(v.lang) === 'en-gb') ??
    voices.find((v) => norm(v.lang).startsWith('en')) ??
    null
  );
}

export interface AudioService {
  play(req: PlayRequest, opts: { muted: boolean }): Promise<PlayResult>;
  stop(): void;
  /** True if this device can produce some audio for vocabulary. */
  available(): boolean;
}

export function createAudioService(deps: AudioDeps): AudioService {
  const speak = (req: PlayRequest): Promise<PlayResult> =>
    new Promise((resolve) => {
      const { synth, makeUtterance } = deps;
      if (!synth || !makeUtterance) return resolve({ mode: 'unavailable', voiceLang: null });
      let settled = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const done = (r: PlayResult) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        resolve(r);
      };
      try {
        synth.cancel(); // a replay restarts instead of queueing
        const u = makeUtterance(req.text);
        const voice = pickVoice(synth.getVoices());
        u.lang = voice?.lang.replace('_', '-') ?? 'en-GB';
        if (voice) u.voice = voice;
        u.rate = req.rate === 'slow' ? 0.7 : 0.95;
        u.onstart = () => done({ mode: 'tts', voiceLang: u.lang });
        u.onerror = () => done({ mode: 'unavailable', voiceLang: null });
        timer = setTimeout(() => done({ mode: 'unavailable', voiceLang: null }), deps.startTimeoutMs);
        synth.speak(u);
      } catch {
        done({ mode: 'unavailable', voiceLang: null });
      }
    });

  return {
    async play(req, { muted }) {
      if (muted) return { mode: 'muted', voiceLang: null };
      const url = deps.recorded[req.key];
      if (url && deps.playFile) {
        try {
          await deps.playFile(url);
          return { mode: 'recorded', voiceLang: 'en-GB' };
        } catch {
          /* fall through to synthesis */
        }
      }
      return speak(req);
    },
    stop() {
      try {
        deps.synth?.cancel();
      } catch {
        /* ignore */
      }
    },
    available: () => !!(deps.synth && deps.makeUtterance) || Object.keys(deps.recorded).length > 0,
  };
}
