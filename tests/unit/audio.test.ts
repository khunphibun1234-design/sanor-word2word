import { describe, expect, it, vi } from 'vitest';
import { createAudioService, pickVoice, type AudioDeps, type SynthLike } from '../../src/audio/audio';

const voice = (lang: string, localService = true) => ({ lang, localService, name: lang, default: false, voiceURI: lang }) as SpeechSynthesisVoice;

class FakeUtterance {
  lang = '';
  rate = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public text: string) {}
}

function deps(over: Partial<AudioDeps> & { behaviour?: 'start' | 'error' | 'silent'; voices?: SpeechSynthesisVoice[] } = {}) {
  const spoken: FakeUtterance[] = [];
  const synth: SynthLike = {
    speak(u) {
      const f = u as unknown as FakeUtterance;
      spoken.push(f);
      if (over.behaviour === 'error') f.onerror?.();
      else if (over.behaviour !== 'silent') f.onstart?.();
    },
    cancel: vi.fn(),
    getVoices: () => over.voices ?? [voice('en-US'), voice('en-GB')],
  };
  const d: AudioDeps = { synth, makeUtterance: (t) => new FakeUtterance(t) as unknown as SpeechSynthesisUtterance, playFile: null, recorded: {}, startTimeoutMs: 20, ...over };
  return { d, spoken, synth };
}

describe('vocabulary audio', () => {
  it('prefers an en-GB voice, then any English voice, else none', () => {
    expect(pickVoice([voice('en-US'), voice('en_GB')])?.lang).toBe('en_GB');
    expect(pickVoice([voice('th-TH'), voice('en-AU')])?.lang).toBe('en-AU');
    expect(pickVoice([voice('th-TH')])).toBeNull();
  });
  it('speaks with en-GB and reports what actually played', async () => {
    const { d, spoken } = deps();
    const r = await createAudioService(d).play({ key: 'w01-menu', text: 'menu' }, { muted: false });
    expect(r).toEqual({ mode: 'tts', voiceLang: 'en-GB' });
    expect(spoken[0]!.text).toBe('menu');
  });
  it('reports the real voice language when no British voice exists (no false en-GB claim)', async () => {
    const { d } = deps({ voices: [voice('en-US')] });
    expect(await createAudioService(d).play({ key: 'k', text: 'rice' }, { muted: false })).toEqual({ mode: 'tts', voiceLang: 'en-US' });
  });
  it('slow replay lowers the rate; a replay cancels the previous clip instead of queueing', async () => {
    const { d, spoken, synth } = deps();
    const a = createAudioService(d);
    await a.play({ key: 'k', text: 'water', rate: 'slow' }, { muted: false });
    expect(spoken[0]!.rate).toBeLessThan(0.8);
    expect(synth.cancel).toHaveBeenCalled();
  });
  it('muted: nothing is spoken', async () => {
    const { d, spoken } = deps();
    expect((await createAudioService(d).play({ key: 'k', text: 'x' }, { muted: true })).mode).toBe('muted');
    expect(spoken).toHaveLength(0);
  });
  it('no speech synthesis on the device → unavailable (UI shows the transcript)', async () => {
    const a = createAudioService({ synth: null, makeUtterance: null, playFile: null, recorded: {}, startTimeoutMs: 20 });
    expect(a.available()).toBe(false);
    expect((await a.play({ key: 'k', text: 'x' }, { muted: false })).mode).toBe('unavailable');
  });
  it('speech that errors or never starts → unavailable, not "played"', async () => {
    expect((await createAudioService(deps({ behaviour: 'error' }).d).play({ key: 'k', text: 'x' }, { muted: false })).mode).toBe('unavailable');
    expect((await createAudioService(deps({ behaviour: 'silent' }).d).play({ key: 'k', text: 'x' }, { muted: false })).mode).toBe('unavailable');
  });
  it('uses a recorded clip when one exists, and falls back to speech if the file fails', async () => {
    const playFile = vi.fn().mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('404'));
    const { d } = deps({ playFile, recorded: { 'w01-menu': '/audio/map01/w01-menu.mp3' } });
    const a = createAudioService(d);
    expect(await a.play({ key: 'w01-menu', text: 'menu' }, { muted: false })).toEqual({ mode: 'recorded', voiceLang: 'en-GB' });
    expect((await a.play({ key: 'w01-menu', text: 'menu' }, { muted: false })).mode).toBe('tts');
  });
});
