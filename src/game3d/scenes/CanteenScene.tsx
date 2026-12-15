/**
 * Everything inside the <Canvas>: lights, canteen entities, the camera rig
 * and the marker projector. Rendering is on demand: a frame is drawn only
 * when the camera moves or the canvas resizes (spec §7.2: limit work,
 * pause when backgrounded).
 */
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { Color, Fog, Vector3 } from 'three';
import { SCENE_OBJECTS } from '../assets/manifest';
import { cameraPosition, ORBIT_TARGET, type OrbitState } from '../camera/guidedOrbit';
import { Characters } from '../entities/Characters';
import { Counter } from '../entities/Counter';
import { Fridge } from '../entities/Fridge';
import { Seating, TABLES } from '../entities/Seating';
import { BlobShadows, Structure } from '../entities/Structure';
import type { MarkerInput } from '../interactions/markerLayout';

export interface SceneStats {
  drawCalls: number;
  triangles: number;
  frames: number;
  geometries: number;
  textures: number;
}

const SKY = new Color('#cfe7df');

function CameraRig({ orbit }: { orbit: OrbitState }) {
  const camera = useThree((s) => s.camera);
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    const [x, y, z] = cameraPosition(orbit);
    camera.position.set(x, y, z);
    camera.lookAt(...ORBIT_TARGET);
    camera.updateMatrixWorld();
    invalidate();
  }, [orbit, camera, invalidate]);
  return null;
}

/** Projects each manifest anchor to stage-area pixels after the camera moves. */
function MarkerProjector({ onProject }: { onProject(points: MarkerInput[]): void }) {
  const last = useRef('');
  const v = useMemo(() => new Vector3(), []);
  useFrame(({ camera, size }) => {
    const points: MarkerInput[] = SCENE_OBJECTS.map((o) => {
      v.set(...o.anchor).project(camera);
      return {
        id: o.id,
        x: ((v.x + 1) / 2) * size.width,
        y: ((1 - v.y) / 2) * size.height,
        priority: o.priority,
        visible: v.z > -1 && v.z < 1,
      };
    });
    const key = points.map((p) => `${p.x.toFixed(0)},${p.y.toFixed(0)},${p.visible ? 1 : 0}`).join('|');
    if (key !== last.current) {
      last.current = key;
      onProject(points);
    }
  });
  return null;
}

function Stats({ onStats }: { onStats(s: SceneStats): void }) {
  const frames = useRef(0);
  useFrame(({ gl }) => {
    frames.current += 1;
    // useFrame runs before the render in the same tick; read gl.info once the frame is drawn.
    setTimeout(() =>
      onStats({
        drawCalls: gl.info.render.calls,
        triangles: gl.info.render.triangles,
        frames: frames.current,
        geometries: gl.info.memory.geometries,
        textures: gl.info.memory.textures,
      }),
    );
  });
  return null;
}

const SHADOW_SPOTS = [
  { p: [0, 0.005, -2.85] as const, s: [0.45, 0.45, 1] as const, r: [-Math.PI / 2, 0, 0] as const },
  { p: [-1.05, 0.005, -0.75] as const, s: [0.4, 0.4, 1] as const, r: [-Math.PI / 2, 0, 0] as const },
  { p: [1.15, 0.005, -0.65] as const, s: [0.4, 0.4, 1] as const, r: [-Math.PI / 2, 0, 0] as const },
  ...TABLES.map(([x, z]) => ({ p: [x, 0.004, z] as const, s: [1.2, 0.75, 1] as const, r: [-Math.PI / 2, 0, 0] as const })),
];

export function CanteenScene({ orbit, onProject, onStats }: { orbit: OrbitState; onProject(points: MarkerInput[]): void; onStats(s: SceneStats): void }) {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    scene.background = SKY;
    scene.fog = new Fog(SKY, 18, 42);
  }, [scene]);
  return (
    <>
      <hemisphereLight args={['#fff8e8', '#7a9a6a', 1.9]} />
      <directionalLight color="#fff0d2" intensity={1.6} position={[5, 9, 6]} />
      <Structure />
      <BlobShadows spots={SHADOW_SPOTS} />
      <Counter />
      <Fridge />
      <Seating />
      <Characters />
      <CameraRig orbit={orbit} />
      <MarkerProjector onProject={onProject} />
      <Stats onStats={onStats} />
    </>
  );
}
