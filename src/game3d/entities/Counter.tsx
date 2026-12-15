/** Serving counter and every word object on or around it. */
import { useMemo } from 'react';
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, MeshBasicMaterial, PlaneGeometry, SphereGeometry, TorusGeometry } from 'three';
import { AssetSlot } from './AssetSlot';
import { Instanced, type InstanceSpec } from './Instanced';
import { M, makeMenuBoardTexture } from './materials';

const box = new BoxGeometry(1, 1, 1);
const bowlGeo = new SphereGeometry(0.2, 18, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
const brothGeo = new CylinderGeometry(0.19, 0.19, 0.01, 18);
const noodleGeo = new TorusGeometry(0.1, 0.018, 6, 16);
const pieceGeo = new SphereGeometry(0.075, 8, 6);
const chilliGeo = new CapsuleGeometry(0.05, 0.16, 4, 8);
const postGeo = new CylinderGeometry(0.012, 0.012, 1, 6);
const coinGeo = new CylinderGeometry(0.035, 0.035, 0.012, 12);
const dishGeo = new CylinderGeometry(0.16, 0.12, 0.04, 16);
const boardGeo = new PlaneGeometry(3.6, 1.4);

const TOP_Y = 0.98; // counter top height

export function Counter() {
  const boardMat = useMemo(() => new MeshBasicMaterial({ map: makeMenuBoardTexture() }), []);
  const chickenPieces = useMemo<InstanceSpec[]>(
    () => Array.from({ length: 9 }, (_, i) => ({ p: [0.55 + ((i % 3) - 1) * 0.22, TOP_Y + 0.08, -2.05 + (Math.floor(i / 3) - 1) * 0.12] as const, s: [1.2, 0.8, 1] as const, r: [0, i, 0] as const })),
    [],
  );
  const coins = useMemo<InstanceSpec[]>(() => [[-0.05, 0], [0.04, 0.03], [0.0, -0.05], [0.06, -0.04]].map(([dx, dz], i) => ({ p: [2.7 + dx!, TOP_Y + 0.05 + i * 0.004, -1.75 + dz!] as const })), []);
  const tickets = useMemo<InstanceSpec[]>(() => [0, 1, 2].map((i) => ({ p: [-2.7, TOP_Y + 0.08 + i * 0.05, -1.75] as const, r: [-Math.PI / 2, 0, i * 0.5] as const, s: [0.16, 0.22, 1] as const })), []);

  return (
    <group name="counter">
      {/* Counter body */}
      <mesh geometry={box} material={M.counterFront} position={[0, 0.47, -2.0]} scale={[6.6, 0.94, 0.8]} />
      <mesh geometry={box} material={M.counterTrim} position={[0, 0.2, -1.595]} scale={[6.6, 0.08, 0.02]} />
      <mesh geometry={box} material={M.steel} position={[0, TOP_Y - 0.02, -2.0]} scale={[6.8, 0.04, 0.9]} />

      {/* W01 menu board */}
      <AssetSlot id="menu-board">
        <mesh geometry={box} material={M.beam} position={[0, 2.6, -3.66]} scale={[3.8, 1.6, 0.06]} />
        <mesh geometry={boardGeo} material={boardMat} position={[0, 2.6, -3.62]} />
      </AssetSlot>

      {/* Steel trays */}
      <Instanced geometry={box} material={M.steelDark} items={[-1.65, -0.55, 0.55, 1.65].map((x) => ({ p: [x, TOP_Y + 0.03, -2.05] as const, s: [0.95, 0.06, 0.55] as const }))} />

      {/* W02 rice */}
      <AssetSlot id="rice-tray">
        <mesh geometry={box} material={M.rice} position={[-1.65, TOP_Y + 0.08, -2.05]} scale={[0.85, 0.08, 0.46]} />
      </AssetSlot>

      {/* W03 noodle soup bowl */}
      <AssetSlot id="noodle-bowl">
        <group position={[-0.55, TOP_Y + 0.26, -2.05]}>
          <mesh geometry={bowlGeo} material={M.bowl} />
          <mesh geometry={brothGeo} material={M.broth} position={[0, -0.03, 0]} />
          <mesh geometry={noodleGeo} material={M.noodle} position={[0, -0.02, 0]} rotation={[Math.PI / 2, 0, 0]} />
        </group>
      </AssetSlot>

      {/* W05 chicken */}
      <AssetSlot id="chicken-tray">
        <Instanced geometry={pieceGeo} material={M.chicken} items={chickenPieces} />
      </AssetSlot>

      {/* Curry tray + W06 chilli sign */}
      <mesh geometry={box} material={M.curry} position={[1.65, TOP_Y + 0.08, -2.05]} scale={[0.85, 0.07, 0.46]} />
      <AssetSlot id="chilli-sign">
        <group position={[1.75, TOP_Y, -1.78]}>
          <mesh geometry={postGeo} material={M.steelDark} position={[0, 0.17, 0]} scale={[1, 0.34, 1]} />
          <mesh geometry={box} material={M.paper} position={[0, 0.4, 0]} scale={[0.34, 0.24, 0.02]} />
          <mesh geometry={chilliGeo} material={M.chilli} position={[0, 0.4, 0.02]} rotation={[0, 0, 1.2]} />
        </group>
      </AssetSlot>

      {/* W07 order tickets on a spike */}
      <AssetSlot id="order-ticket">
        <mesh geometry={postGeo} material={M.steelDark} position={[-2.7, TOP_Y + 0.12, -1.75]} scale={[1, 0.24, 1]} />
        <Instanced geometry={box} material={M.paper} items={tickets.map((t) => ({ ...t, s: [0.16, 0.22, 0.004] as const }))} />
      </AssetSlot>

      {/* W08 price label on the counter front */}
      <AssetSlot id="price-label">
        <mesh geometry={box} material={M.priceTag} position={[0.55, 0.72, -1.585]} scale={[0.42, 0.2, 0.02]} />
      </AssetSlot>

      {/* Cash box + W09 change tray */}
      <mesh geometry={box} material={M.cashBox} position={[2.3, TOP_Y + 0.1, -1.95]} scale={[0.4, 0.2, 0.3]} />
      <AssetSlot id="change-tray">
        <mesh geometry={dishGeo} material={M.steel} position={[2.7, TOP_Y + 0.02, -1.75]} />
        <Instanced geometry={coinGeo} material={M.coinGold} items={coins} />
      </AssetSlot>
    </group>
  );
}
