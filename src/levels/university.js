// Scene 2: Duke University, a 1:1 rebuild of its West Campus on its surveyed plan
// (see duke/campus.js): the Chapel at the head of Abele Quad, Crowell, Kilgo, Craven and Few quads,
// West Union and the Bryan Center plaza (duke/westunion.js) to the west, the libraries, Old Chem, Allen, Social Sciences and Reuben-Cooke to
// the east. The tree is in a dorm room on the second floor of Craven House F.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { audio } from '../audio.js';
import { mat, glow, makeSantaHat } from '../models.js';
import { bench, wreath, M } from './common.js';
import { surface } from '../materials.js';
import { makeShrub, makeConifer } from '../flora.js';
import { G } from './duke/gothic.js';
import { buildCampus, paved, inBuilding, nearDoor, groundHeight, UP, STEPS_Z } from './duke/campus.js';
import { FLOOR, treeRoom } from './duke/craven.js';
import { LOW_X, LOW_Z, TREES } from './duke/westunion.js';
import { BRYAN_X, BRYAN_Z } from './duke/bryan.js';
import { inCameron, onCourt, tents, WOODS, CZ } from './duke/cameron.js';
import { wilsonPlants } from './duke/wilson.js';
import { Hoops } from './hoops.js';
import { insideOf, keeper } from './duke/interiors.js';
import { dormPlanting } from './duke/planting.js';
import campusData from './duke/campus.json';

const trimM = () => G.trim();

// a bare winter oak: trunk + recursive branches (merged into one draw call by the level)
const barkM = () => surface('bark', { color: new THREE.Color(1.5, 1.35, 1.2), scale: 1, snow: 0.35 });
function oak(B, x, z, h = 10, seed = 1, fine = true) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const m = barkM();
  const y0 = B.groundAt(x, z);
  const branch = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r, len, depth > 5 ? 14 : depth > 3 ? 8 : depth > 1 ? 4 : 3, 1, true), m);
    c.position.copy(p).add(end).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    c.castShadow = true; B.scene.add(c);
    if (depth === 0) return;
    const n = depth > 3 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, tilt = 0.45 + rnd() * 0.5;
      const nd = dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(Math.cos(a) * tilt, 0.35 + rnd() * 0.3, Math.sin(a) * tilt)).normalize();
      branch(end, nd, len * (0.62 + rnd() * 0.15), r * 0.62, depth - 1);
    }
  };
  branch(new THREE.Vector3(x, y0, z), new THREE.Vector3(0, 1, 0), h * 0.3, h * 0.03, fine ? 6 : 4);
  B.cyl(x, z, Math.max(0.3, h * 0.03), y0, y0 + 4, true, 'wood');
}
// evergreen southern magnolia
function magnolia(B, x, z, h = 7, y = B.groundAt(x, z)) {
  // a broad, dense dome of glossy leaves that sweeps almost to the ground
  const R = h * 0.42;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.025, h * 0.04, h * 0.5, 8), barkM());
  trunk.position.set(x, y + h * 0.25, z); B.scene.add(trunk);
  let k = Math.abs(Math.round(x * 3 + z));
  const blob = (a, out, up, r) => {
    const s = makeShrub(r, { variant: k++, snow: false });
    s.children[1].scale.multiplyScalar(0.8); // keep the dark core behind the leaves
    s.position.set(x + Math.cos(a) * out, y + up, z + Math.sin(a) * out); s.rotation.y = a * 2.3; B.scene.add(s);
  };
  for (let i = 0; i < 7; i++) blob(i * 0.898, R * 0.62, h * (0.05 + (i % 3) * 0.03), R * 0.6);
  for (let i = 0; i < 5; i++) blob(0.4 + i * 1.257, R * 0.45, h * (0.36 + (i % 2) * 0.05), R * 0.55);
  blob(0, 0, h * 0.58, R * 0.55); blob(1, R * 0.12, h * 0.25, R * 0.75);
  B.cyl(x, z, R * 0.7, y, y + h * 0.9, true);
}

// the walk-in part of Craven houses E and F
const craven = (x, z, y) => x > -235.6 && x < -183.3 && ((z > 210.6 && z < 220.1) || (z > 205.4 && z < 210.6 && x > -194.5 && x < -186.3) || (z >= 220.1 && z < 224.3 && x > -208 && x < -197)) && y < UP + 11;
let at_ = null; const seen_ = new THREE.Vector3(1e9, 0, 0); // which building a point is in (asked for every lamp at the same point)
const here = (p) => { if (!seen_.equals(p)) { seen_.copy(p); at_ = insideOf(p.x, p.z, p.y); } return at_; };

// ---------------------------------------------------------------- the level
export default {
  id: 'uni',
  resident: 'dukebear',
  title: 'Duke University',
  briefing: "The Christmas Tree is in Craven F209 (Andrew's Room).",
  details: `<p class="facts">12:15 AM · −1 °C · Light snow · Chapel tower, 64 m</p>
    <p>Snow is settling on the Duke stone of <b>Duke University</b>'s West Campus. The Chapel tower glows over the quad.</p>
    <p>The tree is in a <b>dorm room on the second floor of House F in the Craven quad</b>, at the far west end of the residential quad.
    Climb the steps to the raised lawn below the clock tower, find the gothic doorway marked <b>F</b> on the left and take the stairs at the far end of the corridor.
    The doors are all shut: open them with <kbd>E</kbd> and check the rooms. <b>Duke Bear</b> is waiting next to the tree.</p>
    <p><b>Cameron Indoor Stadium</b> is on the far side of Towerview Road, past the tents of Krzyzewskiville. Duke Bear is always up for a game of basketball there: first to 11 wins, and beating him earns health potions.</p>`,
  spawn: [-14, 204, -Math.PI / 2],
  bounds: [-592, -194, 282, 428],
  establish: { from: [16, 62, 330], via: [-30, 48, 262], to: [-22, 5, 214], look: [0, 26, 60], lookTo: [-90, 6, 186], dur: 10 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 11, fog: ['#1c2233', 30, 300], fogDensity: 1 / 330, sky: '#04060d', weather: 'snow', ambient: 0.45, moon: 1.0,
      hemi: ['#5d6f99', '#2a2a22'], env: 1.3, exposure: 1.35,
      skyOpts: { glow: '#b09a86', glowAmt: 0.13, milky: 0.4, stars: 0.6 },
      ground: 'snow', floorSurface: 'tile',
    };

    B.selfOpening = true; // doors
    B.terrainFn = groundHeight;
    campusGround(B);
    buildCampus(B);
    furniture(B);

    // invisible campus limits
    B.block(-603, 0, -206, -592, 40, 440); B.block(282, 0, -206, 292, 40, 334);
    B.block(-603, 0, -206, 292, 40, -194); B.block(-384, 0, 322, -262, 40, 440); B.block(-78, 0, 322, 292, 40, 440); B.block(-603, 0, 394, -384, 40, 440); B.block(-262, 0, 428, -78, 40, 440);

    // ---------------------------------------------- the tree: room F209
    B.tree(-230.25, treeRoom[2] + 0.72, 0, FLOOR[2], 2.3);
    B.waiting('dukebear', treeRoom[1] + 0.5, treeRoom[2] + 1.0, treeRoom[1] + 2.2, treeRoom[2] + 2.4, FLOOR[2] + 0.6); // on the bed

    // ---------------------------------------------- campus security bears
    B.patrol([[-176, 184, 1], [-120, 184, 1]]);
    B.patrol([[-111, 104, 1], [-111, 139, 1]]);               // the plaza beside the Brodhead Center
    B.patrol([[-228, 192, 1], [-202, 192, 1]]);               // the raised lawn outside houses E and F
    B.patrol([[-229, 215.9, 1.5], [-210, 215.9, 1.5]], FLOOR[2]); // House F, second-floor corridor
    B.patrol([[-452, 119, 1], [-452, 90, 1]]);                // the plaza between K-ville and Cameron Indoor
    B.coinFloor(-214, 215.9, FLOOR[1], 2);
    B.coinFloor(-214, 215.9, FLOOR[2], 3, 24);
    B.hoops = new Hoops(B, UP); // one-on-one against Duke Bear
    (B.movers ||= []).push(keeper()); // the rooms of the building Fergs is in
    return B;
  },
  // the arena's lamps light nothing outside it, nor the lanterns outside anything in it; the same goes for every other building
  lightCost(l, p) {
    if (l.home?.kind === 'west' && !here(p)) return l.x < -84 && p.x < -94 && p.z > 92 ? 0 : Infinity; // the Brodhead Center's glass front lights the patio and the plaza
    if (l.home) return l.home === here(p) && Math.abs(l.y - p.y - 2.2) < (l.y - l.home.Y[l.floor] > 4 ? 9 : 2.6) ? -200 : Infinity;
    return inCameron(l.x, l.z) === inCameron(p.x, p.z) && !here(p) ? 0 : Infinity;
  },
  indoor(x, z, y) { return craven(x, z, y) || inCameron(x, z) || insideOf(x, z, y) ? 1 : 0; },
  groundSurface(x, z) { return inCameron(x, z, 1) ? (onCourt(x, z) ? 'wood' : 'tile') : paved(x, z) || 'snow'; },
  room(x, z, y) {
    if (craven(x, z, y)) return z < 210.6 || z > 220.1 ? 'stairwell' : Math.abs(z - 215.9) < 1.15 ? 'corridor' : 'dorm';
    if (inCameron(x, z)) return 'hall';
    const h = insideOf(x, z, y); if (!h) return 'quad'; if (h.name === 'Duke Chapel') return 'hall';
    const r = h.rooms?.[h.labelAt(x, z)]; return !r || r.id === 1 ? 'corridor' : r.stair ? 'stairwell' : r.size > 120 ? 'hall' : 'dorm';
  },
  // a snowy campus after midnight: wind in the oaks, owls, the Chapel's bell ringing the quarter
  soundscape() {
    const bell = new THREE.Vector3(0, 46, 38);
    return {
      rooms: ['quad', 'hall', 'corridor', 'dorm', 'stairwell'],
      out: [['wind_trees', 0.36, { gust: [0.15, 1.15], every: 5 }], ['wind_low', 0.3, { gust: [0.4, 1.1], every: 4 }], ['city_far', 0.12, { cut: 420 }]],
      emitters: [{ name: 'clock_small', at: new THREE.Vector3(-228.5, FLOOR[2] + 1.6, treeRoom[2] + 1.5), vol: 0.5, ref: 0.9, far: 9 }],
      events: [
        { every: [14, 48], run: () => audio.play('owl', { at: audio.around(25, 60, 12), vol: 0.75, ref: 13, far: 1e4, wet: 1.8, outside: true }) },
        { every: [80, 160], first: 9, run: () => [1, 0.891, 0.794, 0.595].forEach((rate, i) => audio.play('bell', { at: bell, vol: 0.95, rate: rate * 1.05, vary: 0, delay: i * 1.5 + (i === 3 ? 0.3 : 0), ref: 55, far: 1e4, walls: 0, wet: 1.6, outside: true })) },
      ],
      sounds: ['owl', 'bell', 'door_open', 'door_close'],
    };
  },
};

// ---------------------------------------------------------------- statue, trees, lamps, benches
function furniture(B) {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  // James B. Duke, cane and cigar in hand, on his stepped plinth at the head of the lawn, below the Chapel drive
  const [sx, sz] = [0, 121], stone = trimM();
  for (const [r0, r1, y0, y1] of [[2.3, 2.3, 0, 0.25], [1.75, 1.75, 0.25, 0.6], [1.25, 1.1, 0.6, 2.4], [1.4, 1.1, 2.4, 2.65], [1.0, 0.95, 2.65, 2.85]]) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 8).toNonIndexed(), stone); m.geometry.computeVertexNormals(); m.rotation.y = Math.PI / 8; m.position.set(sx, (y0 + y1) / 2, sz); m.castShadow = true; B.scene.add(m);
    B.cyl(sx, sz, r0, y0, y1, false, 'stone');
  }
  const bronze = surface('metal', { object: true, color: '#4a5a4a', metalness: 0.8, roughness: 0.7, scale: 0.6 });
  const fig = new THREE.Group();
  const part = (g, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(g, bronze); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; fig.add(m); return m; };
  for (const s of [-1, 1]) { part(new THREE.CylinderGeometry(0.13, 0.11, 1.0, 10), s * 0.17, 0.5, 0); part(new THREE.BoxGeometry(0.18, 0.1, 0.38), s * 0.17, 0.05, 0.08); }
  part(new THREE.CylinderGeometry(0.33, 0.46, 1.1, 14), 0, 1.25, 0); part(new THREE.SphereGeometry(0.36, 14, 10), 0, 1.78, 0);
  part(new THREE.CapsuleGeometry(0.1, 0.62, 4, 8), -0.45, 1.45, 0.05, 0.1, -0.2); part(new THREE.CapsuleGeometry(0.1, 0.34, 4, 8), 0.46, 1.55, 0.08, -0.4, 0.35); part(new THREE.CapsuleGeometry(0.08, 0.36, 4, 8), 0.38, 1.72, 0.3, 0.5, 0.35); part(new THREE.SphereGeometry(0.09, 8, 6), 0.29, 1.98, 0.36);
  part(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 10), 0, 2.1, 0); part(new THREE.SphereGeometry(0.2, 16, 12), 0, 2.32, 0);
  part(new THREE.CylinderGeometry(0.025, 0.025, 1.2, 6), -0.56, 0.6, 0.18);
  const hat = makeSantaHat(0.26); hat.position.y = 2.42; fig.add(hat);
  fig.position.set(sx, 2.85, sz); B.scene.add(fig);

  const free = (x, z, r = 3) => !inBuilding(x, z, r) && !paved(x, z) && !paved(x + 1.2, z) && !paved(x - 1.2, z) && !paved(x, z + 1.2) && !paved(x, z - 1.2);
  const tree = (x, z, h) => { if (free(x, z)) oak(B, x, z, h, Math.floor(rnd() * 1e6) + 1); };
  // the two great evergreen magnolias that frame the Chapel, and the oaks around the statue
  for (const [x, z] of [[-17.5, 60], [18, 60]]) magnolia(B, x, z, 12, 0.9);
  for (const [x, z] of [[-12.5, 131], [12.5, 131], [-12, 153], [12, 153]]) tree(x, z, 20 + rnd() * 3);
  // the lawn of houses E and F: one great oak in the corner by Crowell, a small tree by the tower walk, an evergreen under the bay
  oak(B, -232.5, 201.5, 21, 4242); oak(B, -233.5, 191, 7, 99); magnolia(B, -209.2, 207.8, 4.6);
  // double rows of willow oaks down Abele Quad, east and west lawns
  for (let z = 62; z < 104; z += 12) for (const x of [-29, 29]) tree(x, z, 15 + rnd() * 3);
  for (let z = 110; z < 285; z += 13) for (const x of [-28, 29]) tree(x + rnd() * 2, z, 18 + rnd() * 5);
  for (let x = -220; x < -45; x += 17) for (const z of [173, 194]) if (z < 180 || x > -186) tree(x + rnd() * 5, z + rnd() * 5, 13 + rnd() * 5);
  for (let x = 46; x < 225; x += 18) for (const z of [173, 196]) tree(x + rnd() * 5, z + rnd() * 5, 13 + rnd() * 5);
  for (const [x, z] of [[-275, 172], [-262, 196], [-282, 196], [-180, 125], [-178, 240], [-85, 285], [-75, 238], [-130, 240], [85, 280], [160, 250], [75, 180]]) tree(x, z, 12 + rnd() * 4);
  for (const [x, z] of [[-222, 164], [-146, 162], [-150, 206], [-110, 207], [34, 140], [70, 163], [112, 162], [160, 160], [75, 210], [160, 215]]) if (free(x, z, 2)) magnolia(B, x, z, 6 + rnd() * 2.5);
  // Duke Forest and the wooded edges, thickest north of the Chapel
  for (let i = 0; i < 420 && B._wood !== 170; i++) {
    const x = -400 + rnd() * 720, z = -190 + rnd() * 580, out = x > 282 || z < -194 || (z > 322 && x > -384 && !(x > -262 && x < -78 && z < 428));
    const wood = (z < -45 && x > -75 && x < 80) || (x < -165 && z < 25 && x > -345) || (z > 280 && x > -45);
    if (!(out || wood) || !free(x, z, 4)) continue;
    B._wood = (B._wood || 0) + 1;
    if (rnd() < 0.6) B.fir(x, z, 13 + rnd() * 9); else oak(B, x, z, 13 + rnd() * 7, i * 97 + 5, false);
  }
  // both sides of Chapel Drive below the circle: big oaks in front, magnolias and firs filling the gaps behind them
  for (let z = 288; z < 322; z += 9) for (const s of [-1, 1]) {
    const o = s < 0 ? -1.4 : -1; // the drive runs a little west of the axis
    tree(o + s * (14.5 + rnd() * 2), z + rnd() * 3, 18 + rnd() * 5);
    for (const d of [21, 28, 36]) { const x = o + s * (d + rnd() * 3), q = z + 3 + rnd() * 4; if (!free(x, q, 2.5)) continue; if (rnd() < 0.45) magnolia(B, x, q, 8 + rnd() * 4); else B.fir(x, q, 23 + rnd() * 8); }
  }
  for (const [x, z, h] of [[-31, 268, 7], [-33, 280, 9], [31, 280, 8], [33, 268, 7], [-29, 275, 5], [30, 256, 6]]) if (free(x, z, 2)) magnolia(B, x, z, h);
  treeBelt(B);
  // young trees in the garden below the plaza, wound with white lights, and by the passage
  TREES.forEach(([x, z, h], i) => {
    const y = B.groundAt(x, z); oak(B, x, z, h, 71 + i * 13, false);
    for (let k = 0; k < 34; k++) { const f = k / 34, b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), glow('#ffd79a', 5)); b.position.set(x + Math.cos(k * 1.9) * (h * 0.034 - f * 0.05), y + 0.6 + f * h * 0.27, z + Math.sin(k * 1.9) * (h * 0.034 - f * 0.05)); B.scene.add(b); }
  });
  // cast-iron lanterns along the surveyed walks
  const lamps = [];
  for (const [c, p] of campusData.ways) {
    if (c !== 'footway' && c !== 'pedestrian') continue;
    for (let i = 0; i < p.length - 1; i++) {
      const [ax, az] = p[i], [bx, bz] = p[i + 1], L = Math.hypot(bx - ax, bz - az);
      for (let k = 6; k < L; k += 12) {
        const x = ax + (bx - ax) * k / L - (bz - az) / L * 2.3, z = az + (bz - az) * k / L + (bx - ax) / L * 2.3;
        if (z < 50 || z > 280 || x < -305 || x > 235 || (x > -232 && x < -193 && z > 185 && z < 211) || paved(x, z) || inBuilding(x, z, 1) || lamps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 21)) continue;
        lamps.push([x, z]);
      }
    }
  }
  for (const [x, z] of lamps) B.lamp(x, z, 3.8, '#ffe0a0', null, 8);
  for (const [x, y, z] of B._lights || []) { const l = new THREE.PointLight('#ffd8a0', 22, 20, 1.5); l.position.set(x, y, z); B.scene.add(l); }
  for (const [x, z, r] of [[-7, 178, Math.PI / 2], [7, 178, -Math.PI / 2], [-7, 191, Math.PI / 2], [7, 191, -Math.PI / 2], [-200, 180, 0], [-150, 188.5, Math.PI], [-100, 180, 0], [90, 180, 0], [150, 188.5, Math.PI]]) if (!paved(x, z)) bench(B, x, z, r, B.groundAt(x, z));
  terraceFurniture(B);
  plankBench(B, -202.4, 209.1, 0, '#8a7358'); plankBench(B, -227.3, 209.1, 0, '#b03448'); plankBench(B, -240.7, 204.6, Math.PI / 2, '#6a48a0', true);
  // shrubs under the windows of house F and either side of the arch beside it
  for (const [x, z, r] of [[-216.2, 209.2, 0.7], [-217.9, 209.3, 0.85], [-219.6, 209.2, 0.8], [-221, 209.4, 0.6], [-236.4, 210.9, 0.75], [-240.7, 211, 0.75], [-240.6, 201.6, 0.8], [-240.7, 196.3, 0.8]]) B.bush(x, z, r, null, '#2e5e34', false);
  // the way to Cameron: K-ville's tents, lamps along the walk and round the plaza, trees in their beds
  tents(B, UP); wilsonPlants(B, UP);
  for (const [x, z] of [[-464.8, 188], [-464.8, 206], [-464.8, 224], [-464.8, 244], [-464.8, 264]]) B.lamp(x, z, 3.8, '#ffe0a0', null, 8);
  for (const z of [174.6, 190.5, 199.6, 211.8, 246.6, 257, 270]) oak(B, z > 201 && z < 236 ? -475.2 : z < 178 ? -468.7 : -468.9, z, 4.6 + rnd(), Math.floor(rnd() * 1e6) + 1, false);
  for (const [x, z] of [[-350, 123.2], [-372, 123.2], [-394, 123.2], [-416, 123.2], [-438.6, 117.2], [-466.6, 121.8], [-446.5, 74.5], [-446.5, 100], [-466.6, 150], [-441.6, 178]]) B.lamp(x, z, 3.8, '#ffe0a0', null, 8);
  for (const z of [92, 101, 110]) for (const x of [-461, -449]) oak(B, x, z, 6.5 + rnd(), Math.floor(rnd() * 1e6) + 1, false);
  wreath(B, -465.52, UP + 4.52, CZ + 7.2, Math.PI / 2); wreath(B, -465.52, UP + 4.52, CZ - 7.2, Math.PI / 2);
  // the Chapel tower is floodlit from the lawn
  for (const x of [-20, 21]) {
    const f = new THREE.SpotLight('#ffe2b4', 620, 0, 0.42, 0.7, 1.25);
    f.position.set(x, 1.5, 96); f.target.position.set(0.5, 31, 42); B.scene.add(f, f.target);
  }
  // a garland on the Chapel door
  for (const [x, z] of [[-28, 60], [28, 60]]) if (!paved(x, z)) B.bush(x, z, 0.9);
  wreath(B, -0.4, 3, 46.45); wreath(B, 1.5, 3, 46.45);
  B.lights(new THREE.Vector3(-3, 12.2, 48.2), new THREE.Vector3(4.1, 12.2, 48.2), 18, 0.5);
  const gardens = dormPlanting(B, { oak: (x, z, h) => oak(B, x, z, h, Math.floor(rnd() * 1e6) + 1, false), magnolia: (x, z, h) => magnolia(B, x, z, h) });
  for (const [x, z] of gardens.seats) { const p = [[3, 0], [-3, 0], [0, 3], [0, -3]].map(([a, b]) => [x + a, z + b]).find(([a, b]) => !paved(a, b) && !inBuilding(a, b, 1)); if (p && lamps.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) > 12)) { lamps.push(p); B.lamp(...p, 3.8, '#ffe0a0', null, 8); } }
  foundationPlanting(B);
  B.snowman(-196, 190); B.snowman(9, 170);
}

// The trees that close every view at the edge of the map: whole belts of tall evergreens, drawn as instances
// of a few light trees outside the invisible limits, where nobody can reach them
function treeBelt(B) {
  let seed = 31;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const [x0, z0, x1, z1] = [-592, -194, 282, 322], cells = new Map(), spots = [];
  const put = (x, z, h) => { if (Math.abs(x + 1.5) < 8 && z > 270 && z < 388) return; if (!inBuilding(x, z, 3)) spots.push([x + rnd() * 3 - 1.5, z + rnd() * 3 - 1.5, h * (0.82 + rnd() * 0.4)]); };
  for (let row = 0; row < 4; row++) {
    const d = 5 + row * 8, gap = 7.5, o = (row % 2) * gap / 2;
    for (let x = x0 - d + o; x < x1 + d; x += gap) { put(x, (x < -376 ? 394 : x > -262 - d && x < -78 + d ? 428 : z1) + d, 27 + row * 2.5); if (row < 3) put(x, z0 - d, 18 + row * 2); }
    if (row < 3) for (let z = z0 - d + o; z < 394 + d; z += gap) { if (z > z1 + d) { put(-262 - d, z, 18 + row * 2); put(-78 + d, z, 18 + row * 2); } put(x0 - d, z, 18 + row * 2); put(z > z1 ? -384 + d : x1 + d, z, 18 + row * 2); }
  }
  // the woods beside Towerview Road and Cameron: these can be walked through
  const open = (x, z) => [-2, 0, 2].every((a) => [-2, 0, 2].every((b) => !paved(x + a, z + b)));
  for (const [a, b, c, d] of WOODS) for (let i = 0, n = (c - a) * (d - b) / 62; i < n; i++) { const x = a + rnd() * (c - a), z = b + rnd() * (d - b); if (inBuilding(x, z, 4) || !open(x, z) || x > -330.5) continue; spots.push([x, z, 15 + rnd() * 9]); B.cyl(x, z, 0.45, UP, UP + 9, true); }
  // Chapel Drive runs on between trees until they close over it
  for (let z = 352; z < 440; z += 7) for (const x of [-22, -14, 11, 19]) put(x, z, 28);
  for (let row = 0; row < 3; row++) for (let x = -40; x < 40; x += 6) put(x + row * 2, 392 + row * 9, 33);
  for (const [x, z, h] of spots) { const i = Math.floor((x + 600) / 200), j = Math.floor((z + 600) / 200), k = i + ',' + j + ',' + ((i + j * 2) % 3); // one kind of tree to a block: fewer draw calls
     if (!cells.has(k)) cells.set(k, []); cells.get(k).push([x, z, h]); }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (const [k, list] of cells) {
    const proto = makeConifer(1, { variant: +k.split(',')[2], density: 0.6 });
    for (const part of proto.children) {
      const I = new THREE.InstancedMesh(part.geometry, part.material, list.length);
      list.forEach(([x, z, h], i) => { q.setFromAxisAngle(up, x * 7 + z); const w = h * (0.95 + ((i * 37) % 10) * 0.03); I.setMatrixAt(i, m.compose(new THREE.Vector3(x, groundHeight(x, z) - 0.2, z), q, new THREE.Vector3(w, h, w))); });
      I.computeBoundingSphere(); I.receiveShadow = true; B.scene.add(I); (B.prebuilt = B.prebuilt || []).push(I);
    }
  }
}

// Snowy ground: level lawns either side of the terrace edge, sloping between them behind the buildings
function campusGround(B) {
  // every edge where the ground steps or bends lies on a grid line; each cell takes its height just inside its corners
  const p = [], idx = [], uniq = (a) => [...new Set(a.map((v) => +v.toFixed(3)))].sort((q, r) => q - r), e = 0.001;
  const X = uniq([-900, -185.4, 560, ...LOW_X, ...BRYAN_X, ...Array.from({ length: 27 }, (_, i) => -236 + i)]), Z = uniq([-460, 148.5, 218, 640, ...LOW_Z, ...BRYAN_Z]);
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Z.length - 1; j++) {
    const n = p.length / 3, [x0, x1, z0, z1] = [X[i], X[i + 1], Z[j], Z[j + 1]];
    for (const [x, z, a, b] of [[x0, z0, e, e], [x0, z1, e, -e], [x1, z1, -e, -e], [x1, z0, -e, e]]) p.push(x, groundHeight(x + a, z + b), z);
    idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2));
  g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, surface('lawn', { snow: 0.95, sparkle: 0.25 })); m.receiveShadow = true; B.scene.add(m);
}

// Along the terrace wall: benches, a litter bin and parked bicycles below, shrubs spilling over from above
function terraceFurniture(B) {
  for (const z of [196.6, 193.6, 177.5]) bench(B, -184.75, z, Math.PI / 2);
  const iron = surface('metal', { color: '#23272a', roughness: 0.6, metalness: 0.6 });
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.26, 0.95, 16), iron); bin.position.set(-184.8, 0.475, 198.6); bin.castShadow = true; B.scene.add(bin); B.cyl(-184.8, 198.6, 0.3, 0, 0.95);
  const rubber = mat('#17181a', { roughness: 0.9 });
  ['#4fa9c4', '#2b6fa8', '#c79a2c', '#8fc3cf'].forEach((c, i) => {
    const b = new THREE.Group(), paint = mat(c, { roughness: 0.35 });
    const tube = (ax, ay, bx, by, r = 0.022, m = paint) => { const a = new THREE.Vector3(ax, ay, 0), e = new THREE.Vector3(bx, by, 0), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(e), 6), m); o.position.copy(a).add(e).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), e.sub(a).normalize()); o.castShadow = true; b.add(o); };
    for (const x of [-0.52, 0.52]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.022, 6, 24), rubber); w.position.set(x, 0.34, 0); w.castShadow = true; b.add(w); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4; tube(x - Math.cos(a) * 0.31, 0.34 - Math.sin(a) * 0.31, x + Math.cos(a) * 0.31, 0.34 + Math.sin(a) * 0.31, 0.004, iron); } }
    tube(-0.52, 0.34, -0.05, 0.3); tube(-0.05, 0.3, -0.2, 0.82); tube(-0.52, 0.34, -0.17, 0.72); tube(-0.17, 0.72, 0.38, 0.76); tube(-0.05, 0.3, 0.38, 0.72); tube(0.52, 0.34, 0.36, 0.95);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.05, 0.13), rubber); seat.position.set(-0.22, 0.86, 0); b.add(seat);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.5, 6), iron); bar.rotation.x = Math.PI / 2; bar.position.set(0.36, 0.96, 0); b.add(bar);
    b.position.set(-184.55, 0, 200.2 + i * 0.62); b.rotation.set(0.09 * (i % 2 ? 1 : -1), 0.08 * i, 0); B.scene.add(b);
  });
  B.block(-185.3, 0, 199.9, -183.7, 0.9, 202.4, false);
  for (let z = 170.5; z < 198; z += 1.9) // stops short of the archway beside house E
    if (Math.abs(z - STEPS_Z) > 3) B.bush(-187.2, z, 0.85 + (Math.round(z) % 3) * 0.12, null, '#2e5e34', false);
}

// The big painted house benches: a deep seat a frog has to jump for and a high sloping back.
// Boxed in down to the ground, or (`legs`) standing on a row of posts. The back is towards local -z.
function plankBench(B, x, z, rot = 0, color = '#8a7358', legs = false) {
  const m = mat(color, { roughness: 0.7 }), g = new THREE.Group(), L = 2.8, y = B.groundAt(x, z);
  const part = (w, h, d, px, py, pz, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(px, py, pz); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); };
  part(L + 0.1, 0.07, 0.95, 0, 0.86, 0.08);
  for (let i = 0; i < 3; i++) part(L, 0.25, 0.06, 0, 1.03 + i * 0.27, -0.44 - i * 0.055, -0.2);
  if (legs) { for (const d of [-0.32, 0.46]) { part(L, 0.14, 0.08, 0, 0.75, d); for (let i = 0; i < 5; i++) part(0.16, 0.83, 0.1, -L / 2 + 0.1 + i * (L - 0.2) / 4, 0.415, d); } }
  else { for (let i = 0; i < 3; i++) part(L, 0.26, 0.06, 0, 0.14 + i * 0.275, 0.49); part(L, 0.8, 0.05, 0, 0.42, -0.3); }
  for (const s of [-1, 1]) { // the ends: posts, rails and a brace
    for (const d of [-0.32, 0.12, 0.46]) part(0.09, 0.83, 0.12, s * (L / 2 - 0.05), 0.415, d);
    part(0.09, 0.12, 0.9, s * (L / 2 - 0.05), 0.12, 0.08); part(0.1, 0.95, 0.1, s * (L / 2 - 0.05), 1.25, -0.56, -0.2);
  }
  const snow = new THREE.Mesh(new THREE.BoxGeometry(L, 0.05, 0.7), surface('snow', { object: true, scale: 1.2, sparkle: 0.6 })); snow.position.set(0, 0.91, 0.12); g.add(snow);
  const face = rot || Math.PI; // rot 0: its back to the wall behind it, looking out over the lawn
  g.position.set(x, y, z); g.rotation.y = face; B.scene.add(g);
  B.oblock(x, z, L, 1.05, face, y, y + 0.92, false, 'wood');
  B.oblock(x - Math.sin(face) * 0.52, z - Math.cos(face) * 0.52, L, 0.16, face, y, y + 1.75, true, 'wood');
}

// evergreen shrubs along the foot of the walls facing the two main quads and Abele Quad
function foundationPlanting(B) {
  let n = 0;
  for (const b of campusData.buildings) if (!/^res\d|^Keohane|^craven/.test(b.name)) for (const ring of [b.pts]) for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
    if (L < 6) continue;
    for (let k = 2; k < L - 1.5; k += 3.4) {
      const x = ax + (bx - ax) * k / L + nx * 1.15, z = az + (bz - az) * k / L + nz * 1.15;
      const main = (z > 155 && z < 216 && x > -240 && x < 245) || (Math.abs(x) < 45 && z > 60 && z < 270);
      if (!main || n >= 150 || inBuilding(x, z, 0.5) || nearDoor(x, z, 3.2)) continue;
      if ([[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([p, q]) => paved(x + p, z + q))) continue;
      B.bush(x, z, 0.62 + ((k * 7 + i) % 3) * 0.1, null, '#2e5e34', false); n++;
    }
  }
}
