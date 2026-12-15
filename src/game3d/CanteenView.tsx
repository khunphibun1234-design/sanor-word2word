/**
 * 3D canteen view: canvas + camera input + accessible marker buttons.
 * Loaded lazily so the splash screen never waits for Three.js.
 */
import { Canvas } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { NoToneMapping } from 'three';
import { sceneObject, type SceneObjectId } from './assets/manifest';
import { defaultOrbitFor, ORBIT_DEFAULT, rotateBy, sameOrbit, zoomBy, type OrbitState } from './camera/guidedOrbit';
import { layoutMarkers, type LaidOut, type MarkerInput } from './interactions/markerLayout';
import { sceneEvents, type SceneEvent, type SelectionSource } from './interactions/sceneEvents';
import { CanteenScene, type SceneStats } from './scenes/CanteenScene';

/** Generous invisible hit area: a tap within this radius of an object's anchor selects it. */
export const TAP_RADIUS_PX = 48;
const DRAG_THRESHOLD_PX = 8;
/** Height kept free for the Reset view / Object list buttons. */
const TOOLS_RESERVE_PX = 60;

interface Props {
  selectedId: SceneObjectId | null;
  onSelect(id: SceneObjectId, via: SelectionSource): void;
  onOpenList(reason: 'user' | 'cluster', ids?: SceneObjectId[]): void;
  onContextLost(): void;
}

interface DebugInfo {
  events: () => readonly SceneEvent[];
  orbit: OrbitState;
  /** The guided view fitted to the current stage shape (what Reset view returns to). */
  defaultOrbit: OrbitState;
  stats: SceneStats | null;
  markers: LaidOut[];
  anchors: MarkerInput[];
}
declare global {
  interface Window {
    /** Read-only scene diagnostics for automated tests. Contains no learner data. */
    __w2wDebug?: DebugInfo;
  }
}

export default function CanteenView({ selectedId, onSelect, onOpenList, onContextLost }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [orbit, setOrbit] = useState<OrbitState>(ORBIT_DEFAULT);
  const [anchors, setAnchors] = useState<MarkerInput[]>([]);
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden');
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ startX: number; startY: number; dragged: boolean; pinch: number | null }>({ startX: 0, startY: 0, dragged: false, pinch: null });
  const debug = useRef<DebugInfo>({ events: () => sceneEvents.history(), orbit: ORBIT_DEFAULT, defaultOrbit: ORBIT_DEFAULT, stats: null, markers: [], anchors: [] });

  // Stage-area size drives marker layout.
  useLayoutEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Stop rendering entirely while the page is in the background (spec §7.2).
  useEffect(() => {
    const onVis = () => setVisible(document.visibilityState !== 'hidden');
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);

  // The selected object always keeps its own marker (never folded into a cluster),
  // so its pressed state and keyboard focus survive a re-layout.
  const markers = useMemo(() => {
    if (size.width <= 0) return [];
    return layoutMarkers(anchors, { width: size.width, height: size.height, insetBottom: TOOLS_RESERVE_PX, pinned: selectedId });
  }, [anchors, size, selectedId]);

  useEffect(() => {
    debug.current.orbit = orbit;
    debug.current.markers = markers;
    debug.current.anchors = anchors;
    window.__w2wDebug = debug.current;
  }, [orbit, markers, anchors]);
  useEffect(() => () => void delete window.__w2wDebug, []);

  const onStats = useCallback((s: SceneStats) => {
    debug.current.stats = s;
  }, []);
  const onProject = useCallback((pts: MarkerInput[]) => setAnchors(pts), []);

  // Until the learner moves the camera, keep the guided view fitted to the stage shape.
  const cameraMoved = useRef(false);
  const fitted = useMemo(() => (size.width > 0 && size.height > 0 ? defaultOrbitFor(size.width / size.height) : ORBIT_DEFAULT), [size]);
  useEffect(() => {
    debug.current.defaultOrbit = fitted;
    if (!cameraMoved.current) setOrbit(fitted);
  }, [fitted]);

  const update = (fn: (o: OrbitState) => OrbitState) => {
    cameraMoved.current = true;
    setOrbit((o) => {
      const n = fn(o);
      return sameOrbit(n, o) ? o : n;
    });
  };

  const reset = () => {
    cameraMoved.current = false;
    setOrbit(fitted);
    sceneEvents.emit({ type: 'scene_camera_reset', at: new Date().toISOString() });
  };

  /** Tap on the canvas: nearest anchor within the generous radius wins. */
  const pickAt = (x: number, y: number): SceneObjectId | null => {
    let best: string | null = null;
    let bestD = TAP_RADIUS_PX * TAP_RADIUS_PX;
    for (const a of anchors) {
      if (!a.visible) continue;
      const d = (a.x - x) ** 2 + (a.y - y) ** 2;
      if (d <= bestD) {
        bestD = d;
        best = a.id;
      }
    }
    return best as SceneObjectId | null;
  };

  const localPoint = (e: PointerEvent) => {
    const r = hostRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* some browsers refuse capture for synthetic or already-released pointers; dragging still works */
    }
    const p = localPoint(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size === 1) gesture.current = { startX: p.x, startY: p.y, dragged: false, pinch: null };
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      gesture.current.pinch = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      gesture.current.dragged = true;
    }
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const p = localPoint(e);
    pointers.current.set(e.pointerId, p);
    if (pointers.current.size >= 2) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
      const before = gesture.current.pinch;
      if (before && dist > 0) update((o) => zoomBy(o, before / dist));
      gesture.current.pinch = dist;
      return;
    }
    const g = gesture.current;
    if (!g.dragged && Math.hypot(p.x - g.startX, p.y - g.startY) < DRAG_THRESHOLD_PX) return;
    g.dragged = true;
    update((o) => rotateBy(o, p.x - prev.x, p.y - prev.y, size));
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const had = pointers.current.delete(e.pointerId);
    if (!had) return;
    if (pointers.current.size === 0 && !gesture.current.dragged && e.type === 'pointerup') {
      const p = localPoint(e);
      const id = pickAt(p.x, p.y);
      if (id) onSelect(id, 'canvas');
    }
    if (pointers.current.size < 2) gesture.current.pinch = null;
  };

  // Wheel / trackpad zoom. Registered natively so preventDefault works (passive: false).
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      update((o) => zoomBy(o, Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.0015)))));
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = 40;
    const map: Record<string, () => void> = {
      ArrowLeft: () => update((o) => rotateBy(o, -step, 0, size)),
      ArrowRight: () => update((o) => rotateBy(o, step, 0, size)),
      ArrowUp: () => update((o) => rotateBy(o, 0, -step, size)),
      ArrowDown: () => update((o) => rotateBy(o, 0, step, size)),
      '+': () => update((o) => zoomBy(o, 0.85)),
      '=': () => update((o) => zoomBy(o, 0.85)),
      '-': () => update((o) => zoomBy(o, 1 / 0.85)),
      '0': reset,
    };
    const fn = map[e.key];
    if (fn) {
      e.preventDefault();
      fn();
    }
  };

  return (
    <div className="canteen-view" data-testid="canteen-view">
      <div
        ref={hostRef}
        className="canvas-host"
        role="group"
        tabIndex={0}
        aria-label="3D view of the school canteen. Drag to look around, pinch or scroll to zoom. With a keyboard: arrow keys look around, plus and minus zoom, 0 resets the view."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
      >
        <Canvas
          frameloop={visible ? 'demand' : 'never'}
          dpr={[1, 1.5]}
          flat
          gl={{ antialias: true, powerPreference: 'low-power', alpha: false }}
          camera={{ fov: 42, near: 0.1, far: 80 }}
          onCreated={({ gl }) => {
            gl.toneMapping = NoToneMapping;
            gl.domElement.addEventListener('webglcontextlost', (ev) => {
              ev.preventDefault();
              onContextLost();
            });
          }}
          aria-hidden="true"
        >
          <CanteenScene orbit={orbit} onProject={onProject} onStats={onStats} />
        </Canvas>

        <svg className="leader-lines" width={size.width} height={size.height} aria-hidden="true">
          {markers.map((m) =>
            m.kind === 'marker' && m.displaced ? <line key={m.id} x1={m.anchorX} y1={m.anchorY} x2={m.x} y2={m.y} /> : null,
          )}
          {markers.map((m) => (m.kind === 'marker' && m.displaced ? <circle key={`${m.id}-a`} cx={m.anchorX} cy={m.anchorY} r={4} /> : null))}
        </svg>

        <ul className="markers" aria-label="Things you can tap in the canteen">
          {markers.map((m) => {
            if (m.kind === 'cluster') {
              const names = m.ids.map((id) => sceneObject(id as SceneObjectId).label);
              return (
                <li key={m.id} style={{ transform: `translate(${m.x}px, ${m.y}px)` }}>
                  <button
                    type="button"
                    className="marker cluster"
                    data-marker-cluster={m.ids.join(',')}
                    aria-label={`${m.ids.length} things here: ${names.join(', ')}. Open the list`}
                    onClick={() => onOpenList('cluster', m.ids as SceneObjectId[])}
                  >
                    <span aria-hidden="true">{m.ids.length}</span>
                  </button>
                </li>
              );
            }
            const o = sceneObject(m.id as SceneObjectId);
            const selected = selectedId === o.id;
            return (
              <li key={m.id} style={{ transform: `translate(${m.x}px, ${m.y}px)` }}>
                <button
                  type="button"
                  className="marker"
                  data-marker={o.id}
                  data-kind={o.kind}
                  aria-pressed={selected}
                  aria-label={o.label}
                  onClick={() => onSelect(o.id, 'marker')}
                >
                  <span className="marker-icon" aria-hidden="true">
                    {o.icon}
                  </span>
                  {selected && (
                    <span
                      className="marker-label"
                      aria-hidden="true"
                      // Keep the name tag clear of the tool buttons and the stage edges.
                      data-v={m.y > size.height - TOOLS_RESERVE_PX - 50 ? 'above' : 'below'}
                      data-h={m.x < 70 ? 'start' : m.x > size.width - 70 ? 'end' : 'center'}
                    >
                      {o.label}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="scene-tools">
        <button type="button" className="tool-btn" onClick={reset}>
          Reset view
        </button>
        <button type="button" className="tool-btn" onClick={() => onOpenList('user')}>
          Object list
        </button>
      </div>
    </div>
  );
}
