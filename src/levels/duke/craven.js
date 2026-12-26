// Craven Quad, rebuilt from its floor plans (tools/gen_craven.py turns them into craven.json).
// The outline and every window on floors one to three come from the plans; storey heights, roofs,
// gables and doorways follow the photograph of houses E and F from the clock tower lawn. The first
// two floors of houses E and F can be walked through, with the third-floor corridor above.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import surveyed from './craven.json';
import { audio } from '../../audio.js';
import { addDoor as hangDoor } from '../doors.js';
import { surface } from '../../materials.js';
import { mat, glow } from '../../models.js';
import { frontDoor, groundHeight } from './campus.js';
import { hang } from './shields.js';
import { Interior } from './interiors.js';
import { restrooms, isPartition, inWashroom } from './restroom.js';
import { G, Batch, frame, pickGlass, mullioned, crenels, buttress, octagon, chimney, gable, archWall, archBand, archFill, archPts, wallLantern } from './gothic.js';

export const UP = 1.5;                 // level of the terrace houses E and F stand on
export const FLOOR = [0, UP + 0.96, UP + 4.16, UP + 7.36];
const ST = 3.2, CEIL = 2.9, WALL = 0.55;
export const GATE = [-191.7, 200.6, -186.2, 205.2, 203.4]; // archway under room E205: x0, z0, x1, z1, centre of the walk
const E_DOOR = -198.87, F_DOOR = -223.45, FRONT = 210.4;
// where the roofline changes height, long walls are split
const BREAKS = [-200.5, -183.2, -165.3, -130.4, -121.4, -105.4];
// The surveyed plan, loosened a little so that Fergs and his camera have room inside: the corridor is half a
// metre wider (taken off the rooms behind it), F209 a metre wider (taken off F207), and the walls between the
// corridor and the two common rooms are left out, because they are glass
const zOut = (z) => (z < 215.6 || z > 219.6 ? z : z < 216.6 ? z + 0.5 : 217.1 + (z - 216.6) * 2.5 / 3);
const COMMONS = [{ x0: -235.08, x1: -227.25, door: -228.5 }, { x0: -210.08, x1: -204.27, door: -206.6 }];
const inCommons = (x0, x1) => COMMONS.some((c) => x0 > c.x0 - 0.05 && x1 < c.x1 + 0.03);
const plan = { ...surveyed, walls: {}, doors: {}, clear: {}, partitions: {} };
for (const f of [1, 2, 3]) {
  const wide = (a, x = 1.0) => [a[0] + x, a[1], a[2] + x, a[3]];
  plan.walls[f] = surveyed.walls[f].flatMap((w) => {
    const [x0, z0, x1, z1] = w, shut = z0 > 215 && z1 < 216.8;
    if (f === 1 && ((shut && inCommons(x0, x1)) || (z1 < 220.4 && ((x0 > -235 && x1 < -234.1) || (x0 > -209.95 && x1 < -209.25 && z1 < 220.3 && z1 - z0 < 0.2))))) return [];
    if (f === 2 && z0 > 210.93 && z1 < 215.1) {
      if (x0 === -229.92) return [wide(w)];
      if (x0 >= -229.8 && x1 <= -228.6) return [];
      if (x0 === -231.12) return [x1 > -230 ? [-230.2, z0, -228.92, z1] : wide(w, 0.92)];
    }
    return [w];
  }).map(([a, b, c, d]) => [a, zOut(b), c, zOut(d)]);
  if (f === 2) plan.walls[f].push([-229.95, 214.9, -228.6, 215.03]);
  plan.doors[f] = surveyed.doors[f].filter(([x, z]) => !(f === 1 && z > 216 && inCommons(x, x))).map(([x, z, ...q]) => (q[3] === 'E205' ? [-190.5, 205.6, 'z', -1, 1.18, 'E205'] : [x, zOut(z), ...q])); // E205 is entered from the end of its corridor
  plan.clear[f] = surveyed.clear[f].map(([n, a, b, c, d]) => (f === 2 && n === 'F209' ? [n, a, 210.96, -228.94, 213.54] : [n, f === 2 && n === 'F207' ? -228.77 : a, zOut(b), c, zOut(d)]));
  // some gaps in the survey are only recesses with a wall right behind: their doors never open, and the
  // room number goes to the real door next to them
  const D = plan.doors[f], blind = ([x, z, ax, s]) => plan.walls[f].some((w) => (ax === 'z' ? w[0] < x + 0.2 && w[2] > x - 0.2 && w[1] < Math.max(z + s * 0.12, z + s * 0.75) && w[3] > Math.min(z + s * 0.12, z + s * 0.75) : w[1] < z + 0.2 && w[3] > z - 0.2 && w[0] < Math.max(x + s * 0.12, x + s * 0.75) && w[2] > Math.min(x + s * 0.12, x + s * 0.75)));
  for (const d of D) d[6] = blind(d);
  for (const d of D) if (d[6] && d[5]) { const n = D.filter((e) => !e[6] && !e[5] && e[1] === d[1] && Math.abs(e[0] - d[0]) < 2.6)[0]; if (n) { n[5] = d[5]; d[5] = ''; } }
  if (f < 3) plan.walls[f] = plan.walls[f].filter((w) => !isPartition(f, w, zOut));
  if (f === 1) { const d = D.find((e) => e[5] === 'F101T'); d.splice(0, 7, -220.08, 217.565, 'x', -1, 0.8, 'F101T'); D.splice(D.findIndex((e) => e[0] === -226.28), 1); } // the plan enters it from the side of a niche: the arcs in the corridor are fire doors laid open against the wall
  plan.partitions[f] = surveyed.partitions[f].map(([a, b, c, d]) => [a, zOut(b), c, zOut(d)]);
}
const RINGS = plan.rings.map((r) => r.flatMap((a, i) => {
  const b = r[(i + 1) % r.length], d = b[0] - a[0];
  if (Math.abs(a[0] + 186.17) < 0.1 && Math.abs(b[0] + 186.17) < 0.1) return [a, [a[0], 205.2]]; // the archway's side and the wing behind it
  const c = Math.abs(d) < 0.6 ? [] : BREAKS.filter((x) => (x - a[0]) * (x - b[0]) < 0 && Math.min(Math.abs(x - a[0]), Math.abs(x - b[0])) > 0.3).sort((p, q) => (p - q) * d);
  return [a, ...c.map((x) => [x, a[1] + ((b[1] - a[1]) * (x - a[0])) / d])];
}));
export const outline = plan.rings;
export const treeRoom = plan.clear[2].find((r) => r[0] === 'F209');
// other entrances round the quad (stair doors and the arches through it)
export const DOORS = [[-104.1, 214.7], [-131.5, 214.7], [-181.6, 210.4], [-207.2, 241.4], [-196.9, 241.4], [-162.9, 233.3], [-170.9, 258.9], [-161.2, 214.7], [-92.37, 218.3], [-196.78, 229.6], [-181, 259.78]];

const inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e;
// parts that rise a full storey higher than the eaves-with-dormers ranges: [x0, z0, x1, z1, eave]
const TALL = [
  [-200.6, 204, -174.2, 221, 10], [-174.3, 208, -165.2, 227, 10], [-130.6, 211, -121.2, 228, 10], [-105.5, 213, -92, 225.5, 10], [-192.6, 257.6, -182.5, 267.5, 12.6],
  [-191.8, 200, -186.1, 205.2, 7], [-231.2, 219.4, -225.6, 222.5, 7.6], [-215.5, 219.4, -209.8, 222.5, 7.6],
];
const west = (x) => x < -183.2 && x > -236;   // stands level with the terrace
const baseAt = (x) => (west(x) ? UP : 0.55);
const eaveAt = (x, z) => (TALL.find((r) => inR(r, x, z)) || [0, 0, 0, 0, 6.8])[4];

let seed = 77;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const lit = () => pickGlass('rect', rnd, 0.42);
const lifted = (F, dy, w = 0) => Object.assign(Object.create(Object.getPrototypeOf(F)), F, { y: F.y + dy, x: F.x + F.nx * w, z: F.z + F.nz * w });

export function buildCraven(B, T) {
  const s = G.stone(), t = G.trim(), real = DOORS.map(([x, z]) => { const big = (z > 241 && z < 242) || Math.abs(x + 181.6) < 0.1; return { x, z, w: big ? 2.4 : 1.5, h: big ? 3.5 : 2.6, arch: true }; });
  T.wins = [];
  const wins = [1, 2, 3].flatMap((f) => plan.windows[f].map((w) => [f, ...w]));
  const inside = (x, z) => { let c = false; for (const r of plan.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, zi] = r[i], [xj, zj] = r[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; } return c; };
  const roofs = roofList();
  const covered = (x, z, top) => roofs.some((r) => inR(r.w, x, z, 0.3) && Math.abs(r.top - top) < 1.6);
  for (const ring of RINGS) for (let i = 0; i < ring.length; i++) {
    let a = ring[i], c = ring[(i + 1) % ring.length];
    if (Math.hypot(a[0] - c[0], a[1] - c[1]) < 0.12) continue;
    let F = frame(a, c); const m0 = F.at(F.L / 2, 0, -0.3);
    if (!inside(m0[0], m0[2])) { [a, c] = [c, a]; F = frame(a, c); }
    const L = F.L, m = F.at(L / 2, 0, -0.4), base = baseAt(m[0]), eave = eaveAt(m[0], m[2]);
    F.y = base;
    const gate = inR(GATE, m[0], m[2], 0.05), ef = west(m[0]) && m[2] < 224.6 && m[0] < -183.2;
    if (gate) { gateFace(T, F, eave); } else {
      const holes = Math.abs(a[1] - FRONT) < 0.4 && Math.abs(c[1] - FRONT) < 0.4 ? [E_DOOR, F_DOOR].map((x) => (x - F.x) / F.rx).filter((u) => u > 1 && u < L - 1) : [];
      const own = real.map((d) => ({ d, u: (d.x - F.x) * F.rx + (d.z - F.z) * F.rz })).filter(({ d, u }) => Math.abs((d.x - F.x) * F.nx + (d.z - F.z) * F.nz) < 0.75 && u > d.w / 2 + 0.2 && u < L - d.w / 2 - 0.2 && d.y === undefined).sort((p, q) => p.u - q.u);
      for (const { d, u } of own) { const p = F.at(u); Object.assign(d, { x: p[0], z: p[2], y: groundHeight(...F.at(u, 0, 1.2).filter((_, i) => i !== 1)) + 1e-4, nx: F.nx, nz: F.nz }); }
      if (own.length) { const D = lifted(F, own[0].d.y - F.y), A = own.map(({ d, u }) => [u, d.w, d.h]); F.quad(T, s, 0, L, -base, D.y - base); archWall(T, D, s, 0, L, base + eave - D.y, A); for (const { d, u } of own) { for (let k = 0; k < 3; k++) archBand(T, D, t, u, 0, d.w + k * 0.28, d.h + k * 0.16, 0.14, k ? 0 : -0.5, 0.12 + k * 0.08); wallLantern(T, D, u + d.w / 2 + 0.7, 2.4); frontDoor(B, D, { ...d, u }); } }
      else if (holes.length) { F.quad(T, s, 0, L, -base, 0); archWall(T, F, s, 0, L, eave, holes.sort((p, q) => p - q).map((u) => [u, 1.5, 2.45])); } else F.quad(T, s, 0, L, -base, eave);
      let u0 = 0;
      for (const [p, q] of [...holes.map((u) => [u - 1.1, u + 1.1]), ...own.map(({ d, u }) => [u - d.w / 2 - 0.3, u + d.w / 2 + 0.3]), [L, L]]) { // limestone base, broken at the doors
        if (p > u0 + 0.05) { F.box(T, t, u0, p, 0.0, 0.16, 0, 0.12); F.box(T, t, u0, p, 0.72, 0.86, 0, 0.1); }
        u0 = q;
      }
      solid(B, F, L, base, eave, ef, holes, own);
      for (const u of holes) entrance(B, T, F, u);
      if (ef && m[0] < -184.2) lining(T, F, L, eave, holes, wins, [L + 0.3, -0.3].map((u) => { const q = F.at(u, 0, -0.3); return inside(q[0], q[2]) ? WALL : 0; }));
    }
    F.box(T, t, 0, L, eave - 0.14, eave - 0.02, 0, 0.1);
    // battlements where no roof comes down to the wall
    const bay = Math.abs(F.rx) < 0.98 && Math.abs(F.rz) < 0.98;
    const q = F.at(L / 2, 0, -0.6);
    if (bay || !covered(q[0], q[2], base + eave)) crenels(T, F, 0, L, eave, { h: 0.45 });
    const signs = gate ? [] : [...(Math.abs(a[1] - FRONT) < 0.4 && Math.abs(c[1] - FRONT) < 0.4 ? [E_DOOR, F_DOOR].map((x) => [(x - F.x) / F.rx, 3.3]) : []), ...real.filter((d) => d.y !== undefined && Math.abs((d.x - F.x) * F.nx + (d.z - F.z) * F.nz) < 0.1).map((d) => [(d.x - F.x) * F.rx + (d.z - F.z) * F.rz, d.y - base + d.h + 0.85])].filter(([u]) => u > 0.8 && u < L - 0.8);
    // windows, exactly where the plans have them
    for (const [f, x, z, nx, nz, w, n] of wins) {
      const u = (x - F.x) * F.rx + (z - F.z) * F.rz, off = (x - F.x) * F.nx + (z - F.z) * F.nz;
      if (Math.abs(off) > 0.2 || u - w / 2 < 0.05 || u + w / 2 > L - 0.05 || nx * F.nx + nz * F.nz < 0.9 || (n === 1 && (u < 0.7 || u > L - 0.7) && !bay)) continue;
      if (gate && f === 1) continue;
      if (f === 1 && DOORS.some((d) => Math.hypot(d[0] - x, d[1] - z) < 2.4)) continue;
      const stair = F.nz < -0.9 && (Math.abs(x + 198.6) < 1.1 || x < -232.4) && west(x);  // landing windows sit between the floors
      const y = 0.96 + (f - 1) * ST + (stair ? -0.35 : 0.78), h = stair && x < -232 ? 2.45 : f === 1 ? 1.65 : 1.5;
      if (y + h > eave - 0.05 && !(eave === 7.6)) { if (f === 3 && x > -233) dormer(T, F, u, eave, y, w, n, h); continue; }
      mullioned(T, F, u, y, w, h, n, lit, { cusp: f === 1 && n > 2, transom: h > 2 ? 0.62 : 0 });
    }
    for (const [u, y] of signs) hang(T, F, 'Craven', u, y, T.wins, eave - 0.2, 4.5);
  }
  roofs.forEach((r) => drawRoof(T, r));
  // flat leads behind the parapets and over the bays
  const sh = new THREE.Shape(plan.rings[0].map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of plan.rings.slice(1)) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const deck = new THREE.ShapeGeometry(sh), P = deck.attributes.position, I = deck.index;
  for (let i = 0; i < I.count; i += 3) {
    const v = [0, 1, 2].map((k) => [P.getX(I.getX(i + k)), 0.55 + 6.74, -P.getY(I.getX(i + k))]), X = -183.2, out = []; // houses E and F have rooms up to the slates
    v.forEach((p, k) => { const q = v[(k + 1) % 3]; if (p[0] >= X) out.push(p); if ((p[0] - X) * (q[0] - X) < 0) { const f = (X - p[0]) / (q[0] - p[0]); out.push([X, p[1], p[2] + (q[2] - p[2]) * f]); } });
    if (out.length > 2) T.poly(G.lead(), out);
  }
  T.poly(G.lead(), [[-192.5, UP + 12.5, 267.2], [-183.2, UP + 12.5, 267.2], [-183.2, UP + 12.5, 258.1], [-192.5, UP + 12.5, 258.1]]);        // house X's flat tower
  T.poly(G.lead(), [[-206, UP + 6.78, 210.5], [-206.96, UP + 6.78, 209.6], [-208.94, UP + 6.78, 209.6], [-209.9, UP + 6.78, 210.5]].reverse()); // the bay of house E
  // stone faces where a taller part stands above its neighbour's roof
  const step = frame([-200.52, 210.4], [-200.52, 220.2], UP); step.quad(T, s, 0, step.L, 6.4, 10);
  for (const [x0, z0, x1, z1] of [[-174.2, 208.6, -165.3, 226.4], [-130.4, 212.1, -121.4, 226.8], [-105.4, 214.7, -96.8, 225.2]]) T.box(s, x0 + 0.02, 0.55 + 6.7, z0 + 0.02, x1 - 0.02, 0.55 + 9.95, z1 - 0.02);
  T.box(s, -236.7, 0, 212.2, -235.72, UP + 6.7, 220.2);              // closing piece against Crowell
  details(T);
  gateway(B, T);
  // the other houses: rooms on two floors, laid out like the rest of the campus
  const W = T.wins; T.wins = null;
  for (const [mine, name] of [[(x) => x < -183.2, 'Craven Quad, Houses X to AA'], [(x) => x >= -183.2, 'Craven Quad, Houses A to D and R to V']]) {
    const doors = real.filter((d) => d.y !== undefined && mine(d.x)); T.entries.push(...doors);
    new Interior({ sheet: ['Craven'], name, kind: 'dorm', pts: plan.rings[0], holes: plan.rings.slice(1), doors, wins: W, Y: mine(-200) ? [0.12, 2.95, 5.7, UP + 6.7] : [0.12, 4.71, 7.25], skip: (x, z) => !mine(x) || (x < -183.2 && z < 224.7) || inR(GATE, x, z, 0.1) });
  }
  houses(B);
}

// ---------------------------------------------------------------- walls
function solid(B, F, L, base, eave, thin, holes, own = []) {
  const d = thin ? WALL : 0.5, put = (u0, u1, y0, y1) => {
    if (u1 - u0 < 0.02) return;
    const p = F.at((u0 + u1) / 2, 0, -d / 2), l = u1 - u0;
    if (Math.abs(F.rx) > 0.99 || Math.abs(F.rz) > 0.99) { const hx = Math.abs(F.rx) > 0.5 ? l / 2 : d / 2, hz = Math.abs(F.rx) > 0.5 ? d / 2 : l / 2; B.block(p[0] - hx, y0, p[2] - hz, p[0] + hx, y1, p[2] + hz, true, 'stone'); } else B.oblock(p[0], p[2], l, d, Math.atan2(-F.rz, F.rx), y0, y1, true, 'stone');
  };
  let u = 0;
  for (const { d: e, u: c } of own) { put(u, c - e.w / 2, 0, base + eave); put(c - e.w / 2, c + e.w / 2, e.y + e.h, base + eave); u = c + e.w / 2; }
  for (const h of holes) { put(u, h - 0.75, 0, base + eave); put(h - 0.75, h + 0.75, base + 2.4, base + eave); u = h + 0.75; }
  put(u, L, 0, base + eave);
}
// plaster inside the outer walls of the walk-in houses, with the windows seen from the rooms
// (`past`: how far it runs on at either end, to meet the next wall's plaster where the building turns outwards)
function lining(T, F, L, eave, holes, wins, [e0, e1]) {
  const I = Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.rx * L - F.nx * WALL, z: F.z + F.rz * L - F.nz * WALL, rx: -F.rx, rz: -F.rz, nx: -F.nx, nz: -F.nz }), m = inner();
  const H = Math.max(eave, 7.4), hs = holes.map((u) => L - u).sort((a, b) => a - b).map((u) => [u, 1.5, 2.45]);
  if (hs.length) archWall(T, I, m.white, -e0, L + e1, H, hs); else I.quad(T, m.white, -e0, L + e1, 0, H);
  for (const [f, x, z, nx, nz, w, n] of wins) {
    const u = L - ((x - F.x) * F.rx + (z - F.z) * F.rz), off = (x - F.x) * F.nx + (z - F.z) * F.nz;
    if (f === 3 || Math.abs(off) > 0.2 || u < 0.3 || u > L - 0.3 || nx * F.nx + nz * F.nz < 0.9) continue;
    const y = 0.96 + (f - 1) * ST + 0.8;
    I.quad(T, m.night, u - w / 2, u + w / 2, y, y + 1.45, 0.02);
    for (let i = 0; i <= n; i++) I.box(T, m.frame, u - w / 2 + i * w / n - 0.04, u - w / 2 + i * w / n + 0.04, y, y + 1.45, 0, 0.05);
    for (const yy of [y - 0.05, y + 0.7, y + 1.42]) I.box(T, m.frame, u - w / 2 - 0.05, u + w / 2 + 0.05, yy, yy + 0.05, 0, yy < y ? 0.14 : 0.05);
  }
}
// moulded limestone arch flush in the wall, an oak door with a lantern above it, one stone step
function entrance(B, T, F, u) {
  const t = G.trim(), w = 1.5, h = 2.45;
  archBand(T, F, t, u, 0, w, h, 0.12, -WALL, 0.05); archBand(T, F, t, u, 0, w + 0.24, h + 0.14, 0.14, 0, 0.12); archBand(T, F, t, u, 0, w + 0.52, h + 0.3, 0.1, 0, 0.2);
  F.box(T, t, u - 1.05, u + 1.05, 0, 0.08, 0, 1.0);
  archBand(T, F, t, u, 0, w - 0.12, h - 0.06, 0.06, -0.46, -0.38); // the stop it shuts against
  // the leaf: oak boards with six leaded panes above, hung at the inner face of the wall and opening into the lobby
  addDoor(B, { at: F.at(u + w / 2 - 0.02, 0, -0.5), y: F.y + 0.08, shut: Math.atan2(F.rz, -F.rx), swing: -1.54, w: w - 0.04, h: h - 0.14, name: 'the front door', reach: 2.8, build(g) {
    const L = new Batch(), W = w - 0.04, c = W / 2;
    for (const [K, k] of [[frame([0, 0.03], [W, 0.03]), 1], [frame([W, -0.03], [0, -0.03]), -1]]) {
      archFill(L, K, G.oak(), c, 0, W, h - 0.14, 0);
      for (const x of [-0.36, 0, 0.36]) { for (const y of [1.18, 1.56]) K.quad(L, pickGlass('rect', () => 0, 1), c + x - 0.14, c + x + 0.14, y, y + 0.33, 0.012); K.box(L, G.door(), c + x - 0.14, c + x + 0.14, 0.22, 0.95, 0, 0.02); }
      K.box(L, G.iron(), c + k * 0.6 - 0.05, c + k * 0.6 + 0.05, 0.95, 1.2, 0, 0.05); K.box(L, G.iron(), c - 0.6, c + 0.6, 1.02, 1.08, 0.03, 0.08);
    }
    L.emit({ scene: g });
  } });
  wallLantern(T, F, u, h + 0.75);
}
// Stone dormer standing flush on the wall, sized round its window
function dormer(T, F, u, eave, y, w, n, h) {
  const s = G.stone(), t = G.trim(), r = w / 2 + 0.55, k = 1.15, side = y + h + 0.25 - eave, top = side + r * k, slope = 1.2, D = lifted(F, 0, 0.03);
  const p = (a, yy, d) => D.at(u + a, eave + yy, d), wb = -side / slope, tb = -top / slope;
  T.poly(s, [p(-r, -0.1, 0), p(r, -0.1, 0), p(r, side, 0), p(0, top, 0), p(-r, side, 0)]);
  T.poly(s, [p(-r, 0, 0), p(-r, side, 0), p(-r, side, wb)]); T.poly(s, [p(r, 0, 0), p(r, side, wb), p(r, side, 0)]);
  T.poly(G.slate(), [p(r, side, 0), p(r, side, wb), p(0, top, tb), p(0, top, 0)]); T.poly(G.slate(), [p(-r, side, wb), p(-r, side, 0), p(0, top, 0), p(0, top, tb)]);
  coping(T, p, r, side, top);
  mullioned(T, D, u, y, w, h, n, lit);
}
function coping(T, p, r, y0, y1) {
  const t = G.trim();
  for (const q of [-1, 1]) {
    const a = [p(q * (r + 0.1), y0 - 0.12, 0.1), p(0, y1, 0.1), p(0, y1 + 0.2, 0.1), p(q * (r + 0.1), y0 + 0.08, 0.1)]; T.poly(t, q < 0 ? a : a.reverse());
    const b = [p(q * (r + 0.1), y0 + 0.08, 0.1), p(0, y1 + 0.2, 0.1), p(0, y1 + 0.2, -0.3), p(q * (r + 0.1), y0 + 0.08, -0.3)]; T.poly(t, q < 0 ? b : b.reverse());
  }
}

// ---------------------------------------------------------------- roofs
function roofList() {
  const R = (w, dir, eave, pitch, ends, o = {}) => ({ w, dir, pitch, ends, top: baseAt((w[0] + w[2]) / 2) + eave, ...o });
  return [
    R([-235.7, 210.4, -200.5, 220.2], 'x', 6.8, 1.2, [true, false]),                    // house F and the bay of house E
    R([-200.5, 210.4, -197.2, 220.2], 'x', 10, 1.1, [true, false]),                     // house E: stair bay, then the taller range
    R([-197.2, 210.4, -183.2, 220.2], 'x', 10, 1.25, [true, true]),
    R([-194.65, 205.2, -186.17, 215.3], 'z', 10, 1.25, [true, false]),                  // the gabled wing towards the lawn
    R([-191.7, 200.6, -186.2, 205.4], 'z', 7, 1.5, [true, false]),                      // room E205 over the archway
    R([-231.1, 215.3, -225.75, 221.8], 'z', 7.6, 1.5, [false, true]), R([-215.3, 215.3, -209.9, 221.8], 'z', 7.6, 1.5, [false, true]),
    R([-207.2, 219, -196.9, 267.2], 'z', 6.8, 1.15, [false, true]), R([-207.2, 262, -201.2, 271.2], 'z', 6.8, 1.15, [false, true]),  // AA, Z, Y
    R([-183.2, 210.4, -174.2, 220.2], 'x', 10, 1.25, [false, false]), R([-174.2, 208.6, -165.3, 226.4], 'z', 10, 1.2, [true, true]), // D
    R([-165.3, 214.7, -130.4, 225.2], 'x', 6.8, 1.2, [false, false]), R([-130.4, 212.1, -121.4, 226.8], 'z', 10, 1.2, [true, true]), // D, C
    R([-121.4, 214.7, -105.4, 225.2], 'x', 6.8, 1.2, [false, false]), R([-105.4, 214.7, -96.8, 225.2], 'x', 10, 1.2, [true, true]), // B
    R([-96.8, 214.7, -92.4, 222], 'x', 10, 1.0, [false, true]),
    R([-108.75, 222, -98.3, 246.7], 'z', 6.8, 1.15, [false, true]), R([-105.3, 240, -98.4, 252], 'z', 6.8, 1.15, [false, true]),     // A
    R([-162.9, 222, -152.75, 262], 'z', 6.8, 1.15, [false, true]), R([-182.5, 259.1, -150.9, 269.1], 'x', 6.8, 1.15, [false, true]), // R to U
  ];
}
function drawRoof(T, r) {
  const R = gable(T, r.w, r.top, { dir: r.dir, pitch: r.pitch, ends: r.ends, attic: false, finial: false, gutter: west((r.w[0] + r.w[2]) / 2) ? G.copper() : null });
  if (R.len > 22 && r.w[0] > -209) for (let u = 9; u < R.len - 6; u += 17) { const q = R.S.at(u, 0, -R.span / 2 + 1.2); chimney(T, q[0], q[2], r.top + R.rise * 0.55, r.top + R.rise + 1.2, R.alongX); }
}
// the pieces picked out by hand from the photograph
function details(T) {
  const s = G.stone(), t = G.trim();
  // house E, stair bay: a gable carrying the top landing window
  const A = frame([-196.95, FRONT], [-200.55, FRONT], UP); dormer(T, A, 1.8, 10, 10.35, 1.3, 2, 1.35);
  // the lawn wing: three lights and a slit in its gable, blank wall below, a flat-headed dormer on the return
  const N = frame([-186.17, 205.2], [-194.65, 205.2], UP), m = N.L / 2;
  mullioned(T, N, m, 10.9, 2.0, 1.5, 3, lit);
  N.quad(T, G.iron(), m - 0.1, m + 0.1, 13.4, 14.4, 0.02); for (const q of [-0.17, 0.17]) N.box(T, t, m + q - 0.07, m + q + 0.07, 13.3, 14.5, 0, 0.05);
  const W = frame([-194.65, 205.2], [-194.65, 210.4], UP);
  W.box(T, s, 0, 0.7, 10, 11.2, -0.8, 0.02, true); W.box(T, t, -0.06, 0.76, 11.2, 11.34, -0.86, 0.1, true);
  // lead boxes: flat dormers over the bay of house E
  for (const [x, w] of [[-207.95, 1.5]]) {
    const D = frame([x + w / 2 + 0.25, FRONT + 0.75], [x - w / 2 - 0.25, FRONT + 0.75], UP);
    D.box(T, G.lead(), 0, D.L, 7.3, 9.2, -2.2, 0); D.box(T, G.lead(), -0.12, D.L + 0.12, 9.2, 9.32, -2.3, 0.15, true); mullioned(T, D, D.L / 2, 7.95, w, 1.05, 2, lit);
  }
  // copper downpipes and their hopper heads
  for (const x of [-200.35, -211.15, -225.6, -228.95]) { const K = frame([x + 1, FRONT], [x - 1, FRONT], UP); K.box(T, G.copper(), 0.94, 1.06, 0.1, 6.2, 0, 0.13); K.box(T, G.copper(), 0.82, 1.18, 6.2, 6.6, 0, 0.26); }
  T.box(s, -235.5, UP + 10.4, 212.9, -234.5, UP + 14.6, 214.5); T.box(t, -235.6, UP + 14.6, 212.8, -234.4, UP + 14.85, 214.6); // stack on the gable towards Crowell
  // chimneys: one round stack on the ridge between the houses, two broad square ones towards the arch
  const y = UP + 6.8 + 5.9;
  T.box(s, -210.4, y - 1.6, 214.7, -209.4, y + 0.9, 215.9); T.box(t, -210.5, y + 0.9, 214.6, -209.3, y + 1.05, 216);
  octagon(T, t, -209.9, 215.3, 0.5, y + 1.05, y + 1.45, 0.4); octagon(T, s, -209.9, 215.3, 0.4, y + 1.45, y + 4.1); octagon(T, t, -209.9, 215.3, 0.48, y + 4.1, y + 4.5, 0.48, G.lead());
  for (const [x, z, h, r] of [[-186.75, 208.6, 18.4, 0.85], [-187.3, 217.2, 18.2, 0.65]]) { T.box(s, x - r * 0.7, UP + 9, z - r, x + r * 0.7, UP + h, z + r); T.box(t, x - r * 0.7 - 0.12, UP + h, z - r - 0.12, x + r * 0.7 + 0.12, UP + h + 0.3, z + r + 0.12); }
  // buttresses clasping the archway's outer corners
  const E = frame([-186.2, 200.6], [-191.7, 200.6], UP); buttress(T, E, E.L - 0.35, 5.2, { w: 0.7, d: 0.5 }); buttress(T, E, 0.35, 5.2, { w: 0.7, d: 0.5 });
  const V = frame([-191.7, 200.6], [-191.7, 205.2], UP); buttress(T, V, 0.35, 5.2, { w: 0.7, d: 0.4 });
}

// ---------------------------------------------------------------- the archway under room E205
const ARCH = (F) => (Math.abs(F.nz) > 0.5 ? [F.L / 2, 2.6, 3.7] : [(GATE[4] - F.z) / F.rz, 2.2, 3.5]);
function gateFace(T, F, eave) {
  const s = G.stone(), t = G.trim();
  if (F.L < 3) return;
  const [u, w, h] = ARCH(F);
  F.quad(T, s, 0, F.L, -UP, 0); archWall(T, F, s, 0, F.L, eave, [[u, w, h]]);
  for (let k = 0; k < 3; k++) archBand(T, F, t, u, 0, w + k * 0.3, h + k * 0.17, 0.15, k ? 0 : -WALL, 0.06 + k * 0.07);
  F.box(T, t, 0, Math.max(0.05, u - w / 2 - 0.5), 0.72, 0.86, 0, 0.1);
  if (Math.abs(F.nz) < 0.5) F.box(T, G.copper(), 0, F.L, eave - 0.1, eave + 0.04, 0, 0.24);
  // two lights in the gable, for the room under the roof
  if (F.nz < -0.5) mullioned(T, F, u, 8.05, 1.3, 1.5, 2, lit);
}
function gateway(B, T) {
  const [x0, z0, x1, z1] = GATE, s = G.stone(), t = G.trim(), d = WALL, y = UP;
  for (const [a, b] of [[[x0, z0], [x1, z0]], [[x0, z1], [x0, z0]], [[x1, z0], [x1, z1]]]) {
    const F = frame(a, b, y);                                   // inner faces look into the passage
    const I = lifted(F, 0, F.nz > 0 || F.nx * ((x0 + x1) / 2 - F.x) > 0 ? d : -d), ns = Math.abs(F.nz) > 0.5, u = ns ? F.L / 2 : (GATE[4] - F.z) / F.rz, w = ns ? 2.6 : 2.2, h = ns ? 3.7 : 3.5;
    archWall(T, I, s, 0, F.L, 3.95, [[u, w, h]]);
    for (const [p, q] of [[0, u - w / 2], [u + w / 2, F.L]]) { const m = I.at((p + q) / 2, 0, -d / 2), hx = ns ? (q - p) / 2 : d / 2, hz = ns ? d / 2 : (q - p) / 2; B.block(m[0] - hx, y, m[2] - hz, m[0] + hx, y + 4, m[2] + hz, true, 'stone'); }
  }
  T.poly(t, [[x0, y + 3.95, z0], [x1, y + 3.95, z0], [x1, y + 3.95, z1], [x0, y + 3.95, z1]]);
  B.block(x0, y + 3.7, z0, x1, y + 4.1, z1, true, 'stone');
  // the wing's own wall at the back of the passage
  const K = frame([x1, z1 + 0.02], [x0, z1 + 0.02], y); K.quad(T, s, 0, K.L, 0, 3.95); T.box(inner().white, x0, y, z1 + 0.05, x1, y + 3.86, z1 + d); B.block(x0, y, z1, x1, y + 3.86, z1 + d, true, 'stone');
  // outer walls of the room above
  for (const [a, b, c, e] of [[x0, z0, x1, z0 + d], [x0, z0, x0 + d, z1], [x1 - d, z0, x1, z1]]) B.block(a, y + 4, b, c, y + 7, e, true, 'stone');
  T.poly(G.flag(), [[x0, y + 0.04, z1], [x1 + 0.8, y + 0.04, z1], [x1 + 0.8, y + 0.04, z0], [x0, y + 0.04, z0]]);
  T.box(G.lantern(), -189.1, y + 2.95, 202.8, -188.8, y + 3.3, 203.1); T.box(G.iron(), -188.97, y + 3.3, 202.93, -188.93, y + 3.95, 202.97);
  B._lights = [...(B._lights || []), [-188.95, y + 2.7, 203]];
  // the strip of made ground between the wing and the terrace wall
  T.box(s, x1 - 0.05, 0, z1, -185.4, y + 0.35, FRONT); T.box(t, x1 - 0.05, y + 0.35, z1 - 0.05, -185.3, y + 0.48, FRONT + 0.05); B.block(x1, 0, z1, -185.4, y + 0.48, FRONT, false, 'stone');
}

// ================================================================ inside houses E and F
let M_ = null;
const inner = () => (M_ ||= {
  white: mat('#efece2', { roughness: 0.9 }), brick: surface('ybrick', { color: '#ecdfbe', scale: 0.95, variation: 0.12 }), ceil: mat('#f4f3ee', { roughness: 0.95 }),
  terrazzo: surface('marble', { color: '#d6d0c6', scale: 0.6, physical: { clearcoat: 0.7, clearcoatRoughness: 0.15 } }), tile: surface('marble', { color: '#b9c6c8', scale: 1.4 }),
  step: surface('marble', { color: '#6a6a6a', scale: 1 }), door: surface('oakgrain', { color: '#cda67c', scale: 1.0, object: true, variation: 0, physical: { clearcoat: 0.25, clearcoatRoughness: 0.4 } }), frame: mat('#4a4d50', { roughness: 0.5 }),
  boards: surface('oakfloor', { color: '#f0dcc0' }), pane: new THREE.MeshStandardMaterial({ color: '#cfe6ea', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }), frost: new THREE.MeshStandardMaterial({ color: '#f2f8fa', transparent: true, opacity: 0.6, roughness: 0.8, depthWrite: false, side: THREE.DoubleSide }),
  blue: mat('#1f6f8f', { roughness: 0.6 }), strip: glow('#f4faff', 3), night: new THREE.MeshStandardMaterial({ color: '#141c2c', roughness: 0.12, metalness: 0.4 }), steel: mat('#9aa0a4', { roughness: 0.35, metalness: 0.7 }),
});
const CZ = [214.97, zOut(216.33)];                                    // the long corridor
// stairs: [x of the up flight, x of the second flight], z of the half landing's edge and of the corridor end
const STAIRS = {
  E: { x0: -199.77, x1: -197.48, z0: 210.95, zl: 212.45, z1: 214.9 },
  F: { x0: -235.1, x1: -232.8, z0: 210.95, zl: 211.95, z1: 214.63 },
};
const ENTRY = { x0: -224.27, x1: -222.6, z0: 210.95, z1: 214.5 };
const AREA = [[-235.15, 210.95, -183.7, 220.32], [-209.3, 209.9, -206.5, 210.95], [-230.6, 220.32, -226.2, 221.3], [-214.8, 220.32, -210.4, 221.3], [-206.75, 220.32, -197.4, 224.1], [-194.1, 205.75, -186.7, 210.95]];

function houses(B) {
  const T = new (B._T.constructor)(), m = inner();
  const box = (mt, x0, y0, z0, x1, y1, z1, o = {}) => { T.box(mt, x0, y0, z0, x1, y1, z1); if (o.solid !== false) B.block(x0, y0, z0, x1, y1, z1, o.occlude !== false, o.surf); };
  const holes = (f) => [
    ...(f === 1 ? [[ENTRY.x0, ENTRY.z0, ENTRY.x1, ENTRY.z1], [STAIRS.E.x0, STAIRS.E.z0, STAIRS.E.x1, 214.05]] : []),
    ...(f > 1 ? Object.values(STAIRS).map((s) => (f === 3 ? [(s.x0 + s.x1) / 2, s.z0, s.x1, s.z1] : [s.x0, s.z0, s.x1, s.z1])) : []),
  ];
  for (const f of [1, 2, 3]) {
    const y = FLOOR[f], areas = f === 2 ? [...AREA, [-191.15, 201.15, -186.75, 205.75]] : AREA;
    // floors, cut round the stairwells
    for (const a of areas) for (const [x0, z0, x1, z1] of cut(a, holes(f))) { T.box(m.ceil, x0, y - 0.3, z0, x1, y - 0.02, z1); T.poly(m.terrazzo, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]); B.block(x0, y - 0.3, z0, x1, y, z1, true, 'tile'); }
    B.zone(-235.2, 201, -183.6, 224.2, 'tile', y - 0.4, y + 2.6);
    // walls straight from the plan
    for (let [x0, z0, x1, z1] of plan.walls[f]) {
      if (outer(x0, z0, x1, z1)) continue;
      const kept = trim(x0, z0, x1, z1); if (!kept) continue; [x0, z0, x1, z1] = kept;
      const shaft = Object.values(STAIRS).some((s) => x1 > s.x0 - 0.8 && x0 < s.x1 + 0.8 && z1 > s.z0 && z0 < 215.1);
      if (f === 1 && inR([STAIRS.E.x0, 210.9, STAIRS.E.x1, 214.9], (x0 + x1) / 2, (z0 + z1) / 2)) continue; // the cupboard under the stair
      if (f === 1 && inR([-235.2, 210.9, -232.85, 214.9], (x0 + x1) / 2, (z0 + z1) / 2)) continue;
      if (f === 3 && !shaft) { z0 = Math.max(z0, 214.75); z1 = Math.min(z1, 217.1); if (z1 - z0 < 0.03) continue; }
      const hall = (z1 > CZ[0] - 0.12 && z1 < CZ[0] + 0.1) || (z0 > CZ[1] - 0.12 && z0 < CZ[1] + 0.1);
      const low = f === 1 && x1 > -224.8 && x0 < -222.2 && z0 < 214.9 || f === 1 && x1 > -200.7 && x0 < -196.6 && z0 < 214.9;
      const y0 = low ? UP : y, top = y + CEIL;
      if (f === 3 && x0 < -200 && z0 < 213.4) { // under the slope of the roof
        const zc = 213.35, at = (z) => UP + 6.75 + (z - 210.4) * 1.2;
        const L = frame([x0, z1], [x1, z1]), zs = [Math.max(z0, 210.95), Math.min(z1, zc)];
        for (const [x, s] of [[x0, -1], [x1, 1]]) { const v = [[x, y0, zs[0]], [x, y0, zs[1]], [x, at(zs[1]), zs[1]], [x, at(zs[0]), zs[0]]]; T.poly(m.white, s < 0 ? v : v.reverse()); }
        void L; if (z1 > zc) box(m.white, x0, y0, zc, x1, top, z1); B.block(x0, y0, z0, x1, top, Math.min(z1, zc), true); continue;
      }
      box(m.white, x0, y0, z0, x1, top, z1);
      if (hall && z0 < 215) T.poly(m.brick, [[x0, y0, z1 + 0.006], [x1, y0, z1 + 0.006], [x1, top, z1 + 0.006], [x0, top, z1 + 0.006]]);
      else if (hall) T.poly(m.brick, [[x1, y0, z0 - 0.006], [x0, y0, z0 - 0.006], [x0, top, z0 - 0.006], [x1, top, z0 - 0.006]]);
    }
    for (const [x0, z0, x1, z1] of plan.partitions[f]) if (f < 3 && z0 > 216.5 && !inWashroom(f, (x0 + x1) / 2, z0, zOut) && !(z1 - z0 < 0.02 && Math.abs(x1 - x0 - 1.04) < 0.03)) { // (those are the heaters under the windows)
      const e = 0.02; box(m.steel, x0 - e, y + 0.1, z0 - e, x1 + e, y + 2, z1 + e, { occlude: false }); }
    doorways(B, T, f, box);
    lights(B, T, f);
  }
  // third floor: rooms stay shut, so close the wing corridor and the way through to house D
  const y3 = FLOOR[3];
  box(m.white, -191.2, y3, 214.8, -189.7, y3 + CEIL, 214.97); box(m.door, -190.95, y3, 214.97, -189.95, y3 + 2.1, 215.0, { solid: false });
  for (const f of [1, 3]) { box(m.white, f === 1 ? -185.3 : -184, FLOOR[f], CZ[0], f === 1 ? -185.1 : -183.8, FLOOR[f] + CEIL, CZ[1]); box(m.door, f === 1 ? -185.36 : -184.06, FLOOR[f], 215.4, f === 1 ? -185.3 : -184, FLOOR[f] + 2.1, 216.4, { solid: false }); }
  T.box(m.ceil, -235.15, y3 + CEIL, 213.75, -183.7, y3 + CEIL + 0.15, 217.5);
  B.block(-235.15, y3 + CEIL, 210.95, -183.7, y3 + CEIL + 0.3, 219.6, true);
  box(m.ceil, -191.15, FLOOR[2] + CEIL, 201.15, -186.75, FLOOR[3] - 0.02, 205.2); // ceiling of room E205
  stairs(B, T, box);
  entries(B, T, box);
  for (const c of COMMONS) glazing(B, T, box, c);
  furnishRooms(B, T, box); restrooms(B, T, FLOOR, CEIL, plan.walls, zOut);
  T.emit(B);
}
// anything lying in the thickness of the outer wall is drawn by the shell instead
function outer(x0, z0, x1, z1) {
  const c = [(x0 + x1) / 2, (z0 + z1) / 2];
  if (z1 < 206 && z0 > 205 && z1 - z0 < 0.8) return true;           // house E's wall behind the archway
  return plan.rings.some((ring) => ring.some((a, i, r) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) return false; const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, D = (x, z) => Math.abs((x - a[0]) * dz - (z - a[1]) * dx), u = (c[0] - a[0]) * dx + (c[1] - a[1]) * dz; return u > -0.6 && u < L + 0.6 && D(x0, z0) < 0.66 && D(x1, z1) < 0.66 && D(x0, z1) < 0.66 && D(x1, z0) < 0.66; }));
}
// keep a partition clear of the outer face of the building, so it never shows through the stone
function trim(...w) {
  const deep = (x, z) => {
    let c = false, d = 9;
    for (const r of plan.rings) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, az] = r[i], [bx, bz] = r[j], L2 = (bx - ax) ** 2 + (bz - az) ** 2 || 1, t = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / L2));
      if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c;
      d = Math.min(d, Math.hypot(x - ax - t * (bx - ax), z - az - t * (bz - az)));
    }
    return c && d > 0.3;
  };
  for (let n = 0; n < 60; n++) {
    const [a, b, c, d] = w; if (c - a < 0.03 || d - b < 0.03) return null;
    const bad = [[a, b], [a, d], [c, b], [c, d]].map((p) => !deep(...p));
    if (!bad.some(Boolean)) return w;
    const s = [bad[0] + bad[1], bad[0] + bad[2], bad[2] + bad[3], bad[1] + bad[3]], long = c - a > d - b ? [0, 2] : [1, 3], m = Math.max(...s);
    const k = long.find((i) => s[i] === m) ?? s.indexOf(m); w[k] += k < 2 ? 0.08 : -0.08;
  }
  return null;
}
function cut(a, holes) {
  let L = [a];
  for (const h of holes) L = L.flatMap((r) => (h[0] >= r[2] || h[2] <= r[0] || h[1] >= r[3] || h[3] <= r[1] ? [r] : [
    [r[0], r[1], Math.max(r[0], h[0]), r[3]], [Math.min(r[2], h[2]), r[1], r[2], r[3]],
    [Math.max(r[0], h[0]), r[1], Math.min(r[2], h[2]), Math.max(r[1], h[1])], [Math.max(r[0], h[0]), Math.min(r[3], h[3]), Math.min(r[2], h[2]), r[3]],
  ].filter((q) => q[2] - q[0] > 0.01 && q[3] - q[1] > 0.01)));
  return L;
}
function sign(text, w, h, bg, fg, px = 64) {
  const c = document.createElement('canvas'); c.width = 256; c.height = Math.round(256 * h / w);
  const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); g.fillStyle = fg; g.font = `700 ${px}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, c.height / 2 + 3);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.5 }));
}
// every door off the corridors: a steel frame, a lintel, an oak leaf (shut until Fergs opens it) and the room number beside it
function doorways(B, T, f, box) {
  const m = inner(), y = FLOOR[f];
  for (const [x, z, ax, side, w, name, blind] of plan.doors[f]) {
    if (f === 3 && ax === 'x') continue;
    const r = w / 2, along = ax === 'z', t = 0.09, P = (u, d) => (along ? [x + u, z + d * side] : [x + d * side, z + u]);
    const slab = (mt, u0, u1, d0, d1, y0, y1, o) => { const a = P(u0, d0), b = P(u1, d1); box(mt, Math.min(a[0], b[0]), y0, Math.min(a[1], b[1]), Math.max(a[0], b[0]), y1, Math.max(a[1], b[1]), o); };
    slab(along ? m.brick : m.white, -r, r, -t, t, y + 2.12, y + CEIL);
    for (const s of [-1, 1]) slab(m.frame, s * r - 0.03, s * r + 0.03, -t - 0.02, t + 0.02, y, y + 2.12, { solid: false });
    if (f === 3 || blind) slab(m.door, -r, r, -0.03, 0.03, y, y + 2.12);
    else if (x < -185 && !(f === 1 && x === -191.07)) { // (not the way into the lawn wing, nor to house D)
      const h = P(r - 0.03, 0), away = P(-r, 0), into = P(r - 0.03, 1), a = Math.atan2(-(away[1] - h[1]), away[0] - h[0]), o = Math.atan2(-(into[1] - h[1]), into[0] - h[0]);
      addDoor(B, { at: [h[0], 0, h[1]], y, shut: a, swing: Math.atan2(Math.sin(o - a), Math.cos(o - a)), w: w - 0.06, h: 2.1, name: name.replace(/T$/, '') || 'the door', build: (g) => leaf(g, w - 0.06, m.door) });
    }
    if (name) { const g = sign(name, 0.3, 0.17, '#1f6f9a', '#ffffff', 72), q = P(-r - 0.28, -t - 0.012); g.position.set(q[0], y + 1.5, q[1]); g.rotation.y = along ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2; B.scene.add(g); }
  }
}
// ---------------------------------------------------------------- doors that open
const addDoor = (B, { at, shut, swing, w, ...o }) => hangDoor(B, { leaves: [{ at: [at[0], at[2]], shut, swing, w }], ...o });
const slabMesh = (g, mt, x0, x1, y0, y1, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, d), mt); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0); o.castShadow = !mt.transparent; o.receiveShadow = true; g.add(o); };
function leaf(g, w, mt) { slabMesh(g, mt, 0, w, 0.01, 2.1, 0.045); for (const s of [-1, 1]) g.add(leverHandle(inner().steel, w - 0.075, 1.02, 0.0225, s)); }
// a lever on its round plate, on side s of a leaf whose hinge is at x 0
let leverGeo = null;
function leverHandle(mt, x, y, z, s) {
  if (!leverGeo) {
    const plate = new THREE.CylinderGeometry(0.027, 0.028, 0.009, 24).rotateX(Math.PI / 2).translate(0, 0, 0.0045), key = new THREE.CylinderGeometry(0.02, 0.021, 0.008, 20).rotateX(Math.PI / 2).translate(0, -0.085, 0.004);
    const path = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0, 0.035], [-0.006, 0, 0.05], [-0.03, 0, 0.055], [-0.115, -0.003, 0.05]].map((p) => new THREE.Vector3(...p)), false, 'centripetal');
    const bar = new THREE.TubeGeometry(path, 20, 0.0095, 10), end = new THREE.SphereGeometry(0.0095, 10, 8).translate(-0.115, -0.003, 0.05);
    leverGeo = mergeGeometries([plate, key, bar, end]);
  }
  const o = new THREE.Mesh(leverGeo, mt); o.position.set(x, y, z * s); if (s < 0) o.scale.z = -1; o.castShadow = o.receiveShadow = true; return o;
}
// A common room's front: panes from floor to ceiling in dark steel, with a glass door
function glazing(B, T, box, { x0, x1, door }) {
  const m = inner(), y = FLOOR[1], z = CZ[1], r = 0.5, top = 2.55, o = { occlude: false };
  const bar = (a, b, y0, y1, d = 0.04) => T.box(m.frame, a, y + y0, z - d, b, y + y1, z + d);
  box(m.white, x0, y + top, z - 0.08, x1, y + CEIL, z + 0.08); bar(x0, x1, top - 0.07, top, 0.05);
  for (const [a, b] of [[x0, door - r], [door + r, x1]]) {
    const n = Math.max(1, Math.round((b - a) / 1.25));
    bar(a, b, 0, 0.08); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; bar(x - 0.025, x + 0.025, 0, top); }
    const F = frame([a, z], [b, z], y); F.quad(T, m.pane, 0, F.L, 0.08, top); F.quad(T, m.frost, 0, F.L, 0.95, 1.1, 0.004);
    B.block(a, y, z - 0.05, b, y + CEIL, z + 0.05, false, 'tile');
  }
  bar(door - r, door + r, 2.12, 2.18); frame([door - r, z], [door + r, z], y).quad(T, m.pane, 0, 2 * r, 2.18, top); B.block(door - r, y + 2.12, z - 0.05, door + r, y + CEIL, z + 0.05, false);
  addDoor(B, { at: [door + r - 0.03, 0, z], y, shut: Math.PI, swing: Math.PI / 2, w: 2 * r - 0.06, h: 2.1, name: 'the common room', glass: true, build(g) {
    const w = 2 * r - 0.06, k = 0.05; slabMesh(g, m.pane, k, w - k, k, 2.1 - k, 0.012);
    for (const q of [[0, k, 0.01, 2.1], [w - k, w, 0.01, 2.1], [k, w - k, 0.01, 0.1], [k, w - k, 2.04, 2.1]]) slabMesh(g, m.frame, ...q, 0.05);
    slabMesh(g, m.steel, w - 0.14, w - 0.11, 0.8, 1.4, 0.14);
  } });
  const g = sign('COMMON ROOM', 1.1, 0.2, '#1f7ea0', '#ffffff', 30); g.position.set(door, y + top + 0.17, z - 0.09); g.rotation.y = Math.PI; B.scene.add(g);
}
function lights(B, T, f) {
  const m = inner(), y = FLOOR[f] + CEIL, zc = (CZ[0] + CZ[1]) / 2;
  T.box(m.strip, -234.5, y - 0.05, zc - 0.06, -186, y - 0.02, zc + 0.06);
  for (let x = -232; x < -185; x += 6.6) { const l = new THREE.PointLight('#f2f6ff', 5, 9, 1.5); l.position.set(x, y - 0.35, zc); B.scene.add(l); }
}
// Two flights round a half landing by the window; the lower flight starts at the corridor
function stairs(B, T, box) {
  const m = inner(), n = 10, R = ST / 2 / n, o = { occlude: false, surf: 'stone' };
  for (const [id, s] of Object.entries(STAIRS)) for (const f of [1, 2]) {
    const y = FLOOR[f], xm = (s.x0 + s.x1) / 2, run = (s.z1 - s.zl) / n;
    for (let i = 0; i < n; i++) {
      const z1 = s.z1 - i * run, ya = y + (i + 1) * R, z2 = s.zl + i * run, yb = y + ST / 2 + (i + 1) * R;
      box(m.step, s.x0, f === 1 ? y - 0.02 : ya - 0.3, z1 - run, xm, ya, z1, o); box(m.step, xm, yb - 0.3, z2, s.x1, yb, z2 + run, o);
    }
    box(m.step, s.x0, y + ST / 2 - 0.15, s.z0, s.x1, y + ST / 2, s.zl, { surf: 'stone' });
    for (const [z0, y0, z1, y1] of [[s.z1, y, s.zl, y + ST / 2], [s.zl, y + ST / 2, s.z1, y + ST]]) { // handrails either side of the well
      const L = Math.hypot(z1 - z0, y1 - y0), g = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, L, 8), m.steel); g.position.set(xm + (z0 > z1 ? -0.04 : 0.04), (y0 + y1) / 2 + 0.9, (z0 + z1) / 2); g.rotation.x = Math.atan2(z1 - z0, y1 - y0); B.scene.add(g);
    }
    const g = sign('EXIT STAIR ' + id, 0.5, 0.22, '#1f6f9a', '#ffffff', 34); g.position.set(s.x1 + 0.35, y + 1.65, 214.93); g.rotation.y = 0; if (id === 'E') { g.position.set(s.x1 + 0.6, y + 1.65, 215.0); } B.scene.add(g);
  }
  // sloped plaster under the roof above the end stair, flat over house E's
  const s = STAIRS.F, at = (z) => UP + 6.7 + (z - 210.4) * 1.2, y3 = FLOOR[3] + CEIL;
  T.poly(m.ceil, [[s.x0 - 0.1, at(210.9), 210.9], [s.x1 + 0.3, at(210.9), 210.9], [s.x1 + 0.3, y3, 213.5], [s.x0 - 0.1, y3, 213.5]]);
  T.poly(m.white, [[-235.08, FLOOR[3] - 0.3, 219.6], [-235.08, FLOOR[3] - 0.3, 210.9], [-235.08, at(210.9), 210.9], [-235.08, y3, 213.5], [-235.08, y3, 219.6]]);
  T.poly(m.ceil, [[STAIRS.E.x0, UP + 9.95, 210.9], [STAIRS.E.x1, UP + 9.95, 210.9], [STAIRS.E.x1, y3, 213.4], [STAIRS.E.x0, y3, 213.4]]);
}
// The two front doors open at lawn level; a few steps lead up to the first-floor corridor
function entries(B, T, box) {
  const m = inner(), o = { occlude: false, surf: 'stone' }, H = FLOOR[1] - UP;
  box(m.terrazzo, ENTRY.x0, UP - 0.1, 210.4, ENTRY.x1, UP + 0.05, ENTRY.z1, { surf: 'tile' }); box(m.terrazzo, STAIRS.E.x0, UP - 0.1, 210.4, STAIRS.E.x1, UP + 0.05, 214.05, { surf: 'tile' });
  for (let i = 0; i < 5; i++) box(m.step, ENTRY.x0, UP, ENTRY.z1 - (4 - i) * 0.3 - 0.3, ENTRY.x1, UP + H * (i + 1) / 5.0 - 0.001, ENTRY.z1 - (4 - i) * 0.3, o);
  const xm = (STAIRS.E.x0 + STAIRS.E.x1) / 2;
  for (let i = 0; i < 6; i++) box(m.step, xm, UP, 212.3 + i * 0.29, STAIRS.E.x1, UP + H * (i + 1) / 6 - 0.001, 212.59 + i * 0.29, o);
  box(m.white, xm - 0.06, UP, 212.45, xm, FLOOR[1] + 0.05, 214.9);                // side of the flight going up
  box(m.white, STAIRS.E.x0, UP, 212.45, xm - 0.06, FLOOR[1] - 0.02, 214.9);
  T.box(m.blue, ENTRY.x0, FLOOR[1] + CEIL - 0.4, 214.2, ENTRY.x1, FLOOR[1] + CEIL, 214.9); T.box(m.strip, ENTRY.x0, FLOOR[1] + CEIL - 0.42, 214.25, ENTRY.x1, FLOOR[1] + CEIL - 0.4, 214.33);
  // house names: a plaque by each front door, and lettering in the corridor facing it
  for (const [x, h] of [[F_DOOR, 'F'], [E_DOOR, 'E']]) {
    const p = sign(h, 0.42, 0.28, '#2a1e14', '#d8b878', 110); p.position.set(x + 1.5, UP + 1.6, FRONT - 0.03); p.rotation.y = Math.PI; B.scene.add(p);
    const q = sign('HOUSE ' + h, 1.7, 0.4, '#1f7ea0', '#e8f4f8', 40); q.position.set(x, FLOOR[1] + 1.9, CZ[1] - 0.13); q.rotation.y = Math.PI; B.scene.add(q);
    const l = new THREE.PointLight('#ffd8a0', 6, 9, 1.6); l.position.set(x, UP + 2.2, 212); B.scene.add(l);
  }
}

// ---------------------------------------------------------------- furniture
import { twinBed, desk, television, table, sofa, rug, furnish, M } from '../common.js';
// the rooms are boarded; corridors, stairs and common rooms are terrazzo
const BOARDS = {
  1: [[-232.68, 210.95, -224.5, 214.92], [-222.62, 210.95, -200.3, 214.92], [-218.4, 216.9, -210.9, 221.25], [-196.8, 210.95, -191.8, 214.92], [-190.3, 210.95, -185.2, 214.92], [-196.7, 216.9, -185.2, 220.3], [-194.1, 205.9, -186.7, 210.8]],
  2: [[-232.68, 210.95, -200.3, 214.92], [-235.1, 216.9, -226.9, 221.25], [-220, 216.9, -203, 221.25], [-196.8, 210.95, -191.3, 214.92], [-189.6, 210.95, -183.7, 214.92], [-196.7, 216.9, -183.7, 220.3], [-193.8, 206.7, -191.3, 210.8], [-189.6, 206.7, -186.7, 210.8]],
};
function furnishRooms(B, T, box) {
  const m = inner(), cols = ['#7a1a2a', '#1f4a6a', '#2e5a34', '#5a2a6a', '#b08a28', '#3a4a5a', '#283593'];
  for (const f of [1, 2]) for (const r of BOARDS[f]) for (const a of AREA) {
    const [x0, z0, x1, z1] = [Math.max(r[0], a[0]), Math.max(r[1], a[1]), Math.min(r[2], a[2]), Math.min(r[3], a[3])], y = FLOOR[f] + 0.006; if (x1 - x0 < 0.1 || z1 - z0 < 0.1) continue;
    T.poly(m.boards, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]); B.zone(x0, z0, x1, z1, 'wood', FLOOR[f] - 0.4, FLOOR[f] + 2.6);
  }
  let k = 0;
  for (const f of [1, 2]) for (const [name, x0, z0, x1, z1] of plan.clear[f]) {
    const y = FLOOR[f], w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; k++;
    const l = new THREE.PointLight('#ffe2b8', 2.4, 7, 1.6); l.position.set(cx, y + CEIL - 0.45, cz); B.scene.add(l);
    T.box(m.strip, cx - Math.min(0.65, w / 3), y + CEIL - 0.08, cz - 0.09, cx + Math.min(0.65, w / 3), y + CEIL - 0.01, cz + 0.09);
    if (/^F.*T$/.test(name)) continue; // fitted out in restroom.js
    if (/T$/.test(name)) { T.poly(m.tile, [[x0, y + 0.01, z1], [x1, y + 0.01, z1], [x1, y + 0.01, z0], [x0, y + 0.01, z0]]); continue; }
    if (name === 'F209') continue; // furnished below
    // twin beds with their heads to the window wall and desks along the sides, never in the way of the door
    const north = cz < 215, zw = north ? z0 : z1, s = north ? 1 : -1;
    const ways = plan.doors[f].map(([x, z, ax, side]) => (ax === 'z' ? [x - 0.6, Math.min(z, z + side * 1.5), x + 0.6, Math.max(z, z + side * 1.5)] : [Math.min(x, x + side * 1.3), z - 0.6, Math.max(x, x + side * 1.3), z + 0.6]));
    const taken = [...ways], fits = (a, b, hw, hd) => { const q = [a - hw, b - hd, a + hw, b + hd]; if (q[0] < x0 - 0.02 || q[2] > x1 + 0.02 || q[1] < z0 - 0.02 || q[3] > z1 + 0.02 || taken.some((e) => q[0] < e[2] && q[2] > e[0] && q[1] < e[3] && q[3] > e[1])) return false; taken.push(q); return true; };
    furnish(B, (F) => {
      const bedAt = (x, c) => { if (fits(x, zw + s * 1.1, 0.52, 1.06)) twinBed(F, x, zw + s * 1.1, north ? 0 : Math.PI, c); };
      const deskAt = (side, a) => { const x = side < 0 ? x0 + 0.33 : x1 - 0.33; if (fits(x, zw + s * a, 0.31, 0.61)) desk(F, x, zw + s * a, -side * Math.PI / 2); };
      bedAt(x0 + 0.56, cols[k % 7]); if (w > 3.3) bedAt(x1 - 0.56, cols[(k + 3) % 7]); else if (w > 2.5) deskAt(1, 0.75);
      for (const side of [-1, 1]) deskAt(side, 2.85);
      if (w > 3 && d > 3) rug(F, cx, zw + s * 1.5, Math.min(1.5, w - 2.4), 1.6, ['#6a2a2a', '#2a4a6a', '#4a6a3a'][k % 3]);
    }, 0, y, 0);
  }
  // F209, as in its photograph: a navy bed along the left wall with its head to the window, storage cubes at
  // its foot, a cabinet beside it and the desk on the right. The tree stands under the window between them.
  const [, x0, z0, x1] = treeRoom, y = FLOOR[2];
  furnish(B, (F) => {
    twinBed(F, x0 + 0.56, z0 + 1.1, 0, '#1f3f6e'); desk(F, x1 - 0.33, z0 + 1.75, -Math.PI / 2); rug(F, -230.6, z0 + 2.2, 1.1, 1.0, '#2f5fa8');
    const black = mat('#17181b', { roughness: 0.8 }), grey = M.fabric('#7f8f9c');
    F.box(x0 + 0.4, 0, z0 + 2.42, 0.76, 0.42, 0.38, black); F.box(x0 + 0.4, 0.42, z0 + 2.42, 0.42, 0.32, 0.36, grey);
    F.box(x0 + 1.3, 0, z0 + 0.24, 0.38, 0.6, 0.4, mat('#ece8de', { roughness: 0.5 })); F.box(x0 + 1.3, 0.6, z0 + 0.2, 0.18, 0.09, 0.05, glow('#3a8aff', 1.2), { collide: false });
    F.box(-229.56, 0, 213.86, 1.26, 2.1, 0.03, inner().door);
  }, 0, y, 0);
  B.lights(new THREE.Vector3(x0 + 0.1, y + 2.6, z0 + 0.2), new THREE.Vector3(x1 - 0.1, y + 2.6, z0 + 0.2), 12, 0.25);
  // The common rooms: a kitchen along the end wall, and a sofa in front of the television
  const y1 = FLOOR[1], cream = mat('#e9e4d8', { roughness: 0.5 }), dark = mat('#1a1c1f', { roughness: 0.3 });
  const kitchen = (x, za, zb) => { // against a wall at x, facing +x: fridge, then a counter with sink and hob, cupboards above
    box(m.steel, x, y1, za, x + 0.68, y1 + 1.8, za + 0.72, { occlude: false }); T.box(dark, x + 0.68, y1 + 1.15, za + 0.01, x + 0.69, y1 + 1.17, za + 0.71); T.box(dark, x + 0.68, y1 + 1.25, za + 0.08, x + 0.72, y1 + 1.6, za + 0.11);
    const a = za + 0.76; box(cream, x, y1, a, x + 0.6, y1 + 0.88, zb, { occlude: false }); T.box(m.step, x, y1 + 0.88, a, x + 0.64, y1 + 0.92, zb);
    T.box(cream, x, y1 + 1.45, a, x + 0.35, y1 + 2.2, zb); for (let z = a; z < zb - 0.2; z += 0.5) { T.box(dark, x + 0.6, y1 + 0.1, z, x + 0.605, y1 + 0.86, z + 0.012); T.box(dark, x + 0.35, y1 + 1.45, z, x + 0.355, y1 + 2.2, z + 0.012); }
    const c = a + 0.55, h = zb - 0.5; T.box(m.steel, x + 0.12, y1 + 0.92, c - 0.28, x + 0.52, y1 + 0.93, c + 0.28); T.box(m.steel, x + 0.08, y1 + 0.92, c - 0.015, x + 0.11, y1 + 1.2, c + 0.015); T.box(m.steel, x + 0.08, y1 + 1.18, c - 0.015, x + 0.28, y1 + 1.21, c + 0.015);
    T.box(dark, x + 0.08, y1 + 0.92, h - 0.3, x + 0.56, y1 + 0.93, h + 0.3); T.box(dark, x + 0.6, y1 + 0.2, h - 0.28, x + 0.61, y1 + 0.75, h + 0.28);
  };
  kitchen(-234.94, 217.15, 220.15); kitchen(-209.92, 217.15, 220.1);
  furnish(B, (F) => {
    television(F, -227.2, 219.3, -Math.PI / 2); sofa(F, -230.7, 219.3, Math.PI / 2, '#2e5a74'); table(F, -229.3, 219.3, 0.55, 1.0); rug(F, -229.3, 219.3, 2.2, 2.2, '#4a6a5a');
    television(F, -205.1, 223.2, Math.PI); sofa(F, -205.1, 220.3, 0, '#2e5a74'); table(F, -205.1, 221.6, 1.0, 0.55); rug(F, -205.1, 221.6, 2.2, 2.0, '#6a5a3a');
  }, 0, y1, 0);
  for (const [x, z] of [[-229.2, 218.9], [-233, 218.6], [-205.2, 221.2], [-207.8, 218.6]]) { const l = new THREE.PointLight('#ffe6c0', 3.4, 8, 1.5); l.position.set(x, y1 + 2.4, z); B.scene.add(l); T.box(m.strip, x - 0.5, y1 + CEIL - 0.06, z - 0.09, x + 0.5, y1 + CEIL - 0.01, z + 0.09); }
}
