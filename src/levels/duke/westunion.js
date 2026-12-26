// West Union (the Richard H. Brodhead Center) and the plaza beside it.
//
// The 1931 stone ranges keep their surveyed footprint: the tower and its octagonal turret on the
// corner of Abele Quad, the cloister along the drive, the Great Hall across the north end, and the
// three-arched passage to Crowell. Grimshaw's glass core of 2016 stands in the middle and fills the west
// side, with skylit streets between it and the old walls. It looks onto the Bryan Center plaza, which is
// a bridge: Crown Commons, the patio that runs in under the plaza to the foot of the glass, and Union
// Drive all lie a storey below it. Outlines follow the survey and the architects' plans, elevations
// photographs. What is inside is in westinside.js.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { outside, frontDoor } from './campus.js';
import { WestInside, S0, T0, RX } from './westinside.js';
import { shellTools } from './bryaninside.js';
import {
  G, frame, pickGlass, archBand, archFill, archPts, archWall, mullioned, traceried, crenels, buttress, octagon, pinnacle, chimney, gable, wallLantern,
} from './gothic.js';

// ---------------------------------------------------------------- the lower level
export const LOW = -4.3;
export const ROAD = { z: [75.5, 90.5], ramp: [-205, -160], end: -58 };       // Union Drive dips under the plaza to a loading dock
export const PLAZA = [-117.2, 59, -104.6, 143.4];                           // x0, z0, x1, z1
const GARDEN = [-150, 90.5, -117.2, 136.8], MOAT = [-104.6, 97, -101.09, 143.4];
// the patio under the plaza deck, and the garden floor of the building itself: dug a little into each other, so no wall is left between
const PATIO = [-117.3, 93, -104.5, 143.4], PUB = [-101.2, 99.2, -69.5, 108.6], CENTRE = [-101.2, 108.5, -53.9, 140.1], YARD = [-101.2, 134.6, -98.24, 143.4], ROOMS = [-98.24, 140, -77.4, 153.7], BAY = [-98.24, 153.6, -89.55, 155.9];
const PITS = [GARDEN, MOAT, PATIO, PUB, CENTRE, YARD, ROOMS, BAY];
const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
// height of the ground where it has been dug out, or null
export function lowGround(x, z) {
  if (z > ROAD.z[0] && z < ROAD.z[1] && x > ROAD.ramp[0] && x < ROAD.end) {
    const t = Math.min(1, (x - ROAD.ramp[0]) / (ROAD.ramp[1] - ROAD.ramp[0]));
    return LOW * t * t * (3 - 2 * t);
  }
  return PITS.some((r) => inR(r, x, z)) ? LOW : null;
}
// grid lines the ground mesh needs so that every edge above falls between two of its cells
export const LOW_X = [ROAD.end, ...PITS.flatMap((r) => [r[0], r[2]]), ...Array.from({ length: 46 }, (_, i) => ROAD.ramp[0] + i)];
export const LOW_Z = [...ROAD.z, ...PITS.flatMap((r) => [r[1], r[3]])];
export const onPlaza = (x, z) => inR(PLAZA, x, z) || inR(GARDEN, x, z) || inR(MOAT, x, z) || inR([-117.5, 143, -97.4, 167], x, z);
// the glass: the front over the patio, and the street behind it with a door at the end of either bridge
const X0 = -100.9, LX = -94.1, Z0 = 114.87, Z1 = 134.7, ZA = 108.53, ZB = 140.04;
const HALL_ = [-101.09, 99.2, -35.34, 108.53], R_ = [-98.24, 140.04, -54.2, 153.88], V_ = [-98.24, 146, -89.53, 155.93];
const zones = {
  plaza: (x, z) => inR(HALL_, x, z) || inR([LX, 108.4, -53, 140.1], x, z) || inR([X0, Z0, LX + 0.1, Z1], x, z) || inR([-53.1, 108.4, -41.23, 142.7], x, z) || inR(R_, x, z) || inR(V_, x, z) || inR([-54.3, 142.6, -41.23, 154.65], x, z),
  garden: (x, z) => inR([-101.09, 99.2, -69.5, 108.6], x, z) || inR([LX, 108.4, -53.9, 140.1], x, z) || inR([X0, Z0, LX + 0.1, Z1], x, z) || inR([-98.24, 140, -77.4, 153.88], x, z) || inR([-98.24, 153.6, -89.53, 155.93], x, z),
};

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
// the outline of everything that can be walked through: no stone is drawn on walls inside it, below the eaves
const SKIN = [[-101.09, 99.2], [-35.34, 99.2], [-35.34, 108.53], [-41.23, 108.53], [-41.23, 154.65], [-54.2, 154.65], [-54.2, 153.88], [-89.53, 153.88], [-89.53, 155.93], [-98.24, 155.93], [-98.24, 152.84], [-103.46, 152.84], [-103.46, 152.2], [-115.4, 152.2], [-115.4, 146.2], [-103.46, 146.2], [-103.46, 144.86], [-98.24, 144.86], [-98.24, 140.04], [LX, 140.04], [LX, Z1], [X0, Z1], [X0, Z0], [LX, Z0], [LX, 108.53], [-101.09, 108.53]], ROOFED = 9.3;
const WAYS = [{ x: -71.685, z: 153.88, nx: 0, nz: 1, w: 2.1, h: 3.4, arch: true }, { x: -47.715, z: 154.65, nx: 0, nz: 1, w: 2.5, h: 4.1, arch: true, out: 0.5 }, { x: -41.23, z: 138.6, nx: 1, nz: 0, w: 2.2, h: 3.5, arch: true }, { x: -56.2, z: 153.88, nx: 0, nz: 1, w: 1.3, h: 2.5, arch: true, flat: true, red: true }];
// doors in glass: at the bridges, from the patio into the glass room and the pub, and out to the terrace
const GLASS = [[LX, 112.2, 0], [LX, 137.7, 0], [LX, 112.2, LOW], [LX, 137.7, LOW], [X0, 121.9, LOW], [X0, 127.7, LOW], [-101.09, 103.9, LOW], [RX, 117.9, T0 - 0.1], [RX, 131.7, T0 - 0.1]].map(([x, z, y]) => ({ x, z, y, nx: -1, nz: 0, w: y === 0 ? 2.2 : x === -101.09 ? 2.2 : x === RX ? 1.4 : 1.6, h: 2.6, arch: false, own: true }));
const on = (F, d, e) => { const u = (d.x - F.x) * F.rx + (d.z - F.z) * F.rz; return Math.abs((d.x - F.x) * F.nx + (d.z - F.z) * F.nz) < e && u > 0 && u < F.L ? u : null; };
const holesIn = (F, e = 0.65) => [...WAYS, ...GLASS].flatMap((d) => { const u = on(F, d, e); return u === null ? [] : [[u - d.w / 2, u + d.w / 2, d.y || 0, (d.y || 0) + d.h]]; });
// a plain wall with plinth, string course and a coped parapet
function wall(T, F, h, o = {}) {
  const s = G.stone(), t = G.trim(), base = o.base ?? 0, D = holesIn(F);
  if (h > ROOFED) F.quad(T, s, 0, F.L, ROOFED, h);
  for (const [a, b] of outside(F, SKIN)) {
    for (const [p, q, y0, y1] of shellTools.around(a, b, base, Math.min(h, ROOFED), D)) F.quad(T, s, p, q, y0, y1);
    let u = a; for (const [p, q] of [...D.filter((d) => Math.abs(d[2] - base) < 0.1 && d[0] > a && d[1] < b).sort((c, d) => c[0] - d[0]), [b, b]]) { if (p > u + 0.01) { F.box(T, t, u, p, base, base + 0.5, 0, 0.12); F.wedge(T, t, u, p, base + 0.5, base + 0.66, 0, 0.12); } u = q; }
    if (o.string) F.box(T, t, a, b, o.string, o.string + 0.16, 0, 0.09);
  }
  if (o.parapet !== false) { F.box(T, t, 0, F.L, h - 0.14, h, 0, 0.14); F.box(T, s, 0, F.L, h, h + 0.6, -0.4, 0.02, true); F.box(T, t, 0, F.L, h + 0.6, h + 0.74, -0.45, 0.1, true); }
}
// what stops Fergs in the old outer walls, 40 cm thick from the garden to the eaves
function solidWalls(B) {
  const t = 0.4, Y = ROOFED, D = [...WAYS, ...GLASS, { x: -98.24, z: 147.85, w: 1.7, h: 2.5, y: S0, nx: -1, nz: 0 }];
  for (const [x0, z0, x1, z1, nx, nz] of [[-101.09, 99.2, -35.34, 99.2, 0, -1], [-35.34, 99.2, -35.34, 108.53, 1, 0], [-101.09, 99.2, -101.09, 108.53, -1, 0], [-101.09, 108.53, LX, 108.53, 0, 1], [-41.23, 108.53, -35.34, 108.53, 0, 1], [-41.23, 108.53, -41.23, 142.6, 1, 0], [-89.53, 153.88, -54.2, 153.88, 0, 1], [-89.53, 153.88, -89.53, 155.93, 1, 0], [-98.24, 155.93, -89.53, 155.93, 0, 1], [-98.24, 140.04, -98.24, 155.93, -1, 0], [-98.24, 140.04, LX, 140.04, 0, -1]]) {
    const F = nz > 0 ? S(x0, x1, z0) : nz < 0 ? N(x0, x1, z0) : nx > 0 ? E(z0, z1, x0) : W(z0, z1, x0), holes = D.filter((d) => d.nx === nx && d.nz === nz).flatMap((d) => { const u = on(F, d, 0.3); return u === null ? [] : [[u - d.w / 2, u + d.w / 2, d.y || 0, (d.y || 0) + d.h]]; });
    for (const [a, b, y0, y1] of shellTools.around(0, F.L, LOW, Y, holes)) { const p = F.at(a, 0, -t), q = F.at(b, 0, 0); B.block(Math.min(p[0], q[0]), y0, Math.min(p[2], q[2]), Math.max(p[0], q[0]), y1, Math.max(p[2], q[2]), true, 'stone'); }
  }
}
// solid stone block with the four walls dressed; `base` digs a face down to the lower level
function range(B, T, [x0, z0, x1, z1], h, o = {}) {
  const f = { S: S(x0, x1, z1), N: N(x0, x1, z0), E: E(z0, z1, x1), W: W(z0, z1, x0) };
  for (const k of 'SNEW') wall(T, f[k], h, { string: o.string, base: (o.low || '').includes(k) ? LOW : 0, parapet: (o.parapet ?? 'SNEW').includes(k) });
  if (o.solid) B.block(x0, 0, z0, x1, h, z1, true, 'stone'); else if (h > ROOFED) B.block(x0, ROOFED, z0, x1, h, z1, true, 'stone');
  if (!o.open) T.poly(G.lead(), [[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]]); // (open: there are rooms under its roof)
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
  T.entries.push(...WAYS); solidWalls(B);
  for (const d of WAYS) { const F = d.nx ? E(ZA, 142.6, d.x) : S(d.x - 5, d.x + 5, d.z + (d.out || 0)); frontDoor(B, F, { ...d, u: on(F, { ...d, z: d.z + (d.out || 0) }, 0.1) }); }
  for (const d of GLASS) { const F = frame([d.x, d.z - 3], [d.x, d.z + 3], d.y); frontDoor(B, F, { ...d, u: 3, pane: M.glass() }); }
  const inside = new WestInside(B, zones, [...WAYS, ...GLASS], T.wins);
  stoneRanges(B, T);
  tower(B, T); T.wins = null;
  passage(B, T);
  glassHall(B, T, inside); T.entries.push(...GLASS);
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
  const R = [-98.24, 140.04, -54.2, 153.88], sr = range(B, T, R, ROOFED, { low: 'NW', parapet: 'S', open: true }), Q = sr.S, q = (x) => x - R[0];
  for (const [a, b, e] of [[R[0], -76.6, [true, false]], [-74, R[2], [false, false]]]) {
    gable(T, [a, 143.6, b, R[3]], EAVE + 0.25, { dir: 'x', pitch: 1.0, attic: false, ends: e }); T.poly(G.lead(), [[a, ROOFED, 143.9], [b, ROOFED, 143.9], [b, ROOFED, 140.04], [a, ROOFED, 140.04]]);
    const P = N(a, b, 140.04); P.box(T, t, 0, P.L, 9.16, 9.3, 0, 0.14); P.box(T, s, 0, P.L, 9.3, 9.9, -0.4, 0.02, true); P.box(T, t, 0, P.L, 9.9, 10.04, -0.45, 0.1, true);
  }
  { // the roof between them, cut open where the bridge from the third floor comes in under a lead-roofed dormer
    const a = -76.9, b = -73.7, m = (143.6 + R[3]) / 2, e = EAVE + 0.25, rise = (R[3] - 143.6) / 2, sl = G.slate(), y = (z) => e + (z - 143.6);
    T.poly(sl, [[a, e - 0.35, R[3] + 0.35], [b, e - 0.35, R[3] + 0.35], [b, e + rise, m], [a, e + rise, m]]); T.poly(sl, [[b, y(145.1), 145.1], [a, y(145.1), 145.1], [a, e + rise, m], [b, e + rise, m]]);
    for (const [p, q] of [[a, -76.35], [-74.25, b]]) T.poly(sl, [[q, y(143.3), 143.3], [p, y(143.3), 143.3], [p, y(145.1), 145.1], [q, y(145.1), 145.1]]);
    T.box(G.lead(), -76.45, 11.1, 139.9, -74.15, 11.24, 145.4); for (const [x, F] of [[-76.38, W(140, 145.2, -76.38)], [-74.22, E(140, 145.2, -74.22)]]) { F.quad(T, M.glass(), 0, F.L, 8.4, 11.1); for (let u = 0; u <= F.L; u += 1.3) F.box(T, M.steel(), u - 0.03, u + 0.03, 8.4, 11.1, -0.05, 0.03, true); void x; }
  }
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

  // the entrance porch: a limestone front with a deep moulded arch between pinnacled buttresses
  {
    const x0 = -73.61, x1 = -69.76, z0 = R[3], z1 = 157.06, K = S(x0, x1, z1), m = K.L / 2, h = 5.5;
    archWall(T, K, t, 0, K.L, h, [[m, 2.2, 3.9]]);
    for (let k = 0; k < 3; k++) archBand(T, K, t, m, 0, 2.2 + k * 0.34, 3.9 + k * 0.19, 0.17, k ? 0 : -0.5, 0.06 + k * 0.08);
    const A = [[1.1, 0], ...archPts(2.2, 3.9), [-1.1, 0]];
    for (let i = 0; i < A.length - 1; i++) T.poly(t, [K.at(m + A[i][0], A[i][1], 0), K.at(m + A[i + 1][0], A[i + 1][1], 0), K.at(m + A[i + 1][0], A[i + 1][1], z0 - z1), K.at(m + A[i][0], A[i][1], z0 - z1)]);
    archBand(T, Q, t, q(-71.685), 0, 2.1, 3.4, 0.14, 0, 0.12);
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
    const V = [-98.24, 146, -89.53, 155.93], g = range(B, T, V, ROOFED, { parapet: '', low: 'W', open: true }), K = g.S, m = K.L / 2;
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
    const V = [-103.46, 144.86, -98.2, 152.84], g = range(B, T, V, 7.9, { parapet: '', open: true });
    B.block(V[0], 0, V[1], V[2], S0 - 0.12, V[3], true, 'stone'); for (const [a, b] of [[V[1], 145.1], [152.55, V[3]]]) B.block(V[0], S0 - 0.12, a, V[2], 8, b, true, 'stone'); B.block(V[0], 7.6, V[1], V[2], 7.9, V[3], true, 'stone');
    gable(T, V, 7.9, { dir: 'x', pitch: 1.1, attic: false, ends: [true, false] });
    mullioned(T, g.S, 2.6, 2.6, 2.1, 3.3, 3, lit, { transom: 0.5, hood: true, cusp: true }); mullioned(T, g.N, 1.9, 2.6, 1.6, 2.8, 2, lit, { transom: 0.5, hood: true });
  }
}

// ---------------------------------------------------------------- the tower on the quad corner
function tower(B, T) {
  const X0 = -54.2, X1 = -41.23, Z0 = 142.6, Z1 = 154.65, H = 21.8, P = 24.4, s = G.stone(), t = G.trim(), c = 3.3;
  // the walls that stop Fergs; the hall, the second floor and the Tower Room lie between them, solid above those
  B.block(X0 - 0.4, 12.6, Z0, X1 + 0.4, P, Z1 + 0.4, true, 'stone'); B.block(X1 - 0.3, 0, Z0, X1 + 0.4, 12.6, Z1 + 0.4, true, 'stone'); B.block(X0 - 0.4, 0, 153.9, X0, 12.6, Z1 + 0.4, true, 'stone');
  for (const [a, b, y0, y1] of [[X0, -48.965, 0, 12.6], [-46.465, X1, 0, 12.6], [-48.965, -46.465, 4.1, 12.6]]) B.block(a, y0, Z1 - 0.3, b, y1, Z1 + 0.4, true, 'stone');
  const faces = [S(X0, X1, Z1), E(Z0, Z1, X1), N(X0, X1, Z0), W(Z0, Z1, X0)];
  faces.forEach((F, i) => {
    const L = F.L, m = L / 2, front = i < 2;
    if (i === 3) { F.quad(T, s, 0, 4.6, 9.3, H); F.quad(T, s, 4.6, L - 1, 11.05, H); F.quad(T, s, L - 1, L, 0, H); } // the wing stands against the rest of it
    else if (i % 2) { F.quad(T, s, 0, L, 0, H); F.box(T, t, 0, L, 0, 0.6, 0, 0.5); F.box(T, t, 0, L, 5.1, 5.28, 0, 0.42); }
    else { // open to the cloister behind, and at the great doors
      if (i) { F.quad(T, s, 0, L, ROOFED, H); }
      const g = i ? [0, L, ROOFED] : [m - 1.25, m + 1.25, 4.1]; F.quad(T, s, 0, g[0], 0, H); F.quad(T, s, g[1], L, 0, H); F.quad(T, s, g[0], g[1], i ? ROOFED : 5.6, H);
      for (const [a, b] of [[0, g[0]], [g[1], L]]) { F.box(T, t, a, b, 0, 0.6, 0, 0.5); F.box(T, t, a, b, 5.1, 5.28, 0, 0.42); }
    }
    // corner piers rising above the parapet, ribbed with limestone near the top
    for (const u of [c / 2 - 0.4, L - c / 2 + 0.4]) {
      if (i === 1 && u > m) continue;            // the stair turret stands here
      const lo = i < 2 ? 0 : u < m === (i === 3) ? 9.3 : i === 3 ? 11.05 : 9.3; // nothing of them inside below the Tower Room's ceiling
      F.box(T, s, u - c / 2, u + c / 2, lo, 12.6, i === 3 ? 0 : -0.25, 0.4); F.box(T, s, u - c / 2, u + c / 2, 12.6, P, -c, 0.4, true); F.box(T, t, u - c / 2 - 0.06, u + c / 2 + 0.06, P, P + 0.2, -c, 0.5, true);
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
    B.block(x, 0, z0, c - w / 2, h, z1, true, 'stone'); x = c + w / 2;
    for (let i = 0; i < Q.length - 1; i++) T.poly(i === 0 || i === Q.length - 2 ? s : t, [[c + Q[i][0], Q[i][1], z1], [c + Q[i + 1][0], Q[i + 1][1], z1], [c + Q[i + 1][0], Q[i + 1][1], z0], [c + Q[i][0], Q[i][1], z0]]);
    T.box(G.lantern(), c - 0.14, 3.2, 149, c + 0.14, 3.6, 149.28);
    B._lights = [...(B._lights || []), [c, 3, 149.2]];
  }
  B.block(x, 0, z0, x1, h, z1, true, 'stone'); B.block(x0, h, z0, x1, S0 - 0.1, z1, true, 'stone'); B.block(x0, 8.5, z0, x1, H, z1, true, 'stone'); // between them the lounge over the arches
  for (const r of [[x0, z0, x1, z0 + 0.35], [x0, z1 - 0.3, x1, z1], [x0, z0, x0 + 0.35, z1]]) B.block(r[0], S0 - 0.1, r[1], r[2], 8.5, r[3], true, 'stone');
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
  flat(stone, x0, z0, x1, ra, 0.02); flat(stone, x0, rb, x1, PATIO[1], 0.02); deck(B, T, x0, ra, x1, rb, 0.75); patio(B, T);
  for (const [a, b] of BRIDGES) deck(B, T, x1, a, -94.0, b, 0.42);
  // glass lenses set in the paving, lighting the space below
  for (let z = 60.5; z < z1 - 0.6; z += 2.1) for (let x = x0 + 1.9, k = 0; x < x1 - 0.8; x += 1.75, k++) octagon(T, glowM('#a8d4de', 0.28), x + (Math.round(z) % 2) * 0.5, z, 0.15, 0.021, 0.026, 0.15, glowM('#a8d4de', 0.28));
  // retaining walls: Union Drive, the patio garden, the strip at the foot of the glass
  const [gx0, , gx1, gz1] = GARDEN;
  retain(B, T, ROAD.ramp[0], ra, x0, ra); retain(B, T, x1, ra, ROAD.end, ra);
  retain(B, T, x0, ra, x1, ra, false); retain(B, T, x1, rb, x0, rb, false);
  retain(B, T, gx0, rb, ROAD.ramp[0], rb); retain(B, T, ROAD.end, rb, x1, rb);
  retain(B, T, ROAD.end, ra, ROAD.end, rb); retain(B, T, gx0, gz1, gx0, rb); retain(B, T, gx1, gz1, gx0, gz1);
  retain(B, T, gx1, rb, gx1, PATIO[1], false); retain(B, T, x0, z1, x0, gz1, false); retain(B, T, x0, PATIO[1], x1, PATIO[1], false); retain(B, T, x1, PATIO[1], x1, MOAT[1], false);
  retain(B, T, x1, MOAT[1], MOAT[2], MOAT[1], false); retain(B, T, -98.24, z1, x1, z1); retain(B, T, x1, z1, x0, z1, false);
  { const F = W(ra, rb, ROAD.end); for (const u of [3.4, 7.6, 11.8]) { F.quad(T, M.rail(), u - 1.6, u + 1.6, LOW + 0.9, LOW + 3.7, 0.04); for (let y = 0; y < 5; y++) F.box(T, M.steel(), u - 1.6, u + 1.6, LOW + 1 + y * 0.55, LOW + 1.04 + y * 0.55, 0.04, 0.07); F.box(T, glowM('#ffcf8a', 1.4), u - 0.4, u + 0.4, LOW + 3.95, LOW + 4.05, 0.05, 0.25); } }
  for (const x of [-114, -107.8]) { octagon(T, M.slab(), x, (ra + rb) / 2, 0.45, LOW, -0.7); B.cyl(x, (ra + rb) / 2, 0.45, LOW, -0.75, true, 'stone'); }
  // paving below, and the forecourt between the passage and the quad
  flat(flag, gx0, rb, gx1, gz1, LOW + 0.02); flat(flag, PATIO[0], PATIO[1], MOAT[0], z1, LOW + 0.02); flat(flag, MOAT[0], MOAT[1], MOAT[2], z1, LOW + 0.02); flat(flag, MOAT[2], Z1, LX, z1, LOW + 0.02); flat(flag, MOAT[2], ZA, LX, Z0, LOW + 0.02);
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

// ---------------------------------------------------------------- the patio under the plaza
// dark concrete cast with round dishes, a lens of light in every other one, on columns of polished steel
function patio(B, T) {
  const [x0, z0, x1, z1] = [PLAZA[0], PATIO[1], PLAZA[2], PLAZA[3]], under = -0.6, conc = surface('castconcrete', { color: '#8b8d8c' }), dish = surface('plaster', { color: '#6f7271', scale: 3 }), st = M.rail(), ir = G.iron();
  deck(B, T, x0, z0, x1, z1, 0.6); T.poly(conc, [[x0, under, z0], [x1, under, z0], [x1, under, z1], [x0, under, z1]]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 24; j++) { const x = x0 + 1.05 + i * 2.1, z = z0 + 1.05 + j * 2.1; if (z > z1 - 0.8) continue; const ring = (R, y) => Array.from({ length: 14 }, (_, k) => [x + Math.cos(k * Math.PI / 7) * R, y, z + Math.sin(k * Math.PI / 7) * R]), a = ring(0.88, under - 0.004), c = ring(0.5, under - 0.006); T.poly(dish, a); T.poly(M.slab(), c.map(([p, y, q]) => [p + 0.12, y - 0.002, q])); if ((i + j) % 2) T.poly(glowM('#d9eef2', 1.7), ring(0.2, under - 0.014)); }
  for (const x of [x0 + 2.2, x1 - 1.6]) for (let z = 96.5; z < z1 - 2; z += 7.4) { octagon(T, st, x, z, 0.2, LOW, under); octagon(T, st, x, z, 0.34, under - 0.12, under, 0.34); B.cyl(x, z, 0.22, LOW, under, false, 'metal'); }
  // the red-stained screen of slats at its southern end, a doorway of light in it
  { const F = N(x0, x1, z1 - 0.12), w = surface('planks', { color: '#8e3a26', scale: 0.9 }); F.quad(T, G.iron(), 0, F.L, LOW, under, -0.04); for (let u = 0.06; u < F.L - 0.05; u += 0.17) F.box(T, w, u, u + 0.09, LOW + 0.05, under, 0, 0.09); F.box(T, glowM('#ffce8a', 1.6), F.L / 2 - 1.6, F.L / 2 + 1.6, LOW + 2.75, LOW + 2.82, 0.09, 0.14); }
  // long tables with black chairs, low chairs in cream with wooden arms
  const wood = M.timber(), cream = surface('fabric', { color: '#d9cfba' }), Y = LOW + 0.02;
  for (const [x, z] of [[-112, 100.5], [-107.8, 104.4], [-112, 114.2], [-107.8, 122.4], [-112, 129], [-107.6, 136.8]]) { T.box(wood, x - 1.7, Y + 0.7, z - 0.5, x + 1.7, Y + 0.76, z + 0.5); for (const e of [-1.5, 1.5]) T.box(ir, x + e - 0.05, Y, z - 0.42, x + e + 0.05, Y + 0.7, z + 0.42); for (const e of [-1.1, 0, 1.1]) for (const d of [-0.82, 0.82]) { T.box(ir, x + e - 0.22, Y + 0.42, z + d - 0.2, x + e + 0.22, Y + 0.46, z + d + 0.2); const q = z + d + Math.sign(d) * 0.2; T.box(ir, x + e - 0.22, Y + 0.46, q - 0.02, x + e + 0.22, Y + 0.84, q + 0.02); for (const f of [-0.18, 0.18]) for (const g of [-0.16, 0.16]) T.box(ir, x + e + f - 0.015, Y, z + d + g - 0.015, x + e + f + 0.015, Y + 0.42, z + d + g + 0.015); } B.block(x - 1.7, LOW, z - 0.6, x + 1.7, Y + 0.76, z + 0.6, false, 'wood'); }
  for (const [x, z] of [[-107.6, 98.4], [-112.6, 107.6], [-107.4, 114.6], [-112.4, 121.6], [-107.4, 130], [-112.6, 136.4]]) { octagon(T, ir, x, z, 0.4, Y + 0.36, Y + 0.4, 0.4, ir); octagon(T, ir, x, z, 0.04, Y, Y + 0.36); for (const e of [-1, 1]) { const c = x + e * 1.15; T.box(cream, c - 0.38, Y + 0.26, z - 0.36, c + 0.38, Y + 0.42, z + 0.36); T.box(cream, c + e * 0.28 - 0.09, Y + 0.42, z - 0.36, c + e * 0.28 + 0.09, Y + 0.86, z + 0.36); for (const f of [-0.42, 0.42]) { T.box(wood, c - 0.42, Y + 0.56, z + f - 0.04, c + 0.42, Y + 0.6, z + f + 0.04); for (const g of [-0.38, 0.38]) T.box(ir, c + g - 0.03, Y, z + f - 0.03, c + g + 0.03, Y + 0.56, z + f + 0.03); } B.block(c - 0.42, LOW, z - 0.46, c + 0.42, Y + 0.6, z + 0.46, false, 'wood'); } }
  B._lights = [...(B._lights || []), [-110.8, -1.5, 100], [-110.8, -1.5, 111], [-110.8, -1.5, 122], [-110.8, -1.5, 134]];
}

// ---------------------------------------------------------------- the glass
function glassHall(B, T, inside) {
  const st = M.steel(), gl = M.glass(), rl = M.rail(), TOP = T0, ROOF = 13.2, SKY = 8.38, wood = M.timber();
  const solid = (a, y0, b, c, y1, d) => B.block(a, y0, b, c, y1, d, false, 'metal');
  // a wall of glass: close horizontal bars, few uprights, castellated posts behind; the doors left out
  const curtain = (F, y0, y1, bar = 0.62, post = 3, hard = true) => {
    const D = holesIn(F, 0.1).filter((d) => d[2] >= y0 - 0.2 && d[2] < y1), G_ = D.map(([a, b, c, d]) => [a, b, c, d]);
    for (const [a, b, p, q] of shellTools.around(0, F.L, y0, y1, G_)) { F.quad(T, gl, a, b, p, q); if (hard) { const u = F.at(a, 0, -0.12), v = F.at(b, 0, 0.12); solid(Math.min(u[0], v[0]), p, Math.min(u[2], v[2]), Math.max(u[0], v[0]), q, Math.max(u[2], v[2])); } }
    for (let y = y0; y <= y1 + 0.01; y += bar) for (const [a, b] of shellTools.around(0, F.L, y - 0.025, y + 0.025, G_.filter((g) => g[2] < y && g[3] > y).map((g) => [g[0], g[1], y - 1, y + 1]))) F.box(T, st, a, b, y - 0.025, y + 0.025, -0.04, 0.09, true);
    const n = Math.max(1, Math.round(F.L / post)); for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.05, Math.max(0.05, i * F.L / n)); for (const [a, b, p, q] of shellTools.around(u - 0.04, u + 0.04, y0, y1, G_.filter((g) => g[0] < u + 0.04 && g[1] > u - 0.04).map((g) => [u - 1, u + 1, g[2], g[3]]))) if (b - a > 0.06) F.box(T, st, a, b, p, q, -0.2, 0.04, true); }
    for (const [a, b, c, d] of D) for (const u of [a - 0.05, b + 0.05]) F.box(T, st, u - 0.05, u + 0.05, c, d + 0.05, -0.2, 0.12, true);
  };
  const slope = -0.02;
  curtain(W(Z0, Z1, X0), LOW, TOP); curtain(S(X0, LX, Z1), LOW, TOP); curtain(N(X0, LX, Z0), LOW, TOP);
  for (const [a, b] of [[ZA, Z0], [Z1, ZB]]) { curtain(W(a, b, LX), LOW, SKY + 0.1); const c = (a + b) / 2 - 0; void c; }
  // pale steel portals round the doors at the bridges, under a small glass canopy
  for (const d of GLASS) if (d.y === 0) { const F = W(d.z - 1.4, d.z + 1.4, LX); for (const u of [0.12, 2.68]) F.box(T, rl, u - 0.09, u + 0.09, 0, 2.85, 0, 1.1, true); F.box(T, rl, 0.03, 2.77, 2.76, 2.9, 0, 1.2, true); for (const e of [0.12, 2.68]) solid(LX - 1.1, 0, d.z - 1.4 + e - 0.09, LX, 2.8, d.z - 1.4 + e + 0.09); }
  // the skylight over the streets: steel beams every two metres, higher over the stairs to the third floor
  const STAIR = [-76.75, -70.3], roof = (x0, z0, x1, z1, y, alongX = true) => {
    T.poly(gl, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]); const L = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.95));
    for (let i = 0; i <= n; i++) { const u = (alongX ? x0 : z0) + i * L / n; alongX ? beam(u - 0.05, z0, u + 0.05, z1, y) : beam(x0, u - 0.05, x1, u + 0.05, y); }
    const m = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2; alongX ? T.box(st, x0, y - 0.08, m - 0.03, x1, y + 0.04, m + 0.03) : T.box(st, m - 0.03, y - 0.08, z0, m + 0.03, y + 0.04, z1);
  }, beam = (a, b, c, d, y) => { T.box(st, a, y - 0.24, b, c, y + 0.03, d); T.poly(st, [[a, y - 0.24, b], [c, y - 0.24, b], [c, y - 0.24, d], [a, y - 0.24, d]]); };
  for (const [a, b] of [[ZA + 0.1, Z0], [Z1, ZB]]) {
    roof(LX, a, STAIR[0], b, SKY + slope); roof(STAIR[1], a, -53, b, SKY + slope); const top = 11.35, y0 = SKY - 0.1; roof(STAIR[0], a, STAIR[1], b, top);
    curtain(W(a, b, STAIR[0]), y0, top, 0.9, 2.2); curtain(E(a, b, STAIR[1]), y0, top, 0.9, 2.2); if (a < 120) curtain(N(STAIR[0], STAIR[1], a), y0, top, 0.9, 2.2); else for (const [p, q] of [[STAIR[0], -76.35], [-74.25, STAIR[1]]]) curtain(S(p, q, b), y0, top, 0.9, 2.2);
  }
  roof(-57.6, Z0, -53, Z1, SKY + slope, false);
  // the old walls above the skylights
  for (const F of [S(LX, -53, 108.55), W(ZA, 141, -53.02)]) F.quad(T, G.stone(), 0, F.L, 8.02, ROOFED);
  // terrace: a balustrade of glass over the edge of the floor
  T.box(st, X0 - 0.08, TOP - 0.42, Z0 - 0.08, X0 + 0.12, TOP + 0.02, Z1 + 0.08); for (const z of [Z0, Z1]) T.box(st, X0, TOP - 0.42, z - 0.1, -57.6, TOP + 0.02, z + 0.1);
  for (const F of [W(Z0, Z1, X0 + 0.1), S(X0, RX, Z1 - 0.1), N(X0, RX, Z0 + 0.1)]) { F.quad(T, gl, 0, F.L, TOP, TOP + 1.1); F.box(T, rl, 0, F.L, TOP + 1.1, TOP + 1.16, -0.03, 0.03, true); }
  solid(X0, TOP - 0.1, Z0, X0 + 0.15, TOP + 1.16, Z1); for (const z of [Z0, Z1]) solid(X0, TOP - 0.1, z - 0.12, RX, TOP + 1.16, z + 0.12);
  // the third floor: the glass dining room, then dark louvres round the plant
  curtain(W(Z0, Z1, RX), TOP - 0.1, ROOF - 0.3, 1.24, 2.4); const mid = [[RX, -76.55], [-74.3, -69.2]];
  for (const [f, z] of [[S, Z1], [N, Z0]]) { for (const [a, b] of mid) curtain(f(a, b, z), TOP, ROOF - 0.3, 1.24, 2.6); const F = f(-69.2, -57.6, z); F.quad(T, st, 0, F.L, TOP, ROOF - 0.3); for (let y = TOP + 0.2; y < ROOF - 0.5; y += 0.36) F.box(T, st, 0, F.L, y, y + 0.2, 0, 0.12, true); const K = f(-76.55, -74.3, z); K.quad(T, st, 0, K.L, 11.35, ROOF - 0.3); solid(-76.55, 11.35, z - 0.1, -74.3, ROOF, z + 0.1); }
  { const F = E(Z0, Z1, -57.6); F.quad(T, st, 0, F.L, TOP - 0.4, ROOF - 0.3); for (let y = TOP + 0.2; y < ROOF - 0.5; y += 0.36) F.box(T, st, 0, F.L, y, y + 0.2, 0, 0.12, true); }
  T.box(st, RX - 0.5, ROOF - 0.32, Z0 - 0.3, -57.4, ROOF - 0.05, Z1 + 0.3); T.box(G.lead(), RX - 0.4, ROOF - 0.05, Z0 - 0.2, -57.5, ROOF + 0.1, Z1 + 0.2); T.poly(M.ceil(), [[RX - 0.5, ROOF - 0.33, Z0 - 0.3], [RX, ROOF - 0.33, Z0 - 0.3], [RX, ROOF - 0.33, Z1 + 0.3], [RX - 0.5, ROOF - 0.33, Z1 + 0.3]]); B.block(RX, ROOF - 0.4, Z0, -57.6, ROOF, Z1, true, 'metal');
  // the canopy of glass louvres reaching out over the terrace on raking steel arms
  const lift = (x) => ROOF + (RX - x) * 0.13; for (let x = X0 - 2.2; x < RX - 0.3; x += 0.4) { const y = lift(x); T.box(rl, x, y, Z0 - 0.5, x + 0.17, y + 0.045, Z1 + 0.5); }
  for (let i = 0; i <= 7; i++) { const z = Z0 + i * (Z1 - Z0) / 7, a = RX + 0.4, b = X0 - 2.3; for (const K of [S(b, a, z + 0.05), N(b, a, z - 0.05)]) { const h = (u) => (K.rx > 0 ? lift(b) + (lift(a) - lift(b)) * u / K.L : lift(a) + (lift(b) - lift(a)) * u / K.L) - 0.1; T.poly(st, [K.at(0, h(0) - 0.14), K.at(K.L, h(K.L) - 0.14), K.at(K.L, h(K.L) + 0.06), K.at(0, h(0) + 0.06)]); } }
  // cedar fins up both flanks of the glass room, bent over the edge of its roof
  for (const F of [S(X0, LX + 0.6, Z1), N(X0, LX + 0.6, Z0)]) for (let k = 0; k < 12; k++) { const e = 0.3 + k * 0.58, u = F.rx > 0 ? e : F.L - e; if (Math.abs(e - 3.7) < 0.3) continue; F.box(T, M.fin(), u - 0.045, u + 0.045, 0.1, lift(X0 + e) + 0.05, 0.22, 0.72, true); }
  for (const F of [S(LX + 0.6, -80, Z1), N(LX + 0.6, -80, Z0)]) for (let k = 0; k < F.L / 1.1; k++) F.box(T, M.fin(), k * 1.1 + 0.2, k * 1.1 + 0.29, TOP + 0.1, ROOF + 0.1, 0.18, 0.6, true);
  // seen from far off the rooms are not drawn: floors, lamps, cedar and lit stalls stand in for them behind the glass
  const K = new THREE.Group(), Q = new T.constructor(), fl = M.floor(), cl = M.ceil(), plate = (x0, z0, x1, z1, y, th) => { Q.box(fl, x0, y - th, z0, x1, y, z1); Q.poly(cl, [[x0, y - th, z0], [x1, y - th, z0], [x1, y - th, z1], [x0, y - th, z1]]); };
  plate(LX, ZA + 0.2, -54, ZB - 0.2, 0.12, 0.35); plate(-89, Z0 + 0.1, -57.6, Z1 - 0.1, S0, 0.35); plate(X0 + 0.2, Z0 + 0.1, -57.7, Z1 - 0.1, T0, 0.35); Q.poly(fl, [[X0 + 0.1, LOW + 0.03, Z1], [-80.5, LOW + 0.03, Z1], [-80.5, LOW + 0.03, Z0], [X0 + 0.1, LOW + 0.03, Z0]]); plate(RX, Z0 + 0.1, -84, Z1 - 0.1, ROOF - 0.34, 0.1);
  for (const F of [W(Z0 + 0.1, Z1 - 0.1, -89)]) for (let u = 0.1; u < F.L - 1.3; u += 1.56) for (let y = 3; y < 8; y += 0.24) F.box(Q, wood, u, u + 1.3, y, y + 0.05, 0, 0.24, true);
  for (const [x, y0, y1] of [[-85.4, 0.12, 4], [-81.6, S0, 8.3], [-80.6, LOW, -0.3], [-84.5, T0, 12.7]]) W(Z0 + 2.6, Z1 - 2.6, x).quad(Q, wood, 0, Z1 - Z0 - 5.2, y0, y1);
  for (const z of [ZA + 0.3, ZB - 0.3]) (z < 120 ? S : N)(LX, -54, z).quad(Q, wood, 0, 40.1, 0.12, 8);
  for (const [x, y] of [[-88.4, 1.4], [-82.6, -3]]) W(Z0 + 3.4, Z1 - 3.4, x).box(Q, glowM('#ffd49a', 1.1), 0, Z1 - Z0 - 6.8, y, y + 0.5, 0, 0.2, true);
  for (const y of [7.6, 3.6, -0.6, 12.4]) for (let x = -98.5; x < -80; x += 2.6) for (let z = Z0 + 1.6; z < Z1; z += 2.9) if (!(y === 3.6 && x < -89)) octagon(Q, glowM('#ffd9a0', 2), x, z, 0.12, y - 0.2, y, 0.08);
  Q.quadAt = null; Q.emit({ scene: K }); inside.fake = K; B.scene.add(K); (B.animated ||= []).push(K);
  B._lights = [...(B._lights || []), [-102.6, -1.6, 118], [-102.6, -1.6, 131], [-97.6, 1.8, 112.2], [-97.6, 1.8, 137.7]];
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
  for (const z of [118, 131.4]) { T.box(M.timber(), -103.9, LOW + 0.7, z - 0.9, -103.1, LOW + 0.76, z + 0.9); for (const q of [-0.7, 0.7]) T.box(ir, -103.55, LOW, z + q - 0.04, -103.45, LOW + 0.7, z + q + 0.04); B.block(-103.9, LOW, z - 0.9, -103.1, LOW + 0.76, z + 0.9, false, 'wood'); }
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
