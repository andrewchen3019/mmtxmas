// Scene 2: Lion University, a 1:1 rebuild of Duke University's West Campus on its surveyed plan
// (see duke/campus.js): the Chapel at the head of Abele Quad, Crowell, Kilgo, Craven and Few quads
// and West Union to the west, the libraries, Old Chem, Allen, Social Sciences and Reuben-Cooke to
// the east. The tree is in a dorm room on the second floor of Craven House F.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow, makeSantaHat } from '../models.js';
import { bench, wreath, bed, table, shelf, sofa, rug, ceilingLight, presentPile, furnish, M } from './common.js';
import { surface } from '../materials.js';
import { makeShrub } from '../flora.js';
import { G } from './duke/gothic.js';
import { buildCampus, paved, inBuilding, nearDoor, groundHeight, UP, STEPS_Z } from './duke/campus.js';
import campusData from './duke/campus.json';

// The interior was laid out in its own coordinates; it is moved onto the surveyed footprint of
// Craven House F (just east of the Crowell clock tower, where the reference map marks the room).
const OFF = [-59.8, 183.33];
const CRAVEN_F = [-239.8, -209.8]; // the stretch of quad front the hollow wing replaces

const dukeStone = () => G.stone();
const trimM = () => G.trim();

// leaded "diamond quarry" glass, glowing from inside
const leadCache = new Map();
function leadedGlass(color, stained = false, lit = true) {
  const key = color + stained + lit;
  if (leadCache.has(key)) return leadCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const cols = ['#9a1c1c', '#1c3f8a', '#b8901c', '#2a6a34', '#5a1f72', '#a85a12', '#123a6a'];
  for (let y = -16; y < 272; y += 16) for (let x = -16; x < 144; x += 16) {
    const ox = ((y / 16) % 2) * 8;
    const base = new THREE.Color(stained ? cols[Math.floor(Math.random() * cols.length)] : color);
    base.offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
    g.fillStyle = base.getStyle();
    g.beginPath(); g.moveTo(x + ox, y - 9); g.lineTo(x + ox + 8, y); g.lineTo(x + ox, y + 9); g.lineTo(x + ox - 8, y); g.closePath(); g.fill();
  }
  g.strokeStyle = '#1a1410'; g.lineWidth = 1.6;
  for (let k = -300; k < 400; k += 11.3) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256 * 0.9, 256); g.stroke();
    g.beginPath(); g.moveTo(k, 256); g.lineTo(k + 256 * 0.9, 0); g.stroke();
  }
  g.lineWidth = 7; g.strokeStyle = '#cfc6b4'; g.strokeRect(0, 0, 128, 256);
  g.fillStyle = '#cfc6b4'; g.fillRect(60, 0, 8, 256); g.fillRect(0, 150, 128, 7);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = lit
    ? new THREE.MeshStandardMaterial({ color: '#202020', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: stained ? 0.9 : 1.0, roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide })
    : new THREE.MeshStandardMaterial({ color: '#3a4250', map: t, roughness: 0.12, metalness: 0.4, side: THREE.DoubleSide });
  leadCache.set(key, m);
  return m;
}
function lancetShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w * 0.8);
  s.quadraticCurveTo(-w / 2, h - w * 0.15, 0, h);
  s.quadraticCurveTo(w / 2, h - w * 0.15, w / 2, h - w * 0.8);
  s.lineTo(w / 2, 0);
  return s;
}
function lancetGeo(w, h) {
  const geo = new THREE.ShapeGeometry(lancetShape(w, h));
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  return geo;
}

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

// ---------------------------------------------------------------- canvas signs
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function magnoliaMural() {
  return canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a8c90'; g.fillStyle = '#8a8c90'; g.lineWidth = 3;
    // wreath of leaves
    for (let i = 0; i < 46; i++) {
      const a = (i / 46) * Math.PI * 2, r = 190;
      const x = w / 2 + Math.cos(a) * r, y = 300 + Math.sin(a) * r;
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2 + (i % 2 ? 0.5 : -0.5));
      g.beginPath(); g.ellipse(0, 0, 6, 15, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    // magnolia flower
    for (let k = 0; k < 7; k++) {
      g.save(); g.translate(w / 2, 230); g.rotate(-1.2 + k * 0.4);
      g.beginPath(); g.ellipse(0, -40, 18, 46, 0, 0, Math.PI * 2); g.stroke(); g.restore();
    }
    g.font = '600 92px Georgia, serif'; g.textAlign = 'center'; g.fillStyle = '#7a7c80';
    g.fillText('Magnolia', w / 2, 360);
    g.font = '400 58px Georgia, serif'; g.fillText('Commons', w / 2 + 40, 430);
  });
}
function housePanel() {
  return canvasTex(128, 640, (g, w, h) => {
    g.fillStyle = '#1f7ea0'; g.fillRect(0, 0, w, h);
    g.save(); g.translate(w / 2 + 18, h / 2); g.rotate(-Math.PI / 2);
    g.font = '700 64px "Helvetica Neue", Arial, sans-serif'; g.fillStyle = '#e8f4f8'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('HOUSE BB', 0, 0); g.restore();
  });
}
function exitSign() {
  return canvasTex(128, 192, (g, w, h) => {
    g.fillStyle = '#1f6f9a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8dadc'; g.fillRect(0, 0, w, 110);
    g.strokeStyle = '#2a2a2a'; g.lineWidth = 7; g.beginPath(); g.moveTo(30, 90); g.lineTo(50, 90); g.lineTo(50, 70); g.lineTo(70, 70); g.lineTo(70, 50); g.lineTo(90, 50); g.lineTo(90, 30); g.stroke();
    g.fillStyle = '#fff'; g.font = '700 22px Arial'; g.textAlign = 'center'; g.fillText('EXIT STAIR', w / 2, 140); g.fillText('BBY0ST', w / 2, 172);
  });
}
function plaqueTex(text, bg = '#2a1e14', fg = '#d8b878', w = 256, h = 160, font = '700 96px Georgia, serif') {
  return canvasTex(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(8, 8, w - 16, h - 16); g.fillStyle = fg; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + 6); });
}

// ---------------------------------------------------------------- the level
const DORM = { x0: -180, x1: -150, z0: 27, z1: 41.55 }; // the interior section of the Craven wing
const CORR = [32.6, 35.0]; // corridor z range
const F2 = 3.4;            // second-floor level
const STAIR = { x0: -167.5, x1: -160.4, z0: 35.0, z1: 37.6 };

export default {
  id: 'uni',
  title: 'Lion University',
  objective: 'Find the Christmas tree in a second-floor dorm room in the Craven quad and leave a present.',
  briefing: `<p>Snow is settling on the Duke stone of <b>Lion University</b>'s West Campus. The Chapel tower glows over the quad.</p>
    <p>The tree is in a <b>dorm room on the second floor of the Craven quad</b>, at the far west end of the residential quad.
    Climb the steps to the raised lawn below the clock tower, find the gothic doorway marked <b>BB</b>, go up the stairs and check the rooms.</p>`,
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
    { name: 'BB doorway, Craven quad', at: [-232.8, 207.5], y: UP },
    { name: 'Craven vestibule', at: [-232.8, 212.8], y: UP },
    { name: 'Dorm corridor · 2nd floor', at: [-229.8, 217.1], y: UP + 3.4 },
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
    buildCampus(B, {
      gap: { x: CRAVEN_F, z: [DORM.z0 + OFF[1], DORM.z1 + OFF[1]] },
      isDoor: ([x, , z]) => Math.abs(x + 232.8) < 3 && z < 212,
    });

    // ---------------------------------------------- the Craven wing interior (house BB)
    placed(B, OFF[0], OFF[1], () => buildDorm(B), UP);

    furniture(B);

    // invisible campus limits
    B.block(-356, 0, -142, -346, 40, 334); B.block(262, 0, -142, 272, 40, 334);
    B.block(-356, 0, -142, 272, 40, -132); B.block(-356, 0, 322, 272, 40, 334);

    // ---------------------------------------------- the tree: one of the second-floor rooms
    for (const s of B._dormSpots) B.tree(s[0] + OFF[0], s[1] + OFF[1], 0, F2 + UP);

    // ---------------------------------------------- campus security bears (if switched back on)
    B.patrol([[-176, 184, 1], [-120, 184, 1]]);
    B.patrol([[-19, 110, 1], [-19, 200, 1]]);
    B.patrol([[-235.8, 217.3, 1], [-211.8, 217.3, 1]]);
    return B;
  },
  indoor(x, z, y) { const a = x - OFF[0], b = z - OFF[1]; return a > DORM.x0 && a < DORM.x1 && b > DORM.z0 && b < DORM.z1 && y < 8 + UP ? 1 : 0; },
  groundSurface(x, z) { return paved(x, z) || 'snow'; },
};

// Run a builder function, then shift everything it added by (dx, dz)
function placed(B, dx, dz, fn, dy = 0) {
  const n = B.scene.children.length, c = B.colliders.length, z = B.zones.length, h = B.hiding.length;
  fn();
  for (const o of B.scene.children.slice(n)) { o.position.x += dx; o.position.y += dy; o.position.z += dz; }
  for (const k of B.colliders.slice(c)) {
    for (const v of [k.min, k.max]) { v.x += dx; v.y += dy; v.z += dz; }
    if (k.obb) { k.obb.cx += dx; k.obb.cz += dz; }
    if (k.cyl) { k.cyl.x += dx; k.cyl.z += dz; }
  }
  for (const k of B.zones.slice(z)) { k.minX += dx; k.maxX += dx; k.minZ += dz; k.maxZ += dz; k.minY += dy; k.maxY += dy; }
  for (const k of B.hiding.slice(h)) { k.x += dx; k.z += dz; if (k.y !== undefined) k.y += dy; }
}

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
  // double rows of willow oaks down Abele Quad, east and west lawns
  for (let z = 62; z < 104; z += 12) for (const x of [-29, 29]) tree(x, z, 15 + rnd() * 3);
  for (let z = 110; z < 285; z += 13) for (const x of [-28, 29]) tree(x + rnd() * 2, z, 18 + rnd() * 5);
  for (let x = -220; x < -45; x += 17) for (const z of [173, 194]) tree(x + rnd() * 5, z + rnd() * 5, 13 + rnd() * 5);
  for (let x = 46; x < 225; x += 18) for (const z of [173, 196]) tree(x + rnd() * 5, z + rnd() * 5, 13 + rnd() * 5);
  for (const [x, z] of [[-275, 172], [-262, 196], [-282, 196], [-180, 125], [-178, 240], [-85, 285], [-75, 238], [-130, 240], [85, 280], [160, 250], [-60, 82], [-110, 70], [75, 180]]) tree(x, z, 12 + rnd() * 4);
  for (const [x, z] of [[-222, 164], [-146, 162], [-90, 162], [-205, 202], [-150, 206], [-110, 207], [34, 140], [70, 163], [112, 162], [160, 160], [75, 210], [160, 215]]) if (free(x, z, 2)) magnolia(B, x, z, 6 + rnd() * 2.5);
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
        if (z < 50 || z > 280 || x < -305 || x > 235 || paved(x, z) || inBuilding(x, z, 1) || lamps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 21)) continue;
        lamps.push([x, z]);
      }
    }
  }
  for (const [x, z] of lamps) B.lamp(x, z, 3.8, '#ffe0a0', null, 8);
  for (const [x, y, z] of B._lights || []) { const l = new THREE.PointLight('#ffd8a0', 22, 20, 1.5); l.position.set(x, y, z); B.scene.add(l); }
  for (const [x, z, r] of [[-7, 178, Math.PI / 2], [7, 178, -Math.PI / 2], [-7, 191, Math.PI / 2], [7, 191, -Math.PI / 2], [-200, 180, 0], [-150, 188.5, Math.PI], [-100, 180, 0], [90, 180, 0], [150, 188.5, Math.PI]]) if (!paved(x, z)) bench(B, x, z, r, B.groundAt(x, z));
  terraceFurniture(B);
  // the Chapel tower is floodlit from the lawn
  for (const x of [-20, 21]) {
    const f = new THREE.SpotLight('#ffe2b4', 620, 0, 0.42, 0.7, 1.25);
    f.position.set(x, 1.5, 96); f.target.position.set(0.5, 31, 42); B.scene.add(f, f.target);
  }
  // clipped hedges beside the lower lawn, and a garland on the Chapel door
  for (let z = 222; z < 262; z += 2.6) for (const x of [-14.5, 14.5]) if (!paved(x, z)) B.bush(x, z, 0.9, null, '#2e5e34', z % 5 < 2.6);
  for (const [x, z] of [[-236.2, 208.9], [-229.4, 208.9], [-28, 60], [28, 60]]) if (!paved(x, z)) B.bush(x, z, 0.9);
  wreath(B, -0.4, 3, 46.45); wreath(B, 1.5, 3, 46.45);
  B.lights(new THREE.Vector3(-3, 12.2, 48.2), new THREE.Vector3(4.1, 12.2, 48.2), 18, 0.5);
  foundationPlanting(B);
  B.snowman(-196, 190); B.snowman(9, 170);
}

// Snowy ground: level lawns either side of the terrace edge, sloping between them behind the buildings
function campusGround(B) {
  const p = [], idx = [], X = [-560, -236, -210, -185.4, 560], Z = [-460, 148.5, 224.6, 640];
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

// evergreen shrubs along the foot of the walls facing the two main quads and Abele Quad
function foundationPlanting(B) {
  let n = 0;
  for (const b of campusData.buildings) for (const ring of [b.pts]) for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L;
    if (L < 6) continue;
    for (let k = 2; k < L - 1.5; k += 3.4) {
      const x = ax + (bx - ax) * k / L + nx * 1.15, z = az + (bz - az) * k / L + nz * 1.15;
      const main = (z > 155 && z < 216 && x > -240 && x < 245) || (Math.abs(x) < 45 && z > 60 && z < 270);
      if (!main || n >= 150 || Math.abs(x + 232.8) < 5 || inBuilding(x, z, 0.5) || nearDoor(x, z, 3.2)) continue;
      if ([[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].some(([p, q]) => paved(x + p, z + q))) continue;
      B.bush(x, z, 0.62 + ((k * 7 + i) % 3) * 0.1, null, '#2e5e34', false); n++;
    }
  }
}

// ================================================================ house BB, Craven quad
function buildDorm(B) {
  const { x0, x1, z0, z1 } = DORM;
  const stone = dukeStone();
  const T = 0.5, H = 10.55;
  const door = [-174.2, -171.8];
  // exterior shell (thick Duke stone walls, the BB doorway in the north wall)
  B.wallX(z0 + T / 2, x0, x1, H, stone, [door], T);
  B.wallX(z1 - T / 2, x0, x1, H, stone, [], T);
  B.wallZ(x0 + T / 2, z0, z1, H, stone, [], T);
  B.wallZ(x1 - T / 2, z0, z1, H, stone, [], T);
  // the gothic doorway: limestone surround with carved spandrels, oak door standing open, BB plaque
  const surround = new THREE.Shape(); surround.moveTo(-1.9, 0); surround.lineTo(1.9, 0); surround.lineTo(1.9, 3.7); surround.lineTo(-1.9, 3.7); surround.lineTo(-1.9, 0);
  surround.holes.push(lancetShape(2.4, 3.2));
  const sg = new THREE.ExtrudeGeometry(surround, { depth: 0.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 });
  const sm = new THREE.Mesh(sg, trimM()); sm.position.set(-173, 0, z0 - 0.15); sm.castShadow = true; B.scene.add(sm);
  for (const sx of [-1, 1]) {
    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.08, 6), trimM()); shield.rotation.x = Math.PI / 2; shield.position.set(-173 + sx * 1.35, 3.25, z0 - 0.2); B.scene.add(shield);
  }
  const doorM = G.oak();
  const leaf = new THREE.Mesh(new THREE.ExtrudeGeometry(lancetShape(2.3, 3.15), { depth: 0.08, bevelEnabled: false }), doorM);
  const hinge = new THREE.Group(); hinge.position.set(-174.15, 0, z0 - 0.05); B.scene.add(hinge);
  leaf.position.set(1.15, 0, 0); hinge.add(leaf); hinge.rotation.y = 1.35;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.07, 0.07), M.steel()); bar.position.set(1.4, 1.05, -0.12); hinge.add(bar);
  B.block(-174.6, 0, z0 - 2.3, -174.0, 3, z0 - 0.1, false);
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), new THREE.MeshStandardMaterial({ map: plaqueTex('BB'), roughness: 0.4, metalness: 0.5 }));
  plaque.position.set(-170.65, 1.6, z0 - 0.02); plaque.rotation.y = Math.PI; B.scene.add(plaque);
  wreath(B, -173, 3.55, z0 - 0.25, Math.PI);
  B.box(-173, 0, z0 - 0.9, 3.6, 0.12, 1.6, trimM(), { occlude: false, surf: 'stone' }); // threshold slab
  const lantern = new THREE.PointLight('#ffd8a0', 6, 9, 1.6); lantern.position.set(-173, 3.2, z0 - 1.2); B.scene.add(lantern);

  // ---- materials from the photos: yellow brick, white walls, terrazzo, blue soffit with a light strip
  const yBrick = surface('ybrick', { variation: 0.12 });
  const white = surface('plaster', { color: '#f2f2f0' });
  const terrazzo = surface('marble', { color: '#d6d0c6', scale: 0.6, physical: { clearcoat: 0.7, clearcoatRoughness: 0.15 } });
  const blue = mat('#1f6f8f', { roughness: 0.6 });
  const ceilM = surface('plaster', { color: '#f6f6f4', scale: 0.7 });
  const strip = glow('#f4faff', 3);
  const xi0 = x0 + T, xi1 = x1 - T, zi0 = z0 + T, zi1 = z1 - T;
  const h1 = 3.1; // storey clear height
  const floor = (y, m, holes = []) => {
    // a slab over the whole wing except the stair opening
    const parts = [[xi0, zi0, xi1, STAIR.z0], [xi0, STAIR.z1, xi1, zi1], [xi0, STAIR.z0, STAIR.x0, STAIR.z1], [STAIR.x1, STAIR.z0, xi1, STAIR.z1]];
    for (const [a, b, c, d] of holes.length ? parts : [[xi0, zi0, xi1, zi1]]) B.box((a + c) / 2, y - 0.3, (b + d) / 2, c - a, 0.3, d - b, m, { surf: 'tile' });
  };
  const plane = (x0_, z0_, x1_, z1_, y, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(x1_ - x0_, z1_ - z0_), m); p.rotation.x = -Math.PI / 2; p.position.set((x0_ + x1_) / 2, y, (z0_ + z1_) / 2); p.receiveShadow = true; B.scene.add(p); };
  plane(xi0, zi0, xi1, zi1, 0.012, terrazzo);
  B.zone(xi0, zi0, xi1, zi1, 'tile', -0.5, 1.5);
  floor(F2, ceilM, [1]);
  plane(xi0, zi0, xi1, STAIR.z0, F2 + 0.012, terrazzo);
  plane(xi0, STAIR.z1, xi1, zi1, F2 + 0.012, terrazzo);
  plane(STAIR.x1, STAIR.z0, xi1, STAIR.z1, F2 + 0.012, terrazzo);
  plane(xi0, STAIR.z0, STAIR.x0, STAIR.z1, F2 + 0.012, terrazzo);
  B.zone(xi0, zi0, xi1, zi1, 'tile', F2 - 0.5, F2 + 1.5);
  B.box((xi0 + xi1) / 2, F2 + h1, (zi0 + zi1) / 2, xi1 - xi0, 0.3, zi1 - zi0, ceilM); // ceiling of the second floor
  B.block(xi0, F2 + h1, zi0, xi1, H, zi1, true);
  // inner faces of the outer walls: plaster
  for (const y of [0, F2]) {
    if (y === 0) {
      B.box((xi0 + door[0]) / 2, y, zi0 + 0.01, door[0] - xi0, h1, 0.02, white, { collide: false });
      B.box((door[1] + xi1) / 2, y, zi0 + 0.01, xi1 - door[1], h1, 0.02, white, { collide: false });
    } else B.box((xi0 + xi1) / 2, y, zi0 + 0.01, xi1 - xi0, h1, 0.02, white, { collide: false });
    B.box((xi0 + xi1) / 2, y, zi1 - 0.01, xi1 - xi0, h1, 0.02, white, { collide: false });
  }

  // ======================= ground floor
  const [c0, c1] = CORR;
  // vestibule from the BB door to the corridor: yellow brick on the east, white + HOUSE BB door on the west
  B.wallZ(-174.6, zi0, c0, h1, white, [], 0.2);
  B.wallZ(-171.4, zi0, c0, h1, yBrick, [], 0.2);
  // the corridor's south side: Magnolia Commons glass to the west, yellow brick (the stair hall) to the east
  B.wallX(c1, xi0, -171.4, h1, white, [[-176.4, -175.0]], 0.2);
  B.wallX(c1, -171.4, xi1, h1, yBrick, [[-167.6, -166.0]], 0.2);
  // north side: rooms
  B.wallX(c0, xi0, -174.6, h1, white, [[-178, -177]], 0.2);
  B.wallX(c0, -171.4, xi1, h1, white, [[-167, -166], [-158.5, -157.5]], 0.2);
  B.wallZ(-163, zi0, c0, h1, white, [], 0.2);
  B.wallZ(-160.4, c1, zi1, h1, yBrick, [], 0.2); // end of the stair hall
  B.wallX(STAIR.z1 + 0.1, -167.6, -160.4, h1, yBrick, [], 0.2);
  // Magnolia Commons mural (on the glass wall facing the door) and the blue HOUSE BB door
  const mural = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.8), new THREE.MeshStandardMaterial({ map: magnoliaMural(), roughness: 0.15, metalness: 0.05 }));
  mural.position.set(-173, 1.5, c1 - 0.115); mural.rotation.y = Math.PI; B.scene.add(mural);
  const hp = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.5), new THREE.MeshStandardMaterial({ map: housePanel(), roughness: 0.5 }));
  hp.position.set(-174.49, 1.3, 30.9); hp.rotation.y = Math.PI / 2; B.scene.add(hp);
  const dleaf = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.2, 1.0), white); dleaf.position.set(-174.48, 1.1, 29.9); B.scene.add(dleaf);
  const push = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.7), M.steel()); push.position.set(-174.42, 1.05, 29.9); B.scene.add(push);
  const ex = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.5), new THREE.MeshStandardMaterial({ map: exitSign(), roughness: 0.4 }));
  ex.position.set(-171.52, 1.6, 30.2); ex.rotation.y = -Math.PI / 2; B.scene.add(ex);
  // blue soffit bulkhead over the junction, with its light strip, and the long LED strips down the corridors
  for (const y of [0, F2]) {
    B.box(-173, y + h1 - 0.55, (c0 + c1) / 2, 3.4, 0.55, c1 - c0, blue, { collide: false });
    B.box(-173, y + h1 - 0.56, c0 + 0.05, 3.4, 0.03, 0.1, strip, { collide: false });
    B.box((xi0 + xi1) / 2, y + h1 - 0.02, (c0 + c1) / 2 - 0.5, xi1 - xi0, 0.02, 0.12, strip, { collide: false, shadow: false });
    for (const x of [-177, -168, -159, -153]) { const l = new THREE.PointLight('#f2f6ff', 5, 9, 1.5); l.position.set(x, y + h1 - 0.3, (c0 + c1) / 2); B.scene.add(l); }
    B.box((xi0 + xi1) / 2, y + h1 - 0.01, (zi0 + zi1) / 2, xi1 - xi0, 0.01, zi1 - zi0, ceilM, { collide: false, shadow: false });
  }
  // the stairs up (the photo's steps), with a handrail
  const nSteps = 14, rise = F2 / nSteps, run = (STAIR.x1 - STAIR.x0) / nSteps;
  const stepM = surface('marble', { color: '#6a6a6a', scale: 1 });
  for (let i = 0; i < nSteps; i++) {
    B.box(STAIR.x0 + (i + 0.5) * run, 0, (STAIR.z0 + STAIR.z1) / 2, run, (i + 1) * rise, STAIR.z1 - STAIR.z0, stepM, { occlude: false, surf: 'stone' });
  }
  B.box(-157.9, 0, (STAIR.z0 + STAIR.z1) / 2, 5, F2 - 0.3, STAIR.z1 - STAIR.z0, stepM, { occlude: false, surf: 'stone' }); // under the landing
  const rail = M.steel();
  const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, Math.hypot(STAIR.x1 - STAIR.x0, F2), 8), rail);
  rl.position.set((STAIR.x0 + STAIR.x1) / 2, F2 / 2 + 0.9, STAIR.z1 - 0.06); rl.rotation.z = Math.PI / 2 - Math.atan2(F2, STAIR.x1 - STAIR.x0); B.scene.add(rl);
  // Magnolia Commons room behind the glass: sofas and a TV corner
  furnish(B, (F) => { sofa(F, -177.2, 37.6, 0, '#2e5a74'); sofa(F, -177.2, 39.4, Math.PI, '#2e5a74'); table(F, -173.2, 38, 1.6, 0.9); rug(F, -176, 38.2, 4, 3, '#4a6a5a'); }, 0, 0, 0);
  ceilingLight(B, -175, 37.7, h1, '#ffe6c0', 3, 8);

  // ======================= second floor: rooms off the corridor
  const y2 = F2;
  // walls along the corridor, with a door into every room
  const north = [xi0, -175.3, -171.1, -166.9, -162.7, -158.5, -154.3, xi1];
  const doorsN = [];
  for (let i = 0; i < north.length - 1; i++) doorsN.push([(north[i] + north[i + 1]) / 2 - 0.5, (north[i] + north[i + 1]) / 2 + 0.5]);
  B.wallX(c0, xi0, xi1, h1, white, doorsN, 0.2, y2);
  for (const x of north.slice(1, -1)) B.wallZ(x, zi0, c0, h1, white, [], 0.15, y2);
  const south = [xi0, -175.3, -171.1];
  const doorsS = [[-177.9, -176.9], [-173.7, -172.7], [-159.4, -156.6]];
  B.wallX(c1, xi0, STAIR.x0, h1, yBrick, doorsS.slice(0, 2), 0.2, y2);
  B.wallX(c1, STAIR.x0, xi1, h1, yBrick, [[STAIR.x0 + 0.01, STAIR.x1 - 0.2], doorsS[2], [-153.5, -152.5]], 0.2, y2);
  // balustrade round the stair well
  B.box((STAIR.x0 + STAIR.x1) / 2, y2, c1, STAIR.x1 - STAIR.x0, 1.05, 0.08, rail, { occlude: false });
  B.box(STAIR.x0 - 0.04, y2, (STAIR.z0 + STAIR.z1) / 2, 0.08, 1.05, STAIR.z1 - STAIR.z0, rail, { occlude: false });
  B.box((STAIR.x0 + STAIR.x1) / 2 - 0.4, y2, STAIR.z1 + 0.04, STAIR.x1 - STAIR.x0 - 0.8, 1.05, 0.08, rail, { occlude: false });
  for (const x of south.slice(1)) B.wallZ(x, c1, zi1, h1, white, [], 0.15, y2);
  B.wallZ(STAIR.x0 - 0.1, STAIR.z1, zi1, h1, white, [], 0.15, y2);
  B.wallZ(-155.5, c1, zi1, h1, white, [], 0.15, y2);
  // room numbers and door decorations on the corridor
  const spots = [];
  const room = (xa, xb, side, n) => {
    // side: 1 = north rooms (window at z0), -1 = south rooms (window at z1)
    const zDoor = side > 0 ? c0 : c1, zWin = side > 0 ? zi0 : zi1;
    const cx = (xa + xb) / 2, depth = Math.abs(zDoor - zWin);
    const zin = (t) => zDoor + (zWin - zDoor) * t; // 0 at the door, 1 at the window
    furnish(B, (F) => {
      bed(F, xa + 0.95, zin(0.6), side > 0 ? 0 : Math.PI, ['#7a1a2a', '#1f4a6a', '#2e5a34', '#5a2a6a', '#c8a030'][n % 5]);
      bed(F, xb - 1.25, zin(0.82), Math.PI / 2, ['#1f4a6a', '#8e2430', '#c8a030', '#2e5a34', '#283593'][n % 5]);
      table(F, xb - 0.45, zin(0.42), 0.6, 1.3, '#8a6a4a');
      rug(F, cx + 0.3, zin(0.42), 1.8, 1.8, ['#6a2a2a', '#2a4a6a', '#4a6a3a'][n % 3]);
      shelf(F, xa + 0.3, zin(0.2), Math.PI / 2);
    }, 0, y2, 0);
    // wardrobe, desk chair, posters, fairy lights, an inner window pane
    B.box(xb - 0.45, y2, zin(0.14), 0.8, 2.0, 0.9, M.wood('#d8c8b0'), { occlude: false });
    const posterM = new THREE.MeshStandardMaterial({ color: ['#c62828', '#1565c0', '#2e7d32', '#6a1b9a'][n % 4], roughness: 0.7 });
    const pst = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.85), posterM);
    pst.position.set(cx + 0.9, y2 + 1.7, zWin + (side > 0 ? 0.03 : -0.03)); pst.rotation.y = side > 0 ? 0 : Math.PI; B.scene.add(pst);
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.8), leadedGlass('#2a3444', false, false));
    pane.position.set(cx - 0.6, y2 + 1.9, zWin + (side > 0 ? 0.025 : -0.025)); pane.rotation.y = side > 0 ? 0 : Math.PI; B.scene.add(pane);
    B.lights(new THREE.Vector3(xa + 0.2, y2 + h1 - 0.15, zin(0.85)), new THREE.Vector3(xb - 0.2, y2 + h1 - 0.15, zin(0.85)), 12, 0.25);
    ceilingLight(B, cx, zin(0.45), y2 + h1, '#ffe2b8', 2.2, 7);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.2), new THREE.MeshStandardMaterial({ map: plaqueTex(`2${String(n).padStart(2, '0')}`, '#f4f0e6', '#2a2a2a', 256, 160, '700 80px Arial') }));
    tag.position.set(cx + 0.75, y2 + 1.6, zDoor + (side > 0 ? 0.11 : -0.11)); tag.rotation.y = side > 0 ? Math.PI : 0; B.scene.add(tag);
    // the tree would stand in the corner by the window, away from the beds
    spots.push([xa + 2.55, zin(0.4)]);
    void depth;
  };
  for (let i = 0; i < north.length - 1; i++) room(north[i], north[i + 1], 1, i + 1);
  room(xi0, -175.3, -1, 8); room(-175.3, -171.1, -1, 9); room(-155.5, xi1, -1, 10);
  presentPile(B, -152, 33.8, 2, y2);
  B._dormSpots = spots;
}
