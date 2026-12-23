// Ploughed snowbanks: long lumpy ridges of real, finely modelled snow that open up where somebody wades through.
import * as THREE from 'three';
import { surface } from './materials.js';
import { fbm, noise2 } from './noise.js';

const S = THREE.MathUtils.smoothstep;

// `runs`: [{x0, z0, x1, z1, w, h}, ...] along one axis, w half as wide and h about as high (m).
// Returns depth(x, z), how much snow lies there.
export function snowbanks(B, runs, y = 0) {
  for (const r of runs) { r.along = Math.abs(r.x1 - r.x0) > Math.abs(r.z1 - r.z0); r.L = r.along ? r.x1 - r.x0 : r.z1 - r.z0; }
  const of = (r, x, z) => {
    const t = r.along ? x - r.x0 : z - r.z0, u = r.along ? z - r.z0 : x - r.x0;
    if (t < 0 || t > r.L || Math.abs(u) > r.w * 1.5) return 0;
    // the plough leaves heaps and hollows, a wavering edge, and thrown clods on top
    const big = fbm(x * 0.42, z * 0.42, 3, 11), w = r.w * (0.92 + 0.35 * noise2(x * 0.9, z * 0.9, 5)), v = (u + r.w * 0.22 * noise2(x * 0.5, z * 0.5, 23)) / w;
    if (Math.abs(v) >= 1) return 0;
    const ridge = Math.pow(1 - v * v, 1.25), ends = S(t, 0, 0.9) * S(r.L - t, 0, 0.9);
    const clods = Math.max(0, noise2(x * 5.5, z * 5.5, 31)) * 0.1 + noise2(x * 12, z * 12, 37) * 0.022;
    return Math.max(0, r.h * ridge * ends * (0.95 + 0.75 * big) + clods * Math.min(1, ridge * 1.6) * ends);
  };
  const depth = (x, z) => { let d = 0; for (const r of runs) d = Math.max(d, of(r, x, z)); return d; };
  const m = surface('snow', { sparkle: 1.2, drift: true });
  const STEP = 0.07, PIECE = 14;
  for (const r of runs) for (let s = 0; s < r.L; s += PIECE) {
    const len = Math.min(PIECE, r.L - s), nt = Math.max(1, Math.round(len / STEP)), W = r.w * 1.5, nu = Math.ceil((2 * W) / STEP);
    const pos = [], nrm = [], idx = [], id = new Map(), H = (i, j) => of(r, ...at(i, j));
    const at = (i, j) => { const t = s + (len * i) / nt, u = -W + (2 * W * j) / nu; return r.along ? [r.x0 + t, r.z0 + u] : [r.x0 + u, r.z0 + t]; };
    const hs = new Float32Array((nt + 1) * (nu + 1));
    for (let i = 0; i <= nt; i++) for (let j = 0; j <= nu; j++) hs[i * (nu + 1) + j] = H(i, j);
    const vert = (i, j) => {
      const k = i * (nu + 1) + j;
      if (!id.has(k)) {
        const [x, z] = at(i, j), e = 0.05, n = new THREE.Vector3(of(r, x - e, z) - of(r, x + e, z), 2 * e, of(r, x, z - e) - of(r, x, z + e)).normalize();
        id.set(k, pos.length / 3); pos.push(x, y + hs[k] - 0.012, z); nrm.push(n.x, n.y, n.z);
      }
      return id.get(k);
    };
    for (let i = 0; i < nt; i++) for (let j = 0; j < nu; j++) {
      const k = i * (nu + 1) + j;
      if (!(hs[k] || hs[k + 1] || hs[k + nu + 1] || hs[k + nu + 2])) continue;
      const a = vert(i, j), b = vert(i, j + 1), c = vert(i + 1, j), d = vert(i + 1, j + 1);
      if (r.along) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, b, c, d);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
    const o = new THREE.Mesh(g, m); o.receiveShadow = true;
    B.scene.add(o); (B.prebuilt = B.prebuilt || []).push(o); // in pieces, so those out of sight cost nothing
  }
  return depth;
}
