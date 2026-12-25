// Geometry kit for Pika's Castle: wall faces with real window openings, sash windows, crow-stepped gables,
// slated roofs built course by course, corner towers and their mouldings.
//
// Everything is placed with coordinates read straight off the 2007 measured survey of Balintore Castle
// (the 2007 measured survey, each sheet scaled to 2000 px wide):
//   X(px), Z(px)  principal floor plan, sheet 07.002.1   (x runs north -> south, z runs east -> west)
//   Y(px)         west elevation, sheet 07.006.1          (y = 0 is the gravel in front of the door)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { surface } from '../../materials.js';
import { obbCollider, cylCollider } from '../../collide.js';
import { litGlass, nightGlass } from './art.js';

export const S = 0.0423; // metres per survey pixel (the 15 ft principal storey measures 108 px)
export const X = (p) => (p - 1050) * S;
export const Z = (p) => (p - 610) * S;
export const Y = (p) => (918 - p) * S;

// storey levels, metres above the forecourt
export const EH = 0.5;          // entrance hall
export const PF = 2.1;          // principal floor
export const F1 = 6.7;          // principal bedroom floor
export const EAVES = Y(627);
export const RIDGE = Y(524);
export const LOW = -1.55;       // ground on the south and east sides

const V2 = (x, y) => new THREE.Vector2(x, y);
let seed = 7;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const double = (m) => { m.shadowSide = THREE.DoubleSide; return m; };
// dressed stone wins where it lies flush with the rubble of a wall
const flush = (m) => Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
export const MAT = {
  stone: () => double(surface('balintore', { snow: 0.62, sparkle: 0.3 })),
  dress: () => flush(double(surface('sandstone', { snow: 0.8, sparkle: 0.3 }))),
  dressDark: () => flush(double(surface('sandstone', { color: '#c9bfb2', snow: 0.8, sparkle: 0.3, scale: 1.2 }))),
  slate: () => double(surface('slate', { color: '#cdd6de', snow: 0.8, sparkle: 0.5, scale: 1.9 })),
  cone: () => double(surface('slate', { color: '#cdd6de', snow: 1.0, sparkle: 0.5, scale: 1.3 })),
  lead: () => double(surface('metal', { color: '#747c84', metalness: 0.45, roughness: 0.8, snow: 0.8, sparkle: 0.3 })),
  pot: () => surface('sandstone', { color: '#d89a70', scale: 0.7, snow: 0.8 }),
  sash: () => surface('plaster', { color: '#e9e6de', scale: 0.7 }),
};

// ---------------------------------------------------------------- shapes of openings (window and door heads)
// `h` is the full height to the crown. Returns points counter-clockwise from the bottom left corner.
export function headPts(u, y, w, h, arch = 'flat', inset = 0) {
  const a = u - w / 2 + inset, b = u + w / 2 - inset, y0 = y + inset, hw = (b - a) / 2, pts = [V2(a, y0), V2(b, y0)];
  const rise = arch === 'seg' ? w * 0.16 : arch === 'round' ? w / 2 - inset : arch === 'tudor' ? w * 0.2 : 0, ys = y + h - inset - rise;
  if (!rise) return [...pts, V2(b, ys), V2(a, ys)];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const t = i / n, c = 1 - 2 * t; // from the right springing (c = 1) to the left (c = -1)
    const e = arch === 'tudor' ? Math.pow(Math.max(0, 1 - Math.pow(Math.abs(c), 1.7)), 0.8) * 0.8 + (1 - Math.abs(c)) * 0.2 : Math.sqrt(Math.max(0, 1 - c * c));
    pts.push(V2(u + hw * (arch === 'tudor' ? c : Math.cos(t * Math.PI)), ys + rise * (arch === 'tudor' ? e : Math.sin(t * Math.PI))));
  }
  return pts;
}

// ---------------------------------------------------------------- a vertical face with local coordinates
// u runs left to right seen from the front, y up, w outwards
export class Face {
  constructor(K, x0, z0, x1, z1) {
    const L = Math.hypot(x1 - x0, z1 - z0), rx = (x1 - x0) / L, rz = (z1 - z0) / L;
    Object.assign(this, { K, x0, z0, rx, rz, L, nx: -rz, nz: rx, holes: [] });
    this.m = new THREE.Matrix4().makeBasis(new THREE.Vector3(rx, 0, rz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-rz, 0, rx)).setPosition(x0, 0, z0);
  }
  // distance along the face of a plan coordinate (survey px, along whichever axis the face runs)
  u(px) { return Math.abs(this.rx) > Math.abs(this.rz) ? (X(px) - this.x0) / this.rx : (Z(px) - this.z0) / this.rz; }
  pt(u, w = 0) { return [this.x0 + this.rx * u + this.nx * w, this.z0 + this.rz * u + this.nz * w]; }
  add(geo, mat) { return this.K.add(geo, mat, this.m); }
  box(mat, u0, u1, y0, y1, w0, w1) {
    const g = new THREE.BoxGeometry(Math.abs(u1 - u0), Math.abs(y1 - y0), Math.abs(w1 - w0));
    g.translate((u0 + u1) / 2, (y0 + y1) / 2, (w0 + w1) / 2);
    this.add(g, mat);
  }
  // flat outline pushed out from w0 to w1; `holes` are lists of points
  slab(mat, pts, w0, w1, holes = [], bevel = 0) {
    const s = new THREE.Shape(pts); for (const h of holes) s.holes.push(new THREE.Path(h));
    const g = new THREE.ExtrudeGeometry(s, { depth: w1 - w0 - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2, curveSegments: 10 });
    g.translate(0, 0, w0 + bevel);
    this.add(g, mat);
  }
  // a moulding with a chamfered underside running along the face
  mould(mat, u0, u1, y, h, w, w0 = 0) {
    const pr = [V2(w0, y - h * 0.5), V2(w0 + w * 0.45, y - h * 0.3), V2(w0 + w, y), V2(w0 + w, y + h * 0.28), V2(w0, y + h * 0.5)];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pr), { depth: u1 - u0, bevelEnabled: false });
    // profile (w, y) swept along u: map (x, y, z) -> (u0 + (L - z), y, x), a proper rotation
    g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, u1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
    this.add(g, mat);
  }
  // the wall surface itself, with every opening registered on this face cut out of it
  wall(mat, pts, w = 0) {
    const s = new THREE.Shape(pts); for (const h of this.holes) s.holes.push(new THREE.Path(h));
    const g = new THREE.ShapeGeometry(s); g.translate(0, 0, w);
    this.add(g, mat);
    return this;
  }
  rect(mat, u0, y0, u1, y1, w = 0) { return this.wall(mat, [V2(u0, y0), V2(u1, y0), V2(u1, y1), V2(u0, y1)], w); }
  // the sides of an opening, running from w0 back to w1, optionally splayed wider towards the back
  reveal(mat, pts, w0, w1, splay = 0) {
    const c = pts.reduce((a, p) => a + p.x, 0) / pts.length, pos = [], uv = [];
    const back = (p) => p.x + Math.sign(p.x - c) * splay;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      const A = [p.x, p.y, w0], B = [q.x, q.y, w0], C = [back(q), q.y, w1], D = [back(p), p.y, w1];
      pos.push(...A, ...B, ...C, ...A, ...C, ...D); // seen from inside the opening
      for (let k = 0; k < 6; k++) uv.push(0, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals(); this.add(g, mat);
  }
  glass(mat, pts, w, flip = false) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(pts)), p = g.attributes.position, uv = g.attributes.uv;
    g.computeBoundingBox(); const b = g.boundingBox;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - b.min.x) / (b.max.x - b.min.x), (p.getY(i) - b.min.y) / (b.max.y - b.min.y));
    if (flip) g.rotateY(Math.PI).translate(b.min.x + b.max.x, 0, 0);
    g.translate(0, 0, w); this.add(g, mat);
  }
  // timber sash frame in the plane w (front) with its depth going back
  sash(u, y, w, h, arch, at, { mat = MAT.sash(), cols = 2, rows = 2, meet = true, t = 0.075 } = {}) {
    const o = headPts(u, y, w, h, arch), i = headPts(u, y, w, h, arch, t);
    this.slab(mat, o, at - 0.09, at, [i]);
    const crown = (x) => { const k = Math.abs(x - u) / (w / 2); return arch === 'flat' ? y + h : y + h - (arch === 'round' ? w / 2 * (1 - Math.sqrt(Math.max(0, 1 - k * k))) : w * 0.19 * k * k); };
    for (let c = 1; c < cols; c++) { const x = u - w / 2 + w * c / cols; this.box(mat, x - 0.016, x + 0.016, y + t, crown(x) - 0.03, at - 0.07, at - 0.03); }
    if (meet) this.box(mat, u - w / 2 + 0.03, u + w / 2 - 0.03, y + h * 0.5 - 0.035, y + h * 0.5 + 0.035, at - 0.08, at + 0.012);
    for (let r = 1; r < rows; r++) if (!(meet && r * 2 === rows)) this.box(mat, u - w / 2 + 0.03, u + w / 2 - 0.03, y + h * r / rows - 0.016, y + h * r / rows + 0.016, at - 0.07, at - 0.03);
  }
  // dressed margins round an opening: long and short rybats, lintel or voussoirs, weathered sill
  rybats(u, y, w, h, arch = 'flat', { sill = true, big = 1 } = {}) {
    const D = MAT.dress(), rise = arch === 'seg' ? w * 0.16 : arch === 'round' ? w / 2 : arch === 'tudor' ? w * 0.2 : 0, top = y + h - rise, n = Math.max(2, Math.round((top - y) / 0.3)), s = (top - y) / n;
    for (const sd of [-1, 1]) for (let i = 0; i < n; i++) {
      const len = (i % 2 ? 0.2 : 0.36) * big, a = u + sd * (w / 2), b = u + sd * (w / 2 + len);
      this.box(D, Math.min(a, b), Math.max(a, b), y + i * s + 0.007, y + (i + 1) * s - 0.007, -0.03, 0.026);
    }
    if (rise) {
      const inner = headPts(u, y, w, h, arch).slice(2), outer = headPts(u, y - 0.0, w + 0.56 * big, h + 0.28 * big, arch).slice(2), k = 7;
      for (let i = 0; i < k; i++) { // voussoirs
        const a = Math.round(i * 14 / k), b = Math.round((i + 1) * 14 / k), g = 0.06;
        const m = (p, q, t) => V2(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t), I = inner.slice(a, b + 1), O = outer.slice(a, b + 1);
        this.slab(D, [m(I[0], I[I.length - 1], g / 2), ...O.map((p, j) => (j === 0 ? m(O[0], O[O.length - 1], g / 2) : j === O.length - 1 ? m(O[O.length - 1], O[0], g / 2) : p)), m(I[I.length - 1], I[0], g / 2), ...I.slice(1, -1).reverse()], -0.03, i === 3 ? 0.05 : 0.026);
      }
    } else this.box(D, u - w / 2 - 0.3 * big, u + w / 2 + 0.3 * big, y + h + 0.007, y + h + 0.32 * big, -0.03, 0.03);
    if (sill) this.slab(D, [V2(u - w / 2 - 0.12, y - 0.17), V2(u + w / 2 + 0.12, y - 0.17), V2(u + w / 2 + 0.12, y), V2(u - w / 2 - 0.12, y)], -0.2, 0.09, [], 0.015);
  }
  // a complete sash window: opening, margins, reveal, timber and glass
  window(u, y, w, h, { arch = 'flat', lit = rnd() < 0.5, cols = 2, rows = 2, margins = true, depth = 0.24, sill = true, big = 1, meet = true } = {}) {
    const p = headPts(u, y, w, h, arch);
    this.holes.push(p);
    this.reveal(MAT.dress(), p, 0, -depth);
    if (margins) this.rybats(u, y, w, h, arch, { sill, big });
    this.sash(u, y, w, h, arch, -depth + 0.08, { cols, rows, meet });
    this.glass(litGlass(lit ? 1 + Math.floor(rnd() * 5) : 0), p, -depth + 0.02);
    this.K.windows.push([this, u, y, w, h]);
  }
  // narrow slit lights
  slit(u, y, w, h, arch = 'flat', lit = false) { this.window(u, y, w, h, { arch, lit, cols: 1, rows: 2, big: 0.62, meet: h > 0.9, depth: 0.2 }); }
  // corner stones up one end of the wall
  quoins(u, y0, y1, side) {
    const n = Math.max(1, Math.round((y1 - y0) / 0.32)), s = (y1 - y0) / n;
    for (let i = 0; i < n; i++) { const len = i % 2 ? 0.26 : 0.46; this.box(MAT.dress(), side > 0 ? u : u - len, side > 0 ? u + len : u, y0 + i * s + 0.007, y0 + (i + 1) * s - 0.007, -0.05, 0.026); }
  }
}

// rooms are batched in groups, so what the camera can't see is skipped without costing too many draw calls
const ZONE = { hall: 'north', passage: 'north', stair: 'north', corridor: 'east', library: 'east', pantry: 'east', dining: 'east', drawing: 'south', round: 'south', bedroom: 'upper', bathroom: 'upper', blueroom: 'upper' };
export class Kit {
  constructor(B, ox, oy, oz) {
    Object.assign(this, { B, ox, oy, oz, groups: new Map(), windows: [], inside: [], tag: 'outside', cast: true });
    this.I = new THREE.Matrix4();
  }
  face(xa, za, xb, zb) { return new Face(this, X(xa), Z(za), X(xb), Z(zb)); }   // corners in survey px
  faceM(x0, z0, x1, z1) { return new Face(this, x0, z0, x1, z1); }              // corners in metres
  // add geometry (castle-local metres) to the batch
  add(geo, mat, m4) {
    let g = geo.index ? geo.toNonIndexed() : geo;
    if (m4) g.applyMatrix4(m4);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    const zone = ZONE[this.tag] || this.tag, key = zone + mat.uuid + this.cast;
    let e = this.groups.get(key);
    if (!e) this.groups.set(key, e = { mat, zone, cast: this.cast, geos: [] });
    e.geos.push(g);
  }
  at(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) { this.add(geo, mat, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); }
  box(mat, x0, y0, z0, x1, y1, z1) { this.at(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
  poly(mat, pts) { // flat convex polygon, counter-clockwise from the front
    const pos = []; for (let i = 1; i < pts.length - 1; i++) pos.push(...pts[0], ...pts[i], ...pts[i + 1]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); this.add(g, mat);
  }
  flush() {
    for (const { mat, zone, cast, geos } of this.groups.values()) {
      const g = mergeGeometries(geos, false); geos.forEach((q) => q.dispose());
      const m = new THREE.Mesh(g, mat);
      m.position.set(this.ox, this.oy, this.oz); m.castShadow = cast && !mat.transparent; m.receiveShadow = true;
      this.B.scene.add(m); (this.B.prebuilt ||= []).push(m); if (zone !== 'outside') this.inside.push(m);
    }
    this.groups.clear();
  }

  // ------------------------------------------------------------ collision (plan rectangles in survey px)
  solid(xa, za, xb, zb, y0, y1, occlude = true, surf) { this.solidM(X(xa), Z(za), X(xb), Z(zb), y0, y1, occlude, surf); }
  solidM(xa, za, xb, zb, y0, y1, occlude = true, surf) {
    this.B.block(this.ox + Math.min(xa, xb), this.oy + y0, this.oz + Math.min(za, zb), this.ox + Math.max(xa, xb), this.oy + y1, this.oz + Math.max(za, zb), occlude, surf);
  }
  floor(xa, za, xb, zb, y, surf = 'wood', thick = 0.35) { this.solid(xa, za, xb, zb, y - thick, y, false, surf); }
  obb(x, z, w, d, a, y0, y1, occlude = true, surf) { this.B.colliders.push(obbCollider(this.ox + x, this.oz + z, w, d, a, this.oy + y0, this.oy + y1, { occlude, surf })); }
  cyl(x, z, r, y0, y1, occlude = true, surf) { this.B.colliders.push(cylCollider(this.ox + x, this.oz + z, r, this.oy + y0, this.oy + y1, { occlude, surf })); }
  // a wall with door gaps [from, to, head height]; the longer side of the rectangle is its length
  barrier(xa, za, xb, zb, y0, y1, gaps = []) {
    const alongX = Math.abs(xb - xa) > Math.abs(zb - za);
    let s = alongX ? xa : za; const e = alongX ? xb : zb;
    const seg = (a, b, p, q) => { if (b > a) alongX ? this.solid(a, za, b, zb, p, q) : this.solid(xa, a, xb, b, p, q); };
    for (const [a, b, top] of [...gaps].sort((p, q) => p[0] - q[0])) { seg(s, a, y0, y1); seg(a, b, top, y1); s = b; }
    seg(s, e, y0, y1);
  }
  light(x, y, z, color, i, d) { const l = new THREE.PointLight(color, i, d, 1.5); l.position.set(this.ox + x, this.oy + y, this.oz + z); this.B.scene.add(l); return l; }

  // ------------------------------------------------------------ roofs
  // One slated slope between an eaves line a->b and a ridge line d->c, laid in overlapping courses.
  slope(mat, a, b, c, d) {
    const A = new THREE.Vector3(...a), Bb = new THREE.Vector3(...b), C = new THREE.Vector3(...c), D = new THREE.Vector3(...d);
    let n = Bb.clone().sub(A).cross(D.clone().sub(A)).normalize();
    if (n.lengthSq() < 0.5) n = Bb.clone().sub(A).cross(C.clone().sub(A)).normalize();
    const flip = n.y < 0; if (flip) n.negate();
    const len = Math.max(A.distanceTo(D), Bb.distanceTo(C)), N = Math.max(3, Math.round(len / 0.32)), P = [];
    const L = (p, q, t, lift) => p.clone().lerp(q, t).addScaledVector(n, lift);
    const quad = (p, q, r, s) => { const f = flip ? [p, s, r, p, r, q] : [p, q, r, p, r, s]; for (const v of f) P.push(v.x, v.y, v.z); };
    for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, p = L(A, D, t0, 0.045), q = L(Bb, C, t0, 0.045), r = L(Bb, C, t1, 0.012), s = L(A, D, t1, 0.012);
      quad(p, q, r, s); quad(L(A, D, t0, 0), L(Bb, C, t0, 0), q, p);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); this.add(g, mat);
  }
  // Roof with its ridge along one axis. axis 'x': ridge from r0 to r1 at z = c, eaves from e0 to e1 (hipped where they differ).
  roof(axis, e0, r0, r1, e1, c, half0, half1, y0, y1) {
    const P = (a, b, y) => (axis === 'x' ? [a, y, b] : [b, y, a]), M = MAT.slate();
    this.slope(M, P(e0, c + half1, y0), P(e1, c + half1, y0), P(r1, c, y1), P(r0, c, y1));
    this.slope(M, P(e0, c - half0, y0), P(e1, c - half0, y0), P(r1, c, y1), P(r0, c, y1));
    if (r0 > e0 + 0.05) this.slope(M, P(e0, c - half0, y0), P(e0, c + half1, y0), P(r0, c, y1), P(r0, c, y1));
    if (e1 > r1 + 0.05) this.slope(M, P(e1, c - half0, y0), P(e1, c + half1, y0), P(r1, c, y1), P(r1, c, y1));
    const lead = MAT.lead(), rod = (a, b) => { const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(0.075, 0.075, p.distanceTo(q), 8); g.rotateX(Math.PI / 2); this.add(g, lead, new THREE.Matrix4().lookAt(q, p, new THREE.Vector3(0, 1, 0)).setPosition(p.clone().add(q).multiplyScalar(0.5))); };
    rod(P(r0, c, y1 + 0.03), P(r1, c, y1 + 0.03));
    if (r0 > e0 + 0.05) for (const h of [-half0, half1]) rod(P(e0, c + h, y0 + 0.03), P(r0, c, y1 + 0.03));
    if (e1 > r1 + 0.05) for (const h of [-half0, half1]) rod(P(e1, c + h, y0 + 0.03), P(r1, c, y1 + 0.03));
  }
  // crow-stepped gable on a face: outline points of the stepped triangle, plus the cap stones
  crow(F, u, y0, half, y1, steps, th = 0.55) {
    const cap = 0.42, pts = [], dh = (y1 - y0) / steps, dw = (half - cap / 2) / (steps - 1 || 1), D = MAT.dress(), at = (i) => half - dw * i;
    for (let i = 0; i < steps; i++) { pts.push(V2(u + at(i), y0 + dh * i), V2(u + at(i), y0 + dh * (i + 1))); }
    const left = pts.map((p) => V2(2 * u - p.x, p.y)).reverse();
    for (let i = 0; i < steps; i++) {
      const wd = i === steps - 1 ? at(i) * 2 : dw + 0.05, y = y0 + dh * (i + 1);
      for (const sd of i === steps - 1 ? [0] : [-1, 1]) {
        const c = sd ? u + sd * (at(i) - dw / 2) : u;
        F.box(D, c - wd / 2 - 0.03, c + wd / 2 + 0.03, y - 0.02, y + 0.07, -th - 0.03, 0.05); // cap stone
        if (sd) F.box(MAT.stone(), c - wd / 2, c + wd / 2, y0 - 0.1, y, -th, -0.02);
      }
    }
    F.box(MAT.stone(), u - at(steps - 1), u + at(steps - 1), y0, y1, -th, -0.02);
    return [...pts, ...left];
  }

  // ------------------------------------------------------------ round towers
  lathe(mat, prof, x, z, seg = 40) { this.at(new THREE.LatheGeometry(prof.map(([r, y]) => V2(Math.max(0, r), y)), seg), mat, x, 0, z); }
  drum(mat, x, z, r0, y0, r1, y1, seg = 44) { this.at(new THREE.CylinderGeometry(r1, r0, y1 - y0, seg, 1, true, ...(this.arc && y0 < EAVES - 1.6 ? this.arc.map((a) => a * Math.PI / 180) : [])), mat, x, (y0 + y1) / 2, z); }
  // one round moulding, sharp-edged (normals not smoothed over the profile)
  ring(mat, x, z, r, y, h, w) { this.drum(mat, x, z, r, y - h / 2, r + w, y - h * 0.05); this.drum(mat, x, z, r + w, y - h * 0.05, r + w, y + h * 0.25); this.drum(mat, x, z, r + w, y + h * 0.25, r, y + h / 2); }
  // candle-snuffer roof with bell-cast eaves, laid in slate courses, leafy lead finial and ball
  snuffer(x, z, r, y0, y1, ball = 0.2, vane = false) {
    const M = MAT.cone(), H = y1 - y0, N = Math.max(8, Math.round(H / 0.26)), R = (t) => r * ((1 - t) * 0.86 + Math.pow(1 - t, 6) * 0.14) + 0.03;
    for (let i = 0; i < N; i++) this.drum(M, x, z, R(i / N) + 0.022, y0 + H * i / N - 0.02, R((i + 1) / N) - 0.004, y0 + H * (i + 1) / N, 36);
    this.drum(MAT.lead(), x, z, r * 0.7, y0, 0.01, y1 - 0.15, 16);
    const L = MAT.lead(), k = ball / 0.2;
    this.lathe(L, [[0.16 * k, y1 - 0.35 * k], [0.1 * k, y1 - 0.05 * k], [0.05 * k, y1 + 0.12 * k], [0.09 * k, y1 + 0.18 * k], [0.05 * k, y1 + 0.26 * k], [0.05 * k, y1 + 0.34 * k]], x, z, 12);
    const by = y1 + 0.34 * k + ball;
    this.at(new THREE.SphereGeometry(ball, 18, 12), L, x, by, z);
    this.at(new THREE.CylinderGeometry(ball * 1.12, ball * 1.12, 0.035, 18), L, x, by, z);
    this.at(new THREE.CylinderGeometry(0.018, 0.028, 0.9 * (vane ? 2 : 1), 6), L, x, by + 0.45 * (vane ? 2 : 1), z);
    if (vane) {
      const vy = by + 1.55, a = 0.5;
      this.at(new THREE.BoxGeometry(1.5, 0.035, 0.03), L, x, vy, z, 0, a);
      this.at(new THREE.BoxGeometry(0.42, 0.24, 0.02), L, x + Math.cos(a) * 0.62, vy, z - Math.sin(a) * 0.62, 0, a);
      this.at(new THREE.ConeGeometry(0.1, 0.28, 4), L, x - Math.cos(a) * 0.75, vy, z + Math.sin(a) * 0.75, 0, a, Math.PI / 2);
      for (const q of [0, Math.PI / 2]) this.at(new THREE.BoxGeometry(1.3, 0.025, 0.025), L, x, by + 0.75, z, 0, q);
    }
  }
  // stepped rolls carrying a turret out from the wall
  corbel(x, z, r, y1, drop, rolls = 4) {
    const D = MAT.dress(), h = drop / rolls;
    for (let i = 0; i < rolls; i++) {
      const R = r * (1 - i * 0.82 / rolls), yt = y1 - i * h;
      this.lathe(D, [[R * (1 - 0.82 / rolls) - 0.02, yt - h], [R * 0.93, yt - h * 0.8], [R + 0.02, yt - h * 0.45], [R + 0.01, yt - h * 0.1], [R - 0.02, yt]], x, z, 32);
    }
  }
  // tower window: a dressed margin and recessed light set into the curve, facing angle a (0 = west, +90° = south)
  towerSlit(x, z, r, a, y, w, h, lit = false) {
    const nx = Math.sin(a), nz = Math.cos(a), F = this.faceM(x + nx * (r + 0.02) - nz * 0.6, z + nz * (r + 0.02) + nx * 0.6, x + nx * (r + 0.02) + nz * 0.6, z + nz * (r + 0.02) - nx * 0.6), u = 0.6;
    const D = MAT.dress(), b = 0.17;
    F.box(D, u - w / 2 - b, u - w / 2, y - b, y + h + b, -0.25, 0); F.box(D, u + w / 2, u + w / 2 + b, y - b, y + h + b, -0.25, 0);
    F.box(D, u - w / 2, u + w / 2, y + h, y + h + b, -0.25, 0.01); F.box(D, u - w / 2 - 0.04, u + w / 2 + 0.04, y - b, y, -0.25, 0.05);
    F.glass(litGlass(lit ? 6 : 0), headPts(u, y, w, h), 0.004 - 0.02);
    F.box(MAT.sash(), u - w / 2, u + w / 2, y + h / 2 - 0.02, y + h / 2 + 0.02, -0.04, 0.0);
  }
  // corner tower of the main block: battered foot, string courses, crenellated corbel band, snuffer roof
  tower(x, z, r, { base = LOW, eave, apex, band, spouts = [], strings = [], slits = [], batter = 0.12, ball = 0.22, arc = null }) {
    this.arc = arc; // a tower built into a corner leaves out the quarter that would stand inside the rooms
    const M = MAT.stone(), D = MAT.dress(), foot = base + 1.05;
    this.drum(D, x, z, r + batter + 0.1, base - 1.2, r + batter + 0.08, foot - 0.1); this.drum(D, x, z, r + batter + 0.08, foot - 0.1, r + batter, foot);
    this.drum(M, x, z, r + batter, foot, r, Math.min(PF, eave)); this.drum(M, x, z, r, PF, r, band ?? eave);
    if (band) {
      const r2 = r + 0.09; this.drum(M, x, z, r2, band, r2, eave);
      this.ring(D, x, z, r, band - 0.16, 0.24, 0.1);
      const n = 18; // the string course steps up and down round the tower like a tiny battlement
      for (let i = 0; i < n; i++) {
        const a = (i + 0.5) / n * Math.PI * 2, up = i % 3 === 0 ? 0.3 : i % 3 === 1 ? 0.16 : 0;
        this.at(new THREE.BoxGeometry(2 * Math.PI * (r + 0.13) / n + 0.03, 0.17, 0.2), D, x + Math.sin(a) * (r + 0.1), band + 0.06 + up, z + Math.cos(a) * (r + 0.1), 0, a);
      }
      for (const a of spouts) { // stone cannon water-spouts
        const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, a, 0, 'YXZ')).setPosition(x + Math.sin(a) * (r + 0.4), band - 0.02, z + Math.cos(a) * (r + 0.4));
        this.add(new THREE.LatheGeometry([V2(0.001, -0.5), V2(0.12, -0.5), V2(0.1, 0.1), V2(0.085, 0.45), V2(0.125, 0.47), V2(0.125, 0.55), V2(0.05, 0.55), V2(0.05, 0.4)], 14), D, m);
      }
    }
    for (const y of strings) this.ring(D, x, z, r, y, 0.24, 0.09);
    this.ring(D, x, z, r + 0.09, eave - 0.05, 0.42, 0.2);
    for (const [a, y, w, h, lit] of slits) this.towerSlit(x, z, y > (band ?? 1e9) ? r + 0.09 : r, a, y, w, h, lit);
    this.arc = null; this.snuffer(x, z, r + 0.36, eave + 0.05, apex, ball);
    this.cyl(x, z, r + 0.08, base - 1, eave);
  }
  // corner turret corbelled out from the wall
  bartizan(x, z, r, y0, eave, apex, { drop = 1.0, band, slits = [], ball = 0.15 } = {}) {
    const M = MAT.stone(), D = MAT.dress();
    this.corbel(x, z, r + 0.06, y0, drop); this.ring(D, x, z, r, y0 + 0.02, 0.18, 0.1);
    this.drum(M, x, z, r, y0, r, band ?? eave);
    let R = r;
    if (band) { // the tower's bartizans are carried out a second time on tiny brackets
      R = r + 0.13; this.drum(M, x, z, R, band, R, eave); this.ring(D, x, z, r, band - 0.08, 0.2, 0.13);
      for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; this.at(new THREE.BoxGeometry(0.14, 0.2, 0.17), D, x + Math.sin(a) * (r + 0.07), band - 0.24, z + Math.cos(a) * (r + 0.07), 0, a); }
    }
    this.ring(D, x, z, R, eave - 0.04, 0.3, 0.14);
    for (const [a, y, w, h, lit] of slits) this.towerSlit(x, z, y > (band ?? 1e9) ? R : r, a, y, w, h, lit);
    this.snuffer(x, z, R + 0.24, eave + 0.04, apex, ball);
  }
  // ashlar chimney stack with sunk channels between the flues, a moulded cope and clay pots
  chimney(x, z, w, d, y0, y1, flues = 3) {
    const M = MAT.stone(), D = MAT.dress(), hw = w / 2, hd = d / 2, alongX = w >= d;
    this.box(M, x - hw, y0, z - hd, x + hw, y1 - 0.35, z + hd);
    this.box(D, x - hw - 0.07, y0 + 0.0, z - hd - 0.07, x + hw + 0.07, y0 + 0.28, z + hd + 0.07);
    const dark = surface('sandstone', { color: '#57504a' });
    for (let i = 1; i < flues; i++) for (const s of [-1, 1]) {
      const t = -0.5 + i / flues;
      if (alongX) this.box(dark, x + t * w - 0.05, y0 + 0.5, z + s * hd - 0.008, x + t * w + 0.05, y1 - 0.65, z + s * hd + 0.008);
      else this.box(dark, x + s * hw - 0.008, y0 + 0.5, z + t * d - 0.05, x + s * hw + 0.008, y1 - 0.65, z + t * d + 0.05);
    }
    const g = new THREE.CylinderGeometry(Math.SQRT1_2 * 1.0, Math.SQRT1_2 * 1.12, 1, 4, 1); g.rotateY(Math.PI / 4);
    const cap = (y, h, k) => { const q = g.clone(); q.scale(w + k, h, d + k); this.at(q, D, x, y + h / 2, z); };
    this.box(D, x - hw - 0.1, y1 - 0.37, z - hd - 0.1, x + hw + 0.1, y1 - 0.17, z + hd + 0.1); cap(y1 - 0.17, 0.17, 0.02);
    for (let i = 0; i < flues; i++) { const t = -0.5 + (i + 0.5) / flues; this.lathe(MAT.pot(), [[0.13, y1 - 0.04], [0.12, y1 + 0.34], [0.155, y1 + 0.36], [0.155, y1 + 0.43], [0.1, y1 + 0.43], [0.09, y1 + 0.1]], x + (alongX ? t * w : 0), z + (alongX ? 0 : t * d), 14); }
  }
  // turned stone balusters under a rail, along a face
  balustrade(F, u0, u1, y, h, w = 0, d = 0.24) {
    const D = MAT.dress(), n = Math.max(2, Math.round((u1 - u0) / 0.33)), y1 = y + h;
    F.box(D, u0, u1, y, y + 0.14, w - d, w); F.box(D, u0, u1, y1 - 0.15, y1, w - d - 0.03, w + 0.03);
    for (let i = 0; i < n; i++) {
      const [x, z] = F.pt(u0 + (i + 0.5) * (u1 - u0) / n, w - d / 2), a = y + 0.14, H = h - 0.29;
      this.lathe(D, [[0.09, a], [0.09, a + H * 0.1], [0.045, a + H * 0.16], [0.1, a + H * 0.38], [0.04, a + H * 0.78], [0.075, a + H * 0.86], [0.09, a + H * 0.92], [0.09, a + H]], x, z, 9);
    }
  }
}
export { V2, litGlass, nightGlass };
