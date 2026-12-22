// Scene 2: Lion University, a 1:1 rebuild of Duke University's West Campus on its surveyed plan
// (see duke/campus.js): the Chapel at the head of Abele Quad, Crowell, Kilgo, Craven and Few quads
// and West Union to the west, the libraries, Old Chem, Allen, Social Sciences and Reuben-Cooke to
// the east. The tree is in a dorm room on the second floor of Craven House F.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, makeSantaHat } from '../models.js';
import { bench, wreath, M } from './common.js';
import { surface } from '../materials.js';
import { makeShrub } from '../flora.js';
import { G } from './duke/gothic.js';
import { buildCampus, paved, inBuilding, nearDoor, groundHeight, UP, STEPS_Z } from './duke/campus.js';
import { FLOOR, treeRoom } from './duke/craven.js';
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
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r, len, depth > 3 ? 7 : depth > 1 ? 4 : 3, 1, true), m);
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

// ---------------------------------------------------------------- the level
export default {
  id: 'uni',
  title: 'Lion University',
  place: ['quad', 'dorm'], // what the bears call it on the radio: outdoors, indoors
  objective: 'Find the Christmas tree in a second-floor dorm room in House F of the Craven quad and leave a present.',
  briefing: `<p>Snow is settling on the Duke stone of <b>Lion University</b>'s West Campus. The Chapel tower glows over the quad.</p>
    <p>The tree is in a <b>dorm room on the second floor of House F in the Craven quad</b>, at the far west end of the residential quad.
    Climb the steps to the raised lawn below the clock tower, find the gothic doorway marked <b>F</b> on the left, take the stairs at the far end of the corridor and check the rooms.</p>`,
  success: 'Some Lion University students are going to come back from finals to a present under their dorm tree!',
  spawn: [-14, 204, -Math.PI / 2],
  // jump points for Explore (test) mode
  explore: [
    { name: 'Bus loop (start)', at: [-14, 204] },
    { name: 'Chapel door', at: [0.5, 56], y: 0.9 },
    { name: 'Rubenstein Library', at: [60, 168] },
    { name: 'East quad: Old Chem and Davison', at: [212, 186] },
    { name: 'West Union', at: [-108, 168] },
    { name: 'Crowell gate', at: [-233, 184.6] },
    { name: 'Craven lawn: houses E and F', at: [-212, 190], y: UP },
    { name: 'House F · front door', at: [-223.45, 208], y: UP },
    { name: 'House F · 2nd floor corridor', at: [-214, 215.65], y: FLOOR[2] },
  ],
  bounds: [-345, -130, 262, 322],
  info: { kicker: 'Delivery 2 · Lion University, West Campus', facts: ['🕛 12:15 AM', '🌡️ −1 °C', '🌨️ Light snow', '⛪ Chapel tower, 64 m'] },
  establish: { from: [16, 62, 330], via: [-30, 48, 262], to: [-22, 5, 214], look: [0, 26, 60], lookTo: [-90, 6, 186], dur: 10 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 11, fog: ['#1c2233', 30, 300], fogDensity: 1 / 330, sky: '#04060d', weather: 'snow', ambient: 0.45, moon: 1.0,
      hemi: ['#5d6f99', '#2a2a22'], env: 1.3, exposure: 1.35,
      skyOpts: { glow: '#d08850', glowAmt: 0.2, milky: 0.4, stars: 0.6 },
      ambience: ['wind'], ground: 'snow', floorSurface: 'tile',
    };

    B.terrainFn = groundHeight;
    campusGround(B);
    buildCampus(B);
    furniture(B);

    // invisible campus limits
    B.block(-356, 0, -142, -346, 40, 334); B.block(262, 0, -142, 272, 40, 334);
    B.block(-356, 0, -142, 272, 40, -132); B.block(-356, 0, 322, 272, 40, 334);

    // ---------------------------------------------- the tree: room F209
    B.tree(treeRoom[1] + 0.8, treeRoom[2] + 0.8, 0, FLOOR[2]);

    // ---------------------------------------------- campus security bears
    B.patrol([[-176, 184, 1], [-120, 184, 1]]);
    B.patrol([[-60, 130, 1], [-60, 190, 1]]);
    B.patrol([[-228, 192, 1], [-202, 192, 1]]);               // the raised lawn outside houses E and F
    B.patrol([[-229, 215.65, 1.5], [-210, 215.65, 1.5]], FLOOR[2]); // House F, second-floor corridor
    B.coinFloor(-214, 215.65, FLOOR[1], 2);
    B.coinFloor(-214, 215.65, FLOOR[2], 3, 24);
    return B;
  },
  indoor(x, z, y) { return x > -235.6 && x < -183.3 && ((z > 210.6 && z < 220.1) || (z > 205.4 && z < 210.6 && x > -194.5 && x < -186.3) || (z >= 220.1 && z < 224.3 && x > -208 && x < -197)) && y < UP + 11 ? 1 : 0; },
  groundSurface(x, z) { return paved(x, z) || 'snow'; },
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
  for (const [x, z] of [[-275, 172], [-262, 196], [-282, 196], [-180, 125], [-178, 240], [-85, 285], [-75, 238], [-130, 240], [85, 280], [160, 250], [-60, 82], [-110, 70], [75, 180]]) tree(x, z, 12 + rnd() * 4);
  for (const [x, z] of [[-222, 164], [-146, 162], [-90, 162], [-150, 206], [-110, 207], [34, 140], [70, 163], [112, 162], [160, 160], [75, 210], [160, 215]]) if (free(x, z, 2)) magnolia(B, x, z, 6 + rnd() * 2.5);
  // Duke Forest and the wooded edges, thickest north of the Chapel
  for (let i = 0; i < 420 && B._wood !== 170; i++) {
    const x = -400 + rnd() * 720, z = -190 + rnd() * 580, out = x < -345 || x > 262 || z < -130 || z > 322;
    const wood = (z < -45 && x > -75 && x < 80) || (x < -165 && z < 25 && x > -345) || (z > 280 && x > -45);
    if (!(out || wood) || !free(x, z, 4)) continue;
    B._wood = (B._wood || 0) + 1;
    if (rnd() < 0.6) B.fir(x, z, 13 + rnd() * 9); else oak(B, x, z, 13 + rnd() * 7, i * 97 + 5, false);
  }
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
  for (const x of [-202.4, -227.2]) plankBench(B, x, 208.9);
  // the Chapel tower is floodlit from the lawn
  for (const x of [-20, 21]) {
    const f = new THREE.SpotLight('#ffe2b4', 620, 0, 0.42, 0.7, 1.25);
    f.position.set(x, 1.5, 96); f.target.position.set(0.5, 31, 42); B.scene.add(f, f.target);
  }
  // clipped hedges beside the lower lawn, and a garland on the Chapel door
  for (let z = 222; z < 262; z += 2.6) for (const x of [-14.5, 14.5]) if (!paved(x, z)) B.bush(x, z, 0.9, null, '#2e5e34', z % 5 < 2.6);
  for (const [x, z] of [[-28, 60], [28, 60]]) if (!paved(x, z)) B.bush(x, z, 0.9);
  wreath(B, -0.4, 3, 46.45); wreath(B, 1.5, 3, 46.45);
  B.lights(new THREE.Vector3(-3, 12.2, 48.2), new THREE.Vector3(4.1, 12.2, 48.2), 18, 0.5);
  foundationPlanting(B);
  B.snowman(-196, 190); B.snowman(9, 170);
}

// Snowy ground: level lawns either side of the terrace edge, sloping between them behind the buildings
function campusGround(B) {
  const p = [], idx = [], X = [-560, -236, -210, -185.4, 560], Z = [-460, 148.5, 218, 640];
  const patch = (x0, z0, x1, z1, h0, h1 = h0) => { const n = p.length / 3; p.push(x0, h0, z0, x0, h0, z1, x1, h1, z1, x1, h1, z0); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  patch(X[0], Z[0], X[1], Z[3], UP); patch(X[1], Z[1], X[3], Z[2], UP); patch(X[3], Z[0], X[4], Z[3], 0);
  for (const [z0, z1] of [[Z[0], Z[1]], [Z[2], Z[3]]]) {
    patch(X[2], z0, X[3], z1, 0);
    for (let x = X[1]; x < X[2]; x += 1) patch(x, z0, x + 1, z1, groundHeight(x, z0), groundHeight(x + 1, z0));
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
  for (let z = 170.5; z < 204.5; z += 1.9) if (Math.abs(z - STEPS_Z) > 3) B.bush(-187.2, z, 0.85 + (Math.round(z) % 3) * 0.12, null, '#2e5e34', false);
}

// The big plank benches in front of the houses, left as bare weathered wood
function plankBench(B, x, z) {
  const w = mat('#8a7358', { roughness: 0.8 }), y = B.groundAt(x, z), L = 3.2;
  for (const [h, d, py, pz] of [[0.09, 0.75, 0.5, 0], [0.85, 0.08, 0.85, 0.36], [0.45, 0.07, 0.24, -0.32], [0.45, 0.07, 0.24, 0.32]]) B.box(x, y + py - h / 2, z + pz, L, h, d, w, { collide: false });
  for (const s of [-1, 1]) B.box(x + s * (L / 2), y, z, 0.09, 0.85, 0.85, w, { collide: false });
  B.block(x - L / 2, y, z - 0.42, x + L / 2, y + 0.55, z + 0.42, false);
}

// evergreen shrubs along the foot of the walls facing the two main quads and Abele Quad
function foundationPlanting(B) {
  let n = 0;
  for (const b of campusData.buildings) for (const ring of [b.pts]) for (let i = 0; i < ring.length; i++) {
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
