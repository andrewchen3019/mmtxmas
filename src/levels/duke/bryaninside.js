// Inside the Bryan Center, rebuilt from photographs of every level and a student's directions.
//
// Plaza level: from the glass cube one walks past dark metal walls and lime benches into the concourse, a low coffered
// hall on mushroom columns. A straight stair drops through an oval opening to McDonald's. To the west the floor stops at a
// concrete parapet with an oak rail: a well three levels deep, a glass chandelier in four colours hanging in it, and the
// University Store across the far side. The Landing lies half a storey down along the west wall, blue, with windows on its
// patio. McDonald's level: the counter behind the stair, ATM and vending beside it, green booths along the well, the Gothic
// Grill, the tall west lobby, Griffith Theater. Basement: lounges and meeting rooms. Reynolds and Sheafer theaters to the north.
//
// Where no photograph or plan was found (the offices, meeting rooms and theaters) the rooms are a reasonable guess.
import * as THREE from 'three';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { addElevator } from '../elevator.js';
import { frame, octagon, Batch } from './gothic.js';
import { furnish, M } from './rooms.js';
import { houses } from './interiors.js';
import { tools, pieces, signM, U } from './union.js';

const B0 = -9.02, M0 = -4.45, P0 = 0.12, L0 = -2.2, LOW = -2.6, TOP = 4.08, TH = 0.66;
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if ((e > z) !== (b > z) && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
const HEL = '700 56px Helvetica, Arial, sans-serif';

let q_ = null;
const Q = () => (q_ ||= {
  ...U(), cast: surface('castconcrete', { color: '#b9c2d0' }), stone: surface('rubble', { color: '#aab0b8' }), blue: mat('#4d619a', { roughness: 0.85, emissive: '#2b3a66', emissiveIntensity: 0.22 }), blue2: mat('#6d8cc0', { roughness: 0.8 }), oakrail: surface('oakgrain', { color: '#c9a06a', scale: 1 }), tan: surface('oakgrain', { color: '#d8b27c', scale: 1 }), clad: ['#5b5f64', '#676a6e', '#6a6460', '#53575c'].map((c) => mat(c, { roughness: 0.5, metalness: 0.3 })),
  green: mat('#8f9c2c', { roughness: 0.9 }), rust: mat('#b3491f', { roughness: 0.8 }), amber: new THREE.MeshStandardMaterial({ color: '#c47a26', roughness: 0.5, emissive: '#8a4a10', emissiveIntensity: 0.6, side: THREE.DoubleSide }), twig: mat('#6e4a2a', { roughness: 0.9 }), red: mat('#b3141c', { roughness: 0.5 }), gold: glow('#ffb81c', 1.6), gargoyle: mat('#8a8880', { roughness: 0.95 }),
  tilef: surface('marble', { color: '#d8d2c4', scale: 0.7 }), parquet: surface('oakfloor', { color: new THREE.Color(1.5, 1.4, 0.95), scale: 0.7 }), beige: mat('#d9cdb4', { roughness: 0.9 }), duct: mat('#a9adb0', { roughness: 0.4, metalness: 0.7 }), pink: mat('#c2307e', { roughness: 0.7 }), lavender: mat('#8f7fc2', { roughness: 0.9 }), ink: mat('#17181a', { roughness: 0.9 }), chalk: mat('#efece2', { roughness: 0.9 }), dim: glow('#ffe0a8', 0.8), exit: glow('#ff4030', 1.6), machine: ['#c01820', '#1a4aa8', '#1d7a4a'].map((c) => glow(c, 0.7)), velvet: mat('#1f2c5c', { roughness: 1 }), curtain: mat('#6a1420', { roughness: 1, side: THREE.DoubleSide }),
});

// A house drawn by hand, floor by floor: what the keeper in interiors.js needs to know, and its parts built one per frame
export class HandHouse {
  loc(x, z) { return [x, z]; }
  world(x, z) { return [x, z]; }
  labelAt() { return 2; }
  away(x, z) { const b = this.box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); }
  solid(x0, y0, z0, x1, y1, z1, occ = false, surf = 'stone') {
    if (!this.record) return; const B = this.B, n = B.colliders.length; B.block(Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1), y1, Math.max(z0, z1), occ, surf); for (const c of B.colliders.splice(n)) this.grid.insert(c);
  }
  start(l) { this.level_ = l; this.B = l.B; this.grid = l.grid; this.record = !this.built; this.built = true; this.stage = 1; this.job = this.work(); }
  finish() { if (this.job) { while (!this.job.next().done); this.job = null; this.stage = 2; } }
  drop() { for (const g of this.groups) { g.traverse((o) => o.geometry?.dispose()); this.B.scene.remove(g); } this.groups = []; this.stage = 0; }
  *work() {
    for (const [i, part] of this.parts.entries()) {
      const k = new Kit(this); part(k); const g = new THREE.Group(), E = { scene: g }; g.visible = false; k.T.emit(E);
      for (const q of E.prebuilt || []) { q.castShadow = false; q.geometry.computeBoundingSphere(); }
      this.B.scene.add(g); this.groups[i] = g;
      if (this.record) for (const [x, y, z, power, floor] of k.lamps) { const pos = new THREE.Vector3(x, y, z); pos.home = this; pos.floor = floor; this.level_.lightSpecs.push({ pos, src: { color: M().lamp, intensity: 9 * power, distance: 14 * Math.sqrt(power), decay: 1.4 } }); }
      yield;
    }
  }
}

export class BryanInside extends HandHouse {
  constructor(B, pts, cube) {
    super();
    Object.assign(this, { B, pts, cube, name: 'Bryan Center', kind: 'bryan', doors: [], walls: [], groups: [], stage: 0, stairs: [], wins: [], lift: 1.7, parts: [shell, plazaLevel, landing, foodLevel, basement, offices, theaters], floors: 4, Y: [B0, M0, P0, L0], rx: 1, rz: 0, u0: 0, w0: 0, nx: 0, lab: [] });
    const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]); this.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
    this.rooms = [null, null, { id: 2, hall: true, size: 900, cells: [] }]; // all of it is one space to look through
    houses.push(this);
    addElevator(B, { x: -116.15, z: 7, rot: Math.PI, w: 1.9, d: 1.9, name: 'The elevator', speed: 1.6, start: 2, shaft: mat('#4d619a', { roughness: 0.8 }), stops: [{ y: B0, label: 'Lower level' }, { y: M0, label: "McDonald's" }, { y: P0, label: 'Plaza' }], storeyAt: (y) => (y < -6.7 ? '0' : y < -2.2 ? '1' : '2') });
  }
  level(y) { return y < -5.5 ? 0 : y < -2.75 ? 1 : y < -0.7 ? 3 : 2; }
  has(x, z, y = null) {
    const b = this.box, c = this.cube; if (x < b[0] || x > b[2] || z < b[1] || z > b[3] || (y !== null && (y < -10 || y > 5.4))) return false;
    if (x < -141.31 && y !== null && y < -0.5 && z > -20) return false; // the patio
    return inPoly(this.pts, x, z) || (x > c.x0 && x < c.x1 && z > 10 && z < c.door);
  }
}

// ---------------------------------------------------------------- tools: everything in campus coordinates
export class Kit {
  constructor(H) { this.H = H; this.T = new Batch(); this.lamps = []; this.m = M(); this.q = Q(); this.seed = 7; this.rnd = () => (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; this.box = this.box.bind(this); }
  box(mt, x0, y0, z0, x1, y1, z1, hard = false, occ = false) {
    const p = (x, y, z) => [x, y, z], T = this.T;
    T.poly(mt, [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)]); T.poly(mt, [p(x1, y0, z0), p(x0, y0, z0), p(x0, y1, z0), p(x1, y1, z0)]);
    T.poly(mt, [p(x0, y0, z0), p(x0, y0, z1), p(x0, y1, z1), p(x0, y1, z0)]); T.poly(mt, [p(x1, y0, z1), p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1)]);
    T.poly(mt, [p(x0, y1, z1), p(x1, y1, z1), p(x1, y1, z0), p(x0, y1, z0)]); T.poly(mt, [p(x0, y0, z0), p(x1, y0, z0), p(x1, y0, z1), p(x0, y0, z1)]);
    if (hard) this.H.solid(x0, y0, z0, x1, y1, z1, occ);
  }
  flat(mt, x0, z0, x1, z1, y, up = true) { const p = [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]; this.T.poly(mt, up ? p : p.reverse()); }
  // a floor of rectangles less the openings in it; below: its underside; th: how thick
  slab(y, rects, holes, top, below, th = TH, hard = true) {
    const cut = (v, i) => [...new Set([...rects, ...holes].flatMap((r) => [r[i], r[i + 2]]))].sort((a, b) => a - b), X = cut(0, 0), Z = cut(0, 1), hit = (l, x, z) => l.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3]), open = new Map(), put = (x0, x1, z0, z1) => { if (top) this.flat(top, x0, z0, x1, z1, y); if (below) this.flat(below, x0, z0, x1, z1, y - th, false); if (hard) this.H.solid(x0, y - th, z0, x1, y, z1, true, 'tile'); };
    for (let j = 0; j < Z.length - 1; j++) {
      const z = (Z[j] + Z[j + 1]) / 2, runs = new Set(); let a = null;
      for (let i = 0; i < X.length; i++) { const x = (X[i] + X[i + 1]) / 2, on = i < X.length - 1 && hit(rects, x, z) && !hit(holes, x, z); if (on && a === null) a = i; if (!on && a !== null) { runs.add(a + ',' + i); a = null; } }
      for (const [k, z0] of open) if (!runs.has(k)) { const [p, q] = k.split(',').map(Number); put(X[p], X[q], z0, Z[j]); open.delete(k); } for (const k of runs) if (!open.has(k)) open.set(k, Z[j]);
    }
    for (const [k, z0] of open) { const [p, q] = k.split(',').map(Number); put(X[p], X[q], z0, Z.at(-1)); }
  }
  // walls along x at z, or along z at x; gaps: [from, to, head, sill]
  wall(ax, at, a, b, y0, y1, mt, gaps = [], t = 0.11) {
    const put = (p, q, lo, hi) => { if (q - p < 0.01 || hi - lo < 0.01) return; const r = ax === 'x' ? [p, lo, at - t, q, hi, at + t] : [at - t, lo, p, at + t, hi, q]; this.box(mt, ...r, true, true); };
    let u = a; for (const [p, q, head = y0 + 2.4, sill = y0] of [...gaps].sort((c, d) => c[0] - d[0])) { put(u, p, y0, y1); put(p, q, head, y1); put(p, q, y0, sill); u = q; } put(u, b, y0, y1);
  }
  // black-framed shop glass filling an opening
  glass(ax, at, a, b, y0, y1, n = Math.max(1, Math.round((b - a) / 1.4)), hard = true) {
    const { m, q } = this, B = (p, lo, r, hi, d) => (ax === 'x' ? this.box(q.black, p, lo, at - d, r, hi, at + d) : this.box(q.black, at - d, lo, p, at + d, hi, r));
    if (ax === 'x') this.T.poly(m.glassy, [[a, y0, at], [b, y0, at], [b, y1, at], [a, y1, at]]); else this.T.poly(m.glassy, [[at, y0, a], [at, y0, b], [at, y1, b], [at, y1, a]]);
    for (let k = 0; k <= n; k++) B(a + (b - a) * k / n - 0.035, y0, a + (b - a) * k / n + 0.035, y1, 0.05); for (const h of [y0, y1 - 0.08, ...(y1 - y0 > 2.6 ? [y0 + 2.1] : [])]) B(a, h, b, h + 0.08, 0.05);
    if (hard) this.H.solid(...(ax === 'x' ? [a, y0, at - 0.06, b, y1, at + 0.06] : [at - 0.06, y0, a, at + 0.06, y1, b]), false, 'metal');
  }
  // the parapets of the well: concrete panels down over the edge of the floor, a broad oak rail on top
  parapet(x0, z0, x1, z1, y, mt = this.q.cast, down = TH + 0.02) {
    const t = 0.13, X0 = Math.min(x0, x1) - (x0 === x1 ? t : 0), X1 = Math.max(x0, x1) + (x0 === x1 ? t : 0), Z0 = Math.min(z0, z1) - (z0 === z1 ? t : 0), Z1 = Math.max(z0, z1) + (z0 === z1 ? t : 0);
    this.box(mt, X0, y - down, Z0, X1, y + 0.98, Z1); this.box(this.q.oakrail, X0 - 0.05, y + 0.98, Z0 - 0.05, X1 + 0.05, y + 1.07, Z1 + 0.05); this.H.solid(X0, y - down, Z0, X1, y + 1.07, Z1, false);
    const L = Math.max(X1 - X0, Z1 - Z0); for (let k = 1.6; k < L - 0.4; k += 1.6) for (const s of [0, 1]) (x0 === x1 ? this.box(this.q.black, s ? X1 : X0 - 0.004, y - down, Z0 + k, s ? X1 + 0.004 : X0, y + 0.98, Z0 + k + 0.012) : this.box(this.q.black, X0 + k, y - down, s ? Z1 : Z0 - 0.004, X0 + k + 0.012, y + 0.98, s ? Z1 + 0.004 : Z0));
  }
  bars(x0, z0, x1, z1, y0, y1 = y0, hard = true) { // a steel railing with an oak handrail, level or sloping
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.14)), at = (k) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k];
    for (let i = 0; i <= n; i++) { const [x, y, z] = at(i / n), r = i % 9 && i !== n ? 0.008 : 0.022; this.box(this.q.chrome, x - r, y + (r > 0.02 ? 0 : 0.12), z - r, x + r, y + 0.93, z + r); }
    this.beam(this.q.oakrail, [x0, y0 + 0.95, z0], [x1, y1 + 0.95, z1], 0.035, 0.05); this.beam(this.q.chrome, [x0, y0 + 0.12, z0], [x1, y1 + 0.12, z1], 0.015, 0.03);
    const s = Math.max(1, Math.ceil(Math.abs(y1 - y0) / 0.3)); if (hard) for (let i = 0; i < s; i++) { const a = at(i / s), b = at((i + 1) / s); this.H.solid(Math.min(a[0], b[0]) - 0.04, Math.min(a[1], b[1]), Math.min(a[2], b[2]) - 0.04, Math.max(a[0], b[0]) + 0.04, Math.min(a[1], b[1]) + 1, Math.max(a[2], b[2]) + 0.04, false, 'metal'); }
  }
  beam(mt, a, b, w, h) { // a bar from a to b, w to either side, h high
    const L = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, sx = -(b[2] - a[2]) / L * w, sz = (b[0] - a[0]) / L * w, p = (o, s, d) => [o[0] + s * sx, o[1] + d, o[2] + s * sz], both = (P) => { this.T.poly(mt, P); };
    both([p(a, 1, 0), p(b, 1, 0), p(b, 1, h), p(a, 1, h)]); both([p(b, -1, 0), p(a, -1, 0), p(a, -1, h), p(b, -1, h)]); both([p(a, 1, h), p(b, 1, h), p(b, -1, h), p(a, -1, h)]); both([p(a, -1, 0), p(b, -1, 0), p(b, 1, 0), p(a, 1, 0)]); both([p(b, 1, 0), p(b, -1, 0), p(b, -1, h), p(b, 1, h)]); both([p(a, -1, 0), p(a, 1, 0), p(a, 1, h), p(a, -1, h)]);
  }
  // a straight flight between two solid balustrades: (x, z) the middle of its foot, d the way it climbs
  stair(x, z, d, w, run, y0, y1, side = this.q.cast, full = 0) {
    const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d], n = Math.ceil((y1 - y0) / 0.27), h = (y1 - y0) / n, S = [-D[1], D[0]], R = (a, b, p, q) => { const P = [x + D[0] * a + S[0] * p, z + D[1] * a + S[1] * p], K = [x + D[0] * b + S[0] * q, z + D[1] * b + S[1] * q]; return [Math.min(P[0], K[0]), Math.min(P[1], K[1]), Math.max(P[0], K[0]), Math.max(P[1], K[1])]; };
    for (let k = 1; k < n; k++) { const r = R((k - 1) * run, k * run + 0.03, -w / 2, w / 2), y = y0 + k * h, lo = k <= full ? y0 : y - 0.5; this.box(this.q.cast, r[0], lo, r[1], r[2], y - 0.04, r[3]); this.box(this.m.step, r[0], y - 0.04, r[1], r[2], y, r[3]); this.H.solid(r[0], lo, r[1], r[2], y, r[3], false, 'stone'); }
    const L = (n - 1) * run, P = (a, p, y) => [x + D[0] * a + S[0] * p, y, z + D[1] * a + S[1] * p];
    if (side) for (const s of [-1, 1]) {
      const c = s * (w / 2 + 0.11), up = y1 - h; this.beam(side, P(0, c, y0 - 0.45 + h), P(L, c, up - 0.45 + h), 0.11, 1.35); this.beam(this.q.oakrail, P(-0.05, c, y0 + 0.9 + h), P(L, c, up + 0.9 + h), 0.15, 0.09); this.beam(this.q.chrome, P(0, c - s * 0.2, y0 + 0.8), P(L, c - s * 0.2, up + 0.8), 0.02, 0.04); { const r = R(-0.12, 0.02, c - 0.13, c + 0.13); this.box(side, r[0], y0, r[1], r[2], y0 + 1.12, r[3]); }
      for (let k = 1; k < n; k++) { const r = R((k - 1) * run, k * run, c - 0.11, c + 0.11); this.H.solid(r[0], Math.max(y0, y0 + k * h - 0.6), r[1], r[2], y0 + k * h + 1, r[3], false, 'stone'); }
    }
    return L;
  }
  column(x, z, y0, y1 = TOP, r = 0.42, mt = this.q.col) { // a mushroom column up to the coffers
    const cap = y1 === TOP; octagon(this.T, mt, x, z, r, y0, cap ? y1 - 0.8 : y1); octagon(this.T, mt, x, z, r * 0.92, y0, cap ? y1 - 0.8 : y1); if (cap) { octagon(this.T, this.q.black, x, z, r + 0.02, y1 - 0.86, y1 - 0.8, r + 0.02); octagon(this.T, mt, x, z, r, y1 - 0.8, y1 - 0.15, 1.2); octagon(this.T, mt, x, z, 1.2, y1 - 0.15, y1, 1.2); } this.H.solid(x - r * 0.88, y0, z - r * 0.88, x + r * 0.88, y1, z + r * 0.88);
  }
  lamp(x, y, z, power = 1, floor = 0) { this.lamps.push([x, y, z, power, floor]); }
  discs(x0, z0, x1, z1, y, gap, power, floor, every = 2) { // the round lamps in the coffers
    const nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap)); let n = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz; octagon(this.T, this.q.white, x, z, 0.56, y - 0.12, y, 0.56); this.T.poly(this.q.disc, Array.from({ length: 12 }, (_, k) => [x + Math.cos(k * Math.PI / 6) * 0.52, y - 0.122, z + Math.sin(k * Math.PI / 6) * 0.52])); if (n++ % every === 0) this.lamp(x, y - 0.7, z, power, floor); }
  }
  strips(x0, z0, x1, z1, y, gap, power, floor, every = 1, ok = null) { const nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap)); let n = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz; if (ok && !ok(x, z)) continue; this.box(this.q.disc, x - 0.07, y - 0.04, z - 0.9, x + 0.07, y - 0.005, z + 0.9); if (n++ % every === 0) this.lamp(x, y - 0.5, z, power, floor); } }
  // the furniture shared with West Union, on a floor at y under a ceiling at top
  set(y, top = y + 3.9, f = 0) {
    const H = this.H, D = { bx: this.box, H, T: this.T, y, top, f, m: this.m, rnd: this.rnd, lights: { push: ([x, h, z, p = 1]) => this.lamp(x, h, z, p, f) } };
    D.piece = (x, z, q, w, d, make) => { const P = (a, b) => (q === 0 ? [x + a, z + b] : q === 1 ? [x + b, z - a] : q === 2 ? [x - a, z - b] : [x - b, z + a]), [a0, b0] = P(-w / 2, 0), [a1, b1] = P(w / 2, d); make((mt, p, h0, b, s, h1, c) => { const [u0, w0] = P(p, b), [u1, w1] = P(s, c); this.box(mt, Math.min(u0, u1), y + h0, Math.min(w0, w1), Math.max(u0, u1), y + h1, Math.max(w0, w1)); }, (h, occ = false) => H.solid(a0, y, b0, a1, y + h, b1, occ, 'wood'), P); return true; };
    const t = tools(D); return { c: D, t, p: pieces(D, t), at: t.at };
  }
  // a plain room: furnished like the rest of the campus. doors: [x, z, width, along x?]
  room(kind, x0, z0, x1, z1, y, top, doors, floor, f) { this.flat(this.m[floor] || floor, x0, z0, x1, z1, y + 0.004); furnish(this.H, this.T, { id: ++this.H.n_ || (this.H.n_ = 11), now: kind, rect: [x0 + 0.12, z0 + 0.12, x1 - 0.12, z1 - 0.12], cells: [], doors: doors.map(([x, z, w = 1.2, v = 1]) => (v ? { v: 1, i: (x - w / 2) * 2, j: z * 2, n: w * 2 } : { v: 0, i: x * 2, j: (z - w / 2) * 2, n: w * 2 })) }, 1, y, top, this.box, { push: ([x, h, z, p = 1]) => this.lamp(x, h, z, p, f) }); }
  sign(text, bg, x, z, d, w, h, y, fg, font) { const [a, b] = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[d], P = (s, k) => [x + b * w / 2 * s, k, z - a * w / 2 * s]; this.T.poly(signM(text, bg, fg, font), [P(-1, y), P(1, y), P(1, y + h), P(-1, y + h)], [[0, 0], [1, 0], [1, 1], [0, 1]]); }
}

// openings in the floors
const OVAL = [-111, -14.6, -106, -3], WELL = [-131.8, -26.4, -114.5, 2], WESTLOBBY = [-131.8, -34.8, -119, -26.4], BLUE = [-131.8, 2, -128.4, 6.3], LIFT = [-117.52, 5.63, -114.78, 8.37], PIT = [-128.4, -23.7, -118.8, -4];
const CARPET = (k) => k.m.brcarpet;

// ---------------------------------------------------------------- the outer walls from within, the roof, the floors
function shell(k) {
  const { q, m, T } = k, { around } = shellTools;
  for (const [F, holes, metal] of k.H.walls) {
    const p = F.at(F.L / 2, 0, -1), north = p[2] < -35.5, store = p[2] > 20.5 || p[0] < -141.5, mt = metal ? q.clad[1] : store ? m.white : north ? q.beige : Math.abs(F.x + 130.48) < 0.01 || Math.abs(F.x + 100.58) < 0.01 ? q.stone : p[0] < -132 ? q.blue : q.cast;
    for (const [u0, u1, y0, y1] of around(0, F.L, -9.4, TOP + 0.6, holes)) if (!metal || y0 < 0) F.quad(T, mt, u1, u0, y0, y1, -0.42);
    for (const [a, b, lo, hi] of holes) { if (hi > 6) continue; for (const [u0, u1, y0, y1] of [[a - 0.02, a, lo, hi], [b, b + 0.02, lo, hi], [a, b, hi, hi + 0.02], [a, b, lo - 0.02, lo]]) F.box(T, mt === q.blue ? q.white : q.col, u0, u1, y0, y1, -0.42, -0.2, true); }
    if (metal) for (const [y0, y1] of [[0.12, 2.74], [2.77, TOP]]) for (let i = 0, u = 0; u < F.L; i++, u += 0.305) F.box(T, q.clad[(i * 7 + (i >> 2)) % 4], u, Math.min(F.L, u + 0.29), y0, y1, -0.47, -0.42, true);
  }
  const C = k.H.cube, hall = [[-130.5, -34.88, -103.3, -26.9], [-131.8, -26.9, -103.3, 10.86], [-141.31, -17.92, -131.8, 20.2], [-131.8, 10.86, -112.58, 28.2], [-103.3, -26.9, -75.8, -16.4], [-103.3, -16.4, -80.5, -7.3], [-103.3, -7.3, -85.1, 15.3], [-95.5, 15.3, -85.1, 20.1], [-104.6, 10.86, -103.3, 15.3], [-103.3, -32.9, -100.6, -28.8]];
  // the coffers under the roof; the cube lets the sky in
  k.slab(TOP + 0.02, hall, [[C.x0, C.z0, C.x1, 10.9]], null, m.waffle, 0.02, false); for (const r of hall) k.H.solid(r[0], TOP, r[1], r[2], TOP + 0.5, r[3], true);
  for (const [x0, x1, z] of [[C.x0, C.x1, C.z0]]) k.box(q.steel || q.chrome, x0, TOP - 0.02, z - 0.04, x1, 4.76, z); for (const x of [C.x0, C.x1]) k.box(q.chrome, x - 0.03, TOP - 0.02, C.z0, x + 0.03, 4.76, 10.86);
  // plaza floor, McDonald's floor, basement floor
  k.slab(P0, [[-131.8, -34.88, -103.3, 10.86], [-131.8, 10.86, -112.58, 19.9], [-103.3, -32.9, -100.6, -28.8]], [OVAL, WELL, WESTLOBBY, BLUE, LIFT, [-112.8, 5.2, -103.3, 10.86]], CARPET(k), m.ceil); k.slab(P0, [[-112.8, 5.2, -103.3, 10.86]], [], m.slatef, m.ceil);
  k.slab(P0, [[-103.3, -26.9, -75.8, -16.4], [-103.3, -16.4, -80.5, -7.3], [-103.3, -7.3, -85.1, 15.3], [-95.5, 15.3, -85.1, 20.1], [-104.6, 10.86, -103.3, 15.3]], [], CARPET(k), m.ceil);
  k.slab(M0, [[-130.4, -34.8, -103.3, -26.4], [-128.4, -26.4, -103.3, 10.6], [-128.4, 10.6, -113, 19.6], [-103.3, -26.7, -76, -16.6], [-103.3, -16.6, -80.7, -7.5], [-103.3, -7.5, -85.3, 15]], [PIT, LIFT], m.slatef, m.ceil);
  k.slab(B0, [[-131.5, -26.4, -103.3, 10.6], [-131.5, 10.6, -113, 19.6]], [LIFT], CARPET(k), null, 0.3);
  // the corner of McDonald's floor that juts into the well on the slant
  T.poly(m.slatef, [[-118.8, M0 + 0.001, -4], [-118.8, M0 + 0.001, -7.2], [-122, M0 + 0.001, -4]]); T.poly(m.ceil, [[-122, M0 - TH, -4], [-118.8, M0 - TH, -7.2], [-118.8, M0 - TH, -4]]);
  for (let i = 0; i < 8; i++) k.H.solid(-122 + i * 0.4, M0 - TH, -4 - i * 0.4 - 0.2, -121.6 + i * 0.4, M0, -4, false, 'tile');
}
export const shellTools = { around: null };

// ---------------------------------------------------------------- plaza level
function plazaLevel(k) {
  const { q, m, box, T } = k, s = k.set(P0, TOP, 2), { p, t } = s;
  // the dark metal walls either side of the way in, lime benches and tall plants along them
  const clad = (x, z0, z1, d) => { for (const [y0, y1] of [[P0, 2.74], [2.77, TOP]]) for (let i = 0, z = z0; z < z1; i++, z += 0.305) box(q.clad[(i * 7 + (i >> 2)) % 4], Math.min(x, x + d), y0, z, Math.max(x, x + d), y1, Math.min(z1, z + 0.29)); };
  k.wall('z', -103.4, -2, 10.8, P0, TOP, q.clad[1]); clad(-103.52, -2, 10.5, -0.05);
  k.wall('z', -112.7, 7.6, 10.8, P0, TOP, q.clad[1]); clad(-112.58, 7.6, 10.5, 0.05); clad(-112.82, 7.6, 10.5, -0.05);
  for (const z of [0.2, 3.4, 6.6]) t.at(-103.6, z, 'w', 2.4, 0.75, (b, h) => { b(q.lime, -1.2, 0.3, 0, 1.2, 0.46, 0.75); b(q.chrome, -1.2, 0.24, 0.02, 1.2, 0.3, 0.73); for (const e of [-1.05, 1]) for (const g of [0.08, 0.62]) b(q.chrome, e, 0, g, e + 0.05, 0.24, g + 0.05); h(0.46); });
  const palm = (x, z, y = P0, h = 1.9) => { octagon(T, m.stone, x, z, 0.3, y, y + 0.55, 0.36, q.twig); k.H.solid(x - 0.3, y, z - 0.3, x + 0.3, y + 1.2, z + 0.3, false, 'leaves'); for (const [a, r] of [[0, 0.06], [2.1, 0.09], [4.2, 0.08]]) { const X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, H = h * (0.75 + r * 2.6); k.beam(q.twig, [X, y + 0.5, Z], [X + Math.cos(a) * 0.12, y + H, Z + Math.sin(a) * 0.12], 0.014, 0.03); for (let i = 0; i < 9; i++) { const g = i * 0.698 + a, l = 0.42, e = [X + Math.cos(g) * l, y + H - 0.12 + (i % 3) * 0.1, Z + Math.sin(g) * l], n = [-Math.sin(g) * 0.075, Math.cos(g) * 0.075], c = [X + Math.cos(g) * l * 0.55, y + H + 0.1 + (i % 3) * 0.05, Z + Math.sin(g) * l * 0.55], o = [X + Math.cos(a) * 0.12, y + H, Z + Math.sin(a) * 0.12]; const L = [o, [c[0] + n[0], c[1], c[2] + n[1]], e, [c[0] - n[0], c[1], c[2] - n[1]]]; T.poly(i % 2 ? q.leaf : q.leaf2, L); T.poly(i % 2 ? q.leaf : q.leaf2, [...L].reverse()); } } };
  k.palm = palm; palm(-111.95, 10); palm(-104.6, 9.9); palm(-104.4, -31.6); palm(-104.4, -28); palm(-113.4, -25.4);
  k.sign('EXIT', '#2a0806', -108.55, 8.5, 'n', 0.5, 0.2, 3.7, '#ff5a40', HEL);
  // the notice stand and the papers by the door
  box(q.ink, -112.4, P0, 5.6, -111.7, P0 + 1.35, 7.2, true); k.sign('The Chronicle', '#17181a', -111.69, 6.4, 'e', 1.3, 0.2, P0 + 1.1);

  // the oval opening round the main stair: a curved parapet, blue inside, and the stair itself
  const [ox0, oz0, ox1, oz1] = OVAL, cx = (ox0 + ox1) / 2, r = (ox1 - ox0) / 2, N = 12, arc = Array.from({ length: N + 1 }, (_, i) => { const a = Math.PI * i / N; return [cx + Math.cos(a) * r, oz0 + r - Math.sin(a) * r]; });
  const curve = [[ox1, oz1], ...arc, [ox0, oz1]];
  for (let i = 0; i < curve.length - 1; i++) { const [a, b] = [curve[i], curve[i + 1]]; k.beam(q.cast, [a[0], P0 - TH - 0.04, a[1]], [b[0], P0 - TH - 0.04, b[1]], 0.13, 1.68); k.beam(q.oakrail, [a[0], P0 + 0.98, a[1]], [b[0], P0 + 0.98, b[1]], 0.2, 0.09); const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3)), F = frame(a, b); F.quad(T, q.blue, 0, F.L, P0 - TH - 0.04, P0 + 0.96, 0.135); F.quad(T, q.blue, F.L, 0, P0 - TH - 0.04, P0 + 0.1, -0.135); for (let j = 0; j < n; j++) { const x = a[0] + (b[0] - a[0]) * (j + 0.5) / n, z = a[1] + (b[1] - a[1]) * (j + 0.5) / n; k.H.solid(x - 0.17, P0 - TH, z - 0.17, x + 0.17, P0 + 1.05, z + 0.17); } }
  { // the corners between the curve and the square opening behind it
    for (const e of [0, 1]) for (let i = 0; i < N / 2; i++) { const a = arc[e ? N - i : i], b = arc[e ? N - i - 1 : i + 1], X = e ? ox0 : ox1, P = [[X, P0 - 0.001, oz0], [a[0], P0 - 0.001, a[1]], [b[0], P0 - 0.001, b[1]]]; T.poly(CARPET(k), e ? P : [...P].reverse()); T.poly(m.ceil, (e ? [...P].reverse() : P).map(([x, , z]) => [x, P0 - TH, z])); const x0 = Math.min(X, b[0]), x1 = Math.max(X, b[0]); k.H.solid(Math.min(x0, a[0]), P0 - TH, oz0, Math.max(x1, X), P0, Math.max(oz0 + 0.02, Math.min(a[1], b[1])), false, 'tile'); }
  }
  k.beam(q.cast, [ox0, P0 - TH - 0.04, oz1], [cx - 1.45, P0 - TH - 0.04, oz1], 0.13, 1.68); k.beam(q.cast, [cx + 1.45, P0 - TH - 0.04, oz1], [ox1, P0 - TH - 0.04, oz1], 0.13, 1.68); for (const [a, b] of [[ox0, cx - 1.45], [cx + 1.45, ox1]]) { box(q.oakrail, a, P0 + 0.98, oz1 - 0.2, b, P0 + 1.07, oz1 + 0.2); k.H.solid(a, P0 - TH, oz1 - 0.13, b, P0 + 1.05, oz1 + 0.13); }
  // the twig-and-amber sculptures that hang over it
  for (const [x, z, a] of [[-109.9, -11.4, 0.4], [-107, -8.6, 2.6]]) { let o = [x, TOP, z]; for (let i = 0; i < 9; i++) { const e = [x + Math.sin(i * 0.42 + a) * 0.75, TOP - 0.4 - i * 0.4, z + Math.cos(i * 0.37 + a) * 0.6]; k.beam(q.twig, o, e, 0.022, 0.045); if (i > 2 && i % 2) for (const s of [-1, 1]) k.beam(q.twig, e, [e[0] + s * 0.7, e[1] + 0.25, e[2] + Math.sin(i) * 0.5], 0.011, 0.022); o = e; } const w = [[x - 0.8, 2.6, z], [x + 0.2, 3.2, z + 0.15], [x + 0.75, 2.2, z + 0.1], [x, 1.7, z]]; T.poly(q.amber, w); octagon(T, q.amber, o[0], o[2], 0.05, o[1] - 0.5, o[1] - 0.2, 0.22); octagon(T, q.amber, o[0], o[2], 0.22, o[1] - 0.2, o[1] + 0.15, 0.04); }

  // round the well
  for (const [a, b, c, d] of [[-119, -34.8, -119, -26.4], [-119, -26.4, -114.5, -26.4], [-114.5, -26.4, -114.5, 2], [-114.5, 2, -128.3, 2]]) k.parapet(a, b, c, d, P0);
  k.parapet(-128.3, 2, -128.3, 6.3, P0, q.blue); k.parapet(-131.7, 6.3, -131.7, 19.8, P0, q.blue, 0.02);
  for (const [x, z] of [[-113.3, -20], [-113.3, -6.2], [-113.3, 3.6], [-104.7, -20], [-104.7, -10.5], [-122, 10], [-127.6, 10]]) k.column(x, z, P0);
  k.discs(-114.5, -34.5, -103.4, 8, TOP, 4.6, 1.5, 2, 2); k.discs(-131.5, 2.5, -113, 15.6, TOP, 4.6, 1.4, 2, 2);
  for (const [x, z] of [[-105.3, -24], [-105.3, -15.8]]) t.at(x, z, 'w', 1.9, 0.75, (b, h) => { b(q.black, -0.95, 0.32, 0, 0.95, 0.46, 0.75); for (const e of [-0.85, 0.8]) b(q.chrome, e, 0, 0.1, e + 0.05, 0.32, 0.65); h(0.46); });
  for (const [x, z] of [[-124.8, 4.6], [-121.2, 4.6]]) p.cafe(x, z); p.couch(-119, 13.8, 'n', 2.2, q.navy); p.couch(-125, 13.8, 'n', 2.2, q.navy); p.drum(-122, 12.8); p.planter(-120.6, 2.25, 's', 2.4); p.planter(-126, 2.25, 's', 2.4);
  // fieldstone and concrete round the elevator, blue about its door
  box(q.stone, -114.7, P0, 5.6, -113.1, TOP, 8.4, true, true); octagon(T, q.cast, -118.1, 7, 1.0, P0, TOP); k.H.solid(-118.8, P0, 6.1, -117.5, TOP, 7.9); box(q.blue, -117.6, 3.3, 5.4, -114.7, TOP, 8.6, true);
  k.sign('Elevator', '#1d2f78', -116.15, 5.38, 'n', 1.1, 0.24, 3.36);

  // the University Store: an open front, its name lit above, parquet inside the door
  const zf = 16; box(q.beige, -131.6, 2.95, zf - 0.15, -112.8, TOP, zf + 0.15, true, true); k.sign('THE UNIVERSITY STORE', '#cfc6b4', -121.6, zf - 0.17, 'n', 8.4, 0.8, 3.08, '#20232a', '600 56px Helvetica, Arial, sans-serif'); box(q.dim, -125.9, 3.02, zf - 0.19, -117.3, 3.06, zf - 0.15);
  k.wall('x', zf, -131.6, -127.4, P0, 2.95, q.beige); k.wall('x', zf, -115.6, -112.7, P0, 2.95, q.beige); k.glass('x', zf, -117.4, -115.6, P0, 2.95, 1);
  const shop = [[-131.7, zf, -112.6, 28.2], [-135.4, 19.85, -131.7, 21.6], [-150.4, 21.5, -131.7, 28.2], [-162.5, 27.8, -117.3, 38.2], [-159.5, 38.2, -121.9, 47.2], [-150.3, 47.2, -121.9, 50.3], [-141.3, 50.3, -121.9, 53.4], [-132.1, 53.4, -121.9, 56.5]];
  k.slab(P0, shop, [[-128, zf, -112.6, 23]], CARPET(k), null, 0.1); k.slab(P0, [[-128, zf, -112.6, 23]], [], q.parquet, null, 0.1); k.slab(3.5, shop, [], null, m.ceil, 0.02);
  for (const [z, x0, x1] of [[25, -146, -118.5], [33, -146, -118.5], [44, -146, -122.6], [51, -140.6, -122.6]]) box(q.ink, x0, 3.44, z, x1, 3.475, z + 0.5); for (let x = -145; x < -119; x += 1.7) for (const z of [25.25, 33.25, 44.25]) { if (z > 40 && x > -123) continue; box(q.black, x, 3.22, z - 0.06, x + 0.1, 3.44, z + 0.06); box(q.disc, x, 3.2, z - 0.05, x + 0.1, 3.22, z + 0.05); }
  const lit = (x, z) => [[-0.1, -1], [0.1, -1], [-0.1, 1], [0.1, 1]].every(([a, b]) => inPoly(k.H.pts, x + a, z + b)); k.strips(-160, 22, -119, 38, 3.48, 5.2, 1, 2, 2, lit); k.strips(-157, 38.5, -122.5, 52, 3.48, 5.2, 1, 2, 2, lit); k.strips(-131, 16.5, -113, 22, 3.48, 5, 1, 2, 2);
  for (const [x, z] of [[-137, 26], [-125, 31], [-137, 36], [-149, 34], [-131, 45], [-143, 45]]) k.column(x, z, P0, 3.5, 0.34, q.white);
  const wares = [q.navy, q.blue, q.white, q.stoneg, q.black, q.navy], w = () => wares[Math.floor(k.rnd() * 6)], inShop = (x, z, e) => [[-e, -e], [e, -e], [-e, e], [e, e]].every(([a, b]) => shop.some((o) => x + a > o[0] + 0.5 && x + a < o[2] - 0.5 && z + b > o[1] + 0.5 && z + b < o[3] - 0.5));
  // tiered round tables of mugs, caps and bears just inside; tables of sweatshirts, racks and shelves behind them
  for (const [x, z, plush] of [[-123.4, 19, 1], [-119.6, 19.6, 0], [-123.2, 23.6, 0], [-119.4, 24, 1]]) { for (const [rr, y] of [[0.8, 0.12], [0.72, 0.55], [0.58, 0.98], [0.4, 1.38]]) { octagon(T, q.tan, x, z, rr, P0 + y - 0.1, P0 + y, rr, q.tan); for (let i = 0; i < rr * 18; i++) { const a = i * 2 * Math.PI / (rr * 18), X = x + Math.cos(a) * (rr - 0.1), Z = z + Math.sin(a) * (rr - 0.1); box(plush ? [q.twig, q.blue, q.white, q.pink][Math.floor(k.rnd() * 4)] : w(), X - 0.07, P0 + y, Z - 0.07, X + 0.07, P0 + y + (plush ? 0.24 : 0.13), Z + 0.07); } } k.H.solid(x - 0.75, P0, z - 0.75, x + 0.75, P0 + 1.5, z + 0.75, false, 'wood'); }
  for (let x = -157; x < -119; x += 3.4) for (let z = 27; z < 54; z += 3.2) { if (!inShop(x, z, 1.3) || (x > -127 && z < 27.5) || (x > -124.6 && z > 38 && z < 47) || [[-137, 26], [-125, 31], [-137, 36], [-149, 34], [-131, 45], [-143, 45]].some(([a, b]) => Math.hypot(a - x, b - z) < 1.5)) continue; const n = Math.floor(k.rnd() * 3);
    t.at(x, z - 0.45, 's', 1.7, 0.9, (b, h) => { if (n === 0) { b(q.chrome, -0.82, 1.35, 0.42, 0.82, 1.39, 0.46); for (const e of [-0.8, 0.77]) { b(q.chrome, e, 0, 0.42, e + 0.03, 1.38, 0.46); b(q.chrome, e, 0, 0.15, e + 0.03, 0.03, 0.75); } for (let i = -0.74; i < 0.72; i += 0.12) b(w(), i, 0.62, 0.16, i + 0.07, 1.32, 0.74); } else if (n === 1) { b(q.tan, -0.85, 0, 0.05, 0.85, 0.7, 0.85); for (let i = -0.78; i < 0.6; i += 0.39) for (const g of [0.1, 0.48]) b(w(), i, 0.7, g, i + 0.33, 0.78 + k.rnd() * 0.18, g + 0.32); } else { b(q.tan, -0.85, 0, 0.38, 0.85, 1.75, 0.52); for (let j = 0; j < 4; j++) for (const g of [0.05, 0.52]) { b(q.tan, -0.85, 0.1 + j * 0.42, g, 0.85, 0.14 + j * 0.42, g + 0.33); for (let i = -0.8; i < 0.7; i += 0.27) b(w(), i, 0.14 + j * 0.42, g + 0.04, i + 0.22, 0.26 + j * 0.42 + k.rnd() * 0.16, g + 0.29); } } h(n === 2 ? 1.75 : 1.3); }); }
  for (const [x, z, L] of [[-126.4, 16.9, 0], [-129.6, 20, 1]]) t.at(x, z, L ? 'e' : 's', 3.4, 1.5, (b, h) => { b(q.tan, -1.7, 0, 0.8, 1.7, 1, 1.4); b(m.stone, -1.75, 1, 0.75, 1.75, 1.05, 1.45); for (const e of [-1, 0.6]) b(q.black, e, 1.05, 0.95, e + 0.4, 1.4, 1); h(1.05); });
  t.at(-114.3, 18.6, 'w', 0.5, 0.45, (b, h) => { for (let i = 0; i < 4; i++) b([q.blue, q.white, q.navy, q.orange][i], -0.22, 0.15 + i * 0.42, 0.1, 0.22, 0.52 + i * 0.42, 0.14); b(q.chrome, -0.25, 0, 0, 0.25, 1.85, 0.08); h(1.8); });
  // the bookshop end
  for (let x = -131; x < -123; x += 1.05) for (const z of [55.9]) t.at(x, z, 'n', 1, 0.36, (b, h) => { b(q.tan, -0.5, 0, 0, 0.5, 2.3, 0.03); for (let j = 0; j < 6; j++) { b(q.tan, -0.5, j * 0.38 + 0.02, 0, 0.5, j * 0.38 + 0.05, 0.34); if (j < 5) b(m.books, -0.48, j * 0.38 + 0.05, 0.03, 0.48, j * 0.38 + 0.32, 0.28); } h(2.3, true); });
}

// ---------------------------------------------------------------- the Landing
function landing(k) {
  const { q, m, box, T } = k, s = k.set(L0, TOP, 3), { p, t } = s, W = -131.7;
  k.slab(L0, [[-131.8, -26.4, -128.4, 2]], [], CARPET(k), m.ceil, 0.3); k.slab(L0, [[-137.6, -17.7, -131.8, 19.8], [-140.9, -17.7, -137.6, -9.6]], [], CARPET(k), null, 0.4); k.slab(LOW, [[-141.2, -9.6, -137.6, 19.8]], [], q.tilef, null, 0.4);
  k.wall('x', 19.75, -141.2, -131.6, LOW - 0.4, TOP, q.blue);
  // the concrete that carries the walk along the well, and the blue wall under the plaza floor
  k.wall('z', -128.4, -26.4, 6.2, -9.02, L0 - 0.01, q.cast); k.wall('x', -26.4, -131.8, -128.4, -9.02, L0 - 0.01, q.cast); k.wall('z', W, 2, 19.8, L0 - 0.4, P0 - 0.02, q.blue); k.wall('x', 6.35, -131.7, -128.3, -9.02, P0 - TH, q.cast);
  k.parapet(-128.4, -23.7, -128.4, 2, L0, q.cast, 0.32); k.parapet(-131.8, -26.4, -128.4, -26.4, L0, q.cast, 0.32);
  // up to the plaza between blue walls; down to McDonald's by the west lobby
  k.stair(-130.1, 2, 's', 2.9, 0.5, L0, P0, q.blue, 99); k.stair(-125.2, -25.05, 'w', 2.1, 0.4, M0, L0, q.cast, 99);
  // the window side lies two steps lower, behind a railing
  for (const [z0, z1] of [[-9.6, -3], [-0.6, 9.4], [11.8, 19.7]]) k.bars(-137.55, z0, -137.55, z1, L0); for (const [z0, z1] of [[-3, -0.6], [9.4, 11.8]]) box(m.step, -137.95, LOW, z0, -137.6, LOW + 0.2, z1, true);
  k.wall('x', -9.6, -141, -137.5, LOW - 0.1, L0, q.blue);
  // the raised corner with beanbags
  box(q.blue, -135.6, L0, 12.6, -131.8, L0 + 0.44, 19.7, true); k.flat(CARPET(k), -135.6, 12.6, -131.8, 19.7, L0 + 0.445); box(m.step, -134.6, L0, 12.2, -133, L0 + 0.22, 12.6, true); k.bars(-135.55, 12.65, -134.6, 12.65, L0 + 0.44); k.bars(-133, 12.65, -131.9, 12.65, L0 + 0.44); k.bars(-135.55, 12.65, -135.55, 19.6, L0 + 0.44);
  { const h = k.set(L0 + 0.44, TOP, 3); for (const [x, z, c] of [[-134.6, 14.8, q.pink], [-133, 15.2, q.lime], [-134.8, 17.2, q.lime], [-132.8, 18.3, q.pink], [-134.3, 19, q.pink]]) { octagon(T, c, x, z, 0.42, L0 + 0.44, L0 + 0.8, 0.36, c); octagon(T, c, x + 0.12, z + 0.1, 0.26, L0 + 0.8, L0 + 1.2, 0.12, c); k.H.solid(x - 0.35, L0 + 0.44, z - 0.35, x + 0.35, L0 + 0.95, z + 0.35, false, 'wood'); } h.p.drum(-133.6, 16.8, 0.45, 0.45, q.tan); }
  // blue columns, a great silver duct, the round sign
  for (const [x, z] of [[-136.6, -4], [-136.6, 5], [-136.6, 14]]) k.column(x, z, L0, TOP, 0.4, q.blue);
  k.discs(-141, -17, -132, 19.6, TOP, 5.2, 1.4, 3, 2); for (let z = -9; z < 19.4; z += 2.4) { const n = Math.min(19.6, z + 2.36), R = 0.34, y = 1.95, x = -140.1; for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, b = a + Math.PI / 5; T.poly(q.duct, [[x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, n], [x + Math.cos(a) * R, y + Math.sin(a) * R, n]].reverse()); T.poly(q.duct, [[x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, n], [x + Math.cos(a) * R, y + Math.sin(a) * R, n]]); } }
  { const X = -131.9, Y = 1.75, Z = 0.6, R = 0.78, disc = (z, o) => { const P = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12; return [X + Math.cos(a) * R, Y + Math.sin(a) * R, z]; }); T.poly(q.violet || signBlue(), o > 0 ? P : P.reverse()); }; disc(Z + 0.13, 1); disc(Z - 0.13, -1); for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, b = a + Math.PI / 12, r = R + 0.02, P = [[X + Math.cos(a) * r, Y + Math.sin(a) * r, Z + 0.15], [X + Math.cos(b) * r, Y + Math.sin(b) * r, Z + 0.15], [X + Math.cos(b) * r, Y + Math.sin(b) * r, Z - 0.15], [X + Math.cos(a) * r, Y + Math.sin(a) * r, Z - 0.15]]; T.poly(q.ink, P); T.poly(q.ink, [...P].reverse()); } for (const [w, y] of [['THE', 0.1], ['LANDING', -0.42]]) for (const [d, z] of [['s', Z + 0.14], ['n', Z - 0.14]]) k.sign(w, '#3a2fa0', X, z, d, w === 'THE' ? 1.3 : 1.3, 0.34, Y + y, '#e9e6f4', '900 56px Helvetica, Arial, sans-serif'); for (const [d, z] of [[0, Z + 0.135], [1, Z - 0.145]]) box(q.chalk, X - 0.48, Y + 0.0, z, X + 0.42, Y + 0.05, z + 0.01); box(q.ink, X - 0.05, Y + R, Z - 0.05, X + 0.05, TOP, Z + 0.05); }
  // lime banquettes and white tables at the windows, blond chairs along the railing, a long table
  const perf = (x, z, d, c = q.white) => t.at(x, z, d, 0.46, 0.46, (b, h) => { b(c, -0.22, 0.42, 0, 0.22, 0.46, 0.44); b(c, -0.22, 0.46, 0, 0.22, 0.86, 0.04); for (const e of [-0.2, 0.17]) for (const g of [0.02, 0.39]) b(c === q.white ? q.white : q.chrome, e, 0, g, e + 0.03, 0.42, g + 0.03); h(0.46); });
  const lo = k.set(LOW, TOP, 3), chairAt = (x, z, d, c) => { const a = lo.at; a(x, z, d, 0.46, 0.46, (b, h) => { b(c, -0.22, 0.42, 0, 0.22, 0.46, 0.44); b(c, -0.22, 0.46, 0, 0.22, 0.86, 0.04); for (const e of [-0.2, 0.17]) for (const g of [0.02, 0.39]) b(c, e, 0, g, e + 0.03, 0.42, g + 0.03); h(0.46); }); };
  for (const z of [1.6, 13.3]) { lo.at(-140.85, z, 'e', 6.2, 0.7, (b, h) => { b(q.lime, -3.1, 0.12, 0, 3.1, 0.46, 0.7); b(q.lime, -3.1, 0.46, 0, 3.1, 0.95, 0.16); b(q.black, -3.1, 0, 0.05, 3.1, 0.12, 0.65); h(0.46); }); for (const e of [-2.1, 0, 2.1]) { lo.at(-139.95, z + e, 'e', 0.8, 0.8, (b, h) => { b(q.white, -0.4, 0.71, 0, 0.4, 0.75, 0.8); b(q.black, -0.03, 0, 0.37, 0.03, 0.71, 0.43); b(q.black, -0.25, 0, 0.15, 0.25, 0.03, 0.65); h(0.75); }); chairAt(-138.6, z + e, 'w', q.white); } }
  for (const z of [-7.4, -5.3]) { lo.at(-140.7, z, 'e', 0.8, 0.8, (b, h) => { b(q.white, -0.4, 0.71, 0, 0.4, 0.75, 0.8); b(q.black, -0.03, 0, 0.37, 0.03, 0.71, 0.43); h(0.75); }); chairAt(-139.3, z, 'w', q.white); }
  t.at(-134.4, -6, 's', 2.4, 1, (b, h) => { b(q.white, -1.2, 0.7, 0, 1.2, 0.75, 1); for (const e of [-1, 0.95]) b(q.black, e, 0, 0.2, e + 0.05, 0.7, 0.8); h(0.75); }); for (const x of [-135.1, -134.4, -133.7]) { perf(x, -6.7, 's'); perf(x, -4.3, 'n'); }
  for (const z of [3, 7.4]) { t.at(-134.4, z, 's', 0.9, 0.9, (b, h) => { b(q.tan, -0.45, 0.7, 0, 0.45, 0.75, 0.9); b(q.black, -0.03, 0, 0.42, 0.03, 0.7, 0.48); h(0.75); }); perf(-134.4, z - 0.7, 's', q.tan); perf(-134.4, z + 1.6, 'n', q.tan); }
  // the black and white mural on the end wall
  k.box(q.chalk, -140.8, 0.6, 19.42, -136.2, 3.4, 19.5); for (let i = 0; i < 70; i++) { const x = -140.6 + k.rnd() * 4.1, y = 0.7 + k.rnd() * 2.4, w = 0.1 + k.rnd() * 0.45, h = 0.05 + k.rnd() * 0.3; box(q.ink, x, y, 19.4 - i * 0.0004, Math.min(-136.3, x + w), Math.min(3.35, y + h), 19.42); } box(q.gold, -139, 1.9, 19.36, -138.4, 2.5, 19.4);
  // the glass-fronted room at the head of the walk
  k.wall('x', -9.6, -140.9, -131.8, L0, TOP, q.blue, [[-140.9, -137.6, 2.2, -0.9]]); k.wall('z', -131.75, -17.8, -9.6, L0, TOP, q.white, [[-17, -11.8, 1.6, L0 + 1], [-11.6, -10.4, L0 + 2.4]]); k.glass('z', -131.75, -17, -11.8, L0 + 1, 1.6, 4); k.glass('x', -9.6, -140.9, -137.6, -0.9, 2.2, 2);
  k.room('seminar', -140.8, -17.6, -131.9, -9.7, L0, TOP, [[-131.9, -11, 1.2, 0]], 'carpet', 3); k.sign('Student Involvement', '#1d2f78', -131.6, -11, 'e', 1.6, 0.22, L0 + 2.5);
  // a fig tree by the rail
  { const x = -131, z = -9; octagon(T, q.white, x, z, 0.35, L0, L0 + 0.6, 0.42, q.twig); k.H.solid(x - 0.35, L0, z - 0.35, x + 0.35, L0 + 1.6, z + 0.35, false, 'leaves'); k.beam(q.twig, [x, L0 + 0.5, z], [x + 0.1, L0 + 2.1, z], 0.03, 0.06); for (let i = 0; i < 150; i++) { const a = k.rnd() * 6.283, r = Math.sqrt(k.rnd()) * 0.95, y = L0 + 1.7 + k.rnd() * 1.4, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r, l = 0.09 + k.rnd() * 0.06, P = [[X - l, y, Z], [X, y + 0.04, Z + l * 0.6], [X + l, y - 0.03, Z], [X, y + 0.04, Z - l * 0.6]]; T.poly(i % 3 ? q.leaf : q.leaf2, P); T.poly(i % 3 ? q.leaf : q.leaf2, [...P].reverse()); } }
  void p;
}
let sb = null; const signBlue = () => (sb ||= new THREE.MeshStandardMaterial({ color: '#3a2fa0', emissive: '#3a2fa0', emissiveIntensity: 0.55, roughness: 0.4 }));

// ---------------------------------------------------------------- McDonald's level
function foodLevel(k) {
  const { q, m, box, T } = k, top = P0 - TH, s = k.set(M0, top, 1), { p, t } = s, y = M0;
  k.stair((OVAL[0] + OVAL[2]) / 2, -3 - 16 * 0.42, 's', 2.5, 0.42, M0, P0, q.cast, 6);
  // the edge of the well
  for (const [a, b, c, d] of [[-128.4, -23.7, -118.8, -23.7], [-118.8, -21, -118.8, -17], [-118.8, -10.5, -118.8, -7.2], [-122, -4, -128.3, -4]]) k.parapet(a, b, c, d, y);
  { const a = [-118.8, -7.2], b = [-122, -4]; k.beam(q.cast, [a[0], y - TH, a[1]], [b[0], y - TH, b[1]], 0.13, TH + 0.98); k.beam(q.oakrail, [a[0], y + 0.98, a[1]], [b[0], y + 0.98, b[1]], 0.18, 0.09); for (let i = 0; i < 16; i++) { const x = a[0] + (b[0] - a[0]) * (i + 0.5) / 16, z = a[1] + (b[1] - a[1]) * (i + 0.5) / 16; k.H.solid(x - 0.16, y - 0.3, z - 0.16, x + 0.16, y + 1.07, z + 0.16); } }
  for (const [x, z] of [[-113.3, -20], [-113.3, -5.6], [-104.7, -20], [-122.6, -1.4]]) k.column(x, z, y, x < -120 ? TOP : top, 0.4);
  k.column(-124.6, -13.4, B0); // stands free in the well, through all three levels
  // the west lobby: slate, tall windows on the court, planters, benches, the amber lantern
  for (const z of [-33.9, -27.8]) k.palm ? k.palm(-129.2, z, y) : palmAt(k, -129.2, z, y); palmAt(k, -128.2, -34, y); box(q.ink, -130, y, -27.1, -129.4, y + 0.95, -26.6, true);
  k.sign('EXIT', '#2a0806', -130.02, -30.92, 'e', 0.5, 0.2, y + 2.62, '#ff5a40', HEL);
  t.at(-126.4, -34.5, 's', 1.8, 0.8, (b, h) => { b(q.green, -0.9, 0.3, 0, 0.9, 0.46, 0.8); for (let i = 0; i < 9; i++) b([q.orange, q.white, q.pink, q.lime, q.navy][i % 5], -0.9 + i * 0.2, 0.5, 0, -0.71 + i * 0.2, 1.15, 0.1); b(q.orange, -0.9, 1.15, 0, 0.9, 1.4, 0.14); b(q.chrome, -0.9, 0, 0.05, 0.9, 0.05, 0.75); h(0.46); }); p.rug(-124.2, -32.6, 2.6, 1.8); p.couch(-122.6, -34.4, 's', 1.3, q.orange); p.drum(-124.2, -33.4);
  { const x = -126.2, z = -31; k.beam(q.twig, [x, TOP, z], [x + 0.3, 2.6, z], 0.02, 0.05); k.beam(q.twig, [x + 0.3, 2.6, z], [x - 0.9, 2.2, z + 0.2], 0.03, 0.05); k.beam(q.twig, [x + 0.3, 2.6, z], [x + 0.7, 1.3, z], 0.015, 0.03); octagon(T, q.amber, x + 0.7, z, 0.06, 0.1, 0.7, 0.42); octagon(T, q.amber, x + 0.7, z, 0.42, 0.7, 1.3, 0.05); T.poly(q.amber, [[x - 0.2, TOP - 0.1, z], [x + 0.2, TOP - 0.1, z], [x + 0.02, 2.4, z]]); k.lamp(x + 0.7, 0.2, z, 1.2, 0); }
  k.discs(-130, -34.5, -119.5, -26.8, TOP, 4.6, 1.6, 0, 1);
  // ATM and vending: a concrete room with a rounded opening towards the stair
  const [vx0, vz0, vx1, vz1] = [-118.6, -17, -114.4, -10.5]; for (const [ax, at, a, b, g] of [['x', vz0, vx0, vx1], ['x', vz1, vx0, vx1], ['z', vx0, vz0, vz1], ['z', vx1, vz0, vz1, [[-15, -12.6, y + 2.45]]]]) k.wall(ax, at, a, b, y, top, q.cast, g, 0.13);
  for (const [z, d] of [[-15, 1], [-12.6, -1]]) for (let i = 0; i < 10; i++) { const r = 0.7, w = r / 10, h = 2.45 - r + Math.sqrt(r * r - (r - (i + 0.5) * w) ** 2), p = z + d * i * w, e = p + d * w; box(q.cast, vx1 - 0.13, y + h, Math.min(p, e), vx1 + 0.13, y + 2.46, Math.max(p, e)); }
  k.flat(q.red, vx0, vz0, vx1, vz1, y + 0.006); k.sign('ATM & VENDING', '#5a4030', vx1 + 0.14, -16.2, 'e', 1.1, 0.3, y + 2.1, '#e8a860', HEL);
  t.at(-116.6, -16.86, 's', 0.9, 0.7, (b, h) => { b(q.red, -0.45, 0, 0, 0.45, 1.9, 0.6); b(q.ink, -0.3, 1.05, 0.6, 0.3, 1.5, 0.62); b(m.screen, -0.2, 1.12, 0.62, 0.2, 1.42, 0.625); b(q.chrome, -0.25, 0.85, 0.6, 0.25, 0.95, 0.68); h(1.9, true); }); k.sign('ATM', '#c0281c', -116.6, -16.25, 's', 0.8, 0.26, y + 1.58, '#ffd23c', HEL);
  for (let i = 0; i < 5; i++) t.at(vx0 + 0.15, -15.6 + i * 1.02, 'e', 0.96, 0.85, (b, h) => { b(q.ink, -0.48, 0, 0, 0.48, 1.9, 0.8); b(q.machine[i % 3], -0.44, 1.55, 0.8, 0.44, 1.85, 0.82); b(q.dim, -0.42, 0.55, 0.78, 0.2, 1.5, 0.801); for (let r = 0; r < 5; r++) for (let j = 0; j < 5; j++) b([q.red, q.blue, q.lime, q.orange, q.white][(r * 2 + j + i) % 5], -0.38 + j * 0.115, 0.6 + r * 0.18, 0.8, -0.3 + j * 0.115, 0.72 + r * 0.18, 0.815); b(q.chrome, 0.26, 0.9, 0.8, 0.4, 1.3, 0.82); h(1.9, true); });
  k.lamp(-116.4, y + 3, -13.8, 1.1, 1); for (const z of [-15.4, -12.2]) box(q.disc, -116.9, top - 0.04, z - 0.6, -116.2, top - 0.005, z + 0.6);
  // its wall on the well carries the scoreboard and a player's portrait
  { const x = vx0 - 0.15; box(q.ink, x - 0.06, y + 0.95, -15.6, x, y + 1.9, -11.8); k.sign('DUKE        VISITOR', '#16307a', x - 0.07, -13.7, 'w', 3.6, 0.36, y + 1.46, '#ffffff', HEL); for (const z of [-15, -13.3]) box(q.ink, x - 0.08, y + 1.05, z, x - 0.06, y + 1.38, z + 0.9); k.sign('TEAM FOULS', '#1c1d22', x - 0.075, -13.6, 'w', 0.9, 0.14, y + 1.15); box(q.dim, x - 0.12, y + 0.72, -14.8, x - 0.02, y + 0.78, -12.6); }
  // McDonald's: the counter behind the stair, menus lit over it, kiosks before it
  const cz = 7.4; k.wall('x', 10.42, -113, -103.4, y, top, q.white); k.wall('z', -113, 5, 10.42, y, top, q.stone); k.wall('z', -103.4, 2, 10.42, y, top, q.tan); box(q.ink, -112.9, y + 2.35, cz - 0.4, -103.5, top, cz + 0.4, true); k.sign("McDonald's", '#b3141c', -108.2, cz - 0.42, 'n', 4.6, 0.78, y + 2.75, '#ffffff', HEL);
  { const arch = (x) => { const P = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; P.push([x - Math.cos(a) * 0.2, y + 2.8 + Math.sin(a) * 0.72, cz - 0.44]); } for (let i = 0; i < 10; i++) k.beam(q.gold, P[i], P[i + 1], 0.03, 0.09); }; for (const c of [-111.4, -105]) { arch(c - 0.2); arch(c + 0.2); } }
  for (let i = 0; i < 6; i++) { const x = -112.4 + i * 1.5; box(i % 2 ? q.dim : q.warm, x, y + 2.4, cz - 0.415, x + 1.4, y + 2.72, cz - 0.4); }
  t.at(-108.2, cz + 0.35, 'n', 8.9, 0.75, (b, h) => { b(q.tan, -4.45, 0, 0, 4.45, 0.98, 0.7); b(q.gold, -4.45, 0.86, 0.7, 4.45, 0.92, 0.715); b(q.white, -4.45, 0.98, -0.05, 4.45, 1.03, 0.78); for (const e of [-3.2, -1, 1.2, 3.4]) { b(q.ink, e, 1.03, 0.2, e + 0.36, 1.36, 0.26); b(m.screen, e + 0.03, 1.07, 0.14, e + 0.33, 1.33, 0.2); } h(1.03); });
  t.at(-108.2, 10.28, 'n', 8.6, 0.8, (b, h) => { b(q.chrome, -4.3, 0, 0, 4.3, 0.92, 0.8); b(q.chrome, -4.3, 1.9, 0, 4.3, 2.4, 0.7); for (let e = -3.9; e < 3.8; e += 1.3) { b(q.ink, e, 0.92, 0.1, e + 0.9, 1.35, 0.6); b(q.warm, e + 0.1, 1.6, 0.1, e + 0.8, 1.64, 0.5); } h(1.4); });
  for (const x of [-111.6, -110.2, -106.2]) t.at(x, 5.2, 'n', 0.7, 0.3, (b, h) => { b(q.white, -0.32, 0, 0.05, 0.32, 1.9, 0.25); b(m.screen, -0.26, 0.85, 0.25, 0.26, 1.75, 0.255); b(q.gold, -0.08, 1.78, 0.25, 0.08, 1.86, 0.256); h(1.9); });
  k.lamp(-108.2, y + 2.6, 9, 1.1, 1); k.strips(-113, -3, -103.6, 6, top, 4.4, 1.1, 1, 1); k.strips(-113, -34, -103.6, -15, top, 4.6, 1.2, 1, 1); k.strips(-106, -14.5, -103.6, -3, top, 5, 1, 1, 1);
  // green booths, white tables along the rail of the well
  for (const z of [-8.9, -6.6]) booth(k, -116.9, z, y); for (let x = -127.2; x < -118; x += 2.05) booth(k, x, -2.55, y); for (let x = -127; x < -119; x += 2.6) if (Math.abs(x + 122.6) > 1) p.cafe(x, 0.9);
  for (const [x, z] of [[-116.4, -1.8], [-116.4, 1.4]]) p.cafe(x, z); p.couch(-112.2, -23.6, 'e', 1.9, q.navy); p.planter(-112.2, -21.6, 'e', 1.4); p.rug(-111, -23.6, 1.8, 2.7);
  k.strips(-128, -3.6, -114.6, 4.8, top, 4.4, 1.1, 1, 1);
  t.at(-114.1, -9.6, 'e', 1.6, 0.6, (b, h) => { b(q.ink, -0.8, 0, 0, 0.8, 1, 0.55); for (const e of [-0.55, 0.2]) b(q.white, e, 0.62, 0.55, e + 0.3, 0.86, 0.555); h(1); });
  // the lounge with the green wall east of the stair
  for (const [ax, at, a, b, mt, g] of [['z', -103.4, -26.6, -14.4, q.tan, [[-16.7, -14.9]]], ['z', -103.4, -4.6, 2, q.tan, []], ['x', -14.4, -103.4, -93.2, q.tan, []], ['x', -4.6, -103.4, -93.2, q.beige, []], ['z', -93.2, -14.4, -4.6, q.green, []]]) k.wall(ax, at, a, b, y, top, mt, g);
  t.at(-93.35, -9.5, 'w', 2.2, 0.1, (b) => { b(q.ink, -1.1, 1.3, 0.02, 1.1, 2.5, 0.08); }); t.at(-93.5, -9.5, 'w', 4.6, 0.9, (b, h) => { b(q.pink, -2.3, 0.12, 0, 2.3, 0.46, 0.8); b(q.pink, -2.3, 0.46, 0, 2.3, 1, 0.18); h(0.46); }); for (const z of [-11, -9.5, -8]) p.cafe(-96, z, q.orange); p.couch(-101.6, -13.4, 's', 1.9, q.navy); p.rug(-100.6, -11.4, 3.6, 2.7); p.shell(-101.8, -9.2, 'n', q.orange); p.shell(-99.6, -9.2, 'n', q.lime); p.drum(-100.6, -11.2); p.lounge(-100.3, -7, 1); k.strips(-103, -14, -93.4, -5, top, 4.2, 1.1, 1, 1);
  // the Gothic Grill under the University Store: fieldstone, pointed arches, a gargoyle at the door
  k.wall('x', 5.2, -128.4, -118.7, y, top, q.stone, [[-127.3, -124.3, y + 2.7], [-122.6, -119.8, y + 2.5, y + 1.02]]); k.glass('x', 5.2, -122.6, -119.8, y + 1.02, y + 2.5, 3); k.wall('z', -118.7, 5.2, 19.6, y, top, q.stone, [[10.2, 11.4]]); k.wall('z', -128.3, 5.2, 19.6, y, top, q.cast); k.wall('x', 9.4, -118.7, -113, y, top, q.cast, [[-114.5, -113.3]]); k.wall('z', -113, 10.42, 19.6, y, top, q.beige); k.wall('x', 12.2, -118.7, -113, y, top, q.beige, [[-117.8, -116.8], [-115.2, -114.2]]); k.wall('z', -116, 12.2, 19.5, y, top, q.beige);
  k.sign('Gothic Grill', '#1a1718', -122.9, 5.07, 'n', 3.4, 0.6, y + 2.92, '#e8c98a', '700 56px "Old English Text MT", Georgia, serif');
  for (const x of [-127.5, -124.1]) for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, c = -125.8, w = x - c, X = (v) => c + w * Math.sqrt(1 - v * v), P = [[X(a), y + 1.7 + a * 1.2, 5.04], [X(b), y + 1.7 + b * 1.2, 5.04]]; k.beam(q.col, P[0], P[1], 0.09, 0.2); if (!i) box(q.col, x - 0.12, y, 4.98, x + 0.12, y + 1.8, 5.12); }
  { const x = -123.4, z = 4.6, g = q.gargoyle; box(g, x - 0.35, y, z - 0.35, x + 0.35, y + 0.9, z + 0.35, true); octagon(T, g, x, z, 0.26, y + 0.9, y + 1.35, 0.2); octagon(T, g, x, z - 0.12, 0.17, y + 1.35, y + 1.62, 0.13, g); box(g, x - 0.07, y + 1.4, z - 0.42, x + 0.07, y + 1.52, z - 0.2); for (const e of [-1, 1]) { k.beam(g, [x + e * 0.1, y + 1.58, z - 0.1], [x + e * 0.17, y + 1.82, z], 0.03, 0.05); const W = [[x + e * 0.16, y + 1.3, z + 0.1], [x + e * 0.8, y + 1.85, z + 0.2], [x + e * 0.7, y + 1.3, z + 0.2], [x + e * 0.5, y + 1.05, z + 0.16]]; T.poly(g, W); T.poly(g, [...W].reverse()); k.beam(g, [x + e * 0.16, y + 0.95, z - 0.15], [x + e * 0.16, y + 0.92, z - 0.36], 0.06, 0.1); } }
  k.flat(m.boards, -128.3, 5.3, -118.8, 19.5, y + 0.005); p.counter(-123.5, 19.3, 'n', 7.6, 'The Grill', '#1a1718', m.dark);
  t.at(-119, 14.4, 'w', 5, 2.2, (b, h) => { b(m.dark, -2.5, 0, 0, 2.5, 2.4, 0.08); for (let r = 0; r < 3; r++) { b(q.tan, -2.4, 1.1 + r * 0.42, 0.08, 2.4, 1.14 + r * 0.42, 0.3); for (let e = -2.3; e < 2.2; e += 0.15) if (k.rnd() < 0.85) b([q.leaf, q.brass, q.orange, q.white, q.navy][Math.floor(k.rnd() * 5)], e, 1.14 + r * 0.42, 0.14, e + 0.07, 1.36 + r * 0.42 + k.rnd() * 0.08, 0.22); } b(m.dark, -2.5, 0, 1.4, 2.5, 1.05, 1.9); b(q.brass, -2.55, 1.05, 1.35, 2.55, 1.1, 2); h(1.1); });
  for (let z = 12.4; z < 16.6; z += 0.9) t.at(-121.5, z, 'w', 0.4, 0.4, (b) => { b(m.dark, -0.18, 0.7, 0, 0.18, 0.76, 0.38); b(q.ink, -0.03, 0, 0.16, 0.03, 0.7, 0.22); });
  for (const z of [9, 12, 15]) { booth(k, -127.1, z, y, q.rust); if (z !== 9) p.cafe(-124.3, z, m.dark); } for (const z of [8, 11, 14]) for (const x of [-126, -122.6]) { box(q.ink, x - 0.01, top - 0.9, z - 0.01, x + 0.01, top, z + 0.01); octagon(T, q.warm, x, z, 0.2, top - 1.2, top - 0.9, 0.1, q.ink); } k.lamp(-124.4, y + 2.6, 8.6, 1.1, 1); k.lamp(-124.4, y + 2.6, 15, 1.1, 1);
  k.room('bath', -118.6, 12.3, -116.1, 19.5, y, top, [[-117.3, 12.3, 1]], 'vinyl', 1); k.room('bath', -115.9, 12.3, -113.1, 19.5, y, top, [[-114.7, 12.3, 1]], 'vinyl', 1); k.sign('RESTROOMS', '#1d2f78', -113.9, 9.26, 'n', 1.1, 0.24, y + 2.5); k.lamp(-115, y + 2.6, 10.8, 0.7, 1);
  // offices and a game room east of the lounge
  for (const [ax, at, a, b, g] of [['x', -17, -103.4, -76.3, [[-98, -96.8], [-88, -86.8]]], ['z', -90, -26.6, -17, []], ['x', -14.4, -93.2, -80.8, [[-88, -86.8]]], ['x', -7.8, -93.2, -80.8, []]]) k.wall(ax, at, a, b, y, top, q.beige, g);
  k.room('seminar', -103.3, -26.5, -90.1, -17.1, y, top, [[-97.4, -17.1]], 'carpet', 1); k.room('office', -89.9, -26.5, -76.4, -17.1, y, top, [[-87.4, -17.1]], 'carpet', 1); k.room('music', -93.1, -14.3, -80.9, -7.9, y, top, [[-87.4, -14.3]], 'boards', 1); k.lamp(-98, y + 2.8, -15.7, 0.8, 1); k.lamp(-86, y + 2.8, -15.7, 0.8, 1);
  for (const [n, x] of [['Meeting Room', -96.2], ['Event Management', -86.2]]) k.sign(n, '#1d2f78', x, -16.87, 's', 1.3, 0.2, y + 1.7); k.sign('Music Room', '#1d2f78', -86.2, -14.53, 'n', 1.3, 0.2, y + 1.7);
}
const booth = (k, x, z, y, c = k.q.lime) => k.set(y).at(x, z - 0.95, 's', 1.5, 1.9, (b, s) => { const q = k.q; for (const o of [0, 1]) { const f = (mt, a, h0, k0, a1, h1, k1) => b(mt, a, h0, o ? 1.9 - k1 : k0, a1, h1, o ? 1.9 - k0 : k1); f(q.black, -0.75, 0, 0.05, 0.75, 0.1, 0.5); f(c, -0.75, 0.1, 0, 0.75, 0.45, 0.55); f(c, -0.75, 0.45, 0, 0.75, 1.02, 0.14); } b(q.white, -0.72, 0.7, 0.6, 0.72, 0.75, 1.3); b(q.chrome, -0.05, 0, 0.9, 0.05, 0.7, 1); s(1.02); });
const palmAt = (k, x, z, y) => { const { q, m, T } = k; octagon(T, m.stone, x, z, 0.32, y, y + 0.6, 0.38, q.twig); k.H.solid(x - 0.3, y, z - 0.3, x + 0.3, y + 1.2, z + 0.3, false, 'leaves'); k.beam(q.twig, [x, y + 0.5, z], [x + 0.05, y + 1.5, z], 0.02, 0.04); for (let i = 0; i < 26; i++) { const a = i * 2.4, l = 0.65, h = y + 1 + (i % 5) * 0.2, e = [x + Math.cos(a) * l, h + 0.12, z + Math.sin(a) * l], c = [x + Math.cos(a) * l * 0.5, h + 0.28, z + Math.sin(a) * l * 0.5], n = [-Math.sin(a) * 0.05, Math.cos(a) * 0.05], P = [[x, h, z], [c[0] + n[0], c[1], c[2] + n[1]], e, [c[0] - n[0], c[1], c[2] - n[1]]]; T.poly(i % 2 ? q.leaf : q.leaf2, P); T.poly(i % 2 ? q.leaf : q.leaf2, [...P].reverse()); } };

// ---------------------------------------------------------------- the basement
function basement(k) {
  const { q, m, box } = k, y = B0, top = M0 - TH, s = k.set(y, top, 0), { p, t } = s;
  k.stair(-118.8 - 16 * 0.42, -22.35, 'e', 2.3, 0.42, B0, M0, null, 6); { const x0 = -118.8 - 16 * 0.42; for (const z of [-23.55, -21.15]) k.bars(x0, z, -118.8, z, B0 + 0.27, M0); }
  // chandelier: four tiers of hanging glass in lilac, blue, green and yellow
  { const X = -121.6, Z = -9.4, c = TOP; [[1.35, 0, 1.15], [1.05, 0.95, 1.2], [0.74, 1.95, 1.1], [0.38, 2.85, 1.1]].forEach(([r, d, l], i) => { const h = c - 0.9 - d; for (let j = 0; j < 14; j++) for (const g of [-1, 1]) { const e = -r + (j + 0.5) * r / 7; box(q.glass[i], X + e - 0.05, h - l + (j % 3) * 0.08, Z + g * r - 0.02, X + e + 0.05, h, Z + g * r + 0.02); box(q.glass[i], X + g * r - 0.02, h - l + (j % 3) * 0.08, Z + e - 0.05, X + g * r + 0.02, h, Z + e + 0.05); } box(q.chrome, X - r, h, Z - r, X + r, h + 0.03, Z + r); }); box(q.black, X - 0.02, c - 0.9, Z - 0.02, X + 0.02, c, Z + 0.02); k.lamp(X, 1, Z, 1.8, 0); }
  k.discs(-128, -26, -115, 1.6, TOP, 5.2, 1.9, 0, 2); for (const [X, Z] of [[-127.4, -20], [-127.4, -9.6]]) k.lamp(X, y + 3, Z, 1.2, 0); k.lamp(-116, y + 3.2, -24, 1, 0);
  // the hall: sofas along the concrete, a planter, painted panels, the trophy case, glass meeting rooms opposite
  for (const [z, c] of [[-17.6, q.navy], [-12.4, q.navy]]) p.couch(-128.1, z, 'e', 2, c); p.couch(-125.4, -16.2, 'w', 1.2, q.orange); p.couch(-125.4, -13.6, 'w', 1.2, q.orange); p.drum(-126.7, -15.2, 0.34, 0.42, q.tan); p.drum(-126.7, -14.2, 0.34, 0.42, q.tan); p.art(-128.25, -8, 'e'); p.art(-128.25, -3.6, 'e'); p.planter(-128, -5.8, 'e', 1.6); p.shell(-125.6, -7.6, 'w', q.black); p.shell(-125.6, -5.4, 'w', q.orange); p.drum(-126.8, -6.5);
  for (const z of [-14.8, -5.6]) { box(q.chrome, -128.28, y + 2.35, z - 1.2, -128.1, y + 2.43, z + 1.2); box(q.dim, -128.24, y + 2.31, z - 1.15, -128.12, y + 2.35, z + 1.15); }
  for (const z of [-0.2]) for (const x of [-126.4, -122.4]) p.lounge(x, z - 0.2, x < -125 ? 1 : 0);
  k.column(-122.6, -1.4, y, top, 0.4); k.column(-113.9, -5.6, y, top, 0.4); k.column(-113.9, -18, y, top, 0.4);
  k.wall('x', -26.3, -128.3, -103.4, y, top, q.cast, []); k.wall('z', -112, -26.3, 2.2, y, top, q.cast, [[-25, -19.6, y + 3], [-15.6, -10.4, y + 3], [-7, -1.6, y + 3]]);
  for (const [z0, z1] of [[-25, -19.6], [-15.6, -10.4], [-7, -1.6]]) { k.glass('z', -112, z0, z1 - 1.3, y, y + 3, 3); box(q.black, -112.05, y + 2.45, z1 - 1.3, -111.95, y + 3, z1, true); }
  for (const z of [-17.4, -8.6]) k.wall('x', z, -112, -103.4, y, top, q.beige);
  k.room('seminar', -111.9, -26.2, -103.5, -17.5, y, top, [[-111.9, -20.25, 1.3, 0]], 'carpet', 0); k.room('common', -111.9, -17.3, -103.5, -8.7, y, top, [[-111.9, -11, 1.3, 0]], 'carpet', 0); k.room('weights', -111.9, -8.5, -103.5, 2.1, y, top, [[-111.9, -2.2, 1.3, 0]], 'boards', 0);
  k.wall('x', 2.2, -128.4, -119.9, y, top, q.rust, [[-123, -121.8]]); k.wall('x', 2.2, -112, -103.4, y, top, q.cast); k.wall('z', -119.9, 2.2, 19.6, y, top, q.cast); k.wall('z', -111.6, 2.2, 10.45, y, top, q.cast, [[3, 4.2]]); k.wall('x', 9.6, -119.9, -111.6, y, top, q.cast, [[-119.5, -118.3], [-114.2, -113.2]]); k.wall('z', -113, 10.45, 19.6, y, top, q.cast); k.wall('x', 10.5, -113, -103.4, y, top, q.cast); k.wall('x', 19.5, -128.4, -113, y, top, q.cast); k.wall('z', -128.35, 6.3, 19.6, y, top, q.cast); k.wall('z', -103.4, -26.3, 10.5, y, top, q.cast); k.wall('z', -117.2, 9.6, 19.5, y, top, q.beige);
  k.room('lecture', -128.3, 2.3, -120, 19.4, y, top, [[-122.4, 2.3]], 'grey', 0); k.room('bath', -119.8, 9.7, -117.3, 19.4, y, top, [[-118.9, 9.7]], 'vinyl', 0); k.room('bath', -117.1, 9.7, -113.1, 19.4, y, top, [[-113.7, 9.7, 1]], 'vinyl', 0); k.room('office', -111.5, 2.3, -103.5, 10.4, y, top, [[-111.5, 3.6, 1.2, 0]], 'carpet', 0);
  k.strips(-119.6, 2.4, -111.8, 5.4, top, 4, 1, 0, 1); k.sign('RESTROOMS', '#1d2f78', -116.2, 9.46, 'n', 1.2, 0.24, y + 2.6); k.sign('Meeting Rooms', '#1d2f78', -122.4, 2.06, 'n', 1.7, 0.24, y + 2.55); for (const [n, z] of [['Meeting Room A', -18.6], ['Student Lounge', -9.5], ['Dance Studio', -0.4]]) k.sign(n, '#1d2f78', -112.13, z, 'w', 1.4, 0.2, y + 1.75);
  k.strips(-118.6, -26, -112.2, 2, top, 5, 1.1, 0, 1);
}

// ---------------------------------------------------------------- It's Thyme and the offices of the plaza level
function offices(k) {
  const { q, m, box } = k, y = P0, s = k.set(y, 3.6, 2), { p, t } = s, top = TOP;
  // glass-fronted offices along the concourse
  k.wall('z', -103.4, -26.7, -2, y, top, q.tan, [[-26.2, -18.2, 2.9], [-16.6, -14.8], [-13.8, -8.4, 2.9]]); k.glass('z', -103.4, -26.2, -19.5, y, 2.9, 5); box(q.black, -103.46, 2.5, -19.5, -103.34, 2.9, -18.2, true); k.glass('z', -103.4, -13.8, -9.7, y, 2.9, 3); box(q.black, -103.46, 2.5, -9.7, -103.34, 2.9, -8.4, true);
  for (const [ax, at, a, b, g] of [['x', -17, -103.4, -76.2, [[-88, -86.8]]], ['z', -90, -26.7, -17, []], ['x', -14.4, -103.4, -80.7, [[-90.6, -89.4]]], ['z', -93.2, -14.4, -7.6, []], ['x', -7.6, -103.4, -80.7, []]]) k.wall(ax, at, a, b, y, top, q.beige, g);
  k.room('common', -103.3, -26.6, -90.1, -17.1, y, 3.8, [[-103.3, -18.85, 1.3, 0]], 'carpet', 2); k.room('office', -89.9, -26.6, -76.3, -17.1, y, 3.8, [[-87.4, -17.1]], 'carpet', 2); k.room('office', -103.3, -14.3, -93.3, -7.7, y, 3.8, [[-103.3, -9.05, 1.3, 0]], 'carpet', 2); k.room('seminar', -93.1, -14.3, -80.8, -7.7, y, 3.8, [[-90, -14.3]], 'carpet', 2);
  k.sign('Center for Multicultural Affairs', '#7a3a14', -103.53, -22.8, 'w', 4.4, 0.4, 3.1); k.sign('Student Involvement & Leadership', '#1d2f78', -103.53, -11.6, 'w', 4, 0.36, 3.1); for (const x of [-99, -88]) k.lamp(x, 3.2, -15.7, 0.8, 2);
  // It's Thyme: pale tiles, sage green, plants, a counter along the back
  k.wall('x', -2, -103.4, -85.3, y, top, q.white); k.slab(3.6, [[-103.3, -1.9, -85.3, 15.2], [-95.5, 15.2, -85.3, 20]], [], null, m.ceil, 0.02); k.flat(q.tilef, -103.3, -1.9, -85.3, 15, y + 0.006); k.flat(q.tilef, -95.2, 15, -85.4, 19.8, y + 0.006); k.wall('x', 15.15, -104.4, -103.3, y, top, q.white);
  p.counter(-94.6, -1.8, 's', 11, "It's Thyme", '#3d5a3a', q.lime); for (let i = 0; i < 11; i++) box(i % 2 ? q.leaf : q.leaf2, -99.8 + i, 3.02, 0.2, -99.1 + i, 3.28 + (i % 3) * 0.08, 0.5);
  const sage = m.cloth3; for (let x = -101.6; x < -86; x += 2.9) for (const z of [5, 8.2, 11.4]) p.cafe(x, z, q.tan); for (const x of [-93.6, -90.6, -87.6]) p.cafe(x, 16.8, q.tan); t.at(-103.2, 7, 'e', 8, 0.7, (b, h) => { b(sage, -4, 0.12, 0, 4, 0.46, 0.65); b(sage, -4, 0.46, 0, 4, 1.05, 0.14); h(0.46); }); k.strips(-103, 2, -85.6, 14.8, 3.58, 4.6, 1, 2, 1); k.lamp(-90.5, 3, 17.4, 1, 2); for (const [x, z] of [[-86.2, 13.8], [-102.6, 13.4], [-86.2, 18.8]]) palmAt(k, x, z, y);
}

// ---------------------------------------------------------------- the north wing: three theaters
function theaters(k) {
  const { q, m, box } = k, y = P0, top = P0 - TH;
  const RY = [-145, -68.5, -122.2, -49.3], GR = [-121.3, -65.6, -95.2, -35.4];
  // the wall between the hall and this wing, on both levels
  k.wall('x', -35.1, -131.7, -94.6, y, TOP, q.tan, [[-112, -107.6, 2.9]]); k.wall('x', -35, -130.4, -103.3, M0, top, q.tan, [[-121, -118.4, M0 + 2.5]]); k.wall('x', -34.95, -130.4, -119, top, TOP, q.cast);
  k.sign('Reynolds · Sheafer Theaters', '#1d2f78', -109.8, -34.96, 's', 4.2, 0.42, 3.1);
  // plaza level: the foyer; floors over Griffith; the ceiling
  k.slab(y, [[-121.6, -53.2, -94.6, -35.1], [-136.3, -48.7, -121.6, -39.6], [-131.7, -39.6, -121.6, -35.1], [-122.4, -53.2, -121.6, -48.7]], [], CARPET(k), null); k.slab(y, [[-121.6, -78.2, -98.2, -53.2]], [], m.boards, null); k.slab(y, [[-126.8, -95.9, -94.4, -78.2]], [], m.conc, null, 0.1); k.slab(y, [[-149.9, -100.6, -126.8, -80.8]], [], m.court, null, 0.1);
  k.flat(m.ceil, GR[0], GR[1], GR[2], GR[3], top, false);
  k.slab(TOP + 0.02, [[-136.3, -53.2, -94.6, -35.1], [-145.2, -68.4, -122.3, -48.7], [-126.8, -95.9, -94.4, -78.2]], [], null, m.waffle, 0.02); k.slab(TOP + 0.62, [[-121.6, -78.2, -98.2, -53.2]], [], null, q.ink, 0.02); k.slab(8.4, [[-149.9, -100.6, -126.8, -80.7]], [], null, m.ceil, 0.02);
  { // the foyer
    const s = k.set(y, TOP, 2), { p } = s; for (const x of [-117, -101.5]) for (const z of [-48, -40]) p.lounge(x, z, x < -110 ? 1 : 0); for (const x of [-113, -106]) for (const z of [-46, -39.5]) k.column(x, z, y); k.discs(-121, -52.8, -95, -35.6, TOP, 5, 1.3, 2, 2); p.planter(-109.5, -52.7, 's', 3); p.art(-104.5, -53, 's');
    k.wall('z', -121.8, -48.7, -35.1, y, TOP, q.beige, [[-44.6, -43.4]]); k.room('office', -136.2, -48.6, -122, -39.7, y, 3.8, [[-122, -44, 1.2, 0]], 'carpet', 2); k.wall('x', -39.6, -136.4, -131.6, y, TOP, q.beige); k.wall('x', -48.8, -145, -121.8, y, TOP, q.beige); k.lamp(-126, 3, -37.4, 0.6, 2);
    k.wall('x', -39.55, -131.7, -121.9, y, TOP, q.beige);
  }
  // rows of seats: [x0, x1] blocks, going down as they go north
  const seats = (blocks, z, yy, cl) => { for (const [a, b] of blocks) { const n = Math.floor((b - a) / 0.56), o = (b - a - n * 0.56) / 2; for (let i = 0; i < n; i++) { const x = a + o + i * 0.56; box(cl, x + 0.04, yy + 0.38, z - 0.4, x + 0.52, yy + 0.48, z + 0.02); box(cl, x + 0.04, yy + 0.45, z, x + 0.52, yy + 0.98, z + 0.1); box(m.dark, x - 0.02, yy, z - 0.3, x + 0.04, yy + 0.62, z + 0.06); } k.H.solid(a, yy, z - 0.42, b, yy + 0.95, z + 0.12, false, 'wood'); } };
  { // Reynolds: a raked house, a proscenium, a stage with a fly tower
    const [x0, z0, x1, z1] = RY, n = 15, dz = 0.92, zt = -52.4, low = -3.3, h = (y - low) / n;
    k.wall('z', -122.3, -53.2, -48.8, y, TOP, q.beige, [[-52.2, -49.8]]); k.wall('z', -122.3, z0, -53.2, -9.2, TOP, m.dark); k.wall('z', -145.1, z0, -53.3, -9.2, TOP, m.dark); box(q.cast, x0, y - 0.4, zt, -122.3, y, -48.9, true); k.flat(m.carpet2, x0, zt, -122.3, -48.9, y + 0.005); k.wall('x', zt, x0, -122.4, -9.2, y - 0.4, q.cast);
    for (let i = 1; i <= n; i++) { const a = zt - i * dz, yy = y - i * h; box(m.carpet2, x0, yy - 0.5, a, x1, yy, a + dz, true); if (i < n - 1) seats([[x0 + 1.5, -139], [-137.7, -129.6], [-128.3, x1 - 1.4]], a + 0.5, yy, q.velvet); }
    const zo = zt - n * dz; box(m.boards, x0, low - 0.5, z0, x1, low, zo, true); k.sign('Reynolds Theater', '#1d2f78', -122.17, -51, 'e', 2, 0.3, y + 2.5);
    const st = low + 0.9; box(m.boards, -146, st - 0.9, -79.8, -127.5, st, z0, true); k.H.solid(-146, low - 0.4, -79.8, -127.5, st, z0, false, 'wood'); for (const x of [-144.6, -128.9]) for (let i = 1; i < 4; i++) box(m.boards, x - 0.7, low, z0 + 0.9 - i * 0.3 - 0.0, x + 0.7, low + i * 0.225, z0 + 1.2 - i * 0.3, true);
    k.wall('x', z0, -146.2, -122.3, low, 9.6, m.dark, [[-143.6, -129.9, 2.6, st], [-145.4, -143.9, st + 2.2, st], [-129.6, -128.1, st + 2.2, st]], 0.2);
    for (let i = 0; i < 16; i++) { for (const [a, w] of [[-143.6, 1], [-129.9, -1]]) box(q.curtain, a + w * i * 0.11, st, z0 - 0.45 + (i % 2) * 0.08, a + w * i * 0.11 + 0.1, 2.6, z0 - 0.3 + (i % 2) * 0.08); } for (let i = 0; i < 40; i++) box(q.curtain, -143.5 + i * 0.34, 1.9, z0 - 0.42 + (i % 2) * 0.06, -143.2 + i * 0.34, 2.6, z0 - 0.32 + (i % 2) * 0.06);
    for (const x of [-146.1, -127.4]) k.wall('z', x, -80, z0, low, 9.6, q.ink); k.wall('x', -79.9, -146.2, -127.4, low, 9.6, q.ink); k.flat(q.ink, -146.2, -80, -127.4, z0, 9.6, false);
    const s = k.set(st, 9, 1); s.p.couch(-138.6, -74.6, 's', 2.2, q.rust); s.p.drum(-136, -73.4); s.p.shell(-134.4, -74.2, 'w', q.navy); s.p.rug(-136.8, -73.2, 5.4, 3.6); for (const z of [-72, -76]) { box(q.black, -144, 5.6, z, -129.6, 5.7, z + 0.1); for (let x = -143; x < -130; x += 2.2) { octagon(k.T, q.ink, x, z, 0.14, 5.2, 5.6, 0.1); box(q.disc, x - 0.09, 5.18, z - 0.09, x + 0.09, 5.2, z + 0.09); } } k.lamp(-137, 3, -74, 2.2, 0);
    for (const z of [-52, -58, -64]) for (const x of [-141, -133.5, -126]) { box(q.disc, x - 0.15, TOP - 0.04, z - 0.15, x + 0.15, TOP - 0.005, z + 0.15); k.lamp(x, 2.6, z, 1.2, 0); }
  }
  { // Griffith: films and lectures, entered from the corner of the west lobby
    const [x0, z0, x1, z1] = GR, n = 14, dz = 1.05, zt = -39.2, low = -7.6, h = (M0 - low) / n; box(q.cast, x0, M0 - 0.4, zt, x1, M0, -34.7, true); k.flat(m.carpet, x0, zt, x1, -35, M0 + 0.005);
    for (const [ax, at, a, b] of [['z', x0, z0, z1], ['z', x1, z0, z1], ['x', z0, x0, x1]]) k.wall(ax, at, a, b, -9.2, top, m.panel); k.wall('x', zt, x0, x1, -9.2, M0 - 0.4, q.cast);
    for (let i = 1; i <= n; i++) { const a = zt - i * dz, yy = M0 - i * h; box(m.carpet, x0, yy - 0.5, a, x1, yy, a + dz, true); if (i < n) seats([[x0 + 1.5, -113.6], [-112.3, -104.3], [-103, x1 - 1.5]], a + 0.55, yy, m.cloth2); }
    box(m.boards, x0, low - 0.5, z0, x1, low, zt - n * dz, true); box(m.boards, -118, low, z0 + 0.2, -98.6, low + 0.42, z0 + 5, true); box(m.boards, -109.4, low, z0 + 5, -107.2, low + 0.21, z0 + 5.4, true); box(q.white, -115.4, low + 1.3, z0 + 0.15, -101.2, low + 6.2, z0 + 0.2); box(q.ink, -115.6, low + 1.1, z0 + 0.13, -101, low + 6.4, z0 + 0.16); k.set(low + 0.42).at(-101, z0 + 3, 's', 0.7, 0.5, (b, s) => { b(m.dark, -0.35, 0, 0, 0.35, 1.15, 0.5); s(1.15); });
    k.sign('Griffith Theater', '#1d2f78', -119.7, -34.86, 's', 2.4, 0.36, M0 + 2.6); for (const z of [-38, -45, -52, -60]) for (const x of [-116.5, -108.3, -100]) { box(q.disc, x - 0.15, top - 0.04, z - 0.15, x + 0.15, top - 0.005, z + 0.15); if ((z + 45) % 2 === 0 || x === -108.3) k.lamp(x, top - 1 - Math.max(0, (-40 - z) * 0.12), z, 1.2, 1); }
  }
  { // Sheafer: a black room with loose chairs and a lighting grid, under the slanted north lights
    k.wall('x', -53.2, -121.6, -94.6, y, TOP + 0.6, q.ink, [[-114.6, -112.2, 2.7]]); k.wall('z', -121.7, -78.2, -53.2, y, TOP + 0.6, q.ink); k.wall('z', -98.3, -78.2, -53.2, y, TOP + 0.6, q.ink); k.wall('x', -78.2, -126.8, -94.4, y, TOP + 0.6, q.ink, [[-119, -116.8, 2.6]]); k.sign('Sheafer Theater', '#1d2f78', -113.4, -53.06, 's', 2.2, 0.32, y + 2.75);
    const s = k.set(y, TOP, 2); for (let r = 0; r < 5; r++) { const yy = y + r * 0.26; if (r) box(m.dark, -119.5, y, -59.6 + (r - 1) * 1, -100.5, yy, -58.6 + (r - 1) * 1, true); for (let x = -118.8; x < -101; x += 0.75) if (Math.abs(x + 110) > 0.8) { const z = -59.9 + r; box(q.navy, x, yy + 0.42, z - 0.4, x + 0.46, yy + 0.47, z + 0.02); box(q.navy, x, yy + 0.47, z, x + 0.46, yy + 0.88, z + 0.04); box(q.chrome, x, yy, z - 0.36, x + 0.03, yy + 0.42, z - 0.33); box(q.chrome, x + 0.43, yy, z - 0.36, x + 0.46, yy + 0.42, z - 0.33); } }
    for (let z = -76; z < -55; z += 3) box(q.chrome, -121.4, 4.2, z, -98.5, 4.26, z + 0.06); for (let x = -119; x < -99; x += 4) box(q.chrome, x, 4.26, -78, x + 0.06, 4.32, -53.4); for (const z of [-73, -67]) for (let x = -118; x < -100; x += 3.6) { octagon(k.T, q.ink, x, z, 0.15, 3.75, 4.2, 0.1); box(q.disc, x - 0.1, 3.73, z - 0.1, x + 0.1, 3.75, z + 0.1); } for (const [x, z] of [[-115, -70], [-105, -70], [-115, -60], [-105, -60]]) k.lamp(x, 3.5, z, 1.7, 2); s.p.lounge(-110, -70, 1);
  }
  { // the scene shop, and the rehearsal hall behind the stage
    k.room('store', -126.6, -95.7, -94.6, -78.4, y, TOP, [[-117.9, -78.4, 2.2], [-126.6, -88, 2.4, 0]], 'conc', 2); const s = k.set(y, TOP, 2); for (const x of [-119, -112, -105]) s.at(x, -87.6, 's', 2.4, 1.2, (b, h) => { b(q.tan, -1.2, 0.82, 0, 1.2, 0.9, 1.2); for (const e of [-1.1, 1]) for (const g of [0.05, 1.05]) b(m.wood, e, 0, g, e + 0.1, 0.82, g + 0.1); b(q.orange, -0.6, 0.9, 0.3, 0.1, 1.15, 0.7); h(0.9); });
    k.wall('z', -126.9, -100.6, -80.7, y, 8.4, m.white, [[-89.2, -86.8, 2.7]]); k.wall('z', -126.9, -80.7, -78.1, y, TOP + 0.6, m.white); k.wall('x', -80.6, -149.9, -126.9, y, 8.4, m.white); for (let x = -147; x < -129; x += 2) box(m.night, x, y + 0.2, -80.78, x + 1.94, y + 2.4, -80.72); box(m.wood, -148, y + 1, -80.95, -129, y + 1.06, -80.88); s.at(-146.6, -98.6, 's', 1.6, 1.5, (b, h) => { b(q.black, -0.75, 0, 0, 0.75, 1.2, 0.5); b(q.black, -0.7, 0.65, 0.5, 0.7, 0.75, 0.8); b(q.white, -0.62, 0.75, 0.56, 0.62, 0.77, 0.78); h(1.2); }); for (const x of [-144, -138, -132]) for (const z of [-96, -86]) { box(q.disc, x - 0.6, 8.32, z - 0.6, x + 0.6, 8.38, z + 0.6); k.lamp(x, 5, z, 1.9, 2); }
  }
}
