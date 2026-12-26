// The Bryan Center from outside, and the ground around it.
//
// Heights come from REID Architecture's published sections of the 2013 entrance: 15 ft from floor to floor, a waffle slab
// 13 ft above the plaza floor, the parapet at 18 ft, and a glass cube 18 ft wide that rises to 26 ft 5 in. The plaza is
// the TOP floor. The hill falls away to the west, so on that side the storey below looks out over a sunken court, and the
// Landing, half a storey down, opens onto a patio. Walls, canopies and planters follow photographs and aerial imagery.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { mat, glow } from '../../models.js';
import { makeShrub } from '../../flora.js';
import { frame, glassMat, octagon } from './gothic.js';
import { BryanInside, shellTools } from './bryaninside.js';
import { signM } from './union.js';

// the four levels: basement, McDonald's, the plaza, and the Landing between the last two
export const LV = { B: -9.02, M: -4.45, P: 0.12, L: -2.2, PATIO: -2.65 };
export const PARAPET = 5.5;
const COURT = [[-146, -39.47, -131.79, -17.92], [-131.85, -34.89, -130.48, -26.95]], PATIO = [-152.5, -17.92, -141.31, 20], PIT = -9.4;
// ground taken out inside the building for the lower floors, just within its walls
const PITS = [[-130.48, -34.6, -103.2, -26.5], [-131.6, -26.9, -103.2, 10.6], [-131.6, 10.3, -112.9, 19.5], [-113.1, 10.3, -104.8, 10.7], [-141.31, -17.6, -131.4, 19.5],
  [-103.6, -26.6, -76.2, -16.6], [-103.6, -17, -80.9, -7.5], [-103.6, -7.9, -85.5, 14.9], [-121.4, -66, -95.1, -34.4], [-149.6, -68.6, -122.4, -53.6], [-145.2, -54, -122.4, -52.2], [-146.2, -80, -127.3, -68.3]];
const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
export const bryanGround = (x, z) => (x < -153 || x > -76 || z < -81 || z > 21 ? null : COURT.some((r) => inR(r, x, z)) ? LV.M - 0.03 : inR(PATIO, x, z) ? LV.PATIO : PITS.some((r) => inR(r, x, z)) ? PIT : null);
export const BRYAN_X = [...COURT, PATIO, ...PITS].flatMap((r) => [r[0], r[2]]), BRYAN_Z = [...COURT, PATIO, ...PITS].flatMap((r) => [r[1], r[3]]);
// the walk down to the trees now starts at the head of the court's steps
export function bryanWays(ways) { for (const w of ways) w[1] = w[1].map((p) => (Math.hypot(p[0] + 141.4, p[1] + 17.9) < 0.1 ? [-147, -31.5] : p)); }

// openings in the outer walls: [x, z (on the wall), width, sill, head, panes, what]; 'way': nothing but air, 'door': leaves of glass
const GLASS = [
  // the University Store towards the plaza: the long window, the glazed corner under the canopy, the window by the entrance
  [-121.9, 51, 8.6, 0.95, 2.95, 5], [-121.9, 40, 2.6, 0.12, 2.95, 2], [-121.9, 44.9, 2.8, 0.12, 2.95, 2], [-118.6, 38.21, 1.9, 0.12, 2.95, 1], [-117.22, 33.4, 5.2, 0.75, 2.95, 3],
  // It's Thyme, in the corner east of the entrance
  [-101.3, 15.27, 5.2, 0.12, 2.95, 4], [-95.46, 17.7, 3.2, 0.12, 2.95, 2], [-90.3, 20.07, 6.6, 0.12, 2.95, 5],
  // beside the glass cube
  [-111.95, 10.86, 1.1, 0.12, 3.7, 1], [-105.17, 10.86, 1.1, 0.12, 3.7, 1],
  // the Landing, along its patio
  [-141.31, -7.4, 3.2, -2.55, 0.5, 3], [-141.31, 1.6, 6.4, -2.55, 0.5, 5], [-141.31, 13.3, 6.4, -2.55, 0.5, 5], [-141.31, -13.6, 5, -1.3, 0.5, 4],
  // the tall window over the west door, two storeys of it, and the flanks beside the door
  [-130.48, -30.92, 7, -1.7, 3.7, 8], [-130.48, -33.6, 1.5, -4.4, -1.8, 1], [-130.48, -28.2, 1.5, -4.4, -1.8, 1], [-131.92, -22.4, 5, -1.3, 2.6, 4],
  // offices on the wooded east side
  [-75.79, -21.6, 5, 1, 2.8, 4], [-80.45, -11.9, 4.6, 1, 2.8, 4], [-85.07, 6, 9, 1, 2.8, 7], [-94.42, -44, 6, 1, 2.8, 5],
  // the store over the south lawn
  [-155, 47.24, 5, 0.95, 2.95, 4], [-145.8, 50.32, 5, 0.95, 2.95, 4], [-162.53, 33, 5, 0.95, 2.95, 4],
];
const CUBE = { x0: -111.3, x1: -105.8, z0: 8.6, z1: 14.92, door: 13.6, top: 8.17 };
const DOORS = [
  { x: -121.9, z: 42.4, w: 1.9, h: 2.5 }, { x: -98, z: 15.27, w: 1.2, h: 2.5 }, { x: -100.58, z: -30.85, w: 2.2, h: 2.5 },
  { x: -130.48, z: -30.92, w: 2.4, h: 2.5, y: LV.M - 0.02 }, { x: -141.31, z: -4.2, w: 1.7, h: 2.5, y: LV.PATIO }, { x: -141.31, z: 7.4, w: 1.7, h: 2.5, y: LV.PATIO },
];

let m_ = null;
export const X = () => (m_ ||= {
  stone: surface('rubble', { color: new THREE.Color(1.5, 1.45, 1.4), snow: 0.03 }), cast: surface('castconcrete', { snow: 0.04 }), black: surface('metal', { color: '#1c1f22', roughness: 0.5, metalness: 0.5 }), steel: surface('metal', { color: '#a9adb0', roughness: 0.3, metalness: 0.7 }),
  tiles: ['#4c5057', '#575a60', '#5b5654', '#44484f'].map((c) => mat(c, { roughness: 0.45, metalness: 0.35 })), roof: surface('plaster', { color: '#b9b8b4', snow: 0.75 }), paving: surface('pavers', { color: '#d9ccb4', snow: 0.12 }), slate: surface('flagstone', { color: '#8d9490', snow: 0.1 }), pale: surface('plaster', { color: '#e0d8c8', snow: 0.1 }), lot: surface('plaster', { color: '#c2b8b0', snow: 0.12 }),
  pane: new THREE.MeshStandardMaterial({ color: '#b9cdd2', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide }), frost: new THREE.MeshStandardMaterial({ color: '#eaf2f4', transparent: true, opacity: 0.42, roughness: 0.5, emissive: '#dfeaf0', emissiveIntensity: 0.35, depthWrite: false, side: THREE.DoubleSide }),
  sky: mat('#a8bcc8', { roughness: 0.15, metalness: 0.3, emissive: '#ffdca4', emissiveIntensity: 0.12 }), green: new THREE.MeshStandardMaterial({ color: '#a9cfc2', transparent: true, opacity: 0.55, roughness: 0.15, emissive: '#7fb8a4', emissiveIntensity: 0.18, side: THREE.DoubleSide }), blue: mat('#1f3aa0', { roughness: 0.25 }), soil: mat('#3a2c20', { roughness: 1 }), oak: surface('oakgrain', { color: '#8a5f3c', scale: 1 }), glow: glow('#ffe9c4', 2.2), chair: mat('#c3c7c6', { roughness: 0.4, metalness: 0.4 }),
  mural: ['#e8782a', '#2f7fb8', '#e9c23c', '#c33c62', '#4d9c5a', '#f0ede2', '#6a4a9c'].map((c) => mat(c, { roughness: 0.9 })),
});
const plain = (F) => Math.abs(F.rx) > 0.999 || Math.abs(F.rz) > 0.999;
// everything of the rectangle [u0, u1] x [y0, y1] that is not an opening, as few rectangles
export function around(u0, u1, y0, y1, holes) {
  const out = [], Y = [...new Set([y0, y1, ...holes.flatMap((h) => [h[2], h[3]])].filter((v) => v >= y0 && v <= y1))].sort((a, b) => a - b);
  for (let i = 0; i < Y.length - 1; i++) { let u = u0; const m = (Y[i] + Y[i + 1]) / 2; for (const h of holes.filter((q) => q[2] < m && q[3] > m).sort((a, b) => a[0] - b[0])) { if (h[0] > u + 0.01) out.push([u, h[0], Y[i], Y[i + 1]]); u = Math.max(u, h[1]); } if (u1 > u + 0.01) out.push([u, u1, Y[i], Y[i + 1]]); }
  return out;
}

shellTools.around = around;

export function buildBryan(B, T, b, hang) {
  const m = X(), entries = [], far = [], solid = (F, u0, u1, y0, y1, w0, w1, occ = true, surf = 'stone') => { const p = F.at(u0, 0, w0), q = F.at(u1, 0, w1); B.block(Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), occ, surf); };
  const inside = new BryanInside(B, b.pts, CUBE);
  const on = (F, x, z) => { const w = (x - F.x) * F.nx + (z - F.z) * F.nz, u = (x - F.x) * F.rx + (z - F.z) * F.rz; return Math.abs(w) < 0.12 && u > 0 && u < F.L ? u : null; };
  b.pts.forEach((a, i) => {
    const F = frame(a, b.pts[(i + 1) % b.pts.length]), L = F.L; if (!plain(F)) return;
    const foot = Math.min(...[0.05, 0.5, 0.95].map((k) => { const p = F.at(L * k, 0, 0.2); return bryanGround(p[0], p[2]) ?? 0; })), front = Math.abs(F.z - 10.86) < 0.01 && Math.abs(F.rx) > 0.9;
    const holes = [], metal = (Math.abs(a[0] + 112.58) < 0.01 && F.nx > 0.9) || (Math.abs(a[0] + 104.53) < 0.01 && F.nx < -0.9), W = [];
    for (const [x, z, w, y0, y1, n] of GLASS) { const u = on(F, x, z); if (u !== null) { holes.push([u - w / 2, u + w / 2, y0, y1]); W.push([u, w, y0, y1, n]); } }
    for (const d of DOORS) { const u = on(F, d.x, d.z); if (u === null) continue; const y = d.y || 0; holes.push([u - d.w / 2, u + d.w / 2, y, y + d.h]); entries.push({ ...d, nx: F.nx, nz: F.nz, y, own: true }); hang(Object.assign(frame(a, b.pts[(i + 1) % b.pts.length], y), {}), { u, w: d.w, h: d.h, arch: false, pane: m.pane }); }
    if (front) { const u0 = CUBE.x0 - F.x, u1 = CUBE.x1 - F.x; holes.push(F.rx > 0 ? [u0, u1, -0.6, PARAPET + 1] : [-u1, -u0, -0.6, PARAPET + 1]); }
    // stone outside, the lining inside, and what stops Fergs
    for (const [u0, u1, y0, y1] of around(0, L, foot - 0.1, PARAPET, holes)) if (!metal) F.quad(T, front ? m.steel : m.stone, u0, u1, y0, y1);
    for (const [u0, u1, y0, y1] of around(0, L, PIT, PARAPET + 0.2, holes)) solid(F, u0, u1, y0, y1, -0.4, 0);
    inside.walls.push([F, holes, metal]);
    if (metal) for (const [y0, y1] of [[0, 2.74], [2.77, PARAPET]]) for (let k = 0, u = 0; u < L; k++, u += 0.305) F.box(T, m.tiles[(k * 7 + (k >> 2)) % 4], u, Math.min(L, u + 0.29), y0, y1, 0, 0.05); // upright porcelain tiles in four greys
    for (const [u, w, y0, y1, n] of W) {
      F.quad(T, m.pane, u - w / 2, u + w / 2, y0, y1, -0.16); solid(F, u - w / 2, u + w / 2, y0, y1, -0.22, -0.1, false, 'metal'); far.push([F, u, w, y0, y1]);
      const tall = y1 - y0 > 4, bars = tall ? [y0, y0 + 2.4, y1 - 0.09] : [y0, y1 - 0.09];
      for (let k = 0; k <= n; k++) F.box(T, m.black, u - w / 2 + k * w / n - 0.045, u - w / 2 + k * w / n + 0.045, y0, y1, -0.22, -0.08, true);
      for (const y of bars) F.box(T, m.black, u - w / 2, u + w / 2, y, y + 0.09, -0.22, -0.08, true);
      if (front) continue;
      if (y0 > foot + 0.3) F.box(T, m.cast, u - w / 2 - 0.25, u + w / 2 + 0.25, y0 - 0.28, y0, -0.4, 0.1); F.box(T, m.cast, u - w / 2 - 0.25, u + w / 2 + 0.25, y1, y1 + 0.28, -0.4, 0.06);
      for (const s of [-1, 1]) F.box(T, m.cast, u + s * (w / 2 + 0.125) - 0.125, u + s * (w / 2 + 0.125) + 0.125, y0, y1, -0.4, 0.06);
    }
    if (front || metal) { F.box(T, m.steel, 0, L, PARAPET, PARAPET + 0.06, -0.4, 0.08, true); if (front) return; }
    // raw concrete: a joint half way up tall walls, piers about nine metres apart with a notch in the parapet over each
    const bays = Math.max(1, Math.round(L / 9.14)), clear = (u, r) => !holes.some((h) => u > h[0] - r && u < h[1] + r);
    if (!metal) for (let k = 0; k <= bays; k++) { const u = Math.min(L - 0.16, Math.max(0.16, k * L / bays)); if (clear(u, 0.45)) F.box(T, m.cast, u - 0.16, u + 0.16, foot, PARAPET - 0.5, -0.02, 0.07); }
    for (let k = 0; k < bays && !metal; k++) { const p = k * L / bays + 0.28, q = (k + 1) * L / bays - 0.28; if (q <= p) continue; F.box(T, m.stone, p, q, PARAPET - 0.02, PARAPET + 0.42, -0.4, 0); F.box(T, m.cast, p, q, PARAPET + 0.42, PARAPET + 0.52, -0.45, 0.05, true); }
    if (!metal) for (const y of [3.42, -0.45]) if (y > foot + 0.5) for (const [u0, u1] of around(0, L, y, y + 0.16, holes)) F.box(T, m.cast, u0, u1, y, y + 0.16, 0, 0.05);
    // the inner face of the parapet, seen from the Chapel tower
    F.box(T, m.cast, 0, L, 4.7, PARAPET, -0.42, -0.4, true);
  });
  // roof, open under the glass cube
  const sh = new THREE.Shape(b.pts.map(([x, z]) => new THREE.Vector2(x, -z))), C = CUBE; sh.holes.push(new THREE.Path([[C.x0, C.z0], [C.x1, C.z0], [C.x1, 10.8], [C.x0, 10.8]].map(([x, z]) => new THREE.Vector2(x, -z))));
  const deck = new THREE.ShapeGeometry(sh), P = deck.attributes.position, I = deck.index;
  for (let i = 0; i < I.count; i += 3) T.poly(m.roof, [0, 1, 2].map((k) => [P.getX(I.getX(i + k)), 4.75, -P.getY(I.getX(i + k))]));
  cube(B, T, m, entries, hang); plaza(B, T, m); roofs(T, m); west(B, T, m); east(B, T, m);
  inside.doors.push(...entries); T.entries.push(...entries);
  // seen from far off the rooms are not drawn: lit blinds stand in for them behind the glass
  const G = new THREE.Group(), Q = new T.constructor(); for (const [F, u, w, y0, y1] of far) F.quad(Q, glassMat('sheet', '#ffdca4', true), u - w / 2, u + w / 2, y0, y1, -0.42); Q.quadAt = null;
  { const F = frame([C.x0 - 1.3, C.z0 - 0.4], [C.x1 + 1.3, C.z0 - 0.4]); F.quad(Q, glassMat('sheet', '#ffdca4', true), 0, F.L, 0, 4.4); }
  Q.emit({ scene: G }); inside.fake = G; B.scene.add(G); (B.animated ||= []).push(G);
}

// REID's entrance: a frosted glass cube standing free between two dark metal walls, its doors set back under the pane in front
function cube(B, T, m, entries, hang) {
  const { x0, x1, z0, z1, door, top } = CUBE, w = x1 - x0, S = frame([x0, z1], [x1, z1]), D = frame([x0, door], [x1, door], 0), n = 4;
  T.box(m.slate, x0, -0.2, 10.8, x1, 0.12, z1); B.block(-112.6, -0.6, 10.4, -104.5, 0.12, 10.9, false, 'tile'); B.block(x0, -0.2, 10.4, x1, 0.12, z1, false, 'tile');
  for (const x of [x0, x1]) { // glass flanks: five panes each, lit along their edges
    const F = x === x0 ? frame([x, z0], [x, z1]) : frame([x, z1], [x, z0]), k5 = F.L / 5, low = (u) => (x === x0 ? u + z0 : z1 - u) < 10.8;
    for (let k = 0; k < 5; k++) { const a = k * k5, c = low((k + 0.5) * k5) ? 4.8 : 0.12; F.quad(T, m.frost, a, a + k5, c, top - 0.1); F.box(T, m.glow, a - 0.02, a + 0.02, c, top - 0.1, -0.06, -0.03, true); F.box(T, m.steel, a - 0.04, a + 0.04, c, top, -0.2, 0.03, true); }
    B.block(x - 0.08, 0, 10.6, x + 0.08, top, z1, false, 'metal'); T.box(m.steel, x - 0.12, 0.12, z1 - 0.24, x + 0.12, top, z1 + 0.02);
  }
  S.quad(T, m.pane, 0, w, 2.95, top - 0.1, -0.05); for (let k = 0; k <= n; k++) S.box(T, m.steel, k * w / n - 0.02, k * w / n + 0.02, 2.95, top, -0.07, -0.03, true);
  { const N = frame([x1, z0], [x0, z0]); N.quad(T, m.pane, 0, w, 4.8, top - 0.1); }
  T.box(m.steel, x0, 2.74, door - 0.1, x1, 2.98, z1); T.box(m.black, x0 + 0.1, 2.68, door - 0.1, x1 - 0.1, 2.74, z1 - 0.1); B.block(x0, 2.7, door - 0.15, x1, 2.98, z1, false, 'metal'); B.block(x0, 2.9, z1 - 0.1, x1, top, z1, false, 'metal');
  // the roof grid, with the sky over it
  for (const z of [z0, z1]) T.box(m.steel, x0 - 0.05, top - 0.16, z - 0.06, x1 + 0.05, top + 0.05, z + 0.06); for (const x of [x0, x1]) T.box(m.steel, x - 0.06, top - 0.16, z0, x + 0.06, top + 0.05, z1);
  for (let k = 1; k < n; k++) T.box(m.steel, x0 + k * w / n - 0.05, top - 0.22, z0, x0 + k * w / n + 0.05, top - 0.04, z1); for (let k = 1; k < 5; k++) { const z = z0 + k * (z1 - z0) / 5; T.box(m.steel, x0, top - 0.16, z - 0.05, x1, top - 0.02, z + 0.05); T.box(m.glow, x0 + 0.1, top - 0.24, z - 0.02, x1 - 0.1, top - 0.22, z + 0.02); }
  T.poly(m.pane, [[x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]]);
  // two pairs of glass doors with long steel pulls
  for (const u of [1.45, w - 1.45]) { const d = { w: 1.9, h: 2.55 }; hang(D, { u, ...d, arch: false, pane: m.pane }); entries.push({ x: x0 + u, z: door, nx: 0, nz: 1, ...d, y: 0, own: true }); }
  for (const [a, c] of [[0, 0.5], [2.4, w - 2.4], [w - 0.5, w]]) { D.quad(T, m.pane, a, c, 0.12, 2.7, -0.2); D.box(T, m.steel, a, c, 0.02, 0.2, -0.25, -0.12, true); B.block(x0 + a, 0, door - 0.3, x0 + c, 2.75, door - 0.05, false, 'metal'); }
  B._lights = [...(B._lights || []), [-108.5, 3.6, 16.2]];
}

const pot = (B, T, m, x, z, r = 0.55, y = 0) => { octagon(T, m.blue, x, z, r * 0.68, y, y + 0.55, r); octagon(T, m.blue, x, z, r, y + 0.55, y + 0.8, r * 0.9); octagon(T, m.blue, x, z, r * 0.98, y + 0.8, y + 0.88, r * 0.98, m.soil); B.cyl(x, z, r, y, y + 0.9, false, 'stone'); const s = makeShrub(r * 1.05, { variant: Math.round(Math.abs(x * 3 + z)), snow: true }); s.position.set(x, y + 0.75, z); B.scene.add(s); };
const cafe = (B, T, m, x, z, y = 0, top = m.chair, seat = m.chair) => { octagon(T, top, x, z, 0.42, y + 0.71, y + 0.75, 0.42, top); octagon(T, m.black, x, z, 0.04, y, y + 0.71); octagon(T, m.black, x, z, 0.24, y, y + 0.04, 0.24, m.black); B.cyl(x, z, 0.42, y, y + 0.75, false, 'metal'); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a), X0 = x + c * 0.82, Z0 = z + s * 0.82, r = 0.2; T.box(seat, X0 - r, y + 0.42, Z0 - r, X0 + r, y + 0.46, Z0 + r); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) T.box(m.black, X0 + p * 0.18 - 0.012, y, Z0 + q * 0.18 - 0.012, X0 + p * 0.18 + 0.012, y + 0.42, Z0 + q * 0.18 + 0.012); const bx = X0 + c * 0.2, bz = Z0 + s * 0.2, dx = Math.abs(s) * 0.2 + 0.015, dz = Math.abs(c) * 0.2 + 0.015; T.box(seat, bx - dx, y + 0.6, bz - dz, bx + dx, y + 0.84, bz + dz); } };
// a canopy of green glass on steel arms, hung from rods, with a row of floodlights on the parapet
function canopy(T, m, F, u0, u1, deep, y = 3.12) {
  F.box(T, m.green, u0, u1, y + 0.22, y + 0.25, 0.02, deep, true); const n = Math.round((u1 - u0) / 0.85);
  for (let k = 0; k <= n; k++) { const u = u0 + (u1 - u0) * k / n; F.box(T, m.steel, u - 0.03, u + 0.03, y, y + 0.2, 0, deep, true); if (k % 2) continue; const a = F.at(u, y + 0.25, deep - 0.6), b = F.at(u, 5.7, -0.2), r = 0.025; for (const [x, z] of [[F.rx * r, F.rz * r]]) { T.poly(m.steel, [[a[0] - x, a[1], a[2] - z], [a[0] + x, a[1], a[2] + z], [b[0] + x, b[1], b[2] + z], [b[0] - x, b[1], b[2] - z]]); T.poly(m.steel, [[b[0] - x, b[1], b[2] - z], [b[0] + x, b[1], b[2] + z], [a[0] + x, a[1], a[2] + z], [a[0] - x, a[1], a[2] - z]]); } F.box(T, m.chair, u - 0.09, u + 0.09, 6.25, 6.42, -0.32, -0.05, true); F.box(T, m.steel, u - 0.02, u + 0.02, 5.6, 6.25, -0.22, -0.18, true); }
  F.box(T, m.steel, u0, u1, y - 0.02, y + 0.22, deep - 0.05, deep, true); F.box(T, m.steel, u0, u1, 6.1, 6.15, -0.22, -0.17, true);
}
function plaza(B, T, m) {
  const flat = (mt, a, b, c, d, y = 0.04) => T.poly(mt, [[a, y, d], [c, y, d], [c, y, b], [a, y, b]]);
  // bands of buff pavers and blue-grey flagstones from the doors to the plaza deck
  flat(m.paving, -121.8, 38.3, -111.4, 59.2, 0.036); flat(m.paving, -117.1, 28.2, -111.4, 38.3, 0.036); flat(m.paving, -112.5, 10.9, -95.5, 59.2, 0.037); flat(m.paving, -95.5, 20.1, -85, 27, 0.037);
  for (const z of [16.2, 25, 33.8, 42.6, 51.4]) { flat(m.slate, -112.5, z, -95.5, z + 3.6, 0.042); for (const q of [z, z + 3.6]) flat(m.tiles[1], -112.5, q - 0.06, -95.5, q + 0.06, 0.044); }
  flat(mat('#1c2a4a', { roughness: 1 }), -121.6, 39.2, -118.6, 45.6, 0.05); // the mat at the store's door
  // the University Store: canopy over the corner, its name along the edge
  { const F = frame([-121.9, 46.6], [-121.9, 38.3]); canopy(T, m, F, 0, F.L, 4.6); const N = frame([-117.24, 46.4], [-117.24, 38.4]); N.quad(T, signM('THE UNIVERSITY STORE', '#8fa8a2', '#f5f7f6', '600 56px Helvetica, Arial, sans-serif'), 0.4, 7.6, 3.42, 4.02); N.box(T, m.steel, 0.3, 7.7, 3.36, 3.42, -0.08, 0.02, true); N.box(T, m.steel, 0.35, 7.65, 3.42, 4.02, -0.06, -0.02, true); }
  { const W = frame([-121.9, 56.2], [-121.9, 46.4]); W.quad(T, signM('The Gothic Bookshop', '#23262a', '#e9e4d6'), 0.98, 2.55, 2.42, 2.82, -0.13); W.quad(T, signM('DUKE', '#173a8c', '#ffffff', '900 56px Georgia, serif'), 4.5, 5.95, 2.3, 2.8, -0.13); }
  { const W = frame([-117.22, 37.5], [-117.22, 29]); const c = W.at(4.1, 1.95, -0.1); T.poly(mat('#d9cfae', { roughness: 0.8 }), Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8; return [c[0], c[1] + Math.sin(a) * 0.55, c[2] - Math.cos(a) * 0.55]; })); }
  // It's Thyme: the same canopy in the corner by the cube, white chairs under it
  { const F = frame([-104.4, 15.27], [-95.5, 15.27]); canopy(T, m, F, 0.1, F.L, 4.6); F.quad(T, signM("It's Thyme", '#3d5a3a', '#f4f1e2', 'italic 600 56px Georgia, serif'), 1.8, 4.6, 3.42, 3.98, 0.06); F.box(T, m.black, 1.75, 4.65, 3.38, 4.02, 0, 0.05); }
  for (const [x, z] of [[-102.6, 17.4], [-99.9, 18.2], [-102.2, 20.4], [-91.5, 22.4], [-88.4, 22.2]]) cafe(B, T, m, x, z);
  // a pale wall to sit on between the walk and the shop front, blue pots and grey chairs along it
  T.box(m.pale, -113.2, 0, 30.5, -112.2, 0.75, 46); T.box(m.cast, -113.1, 0.75, 33, -112.3, 0.79, 38); B.block(-113.2, 0, 30.5, -112.2, 0.77, 46, false, 'stone');
  for (const z of [29.6, 40, 43, 47]) pot(B, T, m, z > 30 ? -114.1 : -112.7, z);
  for (const [x, z] of [[-104.9, 26], [-104.9, 36], [-104.9, 46], [-113.2, 26.6]]) pot(B, T, m, x, z, 0.65);
  for (const z of [41.5, 44.6]) { T.box(m.chair, -114.3, 0.42, z - 0.25, -113.8, 0.47, z + 0.25); T.box(m.chair, -113.85, 0.47, z - 0.25, -113.8, 0.9, z + 0.25); for (const [p, q] of [[-0.22, -0.22], [0.2, -0.22], [-0.22, 0.2], [0.2, 0.2]]) T.box(m.chair, -114.05 + p, 0, z + q, -114.02 + p, 0.42, z + q + 0.03); B.block(-114.3, 0, z - 0.25, -113.8, 0.9, z + 0.25, false, 'metal'); }
  // the sandwich board, the banner poles
  for (const [x, z] of [[-110.9, 24], [-119.4, 47.6]]) { const F = frame([x - 0.35, z + 0.2], [x + 0.35, z + 0.2]); F.box(T, m.blue, 0, 0.7, 0.05, 1.2, -0.06, 0, true); F.quad(T, signM('University Store', '#f2f4f7', '#1c3f9a'), 0.05, 0.65, 0.85, 1.05, 0.01); B.block(x - 0.35, 0, z + 0.1, x + 0.35, 1.2, z + 0.24, false, 'wood'); }
  for (const z of [22.5, 48.5]) { const x = -110.6; octagon(T, m.black, x, z, 0.08, 0, 5.2, 0.05); octagon(T, m.glow, x, z, 0.18, 5.2, 5.6, 0.12, m.black); B.cyl(x, z, 0.1, 0, 5.2, false, 'metal'); T.box(m.blue, x + 0.1, 3, z - 0.02, x + 0.75, 4.5, z + 0.02); T.box(m.pale, x + 0.12, 3.5, z - 0.025, x + 0.73, 3.62, z + 0.025); }
  B._lights.push([-119.5, 2.7, 42.4], [-100, 2.7, 17.4]);
}
// what the aerial photograph shows on the roof: three slanted rows of north lights, domes, ducts, the taller stage block
function roofs(T, m) {
  const R = 4.75, S = 8.6, [a, b, c, d] = [-149.8, -100.5, -127.3, -80.7];
  for (const [x0, z0, x1, z1, h] of [[a, b, c, d, S], [-146.4, -80.7, -127.3, -69, S + 1.4]]) { const o = [[x0, z1, x1, z1], [x1, z1, x1, z0], [x1, z0, x0, z0], [x0, z0, x0, z1]]; for (const [p, q, r, s] of o) { const F = frame([p, q], [r, s]); F.quad(T, m.stone, 0, F.L, R, h); F.box(T, m.cast, 0, F.L, h - 0.1, h + 0.35, -0.4, 0.08, true); for (let k = 0; k <= Math.round(F.L / 9); k++) { const u = Math.min(F.L - 0.2, Math.max(0.2, k * 9)); F.box(T, m.cast, u - 0.16, u + 0.16, R, h, 0, 0.07); } } T.poly(m.roof, [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]]); }
  for (const x of [-120.4, -112.2, -104]) for (let k = 0; k < 9; k++) { const F = frame([x + k * 1.22, -73.9 + k * 1.9], [x + (k + 1) * 1.22, -73.9 + (k + 1) * 1.9]), g = m.sky; T.poly(g, [F.at(0, R, 1.6), F.at(F.L - 0.08, R, 1.6), F.at(F.L - 0.08, R + 1.9, 0), F.at(0, R + 1.9, 0)]); T.poly(m.roof, [F.at(F.L, R, -1.1), F.at(0, R, -1.1), F.at(0, R + 1.9, 0), F.at(F.L, R + 1.9, 0)]); for (const u of k === 0 ? [0] : k === 8 ? [F.L] : []) { T.poly(m.cast, [F.at(u, R, -1.1), F.at(u, R, 1.6), F.at(u, R + 1.9, 0)]); T.poly(m.cast, [F.at(u, R + 1.9, 0), F.at(u, R, 1.6), F.at(u, R, -1.1)]); } }
  for (const z of [-89.8, -85.4]) for (let i = 0; i < 6; i++) T.box(m.frost, -118.2 + i * 3.3, R, z - 0.6, -115.9 + i * 3.3, R + 0.4, z + 0.6);
  for (const [x, z] of [[-117.6, -13], [-114.7, -9], [-109, -11], [-109, -7], [-109, -3], [-118, -3], [-114.7, -1]]) T.box(m.frost, x - 0.7, R, z - 0.7, x + 0.7, R + 0.45, z + 0.7);
  for (const [x0, z0, x1, z1, h] of [[-104.5, -15.4, -99, -13.6, 1.8], [-104.5, -5.6, -99, -3.8, 1.6], [-104.5, -15, -102.8, -4, 1.4], [-96.8, -15, -94, -1.6, 1.9], [-103, 3, -91, 4.6, 1.5], [-93, 4, -91, 13, 1.7], [-100, 8, -92, 9.6, 1.4], [-90, 1, -87.4, 12, 1.2], [-129.8, -16.6, -125.6, -13.4, 1.6], [-143.6, 24, -141.8, 38, 1.5], [-143.6, 36.2, -129.6, 38, 1.5], [-133, 23, -130.6, 31, 1.3], [-139.5, -17, -134, -15.6, 0.7], [-139.5, 17.4, -134, 18.6, 0.7], [-119, 17.4, -112.8, 18.6, 0.7]]) { T.box(m.chair, x0, R + 0.25, z0, x1, R + 0.25 + h, z1); T.box(m.black, x0 + 0.2, R, z0 + 0.2, x1 - 0.2, R + 0.25, z1 - 0.2); }
}

// a retaining wall seen from the low side (a on its left end as one looks at it), with a parapet of the given height
function retain(B, T, m, ax, az, bx, bz, y0, y1, up = 0.95, face = m.cast) {
  const F = frame([ax, az], [bx, bz]); F.quad(T, face, 0, F.L, y0, y1 + 0.02); if (!up) return F;
  F.box(T, face, 0, F.L, y1, y1 + up, -0.3, 0, true); F.box(T, m.cast, 0, F.L, y1 + up, y1 + up + 0.08, -0.34, 0.04, true); const p = F.at(0, 0, -0.3), q = F.at(F.L, 0, 0); B.block(Math.min(p[0], q[0]), y1 - 0.4, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1 + up + 0.08, Math.max(p[2], q[2]), false, 'stone'); return F;
}
function flight(B, T, m, x0, z0, x1, z1, y0, y1, d) { // climbs towards d ('w' or 's') in even steps
  const n = Math.ceil((y1 - y0) / 0.27); for (let k = 0; k < n; k++) { const h = y0 + (k + 1) * (y1 - y0) / n, r = d === 'w' ? [x0, z0, x1 - k * (x1 - x0) / n, z1] : [x0, z0 + k * (z1 - z0) / n, x1, z1]; T.box(m.pale, r[0], y0, r[1], r[2], h, r[3]); B.block(r[0], y0, r[1], r[2], h, r[3], false, 'stone'); }
}
function west(B, T, m) {
  const C = LV.M - 0.03, D = LV.PATIO, [cx0, cz0, cx1, cz1] = COURT[0], [px0, pz0, px1, pz1] = PATIO, flat = (mt, a, b, c, d, y) => T.poly(mt, [[a, y, d], [c, y, d], [c, y, b], [a, y, b]]);
  // the court at the west door: paving, two beds of trees, steps up towards the parking garage and Science Drive
  flat(m.slate, cx0, cz0, cx1, cz1, C + 0.02); flat(m.slate, cx1 - 0.1, -34.89, -130.4, -26.95, C + 0.02);
  retain(B, T, m, cx0, cz1, cx0, -29.9, C, 0); retain(B, T, m, cx0, -33.1, cx0, cz0, C, 0); retain(B, T, m, cx0, cz0, -136.41, cz0, C, 0); { const F = retain(B, T, m, px1 + 0.02, cz1, -142.7, cz1, C, D, 0); void F; } retain(B, T, m, -145.7, cz1, cx0, cz1, C, D, 0);
  { const F = frame([cx0, -29.9], [cx0, -33.1]); F.quad(T, m.cast, 0, F.L, C, 0); }
  flight(B, T, m, cx0, -33, cx0 + 6.1, -30, C, 0, 'w'); flight(B, T, m, -145.6, cz1 - 2.8, -142.8, cz1, C, D, 's');
  for (const z of [-33.1, -29.95]) { const a = cx0 + 6.1, F = z < -31 ? frame([a, z], [cx0, z]) : frame([cx0, z], [a, z]); for (const K of [F, frame([F.at(F.L, 0)[0], z - 0.04], [F.at(0, 0)[0], z - 0.04])]) for (const [o, h] of [[0, 0.95]]) { const y = (u) => { const x = K.at(u, 0)[0]; return C + (a - x) / 6.1 * -C; }; T.poly(m.cast, [K.at(0, y(0) - 0.3 + o), K.at(K.L, y(K.L) - 0.3), K.at(K.L, y(K.L) + h), K.at(0, y(0) + h)]); } for (let k = 0; k < 6; k++) B.block(cx0 + k * 6.1 / 6, C, z - 0.06, cx0 + (k + 1) * 6.1 / 6, C + (6 - k) / 6 * -C + 0.7, z + 0.04, false, 'stone'); }
  for (const [x0, z0, x1, z1] of [[-145.4, -28.8, -138.6, -22], [-141.6, -39.3, -137, -34.6]]) { T.box(m.cast, x0, C, z0, x1, C + 0.5, z1); T.box(surface('lawn', { snow: 0.8 }), x0 + 0.25, C + 0.5, z0 + 0.25, x1 - 0.25, C + 0.53, z1 - 0.25); B.block(x0, C, z0, x1, C + 0.53, z1, false, 'stone'); for (let k = 0; k < 4; k++) { const s = makeShrub(0.7 + (k % 2) * 0.25, { variant: k + 3, snow: true }); s.position.set(x0 + 0.9 + (x1 - x0 - 1.8) * k / 3, C + 0.5, (z0 + z1) / 2 + (k % 2 ? 1 : -1) * 1.4); B.scene.add(s); } }
  B.cyl(-143.2, -24, 0.3, C, 0, false, 'wood'); // (the trees themselves are planted by the level)
  // the patio of the Landing: buff paving, tables with lime chairs, a painted parapet, orange pots, a white sail
  flat(m.paving, px0, pz0, px1, pz1, D + 0.02);
  retain(B, T, m, px0, pz1, px0, pz0, D, 0); retain(B, T, m, px1, pz1, px0, pz1, D, 0); { const F = frame([px0, pz0], [cx0, pz0]); F.quad(T, m.cast, 0, F.L, D, 0); retain(B, T, m, px0, pz0, cx0, pz0, D, 0); }
  for (const [x0, x1] of [[cx0, -145.7], [-142.7, px1]]) { T.box(m.cast, x0, D, cz1 - 0.02, x1, D + 1, cz1 + 0.24); B.block(x0, C, cz1 - 0.02, x1, D + 1, cz1 + 0.24, false, 'stone'); }
  { const F = frame([px0 + 0.01, pz1], [px0 + 0.01, pz0]); let k = 0; for (let u = 4; u < 33; u += 1.15, k++) for (const [y, r] of [[1.15 + (k * 7 % 5) * 0.16, 0.62], [2.3 - (k * 3 % 4) * 0.15, 0.5]]) T.poly(m.mural[(k * 3 + (r > 0.6 ? 0 : 2)) % 7], Array.from({ length: 9 }, (_, i) => { const a = i * Math.PI * 2 / 9; return F.at(u + Math.cos(a) * r * (i % 2 ? 1 : 0.6), D + y + Math.sin(a) * r * (i % 2 ? 1 : 0.7), 0.006 + (k % 5) * 0.003); })); }
  const lime = mat('#b5c832', { roughness: 0.6 }); for (const [x, z] of [[-144.6, -9], [-148.6, -6], [-144.6, 0.5], [-148.6, 4], [-144.6, 12], [-148.6, 13.5], [-150, -12.5]]) cafe(B, T, m, x, z, D, m.chair, lime);
  for (const [x, z] of [[-142.2, -8.9], [-151.3, 0], [-142.3, 17.6], [-151.4, 17]]) { octagon(T, m.mural[0], x, z, 0.4, D, D + 0.7, 0.55, m.soil); B.cyl(x, z, 0.5, D, D + 0.75, false, 'stone'); const s = makeShrub(0.6, { variant: 5, snow: true }); s.position.set(x, D + 0.6, z); B.scene.add(s); }
  { const A = [[-152.3, 3.4, 19.6], [-143.2, 2.2, 17.6], [-151.6, 0.9, 7.6]]; T.poly(m.pale, A); T.poly(m.pale, [...A].reverse()); for (const [x, y, z] of A) { octagon(T, m.steel, x, z, 0.06, D, y + 0.1); B.cyl(x, z, 0.08, D, y, false, 'metal'); } }
  B._lights.push([-138, -2, -30.9], [-146.5, 0.2, 3], [-146.5, 0.2, 14]);
}
// from the roundabout: a flat forecourt between two blank stone walls, bollards, a lamp, a bed with a bench before it
function east(B, T, m) {
  const flat = (mt, a, b, c, d, y) => T.poly(mt, [[a, y, d], [c, y, d], [c, y, b], [a, y, b]]); flat(m.lot, -103.2, -34.88, -78.4, -26.9, 0.04); flat(m.lot, -78.4, -36.6, -75.9, -26.6, 0.04);
  { const F = frame([-98.4, -26.9], [-98.4, -34.88]); F.quad(T, m.stone, 0, F.L, 3.3, PARAPET); F.box(T, m.cast, 0, F.L, 3, 3.3, -4.7, 0.05, true); F.box(T, m.cast, 0, F.L, PARAPET, PARAPET + 0.45, -0.4, 0.05, true); T.poly(m.roof, [[-103.2, 4.76, -26.9], [-98.4, 4.76, -26.9], [-98.4, 4.76, -34.88], [-103.2, 4.76, -34.88]]); B.block(-103.2, 3, -34.88, -98.4, PARAPET, -26.9, true, 'stone'); for (const u of [2, 6]) F.box(T, m.glow, u - 0.2, u + 0.2, 2.96, 3, -2.4, -2, true); }
  { const F = frame([-100.58, -28.9], [-100.58, -32.8]); for (const [a, b] of [[0.4, 0.75], [3.15, 3.5]]) F.box(T, m.cast, a, b, 0, 2.95, 0, 0.35); F.box(T, m.cast, 0.4, 3.5, 2.62, 2.98, 0, 0.35); }
  for (const z of [-35.8, -34.2, -32.4, -30.6, -28.8, -27.2]) { T.box(m.cast, -76.96, 0, z - 0.16, -76.64, 0.74, z + 0.16); T.box(m.cast, -76.92, 0.74, z - 0.12, -76.68, 0.8, z + 0.12); B.cyl(-76.8, z, 0.18, 0, 0.8, false, 'stone'); }
  T.box(m.cast, -93, 0, -34.8, -79.8, 0.95, -32.9); T.box(m.soil, -92.7, 0.95, -34.6, -80.1, 0.97, -33.2); B.block(-93, 0, -34.8, -79.8, 0.97, -32.9, false, 'stone'); for (let x = -92; x < -80.4; x += 1.5) { const s = makeShrub(0.62, { variant: Math.round(-x), snow: true }); s.position.set(x, 0.85, -33.9); B.scene.add(s); }
  T.box(m.oak, -87.4, 0.42, -32.85, -84.6, 0.5, -32.35); for (const x of [-87.2, -84.9]) T.box(m.black, x, 0, -32.8, x + 0.08, 0.42, -32.4); B.block(-87.4, 0, -32.9, -84.6, 0.5, -32.35, false, 'wood');
  octagon(T, m.black, -92.4, -32.3, 0.09, 0, 3.3, 0.06); octagon(T, m.glow, -92.4, -32.3, 0.14, 3.3, 3.75, 0.2); octagon(T, m.glow, -92.4, -32.3, 0.2, 3.75, 4, 0.03); B.cyl(-92.4, -32.3, 0.12, 0, 3.4, false, 'metal'); B._lights.push([-92.4, 3.4, -31.6], [-99.6, 2.6, -30.9]);
}
