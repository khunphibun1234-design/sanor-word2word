import { useEffect, useRef, useState } from 'react';
import { useAudio } from '../../audio/useAudio';
import { Dialog } from '../../components/Dialog';
import { Emphasis } from '../../components/Emphasis';
import type { ClueRecord } from '../../learning/encounter/encounter';
import { EXAMPLE_DWELL_MS, isExposed, type VocabularyProgress } from '../../learning/vocabulary/exposure';
import { sceneObject } from '../../game3d/assets/manifest';
import { word as getWord, type Word } from '../../missions/map01-canteen/content';
import type { PlayResult } from '../../audio/audio';

/** Be honest about the accent: the spec asks for British English, but a device may only have another English voice. */
const voiceNote = (lang: string | null) =>
  !lang || lang.toLowerCase().replace('_', '-') === 'en-gb' ? ' (British English)' : ` (this device has no British voice; using ${lang})`;

const POS_TH: Record<Word['pos'], string> = { noun: 'คำนาม', verb: 'คำกริยา', adjective: 'คำคุณศัพท์', determiner: 'คำบอกปริมาณ' };

interface Props {
  word: Word | null;
  progress: VocabularyProgress | undefined;
  clue: ClueRecord | undefined;
  muted: boolean;
  onAudio(clip: 'word' | 'example', r: PlayResult, rate: 'normal' | 'slow'): void;
  onDwell(ms: number): void;
  /** Open the next unfinished card (null when every card is done). */
  onNext: (() => void) | null;
  onClose(): void;
}

/** Counts how long the card has been open while the page is visible; reports once it reaches the threshold. */
function useDwell(active: boolean, resetKey: string | null, onReach: (ms: number) => void) {
  const [ms, setMs] = useState(0);
  const reported = useRef(false);
  const cb = useRef(onReach);
  cb.current = onReach;
  useEffect(() => {
    setMs(0);
    reported.current = false;
    if (!active) return;
    let total = 0;
    let last = performance.now();
    const id = window.setInterval(() => {
      const now = performance.now();
      if (document.visibilityState === 'visible') total += now - last;
      last = now;
      setMs(total);
      if (!reported.current && total >= EXAMPLE_DWELL_MS) {
        reported.current = true;
        cb.current(total);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [active, resetKey]);
  return ms;
}

/**
 * Notice word card (spec §3.4 Stage 2): form, meaning, referent, part of
 * speech, syllables/stress, example, British English audio with replay and
 * slow speed, and a visible transcript for every clip.
 */
export function WordCardDialog({ word: w, progress, clue, muted, onAudio, onDwell, onNext, onClose }: Props) {
  const { play, caption, available } = useAudio(muted);
  const [slow, setSlow] = useState(false);
  const exposed = isExposed(progress);
  const dwell = useDwell(w !== null && !progress?.exampleViewed, w?.id ?? null, onDwell);
  const rate = slow ? 'slow' : 'normal';

  const listen = async (clip: 'word' | 'example') => {
    if (!w) return;
    const r = await play({ key: clip === 'word' ? w.audioKey : `${w.audioKey}-example`, text: clip === 'word' ? w.en : w.example, rate });
    onAudio(clip, r, rate);
  };

  // "Next card" swaps the word inside the open dialog: move focus to the new card so keyboard users are not lost.
  const cardRef = useRef<HTMLDivElement>(null);
  const shownId = useRef<string | null>(null);
  useEffect(() => {
    const id = w?.id ?? null;
    if (id && shownId.current && shownId.current !== id) cardRef.current?.focus();
    shownId.current = id;
  }, [w?.id]);

  const obj = w ? sceneObject(w.sceneObjectId) : null;
  const left = Math.max(0, Math.ceil((EXAMPLE_DWELL_MS - dwell) / 1000));

  return (
    <Dialog open={w !== null} title={w?.en ?? ''} onClose={onClose} testId="word-card">
      {w && obj && (
        <div className="word-card" data-word={w.id} ref={cardRef} tabIndex={-1} aria-label={`Word card: ${w.en}`}>
          <div className="wc-head">
            <span className="wc-icon" aria-hidden="true">
              {obj.icon}
            </span>
            <div>
              <p className="wc-syllables" aria-label={`Syllables: ${w.syllables.join(', ')}. Stress on syllable ${w.stress + 1}.`}>
                {w.syllables.map((s, i) => (
                  <span key={i} className={i === w.stress ? 'stress' : undefined}>
                    {i === w.stress ? s.toUpperCase() : s}
                  </span>
                ))}
              </p>
              <p className="wc-meaning">
                <span lang="th" data-testid="thai-meaning">
                  {w.th}
                </span>{' '}
                <span className="muted small wc-pos">
                  {w.pos} · <span lang="th">{POS_TH[w.pos]}</span>
                </span>
              </p>
              <p className="muted small">In the canteen: {obj.label.toLowerCase()}</p>
            </div>
          </div>

          {clue?.prediction != null && (
            <p className="wc-guess small" data-testid="guess-check">
              Your guess in the canteen:{' '}
              {clue.prediction === 'unsure' ? (
                'not sure'
              ) : (
                <span lang="th">“{getWord(clue.prediction).th}”</span>
              )}{' '}
              {clue.prediction === w.id ? <strong>✓ Same meaning. Well noticed!</strong> : <strong>→ Now you know: “{w.th}”.</strong>}
            </p>
          )}

          <div className="wc-example">
            <span className="eyebrow">Example</span>
            <p className="wc-example-en" lang="en-GB">
              <Emphasis text={w.example} word={w.en} />
            </p>
            <p className="muted small" lang="th">
              {w.exampleTh}
            </p>
          </div>

          <div className="wc-audio" role="group" aria-label="Listen">
            <button type="button" className="btn btn-emerald" onClick={() => void listen('word')} data-testid="listen-word">
              🔊 Word
            </button>
            <button type="button" className="btn btn-emerald" onClick={() => void listen('example')} data-testid="listen-example">
              🔊 Example
            </button>
            <label className="switch-row slow-toggle">
              <input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} />
              <span>Slow</span>
            </label>
          </div>
          <p className="wc-caption small" aria-live="polite" data-testid="audio-caption" data-state={caption?.state ?? 'idle'}>
            {caption === null
              ? available
                ? 'Tap to listen as many times as you like.'
                : 'Audio is not available on this device. Read the word and the example instead. You can still finish this card.'
              : caption.state === 'muted'
                ? `Sound is off. Transcript: “${caption.text}”. Turn sound on with the speaker button at the top.`
                : caption.state === 'unavailable'
                  ? `Audio could not play on this device. Transcript: “${caption.text}”.`
                  : caption.state === 'starting'
                    ? `Starting audio: “${caption.text}”`
                    : `Playing: “${caption.text}”${voiceNote(caption.voiceLang)}`}
          </p>

          <p className="wc-status" role="status" data-testid="card-status" data-exposed={exposed}>
            {exposed ? (
              <>
                <strong>✓ Card done.</strong> Listen again or close the card.
              </>
            ) : (
              <>Listen, or keep reading the example ({left} s), to finish this card.</>
            )}
          </p>
          {exposed && onNext ? (
            <button type="button" className="btn btn-primary btn-block" onClick={onNext} data-testid="next-card">
              Next card
            </button>
          ) : (
            <button type="button" className="btn btn-primary btn-block" onClick={onClose}>
              {exposed ? 'Back to all cards' : 'Close'}
            </button>
          )}
        </div>
      )}
    </Dialog>
  );
}
