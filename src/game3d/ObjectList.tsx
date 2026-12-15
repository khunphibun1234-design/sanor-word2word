/**
 * Accessible alternative to the 3D scene (spec §16): every interactive object
 * as a plain button list. Selecting here emits the same event as tapping in 3D.
 */
import { SCENE_OBJECTS, type SceneObjectId } from './assets/manifest';

export function ObjectList({ onSelect, onlyIds, onShowAll, selectedId }: { onSelect(id: SceneObjectId): void; onlyIds?: readonly SceneObjectId[] | undefined; onShowAll?: (() => void) | undefined; selectedId: SceneObjectId | null }) {
  const items = onlyIds ? SCENE_OBJECTS.filter((o) => onlyIds.includes(o.id)) : SCENE_OBJECTS;
  return (
    <div className="object-list" data-testid="object-list">
      <ul>
        {items.map((o) => (
          <li key={o.id}>
            <button type="button" className="object-item" data-object={o.id} aria-pressed={selectedId === o.id} onClick={() => onSelect(o.id)}>
              <span className="object-icon" aria-hidden="true">
                {o.icon}
              </span>
              <span className="object-text">
                <strong>{o.label}</strong>
                <span>{o.description}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {onlyIds && onShowAll && (
        <button type="button" className="btn btn-ghost btn-block" onClick={onShowAll}>
          Show all {SCENE_OBJECTS.length} things
        </button>
      )}
    </div>
  );
}
