/**
 * Explore stage content: lazy 3D canteen, or the accessible list when WebGL
 * is unavailable or lost. Never a blank screen.
 */
import { lazy, Suspense, useEffect, useState } from 'react';
import { Dialog } from '../components/Dialog';
import { AssetFallback, ErrorBoundary, Loading } from '../components/ErrorBoundary';
import { SCENE_OBJECTS, type SceneObjectId } from './assets/manifest';
import { sceneEvents, type SelectionSource } from './interactions/sceneEvents';
import { ObjectList } from './ObjectList';
import { detectWebGL } from './webgl';

const CanteenView = lazy(() => import('./CanteenView'));

export function SceneArea({ selectedId, onSelect }: { selectedId: SceneObjectId | null; onSelect(id: SceneObjectId, via: SelectionSource): void }) {
  const [webgl] = useState(detectWebGL);
  const [lost, setLost] = useState(false);
  const [list, setList] = useState<{ ids?: SceneObjectId[] } | null>(null);
  const listMode = !webgl || lost;

  useEffect(() => {
    if (listMode) {
      const at = new Date().toISOString();
      sceneEvents.emit({ type: 'scene_webgl_unavailable', at });
      sceneEvents.emit({ type: 'scene_list_opened', reason: 'no-webgl', at });
    }
  }, [listMode]);

  if (listMode) {
    return (
      <div className="list-mode" data-testid="list-mode">
        <h1 tabIndex={-1} data-autofocus>
          School Canteen
        </h1>
        <p className="list-mode-note">
          {lost ? 'The 3D view stopped working.' : 'This device cannot show the 3D canteen.'} You can explore with this list instead. Nothing is missing.{' '}
          <span lang="th">ใช้รายการนี้แทนภาพ 3 มิติได้ เนื้อหาครบเหมือนกัน</span>
        </p>
        <ObjectList selectedId={selectedId} onSelect={(id) => onSelect(id, 'list')} />
      </div>
    );
  }

  const openList = (reason: 'user' | 'cluster', ids?: SceneObjectId[]) => {
    sceneEvents.emit({ type: 'scene_list_opened', reason, at: new Date().toISOString() });
    setList(ids ? { ids } : {});
  };

  return (
    <>
      <h1 className="sr-only" tabIndex={-1} data-autofocus>
        School Canteen
      </h1>
      <ErrorBoundary fallback={(reset) => <AssetFallback what="The canteen scene" onRetry={reset} />}>
        <Suspense fallback={<Loading label="Loading the canteen…" />}>
          <CanteenView selectedId={selectedId} onSelect={onSelect} onOpenList={openList} onContextLost={() => setLost(true)} />
        </Suspense>
      </ErrorBoundary>
      <Dialog open={list !== null} title={list?.ids ? `${list.ids.length} things here` : `Things in the canteen (${SCENE_OBJECTS.length})`} onClose={() => setList(null)} testId="object-list-dialog">
        <ObjectList
          selectedId={selectedId}
          onlyIds={list?.ids}
          onShowAll={() => setList({})}
          onSelect={(id) => {
            setList(null);
            onSelect(id, 'list');
          }}
        />
      </Dialog>
    </>
  );
}
