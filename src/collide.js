// Collision shapes shared by the stealth scenes.
//
// Every collider has an axis-aligned bounding box {min, max} (used for broadphase, line of sight
// and the bears' nav grid). It may also carry a tighter footprint:
//   obb: {cx, cz, hx, hz, a}  a box rotated by `a` around Y (three.js rotation.y convention)
//   cyl: {x, z, r}           an upright cylinder (bushes, tree trunks, round towers)
//   rock: {...}              the real surface of a boulder's mesh, see rockCollider below
// Optional flags: occlude (blocks sight/camera), dyn (moves; kept out of the static grid),
// surf (footstep surface name), tree (the goal tree).
import * as THREE from 'three';

export function obbCollider(cx, cz, w, d, a, y0, y1, extra = {}) {
  const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  return {
    min: new THREE.Vector3(cx - hw, y0, cz - hd), max: new THREE.Vector3(cx + hw, y1, cz + hd),
    obb: { cx, cz, hx: w / 2, hz: d / 2, a, ca: Math.cos(a), sa: Math.sin(a) }, ...extra,
  };
}
export function cylCollider(x, z, r, y0, y1, extra = {}) {
  return { min: new THREE.Vector3(x - r, y0, z - r), max: new THREE.Vector3(x + r, y1, z + r), cyl: { x, z, r }, ...extra };
}

// ------------------------------------------------------------------ boulders
// A boulder is stored as the triangles of its mesh (for the exact height of its top anywhere) plus its
// outline at a stack of heights: outline[k * RA + j] is how far the rock reaches in direction j at
// height y0 + k * STEP or above. Fergs is stopped by the outline at the height he can't step over, so
// he touches the stone he sees, walks up its gentle side and can stand on top.
const RA = 48, STEP = 0.1;
export function rockCollider(mesh, extra = {}) {
  mesh.updateMatrixWorld(true);
  const src = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry;
  const p = src.attributes.position, v = new THREE.Vector3();
  const min = new THREE.Vector3(1e9, 1e9, 1e9), max = new THREE.Vector3(-1e9, -1e9, -1e9);
  const T = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld);
    v.toArray(T, i * 3); min.min(v); max.max(v);
  }
  // triangles bucketed on a small grid
  const n = 14, sx = n / (max.x - min.x), sz = n / (max.z - min.z), cells = Array.from({ length: n * n }, () => []);
  const at = (q, lo, s) => Math.min(n - 1, Math.max(0, Math.floor((q - lo) * s)));
  for (let i = 0; i < T.length; i += 9) {
    const x0 = Math.min(T[i], T[i + 3], T[i + 6]), x1 = Math.max(T[i], T[i + 3], T[i + 6]);
    const z0 = Math.min(T[i + 2], T[i + 5], T[i + 8]), z1 = Math.max(T[i + 2], T[i + 5], T[i + 8]);
    for (let a = at(x0, min.x, sx); a <= at(x1, min.x, sx); a++) for (let b = at(z0, min.z, sz); b <= at(z1, min.z, sz); b++) cells[b * n + a].push(i);
  }
  const R = { T, cells, n, sx, sz, x: mesh.position.x, z: mesh.position.z, y0: 0, levels: 0, outline: null };
  const c = { min, max, rock: R, ...extra };
  // march outwards from the middle, noting the furthest point that is still at least as high as each level
  const reach = Math.max(max.x - R.x, R.x - min.x, max.z - R.z, R.z - min.z) * 1.42, N = 48;
  const hs = new Float32Array(N + 1);
  R.y0 = max.y - Math.ceil((max.y - min.y) / STEP) * STEP;
  R.levels = Math.ceil((max.y - min.y) / STEP);
  R.outline = new Float32Array(R.levels * RA);
  for (let j = 0; j < RA; j++) {
    const a = (j / RA) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    const h = (r) => rockTop(c, R.x + ca * r, R.z + sa * r);
    for (let i = 0; i <= N; i++) hs[i] = h((i / N) * reach);
    let i = N;
    for (let k = 0; k < R.levels; k++) {
      const y = R.y0 + k * STEP;
      i = N; while (i >= 0 && hs[i] < y) i--;
      if (i < 0) break;
      let lo = (i / N) * reach, hi = ((i + 1) / N) * reach;
      for (let q = 0; q < 6; q++) { const m = (lo + hi) / 2; if (h(m) >= y) lo = m; else hi = m; }
      R.outline[k * RA + j] = lo;
    }
  }
  return c;
}
// Height of the rock's top surface above (x, z), or -Infinity beside it.
export function rockTop(c, x, z) {
  if (x < c.min.x || x > c.max.x || z < c.min.z || z > c.max.z) return -Infinity;
  const { T, cells, n, sx, sz } = c.rock;
  let y = -Infinity;
  for (const i of cells[Math.min(n - 1, Math.floor((z - c.min.z) * sz)) * n + Math.min(n - 1, Math.floor((x - c.min.x) * sx))]) {
    const ax = T[i], az = T[i + 2], bx = T[i + 3] - ax, bz = T[i + 5] - az, cx = T[i + 6] - ax, cz = T[i + 8] - az;
    const det = bx * cz - cx * bz;
    if (Math.abs(det) < 1e-10) continue;
    const px = x - ax, pz = z - az, u = (px * cz - cx * pz) / det, w = (bx * pz - px * bz) / det;
    if (u < -1e-5 || w < -1e-5 || u + w > 1.00001) continue;
    y = Math.max(y, T[i + 1] + u * (T[i + 4] - T[i + 1]) + w * (T[i + 7] - T[i + 1]));
  }
  return y;
}
// Highest point of a collider under a foot of radius r that is no higher than `limit` (-Infinity if none).
export function topUnder(c, x, z, r, limit) {
  if (!c.rock) return c.max.y <= limit && touches(c, x, z, r) ? c.max.y : -Infinity;
  let y = -Infinity;
  for (let i = -1; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2, d = i < 0 ? 0 : r;
    const h = rockTop(c, x + Math.cos(a) * d, z + Math.sin(a) * d);
    if (h <= limit && h > y) y = h;
  }
  return y;
}
// The rock's outline at height y in direction j
function outlineAt(R, y, j) {
  const k = Math.min(R.levels - 1, Math.max(0, (y - R.y0) / STEP)), a = Math.floor(k), b = Math.min(R.levels - 1, a + 1), O = R.outline;
  return O[a * RA + j] + (O[b * RA + j] - O[a * RA + j]) * (k - a);
}
// Closest point of the outline at height y to (x, z); returns false if there's no rock at that height
function closestRock(c, x, z, y) {
  const R = c.rock, dx = x - R.x, dz = z - R.z;
  if (y > c.max.y) { out.inside = false; out.x = out.z = 1e9; return out; }
  const t = ((Math.atan2(dz, dx) / (Math.PI * 2)) * RA + RA) % RA, j0 = Math.floor(t) % RA;
  let best = 1e18, inside = false, qx = 0, qz = 0;
  // the outline is a closed polygon round the middle: check the edges on the near half
  for (let q = -RA / 4; q <= RA / 4; q++) {
    const j = (j0 + q + RA) % RA, i = (j + 1) % RA;
    const ra = outlineAt(R, y, j), rb = outlineAt(R, y, i);
    const ax = COS[j] * ra, az = SIN[j] * ra, ex = COS[i] * rb - ax, ez = SIN[i] * rb - az;
    if (q === 0) inside = ex * (dz - az) - ez * (dx - ax) > 0 && ra + rb > 0;
    const L = ex * ex + ez * ez, s = L > 0 ? THREE.MathUtils.clamp(((dx - ax) * ex + (dz - az) * ez) / L, 0, 1) : 0;
    const cx = ax + ex * s, cz = az + ez * s, d = (dx - cx) ** 2 + (dz - cz) ** 2;
    if (d < best) { best = d; qx = cx; qz = cz; }
  }
  out.inside = inside; out.x = R.x + qx; out.z = R.z + qz;
  return out;
}
const COS = Array.from({ length: RA }, (_, j) => Math.cos((j / RA) * Math.PI * 2)), SIN = Array.from({ length: RA }, (_, j) => Math.sin((j / RA) * Math.PI * 2));

const out = { x: 0, z: 0, inside: false };
// Closest point of the collider's footprint to (x, z). Sets out.inside if (x,z) is within it.
// (for a rock: of its outline at height y, by default its widest)
export function closest(c, x, z, y = -Infinity) {
  if (c.rock) {
    closestRock(c, x, z, y);
    if (out.inside) { out.x = x; out.z = z; }
    return out;
  }
  if (c.cyl) {
    const dx = x - c.cyl.x, dz = z - c.cyl.z, d = Math.hypot(dx, dz);
    out.inside = d < c.cyl.r;
    if (out.inside) { out.x = x; out.z = z; } else { out.x = c.cyl.x + (dx / d) * c.cyl.r; out.z = c.cyl.z + (dz / d) * c.cyl.r; }
    return out;
  }
  if (c.obb) {
    const o = c.obb, dx = x - o.cx, dz = z - o.cz;
    const lx = dx * o.ca - dz * o.sa, lz = dx * o.sa + dz * o.ca;
    const qx = THREE.MathUtils.clamp(lx, -o.hx, o.hx), qz = THREE.MathUtils.clamp(lz, -o.hz, o.hz);
    out.inside = qx === lx && qz === lz;
    out.x = o.cx + qx * o.ca + qz * o.sa;
    out.z = o.cz - qx * o.sa + qz * o.ca;
    return out;
  }
  const qx = THREE.MathUtils.clamp(x, c.min.x, c.max.x), qz = THREE.MathUtils.clamp(z, c.min.z, c.max.z);
  out.inside = qx === x && qz === z;
  out.x = qx; out.z = qz;
  return out;
}

// Does a circle (x, z, r) touch the footprint?
export function touches(c, x, z, r) {
  if (x + r < c.min.x || x - r > c.max.x || z + r < c.min.z || z - r > c.max.z) return false;
  const p = closest(c, x, z);
  if (p.inside) return true;
  const dx = x - p.x, dz = z - p.z;
  return dx * dx + dz * dz <= r * r;
}

// Push the circle at pos out of the footprint (of a rock: its outline at height y). Returns true if it moved.
export function pushOut(c, pos, r, y) {
  if (pos.x + r < c.min.x || pos.x - r > c.max.x || pos.z + r < c.min.z || pos.z - r > c.max.z) return false;
  const p = c.rock ? closestRock(c, pos.x, pos.z, y) : closest(c, pos.x, pos.z);
  if (!p.inside) {
    const dx = pos.x - p.x, dz = pos.z - p.z, d2 = dx * dx + dz * dz;
    if (d2 >= r * r - 1e-7) return false;
    const d = Math.sqrt(d2) || 1e-6;
    pos.x = p.x + (dx / d) * r; pos.z = p.z + (dz / d) * r;
    return true;
  }
  // centre inside the shape: leave by the shortest way out
  if (c.rock) {
    let dx = p.x - pos.x, dz = p.z - pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-6) { dx = p.x - c.rock.x; dz = p.z - c.rock.z; }
    const l = Math.hypot(dx, dz) || 1;
    pos.x = p.x + (dx / l) * r; pos.z = p.z + (dz / l) * r;
    return true;
  }
  if (c.cyl) {
    let dx = pos.x - c.cyl.x, dz = pos.z - c.cyl.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-6) { dx = 1; dz = 0; } else { dx /= d; dz /= d; }
    pos.x = c.cyl.x + dx * (c.cyl.r + r); pos.z = c.cyl.z + dz * (c.cyl.r + r);
    return true;
  }
  if (c.obb) {
    const o = c.obb, dx = pos.x - o.cx, dz = pos.z - o.cz;
    let lx = dx * o.ca - dz * o.sa, lz = dx * o.sa + dz * o.ca;
    const px = o.hx - Math.abs(lx), pz = o.hz - Math.abs(lz);
    if (px < pz) lx = Math.sign(lx || 1) * (o.hx + r); else lz = Math.sign(lz || 1) * (o.hz + r);
    pos.x = o.cx + lx * o.ca + lz * o.sa; pos.z = o.cz - lx * o.sa + lz * o.ca;
    return true;
  }
  const pens = [[pos.x - c.min.x + r, -1, 'x'], [c.max.x - pos.x + r, 1, 'x'], [pos.z - c.min.z + r, -1, 'z'], [c.max.z - pos.z + r, 1, 'z']];
  pens.sort((a, b) => a[0] - b[0]);
  pos[pens[0][2]] += pens[0][0] * pens[0][1];
  return true;
}

// Ray against an AABB {min,max}: entry distance or null.
export function rayBox(o, d, maxT, b) {
  let tmin = 0, tmax = maxT;
  for (const ax of ['x', 'y', 'z']) {
    if (Math.abs(d[ax]) < 1e-8) {
      if (o[ax] < b.min[ax] || o[ax] > b.max[ax]) return null;
    } else {
      let t1 = (b.min[ax] - o[ax]) / d[ax], t2 = (b.max[ax] - o[ax]) / d[ax];
      if (t1 > t2) [t1, t2] = [t2, t1];
      tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
      if (tmin > tmax) return null;
    }
  }
  return tmin;
}
const lo = new THREE.Vector3(), ld = new THREE.Vector3(), lb = { min: new THREE.Vector3(), max: new THREE.Vector3() };
// Ray against any collider (rotated boxes are tested exactly, cylinders as their box, rocks by marching over their surface).
export function rayCollider(o, d, maxT, c) {
  if (c.rock) {
    const t0 = rayBox(o, d, maxT, c);
    if (t0 === null) return null;
    for (let t = t0; t <= maxT; t += 0.12) {
      const x = o.x + d.x * t, z = o.z + d.z * t;
      if (x < c.min.x - 0.2 || x > c.max.x + 0.2 || z < c.min.z - 0.2 || z > c.max.z + 0.2) break;
      if (rockTop(c, x, z) > o.y + d.y * t) return t;
    }
    return null;
  }
  if (!c.obb) return rayBox(o, d, maxT, c);
  if (rayBox(o, d, maxT, c) === null) return null;
  const b = c.obb, dx = o.x - b.cx, dz = o.z - b.cz;
  lo.set(dx * b.ca - dz * b.sa, o.y, dx * b.sa + dz * b.ca);
  ld.set(d.x * b.ca - d.z * b.sa, d.y, d.x * b.sa + d.z * b.ca);
  lb.min.set(-b.hx, c.min.y, -b.hz); lb.max.set(b.hx, c.max.y, b.hz);
  return rayBox(lo, ld, maxT, lb);
}

// Uniform grid over the colliders' footprints, so per-frame queries only look at nearby shapes.
export class ColliderGrid {
  constructor(colliders, cell = 6) {
    this.cell = cell;
    this.map = new Map();
    this.stamp = 0;
    for (const c of colliders) this.insert(c);
  }
  key(i, j) { return i * 73856093 ^ j * 19349663; }
  insert(c) {
    c._q = 0;
    const s = this.cell;
    const i0 = Math.floor(c.min.x / s), i1 = Math.floor(c.max.x / s), j0 = Math.floor(c.min.z / s), j1 = Math.floor(c.max.z / s);
    if ((i1 - i0 + 1) * (j1 - j0 + 1) > 4000) { (this.big ||= []).push(c); return; }
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this.key(i, j);
      let a = this.map.get(k);
      if (!a) this.map.set(k, a = []);
      a.push(c);
    }
  }
  // colliders whose cells overlap the rectangle
  query(minX, minZ, maxX, maxZ, res = []) {
    res.length = 0;
    const st = ++this.stamp, s = this.cell;
    const i0 = Math.floor(minX / s), i1 = Math.floor(maxX / s), j0 = Math.floor(minZ / s), j1 = Math.floor(maxZ / s);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const a = this.map.get(this.key(i, j));
      if (!a) continue;
      for (const c of a) if (c._q !== st) { c._q = st; res.push(c); }
    }
    if (this.big) for (const c of this.big) res.push(c);
    return res;
  }
}
