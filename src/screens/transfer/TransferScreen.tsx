import { useEffect, useRef, useState } from 'react';
import { useApp } from '../../app/store';
import * as T from '../../learning/transfer/transfer';
import { cleanText } from '../../learning/personalise/personalise';
import {
  CAN_DO,
  CAN_DO_LEVELS,
  CAN_DO_LEVEL_TEXT,
  DRINKS,
  FOODS,
  NOTHING_SOLD_OUT,
  PARTNERS,
  PLACES,
  TRANSFER_BUDGETS,
  itemOption,
  partner as partnerInfo,
  type CanDoId,
  type CanDoLevel,
  type PartnerType,
  type TransferBudget,
} from '../../missions/map01-canteen/transfer';
import { ChoiceGroup } from '../practice/ChoiceGroup';

const DETAIL_LABEL: Record<T.DetailKey, string> = { partner: 'partner', place: 'place', food: 'food', drink: 'drink', price: 'money', available: 'sold-out item' };
const PLAN_ERROR: Record<T.PlanError, string> = {
  NO_PARTNER: 'Choose who you will talk with first.',
  UNKNOWN_DETAIL: 'Please choose from the lists.',
  SOLD_OUT_IS_YOUR_ORDER: 'You cannot order the item that is sold out. Choose another sold-out item, or another order.',
  NEED_TWO_CHANGES: 'Change at least two things from the canteen mission.',
};
const EVIDENCE_ERROR: Record<T.EvidenceError, string> = {
  NOT_PLANNED: 'Save your plan first.',
  NEEDS_REQUIRED: 'Ordering food and asking the price are needed.',
  TOO_FEW: 'Tick at least four steps you did.',
  NOT_CONFIRMED: 'Your partner needs to confirm.',
  UNKNOWN_FUNCTION: 'Please tick steps from your talk card.',
};
const STEP_TITLES = ['Partner', 'New situation', 'Talk', 'What we did', 'Reflect'];

type Step = 0 | 1 | 2 | 3 | 4 | 5;

/** Stage 7 Transfer: a new person, place or problem (spec §3.4 Stage 7), then Can-do reflection. */
export function TransferScreen({ onSummary, onReview, onLater }: { onSummary(): void; onReview(): void; onLater(): void }) {
  const data = useApp((s) => s.data);
  const t = data.transfer;
  const done = !!data.cycle.completed.transfer;
  const [editPartner, setEditPartner] = useState(false);
  const [talked, setTalked] = useState(false);
  const step: Step = done ? 5 : !t.partnerType || editPartner ? 0 : !t.plannedAt ? 1 : !t.evidence && !talked ? 2 : !t.evidence ? 3 : 4;
  const headRef = useRef<HTMLHeadingElement>(null);
  const first = useRef(true);
  useEffect(() => {
    // New step: move focus to its heading (not on first render, where the shell focuses the page heading).
    if (first.current) {
      first.current = false;
      return;
    }
    headRef.current?.focus();
  }, [step]);

  return (
    <div className="practice" data-testid="transfer-screen" data-step={step}>
      <section className="practice-card">
        <header className="practice-head">
          <span className="eyebrow" data-testid="transfer-step">
            Stage 7 · Transfer{step < 5 ? ` · Step ${step + 1} of 5: ${STEP_TITLES[step]}` : ''}
          </span>
          <h1 tabIndex={-1} ref={headRef} data-autofocus>
            {['Who will you talk with?', 'Make a new situation', 'Your talk card', 'After you talk', 'How did it go?', 'Map 01 complete!'][step]}
          </h1>
        </header>
        {step === 0 && <PartnerStep current={t.partnerType} onDone={() => setEditPartner(false)} />}
        {step === 1 && <DetailsStep onChangePartner={() => setEditPartner(true)} />}
        {step === 2 && <TalkStep onTalked={() => setTalked(true)} onLater={onLater} />}
        {step === 3 && <EvidenceStep onBack={() => setTalked(false)} />}
        {step === 4 && <ReflectStep />}
        {step === 5 && <MapDone onSummary={onSummary} onReview={onReview} />}
      </section>
    </div>
  );
}

function PartnerStep({ current, onDone }: { current: PartnerType | null; onDone(): void }) {
  const a = useApp.getState();
  const [choice, setChoice] = useState<string | null>(current);
  return (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        if (!choice) return;
        a.transferPartner(choice as PartnerType);
        onDone();
      }}
    >
      <p className="small">
        Use your English with someone you trust, in a new situation. You only choose a type of partner here: the app does not ask for names or contact anyone.
      </p>
      <p className="muted small" lang="th">
        เลือกประเภทคู่สนทนาที่ไว้ใจได้ แอปไม่ถามชื่อและไม่ติดต่อใคร
      </p>
      <ChoiceGroup
        name="partner"
        legend="Who will you talk with?"
        columns={1}
        value={choice}
        onChange={setChoice}
        disabled={false}
        choices={PARTNERS.map((p) => ({
          value: p.id,
          content: (
            <span className="partner-opt">
              <strong>{p.label}</strong> <span lang="th" className="muted">· {p.th}</span>
              <span className="small">{p.idea}</span>
            </span>
          ),
        }))}
      />
      <div className="answer-actions">
        <span />
        <button type="submit" className="btn btn-primary" disabled={!choice} data-testid="partner-next">
          Next
        </button>
      </div>
    </form>
  );
}

function DetailsStep({ onChangePartner }: { onChangePartner(): void }) {
  const data = useApp((s) => s.data);
  const a = useApp.getState();
  const t = data.transfer;
  const d = t.details;
  const personal = data.personalise.choices?.budget ?? null;
  const changed = T.changedDetails(t.partnerType, d, personal);
  const errors = T.checkPlan(t.partnerType, d, personal);
  const [tried, setTried] = useState(false);
  const errRef = useRef<HTMLDivElement>(null);
  const p = partnerInfo(t.partnerType!);
  return (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        // On success the next step takes focus; otherwise show why, where the learner is looking.
        if (a.transferPlan().length) requestAnimationFrame(() => errRef.current?.focus());
      }}
    >
      <p className="small">
        Partner: <strong>{p.label}</strong>. <span className="muted">Idea: {p.idea}</span>{' '}
        <button type="button" className="link-btn" onClick={onChangePartner} data-testid="change-partner">
          Change
        </button>
      </p>
      <p className="small">
        Change <strong>at least two</strong> things from the canteen mission. <span lang="th" className="muted">เปลี่ยนอย่างน้อย 2 อย่างจากภารกิจในโรงอาหาร</span>
      </p>
      <Pick name="place" legend="Where?" value={d.place} options={PLACES.map((o) => ({ value: o.id, label: o.label }))} onChange={(v) => a.transferDetail('place', v)} />
      <Pick name="food" legend="What food will you order?" value={d.food} options={FOODS.map((o) => ({ value: o.id, label: `${o.label}${o.spicy ? ' 🌶️' : ''}` }))} onChange={(v) => a.transferDetail('food', v)} />
      <Pick name="drink" legend="What drink?" value={d.drink} options={DRINKS.map((o) => ({ value: o.id, label: o.label }))} onChange={(v) => a.transferDetail('drink', v)} />
      <Pick name="budget" legend="How much money do you have?" value={String(d.budget)} options={TRANSFER_BUDGETS.map((b) => ({ value: String(b), label: `${b} baht` }))} onChange={(v) => a.transferDetail('budget', Number(v) as TransferBudget)} />
      <Pick
        name="soldOut"
        legend="What is sold out today?"
        value={d.soldOut}
        options={[{ value: NOTHING_SOLD_OUT, label: 'Nothing' }, ...[...FOODS, ...DRINKS].map((o) => ({ value: o.id, label: o.label }))]}
        onChange={(v) => a.transferDetail('soldOut', v)}
      />
      <p className="changes" role="status" data-testid="changes" data-count={changed.length}>
        Changed: <strong>{changed.length}</strong> {changed.length >= T.MIN_CHANGES ? '✓' : `· ${T.MIN_CHANGES} needed`}
        {changed.length > 0 && <span className="muted"> ({changed.map((k) => DETAIL_LABEL[k]).join(', ')})</span>}
      </p>
      {tried && errors.length > 0 && (
        <div className="field-error" role="alert" tabIndex={-1} ref={errRef} data-testid="plan-errors">
          {errors.map((e) => (
            <p key={e}>{PLAN_ERROR[e]}</p>
          ))}
        </div>
      )}
      <div className="answer-actions">
        <span />
        <button type="submit" className="btn btn-primary" data-testid="save-plan">
          Save my plan
        </button>
      </div>
    </form>
  );
}

/** A labelled native <select>: long option lists stay short on a phone. */
function Pick({ name, legend, value, options, onChange }: { name: string; legend: string; value: string; options: { value: string; label: string }[]; onChange(v: string): void }) {
  return (
    <div className="field">
      <label htmlFor={`pick-${name}`}>{legend}</label>
      <select id={`pick-${name}`} className="select" value={value} onChange={(e) => onChange(e.target.value)} data-testid={`pick-${name}`}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function TalkStep({ onTalked, onLater }: { onTalked(): void; onLater(): void }) {
  const data = useApp((s) => s.data);
  const a = useApp.getState();
  const t = data.transfer;
  const steps = T.talkCard(t.details);
  const place = PLACES.find((p) => p.id === t.details.place)!;
  return (
    <>
      <p className="small">
        At <strong>{place.label.toLowerCase()}</strong> with your <strong>{partnerInfo(t.partnerType!).label}</strong>. Your partner plays the shop. Use the steps; try to speak without reading.
      </p>
      <ol className="talk-steps" data-testid="talk-card">
        {steps.map((s) => (
          <li key={s.fn} data-fn={s.fn}>
            <span>{s.goal}</span> <span className="muted small" lang="th">{s.goalTh}</span>
            {t.sentencesShown && (
              <span className="talk-line small">
                <span lang="en-GB">You: “{s.you}”</span>
                {s.partner && <span lang="en-GB"> · Partner: “{s.partner}”</span>}
              </span>
            )}
          </li>
        ))}
      </ol>
      {!t.sentencesShown && (
        <button type="button" className="btn btn-ghost btn-block" onClick={() => a.transferShowSentences()} data-testid="show-sentences">
          💡 Show my sentences
        </button>
      )}
      <p className="muted small">Talk now, or later today. Your plan is saved on this device.</p>
      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={onLater} data-testid="talk-later">
          Later
        </button>
        <button type="button" className="btn btn-primary" onClick={onTalked} data-testid="we-talked">
          We talked
        </button>
      </div>
    </>
  );
}

function EvidenceStep({ onBack }: { onBack(): void }) {
  const data = useApp((s) => s.data);
  const a = useApp.getState();
  const t = data.transfer;
  const steps = T.talkCard(t.details);
  const [done, setDone] = useState<T.TransferFunction[]>([]);
  const [confirmed, setConfirmed] = useState(false);
  const [errors, setErrors] = useState<T.EvidenceError[]>([]);
  const errRef = useRef<HTMLDivElement>(null);
  const toggle = (f: T.TransferFunction) => setDone((d) => (d.includes(f) ? d.filter((x) => x !== f) : [...d, f]));
  return (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        const errs = a.transferEvidence({ functionsDone: done, partnerConfirmed: confirmed });
        setErrors(errs);
        if (errs.length) requestAnimationFrame(() => errRef.current?.focus());
      }}
    >
      <fieldset className="checks" data-testid="evidence-steps">
        <legend className="opts-legend">Tick what you did in English</legend>
        {steps.map((s) => (
          <label key={s.fn} className="check" data-fn={s.fn}>
            <input type="checkbox" checked={done.includes(s.fn)} onChange={() => toggle(s.fn)} />
            <span>{s.goal}</span>
          </label>
        ))}
      </fieldset>
      <fieldset className="checks partner-confirm">
        <legend className="opts-legend">Partner: please read and tick</legend>
        <label className="check">
          <input type="checkbox" checked={confirmed} onChange={() => setConfirmed((c) => !c)} data-testid="partner-confirm" />
          <span>We talked together in English. <span lang="th" className="muted">เราได้คุยกันเป็นภาษาอังกฤษแล้ว</span></span>
        </label>
      </fieldset>
      <p className="muted small">This is a record of your practice, not a speaking score.</p>
      {errors.length > 0 && (
        <div className="field-error" role="alert" tabIndex={-1} ref={errRef} data-testid="evidence-errors">
          {errors.map((e) => (
            <p key={e}>{EVIDENCE_ERROR[e]}</p>
          ))}
        </div>
      )}
      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          Back
        </button>
        <button type="submit" className="btn btn-primary" data-testid="save-evidence">
          Save
        </button>
      </div>
    </form>
  );
}

function ReflectStep() {
  const a = useApp.getState();
  const [levels, setLevels] = useState<Partial<Record<CanDoId, CanDoLevel>>>({});
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const complete = CAN_DO.every((c) => levels[c.id as CanDoId]);
  return (
    <form
      className="answer"
      onSubmit={(e) => {
        e.preventDefault();
        const c = cleanText(comment, 'comment');
        if (!c.ok) {
          setError(c.error === 'TOO_LONG' ? 'Your comment is too long (120 characters).' : 'Use letters, numbers and simple punctuation only.');
          return;
        }
        setError(null);
        a.submitReflection(levels, c.value);
      }}
    >
      <p className="small">
        Think about the whole map. Choose honestly: this is for you and your teacher, <strong>not</strong> a score.
      </p>
      <p className="muted small" lang="th">
        ประเมินตนเองตามจริง ไม่มีผลต่อคะแนนหรือ XP
      </p>
      {CAN_DO.map((c, i) => (
        <div className="field can-do" key={c.id} data-testid={`can-do-${c.id}`}>
          <ChoiceGroup
            showLegend
            name={`cando-${c.id}`}
            legend={`${i === 0 ? '⭐ ' : ''}${c.en}`}
            columns={1}
            value={levels[c.id as CanDoId] ?? null}
            onChange={(v) => setLevels((l) => ({ ...l, [c.id]: v as CanDoLevel }))}
            disabled={false}
            choices={CAN_DO_LEVELS.map((lv) => ({
              value: lv,
              content: (
                <span>
                  {CAN_DO_LEVEL_TEXT[lv].en} <span lang="th" className="muted">· {CAN_DO_LEVEL_TEXT[lv].th}</span>
                </span>
              ),
            }))}
          />
          <p className="muted small can-do-th" lang="th">
            {c.th}
          </p>
        </div>
      ))}
      <div className="field">
        <label htmlFor="reflect-comment">Anything to add? (optional)</label>
        <p className="muted small" id="reflect-comment-hint">
          It stays on this device.
        </p>
        <textarea
          id="reflect-comment"
          className="textarea"
          maxLength={120}
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          aria-describedby={`reflect-comment-hint${error ? ' reflect-comment-err' : ''}`}
          aria-invalid={error ? true : undefined}
          data-testid="reflect-comment"
        />
        {error && (
          <p className="field-error" id="reflect-comment-err" role="alert">
            {error}
          </p>
        )}
      </div>
      <div className="answer-actions">
        <span className="muted small">{Object.keys(levels).length} / 6</span>
        <button type="submit" className="btn btn-primary" disabled={!complete} data-testid="submit-reflection">
          Finish the map
        </button>
      </div>
    </form>
  );
}

function MapDone({ onSummary, onReview }: { onSummary(): void; onReview(): void }) {
  const data = useApp((s) => s.data);
  const e = data.transfer.evidence;
  const food = itemOption(data.transfer.details.food);
  return (
    <div data-testid="map-complete">
      <p>
        You used your English in a new situation{food ? <> (ordering {food.phrase})</> : null}
        {e?.mode === 'classroom' ? ' in the classroom activity' : ''}, and you reflected on what you can do.
      </p>
      <ul className="summary-list small">
        <li>★ {data.rewards.stars} stars · {data.rewards.xp} XP</li>
        <li>🏅 Reflection badge</li>
      </ul>
      <p className="muted small">Stars and XP are for motivation. They are not a test score.</p>
      <div className="answer-actions">
        <button type="button" className="btn btn-ghost" onClick={onReview} data-testid="go-review">
          Review my words
        </button>
        <button type="button" className="btn btn-primary" onClick={onSummary} data-testid="go-summary">
          My learning summary
        </button>
      </div>
    </div>
  );
}
