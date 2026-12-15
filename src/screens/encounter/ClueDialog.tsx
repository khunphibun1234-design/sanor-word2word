import { Dialog } from '../../components/Dialog';
import { Emphasis } from '../../components/Emphasis';
import { sceneObject, type SceneObjectId } from '../../game3d/assets/manifest';
import { predictionOptions, type ClueRecord, type Prediction } from '../../learning/encounter/encounter';
import { word, wordForObject } from '../../missions/map01-canteen/content';

interface Props {
  objectId: SceneObjectId | null;
  clue: ClueRecord | undefined;
  onPredict(p: Prediction): void;
  onClose(): void;
}

/**
 * Encounter clue (spec §3.4 Stage 1): the learner meets the word in context
 * and predicts its meaning before any word list appears. The prediction is not
 * marked right or wrong here; the learner checks it on the word card (Notice).
 */
export function ClueDialog({ objectId, clue, onPredict, onClose }: Props) {
  const obj = objectId ? sceneObject(objectId) : null;
  const w = objectId ? wordForObject(objectId) : null;
  return (
    <Dialog open={obj !== null} title={obj?.label ?? ''} onClose={onClose} testId="clue-dialog">
      {obj && (
        <div className="clue" data-testid="selected-object" data-object={obj.id}>
          <span className="sr-only">Selected: {obj.label}. </span>
          <span className="clue-icon" aria-hidden="true">
            {obj.icon}
          </span>
          {!w ? (
            <>
              <p className="clue-line">“Hello! What would you like?”</p>
              <p className="muted">The vendor sells lunch here. Find word clues on the food, the signs and the money.</p>
              <p className="muted" lang="th">
                แม่ค้าขายอาหารกลางวัน ลองหาคำใบ้จากอาหาร ป้าย และเงิน
              </p>
              <button type="button" className="btn btn-emerald btn-block" onClick={onClose}>
                Keep exploring
              </button>
            </>
          ) : (
            <>
              <p>{w.clue}</p>
              <p className="clue-line">
                <span className="eyebrow">The new student hears</span>
                <span className="clue-quote">
                  “<Emphasis text={w.example} word={w.en} />”
                </span>
              </p>
              {clue?.prediction == null ? (
                <fieldset className="predict">
                  <legend>
                    What do you think <strong>{w.en}</strong> means?{' '}
                    <span lang="th" className="muted">
                      คิดว่า “{w.en}” แปลว่าอะไร
                    </span>
                  </legend>
                  <div className="predict-options">
                    {predictionOptions(w.id).map((id) => (
                      <button key={id} type="button" className="btn btn-ghost" lang="th" data-prediction={id} onClick={() => onPredict(id)}>
                        {word(id).th}
                      </button>
                    ))}
                    <button type="button" className="btn btn-ghost" data-prediction="unsure" onClick={() => onPredict('unsure')}>
                      Not sure · <span lang="th">ไม่แน่ใจ</span>
                    </button>
                  </div>
                  <p className="muted small">A guess is fine. You will check it on the word card.</p>
                </fieldset>
              ) : (
                <div className="predict-done" role="status" data-testid="prediction-saved">
                  <p>
                    <strong>Guess saved.</strong>{' '}
                    {clue.prediction === 'unsure' ? (
                      <>You were not sure.</>
                    ) : (
                      <>
                        You guessed <span lang="th">“{word(clue.prediction).th}”</span>.
                      </>
                    )}{' '}
                    Check it on the <strong>{w.en}</strong> word card.
                  </p>
                  <button type="button" className="btn btn-emerald btn-block" onClick={onClose}>
                    Keep exploring
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </Dialog>
  );
}
