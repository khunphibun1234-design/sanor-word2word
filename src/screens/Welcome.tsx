import { useState, type FormEvent } from 'react';
import { LogoVertical } from '../components/Brand';
import { BRAND } from '../data/brand';

type Level = 'A1' | 'A2' | 'unspecified';
const LEVELS: { value: Level; label: string; th: string }[] = [
  { value: 'A1', label: 'Beginner (A1)', th: 'เริ่มต้น' },
  { value: 'A2', label: 'Elementary (A2)', th: 'พื้นฐาน' },
  { value: 'unspecified', label: 'Not sure', th: 'ไม่แน่ใจ' },
];

/**
 * Learner profile (spec §13 LearnerProfile). Only an optional nickname is
 * asked for; a pseudonymous ID is generated. No date of birth, no email.
 */
export function Welcome({ onCreate, onBack }: { onCreate(input: { displayName?: string; languageLevel: Level }): void; onBack(): void }) {
  const [name, setName] = useState('');
  const [level, setLevel] = useState<Level>('unspecified');
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    onCreate(trimmed ? { displayName: trimmed, languageLevel: level } : { languageLevel: level });
  };
  return (
    <main className="page" id="main">
      <div className="page-inner with-logo">
        <div className="page-logo-col">
          <LogoVertical className="welcome-logo" />
          <div className="welcome-promise">
            <p>{BRAND.promiseEn}</p>
            <p lang="th">{BRAND.promiseTh}</p>
          </div>
        </div>
        <form className="ticket card" onSubmit={submit} style={{ display: 'grid', gap: 'var(--s5)' }}>
          <div style={{ display: 'grid', gap: 'var(--s2)' }}>
            <span className="eyebrow">Learner card</span>
            <h1 tabIndex={-1} data-autofocus>
              Welcome to the canteen!
            </h1>
            <p className="muted">
              You get a private learner code. Your nickname is optional and stays on this device.{' '}
              <span lang="th">ชื่อเล่นไม่บังคับ และเก็บไว้ในเครื่องนี้เท่านั้น</span>
            </p>
          </div>
          <div className="field">
            <label htmlFor="nick">Nickname (optional)</label>
            <input id="nick" className="input" value={name} maxLength={30} autoComplete="off" autoCapitalize="words" onChange={(e) => setName(e.target.value)} />
            <span className="hint">Up to 30 letters. Please do not use your full name.</span>
          </div>
          <fieldset className="field">
            <legend>My English level</legend>
            <div className="choice-row">
              {LEVELS.map((l) => (
                <label key={l.value} className="choice">
                  <input type="radio" name="level" value={l.value} checked={level === l.value} onChange={() => setLevel(l.value)} />
                  <span>
                    {l.label} <span lang="th" className="muted">{l.th}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <div style={{ display: 'grid', gap: 'var(--s2)' }}>
            <button type="submit" className="btn btn-primary btn-block">
              Create my learner card
            </button>
            <button type="button" className="btn btn-ghost btn-block" onClick={onBack}>
              Back
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
