import { useCallback, useEffect, useRef, useState } from 'react';
import { browserAudioDeps, createAudioService, type AudioService, type PlayRequest, type PlayResult } from './audio';

let shared: AudioService | null = null;
/** One audio service for the app, created on first use (after the page has loaded). */
export const audioService = () => (shared ??= createAudioService(browserAudioDeps()));

export interface Caption {
  text: string;
  /** What the learner should know: playing, muted or unavailable. */
  state: PlayResult['mode'] | 'starting';
  voiceLang: string | null;
}

/**
 * Play a clip and expose a caption (spec §16 captions/transcripts). Call
 * `play` directly from a click/tap handler so iOS allows the audio.
 */
export function useAudio(muted: boolean) {
  const [caption, setCaption] = useState<Caption | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      audioService().stop();
    };
  }, []);
  const play = useCallback(
    async (req: PlayRequest): Promise<PlayResult> => {
      setCaption({ text: req.text, state: muted ? 'muted' : 'starting', voiceLang: null });
      const r = await audioService().play(req, { muted });
      if (alive.current) setCaption({ text: req.text, state: r.mode, voiceLang: r.voiceLang });
      return r;
    },
    [muted],
  );
  return { play, caption, available: audioService().available() };
}
