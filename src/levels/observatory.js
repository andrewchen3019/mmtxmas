// Big Lion's Volcano Observatory: a rendered concrete drum under a steel dome whose shutter stands open for
// the reflector inside, with the volcanologists' control desk, seismographs and instrument racks round the
// wall; and outside the prefabricated huts, lattice mast, dish and monitoring stations that go with it.
// Angles are in degrees round the drum: 0 = east (+x), 90 = south (+z, the door), 180 = west, 270 = north.
import * as THREE from 'three';
import { surface } from '../materials.js';
import { mat, glow } from '../models.js';
import { noise2, fbm } from '../noise.js';
import { M } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180;
export const DRUM = { out: 6.75, in: 6.38, top: 4.2 };
const DOME = { R: 6.95, y: 4.42, slit: 2.0, lo: 13 * D, hi: 101 * D }; // the slit runs from `lo` above the horizon over the top to `hi`
const FACING = -30 * D;    // the slit and telescope look south-south-west
const DOOR = { a: 90, half: 1.25, h: 2.55 };
const WINDOWS = [-30, 2, 34, 150, 205], WIN = { half: 5.6, y0: 1.2, y1: 2.5 };

// ---------------------------------------------------------------- raw triangles with normals and colours
class Soup {
  constructor(colored = false) { this.p = []; this.n = []; this.c = colored ? [] : null; }
  // polygon facing `out` (a normal, or a function giving the normal at each corner)
  poly(pts, out, color) {
    const at = typeof out === 'function' ? out : () => out;
    const f = V().subVectors(pts[1], pts[0]).cross(V().subVectors(pts[2], pts[0]));
    const P = f.dot(at(pts[0])) < 0 ? [...pts].reverse() : pts;
    for (let i = 1; i < P.length - 1; i++) for (const v of [P[0], P[i], P[i + 1]]) {
      const n = at(v); this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      if (this.c) { const c = typeof color === 'function' ? color(v) : color; this.c.push(c.r, c.g, c.b); }
    }
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    if (this.c) g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    return g;
  }
}
const polar = (r, a, y = 0) => V(Math.cos(a) * r, y, Math.sin(a) * r);
const radial = (s = 1) => (v) => V(v.x, 0, v.z).normalize().multiplyScalar(s);
const UP = V(0, 1, 0), DOWN = V(0, -1, 0);

// Part of a ring with a rectangular section, between angles a0 and a1 (radians)
function arc(r0, r1, y0, y1, a0, a1, step = 0.06) {
  const S = new Soup(), n = Math.max(1, Math.ceil((a1 - a0) / step));
  for (let i = 0; i < n; i++) {
    const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n;
    S.poly([polar(r1, a, y0), polar(r1, b, y0), polar(r1, b, y1), polar(r1, a, y1)], radial());
    S.poly([polar(r0, a, y0), polar(r0, b, y0), polar(r0, b, y1), polar(r0, a, y1)], radial(-1));
    S.poly([polar(r0, a, y1), polar(r0, b, y1), polar(r1, b, y1), polar(r1, a, y1)], UP);
    S.poly([polar(r0, a, y0), polar(r0, b, y0), polar(r1, b, y0), polar(r1, a, y0)], DOWN);
  }
  if (a1 - a0 < Math.PI * 2 - 1e-3) for (const [a, s] of [[a0, 1], [a1, -1]]) S.poly([polar(r0, a, y0), polar(r1, a, y0), polar(r1, a, y1), polar(r0, a, y1)], V(Math.sin(a) * s, 0, -Math.cos(a) * s));
  return S.geo();
}

// A curved wall with openings: [{a0, a1, y0, y1}] in radians
function drumWall(r0, r1, y1, holes, outer, inner) {
  const S = new Soup(true), cuts = (lo, hi, step, marks) => {
    const m = [lo, hi, ...marks.filter((q) => q > lo && q < hi)].sort((a, b) => a - b), out = [];
    for (let i = 0; i < m.length - 1; i++) { const n = Math.max(1, Math.round((m[i + 1] - m[i]) / step)); for (let k = 0; k < n; k++) out.push(m[i] + (m[i + 1] - m[i]) * k / n); }
    return [...out, hi];
  };
  const A = cuts(-0.75 * Math.PI, 1.25 * Math.PI, 0.04, holes.flatMap((h) => [h.a0, h.a1])), Y = cuts(0, y1, 0.2, holes.flatMap((h) => [h.y0, h.y1]));
  const open = (i, j) => { const a = (A[i] + A[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; return holes.some((h) => a > h.a0 && a < h.a1 && y > h.y0 && y < h.y1); };
  const na = A.length - 1, ny = Y.length - 1, rev = new THREE.Color(0.75, 0.73, 0.7);
  for (let i = 0; i < na; i++) for (let j = 0; j < ny; j++) {
    const a = A[i], b = A[i + 1], c = Y[j], d = Y[j + 1];
    if (open(i, j)) continue;
    S.poly([polar(r1, a, c), polar(r1, b, c), polar(r1, b, d), polar(r1, a, d)], radial(), outer);
    S.poly([polar(r0, a, c), polar(r0, b, c), polar(r0, b, d), polar(r0, a, d)], radial(-1), inner);
    // the thickness of the wall round each opening
    if (open((i + 1) % na, j)) S.poly([polar(r0, b, c), polar(r1, b, c), polar(r1, b, d), polar(r0, b, d)], V(-Math.sin(b), 0, Math.cos(b)), rev);
    if (open((i + na - 1) % na, j)) S.poly([polar(r0, a, c), polar(r1, a, c), polar(r1, a, d), polar(r0, a, d)], V(Math.sin(a), 0, -Math.cos(a)), rev);
    if (j < ny - 1 && open(i, j + 1)) S.poly([polar(r0, a, d), polar(r0, b, d), polar(r1, b, d), polar(r1, a, d)], UP, rev);
    if (j && open(i, j - 1)) S.poly([polar(r0, a, c), polar(r0, b, c), polar(r1, b, c), polar(r1, a, c)], DOWN, rev);
  }
  return S.geo();
}

// keep the part of a polygon where f >= 0 (f is linear)
function clip(pts, f) {
  const out = [];
  pts.forEach((p, i) => {
    const q = pts[(i + 1) % pts.length], a = f(p), b = f(q);
    if (a >= 0) out.push(p);
    if (a * b < 0) out.push(V().lerpVectors(p, q, a / (a - b)));
  });
  return out.length > 2 ? out : null;
}
const inSlit = (p) => { const phi = Math.atan2(p.y, p.z); return Math.abs(p.x) < DOME.slit / 2 && phi > DOME.lo && phi < DOME.hi; };

// The hemisphere with its slit (which faces +z here) cut out exactly
function domeShell(R, side, color) {
  const S = new Soup(true), NA = 96, NP = 30, w = DOME.slit / 2, { lo, hi } = DOME;
  const pt = (i, j) => { const a = (i / NA) * Math.PI * 2, e = (j / NP) * Math.PI / 2; return V(Math.cos(a) * Math.cos(e) * R, Math.sin(e) * R, Math.sin(a) * Math.cos(e) * R); };
  const n = (v) => v.clone().normalize().multiplyScalar(side);
  for (let i = 0; i < NA; i++) for (let j = 0; j < NP; j++) {
    const q = [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)], P = j === NP - 1 ? q.slice(0, 3) : q;
    const mid = clip(P, (p) => w - p.x), strip = mid && clip(mid, (p) => p.x + w);
    const parts = [clip(P, (p) => p.x - w), clip(P, (p) => -p.x - w)];
    if (strip) parts.push(clip(strip, (p) => p.z * Math.sin(lo) - p.y * Math.cos(lo)), clip(strip, (p) => p.y * Math.cos(hi) - p.z * Math.sin(hi)));
    for (const s of parts) if (s) S.poly(s, n, (v) => color(v, i, j));
  }
  return S.geo();
}
// A bar following a circle of latitude or longitude on the dome, left out across the slit
function domeRib(path, R0, R1, half) {
  const S = new Soup();
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    if (inSlit(a) || inSlit(b)) continue;
    const t = V().subVectors(b, a).normalize(), s = V().crossVectors(t, a).normalize().multiplyScalar(half);
    const c = (p, r, k) => p.clone().multiplyScalar(r).addScaledVector(s, k);
    S.poly([c(a, R1, -1), c(b, R1, -1), c(b, R1, 1), c(a, R1, 1)], (v) => v.clone().normalize());
    S.poly([c(a, R0, -1), c(b, R0, -1), c(b, R0, 1), c(a, R0, 1)], (v) => v.clone().normalize().negate());
    for (const k of [-1, 1]) S.poly([c(a, R0, k), c(b, R0, k), c(b, R1, k), c(a, R1, k)], s.clone().multiplyScalar(k).normalize());
  }
  return S.p.length ? S.geo() : null;
}
// A bent strip along the slit's own circle (in the y-z plane) from phi0 to phi1, between x0 and x1
function slitArc(x0, x1, r0, r1, phi0, phi1) {
  const S = new Soup(), n = Math.ceil((phi1 - phi0) / 0.05), q = (x, r, f) => V(x, Math.sin(f) * r, Math.cos(f) * r), rn = (s) => (v) => V(0, v.y, v.z).normalize().multiplyScalar(s);
  for (let i = 0; i < n; i++) {
    const a = phi0 + (phi1 - phi0) * i / n, b = phi0 + (phi1 - phi0) * (i + 1) / n;
    S.poly([q(x0, r1, a), q(x1, r1, a), q(x1, r1, b), q(x0, r1, b)], rn(1)); S.poly([q(x0, r0, a), q(x1, r0, a), q(x1, r0, b), q(x0, r0, b)], rn(-1));
    S.poly([q(x0, r0, a), q(x0, r1, a), q(x0, r1, b), q(x0, r0, b)], V(-1, 0, 0)); S.poly([q(x1, r0, a), q(x1, r1, a), q(x1, r1, b), q(x1, r0, b)], V(1, 0, 0));
  }
  for (const [f, s] of [[phi0, 1], [phi1, -1]]) S.poly([q(x0, r0, f), q(x1, r0, f), q(x1, r1, f), q(x0, r1, f)], V(0, -Math.cos(f) * s, Math.sin(f) * s));
  return S.geo();
}

// Trapezoidal metal cladding, w wide and h high, facing +z
function cladding(w, h, pitch = 0.2, depth = 0.035) {
  const S = new Soup(), n = Math.round(w / pitch), p = w / n, xs = [];
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * p; xs.push([x, 0], [x + p * 0.4, 0], [x + p * 0.5, depth], [x + p * 0.9, depth]); }
  xs.push([w / 2, 0]);
  for (let i = 0; i < xs.length - 1; i++) { const [a, c] = xs[i], [b, d] = xs[i + 1]; S.poly([V(a, 0, c), V(b, 0, d), V(b, h, d), V(a, h, c)], V(c - d, 0, b - a).normalize()); }
  return S.geo();
}

// ---------------------------------------------------------------- pictures: posters, signs and screens
const canvasTex = (w, h, draw, linear) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); if (!linear) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
const quake = (t, seed) => { // ground motion: tremor with the odd volcanic earthquake
  const k = Math.floor(t / 5.7 + seed), s = Math.abs(Math.sin(k * 91.7 + seed) * 43758.5) % 1, u = (t / 5.7 + seed) % 1;
  return (noise2(t * 9, seed) * 0.22 + noise2(t * 23, seed + 5) * 0.12) + (s > 0.55 ? Math.exp(-u * 7) * Math.min(1, u * 30) * noise2(t * 31, seed + 9) * 3.2 * s : 0);
};
function helicorder(g, x, y, w, h, bg, cols, rows, seed, grid) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = bg; g.fillRect(x, y, w, h); g.fillStyle = grid;
  for (let i = 1; i < 12; i++) g.fillRect(x + w * i / 12, y, 1, h);
  g.lineWidth = 1;
  for (let r = 0; r < rows; r++) {
    g.strokeStyle = cols[r % cols.length]; g.beginPath();
    for (let i = 0; i <= w; i++) g[i ? 'lineTo' : 'moveTo'](x + i, y + h * (r + 0.5) / rows + quake(r * 14 + i * 0.045, seed) * h / rows * 0.9);
    g.stroke();
  }
  g.restore();
}
function contours(g, x, y, w, h, paper) { // the volcano's own map: contours, lava rings, the crater and the hazard zones
  const cx = x + w * 0.5, cy = y + h * 0.52, R = Math.min(w, h) * 0.46;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = paper; g.fillRect(x, y, w, h);
  const ring = (r, amp, seed) => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = (i % 90) / 90 * Math.PI * 2, q = r * (1 + amp * noise2(Math.cos(a) * 1.7 + seed, Math.sin(a) * 1.7)); g.lineTo(cx + Math.cos(a) * q * 1.15, cy + Math.sin(a) * q); } };
  for (const [r, c] of [[1, 'rgba(240,205,90,.35)'], [0.72, 'rgba(235,140,60,.4)'], [0.42, 'rgba(215,70,45,.45)']]) { ring(R * r, 0.3, 2); g.fillStyle = c; g.fill(); }
  g.strokeStyle = 'rgba(110,75,45,.75)';
  for (let i = 1; i < 17; i++) { g.lineWidth = i % 4 ? 0.7 : 1.6; ring(R * i / 15, 0.22, 2); g.stroke(); }
  g.strokeStyle = '#c22a12'; for (const [r, l] of [[0.72, 4], [0.54, 3.2], [0.42, 3]]) { g.lineWidth = l; ring(R * r, 0.04, 8); g.stroke(); }
  g.fillStyle = '#c22a12'; g.beginPath(); g.arc(cx, cy, R * 0.11, 0, 7); g.fill();
  g.fillStyle = '#14202c'; for (const [a, r] of [[4.7, 0.26], [0.6, 0.6], [2.4, 0.82], [3.6, 0.5], [5.5, 0.9]]) { const px = cx + Math.cos(a) * R * r, py = cy + Math.sin(a) * R * r; g.beginPath(); g.moveTo(px, py - 6); g.lineTo(px + 5, py + 4); g.lineTo(px - 5, py + 4); g.fill(); }
  g.restore();
}
// Paper, paint and signs, all in one picture. PRINT.x = [x, y, w, h] in pixels of 1024.
const PRINT = {
  map: [0, 0, 512, 400], strata: [512, 0, 300, 400], drum: [812, 0, 212, 256], notes: [812, 256, 212, 256],
  name: [0, 400, 812, 112], lava: [0, 512, 256, 256], hard: [256, 512, 256, 256], ext: [512, 512, 128, 256], hut: [640, 512, 384, 128], volt: [640, 640, 128, 128],
  gas: [768, 640, 256, 128], hazard: [0, 768, 512, 64], photo: [0, 832, 288, 192], photo2: [288, 832, 288, 192], keys: [576, 768, 256, 96], sheet: [576, 864, 160, 160],
};
const text = (g, s, x, y, font, color, align = 'center') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
function drawPrints(g) {
  g.fillStyle = '#ddd8cc'; g.fillRect(0, 0, 1024, 1024);
  { const [x, y, w, h] = PRINT.map; contours(g, x, y, w, h, '#e9e3cf'); text(g, 'BIG LION · GEOLOGICAL MAP 1:5 000', x + 14, y + 20, 'bold 18px sans-serif', '#2b2b2b', 'left'); g.strokeStyle = '#444'; g.lineWidth = 3; g.strokeRect(x + 4, y + 4, w - 8, h - 8); }
  { const [x, y, w, h] = PRINT.strata; g.fillStyle = '#f1ede2'; g.fillRect(x, y, w, h); text(g, 'ERUPTIVE HISTORY', x + w / 2, y + 22, 'bold 19px sans-serif', '#222');
    let q = y + 44; ['#6e6a66', '#a5442c', '#4b4745', '#8d8171', '#b98a4a', '#3a3534', '#7d5b4a', '#a39a8c', '#55201a'].forEach((c, i) => { const t = 22 + (i * 37) % 30; g.fillStyle = c; g.fillRect(x + 20, q, 130, t); g.fillStyle = '#444'; g.fillRect(x + 158, q + t / 2, 96 - (i * 17) % 40, 3); g.fillRect(x + 158, q + t / 2 + 7, 60, 2); q += t; }); }
  { const [x, y, w, h] = PRINT.drum; helicorder(g, x, y, w, h, '#f2efe6', ['#1c2f6e'], 26, 3, '#d8d2c2'); }
  { const [x, y, w, h] = PRINT.notes; g.fillStyle = '#9a7146'; g.fillRect(x, y, w, h); [['#f7f4ec', 12, 14, 80, 100], ['#fff1a0', 104, 20, 44, 44], ['#f7f4ec', 156, 12, 46, 66], ['#cfe6ff', 104, 78, 44, 44], ['#f7f4ec', 20, 128, 70, 96], ['#ffd0d0', 104, 136, 90, 60], ['#f7f4ec', 110, 204, 70, 42]].forEach(([c, a, b, p, q]) => { g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x + a + 2, y + b + 3, p, q); g.fillStyle = c; g.fillRect(x + a, y + b, p, q); g.fillStyle = '#667'; for (let k = 8; k < q - 6; k += 7) g.fillRect(x + a + 5, y + b + k, p - 10 - (k * 13) % 16, 1.5); }); }
  { const [x, y, w, h] = PRINT.name; g.fillStyle = '#1d3040'; g.fillRect(x, y, w, h); g.strokeStyle = '#d9dee0'; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, w - 14, h - 14); text(g, 'BIG LION VOLCANO OBSERVATORY', x + w / 2, y + 44, 'bold 43px sans-serif', '#eef2f2'); text(g, 'ANIMAL LAND GEOLOGICAL SURVEY  ·  ELEVATION 2,140 m', x + w / 2, y + 84, '21px sans-serif', '#b9c8cf'); }
  const warn = ([x, y, w, h], title, lines, pic) => { g.fillStyle = '#f2b70c'; g.fillRect(x, y, w, h); g.strokeStyle = '#111'; g.lineWidth = 6; g.strokeRect(x + 8, y + 8, w - 16, h - 16); text(g, title, x + w / 2, y + 36, 'bold 32px sans-serif', '#111'); lines.forEach((l, i) => text(g, l, x + w / 2, y + h - 50 + i * 24, 'bold 19px sans-serif', '#111')); pic?.(x + w / 2, y + h / 2 - 8); };
  warn(PRINT.lava, 'DANGER', ['ACTIVE LAVA', 'KEEP BEHIND THE ROPE'], (cx, cy) => { g.beginPath(); g.moveTo(cx, cy - 46); g.lineTo(cx + 54, cy + 42); g.lineTo(cx - 54, cy + 42); g.closePath(); g.lineWidth = 7; g.stroke(); g.fillStyle = '#111'; g.fillRect(cx - 4, cy - 14, 8, 28); g.beginPath(); g.arc(cx, cy + 28, 5, 0, 7); g.fill(); });
  warn(PRINT.hard, 'SITE RULES', ['GAS MASK AND HELMET', 'BEYOND THIS POINT'], (cx, cy) => { g.fillStyle = '#1b4fa0'; g.beginPath(); g.arc(cx, cy, 44, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 24, Math.PI, 0); g.fill(); g.fillRect(cx - 32, cy, 64, 8); });
  { const [x, y, w, h] = PRINT.ext; g.fillStyle = '#b3151b'; g.fillRect(x, y, w, h); text(g, 'FIRE', x + w / 2, y + 40, 'bold 34px sans-serif', '#fff'); g.fillStyle = '#fff'; g.fillRect(x + 46, y + 90, 36, 110); g.fillRect(x + 56, y + 72, 16, 18); }
  { const [x, y, w, h] = PRINT.hut; g.fillStyle = '#e6e8e6'; g.fillRect(x, y, w, h); text(g, 'SEISMIC VAULT', x + w / 2, y + 46, 'bold 38px sans-serif', '#1d2c38'); text(g, 'WALK SOFTLY: INSTRUMENTS RECORDING', x + w / 2, y + 92, 'bold 16px sans-serif', '#a02018'); }
  { const [x, y, w, h] = PRINT.volt; g.fillStyle = '#f2b70c'; g.fillRect(x, y, w, h); g.fillStyle = '#111'; g.beginPath(); [[70, 14], [36, 70], [60, 70], [50, 114], [94, 52], [68, 52]].forEach(([a, b]) => g.lineTo(x + a, y + b)); g.fill(); }
  { const [x, y, w, h] = PRINT.gas; g.fillStyle = '#e6e8e6'; g.fillRect(x, y, w, h); text(g, 'GENERATOR', x + w / 2, y + 44, 'bold 32px sans-serif', '#1d2c38'); text(g, 'DIESEL · NO NAKED FLAMES', x + w / 2, y + 88, 'bold 15px sans-serif', '#a02018'); }
  { const [x, y, w, h] = PRINT.hazard; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = '#e0ab10'; g.fillRect(x, y, w, h); g.fillStyle = '#16140f'; for (let i = -1; i < 9; i++) { g.beginPath(); g.moveTo(x + i * 64, y + h); g.lineTo(x + i * 64 + 32, y + h); g.lineTo(x + i * 64 + 96, y); g.lineTo(x + i * 64 + 64, y); g.fill(); } g.restore(); }
  [PRINT.photo, PRINT.photo2].forEach(([x, y, w, h], k) => { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, k ? '#6d8fb5' : '#0b0d18'); s.addColorStop(1, k ? '#d5dde2' : '#51180c'); g.fillStyle = s; g.fillRect(x, y, w, h); g.fillStyle = k ? '#4d5157' : '#120a09'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x + w * 0.38, y + h * 0.42); g.lineTo(x + w * 0.56, y + h * 0.42); g.lineTo(x + w, y + h); g.fill();
    for (let i = 0; i < 60; i++) { g.fillStyle = k ? `rgba(90,88,90,${0.1 + (i % 5) * 0.03})` : `rgba(255,${110 + i * 2},40,.13)`; g.beginPath(); g.arc(x + w * 0.47 + Math.sin(i * 5) * (6 + i * (k ? 1 : 0.4)), y + h * 0.42 - i * 1.25, k ? 6 + i * 0.3 : 5, 0, 7); g.save(); g.clip(); g.restore(); g.fill(); } g.strokeStyle = '#f4f2ec'; g.lineWidth = 8; g.strokeRect(x + 4, y + 4, w - 8, h - 8); });
  { const [x, y, w, h] = PRINT.keys; g.fillStyle = '#17191c'; g.fillRect(x, y, w, h); for (let r = 0; r < 5; r++) for (let i = 0; i < 16; i++) { g.fillStyle = (i * 7 + r) % 11 ? '#34383e' : '#4a4f57'; g.fillRect(x + 7 + i * 15.2, y + 8 + r * 16.5, 12.5, 13.5); } }
  { const [x, y, w, h] = PRINT.sheet; g.fillStyle = '#f3f0e8'; g.fillRect(x, y, w, h); g.fillStyle = '#556'; for (let k = 14; k < h - 10; k += 9) g.fillRect(x + 12, y + k, w - 26 - (k * 29) % 50, 2); }
}
// Screens (they glow). SCREEN.x = [x, y, w, h]
const SCREEN = { heli: [0, 0, 512, 288], spec: [512, 0, 512, 288], heat: [0, 288, 512, 288], map: [512, 288, 512, 288], log: [0, 576, 512, 288], rackA: [512, 576, 256, 448], rackB: [768, 576, 256, 448] };
function drawScreens(g) {
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
  { const [x, y, w, h] = SCREEN.heli; helicorder(g, x, y, w, h, '#05090c', ['#48c7ff', '#ff6a55', '#7be07a', '#e8c74e'], 18, 7, '#0f1c22'); }
  { const [x, y, w, h] = SCREEN.spec, d = g.createImageData(w, h); // tremor energy by frequency
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const f = 1 - j / h, e = THREE.MathUtils.clamp(0.95 * Math.exp(-f * 3.6) + 0.35 * fbm(i * 0.05, f * 9, 3, 4) + (Math.sin(i * 0.071) > 0.93 ? 0.55 * Math.exp(-f * 1.4) : 0) + 0.12 * noise2(i * 0.6, j * 0.5), 0, 1), k = (j * w + i) * 4; d.data[k] = 255 * Math.min(1, e * 2.1 - 0.35); d.data[k + 1] = 255 * Math.max(0, e * 1.9 - 0.75); d.data[k + 2] = 255 * Math.max(0, 0.42 * Math.sin(e * 3.4)); d.data[k + 3] = 255; }
    g.putImageData(d, x, y); }
  { const [x, y, w, h] = SCREEN.heat, d = g.createImageData(w, h); // the thermal camera on the crater rim
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const u = (i / w - 0.5) * 2.2, v = (j / h - 0.62) * 3, r = Math.hypot(u, v), e = THREE.MathUtils.clamp((r < 0.85 ? 0.62 + 0.5 * fbm(i * 0.03, j * 0.05, 4, 8) : 0.3 * Math.exp(-(r - 0.85) * 3) + 0.1) + (j < h * 0.45 ? 0.35 * Math.exp(-((u + fbm(j * 0.02, 3, 2) * 0.3) ** 2) * 14) : 0), 0, 1), k = (j * w + i) * 4; d.data[k] = 255 * Math.min(1, e * 1.7); d.data[k + 1] = 255 * Math.max(0, e * 1.8 - 0.8); d.data[k + 2] = 255 * Math.max(0.12 * (1 - e), e > 0.85 ? (e - 0.85) * 6 : 0.55 * Math.sin(e * 5)); d.data[k + 3] = 255; }
    g.putImageData(d, x, y); text(g, 'THERMAL · CRATER W · MAX 1147 °C', x + 12, y + 18, '15px monospace', '#fff', 'left'); }
  { const [x, y, w, h] = SCREEN.map; contours(g, x, y, w, h, '#22303a'); }
  { const [x, y, w, h] = SCREEN.log; g.fillStyle = '#071007'; g.fillRect(x, y, w, h); ['BLVO MONITORING            24 DEC 01:02', '', 'TREMOR   RSAM  412   RISING', 'SO2      3180 t/d    HIGH', 'TILT N   +14.2 urad', 'LAKE     -31 m', 'STN 01 OK   STN 02 OK   STN 03 OK', 'STN 04 -- NO DATA', '', 'ALERT LEVEL: ORANGE'].forEach((s, i) => text(g, s, x + 18, y + 26 + i * 27, '19px monospace', i === 9 ? '#ff9a30' : i === 7 ? '#ff5a4a' : '#7fe08a', 'left')); }
  for (const [x, y, w, h] of [SCREEN.rackA, SCREEN.rackB]) for (let r = 0; r < 14; r++) for (let i = 0; i < 12; i++) { const s = Math.abs(Math.sin(r * 12.9 + i * 78.2 + x) * 43758.5) % 1; if (s < 0.38) { g.fillStyle = s < 0.24 ? '#35ff6a' : s < 0.33 ? '#ffb020' : '#48a0ff'; g.fillRect(x + 20 + i * 18, y + 18 + r * 31, 5, 4); } }
}
let prints = null, screens = null;
const printMat = () => (prints ||= new THREE.MeshStandardMaterial({ map: canvasTex(1024, 1024, drawPrints), roughness: 0.75, side: THREE.DoubleSide }));
const screenMat = () => (screens ||= new THREE.MeshStandardMaterial({ color: '#020304', emissive: '#ffffff', emissiveMap: canvasTex(1024, 1024, drawScreens), emissiveIntensity: 1.15, roughness: 0.18 }));
function tile(w, h, [x, y, a, b]) { // a plane showing one tile of a picture
  const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getX(i) * a) / 1024, 1 - (y + (1 - uv.getY(i)) * b) / 1024);
  return g;
}

// ---------------------------------------------------------------- materials
const X = {
  galv: () => surface('metal', { color: '#8d949a', roughness: 0.75, metalness: 0.75 }),
  dark: () => surface('metal', { color: '#33383d', roughness: 0.8, metalness: 0.55 }),
  grey: () => surface('metal', { color: '#8f959a', roughness: 1.1, metalness: 0.15 }),       // painted steel
  cream: () => surface('metal', { color: '#c9c5b8', roughness: 1.0, metalness: 0.1 }),
  blue: () => surface('metal', { color: '#27486b', roughness: 0.9, metalness: 0.2 }),
  yellow: () => surface('metal', { color: '#d79a12', roughness: 0.95, metalness: 0.1 }),
  red: () => surface('metal', { color: '#a3161a', roughness: 0.7, metalness: 0.1 }),
  tube: () => surface('metal', { color: '#e4e6e6', roughness: 0.7, metalness: 0.1, physical: { clearcoat: 0.6, clearcoatRoughness: 0.25 } }),
  concrete: () => surface('plaster', { color: '#8c8780', scale: 2.4, normal: 1.6 }),
  desk: () => surface('detail', { color: '#b9b4a8', scale: 1.1, roughness: 0.7 }),
  black: () => mat('#101214', { roughness: 0.55 }),
};

// puts parts into a group standing at (x, y, z), turned by ry
function kit(B, x, y, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; B.scene.add(g);
  const put = (geo, m, px = 0, py = 0, pz = 0, rx = 0, r2 = 0, rz = 0, parent = g) => { const o = new THREE.Mesh(geo, m); o.position.set(px, py, pz); o.rotation.set(rx, r2, rz); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d, m, ...at) => put(new THREE.BoxGeometry(w, h, d), m, ...at);
  const cyl = (r0, r1, h, m, ...at) => put(new THREE.CylinderGeometry(r0, r1, h, r0 > 0.3 ? 40 : 14), m, ...at);
  // a round bar from a to b
  const bar = (a, b, r, m, parent) => { const d = V().subVectors(b, a), o = put(new THREE.CylinderGeometry(r, r, d.length(), 8), m, ...V().addVectors(a, b).multiplyScalar(0.5).toArray(), 0, 0, 0, parent); o.quaternion.setFromUnitVectors(UP, d.normalize()); return o; };
  const cable = (pts, r, m) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 6, r, 6), m);
  return { g, put, box, cyl, bar, cable };
}

// ================================================================ the observatory
export function observatory(B, ox, oy, oz) {
  const K = kit(B, ox, oy, oz), { put, box, cyl, bar, cable } = K, half = (deg) => deg * D;
  const doorHalf = Math.asin(DOOR.half / DRUM.out);
  const door = { a0: 90 * D - doorHalf, a1: 90 * D + doorHalf, y0: -1, y1: DOOR.h };
  const wins = WINDOWS.map((a) => ({ a0: half(a - WIN.half), a1: half(a + WIN.half), y0: WIN.y0, y1: WIN.y1 }));
  const post = (deg, r, w, d, h, y0 = 0) => B.oblock(ox + Math.cos(deg * D) * r, oz + Math.sin(deg * D) * r, w, d, Math.PI / 2 - deg * D, oy + y0, oy + y0 + h, false, 'metal'); // solid thing against the wall, w along it

  // ---- drum: white paint, sooty at the foot and streaked where ash has washed down from the cornice and sills
  const paint = (v) => {
    const a = Math.atan2(v.z, v.x), s = noise2(a * 22, v.y * 0.25, 3), broad = fbm(a * 3, v.y * 0.7, 3, 5);
    let k = 1 - 0.5 * Math.exp(-v.y * 1.7) - 0.5 * Math.max(0, s) * THREE.MathUtils.smoothstep(v.y, 0.4, 3.8) - 0.2 * broad;
    for (const w of wins) if (v.y < w.y0 && a > w.a0 - 0.01 && a < w.a1 + 0.01) k -= 0.4 * Math.max(0, 0.4 + noise2(a * 60, 1)) * (v.y / w.y0);
    return new THREE.Color(0.74 * k, 0.72 * k ** 1.05, 0.67 * k ** 1.15);
  };
  const cream = new THREE.Color(0.86, 0.84, 0.77), dado = new THREE.Color(0.27, 0.37, 0.38), line = new THREE.Color(0.12, 0.16, 0.17);
  const inside = (v) => (v.y < 0.95 ? dado : v.y < 1.05 ? line : cream).clone().multiplyScalar(0.94 + 0.1 * fbm(v.x, v.y + v.z, 2, 2));
  put(drumWall(DRUM.in, DRUM.out, DRUM.top, [door, ...wins], paint, inside), surface('plaster', { vertexColors: true, scale: 2.2, normal: 1.5 }));
  const conc = X.concrete(), galv = X.galv(), dark = X.dark();
  for (const [r1, y0, y1, m] of [[6.92, -0.6, 0.42, conc]]) put(arc(6.7, r1, y0, y1, door.a1 + 0.02, door.a0 - 0.02 + Math.PI * 2), m);
  put(arc(6.7, 6.95, 3.82, 4.14, 0, Math.PI * 2), conc);
  // the wall is solid all round but for the door
  const N = 40;
  for (let i = 0; i < N; i++) {
    const a0 = door.a1 + (Math.PI * 2 - 2 * doorHalf) * i / N, a1 = door.a1 + (Math.PI * 2 - 2 * doorHalf) * (i + 1) / N, a = (a0 + a1) / 2, r = (DRUM.in + DRUM.out) / 2;
    B.oblock(ox + Math.cos(a) * r, oz + Math.sin(a) * r, 2 * r * Math.sin((a1 - a0) / 2) + 0.05, 0.42, Math.PI / 2 - a, oy - 1, oy + 4.4, true, 'stone');
  }
  B.oblock(ox, oz + 6.5, 2.6, 0.42, 0, oy + DOOR.h, oy + 4.4, true, 'stone');
  // the dome, in rings, for the camera and for bolts
  for (let j = 0; j < 4; j++) for (let i = 0; i < 20; i++) {
    const e = (j + 0.5) * 20 * D, a = (i + 0.5) / 20 * Math.PI * 2, r = Math.cos(e) * DOME.R - 0.1, y = oy + DOME.y;
    B.oblock(ox + Math.cos(a) * r, oz + Math.sin(a) * r, 2 * r * Math.tan(Math.PI / 20) + 0.1, 0.5 + j * 0.35, Math.PI / 2 - a, y + Math.sin(j * 20 * D) * DOME.R, y + Math.sin((j + 1) * 20 * D) * DOME.R, true, 'metal');
  }
  B.block(ox - 2.6, oy + DOME.y + 6.5, oz - 2.6, ox + 2.6, oy + DOME.y + 7, oz + 2.6, true, 'metal');

  // ---- windows: steel frames, a mullion and a transom, thin dark glass, a drip sill
  const glass = new Soup();
  for (const w of wins) {
    const am = (w.a0 + w.a1) / 2, bw = 0.055, r = 6.58;
    for (const y of [w.y0, w.y1 - bw, w.y0 + 0.86]) put(arc(r - 0.03, r + 0.03, y, y + bw, w.a0, w.a1, 0.05), dark);
    for (const a of [w.a0 + 0.004, am, w.a1 - 0.004]) put(arc(r - 0.03, r + 0.03, w.y0, w.y1, a - 0.004, a + 0.004), dark);
    put(arc(6.55, 6.88, w.y0 - 0.07, w.y0, w.a0 - 0.02, w.a1 + 0.02, 0.05), conc);
    for (let i = 0; i < 4; i++) { const a = w.a0 + (w.a1 - w.a0) * i / 4, b = w.a0 + (w.a1 - w.a0) * (i + 1) / 4; glass.poly([polar(r, a, w.y0), polar(r, b, w.y0), polar(r, b, w.y1), polar(r, a, w.y1)], radial()); }
  }
  const pane = put(glass.geo(), new THREE.MeshPhysicalMaterial({ color: '#8fa0a4', transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0, side: THREE.DoubleSide, depthWrite: false }));
  pane.castShadow = false;
  // from outside the lit room shows through them (one-sided: from inside you see the night)
  const lit = put(glass.geo(), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 0.82, 0.36), transparent: true, opacity: 0.42, depthWrite: false }));
  lit.castShadow = lit.receiveShadow = false; lit.renderOrder = 1;

  // ---- the doorway: a steel double door hooked back against the wall, canopy, lamps and name board
  const hz = Math.sin(door.a0) * 6.72, blue = X.blue();
  for (const s of [-1, 1]) {
    box(0.09, DOOR.h, 0.42, dark, s * (DOOR.half - 0.02), DOOR.h / 2, hz - 0.1);
    const leaf = new THREE.Group(); leaf.position.set(s * (DOOR.half + 0.02), 0, hz + 0.16); leaf.rotation.y = s * 158 * D; K.g.add(leaf); // leaf.x runs from the hinge towards the middle
    const part = (w, h, d, m, x, y, z) => put(new THREE.BoxGeometry(w, h, d), m, -s * x, y, z, 0, 0, 0, leaf);
    part(1.18, 0.95, 0.055, blue, 0.6, 0.5, 0); part(1.18, 0.6, 0.055, blue, 0.6, 2.18, 0); part(0.4, 0.92, 0.055, blue, 0.2, 1.43, 0); part(0.4, 0.92, 0.055, blue, 0.99, 1.43, 0);
    part(0.4, 0.92, 0.015, mat('#0c1216', { roughness: 0.1 }), 0.6, 1.43, 0); part(1.1, 0.2, 0.065, galv, 0.6, 0.16, 0); part(0.8, 0.045, 0.14, galv, 0.6, 1.02, 0);
    const c = Math.cos(leaf.rotation.y), q = Math.sin(leaf.rotation.y);
    B.oblock(ox + leaf.position.x - s * 0.6 * c, oz + leaf.position.z + s * 0.6 * q, 1.18, 0.1, leaf.rotation.y, oy, oy + 2.5, false, 'metal');
  }
  box(DOOR.half * 2 + 0.1, 0.1, 0.42, dark, 0, DOOR.h - 0.02, 6.55);
  box(2.4, 0.03, 0.9, dark, 0, 0.025, 6.6);
  box(3.5, 0.12, 1.55, conc, 0, 2.86, 7.35); box(3.56, 0.2, 0.05, dark, 0, 2.84, 8.14); for (const s of [-1, 1]) { box(0.05, 0.2, 1.5, dark, s * 1.77, 2.84, 7.4); bar(V(s * 1.7, 2.92, 7.8), V(s * 1.7, 3.75, 6.6), 0.02, galv); }
  B.block(ox - 1.75, oy + 2.8, oz + 6.6, ox + 1.75, oy + 2.95, oz + 8.12, true, 'stone');
  box(3.7, 0.56, 0.05, dark, 0, 3.25, 7.95); put(tile(3.64, 0.5, PRINT.name), printMat(), 0, 3.25, 7.98); for (const s of [-1, 0, 1]) bar(V(s * 1.5, 3.4, 7.92), V(s * 1.5, 2.92, 7.45), 0.02, galv); // the name board stands on the canopy
  const lampOn = glow('#ffdcae', 5);
  const bulkhead = (x, y, z, ry) => { const G = kit(B, ox + x, oy + y, oz + z, ry); G.box(0.24, 0.13, 0.1, dark, 0, 0, 0.05); G.box(0.19, 0.085, 0.05, lampOn, 0, 0, 0.09); G.box(0.27, 0.02, 0.2, dark, 0, 0.09, 0.09); };
  const light = (color, i, dist, x, y, z) => { const l = new THREE.PointLight(color, i, dist, 1.5); l.position.set(ox + x, oy + y, oz + z); B.scene.add(l); return l; };
  box(0.9, 0.05, 0.16, dark, 0, 2.78, 7.4); box(0.8, 0.02, 0.1, lampOn, 0, 2.75, 7.4);
  light('#ffd9a8', 11, 11, 0, 2.5, 7.7);
  for (const deg of [-12, 192, 270]) { const p = polar(6.76, deg * D); bulkhead(p.x, 3.0, p.z, Math.PI / 2 - deg * D); const q = polar(7.5, deg * D); light('#ffcf98', 6, 9, q.x, 2.9, q.z); }
  // Christmas lights along the edge of the canopy, on their wire
  B.lights(V(ox - 1.72, oy + 2.8, oz + 8.2), V(ox + 1.72, oy + 2.8, oz + 8.2), 13, 0.12);
  cable(Array.from({ length: 9 }, (_, i) => V(-1.72 + 3.44 * i / 8, 2.86 - Math.sin(i / 8 * Math.PI) * 0.12, 8.2)), 0.008, X.black());
  // notices, extinguisher and a junction box beside the door
  const onWall = (deg, y, w, h, rect, r = 6.8) => { const p = polar(r, deg * D, y); return put(tile(w, h, rect), printMat(), p.x, p.y, p.z, 0, Math.PI / 2 - deg * D + (r < 6.5 ? Math.PI : 0)); };
  onWall(69, 1.65, 0.55, 0.55, PRINT.hard, 6.84); onWall(58, 1.3, 0.3, 0.3, PRINT.volt, 7.03);
  { const p = polar(6.86, 58 * D, 1.3); box(0.5, 0.7, 0.3, X.grey(), p.x, p.y, p.z, 0, Math.PI / 2 - 58 * D); cable([V(p.x, 1.65, p.z), V(p.x, 2.6, p.z), polar(6.8, 57 * D, 3.8)], 0.025, galv); }

  // ---- a steel gallery round the foot of the dome, on brackets, with a caged ladder up to it
  put(arc(6.9, 7.72, 4.13, 4.18, 0, Math.PI * 2), dark); put(arc(7.7, 7.76, 4.05, 4.24, 0, Math.PI * 2), galv);
  for (const [y, r] of [[5.2, 0.026], [4.72, 0.016]]) put(new THREE.TorusGeometry(7.68, r, 6, 96), galv, 0, y, 0, Math.PI / 2);
  for (let i = 0; i < 32; i++) {
    const a = i / 32 * Math.PI * 2; bar(polar(7.68, a, 4.18), polar(7.68, a, 5.2), 0.02, galv);
    if (i % 2) { bar(polar(6.75, a, 3.45), polar(7.6, a, 4.12), 0.03, dark); bar(polar(6.75, a, 4.08), polar(7.7, a, 4.08), 0.035, dark); }
  }
  {
    const L = kit(B, ox + Math.cos(-0.95) * 7.0, oy, oz + Math.sin(-0.95) * 7.0, Math.PI / 2 + 0.95); // faces outward (+z)
    for (const s of [-1, 1]) L.bar(V(s * 0.24, 0.05, 0.2), V(s * 0.24, 5.2, 0.2), 0.024, galv);
    for (let y = 0.3; y < 4.3; y += 0.3) L.bar(V(-0.24, y, 0.2), V(0.24, y, 0.2), 0.013, galv);
    for (let y = 2.3; y < 4.1; y += 0.6) L.put(new THREE.TorusGeometry(0.36, 0.014, 5, 20, Math.PI), galv, 0, y, 0.24, Math.PI / 2);
    for (const a of [0.5, Math.PI / 2, Math.PI - 0.5]) L.bar(V(Math.cos(a) * 0.36, 2.3, 0.24 + Math.sin(a) * 0.36), V(Math.cos(a) * 0.36, 4.1, 0.24 + Math.sin(a) * 0.36), 0.012, galv);
    B.oblock(ox + Math.cos(-0.95) * 7.15, oz + Math.sin(-0.95) * 7.15, 0.55, 0.3, Math.PI / 2 + 0.95, oy, oy + 4.1, false, 'metal');
  }
  // downpipes from the cornice
  for (const deg of [20, 128, 236]) { const p = polar(6.84, deg * D); bar(V(p.x, 0.1, p.z), V(p.x, 3.9, p.z), 0.045, X.grey()); for (const y of [0.8, 2.2, 3.5]) cyl(0.06, 0.06, 0.04, dark, p.x, y, p.z); }

  // ---- the dome: overlapping steel gores, dulled by ash and gas; frames, shutter and drive inside
  const R = DOME.R, dome = kit(B, ox, oy + DOME.y, oz, FACING), white = new THREE.Color();
  const skin = (v, i, j) => {
    const gore = Math.floor(i / 4), e = Math.asin(THREE.MathUtils.clamp(v.y / R, 0, 1)), a = Math.atan2(v.z, v.x);
    const soot = Math.max(0, fbm(a * 7, e * 1.6, 4, 12)) * 0.55 + Math.max(0, noise2(a * 34, e * 0.9, 6)) * 0.45 * (1 - e * 0.5) + 0.12 * THREE.MathUtils.smoothstep(e, 0.7, 1.5);
    const k = (0.9 + 0.1 * Math.abs(Math.sin(gore * 51.3 + Math.floor(j / 10) * 17.1))) * (1 - soot);
    return white.setRGB(0.72 * k, 0.72 * k ** 1.06, 0.71 * k ** 1.14).clone();
  };
  dome.put(domeShell(R, 1, skin), surface('metal', { vertexColors: true, metalness: 0.25, roughness: 0.95, scale: 2.2, normal: 0.7 }));
  dome.put(domeShell(R - 0.06, -1, () => new THREE.Color(0.36, 0.38, 0.4)), surface('metal', { vertexColors: true, metalness: 0.2, roughness: 1.15, scale: 1.8 }));
  const meridian = (a, n = 30) => Array.from({ length: n }, (_, j) => { const e = j / (n - 1) * 87 * D; return V(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); });
  const parallel = (e, n = 120) => Array.from({ length: n + 1 }, (_, i) => V(Math.cos(i / n * Math.PI * 2) * Math.cos(e), Math.sin(e), Math.sin(i / n * Math.PI * 2) * Math.cos(e)));
  const rib = (p, r0, r1, w, m) => { const g = domeRib(p, r0, r1, w); if (g) dome.put(g, m); };
  const seam = surface('metal', { color: '#a9aba9', metalness: 0.3, roughness: 0.95 }), frame = surface('metal', { color: '#5d646a', metalness: 0.4, roughness: 1 });
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; rib(meridian(a), R - 0.01, R + 0.028, 0.018, seam); if (i % 2) rib(meridian(a), R - 0.24, R - 0.06, 0.035, frame); }
  for (const e of [30, 60]) { rib(parallel(e * D), R - 0.01, R + 0.02, 0.025, seam); rib(parallel(e * D), R - 0.2, R - 0.06, 0.03, frame); }
  const w2 = DOME.slit / 2, rs = Math.sqrt(R * R - w2 * w2), panel = surface('metal', { color: '#c2c3c0', metalness: 0.25, roughness: 0.95, scale: 2.2 });
  for (const s of [-1, 1]) dome.put(slitArc(Math.min(s * w2, s * (w2 + 0.17)), Math.max(s * w2, s * (w2 + 0.17)), rs - 0.3, rs + 0.2, 4 * D, 178 * D), seam);
  dome.put(slitArc(-w2 - 0.22, w2 + 0.22, R + 0.2, R + 0.26, DOME.hi - 5 * D, 174 * D), panel); // the shutter, run back over the top
  for (let f = DOME.hi; f < 174 * D; f += 12 * D) dome.put(slitArc(-w2 - 0.22, w2 + 0.22, R + 0.26, R + 0.32, f, f + 0.9 * D), seam);
  for (const f of [DOME.lo - 0.02, DOME.hi]) dome.put(slitArc(-w2, w2, R - 0.24, R + 0.08, f, f + 0.03), seam);
  dome.put(new THREE.CylinderGeometry(R + 0.05, R + 0.09, 0.34, 96, 1, true), panel, 0, -0.03, 0);
  // the ring it turns on: rail, wheels, toothed rack and drive motors
  put(arc(6.42, 6.78, 4.2, 4.26, 0, Math.PI * 2), dark); put(arc(6.5, 6.62, 4.42, 4.62, 0, Math.PI * 2), frame);
  for (let i = 0; i < 20; i++) { const p = polar(6.56, i / 20 * Math.PI * 2, 4.34); cyl(0.085, 0.085, 0.09, galv, p.x, p.y, p.z, Math.PI / 2, 0, i / 20 * Math.PI * 2 + Math.PI / 2); }
  for (const deg of [265, 25, 145]) { const p = polar(6.2, deg * D, 4.1); box(0.42, 0.3, 0.3, X.blue(), p.x, p.y, p.z, 0, Math.PI / 2 - deg * D); cyl(0.12, 0.12, 0.34, dark, p.x, p.y - 0.26, p.z); }

  // ---------------------------------------------------------------- inside
  const floor = new THREE.Mesh(new THREE.CircleGeometry(DRUM.in + 0.05, 64), surface('plaster', { color: '#5d6466', scale: 3, normal: 0.5, roughness: 0.62 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(ox, oy + 0.02, oz); floor.receiveShadow = true; B.scene.add(floor);
  put(arc(DRUM.in - 0.03, DRUM.in, 0.02, 0.14, door.a1, door.a0 + Math.PI * 2), dark);
  { // hazard stripes painted round the pier
    const S = [], U = [], I = [], n = 72, [hx, hy, hw, hh] = PRINT.hazard;
    for (let i = 0; i < n; i++) { for (const q of [0, 1]) for (const [r, v] of [[1.55, 0], [1.72, 1]]) { const p = polar(r, (i + q) / n * Math.PI * 2, 0.026); S.push(p.x, p.y, p.z); U.push((hx + 1 + (i % 8 + q) / 8 * (hw - 2)) / 1024, 1 - (hy + 4 + v * (hh - 8)) / 1024); } const k = i * 4; I.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(S, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals();
    put(g, printMat()).castShadow = false;
  }
  // light fittings on the wall, a cable tray above them, conduit drops
  const strip = glow('#ffe9cc', 2.6);
  for (const deg of [-50, -14, 18, 50, 128, 166, 190, 222, 254, 286]) { const p = polar(6.3, deg * D, 3.45), ry = Math.PI / 2 - deg * D; box(1.24, 0.07, 0.14, X.cream(), p.x, p.y, p.z, 0, ry); const q = polar(6.24, deg * D, 3.42); box(1.16, 0.045, 0.06, strip, q.x, q.y - 0.03, q.z, 0, ry); }
  for (const deg of [-45, 45, 180, 270]) { const p = polar(3.7, deg * D); light('#ffddb0', 5.6, 12, p.x, 3.25, p.z).userData.room = true; }
  put(arc(6.12, 6.34, 3.0, 3.02, 0, Math.PI * 2), galv); for (const r of [6.12, 6.33]) put(arc(r, r + 0.012, 3.0, 3.08, 0, Math.PI * 2), galv);
  const wires = [mat('#15171a', { roughness: 0.7 }), mat('#7c1f1a', { roughness: 0.7 }), mat('#1f3d6b', { roughness: 0.7 })];
  for (let k = 0; k < 5; k++) put(new THREE.TorusGeometry(6.17 + k * 0.035, 0.013, 5, 80), wires[k % 3], 0, 3.035, 0, Math.PI / 2);
  for (const deg of [-24, 8, 168, 177, 186, 280, 300]) { const p = polar(6.32, deg * D); bar(V(p.x, 1.0, p.z), V(p.x, 3.0, p.z), 0.014, wires[0]); }

  telescope(B, ox, oy, oz);

  // ---- the control desk: a curved bench along the east wall with five screens
  const deskM = X.desk(), black = X.black(), a0 = -40 * D, a1 = 40 * D;
  put(arc(4.95, 5.75, 0.72, 0.76, a0, a1), deskM); put(arc(5.6, 5.64, 0.1, 0.72, a0, a1), X.grey()); put(arc(4.95, 4.99, 0.66, 0.72, a0, a1), dark);
  for (let i = 0; i <= 4; i++) { const a = a0 + (a1 - a0) * i / 4, p = polar(5.3, a, 0.36); box(0.05, 0.72, 0.66, X.grey(), p.x, p.y, p.z, 0, Math.PI / 2 - a); }
  for (let i = 0; i < 6; i++) post(-33.3 + i * 13.3, 5.35, 1.3, 0.8, 1.1);
  const facing = (deg, r, y = 0) => { const p = polar(r, deg * D, y); return kit(B, ox + p.x, oy + p.y, oz + p.z, -Math.PI / 2 - deg * D); }; // +z towards the middle of the room
  [['spec', -30], ['heli', -17], ['heat', -4], ['map', 9], ['log', 22]].forEach(([pic, deg], i) => {
    const S = facing(deg, 5.45, 0.76), big = i === 1 || i === 2 ? 1.12 : 1, w = 0.74 * big, h = 0.42 * big;
    S.box(0.24, 0.015, 0.18, black, 0, 0.008, 0); S.box(0.05, 0.3, 0.03, black, 0, 0.15, -0.04); S.box(w + 0.03, h + 0.03, 0.035, black, 0, 0.2 + h / 2, 0, -0.06); S.put(tile(w, h, SCREEN[pic]), screenMat(), 0, 0.2 + h / 2, 0.021, -0.06);
    S.put(tile(0.42, 0.15, PRINT.keys), printMat(), 0, 0.022, 0.27, -Math.PI / 2 + 0.04); S.box(0.44, 0.018, 0.16, black, 0, 0.01, 0.27); S.box(0.06, 0.025, 0.1, black, 0.32, 0.012, 0.27);
  });
  { // the clutter of a night shift: papers, mugs, a radio, a desk lamp
    const paper = (deg, r, y, rot) => { const S = facing(deg, r, y); S.put(tile(0.21, 0.29, PRINT.sheet), printMat(), 0, 0.004, 0, -Math.PI / 2, 0, rot).castShadow = false; };
    paper(-37, 5.2, 0.762, 0.3); paper(-36, 5.24, 0.766, -0.2); paper(15.5, 5.15, 0.762, 0.5); paper(31, 5.2, 0.762, -0.3); paper(33, 5.3, 0.766, 0.2);
    for (const [deg, c] of [[-23.5, '#b9382c'], [3, '#e9e4d6'], [28, '#2f5a77']]) { const S = facing(deg, 5.12, 0.76), m = mat(c, { roughness: 0.35 }); S.cyl(0.042, 0.038, 0.1, m, 0, 0.05, 0); S.put(new THREE.TorusGeometry(0.028, 0.007, 6, 12), m, 0.045, 0.05, 0); S.cyl(0.036, 0.036, 0.004, mat('#1c0f08', { roughness: 0.2 }), 0, 0.099, 0); }
    const rad = facing(36, 5.5, 0.76); rad.box(0.36, 0.13, 0.26, dark, 0, 0.065, 0); rad.box(0.1, 0.04, 0.01, glow('#ff8a2a', 1.4), -0.08, 0.085, 0.131); rad.cyl(0.02, 0.02, 0.02, galv, 0.06, 0.07, 0.135, Math.PI / 2); rad.cable([V(0.12, 0.05, 0.14), V(0.2, 0.01, 0.24), V(0.3, 0.02, 0.2), V(0.34, 0.03, 0.12)], 0.007, black);
    const lamp = facing(-38.5, 5.5, 0.76); lamp.cyl(0.08, 0.09, 0.02, dark, 0, 0.01, 0); lamp.bar(V(0, 0.02, 0), V(0, 0.36, -0.1), 0.01, dark); lamp.bar(V(0, 0.36, -0.1), V(0.05, 0.46, 0.18), 0.01, dark); lamp.cyl(0.03, 0.08, 0.1, X.red(), 0.05, 0.43, 0.2); lamp.cyl(0.06, 0.06, 0.01, glow('#ffd9a0', 4), 0.05, 0.38, 0.2);
  }
  for (const [deg, turn, r] of [[-22, 0.4, 4.45], [4, -0.3, 4.5], [27, 2.4, 4.35]]) chair(B, facing(deg, r), turn, ox + Math.cos(deg * D) * r, oy, oz + Math.sin(deg * D) * r);

  // ---- north: a workbench with two drum seismographs still drawing, rock samples and a microscope; maps above
  { const b0 = 266 * D, b1 = 311 * D;
    put(arc(5.1, 5.85, 0.84, 0.9, b0, b1), M.wood('#a8835e')); put(arc(5.1, 5.15, 0.7, 0.84, b0, b1), X.grey()); put(arc(5.15, 5.85, 0.22, 0.25, b0, b1), X.grey());
    for (const a of [b0 + 0.01, (b0 + b1) / 2, b1 - 0.01]) for (const r of [5.18, 5.8]) { const p = polar(r, a); bar(V(p.x, 0, p.z), V(p.x, 0.84, p.z), 0.03, X.grey()); }
    for (let i = 0; i < 4; i++) post(271.6 + i * 11.3, 5.5, 1.12, 0.74, 1.2); }
  for (const deg of [273, 284]) {
    const S = facing(deg, 5.42, 0.9); S.box(0.62, 0.07, 0.36, X.grey(), 0, 0.035, 0); for (const s of [-1, 1]) S.box(0.03, 0.26, 0.2, X.grey(), s * 0.28, 0.18, -0.03);
    const g = new THREE.CylinderGeometry(0.125, 0.125, 0.48, 40, 1, true), uv = g.attributes.uv, [x, y, w, h] = PRINT.drum; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x + uv.getY(i) * w) / 1024, 1 - (y + uv.getX(i) * h) / 1024);
    const spin = new THREE.Group(); spin.position.set(0, 0.21, -0.03); spin.rotation.z = Math.PI / 2; S.g.add(spin); S.put(g, printMat(), 0, 0, 0, 0, 0, 0, spin); S.put(new THREE.CylinderGeometry(0.122, 0.122, 0.485, 32), black, 0, 0, 0, 0, 0, 0, spin);
    const pen = new THREE.Group(); S.g.add(pen); S.box(0.5, 0.02, 0.02, galv, 0, 0.2, 0.14); S.put(new THREE.BoxGeometry(0.05, 0.05, 0.06), dark, 0, 0.21, 0.145, 0, 0, 0, pen); S.put(new THREE.BoxGeometry(0.006, 0.006, 0.05), X.red(), 0, 0.215, 0.1, 0, 0, 0, pen);
    spin.userData.update = (t) => { spin.rotation.x = t * 0.12; pen.position.x = ((t * 0.0045 + deg) % 0.36) - 0.18 + quake(t, deg) * 0.02; };
    B.animated.push(spin, pen);
  }
  { const S = facing(294, 5.45, 0.9), rock = surface('basalt', { scale: 0.5 });
    [[-0.2, 0.05, 0.075], [0, -0.02, 0.055], [0.15, 0.07, 0.065], [0.05, 0.14, 0.04]].forEach(([x, z, r], i) => S.put(new THREE.DodecahedronGeometry(r, 0), i === 2 ? X.yellow() : rock, x, r * 0.75, z, i, i * 2, 0)); S.box(0.62, 0.012, 0.4, X.cream(), 0, 0.006, 0.05);
    const m = facing(303, 5.45, 0.9); m.box(0.15, 0.03, 0.2, black, 0, 0.015, 0); m.box(0.05, 0.28, 0.05, X.cream(), 0, 0.16, -0.06); m.cyl(0.022, 0.026, 0.2, black, 0, 0.27, 0.03, 0.5); m.box(0.11, 0.012, 0.1, black, 0, 0.12, 0.02); m.cyl(0.016, 0.016, 0.02, glow('#fff2d0', 3), 0, 0.045, 0.02); }
  onWall(272, 1.9, 1.35, 1.05, PRINT.map, 6.3); onWall(286.5, 1.9, 0.78, 1.04, PRINT.strata, 6.3); onWall(296.5, 2.05, 0.6, 0.4, PRINT.photo, 6.32); onWall(296.5, 1.58, 0.6, 0.4, PRINT.photo2, 6.32); onWall(251, 1.75, 0.8, 0.96, PRINT.notes, 6.32); onWall(107, 1.7, 0.7, 0.7, PRINT.hard, 6.32); onWall(74.5, 1.6, 0.18, 0.36, PRINT.ext, 6.34);
  { const p = polar(6.24, 74.5 * D); cyl(0.075, 0.075, 0.46, X.red(), p.x, 0.75, p.z); cyl(0.03, 0.05, 0.08, black, p.x, 1.02, p.z); }

  // ---- west: racks of digitisers and radio gear
  [['rackA', 167.5], ['rackB', 174.6], ['rackA', 181.7], ['rackB', 188.8]].forEach(([pic, deg]) => {
    const S = facing(deg, 5.78); S.box(0.66, 2.05, 0.7, black, 0, 1.05, 0); S.box(0.7, 0.05, 0.74, dark, 0, 2.09, 0); S.box(0.7, 0.08, 0.74, dark, 0, 0.04, 0);
    for (let u = 0; u < 13; u++) if ((u * 7 + deg | 0) % 5) { S.box(0.56, 0.115, 0.02, u % 3 ? dark : X.grey(), 0, 0.22 + u * 0.14, 0.36); for (const s of [-1, 1]) S.box(0.015, 0.07, 0.03, galv, s * 0.25, 0.22 + u * 0.14, 0.375); }
    S.put(tile(0.42, 1.78, SCREEN[pic]), new THREE.MeshBasicMaterial({ map: screenMat().emissiveMap, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }), 0, 1.08, 0.376).castShadow = false;
    S.cable([V(0.2, 2.1, -0.1), V(0.22, 2.6, -0.2), V(0.1, 3.0, -0.42)], 0.03, wires[0]);
    post(deg, 5.78, 0.7, 0.72, 2.1);
  });
  // a flat-file cabinet under the west window
  { const S = facing(150, 5.85); S.box(1.2, 0.86, 0.72, X.cream(), 0, 0.45, 0); for (let i = 0; i < 6; i++) { S.box(1.12, 0.115, 0.015, X.cream(), 0, 0.12 + i * 0.137, 0.362); S.box(0.14, 0.02, 0.03, galv, -0.3, 0.13 + i * 0.137, 0.375); S.box(0.14, 0.02, 0.03, galv, 0.3, 0.13 + i * 0.137, 0.375); }
    for (let i = 0; i < 3; i++) S.cyl(0.03, 0.03, 0.9, mat('#e6dfcd', { roughness: 0.9 }), -0.05, 0.915 + (i === 2 ? 0.05 : 0), -0.1 + i * 0.06 - (i === 2 ? 0.09 : 0), 0, 0, Math.PI / 2); post(150, 5.85, 1.24, 0.74, 0.9); }
  // field gear by the door: silver heat suits on hooks, helmets on the shelf, gas cylinders chained to the wall
  { const S = facing(52, 6.05), foil = new THREE.MeshStandardMaterial({ color: '#b9bdc0', metalness: 1, roughness: 0.34 }); S.box(1.7, 0.04, 0.34, M.darkWood(), 0, 1.95, -0.05); S.box(1.7, 0.1, 0.03, M.darkWood(), 0, 1.72, -0.2);
    [-0.6, -0.15, 0.3].forEach((x, i) => { const pr = [[0.05, 1.62], [0.17, 1.52], [0.2, 1.3], [0.17, 1.0], [0.21, 0.72], [0.23, 0.45], [0.19, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)); const g = new THREE.LatheGeometry(pr, 18), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)); const f = 1 + 0.13 * Math.sin(a * 7 + i + p.getY(k) * 5); p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f * 0.55); } g.computeVertexNormals(); foil.side = THREE.DoubleSide; S.put(g, foil, x, 0, -0.06); for (const s of [-1, 1]) { const o = S.put(new THREE.CapsuleGeometry(0.06, 0.5, 4, 10), foil, x + s * 0.2, 1.2, -0.05, 0, 0, s * 0.12); o.scale.z = 0.8; } });
    [['#d9a114', -0.6], ['#e8e8e2', -0.2], ['#c03a1e', 0.2], ['#d9a114', 0.6]].forEach(([c, x]) => { const m = mat(c, { roughness: 0.35 }); S.put(new THREE.SphereGeometry(0.135, 20, 10, 0, 6.3, 0, 1.57), m, x, 1.98, -0.03); S.cyl(0.17, 0.17, 0.012, m, x, 1.985, 0); });
    post(52, 6.1, 1.6, 0.36, 2.0); }
  [66, 69.2].forEach((deg, i) => { const S = facing(deg, 6.2), m = i ? X.grey() : X.blue(); S.cyl(0.115, 0.115, 1.15, m, 0, 0.6, 0); S.put(new THREE.SphereGeometry(0.115, 16, 8, 0, 6.3, 0, 1.57), m, 0, 1.175, 0); S.cyl(0.03, 0.03, 0.14, galv, 0, 1.34, 0); S.cyl(0.05, 0.05, 0.03, dark, 0, 1.4, 0); }); post(67.6, 6.2, 0.6, 0.26, 1.4);

  B.zones.push({ minX: ox - 6.3, maxX: ox + 6.3, minZ: oz - 6.3, maxZ: oz + 6.3, minY: oy - 0.5, maxY: oy + 0.3, surf: 'stone' });
}

function chair(B, S, turn, x, y, z) {
  const c = new THREE.Group(); c.rotation.y = turn; S.g.add(c);
  const cloth = M.fabric('#2a3138'), black = X.black(), put = (g, m, ...p) => S.put(g, m, ...p, c);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; put(new THREE.BoxGeometry(0.3, 0.03, 0.045), black, Math.cos(a) * 0.15, 0.09, Math.sin(a) * 0.15, 0, -a, 0); put(new THREE.SphereGeometry(0.03, 8, 6), black, Math.cos(a) * 0.29, 0.035, Math.sin(a) * 0.29, 0, 0, 0); }
  put(new THREE.CylinderGeometry(0.025, 0.03, 0.34, 10), X.galv(), 0, 0.26, 0, 0, 0, 0); put(new THREE.CylinderGeometry(0.24, 0.22, 0.07, 24), cloth, 0, 0.46, 0, 0, 0, 0);
  put(new THREE.CylinderGeometry(0.3, 0.3, 0.42, 20, 1, true, -0.75, 1.5), Object.assign(cloth, { side: THREE.DoubleSide }), 0, 0.83, -0.06, -0.08, 0, 0); put(new THREE.BoxGeometry(0.05, 0.4, 0.02), black, 0, 0.6, 0.25, 0, 0, 0);
  B.cyl(x, z, 0.3, y, y + 0.95, false, 'metal');
}

// A one-metre-class reflector on a fork mount, tipped up to look out through the slit
function telescope(B, ox, oy, oz) {
  const T = kit(B, ox, oy, oz, FACING), { put, box, cyl, bar, cable } = T, galv = X.galv(), dark = X.dark(), blue = X.blue(), white = X.tube(), black = X.black(), AX = 3.2, ELEV = 54 * D;
  cyl(1.22, 1.3, 0.82, X.concrete(), 0, 0.41, 0); cyl(1.02, 1.1, 0.12, dark, 0, 0.88, 0); cyl(0.98, 0.98, 0.26, blue, 0, 1.07, 0);
  for (let i = 0; i < 16; i++) { const p = polar(1.05, i / 16 * Math.PI * 2, 0.95); cyl(0.03, 0.03, 0.05, galv, p.x, p.y, p.z); }
  const side = new THREE.Shape([[-0.72, 0], [0.72, 0], [0.42, 1.5], [0.36, 2.15], [0.2, 2.42], [-0.2, 2.42], [-0.36, 2.15], [-0.42, 1.5]].map(([a, b]) => new THREE.Vector2(a, b)));
  const arm = new THREE.ExtrudeGeometry(side, { depth: 0.2, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); arm.translate(0, 0, -0.1); arm.rotateY(Math.PI / 2);
  for (const s of [-1, 1]) { put(arm, blue, s * 1.16, 1.1, 0); cyl(0.3, 0.3, 0.14, galv, s * 1.32, AX, 0, 0, 0, Math.PI / 2); cyl(0.2, 0.2, 0.1, dark, s * 1.42, AX, 0, 0, 0, Math.PI / 2); box(0.03, 0.8, 0.5, dark, s * 1.3, 2.0, 0); }
  box(2.5, 0.2, 1.3, blue, 0, 1.2, 0);
  const tube = new THREE.Group(); tube.position.set(0, AX, 0); tube.rotation.x = -ELEV; T.g.add(tube); // +z looks at the sky
  const on = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => put(g, m, x, y, z, rx, ry, rz, tube), ring = (r, len, z, m, open = true) => { const o = on(new THREE.CylinderGeometry(r, r, len, 48, 1, open), m, 0, 0, z, Math.PI / 2); return o; };
  const inner = surface('metal', { color: '#15171a', roughness: 1.2, metalness: 0.1, side: THREE.BackSide });
  ring(0.93, 0.62, 0, white); ring(0.91, 0.62, 0, inner); for (const z of [-0.31, 0.31]) on(new THREE.TorusGeometry(0.93, 0.045, 8, 48), white, 0, 0, z);
  for (const s of [-1, 1]) { const o = on(new THREE.CylinderGeometry(0.2, 0.26, 0.24, 24), galv, s * 1.02, 0, 0, 0, 0, Math.PI / 2); o.castShadow = true; }
  ring(0.86, 0.36, -1.02, white, false); on(new THREE.TorusGeometry(0.86, 0.04, 8, 48), dark, 0, 0, -0.84);
  on(new THREE.CylinderGeometry(0.78, 0.78, 0.05, 48), new THREE.MeshStandardMaterial({ color: '#dfe6ea', metalness: 1, roughness: 0.04 }), 0, 0, -0.81, Math.PI / 2); on(new THREE.CylinderGeometry(0.14, 0.17, 0.75, 24, 1, true), dark, 0, 0, -0.45, Math.PI / 2);
  const P = (r, a, z) => V(Math.cos(a) * r, Math.sin(a) * r, z);
  for (let i = 0; i < 8; i++) { const a = (Math.floor(i / 2) + 0.5) * Math.PI / 2, b = a + (i % 2 ? 1 : -1) * Math.PI / 4; bar(P(0.93, a, 0.34), P(0.84, b, 2.15), 0.028, galv, tube); bar(P(0.93, a, -0.34), P(0.86, b, -0.85), 0.028, galv, tube); }
  ring(0.86, 0.42, 2.36, white); ring(0.84, 0.42, 2.36, inner); for (const z of [2.15, 2.57]) on(new THREE.TorusGeometry(0.86, 0.035, 8, 48), white, 0, 0, z);
  for (let i = 0; i < 4; i++) { const o = on(new THREE.BoxGeometry(0.72, 0.008, 0.16), black, Math.cos(i * Math.PI / 2) * 0.48, Math.sin(i * Math.PI / 2) * 0.48, 2.36, 0, 0, i * Math.PI / 2); o.castShadow = true; }
  on(new THREE.CylinderGeometry(0.17, 0.17, 0.4, 24), black, 0, 0, 2.4, Math.PI / 2);
  // cameras and spectrograph behind the mirror, a finder alongside
  on(new THREE.CylinderGeometry(0.34, 0.34, 0.22, 28), dark, 0, 0, -1.3, Math.PI / 2); on(new THREE.BoxGeometry(0.5, 0.42, 0.3), X.red(), 0, 0, -1.53); on(new THREE.BoxGeometry(0.2, 0.2, 0.2), galv, 0.1, 0.04, -1.76); on(new THREE.BoxGeometry(0.26, 0.44, 0.24), X.cream(), -0.56, 0.2, -1.3); on(new THREE.BoxGeometry(0.02, 0.02, 0.02), glow('#ff3020', 5), -0.56, 0.44, -1.38);
  on(new THREE.CylinderGeometry(0.075, 0.075, 1.0, 20), white, 0.42, 0.95, -0.05, Math.PI / 2); on(new THREE.CylinderGeometry(0.095, 0.095, 0.2, 20), white, 0.42, 0.95, 0.5, Math.PI / 2); for (const z of [-0.3, 0.2]) on(new THREE.TorusGeometry(0.1, 0.018, 6, 18), dark, 0.42, 0.95, z);
  cable([V(-0.45, 2.05, -0.95), V(-0.75, 1.5, -1.25), V(-0.85, 1.05, -1.05), V(-0.7, 0.85, -0.95)], 0.035, black); cable([V(0.2, 1.75, -1.05), V(0.45, 1.2, -1.35), V(0.6, 0.6, -1.25), V(0.9, 0.05, -1.35)], 0.028, black);
  B.cyl(ox, oz, 1.32, oy, oy + 3.6, false, 'metal');
}

// ================================================================ outside
const seat = (B, x, z, w, d) => { let lo = 1e9, hi = -1e9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const h = B.groundAt(x + i * w / 4, z + j * d / 4); lo = Math.min(lo, h); hi = Math.max(hi, h); } return [lo, hi]; };

// A prefabricated hut on concrete footings. The door is on `face` (0 = +z, 1 = +x, 2 = -z, 3 = -x).
export function hut(B, x, z, w, d, h, { face = 0, color = '#76827a', sign = PRINT.hut, generator = false } = {}) {
  const [lo, hi] = seat(B, x, z, w, d), y = hi + 0.18, K = kit(B, x, y, z), { put, box, bar, cyl, cable } = K, clad = surface('metal', { color, metalness: 0.25, roughness: 1.1, scale: 1.6 }), trim = X.dark(), galv = X.galv(), conc = X.concrete();
  box(w + 0.06, 0.16, d + 0.06, trim, 0, -0.06, 0);
  for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) box(0.34, hi - lo + 0.8, 0.34, conc, sx * (w / 2 - 0.22), -0.12 - (hi - lo + 0.8) / 2, sz * (d / 2 - 0.22));
  const walls = [[w, d / 2, 0], [d, w / 2, Math.PI / 2], [w, d / 2, Math.PI], [d, w / 2, -Math.PI / 2]];
  for (const [len, off, ry] of walls) put(cladding(len, h), clad, Math.sin(ry) * off, 0, Math.cos(ry) * off, 0, ry);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(0.09, h, 0.09, trim, sx * w / 2, h / 2, sz * d / 2);
  box(w - 0.04, h, d - 0.04, trim, 0, h / 2, 0);
  // a shallow pitched roof, grey with fallen ash
  const roof = surface('metal', { color: '#5c5450', metalness: 0.1, roughness: 1.3, scale: 1.4, normal: 1.6 }), p = Math.atan2(0.34, w / 2 + 0.2), L = Math.hypot(0.34, w / 2 + 0.2);
  for (const s of [-1, 1]) { const g = cladding(d + 0.4, L, 0.24, 0.04); g.rotateX(-Math.PI / 2); g.translate(0, 0, L / 2); g.rotateY(Math.PI / 2); const r = put(g, roof, s * (w / 2 + 0.2) / 2, h + 0.19, 0, 0, s > 0 ? 0 : Math.PI, 0); r.rotation.order = 'YXZ'; r.rotation.z = -p; }
  { const S = new Soup(); for (const s of [-1, 1]) S.poly([V(-w / 2, h - 0.01, s * d / 2), V(w / 2, h - 0.01, s * d / 2), V(0, h + 0.33, s * d / 2)], V(0, 0, s)); put(S.geo(), clad); }
  box(0.2, 0.04, d + 0.42, trim, 0, h + 0.385, 0);
  const at = (f) => { const [len, off, ry] = walls[f], g = new THREE.Group(); g.rotation.y = ry; g.position.set(Math.sin(ry) * off, 0, Math.cos(ry) * off); K.g.add(g); return { len, add: (geo, m, a, b, c, ...r) => put(geo, m, a, b, c, r[0] || 0, r[1] || 0, r[2] || 0, g), box: (a, b, c, m, ...q) => put(new THREE.BoxGeometry(a, b, c), m, ...q, 0, 0, 0, g) }; };
  const F = at(face), dx = -F.len / 2 + 0.8;
  F.box(1.0, 2.08, 0.1, trim, dx, 1.04, 0.03); F.box(0.86, 1.98, 0.06, X.blue(), dx, 1.02, 0.07); F.box(0.3, 0.42, 0.02, mat('#0b1014', { roughness: 0.1 }), dx, 1.5, 0.105); F.box(0.03, 0.03, 0.1, galv, dx + 0.32, 1.0, 0.13); F.box(0.03, 0.16, 0.03, galv, dx + 0.32, 1.0, 0.18);
  for (const s of [0, 1]) F.box(1.1, 0.05, 0.3, galv, dx, -0.08 - s * 0.2, 0.25 + s * 0.28);
  F.box(0.24, 0.13, 0.12, trim, dx, 2.24, 0.09); F.box(0.18, 0.05, 0.08, glow('#ffd9a4', 5), dx, 2.17, 0.1);
  F.add(tile(1.1, 0.37, sign), printMat(), F.len / 2 - 0.85, 1.92, 0.06);
  const l = new THREE.PointLight('#ffcf98', 6, 9, 1.5), n = V(0, 0, 0.6).applyAxisAngle(UP, walls[face][2]); l.position.set(x + Math.sin(walls[face][2]) * walls[face][1] + n.x, y + 2.1, z + Math.cos(walls[face][2]) * walls[face][1] + n.z); B.scene.add(l);
  F.box(0.9, 0.62, 0.05, trim, F.len / 2 - 0.85, 1.3, 0.05); F.box(0.8, 0.52, 0.04, generator ? trim : new THREE.MeshStandardMaterial({ color: '#201408', emissive: '#ffb45e', emissiveIntensity: 0.75, roughness: 0.2 }), F.len / 2 - 0.85, 1.3, 0.065); for (const q of [-0.13, 0.13]) F.box(0.025, 0.52, 0.05, trim, F.len / 2 - 0.85 + q, 1.3, 0.07);
  const S = at((face + 1) % 4);
  if (generator) {
    for (let i = 0; i < 9; i++) S.add(new THREE.BoxGeometry(1.2, 0.02, 0.12), galv, 0, 0.7 + i * 0.1, 0.05, 0.6); S.box(1.3, 1.0, 0.04, X.black(), 0, 1.1, 0.02);
    cyl(0.06, 0.06, 1.0, galv, w * 0.22, h + 0.65, -d * 0.2); cyl(0.09, 0.09, 0.3, galv, w * 0.22, h + 1.0, -d * 0.2);
    F.add(tile(0.32, 0.32, PRINT.volt), printMat(), dx + 0.82, 1.5, 0.06);
  } else {
    S.box(0.8, 0.62, 0.34, X.cream(), 0.3, 1.5, 0.18); S.add(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), X.black(), 0.3, 1.5, 0.355, Math.PI / 2); for (let i = 0; i < 5; i++) S.add(new THREE.TorusGeometry(0.05 + i * 0.04, 0.005, 4, 24), galv, 0.3, 1.5, 0.37);
    cable([V(w / 2 - 0.3, h + 0.3, 0), V(w / 2 - 0.3, h + 1.1, 0)], 0.02, galv); cyl(0.12, 0.12, 0.06, X.cream(), w / 2 - 0.3, h + 1.1, 0);
  }
  B.block(x - w / 2 - 0.06, lo - 1, z - d / 2 - 0.06, x + w / 2 + 0.06, y + h + 0.3, z + d / 2 + 0.06, true, 'metal');
  return y;
}

// A guyed lattice mast with weather instruments and a red beacon
export function mast(B, x, z, H = 9.5) {
  const y = B.groundAt(x, z), K = kit(B, x, y, z), { bar, box, cyl, put } = K, galv = X.galv(), dark = X.dark(), leg = (i, h) => polar(0.24, i * Math.PI * 2 / 3 + 0.5, h);
  box(0.9, 0.9, 0.9, X.concrete(), 0, -0.3, 0);
  for (let i = 0; i < 3; i++) { bar(leg(i, 0.1), leg(i, H), 0.024, galv); for (let h = 0.2, k = 0; h < H - 0.5; h += 0.5, k++) { bar(leg(i, h), leg(i + 1, h), 0.01, galv); bar(leg(i + (k % 2), h), leg(i + 1 - (k % 2), h + 0.5), 0.01, galv); } }
  for (let i = 0; i < 3; i++) { const a = i * Math.PI * 2 / 3 + 1.55, gx = Math.cos(a) * 2.7, gz = Math.sin(a) * 2.7, gy = B.groundAt(x + gx, z + gz) - y; for (const h of [H * 0.55, H * 0.93]) bar(V(gx, gy, gz), V(Math.cos(a) * 0.2, h, Math.sin(a) * 0.2), 0.007, galv); box(0.24, 0.3, 0.24, X.concrete(), gx, gy, gz); }
  bar(V(-0.9, H - 0.6, 0), V(0.9, H - 0.6, 0), 0.018, galv); bar(V(0, H - 0.3, 0), V(0, H + 1.1, 0), 0.016, galv);
  // spinning cups and a vane
  const cups = new THREE.Group(); cups.position.set(0.9, H - 0.42, 0); K.g.add(cups); for (let i = 0; i < 3; i++) { const p = polar(0.14, i * 2.094); put(new THREE.SphereGeometry(0.045, 10, 6, 0, Math.PI), X.black(), p.x, 0, p.z, 0, -i * 2.094, 0, cups); bar(V(0, 0, 0), p, 0.006, galv, cups); } bar(V(0.9, H - 0.6, 0), V(0.9, H - 0.44, 0), 0.012, galv);
  const vane = new THREE.Group(); vane.position.set(-0.9, H - 0.42, 0); K.g.add(vane); put(new THREE.BoxGeometry(0.42, 0.015, 0.015), galv, 0, 0, 0, 0, 0, 0, vane); put(new THREE.BoxGeometry(0.14, 0.14, 0.008), dark, -0.2, 0.03, 0, 0, 0, 0, vane); bar(V(-0.9, H - 0.6, 0), V(-0.9, H - 0.42, 0), 0.012, galv);
  for (let i = 0; i < 6; i++) cyl(0.1, 0.1, 0.012, X.cream(), 0.42, 2.6 + i * 0.045, 0); bar(V(0.1, 2.6, 0), V(0.42, 2.6, 0), 0.012, galv);
  box(0.5, 0.6, 0.24, X.grey(), 0, 1.35, 0.36); panelOn(K, 0, 3.4, 0.4, 0.75, 0.5);
  const red = new THREE.MeshBasicMaterial({ color: '#ff1a10' }), lamp = put(new THREE.SphereGeometry(0.085, 14, 10), red, 0, H + 0.08, 0.2); lamp.castShadow = false;
  const l = new THREE.PointLight('#ff2a18', 2, 6, 1.6); l.position.set(x, y + H, z + 0.3); B.scene.add(l);
  lamp.userData.update = (t) => { const k = Math.pow(Math.max(0, Math.sin(t * 2.1)), 3); red.color.setRGB(0.25 + 7 * k, 0.01 + 0.3 * k, 0.01 + 0.2 * k); l.intensity = 2.2 * k; cups.rotation.y = -t * 7 - Math.sin(t * 0.4) * 5; vane.rotation.y = 0.7 + Math.sin(t * 0.7) * 0.16 + Math.sin(t * 1.9) * 0.06; };
  B.animated.push(lamp, cups, vane);
  B.cyl(x, z, 0.32, y - 1, y + H, false, 'metal');
}
const solar = () => new THREE.MeshPhysicalMaterial({ color: '#0c1a38', roughness: 0.25, metalness: 0.4, clearcoat: 1, clearcoatRoughness: 0.08 });
let solarM = null;
function panelOn(K, x, y, z, w, h) { // a solar panel tilted towards +z
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.x = -0.85; K.g.add(g); solarM ||= solar(); const galv = X.galv();
  K.put(new THREE.BoxGeometry(w, h, 0.03), galv, 0, 0, 0, 0, 0, 0, g); const nx = 6, ny = 4;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) K.put(new THREE.BoxGeometry(w / nx - 0.012, h / ny - 0.012, 0.006), solarM, (i + 0.5) / nx * w - w / 2, (j + 0.5) / ny * h - h / 2, 0.018, 0, 0, 0, g);
}

// A satellite dish: a real paraboloid with ribs, feed horn and an elevation yoke on a concrete base
export function dish(B, x, z, ry) {
  const y = B.groundAt(x, z), K = kit(B, x, y, z, ry), { put, cyl, box, bar } = K, galv = X.galv(), R = 1.45, F = 1.15, pts = Array.from({ length: 15 }, (_, i) => { const r = R * i / 14; return new THREE.Vector2(r, r * r / (4 * F)); });
  box(1.2, 1.0, 1.2, X.concrete(), 0, -0.34, 0); cyl(0.13, 0.17, 1.7, galv, 0, 1.0, 0); cyl(0.2, 0.2, 0.16, X.dark(), 0, 1.86, 0); for (const s of [-1, 1]) box(0.04, 0.5, 0.22, galv, s * 0.2, 2.1, 0);
  const g = new THREE.Group(); g.position.set(0, 2.2, 0.12); g.rotation.x = Math.PI / 2 - 0.62; K.g.add(g); // axis = +y of the group
  put(new THREE.LatheGeometry(pts, 48), surface('metal', { color: '#c9cbc8', roughness: 1.1, metalness: 0.1, side: THREE.DoubleSide }), 0, 0.05, 0, 0, 0, 0, g); put(new THREE.TorusGeometry(R, 0.025, 6, 48), galv, 0, 0.05 + R * R / 4 / F, 0, Math.PI / 2, 0, 0, g);
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; for (let k = 0; k < 4; k++) { const r0 = R * k / 4, r1 = R * (k + 1) / 4; bar(polar(r0, a, r0 * r0 / 4 / F), polar(r1, a, r1 * r1 / 4 / F), 0.022, galv, g); } }
  put(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 20), galv, 0, -0.05, 0, 0, 0, 0, g); for (let i = 0; i < 3; i++) bar(polar(R * 0.95, i * 2.094 + 0.5, 0.42), V(0, F, 0), 0.014, galv, g); put(new THREE.CylinderGeometry(0.05, 0.09, 0.26, 14), X.dark(), 0, F, 0, 0, 0, 0, g);
  B.cyl(x, z, 0.45, y - 1, y + 2, false, 'metal');
}

// A telemetered monitoring station: GNSS antenna on a tripod, solar mast, battery case and a buried cable
export function station(B, x, z, ry = 0) {
  const K = kit(B, x, 0, z, ry), c = Math.cos(ry), s = Math.sin(ry), G = (a, b) => B.groundAt(x + a * c + b * s, z - a * s + b * c), { bar, cyl, box, put, cable } = K, galv = X.galv(), y = G(0, 0);
  for (let i = 0; i < 3; i++) { const p = polar(0.42, i * 2.094 + 0.3); bar(V(p.x, G(p.x, p.z) - 0.05, p.z), V(0, y + 1.25, 0), 0.018, X.yellow()); } cyl(0.05, 0.05, 0.1, galv, 0, y + 1.28, 0); cyl(0.17, 0.17, 0.05, X.cream(), 0, y + 1.35, 0); put(new THREE.SphereGeometry(0.15, 20, 8, 0, 6.3, 0, 1.5), X.cream(), 0, y + 1.37, 0).scale.y = 0.55;
  const py = G(1.3, 0); bar(V(1.3, py - 0.2, 0), V(1.3, py + 2.1, 0), 0.03, galv); panelOn(K, 1.3, py + 1.55, 0.12, 0.8, 0.55); bar(V(1.3, py + 2.1, 0), V(1.3, py + 2.1, 0.5), 0.012, galv); for (let i = 0; i < 5; i++) bar(V(1.16, py + 2.1, i * 0.12), V(1.44, py + 2.1, i * 0.12), 0.006, galv);
  const by = G(0.75, 0.55); box(0.6, 0.32, 0.4, X.yellow(), 0.75, by + 0.15, 0.55); box(0.62, 0.03, 0.42, X.black(), 0.75, by + 0.22, 0.55); box(0.02, 0.02, 0.01, glow('#40ff70', 5), 0.6, by + 0.1, 0.756);
  cable([V(0, y + 1.2, 0), V(0.1, y + 0.2, 0.1), V(0.4, G(0.4, 0.4) + 0.03, 0.4), V(0.6, by + 0.1, 0.5)], 0.012, X.black()); cable([V(1.3, py + 1.2, 0), V(1.32, py + 0.2, 0.05), V(1.1, G(1.1, 0.4) + 0.03, 0.4), V(0.95, by + 0.1, 0.5)], 0.012, X.black());
  const at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  B.cyl(...at(0, 0), 0.3, y - 1, y + 1.4, false, 'metal'); B.cyl(...at(1.3, 0), 0.1, py - 1, py + 2.1, false, 'metal'); B.oblock(...at(0.75, 0.55), 0.62, 0.42, ry, by - 1, by + 0.32, false, 'metal');
}

// Posts and two ropes along the crater rim, with a warning every so often
export function ropeFence(B, pts, signs = []) {
  const K = kit(B, 0, 0, 0), galv = X.galv(), rope = mat('#b58a3a', { roughness: 0.95 }), top = pts.map(([x, z]) => V(x, B.groundAt(x, z), z));
  top.forEach((p, i) => {
    K.cyl(0.03, 0.03, 1.15, galv, p.x, p.y + 0.5, p.z); K.cyl(0.036, 0.036, 0.1, X.red(), p.x, p.y + 0.98, p.z); K.cyl(0.12, 0.16, 0.12, X.concrete(), p.x, p.y + 0.02, p.z);
    const n = top[i + 1]; if (!n) return;
    for (const h of [0.9, 0.5]) K.cable([0, 0.25, 0.5, 0.75, 1].map((t) => V().lerpVectors(p, n, t).add(V(0, h - Math.sin(t * Math.PI) * 0.09, 0))), 0.013, rope);
    B.oblock((p.x + n.x) / 2, (p.z + n.z) / 2, Math.hypot(n.x - p.x, n.z - p.z), 0.1, -Math.atan2(n.z - p.z, n.x - p.x), Math.min(p.y, n.y) - 1, Math.max(p.y, n.y) + 0.95, false, 'metal');
  });
  for (const [i, ry] of signs) { const p = top[i]; K.put(tile(0.5, 0.5, PRINT.lava), printMat(), p.x, p.y + 1.15, p.z, 0, ry); K.box(0.52, 0.52, 0.012, galv, p.x - Math.sin(ry) * 0.01, p.y + 1.15, p.z - Math.cos(ry) * 0.01, 0, ry); }
}

// A knee-high path light
export function bollard(B, x, z) {
  const y = B.groundAt(x, z), K = kit(B, x, y, z), dark = X.dark();
  K.cyl(0.07, 0.07, 0.75, dark, 0, 0.37, 0); K.cyl(0.062, 0.062, 0.12, glow('#ffd29a', 4), 0, 0.8, 0); K.cyl(0.1, 0.08, 0.04, dark, 0, 0.88, 0);
  const l = new THREE.PointLight('#ffc88a', 4, 7, 1.6); l.position.set(x, y + 0.95, z); B.scene.add(l);
  B.cyl(x, z, 0.1, y - 1, y + 0.9, false, 'metal');
}
export { PRINT };
