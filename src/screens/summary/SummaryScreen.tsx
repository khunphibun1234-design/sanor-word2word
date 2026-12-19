import { useApp } from '../../app/store';
import { DIMENSIONS, dimensionsOf, type Dimension } from '../../learning/vocabulary/exposure';
import { WORD_IDS, word } from '../../missions/map01-canteen/content';
import { CAN_DO, CAN_DO_LEVEL_TEXT, partner, type CanDoId } from '../../missions/map01-canteen/transfer';
import { ReviewQueue } from '../review/ReviewScreen';

export const DIM_LABEL: Record<Dimension, { short: string; long: string }> = {
  meaningRecognised: { short: 'Meaning', long: 'Knew the meaning' },
  audioRecognised: { short: 'Sound', long: 'Knew it by sound' },
  formRetrieved: { short: 'Spelling', long: 'Wrote it from memory' },
  usedInSentence: { short: 'Sentence', long: 'Used it in a sentence' },
  usedInInteraction: { short: 'Pair talk', long: 'In a Lunch Mission line you said and your partner understood (not checked speech)' },
  usedInTransfer: { short: 'New place', long: 'In your own line of a Transfer step you and your partner said you did (self-report)' },
  retainedAfterDelay: { short: 'Kept', long: 'Remembered it a day or more later' },
};

/**
 * Learning Summary (spec §6.1, §10.3). Each word shows the seven dimensions
 * separately: there is no single "mastered" flag. XP and stars are shown apart
 * from learning evidence, and the Can-do answers are the learner's own view.
 */
export function SummaryScreen({ onReview, onBack, onSpeaking, onReport }: { onReview(): void; onBack(): void; onSpeaking(): void; onReport(): void }) {
  const data = useApp((s) => s.data);
  const reflection = data.reflections.at(-1);
  return (
    <div className="practice" data-testid="summary-screen">
      <section className="practice-card">
        <header className="practice-head">
          <span className="eyebrow">Map 01 · School Canteen</span>
          <h1 tabIndex={-1} data-autofocus>
            My learning summary
          </h1>
          <p className="muted small" lang="th">
            สรุปการเรียนรู้ของฉัน
          </p>
        </header>

        <h2 className="h-small">My words</h2>
        <p className="muted small">✓ = shown in this map. A word grows step by step; nothing here is a test score.</p>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="What I can do with each word">
          <table className="dim-table" data-testid="dimension-table">
            <thead>
              <tr>
                <th scope="col">Word</th>
                {DIMENSIONS.map((d) => (
                  <th scope="col" key={d}>
                    <abbr title={DIM_LABEL[d].long}>{DIM_LABEL[d].short}</abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {WORD_IDS.map((id) => {
                const dims = dimensionsOf(data.vocabulary[id]);
                return (
                  <tr key={id} data-word={id}>
                    <th scope="row" lang="en-GB">
                      {word(id).en}
                    </th>
                    {DIMENSIONS.map((d) => (
                      <td key={d} data-dim={d} data-on={dims[d]}>
                        {dims[d] ? <span aria-label="yes">✓</span> : <span aria-label="not yet">·</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <dl className="dim-legend small">
          {DIMENSIONS.map((d) => (
            <div key={d}>
              <dt>{DIM_LABEL[d].short}</dt>
              <dd>{DIM_LABEL[d].long}</dd>
            </div>
          ))}
        </dl>

        {reflection && (
          <>
            <h2 className="h-small">What I said I can do</h2>
            <ul className="summary-list small" data-testid="summary-can-do">
              {CAN_DO.map((c) => (
                <li key={c.id}>
                  {c.en} <strong>{CAN_DO_LEVEL_TEXT[reflection.canDoResponses[c.id as CanDoId]].en}</strong>
                </li>
              ))}
            </ul>
            <p className="muted small">Transfer partner: {partner(reflection.transferPartnerType).label}.</p>
          </>
        )}

        <h2 className="h-small">Review plan</h2>
        <ReviewQueue data={data} onStart={onReview} />

        <h2 className="h-small">Speaking</h2>
        <p className="small" data-testid="summary-speaking">
          Speaking score: <strong>not assessed in the app</strong>. Show your teacher how you spoke; your teacher gives the score.
        </p>
        <div className="answer-actions">
          <button type="button" className="btn btn-ghost" onClick={onReport} data-testid="summary-report">
            My learning report
          </button>
          <button type="button" className="btn btn-primary" onClick={onSpeaking} data-testid="summary-speaking-btn">
            Show my speaking
          </button>
        </div>

        <p className="muted small" data-testid="summary-rewards">
          Motivation: ★ {data.rewards.stars} stars · {data.rewards.xp} XP{data.rewards.badges.length ? ` · ${data.rewards.badges.length} badge` : ''}. Rewards are not learning evidence.
        </p>
        <button type="button" className="btn btn-ghost btn-block" onClick={onBack} data-testid="summary-back">
          Back to the canteen
        </button>
      </section>
    </div>
  );
}
