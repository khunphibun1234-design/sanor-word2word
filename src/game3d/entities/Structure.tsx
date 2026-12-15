/** Open-air Thai school canteen shell: floor, back wall, awning, pillars, greenery. */
import { useMemo } from 'react';
import { BoxGeometry, CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, PlaneGeometry } from 'three';
import { Instanced, type InstanceSpec } from './Instanced';
import { M } from './materials';

const box = new BoxGeometry(1, 1, 1);
const pillarGeo = new CylinderGeometry(0.16, 0.16, 1, 10);
const trunkGeo = new CylinderGeometry(0.12, 0.18, 1, 6);
const canopyGeo = new IcosahedronGeometry(1, 0);
const bushGeo = new ConeGeometry(0.6, 0.9, 7);
const ground = new PlaneGeometry(70, 70);
const floor = new PlaneGeometry(11, 10.4);
const shadowGeo = new CircleGeometry(1, 20);

const PILLARS: InstanceSpec[] = [-4.9, 4.9].flatMap((x) => [-3.3, 0.6, 4.5].map((z) => ({ p: [x, 1.9, z] as const, s: [1, 3.8, 1] as const })));
const TREE_POS: [number, number, number][] = [
  [-8, 0, -6], [-6.5, 0, -8], [-2, 0, -8.5], [2.5, 0, -8], [7, 0, -7], [8.5, 0, -3],
  [-8.5, 0, 1.5], [8.8, 0, 2.5], [-8, 0, 6.5], [8, 0, 7.5],
];

export function Structure() {
  const trunks = useMemo<InstanceSpec[]>(() => TREE_POS.map(([x, , z]) => ({ p: [x, 0.9, z], s: [1, 1.8, 1] })), []);
  const canopies = useMemo<InstanceSpec[]>(
    () => TREE_POS.map(([x, , z], i) => ({ p: [x, 2.6 + (i % 3) * 0.25, z], s: [1.4 + (i % 2) * 0.3, 1.25, 1.4 + (i % 2) * 0.3], r: [0, i, 0] })),
    [],
  );
  const bushes = useMemo<InstanceSpec[]>(() => [-4, -2.6, 2.6, 4].map((x) => ({ p: [x, 0.45, -4.1] as const })), []);
  return (
    <group name="structure">
      <mesh geometry={ground} material={M.grass} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} />
      <mesh geometry={floor} material={M.floor} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0.6]} />
      {/* Back wall: tiled lower band, painted upper wall */}
      <mesh geometry={box} material={M.wallTile} position={[0, 0.65, -3.75]} scale={[10, 1.3, 0.2]} />
      <mesh geometry={box} material={M.wallUpper} position={[0, 2.55, -3.75]} scale={[10, 2.5, 0.2]} />
      {/* Awning over the serving area, high enough to keep the menu board in view */}
      <mesh geometry={box} material={M.roof} position={[0, 4.05, -2.45]} rotation={[-0.12, 0, 0]} scale={[10.6, 0.12, 2.9]} />
      {/* Side beams only: cross beams over the seating would block the guided camera's view. */}
      <Instanced geometry={box} material={M.beam} items={[-4.9, 4.9].map((x) => ({ p: [x, 3.85, 0.6] as const, s: [0.16, 0.16, 7.8] as const }))} />
      <Instanced geometry={pillarGeo} material={M.pillar} items={PILLARS} />
      <Instanced geometry={trunkGeo} material={M.trunk} items={trunks} />
      <Instanced geometry={canopyGeo} material={M.leaf} items={canopies} />
      <Instanced geometry={bushGeo} material={M.leafLight} items={bushes} />
    </group>
  );
}

/** Cheap blob shadows instead of real-time shadow maps (spec §7.2). */
export function BlobShadows({ spots }: { spots: readonly InstanceSpec[] }) {
  return <Instanced geometry={shadowGeo} material={M.shadow} items={spots} />;
}
