// Scene 2: Lion University, laid out like Duke University's West Campus: the Chapel at the head
// of the quad, the residential quads of Duke stone to the west, Perkins Library, Allen,
// Social Sciences, Soc Psych and Old Chem to the east. Footprints follow the campus map
// (0.45 m per map pixel). The tree is in a dorm room on the second floor of the Craven wing.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow, makeSantaHat } from '../models.js';
import { bench, wreath, bed, table, shelf, sofa, rug, ceilingLight, presentPile, furnish, M } from './common.js';
import { surface } from '../materials.js';

// ---------------------------------------------------------------- map -> world
const S = 0.45;
const mx = (px) => (px - 640) * S, mz = (py) => (py - 300) * S;
const R = (x0, y0, x1, y1) => [mx(x0), mz(y0), mx(x1), mz(y1)];

// Duke stone: rough ashlar in grey, rust, ochre and slate blue, with limestone trim
const dukeStone = () => surface('ashlar', { color: '#f2dcc2', scale: 2.2, variation: 0.6, snow: 0.6, sparkle: 0.6, emissive: '#3a3228', emissiveIntensity: 0.45 });
const trimM = () => surface('ashlar', { color: '#f4efe4', scale: 2, variation: 0.08, snow: 0.7, sparkle: 0.6, emissive: '#3a3830', emissiveIntensity: 0.4 });
const slateM = () => surface('slate', { color: '#7a7f88', snow: 0.55, sparkle: 0.5, physical: { clearcoat: 0.4, clearcoatRoughness: 0.25 } });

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

// ---------------------------------------------------------------- a Duke gothic range
// rect in world coords; eave height; windows per storey; steep slate roof; optional battlements.
function range(B, [x0, z0, x1, z1], o = {}) {
  const eave = o.eave ?? 11, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (o.solid !== false) B.box(cx, 0, cz, w, eave, d, dukeStone(), { surf: 'stone' });
  B.box(cx, 0, cz, w + 0.3, 0.7, d + 0.3, trimM(), { collide: false, occlude: false }); // plinth
  B.box(cx, eave - 0.35, cz, w + 0.35, 0.35, d + 0.35, trimM(), { collide: false });
  const alongX = w >= d, span = alongX ? d : w, len = alongX ? w : d;
  if (o.crenel) {
    // battlemented parapet and a low roof behind it
    const m = trimM();
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(L / 1.2));
      for (let i = 0; i < n; i += 2) {
        const t = (i + 0.5) / n;
        B.box(ax + (bx - ax) * t, eave, az + (bz - az) * t, ax === bx ? 0.5 : L / n, 0.8, ax === bx ? L / n : 0.5, m, { collide: false });
      }
    }
    B.box(cx, eave, cz, w - 0.8, 0.5, d - 0.8, slateM(), { collide: false });
  } else {
    const pitch = o.pitch ?? 0.75;
    const sh = new THREE.Shape();
    sh.moveTo(-span / 2 - 0.35, 0); sh.lineTo(0, span * pitch); sh.lineTo(span / 2 + 0.35, 0); sh.lineTo(-span / 2 - 0.35, 0);
    const rg = new THREE.ExtrudeGeometry(sh, { depth: len + 0.3, bevelEnabled: false });
    rg.translate(0, 0, -(len + 0.3) / 2);
    const roof = new THREE.Mesh(rg, slateM());
    roof.position.set(cx, eave, cz);
    if (alongX) roof.rotation.y = Math.PI / 2;
    roof.castShadow = true; roof.receiveShadow = true;
    B.scene.add(roof);
    // stone gable copings and chimneys
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.6, 4), trimM());
      if (alongX) p.position.set(cx + s * (len / 2), eave + span * pitch + 0.6, cz); else p.position.set(cx, eave + span * pitch + 0.6, cz + s * (len / 2));
      B.scene.add(p);
    }
    for (let k = 1; k < len / 18; k++) {
      const t = -len / 2 + k * 18;
      const ch = new THREE.Mesh(new THREE.BoxGeometry(1.1, span * pitch + 1.8, 0.8), dukeStone());
      if (alongX) ch.position.set(cx + t, eave + (span * pitch + 1.8) / 2, cz + span * 0.18); else ch.position.set(cx + span * 0.18, eave + (span * pitch + 1.8) / 2, cz + t);
      B.scene.add(ch);
    }
  }
  if (o.windows === false) return;
  // windows on all four faces, each storey; buttresses between bays
  const storeys = o.storeys ?? Math.max(1, Math.floor((eave - 1) / 3.4));
  const lancet = o.lancet;
  const winG = lancet ? lancetGeo(1.1, 2.6) : new THREE.PlaneGeometry(1.4, 1.9);
  const lit = leadedGlass(o.glow || '#ffcf70'), dark = leadedGlass('#2a3444', false, false);
  const faces = [[x0, z1, x1, z1, 0], [x1, z0, x0, z0, Math.PI], [x1, z1, x1, z0, Math.PI / 2], [x0, z0, x0, z1, -Math.PI / 2]];
  const skip = o.skip || (() => false);
  for (const [ax, az, bx, bz, rot] of faces) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 3.4);
    if (n < 1) continue;
    const nx = Math.sin(rot), nz = Math.cos(rot);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const px = ax + (bx - ax) * t + nx * 0.03, pz = az + (bz - az) * t + nz * 0.03;
      if (skip(px, pz)) continue;
      for (let f = 0; f < storeys; f++) {
        const y = 1.4 + f * 3.4 + (lancet ? 0 : 0.95);
        const win = new THREE.Mesh(winG, Math.random() < (o.litFrac ?? 0.45) ? lit : dark);
        win.position.set(px, y, pz); win.rotation.y = rot;
        B.scene.add(win);
        // limestone surround (hood mould) above each window
        const hood = new THREE.Mesh(new THREE.BoxGeometry(lancet ? 1.4 : 1.7, 0.14, 0.18), trimM());
        hood.position.set(px, y + (lancet ? 2.7 : 1.05), pz); hood.rotation.y = rot; B.scene.add(hood);
      }
      if (o.buttress && i > 0) {
        const t2 = i / n;
        const bt = new THREE.Mesh(new THREE.BoxGeometry(0.5, eave * 0.85, 0.7), dukeStone());
        bt.position.set(ax + (bx - ax) * t2 + nx * 0.3, eave * 0.425, az + (bz - az) * t2 + nz * 0.3); bt.rotation.y = rot; B.scene.add(bt);
      }
    }
  }
}

// square gothic tower with corner pinnacles
function tower(B, x, z, s, h, o = {}) {
  B.box(x, 0, z, s, h, s, dukeStone(), { surf: 'stone' });
  B.box(x, h - 0.4, z, s + 0.5, 0.4, s + 0.5, trimM(), { collide: false });
  const m = trimM();
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    B.box(x + sx * (s / 2 - 0.4), h, z + sz * (s / 2 - 0.4), 0.9, o.pin ?? 3, 0.9, m, { collide: false });
    const p = new THREE.Mesh(new THREE.ConeGeometry(0.55, o.pinTop ?? 3.2, 8), m);
    p.position.set(x + sx * (s / 2 - 0.4), h + (o.pin ?? 3) + (o.pinTop ?? 3.2) / 2, z + sz * (s / 2 - 0.4)); B.scene.add(p);
  }
  // belfry openings
  const bel = lancetGeo(s * 0.18, s * 0.6);
  const lit = leadedGlass(o.glow || '#ffcf70');
  for (let k = 0; k < 4; k++) {
    const rot = k * Math.PI / 2, nx = Math.sin(rot), nz = Math.cos(rot);
    for (const off of [-s * 0.22, s * 0.22]) {
      const w = new THREE.Mesh(bel, lit);
      w.position.set(x + nx * (s / 2 + 0.03) + nz * off, h - s * 0.85, z + nz * (s / 2 + 0.03) - nx * off); w.rotation.y = rot; B.scene.add(w);
    }
  }
}

// a bare winter oak: trunk + recursive branches (merged into one draw call by the level)
const barkM = () => surface('bark', { color: '#5a4a40', scale: 1, snow: 0.4 });
function oak(B, x, z, h = 10, seed = 1) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const m = barkM();
  const branch = (p, dir, len, r, depth) => {
    const end = p.clone().addScaledVector(dir, len);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r, len, 5), m);
    c.position.copy(p).add(end).multiplyScalar(0.5);
    c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    c.castShadow = true; B.scene.add(c);
    if (depth === 0) return;
    const n = depth > 2 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, tilt = 0.45 + rnd() * 0.5;
      const nd = dir.clone().multiplyScalar(0.55).add(new THREE.Vector3(Math.cos(a) * tilt, 0.35 + rnd() * 0.3, Math.sin(a) * tilt)).normalize();
      branch(end, nd, len * (0.62 + rnd() * 0.15), r * 0.6, depth - 1);
    }
  };
  branch(new THREE.Vector3(x, 0, z), new THREE.Vector3(0, 1, 0), h * 0.38, h * 0.045, 4);
  B.cyl(x, z, Math.max(0.3, h * 0.045), 0, 4, true, 'wood');
}
// evergreen southern magnolia
function magnolia(B, x, z, h = 7) {
  B.fir(x, z, h, 0, { width: 1.5, tint: '#4a7a4a', density: 1.2 });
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
const DORM = { x0: -180, x1: -150, z0: 27, z1: 40.5 }; // the interior section of the Craven wing
const CORR = [32.6, 35.0]; // corridor z range
const F2 = 3.4;            // second-floor level
const STAIR = { x0: -167.5, x1: -160.4, z0: 35.0, z1: 37.6 };

export default {
  id: 'uni',
  title: 'Lion University',
  objective: 'Find the Christmas tree in a second-floor dorm room in the Craven quad and leave a present.',
  briefing: `<p>Snow is settling on the Duke stone of <b>Lion University</b>'s West Campus. The Chapel tower glows over the quad.</p>
    <p>The tree is in a <b>dorm room on the second floor of the Craven quad</b>, at the far west end of the residential quad.
    Find the gothic doorway marked <b>BB</b>, go up the stairs and check the rooms.</p>`,
  success: 'Some Lion University students are going to come back from finals to a present under their dorm tree!',
  spawn: [22, 4, -Math.PI / 2],
  // jump points for Explore (test) mode
  explore: [
    { name: 'Bus loop (start)', at: [22, 4] },
    { name: 'BB doorway, Craven quad', at: [-173, 24.5], y: 0 },
    { name: 'Craven vestibule', at: [-173, 29.5], y: 0 },
    { name: 'Dorm corridor · 2nd floor', at: [-170, 33.8], y: 3.4 },
  ],
  bounds: [-252, -100, 230, 125],
  info: { kicker: 'Delivery 2 · Lion University, West Campus', facts: ['🕛 12:15 AM', '🌡️ −1 °C', '🌨️ Light snow', '⛪ Chapel tower, 64 m'] },
  establish: { from: [90, 70, 90], via: [50, 40, 60], to: [26, 4, 8], look: [16, 40, -45], lookTo: [-40, 6, 10], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 11, fog: ['#1c2233', 30, 300], fogDensity: 1 / 330, sky: '#04060d', weather: 'snow', ambient: 0.45, moon: 1.0,
      hemi: ['#5d6f99', '#2a2a22'], env: 1.3, exposure: 1.35,
      skyOpts: { glow: '#d08850', glowAmt: 0.2, milky: 0.4, stars: 0.6 },
      ambience: ['wind'], ground: 'snow', floorSurface: 'tile',
    };

    // ground: snowy lawns, ploughed stone walks
    B.ground(900, 900, surface('lawn', { snow: 0.95, sparkle: 1 }));
    const walkM = surface('pavers', { color: '#b8a890', scale: 3, snow: 0.35, sparkle: 0.6 });
    const walk = (x0, z0, x1, z1) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), walkM);
      m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.02, (z0 + z1) / 2); m.receiveShadow = true; B.scene.add(m);
      B.zone(x0, z0, x1, z1, 'stone', -0.5, 0.6);
    };
    // the main axis: chapel steps -> Duke statue -> bus loop -> Abele quad
    walk(13, -33, 25, 120);
    walk(-178, 6, 13, 10.5);        // residential quad cross walk, out to the chapel axis
    walk(-140, -10, -136, 27);       // north-south walks across the residential quad
    walk(-100, -10, -96, 27);
    walk(-176, 22.5, -171, 27);      // to the BB door
    walk(25, -26, 42, -22);          // to the front of Perkins
    walk(25, 16, 225, 20);           // to Allen / Social Sciences / Soc Psych
    // bus loop
    const loop = new THREE.Mesh(new THREE.RingGeometry(9, 14, 48), surface('asphalt', { snow: 0.3 }));
    loop.rotation.x = -Math.PI / 2; loop.position.set(mx(685), 0.025, mz(350)); B.scene.add(loop);
    B.zone(mx(685) - 14, mz(350) - 14, mx(685) + 14, mz(350) + 14, 'stone', -0.5, 0.6);

    // ---------------------------------------------- residential quads (orange on the map)
    const RES = [
      R(85, 248, 480, 278), R(285, 183, 312, 248), R(285, 183, 415, 210), R(388, 183, 415, 248),
      R(85, 278, 110, 362), R(205, 230, 240, 362),
      R(85, 362, 240, 390), R(307, 362, 630, 390),
      R(90, 450, 272, 482), R(295, 390, 322, 482), R(395, 390, 422, 482), R(322, 455, 395, 482),
      R(420, 440, 490, 470), R(490, 440, 630, 470), R(490, 470, 520, 545), R(585, 470, 630, 545), R(520, 518, 585, 548),
      R(600, 390, 630, 440), R(485, 390, 520, 440),
    ];
    for (const r of RES) range(B, r, { eave: 11, litFrac: 0.4 });
    // the Craven wing's interior section: exterior shell built separately below
    range(B, [DORM.x0, DORM.z0, DORM.x1, DORM.z1], { eave: 11, solid: false, litFrac: 0.55, skip: (x, z) => Math.abs(x + 173) < 2.2 && z < 28 });
    // entrance towers on the quads
    tower(B, mx(240) - 3, mz(248) + 3, 7, 19);
    tower(B, mx(465) + 4, mz(362) + 4, 7, 18);
    tower(B, mx(110) - 3, mz(362), 6, 17);

    // ---------------------------------------------- the Chapel quad
    // Brodhead Center, Page Auditorium, the Bryan Center (stone base, flat roofs), Penn Pavilion
    range(B, R(480, 240, 625, 288), { eave: 9, crenel: true, litFrac: 0.6 });
    range(B, R(530, 160, 630, 215), { eave: 13, lancet: true, buttress: true, storeys: 2 });
    range(B, R(455, 85, 520, 195), { eave: 8, crenel: true, litFrac: 0.3 });
    range(B, R(305, 140, 430, 165), { eave: 5, crenel: true, litFrac: 0.7, glow: '#fff0d0' });
    // Duke Chapel: nave, transepts, choir and the great tower at the south end
    const CX = mx(675);
    range(B, [CX - 6.5, mz(125), CX + 6.5, mz(205)], { eave: 18, lancet: true, buttress: true, storeys: 2, glow: '#ffb050', litFrac: 1, pitch: 0.55 });
    range(B, [CX - 11.5, mz(150), CX + 11.5, mz(168)], { eave: 17, lancet: true, buttress: true, storeys: 2, glow: '#ffb050', litFrac: 1, pitch: 0.55 });
    const stainedL = leadedGlass('#7e57c2', true);
    for (let i = 0; i < 6; i++) for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(lancetGeo(2.2, 7.5), stainedL); w.position.set(CX + sx * 6.56, 7, mz(172) + i * 3.6); w.rotation.y = sx * Math.PI / 2; B.scene.add(w);
    }
    tower(B, CX, mz(205) + 4.6, 10, 50, { pin: 5, pinTop: 6, glow: '#ffd890' });
    // the portal: limestone arch, oak doors, carved figures (niches)
    const portal = new THREE.Shape(); portal.moveTo(-3.6, 0); portal.lineTo(3.6, 0); portal.lineTo(3.6, 9); portal.lineTo(-3.6, 9); portal.lineTo(-3.6, 0);
    portal.holes.push(lancetShape(3.6, 7.2));
    const pg = new THREE.ExtrudeGeometry(portal, { depth: 0.8, bevelEnabled: false });
    const pm = new THREE.Mesh(pg, trimM()); pm.position.set(CX, 0, mz(205) + 9.6); B.scene.add(pm);
    const doors = new THREE.Mesh(lancetGeo(3.6, 7.2), M.darkWood()); doors.position.set(CX, 0, mz(205) + 9.65); B.scene.add(doors);
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) {
      const st = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.1, 4, 8), trimM()); st.position.set(CX + sx * (2.5 + k * 0.01), 1.3 + k * 2.4, mz(205) + 10.5); B.scene.add(st);
    }
    wreath(B, CX, 8.2, mz(205) + 10.45);
    B.lights(new THREE.Vector3(CX - 3.4, 9.3, mz(205) + 10.5), new THREE.Vector3(CX + 3.4, 9.3, mz(205) + 10.5), 16, 0.4);
    // chapel steps / plaza and the James B. Duke statue
    B.box(CX, 0, mz(205) + 12, 12, 0.25, 4, trimM(), { occlude: false, surf: 'stone' });
    const sx0 = mx(685), sz0 = mz(272);
    B.box(sx0, 0, sz0, 2.6, 1.6, 2.6, trimM(), { surf: 'stone' });
    const bronze = surface('metal', { object: true, color: '#4a5a4a', metalness: 0.8, roughness: 0.7, scale: 0.6 });
    const fig = new THREE.Group();
    const coat = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.62, 1.9, 12), bronze); coat.position.y = 0.95; fig.add(coat);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), bronze); head.position.y = 2.15; fig.add(head);
    const cane = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 6), bronze); cane.position.set(0.5, 0.6, 0.2); cane.rotation.z = 0.15; fig.add(cane);
    const hat = makeSantaHat(0.3); hat.position.y = 2.38; fig.add(hat);
    fig.position.set(sx0, 1.6, sz0); fig.rotation.y = Math.PI; B.scene.add(fig);

    // ---------------------------------------------- east: Perkins & Bostock, von der Heyden, Old Chem, Allen, Social Sciences, Soc Psych
    range(B, R(735, 190, 880, 300), { eave: 14, lancet: true, buttress: true, litFrac: 0.55 });
    range(B, R(800, 140, 1000, 190), { eave: 13, litFrac: 0.5 });
    range(B, R(880, 190, 1000, 255), { eave: 12, crenel: true, litFrac: 0.4 });
    tower(B, mx(760), mz(200), 8, 24);
    range(B, R(1015, 140, 1080, 195), { eave: 12, crenel: true, litFrac: 0.6 });
    range(B, R(860, 255, 950, 290), { eave: 6, crenel: true, litFrac: 0.85, glow: '#fff1d8' });
    range(B, R(1015, 205, 1135, 300), { eave: 14, buttress: true, litFrac: 0.35 });
    range(B, R(735, 355, 830, 410), { eave: 13, buttress: true, litFrac: 0.35 });
    range(B, R(745, 410, 790, 470), { eave: 13, litFrac: 0.3 });
    tower(B, mx(760), mz(360), 7, 21);
    range(B, R(860, 360, 1020, 405), { eave: 14, buttress: true, litFrac: 0.3 });
    range(B, R(1035, 360, 1140, 410), { eave: 15, buttress: true, litFrac: 0.3 });
    tower(B, mx(1040), mz(365), 6.5, 22);

    // ---------------------------------------------- the Craven wing interior (house BB)
    buildDorm(B);

    // ---------------------------------------------- trees, lamps, benches
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    // residential quad oaks and magnolias
    for (const [x, z] of [[-165, -2], [-150, 18], [-125, -3], [-112, 18], [-85, -1], [-80, 19], [-160, 14], [-120, 14]]) oak(B, x, z, 11 + rnd() * 5, Math.floor(rnd() * 1e6) + 1);
    for (const [x, z] of [[-172, 0], [-128, 22], [-90, 12], [-145, -5]]) magnolia(B, x, z, 6 + rnd() * 2);
    // Abele quad: double row of oaks along the lawn
    for (let z = 32; z < 118; z += 12) { oak(B, 8, z, 13 + rnd() * 4, z * 7); oak(B, 30, z + 6, 13 + rnd() * 4, z * 13); }
    for (const [x, z] of [[35, -32], [5, -30], [40, 5], [0, 0], [32, -8], [120, 10], [175, 15]]) oak(B, x, z, 12 + rnd() * 4, x * 31 + z);
    // the forest that surrounds the campus
    for (let i = 0; i < 90; i++) {
      const side = i % 4;
      const x = side === 0 ? -262 - rnd() * 40 : side === 1 ? 238 + rnd() * 40 : -260 + rnd() * 520;
      const z = side === 2 ? -110 - rnd() * 40 : side === 3 ? 132 + rnd() * 40 : -100 + rnd() * 230;
      if (rnd() < 0.5) B.fir(x, z, 12 + rnd() * 8); else oak(B, x, z, 13 + rnd() * 6, i * 97 + 5);
    }
    for (const [x, z] of [[-170, 8], [-150, 8], [-130, 8], [-110, 8], [-90, 8], [-70, 8], [-50, 8], [-30, 8], [-10, 8], [11, -20], [11, 0], [5, 30], [11, 60], [11, 90], [27, -20], [27, 40], [27, 70], [-177.5, 23.5], [-138, -8], [-138, 24], [-98, -8], [-98, 24], [60, 14], [110, 14], [160, 14], [200, 14], [40, -24]]) {
      B.lamp(x, z, 3.8, '#ffe0a0', null, 8);
    }
    for (const [x, z, r] of [[-120, 4.5, 0], [-150, 12, Math.PI], [9, 12, Math.PI / 2], [29, 50, -Math.PI / 2], [-60, 12, Math.PI]]) bench(B, x, z, r);
    for (const [x, z] of [[-176, 25.5], [-169.5, 25.5], [-60, -3], [-30, -3], [36, -30], [5, -36]]) B.bush(x, z, 1.0);
    B.snowman(-118, 12);
    B.snowman(20, 48);

    // invisible campus limits
    B.block(-262, 0, -110, -252, 30, 135);
    B.block(230, 0, -110, 240, 30, 135);
    B.block(-262, 0, -110, 240, 30, -100);
    B.block(-262, 0, 125, 240, 30, 135);

    // ---------------------------------------------- the tree: one of the second-floor rooms
    for (const s of B._dormSpots) B.tree(s[0], s[1], 0, F2);

    // ---------------------------------------------- campus security bears (if switched back on)
    B.patrol([[-160, 8, 1], [-80, 8, 1]]);
    B.patrol([[19, -30, 1], [19, 40, 1]]);
    B.patrol([[-176, 34, 1], [-152, 34, 1]]);
    return B;
  },
  indoor(x, z, y) { return x > DORM.x0 && x < DORM.x1 && z > DORM.z0 && z < DORM.z1 && y < 8 ? 1 : 0; },
  groundSurface() { return 'snow'; },
};

// ================================================================ house BB, Craven quad
function buildDorm(B) {
  const { x0, x1, z0, z1 } = DORM;
  const stone = dukeStone();
  const T = 0.5, H = 11;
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
  const doorM = surface('planks', { color: '#c08040', scale: 0.8, physical: { clearcoat: 0.8, clearcoatRoughness: 0.2 } });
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
  const yBrick = surface('ashlar', { color: '#f4dc8e', scale: 4.5, variation: 0.12 });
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
