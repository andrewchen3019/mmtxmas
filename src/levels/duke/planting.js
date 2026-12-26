// What grows in front of the dormitories, after photographs of Kilgo and Few: beds of bark mulch along the walls with
// clipped hedges, round evergreens, golden cypress and tufts of lilyturf by the doors; small trees and magnolias in
// the courtyards, with white garden chairs under them. Drawn as instances of a few plants, in blocks.
import * as THREE from 'three';
import { makeShrub } from '../../flora.js';
import { surface } from '../../materials.js';
import { mat } from '../../models.js';
import campusData from './campus.json';
import { inBuilding, paved, nearDoor } from './campus.js';
import { Batch } from './gothic.js';
import { outline } from './craven.js';

const isDorm = (n) => /^res\d|^Keohane/.test(n);
export function dormPlanting(B, { oak, magnolia }) {
  let seed = 4711; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const T = new Batch(), plants = new Map(), G = (x, z) => B.groundAt(x, z), mulch = surface('bark', { color: '#6a4a36', scale: 1.4, snow: 0.3 });
  const put = (kind, x, z, sx, sy, sz, turn) => { const k = kind + ',' + Math.floor(x / 60) + ',' + Math.floor(z / 60); if (!plants.has(k)) plants.set(k, []); plants.get(k).push([x, G(x, z) - 0.03, z, sx, sy, sz, turn]); };
  const clear = (x, z, r) => !paved(x, z) && [[r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => !paved(x + a, z + b));
  const rings = [...campusData.buildings.filter((b) => isDorm(b.name)).flatMap((b) => [b.pts, ...b.holes]), ...outline], walls = [];
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az); if (L < 0.5) continue;
    let nx = -(bz - az) / L, nz = (bx - ax) / L; if (inBuilding((ax + bx) / 2 + nx * 0.5, (az + bz) / 2 + nz * 0.5)) { nx = -nx; nz = -nz; }
    walls.push([ax, az, bx, bz]); if (L < 3.2) continue;
    const rx = (bx - ax) / L, rz = (bz - az) / L, at = (u, d) => [ax + rx * u + nx * d, az + rz * u + nz * d], turn = Math.atan2(-rz, rx);
    if (inBuilding(...at(L / 2, 1.2), 0.3)) continue;
    // stretches of the wall with room for a bed: no door, no walk, no other wall
    const open = (u) => { const [x, z] = at(u, 1.0); return !nearDoor(...at(u, 0), 2.7) && clear(x, z, 0.75) && !paved(...at(u, 1.75)) && !inBuilding(x, z, 0.75) && Math.abs(G(...at(u, 1.7)) - G(...at(u, 0.4))) < 0.1; };
    let from = null; for (let u = 0.6; u <= L; u += 0.3) {
      const ok = u < L - 0.55 && open(u); if (ok && from === null) from = u; if (ok || from === null) continue;
      const a = from, b = u - 0.3; from = null; if (b - a < 1.5) continue;
      const y = G(...at((a + b) / 2, 1)) + 0.035, V = (p, d, h) => { const [x, z] = at(p, d); return [x, h, z]; }, s = 0.6, uv = (p) => [[p[0][0] * s, p[0][2] * s], [p[1][0] * s, p[1][2] * s], [p[2][0] * s, p[2][2] * s], [p[3][0] * s, p[3][2] * s]];
      const quad = [V(a - 0.2, 0.1, y), V(b + 0.2, 0.1, y), V(b, 1.75, y), V(a, 1.75, y)]; { const e = new THREE.Vector3(quad[1][0] - quad[0][0], 0, quad[1][2] - quad[0][2]).cross(new THREE.Vector3(quad[2][0] - quad[1][0], 0, quad[2][2] - quad[1][2])); if (e.y < 0) quad.reverse(); } T.poly(mulch, quad, uv(quad));
      const style = Math.floor(rnd() * 3); // a clipped hedge; round evergreens; or a mixed bed
      for (let p = a + 0.45; p < b - 0.2;) {
        const w = style === 0 ? 0.8 : 1.15 + rnd() * 0.5, d = 0.85 + (style ? rnd() * 0.25 : 0), [x, z] = at(p, d), end = p < a + 1 || p > b - 1.1;
        if (style === 0) put('hedge', x, z, 0.62, 0.5, 0.5, turn);
        else if (style === 1) { const r = 0.5 + rnd() * 0.22; put('box', x, z, r, r * 0.95, r, rnd() * 6); }
        else { const q = rnd(), r = 0.42 + rnd() * 0.25; if (end || q < 0.25) put('tuft', x, z, 1, 1, 1, rnd() * 6); else if (q < 0.45) put('gold', x, z, r * 0.9, r, r * 0.9, rnd() * 6); else put('box', x, z, r, r * 1.1, r, rnd() * 6); }
        if (style === 2 || end) { const [e, f] = at(p + 0.3, 1.5); put('tuft', e, f, 0.7, 0.7, 0.7, rnd() * 6); }
        p += w;
      }
      const c = at((a + b) / 2, 0.8); if (style < 2) B.oblock(c[0], c[1], b - a - 0.5, 0.7, turn, y - 0.1, y + 0.6, false, 'snow');
    }
  }
  // trees, chairs and lamps in the open ground close to the dormitories
  const far = (x, z) => { let d = 99; for (const [ax, az, bx, bz] of walls) { const L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2)); d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az))); } return d; };
  const trees = [], seats = [], quads = [[-300, 112, -120, 160], [-300, 163, -245, 250], [-203, 222, -46, 312], [-256, 330, -84, 420]]; let n = 0;
  for (const [x0, z0, x1, z1] of quads) for (let i = 0; i < 260; i++) {
    const x = x0 + rnd() * (x1 - x0), z = z0 + rnd() * (z1 - z0), d = far(x, z); if (d < 4.6 || d > 17 || inBuilding(x, z, 3.6) || !clear(x, z, 1.4) || nearDoor(x, z, 6)) continue;
    if (trees.length < 34 && trees.every(([a, b]) => Math.hypot(a - x, b - z) > 11)) { trees.push([x, z]); if (n++ % 4 === 1 && d > 5.2) magnolia(x, z, 5 + rnd() * 1.8); else oak(x, z, 6.5 + rnd() * 3); }
    else if (seats.length < 12 && d > 5 && trees.every(([a, b]) => Math.hypot(a - x, b - z) > 2.6) && seats.every(([a, b]) => Math.hypot(a - x, b - z) > 22)) { seats.push([x, z]); const t = rnd() * 6, w = seats.length % 3 === 0 ? '#1f4f9a' : '#eceae2'; for (const [e, k] of [[-0.75, 0.35], [0.75, -0.35]]) chair(B, x + Math.cos(t) * e, z - Math.sin(t) * e, t + k, w); }
  }
  T.emit(B);
  // the plants themselves
  const kinds = { hedge: [makeShrub(1, { variant: 0, snow: false, tint: '#cfe0c0', core: 1.12 })], box: [makeShrub(1, { variant: 1, snow: false })], gold: [makeShrub(1, { variant: 2, snow: false, tint: '#ffe9a0', wood: '#4a4418' })], tuft: [tuft()] };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [k, list] of plants) for (const part of kinds[k.split(',')[0]][0].children) {
    part.updateMatrix(); const I = new THREE.InstancedMesh(part.geometry, part.material, list.length);
    list.forEach(([x, y, z, a, b, c, t], i) => I.setMatrixAt(i, M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(up, t), new THREE.Vector3(a, b, c)).multiply(part.matrix)));
    I.computeBoundingSphere(); I.castShadow = false; I.receiveShadow = true; B.scene.add(I); (B.prebuilt = B.prebuilt || []).push(I);
  }
  return { trees, seats, plants };
}
// lilyturf: a fountain of narrow leaves
function tuft() {
  const p = [], n = []; for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.2 + (i % 5) * 0.045, h = 0.36 - (i % 4) * 0.04, c = Math.cos(a), s = Math.sin(a), w = 0.018, A = [-s * w, 0, c * w], m = [c * r * 0.55, h, s * r * 0.55], e = [c * r * 1.25, h * 0.55, s * r * 1.25];
    for (const t of [[A, [s * w, 0, -c * w], m], [[m[0] - s * w, m[1], m[2] + c * w], [m[0] + s * w, m[1], m[2] - c * w], e]]) { for (const v of t) { p.push(...v); n.push(c * 0.4, 0.9, s * 0.4); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  const G = new THREE.Group(); G.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: '#4f7a3a', roughness: 0.8, side: THREE.DoubleSide }))); return G;
}
// a slatted garden chair with a sloping back, as they stand about the courtyards
function chair(B, x, z, turn, color) {
  const m = mat(color, { roughness: 0.6 }), g = new THREE.Group(), y = B.groundAt(x, z);
  const part = (w, h, d, px, py, pz, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); };
  for (let i = 0; i < 5; i++) { part(0.1, 0.9 - Math.abs(i - 2) * 0.07, 0.025, (i - 2) * 0.115, 0.68, -0.33, -0.36); part(0.56, 0.025, 0.09, 0, 0.36 - i * 0.02 + 0.04, 0.3 - (4 - i) * 0.11, 0.15); }
  for (const s of [-1, 1]) { part(0.13, 0.03, 0.78, s * 0.36, 0.58, 0.02); part(0.05, 0.58, 0.1, s * 0.34, 0.29, 0.34); part(0.05, 0.1, 0.95, s * 0.29, 0.24, -0.05, 0.2); }
  g.position.set(x, y, z); g.rotation.y = turn; B.scene.add(g); B.cyl(x, z, 0.4, y, y + 0.6, false, 'wood');
}
