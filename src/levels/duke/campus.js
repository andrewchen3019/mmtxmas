// Duke West Campus, rebuilt on its surveyed plan.
//
// campus.json holds building footprints and path centrelines (Overture Maps / OpenStreetMap
// contributors, ODbL), rotated so the Chapel axis runs along +Z and centred on the Chapel, in
// metres at 1:1. Everything vertical (storeys, roofs, towers, windows) is modelled here from
// published dimensions and the reference pictures.
import * as THREE from 'three';
import data from './campus.json';
import { surface, edgeUniforms } from '../../materials.js';
import {
  G, Batch, frame, pickGlass, glassMat, archFill, archBand, archPts, mullioned, traceried, crenels, buttress, octagon,
  pinnacle, archWall, chimney, gable, wallDormer, doorway, porch, loggia, wallLantern, seen, houseDoor, BAY } from './gothic.js';
import { buildCraven, outline as CRAVEN, GATE, DOORS as CRAVEN_DOORS, UP } from './craven.js';
import { buildWestUnion, trimWays, lowGround, onPlaza, PLAZA, ROAD } from './westunion.js';
import { buildCircle } from './circle.js';
import { buildCameron, buildKville, athletics } from './cameron.js';
import { buildWilson, wilsonGrounds } from './wilson.js';
import { Interior } from './interiors.js';
import { FRONTS, leadDormer, extras, gymHall, glazed, tan } from './details.js';
import { Chapel, chapelSolids } from './chapel.js';
import { addDoor } from '../doors.js';
import { hang } from './shields.js';
import { WELL, RING, STAIR } from './union.js';
import { bryanWall, bryanFront } from './bryan.js';

// Davison Building closes the east quad. It is missing from the footprint data, so its outline is
// placed from satellite imagery and its tower front from street-level panoramas.
data.buildings.push({ name: 'Davison Building', holes: [], pts: [[243.4, 150], [243.4, 159], [246, 159], [246, 180], [244, 180], [244, 189.6], [246, 189.6], [246, 213], [243.4, 213], [243.4, 222], [259, 222], [259, 150]] });

// the athletic campus on the far side of Towerview Road
data.buildings.push(...athletics.buildings);

// The west end stands on a terrace: the lawn below the clock tower and everything beyond it is a
// flight of steps higher than the rest of the quad. A retaining wall holds its east edge, with
// steps in the middle and an archway over a stair at either end.
export { UP };
const EDGE = -185.4, BAND = [148.5, 218], RAMP = [-236, -210]; // outside the quad the ground slopes up instead
export function groundHeight(x, z) {
  const low = lowGround(x, z); // the storey below the Bryan Center plaza
  if (low !== null) return low;
  if (x > EDGE) return 0;
  // level ground under Penn Pavilion and Keohane 4A: the slope passes west of them
  const k = Math.max(0, Math.min(1, z > 200 ? (z - 312) / 10 : (72 - z) / 14)); x += (z > 200 ? 18.5 : 10) * k * k * (3 - 2 * k);
  if ((z > BAND[0] && z < BAND[1]) || x <= RAMP[0]) return UP;
  if (x >= RAMP[1]) return 0;
  const t = (RAMP[1] - x) / (RAMP[1] - RAMP[0]);
  return UP * t * t * (3 - 2 * t);
}
// does the part of the residential quads at this point stand on the terrace?
const onTerrace = (x, z) => x < -214 || (x < -190 && z > 147 && z < 225.5);
const ARCHES = [GATE, [-192.12, 164.54, -185.16, 168.84, 166.4]]; // x0, z0, x1, z1, centre of the passage
{ // the two archway blocks are built separately, so take them out of the ranges' footprints
  const cut = (name, gone, add) => {
    const b = data.buildings.find((q) => q.name === name), is = (p, q) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01;
    const at = b.pts.findIndex((p) => is(p, gone[0]));
    b.pts = b.pts.filter((p) => !gone.some((q) => is(p, q)));
    b.pts.splice(at, 0, ...add);
  };
  cut('res1', [[-192.12, 164.54], [-192.12, 168.84], [-185.16, 168.84]], [[-185.16, 164.54]]);
  // Craven has its own model, built from its floor plans; what is left of this footprint is Crowell's
  // south wing (with the low link to house F) and Few Quad
  const i2 = data.buildings.findIndex((q) => q.name === 'res2'), P = data.buildings[i2].pts, from = (x, z) => P.findIndex((p) => Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - z) < 0.01);
  data.buildings.splice(i2, 1,
    { name: 'res2', kind: 'res', holes: [], pts: [...P.slice(0, from(-244.21, 227.94) + 1), [-244.21, 220.2], [-236.6, 220.2], [-236.6, 212.2], [-241.8, 212.2], ...P.slice(from(-241.8, 190.65))] },
    { name: 'res2', kind: 'res', holes: [], pts: [...P.slice(from(-86.88, 222.31), from(-86.21, 212.8)), [-86.88, 212.8]] },
    { name: 'craven', kind: 'res', holes: CRAVEN.slice(1), pts: CRAVEN[0] });
  // and lead the walks through the arches and to the foot of the stairs
  const near = (p, x, z) => Math.hypot(p[0] - x, p[1] - z) < 0.6;
  for (const w of data.ways) {
    const p = w[1], S = (q) => near(q, -185.7, 205.5), N = (q) => near(q, -184.7, 162.5), gate = p.some((q) => near(q, -238.2, 184.6));
    w[1] = p.flatMap((q) => (S(q) ? (gate ? [[-193.5, 203.4], [-185.6, 203.4]] : [[-181, 203.4]]) : N(q) ? (gate ? [[-185.6, 166.4], [-194, 166.4]] : [[-181, 166.4]]) : [q]));
  }
  data.ways = [...trimWays(data.ways), ...athletics.ways];
}

let seed = 5;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

const inside = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const inB = (b, x, z) => boxed(b, x, z) && inside(b.pts, x, z) && !b.holes.some((h) => inside(h, x, z));
const inR = (r, x, z, e = 0) => x > r[0] - e && x < r[2] + e && z > r[1] - e && z < r[3] + e;

// ---------------------------------------------------------------- what stands on each footprint
// wings: gabled roofs [x0,z0,x1,z1,dir?]; towers: [x0,z0,x1,z1,height,opts]; eave in metres
const SPEC = {
  // Wannamaker: flat centre between two gabled ends
  res0: { eave: 10.6, wings: [[-306.2, 254.2, -295, 271.7, 'z'], [-228.8, 254.7, -217.4, 272.2, 'z']] },
  // Crowell, Kilgo, Craven and Few
  res1: {
    eave: 10.6,
    wings: [
      [-299.4, 148.7, -289.4, 179.6, 'z'], [-299.4, 189.6, -289.4, 219.4, 'z'], [-299.4, 179.6, -288.5, 189.6, 'x'], [-250.6, 140.5, -240.2, 179.7, 'z'], [-250.5, 190.7, -241.8, 227.9, 'z'],
      [-288.5, 204.6, -250.6, 215, 'x'], [-244, 212.2, -235.5, 220.2, 'x'], [-79, 214.5, -41.6, 224.8, 'x'], [-51.8, 212.4, -41.6, 259.2, 'z'],
      [-240.2, 147.4, -182.2, 158.9, 'x'], [-233.1, 145.7, -223.8, 158.9, 'z'], [-172.5, 143, -115, 153.9, 'x'], [-163.3, 96.6, -151.2, 160, 'z'],
      [-128.1, 137.5, -117.7, 157.2, 'z'], [-208.8, 97.6, -196.1, 147, 'z'], [-212, 100, -151.2, 110.7, 'x'],
    ],
    towers: [
      [-193.5, 146.7, -182.3, 158.9, 18, {}],                 // Kilgo
      [-86.2, 212.8, -78.8, 224.8, 17, {}],
      [-51.8, 246.5, -41.6, 259.2, 25, { turrets: true, ribs: true }],    // Few
    ],
  },
  res3: {
    eave: 10.6,
    wings: [[-136.3, 256.9, -125.2, 270.2, 'z'], [-139.5, 259, -53.5, 269.5, 'x'], [-111.1, 259, -99.1, 317.5, 'z'], [-64.2, 259, -52.8, 316.8, 'z'], [-111, 301.5, -51, 311.9, 'x']],
  },
  'Allen Building': { eave: 11.5, style: 'big', wings: [[39.4, 214.2, 48.8, 259.2, 'z'], [39.4, 216.3, 71.8, 233, 'x'], [50.3, 258.3, 64, 288.5, 'z'], [46.4, 288.5, 66, 298, 'x'], [50.2, 288.5, 62.3, 304, 'z']], towers: [[39.4, 259.2, 50.3, 272.5, 24.5, { small: true }]] },
  'Social Sciences Building': { eave: 8.9, style: 'big', wings: [[79.6, 214.8, 145.5, 231, 'x'], [93.4, 214.8, 107.2, 253.1, 'z'], [125.9, 210, 139.3, 248, 'z']] },
  'Rueben-Cooke': { eave: 11.5, style: 'big', wings: [[169.7, 206.4, 182.5, 243.4, 'z'], [182, 211.4, 215.4, 229, 'x'], [212, 203.9, 225, 246, 'z']] },
  'Old Chemistry Building': { eave: 11.4, style: 'big', wings: [[170, 120.3, 187.3, 150.2, 'z'], [173.2, 150, 182.9, 164.7, 'z'], [216.9, 138.3, 228, 165.1, 'z'], [189.6, 150, 197.65, 162.5, 'z'], [206.8, 150, 212.75, 163.5, 'z'], [180, 140.3, 220, 158.4, 'x']] },
  'Davison Building': { eave: 11.5, style: 'big', wings: [[246, 153, 258.8, 219, 'z'], [243.4, 150, 259, 159, 'x'], [243.4, 213, 259, 222, 'x']], towers: [[244, 180, 254, 189.6, 24, { turrets: true, r: 1.75 }]] },
  'Gray Building': { eave: 8.4, style: 'big', leaded: true, parapet: true, wings: [[32.7, 37.9, 45.4, 88, 'z'], [40, 77, 66, 86.6, 'x']], raised: [[29.28, 86.2, 48.47, 93.3, 11.5, 'x']] },
  'Flowers Building': { eave: 8.4, style: 'big', leaded: true, raised: [[-45.76, 83.14, -28.79, 91.46, 11, 'x']], wings: [[-46.5, 39.2, -32.3, 84, 'z'], [-70, 51, -44, 72.3, 'x']], towers: [[-81.6, 51, -70, 72.3, 15, {}]] },
  'Languages Building': { eave: 9.5, style: 'big', wings: [[98.5, 142, 106.1, 161.5, 'z'], [130.7, 141.7, 140.6, 158.1, 'z'], [104, 143.7, 132, 155, 'x']] },
  // The library front: two battlemented towers with octagonal turrets either side of the reading room
  'Rubenstein Library': {
    eave: 12.5, style: 'hall', wings: [[52.7, 144.5, 86, 157, 'x']], blocks: [[48.5, 104, 82, 141, 18]],
    towers: [[40, 147.1, 52.7, 160.2, 24, { turrets: true }], [86, 146, 98.6, 161.5, 22, { turrets: true }]],
  },
  'Perkins Library': { eave: 14.8, style: 'big', blocks: [[100, 82, 134, 118, 18]], towers: [[143.6, 111, 154.1, 122, 25, { turrets: true, ribs: true, r: 1.5 }]] },
  'Bostock Library': { eave: 15, style: 'big', face: (F) => (F.L > 45 || F.nz < -0.5 || F.nx > 0.5 ? 'glazed' : 'big'), blocks: [[176, 73, 206, 110, 18.5]], towers: [[171.7, 108.4, 179.2, 116.4, 19.5, { turrets: true, r: 1.2 }]] },
  'Westbrook Building': { eave: 12, style: 'big', wings: [[39, -15.5, 73, 0, 'x']] },
  'Thomas A. Langford Building': { eave: 10, style: 'big' },
  'Von Der Heyden Pavilion': { eave: 5.5, style: 'glass' },
  'Penn Pavilion': { eave: 6.5, style: 'glass' },
  'Bryan Center': { eave: 9.3, style: 'bryan', blocks: [[-138, -15, -90, 8, 12], [-140, -92, -100, -45, 11.5]] },
  'Duke Student Health Center': { eave: 9, style: 'glass' },
  'Wilkinson Building': { eave: 17, style: 'brick' },
  'Fitzpatrick Center': { eave: 14, style: 'brick' },
  'Hudson Hall': { eave: 11, style: 'brick' },
  'Oit/Telecommunications Building': { eave: 8, style: 'brick' },
  'Bryan Center Parking Garage': { eave: 10, style: 'concrete' },
  'Rubenstein Hall': { eave: 11, style: 'tan' },
  // no photographs of these to go by: footprints from the map, heights by the number of floors
  'Sanford School of Public Policy': { eave: 11, style: 'tan' }, 'Teer Engineering Building': { eave: 11.6, style: 'brick' },
  'Keohane 4A': { eave: 14.2, wings: [[-227.6, 324.6, -206.8, 338.3, 'x'], [-219.8, 338, -206.6, 380.1, 'z']] },
  'Keohane 4B': { eave: 21, wings: [[-206.6, 324.9, -124.4, 337.7, 'x'], [-195.2, 317.4, -181.2, 341, 'z']] },
  'Keohane 4D': { eave: 10.8, wings: [[-114, 339, -100.7, 400, 'z'], [-116.2, 400, -97.6, 417.4, 'x']] },
  'Keohane 4E': { eave: 14.2, wings: [[-199.6, 389.9, -142.8, 404.4, 'x'], [-156.3, 382, -126.2, 397.4, 'x']] },
  'Card Gymnasium': { eave: 8.5, style: 'big', plain: true, face: (F) => (F.L > 12 ? 'gymhall' : 'big'), pitch: 0.62, wings: [[-501.2, 135.5, -471.4, 177.4, 'z']] },
  'Krzyzewski Center': { eave: 10, style: 'glass', blocks: [[-528, -8, -482, 22, 13.5]] },
  'Schwartz-Butters Athletic Center': { eave: 9, style: 'big', towers: [[-460, 42.2, -440, 59.8, 19, {}]] },
  'Sheffield Tennis Center': { eave: 9, style: 'concrete' },
  'Intramural Building': { eave: 8, style: 'brick' },
};

// the arch through the low link between House F and Crowell, and Crowell's own door beside it
const LINK = { x: -238.4, z0: 212.2, z1: 220.2, w: 2, h: 3.3 }, CROWELL_DOOR = 208.4;

// doorways: the nearest wall bay to each point gets a carved entrance
const DOORS = [
  // the dormitories: where the floor plans show a door, nearly always at the foot of a staircase; the letter is the way it looks
  [-191, 110.7, 's'], [-179.7, 110.9, 's'], [-196.4, 132.2, 'e'], [-197.6, 157.8, 's'], [-177.5, 157.8, 's'], [-157.2, 153.7, 's'], [-132.7, 153.7, 's'], // Kilgo
  [-288.6, 167, 'e'], [-266.5, 164.5, 's'], [-288.6, 200.8, 'e'], [-268, 204.5, 'n'], [-240.8, 162.3, 'e'],                       // Crowell
  [-54.2, 214.3, 'n'], [-54.2, 224.8, 's'], [-41.8, 239, 'e'], [-64, 285.5, 'w'], [-65.8, 301.5, 'n'], [-99.6, 273.7, 'e'], [-123.5, 257, 'n'],                                 // Few,
  [-92.3, 259, 'n'], [-92.3, 269.2, 's'], [-92.7, 301.5, 'n'], [-92.7, 311.9, 's'],                                                                                             // and both ends of its two passages
  [-270.9, 254.2, 'n'], [-252.9, 254.2, 'n'], [-228.8, 254.2, 'n'], [-262, 270.7, 's'],                                                                                         // Wannamaker
  [-227.6, 332.8, 'w'], [-216, 380.1, 's'], [-204.2, 338, 's'], [-130.5, 338, 's'], [-100.8, 364.2, 'e'], [-100.8, 384, 'e'], [-189.3, 404.4, 's'], [-152, 382, 'n'], [-126, 385, 'e'], // Keohane
  [-35.6, 91.46], [60.5, 157], [36.2, 108], [46.4, 160.3], [118, 155.1], [102, 161.6], [202.2, 159.1], [178, 164.9], [222, 165.2],
  [44, 214.1], [39.3, 240], [39.3, 265.85], [112, 214.7], [134.6, 209.9], [196, 211.3], [220, 203.8], [32.6, 79], [191.6, 116.6], [145.8, 88],
], FACING = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

export const nearDoor = (x, z, r) => [...DOORS, ...CRAVEN_DOORS, [-71.7, 157], [-56.2, 154], [-47.7, 155], [-41.2, 138.5], [-198.9, 210.4], [-223.5, 210.4], [-241.8, CROWELL_DOOR], [LINK.x, LINK.z0]].some(([a, b]) => Math.hypot(a - x, b - z) < r) || Math.hypot(x - 244, z - 184.8) < 5;
// Entrances with a projecting porch or a loggia, and faces modelled by hand (matched by a point on them)
const PORCHES = [[196, 211.4]];
const near = (F, x, z, e = 0.8) => { const u = (x - F.x) * F.rx + (z - F.z) * F.rz; return Math.abs((x - F.x) * F.nx + (z - F.z) * F.nz) < e && u > 0 && u < F.L; };
const FACES = [[[202.2, 159.1], oldChemFront], [[244, 184.8], davisonFront], [[29.3, 89.7], grayBay], [[-241.8, 201], crowellEast], [[-238.4, 212.2], linkFront]];


// ---------------------------------------------------------------- ways in, and what lies behind them
// How each building is used inside (rooms.js) and its great rooms: halls [x0, z0, x1, z1, kind, floor, storeys, below]
const USE = {
  'Allen Building': ['academic'], 'Social Sciences Building': ['academic'], 'Rueben-Cooke': ['academic', { name: 'Reuben-Cooke Building' }], 'Old Chemistry Building': ['academic'],
  'Davison Building': ['clinic'], 'Gray Building': ['divinity'], 'Languages Building': ['academic'], 'Rubenstein Hall': ['academic'],
  'Flowers Building': ['academic', { name: 'Flowers Building and Page Auditorium', halls: [[-69, 52, -47, 71.5, 'theatre', 0, 2]] }],
  'Rubenstein Library': ['library', { Y: [0.12, 3.95, 8.05, 12.15], halls: [[53, 145, 85.8, 157, 'gothic', 1, 2, 'reading']] }],
  'Perkins Library': ['library'], 'Bostock Library': ['library'], 'Von Der Heyden Pavilion': ['pavilion', { name: 'von der Heyden Pavilion' }], 'Penn Pavilion': ['pavilion'],
  'Westbrook Building': ['divinity', { name: 'Divinity School, Westbrook Building', halls: [[40, -15, 62, -1, 'chapelroom', 0, 3]] }], 'Thomas A. Langford Building': ['divinity', { name: 'Divinity School, Langford Building' }],
  'Bryan Center': ['bryan', { Y: [0.12, 4.6, 8.9], halls: [[-140, -92, -118, -62, 'theatre', 0, 2], [-139, 27, -123.5, 50, 'theatre', 0, 2],
    [...WELL, 'atrium', 0, 2, null, { group: 'b', land: [STAIR.x - 1.3, STAIR.z1 - 1, STAIR.x + 1.3, STAIR.z1 + 1] }], [...RING, 'gallery', 0, 1, null, { group: 'b', every: true }],
    [-141, -17.5, -127, 19.5, 'brfood', 0, 1, null, { group: 'b', every: true, kinds: ['brfood', 'unistore'], front: true }], [-97, -26.4, -85, 19.6, 'brlounge', 0, 1, null, { group: 'b', every: true }]] }], 'Duke Student Health Center': ['clinic', { name: 'Student Health and Wellness Center' }],
  'Wilkinson Building': ['science'], 'Fitzpatrick Center': ['science'], 'Hudson Hall': ['science'], 'Oit/Telecommunications Building': ['office', { name: 'Telecommunications Building' }],
  'Bryan Center Parking Garage': ['garage'], 'Card Gymnasium': ['gym', { halls: [[-501, 137, -472, 176, 'court', 0, 2]] }],
  'Sanford School of Public Policy': ['academic'], 'Teer Engineering Building': ['science'], 'Keohane 4A': ['dorm', { name: 'Keohane Quad 4A' }], 'Keohane 4B': ['dorm', { name: 'Keohane Quad 4B' }], 'Keohane 4D': ['dorm', { name: 'Keohane Quad 4D' }], 'Keohane 4E': ['dorm', { name: 'Keohane Quad 4E' }],
  'Krzyzewski Center': ['team', { halls: [[-527, -8, -483, 21, 'court', 0, 9]] }], 'Schwartz-Butters Athletic Center': ['team'],
  'Sheffield Tennis Center': ['sports', { Y: [0.12, 8.65], halls: [[-490, 289, -394, 387, 'tennis', 0, 9]] }], 'Intramural Building': ['sports', { Y: [0.12, 7.65], halls: [[-512, 289, -485, 345, 'court', 0, 9]] }],
};
const SKIP = new Set(['craven', 'Cameron Indoor Stadium', 'Wilson Recreation Center']), solo = (n) => SKIP.has(n) || n.includes('West Union');
const wayPts = () => { const P = []; for (const [, p] of data.ways) for (let i = 0; i < p.length - 1; i++) { const [a, b] = [p[i], p[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let k = 0; k < L; k += 3) P.push([a[0] + (b[0] - a[0]) * k / L, a[1] + (b[1] - a[1]) * k / L]); } return P; };
// how far one can walk: a little beyond the outermost buildings
export const LIMITS = [[-592, -194, 282, 322], [-592, 322, -384, 394], [-262, 322, -78, 428]];
const inLimits = (x, z, e) => LIMITS.some((r) => x > r[0] + e && x < r[2] - e && z > r[1] + (r[1] === 322 ? 0 : e) && z < r[3] - (r[3] === 322 && (x < -384 || (x > -260 && x < -80)) ? 0 : e));
function prepare() {
  const out = [], P = wayPts(), taken = [[244, 184.8], [-108.555, 10.95], [-241.8, CROWELL_DOOR]], blocked = (b, x, z) => data.buildings.some((o) => o !== b && inB(o, x, z)) || inB(b, x, z);
  for (const b of data.buildings) {
    b.inside = []; if (solo(b.name)) continue;
    const sp = SPEC[b.name] || {}, style = sp.style || 'house', gothic = ['house', 'big', 'hall'].includes(style), eave = sp.eave ?? 10.5, quads = /^res[12]$/.test(b.name), [kind, o = {}] = USE[b.name] || ['dorm', {}];
    const west = b.pts.reduce((a, p) => a + p[0], 0) / b.pts.length < -222, bases = quads ? [0, UP] : [west ? UP : 0];
    const n = style === 'glass' ? Math.max(1, Math.floor(eave / 4.4)) : gothic ? Math.round((eave - 0.6) / 3.4) : Math.floor((eave - 3) / 3.7) + 1, step = style === 'glass' ? (eave - 0.5) / n : gothic ? 3.4 : 3.7;
    const F = [b.pts, ...b.holes].flatMap((r) => r.map((a, i) => frame(a, r[(i + 1) % r.length]))).filter((f) => f.L > 4.2);
    for (const base of bases) {
      const other = quads ? (x, z) => (onTerrace(x, z) ? UP : 0) !== base : null;
      if (quads && !F.some((f) => { const p = f.at(f.L / 2, 0, -1); return !other(p[0], p[2]); })) continue;
      const doors = [], add = (f, u, x, z) => { const p = f.at(u, 0, 0), special = Math.hypot(x - 244, z - 184.8) < 1 ? [2.4, 3.1] : Math.hypot(x + 241.8, z - CROWELL_DOOR) < 1 ? [1.5, 2.45] : Math.abs(x + 108.555) < 0.1 && Math.abs(z - 10.95) < 0.1 ? [1.5, 2.5] : PORCHES.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1) ? [1.8, 2.9] : style === 'hall' ? [2.2, 3.1] : gothic && (quads || kind === 'dorm') ? [1.3, 2.6] : gothic ? [1.9, 3] : [2, 2.5]; const d = { single: special[0] === 1.3, x: p[0], z: p[2], nx: f.nx, nz: f.nz, w: special[0], h: special[1], arch: gothic, y: base, style, out: x === 244 ? 0.5 : 0 }; doors.push(d); out.push(d); };
      for (const [x, z, q] of DOORS) if (q) { // the wall of the plan may stand a little off the surveyed one
        let best = null, bv = 2.4; for (const f of F) { const [a, c] = FACING[q], u = (x - f.x) * f.rx + (z - f.z) * f.rz, w = Math.abs((x - f.x) * f.nx + (z - f.z) * f.nz), p = f.at(u, 0, -1); if (f.nx * a + f.nz * c > 0.9 && u > 0.2 && u < f.L - 0.2 && w < bv && !other?.(p[0], p[2])) { bv = w; best = [f, Math.min(f.L - 1.7, Math.max(1.7, u))]; } }
        if (best) add(best[0], best[1], x, z);
      }
      for (const f of F) for (const [x, z, q] of [...DOORS, ...taken]) { if (q) continue; const u = (x - f.x) * f.rx + (z - f.z) * f.rz, w = (x - f.x) * f.nx + (z - f.z) * f.nz, p = f.at(u, 0, -1); if (Math.abs(w) < 0.7 && u > 1.8 && u < f.L - 1.8 && !other?.(p[0], p[2])) add(f, u, x, z); }
      // buildings whose real entrances were not recorded get theirs where a path comes nearest
      const size = b.pts.reduce((s, a, i) => { const q = b.pts[(i + 1) % b.pts.length]; return s + a[0] * q[1] - q[0] * a[1]; }, 0) / 2, want = quads ? 1 : Math.abs(size) > 3000 ? 3 : Math.abs(size) > 900 ? 2 : 1;
      while (doors.length < want) {
        let best = null, bv = 1e9;
        for (const f of F) for (let u = 2.1; u <= f.L - 2.1; u += 1) {
          const [x, , z] = f.at(u), [ax, , az] = f.at(u, 0, 1.6), [bx, , bz] = f.at(u, 0, 4), [ix, , iz] = f.at(u, 0, -1.5);
          if (other?.(ix, iz) || blocked(b, ax, az) || blocked(b, bx, bz) || Math.abs(groundHeight(ax, az) - base) > 0.2 || Math.abs(groundHeight(bx, bz) - base) > 0.4 || !inB(b, ix, iz) || !inLimits(ax, az, 2)) continue;
          if (FACES.some(([q]) => near(f, q[0], q[1], 0.3)) || doors.some((d) => Math.hypot(d.x - x, d.z - z) < 28)) continue;
          let v = 30; for (const [px, pz] of P) { const d = Math.hypot(px - bx, pz - bz); if (d < v) v = d; }
          v += Math.abs(u - f.L / 2) * 0.08 - Math.min(f.L, 20) * 0.1; if (v < bv) { bv = v; best = [f, u, x, z]; }
        }
        if (!best) break; add(...best); if (gothic) DOORS.push([best[2], best[3]]);
      }
      const posts = (sp.towers || []).flatMap(([x0, z0, x1, z1, , q]) => (q.turrets ? [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].map(([x, z]) => [x, z, Math.max(1.4, q.r ?? 1.35)]) : [])); if (b.name === 'Gray Building') posts.push([29.2, 86.2, 1.1], [29.2, 93.3, 1.1]);
      // ground of the terrace that lies higher than these floors, and the covered way under the link beside House F
      const mound = quads ? (x, z) => other(x, z) || groundHeight(x, z) > base + 0.1 || (x > LINK.x - 1.6 && x < LINK.x + 1.6 && z > LINK.z0 - 1 && z < LINK.z1 + 1) : null;
      const Y = o.Y || Array.from({ length: n + 1 }, (_, i) => (i === n ? eave - 0.35 : 0.12 + i * step));
      if (quads || kind === 'dorm') for (const d of doors) d.quad = b.name === 'res1' && d.x > -214 ? 'Kilgo' : (o.name || dormName(b.name, base)).split(' ')[0];
      b.inside.push(new Interior({ sheet: quads || kind === 'dorm' ? sheetOf(o.name || dormName(b.name, base)) : null, name: o.name || (quads || kind === 'dorm' ? dormName(b.name, base) : b.name), pts: b.pts, holes: b.holes, doors, kind, skip: mound, posts, Y: Y.map((y) => y + base), halls: (o.halls || []).map(([a, c, d, e, k, floor, tall, below, more]) => ({ r: [a, c, d, e], kind: k, floor, tall, below, ...more })) }));
    }
  }
  return out;
}
const sheetOf = (n) => (n.endsWith('4E') ? ['KE'] : n.startsWith('Keohane') ? ['KABD'] : n.startsWith('Crowell') ? ['Crowell', 'Kilgo'] : [n.split(' ')[0]]);
const dormName = (n, base) => ({ res0: 'Wannamaker Hall', res1: base ? 'Crowell Quad' : 'Kilgo Quad', res2: base ? 'Crowell Quad' : 'Few Quad', res3: 'Few Quad' })[n] || 'Residence hall';
// the solid part of an outer wall: half a metre thick just inside its face, open at the doors
function wallStrip(B, F, u0, u1, y0, y1, holes = [], d = 0.5) {
  const put = (a, b, lo, hi) => {
    if (b - a < 0.02) return; const p = F.at((a + b) / 2, 0, -d / 2), l = b - a;
    if (Math.abs(F.rx) > 0.999 || Math.abs(F.rz) > 0.999) { const hx = Math.abs(F.rx) > 0.5 ? l / 2 : d / 2, hz = Math.abs(F.rx) > 0.5 ? d / 2 : l / 2; B.block(p[0] - hx, lo, p[2] - hz, p[0] + hx, hi, p[2] + hz, true, 'stone'); } else B.oblock(p[0], p[2], l, d, Math.atan2(-F.rz, F.rx), lo, hi, true, 'stone');
  };
  let u = u0; for (const h of holes) { put(u, h.u - h.w / 2, y0, y1); put(h.u - h.w / 2, h.u + h.w / 2, F.y + h.h, y1); u = h.u + h.w / 2; }
  put(u, u1, y0, y1);
}
// A pair of leaves in the outer wall: oak boards with iron straps under a pointed arch, or glass in a steel frame
export function frontDoor(B, F, d) {
  const W = d.w / 2, e = -0.4, lift = B._T?.dy || 0;
  const [a, b] = [F.at(d.u + W, 0, e), F.at(d.u - W, 0, e)];
  if (d.single) { // one oak door with panels and a small pane, as at Kilgo
    F.box(B._T, G.trim(), d.u - W, d.u + W, 0, 0.1, -0.5, 0.02, true);
    return addDoor(B, { leaves: [{ at: [a[0], a[2]], w: d.w - 0.03, shut: Math.atan2(F.rz, -F.rx), swing: -1.5 }], y: F.y + lift + 0.1, h: d.h - 0.12, name: 'the front door', reach: 2.8, build(g) {
      const L = new Batch(), w = d.w - 0.03, h = d.h - 0.12, c = w / 2;
      for (const [K, k] of [[frame([0, 0.03], [w, 0.03]), 1], [frame([w, -0.03], [0, -0.03]), -1]]) {
        archFill(L, K, G.oak(), c, 0, w, h, 0);
        for (const x of [-0.3, 0.3]) for (const [y0, y1] of [[0.2, 0.7], [0.8, 1.3], [1.4, 1.75]]) { K.box(L, G.oak(), c + x - 0.22, c + x + 0.22, y0, y1, 0, 0.014, true); K.box(L, G.oak(), c + x - 0.15, c + x + 0.15, y0 + 0.07, y1 - 0.07, 0.014, 0.026, true); }
        K.quad(L, pickGlass('rect', () => 0, 1), c - 0.13, c + 0.13, 1.72, 2.12, 0.03); K.box(L, G.iron(), c - 0.15, c + 0.15, 1.69, 1.72, 0, 0.035); K.box(L, G.iron(), c + k * (w / 2 - 0.13) - 0.03, c + k * (w / 2 - 0.13) + 0.03, 0.95, 1.25, 0, 0.05);
      }
      L.emit({ scene: g });
    } });
  }
  if (d.arch === false || !d.arch) for (const q of [-1, 1]) { F.box(B._T, G.iron(), d.u + q * W - 0.06, d.u + q * W + 0.06, 0, d.h, -0.5, 0.06, true); if (q > 0) F.box(B._T, G.iron(), d.u - W - 0.06, d.u + W + 0.06, d.h - 0.05, d.h + 0.1, -0.5, 0.06, true); }
  else F.box(B._T, G.trim(), d.u - W, d.u + W, 0, 0.1, -0.5, 0.02, true);
  addDoor(B, { leaves: [{ at: [a[0], a[2]], w: W - 0.02, shut: Math.atan2(F.rz, -F.rx), swing: -1.5 }, { at: [b[0], b[2]], w: W - 0.02, shut: Math.atan2(-F.rz, F.rx), swing: 1.5 }], y: F.y + lift + 0.1, h: d.h - 0.12, name: 'the doors', reach: 2.8, glass: !d.arch, build(g) {
    const L = new Batch(), w = W - 0.02, h = d.h - 0.12, half = archPts(d.w, h, 7).slice(0, 8);
    for (const [K, k] of [[frame([0, 0.03], [w, 0.03]), 1], [frame([w, -0.03], [0, -0.03]), -1]]) {
      const x = (v) => (k > 0 ? v : w - v);
      if (d.arch) {
        const pts = d.flat ? [[0, 0], [w, 0], [w, h], [0, h]] : [[0, 0], [w, 0], ...half.map(([p, y]) => [Math.min(w, W - p), y]).reverse()], P = k > 0 ? pts : pts.reverse(); L.poly(d.red ? G.door() : G.oak(), P.map(([p, y]) => K.at(x(p), y, 0)), P.map(([p, y]) => [p / w, y / h]));
        for (const y of [0.4, 1.15, 1.9]) K.box(L, G.iron(), Math.min(x(0.02), x(w - 0.08)), Math.max(x(0.02), x(w - 0.08)), y, y + 0.06, 0, 0.03);
        K.box(L, G.iron(), Math.min(x(w - 0.16), x(w - 0.08)), Math.max(x(w - 0.16), x(w - 0.08)), 0.95, 1.2, 0, 0.07);
      } else {
        K.quad(L, glassMat('sheet', '#ffe2b0', true), 0.06, w - 0.06, 0.12, h - 0.08, 0.001); for (const [p, q] of [[0, 0.07], [w - 0.07, w]]) K.box(L, G.iron(), p, q, 0, h, -0.01, 0.02); for (const [p, q] of [[0, 0.14], [h - 0.09, h], [1.0, 1.06]]) K.box(L, G.iron(), 0, w, p, q, -0.01, 0.02);
      }
    }
    L.emit({ scene: g });
  } });
}

SPEC.res2 = SPEC.res1; // the two gates split the long range in two

export function buildCampus(B) {
  const T = new Batch();
  T.B = B; B._T = T; T.entries = prepare();
  for (const b of data.buildings) if (b.name !== 'craven' && b.name !== 'Cameron Indoor Stadium' && b.name !== 'Wilson Recreation Center' && !b.name.includes('West Union')) building(B, T, b, SPEC[b.name] || {});
  buildCraven(B, T);
  lifted(B, T, UP, () => { crowellTwinGate(B, T); crowellClockTower(B, T); archBlock(B, T, ARCHES[1]); });
  linkPassage(B, T);
  terraceEdge(B, T);
  chapel(B, T);
  buildWestUnion(B, T);
  bryanFront(B, T);
  extras(B, T);
  grounds(B, T);
  lifted(B, T, UP, () => { buildCameron(B, T, UP); buildWilson(B, T, UP); wilsonGrounds(B, T); buildKville(B, T, UP, surface('asphalt', { color: new THREE.Color(2.3, 2.3, 2.35), snow: 0.18, sparkle: 0.2 })); });
  for (const o of B._lift) o.position.y += UP;
  buildCircle(B, T, paved);
  T.emit(B);
  return T;
}

// The walk-in version of a building that is drawn by hand: walls that stop Fergs along `pts`, doors that open, rooms
// inside. o: {name, kind, pts, h (height of the walls), low (how far down they go), Y, halls, posts, doors: [{x, z, nx, nz, w, h, arch}]}
export function hollow(B, T, o) {
  const dy = T.dy || 0, H = o.h, doors = (o.doors || []).map((d) => ({ ...d, y: (d.y || 0) + dy }));
  if (o.pts.reduce((s, a, i) => { const b = o.pts[(i + 1) % o.pts.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) > 0) o.pts.reverse(); // walls look outwards
  o.pts.forEach((a, i) => {
    const F = frame(a, o.pts[(i + 1) % o.pts.length], o.base || 0), D = (o.doors || []).filter((d) => near(F, d.x, d.z, 0.3)).map((d) => ({ ...d, u: (d.x - F.x) * F.rx + (d.z - F.z) * F.rz })).sort((p, q) => p.u - q.u);
    wallStrip(B, F, 0, F.L, o.low || 0, H, D); for (const d of D) if (!d.bare) frontDoor(B, d.out ? shifted(F, d.out) : F, d);
  });
  T.entries.push(...doors);
  return new Interior({ name: o.name, pts: o.pts, holes: o.holes || [], doors, kind: o.kind, posts: o.posts || [], skip: o.skip || null, wins: o.wins || [], halls: (o.halls || []).map(([a, c, d, e, k, floor, tall, below, more]) => ({ r: [a, c, d, e], kind: k, floor, tall, below, ...more })), Y: o.Y.map((y) => y + dy) });
}
const shifted = (F, w) => Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.nx * w, z: F.z + F.nz * w });
// the stretches of a wall that are really outside, given the outline of everything that is open behind it; and a wall with its doors left out
export function outside(F, pts) {
  const O = []; let u0 = null; const n = Math.ceil(F.L / 0.1);
  for (let i = 0; i <= n; i++) { const p = F.at((i + 0.5) / n * F.L, 0, 0.15), out = i < n && !inB({ pts, holes: [] }, p[0], p[2]); if (out && u0 === null) u0 = i / n * F.L; if (!out && u0 !== null) { O.push([u0, i / n * F.L]); u0 = null; } }
  return O;
}
export function cutWall(T, F, m, u0, u1, y0, y1) {
  const D = T.entries.filter((d) => near(F, d.x, d.z, 0.65)).map((d) => ({ ...d, u: (d.x - F.x) * F.rx + (d.z - F.z) * F.rz })).filter((d) => d.u > u0 && d.u < u1).sort((p, q) => p.u - q.u);
  let u = u0; for (const d of D) { F.quad(T, m, u, d.u - d.w / 2, y0, y1); F.quad(T, m, d.u - d.w / 2, d.u + d.w / 2, d.h, y1); if (y0 < 0) F.quad(T, m, d.u - d.w / 2, d.u + d.w / 2, y0, 0); u = d.u + d.w / 2; }
  F.quad(T, m, u, u1, y0, y1); return D.map((d) => [d.u - d.w / 2, d.u + d.w / 2]);
}

// run a builder written for level ground, then raise everything it made
function lifted(B, T, dy, fn) {  // (front doors already stand at their final height)
  const c = B.colliders.length, l = (B._lights || []).length;
  T.dy = dy; fn(); T.dy = 0;
  for (const k of B.colliders.slice(c)) if (!k.gate && !k.ajar) { k.min.y += dy; k.max.y += dy; }
  B._lights = (B._lights || []).map((p, i) => (i < l ? p : [p[0], p[1] + dy, p[2]]));
}

// ---------------------------------------------------------------- one building from its footprint
function building(B, T, b, sp) {
  const eave = sp.eave ?? 10.5, style = sp.style || 'house', mine = (r) => !/^res[12]$/.test(b.name) || inB(b, (r[0] + r[2]) / 2, (r[1] + r[3]) / 2) || (r[1] === 179.6 && b.name === 'res1');
  const wings = (sp.wings || []).filter(mine), towers = (sp.towers || []).filter(mine);
  const wallM = style === 'tan' ? G.tan() : style === 'brick' ? G.brick() : style === 'concrete' ? G.concrete() : style === 'bryan' ? surface('rubble', { color: new THREE.Color(1.55, 1.42, 1.25), snow: 0.03 }) : G.stone(), t = G.trim();
  const gothic = style === 'house' || style === 'big' || style === 'hall';
  const quads = /^res[12]$/.test(b.name), whole = b.pts.reduce((a, p) => a + p[0], 0) / b.pts.length < -222;
  const baseAt = (x, z) => ((quads ? onTerrace(x, z) : whole) ? UP : 0);
  const rings = [b.pts, ...b.holes];
  T.wins = []; T.bays = [];
  for (const ring of rings) for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length], F = frame(a, c), L = F.L, inner = F.at(L / 2, 0, -1), base = F.y = baseAt(inner[0], inner[2]);
    const pass = b.name === 'res2' && [LINK.z0, LINK.z1].some((z) => near(F, LINK.x, z, 0.1)) ? (LINK.x - F.x) * F.rx : null, r = LINK.w / 2;
    const spans = pass === null ? [[0, L]] : [[0, pass - r], [pass + r, L]];
    const holes = T.entries.filter((d) => near(F, d.x, d.z, 0.35)).map((d) => ({ ...d, u: (d.x - F.x) * F.rx + (d.z - F.z) * F.rz })).sort((p, q) => p.u - q.u);
    for (const [u0, u1] of spans) {
      const H = holes.filter((d) => d.u > u0 && d.u < u1);
      wallStrip(B, F, u0, u1, 0, eave + base, H);
      if (H.length) {
        F.quad(T, wallM, u0, u1, -base, 0);
        if (H[0].arch) archWall(T, F, wallM, u0, u1, eave, H.map((d) => [d.u, d.w, d.h]));
        else { let u = u0; for (const d of H) { F.quad(T, wallM, u, d.u - d.w / 2, 0, eave); F.quad(T, wallM, d.u - d.w / 2, d.u + d.w / 2, d.h, eave); u = d.u + d.w / 2; } F.quad(T, wallM, u, u1, 0, eave); }
      } else F.quad(T, wallM, u0, u1, -base, eave);
      let u = u0;
      for (const d of [...H, { u: u1, w: 0 }]) { if (gothic && d.u - d.w / 2 > u) { F.box(T, t, u, d.u - d.w / 2, 0, 0.55, 0, 0.12); F.wedge(T, t, u, d.u - d.w / 2, 0.55, 0.72, 0, 0.12); } u = d.u + d.w / 2; }
      for (const d of H) frontDoor(B, F, d);
    }
    if (pass !== null) { // the wall over the arch, and its inner face towards the passage
      const p = F.at(pass, 0, -0.25), I = frame([F.at(pass + r, 0, -0.5)].map((q) => [q[0], q[2]])[0], [F.at(pass - r, 0, -0.5)].map((q) => [q[0], q[2]])[0], base);
      archWall(T, F, wallM, pass - r, pass + r, eave, [[pass, LINK.w, LINK.h]]); archWall(T, I, wallM, 0, LINK.w, LINK.h + 0.4, [[r, LINK.w, LINK.h]]);
      for (let k = 0; k < 3; k++) archBand(T, F, t, pass, 0, LINK.w + k * 0.28, LINK.h + k * 0.16, 0.14, k ? 0 : -0.5, 0.06 + k * 0.07);
      B.block(p[0] - r, base + LINK.h, p[2] - 0.5, p[0] + r, eave + base, p[2] + 0.5, true, 'stone');
    }
    if (gothic) {
      F.box(T, t, 0, L, eave - 0.3, eave - 0.05, 0, 0.14);
      if (L > 3) F.box(T, t, 0, L, 3.55, 3.7, 0, 0.07);     // string course above the ground floor
      // battlements where no pitched roof or tower comes down to this wall
      let run = null;
      const n = Math.max(1, Math.round(L / 1.2));
      for (let k = 0; k <= n; k++) {
        const u = ((k + 0.5) / n) * L, q = F.at(u, 0, -1.2);
        const flat = k < n && (sp.parapet || !wings.some((w) => inR(w, q[0], q[2], 0.4))) && !(sp.raised || []).some((w) => inR(w, q[0], q[2], 0.4)) && !towers.some((w) => inR(w, q[0], q[2], 0.4));
        if (flat && run === null) run = (k / n) * L;
        if (!flat && run !== null) { crenels(T, F, run, (k / n) * L, eave); run = null; }
      }
    } else { F.box(T, style === 'glass' ? G.lead() : style === 'bryan' ? surface('castconcrete') : t, 0, L, eave - 0.1, eave + 0.7, -0.4, 0.25, true); }
    const own = FACES.find(([q]) => near(F, q[0], q[1], 0.3));
    const fr = FRONTS.find(([q]) => near(F, q[0], q[1], 0.3)); if (fr) { if (!fr[2]) for (const { x, z } of holes) doorway(T, F, (x - F.x) * F.rx + (z - F.z) * F.rz); fr[1](T, F, eave); }
    if (fr && !fr[2]) continue;
    if (own) own[1](T, F, sp.raised && own[1] === grayBay ? sp.raised[0][4] : eave); else windows(T, F, b, sp, sp.face ? sp.face(F) : style, eave, fr?.[2]);
    for (const d of holes) if (d.quad) hang(T, F, d.quad, d.u, 3.06, [...T.wins, ...T.bays], eave - 0.35, 0.5, [1.15, 1], BAY + 0.9) || hang(T, F, d.quad, d.u, 3.06, [...T.wins, ...T.bays], eave - 0.35, 5, [1.15, 1, 0.85], BAY + 0.7); // the quad's shield over the door
  }
  for (const h of b.inside) h.wins = T.wins;
  T.wins = null;
  // roof deck over the whole footprint
  const sh = new THREE.Shape(b.pts.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (const h of b.holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
  const deck = new THREE.ShapeGeometry(sh), P = deck.attributes.position, I = deck.index;
  for (let i = 0; i < I.count; i += 3) T.poly(G.lead(), [0, 1, 2].map((k) => [P.getX(I.getX(i + k)), eave - 0.05, -P.getY(I.getX(i + k))]));

  for (const w of wings) {
    const top = eave + baseAt((w[0] + w[2]) / 2, (w[1] + w[3]) / 2);
    const R = gable(T, w, top, { dir: w[4], rnd, pitch: sp.pitch ?? 1.05, attic: w[0] !== -244 });
    // stone wall-dormers and chimneys wherever the long side is an outside wall
    for (const F of [R.S, R.N]) {
      const n = w[0] === -244 || sp.plain ? 0 : Math.floor(R.len / 7.2); // the link has its own gable
      for (let k = 0; k < n; k++) {
        const u = ((k + 0.5) / n) * R.len;
        const clear = [-1.8, 0, 1.8].every((d) => { const q = F.at(u + d, 0, 1.2), p = F.at(u + d, 0, -1); return !inB(b, q[0], q[2]) && inB(b, p[0], p[2]) && ![...wings, ...towers, ...(sp.raised || [])].some((v) => v !== w && inR(v, p[0], p[2])); });
        if (!clear) continue;
        const D = Object.assign(Object.create(Object.getPrototypeOf(F)), F, { y: 0 });
        if (sp.leaded) leadDormer(T, D, u, top, 1.05); else wallDormer(T, D, u, top, 1.05, () => pickGlass('rect', rnd, 0.5), k % 3 === 1 ? 3.3 : 2.6);
      }
    }
    for (let u = 11; u < R.len - 6; u += 19) {
      const q = R.S.at(u, 0, -R.span / 2 + 1.6);
      if (![...wings, ...towers].some((v) => v !== w && inR(v, q[0], q[2], 1))) chimney(T, q[0], q[2], top + R.rise * 0.5, top + R.rise + 1.3, R.alongX);
    }
  }
  for (const [x0, z0, x1, z1, h, dir] of sp.raised || []) { // a bay one storey higher than the range, under its own gables
    T.box(wallM, x0, eave - 0.1, z0, x1, h, z1); gable(T, [x0, z0, x1, z1], h, { dir, rnd, pitch: 1.05 }); T.box(t, x0 - 0.1, h - 0.3, z0 - 0.1, x1 + 0.1, h - 0.08, z1 + 0.1);
  }
  for (const [x0, z0, x1, z1, h, op] of towers) { const b0 = baseAt((x0 + x1) / 2, (z0 + z1) / 2); tower(B, T, x0, z0, x1, z1, eave + b0, h + b0, op); }
  for (const [x0, z0, x1, z1, h] of sp.blocks || []) {
    T.box(gothic && style !== 'glass' ? G.concrete() : wallM, x0, eave - 0.1, z0, x1, h, z1);
    T.box(G.lead(), x0 - 0.2, h, z0 - 0.2, x1 + 0.2, h + 0.3, z1 + 0.2);
  }
}

function windows(T, F, b, sp, style, eave, bare) {
  const L = F.L;
  if (L < 2.3) return;
  const clear = (u) => { const p = F.at(u); return bare?.some(([x, z, r]) => Math.hypot(p[0] - x, p[2] - z) < r); };
  const onDoor = (u, r = 2.6) => T.entries.some(({ x, z }) => { const p = F.at(u, 0, 0); return Math.hypot(p[0] - x, p[2] - z) < r; });
  if (style === 'house' || style === 'big') {
    const bayW = style === 'house' ? 3.9 : 4.4, n = Math.max(1, Math.round(L / bayW)), p = L / n;
    const front = L > 6 && L < 13.5 && n <= 3;               // the end of a projecting wing
    const st = Math.round((eave - 0.6) / 3.4), glass = () => pickGlass('rect', rnd, 0.42);
    // doorways first
    for (const { x, z, single, w: dw, h: dh } of T.entries) {
      const u = (x - F.x) * F.rx + (z - F.z) * F.rz, w = (x - F.x) * F.nx + (z - F.z) * F.nz;
      if (single) { if (near(F, x, z, 0.35)) houseDoor(T, F, u, eave, dw, dh, glass); } else if (Math.abs(w) < 0.7 && u > 1.8 && u < L - 1.8) (PORCHES.some((q) => Math.hypot(q[0] - x, q[1] - z) < 1) ? porch : doorway)(T, F, u);
    }
    const house = T.entries.filter((d) => d.single && near(F, d.x, d.z, 0.35)).map((d) => (d.x - F.x) * F.rx + (d.z - F.z) * F.rz), tight = (u) => Math.min(9, ...house.map((h) => 2 * (Math.abs(u - h) - BAY - 0.4))); // room for a window beside the bay of a door
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * p;
      for (let f = 0; f < st; f++) {
        const y = 1.15 + f * 3.4; if (clear(u)) continue;
        if (tight(u) < 0.9 || (f === 0 && !house.length && onDoor(u))) continue;
        if (front && n === 3 && i !== 1) { mullioned(T, F, u, y, 0.75, 1.6, 1, glass, { hood: f === 0 }); continue; }
        if (front && style === 'house' && i === (n >> 1) && f === 1) { oriel(T, F, u, y - 0.25, Math.min(3, p * 0.75), 3.4 + 1.9, glass); continue; }
        if (front && style === 'house' && i === (n >> 1) && f === 2) continue; // covered by the oriel
        // broad three- and four-light casements, as photographed on the residential and academic quads
        const lights = p > 3.4 ? (style === 'big' ? 4 - (i % 2) : [3, 4, 2, 3][(i + (f ? 1 : 0)) % 4]) : p > 2.9 ? 2 : 1;
        const w = [0, 0.8, 1.5, 2.1, 2.7][lights];
        if (style === 'big' && L > 20 && i % 3 === 1 && p > 3.4) { // the narrow bay: arched top light over carved limestone panels
          if (f) F.box(T, G.trim(), u - 0.95, u + 0.95, y - 1.5, y - 0.2, 0, 0.09);
          if (f) for (const s of [-0.45, 0.45]) F.box(T, G.trim(), u + s - 0.26, u + s + 0.26, y - 1.2, y - 0.6, 0.09, 0.15);
          if (f === st - 1) traceried(T, F, u, y, 1.5, 2.1, 2, glass, { flat: 0.5, thick: 0.16 }); else mullioned(T, F, u, y, 1.5, 1.85, 2, glass, { cusp: true });
          continue;
        }
        if (tight(u) < w) { const v = tight(u); mullioned(T, F, u, y, v, 1.75, Math.max(1, Math.round(v / 0.7)), glass); } else if (w + 0.9 > p) { const v = Math.max(0.6, p - 1.2); mullioned(T, F, u, y, v, 1.7, Math.max(1, Math.round(v / 0.7)), glass); } else mullioned(T, F, u, y, w, 1.75, lights, glass, { hood: style === 'big' && f === st - 1, cusp: style === 'big' });
      }
      if (style === 'big' && i > 0 && L > 14 && !onDoor(i * p) && !clear(i * p)) buttress(T, F, i * p, eave, { d: 0.7, w: 0.7 });
    }
    // lead downpipes with hopper heads
    if (L > 12) for (const u of [p * 0.06 + 0.3, L - p * 0.06 - 0.3]) { F.box(T, G.lead(), u - 0.06, u + 0.06, 0.2, eave - 0.9, 0, 0.13); F.box(T, G.lead(), u - 0.2, u + 0.2, eave - 0.9, eave - 0.4, 0, 0.28); }
  } else if (style === 'gymhall') { for (const d of T.entries) if (near(F, d.x, d.z, 0.5)) doorway(T, F, (d.x - F.x) * F.rx + (d.z - F.z) * F.rz); gymHall(T, F, eave);
  } else if (style === 'glazed') { for (const d of T.entries) if (near(F, d.x, d.z, 0.5)) doorway(T, F, (d.x - F.x) * F.rx + (d.z - F.z) * F.rz); glazed(T, F, eave, (u) => onDoor(u, 3.2));
  } else if (style === 'bryan') { bryanWall(T, F, eave, (u, r) => onDoor(u, r));
  } else if (style === 'tan') { tan(T, F, eave, (u) => onDoor(u, 2.9));
  } else if (style === 'hall') {
    // great hall / reading room: small windows below, tall traceried ones above, buttresses between
    const n = L > 6 && L < 9.5 ? 1 : Math.max(1, Math.round(L / 5)), p = L / n;                  // one great window in a gabled end
    for (const { x, z } of T.entries) { const u = (x - F.x) * F.rx + (z - F.z) * F.rz, w = (x - F.x) * F.nx + (z - F.z) * F.nz; if (Math.abs(w) < 0.7 && u > 1.6 && u < L - 1.6) doorway(T, F, u, { w: 2.2, h: 3.1 }); }
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * p;
      if (!onDoor(u)) mullioned(T, F, u, 1.1, Math.min(2.1, p * 0.55), 1.7, p > 4 ? 3 : 2, () => pickGlass('rect', rnd, 0.6), { hood: true });
      if (n === 1 && L > 6) traceried(T, F, u, 3.9, 4.6, eave - 4.4, 5, () => pickGlass('diamond', rnd, 1), { flat: 0.6 });
      else traceried(T, F, u, 4.5, Math.min(2.9, p * 0.62), eave - 5.4, p > 4 ? 3 : 2, () => pickGlass('diamond', rnd, 0.85), { flat: 0.7 });
      if (n === 1 && L > 6) break;
      if (i > 0 && !onDoor(i * p)) buttress(T, F, i * p, eave);
    }
  } else if (style === 'glass') {
    const n = Math.max(1, Math.round(L / 1.9)), p = L / n;
    for (let i = 0; i < n; i++) { const y0 = onDoor((i + 0.5) * p, 1 + p / 2) ? 3.05 : 0.5; F.quad(T, glassMat('sheet', '#ffe2b0', rnd() < 0.8), i * p + 0.05, (i + 1) * p - 0.05, y0, eave - 0.4, 0.03); seen(T, F, (i + 0.5) * p, y0, p - 0.1, eave - 0.4 - y0, 1); if (y0 > 1) { F.box(T, G.iron(), i * p - 0.05, i * p + 0.05, 3, eave, 0, 0.16); continue; } F.box(T, G.iron(), i * p - 0.05, i * p + 0.05, 0, eave, 0, 0.16); }
    for (let y = 3; y < eave - 1; y += 3) F.box(T, G.iron(), 0, L, y, y + 0.12, 0, 0.14);
  } else {
    const n = Math.max(1, Math.round(L / 3.6)), p = L / n;
    for (let y = 1.2; y < eave - 1.8; y += 3.7) for (let i = 0; i < n; i++) { if (y < 3 && onDoor((i + 0.5) * p, 1.1 + p * 0.3)) continue; F.quad(T, glassMat('sheet', '#ffe6bc', rnd() < 0.3), (i + 0.2) * p, (i + 0.8) * p, y, y + 1.9, 0.03); seen(T, F, (i + 0.5) * p, y, p * 0.6, 1.9, 2);
      if (style === 'brick') { const [a, c] = [(i + 0.2) * p, (i + 0.8) * p], t = G.trim(), ir = G.iron(); F.box(T, t, a - 0.12, c + 0.12, y - 0.2, y, 0, 0.14); F.box(T, t, a - 0.12, c + 0.12, y + 1.9, y + 2.16, 0, 0.07); for (const q of [a, (a + c) / 2, c]) F.box(T, ir, q - 0.04, q + 0.04, y, y + 1.9, 0, 0.07); F.box(T, ir, a, c, y + 1.25, y + 1.31, 0, 0.06); } }
    if (style === 'brick') { const t = G.trim(); for (let i = 0; i < n; i++) if (!onDoor((i + 0.5) * p, 1.2 + p / 2)) { F.box(T, t, i * p, (i + 1) * p, 0, 0.8, 0, 0.1); } for (let y = 4.3; y < eave - 1; y += 3.7) F.box(T, t, 0, L, y, y + 0.14, 0, 0.06); for (let i = 0; i <= n; i += 2) { const u = Math.min(L - 0.3, Math.max(0.3, i * p)); if (!onDoor(u, 1.6)) F.box(T, G.brick(), u - 0.3, u + 0.3, 0.8, eave - 0.1, 0, 0.16); } }
    if (style === 'concrete') for (let i = 0; i <= n; i++) F.box(T, G.concrete(), i * p - 0.2, i * p + 0.2, onDoor(i * p, 1.3) ? 3 : 0, eave, 0, 0.5);
  }
}

// ---------------------------------------------------------------- hand-modelled fronts
// Old Chem: three limestone arches between the gabled bays, a carved oriel stacked above them
function oldChemFront(T, F, eave) {
  const m = F.L / 2, t = G.trim(), glass = () => pickGlass('rect', rnd, 0.55);
  loggia(T, F, 0, F.L, 3.6); doorway(T, F, m, { cheeks: false, lanterns: false });
  F.box(T, t, m - 1.9, m + 1.9, 4.8, eave, 0, 0.45);
  const K = frame([F.at(m - 1.9, 0, 0.45)].map((p) => [p[0], p[2]])[0], [F.at(m + 1.9, 0, 0.45)].map((p) => [p[0], p[2]])[0]);
  for (const y of [5.3, 9]) { mullioned(T, K, 1.9, y, 2.9, 2.2, 4, glass, { cusp: true, transom: 0.55 }); for (const q of [-2.9, 2.9]) mullioned(T, F, m + q, y, 0.8, 1.8, 1, glass); }
  for (let k = 0; k < 4; k++) K.box(T, t, 0.55 + k * 0.75, 1.0 + k * 0.75, 7.85, 8.5, 0, 0.12);
  crenels(T, K, 0, K.L, eave, { h: 0.4 });
}
// Davison: a limestone frontispiece between the octagonal turrets, red doors under an ogee hood
function davisonFront(T, F) {
  const m = F.L / 2, r = 2.5, t = G.trim(), glass = () => pickGlass('rect', rnd, 0.8), a = F.at(m - r, 0, 0.5), b = F.at(m + r, 0, 0.5), K = frame([a[0], a[2]], [b[0], b[2]]);
  archWall(T, K, t, 0, r * 2, 17.2, [[r, 2.4, 3.1]]); archBand(T, K, t, r, 0, 2.4, 3.1, 0.1, -1, 0.01);
  for (const [u, q] of [[m - r, 0], [m + r, 1]]) { const e = [F.at(u, 0, 0), F.at(u, 0, 0.5), F.at(u, 17.2, 0.5), F.at(u, 17.2, 0)]; T.poly(t, q ? e.reverse() : e); }
  T.poly(t, [F.at(m - r, 17.2, 0.5), F.at(m + r, 17.2, 0.5), F.at(m + r, 17.2, 0), F.at(m - r, 17.2, 0)]);
  for (let k = 0; k < 3; k++) archBand(T, K, t, r, 0, 2.4 + k * 0.32, 3.1 + k * 0.18, 0.16, 0, 0.12 + k * 0.12);
  for (const s of [-1, 1]) { const q = [K.at(r + s * 1.7, 3.6, 0.42), K.at(r + s * 0.15, 5.4, 0.42), K.at(r + s * 0.15, 4.9, 0.42), K.at(r + s * 1.5, 3.3, 0.42)]; T.poly(t, s > 0 ? q.reverse() : q); T.poly(t, s > 0 ? [...q].reverse() : [...q].reverse()); }
  K.box(T, t, r - 0.14, r + 0.14, 5.2, 6, 0, 0.45);
  for (const q of [-1.85, -1.1, 1.1, 1.85]) K.box(T, t, r + q - 0.24, r + q + 0.24, 4.9, 5.4, 0, 0.12);
  for (const q of [-1.7, -0.57, 0.57, 1.7]) traceried(T, K, r + q, 6.3, 0.6, 1.9, 1, glass, { thick: 0.1 });
  K.box(T, t, 0, r * 2, 8.5, 8.75, 0, 0.3);
  mullioned(T, K, r - 1.2, 9.3, 1.5, 2.2, 2, glass, { cusp: true }); mullioned(T, K, r + 1.2, 9.3, 1.5, 2.2, 2, glass, { cusp: true });
  K.box(T, t, 0, r * 2, 11.9, 12.1, 0, 0.3); mullioned(T, K, r, 12.7, 4, 2.4, 5, glass, { cusp: true, transom: 0.5 });
  crenels(T, K, 0, r * 2, 17.2, { h: 0.5 });
  for (const s of [-1, 1]) wallLantern(T, K, r + s * 2.15, 2.6);
}
// Crowell's range beside House F, window by window from street-level photographs: [z, first floor, lights]
function crowellEast(T, F, eave) {
  const t = G.trim(), glass = () => pickGlass('rect', rnd, 0.42), U = (z) => (z - F.z) * F.rz, W = [0, 0.6, 1.25, 1.9, 2.5, 3.2];
  for (const [z, f, n] of [[210.7, 0, 2], [205, 0, 2], [194.3, 0, 4], [210.7, 1, 2], [208.4, 1, 1], [205, 1, 2], [195.2, 1, 3], [192, 1, 1], [210.6, 2, 3], [208.4, 2, 1], [205, 2, 2], [199.3, 2, 4], [195.2, 2, 3], [192, 2, 1]]) mullioned(T, F, U(z), 1.15 + f * 3.4, W[n], 1.6, n, glass);
  // the oriel: five lights on a moulded corbel, over a small three-part window
  const o = U(199.3), d = 0.55, a = F.at(o - 1.85, 0, d), b = F.at(o + 1.85, 0, d), K = frame([a[0], a[2]], [b[0], b[2]], F.y);
  F.box(T, G.stone(), o - 1.85, o + 1.85, 4.0, 6.75, 0, d); F.box(T, t, o - 1.95, o + 1.95, 6.75, 6.95, 0, d + 0.12); F.box(T, t, o - 1.95, o + 1.95, 3.85, 4.1, 0, d + 0.1);
  for (let k = 0; k < 4; k++) F.box(T, t, o - 1.75 + k * 0.12, o + 1.75 - k * 0.12, 3.6 - k * 0.24, 3.85 - k * 0.24, 0, d - k * 0.13);
  mullioned(T, K, 1.85, 4.5, 3.1, 1.75, 5, glass);
  mullioned(T, F, o, 1.0, 1.25, 1.5, 2, glass); for (const s of [-1.5, 1.5]) mullioned(T, F, o + s, 1.0, 0.6, 1.5, 1, glass);
  const u = U(CROWELL_DOOR), w = 1.5, h = 2.45;
  archBand(T, F, t, u, 0, w, h, 0.1, -0.5, 0.01);
  for (let k = 0; k < 3; k++) archBand(T, F, t, u, 0, w + k * 0.28, h + k * 0.16, 0.14, 0, 0.12 + k * 0.05);
  F.box(T, t, u - 1.05, u + 1.05, 0, 0.08, 0, 1); wallLantern(T, F, u, h + 0.75);
  for (const z of [212.02, 197]) { const p = U(z); F.box(T, G.copper(), p - 0.06, p + 0.06, 0.2, eave - 0.9, 0, 0.13); F.box(T, G.copper(), p - 0.2, p + 0.2, eave - 0.9, eave - 0.45, 0, 0.28); }
}
// The link to House F: an arch at the foot, two storeys of windows in one limestone panel with three shields between, a gable on top
function linkFront(T, F, eave) {
  const t = G.trim(), s = G.stone(), u = (LINK.x - F.x) * F.rx, glass = () => pickGlass('rect', rnd, 0.6);
  F.box(T, t, u - 1.15, u + 1.15, 4.75, 9.95, 0, 0.06);
  const D = Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.nx * 0.06, z: F.z + F.nz * 0.06 });
  mullioned(T, D, u, 5.0, 1.8, 1.5, 3, glass, { cusp: true }); mullioned(T, D, u, 8.15, 1.8, 1.5, 3, glass);
  for (const q of [-0.6, 0, 0.6]) { D.box(T, t, u + q - 0.2, u + q + 0.2, 7.25, 7.65, 0, 0.09); T.poly(t, [D.at(u + q, 6.95, 0.09), D.at(u + q + 0.2, 7.25, 0.09), D.at(u + q - 0.2, 7.25, 0.09)]); }
  mullioned(T, F, (-240.95 - F.x) * F.rx, 1.15, 1.0, 1.5, 2, glass);
  // the gable, running back into the roof
  const r = 1.7, y0 = eave + 0.35, top = y0 + r * 1.15, p = (a, y, w) => F.at(u + a, y, w), e = 0.05, back = (y) => -(y - eave) / 1.05;
  T.poly(s, [p(-r, eave - 0.3, e), p(r, eave - 0.3, e), p(r, y0, e), p(0, top, e), p(-r, y0, e)]);
  T.poly(s, [p(-r, eave - 0.3, 0), p(-r, eave - 0.3, e), p(-r, y0, e), p(-r, y0, back(y0))]); T.poly(s, [p(r, eave - 0.3, e), p(r, eave - 0.3, 0), p(r, y0, back(y0)), p(r, y0, e)]);
  T.poly(G.slate(), [p(r, y0, e), p(r, y0, back(y0)), p(0, top, back(top)), p(0, top, e)]); T.poly(G.slate(), [p(-r, y0, back(y0)), p(-r, y0, e), p(0, top, e), p(0, top, back(top))]);
  for (const q of [-1, 1]) {
    const a = [p(q * (r + 0.12), y0 - 0.15, 0.16), p(0, top, 0.16), p(0, top + 0.24, 0.16), p(q * (r + 0.12), y0 + 0.09, 0.16)]; T.poly(t, q > 0 ? a : a.reverse());
    const b = [p(q * (r + 0.12), y0 + 0.09, 0.16), p(0, top + 0.24, 0.16), p(0, top + 0.24, -0.2), p(q * (r + 0.12), y0 + 0.09, -0.2)]; T.poly(t, q > 0 ? b : b.reverse());
  }
}
// the covered way behind that arch
function linkPassage(B, T) {
  const { x, z0, z1, w, h } = LINK, r = w / 2, y = UP, H = h + 0.4, s = G.stone();
  for (const q of [-1, 1]) { const a = x + q * r, b = a + q * 0.4; T.box(s, Math.min(a, b), y, z0 + 0.4, Math.max(a, b), y + H, z1 - 0.4); B.block(Math.min(a, b), y, z0, Math.max(a, b), y + H, z1, true, 'stone'); }
  T.poly(G.trim(), [[x - r, y + H, z0 + 0.4], [x + r, y + H, z0 + 0.4], [x + r, y + H, z1 - 0.4], [x - r, y + H, z1 - 0.4]]);
  B.block(x - r, y + H, z0, x + r, y + H + 0.3, z1, true, 'stone');
  T.box(G.lantern(), x - 0.13, y + H - 0.6, 216, x + 0.13, y + H - 0.25, 216.26); T.box(G.iron(), x - 0.02, y + H - 0.25, 216.11, x + 0.02, y + H, 216.15);
  B._lights = [...(B._lights || []), [x, y + H - 0.9, 216.1]];
}
// Gray Building: the gabled bay beside its door is almost all window, a gridded limestone screen
function grayBay(T, F, eave) {
  const m = F.L / 2, t = G.trim(), glass = () => pickGlass('rect', rnd, 1);
  F.box(T, t, m - 2.1, m + 2.1, 0.8, eave - 1.6, 0, 0.1);
  const D = Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.nx * 0.1, z: F.z + F.nz * 0.1 });
  mullioned(T, D, m, 1.2, 3.4, 2.4, 4, glass, { transom: 0.5 }); mullioned(T, D, m, 4.6, 3.4, 4.3, 4, glass, { transom: 0.5, cusp: true });
  const c = F.at(0.1, 0, 0); octagon(T, G.stone(), c[0], c[2], 0.75, 0, 18.5); // tall octagonal stack on the corner
  for (const y of [3.6, 10.6, 15, 18.3]) octagon(T, t, c[0], c[2], 0.88, y, y + 0.22, 0.88, t);
}

// The Bryan Center's plaza entrance: a glazed front under a deep canopy, rows of roof lights behind
// Canted bay window two storeys tall, with a crenellated lead cap and a corbelled foot
function oriel(T, F, u, y, w, h, glass) {
  const d = 0.8, r = w / 2, t = G.trim(), s = r * 0.55; { const q = F.at(u, y - 1); T.bays?.push([q[0], q[2], q[1], w + 0.2, h + 2]); }
  const P = [[u - r, 0], [u - s, d], [u + s, d], [u + r, 0]].map(([a, k]) => { const q = F.at(a, 0, k); return [q[0], q[2]]; });
  const pane = [glass(), glass()];
  for (let i = 0; i < 3; i++) {
    const K = frame(P[i], P[i + 1]);
    K.quad(T, t, 0, K.L, y, y + h);
    for (const yy of [y + 0.45, y + 0.45 + 3.4]) if (yy + 1.4 < y + h) {
      const n = i === 1 ? Math.max(2, Math.round(K.L / 0.6)) : 1, m = 0.12;
      for (let k = 0; k < n; k++) K.quad(T, pane[yy > y + 2 ? 1 : 0], m + (k / n) * (K.L - m), ((k + 1) / n) * (K.L - m), yy, yy + 1.35, 0.02);
      K.box(T, t, 0, K.L, yy + 0.9, yy + 0.98, 0, 0.06); K.box(T, t, 0, K.L, yy - 0.16, yy - 0.04, 0, 0.1);
    }
    K.box(T, t, 0, K.L, y + h, y + h + 0.3, -0.2, 0.1, true);
    for (let k = 0; k < 2; k++) K.box(T, t, K.L * (0.12 + k * 0.5), K.L * (0.38 + k * 0.5), y + h + 0.3, y + h + 0.65, -0.2, 0.06, true);
    T.poly(t, [F.at(u, y - 1, 0.02), [P[i][0], y, P[i][1]], [P[i + 1][0], y, P[i + 1][1]]].map((q, k, A) => A[[0, 2, 1][k]]));
  }
  T.poly(G.lead(), P.map(([x, z]) => [x, y + h + 0.05, z]));
}

function tower(B, T, x0, z0, x1, z1, y0, h, o) {
  const C = [[x0, z0], [x0, z1], [x1, z1], [x1, z0]].reverse(), s = G.stone(), t = G.trim();
  for (let i = 0; i < 4; i++) {
    const F = frame(C[(i + 1) % 4], C[i]), L = F.L, K = F.nx * ((x0 + x1) / 2 - F.x) + F.nz * ((z0 + z1) / 2 - F.z) > 0 ? frame(C[i], C[(i + 1) % 4]) : F;
    K.quad(T, s, 0, L, y0 - 0.4, h, 0.06);
    for (let y = y0 + 0.4; y < h - 0.4; y += 3.6) K.box(T, t, 0, L, y, y + 0.16, 0.06, 0.18);
    const top = h - y0 > 7 ? 4.2 : 2.6, n = L > 8 ? 2 : 1;
    if (o.small) { // paired casements up the middle and a limestone panel over them, long-and-short quoins on the corners
      for (let y = y0 + 1.6; y < h - 3; y += 3.6) { mullioned(T, K, L / 2, y, 1.9, 1.7, 3, () => pickGlass('rect', rnd, 0.5), { hood: true }); K.box(T, t, L / 2 - 0.9, L / 2 + 0.9, y - 0.75, y - 0.3, 0.06, 0.12); }
      for (let y = y0, k = 0; y < h - 0.6; y += 0.6, k++) { const q = k % 2 ? 0.45 : 0.8; K.box(T, t, 0, q, y, y + 0.55, 0.06, 0.1); K.box(T, t, L - q, L, y, y + 0.55, 0.06, 0.1); }
      crenels(T, K, 0.02, L - 0.02, h, { h: 0.9 }); continue;
    }
    if (o.ribs) for (let u = 2.2; u < L - 2; u += (L - 4.4) / 4) K.box(T, t, u - 0.14, u + 0.14, y0 + 3.6, h, 0.06, 0.3);
    for (let k = 0; k < n; k++) traceried(T, K, ((k + 0.5) / n) * (L - 2) + 1, h - top - 1, Math.min(2.1, (L - 3) / n * 0.62), top, 2, () => pickGlass('diamond', rnd, 0.6), { w: 0.06 });
    crenels(T, K, 0.02, L - 0.02, h, { h: 0.9 });
  }
  T.poly(G.lead(), [[x0, h + 0.1, z1], [x1, h + 0.1, z1], [x1, h + 0.1, z0], [x0, h + 0.1, z0]]);
  if (o.turrets) for (const [x, z] of C) {
    const R = o.r ?? 1.35; octagon(T, s, x, z, R, 0, h + 1.6);
    for (const y of [0.5, 4, y0, h - 3, h + 1.4]) octagon(T, t, x, z, R + 0.15, y, y + 0.2, R + 0.15, t);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; const px = x + Math.cos(a) * (R - 0.2), pz = z + Math.sin(a) * (R - 0.2); if (k % 2 === 0) T.box(t, px - 0.3, h + 1.6, pz - 0.3, px + 0.3, h + 2.4, pz + 0.3); }
    B.cyl(x, z, 1.4, 0, h, true, 'stone');
  } else for (const [x, z] of C) pinnacle(T, x + (x === x0 ? 0.3 : -0.3), z + (z === z0 ? 0.3 : -0.3), 0.36, h + 1.2, 2.6);
}

// ---------------------------------------------------------------- Crowell Quad's two gates
// Vaulted passages along X through [x0,x1], one per centre in `zs`
function passages(B, T, x0, x1, z0, z1, zs, w, h, H) {
  const s = G.stone(), t = G.trim(), A = archPts(w, h, 7);
  let z = z0;
  for (const zc of zs) {
    B.block(x0, 0, z, x1, H, zc - w / 2, true, 'stone'); z = zc + w / 2;
    const Q = [[w / 2, 0], ...A, [-w / 2, 0]];
    for (let i = 0; i < Q.length - 1; i++) T.poly(i === 0 || i === Q.length - 2 ? s : t, [[x0, Q[i][1], zc + Q[i][0]], [x0, Q[i + 1][1], zc + Q[i + 1][0]], [x1, Q[i + 1][1], zc + Q[i + 1][0]], [x1, Q[i][1], zc + Q[i][0]]]);
    B._lights = [...(B._lights || []), [(x0 + x1) / 2, h - 1, zc]];
  }
  B.block(x0, 0, z, x1, H, z1, true, 'stone'); B.block(x0, h, z0, x1, H, z1, true, 'stone');
}
// West range: twin arches under a corbelled, battlemented oriel and a stone gable
function crowellTwinGate(B, T) {
  const x0 = -299.4, x1 = -288.5, z0 = 179.6, z1 = 189.6, zc = 184.6, w = 3.3, h = 4.1, H = 10.6, s = G.stone(), t = G.trim();
  passages(B, T, x0, x1, z0, z1, [zc - 2.05, zc + 2.05], w, h, H);
  for (const F of [frame([x0, z0], [x0, z1]), frame([x1, z1], [x1, z0])]) {
    const L = F.L, m = L / 2, glass = () => pickGlass('rect', rnd, 0.9);
    archWall(T, F, s, 0, L, H, [[m - 2.05, w, h], [m + 2.05, w, h]]);
    for (const q of [-2.05, 2.05]) { archBand(T, F, t, m + q, 0, w, h, 0.16, -0.5, 0.06); archBand(T, F, t, m + q, 0, w + 0.32, h + 0.18, 0.16, 0, 0.16); archBand(T, F, t, m + q, 0, w + 0.64, h + 0.36, 0.1, 0, 0.24); }
    F.box(T, t, m - 0.4, m + 0.4, 0, 3.4, 0, 0.12);
    // corbel spreading from the pier up to the oriel, then stone, glass, battlements
    const ring = (r, d, y) => [[-r, 0], [-r * 0.55, d], [r * 0.55, d], [r, 0]].map(([a, k]) => F.at(m + a, y, k));
    const R = [ring(0.3, 0.12, 3.2), ring(1.1, 0.45, 3.9), ring(1.9, 0.85, 4.4), ring(1.9, 0.85, 5.3), ring(1.9, 0.85, 7.2), ring(1.9, 0.85, 8.2)];
    for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < 3; k++) T.poly(i < 2 || i === 3 ? t : s, [R[i][k], R[i][k + 1], R[i + 1][k + 1], R[i + 1][k]]);
    for (let k = 0; k < 3; k++) {
      const a = R[3][k], b = R[3][k + 1], K = frame([a[0], a[2]], [b[0], b[2]]), n = k === 1 ? 3 : 1, p = K.L / n;
      for (let i = 0; i < n; i++) K.quad(T, glass(), i * p + 0.12, (i + 1) * p - 0.12, 5.5, 7, 0.03);
      K.box(T, t, 0, K.L, 5.25, 5.42, 0, 0.1); K.box(T, t, 0, K.L, 7.08, 7.25, 0, 0.12); K.box(T, t, 0, K.L, 8.1, 8.25, 0, 0.1);
      for (let i = 0; i < n; i++) K.box(T, t, (i + 0.2) * p, (i + 0.8) * p, 8.25, 8.75, -0.25, 0.04, true);
    }
    T.poly(G.lead(), R[5]);
    mullioned(T, F, m, 8.75, 2.4, 1.5, 3, glass);
    for (const q of [1.1, L - 1.1]) { mullioned(T, F, q, 5.4, 1.1, 1.6, 2, glass); }
    F.box(T, t, 0, 0.9, 0, 0.6, 0, 0.12); F.box(T, t, L - 0.9, L, 0, 0.6, 0, 0.12);
  }
  T.poly(G.lead(), [[x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0]]);
}
// The low block at each side of the lawn: a moulded archway at the head of a stair, a two-light
// window over it, and a steep roof with a coped end
function archBlock(B, T, [x0, z0, x1, z1, zc]) {
  const w = 2.4, h = 3.5, H = 6.3, s = G.stone(), t = G.trim(), south = zc > 184;
  passages(B, T, x0, x1, z0, z1, [zc], w, h, H);
  for (const F of [frame([x0, z0], [x0, z1]), frame([x1, z1], [x1, z0])]) {
    const u = (zc - z0) * F.rz > 0 ? zc - z0 : z1 - zc;
    if (F.nx > 0) F.quad(T, s, 0, F.L, -UP, 0);
    archWall(T, F, s, 0, F.L, H, [[u, w, h]]);
    for (let k = 0; k < 3; k++) archBand(T, F, t, u, 0, w + k * 0.32, h + k * 0.18, 0.16, k ? 0 : -0.5, 0.08 + k * 0.08);
    mullioned(T, F, u, 4.35, 1.3, 1.45, 2, () => pickGlass('rect', rnd, 0.8));
    F.box(T, G.copper(), 0, F.L, H - 0.12, H + 0.02, 0, 0.22);
    wallLantern(T, F, u + (F.L - u > u ? 1.75 : -1.75), 2.5);
  }
  const E = south ? frame([x1, z0], [x0, z0]) : frame([x0, z1], [x1, z1]);
  E.quad(T, s, 0, E.L, -UP, H); E.box(T, t, 0, E.L, 0.55, 0.7, 0, 0.08);
  for (const u of [0.45, E.L - 0.45]) buttress(T, E, u, H, { w: 0.8, d: 0.45 });
  gable(T, [x0, z0, x1, z1], H, { dir: 'z', pitch: 0.95, attic: false, ends: south ? [true, false] : [false, true] });
  // a lantern hangs in the vault
  T.box(G.lantern(), (x0 + x1) / 2 - 0.14, 2.75, zc - 0.14, (x0 + x1) / 2 + 0.14, 3.1, zc + 0.14);
}
// Steps climbing west from x = EDGE + `out` to a landing level with the terrace, between sloping parapets
function terraceSteps(B, T, zc, w) {
  const n = 9, run = 0.34, t = G.trim(), s = G.stone(), top = EDGE + 0.7, r = w / 2;
  B.box((EDGE - 0.5 + top) / 2, 0, zc, top - EDGE + 0.5, UP + 0.01, w, t, { occlude: false, surf: 'stone' });
  for (let i = 1; i < n; i++) B.box(top + (i - 0.5) * run, 0, zc, run, UP * (n - i) / n, w, t, { occlude: false, surf: 'stone' });
  for (const c of B.colliders.slice(-n)) c.step = true; // bears can climb these
  const x1 = top + (n - 1) * run + 0.35;
  for (const q of [-1, 1]) { // Duke stone parapet following the slope, limestone coping, square end pier
    const a = zc + q * r, b = zc + q * (r + 0.42), z0 = Math.min(a, b), z1 = Math.max(a, b), y0 = UP + 0.55, y1 = 0.55;
    const F = frame([EDGE, z1], [x1, z1]), K = frame([x1, z0], [EDGE, z0]), d = top - EDGE;
    T.poly(s, [F.at(0, 0), F.at(F.L, 0), F.at(F.L, y1), F.at(d, y0), F.at(0, y0)]);
    T.poly(s, [K.at(0, 0), K.at(K.L, 0), K.at(K.L, y0), K.at(K.L - d, y0), K.at(0, y1)]);
    T.box(t, EDGE, y0, z0 - 0.05, top, y0 + 0.12, z1 + 0.05);
    const c = 0.12, A = [top, y0], Z = [x1, y1], e = 0.05;
    T.poly(t, [[A[0], A[1] + c, z1 + e], [Z[0], Z[1] + c, z1 + e], [Z[0], Z[1] + c, z0 - e], [A[0], A[1] + c, z0 - e]]);
    T.poly(t, [[A[0], A[1], z1 + e], [Z[0], Z[1], z1 + e], [Z[0], Z[1] + c, z1 + e], [A[0], A[1] + c, z1 + e]]);
    T.poly(t, [[Z[0], Z[1], z0 - e], [A[0], A[1], z0 - e], [A[0], A[1] + c, z0 - e], [Z[0], Z[1] + c, z0 - e]]);
    T.box(s, x1 - 0.1, 0, z0 - 0.04, x1 + 0.4, 0.75, z1 + 0.04); T.box(t, x1 - 0.16, 0.75, z0 - 0.1, x1 + 0.46, 0.88, z1 + 0.1);
    for (let k = 0; k < 4; k++) { // solid, stepped down with the slope
      const xa = EDGE + (x1 + 0.4 - EDGE) * k / 4, xb = EDGE + (x1 + 0.4 - EDGE) * (k + 1) / 4, f = Math.max(0, (xa - top) / (x1 - top));
      B.block(xa, 0, z0, xb, y0 + (y1 - y0) * Math.min(1, f) + c, z1, false, 'stone');
    }
  }
}
export const STEPS_Z = 187.6;
function terraceEdge(B, T) {
  const s = G.stone(), t = G.trim(), za = ARCHES[1][3], zb = ARCHES[0][1], g = 1.85, H = UP + 0.35, xw = EDGE, x0 = xw - 0.5;
  for (const [a, b] of [[za, STEPS_Z - g], [STEPS_Z + g, zb]]) {
    const F = frame([xw, b], [xw, a]), n = Math.max(2, Math.round(F.L / 4.6));
    F.box(T, s, 0, F.L, 0, H, -0.5, 0, true);
    for (const y of [0.42, 1.22]) F.box(T, t, 0, F.L, y, y + 0.13, 0, 0.05);
    for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.32, Math.max(0.32, i * F.L / n)); F.box(T, s, u - 0.32, u + 0.32, 0, H, 0, 0.16); }
    F.box(T, t, 0, F.L, H, H + 0.14, -0.58, 0.22, true);
    B.block(x0, 0, a, xw, H + 0.14, b, false, 'stone');
  }
  terraceSteps(B, T, STEPS_Z, 2.9);
  for (const a of ARCHES) terraceSteps(B, T, a[4], 2.4);
}
// The clock tower over the gate between Crowell and the long quad
function crowellClockTower(B, T) {
  const x0 = -252.6, x1 = -240.2, z0 = 179.75, z1 = 190.65, zc = 184.6, w = 3, h = 4.3, H = 28, s = G.stone(), t = G.trim();
  passages(B, T, x0, x1, z0, z1, [zc], w, h, H);
  const faces = [frame([x0, z0], [x0, z1]), frame([x1, z1], [x1, z0]), frame([x0, z1], [x1, z1]), frame([x1, z0], [x0, z0])];
  faces.forEach((F, i) => {
    const L = F.L, m = L / 2, gate = i < 2, u = gate ? (F.rz > 0 ? zc - z0 : z1 - zc) : m, glass = () => pickGlass('rect', rnd, 0.7);
    if (gate) archWall(T, F, s, 0, L, H, [[u, w, h]]); else F.quad(T, s, 0, L, 0, H);
    for (const y of [0.55, 10.8, 17.2, 22.2]) for (const [a, b] of gate && y < h ? [[0, u - w / 2 - 0.35], [u + w / 2 + 0.35, L]] : [[0, L]]) F.box(T, t, a, b, y, y + 0.22, 0, 0.18); // the lowest stops either side of the arch
    if (gate) {
      archBand(T, F, t, u, 0, w, h, 0.2, -0.5, 0.1); archBand(T, F, t, u, 0, w + 0.4, h + 0.23, 0.22, 0, 0.26);
      // ogee crest with carved shields either side
      T.poly(t, [F.at(u - 0.9, h + 0.35, 0.2), F.at(u + 0.9, h + 0.35, 0.2), F.at(u + 0.12, h + 1.5, 0.2), F.at(u - 0.12, h + 1.5, 0.2)]); F.box(T, t, u - 0.13, u + 0.13, h + 1.4, h + 2, 0, 0.3);
      for (const q of [-1.8, -1.05, 1.05, 1.8]) { const y = h + 1.25 - Math.abs(q) * 0.32; F.box(T, t, u + q - 0.26, u + q + 0.26, y, y + 0.45, 0, 0.2); T.poly(t, [F.at(u + q, y - 0.3, 0.2), F.at(u + q + 0.26, y, 0.2), F.at(u + q - 0.26, y, 0.2)]); }
      for (const q of [-1.5, 1.5]) mullioned(T, F, u + q, 6.5, 1.2, 1.4, 2, glass);
      mullioned(T, F, u, 8.8, 3.6, 1.5, 4, glass);
    }
    traceried(T, F, u, 12.2, 2.7, 4.6, 3, () => pickGlass('diamond', rnd, 1), { flat: 0.6 });
    for (const q of [-1.7, 1.7]) F.quad(T, G.iron(), u + q - 0.09, u + q + 0.09, 18.6, 20.2, 0.02);
    // clock: gilt numerals and hands on a panel of blind tracery
    traceried(T, F, u, 22.6, 4.9, 4.4, 4, () => glassMat('sheet', '#cbb890', true), { flat: 0.35 });
    const y = 24.6, R = 1.55, gold = G.iron();
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a), n = [3, 2, 1, 4, 2, 2, 3, 2, 3, 2, 2, 1][k]; for (let j = 0; j < n; j++) { const v = (j - (n - 1) / 2) * 0.13, P = (r, o) => F.at(u + c * r - e * o, y + e * r + c * o, 0.2); T.poly(gold, [P(R - 0.22, v - 0.035), P(R + 0.2, v - 0.035), P(R + 0.2, v + 0.035), P(R - 0.22, v + 0.035)]); } }
    for (const [a, r, q] of [[Math.PI / 2 - 0.05, 1.35, 0.05], [0.55, 0.95, 0.08]]) { const c = Math.cos(a), e = Math.sin(a), P = (d, o) => F.at(u + c * d - e * o, y + e * d + c * o, 0.24); T.poly(gold, [P(-0.25, -q), P(r, -q * 0.4), P(r, q * 0.4), P(-0.25, q)]); }
    crenels(T, F, 0, L, H, { h: 0.9 });
    for (const q of [0.55, L - 0.55]) buttress(T, F, q, 17, { w: 1.1, d: 0.7 });
  });
  T.poly(G.lead(), [[x0, H, z1], [x1, H, z1], [x1, H, z0], [x0, H, z0]]);
  // stair turret on one corner, slim pinnacles on the others
  octagon(T, s, x0 + 0.6, z0 + 0.6, 1.5, 0, H + 3); octagon(T, t, x0 + 0.6, z0 + 0.6, 1.65, H + 2.7, H + 3, 1.65, G.lead());
  for (let k = 0; k < 8; k += 2) { const a = k * Math.PI / 4, X = x0 + 0.6 + Math.cos(a) * 1.2, Z = z0 + 0.6 + Math.sin(a) * 1.2; T.box(s, X - 0.3, H + 3, Z - 0.3, X + 0.3, H + 3.8, Z + 0.3); }
  for (const [x, z] of [[x1, z0], [x1, z1], [x0, z1]]) { octagon(T, s, x, z, 0.75, 17, H + 1.5); pinnacle(T, x, z, 0.6, H + 1.5, 3.6); }
}

// ---------------------------------------------------------------- Duke Chapel: 210 ft tower, 291 ft long
export const TERRACE = [-21.8, 45, 22.3, 97], TY = 0.9; // raised lawn in front, reached by broad steps
function chapel(B, T) {
  const s = G.stone(), t = G.trim(), st = () => pickGlass('stained'), cx = 0.55;
  // nave: tall single-tier windows between deep buttresses, a low aisle passage at their feet
  const nz0 = -4, nz1 = 34, naveH = 20, aisle = 5.2, hw = 7.6, aw = 9.8;
  // only the outer faces: whatever lies between the parts is open inside (chapel.js)
  const faces = (list) => list.forEach(([a, b, y0, y1]) => { const F = frame(a, b); F.quad(T, s, 0, F.L, y0, y1); });
  faces([[[cx + aw, nz1], [cx + aw, nz0], 0, aisle], [[cx - aw, nz0], [cx - aw, nz1], 0, aisle], [[cx - aw, nz1], [cx - 3.4, nz1], 0, aisle], [[cx + 3.4, nz1], [cx + aw, nz1], 0, aisle]]);
  faces([[[cx + hw, nz1 + 1], [cx + hw, -37], aisle - 0.5, naveH], [[cx - hw, -37], [cx - hw, nz1 + 1], aisle - 0.5, naveH], [[cx - hw, nz1 + 1], [cx - 3.5, nz1 + 1], aisle - 0.5, naveH], [[cx + 3.5, nz1 + 1], [cx + hw, nz1 + 1], aisle - 0.5, naveH]]);
  chapelSolids(B, TY); T.house = new Chapel(TY, { x: cx, y: TY, z: 46.2, nx: 0, nz: 1, w: 3.5, h: 3.5 });
  gable(T, [cx - hw, -37, cx + hw, 36, 'z'], naveH, { dir: 'z', pitch: 0.85, attic: false, ends: [true, false] });
  for (const q of [-1, 1]) {
    const F = q > 0 ? frame([cx + aw, nz1], [cx + aw, nz0]) : frame([cx - aw, nz0], [cx - aw, nz1]), up = q > 0 ? frame([cx + hw, nz1], [cx + hw, nz0]) : frame([cx - hw, nz0], [cx - hw, nz1]);
    T.poly(G.lead(), [F.at(0, aisle, 0.15), F.at(F.L, aisle, 0.15), up.at(F.L, aisle + 1.2, 0), up.at(0, aisle + 1.2, 0)]);
    F.box(T, t, 0, F.L, 0, 1.6, 0, 0.18); F.box(T, t, 0, F.L, aisle - 0.25, aisle, 0, 0.2);
    // pale panelled parapet
    up.box(T, t, 0, up.L, naveH - 0.3, naveH + 1.5, -0.4, 0.12, true); up.box(T, t, 0, up.L, naveH + 1.5, naveH + 1.7, -0.5, 0.25, true);
    const n = 6, p = F.L / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * p;
      for (const d of [-1.3, 1.3]) traceried(T, F, u + d, 2.2, 1.1, 2.3, 1, st, { thick: 0.16 });
      traceried(T, up, u, 7.6, 3.9, 10.4, 4, st);
      for (let k = 0; k < 7; k++) archBand(T, up, t, u + (k - 3) * p / 7, naveH, p / 7 - 0.2, 1.3, 0.08, 0.12, 0.2, 0.86, false);
    }
    for (let i = 0; i <= n; i++) {
      const u = Math.min(F.L - 0.6, Math.max(0.6, i * p)), W = aw - hw;
      buttress(T, F, u, aisle + 2, { w: 1.15, d: 1.6 });
      up.box(T, s, u - 0.55, u + 0.55, aisle, 14, 0, W + 0.5); up.wedge(T, t, u - 0.6, u + 0.6, 14, 16, 1.3, W + 0.55);
      up.box(T, s, u - 0.5, u + 0.5, 14, naveH, 0, 1.3); up.box(T, t, u - 0.55, u + 0.55, naveH, naveH + 1.7, -0.2, 1.35, true);
      const c = up.at(u, 0, 0.6); pinnacle(T, c[0], c[2], 0.5, naveH + 1.6, 4.6);
      const g = F.at(u, 0, 0.8); B.block(g[0] - 0.8, 0, g[2] - 0.6, g[0] + 0.8, aisle, g[2] + 0.6, true, 'stone');
    }
  }
  // transepts with great end windows, choir with flanking chapels
  faces([[[-18.6, -18], [-18.6, -4.6], 0, naveH], [[19.8, -4.6], [19.8, -18], 0, naveH], [[-18.6, -4.6], [cx - hw, -4.6], 0, naveH], [[cx + hw, -4.6], [19.8, -4.6], 0, naveH], [[19.8, -18], [cx + hw, -18], 0, naveH], [[cx - hw, -18], [-18.6, -18], 0, naveH]]);
  gable(T, [-18.6, -18, 19.8, -4.6], naveH, { dir: 'x', pitch: 0.85, attic: false });
  for (const F of [frame([-18.6, -18], [-18.6, -4.6]), frame([19.8, -4.6], [19.8, -18])]) {
    traceried(T, F, F.L / 2, 6.8, 6.4, 13.2, 6, st); doorway(T, F, F.L / 2, { w: 2.2, h: 3.8 });
    for (const u of [0.2, F.L - 0.2]) { buttress(T, F, u, naveH, { w: 1.6, d: 1.9 }); const b = F.at(u, 0, 0.3); octagon(T, s, b[0], b[2], 0.95, 0, naveH + 2.5); pinnacle(T, b[0], b[2], 0.85, naveH + 2.5, 5); }
  }
  for (const [a, b] of [[[-18.6, -4.6], [-9.4, -4.6]], [[10.5, -4.6], [19.8, -4.6]]]) { const F = frame(a, b); traceried(T, F, F.L / 2, 7.6, 3.6, 10.4, 4, st); }
  faces([[[18.6, -34], [cx + hw, -34], 0, 10.5], [[cx - hw, -34], [-17, -34], 0, 10.5], [[-17, -34], [-17, -18], 0, 10.5], [[18.6, -18], [18.6, -34], 0, 10.5]]);
  for (const [a, b] of [[-17, cx - hw], [cx + hw, 18.6]]) T.poly(G.lead(), [[a, 10.5, -18], [b, 10.5, -18], [b, 10.5, -34], [a, 10.5, -34]]);
  for (const [a, b, n] of [[[18.6, -34], [-17, -34], 6], [[-17, -34], [-17, -18], 3], [[18.6, -18], [18.6, -34], 3]]) {
    const F = frame(a, b), mid = (u) => n === 6 && Math.abs(F.at(u)[0] - cx) < hw + 0.8; if (n === 6) { crenels(T, F, 0, 18.05 - hw, 10.5, { h: 0.5 }); crenels(T, F, 18.05 + hw, F.L, 10.5, { h: 0.5 }); } else crenels(T, F, 0, F.L, 10.5, { h: 0.5 });
    for (let i = 0; i < n; i++) { const u = (i + 0.5) * F.L / n; if (mid(u)) continue; traceried(T, F, u, 3, 2.7, 6.2, 3, st); if (i && !mid(i * F.L / n)) { buttress(T, F, i * F.L / n, 10.5, { d: 1.3 }); const c = F.at(i * F.L / n, 0, 0.4); pinnacle(T, c[0], c[2], 0.35, 11, 3.2); } }
  }
  faces([[[cx + hw, -39.5], [cx - hw, -39.5], 0, naveH], [[cx + hw, -34], [cx + hw, -39.5], 0, naveH], [[cx - hw, -39.5], [cx - hw, -34], 0, naveH]]);
  T.poly(G.lead(), [[cx - hw, naveH, -37], [cx + hw, naveH, -37], [cx + hw, naveH, -39.5], [cx - hw, naveH, -39.5]]);
  const E = frame([cx + hw, -39.5], [cx - hw, -39.5]); traceried(T, E, hw, 6, 7.4, 13, 7, st); crenels(T, E, 0, hw * 2, naveH, { h: 0.6 });
  for (const q of [-1, 1]) {
    const F = q > 0 ? frame([cx + hw, -18], [cx + hw, -37]) : frame([cx - hw, -37], [cx - hw, -18]);
    for (let i = 0; i < 4; i++) traceried(T, F, (i + 0.5) * F.L / 4, 11.8, 3.2, 6.8, 3, st);
    const b = E.at(q > 0 ? 0 : hw * 2, 0, 0); octagon(T, s, b[0], b[2], 0.9, 0, naveH + 2); pinnacle(T, b[0], b[2], 0.8, naveH + 2, 5);
  }

  // ------------------------------ the tower: clasping buttresses stepping in as they rise, Duke
  // stone to the top with limestone ribs and tracery on the belfry from 42 m, parapet at 56 m, pinnacle tips at 64 m
  const r = 5.8, z0 = 34.6, z1 = 46.2, zc = (z0 + z1) / 2, B0 = 42, top = 56;
  const STAGE = [[0, 17, 3.0, 2.3], [17, 23.5, 2.4, 1.9], [23.5, 31, 1.9, 1.5], [31, 37.5, 1.4, 1.1], [37.5, B0, 0.9, 0.7]]; // y0, y1, sideways, forward
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (const [a, b, ex, ez] of STAGE) {
      const X = [cx + sx * (r - 2.3), cx + sx * (r + ex)].sort((p, q) => p - q), Z = [zc + sz * (r - 2.3), zc + sz * (r + ez)].sort((p, q) => p - q);
      T.box(s, X[0], a, Z[0], X[1], b - 0.5, Z[1]); T.box(t, X[0] - 0.12, b - 0.5, Z[0] - 0.12, X[1] + 0.12, b - 0.2, Z[1] + 0.12); T.box(t, X[0], b - 0.2, Z[0], X[1], b, Z[1]);
      // gabled set-off facing front and back
      const F = sz > 0 ? frame([X[0], Z[1]], [X[1], Z[1]]) : frame([X[1], Z[0]], [X[0], Z[0]]), m = F.L * (sx * sz > 0 ? 0.35 : 0.65);
      F.box(T, s, m - 0.75, m + 0.75, a, b - 1.2, 0, 0.3); T.poly(t, [F.at(m - 0.9, b - 1.2, 0.34), F.at(m + 0.9, b - 1.2, 0.34), F.at(m, b + 0.9, 0.34)]);
      T.poly(t, [F.at(m + 0.9, b - 1.2, 0.34), F.at(m + 0.9, b - 1.2, 0), F.at(m, b + 0.9, 0), F.at(m, b + 0.9, 0.34)]); T.poly(t, [F.at(m - 0.9, b - 1.2, 0), F.at(m - 0.9, b - 1.2, 0.34), F.at(m, b + 0.9, 0.34), F.at(m, b + 0.9, 0)]);
      if (!a) { B.block(X[0], 0, Z[0], X[1], 37, Z[1], true, 'stone'); T.box(t, X[0] - 0.15, 0, Z[0] - 0.15, X[1] + 0.15, 1.9, Z[1] + 0.15); }
    }
    // limestone octagonal turret and its crocketed spire
    const x = cx + sx * (r - 0.5), z = zc + sz * (r - 0.5);
    octagon(T, s, x, z, 1.75, B0 - 0.4, 49); octagon(T, t, x, z, 1.75, 49, 49.8, 1.5); octagon(T, s, x, z, 1.5, 49.8, 57.6);
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, X = x + Math.cos(a) * 1.72, Z = z + Math.sin(a) * 1.72; T.box(t, X - 0.12, B0, Z - 0.12, X + 0.12, 56.5, Z + 0.12); octagon(T, t, X, Z, 0.17, 56.5, 58.6, 0); }
    for (const y of [B0 - 0.2, 45.4, 49.2, 53, 57.4]) octagon(T, t, x, z, 1.85, y, y + 0.25, 1.85, t);
    octagon(T, t, x, z, 1.15, 57.6, 64, 0);
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, R = 1.15 * (1 - (f + 0.4) / 6.4); T.box(t, x + Math.cos(a) * R - 0.13, 57.9 + f, z + Math.sin(a) * R - 0.13, x + Math.cos(a) * R + 0.13, 58.2 + f, z + Math.sin(a) * R + 0.13); }
  }
  const W = [[[cx - r, z1], [cx + r, z1]], [[cx + r, z1], [cx + r, z0]], [[cx + r, z0], [cx - r, z0]], [[cx - r, z0], [cx - r, z1]]];
  W.forEach(([a, b], i) => {
    const F = frame(a, b), L = F.L, m = L / 2;
    if (i === 0) { F.quad(T, s, 0, m - 1.75, 0, top); F.quad(T, s, m + 1.75, L, 0, top); F.quad(T, s, m - 1.75, m + 1.75, TY + 3.5, top); } else F.quad(T, s, 0, L, i === 2 ? 9 : 0, top);
    // pair of lancets above the portal, slits higher up
    for (const q of [-1.65, 1.65]) { traceried(T, F, m + q, 15.6, 1.05, 6.4, 1, st, { thick: 0.28 }); F.quad(T, G.iron(), m + q - 0.1, m + q + 0.1, 28.6, 31, 0.03); F.quad(T, G.iron(), m + q * 0.6 - 0.07, m + q * 0.6 + 0.07, 38, 39.4, 0.03); }
    for (const q of [-3.3, 0, 3.3]) { F.box(T, s, m + q - 0.32, m + q + 0.32, q ? 20 : 23, 36, 0, 0.3); F.box(T, t, m + q - 0.22, m + q + 0.22, 36, top, 0, 0.42); const c = F.at(m + q, 0, 0.35); octagon(T, t, c[0], c[2], 0.26, 35.4, 36.2, 0.32, t); }
    // carved frieze, then twin belfry openings with louvres
    for (let k = 0; k < 8; k++) archBand(T, F, t, m + (k - 3.5) * 0.8 + (k < 4 ? -0.12 : 0.12), 39.7, 0.5, 1.3, 0.1, 0, 0.14);
    F.box(T, t, 1.5, L - 1.5, 41.2, 41.45, 0, 0.3); F.box(T, t, 1.5, L - 1.5, B0 + 0.4, B0 + 0.65, 0, 0.3);
    for (const q of [-1.65, 1.65]) {
      traceried(T, F, m + q, 43.2, 2.3, 9.4, 2, () => glassMat('sheet', '#141a26', false), { thick: 0.26 });
      for (let k = 0; k < 10; k++) F.box(T, G.lead(), m + q - 1.1, m + q + 1.1, 43.5 + k * 0.72, 43.6 + k * 0.72, 0.02, 0.09);
      F.quad(T, glassMat('sheet', '#ffcf80', true), m + q - 1.1, m + q + 1.1, 43.25, 44.3, 0.035);
      T.poly(t, [F.at(m + q - 0.8, 52.8, 0.24), F.at(m + q + 0.8, 52.8, 0.24), F.at(m + q, 54.6, 0.24)]);
    }
    // panelled, battlemented parapet with a centre pinnacle
    F.box(T, t, 0, L, top - 1.5, top - 1.3, 0, 0.35); F.box(T, t, 0, L, top - 0.1, top + 0.15, -0.3, 0.35, true);
    for (let k = 0; k < 9; k++) { const u = 1.9 + k * (L - 3.8) / 8; F.box(T, t, u - 0.3, u + 0.3, top, top + (k % 2 ? 0.7 : 1.5), -0.3, 0.1, true); archBand(T, F, t, u, top - 1.3, 0.5, 1.05, 0.08, 0, 0.12); }
    const c = F.at(m, 0, 0); pinnacle(T, c[0], c[2], 0.36, top, 4);
  });
  T.poly(G.lead(), [[cx - r, top, z1], [cx + r, top, z1], [cx + r, top, z0], [cx - r, top, z0]]);

  // ------------------------------ the portal: limestone screen, deep moulded arch, orange oak doors
  const F = frame([cx - r, z1], [cx + r, z1], TY), u = r;
  archWall(T, F, t, u - 3.6, u + 3.6, 11.4, [[u, 5, 8.6]], 1.6);
  for (const q of [-1, 1]) T.poly(t, q > 0 ? [F.at(u + 3.6, 0, 1.6), F.at(u + 3.6, 0, 0), F.at(u + 3.6, 11.4, 0), F.at(u + 3.6, 11.4, 1.6)] : [F.at(u - 3.6, 0, 0), F.at(u - 3.6, 0, 1.6), F.at(u - 3.6, 11.4, 1.6), F.at(u - 3.6, 11.4, 0)]);
  for (let k = 0; k < 5; k++) archBand(T, F, t, u, 0, 3.8 + k * 0.26, 7.4 + k * 0.26, 0.16, 0, 0.3 + k * 0.32);
  archBand(T, F, t, u, 0, 5, 8.6, 0.22, 1.5, 1.82);
  { const P = archPts(5.7, 9.05, 7); for (const [a, y] of P) F.box(T, t, u + a - 0.13, u + a + 0.13, y - 0.13, y + 0.13, 1.6, 1.95); }   // crockets round the arch
  archFill(T, F, t, u, 3.5, 3.8, 3.9, 0.04); for (const q of [-1, 1]) F.quad(T, t, u + Math.min(q * 1.75, q * 1.9), u + Math.max(q * 1.75, q * 1.9), 0, 3.5, 0.04);
  frontDoor(B, F, { ...T.house.doors[0], u, arch: true, flat: true });
  for (const q of [-1, 1]) {
    traceried(T, F, u + q * 0.92, 3.95, 1.4, 1.6, 2, st, { thick: 0.12, w: 0.05 });
    const l = F.at(u + q * 4.4, 0, 2.6); T.box(G.lantern(), l[0] - 0.2, 4.0, l[2] - 0.2, l[0] + 0.2, 4.6, l[2] + 0.2); T.box(G.iron(), l[0] - 0.26, 4.6, l[2] - 0.26, l[0] + 0.26, 4.75, l[2] + 0.26); T.box(G.iron(), l[0] - 0.23, 3.92, l[2] - 0.23, l[0] + 0.23, 4.0, l[2] + 0.23); // amber lanterns
  }
  F.box(T, t, u - 0.15, u + 0.15, 3.5, 5.4, 0.05, 0.3); F.box(T, t, u - 1.9, u + 1.9, 3.5, 3.8, 0.05, 0.3);
  const figure = (x, y, z) => { octagon(T, t, x, z, 0.2, y - 0.5, y, 0.36, t); octagon(T, t, x, z, 0.29, y, y + 1.2, 0.2, t); octagon(T, t, x, z, 0.14, y + 1.2, y + 1.55, 0.12, t); octagon(T, t, x, z, 0.34, y + 1.85, y + 2.5, 0.34, t); octagon(T, t, x, z, 0.3, y + 2.5, y + 3.3, 0); };
  for (const [q, y] of [[0, 10.6], [-2.3, 9.5], [2.3, 9.5]]) { const p = F.at(u + q, 0, 1.75); figure(p[0], y, p[2]); }
  for (const q of [-1, 1]) { const p = F.at(u + q * 1.5, 0, 0.75); figure(p[0], 5.2, p[2]); const g = F.at(u + q * 3.6, 0, 1.6); octagon(T, t, g[0], g[2], 0.36, 0, 12.4); pinnacle(T, g[0], g[2], 0.34, 12.4, 2.6); }
  for (let k = 0; k < 9; k++) if (Math.abs(k - 4) > 0) archBand(T, F, t, u + (k - 4) * 0.72, 10, 0.5, 1.2, 0.07, 1.6, 1.7);
  F.box(T, t, u - 3.6, u + 3.6, 11.3, 11.6, 0, 1.75); for (let k = 0; k < 7; k++) F.box(T, t, u - 3.4 + k * 1.05, u - 2.9 + k * 1.05, 11.6, 12.2, 1.3, 1.7, true);
  for (const q of [-1, 1]) { const g = F.at(u + q * 3.05, 0, 0.8); B.block(g[0] - 0.55, 0, g[2] - 0.8, g[0] + 0.55, 12, g[2] + 0.8, true, 'stone'); }
  for (let k = 0; k < 3; k++) B.box(cx, TY, z1 + 2.6 - k * 0.45, 9 - k * 0.5, 0.13 * (k + 1), 2.4, t, { occlude: false, surf: 'stone' });

  // ------------------------------ cloisters running out to the Divinity School and Page Auditorium
  for (const [x0, x1] of [[-26.5, cx - r - 3], [cx + r + 3, 29.2]]) {
    const za = 41, zb = 45, n = 4, H = 4.9, p = (x1 - x0) / n, floor = G.trim();
    B.box((x0 + x1) / 2, 0, (za + zb) / 2, x1 - x0, TY, zb - za + 0.6, floor, { occlude: false, surf: 'stone' });
    B.box((x0 + x1) / 2, 0, za - 0.6, x1 - x0, TY / 2, 0.7, floor, { occlude: false, surf: 'stone' }); B.box((x0 + x1) / 2, 0, zb + 0.6, x1 - x0, TY / 2, 0.7, floor, { occlude: false, surf: 'stone' });
    for (const K of [frame([x0, zb], [x1, zb], TY), frame([x1, za], [x0, za], TY)]) {
      const A = Array.from({ length: n }, (_, i) => [(i + 0.5) * p, p - 1.2, 3.7]);
      archWall(T, K, s, 0, K.L, H, A); archWall(T, frame([x1, K.nz > 0 ? zb - 0.4 : za + 0.4].map((v) => v), [x0, K.nz > 0 ? zb - 0.4 : za + 0.4], TY), G.litStone(), 0, K.L, H, A);
      if (K.nz < 0) archWall(T, frame([x0, za + 0.4], [x1, za + 0.4], TY), G.litStone(), 0, K.L, H, A);
      for (const [c, w, h] of A) { archBand(T, K, t, c, 0, w, h, 0.2, -0.4, 0.08); archBand(T, K, t, c, 0, w + 0.4, h + 0.23, 0.12, 0, 0.18); }
      K.box(T, t, 0, K.L, H - 0.1, H + 0.35, -0.4, 0.2, true);
      for (let i = 0; i <= n; i++) { const v = Math.min(K.L - 0.35, Math.max(0.35, i * p)); buttress(T, K, v, H, { w: 0.6, d: 0.6 }); const c = K.at(v, 0, 0.15); pinnacle(T, c[0], c[2], 0.26, H + TY, 2.3); const g = K.at(v, 0, -0.05); B.block(g[0] - 0.6, 0, g[2] - 0.45, g[0] + 0.6, 6, g[2] + 0.45, false, 'stone'); }
    }
    gable(T, [x0, za, x1, zb], H + TY + 0.2, { dir: 'x', pitch: 0.55, attic: false, ends: [false, false], roof: G.seam() });
    for (let i = 0; i <= n; i++) wallLantern(T, frame([x0, za + 0.45], [x1, za + 0.45], TY), Math.min(x1 - x0 - 0.3, Math.max(0.3, i * p)), 2.3);
    B._lights = [...(B._lights || []), [(x0 + x1) / 2, 4, 43]];
  }
  // terrace lawn, retaining kerb, and the broad steps down to the road
  const [tx0, tz0, tx1, tz1] = TERRACE, lawn = surface('lawn', { snow: 0.95, sparkle: 0.25 });
  B.box((tx0 + tx1) / 2, 0, (tz0 + tz1) / 2, tx1 - tx0, TY, tz1 - tz0, lawn, { occlude: false, surf: 'snow' });
  for (const [a, b, c, d] of [[tx0 - 0.3, tz0, tx0 + 0.1, tz1], [tx1 - 0.1, tz0, tx1 + 0.3, tz1], [tx0 - 0.3, tz1 - 0.1, -16.4, tz1 + 0.3], [16.9, tz1 - 0.1, tx1 + 0.3, tz1 + 0.3]]) B.box((a + c) / 2, 0, (b + d) / 2, c - a, TY + 0.04, d - b, t, { occlude: false, surf: 'stone' });
  for (let k = 0; k < 6; k++) B.box(0.25, 0, tz1 + (5 - k) * 0.4 + 0.2 - 0.02 * k, 33.3, TY * (k + 1) / 6, 0.44, t, { occlude: false, surf: 'stone' });
  for (const x of [-16.6, 17.1]) B.box(x, 0, tz1 + 1.2, 0.6, TY + 0.25, 2.6, t, { occlude: false, surf: 'stone' });
  B._lights = [...(B._lights || []), [cx, 5.5, z1 + 4], [cx - 9, 6, 49], [cx + 10, 6, 49]];
}

// ---------------------------------------------------------------- lawns, walks, roads
const WIDTH = { footway: 2.4, steps: 2.6, path: 2, pedestrian: 5, service: 5.5, residential: 7.5, unclassified: 6.5, tertiary: 8, secondary: 9, cycleway: 2.4 };
const walkCells = new Map(); // 1 m grid of paved ground, for footsteps and tree planting
export const paved = (x, z) => walkCells.get(Math.floor(x) + ',' + Math.floor(z));
const boxOf = (b) => (b.box ||= [Math.min(...b.pts.map((p) => p[0])), Math.min(...b.pts.map((p) => p[1])), Math.max(...b.pts.map((p) => p[0])), Math.max(...b.pts.map((p) => p[1]))]);
function boxed(b, x, z, e = 0) { const q = boxOf(b); return x > q[0] - e && x < q[2] + e && z > q[1] - e && z < q[3] + e; }
export function inBuilding(x, z, e = 0) {
  if (inR([-27, -42, 30, 53], x, z, e) || inR([-252.6, 179.7, -240.2, 190.7], x, z, e) || inR([-299.4, 179.6, -288.5, 189.6], x, z, e) || inR([-115.4, 146.2, -103.4, 152.2], x, z, e) || inR([-44, 91, -39.5, 99.5], x, z, e) || ARCHES.some((a) => inR(a, x, z, e))) return true;
  return data.buildings.some((b) => boxed(b, x, z, e) && (e ? [[0, 0], [e, 0], [-e, 0], [0, e], [0, -e]] : [[0, 0]]).some(([a, c]) => inside(b.pts, x + a, z + c) && !b.holes.some((h) => inside(h, x + a, z + c))));
}

// Draws how far inside a walk each point of the campus lies, for the snow along the edges (see TP_EDGE)
let edgeTex = null;
function pathEdges(strokes, areas) {
  const [x0, z0, x1, z1] = [-600, -140, 270, 330], K = 4, reach = 0.75, steps = 9;
  if (!edgeTex) {
    const c = document.createElement('canvas'); c.width = (x1 - x0) * K; c.height = (z1 - z0) * K;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
    g.setTransform(K, 0, 0, K, -x0 * K, -z0 * K); g.globalCompositeOperation = 'lighten'; g.lineCap = g.lineJoin = 'round';
    for (let i = 1; i <= steps; i++) {
      const v = Math.round(255 * i / steps), e = 0.2 - reach * i / steps; g.strokeStyle = g.fillStyle = `rgb(${v},${v},${v})`; // e: metres outside the edge
      for (const [pts, w] of strokes) { if (w / 2 + e < 0.05) continue; g.lineWidth = w + e * 2; g.beginPath(); pts.forEach(([x, z], k) => (k ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); }
    }
    g.fillStyle = '#fff'; for (const p of areas) { g.beginPath(); p.forEach(([x, z], k) => (k ? g.lineTo(x, z) : g.moveTo(x, z))); g.fill(); }
    edgeTex = new THREE.CanvasTexture(c); edgeTex.format = THREE.RedFormat; edgeTex.generateMipmaps = false; edgeTex.minFilter = THREE.LinearFilter;
  }
  edgeUniforms.edgeMap.value = edgeTex; edgeUniforms.edgeWin.value.set(x0, z0, x1 - x0, z1 - z0);
}
// the shortest way over open ground from a door to the nearest walk, in a few straight stretches
function wayTo(x, z, rise) {
  const open = new Map(), key = (i, j) => i * 4096 + j, X = Math.round(x), Z = Math.round(z), ok = (a, b) => { const k = key(a + 2048, b + 2048); if (!open.has(k)) open.set(k, walkCells.has(a + ',' + b) || !inBuilding(a, b, 1.15)); return open.get(k); };
  const from = new Map([[X + ',' + Z, null]]), queue = [[X, Z]]; let end = null;
  for (let q = 0; q < queue.length && !end; q++) {
    const [i, j] = queue[q]; if (walkCells.has(i + ',' + j)) { end = [i, j]; break; }
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const k = (i + a) + ',' + (j + b); if (from.has(k) || Math.abs(i + a - X) > 75 || Math.abs(j + b - Z) > 75 || !ok(i + a, j + b) || Math.abs(rise(i, j) - rise(i + a, j + b)) > 0.4) continue; from.set(k, [i, j]); queue.push([i + a, j + b]); }
  }
  if (!end) return null;
  const P = [end]; for (let p = from.get(end.join()); p; p = from.get(p.join())) P.push(p); P.reverse(); P[0] = [x, z];
  const see = ([a, b], [c, d]) => { const L = Math.hypot(c - a, d - b); for (let k = 0; k <= L; k += 0.7) if (!ok(Math.round(a + (c - a) * k / L), Math.round(b + (d - b) * k / L))) return false; return true; };
  const out = [P[0]]; for (let i = 0; i < P.length - 1;) { let j = P.length - 1; while (j > i + 1 && !see(P[i], P[j])) j--; out.push(P[j]); i = j; }
  return out;
}
function grounds(B, T) {
  // the walks are cleared, but the snow on either side creeps back over their edges
  const stone = surface('flagstone', { color: '#f4f6f8', snow: 0.2, sparkle: 0.2, edge: true }), tar = surface('asphalt', { color: new THREE.Color(2.3, 2.3, 2.35), snow: 0.18, sparkle: 0.2, edge: true });
  for (const m of [stone, tar]) Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }); // thin layers: far off the lawn would flicker through
  const strokes = [], areas = [], EDGE = 0.2;
  walkCells.clear();
  const mark = (x, z, w, s) => { for (let a = -w; a <= w; a += 0.7) for (let b = -w; b <= w; b += 0.7) if (a * a + b * b <= w * w) { const k = Math.floor(x + a) + ',' + Math.floor(z + b); if (walkCells.get(k) !== 'stone') walkCells.set(k, s); } };
  const rise = (x, z) => (inR(TERRACE, x, z) ? TY : groundHeight(x, z));
  const ribbon = (pts, w, m, y, s) => {
    strokes.push([pts, w]); w += EDGE * 2;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue;
      const nx = -(bz - az) / L * w / 2, nz = (bx - ax) / L * w / 2;
      const near = Math.min(ax, bx) < TERRACE[2] + 2 && Math.max(ax, bx) > TERRACE[0] - 2 && Math.min(az, bz) < TERRACE[3] + 2 && Math.max(az, bz) > 40, slope = Math.min(ax, bx) < (az > 60 && az < 92 ? ROAD.ramp[1] : -183) && Math.max(ax, bx) > RAMP[0] - 22, n = near || slope ? Math.ceil(L) : 1;
      for (let k = 0; k < n; k++) {
        const P = (f) => [ax + (bx - ax) * f, az + (bz - az) * f], [px, pz] = P(k / n), [qx, qz] = P((k + 1) / n), mid = rise((px + qx) / 2, (pz + qz) / 2), h = y + mid;
        const lie = (x, z) => { const g = rise(x, z); return y + (Math.abs(g - mid) < 0.4 ? g : mid); }; // follow slopes, but not over a wall
        T.poly(m, [[px + nx, pz + nz], [qx + nx, qz + nz], [qx - nx, qz - nz], [px - nx, pz - nz]].map(([x, z]) => [x, lie(x, z), z]));
        if (h > y) B.zone(Math.min(px, qx) - w / 2, Math.min(pz, qz) - w / 2, Math.max(px, qx) + w / 2, Math.max(pz, qz) + w / 2, 'stone', 0.5, 2);
      }
      for (let k = 0; k <= L; k += 0.8) mark(ax + (bx - ax) * k / L, az + (bz - az) * k / L, w / 2 - EDGE, s);
    }
    for (const [x, z] of pts) { const q = [], c = rise(x, z); for (let k = 0; k < 12; k++) { const a = x + Math.cos(k * Math.PI / 6) * w / 2, b = z - Math.sin(k * Math.PI / 6) * w / 2, g = rise(a, b); q.push([a, y + (Math.abs(g - c) < 0.4 ? g : c), b]); } T.poly(m, q); }
  };
  const axis = (p) => p.every(([x, z]) => Math.abs(x) < 26 && z > 55 && z < 290);
  for (const [c, p] of data.ways) {
    const road = ['service', 'residential', 'unclassified', 'tertiary', 'secondary'].includes(c);
    ribbon(p, road ? (axis(p) ? 5.5 : WIDTH[c]) : (axis(p) ? 3.2 : WIDTH[c] || 2.2), road ? tar : stone, road ? 0.02 : 0.035, 'stone');
  }
  // the plaza: paved from edge to edge above and below, and on to the Bryan Center
  for (let x = PLAZA[0] - 34; x < PLAZA[2] + 13; x++) for (let z = PLAZA[1]; z < 168; z++) if (onPlaza(x + 0.5, z + 0.5)) walkCells.set(Math.floor(x) + ',' + Math.floor(z), 'stone');
  areas.push([[-111.4, 59.2], [-104.6, 59.2], [-104.6, 10.8], [-111.4, 10.8]]);
  T.poly(stone, [[-111.4, 0.034, 59.2], [-104.6, 0.034, 59.2], [-104.6, 0.034, 10.8], [-111.4, 0.034, 10.8]]); for (let z = 11; z < 59; z++) mark(-108, z, 3.4, 'stone');
  // Chapel terrace: two flagged walks either side of a central lawn, joined by an apron at the door
  // and a broad band along the top of the steps; below them, the wide asphalt turnaround
  for (const x of [-6, 7]) ribbon([[x, 52], [x, 94]], 3.8, stone, 0.03, 'stone');
  ribbon([[-7, 51.5], [8, 51.5]], 7, stone, 0.034, 'stone');
  ribbon([[-17, 92.4], [17.5, 92.4]], 8.6, stone, 0.034, 'stone');
  ribbon([[-15, 107], [15, 107]], 13, tar, 0.026, 'stone');
  // the paved apron and carriage drive south of the crossing lawns
  ribbon([[-19, 205], [19, 205]], 8, stone, 0.03, 'stone');
  { // stone right up to the curving edge of the circle, a hair below the asphalt
    const Q = [[-20.2, 222.9], [-16, 217.8], [-12.3, 215], [-8.2, 213.1], [-3.9, 212.2], [0.7, 212.1], [9.7, 213.6], [19.7, 219.3]];
    for (let i = 0; i < Q.length - 1; i++) { const [a, za] = Q[i], [b, zb] = Q[i + 1]; T.poly(stone, [[a, 0.014, za], [b, 0.014, zb], [b, 0.014, 206], [a, 0.014, 206]]); areas.push([[a, za], [b, zb], [b, 206], [a, 206]]); for (let x = a; x < b; x++) for (let z = 208; z < za + (zb - za) * (x - a) / (b - a); z++) walkCells.set(Math.floor(x) + ',' + Math.floor(z), 'stone'); }
  }
  // walks round the raised lawn: across the foot of the clock tower and along both ranges to the arches
  ribbon([[-237, 163.5], [-237, 206.8], [-199, 206.6], [-195, 203.6], [-186, 203.4]], 2.2, stone, 0.032, 'stone');
  for (const x of [-198.87, -223.45]) ribbon([[x, 206.7], [x, 209.6]], 2, stone, 0.034, 'stone'); // to the doors of houses E and F
  ribbon([[-237, 206.8], [LINK.x, 209.4], [LINK.x, 223]], 2, stone, 0.035, 'stone'); ribbon([[-237, CROWELL_DOOR], [-241.2, CROWELL_DOOR]], 2, stone, 0.036, 'stone'); // the arch beside House F, Crowell's door
  ribbon([[-189.3, 203.4], [-189.3, 187.6], [-187, 187.6]], 2, stone, 0.033, 'stone');
  ribbon([[-237, 163.5], [-194, 166.4]], 2, stone, 0.031, 'stone');
  ribbon([[-187.2, STEPS_Z], [-181, STEPS_Z]], 2.9, stone, 0.03, 'stone');
  for (const [x, z] of [...T.entries.filter((d) => d.quad).map((d) => [d.x + d.nx * 1.4, d.z + d.nz * 1.4]), ...CRAVEN_DOORS.map(([x, z]) => [[1.4, 0], [-1.4, 0], [0, 1.4], [0, -1.4]].map(([a, b]) => [x + a, z + b]).find((p) => !inBuilding(...p, 0.5)))]) { if (x === undefined) continue; const p = wayTo(x, z, rise); if (p) ribbon(p, 1.7, stone, 0.03, 'stone'); else mark(x, z, 0.9, 'stone'); } // (in a closed court the doors are joined to one another)
  for (const k of walkCells.keys()) { const [x, z] = k.split(',').map(Number); if (onPlaza(x + 0.5, z + 0.5)) areas.push([[x, z], [x + 1, z], [x + 1, z + 1], [x, z + 1]]); }
  pathEdges(strokes, areas);
}
