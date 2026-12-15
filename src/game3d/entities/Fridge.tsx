/** W04 drinks fridge with bottled water. */
import { useMemo } from 'react';
import { BoxGeometry, CylinderGeometry, PlaneGeometry } from 'three';
import { AssetSlot } from './AssetSlot';
import { Instanced, type InstanceSpec } from './Instanced';
import { M } from './materials';

const box = new BoxGeometry(1, 1, 1);
const bottleGeo = new CylinderGeometry(0.045, 0.05, 0.26, 8);
const capGeo = new CylinderGeometry(0.022, 0.022, 0.04, 6);
const glassGeo = new PlaneGeometry(0.86, 1.7);
const X = 3.9;
const Z = -2.6;

export function Fridge() {
  const bottles = useMemo<InstanceSpec[]>(() => [0.55, 1.05, 1.55].flatMap((y) => [-0.27, -0.09, 0.09, 0.27].map((dx) => ({ p: [X + dx, y, Z + 0.15] as const }))), []);
  const caps = useMemo<InstanceSpec[]>(() => bottles.map((b) => ({ p: [b.p[0], b.p[1] + 0.15, b.p[2]] as const })), [bottles]);
  return (
    <AssetSlot id="water-fridge">
      <group name="fridge">
        <mesh geometry={box} material={M.fridgeBody} position={[X, 1.0, Z - 0.05]} scale={[1.0, 2.0, 0.7]} />
        <Instanced geometry={box} material={M.steel} items={[0.38, 0.88, 1.38].map((y) => ({ p: [X, y, Z + 0.15] as const, s: [0.86, 0.02, 0.4] as const }))} />
        <Instanced geometry={bottleGeo} material={M.bottle} items={bottles} />
        <Instanced geometry={capGeo} material={M.bottleCap} items={caps} />
        <mesh geometry={glassGeo} material={M.fridgeGlass} position={[X, 1.0, Z + 0.31]} />
      </group>
    </AssetSlot>
  );
}
