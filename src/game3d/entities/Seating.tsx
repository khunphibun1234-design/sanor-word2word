/** Tables and benches (instanced) and the W10 budget card on a table. */
import { BoxGeometry, CylinderGeometry } from 'three';
import { AssetSlot } from './AssetSlot';
import { Instanced, type InstanceSpec } from './Instanced';
import { M } from './materials';

const box = new BoxGeometry(1, 1, 1);
const legGeo = new CylinderGeometry(0.06, 0.1, 1, 8);

export const TABLES: readonly [number, number][] = [
  [-1.8, 1.6],
  [2.2, 1.6],
  [-1.8, 3.8],
  [2.2, 3.8],
];

const tops: InstanceSpec[] = TABLES.map(([x, z]) => ({ p: [x, 0.76, z], s: [1.7, 0.05, 0.8] }));
const legs: InstanceSpec[] = TABLES.map(([x, z]) => ({ p: [x, 0.37, z], s: [1, 0.74, 1] }));
const benches: InstanceSpec[] = TABLES.flatMap(([x, z]) => [-0.62, 0.62].map((dz) => ({ p: [x, 0.44, z + dz] as const, s: [1.7, 0.05, 0.28] as const })));
const benchLegs: InstanceSpec[] = TABLES.flatMap(([x, z]) => [-0.62, 0.62].flatMap((dz) => [-0.7, 0.7].map((dx) => ({ p: [x + dx, 0.21, z + dz] as const, s: [0.05, 0.42, 0.22] as const }))));

export function Seating() {
  return (
    <group name="seating">
      <Instanced geometry={box} material={M.tableTop} items={tops} />
      <Instanced geometry={legGeo} material={M.tableLeg} items={legs} />
      <Instanced geometry={box} material={M.bench} items={benches} />
      <Instanced geometry={box} material={M.tableLeg} items={benchLegs} />
      <AssetSlot id="budget-card">
        <mesh geometry={box} material={M.card} position={[-1.3, 0.795, 1.75]} rotation={[0, 0.35, 0]} scale={[0.3, 0.012, 0.19]} />
      </AssetSlot>
    </group>
  );
}
