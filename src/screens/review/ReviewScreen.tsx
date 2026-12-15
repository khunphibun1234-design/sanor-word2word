import { useApp } from '../../app/store';
import * as R from '../../learning/retrieval/retrieval';
import { dueWords, nextDueDay, queue, type ReviewStep } from '../../learning/review/scheduler';
import { word } from '../../missions/map01-canteen/content';
import type { AppState } from '../../data/schemas';
import { RetrievalItemView } from '../practice/RetrievalScreen';

export const STEP_LABEL: Record<ReviewStep, string> = {
  immediate: 'First practice',
  'lesson-end': 'End of lesson',
  'day-1': 'Next day',
  'day-3': 'Day 3',
  'day-7': 'Day 7',
};

/** "2026-12-16" → "Wed 16 Dec" in the learner's locale settings, without a time zone shift. */
export function formatDay(day: string): string {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}
const formatAt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** The in-app review queue (spec §10.2): no push notifications, so due words and dates are shown here. */
export function ReviewQueue({ data, onStart }: { data: AppState; onStart?: () => void }) {
  const now = new Date();
  const rows = queue(data.review.words, now);
  const due = dueWords(data.review.words, now).length;
  const next = nextDueDay(data.review.words);
  if (rows.length === 0)
    return (
      <p className="muted" data-testid="review-empty">
        Your review plan starts after Stage 3 (Retrieve).
      </p>
    );
  return (
    <div className="review-queue" data-testid="review-queue" data-due={due}>
      <p data-testid="review-due-line">
        {due > 0 ? (
          <strong>
            {due} {due === 1 ? 'word' : 'words'} to review today.
          </strong>
        ) : next ? (
          <>
            Nothing to review today. Next review: <strong>{formatDay(next)}</strong>.
          </>
        ) : rows.every((r) => r.step === null) ? (
          'You finished every review for these words.'
        ) : (
          'Your end-of-lesson review opens after the Lunch Mission.'
        )}
      </p>
      {due > 0 && onStart && (
        <button type="button" className="btn btn-primary btn-block" onClick={onStart} data-testid="start-review">
          Start my review ({due})
        </button>
      )}
      <div className="table-scroll" tabIndex={0} role="region" aria-label="Review plan for each word">
        <table className="review-table">
          <thead>
            <tr>
              <th scope="col">Word</th>
              <th scope="col">Next review</th>
              <th scope="col">Last</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.wordId} data-word={r.wordId} data-due={r.due}>
                <th scope="row" lang="en-GB">
                  {word(r.wordId).en}
                </th>
                <td>
                  {r.step === null ? '✓ All done' : r.dueOn === null ? `${STEP_LABEL[r.step]} · after the mission` : r.due ? `${STEP_LABEL[r.step]} · today` : `${STEP_LABEL[r.step]} · ${formatDay(r.dueOn)}`}
                </td>
                <td>{r.lastReviewedAt ? formatAt(r.lastReviewedAt) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Spaced review: the queue, then one retrieval item per due word (same rules and feedback as Retrieve). */
export function ReviewScreen({ onBack }: { onBack(): void }) {
  const data = useApp((s) => s.data);
  const a = useApp.getState();
  const st = data.review.session;
  const item = st ? R.currentItem(st) : null;

  if (st && item) {
    return (
      <div className="practice" data-testid="review-screen" data-mode="session">
        <RetrievalItemView key={item.id} st={st} item={item} muted={data.settings.audioMuted} which="review" />
      </div>
    );
  }
  if (st?.finishedAt) {
    const s = R.summarise(st);
    return (
      <div className="practice" data-testid="review-screen" data-mode="done">
        <section className="practice-card" data-testid="review-done">
          <header className="practice-head">
            <span className="eyebrow">Review finished</span>
            <h1 tabIndex={-1} data-autofocus>
              Well done!
            </h1>
          </header>
          <p>
            Right on the first try: <strong>{s.firstAttemptCorrect}</strong> of {s.items}.
          </p>
          <p className="small">Words you got right come back later. Words you missed come back tomorrow.</p>
          <p className="muted small">Review is practice, not a test score.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={() => a.closeReview()} data-testid="review-close">
            See my review plan
          </button>
        </section>
      </div>
    );
  }
  return (
    <div className="practice" data-testid="review-screen" data-mode="queue">
      <section className="practice-card">
        <header className="practice-head">
          <span className="eyebrow">Spaced review</span>
          <h1 tabIndex={-1} data-autofocus>
            Review your words
          </h1>
          <p className="muted small" lang="th">
            ทบทวนคำศัพท์ตามกำหนด: ท้ายบทเรียน วันถัดไป วันที่ 3 และวันที่ 7
          </p>
        </header>
        <ReviewQueue data={data} onStart={() => a.startReview()} />
        <button type="button" className="btn btn-ghost btn-block" onClick={onBack} data-testid="review-back">
          Back to the canteen
        </button>
      </section>
    </div>
  );
}
