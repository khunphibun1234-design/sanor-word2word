/**
 * Typed scene events. Phase 03 emits them; Phase 04 connects them to the
 * evidence recorder (Encounter clues). No personal data is ever included.
 */
import type { SceneObjectId } from '../assets/manifest';

export type SelectionSource = 'canvas' | 'marker' | 'list';

export type SceneEvent =
  | { type: 'scene_object_selected'; objectId: SceneObjectId; via: SelectionSource; at: string }
  | { type: 'scene_camera_reset'; at: string }
  | { type: 'scene_list_opened'; reason: 'user' | 'cluster' | 'no-webgl'; at: string }
  | { type: 'scene_webgl_unavailable'; at: string }
  | { type: 'scene_asset_fallback'; assetId: SceneObjectId; at: string };

type Listener = (e: SceneEvent) => void;

export function createSceneEventBus(maxHistory = 50) {
  const listeners = new Set<Listener>();
  const history: SceneEvent[] = [];
  return {
    emit(e: SceneEvent) {
      history.push(e);
      if (history.length > maxHistory) history.shift();
      for (const l of listeners) l(e);
    },
    subscribe(l: Listener) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    history: (): readonly SceneEvent[] => history,
  };
}

/** App-wide bus. Phase 04 subscribes the evidence recorder here. */
export const sceneEvents = createSceneEventBus();
