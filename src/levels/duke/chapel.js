// Inside Duke Chapel: the nave with its low aisles, the crossing and transepts, the chancel with its stalls and the
// great east window, and the organ gallery over the way in. `solids` puts up the walls that stop Fergs, for good; what
// is seen is only made when he comes near, like every other interior on campus.
import * as THREE from 'three';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { G, Batch, frame, pickGlass, archWall, archBand, traceried, octagon, pinnacle } from './gothic.js';
import { Interior } from './interiors.js';

const CX = 0.55, W = 7, TOP = 19.6, SPRING = 11.6, GALLERY = 8.6;   // half width between the walls, crown and springing of the vault, underside of the gallery
const OUTLINE = [[CX - 9.8, 34], [CX - 9.8, -4.6], [-18.6, -4.6], [-18.6, -18], [CX - 7.6, -18], [CX - 7.6, -39.5], [CX + 7.6, -39.5], [CX + 7.6, -18], [19.8, -18], [19.8, -4.6], [CX + 9.8, -4.6], [CX + 9.8, 34], [CX + 3.5, 34], [CX + 3.5, 46.2], [CX - 3.5, 46.2], [CX - 3.5, 34]];
const BAY = 38 / 6, PEWS = [[-1, 30.2]];

export function chapelSolids(B, y) {
  const S = (x0, y0, z0, x1, y1, z1, occ = true) => B.block(x0, y0, z0, x1, y1, z1, occ, 'stone'), H = 20;
  for (const [a, b, c, d] of [[CX - 9.8, -4.6, CX + 9.8, 34], [-18.6, -18, 19.8, -4.6], [CX - 7.6, -39.5, CX + 7.6, -18], [CX - 3.5, 34, CX + 3.5, 46.4]]) B.block(a, 0, b, c, y, d, true, 'tile');
  for (const q of [-1, 1]) {
    const X = (a, b, y0, z0, y1, z1) => S(Math.min(CX + q * a, CX + q * b), y0, z0, Math.max(CX + q * a, CX + q * b), y1, z1);
    X(9.3, 9.8, 0, -4.6, 5.4, 34); X(7, 7.6, 5.4, -4.6, H, 35); X(7, 9.8, 5.2, -4.6, 5.6, 34);                       // aisle wall, clerestory, aisle roof
    for (let i = 0; i <= 6; i++) X(7, 7.6, 0, Math.max(-4.6, -4 + i * BAY - 0.8), 5.4, Math.min(34, -4 + i * BAY + 0.8));   // piers of the arcade
    X(7, 7.6, 0, -39.5, H, -18); X(3.5, 9.8, 0, 33.4, GALLERY, 34); X(3.5, 5.8, 0, 34, 56, 46.2);                 // chancel, back wall, tower
    X(1.75, 3.5, 0, 45.7, 5, 46.2);
    const e = q < 0 ? [-18.6, -18] : [19.2, 19.8]; S(e[0], 0, -18, e[1], H, -4.6);
    for (const z of [-18, -5.2]) S(q < 0 ? -18.6 : CX + 7, 0, z, q < 0 ? CX - 7 : 19.8, H, z + 0.6);
    S(q < 0 ? -17 : CX + 7.6, 0, -34, q < 0 ? CX - 7.6 : 18.6, 10.5, -18);                                       // the rooms beside the chancel stay shut
  }
  S(CX - 7.6, 0, -39.5, CX + 7.6, H, -39); S(CX - 1.75, y + 3.5, 45.7, CX + 1.75, 56, 46.2); S(CX - 7.6, GALLERY, 31.4, CX + 7.6, H, 34); S(CX - 3.5, GALLERY, 34, CX + 3.5, 56, 45.8);
  for (const [a, b, c, d] of [[CX - 7.6, -39.5, CX + 7.6, 34], [-18.6, -18, 19.8, -4.6]]) S(a, TOP, b, c, H, d);
  // chancel steps, pews, stalls and altar
  for (const [z, h] of [[-19.4, 0.16], [-19.9, 0.32], [-31, 0.48], [-31.5, 0.64]]) S(CX - W, y, -39, CX + W, y + h, z);
  for (const [z0, z1] of PEWS) for (let z = z0; z < z1; z += 1.1) for (const q of [-1, 1]) B.block(q < 0 ? CX - 6.6 : CX + 1.15, y, z, q < 0 ? CX - 1.15 : CX + 6.6, y + 0.95, z + 0.5, false, 'wood');
  for (const q of [-1, 1]) for (const [a, h] of [[4.1, 0.8], [5.4, 1.5]]) B.block(q < 0 ? CX - a - 0.8 : CX + a, y, -29.4, q < 0 ? CX - a : CX + a + 0.8, y + 0.32 + h, -21.6, false, 'wood');
  B.block(CX - 1.7, y, -35.6, CX + 1.7, y + 1.7, -34.4, false, 'stone'); B.cyl(CX - 5.4, -18.6, 0.9, y, y + 2.4, false, 'stone'); B.cyl(CX + 5.4, -18.6, 0.5, y, y + 1.4, false, 'wood');
  for (const x of [CX - 5.9, CX + 5.9]) B.cyl(x, -16.2, 0.9, y, y + 3, false, 'wood');
}

const prof = (t, k = 0.35) => Math.sqrt(Math.max(0, 1 - ((Math.min(1, t) + k) / (1 + k)) ** 2)) / Math.sqrt(1 - (k / (1 + k)) ** 2);
let P_ = null;
const paint = () => (P_ ||= {
  wall: surface('dukestone', { color: '#d8d0c2', variation: 0.25, scale: 1.1 }), lime: surface('plaster', { color: '#d8cdb8', scale: 3, variation: 0.2 }), web: mat('#cfc6b4', { roughness: 0.95 }), flag: surface('flagstone', { color: '#c9c2b4', scale: 1.1 }), runner: mat('#5b1720', { roughness: 1 }), oak: surface('oakgrain', { color: '#6b4527', scale: 1 }),
  gold: mat('#c99a3a', { roughness: 0.35, metalness: 0.8 }), tin: mat('#c7cbd0', { roughness: 0.3, metalness: 0.85 }), teal: mat('#2f5a5a', { roughness: 0.7 }), cloth: mat('#f2ecdc', { roughness: 1 }), purple: mat('#4a2468', { roughness: 1 }), iron: mat('#22252a', { roughness: 0.5, metalness: 0.6 }),
  lamp: glow('#ffd9a0', 2.6), flame: glow('#ffcf70', 4), leaf: mat('#234a2a', { roughness: 1 }), red: mat('#b3202c', { roughness: 0.8 }), warm: glow('#ffe2a4', 3.2),
});

export class Chapel extends Interior {
  constructor(y, door) { super({ name: 'Duke Chapel', pts: OUTLINE, doors: [door], Y: [y, TOP], kind: 'divinity' }); this.rooms = []; this.stairs = []; }
  *work() { yield* this.make(); this.light(); }
  *redraw() { yield* this.make(); }
  light() {
    const y = this.Y[0]; for (const [x, h, z, i, d] of [[0, 6.5, 28, 26, 22], [0, 6.5, 17, 26, 22], [0, 6.5, 6, 26, 22], [0, 7.5, -11, 34, 26], [-13, 6, -11, 16, 16], [13, 6, -11, 16, 16], [0, 6.5, -26, 28, 22], [0, 5.5, -35, 20, 15], [0, 3.6, 40, 12, 12]]) {
      const pos = new THREE.Vector3(CX + x, y + h, z); pos.home = this; pos.floor = 0; this.level_.lightSpecs.push({ pos, src: { color: new THREE.Color('#ffd9a8'), intensity: i, distance: d, decay: 1.2 } });
    }
  }
  *make() {
    const T = new Batch(), m = paint(), s = m.wall, t = m.lime, y = this.Y[0], st = () => pickGlass('stained');
    const flat = (mt, x0, z0, x1, z1, h) => T.poly(mt, [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]]);
    for (const [a, b, c, d] of [[CX - 9.3, -4.6, CX + 9.3, 34], [-18, -18, 19.2, -4.6], [CX - W, -39, CX + W, -18], [CX - 3.5, 34, CX + 3.5, 46.2]]) flat(m.flag, a, b, c, d, y);
    flat(m.runner, CX - 0.75, -19.3, CX + 0.75, 45, y + 0.012);
    // ribs: a run of points, a moulding hanging under them
    const rib = (P, w = 0.16, h = 0.26, mt = t) => { for (let i = 0; i < P.length - 1; i++) { const [a, b] = [P[i], P[i + 1]], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, n = [-(b[2] - a[2]) / l * w, (b[0] - a[0]) / l * w], q = (p, k, d) => [p[0] + n[0] * k, p[1] - d, p[2] + n[1] * k]; T.poly(mt, [q(a, 1, 0), q(b, 1, 0), q(b, 0.4, h), q(a, 0.4, h)]); T.poly(mt, [q(a, 0.4, h), q(b, 0.4, h), q(b, -0.4, h), q(a, -0.4, h)]); T.poly(mt, [q(a, -0.4, h), q(b, -0.4, h), q(b, -1, 0), q(a, -1, 0)]); } };
    // one bay of groined vault over x0..x1, z0..z1
    const vault = (x0, z0, x1, z1) => {
      const N = 12, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, rx = (x1 - x0) / 2, rz = (z1 - z0) / 2, R = TOP - SPRING - 0.1, h = (x, z) => SPRING + R * Math.max(prof(Math.abs(x - mx) / rx), prof(Math.abs(z - mz) / rz)), p = (i, j) => { const x = x0 + (x1 - x0) * i / N, z = z0 + (z1 - z0) * j / N; return [x, h(x, z), z]; };
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = p(i, j), b = p(i + 1, j), c = p(i + 1, j + 1), d = p(i, j + 1); if ((i < N / 2) === (j < N / 2)) { T.poly(m.web, [a, b, d]); T.poly(m.web, [b, c, d]); } else { T.poly(m.web, [a, b, c]); T.poly(m.web, [a, c, d]); } }
      for (const k of [0, 1]) rib(Array.from({ length: N + 1 }, (_, i) => p(i, k ? N - i : i)));
      for (const j of [0, N]) rib(Array.from({ length: N + 1 }, (_, i) => p(i, j)), 0.24, 0.36);
      rib(Array.from({ length: N + 1 }, (_, i) => p(i, N / 2)), 0.08, 0.12); rib(Array.from({ length: N + 1 }, (_, j) => p(N / 2, j)), 0.08, 0.12);
      octagon(T, m.gold, mx, mz, 0.3, TOP - 0.55, TOP - 0.2);
    };
    const shaft = (x, z, r = 0.42, top = SPRING) => { octagon(T, t, x, z, r + 0.14, y, y + 0.5, r + 0.06); octagon(T, t, x, z, r, y + 0.5, top - 0.5); octagon(T, t, x, z, r, top - 0.5, top + 0.1, r + 0.22, t); };
    yield;
    // ------------------------------------------------ nave and aisles
    for (const q of [-1, 1]) {
      const X = (a) => CX + q * a, I = q < 0 ? frame([X(W), 34], [X(W), -4], y) : frame([X(W), -4], [X(W), 34], y), O = q < 0 ? frame([X(9.3), 34], [X(9.3), -4.6], y) : frame([X(9.3), -4.6], [X(9.3), 34], y), K = q < 0 ? frame([X(7.55), -4], [X(7.55), 34], y) : frame([X(7.55), 34], [X(7.55), -4], y);
      const A = Array.from({ length: 6 }, (_, i) => [(i + 0.5) * BAY, BAY - 1.7, 4.3]);
      archWall(T, I, s, 0, I.L, TOP - y, A); archWall(T, K, s, 0, K.L, 4.6, A);
      for (const [u, w, h] of A) { archBand(T, I, t, u, 0, w, h, 0.24, -0.55, 0.05); archBand(T, I, t, u, 0, w + 0.48, h + 0.28, 0.16, 0, 0.14); traceried(T, I, u, 6.4, 3.9, 10.2, 4, st, { thick: 0.24 }); }
      I.box(T, t, 0, I.L, 5.1, 5.35, 0, 0.18); I.box(T, t, 0, I.L, 5.9, 6.05, 0, 0.12);
      O.quad(T, s, 0, O.L, 0, 4.7); O.box(T, t, 0, O.L, 0, 0.5, 0, 0.14); T.poly(m.web, [[X(9.4), y + 4.4, q < 0 ? 34 : -4.6], [X(9.4), y + 4.4, q < 0 ? -4.6 : 34], [X(7), y + 4.4, q < 0 ? -4.6 : 34], [X(7), y + 4.4, q < 0 ? 34 : -4.6]]);
      for (let i = 0; i < 6; i++) for (const d of [-1.3, 1.3]) traceried(T, O, (i + 0.5) * BAY + d + (q > 0 ? 0.6 : 0), 1.35, 1.1, 2.3, 1, st, { thick: 0.16 });
      for (let i = 0; i <= 6; i++) shaft(X(W - 0.1), Math.min(33.2, -4 + i * BAY));
    }
    for (let i = 0; i < 6; i++) vault(CX - W, -4 + i * BAY, CX + W, -4 + (i + 1) * BAY);
    yield;
    // ------------------------------------------------ crossing and transepts
    vault(CX - W, -18, CX + W, -4); vault(-18, -17.4, CX - W, -5.2); vault(CX + W, -17.4, 19.2, -5.2);
    for (const [a, b] of [[[CX - W, -5.2], [-18, -5.2]], [[19.2, -5.2], [CX + W, -5.2]], [[-18, -17.4], [CX - W, -17.4]], [[CX + W, -17.4], [19.2, -17.4]]]) {
      const F = frame(a, b, y); F.quad(T, s, 0, F.L, 0, TOP - y); F.box(T, t, 0, F.L, 5.1, 5.35, 0, 0.16); F.box(T, t, 0, F.L, 0, 0.5, 0, 0.14); if (F.nz < 0) traceried(T, F, F.L / 2, 6.8, 3.6, 10, 4, st, { thick: 0.24 });
      else for (let k = 0; k < 9; k++) { const u = F.L / 2 - 3 + k * 0.75, c = F.at(u, 0, 0.35), h = 4 + 2.4 * Math.abs(4 - k) / 4; octagon(T, m.tin, c[0], c[2], 0.26, y + 6.6, y + 7.3 + h); octagon(T, m.gold, c[0], c[2], 0.27, y + 7.25, y + 7.4); }   // display pipes of the chancel organ
      if (F.nz > 0) { F.box(T, m.oak, F.L / 2 - 3.6, F.L / 2 + 3.6, 5.6, 6.65, 0, 0.8); F.box(T, m.oak, F.L / 2 - 3.75, F.L / 2 + 3.75, 6.5, 6.7, 0, 0.95); }
    }
    for (const F of [frame([-18, -5.2], [-18, -17.4], y), frame([19.2, -17.4], [19.2, -5.2], y)]) { F.quad(T, s, 0, F.L, 0, TOP - y); F.box(T, t, 0, F.L, 0, 0.5, 0, 0.14); F.box(T, t, 0, F.L, 5.1, 5.35, 0, 0.16); traceried(T, F, F.L / 2, 5.9, 6.4, 12.3, 6, st); for (let k = 0; k < 9; k++) archBand(T, F, t, 1 + k * (F.L - 2) / 8, 0.8, 0.95, 2.6, 0.1, 0, 0.1); }
    for (const x of [CX - W, CX + W]) for (const z of [-4.6, -17.7]) shaft(x, z, 0.75);
    // the ends of the aisles towards the crossing: an arch each, and the wall above it
    for (const q of [-1, 1]) { const a = CX + q * 7.5, b = CX + q * 9.3, P = q < 0 ? [[b, -4.55], [a, -4.55]] : [[a, -4.55], [b, -4.55]]; const F = frame(P[1], P[0], y); F.quad(T, s, 0, F.L, 3.9, 5); archBand(T, F, t, F.L / 2, 0, 1.5, 3.7, 0.18, -0.1, 0.1); }
    yield;
    // ------------------------------------------------ chancel
    for (const [z, h] of [[-19.4, 0.16], [-19.9, 0.32], [-31, 0.48], [-31.5, 0.64]]) T.box(t, CX - W, y, -39, CX + W, y + h, z);
    for (const F of [frame([CX - W, -18], [CX - W, -39], y), frame([CX + W, -39], [CX + W, -18], y)]) {
      F.quad(T, s, 0, F.L, 0, TOP - y); F.box(T, t, 0, F.L, 5.6, 5.85, 0, 0.16);
      for (let i = 0; i < 3; i++) traceried(T, F, (i + 0.5) * F.L / 3, 10.6, 3.2, 6.4, 3, st, { thick: 0.22 });
      for (let k = 0; k < 14; k++) archBand(T, F, t, 1 + k * (F.L - 2) / 13, 6.2, 1.1, 3, 0.1, 0, 0.1);
    }
    for (let i = 0; i < 3; i++) { vault(CX - W, -39 + i * 7, CX + W, -32 + i * 7); for (const q of [-1, 1]) shaft(CX + q * (i ? W - 0.1 : W + 0.2), -39.2 + i * 7 + (i ? 0.2 : 0), i ? 0.36 : 1.15); }
    { const F = frame([CX - W, -39], [CX + W, -39], y); F.quad(T, s, 0, F.L, 0, TOP - y); traceried(T, F, W, 5.3, 7.4, 12.6, 7, st); // the great window, and the carved screen below
      for (let k = 0; k < 9; k++) { const u = 1.4 + k * 1.4; F.box(T, m.oak, u - 0.6, u + 0.6, 0.6, 4.2, 0, 0.3); archBand(T, F, t, u, 1.3, 0.8, 2.2, 0.1, 0.3, 0.42); const c = F.at(u, 0, 0.25); pinnacle(T, c[0], c[2], 0.16, y + 4.2, 1.1); } }
    T.box(t, CX - 1.6, y + 0.64, -35.5, CX + 1.6, y + 1.62, -34.5); T.box(m.cloth, CX - 1.7, y + 1.62, -35.6, CX + 1.7, y + 1.68, -34.4); T.box(m.purple, CX - 0.45, y + 0.9, -34.42, CX + 0.45, y + 1.69, -34.36);
    T.box(m.gold, CX - 0.04, y + 1.68, -35.2, CX + 0.04, y + 2.7, -35.12); T.box(m.gold, CX - 0.3, y + 2.3, -35.2, CX + 0.3, y + 2.38, -35.12);
    const candle = (x, z, h) => { octagon(T, m.gold, x, z, 0.09, h, h + 0.12); octagon(T, m.cloth, x, z, 0.035, h + 0.12, h + 0.5); octagon(T, m.flame, x, z, 0.03, h + 0.5, h + 0.6, 0.004); };
    for (const x of [-1.3, -0.8, 0.8, 1.3]) candle(CX + x, -35.1, y + 1.68);
    for (const q of [-1, 1]) for (const [a, h] of [[4.1, 0.8], [5.4, 1.5]]) { // stalls, two rows each side, the back one canopied
      const X = CX + q * (a + 0.4), f = y + 0.32; T.box(m.oak, X - 0.4, f, -29.4, X + 0.4, f + (h > 1 ? 0.75 : 0.35), -21.6); T.box(m.oak, X - q * 0.4 - 0.04, f, -29.4, X - q * 0.4 + 0.04, f + h, -21.6);
      for (let z = -29.4; z <= -21.5; z += 0.78) T.box(m.oak, X - 0.36, f, z - 0.03, X + 0.36, f + h + 0.1, z + 0.03);
      for (let z = -28.6; z < -21.8; z += 1.56) { T.box(m.iron, X - q * 0.4 - 0.02, f + h, z - 0.02, X - q * 0.4 + 0.02, f + h + 0.4, z + 0.02); T.box(m.lamp, X - q * 0.4 - 0.07, f + h + 0.4, z - 0.07, X - q * 0.4 + 0.07, f + h + 0.52, z + 0.07); }
      if (h > 1) { T.box(m.oak, X + q * 0.42 - 0.04, f, -29.4, X + q * 0.42 + 0.04, f + 3.2, -21.6); T.box(m.oak, Math.min(X + q * 0.45, X - q * 0.2), f + 3.2, -29.4, Math.max(X + q * 0.45, X - q * 0.2), f + 3.4, -21.6); for (let z = -29; z < -21.6; z += 0.78) pinnacle(T, X + q * 0.2, z, 0.1, f + 3.4, 0.7); }
    }
    { const x = CX - 5.4, z = -18.6; octagon(T, t, x, z, 0.35, y, y + 1.1, 0.8); octagon(T, t, x, z, 0.88, y + 1.1, y + 2.3, 0.88); octagon(T, m.oak, x, z, 0.94, y + 2.3, y + 2.4, 0.94, m.oak); octagon(T, m.oak, x, z, 1.0, y + 5, y + 5.2, 1.0, m.oak); octagon(T, m.oak, x, z, 0.8, y + 5.2, y + 6.6, 0.05); } // the pulpit under its sounding board
    { const x = CX + 5.4, z = -18.6; T.box(m.oak, x - 0.3, y, z - 0.25, x + 0.3, y + 1.15, z + 0.25); T.box(m.gold, x - 0.36, y + 1.15, z - 0.3, x + 0.36, y + 1.22, z + 0.3); }
    yield;
    // ------------------------------------------------ pews
    for (const [z0, z1] of PEWS) { let n = 0; for (let z = z0; z < z1; z += 1.1, n++) for (const q of [-1, 1]) {
      const a = Math.min(CX + q * 1.15, CX + q * 6.6), b = Math.max(CX + q * 1.15, CX + q * 6.6); T.box(m.oak, a, y + 0.4, z + 0.02, b, y + 0.45, z + 0.46); T.box(m.oak, a, y + 0.1, z + 0.44, b, y + 0.92, z + 0.49);
      for (const x of [a, b]) { T.box(m.oak, x - 0.05, y, z, x + 0.05, y + 0.98, z + 0.5); T.box(m.oak, x - 0.07, y + 0.98, z - 0.02, x + 0.07, y + 1.04, z + 0.52); }
      if (n % 4 === 1) { const x = CX + q * 1.08; octagon(T, m.leaf, x, z + 0.25, 0.2, y + 0.55, y + 0.85, 0.12); T.box(m.red, x - 0.12, y + 0.72, z + 0.12, x + 0.12, y + 0.8, z + 0.38); }   // greenery with a bow on the aisle
    } }
    // iron lanterns on long chains down both sides
    for (let i = 0; i <= 5; i++) for (const q of [-1, 1]) { const x = CX + q * 4.6, z = -0.8 + i * BAY, h = y + 6.6; T.box(m.iron, x - 0.015, h + 1, z - 0.015, x + 0.015, TOP - 1.5, z + 0.015); octagon(T, m.lamp, x, z, 0.24, h, h + 0.8); octagon(T, m.iron, x, z, 0.3, h + 0.8, h + 1.1, 0.05); octagon(T, m.iron, x, z, 0.1, h - 0.15, h, 0.3); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; T.box(m.iron, x + Math.cos(a) * 0.25 - 0.02, h, z + Math.sin(a) * 0.25 - 0.02, x + Math.cos(a) * 0.25 + 0.02, h + 0.8, z + Math.sin(a) * 0.25 + 0.02); } }
    // two lit Christmas trees at the crossing, wreaths on the piers
    for (const x of [CX - 5.9, CX + 5.9]) { const z = -16.2; octagon(T, m.oak, x, z, 0.12, y, y + 0.5); for (let k = 0; k < 5; k++) octagon(T, m.leaf, x, z, 1.15 - k * 0.2, y + 0.45 + k * 0.7, y + 1.55 + k * 0.7, 0.12); for (let k = 0; k < 70; k++) { const f = k / 70, a = k * 2.4, r = 1.12 * (1 - f) + 0.06, h = y + 0.6 + f * 3.5; T.box(k % 7 ? m.warm : m.red, x + Math.cos(a) * r - 0.025, h, z + Math.sin(a) * r - 0.025, x + Math.cos(a) * r + 0.025, h + 0.05, z + Math.sin(a) * r + 0.025); } octagon(T, m.flame, x, z, 0.12, y + 4.4, y + 4.65, 0.02); }
    for (let i = 1; i < 6; i++) for (const q of [-1, 1]) for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5, x = CX + q * (W - 0.56), z = -4 + i * BAY + Math.cos(a) * 0.34, h = y + 3.4 + Math.sin(a) * 0.34; T.box(k === 7 || k === 8 ? m.red : m.leaf, x - 0.07, h - 0.13, z - 0.13, x + 0.07, h + 0.13, z + 0.13); }
    yield;
    // ------------------------------------------------ the way in under the tower, the gallery and its organ
    const B = frame([CX + W, 33.4], [CX - W, 33.4], y), up = GALLERY - y; archWall(T, B, s, 0, B.L, TOP - y, [[W, 6, 7.2]]); for (let k = 0; k < 3; k++) archBand(T, B, t, W, 0, 6 + k * 0.4, 7.2 + k * 0.23, 0.2, k ? 0 : -0.6, 0.06 + k * 0.1);
    for (const q of [-1, 1]) { const F = q > 0 ? frame([CX + 9.3, 33.4], [CX + W, 33.4], y) : frame([CX - W, 33.4], [CX - 9.3, 33.4], y); F.quad(T, s, 0, F.L, 0, 5); const N = q > 0 ? frame([CX + 3.5, 34], [CX + 3.5, 46.2], y) : frame([CX - 3.5, 46.2], [CX - 3.5, 34], y); N.quad(T, s, 0, N.L, 0, up); N.box(T, t, 0, N.L, 0, 0.5, 0, 0.12); for (let k = 0; k < 4; k++) archBand(T, N, t, 1.8 + k * 2.9, 0.5, 2.1, 4.6, 0.14, 0, 0.1); }
    { const F = frame([CX + 3.5, 45.72], [CX - 3.5, 45.72], y); F.quad(T, s, 0, 1.75, 0, up); F.quad(T, s, 5.25, 7, 0, up); F.quad(T, s, 1.75, 5.25, 3.5, up); traceried(T, F, 3.5, 3.9, 3, 3.2, 4, st, { thick: 0.16 }); F.box(T, t, 1.6, 5.4, 3.5, 3.7, 0, 0.12); for (const u of [1.6, 5.4]) F.box(T, t, u - 0.12, u + 0.12, 0, 3.5, 0, 0.12); for (const u of [1.75, 5.25]) F.box(T, t, u - 0.02, u + 0.02, 0, 3.5, -0.5, 0.02); }
    T.poly(m.web, [[CX - 3.5, GALLERY, 34], [CX + 3.5, GALLERY, 34], [CX + 3.5, GALLERY, 45.8], [CX - 3.5, GALLERY, 45.8]]); T.box(m.lamp, CX - 0.2, y + 5, 39.8, CX + 0.2, y + 5.5, 40.2); T.box(m.iron, CX - 0.02, y + 5.5, 39.98, CX + 0.02, GALLERY, 40.02);
    T.box(m.oak, CX - W, GALLERY - 0.4, 31.4, CX + W, GALLERY, 33.4); for (let k = 0; k < 20; k++) T.box(m.oak, CX - W + 0.1 + k * 0.72, GALLERY, 31.4, CX - W + 0.22 + k * 0.72, GALLERY + 1, 31.5); T.box(m.oak, CX - W, GALLERY + 1, 31.35, CX + W, GALLERY + 1.12, 31.55);
    const pipes = (x0, x1, h0, a, b, z) => { const n = Math.round((x1 - x0) / 0.26); T.box(m.teal, x0 - 0.12, h0, z, x1 + 0.12, h0 + Math.max(a, b) + 0.5, z + 1); for (let k = 0; k < n; k++) { const x = x0 + (k + 0.5) * (x1 - x0) / n, h = a + (b - a) * Math.abs(k - (n - 1) / 2) / ((n - 1) / 2); octagon(T, m.tin, x, z - 0.08, 0.12, h0 + 0.25, h0 + h); octagon(T, m.gold, x, z - 0.08, 0.125, h0 + 0.55, h0 + 0.62); } T.box(m.gold, x0 - 0.2, h0, z - 0.25, x1 + 0.2, h0 + 0.2, z + 1); T.box(m.gold, x0 - 0.2, h0 + Math.max(a, b) + 0.4, z - 0.3, x1 + 0.2, h0 + Math.max(a, b) + 0.62, z + 1); };
    for (const [a, b, h0, p, q] of [[-1.1, 1.1, 2.4, 5.2, 3.8], [-3.2, -1.35, 2, 3.4, 4.6], [1.35, 3.2, 2, 3.4, 4.6], [-5.4, -3.5, 1.4, 6.2, 5], [3.5, 5.4, 1.4, 6.2, 5], [-1.6, 1.6, 0.6, 1.2, 1.6]]) pipes(CX + a, CX + b, GALLERY + h0, p, q, 32.2);
    const g = new THREE.Group(); g.visible = false; const E = { scene: g }; T.emit(E); for (const q of E.prebuilt) { q.castShadow = false; q.geometry.computeBoundingSphere(); }
    this.B.scene.add(g); this.groups[0] = g;
  }
}
