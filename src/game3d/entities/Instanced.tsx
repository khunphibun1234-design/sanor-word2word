import { useLayoutEffect, useRef } from 'react';
import { Euler, Matrix4, Quaternion, Vector3, type BufferGeometry, type InstancedMesh, type Material } from 'three';

export interface InstanceSpec {
  p: readonly [number, number, number];
  r?: readonly [number, number, number];
  s?: readonly [number, number, number];
}

/** One draw call for many copies of the same mesh (tables, benches, trees, coins…). */
export function Instanced({ geometry, material, items }: { geometry: BufferGeometry; material: Material; items: readonly InstanceSpec[] }) {
  const ref = useRef<InstancedMesh>(null);
  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new Matrix4();
    const q = new Quaternion();
    items.forEach((it, i) => {
      q.setFromEuler(new Euler(...(it.r ?? [0, 0, 0])));
      m.compose(new Vector3(...it.p), q, new Vector3(...(it.s ?? [1, 1, 1])));
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items]);
  return <instancedMesh ref={ref} args={[geometry, material, items.length]} />;
}
