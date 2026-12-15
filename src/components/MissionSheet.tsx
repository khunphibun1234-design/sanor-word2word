import { useId, useState, type ReactNode } from 'react';
import { MAP01 } from '../data/brand';

/**
 * Collapsible mission panel (bottom sheet). Stays out of the way of the 3D
 * scene on small phones but always shows the current objective.
 */
/** `compact`: for full-screen activities (Retrieve, Build) where the stage area needs the height. */
export function MissionSheet({ objective, children, compact = false }: { objective: string; children?: ReactNode; compact?: boolean }) {
  const [open, setOpen] = useState(true);
  const bodyId = useId();
  return (
    <section className={compact ? 'sheet ticket sheet-compact' : 'sheet ticket'} aria-label="Mission panel" data-testid="mission-sheet">
      <div className="sheet-head">
        <span className="eyebrow">{MAP01.mission}</span>
        <button type="button" className="sheet-toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setOpen((v) => !v)}>
          {open ? 'Hide panel' : 'Show panel'}
        </button>
      </div>
      <p className="objective" data-testid="objective">
        {objective}
      </p>
      <div id={bodyId} className="sheet-body" hidden={!open}>
        {children}
      </div>
    </section>
  );
}
