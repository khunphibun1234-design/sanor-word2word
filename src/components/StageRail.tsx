import { BRAND } from '../data/brand';
import type { Rewards } from '../data/schemas';
import { STAGE_META, STAGES, stageStatus, type CycleState, type StageId, type StageStatus } from '../learning/cycle/wordLinkLife';
import { CheckIcon, LockIcon } from './icons';

const STATUS_TEXT: Record<StageStatus, string> = {
  locked: 'locked',
  available: 'open now',
  completed: 'completed',
};

/**
 * The seven WORD–LINK–LIFE stages as stops on a route. Status is shown by
 * shape and icon as well as colour (spec §16: no meaning by colour alone).
 * XP and stars come from typed state, never hard-coded text.
 */
export function StageRail({ cycle, rewards, onSelect }: { cycle: CycleState; rewards: Rewards; onSelect(stage: StageId): void }) {
  const current = STAGE_META[cycle.current];
  return (
    <nav className="rail" aria-label={`${BRAND.cycleName} stages`}>
      <ol>
        {STAGES.map((id) => {
          const meta = STAGE_META[id];
          const status = stageStatus(cycle, id);
          return (
            <li key={id}>
              <button
                type="button"
                className="stop"
                data-status={status}
                data-stage={id}
                aria-current={cycle.current === id ? 'step' : undefined}
                aria-label={`Stage ${meta.number}, ${meta.label}, ${STATUS_TEXT[status]}`}
                onClick={() => onSelect(id)}
              >
                <span className="dot" aria-hidden="true">
                  {meta.number}
                </span>
                {status !== 'available' && (
                  <span className="badge" aria-hidden="true">
                    {status === 'locked' ? <LockIcon /> : <CheckIcon />}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      <div className="rail-foot">
        <p className="rail-caption" data-testid="stage-caption">
          <span className="sr-only">Stage {current.number} of 7 · </span>
          <b>{current.label}</b> · <span className="sanor-prefix">SANOR: </span>
          {current.sanor}
        </p>
        <div className="hud-stats" data-testid="hud-stats">
          <span className="pill" data-testid="xp">
            <span aria-hidden="true">XP</span> <span>{rewards.xp}</span>
            <span className="sr-only"> experience points</span>
          </span>
          <span className="pill" data-testid="stars">
            <span className="star" aria-hidden="true">
              ★
            </span>
            <span>{rewards.stars}</span>
            <span className="sr-only"> of 3 stars</span>
          </span>
        </div>
      </div>
    </nav>
  );
}
