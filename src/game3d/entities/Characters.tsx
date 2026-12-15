/** Vendor NPC and two student characters (stylised, built from primitives). */
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, SphereGeometry, type Material } from 'three';
import { AssetSlot } from './AssetSlot';
import { M } from './materials';

const torsoGeo = new CapsuleGeometry(0.22, 0.45, 4, 10);
const headGeo = new SphereGeometry(0.17, 14, 10);
const hairGeo = new SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 1.9);
const legGeo = new CylinderGeometry(0.075, 0.07, 0.75, 8);
const box = new BoxGeometry(1, 1, 1);
const capGeo = new CylinderGeometry(0.16, 0.18, 0.1, 14);

function Person({ shirt, lower, skin, height = 1, apron = false, cap = false, ...props }: { shirt: Material; lower: Material; skin: Material; height?: number; apron?: boolean; cap?: boolean; position: [number, number, number]; rotation?: [number, number, number] }) {
  return (
    <group {...props} scale={[height, height, height]}>
      <mesh geometry={legGeo} material={lower} position={[-0.09, 0.38, 0]} />
      <mesh geometry={legGeo} material={lower} position={[0.09, 0.38, 0]} />
      <mesh geometry={torsoGeo} material={shirt} position={[0, 1.05, 0]} />
      {apron && <mesh geometry={box} material={M.apron} position={[0, 0.95, 0.2]} scale={[0.36, 0.55, 0.03]} />}
      <mesh geometry={headGeo} material={skin} position={[0, 1.62, 0]} />
      {cap ? <mesh geometry={capGeo} material={M.apron} position={[0, 1.76, 0]} /> : <mesh geometry={hairGeo} material={M.hair} position={[0, 1.64, -0.01]} />}
    </group>
  );
}

export function Characters() {
  return (
    <group name="characters">
      <AssetSlot id="vendor">
        <Person shirt={M.vendorShirt} lower={M.navy} skin={M.skin} apron cap position={[0, 0, -2.85]} />
      </AssetSlot>
      {/* Two students in Thai school uniform (white shirt, navy shorts/skirt): the two role characters. */}
      <Person shirt={M.shirtWhite} lower={M.navy} skin={M.skinLight} height={0.92} position={[-1.05, 0, -0.75]} rotation={[0, Math.PI + 0.25, 0]} />
      <Person shirt={M.shirtWhite} lower={M.navy} skin={M.skin} height={0.95} position={[1.15, 0, -0.65]} rotation={[0, Math.PI - 0.3, 0]} />
    </group>
  );
}
