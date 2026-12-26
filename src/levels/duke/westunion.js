// West Union (the Richard H. Brodhead Center) and the plaza beside it.
//
// The 1931 stone ranges keep their surveyed footprint: the tower and its octagonal turret on the
// corner of Abele Quad, the cloister along the drive, the Great Hall across the north end, and the
// three-arched passage to Crowell. Grimshaw's glass hall of 2016 fills the west side. It looks onto
// the Bryan Center plaza, which is a bridge: Crown Commons, the patio at the foot of the glass and
// Union Drive all lie a storey below it. Elevations were checked against photographs.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { hollow, outside, cutWall } from './campus.js';
import {
  G, frame, pickGlass, archBand, archFill, archPts, archWall, mullioned, traceried, crenels, buttress, octagon, pinnacle, chimney, gable, wallLantern,
} from './gothic.js';

// ---------------------------------------------------------------- the lower level
export const LOW = -4.3;
export const ROAD = { z: [75.5, 90.5], ramp: [-205, -160], end: -58 };       // Union Drive dips under the plaza to a loading dock
export const PLAZA = [-117.2, 59, -104.6, 143.4];                           // x0, z0, x1, z1
const GARDEN = [-150, 90.5, -117.2, 136.8], MOAT = [-104.6, 97, -101.09, 143.4], UNDER = [-101.09, 108.53, -72, 143.4];
const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
// height of the ground where it has been dug out, or null
export function lowGround(x, z) {
  if (z > ROAD.z[0] && z < ROAD.z[1] && x > ROAD.ramp[0] && x < ROAD.end) {
    const t = Math.min(1, (x - ROAD.ramp[0]) / (ROAD.ramp[1] - ROAD.ramp[0]));
    return LOW * t * t * (3 - 2 * t);
  }
  return inR(GARDEN, x, z) || inR(MOAT, x, z) || inR(UNDER, x, z) ? LOW : null;
}
// grid lines the ground mesh needs so that every edge above falls between two of its cells
export const LOW_X = [ROAD.end, GARDEN[0], GARDEN[2], MOAT[0], MOAT[2], UNDER[2], ...Array.from({ length: 46 }, (_, i) => ROAD.ramp[0] + i)];
export const LOW_Z = [...ROAD.z, GARDEN[3], MOAT[1], UNDER[1], UNDER[3]];
export const onPlaza = (x, z) => inR(PLAZA, x, z) || inR(GARDEN, x, z) || inR(MOAT, x, z) || inR([-117.5, 143, -97.4, 167], x, z);
// inside the glass hall, at plaza level
const HALL = [-100.9, 114.87, -72, 133.94], LINK = [-94.1, 108.53, -72, 140.04];
export const inHall = (x, z, y) => (inR(HALL, x, z) || inR(LINK, x, z)) && y > -0.6 && y < 9;

// Surveyed paths that ran over ground which is now dug out, or is now paved from edge to edge
export function trimWays(ways) {
  const gone = [[-55.4, 82.8], [-159.2, 62.6], [-158.7, 65.9], [-128.6, 97.7], [-107.9, 58.7, 'pedestrian'], [-108.6, 95.3], [-107.9, 137.8], [-94.1, 112.1], [-116.1, 109.6], [-127.3, 101.9], [-94.2, 99.2]];
  const is = (p, x, z) => Math.abs(p[0] - x) < 0.05 && Math.abs(p[1] - z) < 0.05;
  const out = ways.filter(([c, p]) => !gone.some(([x, z, k]) => is(p[0], x, z) && (!k || k === c)));
  for (const w of out) {
    w[1] = w[1].map((p) => (is(p, -107.9, 143.8) ? [-108.4, 160] : is(p, -82.8, 82.7) ? [-82.8, 73.4] : p));
  }
  out.push(['residential', [[-322.6, 63.2], [-262, 70.5], [-226, 78.6], [-205, 82.4], [-160, 83], [-61.5, 83]]]);
  out.push(['footway', [[-71.7, 160], [-71.7, 165.9]]], ['footway', [[-47.7, 155.4], [-47.7, 166]]]);
  return out;
}

let seed = 77;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const warm = () => pickGlass('rect', rnd, 0.62), lit = () => pickGlass('diamond', rnd, 0.9);
// wall frames by the way they face
const S = (x0, x1, z) => frame([x0, z], [x1, z]), N = (x0, x1, z) => frame([x1, z], [x0, z]);
const E = (z0, z1, x) => frame([x, z1], [x, z0]), W = (z0, z1, x) => frame([x, z0], [x, z1]);
const shifted = (F, w) => { const a = F.at(0, 0, w), b = F.at(F.L, 0, w); return frame([a[0], a[2]], [b[0], b[2]]); };

// ---------------------------------------------------------------- materials
let glassM = null;
const M = {
  glass: () => (glassM ||= new THREE.MeshStandardMaterial({ color: '#a8c6d6', transparent: true, opacity: 0.15, roughness: 0.06, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide })),
  steel: () => surface('metal', { color: '#33383c', roughness: 0.5, metalness: 0.6 }),
  rail: () => surface('metal', { color: '#aab2b8', roughness: 0.35, metalness: 0.8 }),
  fin: () => surface('plaster', { color: '#b98a58', scale: 1.6, variation: 0.4, emissive: '#7a4c22', emissiveIntensity: 0.3 }),
  timber: () => surface('planks', { color: new THREE.Color(2.6, 2.1, 1.5), scale: 0.8, emissive: '#b87a38', emissiveIntensity: 0.3 }),
  floor: () => surface('plaster', { color: '#d9cdb8', scale: 3, emissive: '#c89858', emissiveIntensity: 0.14 }),
  ceil: () => surface('plaster', { color: '#e8dcc4', scale: 3, emissive: '#ffbe6a', emissiveIntensity: 0.26 }),
  paving: () => surface('plaster', { color: '#aeb0ae', scale: 3.4, variation: 0.25, snow: 0.22, sparkle: 0.2 }),
  slab: () => surface('plaster', { color: '#8f918f', scale: 3 }),
};
const glowCache = new Map();
const glowM = (c, i = 1.6) => { const k = c + i; if (!glowCache.has(k)) glowCache.set(k, new THREE.MeshStandardMaterial({ color: '#222222', emissive: c, emissiveIntensity: i, roughness: 0.5 })); return glowCache.get(k); };
function signM(text, bg) {
  const k = text + bg;
  if (!glowCache.has(k)) {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#fff6e0'; g.font = '600 58px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 50, 480);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    glowCache.set(k, new THREE.MeshStandardMaterial({ color: '#111111', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.6 }));
  }
  return glowCache.get(k);
}

// ---------------------------------------------------------------- shared pieces
const shield = (T, F, u, y) => { const t = G.trim(); F.box(T, t, u - 0.2, u + 0.2, y, y + 0.34, 0, 0.16); T.poly(t, [F.at(u, y - 0.26, 0.16), F.at(u + 0.2, y, 0.16), F.at(u - 0.2, y, 0.16)]); };
// everything behind the 1931 walls that can be walked through, outlined; walls between its parts are left out below the eaves
const INNER = [[-101.09, 99.2], [-35.34, 99.2], [-35.34, 108.53], [-41.23, 108.53], [-41.23, 142.6], [-44.1, 142.6], [-44.1, 154.65], [-51.3, 154.65], [-51.3, 142.6], [-53, 142.6], [-53, 140.04], [-54.2, 140.04], [-54.2, 153.88], [-89.53, 153.88], [-89.53, 155.93], [-98.24, 155.93], [-98.24, 140.04], [-72, 140.04], [-72, 108.53], [-101.09, 108.53]], ROOFED = 9.3;
const WAYS = [{ x: -71.685, z: 153.88, nx: 0, nz: 1, w: 2.1, h: 3.7, arch: true }, { x: -47.715, z: 154.65, nx: 0, nz: 1, w: 2.5, h: 4.1, arch: true, out: 0.5 }, { x: -41.23, z: 138.6, nx: 1, nz: 0, w: 2.2, h: 3.5, arch: true }, { x: -72, z: 137.7, nx: -1, nz: 0, w: 2, h: 2.6, arch: false }, { x: -56.2, z: 153.88, nx: 0, nz: 1, w: 1.3, h: 2.5, arch: true, flat: true, red: true }];
// a plain wall with plinth, string course and a coped parapet
function wall(T, F, h, o = {}) {
  const s = G.stone(), t = G.trim(), base = o.base ?? 0;
  if (h > ROOFED) F.quad(T, s, 0, F.L, ROOFED, h);
  for (const [a, b] of outside(F, INNER)) {
    let u = a; for (const [p, q] of [...cutWall(T, F, s, a, b, base, Math.min(h, ROOFED)), [b, b]]) { if (p > u + 0.01) { F.box(T, t, u, p, base, base + 0.5, 0, 0.12); F.wedge(T, t, u, p, base + 0.5, base + 0.66, 0, 0.12); } u = q; }
    if (o.string) F.box(T, t, a, b, o.string, o.string + 0.16, 0, 0.09);
  }
  if (o.parapet !== false) { F.box(T, t, 0, F.L, h - 0.14, h, 0, 0.14); F.box(T, s, 0, F.L, h, h + 0.6, -0.4, 0.02, true); F.box(T, t, 0, F.L, h + 0.6, h + 0.74, -0.45, 0.1, true); }
}
// solid stone block with the four walls dressed; `base` digs a face down to the lower level
function range(B, T, [x0, z0, x1, z1], h, o = {}) {
  const f = { S: S(x0, x1, z1), N: N(x0, x1, z0), E: E(z0, z1, x1), W: W(z0, z1, x0) };
  for (const k of 'SNEW') wall(T, f[k], h, { string: o.string, base: (o.low || '').includes(k) ? LOW : 0, parapet: (o.parapet ?? 'SNEW').includes(k) });
  if (o.solid) B.block(x0, 0, z0, x1, h, z1, true, 'stone'); else B.block(x0, ROOFED, z0, x1, h, z1, true, 'stone');
  T.poly(G.lead(), [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]]);
  return f;
}
// canted limestone bay window on a corbel, battlemented above, as beside the porch and the tower
function oriel(T, F, u, y = 4.9) {
  const t = G.trim(), s = G.stone(), d = 0.85, r = 1.45, h = 2.7, P = [[-r, 0], [-0.75, d], [0.75, d], [r, 0]];
  const ring = (k, yy) => P.map(([a, w]) => F.at(u + a * k, yy, w * k));
  const R = [ring(0.12, y - 1.5), ring(0.55, y - 0.9), ring(0.8, y - 0.45), ring(1, y)];
  for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) T.poly(t, [R[i][k], R[i][k + 1], R[i + 1][k + 1], R[i + 1][k]]);
  for (let k = 0; k < 3; k++) {
    const a = R[3][k], b = R[3][k + 1], K = frame([a[0], a[2]], [b[0], b[2]]), n = k === 1 ? 2 : 1, p = K.L / n, g = lit();
    K.quad(T, t, 0, K.L, y, y + h);
    for (let i = 0; i < n; i++) for (const [a0, a1] of [[0.4, 1.35], [1.5, 2.35]]) K.quad(T, g, i * p + 0.11, (i + 1) * p - 0.11, y + a0, y + a1, 0.02);
    K.box(T, t, 0, K.L, y + 0.12, y + 0.28, 0, 0.1); K.box(T, t, 0, K.L, y + h - 0.1, y + h + 0.12, -0.1, 0.12, true);
    K.quad(T, s, 0, K.L, y + h, y + h + 1.7); K.box(T, t, 0, K.L, y + h + 1.7, y + h + 1.85, -0.3, 0.08, true);
    K.box(T, s, K.L * 0.2, K.L * 0.8, y + h + 1.85, y + h + 2.3, -0.25, 0.02, true);
    if (k === 1) shield(T, K, K.L / 2, y + h + 0.9);
  }
  T.poly(G.lead(), ring(1, y + h + 1.7));
}
// two storeys of square-headed windows
const bayWindow = (T, F, u, o = {}) => {
  if (!o.upper) mullioned(T, F, u, 1.4, 1.55, 2.3, 2, lit, { transom: 0.55, hood: true, cusp: true });
  if (!o.lower) mullioned(T, F, u, 5.7, 1.45, 2.1, 2, lit, { transom: 0.5, hood: true, cusp: true });
};

export function buildWestUnion(B, T) {
  seed = 77;
  const before = B.colliders.length;
  earthworks(B, T);
  T.wins = [];
  hollow(B, T, { name: 'Brodhead Center, West Union', kind: 'brodhead', pts: INNER, h: ROOFED, low: LOW, doors: WAYS, Y: [0.12, 4.9, 9.1], wins: T.wins, posts: [[-35.69, 99.55, 1.35], [-35.69, 108.18, 1.35], [-41.1, 144.9, 2.3]], halls: [[-101, 99.4, -36, 108.4, 'greathall', 0, 2], [-71.6, 109, -58.2, 136.5, 'venues', 0, 1, null, { every: true }], [-53.8, 109, -41.5, 122, 'pub', 0, 1, null, { every: true, kinds: ['pub', 'commons'] }], [-53.8, 122.5, -41.5, 135.6, 'commons', 0, 1, null, { every: true }], [-51, 142.8, -44.2, 154.4, 'towerhall', 0, 1, null, { every: true, kinds: ['towerhall', 'lounge'] }]] });
  stoneRanges(B, T);
  tower(B, T); T.wins = null;
  passage(B, T);
  glassHall(B, T);
  plazaFurniture(B, T);
  return B.colliders.length - before;
}

// ---------------------------------------------------------------- the 1931 ranges
function stoneRanges(B, T) {
  const t = G.trim(), s = G.stone(), EAVE = 9.4;
  // ------------------ Great Hall: a gabled end with a great window at either end, seven bays between
  const H = [-101.09, 99.2, -35.34, 108.53], he = 10.2, hall = range(B, T, H, he, { low: 'WS', parapet: 'NS' });
  const roof = gable(T, H, he + 0.2, { dir: 'x', pitch: 1.05, attic: false });
  for (const F of [hall.W, hall.E]) {
    const m = F.L / 2;
    traceried(T, F, m, 2.9, 5, 9.1, 5, () => pickGlass('diamond', () => 0.1, 1), { flat: 0.72, thick: 0.42 });
    F.box(T, t, 0, F.L, he, he + 0.25, 0, 0.14);
    for (let k = 0; k < 6; k++) F.box(T, t, m - 1.5 + k * 0.5, m - 1.2 + k * 0.5, 12.6, 12.9, 0, 0.08); // the carved motto
  }
  for (const z of [H[1] + 0.35, H[3] - 0.35]) { // octagonal limestone turrets either side of the east window
    const x = H[2] - 0.35; octagon(T, s, x, z, 1.35, 0, 8.6); octagon(T, t, x, z, 1.35, 8.6, 9, 1.05); octagon(T, t, x, z, 1.05, 9, 15.4);
    for (const y of [9, 12.6, 14.6]) octagon(T, t, x, z, 1.18, y, y + 0.2, 1.18, t);
    octagon(T, t, x, z, 1.2, 15.4, 15.9, 1.1, t); octagon(T, t, x, z, 0.8, 15.9, 16.7, 0.45, t);
    for (let k = 0; k < 8; k += 2) { const a = k * Math.PI / 4; T.box(G.iron(), x + Math.cos(a) * 0.98 - 0.08, 12.9, z + Math.sin(a) * 0.98 - 0.08, x + Math.cos(a) * 0.98 + 0.08, 14.3, z + Math.sin(a) * 0.98 + 0.08); }
    B.cyl(x, z, 1.35, 0, 15, true, 'stone');
  }
  for (const z of [H[1] + 0.5, H[3] - 0.5]) { const F = hall.W, u = z - H[1]; F.box(T, s, u - 0.5, u + 0.5, LOW, 7.4, 0, 0.9); F.wedge(T, t, u - 0.55, u + 0.55, 7.4, 8.8, 0, 0.95); T.poly(t, [F.at(u - 0.55, 7.2, 0.97), F.at(u + 0.55, 7.2, 0.97), F.at(u, 8.7, 0.97)]); const p = F.at(u, 0, 0.2); pinnacle(T, p[0], p[2], 0.34, he, 3); }
  for (let i = 0; i < 9; i++) { const u = 6 + i * 6.6; traceried(T, hall.N, u, 4, 2.6, 5, 3, lit, { flat: 0.7 }); mullioned(T, hall.N, u, 1.2, 1.8, 1.4, 3, warm); if (i) buttress(T, hall.N, u - 3.3, he); }
  // ------------------ the cloister along Abele Quad
  const C = [-53, 108.53, -41.23, 143.4], F = range(B, T, C, EAVE, { parapet: 'E', string: 4.95 }).E, u = (z) => C[3] - z;
  gable(T, C, EAVE + 0.25, { dir: 'z', pitch: 0.85, attic: false, ends: [false, false] });
  const step = 3.4, bays = Array.from({ length: 7 }, (_, i) => 135 - i * step);
  for (const z of bays) {
    traceried(T, F, u(z), 0.95, 2.5, 3.45, 3, lit, { flat: 0.72, thick: 0.2 });
    F.box(T, t, u(z) - 1.25, u(z) + 1.25, 0.72, 0.95, 0, 0.3);
    traceried(T, F, u(z), 5.75, 1.5, 2.5, 2, lit, { flat: 0.45, thick: 0.18 });
    F.box(T, t, u(z) - 1.1, u(z) + 1.1, 8.35, 8.48, 0, 0.2);
  }
  for (const z of [...bays.map((q) => q + step / 2), bays[6] - step / 2]) { // slim buttresses with gableted heads between the arches
    const a = u(z); F.box(T, s, a - 0.32, a + 0.32, 0, 3.3, 0, 0.7); F.wedge(T, t, a - 0.36, a + 0.36, 3.3, 4.6, 0, 0.74);
    T.poly(t, [F.at(a - 0.36, 3.1, 0.76), F.at(a + 0.36, 3.1, 0.76), F.at(a, 4.1, 0.76)]); shield(T, F, a, 8.75);
    const c = F.at(a, 0, 0.35); B.block(c[0] - 0.36, 0, c[2] - 0.32, c[0] + 0.36, 4, c[2] + 0.32, false, 'stone');
  }
  // the open archway at its tower end
  { const a = u(138.6); archBand(T, F, t, a, 0, 2.2, 3.5, 0.22, 0, 0.16); archBand(T, F, t, a, 0, 2.64, 3.76, 0.2, 0, 0.3); wallLantern(T, F, a - 1.85, 2.4); }
  // small lead-capped oriel tucked in beside the turret
  { const a = u(141.4), r = 0.8; const P = [[-r, 0], [-0.4, 0.6], [0.4, 0.6], [r, 0]].map(([p, w]) => F.at(a + p, 0, w));
    for (let k = 0; k < 3; k++) { const K = frame([P[k][0], P[k][2]], [P[k + 1][0], P[k + 1][2]]); K.quad(T, t, 0, K.L, 4.9, 7.9); K.quad(T, lit(), 0.12, K.L - 0.12, 5.5, 7.4, 0.02); K.box(T, t, 0, K.L, 7.7, 7.95, 0, 0.1); T.poly(G.copper(), [K.at(0, 7.95), K.at(K.L, 7.95), F.at(a, 9.3, 0.05)]); T.poly(t, [F.at(a, 3.8, 0.02), K.at(K.L, 4.9), K.at(0, 4.9)].reverse()); } }
  // low link to Page Auditorium
  const L = range(B, T, [-44, 91.4, -39.5, 99.3], 5.2, { parapet: 'EW', solid: true });
  for (const a of [2.2, 5.7]) for (const K of [L.E, L.W]) mullioned(T, K, a, 1.9, 2.1, 1.8, 3, warm, { cusp: true, hood: true });

  // ------------------ the south range, facing the residential quad
  const R = [-98.24, 140.04, -54.2, 153.88], sr = range(B, T, R, EAVE, { low: 'NW', parapet: 'SN' }), Q = sr.S, q = (x) => x - R[0];
  gable(T, [R[0], 143.6, R[2], R[3]], EAVE + 0.25, { dir: 'x', pitch: 1.0, attic: false, ends: [true, false] });
  Q.box(T, t, 0, Q.L, 8.35, 8.48, 0, 0.12);
  for (const x of [-81.6, -77.4, -66.3, -62.2]) bayWindow(T, Q, q(x));
  for (const x of [-87.3, -84.6, -59.6]) bayWindow(T, Q, q(x), { lower: true });
  oriel(T, Q, q(-86)); oriel(T, Q, q(-58.2));
  mullioned(T, Q, q(-71.7), 6.5, 1.5, 1.5, 2, lit, { hood: true, cusp: true });
  for (let x = -88; x < -55; x += 3.6) shield(T, Q, q(x), 8.8);
  for (const x of [-79.5, -64.2]) { Q.box(T, G.lead(), q(x) - 0.06, q(x) + 0.06, 0.2, 8.4, 0, 0.13); Q.box(T, G.lead(), q(x) - 0.2, q(x) + 0.2, 8.2, 8.7, 0, 0.26); }
  // red side door beside the tower, up a few steps
  { // the red side door: a pair of leaves under a leaded fanlight in a limestone frame
    const a = q(-56.2); for (const e of [-1, 1]) Q.box(T, t, a + e * 0.8 - 0.15, a + e * 0.8 + 0.15, 0, 3.7, 0, 0.12); Q.box(T, t, a - 0.95, a + 0.95, 2.5, 2.7, 0, 0.12); Q.quad(T, lit(), a - 0.65, a + 0.65, 2.7, 3.5, 0.04); Q.box(T, t, a - 0.95, a + 0.95, 3.5, 3.7, 0, 0.14); Q.box(T, G.iron(), a - 0.03, a + 0.03, 2.7, 3.5, 0.02, 0.06); }
  for (const x of [-88.6, -60.9]) chimney(T, x, 148.8, 12.2, 17.2, true);
  for (let i = 0; i < 4; i++) mullioned(T, sr.N, 6 + i * 6, 5.6, 1.5, 2, 2, lit);

  // the entrance porch: a limestone front with a deep moulded arch between pinnacled buttresses
  {
    const x0 = -73.61, x1 = -69.76, z0 = R[3], z1 = 157.06, K = S(x0, x1, z1), m = K.L / 2, h = 5.5;
    archWall(T, K, t, 0, K.L, h, [[m, 2.2, 3.9]]);
    for (let k = 0; k < 3; k++) archBand(T, K, t, m, 0, 2.2 + k * 0.34, 3.9 + k * 0.19, 0.17, k ? 0 : -0.5, 0.06 + k * 0.08);
    const A = [[1.1, 0], ...archPts(2.2, 3.9), [-1.1, 0]];
    for (let i = 0; i < A.length - 1; i++) T.poly(t, [K.at(m + A[i][0], A[i][1], 0), K.at(m + A[i + 1][0], A[i + 1][1], 0), K.at(m + A[i + 1][0], A[i + 1][1], z0 - z1), K.at(m + A[i][0], A[i][1], z0 - z1)]);
    archBand(T, Q, t, q(-71.685), 0, 2.1, 3.7, 0.14, 0, 0.12);
    for (const [Y, d] of [[W(z0, z1, x0), 1], [E(z0, z1, x1), 1]]) { Y.quad(T, s, 0, Y.L, 0, h); Y.box(T, t, 0, Y.L, h - 0.2, h, 0, 0.1 * d); }
    T.poly(G.lead(), [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]]);
    K.box(T, t, 0.5, K.L - 0.5, h, h + 0.9, -0.3, 0.02, true); K.box(T, t, m - 0.45, m + 0.45, h + 0.05, h + 1.1, -0.2, 0.14, true); for (const k of [-1.1, 1.1]) shield(T, shifted(K, 0.02), m + k, h + 0.45);
    for (const k of [0.1, K.L - 0.1]) { K.box(T, t, k - 0.35, k + 0.35, 0, h + 0.5, -0.35, 0.5, true); K.wedge(T, t, k - 0.35, k + 0.35, h + 0.5, h + 1.1, 0, 0.5); const c = K.at(k, 0, 0.05); pinnacle(T, c[0], c[2], 0.28, h + 0.5, 2); wallLantern(T, K, k, 2.6, 0.5); }
    B.block(x0, 0, z0, -72.79, h, z1 + 0.4, true, 'stone'); B.block(-70.59, 0, z0, x1, h, z1 + 0.4, true, 'stone'); B.block(x0, 3.8, z0, x1, h, z1, true, 'stone');
    T.poly(G.flag(), [[-76, 0.05, 160.2], [-67.4, 0.05, 160.2], [-67.4, 0.05, z0], [-76, 0.05, z0]]);
    T.box(G.lantern(), -71.82, 3, 155.4, -71.55, 3.4, 155.66);
  }
  // the gabled bay towards the passage: two storeys of glass in a gridded limestone frame
  {
    const V = [-98.24, 146, -89.53, 155.93], g = range(B, T, V, EAVE, { parapet: '' }), K = g.S, m = K.L / 2;
    gable(T, V, EAVE, { dir: 'z', pitch: 1.2, attic: false, ends: [false, true] });
    K.box(T, t, m - 2.05, m + 2.05, 0.7, 8.9, 0, 0.55); K.box(T, t, m - 2.15, m + 2.15, 8.9, 9.1, 0, 0.7); for (let k = 0; k < 4; k++) K.box(T, t, m - 1.85 + k * 1.05, m - 1.25 + k * 1.05, 9.1, 9.5, 0.2, 0.6, true);
    const J = shifted(K, 0.55);
    mullioned(T, J, m, 1.3, 3.3, 2.9, 4, lit, { transom: 0.5, cusp: true }); mullioned(T, J, m, 5.6, 3.3, 2.7, 4, lit, { transom: 0.5, cusp: true });
    for (let k = 0; k < 4; k++) J.box(T, t, m - 1.55 + k * 0.83, m - 0.95 + k * 0.83, 4.55, 5.25, 0, 0.07);
    mullioned(T, K, m, 10.1, 1.3, 1.6, 2, lit, { hood: true, cusp: true });
    for (const a of [0.45, K.L - 0.45]) { buttress(T, K, a, 9, { w: 0.9, d: 1.1 }); const c = K.at(a, 0, 0.3); pinnacle(T, c[0], c[2], 0.36, 9, 3.6); B.block(c[0] - 0.45, 0, V[3], c[0] + 0.45, 8, V[3] + 1.1, false, 'stone'); }
    B.block(V[0] + m - 2.05, 0, V[3], V[0] + m + 2.05, 9, V[3] + 0.6, false, 'stone');
    mullioned(T, g.W, 8.4, 5.6, 0.9, 1.9, 1, lit); mullioned(T, g.E, 1, 5.6, 0.9, 1.9, 1, lit);
  }
  // the lower bay that the passage runs into
  {
    const V = [-103.46, 144.86, -98.2, 152.84], g = range(B, T, V, 7.9, { parapet: '', solid: true });
    gable(T, V, 7.9, { dir: 'x', pitch: 1.1, attic: false, ends: [true, false] });
    mullioned(T, g.S, 2.6, 2.6, 2.1, 3.3, 3, lit, { transom: 0.5, hood: true, cusp: true }); mullioned(T, g.N, 1.9, 2.6, 1.6, 2.8, 2, lit, { transom: 0.5, hood: true });
  }
}

// ---------------------------------------------------------------- the tower on the quad corner
function tower(B, T) {
  const X0 = -54.2, X1 = -41.23, Z0 = 142.6, Z1 = 154.65, H = 21.8, P = 24.4, s = G.stone(), t = G.trim(), c = 3.3;
  B.block(X0 - 0.4, 0, Z0, -51.3, P, Z1 + 0.4, true, 'stone'); B.block(-44.1, 0, Z0, X1 + 0.4, P, Z1 + 0.4, true, 'stone'); B.block(-51.3, ROOFED, Z0, -44.1, P, Z1 + 0.4, true, 'stone');
  const faces = [S(X0, X1, Z1), E(Z0, Z1, X1), N(X0, X1, Z0), W(Z0, Z1, X0)];
  faces.forEach((F, i) => {
    const L = F.L, m = L / 2, front = i < 2;
    if (i % 2) { F.quad(T, s, 0, L, 0, H); F.box(T, t, 0, L, 0, 0.6, 0, 0.5); F.box(T, t, 0, L, 5.1, 5.28, 0, 0.42); }
    else { // open to the cloister behind, and at the great doors
      const g = i ? [X1 + 44.1, X1 + 51.3, ROOFED] : [m - 1.25, m + 1.25, 4.1]; F.quad(T, s, 0, g[0], 0, H); F.quad(T, s, g[1], L, 0, H); F.quad(T, s, g[0], g[1], i ? ROOFED : 5.6, H);
      for (const [a, b] of [[0, g[0]], [g[1], L]]) { F.box(T, t, a, b, 0, 0.6, 0, 0.5); F.box(T, t, a, b, 5.1, 5.28, 0, 0.42); }
    }
    // corner piers rising above the parapet, ribbed with limestone near the top
    for (const u of [c / 2 - 0.4, L - c / 2 + 0.4]) {
      if (i === 1 && u > m) continue;            // the stair turret stands here
      F.box(T, s, u - c / 2, u + c / 2, 0, P, -c, 0.4, true); F.box(T, t, u - c / 2 - 0.06, u + c / 2 + 0.06, P, P + 0.2, -c, 0.5, true);
      const K = shifted(F, 0.4), r = u + (u < m ? 0.35 : -0.35);
      for (const d of [-0.72, 0, 0.72]) K.box(T, t, r + d - 0.1, r + d + 0.1, 13.4, P, 0, 0.16);
      archBand(T, K, t, r - 0.36, 17.6, 0.5, 1, 0.1, 0, 0.12); archBand(T, K, t, r + 0.36, 17.6, 0.5, 1, 0.1, 0, 0.12); K.box(T, t, r - 0.85, r + 0.85, 13.1, 13.4, 0, 0.24); shield(T, K, r, 12.6);
      for (const y of [1.5, 6.3, 9.9]) if (front || y > 9) traceried(T, K, u, y, 0.75, y < 2 ? 2.3 : 1.7, 1, lit, { thick: 0.16, flat: 0.5 });
    }
    // pierced limestone parapet between them
    F.box(T, t, c - 0.4, L - c + 0.4, H, H + 0.2, -0.3, 0.2, true); F.box(T, t, c - 0.4, L - c + 0.4, H + 1.35, H + 1.55, -0.3, 0.16, true);
    for (let u = c - 0.2; u < L - c + 0.3; u += 0.62) F.box(T, t, u - 0.07, u + 0.07, H + 0.2, H + 1.35, -0.22, 0.08, true);
    if (!front) { mullioned(T, F, m, 15.4, 2.2, 2.4, 3, lit, { hood: true, cusp: true }); return; }
    // one tall limestone bay of three stacked windows under a moulded arch
    const y0 = i ? 5.4 : 5.9; F.quad(T, t, m - 1.45, m + 1.45, y0, 14.6, 0.05); archFill(T, F, t, m, 14.4, 2.9, 3.2, 0.05, 0.8);
    archBand(T, F, t, m, 14.4, 2.9, 3.2, 0.22, 0, 0.28, 0.8); archBand(T, F, t, m, 14.4, 3.34, 3.45, 0.16, 0, 0.4, 0.8);
    for (const e of [-1, 1]) F.box(T, t, m + e * 1.56 - 0.11, m + e * 1.56 + 0.11, y0, 14.4, 0, 0.28);
    const J = shifted(F, 0.05);
    mullioned(T, J, m, y0 + 0.5, 2, 2.4, 3, lit, { cusp: true, transom: 0.5 }); mullioned(T, J, m, 10.5, 2, 2.4, 3, lit, { cusp: true, transom: 0.5 });
    traceried(T, F, m, 14.5, 2, 2.7, 3, lit, { w: 0.06, flat: 0.75, thick: 0.1 });
    for (const y of [9.35, 13.35]) for (const d of [-0.66, 0, 0.66]) { J.box(T, t, m + d - 0.24, m + d + 0.24, y, y + 0.62, 0, 0.1); }
    if (i === 0) { // the great red doors
      const K = shifted(F, 0.5); archWall(T, K, t, m - 2.1, m + 2.1, 5.7, [[m, 2.5, 4.1]]); F.box(T, t, m - 2.1, m + 2.1, 5.6, 5.7, 0, 0.5); archBand(T, K, t, m, 0, 2.5, 4.1, 0.08, -0.55, 0.02);
      for (let k = 0; k < 3; k++) archBand(T, K, t, m, 0, 2.5 + k * 0.3, 4.1 + k * 0.17, 0.15, 0, 0.1 + k * 0.1);
      K.box(T, t, m - 2.1, m + 2.1, 5.7, 5.9, -0.3, 0.12, true); for (let k = 0; k < 7; k++) K.box(T, t, m - 1.75 + k * 0.55, m - 1.45 + k * 0.55, 5.9, 6.4, -0.2, 0.04, true);
      for (const e of [-1, 1]) { K.box(T, s, m + e * 2.3 - 0.35, m + e * 2.3 + 0.35, 0, 4.2, -0.2, 0.7); K.wedge(T, t, m + e * 2.3 - 0.4, m + e * 2.3 + 0.4, 4.2, 5.2, 0, 0.75); T.poly(t, [K.at(m + e * 2.3 - 0.4, 4, 0.77), K.at(m + e * 2.3 + 0.4, 4, 0.77), K.at(m + e * 2.3, 5.2, 0.77)]); const p = K.at(m + e * 2.2, 0, 0); pinnacle(T, p[0], p[2], 0.34, 5.2, 3.4); }
      for (const e of [-1, 1]) B.block(X0 + m + Math.min(e * 1.25, e * 2.7), 0, Z1, X0 + m + Math.max(e * 1.25, e * 2.7), 5, Z1 + 0.6, false, 'stone');
    }
  });
  T.poly(G.lead(), [[X0, H + 0.1, Z1], [X1, H + 0.1, Z1], [X1, H + 0.1, Z0], [X0, H + 0.1, Z0]]);
  // octagonal stair turret on the north-east corner, ending in a limestone lantern
  const x = -41.1, z = 144.9, r = 2.3;
  octagon(T, s, x, z, r, 0, 18); octagon(T, t, x, z, r, 18, 19, 1.7); octagon(T, s, x, z, 1.55, 19, 28.4); B.cyl(x, z, r, 0, 28, true, 'stone');
  for (const y of [0.3, 5.1, 11.4, 17.8]) octagon(T, t, x, z, r + 0.12, y, y + 0.2, r + 0.12, t);
  for (const y of [19, 23.6, 27.4]) octagon(T, t, x, z, 1.8, y, y + 0.22, 1.8, t);
  for (let k = 0; k < 8; k++) { // ribs on the angles, louvred slots between
    const a = (k + 0.5) * Math.PI / 4, b = k * Math.PI / 4; T.box(t, x + Math.cos(a) * 1.6 - 0.16, 18.6, z + Math.sin(a) * 1.6 - 0.16, x + Math.cos(a) * 1.6 + 0.16, 28.6, z + Math.sin(a) * 1.6 + 0.16);
    for (const y of [20, 24.4]) T.box(G.iron(), x + Math.cos(b) * 1.42 - 0.12, y, z + Math.sin(b) * 1.42 - 0.12, x + Math.cos(b) * 1.42 + 0.12, y + 2.6, z + Math.sin(b) * 1.42 + 0.12);
    const o = [Math.cos(b) * r * 0.924, Math.sin(b) * r * 0.924]; if (k === 0 || k === 2 || k === 6) for (const y of [2, 7.2, 13]) T.box(lit(), x + o[0] - 0.2, y, z + o[1] - 0.2, x + o[0] + (k ? 0.2 : 0.05), y + 1.5, z + o[1] + (k === 2 ? 0.05 : 0.2));
  }
  octagon(T, t, x, z, 1.85, 28.4, 29.4, 1.7, t); octagon(T, t, x, z, 1.4, 29.4, 30.2, 0.9, t);
}

// ---------------------------------------------------------------- three arches between Crowell and West Union
function passage(B, T) {
  const x0 = -115.4, x1 = -103.4, z0 = 146.2, z1 = 152.2, H = 9, w = 2.9, h = 4.3, p = 3.9, s = G.stone(), t = G.trim(), xs = [-1, 0, 1].map((k) => (x0 + x1) / 2 + k * p);
  const A = archPts(w, h, 7), Q = [[w / 2, 0], ...A, [-w / 2, 0]];
  let x = x0;
  for (const c of xs) {
    B.block(x, 0, z0, c - w / 2, H, z1, true, 'stone'); x = c + w / 2;
    for (let i = 0; i < Q.length - 1; i++) T.poly(i === 0 || i === Q.length - 2 ? s : t, [[c + Q[i][0], Q[i][1], z1], [c + Q[i + 1][0], Q[i + 1][1], z1], [c + Q[i + 1][0], Q[i + 1][1], z0], [c + Q[i][0], Q[i][1], z0]]);
    T.box(G.lantern(), c - 0.14, 3.2, 149, c + 0.14, 3.6, 149.28);
    B._lights = [...(B._lights || []), [c, 3, 149.2]];
  }
  B.block(x, 0, z0, x1, H, z1, true, 'stone'); B.block(x0, h, z0, x1, H, z1, true, 'stone');
  T.poly(G.flag(), [[x0, 0.045, z1 + 0.6], [x1, 0.045, z1 + 0.6], [x1, 0.045, z0 - 3], [x0, 0.045, z0 - 3]]);
  for (const F of [S(x0, x1, z1), N(x0, x1, z0)]) {
    const us = xs.map((c) => (F.rx > 0 ? c - x0 : x1 - c)).sort((a, b) => a - b);
    archWall(T, F, s, 0, F.L, H, us.map((u) => [u, w, h]));
    for (const u of us) {
      archBand(T, F, t, u, 0, w, h, 0.18, -0.4, 0.08); archBand(T, F, t, u, 0, w + 0.36, h + 0.2, 0.16, 0, 0.18); archBand(T, F, t, u, 0, w + 0.68, h + 0.38, 0.1, 0, 0.26, 0.86, false);
      mullioned(T, F, u, 5.9, 1.35, 1.65, 2, lit, { hood: true, cusp: true });
    }
    F.box(T, t, 0, F.L, 5.15, 5.3, 0, 0.09);
    for (const u of [(us[0] + us[1]) / 2, (us[1] + us[2]) / 2]) { F.box(T, s, u - 0.36, u + 0.36, 0, 4.9, 0, 0.6); F.wedge(T, t, u - 0.4, u + 0.4, 4.9, 5.7, 0, 0.64); F.box(T, t, u - 0.4, u + 0.4, 2.6, 2.75, 0, 0.66); const c = F.at(u, 0, 0.3); B.block(c[0] - 0.36, 0, c[2] - 0.3, c[0] + 0.36, 5, c[2] + 0.3, false, 'stone'); }
    for (let i = 0; i < 6; i++) F.box(T, t, 0.8 + i * 2.1, 1.1 + i * 2.1, H - 0.5, H - 0.15, 0, 0.18);
    crenels(T, F, 0, F.L, H, { h: 0.7 });
  }
  T.poly(G.lead(), [[x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0]]);
}

// ---------------------------------------------------------------- plaza deck, retaining walls, bridges, stairs
const BRIDGES = [[110.5, 113.9], [135.9, 139.5]];
// glass balustrade on steel posts along an axis-aligned line
function rail(B, T, ax, az, bx, bz, y = 0) {
  const F = frame([ax, az], [bx, bz]), n = Math.max(1, Math.round(F.L / 1.6)), m = M.rail();
  for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.03, Math.max(0.03, i * F.L / n)); F.box(T, m, u - 0.025, u + 0.025, y, y + 1.08, -0.05, 0.02, true); }
  F.box(T, m, 0, F.L, y + 1.08, y + 1.14, -0.06, 0.03, true); F.quad(T, M.glass(), 0.05, F.L - 0.05, y + 0.12, y + 1.02);
  B.block(Math.min(ax, bx) - 0.06, y, Math.min(az, bz) - 0.06, Math.max(ax, bx) + 0.06, y + 1.14, Math.max(az, bz) + 0.06, false, 'metal');
}
// Duke stone retaining wall seen from below, with a coped parapet along the top
function retain(B, T, ax, az, bx, bz, parapet = true) {
  const F = frame([ax, az], [bx, bz]), s = G.stone(), t = G.trim();
  F.quad(T, s, 0, F.L, LOW, 0.03);
  if (!parapet) { F.box(T, t, 0, F.L, -0.22, 0.03, 0, 0.08); return; }
  F.box(T, s, 0, F.L, 0, 0.85, -0.4, 0, true); F.box(T, t, 0, F.L, 0.85, 0.98, -0.48, 0.08, true);
  const p = F.at(0, 0, -0.4), q = F.at(F.L, 0, 0); B.block(Math.min(p[0], q[0]), 0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), 0.98, Math.max(p[2], q[2]), false, 'stone');
}
function deck(B, T, x0, z0, x1, z1, th, m = M.paving()) {
  T.box(m, x0, 0.02 - th, z0, x1, 0.02, z1); T.poly(M.slab(), [[x0, 0.02 - th, z0], [x1, 0.02 - th, z0], [x1, 0.02 - th, z1], [x0, 0.02 - th, z1]]);
  B.block(x0, 0.02 - th, z0, x1, 0.02, z1, true, 'stone'); B.colliders[B.colliders.length - 1].step = true; // a floor for the bears too
}
// a flight going down from z to z + 9.36 with a warm light under every nosing
function flight(B, T, x0, x1, z) {
  const n = 26, run = 0.36, t = G.trim(), w = x1 - x0;
  for (let i = 1; i < n; i++) {
    const top = LOW * i / n, a = z + (i - 1) * run;
    B.box((x0 + x1) / 2, LOW, a + run / 2, w, top - LOW, run, t, { occlude: false, surf: 'stone' }); B.colliders[B.colliders.length - 1].step = true;
    S(x0 + 0.1, x1 - 0.1, a).quad(T, glowM('#ffb45a', 1.1), 0, w - 0.2, top + 0.07, top + 0.13, 0.012);
  }
}
function earthworks(B, T) {
  const [x0, z0, x1, z1] = PLAZA, [ra, rb] = ROAD.z, stone = M.paving(), flag = G.flag();
  const flat = (m, a, b, c, d, y) => T.poly(m, [[a, y, d], [c, y, d], [c, y, b], [a, y, b]]);
  // the deck: solid ground at either end, a bridge over Union Drive in between
  flat(stone, x0, z0, x1, ra, 0.02); flat(stone, x0, rb, x1, z1, 0.02); deck(B, T, x0, ra, x1, rb, 0.75);
  for (const [a, b] of BRIDGES) deck(B, T, x1, a, -94.0, b, 0.42);
  // glass lenses set in the paving, lighting the space below
  for (let z = 60.5; z < z1 - 0.6; z += 2.1) for (let x = x0 + 1.9, k = 0; x < x1 - 0.8; x += 1.75, k++) octagon(T, glowM('#a8d4de', 0.28), x + (Math.round(z) % 2) * 0.5, z, 0.15, 0.021, 0.026, 0.15, glowM('#a8d4de', 0.28));
  // retaining walls: Union Drive, the patio garden, the strip at the foot of the glass
  const [gx0, , gx1, gz1] = GARDEN;
  retain(B, T, ROAD.ramp[0], ra, x0, ra); retain(B, T, x1, ra, ROAD.end, ra);
  retain(B, T, x0, ra, x1, ra, false); retain(B, T, x1, rb, x0, rb, false);
  retain(B, T, gx0, rb, ROAD.ramp[0], rb); retain(B, T, ROAD.end, rb, x1, rb);
  retain(B, T, ROAD.end, ra, ROAD.end, rb); retain(B, T, gx0, gz1, gx0, rb); retain(B, T, gx1, gz1, gx0, gz1);
  retain(B, T, gx1, rb, gx1, gz1, false); { const F = frame([x1, z1], [x1, MOAT[1]]); F.quad(T, G.stone(), 0, F.L, LOW, 0.02); F.box(T, G.trim(), 0, F.L, -0.22, 0.02, 0, 0.08); }
  retain(B, T, x1, MOAT[1], MOAT[2], MOAT[1], false); retain(B, T, -99.6, z1, x1, z1);
  { const F = W(ra, rb, ROAD.end); for (const u of [3.4, 7.6, 11.8]) { F.quad(T, M.rail(), u - 1.6, u + 1.6, LOW + 0.9, LOW + 3.7, 0.04); for (let y = 0; y < 5; y++) F.box(T, M.steel(), u - 1.6, u + 1.6, LOW + 1 + y * 0.55, LOW + 1.04 + y * 0.55, 0.04, 0.07); F.box(T, glowM('#ffcf8a', 1.4), u - 0.4, u + 0.4, LOW + 3.95, LOW + 4.05, 0.05, 0.25); } }
  for (const x of [-114, -107.8]) { octagon(T, M.slab(), x, (ra + rb) / 2, 0.45, LOW, -0.7); B.cyl(x, (ra + rb) / 2, 0.45, LOW, -0.75, true, 'stone'); }
  // paving below, and the forecourt between the passage and the quad
  flat(flag, gx0, rb, gx1, gz1, LOW + 0.02); flat(flag, MOAT[0], MOAT[1], -94.1, z1, LOW + 0.02);
  flat(flag, -117.3, 151.6, -97.6, 166.6, 0.045);
  // balustrades round the deck, with gaps for the stairs and the bridges
  rail(B, T, x0 + 0.1, ra, x0 + 0.1, 97.1); rail(B, T, x0 + 0.1, 99.4, x0 + 0.1, z1); rail(B, T, x1 - 0.1, ra, x1 - 0.1, rb);
  let z = MOAT[1]; for (const [a, b] of BRIDGES) { rail(B, T, x1 - 0.1, z, x1 - 0.1, a); rail(B, T, x1, a + 0.08, -94.3, a + 0.08); rail(B, T, x1, b - 0.08, -94.3, b - 0.08); z = b; }
  rail(B, T, x1 - 0.1, z, x1 - 0.1, z1);
  // stairs: from the deck down to the garden, and from the lane north of the hall down to the glass
  { const a = -120.9, L = [a, 97, x0, 99.4]; deck(B, T, ...L, 0.4); flight(B, T, a, x0, L[3]); rail(B, T, a + 0.06, L[1], a + 0.06, L[3]); rail(B, T, a, L[1] + 0.06, x0, L[1] + 0.06); }
  flight(B, T, x1, x1 + 2.3, MOAT[1]); rail(B, T, x1 + 2.4, MOAT[1] - 0.06, MOAT[2], MOAT[1] - 0.06);
  for (const [x, za] of [[-120.95, 99.4], [x1 + 2.36, MOAT[1]]]) { // sloping handrail, solid in steps
    const m = M.rail(), l = 9.36, F = W(za, za + l, x);
    for (const d of [0, 0.5]) for (const K of [F, E(za, za + l, x + 0.05)]) { const y = (u) => (K === F ? LOW * u / l : LOW * (1 - u / l)) + 0.98 - d; T.poly(m, [K.at(0, y(0)), K.at(l, y(l)), K.at(l, y(l) + 0.07), K.at(0, y(0) + 0.07)]); }
    for (let i = 0; i < 6; i++) { const u = (i + 0.5) * l / 6; F.box(T, m, u - 0.025, u + 0.025, LOW * u / l - 0.1, LOW * u / l + 1, -0.05, 0, true); B.block(x - 0.05, LOW, za + i * l / 6, x + 0.05, LOW * i / 6 + 0.98, za + (i + 1) * l / 6, false, 'metal'); }
  }
}

// ---------------------------------------------------------------- the glass hall
function glassHall(B, T) {
  const [X0, Z0, X1, Z1] = HALL, LX = LINK[0], za = LINK[1], zb = LINK[3], st = M.steel(), gl = M.glass(), TOP = 9.4, ROOF = 13.4, wood = M.timber(), floor = M.floor(), ceil = M.ceil();
  // core behind it, with the dark louvred plant room on the roof
  range(B, T, [X1, za, -53, zb], 10.6, { parapet: 'NSEW' });
  for (let y = 11; y < 15; y += 0.42) T.box(st, X1 - 0.2, y, za + 4, -57, y + 0.26, zb - 6); T.box(st, X1, 10.6, za + 4.2, -57.2, 14.9, zb - 6.2);
  // floors. The plaza floor comes first so the bears' map takes it as the ground here
  const slab = (a, b, c, d, y, th, m, col = true) => { T.box(m, a, y - th, b, c, y, d); T.poly(ceil, [[a, y - th, b], [c, y - th, b], [c, y - th, d], [a, y - th, d]]); if (col) B.block(a, y - th, b, c, y, d, true, 'tile'); };
  slab(X0 + 0.3, Z0 + 0.25, LX, Z1 - 0.25, 0.02, 0.42, floor); B.colliders.at(-1).step = true;
  slab(LX, za, X1, zb, 0.02, 0.42, floor); B.colliders.at(-1).step = true;
  T.poly(floor, [[X0, LOW + 0.03, Z1], [LX, LOW + 0.03, Z1], [LX, LOW + 0.03, Z0], [X0, LOW + 0.03, Z0]]); T.poly(floor, [[LX, LOW + 0.03, zb], [X1, LOW + 0.03, zb], [X1, LOW + 0.03, za], [LX, LOW + 0.03, za]]);
  const M0 = -95.4; slab(M0, Z0 + 0.3, X1, Z1 - 0.3, 4.9, 0.35, floor); // the balcony floor, held back from the glass
  { const F = W(Z0 + 0.3, Z1 - 0.3, M0); F.quad(T, gl, 0, F.L, 4.95, 5.9, 0.02); F.box(T, M.rail(), 0, F.L, 5.9, 5.96, -0.03, 0.04, true); F.box(T, st, 0, F.L, 4.5, 4.92, 0, 0.05); }
  slab(X0, Z0, X1, Z1, TOP, 0.45, M.paving()); T.box(st, X0 - 0.06, TOP - 0.5, Z0 - 0.06, X1, TOP - 0.02, Z1 + 0.06);
  for (const [a, b] of [[za, Z0], [Z1, zb]]) { slab(LX, a, X1, b, 8.5, 0.35, G.lead()); T.box(st, LX - 0.05, 8.1, a, LX + 0.2, 8.6, b); }
  // back wall of timber slats, standing on the stone plinth of the building behind (0.66 high)
  { const F = W(za, zb, X1 - 0.02); for (const [y0, y1] of [[LOW, -0.4], [0.64, 4.5], [4.9, 8.9]]) { const g = 137.7 - za, low = y0 === 0.64; if (low) { F.quad(T, wood, 0, g - 1, y0, y1); F.quad(T, wood, g + 1, F.L, y0, y1); F.quad(T, wood, g - 1, g + 1, 2.6, y1); } else F.quad(T, wood, 0, F.L, y0, y1); for (let u = 0.2; u < F.L; u += 0.45) if (!low || Math.abs(u - g) > 1.06) F.box(T, wood, u - 0.05, u + 0.05, y0, y1, 0, 0.1); } }
  // curtain wall: close horizontal glazing bars, few uprights
  const curtain = (F, y0, y1, bar = 0.92, post = 3.2, gap = null) => {
    const spans = gap ? [[0, gap[0]], [gap[1], F.L]] : [[0, F.L]];
    if (gap) { spans.forEach(([a, b]) => F.quad(T, gl, a, b, y0, y1)); F.quad(T, gl, gap[0], gap[1], gap[2], y1); F.quad(T, gl, gap[0], gap[1], y0, -0.4); } else F.quad(T, gl, 0, F.L, y0, y1);
    for (let y = y0; y <= y1 + 0.01; y += bar) for (const [a, b] of (y > -0.35 && gap && y < gap[2] ? spans : [[0, F.L]])) F.box(T, st, a, b, y - 0.035, y + 0.035, -0.06, 0.07, true);
    const n = Math.max(1, Math.round(F.L / post)); for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.05, Math.max(0.05, i * F.L / n)); if (!gap || u <= gap[0] || u >= gap[1]) F.box(T, st, u - 0.045, u + 0.045, y0, y1, -0.16, 0.05, true); }
  };
  const solid = (a, y0, b, c, y1, d) => B.block(a, y0, b, c, y1, d, false, 'metal');
  curtain(W(Z0, Z1, X0), LOW, TOP - 0.5); solid(X0 - 0.1, LOW, Z0, X0 + 0.15, TOP, Z1);
  curtain(S(X0, X1, Z1), LOW, TOP - 0.5); curtain(N(X0, X1, Z0), LOW, TOP - 0.5);
  for (const z of [Z0, Z1]) { solid(X0, LOW, z - 0.12, LX, TOP, z + 0.12); solid(LX, LOW, z - 0.12, X1, -0.42, z + 0.12); solid(LX, 2.9, z - 0.12, X1, TOP, z + 0.12); }
  // either side of the hall a lower glass link holds the doors at the end of each bridge
  for (const [a, b, d0, d1] of [[za, Z0, 111.1, 113.3], [Z1, zb, 136.6, 138.8]]) {
    curtain(W(a, b, LX), LOW, 8.1, 0.92, 3, [d0 - a, d1 - a, 2.9]);
    solid(LX - 0.1, LOW, a, LX + 0.1, -0.42, b); solid(LX - 0.1, 0, a, LX + 0.1, 8.1, d0); solid(LX - 0.1, 0, d1, LX + 0.1, 8.1, b); solid(LX - 0.1, 2.9, d0, LX + 0.1, 8.1, d1);
    const F = W(d0, d1, LX), w = M.rail(); // pale metal portal, its doors standing open
    for (const u of [0, F.L]) F.box(T, w, u - 0.09, u + 0.09, 0, 3, -0.2, 0.9, true); F.box(T, w, -0.09, F.L + 0.09, 2.9, 3.08, -0.2, 0.95, true);
    for (const q of [d0, d1]) { const K = N(LX + 0.1, LX + 1.1, q + (q === d0 ? 0.08 : -0.08)); K.quad(T, gl, 0, 1, 0.1, 2.75); K.box(T, w, 0, 1, 0.02, 0.12, -0.03, 0.03, true); K.box(T, w, 0, 1, 2.72, 2.82, -0.03, 0.03, true); K.box(T, w, 0, 0.06, 0.1, 2.75, -0.03, 0.03, true); solid(LX + 0.1, 0, q - 0.05, LX + 1.1, 2.8, q + 0.05); }
  }
  // timber fins shading the south and north sides, a pair of dark uprights breaking the rhythm
  for (const [F, y0] of [[S(X0, X1, Z1), 0.1], [N(X0, X1, Z0), 0.1]]) {
    const at = (k) => (F.rx > 0 ? k : F.L - k);
    for (let k = 0; k < 24; k++) { const u = at(0.35 + k * 1.05 + (k > 3 ? 0.7 : 0)); if (u < 0 || u > F.L) continue; F.box(T, M.fin(), u - 0.05, u + 0.05, 0.35 + k * 1.05 + (k > 3 ? 0.7 : 0) > LX - X0 - 0.3 ? 8.7 : y0, ROOF + 0.35, 0.16, 0.72, true); }
    const u = at(4.4); F.box(T, st, u - 0.18, u + 0.18, LOW, ROOF + 0.2, 0.1, 0.55, true);
  }
  // roof terrace: glass balustrade, set-back glass room, louvred canopy
  for (const F of [W(Z0, Z1, X0 + 0.1), S(X0, -92, Z1 - 0.1), N(X0, -92, Z0 + 0.1)]) { F.quad(T, gl, 0, F.L, TOP, TOP + 1.1); F.box(T, M.rail(), 0, F.L, TOP + 1.1, TOP + 1.16, -0.03, 0.03, true); }
  const RX = -95.2; T.box(floor, RX, TOP, Z0 + 0.5, X1, TOP + 0.05, Z1 - 0.5);
  curtain(W(Z0 + 0.5, Z1 - 0.5, RX), TOP, ROOF - 0.2, 1.8, 2.6); curtain(S(RX, X1, Z1 - 0.5), TOP, ROOF - 0.2, 1.8, 2.6); curtain(N(RX, X1, Z0 + 0.5), TOP, ROOF - 0.2, 1.8, 2.6);
  { const F = W(Z0 + 0.6, Z1 - 0.6, -86); F.quad(T, wood, 0, F.L, TOP, ROOF - 0.2); }
  T.poly(ceil, [[RX, ROOF - 0.22, Z0 + 0.5], [X1, ROOF - 0.22, Z0 + 0.5], [X1, ROOF - 0.22, Z1 - 0.5], [RX, ROOF - 0.22, Z1 - 0.5]]);
  T.box(st, RX - 0.8, ROOF - 0.2, Z0 - 0.2, X1, ROOF + 0.15, Z1 + 0.2); T.box(G.lead(), RX - 0.6, ROOF + 0.15, Z0, X1, ROOF + 0.3, Z1);
  for (let x = X0 - 1.9; x < RX - 0.9; x += 0.42) { const y = ROOF + 0.1 + (RX - x) * 0.09; T.box(M.rail(), x, y, Z0 - 0.3, x + 0.16, y + 0.05, Z1 + 0.3); }
  for (let z = Z0; z <= Z1 + 0.1; z += (Z1 - Z0) / 7) { const y0 = ROOF + 0.02, y1 = ROOF + 0.72, a = RX - 0.8, b = X0 - 2; for (const K of [S(b, a, z + 0.05), N(b, a, z - 0.05)]) { const h = (u) => (K.rx > 0 ? y1 + (y0 - y1) * u / K.L : y0 + (y1 - y0) * u / K.L); T.poly(st, [K.at(0, h(0) - 0.12), K.at(K.L, h(K.L) - 0.12), K.at(K.L, h(K.L) + 0.08), K.at(0, h(0) + 0.08)]); } }
  // columns
  for (const z of [Z0 + 3.4, Z1 - 3.4]) for (const x of [-96.4, -88.4, -80.4]) { octagon(T, M.slab(), x, z, 0.24, LOW, TOP - 0.45); B.cyl(x, z, 0.26, LOW, TOP - 0.4, false, 'metal'); }

  // ------------------ inside: food counters under lit signs, long tables, rows of pendants
  const V = [['Ginger + Soy', '#7a2a1c'], ['Tandoor', '#8a4a12'], ['The Farmstead', '#2f5a34'], ['Il Forno', '#8c1f28'], ['The Skillet', '#24406e'], ['Sprout', '#4a6e24']];
  for (const y of [0, 4.9, LOW]) V.forEach(([name, bg], i) => {
    const z0 = Z0 + 0.4 + i * 3.08, z1 = z0 + 2.7, F = W(z0, z1, X1 - 0.12); if (y > 4 && i % 2) return;
    F.quad(T, glowM('#ffd9a0', 0.8), 0.15, F.L - 0.15, y + 1.2, y + 2.3, 0.02); F.box(T, st, 0, F.L, y + 2.4, y + 3.25, 0, 0.7); F.quad(T, signM(name, bg), 0.12, F.L - 0.12, y + 2.5, y + 3.15, 0.72);
    F.box(T, wood, 0, F.L, y, y + 1.0, 1.5, 2.3, true); F.box(T, M.rail(), -0.05, F.L + 0.05, y + 1.0, y + 1.06, 1.4, 2.4, true); F.box(T, glowM('#ffc878', 1.2), 0.2, F.L - 0.2, y + 1.3, y + 1.36, 1.7, 2.1, true);
    if (!y) B.block(X1 - 2.5, 0, z0, X1 - 1.6, 1.06, z1, false, 'wood');
  });
  const table = (x, z, y, col) => { T.box(wood, x - 1.5, y + 0.7, z - 0.42, x + 1.5, y + 0.76, z + 0.42); for (const s of [-1.2, 1.2]) T.box(st, x + s - 0.04, y, z - 0.3, x + s + 0.04, y + 0.7, z + 0.3); for (const s of [-1, 0, 1]) for (const d of [-0.75, 0.75]) { T.box(M.fin(), x + s - 0.2, y + 0.42, z + d - 0.18, x + s + 0.2, y + 0.46, z + d + 0.18); T.box(st, x + s - 0.03, y, z + d - 0.03, x + s + 0.03, y + 0.42, z + d + 0.03); if (y !== LOW) T.box(M.fin(), x + s - 0.2, y + 0.46, z + d + Math.sign(d) * 0.16 - 0.02, x + s + 0.2, y + 0.85, z + d + Math.sign(d) * 0.16 + 0.02); } if (col) B.block(x - 1.5, 0, z - 0.9, x + 1.5, 0.76, z + 0.9, false, 'wood'); };
  for (const x of [-98.2, -92.4, -86.6, -81]) for (const z of [117.4, 121.6, 127.2, 131.4]) { table(x, z, 0, true); table(x, z, LOW); if (x > -94) table(x, z, 4.9); }
  for (const x of [-98.6]) for (const z of [117.5, 121.3, 125, 128.7, 132]) T.box(M.rail(), x - 0.4, TOP + 0.7, z - 0.4, x + 0.4, TOP + 0.76, z + 0.4), T.box(st, x - 0.04, TOP, z - 0.04, x + 0.04, TOP + 0.7, z + 0.04);
  for (const [y, h] of [[4.5, 1.3], [8.9, 1.5], [-0.42, 1.1]]) for (let x = -98; x < -75; x += 3.1) for (let z = Z0 + 1.8; z < Z1; z += 3.1) { if (y < 5 && y > 0 && x < M0) continue; T.box(st, x - 0.01, y - h, z - 0.01, x + 0.01, y, z + 0.01); octagon(T, glowM('#ffcf86', 2.4), x, z, 0.16, y - h - 0.2, y - h, 0.1, st); }
  B._lights = [...(B._lights || []), [-90, 2.4, 124], [-80, 2.4, 124], [-88, 3, 137.6], [-88, 3, 111.8], [-102.6, -1.6, 124], [-102.6, -1.6, 136]];
  for (const r of [HALL, LINK]) B.zone(r[0], r[1], r[2], r[3], 'tile', -0.5, 9);
}

// ---------------------------------------------------------------- benches, tables, bicycles, bollards
// small trees for the level to plant: [x, z, height, on the lower level?]
export const TREES = [[-143, 99, 9], [-134, 97.5, 8], [-144, 110, 9.5], [-134, 112, 8.5], [-143, 122, 9], [-133, 125, 9], [-125.5, 116, 7.5], [-124.5, 128, 8], [-139, 132, 8], [-115.6, 156.5, 8.5], [-101, 160.6, 7]];
function plazaFurniture(B, T) {
  const t = G.trim(), ir = G.iron(), rl = M.rail();
  // tall cafe tables along the garden side of the deck
  for (let z = 101.6; z < 142; z += 3) { const x = -116.35; octagon(T, rl, x, z, 0.42, 1.02, 1.06, 0.42, M.paving()); octagon(T, ir, x, z, 0.05, 0.02, 1.02); octagon(T, ir, x, z, 0.26, 0.02, 0.06, 0.26, ir); B.cyl(x, z, 0.4, 0, 1.06, false, 'metal'); }
  // tables and chairs below: round ones in the garden, long ones against the glass
  const set = (x, z) => { octagon(T, rl, x, z, 0.5, LOW + 0.72, LOW + 0.76, 0.5, rl); octagon(T, ir, x, z, 0.05, LOW, LOW + 0.72); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + x, c = x + Math.cos(a) * 0.85, d = z + Math.sin(a) * 0.85; T.box(ir, c - 0.2, LOW + 0.4, d - 0.2, c + 0.2, LOW + 0.44, d + 0.2); for (const [p, q] of [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]]) T.box(ir, c + p - 0.015, LOW, d + q - 0.015, c + p + 0.015, LOW + 0.4, d + q + 0.015); const e = x + Math.cos(a) * 1.04, f = z + Math.sin(a) * 1.04; T.box(ir, e - 0.12, LOW + 0.44, f - 0.12, e + 0.12, LOW + 0.85, f + 0.12); } B.cyl(x, z, 0.5, LOW, LOW + 0.76, false, 'metal'); };
  for (const [x, z] of [[-139, 104], [-129, 104], [-139, 116.5], [-129, 118.5], [-138.5, 127], [-128, 130.5], [-122.5, 122.5], [-122.5, 133], [-146.5, 104.5], [-147, 128], [-146, 116]]) set(x, z);
  for (const z of [117, 121, 125, 129, 133]) { T.box(M.timber(), -103.9, LOW + 0.7, z - 0.9, -103.1, LOW + 0.76, z + 0.9); for (const q of [-0.7, 0.7]) T.box(ir, -103.55, LOW, z + q - 0.04, -103.45, LOW + 0.7, z + q + 0.04); B.block(-103.9, LOW, z - 0.9, -103.1, LOW + 0.76, z + 0.9, false, 'wood'); }
  // raised planters round the garden trees
  for (const [x, z] of TREES.slice(0, 9)) { octagon(T, t, x, z, 1.15, LOW, LOW + 0.45, 1.15, t); octagon(T, surface('bark', { color: '#5a4634', scale: 0.5, snow: 0.5 }), x, z, 0.98, LOW + 0.44, LOW + 0.47, 0.98, surface('bark', { color: '#5a4634', scale: 0.5, snow: 0.5 })); B.cyl(x, z, 1.15, LOW, LOW + 0.45, false, 'stone'); }
  // festoon lights over the garden
  for (const [a, b] of [[[-149.6, 100], [-117.4, 104]], [[-149.6, 112], [-117.4, 110]], [[-149.6, 120], [-117.4, 124]], [[-149.6, 134], [-117.4, 134]]]) {
    let prev = null; for (let i = 0; i <= 26; i++) { const f = i / 26, p = [a[0] + (b[0] - a[0]) * f, 1.6 - Math.sin(f * Math.PI) * 1.9, a[1] + (b[1] - a[1]) * f]; octagon(T, glowM('#ffd58c', 3), p[0], p[2], 0.05, p[1] - 0.13, p[1] - 0.03, 0.04, ir); if (prev) for (const w of [[0, 0.012], [0.012, 0]]) { T.poly(ir, [[prev[0], prev[1], prev[2]], [p[0], p[1], p[2]], [p[0] + w[0], p[1] + w[1], p[2]], [prev[0] + w[0], prev[1] + w[1], prev[2]]]); T.poly(ir, [[p[0], p[1], p[2]], [prev[0], prev[1], prev[2]], [prev[0] + w[0], prev[1] + w[1], prev[2]], [p[0] + w[0], p[1] + w[1], p[2]]]); } prev = p; }
    for (const e of [a, b]) T.box(ir, e[0] - 0.04, 0, e[1] - 0.04, e[0] + 0.04, 1.65, e[1] + 0.04);
  }
  B._lights = [...(B._lights || []), [-134, -0.8, 106], [-134, -0.8, 122], [-123, -1, 131], [-111, -1.4, 83]];
  // limestone slab benches and steel bollards in front of the passage
  for (const [x, z, w, d] of [[-101.6, 155.2, 3.4, 0.7], [-101.2, 158, 3.6, 0.7], [-114.9, 160.4, 3.4, 0.7]]) { T.box(t, x - w / 2, 0.3, z - d / 2, x + w / 2, 0.5, z + d / 2); for (const s of [-1, 1]) T.box(t, x + s * w * 0.34 - 0.3, 0, z - d / 2 + 0.08, x + s * w * 0.34 + 0.3, 0.3, z + d / 2 - 0.08); T.poly(t, [[x - w / 2, 0.3, z - d / 2], [x + w / 2, 0.3, z - d / 2], [x + w / 2, 0.3, z + d / 2], [x - w / 2, 0.3, z + d / 2]]); B.block(x - w / 2, 0, z - d / 2, x + w / 2, 0.5, z + d / 2, false, 'stone'); }
  for (const x of [-105.5, -103.9, -102.3, -100.7, -99.1]) { octagon(T, ir, x, 164.6, 0.08, 0, 0.95, 0.08, ir); B.cyl(x, 164.6, 0.09, 0, 0.95, false, 'metal'); }
  B.bikes = [...(B.bikes || []), [-116.4, 153.4, 5]]; // a rack against Crowell
}
