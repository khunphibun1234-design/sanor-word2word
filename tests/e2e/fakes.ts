/** A fake en-GB speech engine so the audio path runs in headless Chromium (which has no voices). */
export const FAKE_TTS = () => {
  class U {
    lang = '';
    rate = 1;
    voice: unknown = null;
    onstart: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(public text: string) {}
  }
  (window as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance = U;
  const spoken: string[] = [];
  (window as unknown as { __spoken: string[] }).__spoken = spoken;
  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true,
    value: {
      speak(u: U) {
        spoken.push(`${u.lang}|${u.rate}|${u.text}`);
        setTimeout(() => u.onstart?.(), 5);
      },
      cancel() {},
      getVoices: () => [{ lang: 'en-GB', localService: true, name: 'Test GB voice' }],
    },
  });
};
export const NO_TTS = () => {
  delete (window as unknown as { speechSynthesis?: unknown }).speechSynthesis;
  delete (window as unknown as { SpeechSynthesisUtterance?: unknown }).SpeechSynthesisUtterance;
};

