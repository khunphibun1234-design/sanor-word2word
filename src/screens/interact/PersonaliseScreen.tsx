import { useState } from 'react';
import { useApp } from '../../app/store';
import { customerPayload } from '../../learning/mission/payloads';
import { menuItem } from '../../learning/mission/transaction';
import { BACKUP_MEALS, BUDGETS, cardFromChoices, checkChoices, cleanText, DEFAULT_CHOICES, FIRST_CHOICE, personalSentences, type ChoiceError, type PersonalChoices } from '../../learning/personalise/personalise';
import { ChoiceGroup } from '../practice/ChoiceGroup';
import { CustomerCardView } from './RoleCards';

const CHOICE_ERROR: Record<ChoiceError, string> = {
  BACKUP_IS_SPICY: 'Your card says no spicy food, but the curry is spicy. Choose chicken and rice, or say spicy food is OK.',
  UNKNOWN_ITEM: 'Please choose a meal and a drink from the menu.',
  OVER_BUDGET: 'That meal and drink cost more than your budget. Choose a bigger budget or a cheaper drink.',
};
const TEXT_ERROR = { TOO_LONG: 'That is too long.', BAD_CHARACTERS: 'Use letters, numbers, spaces and simple punctuation only.' } as const;

function TextChoice({ id, label, hint, kind, value, onSave, onValidity }: { id: string; label: string; hint: string; kind: 'name' | 'note'; value: string | null; onSave(v: string | null): void; onValidity(ok: boolean): void }) {
  const [text, setText] = useState(value ?? '');
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    const r = cleanText(text, kind);
    if (!r.ok) {
      setError(TEXT_ERROR[r.error]);
      onValidity(false);
      return;
    }
    setError(null);
    onValidity(true);
    setText(r.value ?? '');
    if (r.value !== value) onSave(r.value);
  };
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <p className="muted small" id={`${id}-hint`}>
        {hint}
      </p>
      <input
        id={id}
        type="text"
        autoComplete="off"
        maxLength={kind === 'name' ? 20 : 40}
        value={text}
        aria-describedby={`${id}-hint${error ? ` ${id}-err` : ''}`}
        aria-invalid={error ? true : undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={save}
        data-testid={`input-${id}`}
      />
      {error && (
        <p className="field-error" id={`${id}-err`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

/** Stage 5 Personalise: the learner's choices become their private Customer card for round 1. */
export function PersonaliseScreen({ onInteract }: { onInteract(): void }) {
  const data = useApp((s) => s.data);
  const a = useApp.getState();
  const c: PersonalChoices = data.personalise.choices ?? DEFAULT_CHOICES;
  const errors = checkChoices(c);
  // A text field with an error is not saved, so a card is not made until it is fixed or cleared.
  const [badText, setBadText] = useState<Record<string, boolean>>({});
  const textOk = (id: string) => (ok: boolean) => setBadText((b) => ({ ...b, [id]: !ok }));
  const textInvalid = Object.values(badText).some(Boolean);
  const generated = data.personalise.cardGeneratedAt !== null;
  const done = !!data.cycle.completed.personalise;
  const meal = (id: string) => menuItem(id)!.name;

  return (
    <div className="practice" data-testid="personalise-screen">
      <section className="practice-card">
        <header className="practice-head">
          <span className="eyebrow">Stage 5 · Personalise</span>
          <h1 tabIndex={-1} data-autofocus>
            Make your mission card
          </h1>
          <p className="muted small" lang="th">
            เลือกสิ่งที่คุณชอบ แล้วสร้างการ์ดภารกิจของคุณเอง
          </p>
        </header>

        <TextChoice id="card-name" label="Name on your card (optional)" hint="A nickname is fine. It stays on this phone." kind="name" value={c.cardName} onSave={(v) => a.setChoice('cardName', v)} onValidity={textOk('name')} />

        <p className="first-choice" data-testid="first-choice">
          <span aria-hidden="true">⭐ </span>Your first choice today: <strong>{meal(FIRST_CHOICE)}</strong>
        </p>

        <div className="field">
          <ChoiceGroup
            showLegend
            name="spice"
            legend={`Spicy food?`}
            value={c.spice}
            onChange={(v) => a.setChoice('spice', v as PersonalChoices['spice'])}
            disabled={false}
            choices={[
              { value: 'no-spicy', content: <span>No spicy food, please</span> },
              { value: 'spicy-ok', content: <span>Spicy is OK 🌶️</span> },
            ]}
          />
        </div>
        <div className="field">
          <ChoiceGroup
            showLegend
            name="backup"
            legend={`If there is no ${meal(FIRST_CHOICE).toLowerCase()}, what would you like?`}
            value={c.backupMealId}
            onChange={(v) => a.setChoice('backupMealId', v as PersonalChoices['backupMealId'])}
            disabled={false}
            choices={BACKUP_MEALS.map((id) => ({ value: id, content: <span>{meal(id)}{menuItem(id)!.spicy ? ' 🌶️' : ''}</span> }))}
          />
        </div>
        <div className="field">
          <ChoiceGroup
            showLegend
            name="drink"
            legend={`Your drink`}
            value={c.drinkId}
            onChange={(v) => a.setChoice('drinkId', v as PersonalChoices['drinkId'])}
            disabled={false}
            choices={(['bottled-water', 'orange-juice'] as const).map((id) => ({ value: id, content: <span>{meal(id)}</span> }))}
          />
        </div>
        <div className="field">
          <ChoiceGroup
            showLegend
            name="budget"
            legend={`Your money`}
            columns={2}
            value={String(c.budget)}
            onChange={(v) => a.setChoice('budget', Number(v) as PersonalChoices['budget'])}
            disabled={false}
            choices={BUDGETS.map((b) => ({ value: String(b), content: <span>{b} baht</span> }))}
          />
        </div>
        <TextChoice id="food-note" label="Anything else? (optional)" hint="For example: No pork, please." kind="note" value={c.foodNote} onSave={(v) => a.setChoice('foodNote', v)} onValidity={textOk('note')} />

        {errors.length > 0 && (
          <div className="field-error" role="alert" data-testid="choice-errors">
            {errors.map((e) => (
              <p key={e}>{CHOICE_ERROR[e]}</p>
            ))}
          </div>
        )}

        {!generated ? (
          <button type="button" className="btn btn-primary btn-block" disabled={errors.length > 0 || textInvalid} onClick={() => a.generateMissionCard()} data-testid="make-card">
            Make my card
          </button>
        ) : (
          <div className="card-preview" data-testid="card-preview">
            <h2>Your mission card</h2>
            <p className="muted small">This card is private. In the mission, only you look at it.</p>
            <CustomerCardView p={customerPayload(cardFromChoices(c))} />
            <div className="personal-sentences">
              <p className="eyebrow">Your sentences</p>
              <ul>
                {personalSentences(c).map((s) => (
                  <li key={s} lang="en-GB">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            {done ? (
              <button type="button" className="btn btn-primary btn-block" onClick={onInteract} data-testid="go-interact">
                Find a partner <span aria-hidden="true">→</span>
              </button>
            ) : (
              <button type="button" className="btn btn-primary btn-block" onClick={() => a.confirmMissionCard()} data-testid="use-card">
                Use this card
              </button>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
