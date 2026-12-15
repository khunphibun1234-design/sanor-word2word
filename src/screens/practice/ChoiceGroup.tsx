import type { ReactNode } from 'react';

export interface Choice {
  value: string;
  content: ReactNode;
  lang?: string;
}

/**
 * Answer options as native radio buttons styled as large tiles: arrow keys,
 * Space and touch all work, and nothing in the DOM marks the right answer.
 */
export function ChoiceGroup({ name, legend, choices, value, onChange, disabled, columns = 2, showLegend = false }: { name: string; legend: string; choices: Choice[]; value: string | null; onChange(v: string): void; disabled: boolean; columns?: 1 | 2; showLegend?: boolean }) {
  return (
    <fieldset className="opts" data-columns={columns} disabled={disabled}>
      <legend className={showLegend ? 'opts-legend' : 'sr-only'}>{legend}</legend>
      {choices.map((c) => (
        <label key={c.value} className="opt" data-choice={c.value} lang={c.lang}>
          <input type="radio" name={name} value={c.value} checked={value === c.value} onChange={() => onChange(c.value)} />
          <span className="opt-body">{c.content}</span>
        </label>
      ))}
    </fieldset>
  );
}
