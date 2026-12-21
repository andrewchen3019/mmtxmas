// Collision shapes shared by the stealth scenes.
//
// Every collider has an axis-aligned bounding box {min, max} (used for broadphase, line of sight
// and the bears' nav grid). It may also carry a tighter footprint:
//   obb: {cx, cz, hx, hz, a}  a box rotated by `a` around Y (three.js rotation.y convention)
//   cyl: {x, z, r}           an upright cylinder (rocks, bushes, tree trunks, round towers)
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

const out = { x: 0, z: 0, inside: false };
// Closest point of the collider's footprint to (x, z). Sets out.inside if (x,z) is within it.
export function closest(c, x, z) {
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

// Push the circle at pos out of the footprint. Returns true if it moved.
export function pushOut(c, pos, r) {
  if (pos.x + r < c.min.x || pos.x - r > c.max.x || pos.z + r < c.min.z || pos.z - r > c.max.z) return false;
  const p = closest(c, pos.x, pos.z);
  if (!p.inside) {
    const dx = pos.x - p.x, dz = pos.z - p.z, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) return false;
    const d = Math.sqrt(d2) || 1e-6;
    pos.x = p.x + (dx / d) * r; pos.z = p.z + (dz / d) * r;
    return true;
  }
  // centre inside the shape: leave by the shortest way out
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
// Ray against any collider (rotated boxes are tested exactly, cylinders as their box).
export function rayCollider(o, d, maxT, c) {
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
