import type { ScreenMeta } from '../app/screens';

/**
 * Honest placeholder for a screen whose content is built in a later phase.
 * It states what is missing instead of pretending the feature exists.
 */
export function PhasePlaceholder({ meta, onBack, backLabel, dark = false }: { meta: ScreenMeta; onBack(): void; backLabel: string; dark?: boolean }) {
  return (
    <div className={dark ? 'center-fill' : 'page'}>
      <div className={dark ? '' : 'page-inner'}>
        <section className="ticket card status-panel" data-testid="placeholder" data-screen={meta.id}>
          <span className="tag">Not built yet · Phase {String(meta.builtInPhase).padStart(2, '0')}</span>
          <h1 tabIndex={-1} data-autofocus>
            {meta.title}
          </h1>
          <p className="muted">This screen is part of the plan. Its learning activity will be added in Phase {meta.builtInPhase}.</p>
          <button type="button" className="btn btn-emerald" onClick={onBack}>
            {backLabel}
          </button>
        </section>
      </div>
    </div>
  );
}
