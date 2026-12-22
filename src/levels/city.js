// Scene 1: Mew Mew City. Mew Mew Tower (modelled on Vancouver House) stands on a snowy plaza
// beside an elevated highway, in a Manhattan-like grid of art-deco setbacks, glass towers,
// pencil-thin supertalls and brick walk-ups with wooden water tanks on their roofs.
// The tree is up in one of the penthouses on floor 49: lobby -> low-rise lift -> sky lounge
// (walk across it) -> penthouse lift -> penthouse corridor.
import * as THREE from 'three';
import { mat, glow } from '../models.js';
import { car, bench, facadeTextures, M } from './common.js';
import { surface } from '../materials.js';
import { buildTower, yOf, SKY, PH } from './vhouse.js';
import { Builder } from '../builder.js';

const TX = -15, TZ = -8;
// the elevated highway runs parallel to the tower's slanted face (that setback is what makes
// the tower a triangle at the bottom)
const VD = new THREE.Vector2(0.5906, -0.8071), VN = new THREE.Vector2(0.8071, 0.5906);
const V0 = new THREE.Vector2(-15, -8).addScaledVector(VN, 19);
const viaductDist = (x, z) => Math.abs((x - V0.x) * VN.x + (z - V0.y) * VN.y);
const ROAD_Z = [0, 12], AVE_X = [24, 38];
const onRoad = (x, z) => (z > ROAD_Z[0] && z < ROAD_Z[1]) || (x > AVE_X[0] && x < AVE_X[1]);

export default {
  id: 'city',
  title: 'Mew Mew Tower',
  objective: 'Ride up Mew Mew Tower, find the Christmas tree in one of the penthouses and leave a present.',
  briefing: `<p>The sleigh lands on a snowy street in <b>Mew Mew City</b>. Skyscrapers glitter all around.</p>
    <p>The tree is in a penthouse at the very top of <b>Mew Mew Tower</b>, the twisting white tower by the highway.
    Get into the lobby, take the low-rise lift to the <b>Sky Lounge on floor ${SKY}</b>, cross the lounge to the
    <b>penthouse lift</b> and ride it to <b>floor ${PH}</b>.</p>`,
  success: 'A present is waiting under the tree, 49 floors above Mew Mew City. Someone is going to have a very happy morning!',
  spawn: [3, 14, Math.PI * 0.92],
  // jump points for Explore (test) mode
  explore: [
    { name: 'Street (start)', at: [3, 14] },
    { name: 'Lobby', at: [-1, -38], y: 0 },
    { name: 'Sky Lounge · floor 20', at: [-4, -31], y: yOf(SKY) },
    { name: 'Penthouses · floor 49', at: [7, -43], y: yOf(PH) },
  ],
  bounds: [-56, -95, 62, 36],
  info: { kicker: 'Delivery 1 · Downtown Mew Mew City', facts: ['🕛 11:48 PM', '🌡️ −4 °C', '🌨️ Light snow', '🏙️ Mew Mew Tower, 52 floors'] },
  establish: { from: [70, 175, 80], via: [40, 80, 55], to: [8, 5, 26], look: [0, 150, -28], lookTo: [0, 14, -18], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 10, fog: ['#1c2238', 60, 900], fogDensity: 1 / 650, sky: '#03050d', weather: 'snow', ambient: 0.4, moon: 0.8,
      hemi: ['#5a6c9a', '#2a2016'], env: 1.2, exposure: 1.35,
      skyOpts: { glow: '#ff9a55', glowAmt: 0.5, milky: 0.1, stars: 0.4 }, // city light pollution
      ambience: 'city', ground: 'snow', killY: -20,
    };

    // ------------------------------------------------ ground: plaza, roads, sidewalks
    B.ground(1800, 1800, surface('asphalt', { color: '#6a6c70', snow: 0.75, sparkle: 0.8 }));
    const plaza = surface('pavers', { color: '#c8c2b8', snow: 0.85, sparkle: 1 });
    const walk = surface('pavers', { color: '#b8b4ac', snow: 0.8, sparkle: 1 });
    const road = surface('asphalt', { snow: 0.35, sparkle: 0.5 });
    const plane = (x0, z0, x1, z1, m, y = 0.01) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m);
      p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); p.receiveShadow = true;
      B.scene.add(p);
    };
    plane(-300, ROAD_Z[0], 300, ROAD_Z[1], road, 0.012);
    plane(AVE_X[0], -400, AVE_X[1], 300, road, 0.011);
    plane(-56, -95, 20, -4, plaza, 0.008);
    for (const [x0, z0, x1, z1] of [[-300, -4, AVE_X[0], 0], [AVE_X[1], -4, 300, 0], [-300, 12, AVE_X[0], 16], [AVE_X[1], 12, 300, 16],
      [20, -400, AVE_X[0], -4], [20, 16, AVE_X[0], 300], [AVE_X[1], -400, 42, -4], [AVE_X[1], 16, 42, 300]]) {
      B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.15, z1 - z0, walk, { occlude: false, shadow: false, surf: 'snow' });
    }
    // lane markings, crosswalks
    const paint = mat('#e8e2c8', { roughness: 0.8 });
    const yel = mat('#d6b23a', { roughness: 0.8 });
    for (let x = -120; x <= 120; x += 6) if (x < AVE_X[0] - 1 || x > AVE_X[1] + 1) plane(x - 1.2, 5.9, x + 1.2, 6.1, yel, 0.02);
    for (let z = -200; z <= 120; z += 6) if (z < ROAD_Z[0] - 1 || z > ROAD_Z[1] + 1) plane(30.9, z - 1.2, 31.1, z + 1.2, yel, 0.02);
    for (let k = 0; k < 7; k++) {
      plane(AVE_X[0] - 3.6, 0.6 + k * 1.6, AVE_X[0] - 0.4, 1.2 + k * 1.6, paint, 0.021);
      plane(AVE_X[0] + 0.6 + k * 1.95, -3.4, AVE_X[0] + 1.3 + k * 1.95, -0.4, paint, 0.021);
      plane(AVE_X[0] + 0.6 + k * 1.95, 12.4, AVE_X[0] + 1.3 + k * 1.95, 15.4, paint, 0.021);
    }
    // ploughed snowbanks along the kerbs
    const bankM = surface('snow', { sparkle: 1.2 });
    const bank = (x, z, sx, sz) => {
      const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 8), bankM);
      b.scale.set(sx, 0.3 + Math.random() * 0.15, sz); b.position.set(x, 0.05, z);
      b.receiveShadow = true; B.scene.add(b);
    };
    for (let x = -54; x < 60; x += 2.4) {
      if (x > AVE_X[0] - 3 && x < AVE_X[1] + 3) continue;
      if (Math.abs(x - 3) > 3) bank(x + Math.random(), 0.45, 1.4, 0.5);
      bank(x + Math.random(), 11.55, 1.4, 0.5);
    }

    // ------------------------------------------------ Mew Mew Tower
    this._tower = buildTower(B, TX, TZ);

    // ------------------------------------------------ the elevated highway, on concrete piers
    const conc = surface('plaster', { color: '#9a9890', scale: 2.4 });
    const deckA = Math.atan2(-VD.y, VD.x);
    for (let t = -70; t <= 170; t += 12) {
      const cx = V0.x + VD.x * (t + 6), cz = V0.y + VD.y * (t + 6);
      B.box(cx, 9, cz, 12.2, 1.2, 13, conc, { rotY: deckA });
      B.box(cx, 10.2, cz, 12.2, 0.02, 12, road, { rotY: deckA, collide: false, shadow: false });
      for (const s of [-1, 1]) B.box(cx + VN.x * s * 6.3, 10.2, cz + VN.y * s * 6.3, 12.2, 1.0, 0.35, conc, { rotY: deckA, collide: false });
    }
    for (let t = -66; t <= 170; t += 24) {
      const px = V0.x + VD.x * t, pz = V0.y + VD.y * t;
      if (onRoad(px, pz)) continue;
      for (const s of [-3.5, 3.5]) {
        const x = px + VN.x * s, z = pz + VN.y * s;
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 9, 20), conc);
        pier.position.set(x, 4.5, z); pier.castShadow = true; pier.receiveShadow = true; B.scene.add(pier);
        B.cyl(x, z, 1.0, 0, 9, true, 'stone');
      }
      B.box(px, 8.2, pz, 1.4, 0.8, 9.5, conc, { rotY: deckA, collide: false });
    }
    // highway lamps and moving traffic on the deck
    for (let t = -60; t <= 170; t += 20) {
      const x = V0.x + VD.x * t + VN.x * 6.1, z = V0.y + VD.y * t + VN.y * 6.1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 8), M.steel()); pole.position.set(x, 13.7, z); B.scene.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glow('#ffcf80', 7)); head.position.set(x - VN.x * 0.9, 17.1, z - VN.y * 0.9); B.scene.add(head);
    }
    B.animated.push(traffic(B));
    // under the bridge: a huge crystal chandelier that slowly turns (a nod to the real one)
    B.animated.push(chandelier(B, V0.x + VD.x * 30, 8.3, V0.y + VD.y * 30));

    // ------------------------------------------------ Manhattan around the tower
    const F = facadeSet();
    // nearby blocks (solid, with colliders)
    setback(B, F, -46, 27, 16, 20, 150, 2);
    walkup(B, F, -3, 52, 10, 18, 18);
    glassTower(B, F, 12, 28, 16, 22, 95, 0);
    chrysler(B, F, 52, -18, 20, 178);
    pencil(B, 52, 28, 15, 232);
    walkup(B, F, 47, -93, 10, 18, 20); walkup(B, F, 58, -93, 10, 18, 14);
    glassTower(B, F, -40, -30, 24, 34, 74, 1);
    setback(B, F, -38, -78, 26, 22, 110, 3);
    glassTower(B, F, 52, 60, 18, 18, 120, 4);
    // invisible city limits round the playable streets
    B.block(-62, 0, -100, -56, 30, 40);
    B.block(-62, 0, -100, 70, 30, -95);
    B.block(62, 0, -100, 70, 30, 40);
    B.block(-62, 0, 36, 70, 30, 42);
    // the skyline beyond (no colliders): a street grid out to the horizon
    const rnd = mulberry(7);
    for (let gx = -368; gx <= 368; gx += 46) {
      for (let gz = -468; gz <= 364; gz += 52) {
        if (Math.abs(gx) < 80 && gz > -120 && gz < 80) continue;
        for (const [ox, oz] of [[-11, -12], [11, -12], [-11, 12], [11, 12]]) {
          const x = gx + ox + (rnd() - 0.5) * 3, z = gz + oz + (rnd() - 0.5) * 3;
          if (viaductDist(x, z) < 16) continue;
          const d = Math.hypot(x, z), r = rnd();
          if (rnd() < 0.25) continue; // the odd low lot / plaza
          const hMax = d < 220 ? 100 : 210;
          const w = 12 + rnd() * 8, dd = 12 + rnd() * 10, h = 20 + Math.pow(rnd(), 2.2) * hMax;
          if (r < 0.14 && h > 70) setback(B, F, x, z, w + 4, dd + 4, h * 1.2, Math.floor(rnd() * 6), false);
          else if (r < 0.22 && h > 90) pencil(B, x, z, 11, h * 1.5, false);
          else if (r < 0.42) walkup(B, F, x, z, w, dd, 14 + rnd() * 16, false);
          else glassTower(B, F, x, z, w, dd, h, Math.floor(rnd() * 6), false);
        }
      }
    }
    // a few famous-looking giants on the horizon
    setback(B, F, -170, -300, 40, 30, 300, 2, false, true);
    chrysler(B, F, -60, -250, 24, 240, false);
    oneTower(B, 150, -420, 44, 380);
    oneTower(B, -280, 220, 30, 230);

    // ------------------------------------------------ street furniture
    for (const x of [-48, -36, -24, -12, 8, 18, 46, 56]) { B.lamp(x, -2.6, 5, '#ffd27a', 0.15, 12); B.lamp(x + 6, 14.6, 5, '#ffd8a0', 0.15, 12); }
    for (const z of [-24, -44, -64, -84, 24]) { B.lamp(21.6, z, 5, '#ffd27a', 0.15, 12); B.lamp(40.4, z + 8, 5, '#ffd27a', 0.15, 12); }
    for (const [x, z, r] of [[-30, 2.2, Math.PI / 2], [-16, 9.8, -Math.PI / 2], [12, 2.2, Math.PI / 2], [26.2, -20, 0], [35.8, -36, Math.PI], [50, 9.8, -Math.PI / 2]]) taxi(B, x, z, r);
    for (const [x, z, r, c] of [[-44, 2.2, Math.PI / 2, '#1d2a44'], [-6, 9.8, -Math.PI / 2, '#8a1c1c'], [26.2, -60, 0, '#d8d8d8'], [56, 2.2, Math.PI / 2, '#2a2a2a']]) car(B, x, z, r, c);
    trafficLights(B, AVE_X[0] - 1, -1); trafficLights(B, AVE_X[1] + 1, 13, Math.PI);
    subway(B, -30, -3.8);
    newsstand(B, 16, 14.2);
    for (const [x, z] of [[-20, -2.8], [6, -2.8], [41, -10], [-46, 14.6]]) hydrant(B, x, z);
    for (const [x, z, r] of [[-8, 14.8, Math.PI], [30.2 + 10, -28, -Math.PI / 2], [-50, -2.4, 0]]) bench(B, x, z, r, 0.15);
    steam(B, 31, 4); steam(B, -12, 6.5);
    // strings of lights across the street and wreaths on the lamp posts
    for (const x of [-40, -20, 0, 46]) B.lights(new THREE.Vector3(x, 6.5, -2.6), new THREE.Vector3(x + 6, 6.5, 14.6), 24, 1.0);
    // plaza: planters with lit shrubs, benches, a snowman, the tower's name on a low wall
    for (const [x, z] of [[10, -10], [14, -18], [18, -26], [-2, -6], [22, -34], [-36, -6], [-30, -50], [8, -56]]) B.bush(x, z, 1.0, 0.0);
    B.snowman(4, -6);
    B.snowman(-24, -56);
    nameWall(B, 6, -2.2);

    // ------------------------------------------------ (bear security guards, if they are switched back on)
    B.patrol([[-50, -2, 1.5], [18, -2, 1.5]]);
    B.patrol([[22, -80, 1], [22, -6, 1]]);
    B.patrol([[8, -30, 1], [12, -40, 0]]);
    return B;
  },
  groundSurface(x, z) { return onRoad(x, z) ? 'asphalt' : 'snow'; },
  indoor(x, z, y) { return this._tower?.inside(x, z, y) ? 1 : 0; },
  safe(x, z, y) { return y < 0.5 || Math.abs(y - yOf(SKY)) < 0.5 || Math.abs(y - yOf(PH)) < 0.5; },
};


function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------------------------------------------------------------- facades (shared, world-scaled)
function facadeSet() {
  const styles = [['office', 0.5], ['office', 0.35], ['resi', 0.55], ['resi', 0.45], ['office', 0.6], ['resi', 0.4]];
  const tints = ['#ffffff', '#cfe0ff', '#fff2dc', '#e8d8c8', '#d8e8f0', '#f4e2d0'];
  return styles.map(([st, lit], i) => {
    const T = facadeTextures(8, 16, lit, st);
    const m = new THREE.MeshPhysicalMaterial({
      color: tints[i], map: T.map, emissive: '#ffffff', emissiveMap: T.emissiveMap, emissiveIntensity: 1.25,
      roughnessMap: T.roughnessMap, roughness: 1, metalness: st === 'office' ? 0.45 : 0.15, clearcoat: 0.6, clearcoatRoughness: 0.08,
    });
    return m;
  });
}
const TILE_W = 8 * 1.6, TILE_H = 16 * 3.4;
function facadeBox(w, h, d, seed = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const ou = (seed * 0.37) % 1, ov = (seed * 0.61) % 1;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f === 2 || f === 3) { uv.setXY(i, 0.004, 0.004); continue; }
    const span = f < 2 ? d : w;
    uv.setXY(i, ou + uv.getX(i) * span / TILE_W, ov + uv.getY(i) * h / TILE_H);
  }
  return g;
}
function addBox(B, geo, m, x, y, z, shadow = true) {
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = shadow; me.receiveShadow = true;
  B.scene.add(me); return me;
}
const roofM = () => surface('pavers', { color: '#6e7076', snow: 1, sparkle: 1 });
const stoneM = () => surface('ashlar', { color: '#cfc6b4', scale: 3 });

function glassTower(B, F, x, z, w, d, h, v, solid = true) {
  addBox(B, facadeBox(w, h, d, x + z), F[v % F.length], x, h / 2, z, solid);
  addBox(B, new THREE.BoxGeometry(w + 0.4, 1.2, d + 0.4), roofM(), x, h + 0.6, z, false);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, true);
  if (solid || h > 60) { const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), glow('#ff1a1a', 8)); b.position.set(x + w * 0.35, h + 1.6, z + d * 0.35); B.scene.add(b); }
  if (h > 80 && (Math.round(x + z) % 3 === 0)) addBox(B, new THREE.CylinderGeometry(0.15, 0.3, 14, 6), M.steel(), x, h + 8, z, false);
}

// art-deco tower that steps back as it rises, crowned with a lit spire (Empire-State-like)
function setback(B, F, x, z, w, d, h, v, solid = true, lit = false) {
  const tiers = [[1, 0.22], [0.82, 0.55], [0.64, 0.78], [0.46, 0.9]];
  let y = 0;
  const m = F[(v % 3) + 2];
  for (const [s, top] of tiers) {
    const th = h * top - y;
    addBox(B, facadeBox(w * s, th, d * s, v + s * 10), m, x, y + th / 2, z, solid);
    addBox(B, new THREE.BoxGeometry(w * s + 0.6, 0.8, d * s + 0.6), stoneM(), x, y + th, z, false);
    y = h * top;
  }
  // lantern + mast, lit red and green for Christmas
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.14, w * 0.18, h * 0.05, 8), glow(lit ? '#ff3040' : '#ffe0a0', lit ? 3 : 1.6));
  lantern.position.set(x, y + h * 0.025, z); B.scene.add(lantern);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, w * 0.06, h * 0.12, 8), lit ? glow('#30ff60', 2.2) : M.steel());
  mast.position.set(x, y + h * 0.05 + h * 0.06, z); B.scene.add(mast);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h * 0.22, z + d / 2, true);
}

// a stainless-steel crown of stacked sunburst arches over a brick shaft (Chrysler-like)
let crownMat = null;
function chrysler(B, F, x, z, s, h, solid = true) {
  const shaftH = h * 0.7;
  addBox(B, facadeBox(s, shaftH * 0.35, s * 1.3, 3), F[3], x, shaftH * 0.175, z, solid);
  addBox(B, facadeBox(s * 0.8, shaftH, s * 0.8, 5), F[3], x, shaftH / 2, z, solid);
  if (!crownMat) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff3d0';
    for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(k * 16 + 3, 60); g.lineTo(k * 16 + 8, 8); g.lineTo(k * 16 + 13, 60); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    crownMat = new THREE.MeshPhysicalMaterial({ color: '#c8ccd2', metalness: 1, roughness: 0.22, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 2.2, clearcoat: 0.5 });
  }
  let r = s * 0.8 * 0.72, y = shaftH;
  for (let k = 0; k < 6; k++) {
    const hk = h * 0.045, rt = r * 0.82;
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(rt, r, hk, 4, 1, false), crownMat);
    fr.rotation.y = Math.PI / 4; fr.position.set(x, y + hk / 2, z); B.scene.add(fr);
    r = rt * 0.98; y += hk;
  }
  const needle = new THREE.Mesh(new THREE.ConeGeometry(r * 0.6, h * 0.12, 8), crownMat);
  needle.position.set(x, y + h * 0.06, z); B.scene.add(needle);
  if (solid) B.block(x - s / 2, 0, z - s * 0.65, x + s / 2, shaftH, z + s * 0.65, true);
}

// pencil-thin supertall with a square concrete grid (432 Park-like)
let pencilMat = null;
function pencil(B, x, z, s, h, solid = true) {
  if (!pencilMat) {
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
    const lit = [];
    for (let k = 0; k < 4; k++) lit.push(Math.random() < 0.45);
    const map = mk((g) => { g.fillStyle = '#e6e2da'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#121a24'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(i * 64 + 10, j * 64 + 10, 44, 44); });
    const em = mk((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (lit[i * 2 + j]) { g.fillStyle = '#ffd6a0'; g.fillRect(i * 64 + 10, j * 64 + 10, 44, 44); } });
    pencilMat = new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.1 });
  }
  const g = new THREE.BoxGeometry(s, h, s);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4); if (f === 2 || f === 3) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * s / 6, uv.getY(i) * h / 6); }
  addBox(B, g, pencilMat, x, h / 2, z, solid);
  if (solid) B.block(x - s / 2, 0, z - s / 2, x + s / 2, h, z + s / 2, true);
}

// brick walk-up with a wooden water tank on the roof
let walkupWin = null;
function walkup(B, F, x, z, w, d, h, solid = true) {
  const brick = surface('brick', { color: ['#9a5a44', '#7a4a3a', '#a86a50', '#6a4a40'][Math.abs(Math.round(x * 7 + z)) % 4], scale: 2.4 });
  addBox(B, new THREE.BoxGeometry(w, h, d), brick, x, h / 2, z, solid);
  // windows: lit and dark panes on the street faces
  if (!walkupWin) walkupWin = [0, 1, 2, 3].map(() => { const T = facadeTextures(3, 6, 0.55, 'resi'); return new THREE.MeshStandardMaterial({ map: T.map, emissive: '#ffffff', emissiveMap: T.emissiveMap, emissiveIntensity: 1.1, roughness: 0.4, metalness: 0.2 }); });
  const wm = walkupWin[Math.abs(Math.round(x * 3 + z * 5)) % 4];
  for (const s of [-1, 1]) {
    const pg = new THREE.PlaneGeometry(w * 0.84, h - 2);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (h - 2) / (6 * 3.4));
    const p = new THREE.Mesh(pg, wm);
    p.position.set(x, h / 2 + 0.5, z + s * (d / 2 + 0.03)); if (s < 0) p.rotation.y = Math.PI; B.scene.add(p);
  }
  addBox(B, new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), stoneM(), x, h + 0.1, z, false);
  // the water tank
  const wood = surface('planks', { color: '#6a5040', scale: 1 });
  const tx = x + w * 0.2, tz = z - d * 0.15;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 16), wood); tank.position.set(tx, h + 4.6, tz); B.scene.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.3, 16), surface('snow', { sparkle: 1 })); cap.position.set(tx, h + 6.85, tz); B.scene.add(cap);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBox(B, new THREE.BoxGeometry(0.16, 3, 0.16), M.iron(), tx + lx * 1.1, h + 1.5, tz + lz * 1.1, false);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, true);
}

// tapering glass obelisk: a square that turns 45 degrees as it rises (One-WTC-like)
function oneTower(B, x, z, s, h) {
  const hb = h * 0.18, ht = h * 0.82, r0 = s / Math.SQRT2, r1 = s * 0.36;
  const pos = [];
  const b = [0, 1, 2, 3].map((k) => [x + Math.cos(Math.PI / 4 + k * Math.PI / 2) * r0, hb, z + Math.sin(Math.PI / 4 + k * Math.PI / 2) * r0]);
  const t = [0, 1, 2, 3].map((k) => [x + Math.cos(k * Math.PI / 2) * r1, hb + ht, z + Math.sin(k * Math.PI / 2) * r1]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    pos.push(...b[k], ...t[k1], ...b[k1]);
    pos.push(...b[k], ...t[k], ...t[k1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#30425a', metalness: 0.9, roughness: 0.08, emissive: '#1a2840', emissiveIntensity: 0.6, side: THREE.DoubleSide });
  B.scene.add(new THREE.Mesh(g, glass));
  addBox(B, new THREE.BoxGeometry(s, hb, s), glass, x, hb / 2, z, false);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, h * 0.3, 8), glow('#e8f0ff', 2)); sp.position.set(x, h + h * 0.15, z); B.scene.add(sp);
}

// ---------------------------------------------------------------- street props
function taxi(B, x, z, r) {
  car(B, x, z, r, '#f2b705');
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.24), glow('#fff2c0', 2.5));
  sign.position.set(x, 1.66, z); sign.rotation.y = r; B.scene.add(sign);
}
function hydrant(B, x, z) {
  const m = mat('#b81c1c', { roughness: 0.5, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.75, 12), m); body.position.set(x, 0.52, z); B.scene.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); top.position.set(x, 0.9, z); B.scene.add(top);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), m); arm.rotation.z = Math.PI / 2; arm.position.set(x, 0.65, z); B.scene.add(arm);
  B.cyl(x, z, 0.24, 0, 0.95, false, 'metal');
}
function trafficLights(B, x, z, r = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 10), M.iron()); pole.position.set(x, 2.7, z); B.scene.add(pole);
  B.cyl(x, z, 0.15, 0, 5, false, 'metal');
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 6), M.iron());
  const g = new THREE.Group(); g.position.set(x, 5.3, z); g.rotation.y = r; B.scene.add(g);
  arm.position.set(0, 0, 3); g.add(arm);
  for (const az of [3.2, 5.6]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.35), mat('#1a1c10')); box.position.set(0, -0.6, az); g.add(box);
    const lamps = [['#ff3020', 0], ['#ffb020', 0], ['#30ff80', 1]];
    lamps.forEach(([c, on], i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), on ? glow(c, 6) : mat('#2a2a22')); l.position.set(0.21, -0.25 - i * 0.33, az); l.rotation.y = Math.PI / 2; g.add(l); });
  }
}
function subway(B, x, z) {
  // a stair down to the subway, with railings and the two green globes
  const rail = M.iron();
  B.box(x, 0, z, 3.6, 0.9, 0.08, rail, { surf: 'metal' });
  B.box(x - 1.8, 0, z + 1.1, 0.08, 0.9, 2.2, rail);
  B.box(x + 1.8, 0, z + 1.1, 0.08, 0.9, 2.2, rail);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), mat('#0a0a0c')); hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.16, z + 1.1); B.scene.add(hole);
  B.block(x - 1.8, 0, z, x + 1.8, 0.9, z + 2.2, false);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), rail); post.position.set(x + s * 1.8, 1.1, z); B.scene.add(post);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glow('#40ff80', 4)); gl.position.set(x + s * 1.8, 2.3, z); B.scene.add(gl);
  }
  const l = new THREE.PointLight('#60ff90', 3, 6, 1.6); l.position.set(x, 2.2, z); B.scene.add(l);
}
function newsstand(B, x, z) {
  B.box(x, 0.15, z + 1, 3, 2.4, 1.6, mat('#2a4a30', { roughness: 0.6 }), { surf: 'metal' });
  B.box(x, 2.55, z + 1, 3.3, 0.12, 2.0, mat('#1e3424'), { collide: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), glow('#ffd9a0', 1.4)); front.position.set(x, 1.4, z + 0.19); front.rotation.y = Math.PI; B.scene.add(front);
}
function nameWall(B, x, z) {
  B.box(x, 0, z, 9, 0.9, 0.6, surface('marble', { color: '#e8e4dc', scale: 1.4 }), { surf: 'stone' });
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
  const g = c.getContext('2d'); g.font = '600 64px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#20242a'; g.fillText('MEW MEW TOWER · 1480', 512, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 0.75), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5 }));
  p.position.set(x, 0.48, z + 0.31); B.scene.add(p);
}
function steam(B, x, z) {
  // an orange-and-white steam stack venting into the cold air
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.6, 12), mat('#ff6a10', { roughness: 0.6 }));
  cone.position.set(x, 0.8, z); B.scene.add(cone);
  for (const y of [0.4, 1.0]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.31 - y * 0.05, 0.36 - y * 0.05, 0.18, 12), mat('#f4f4f0')); st.position.set(x, y, z); B.scene.add(st); }
  B.cyl(x, z, 0.42, 0, 1.6, false, 'metal');
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const grp = new THREE.Group(); B.scene.add(grp); B.animated.push(grp);
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#dfe6f0', transparent: true, depthWrite: false, opacity: 0.5 }));
    s.userData.t = i / 14; grp.add(s); puffs.push(s);
  }
  grp.userData.update = (t, dt) => {
    for (const s of puffs) {
      s.userData.t = (s.userData.t + dt * 0.22) % 1;
      const k = s.userData.t;
      s.position.set(x + Math.sin(k * 5 + s.id) * 0.4 * k + k * 1.2, 1.6 + k * 6, z + Math.cos(k * 4 + s.id) * 0.3 * k);
      const sc = 0.8 + k * 3.5; s.scale.set(sc, sc, 1);
      s.material.opacity = 0.45 * (1 - k) * Math.min(1, k * 8);
    }
  };
}

// headlights and tail lights streaming along the highway deck
function traffic(B) {
  const grp = new THREE.Group();
  const bodyG = new THREE.BoxGeometry(1.8, 1.3, 4.3);
  const bodies = ['#c62828', '#1565c0', '#e0e0e0', '#2a2a2a', '#f2b705', '#2e7d32'].map((c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.6, roughness: 0.35, clearcoat: 1 }));
  const head = glow('#fff6e0', 8), tail = glow('#ff2010', 6);
  const cars = [];
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    const b = new THREE.Mesh(bodyG, bodies[i % bodies.length]); b.position.y = 0.85; c.add(b);
    for (const s of [-0.6, 0.6]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.05), head); h.position.set(s, 0.75, 2.17); c.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.05), tail); t.position.set(s, 0.85, -2.17); c.add(t);
    }
    const dir = i % 2 ? 1 : -1;
    c.userData = { s: (i / 18) * 240 - 70, dir, lane: dir * (1.6 + (i % 4 < 2 ? 0 : 2.8)), v: 14 + (i % 5) * 2.5 };
    grp.add(c); cars.push(c);
  }
  B.scene.add(grp);
  grp.userData.update = (t, dt) => {
    for (const c of cars) {
      const u = c.userData;
      u.s += u.dir * u.v * dt;
      if (u.s > 170) u.s -= 240; if (u.s < -70) u.s += 240;
      c.position.set(V0.x + VD.x * u.s + VN.x * u.lane, 10.2, V0.y + VD.y * u.s + VN.y * u.lane);
      c.rotation.y = Math.atan2(VD.x * u.dir, VD.y * u.dir);
    }
  };
  return grp;
}
function chandelier(B, x, y, z) {
  const g = new THREE.Group(); g.position.set(x, y, z);
  const crystal = new THREE.MeshPhysicalMaterial({ color: '#ffffff', metalness: 0, roughness: 0.02, transmission: 0.6, thickness: 0.2, emissive: '#ffe6b0', emissiveIntensity: 1.2, clearcoat: 1 });
  const ringM = surface('metal', { color: '#c9a24a', metalness: 1, roughness: 0.3 });
  for (const [r, yy, n] of [[2.4, -1.2, 28], [1.7, -2.0, 20], [1.0, -2.7, 12], [0.4, -3.2, 6]]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.05, 6, 48), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = yy; g.add(ring);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.11), crystal); drop.scale.y = 2.2; drop.position.set(Math.cos(a) * r, yy - 0.3, Math.sin(a) * r); g.add(drop);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), glow('#ffe0a0', 8)); bulb.position.set(Math.cos(a) * r, yy + 0.08, Math.sin(a) * r); g.add(bulb);
    }
  }
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 6), ringM); rod.position.y = -0.6; g.add(rod);
  const l = new THREE.PointLight('#ffe0b0', 14, 22, 1.4); l.position.y = -2.4; g.add(l);
  B.scene.add(g);
  g.userData.update = (t) => { g.rotation.y = t * 0.12; };
  return g;
}
