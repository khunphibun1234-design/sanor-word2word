import { type ReactNode } from 'react';
import { BoxGeometry } from 'three';
import { ErrorBoundary } from '../../components/ErrorBoundary';
import { sceneObject, type SceneObjectId } from '../assets/manifest';
import { sceneEvents } from '../interactions/sceneEvents';
import { forcedAssetFailure } from '../webgl';
import { M } from './materials';

const fallbackGeo = new BoxGeometry(0.32, 0.32, 0.32);

function Fail(): never {
  throw new Error('Forced asset failure (test hook)');
}

/** Fallback geometry (spec §7.3): a plain marker block at the object's anchor, so the object stays findable. */
function FallbackGeometry({ id }: { id: SceneObjectId }) {
  const [x, y, z] = sceneObject(id).anchor;
  return <mesh geometry={fallbackGeo} material={M.fallback} position={[x, y - 0.2, z]} name={`fallback:${id}`} />;
}

/**
 * Wraps the visuals of one manifest object. If they throw (a model failed to
 * load or parse), the fallback block is drawn and an event is emitted; the
 * rest of the scene keeps working.
 */
export function AssetSlot({ id, children }: { id: SceneObjectId; children: ReactNode }) {
  const fail = forcedAssetFailure() === id;
  return (
    <ErrorBoundary
      fallback={() => <FallbackGeometry id={id} />}
      onError={() => sceneEvents.emit({ type: 'scene_asset_fallback', assetId: id, at: new Date().toISOString() })}
    >
      {fail ? <Fail /> : children}
    </ErrorBoundary>
  );
}
