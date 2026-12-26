// Collegiate Gothic kit for the Duke University (West Campus) scene.
//
// Geometry is written straight into per-material batches, split into 170 m chunks so that whole
// parts of the campus can be frustum culled. Wall work happens in a "face frame": u runs along
// the wall (left to right seen from outside), y is up, w points out of the wall.
import * as THREE from 'three';
import { surface } from '../../materials.js';

const CHUNK = 170;

// ---------------------------------------------------------------- materials
// tints above 1 lift the darker scanned textures to the colours in the photographs
const SLATE = new THREE.Color(4.0, 3.6, 2.5), OAK = new THREE.Color(3.4, 2.7, 1.3), RED = new THREE.Color(2.3, 1.15, 0.6);
let lanternM = null;
export const G = {
  stone: () => surface('dukestone', { color: '#ecd4ae', variation: 0.42, emissive: '#30261a', emissiveIntensity: 0.35 }),
  trim: () => surface('plaster', { color: '#c4baa6', scale: 1.4, variation: 0.35, snow: 0.6, sparkle: 0.3, emissive: '#3a362c', emissiveIntensity: 0.3 }),
  slate: () => surface('slate', { color: SLATE, scale: 2.4, variation: 0.4, snow: 0.45, sparkle: 0.3 }),
  lead: () => surface('metal', { color: '#6d7478', roughness: 0.8, metalness: 0.3, snow: 0.9, sparkle: 0.3 }),
  oak: () => surface('planks', { color: OAK, scale: 1.1, turn: true }),
  iron: () => surface('metal', { color: '#23272a', roughness: 0.6, metalness: 0.6 }),
  concrete: () => surface('plaster', { color: '#b9b2a4', scale: 3, snow: 0.6 }),
  tan: () => surface('ybrick', { color: '#d9bf9c', snow: 0.4 }),
  brick: () => surface('brick', { color: '#e8c8b0', snow: 0.5 }),
  flag: () => surface('flagstone', { color: '#f4f6f8', snow: 0.2, sparkle: 0.2 }),
  seam: () => surface('metal', { color: '#8798a8', roughness: 0.7, metalness: 0.35, snow: 0.35, sparkle: 0.3 }),
  door: () => surface('planks', { color: RED, scale: 1.1, turn: true }),
  lantern: () => (lanternM ||= new THREE.MeshStandardMaterial({ color: '#402000', emissive: '#ff7a1c', emissiveIntensity: 1.5, roughness: 0.4 })),
  litStone: () => surface('dukestone', { color: '#e8c8a8', emissive: '#b8622a', emissiveIntensity: 0.24 }), // washed by lantern light
  copper: () => surface('metal', { color: '#7fa79a', roughness: 0.9, metalness: 0.2, snow: 0.5 }),
};
const glassCache = new Map();
// style: 'rect' small rectangular leading (the dorms), 'diamond' quarries, 'stained', 'sheet' modern
export function glassMat(style, color, lit) {
  const key = style + color + lit;
  if (glassCache.has(key)) return glassCache.get(key);
  const c = document.createElement('canvas'); c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  let seed = 17 + key.length * 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const jewels = ['#a01c22', '#1c3f9a', '#c8962a', '#2a6a44', '#5a1f82', '#b85a18', '#174a8a', '#1c3f9a', '#d8c088'];
  const paint = (hex, amt) => { const k = new THREE.Color(hex); k.offsetHSL(0, 0, (rnd() - 0.5) * amt); return k.getStyle(); };
  g.fillStyle = color; g.fillRect(0, 0, 128, 256);
  g.strokeStyle = '#15120f';
  if (style === 'rect') {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) { g.fillStyle = paint(color, 0.13); g.fillRect(x * 32, y * 32, 32, 32); }
    g.lineWidth = 4;
    for (let x = 0; x <= 4; x++) { g.beginPath(); g.moveTo(x * 32, 0); g.lineTo(x * 32, 256); g.stroke(); }
    for (let y = 0; y <= 8; y++) { g.beginPath(); g.moveTo(0, y * 32); g.lineTo(128, y * 32); g.stroke(); }
  } else if (style === 'diamond' || style === 'stained') {
    for (let y = -1; y < 18; y++) for (let x = -1; x < 9; x++) {
      const px = x * 16 + (y % 2 ? 8 : 0), py = y * 16;
      g.fillStyle = style === 'stained' ? paint(jewels[Math.floor(rnd() * jewels.length)], 0.12) : paint(color, 0.13);
      g.beginPath(); g.moveTo(px, py - 16); g.lineTo(px + 8, py); g.lineTo(px, py + 16); g.lineTo(px - 8, py); g.closePath(); g.fill();
      g.lineWidth = 2; g.stroke();
    }
    if (style === 'stained') { // saddle bars and medallions
      g.lineWidth = 5; for (let y = 0; y < 256; y += 43) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
      for (let y = 22; y < 256; y += 86) { g.fillStyle = paint('#e8c878', 0.1); g.beginPath(); g.ellipse(64, y + 20, 26, 34, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = paint(jewels[Math.floor(rnd() * 7)], 0.1); g.beginPath(); g.ellipse(64, y + 26, 12, 22, 0, 0, 7); g.fill(); }
    }
  } else { g.lineWidth = 6; g.strokeRect(0, 0, 128, 256); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const m = lit
    ? new THREE.MeshStandardMaterial({ color: '#1a1a1a', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: style === 'stained' ? 1.1 : 0.95, roughness: 0.2, metalness: 0.1 })
    : new THREE.MeshStandardMaterial({ color: '#ffffff', map: t, roughness: 0.12, metalness: 0.15 });
  glassCache.set(key, m);
  return m;
}
const WARM = ['#ffcf78', '#ffdf9e', '#ffbd60'];
export function pickGlass(style, rnd, litFrac) {
  if (style === 'stained') return glassMat('stained', '#7a4a9a', true);
  return rnd() < litFrac ? glassMat(style, style === 'sheet' ? '#ffe9c4' : WARM[Math.floor(rnd() * 3)], true) : glassMat(style, '#46566a', false);
}

// ---------------------------------------------------------------- batching
export class Batch {
  constructor() { this.cells = new Map(); this.tris = 0; this.dy = 0; } // dy lifts everything written while it is set
  bucket(mat, x, z) {
    const k = mat.uuid + Math.floor(x / CHUNK) + ',' + Math.floor(z / CHUNK);
    let b = this.cells.get(k);
    if (!b) this.cells.set(k, b = { mat, p: [], n: [], uv: [] });
    return b;
  }
  // convex polygon, counter-clockwise seen from the front
  poly(mat, pts, uvs) {
    // Newell's method: still right when neighbouring points coincide (a zero normal would shade to NaN)
    let nx = 0, ny = 0, nz = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]); ny += (p[2] - q[2]) * (p[0] + q[0]); nz += (p[0] - q[0]) * (p[1] + q[1]);
    }
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) return; // no area, nothing to draw
    nx /= l; ny /= l; nz /= l;
    const a = pts[0];
    const k = this.bucket(mat, a[0], a[2]);
    for (let i = 1; i < pts.length - 1; i++) for (const j of [0, i, i + 1]) {
      const q = pts[j]; k.p.push(q[0], q[1] + this.dy, q[2]); k.n.push(nx, ny, nz);
      const t = uvs ? uvs[j] : [0, 0]; k.uv.push(t[0], t[1]);
    }
    this.tris += pts.length - 2;
  }
  // axis-aligned block without its bottom face
  box(mat, x0, y0, z0, x1, y1, z1) { frame([x0, z1], [x1, z1]).box(this, mat, 0, x1 - x0, y0, y1, z0 - z1, 0, true); }
  emit(B) {
    B.prebuilt = B.prebuilt || [];
    for (const { mat, p, n, uv } of this.cells.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
      const m = new THREE.Mesh(g, mat); m.castShadow = !mat.transparent; m.receiveShadow = true;
      m.matrixAutoUpdate = false; B.scene.add(m); B.prebuilt.push(m);
    }
    this.cells.clear();
  }
}

// ---------------------------------------------------------------- face frame
export function frame(a, b, y = 0) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), rx = (b[0] - a[0]) / L, rz = (b[1] - a[1]) / L;
  return new Face(a[0], y, a[1], rx, rz, L);
}
class Face {
  constructor(x, y, z, rx, rz, L) { Object.assign(this, { x, y, z, rx, rz, L, nx: -rz, nz: rx }); }
  at(u, y, w = 0) { return [this.x + this.rx * u + this.nx * w, this.y + y, this.z + this.rz * u + this.nz * w]; }
  quad(T, mat, u0, u1, y0, y1, w = 0, uv = null) { T.poly(mat, [this.at(u0, y0, w), this.at(u1, y0, w), this.at(u1, y1, w), this.at(u0, y1, w)], uv || [[0, 0], [1, 0], [1, 1], [0, 1]]); }
  box(T, mat, u0, u1, y0, y1, w0, w1, back = false) {
    const p = (u, y, w) => this.at(u, y, w);
    T.poly(mat, [p(u0, y0, w1), p(u1, y0, w1), p(u1, y1, w1), p(u0, y1, w1)]);
    T.poly(mat, [p(u0, y0, w0), p(u0, y0, w1), p(u0, y1, w1), p(u0, y1, w0)]);
    T.poly(mat, [p(u1, y0, w1), p(u1, y0, w0), p(u1, y1, w0), p(u1, y1, w1)]);
    T.poly(mat, [p(u0, y1, w1), p(u1, y1, w1), p(u1, y1, w0), p(u0, y1, w0)]);
    if (y0 > 0.05) T.poly(mat, [p(u0, y0, w0), p(u1, y0, w0), p(u1, y0, w1), p(u0, y0, w1)]);
    if (back) T.poly(mat, [p(u1, y0, w0), p(u0, y0, w0), p(u0, y1, w0), p(u1, y1, w0)]);
  }
  // sloped weathering on top of a buttress or sill: from (w1,y0) up to (w0,y1)
  wedge(T, mat, u0, u1, y0, y1, w0, w1) {
    const p = (u, y, w) => this.at(u, y, w);
    T.poly(mat, [p(u0, y0, w1), p(u1, y0, w1), p(u1, y1, w0), p(u0, y1, w0)]);
    T.poly(mat, [p(u0, y0, w0), p(u0, y0, w1), p(u0, y1, w0)]);
    T.poly(mat, [p(u1, y0, w1), p(u1, y0, w0), p(u1, y1, w0)]);
  }
}

// Points up one side of a pointed arch and down the other: springing at y = h - rise
export function archPts(w, h, n = 7, flat = 0.86) {
  const rise = w * flat, s = h - rise, out = [];
  // two-centred arch: circle through (w/2,0) and (0,rise), centre on the springing line
  const cx = (w * w / 4 - rise * rise) / w, r = w / 2 - cx, a1 = Math.atan2(rise, -cx);
  for (let i = 0; i <= n; i++) { const a = a1 * i / n; out.push([cx + r * Math.cos(a), s + r * Math.sin(a)]); }
  const left = out.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return [...out, ...left]; // right springing -> apex -> left springing
}
// A wall pierced by pointed openings [[centre, width, height], ...]
export function archWall(T, F, mat, u0, u1, H, arches, d = 0) {
  let u = u0;
  for (const [c, w, h, y0 = 0] of arches) {
    const P = archPts(w, h, 7); F.quad(T, mat, u, c - w / 2, 0, H, d); u = c + w / 2;
    for (let i = 0; i < P.length - 1; i++) T.poly(mat, [F.at(c + P[i][0], P[i][1] + y0, d), F.at(c + P[i][0], H, d), F.at(c + P[i + 1][0], H, d), F.at(c + P[i + 1][0], P[i + 1][1] + y0, d)]);
  }
  F.quad(T, mat, u, u1, 0, H, d);
}
// limestone band following an arch (and its jambs down to y0)
export function archBand(T, F, mat, uc, y0, w, h, thick, w0, w1, flat = 0.86, jambs = true) {
  const I = archPts(w, h, 7, flat), O = archPts(w + thick * 2, h + thick * 1.15, 7, flat);
  if (jambs) { I.unshift([w / 2, 0]); I.push([-w / 2, 0]); O.unshift([w / 2 + thick, 0]); O.push([-w / 2 - thick, 0]); }
  const p = (q, d) => F.at(uc + q[0], y0 + q[1], d);
  for (let i = 0; i < I.length - 1; i++) {
    T.poly(mat, [p(I[i], w1), p(O[i], w1), p(O[i + 1], w1), p(I[i + 1], w1)]);
    T.poly(mat, [p(O[i], w1), p(O[i], w0), p(O[i + 1], w0), p(O[i + 1], w1)]);
    T.poly(mat, [p(I[i], w0), p(I[i], w1), p(I[i + 1], w1), p(I[i + 1], w0)]);
  }
}
export function archFill(T, F, mat, uc, y0, w, h, d, flat = 0.86, uvw = w, uoff = 0) {
  const pts = [[-w / 2, 0], [w / 2, 0], ...archPts(w, h, 7, flat)];
  T.poly(mat, pts.map((q) => F.at(uc + q[0], y0 + q[1], d)), pts.map((q) => [(q[0] + uoff) / uvw + 0.5, q[1] / h]));
}

// ---------------------------------------------------------------- windows
// note a window of the facade for the rooms behind it (interiors.js)
export function seen(T, F, uc, y, w, h, n) { if (T.wins) { const p = F.at(uc, y); T.wins.push([p[0], p[2], p[1] + T.dy, w, h, n, F.nx, F.nz]); } }
// can the door at `u` be opened? Then its leaves are hung separately
export const opens = (T, F, u) => { const p = F.at(u, 0); return !!T.entries?.some((d) => Math.hypot(d.x - p[0], d.z - p[2]) < 0.7); };
// Square-headed mullioned window in a limestone surround (the residential quads)
export function mullioned(T, F, uc, y, w, h, lights, glass, o = {}) {
  const t = G.trim(), m = 0.13, j = 0.17, lw = w / lights, pane = glass(); seen(T, F, uc, y, w, h, lights);
  for (let i = 0; i < lights; i++) F.quad(T, pane, uc - w / 2 + i * lw, uc - w / 2 + (i + 1) * lw, y, y + h, 0.02);
  // jambs with alternating long-and-short quoins
  for (const s of [-1, 1]) {
    const a = uc + s * w / 2, b = a + s * j, c = a + s * (j + 0.16);
    F.box(T, t, Math.min(a, b), Math.max(a, b), y, y + h, 0, 0.08);
    for (let k = 0; k * 0.62 + 0.3 <= h; k++) F.quad(T, t, Math.min(b, c), Math.max(b, c), y + k * 0.62, y + k * 0.62 + 0.3, 0.012);
  }
  for (let i = 1; i < lights; i++) F.box(T, t, uc - w / 2 + i * lw - m / 2, uc - w / 2 + i * lw + m / 2, y, y + h, 0, 0.09);
  F.box(T, t, uc - w / 2 - j, uc + w / 2 + j, y + h, y + h + 0.2, 0, 0.09);
  F.box(T, t, uc - w / 2 - j - 0.08, uc + w / 2 + j + 0.08, y - 0.16, y, 0, 0.16);
  if (o.cusp) for (let i = 0; i < lights; i++) { // limestone heads: each light ends in a little pointed arch
    const c = uc - w / 2 + (i + 0.5) * lw, a = lw - m, P = archPts(a, a * 0.75, 4, 0.7);
    for (let k = 0; k < P.length - 1; k++) T.poly(t, [F.at(c + P[k][0], y + h - a * 0.75 + P[k][1], 0.05), F.at(c + P[k][0], y + h, 0.05), F.at(c + P[k + 1][0], y + h, 0.05), F.at(c + P[k + 1][0], y + h - a * 0.75 + P[k + 1][1], 0.05)]);
  }
  if (o.transom) F.box(T, t, uc - w / 2, uc + w / 2, y + h * o.transom, y + h * o.transom + 0.12, 0, 0.08);
  if (o.hood) { // label mould with drops
    F.box(T, t, uc - w / 2 - 0.34, uc + w / 2 + 0.34, y + h + 0.2, y + h + 0.3, 0, 0.2);
    for (const s of [-1, 1]) F.box(T, t, uc + s * (w / 2 + 0.28) - 0.06, uc + s * (w / 2 + 0.28) + 0.06, y + h - 0.14, y + h + 0.2, 0, 0.16);
  }
}
// Pointed window with mullions, a transom, and tracery in the head
export function traceried(T, F, uc, y, w, h, lights, glass, o = {}) {
  seen(T, F, uc, y, w, h, lights);
  const t = G.trim(), th = o.thick ?? Math.min(0.32, w * 0.12), fl = o.flat ?? 0.86, base = o.w ?? 0;
  archFill(T, F, glass(), uc, y, w, h, base + 0.02, fl, w / Math.max(1, Math.round(lights / 1.5)));
  archBand(T, F, t, uc, y, w, h, th, base, base + 0.16, fl);
  archBand(T, F, t, uc, y, w + th * 2, h + th * 1.15, 0.12, base, base + 0.26, fl, false);
  F.box(T, t, uc - w / 2 - th - 0.1, uc + w / 2 + th + 0.1, y - 0.22, y, base, base + 0.26);
  const spring = h - w * fl, lw = w / lights;
  const prof = archPts(w, h, 7, fl);
  const headAt = (x) => { for (let i = 0; i < prof.length - 1; i++) { const [a, b] = [prof[i + 1], prof[i]]; if (x >= Math.min(a[0], b[0]) && x <= Math.max(a[0], b[0])) return a[1] + (b[1] - a[1]) * ((x - a[0]) / ((b[0] - a[0]) || 1)); } return h; };
  const mw = Math.min(0.13, lw * 0.16);
  for (let i = 1; i < lights; i++) { const x = -w / 2 + i * lw; F.box(T, t, uc + x - mw / 2, uc + x + mw / 2, y, y + headAt(x), base, base + 0.11); }
  // each light ends in its own little pointed arch, with a quatrefoil ring above
  if (lights > 1) for (let i = 0; i < lights; i++) archBand(T, F, t, uc - w / 2 + (i + 0.5) * lw, y, lw - mw, spring + lw * 0.45, mw * 0.8, base, base + 0.1, 0.8, false);
  if (lights > 1 && w > 1.2) ring(T, F, t, uc, y + spring + w * fl * 0.52, w * 0.15, 0.08, base + 0.1);
  if (h > 4) for (let k = 1; k < h / 3.2 && k * 3.2 < spring - 0.5; k++) F.box(T, t, uc - w / 2, uc + w / 2, y + k * 3.2, y + k * 3.2 + 0.13, base, base + 0.1);
}
function ring(T, F, mat, u, y, r, t, d, n = 12) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2, b = ((i + 1) / n) * Math.PI * 2, q = (g, R) => F.at(u + Math.cos(g) * R, y + Math.sin(g) * R, d);
    T.poly(mat, [q(a, r - t), q(a, r + t), q(b, r + t), q(b, r - t)]);
  }
}

// ---------------------------------------------------------------- masonry pieces
export function crenels(T, F, u0, u1, y, o = {}) {
  const t = G.trim(), s = G.stone(), n = Math.max(1, Math.round((u1 - u0) / 1.7)), p = (u1 - u0) / n, h = o.h ?? 0.75;
  F.box(T, s, u0, u1, y, y + 0.55, -0.4, 0.04, true);
  F.box(T, t, u0, u1, y - 0.12, y + 0.06, -0.05, 0.16);
  for (let i = 0; i < n; i++) {
    F.box(T, s, u0 + p * (i + 0.22), u0 + p * (i + 0.78), y + 0.55, y + 0.55 + h, -0.4, 0.04, true);
    F.box(T, t, u0 + p * (i + 0.2), u0 + p * (i + 0.8), y + 0.55 + h, y + 0.67 + h, -0.45, 0.1, true);
  }
}
export function buttress(T, F, u, h, o = {}) {
  const s = G.stone(), t = G.trim(), w = o.w ?? 0.8, d = o.d ?? 0.9, r = w / 2;
  const y1 = h * 0.5, y2 = h * 0.86;
  F.box(T, s, u - r, u + r, 0, y1, 0, d); F.wedge(T, t, u - r - 0.03, u + r + 0.03, y1, y1 + 0.7, d * 0.6, d + 0.05);
  F.box(T, s, u - r, u + r, y1, y2, 0, d * 0.6); F.wedge(T, t, u - r - 0.03, u + r + 0.03, y2, y2 + 0.8, 0, d * 0.6 + 0.05);
  F.box(T, t, u - r - 0.06, u + r + 0.06, 0, 0.7, 0, d + 0.1);
}
export function octagon(T, mat, x, z, r, y0, y1, r1 = r, cap = null) {
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * Math.PI / 4, b = (i + 1.5) * Math.PI / 4;
    const p = (g, R, y) => [x + Math.cos(g) * R, y, z - Math.sin(g) * R];
    if (r1 > 0.02) T.poly(mat, [p(a, r, y0), p(b, r, y0), p(b, r1, y1), p(a, r1, y1)]); else T.poly(mat, [p(a, r, y0), p(b, r, y0), [x, y1, z]]);
    if (cap) T.poly(cap, [p(a, r1, y1), p(b, r1, y1), [x, y1, z]]);
  }
}
export function pinnacle(T, x, z, s, y, h) {
  const t = G.trim();
  octagon(T, t, x, z, s, y, y + h * 0.4); octagon(T, t, x, z, s * 1.25, y + h * 0.4, y + h * 0.44, s * 1.25, t);
  octagon(T, t, x, z, s * 0.95, y + h * 0.44, y + h, 0);
  for (let k = 0; k < 4; k++) for (const f of [0.55, 0.7, 0.84]) { // crockets
    const a = k * Math.PI / 2, r = s * 0.95 * (1 - (f - 0.44) / 0.56) + 0.03, e = s * 0.16;
    T.box(t, x + Math.cos(a) * r - e, y + h * f, z + Math.sin(a) * r - e, x + Math.cos(a) * r + e, y + h * f + e * 2, z + Math.sin(a) * r + e);
  }
}
// Clustered chimney: stone base with octagonal limestone flues
export function chimney(T, x, z, y0, y1, along) {
  const n = 3, s = G.stone(), t = G.trim(), hw = along ? 1.15 : 0.55, hd = along ? 0.55 : 1.15;
  T.box(s, x - hw, y0, z - hd, x + hw, y1, z + hd); T.box(t, x - hw - 0.1, y1, z - hd - 0.1, x + hw + 0.1, y1 + 0.2, z + hd + 0.1);
  for (let i = 0; i < n; i++) { const o = (i - 1) * 0.72; octagon(T, t, x + (along ? o : 0), z + (along ? 0 : o), 0.3, y1 + 0.2, y1 + 1.5); octagon(T, t, x + (along ? o : 0), z + (along ? 0 : o), 0.38, y1 + 1.5, y1 + 1.7, 0.38, G.lead()); }
}

// Steep gabled roof over a wing [x0,z0,x1,z1]; stone gable ends with coping and finial
export function gable(T, [x0, z0, x1, z1], eave, o = {}) {
  const alongX = o.dir ? o.dir === 'x' : x1 - x0 >= z1 - z0, slate = o.roof || G.slate(), stone = o.stone || G.stone(), trim = G.trim();
  const span = alongX ? z1 - z0 : x1 - x0, len = alongX ? x1 - x0 : z1 - z0, rise = span / 2 * (o.pitch ?? 1.0), ov = 0.35;
  // face frames looking at each long side
  const S = alongX ? frame([x0, z1], [x1, z1], eave) : frame([x1, z1], [x1, z0], eave);
  const N = alongX ? frame([x1, z0], [x0, z0], eave) : frame([x0, z0], [x0, z1], eave);
  for (const F of [S, N]) {
    const p = (u, y, w) => F.at(u, y, w), dy = ov * (rise / (span / 2));
    T.poly(slate, [p(0.3, -dy, ov), p(len - 0.3, -dy, ov), p(len - 0.3, rise, -span / 2), p(0.3, rise, -span / 2)]);
    F.box(T, o.gutter || G.lead(), 0.3, len - 0.3, -dy - 0.02, -dy + 0.12, ov - 0.05, ov + 0.12); // gutter
  }
  const E = alongX ? [frame([x0, z0], [x0, z1], eave), frame([x1, z1], [x1, z0], eave)] : [frame([x1, z0], [x0, z0], eave), frame([x0, z1], [x1, z1], eave)];
  E.forEach((F, i) => {
    if (o.ends && !o.ends[i]) return;
    const p = (u, y, w) => F.at(u, y, w), k = 0.45;
    T.poly(stone, [p(0, 0, 0), p(span, 0, 0), p(span / 2, rise + k, 0)]);
    T.poly(stone, [p(span, 0, -0.4), p(0, 0, -0.4), p(span / 2, rise + k, -0.4)]);
    for (const s of [0, 1]) { // coping stones
      const a = s ? span + 0.15 : -0.15, m = span / 2, c = 0.22;
      const A = [a, -0.1], M = [m, rise + k];
      const q = [p(A[0], A[1], 0.1), p(M[0], M[1], 0.1), p(M[0], M[1] + c, 0.1), p(A[0], A[1] + c, 0.1)];
      T.poly(trim, s ? q.reverse().map((v) => v) : q);
      const top = [p(A[0], A[1] + c, 0.1), p(M[0], M[1] + c, 0.1), p(M[0], M[1] + c, -0.45), p(A[0], A[1] + c, -0.45)];
      T.poly(trim, s ? top.reverse() : top);
      F.box(T, trim, s ? span - 0.35 : -0.15, s ? span + 0.15 : 0.35, -0.6, 0.15, -0.4, 0.18); // kneeler
    }
    const f = p(span / 2, rise + k + 0.15, -0.17);
    if (o.finial !== false) octagon(T, trim, f[0], f[2], 0.16, f[1], f[1] + 0.6), octagon(T, trim, f[0], f[2], 0.26, f[1] + 0.6, f[1] + 0.8, 0.26, trim), octagon(T, trim, f[0], f[2], 0.2, f[1] + 0.8, f[1] + 1.4, 0);
    if (o.attic !== false && span > 5) {
      const g = () => pickGlass('rect', o.rnd || Math.random, 0.5);
      traceried(T, F, span / 2, rise * 0.22, span > 9 ? 1.7 : 1.1, Math.min(2.6, rise * 0.55), 2, g);
    }
  });
  return { rise, S, N, len, span, alongX };
}
// Stone gabled dormer rising from the wall line
export function wallDormer(T, F, u, eave, slope, glass, w = 2.7) {
  const s = G.stone(), t = G.trim(), sl = G.slate(), h = 1.7, r = w / 2, k = 1.15, top = h + r * k, back = -(top / slope), wb = -(h / slope);
  const p = (a, y, d) => F.at(u + a, eave + y, d), e = 0.05;
  T.poly(s, [p(-r, 0, e), p(r, 0, e), p(r, h, e), p(0, top, e), p(-r, h, e)]);
  T.poly(s, [p(-r, 0, 0), p(-r, 0, e), p(-r, h, e), p(-r, h, wb)]); T.poly(s, [p(r, 0, e), p(r, 0, 0), p(r, h, wb), p(r, h, e)]);
  T.poly(sl, [p(r, h, e), p(r, h, wb), p(0, top, back), p(0, top, e)]); T.poly(sl, [p(-r, h, wb), p(-r, h, e), p(0, top, e), p(0, top, back)]);
  for (const q of [-1, 1]) {
    const a = [p(q * (r + 0.12), h - 0.15, 0.16), p(0, top + 0.02, 0.16), p(0, top + 0.26, 0.16), p(q * (r + 0.12), h + 0.09, 0.16)];
    T.poly(t, q > 0 ? a : a.reverse());
    const b = [p(q * (r + 0.12), h + 0.09, 0.16), p(0, top + 0.26, 0.16), p(0, top + 0.26, -0.2), p(q * (r + 0.12), h + 0.09, -0.2)];
    T.poly(t, q > 0 ? b : b.reverse());
  }
  const f = p(0, top + 0.2, 0); octagon(T, t, f[0], f[2], 0.13, f[1], f[1] + 0.7, 0);
  const D = new Face(F.x + F.nx * e, F.y + eave, F.z + F.nz * e, F.rx, F.rz, F.L);
  mullioned(T, D, u, 0.35, 1.35, 1.45, 2, glass);
}
// Residential doorway: moulded pointed arch in a square limestone frame, shields, oak leaves, lantern
export function doorway(T, F, u, o = {}) {
  const t = G.trim(), w = o.w ?? 1.9, h = o.h ?? 3.0, W = w / 2 + 0.75, H = h + 0.65;
  if (opens(T, F, u)) archBand(T, F, t, u, 0, w, h, 0.1, -0.5, 0.01); else {
    archFill(T, F, G.oak(), u, 0, w, h, 0.03);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) F.box(T, G.iron(), u + (s < 0 ? -w / 2 : 0.06), u + (s < 0 ? -0.06 : w / 2), 0.5 + k * 0.75, 0.56 + k * 0.75, 0.03, 0.06);
    F.box(T, G.iron(), u - 0.02, u + 0.02, 0, h - 0.1, 0.03, 0.05);
  }
  archBand(T, F, t, u, 0, w, h, 0.14, 0, 0.12); archBand(T, F, t, u, 0, w + 0.28, h + 0.16, 0.14, 0, 0.22); archBand(T, F, t, u, 0, w + 0.56, h + 0.32, 0.12, 0, 0.32);
  // spandrels up to the square frame
  const P = archPts(w + 0.8, h + 0.45, 7);
  for (let i = 0; i < P.length - 1; i++) T.poly(t, [F.at(u + P[i][0], P[i][1], 0.1), F.at(u + P[i][0], H, 0.1), F.at(u + P[i + 1][0], H, 0.1), F.at(u + P[i + 1][0], P[i + 1][1], 0.1)]);
  F.box(T, t, u - W - 0.15, u + W + 0.15, H, H + 0.25, 0, 0.38);
  for (const s of [-1, 1]) { F.box(T, t, u + s * W - 0.15, u + s * W + 0.15, 0, H, 0, 0.34); F.box(T, t, u + s * (W - 0.42) - 0.17, u + s * (W - 0.42) + 0.17, H - 0.55, H - 0.12, 0.1, 0.2); }
  F.box(T, t, u - W, u + W, 0, 0.12, 0, 1.4);
  if (o.lanterns !== false) for (const s of [-1, 1]) wallLantern(T, F, u + s * (W + 0.5), 2.5);
  // low Duke stone cheek walls with bluestone caps either side of the step
  if (T.B && o.cheeks !== false) for (const s of [-1, 1]) {
    const a = u + s * (W + 0.55), c = F.at(a, 0, 1.35);
    if (a < 0.4 || a > F.L - 0.4) continue;
    F.box(T, G.stone(), a - 0.24, a + 0.24, 0, 0.5, 0.35, 2.35, true); F.box(T, G.flag(), a - 0.32, a + 0.32, 0.5, 0.6, 0.3, 2.43, true);
    T.B.oblock(c[0], c[2], 0.6, 2.1, Math.atan2(-F.rz, F.rx), F.y, F.y + 0.6, false, 'stone');
  }
}
// The door of a residential house, after the photograph of Kilgo: a shallow bay of stone with a single oak door in a
// pointed arch, set in a square limestone frame with carved spandrels; one lantern over it, and above that the tall
// window of the staircase in two tiers with a limestone panel between them
export const BAY = 1.75, BAY_OUT = 0.3;
export function houseDoor(T, F, u, eave, w, h, glass) {
  const s = G.stone(), t = G.trim(), E = BAY_OUT, P = Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.nx * E, z: F.z + F.nz * E }), W = w / 2 + 0.42, H = h + 0.5, top = eave - 0.34;
  for (const q of [-1, 1]) { const a = u + q * W, b = u + q * BAY; F.box(T, s, Math.min(a, b), Math.max(a, b), 0, H, 0, E); F.box(T, t, Math.min(a, b), Math.max(a, b), 0, 0.55, E, E + 0.1); }
  F.box(T, s, u - BAY, u + BAY, H, top, 0, E, true);
  F.box(T, t, u - BAY - 0.05, u + BAY + 0.05, top, top + 0.14, 0, E + 0.08, true);
  archBand(T, F, t, u, 0, w, h, 0.1, -0.5, 0.02); archBand(T, F, t, u, 0, w + 0.06, h + 0.04, 0.1, 0, E - 0.08); archBand(T, F, t, u, 0, w + 0.2, h + 0.12, 0.1, 0, E); archBand(T, F, t, u, 0, w + 0.38, h + 0.22, 0.07, 0, E + 0.06);
  const A = archPts(w + 0.3, h + 0.17, 7); // spandrels up to the square frame, with a carved rose in each
  for (let i = 0; i < A.length - 1; i++) T.poly(t, [P.at(u + A[i][0], A[i][1], 0), P.at(u + A[i][0], H, 0), P.at(u + A[i + 1][0], H, 0), P.at(u + A[i + 1][0], A[i + 1][1], 0)]);
  for (const q of [-1, 1]) {
    const c = u + q * (W - 0.24), y = H - 0.26; for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, x = c + Math.cos(a) * 0.075, v = y + Math.sin(a) * 0.075; P.box(T, t, x - 0.05, x + 0.05, v - 0.05, v + 0.05, 0, 0.045, true); }
    P.box(T, t, Math.min(u + q * (w / 2 + 0.15), u + q * W), Math.max(u + q * (w / 2 + 0.15), u + q * W), 0, H - 0.6, -0.01, 0.0); P.box(T, t, u + q * W - 0.06, u + q * W + 0.06, 0, H, 0, 0.09);
  }
  P.box(T, t, u - W - 0.1, u + W + 0.1, H, H + 0.12, 0, 0.14, true);
  F.box(T, t, u - W, u + W, 0, 0.1, 0, 1.25); // the step, and an iron rail beside it
  wallLantern(T, P, u, H + 0.3);
  P.box(T, G.iron(), u + W + 0.2, u + W + 0.36, 1.45, 1.67, 0, 0.02);  // the number of the house
  for (const q of [-1, 1]) for (const d of [0.12, 0.95]) P.box(T, G.iron(), u + q * (W + 0.12) - 0.02, u + q * (W + 0.12) + 0.02, 0, 0.92, d - 0.02, d + 0.02);
  for (const q of [-1, 1]) P.box(T, G.iron(), u + q * (W + 0.12) - 0.025, u + q * (W + 0.12) + 0.025, 0.9, 0.94, 0.08, 1.0, true);
  const y0 = H + 1.05, y1 = Math.min(top - 0.35, y0 + 4.3), mid = y0 + (y1 - y0) * 0.44;
  if (y1 - y0 > 2.6) { P.box(T, t, u - 0.8, u + 0.8, mid - 0.1, mid + 0.55, 0, 0.05); for (const q of [-0.6, -0.2, 0.2, 0.6]) P.box(T, t, u + q - 0.03, u + q + 0.03, mid, mid + 0.5, 0.05, 0.09); mullioned(T, P, u, y0, 1.25, mid - 0.15 - y0, 2, glass, { cusp: true }); mullioned(T, P, u, mid + 0.6, 1.25, y1 - mid - 0.6, 2, glass); }
  if (T.B) for (const q of [-1, 1]) { const c = F.at(u + q * (W + BAY) / 2, 0, E / 2); T.B.oblock(c[0], c[2], BAY - W, E, Math.atan2(-F.rz, F.rx), F.y, F.y + eave, true, 'stone'); }
}
// Iron-framed amber lantern on a wall bracket
export function wallLantern(T, F, u, y, w = 0) {
  F.box(T, G.lantern(), u - 0.1, u + 0.1, y, y + 0.36, w + 0.14, w + 0.34, true);
  F.box(T, G.iron(), u - 0.14, u + 0.14, y + 0.36, y + 0.44, w + 0.08, w + 0.38, true); F.box(T, G.iron(), u - 0.12, u + 0.12, y - 0.06, y, w + 0.12, w + 0.36, true);
  F.box(T, G.iron(), u - 0.03, u + 0.03, y + 0.44, y + 0.56, w, w + 0.26);
}
// Projecting stone porch: one pointed arch, slim limestone shafts at the corners, a coped gable
export function porch(T, F, u, o = {}) {
  const s = G.stone(), t = G.trim(), d = o.d ?? 2.8, r = 2.1, H = 4.7, w = 2.3, h = 3.6;
  doorway(T, F, u, { w: 1.8, h: 2.9, cheeks: false, lanterns: false });
  const o0 = F.at(u - r, 0, d), o1 = F.at(u + r, 0, d), K = frame([o0[0], o0[2]], [o1[0], o1[2]]);
  archWall(T, K, s, 0, K.L, H, [[r, w, h]]);
  archBand(T, K, t, r, 0, w, h, 0.2, -0.45, 0.1); archBand(T, K, t, r, 0, w + 0.4, h + 0.23, 0.14, 0, 0.2);
  T.poly(s, [K.at(0, H, 0), K.at(K.L, H, 0), K.at(r, H + 1.7, 0)]);
  for (const q of [-1, 1]) {
    const a = [K.at(r + q * (r + 0.12), H - 0.08, 0.14), K.at(r, H + 1.72, 0.14), K.at(r, H + 1.95, 0.14), K.at(r + q * (r + 0.12), H + 0.15, 0.14)];
    T.poly(t, q > 0 ? a : a.reverse());
    const top = [F.at(u + q * (r + 0.12), H + 0.1, d + 0.14), F.at(u, H + 1.93, d + 0.14), F.at(u, H + 1.93, 0), F.at(u + q * (r + 0.12), H + 0.1, 0)];
    T.poly(G.slate(), q > 0 ? top : top.reverse());
    F.box(T, s, u + q * r - 0.2, u + q * r + 0.2, 0, H, 0, d - 0.02, true);
    const c = K.at(r + q * r, 0, 0.05); octagon(T, t, c[0], c[2], 0.3, 0, H + 0.6); pinnacle(T, c[0], c[2], 0.28, H + 0.6, 1.9);
    if (T.B) { const m = F.at(u + q * (r - 0.12), 0, d / 2); T.B.oblock(m[0], m[2], 0.75, d + 0.3, Math.atan2(-F.rz, F.rx), 0, H, true, 'stone'); }
  }
  F.box(T, t, u - r, u + r, 0, 0.1, 0, d + 0.9); wallLantern(T, F, u + 1.45, 2.4);
}
// Limestone loggia filling a recess: open arches on piers under a balustraded terrace
export function loggia(T, F, u0, u1, d, n = 3) {
  const t = G.trim(), H = 4.6, o0 = F.at(u0, 0, d), o1 = F.at(u1, 0, d), K = frame([o0[0], o0[2]], [o1[0], o1[2]]), p = K.L / n, w = p - 0.8;
  const A = Array.from({ length: n }, (_, i) => [(i + 0.5) * p, w, 3.7]);
  archWall(T, K, t, 0, K.L, H, A);
  archWall(T, frame([o1[0] - F.nx * 0.5, o1[2] - F.nz * 0.5], [o0[0] - F.nx * 0.5, o0[2] - F.nz * 0.5]), t, 0, K.L, H, A);
  for (const [c] of A) { archBand(T, K, t, c, 0, w, 3.7, 0.2, -0.5, 0.1, 0.62); }
  for (let i = 0; i <= n; i++) { const a = Math.min(K.L - 0.22, Math.max(0.22, i * p)); K.box(T, t, a - 0.22, a + 0.22, 0, H + 1.1, 0, 0.2); const c = K.at(a, 0, -0.25); if (T.B) T.B.oblock(c[0], c[2], 0.8, 0.8, Math.atan2(-F.rz, F.rx), 0, H, true, 'stone'); }
  K.box(T, t, 0, K.L, H, H + 0.25, -0.5, 0.3, true); K.box(T, t, 0, K.L, H + 0.95, H + 1.12, -0.35, 0.1, true);
  for (let u = 0.35; u < K.L - 0.2; u += 0.42) K.box(T, t, u - 0.07, u + 0.07, H + 0.25, H + 0.95, -0.22, -0.06, true);
  F.quad(T, t, u0, u1, 0, 0.02, 0.02); T.poly(G.flag(), [F.at(u0, 0.06, d + 0.9), F.at(u1, 0.06, d + 0.9), F.at(u1, 0.06, 0), F.at(u0, 0.06, 0)]);
  T.poly(G.lead(), [F.at(u0, H + 0.1, d), F.at(u1, H + 0.1, d), F.at(u1, H + 0.1, 0), F.at(u0, H + 0.1, 0)]);
  T.poly(t, [F.at(u0, H - 0.05, 0), F.at(u1, H - 0.05, 0), F.at(u1, H - 0.05, d), F.at(u0, H - 0.05, d)]);
  if (T.B) { const m = F.at((u0 + u1) / 2, 0, d / 2); T.B.oblock(m[0], m[2], u1 - u0, d, Math.atan2(-F.rz, F.rx), H - 0.1, H + 0.2, true, 'stone'); }
  for (const [c] of A) wallLantern(T, F, u0 + c - p * 0.5 + 0.35, 2.6);
}
