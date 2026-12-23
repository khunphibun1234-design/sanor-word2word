import { useEffect, useRef, useState } from 'react';
import { useApp, type PracticeKind } from '../../app/store';
import { useAudio } from '../../audio/useAudio';
import { sceneObject } from '../../game3d/assets/manifest';
import * as R from '../../learning/retrieval/retrieval';
import { word, type WordId } from '../../missions/map01-canteen/content';
import { BlankSentence } from '../../components/BlankSentence';
import { ChoiceGroup, type Choice } from './ChoiceGroup';

const TASK_TEXT: Record<R.RetrievalType, { en: string; th: string }> = {
  'meaning-to-word': { en: 'Choose the English word.', th: 'เลือกคำภาษาอังกฤษที่มีความหมายนี้' },
  'typed-recall': { en: 'Type the English word.', th: 'พิมพ์คำภาษาอังกฤษ' },
  'word-to-meaning': { en: 'Choose the Thai meaning.', th: 'เลือกความหมายภาษาไทย' },
  'word-to-object': { en: 'Which thing in the canteen is it?', th: 'คำนี้คือสิ่งไหนในโรงอาหาร' },
  'audio-to-word': { en: 'Listen, then choose the word you hear.', th: 'ฟังแล้วเลือกคำที่ได้ยิน' },
  cloze: { en: 'Choose the word that fits the sentence.', th: 'เลือกคำที่เติมในประโยคได้' },
};

function optionContent(type: R.RetrievalType, id: WordId): Choice {
  const w = word(id);
  if (type === 'word-to-meaning') return { value: id, content: <span lang="th">{w.th}</span> };
  if (type === 'word-to-object') {
    const o = sceneObject(w.sceneObjectId);
    return {
      value: id,
      content: (
        <span className="choice-object">
          <span className="choice-icon" aria-hidden="true">
            {o.icon}
          </span>
          <span>{w.clue}</span>
        </span>
      ),
    };
  }
  return { value: id, content: <span className="choice-word">{w.en}</span> };
}

/** "Not yet" feedback that says what the chosen answer actually means (spec §5: identify the problem). */
function problemText(item: R.RetrievalItem, value: string) {
  if (item.type === 'typed-recall') return value === 'other' ? 'Use English letters only, one word.' : 'That is not the word yet. Check the spelling.';
  const chosen = word(value as WordId);
  if (item.type === 'word-to-meaning') return `“${chosen.th}” is the meaning of “${chosen.en}”.`;
  if (item.type === 'word-to-object') return `That one is the ${sceneObject(chosen.sceneObjectId).label.toLowerCase()}: “${chosen.en}”.`;
  return `“${chosen.en}” means “${chosen.th}”.`;
}

function ClueLine({ item }: { item: R.RetrievalItem }) {
  const c = R.clueFor(item);
  if (c.kind === 'letters')
    return (
      <>
        It starts with <strong>“{c.first}”</strong> and has <strong>{c.length}</strong> letters.
      </>
    );
  if (c.kind === 'meaning')
    return (
      <>
        It means <span lang="th">“{c.th}”</span>.
      </>
    );
  const o = sceneObject(word(c.wordId).sceneObjectId);
  return (
    <>
      <span aria-hidden="true">{o.icon} </span>
      {word(c.wordId).clue}
    </>
  );
}

/** Stage 3 Retrieve: one item at a time; the answer is shown only after the learner commits. */
export function RetrievalScreen({ onBuild }: { onBuild(): void }) {
  const data = useApp((s) => s.data);
  const st = data.retrieve;
  const a = useApp.getState();
  useEffect(() => {
    a.ensureRetrieve();
  }, [a]);

  if (!st) return null;
  const item = R.currentItem(st);
  return (
    <div className="practice" data-testid="retrieval-screen">
      {item ? <RetrievalItemView key={item.id} st={st} item={item} muted={data.settings.audioMuted} which="retrieve" /> : <RetrieveSummary st={st} stageDone={!!data.cycle.completed.retrieve} onBuild={onBuild} />}
    </div>
  );
}

/** One retrieval item. Also used by spaced review (`which="review"`), with the same rules and feedback. */
export function RetrievalItemView({ st, item, muted, which }: { st: R.RetrieveState; item: R.RetrievalItem; muted: boolean; which: PracticeKind }) {
  const a = useApp.getState();
  const rec = R.recordOf(st, item.id);
  const view = R.presentItem(item);
  const [choice, setChoice] = useState<string | null>(null);
  const [typed, setTyped] = useState('');
  /** Feedback stays on screen until the learner presses Try again or Next. */
  const [showFeedback, setShowFeedback] = useState(rec.attempts.length > 0);
  const t0 = useRef(performance.now());
  const feedbackRef = useRef<HTMLDivElement>(null);
  const headRef = useRef<HTMLHeadingElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { play, caption, available } = useAudio(muted);

  useEffect(() => {
    a.retrievalItemShown(which);
    t0.current = performance.now();
    // New item: move focus to its heading so screen readers announce it.
    if (st.index > 0) headRef.current?.focus();
  }, [item.id]);

  const fb = R.feedbackFor(rec);
  const locked = showFeedback && fb !== null;
  const last = rec.attempts.at(-1);
  const value = item.type === 'typed-recall' ? typed : choice ?? '';
  const audioFallback = item.type === 'audio-to-word' && (rec.audioFallback || !available);
  const w = word(item.wordId);

  // No speech on this device: the item becomes a text item, and the evidence must say so (modality text-fallback).
  useEffect(() => {
    if (item.type === 'audio-to-word' && !available && !rec.audioFallback) a.retrievalAudioFallback(which);
  }, [a, item.type, available, rec.audioFallback]);

  const check = () => {
    if (!value.trim()) return;
    a.retrievalAnswer(value, performance.now() - t0.current, which);
    setShowFeedback(true);
    requestAnimationFrame(() => feedbackRef.current?.focus());
  };
  const retry = () => {
    a.retrievalRetry(which);
    setShowFeedback(false);
    setChoice(null);
    setTyped('');
    t0.current = performance.now();
    requestAnimationFrame(() => (item.type === 'typed-recall' ? inputRef.current?.focus() : headRef.current?.focus()));
  };
  const listen = () => void play({ key: w.audioKey, text: w.en, rate: 'normal' });

  const task = TASK_TEXT[item.type];
  return (
    <section className="practice-card" data-testid="retrieval-item" data-item={item.id} data-type={item.type}>
      <header className="practice-head">
        <span className="eyebrow" data-testid="item-count">
          {which === 'review' ? 'Review' : 'Item'} {st.index + 1} of {st.items.length}
          {item.revisit && <span className="tag tag-soft"> · Again later</span>}
        </span>
        <h1 tabIndex={-1} ref={headRef} data-autofocus>
          {task.en}
        </h1>
        <p className="muted small" lang="th">
          {task.th}
        </p>
      </header>

      <div className="prompt" data-testid="prompt">
        {view.promptTh && (
          <p className="prompt-th" lang="th">
            {view.promptObjectId && (
              <span className="prompt-icon" aria-hidden="true">
                {sceneObject(view.promptObjectId as Parameters<typeof sceneObject>[0]).icon}{' '}
              </span>
            )}
            {view.promptTh}
          </p>
        )}
        {view.promptEn && (
          <p className="prompt-en" lang="en-GB">
            {view.promptEn}
          </p>
        )}
        {view.sentence && <BlankSentence text={view.sentence} />}
        {item.type === 'audio-to-word' && (
          <div className="prompt-audio">
            {!audioFallback && (
              <button type="button" className="btn btn-emerald" onClick={listen} data-testid="play-prompt">
                🔊 Play the word
              </button>
            )}
            {!audioFallback && (
              <button type="button" className="btn btn-ghost" onClick={() => a.retrievalAudioFallback(which)} data-testid="cant-listen">
                I can’t listen now
              </button>
            )}
            <p className="small muted" aria-live="polite" data-testid="prompt-audio-status" data-state={audioFallback ? 'fallback' : caption?.state ?? 'idle'}>
              {audioFallback ? (
                <>
                  No audio: read the meaning instead. <span lang="th" className="prompt-th-inline">“{w.th}”</span>
                </>
              ) : caption === null ? (
                'Tap Play. You can listen again.'
              ) : caption.state === 'muted' ? (
                'Sound is off. Turn it on with the speaker button, or choose “I can’t listen now”.'
              ) : caption.state === 'unavailable' ? (
                'Audio could not play. Choose “I can’t listen now”.'
              ) : (
                'Playing the word…'
              )}
            </p>
          </div>
        )}
      </div>

      <form
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          check();
        }}
      >
        {item.type === 'typed-recall' ? (
          <label className="typed">
            <span className="small">Your answer (English)</span>
            <input
              ref={inputRef}
              type="text"
              inputMode="text"
              autoComplete="off"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              maxLength={20}
              value={typed}
              disabled={locked}
              className={locked && fb?.kind === 'correct' ? 'is-correct' : undefined}
              onChange={(e) => setTyped(e.target.value)}
              data-testid="typed-answer"
            />
          </label>
        ) : (
          <ChoiceGroup
            name={`opt-${item.id}`}
            legend={task.en}
            choices={item.options.map((o) => optionContent(item.type, o))}
            value={choice}
            onChange={setChoice}
            disabled={locked}
            correctValue={locked && fb?.kind === 'correct' ? choice : null}
            columns={item.type === 'word-to-object' || item.type === 'word-to-meaning' ? 1 : 2}
          />
        )}

        {rec.hintLevel > 0 && !locked && (
          <p className="hint-box small" data-testid="hint-text">
            💡 <ClueLine item={item} />
          </p>
        )}
        {!locked && (
          <div className="answer-actions">
            {rec.hintLevel < R.MAX_HINT && !R.modelShown(rec) ? (
              <button type="button" className="btn btn-ghost" onClick={() => a.retrievalHint(which)} data-testid="hint">
                💡 Hint
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn btn-primary" disabled={!value.trim()} data-testid="check">
              Check
            </button>
          </div>
        )}
      </form>

      {locked && fb && last && (
        <div className={`feedback feedback-${fb.kind}`} role="status" tabIndex={-1} ref={feedbackRef} data-testid="feedback" data-kind={fb.kind}>
          {fb.kind === 'correct' ? (
            <>
              <p>
                <strong>{fb.unaided ? '✓ Right, first time!' : '✓ Right!'}</strong> <strong className="answer-word" data-testid="answer-word">“{w.en}”</strong> = <span lang="th">{w.th}</span>
              </p>
              {!fb.firstTry && <p className="small">Good effort. You kept trying.</p>}
              <button type="button" className="btn btn-primary btn-block" onClick={() => a.retrievalNext(which)} data-testid="next-item">
                {st.index + 1 < st.items.length ? 'Next' : 'See my results'}
              </button>
            </>
          ) : fb.kind === 'clue' ? (
            <>
              <p>
                <strong>Not yet. Good try.</strong> {problemText(item, last.value)}
              </p>
              <p className="small">
                Clue: <ClueLine item={item} />
              </p>
              <button type="button" className="btn btn-primary btn-block" onClick={retry} data-testid="try-again">
                Try again
              </button>
            </>
          ) : (
            <>
              <p>
                <strong>Here is the answer:</strong> “{w.en}” = <span lang="th">{w.th}</span>
              </p>
              <p className="small">Now {item.type === 'typed-recall' ? 'type' : 'choose'} it yourself.</p>
              <button type="button" className="btn btn-primary btn-block" onClick={retry} data-testid="try-again">
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function RetrieveSummary({ st, stageDone, onBuild }: { st: R.RetrieveState; stageDone: boolean; onBuild(): void }) {
  const a = useApp.getState();
  const s = R.summarise(st);
  return (
    <section className="practice-card" data-testid="retrieve-summary">
      <header className="practice-head">
        <span className="eyebrow">Round {st.round} finished</span>
        <h1 tabIndex={-1} data-autofocus>
          {stageDone ? 'Retrieve complete!' : 'Round finished'}
        </h1>
      </header>
      <ul className="summary-list">
        <li data-testid="sum-first">
          Right first time: <strong>{s.firstAttemptCorrect}</strong> of {s.items}
        </li>
        <li>
          Right after a hint or another try: <strong>{s.items - s.firstAttemptCorrect}</strong>
        </li>
        <li>Hints used: {s.hintsUsed}</li>
      </ul>
      {s.reviewWords.length > 0 ? (
        <p className="small" data-testid="review-words">
          Practise these again later: {s.reviewWords.map((id) => word(id).en).join(', ')}
        </p>
      ) : (
        <p className="small">You remembered every word first time. Next, use them in sentences.</p>
      )}
      <p className="muted small">This is practice, not a test score. Words become yours when you use them in sentences and in talk.</p>
      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={() => a.retrievalReplay()} data-testid="replay">
          Practise again
        </button>
        {stageDone && (
          <button type="button" className="btn btn-primary" onClick={onBuild} data-testid="go-build">
            Build sentences <span aria-hidden="true">→</span>
          </button>
        )}
      </div>
    </section>
  );
}
