// Bake static meshes into one mesh per material to cut draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Merges every mesh under `root` except those inside `skip` subtrees. Returns the number merged.
export function mergeStatic(root, skip = []) {
  root.updateMatrixWorld(true);
  const skipSet = new Set(skip);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const groups = new Map();
  const victims = [];
  const visit = (o) => {
    if (skipSet.has(o) || o.isLight || o.isSprite || o.isPoints) return;
    if (o.isMesh && !o.material.transparent && !Array.isArray(o.material) && o.children.length === 0) {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
      const key = o.material.uuid + (o.castShadow ? 's' : '') + (o.receiveShadow ? 'r' : '');
      if (!groups.has(key)) groups.set(key, { material: o.material, cast: o.castShadow, receive: o.receiveShadow, geos: [] });
      groups.get(key).geos.push(g);
      victims.push(o);
      return;
    }
    for (const c of o.children.slice()) visit(c);
  };
  for (const c of root.children.slice()) visit(c);
  for (const v of victims) v.parent.remove(v);
  for (const { material, cast, receive, geos } of groups.values()) {
    if (!geos.every((g) => g.attributes.uv)) geos.forEach((g) => g.attributes.uv && g.deleteAttribute('uv'));
    if (!geos.every((g) => g.attributes.normal)) geos.forEach((g) => g.attributes.normal && g.deleteAttribute('normal'));
    if (!geos.every((g) => g.attributes.color)) geos.forEach((g) => g.attributes.color && g.deleteAttribute('color'));
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue;
    const m = new THREE.Mesh(merged, material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    root.add(m);
  }
  return victims.length;
}
