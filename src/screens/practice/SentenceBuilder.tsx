import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/store';
import { useAudio } from '../../audio/useAudio';
import * as B from '../../learning/build/builder';
import { MAP01_CONTENT } from '../../missions/map01-canteen/content';
import { patternFrame, type BuildTask } from '../../missions/map01-canteen/practice';
import { BlankSentence } from '../../components/BlankSentence';
import { ChoiceGroup } from './ChoiceGroup';

const CORE = MAP01_CONTENT.patterns.filter((p) => p.coreVisible);
const EXAMPLES: Record<string, string> = {
  P01: 'I’d like chicken and rice, please.',
  P02: 'Can I have some water, please?', // STEP 02: matches build task B02
  P03: 'How much is the noodle soup?',
  P04: 'How much is it?',
  P05: 'Do you have any noodles?', // STEP 02: matches build task B05
  P06: 'Is it spicy?',
};

const PROBLEM_TEXT: Record<B.BuildProblem, string> = {
  // STEP 02.1 (GPT-F06): shown only when the learner has exactly the tiles of an accepted answer.
  'wrong-order': 'You have all the words you need. Check the word order.',
  'extra-word': 'One word does not belong in this sentence. Take it out.',
  'missing-words': 'Some words are missing. Use more words from the bank.',
  'wrong-choice': 'That choice does not fit here. Read the sentence again.',
};

/** The six core patterns (spec §8), always available to study, with audio. */
function PatternStudy({ muted }: { muted: boolean }) {
  const { play, caption } = useAudio(muted);
  return (
    <details className="patterns" data-testid="pattern-study">
      <summary>Study the 6 patterns</summary>
      <ul>
        {CORE.map((p) => (
          <li key={p.id} data-pattern={p.id}>
            <button type="button" className="btn btn-ghost btn-icon-text" onClick={() => void play({ key: `pattern-${p.id.toLowerCase()}`, text: EXAMPLES[p.id]!, rate: 'normal' })} aria-label={`Listen: ${EXAMPLES[p.id]}`}>
              🔊
            </button>
            <span>
              <strong lang="en-GB">{p.frame}</strong>
              <span className="muted small"> · {p.function}</span>
              <br />
              <span className="small" lang="en-GB">
                e.g. {EXAMPLES[p.id]}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {caption && caption.state !== 'tts' && caption.state !== 'recorded' && caption.state !== 'starting' && (
        <p className="small muted" aria-live="polite">
          {caption.state === 'muted' ? 'Sound is off.' : 'Audio could not play.'} Transcript: “{caption.text}”
        </p>
      )}
    </details>
  );
}

/** Stage 4 Build: word order, missing word and pattern choice, with a hint ladder and feedback ladder. */
export function SentenceBuilder({ onNext }: { onNext(): void }) {
  const data = useApp((s) => s.data);
  const st = data.build;
  const a = useApp.getState();
  useEffect(() => {
    a.ensureBuild();
  }, [a]);
  if (!st) return null;
  const key = B.currentKey(st);
  const task = B.currentTask(st);
  return (
    <div className="practice" data-testid="build-screen">
      <PatternStudy muted={data.settings.audioMuted} />
      {key && task ? (
        <TaskView key={key} st={st} taskKey={key} task={task} muted={data.settings.audioMuted} />
      ) : (
        <section className="practice-card" data-testid="build-summary">
          <header className="practice-head">
            <h1 tabIndex={-1} data-autofocus>
              Build complete!
            </h1>
          </header>
          <p data-testid="built-count">
            You built <strong>{B.correctlyBuiltCount(st)}</strong> of {CORE.length} sentences yourself.
          </p>
          <p className="muted small">Next, make your own lunch plan. Then talk with a partner.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={onNext} data-testid="go-next-stage">
            Make my mission card <span aria-hidden="true">→</span>
          </button>
        </section>
      )}
    </div>
  );
}

function TaskView({ st, taskKey, task, muted }: { st: B.BuildState; taskKey: string; task: BuildTask; muted: boolean }) {
  const a = useApp.getState();
  const rec = B.buildRecordOf(st, taskKey);
  const [placed, setPlaced] = useState<string[]>([]);
  const [choice, setChoice] = useState<string | null>(null);
  const [showFeedback, setShowFeedback] = useState(rec.attempts.length > 0);
  const t0 = useRef(performance.now());
  const headRef = useRef<HTMLHeadingElement>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);
  const { play, caption } = useAudio(muted);

  useEffect(() => {
    a.buildTaskShown();
    t0.current = performance.now();
    if (st.index > 0) headRef.current?.focus();
  }, [taskKey]);

  const fb = B.buildFeedbackFor(task, rec);
  const locked = showFeedback && fb !== null;
  const value = task.kind === 'order' ? placed.join('-') : choice ?? '';
  const pass = rec.pass;

  const submit = () => {
    if (!value) return;
    a.buildSubmit(value, performance.now() - t0.current);
    setShowFeedback(true);
    requestAnimationFrame(() => feedbackRef.current?.focus());
  };
  const tryAgain = (clear: boolean) => {
    setShowFeedback(false);
    if (clear) {
      setPlaced([]);
      setChoice(null);
    }
    t0.current = performance.now();
    requestAnimationFrame(() => headRef.current?.focus());
  };
  const add = (id: string) => {
    a.tokenSelected(id, 'add');
    setPlaced((p) => [...p, id]);
  };
  const remove = (id: string) => {
    a.tokenSelected(id, 'remove');
    setPlaced((p) => p.filter((x) => x !== id));
  };
  const listenModel = () => void play({ key: `build-${task.id.toLowerCase()}`, text: task.model, rate: 'normal' });

  const tokenText = (id: string) => (task.kind === 'order' ? task.tokens.find((t) => t.id === id)!.text : '');
  const bank = task.kind === 'order' ? (st.bankOrder[task.id] ?? task.tokens.map((t) => t.id)) : [];

  return (
    <section className="practice-card" data-testid="build-task" data-task={task.id} data-kind={task.kind}>
      <header className="practice-head">
        <span className="eyebrow" data-testid="task-count">
          Sentence {Math.min(st.index + 1, st.queue.length)} of {st.queue.length}
        </span>
        {pass > 1 && <span className="tag tag-soft">Try this one again</span>}
        <h1 tabIndex={-1} ref={headRef} data-autofocus>
          {task.situation}
        </h1>
        <p className="muted small" lang="th">
          {task.situationTh}
        </p>
      </header>

      <form
        className="answer"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {task.kind === 'order' && (
          <>
            <p className="small" id={`built-${task.id}`}>
              Your sentence {placed.length > 0 && <span className="muted">(tap a word to take it out)</span>}
            </p>
            <div className="sentence-row" role="group" aria-labelledby={`built-${task.id}`} data-testid="answer-row">
              {placed.length === 0 && <span className="muted small placeholder-text">Tap words below in order.</span>}
              {placed.map((id) => (
                <button key={id} type="button" className="token token-placed" onClick={() => remove(id)} disabled={locked} data-token={id} aria-label={`${tokenText(id)}, remove`}>
                  {tokenText(id)}
                </button>
              ))}
            </div>
            <p className="small" id={`bank-${task.id}`}>
              Word bank
            </p>
            <div className="word-bank" role="group" aria-labelledby={`bank-${task.id}`} data-testid="word-bank">
              {bank.map((id) =>
                placed.includes(id) ? (
                  <span key={id} className="token token-used" aria-hidden="true">
                    {tokenText(id)}
                  </span>
                ) : (
                  <button key={id} type="button" className="token" onClick={() => add(id)} disabled={locked} data-token={id}>
                    {tokenText(id)}
                  </button>
                ),
              )}
            </div>
          </>
        )}
        {task.kind === 'missing' && (
          <>
            <BlankSentence text={task.frame} fill={choice} />
            <ChoiceGroup name={`opt-${taskKey}`} legend="Choose the missing word" choices={task.options.map((o) => ({ value: o, content: <span className="choice-word">{o}</span> }))} value={choice} onChange={setChoice} disabled={locked} />
          </>
        )}
        {task.kind === 'frame' && (
          <ChoiceGroup
            name={`opt-${taskKey}`}
            legend="Choose the pattern that fits"
            columns={1}
            choices={task.options.map((p) => ({ value: p, content: <span className="choice-word" lang="en-GB">{patternFrame(p)}</span> }))}
            value={choice}
            onChange={setChoice}
            disabled={locked}
          />
        )}

        {rec.hintLevel > 0 && !locked && (
          <div className="hint-box small" data-testid="hint-text" data-level={rec.hintLevel}>
            <p>
              💡 Key words: <strong lang="en-GB">{task.keywords.join(' · ')}</strong>
            </p>
            {rec.hintLevel >= 2 && (
              <p>
                Pattern: <strong lang="en-GB">{patternFrame(task.patternId)}</strong>
              </p>
            )}
            {rec.hintLevel >= 3 && (
              <p>
                <button type="button" className="btn btn-emerald" onClick={listenModel} data-testid="hint-audio">
                  🔊 Listen to a model
                </button>
                {caption && (caption.state === 'muted' || caption.state === 'unavailable') && <span> Transcript: “{caption.text}”</span>}
              </p>
            )}
          </div>
        )}
        {!locked && (
          <div className="answer-actions">
            {rec.hintLevel < B.MAX_BUILD_HINT && !B.buildModelShown(rec) ? (
              <button type="button" className="btn btn-ghost" onClick={() => a.buildHint()} data-testid="hint">
                💡 Hint<span className="hint-count"> {rec.hintLevel + 1}/3</span>
              </button>
            ) : (
              <span />
            )}
            {task.kind === 'order' && (
              <button type="button" className="btn btn-ghost" onClick={() => setPlaced([])} disabled={placed.length === 0} data-testid="clear">
                Clear
              </button>
            )}
            <button type="submit" className="btn btn-primary" disabled={!value} data-testid="check">
              Check
            </button>
          </div>
        )}
      </form>

      {locked && fb && (
        <div className={`feedback feedback-${fb.kind === 'problem' ? 'clue' : fb.kind}`} role="status" tabIndex={-1} ref={feedbackRef} data-testid="feedback" data-kind={fb.kind}>
          {fb.kind === 'correct' ? (
            <>
              <p>
                <strong>{fb.firstTry ? '✓ Well built!' : '✓ Well built. You fixed it!'}</strong> <span lang="en-GB">“{task.model}”</span>
              </p>
              <div className="answer-actions">
                <button type="button" className="btn btn-emerald" onClick={listenModel}>
                  🔊 Listen
                </button>
                <button type="button" className="btn btn-primary" onClick={() => a.buildNext()} data-testid="next-task">
                  Next
                </button>
              </div>
            </>
          ) : fb.kind === 'problem' ? (
            <>
              <p>
                <strong>Not yet. Good try.</strong> {PROBLEM_TEXT[fb.problem]}
              </p>
              <button type="button" className="btn btn-primary btn-block" onClick={() => tryAgain(false)} data-testid="try-again">
                Try again
              </button>
            </>
          ) : (
            <>
              <p>
                <strong>Here is a model:</strong> <span lang="en-GB">“{task.model}”</span>
              </p>
              <p className="small">Now build it yourself.</p>
              <button type="button" className="btn btn-primary btn-block" onClick={() => tryAgain(true)} data-testid="try-again">
                Try again
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
