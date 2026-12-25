// The intro: Brown Bear briefs Mini Fergs from a Christmas broadcasting booth, and Gogo interrupts from
// his lair. The script is in introLines.js. The main loop runs it like any other mode of the game.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { makeSantaHat, makeBearGuard, makeChristmasTree, makePresent, mat, glow } from './models.js';
import { loadPlush, makePlush, animatePlush } from './plush.js';
import { SCRIPT, SPEAKERS } from './introLines.js';
import { surface, sparkTexture } from './materials.js';
import { fbm } from './noise.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mergeStatic } from './merge.js';
import { Pipeline } from './render.js';
import { coinLook, potionLook, makeJollyBlaster } from './jolly.js';
import { input } from './input.js';
import { ui } from './ui.js';
import { audio } from './audio.js';

const PLACES = { city: ['Mew Mew Tower', 'Mew Mew City'], uni: ['Duke University', 'Chapel and quads'], volcano: ['Big Lion’s Volcano', 'Observatory'], mountain: ['Pika’s Castle', 'Frostpaw Peaks'] };
const pictures = {};
let loading = null;
// Models and snapshots; started while the title is showing
export function loadIntro() {
  return (loading ??= Promise.all([loadPlush(['brownbear', 'gogo']), ...Object.keys(PLACES).map((id) => new Promise((ok, no) => {
    const i = pictures[id] = new Image();
    i.onload = ok; i.onerror = () => no(new Error(`snapshot ${id}`));
    i.src = `${import.meta.env.BASE_URL}snapshots/${id}.jpg`;
  }))]));
}

// Camera moves: position and target, from the first pair to the second over `secs`. `cut` jumps there.
const SHOTS = {
  wide: { set: 'booth', from: [[0.5, 2.2, 5.4], [0.15, 1.65, 0]], to: [[0.1, 1.95, 4], [0.1, 1.68, 0]], secs: 6, cut: true },
  screenside: { set: 'booth', from: [[-0.5, 1.95, 3.5], [0.85, 1.75, -0.6]], to: [[-0.2, 1.95, 3.1], [1, 1.8, -1]], secs: 5 },
  screen: { set: 'booth', from: [[1.95, 2.06, -0.62], [1.95, 2.06, -2.9]], to: [[1.95, 2.06, -0.9], [1.95, 2.06, -2.9]], secs: 9 },
  tree: { set: 'booth', from: [[-2.35, 1.85, 0.75], [-2.7, 1.25, -1.9]], to: [[-2.2, 1.3, 0.75], [-2.55, 0.38, -1.4]], secs: 5.5, cut: true },
  desk: { set: 'booth', from: [[-0.45, 1.95, 3], [-0.18, 1.72, 0]], to: [[-0.35, 1.9, 2.7], [-0.18, 1.72, 0]], secs: 9, cut: true },
  close: { set: 'booth', from: [[0.3, 2, 2.3], [0, 1.88, 0]], to: [[0.2, 2, 1.95], [0, 1.88, 0]], secs: 4, cut: true },
  finale: { set: 'booth', from: [[0, 1.95, 3], [0, 1.7, 0]], to: [[0, 2.15, 4.9], [0, 1.72, 0]], secs: 5, cut: true },
  gogo: { set: 'lair', from: [[1.4, 1.1, 5.2], [0, 2.1, -2]], to: [[0.7, 1.2, 3.4], [0, 2.1, -2]], secs: 5, cut: true },
  gogoclose: { set: 'lair', from: [[-1.5, 1.6, 1.9], [0, 2.3, -2]], to: [[-1.2, 1.7, 1.5], [0, 2.3, -2]], secs: 4, cut: true },
  army: { set: 'lair', from: [[2.4, 1.2, 3.6], [-0.6, 1.2, 8]], to: [[-0.8, 2.9, 1.9], [0, 0.9, 8.6]], secs: 6, cut: true },
};

const V = (a) => new THREE.Vector3(...a);
const smooth = (x) => { x = THREE.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const seeded = (seed) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
export function box(w, h, d, m, x = 0, y = 0, z = 0) { return put(new THREE.BoxGeometry(w, h, d), m, x, y, z); }
export function put(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  return o;
}
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// a picture that lights itself: screens, signs, the view outside
const screenMat = (map, k = 1, extra = {}) => new THREE.MeshBasicMaterial({ map, color: new THREE.Color(k, k, k), fog: false, ...extra });

// A sagging evergreen rope with coloured bulbs, through the given points
export function garland(points, { sag = 0.16, bulbs = ['#ff3b30', '#ffc83a', '#3fd06a', '#4aa8ff'], leaf = '#1f5a2c', thick = 0.075 } = {}) {
  const g = new THREE.Group(), rnd = seeded(points.length * 77 + 5), at = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const a = V(points[i]), b = V(points[i + 1]), n = Math.ceil(a.distanceTo(b) / 0.05);
    for (let k = 0; k < n; k++) { const u = k / n; at.push(a.clone().lerp(b, u).setY(a.y + (b.y - a.y) * u - Math.sin(u * Math.PI) * sag)); }
  }
  const per = 11, d = new THREE.Object3D();
  const needles = new THREE.InstancedMesh(new THREE.ConeGeometry(0.011, thick * 1.7, 4).translate(0, thick * 0.6, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85 }), at.length * per);
  const col = new THREE.Color();
  at.forEach((p, i) => { for (let k = 0; k < per; k++) {
    d.position.copy(p); d.rotation.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3); d.scale.setScalar(0.7 + rnd() * 0.6); d.updateMatrix();
    needles.setMatrixAt(i * per + k, d.matrix); needles.setColorAt(i * per + k, col.set(leaf).multiplyScalar(0.6 + rnd() * 0.9));
  } });
  needles.castShadow = needles.receiveShadow = true;
  const lit = at.filter((_, i) => i % 4 === 2);
  const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.024, 10, 8), new THREE.MeshBasicMaterial({ color: '#ffffff' }), lit.length);
  const colours = lit.map((_, i) => new THREE.Color(bulbs[i % bulbs.length]).multiplyScalar(2.6));
  lit.forEach((p, i) => { lamps.setMatrixAt(i, d.matrix.makeTranslation(p.x + (rnd() - 0.5) * thick, p.y + (rnd() - 0.5) * thick, p.z + thick * 0.75)); lamps.setColorAt(i, colours[i]); });
  g.add(needles, lamps);
  // the bulbs twinkle in turn
  g.userData.update = (t) => { colours.forEach((c, i) => lamps.setColorAt(i, col.copy(c).multiplyScalar(0.35 + 0.65 * smooth(0.5 + Math.sin(t * 2.6 + i * 1.7))))); lamps.instanceColor.needsUpdate = true; };
  return g;
}

export function candyCane(h, a = '#d81f2a', b = '#fff6e8') {
  const g = new THREE.Group(), r = h * 0.14, straight = h - r;
  const curve = new THREE.CatmullRomCurve3([...Array.from({ length: 6 }, (_, i) => V([0, straight * i / 5, 0])), ...Array.from({ length: 8 }, (_, i) => { const q = (i + 1) / 8 * Math.PI * 1.1; return V([r - Math.cos(q) * r, straight + Math.sin(q) * r, 0]); })]);
  const geo = new THREE.TubeGeometry(curve, 90, h * 0.035, 14), uv = geo.attributes.uv, col = [];
  const ca = new THREE.Color(a), cb = new THREE.Color(b);
  for (let i = 0; i < uv.count; i++) col.push(...((uv.getX(i) * 9 + uv.getY(i)) % 1 < 0.5 ? ca : cb).toArray());
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.add(put(geo, caneMat));
  return g;
}
const caneMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.25, clearcoat: 0.8 });

function stocking(m, trim) {
  const g = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(-0.09, 0); s.lineTo(0.09, 0); s.lineTo(0.09, -0.26); s.quadraticCurveTo(0.12, -0.31, 0.22, -0.33); s.quadraticCurveTo(0.29, -0.4, 0.2, -0.45); s.lineTo(-0.03, -0.45); s.quadraticCurveTo(-0.11, -0.42, -0.09, -0.3); s.closePath();
  g.add(put(new THREE.ExtrudeGeometry(s, { depth: 0.05, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 3 }), m));
  g.add(box(0.25, 0.09, 0.12, trim, 0, 0, 0.025));
  return g;
}

export function snowfall(count, size, [w, h, d], speed) {
  const p = new Float32Array(count * 3), rnd = seeded(91);
  for (let i = 0; i < count; i++) p.set([(rnd() - 0.5) * w, rnd() * h, (rnd() - 0.5) * d], i * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const o = new THREE.Points(g, new THREE.PointsMaterial({ map: sparkTexture(), color: '#dfe9ff', size, transparent: true, opacity: 0.85, depthWrite: false }));
  o.frustumCulled = false;
  o.userData.update = (t, dt) => {
    for (let i = 0; i < count; i++) { p[i * 3 + 1] -= dt * speed * (0.7 + (i % 7) * 0.1); p[i * 3] += Math.sin(t + i) * dt * 0.1; if (p[i * 3 + 1] < 0) p[i * 3 + 1] += h; }
    g.attributes.position.needsUpdate = true;
  };
  return o;
}

// Paper falling over a floor of w x d metres, once, or for ever if `again`
export function confetti(count, w, d, again = false) {
  const paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.035, 0.055), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, emissive: '#ffffff', emissiveIntensity: 0.05 }), count);
  const rnd = seeded(3), o = new THREE.Object3D(), bits = Array.from({ length: count }, () => ({ x: (rnd() - 0.5) * w, z: (rnd() - 0.5) * d, y: 3.4 + rnd() * 2.6, v: 0.8 + rnd() * 0.5, a: rnd() * 6 }));
  bits.forEach((_, i) => paper.setColorAt(i, new THREE.Color(['#d81f2a', '#1f8a42', '#ffc83a', '#ffffff'][i % 4])));
  paper.frustumCulled = false;
  paper.userData.update = (t, dt) => {
    bits.forEach((b, i) => {
      b.y -= dt * b.v; b.a += dt * 5;
      if (again && b.y < 0) b.y += 6;
      o.position.set(b.x + Math.sin(b.a * 0.5) * 0.1, b.y, b.z); o.rotation.set(b.a, b.a * 0.7, 0); o.updateMatrix(); paper.setMatrixAt(i, o.matrix);
    });
    paper.instanceMatrix.needsUpdate = true;
  };
  return paper;
}

export function spot(scene, colour, power, at, target, { angle = 0.6, shadow = false, distance = 0 } = {}) {
  const l = new THREE.SpotLight(colour, power, distance, angle, 0.7, 1.6);
  l.position.set(...at); l.target.position.set(...target);
  if (shadow) { l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; l.shadow.radius = 4; l.shadow.camera.near = 0.5; }
  scene.add(l, l.target);
  return l;
}
export function lamp(scene, colour, power, at, distance = 8) { const l = new THREE.PointLight(colour, power, distance, 1.8); l.position.set(...at); scene.add(l); return l; }

// ---------------------------------------------------------------- the TV cards
function cover(g, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k;
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, x, y, w, h);
}
const FONT = '"Trebuchet MS", "Segoe UI", sans-serif';
function cards() {
  const out = {}, ids = Object.keys(PLACES);
  const make = (draw) => canvasTexture(1280, 720, draw);
  ids.forEach((id, i) => { out[id] = make((g) => {
    cover(g, pictures[id], 0, 0, 1280, 720);
    g.fillStyle = 'rgba(8,14,34,0.82)'; g.fillRect(0, 560, 1280, 160);
    g.fillStyle = '#d81f2a'; g.fillRect(0, 552, 1280, 8);
    g.beginPath(); g.arc(104, 638, 50, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 60px ${FONT}`; g.fillText(i + 1, 104, 642);
    g.textAlign = 'left'; g.font = `bold 64px ${FONT}`; g.fillText(PLACES[id][0], 184, 618);
    g.fillStyle = '#ffd76a'; g.font = `34px ${FONT}`; g.fillText(PLACES[id][1], 186, 678);
  }); });
  out.all = make((g) => {
    g.fillStyle = '#0b1330'; g.fillRect(0, 0, 1280, 720);
    ids.forEach((id, i) => {
      const x = 16 + (i % 2) * 632, y = 12 + (i >> 1) * 354;
      cover(g, pictures[id], x, y, 616, 342);
      g.fillStyle = 'rgba(8,14,34,0.8)'; g.fillRect(x, y + 286, 616, 56);
      g.fillStyle = '#fff'; g.font = `bold 34px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(`${i + 1}  ${PLACES[id][0]}`, x + 20, y + 316);
    });
  });
  out.logo = make((g) => {
    const bg = g.createRadialGradient(640, 330, 60, 640, 360, 760);
    bg.addColorStop(0, '#c4242d'); bg.addColorStop(1, '#4c0a12'); g.fillStyle = bg; g.fillRect(0, 0, 1280, 720);
    const rnd = seeded(12);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 4;
    for (let i = 0; i < 34; i++) { const x = rnd() * 1280, y = rnd() * 720, r = 10 + rnd() * 26; for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * r, y - Math.sin(a) * r); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); } }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd76a'; g.font = `bold 118px ${FONT}`; g.fillText('SPECIAL MISSION', 640, 320);
    g.fillStyle = '#fff'; g.font = `bold 52px ${FONT}`; g.fillText('with Brown Bear', 640, 430);
  });
  return out;
}

// ---------------------------------------------------------------- the broadcasting booth
function buildBooth(renderer) {
  const scene = new THREE.Scene(), still = new THREE.Group(), live = [];
  scene.background = new THREE.Color('#0a0f22');
  scene.add(still);
  const add = (...o) => still.add(...o), moving = (o) => { scene.add(o); if (o.userData.update) live.push(o.userData.update); return o; };
  const wood = surface('oakgrain', { color: '#8a5a38', object: true, scale: 1.1 }), dark = mat('#17191f', { roughness: 0.5 }), steel = mat('#9aa0aa', { roughness: 0.3, metalness: 0.8 });
  const wall = surface('fabric', { color: '#7c2027', scale: 0.7 }), white = surface('snow', { object: true, scale: 0.3, color: '#f4f2ec' }), gold = mat('#e0b040', { roughness: 0.25, metalness: 0.8 });
  const Z = -3; // the back wall

  // room shell, with an opening for the window
  add(put(new THREE.PlaneGeometry(9, 10).rotateX(-Math.PI / 2), surface('oakfloor', {}), 0, 0, 1.5));
  add(box(9, 0.1, 10, mat('#2b2024'), 0, 3.55, 1.5), box(0.2, 3.6, 10, wall, -4.1, 1.8, 1.5), box(0.2, 3.6, 10, wall, 4.1, 1.8, 1.5));
  const win = { x: -0.55, y: 2, w: 2.1, h: 1.35 }, l = win.x - win.w / 2, r = win.x + win.w / 2;
  add(box(l + 4.1, 3.6, 0.2, wall, (l - 4.1) / 2, 1.8, Z - 0.1), box(4.1 - r, 3.6, 0.2, wall, (4.1 + r) / 2, 1.8, Z - 0.1));
  add(box(win.w, win.y - win.h / 2, 0.2, wall, win.x, (win.y - win.h / 2) / 2, Z - 0.1), box(win.w, 3.6 - win.y - win.h / 2, 0.2, wall, win.x, (3.6 + win.y + win.h / 2) / 2, Z - 0.1));
  add(box(8.2, 0.9, 0.06, wood, 0, 0.45, Z + 0.03), box(8.2, 0.07, 0.12, gold, 0, 0.93, Z + 0.05));
  // window frame, with snow on the sill
  for (const x of [l, win.x, r]) add(box(0.07, win.h + 0.1, 0.12, white, x, win.y, Z + 0.02));
  for (const y of [-1, 0, 1]) add(box(win.w + 0.1, 0.07, 0.12, white, win.x, win.y + y * win.h / 2, Z + 0.02));
  const drift = put(new THREE.SphereGeometry(1, 24, 10), white, win.x, win.y - win.h / 2 + 0.03, Z - 0.05); drift.scale.set(win.w / 2, 0.11, 0.1); add(drift);
  const view = put(new THREE.PlaneGeometry(9, 4.5), screenMat(canvasTexture(1024, 512, (g) => {
    const sky = g.createLinearGradient(0, 0, 0, 400); sky.addColorStop(0, '#060d2a'); sky.addColorStop(1, '#2c4478'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 512);
    const rnd = seeded(44); g.fillStyle = '#fff'; for (let i = 0; i < 170; i++) { g.globalAlpha = rnd(); g.fillRect(rnd() * 1024, rnd() * 260, 2, 2); } g.globalAlpha = 1;
    [['#3d5688', 300, 34], ['#7d95c4', 340, 22], ['#c6d5f0', 392, 15]].forEach(([c, y, a], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, 512); for (let x = 0; x <= 1024; x += 8) g.lineTo(x, y + Math.sin(x * 0.011 * (k + 1) + k * 2) * a + Math.sin(x * 0.031 + k) * a * 0.3); g.lineTo(1024, 512); g.fill(); });
    for (let i = 0; i < 46; i++) { const x = rnd() * 1024, y = 372 + rnd() * 90, s = 12 + (y - 370) * 0.35; g.fillStyle = '#16324a'; g.beginPath(); g.moveTo(x, y - s * 2); g.lineTo(x + s * 0.6, y); g.lineTo(x - s * 0.6, y); g.fill(); }
    for (const x of [380, 470, 560, 640]) { g.fillStyle = '#2b2333'; g.fillRect(x, 388, 40, 26); g.fillStyle = '#eef4ff'; g.beginPath(); g.moveTo(x - 6, 390); g.lineTo(x + 20, 368); g.lineTo(x + 46, 390); g.fill(); g.fillStyle = '#ffc860'; g.fillRect(x + 8, 396, 9, 10); g.fillRect(x + 24, 396, 9, 10); }
  })), win.x, 2.1, Z - 3.2);
  view.castShadow = view.receiveShadow = false; scene.add(view);
  const snow = moving(snowfall(420, 0.05, [6, 4, 2], 0.45)); snow.position.set(win.x, 0.3, Z - 1.5);

  // acoustic foam tiles either side of the screen
  const foam = mat('#3a1014', { roughness: 1 });
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) for (const side of [-1, 1]) for (let k = 0; k < 4; k++) add(box(0.05, 0.44, 0.07, foam, side * 3.96, 1.25 + j * 0.46, -2.6 + i * 0.5 + k * 0.11));
  // the screen
  const tv = cards();
  add(box(2.62, 1.5, 0.08, dark, 1.95, 2.06, Z + 0.06), box(2.66, 0.03, 0.1, gold, 1.95, 1.3, Z + 0.07));
  const screen = put(new THREE.PlaneGeometry(2.5, 1.406), screenMat(tv.logo, 1.15), 1.95, 2.06, Z + 0.105);
  screen.castShadow = screen.receiveShadow = false;
  scene.add(screen);
  // ON AIR
  add(box(0.98, 0.34, 0.1, dark, win.x, 3.12, Z + 0.06));
  const air = put(new THREE.PlaneGeometry(0.92, 0.28), screenMat(canvasTexture(512, 156, (g) => { g.fillStyle = '#3a0205'; g.fillRect(0, 0, 512, 156); g.fillStyle = '#ff4538'; g.font = `bold 112px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ON AIR', 256, 84); }), 2.2), win.x, 3.12, Z + 0.115);
  air.castShadow = false; scene.add(air);

  // desk
  add(box(3.5, 0.07, 1, wood, 0, 0.98, 0.62), box(3.3, 0.9, 0.06, surface('fabric', { object: true, scale: 0.1, color: '#1d5a33' }), 0, 0.5, 1.04));
  for (const x of [-1.6, 1.6]) add(box(0.08, 0.95, 0.9, wood, x, 0.48, 0.62));
  add(box(3.5, 0.03, 0.03, gold, 0, 1.0, 1.125));
  // stool
  add(put(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 32), surface('fabric', { object: true, scale: 0.1, color: '#8f1d24' }), 0, 0.5, -0.2), put(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 12), steel, 0, 0.25, -0.2));
  // mixing console
  const mixer = new THREE.Group(); mixer.position.set(1.08, 1.03, 0.62); mixer.rotation.set(0.14, -0.25, 0); add(mixer);
  mixer.add(box(0.78, 0.07, 0.48, dark));
  for (let i = 0; i < 8; i++) {
    const x = -0.32 + i * 0.09;
    mixer.add(box(0.012, 0.004, 0.2, mat('#050505'), x, 0.037, 0.1), box(0.036, 0.025, 0.022, i % 2 ? mat('#d8333a') : mat('#e8e4da'), x, 0.05, 0.04 + ((i * 5) % 7) * 0.02));
    for (let k = 0; k < 3; k++) mixer.add(put(new THREE.CylinderGeometry(0.014, 0.016, 0.025, 12), k % 2 ? gold : steel, x, 0.048, -0.19 + k * 0.05));
    mixer.add(box(0.02, 0.006, 0.02, glow(i < 5 ? '#4dff70' : '#ffb030', 3), x, 0.038, -0.03));
  }
  // microphone on a jointed arm, in a red shock mount
  const rod = (a, b, rad, m) => { const va = V(a), d = V(b).sub(va), o = put(new THREE.CylinderGeometry(rad, rad, d.length(), 12), m); o.position.copy(va).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return o; };
  add(put(new THREE.CylinderGeometry(0.06, 0.07, 0.06, 20), dark, -1.25, 1.04, 0.5), rod([-1.25, 1.05, 0.5], [-1.3, 1.45, 0.45], 0.014, steel), rod([-1.3, 1.45, 0.45], [-0.55, 1.3, 0.62], 0.014, steel));
  const mic = new THREE.Group(); mic.position.set(-0.48, 1.28, 0.6); mic.rotation.set(-0.5, 0.75, 0); add(mic);
  mic.add(put(new THREE.CapsuleGeometry(0.055, 0.1, 8, 20), steel, 0, 0.05, 0), put(new THREE.CylinderGeometry(0.057, 0.05, 0.1, 20), dark, 0, -0.05, 0));
  const ring = put(new THREE.TorusGeometry(0.095, 0.01, 10, 28), mat('#d81f2a', { roughness: 0.3 }), 0, 0, 0); ring.rotation.x = Math.PI / 2; mic.add(ring);
  // cocoa with marshmallows, and a script
  const mug = new THREE.Group(); mug.position.set(0.5, 1.015, 0.85); add(mug);
  mug.add(put(new THREE.CylinderGeometry(0.065, 0.055, 0.14, 24), mat('#c41e28', { roughness: 0.25 }), 0, 0.07, 0), put(new THREE.TorusGeometry(0.04, 0.011, 10, 20), mat('#c41e28', { roughness: 0.25 }), 0.075, 0.07, 0), put(new THREE.CylinderGeometry(0.058, 0.058, 0.01, 24), mat('#4a2412'), 0, 0.137, 0));
  for (const [x, z] of [[0, 0.02], [0.025, -0.02], [-0.025, -0.012]]) mug.add(box(0.026, 0.026, 0.026, white, x, 0.148, z));
  for (let i = 0; i < 3; i++) { const p = box(0.3, 0.004, 0.21, mat('#f3efe4'), -0.12 + i * 0.012, 1.018 + i * 0.004, 0.86); p.rotation.y = 0.12 * i - 0.1; add(p); }

  // Christmas: tree, presents, stockings, wreath, candy canes, garlands
  const tree = makeChristmasTree(2.5, false); tree.position.set(-2.75, 0, -1.9); scene.add(tree);
  [[-1.95, -1.55, 0.36, 0], [-3.3, -1.15, 0.42, 1], [-2.95, -0.85, 0.26, 4], [-3.62, -1.75, 0.5, 2], [2.75, -2.3, 0.5, 0], [3.3, -2.2, 0.62, 3], [3.05, -1.75, 0.34, 4], [3.55, -1.4, 0.44, 1]].forEach(([x, z, s, k], i) => { const p = makePresent(s, k); p.position.set(x, 0, z); p.rotation.y = i * 1.3; add(p); });
  for (const x of [-1.95, 1.95]) { const c = candyCane(1.45); c.position.set(x, 0, 1); c.rotation.y = x < 0 ? Math.PI : 0; add(c); }
  const red = surface('fabric', { object: true, scale: 0.08, color: '#c01c26' }), green = surface('fabric', { object: true, scale: 0.08, color: '#1f6a38' });
  for (let i = 0; i < 4; i++) { const s = stocking(i % 2 ? green : red, white); s.position.set(-1.35 + i * 0.52, 1.2, Z + 0.1); s.scale.setScalar(0.62); add(s); }
  moving(garland([[-4, 3.45, Z + 0.12], [-2.6, 3.4, Z + 0.12], [-1.2, 3.42, Z + 0.12]]));
  moving(garland([[0.1, 3.42, Z + 0.12], [1.4, 3.4, Z + 0.12], [2.7, 3.4, Z + 0.12], [4, 3.45, Z + 0.12]]));
  moving(garland([[0.6, 2.93, Z + 0.14], [1.95, 2.97, Z + 0.14], [3.3, 2.93, Z + 0.14]], { sag: 0.07 }));
  moving(garland([[-1.72, 1, 1.14], [-0.86, 1, 1.14], [0, 1, 1.14], [0.86, 1, 1.14], [1.72, 1, 1.14]]));
  const hoop = moving(garland(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0]; }), { sag: 0, bulbs: ['#ff3020'] })); hoop.position.set(-2.55, 2.45, Z + 0.1);

  // Brown Bear
  const bear = makePlush('brownbear', 1.5); bear.position.set(0, 0.56, -0.2); scene.add(bear);
  const hat = makeSantaHat(1.4); hat.position.set(0.02, 0.72, -0.02); hat.rotation.set(-0.12, 0, 0.06); bear.userData.head.add(hat);

  // what he talks about, popping up over the desk
  const props = {};
  const prop = (name, o, at, size) => { o.scale.setScalar(size); const g = new THREE.Group(); g.add(o); g.position.set(...at); g.visible = false; scene.add(g); props[name] = { g, k: 0, y: at[1] }; };
  const coins = new THREE.Group(), cl = coinLook(), coinMats = cl.mats.map((m) => { const c = m.clone(); c.emissiveIntensity = 0.12; return c; });
  [[0, 0, 0, 1], [0.95, 0.75, -0.3, 0.62], [-0.95, -0.55, -0.2, 0.62]].forEach(([x, y, z, s]) => { const c = put(cl.geo, coinMats, x * 1.25, y * 1.25, z); c.scale.setScalar(s); coins.add(c); });
  prop('coin', coins, [-0.98, 1.85, 0.75], 0.17);
  const gun = makeJollyBlaster(); gun.rotation.y = -Math.PI / 2 + 0.35; gun.position.x = 0.2; prop('blaster', gun, [-0.84, 1.85, 0.75], 1.25);
  const pl = potionLook(); prop('potion', put(pl.geo, pl.mats), [-0.98, 1.85, 0.75], 0.2);
  const gift = makePresent(0.44, 0); gift.rotation.y = 0.5; prop('present', gift, [-2.3, 0.02, -0.8], 1);
  // confetti for the send-off
  const paper = confetti(220, 4.5, 3); paper.position.z = 0.7; paper.visible = false; scene.add(paper);

  mergeStatic(still);
  scene.environment = roomLight(renderer); scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight('#ffe2c0', '#4a2018', 0.35));
  spot(scene, '#ffeeda', 46, [2.3, 3.4, 3.6], [0, 1.4, -0.2], { angle: 0.55, shadow: true });
  spot(scene, '#ffd0a0', 16, [-3, 2.8, 3.4], [0, 1.6, 0], { angle: 0.6 });
  spot(scene, '#9cc4ff', 34, [-0.9, 3.4, -2.6], [0, 1.8, -0.2], { angle: 0.6 });
  spot(scene, '#ffd6a0', 26, [-1.4, 3.2, 1], [-2.6, 0.6, -1.8], { angle: 0.75 });
  lamp(scene, '#ffb060', 3.5, [-2.2, 1.6, -0.9], 5); lamp(scene, '#ff6a50', 2, [win.x, 2.9, Z + 0.5], 3); lamp(scene, '#ffb070', 5, [3, 2.6, -1], 6);

  return {
    scene, exposure: 1.05, bear,
    set(beat) {
      if (beat.tv) screen.material.map = tv[beat.tv];
      for (const [n, p] of Object.entries(props)) p.on = beat.show === n;
      if (beat.shot === 'finale') { paper.visible = true; }
    },
    update(t, dt, talk, arms) {
      live.forEach((f) => f(t, dt));
      animatePlush(bear, t, talk, arms, 1.15);
      air.material.color.setScalar(2 + Math.sin(t * 3) * 0.35);
      for (const [n, p] of Object.entries(props)) {
        p.k = THREE.MathUtils.clamp(p.k + dt * (p.on ? 2.4 : -5), 0, 1);
        p.g.visible = p.k > 0;
        const b = p.k - 1, pop = 1 + 2.7 * b * b * b + 1.7 * b * b; // overshoots a little
        p.g.scale.setScalar(Math.max(0.001, pop));
        if (n === 'present') p.g.position.y = p.y + (1 - smooth(p.k)) * 0.9;
        else { p.g.position.y = p.y + Math.sin(t * 2.2) * 0.03; p.g.rotation.y = n === 'blaster' ? Math.sin(t * 1.4) * 0.35 : Math.sin(t * 1.8) * 0.8; }
      }
      if (paper.visible) paper.userData.update(t, dt);
    },
  };
}
let room = null;
export function roomLight(renderer) {
  if (!room) { const pm = new THREE.PMREMGenerator(renderer); room = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  return room;
}

// an icicle of length 1, hanging down from the origin: rippled, a little crooked, thick at the root
function icicle() {
  const g = new THREE.CylinderGeometry(1, 1, 1, 10, 22, true).translate(0, -0.5, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = -p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i));
    const r = 0.1 * (1 - u) ** 0.85 * (1 + 0.13 * Math.sin(u * 44) + 0.12 * Math.sin(a * 2 + u * 7)) + 0.09 * Math.exp(-u * 16) + 0.004 * (1 - u);
    p.setXYZ(i, Math.cos(a) * r + 0.02 * Math.sin(u * 5), -u, Math.sin(a) * r + 0.014 * Math.sin(u * 8));
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- Gogo's evil lair
// A frozen cave where he hoards the Christmas things he has taken, lit by green and violet fires.
function buildLair(renderer) {
  const scene = new THREE.Scene(), still = new THREE.Group(), live = [], rnd = seeded(29);
  scene.background = new THREE.Color('#05040c');
  scene.fog = new THREE.FogExp2('#120a26', 0.032);
  scene.add(still);
  const add = (...o) => still.add(...o), moving = (o) => { scene.add(o); if (o.userData.update) live.push(o.userData.update); return o; };
  const rock = surface('basalt', { scale: 3, color: '#8d88a4' }), iron = mat('#24222c', { roughness: 0.5, metalness: 0.6 }), black = mat('#16131c', { roughness: 0.8 });
  const ball = new THREE.IcosahedronGeometry(1, 34);
  ball.deleteAttribute('normal'); ball.deleteAttribute('uv');
  const cave = mergeVertices(ball), p = cave.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 1 + 0.1 * (fbm(v.x * 3.1 + 9, v.y * 3.1 + v.z * 3.1 + 4)) + 0.05 * (fbm(v.x * 9 + v.y * 5, v.z * 9 - v.y * 6));
    p.setXYZ(i, -v.x * k * 11.5, v.y * k * 7.5, v.z * k * 13 + 3); // mirrored, so that the faces look inwards
  }
  cave.computeVertexNormals();
  const shell = put(cave, rock); shell.castShadow = false; add(shell);
  add(put(new THREE.CircleGeometry(16, 40).rotateX(-Math.PI / 2), surface('slate', { scale: 3, color: '#77718e' }), 0, 0, 3));
  // dais and runner
  add(put(new THREE.CylinderGeometry(2.5, 2.75, 0.28, 48), rock, 0, 0.14, -2), put(new THREE.CylinderGeometry(2.05, 2.25, 0.26, 48), rock, 0, 0.4, -2));
  const rug = surface('fabric', { object: true, scale: 0.12, color: '#43206a' });
  add(put(new THREE.CylinderGeometry(1.85, 1.85, 0.03, 48), rug, 0, 0.545, -2), box(1.5, 0.02, 12, rug, 0, 0.015, 6.6));
  // icicles
  const ice = new THREE.InstancedMesh(icicle(), new THREE.MeshPhysicalMaterial({ color: '#8fb0dc', roughness: 0.16, clearcoat: 1, transparent: true, opacity: 0.62 }), 230), ray = new THREE.Raycaster(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Object3D();
  shell.updateMatrixWorld();
  for (let i = 0, a = 0, q = 0; i < 230; i++) {
    // in clusters, a big one with smaller ones round it, each hanging from the rock above it
    const big = i % 4 === 0; if (big) { a = rnd() * 6.3; q = 0.25 + rnd() * 0.66; }
    const x = Math.cos(a) * q * 11 + (big ? 0 : (rnd() - 0.5) * 0.7), z = Math.sin(a) * q * 12.4 + 3 + (big ? 0 : (rnd() - 0.5) * 0.7);
    ray.set(new THREE.Vector3(x, 1, z), up); const hit = ray.intersectObject(shell)[0], s = (big ? 1.5 : 0.8) * (0.7 + rnd() * 1.1);
    d.position.set(x, (hit?.point.y ?? 9) + 0.12, z); d.rotation.set(0, rnd() * 6.3, 0); d.scale.set(s, hit ? s * (0.9 + rnd() * 1.1) : 0, s); d.updateMatrix(); ice.setMatrixAt(i, d.matrix);
  }
  ice.frustumCulled = false; scene.add(ice);
  // his neon sign: Christmas, crossed out
  const sign = put(new THREE.PlaneGeometry(4.6, 1.15), screenMat(canvasTexture(1024, 256, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold 138px ${FONT}`; g.lineJoin = 'round';
    g.shadowColor = '#ff2a4a'; g.shadowBlur = 26; g.strokeStyle = '#ff4860'; g.lineWidth = 7; g.strokeText('CHRISTMAS', 512, 130);
    g.shadowColor = '#4dff50'; g.strokeStyle = '#7dff6a'; g.lineWidth = 15; g.beginPath(); g.moveTo(60, 206); g.lineTo(964, 52); g.stroke();
  }), 2, { transparent: true, depthWrite: false }), 0, 4.85, -5.2);
  sign.castShadow = sign.receiveShadow = false; scene.add(sign);
  add(box(5, 0.07, 0.07, iron, 0, 4.22, -5.3), box(5, 0.07, 0.07, iron, 0, 5.48, -5.3)); for (const x of [-2.46, 2.46]) add(box(0.09, 5.48, 0.09, iron, x, 2.75, -5.3));
  // stolen presents: a heap behind bars on one side, loose ones on the other
  const heap = (cx, cz, n, w) => { for (let i = 0; i < n; i++) { const s = 0.4 + rnd() * 0.4, ring = Math.sqrt(rnd()), a = rnd() * 6.3, g = makePresent(s, i); g.position.set(cx + Math.cos(a) * ring * w, (1 - ring) * 1.5, cz + Math.sin(a) * ring * w); g.rotation.set((rnd() - 0.5) * 0.5, rnd() * 6, (rnd() - 0.5) * 0.5); add(g); } };
  heap(-4.1, -2.6, 34, 1.1); heap(4.4, -2.9, 26, 1.2);
  for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; add(put(new THREE.CylinderGeometry(0.03, 0.03, 2.7, 8), iron, -4.1 + Math.cos(a) * 1.55, 1.35, -2.6 + Math.sin(a) * 1.55)); }
  for (const y of [0.1, 1.4, 2.7]) { const h = put(new THREE.TorusGeometry(1.55, 0.045, 8, 48), iron, -4.1, y, -2.6); h.rotation.x = Math.PI / 2; add(h); }
  // a tree without a single needle, hung with coal
  const bark = surface('bark', { object: true, scale: 0.5, color: '#5a5068' }), bare = new THREE.Group(); bare.position.set(2.75, 0, -4.1); add(bare);
  const trunk = put(new THREE.CylinderGeometry(0.03, 0.13, 3.3, 10), bark, 0, 1.65, 0); trunk.rotation.z = 0.05; bare.add(trunk);
  const coal = surface('scoria', { object: true, scale: 0.25, color: '#39363f' });
  for (let i = 0; i < 26; i++) {
    const y = 0.7 + i * 0.095, len = (3.4 - y) * 0.42, b = new THREE.Group(); b.position.y = y; b.rotation.y = i * 2.4; bare.add(b);
    const tw = put(new THREE.CylinderGeometry(0.006, 0.026, len, 6).translate(0, len / 2, 0), bark); tw.rotation.z = 1.25; b.add(tw);
    if (i % 2) b.add(put(new THREE.IcosahedronGeometry(0.065, 0), coal, -Math.sin(1.25) * len * 0.9, Math.cos(1.25) * len * 0.9 - 0.12, 0));
  }
  // sooty candy canes along the runner and stockings full of coal
  for (const x of [-1.15, 1.15]) for (let i = 0; i < 2; i++) { const c = candyCane(1.5, '#7a2ac0', '#17121f'); c.position.set(x * 1.9, 0.0, -0.1 + i * 2.1); c.rotation.y = x < 0 ? Math.PI : 0; add(c); }
  for (let i = 0; i < 6; i++) { const s = stocking(black, surface('fabric', { object: true, scale: 0.08, color: '#5a2a86' })); s.position.set(-1.9 + i * 0.76, 4.15, -5.25); s.scale.setScalar(1.15); add(s); for (let k = 0; k < 3; k++) add(put(new THREE.IcosahedronGeometry(0.07, 0), coal, -1.99 + i * 0.76 + k * 0.08, 4.24 + (k % 2) * 0.04, -5.2)); }
  moving(garland([[-6, 4.6, -3.6], [-2.5, 5.75, -5], [2.5, 5.75, -5], [6, 4.6, -3.6]], { sag: 0.5, bulbs: ['#8cff3a', '#a44dff'], leaf: '#2a2338', thick: 0.11 }));
  // braziers
  const flames = [];
  let marched = 0;
  for (const [x, z, c] of [[-2.85, -0.6, '#7dff3a'], [2.85, -0.6, '#7dff3a'], [-4.2, 5.4, '#a04dff'], [4.2, 5.4, '#a04dff']]) {
    add(put(new THREE.CylinderGeometry(0.42, 0.2, 0.3, 14, 1, true), iron, x, 1.1, z), put(new THREE.CylinderGeometry(0.06, 0.16, 1, 10), iron, x, 0.5, z), put(new THREE.CylinderGeometry(0.36, 0.3, 0.1, 14), coal, x, 1.18, z));
    const light = lamp(scene, c, 6, [x, 1.9, z], 9);
    for (let k = 0; k < 9; k++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: new THREE.Color(c).multiplyScalar(0.7), transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false })); scene.add(s); flames.push({ s, x, z, k, light }); }
  }
  // Gogo in a green hat
  const gogo = makePlush('gogo', 2.35); gogo.position.set(0, 0.56, -2.1); scene.add(gogo);
  const hat = makeSantaHat(1.5, { velvet: '#1f8a35', trim: '#e9e2c8' }); hat.position.set(0, 0.62, -0.1); hat.rotation.set(-0.14, 0, -0.1); gogo.userData.head.add(hat);
  // the bear soldiers, in ranks, looking up at him
  const army = [];
  for (let row = 0; row < 4; row++) for (let i = 0; i < 6; i++) {
    const b = makeBearGuard(), x = (i < 3 ? -1 : 1) * (1.25 + (i % 3) * 1.15) + (row % 2 ? 0.2 : 0);
    b.position.set(x, 0, 6 + row * 1.35); b.rotation.y = Math.PI + x * 0.05; scene.add(b); army.push(b);
  }
  const embers = moving(snowfall(260, 0.045, [16, 7, 16], 0.3)); embers.position.z = 3; embers.material.color.set('#b9c8ff');

  mergeStatic(still);
  scene.environment = roomLight(renderer); scene.environmentIntensity = 0.1;
  scene.add(new THREE.HemisphereLight('#7a62c8', '#2c4a20', 0.55));
  spot(scene, '#fff0d8', 64, [2.6, 5.2, 4], [0, 1.9, -2], { angle: 0.42, shadow: true });
  spot(scene, '#8a50ff', 70, [-3.4, 4.6, -5], [0, 2.2, -2], { angle: 0.6 });
  spot(scene, '#ffb070', 5, [0.4, 0.5, 2.2], [0, 2.3, -2], { angle: 0.6 }); // from below, like a torch under the chin
  for (const [x, y, z, c, k] of [[-7, 3, -4, '#7a48ff', 60], [7, 3, -4, '#7a48ff', 60], [0, 1.5, -6.6, '#5f7dff', 40], [-7.5, 3, 7, '#4a60ff', 50], [7.5, 3, 7, '#4a60ff', 50], [0, 4, 13, '#7a48ff', 40]]) lamp(scene, c, k, [x, y, z], 13); // washes on the rock
  lamp(scene, '#c9b0ff', 9, [3.4, 2.6, -2.9], 5);
  spot(scene, '#e8dcff', 170, [0, 6.2, 0.6], [0, 0.6, 8], { angle: 0.75 });

  return {
    scene, exposure: 1.1, bear: gogo, fires: flames.filter((f) => !f.k).map((f) => new THREE.Vector3(f.x, 1.3, f.z)),
    set() {},
    update(t, dt, talk, arms) {
      live.forEach((f) => f(t, dt));
      animatePlush(gogo, t, talk * 1.15, arms, 1);
      sign.material.color.setScalar(Math.sin(t * 23) + Math.sin(t * 7.3) > 1.75 ? 0.7 : 1.9); // a faulty tube
      for (const f of flames) {
        const u = (t * 0.9 + f.k / 9) % 1;
        f.s.position.set(f.x + Math.sin(t * 5 + f.k * 2) * 0.09, 1.2 + u * 0.8, f.z + Math.cos(t * 4 + f.k) * 0.08);
        f.s.scale.setScalar(0.75 * (1 - u) + 0.08); f.s.material.opacity = 0.65 * (1 - u);
        if (!f.k) f.light.intensity = 6 + Math.sin(t * 13 + f.x) * 1.5 + Math.sin(t * 7.7 + f.z) * 1.5;
      }
      const stamp = Math.floor(t * 5.2 / Math.PI);
      if (stamp !== marched) { marched = stamp; for (let i = 0; i < 5; i++) audio.bearStep('stone', army[Math.floor(Math.random() * army.length)].position, false); }
      army.forEach((b, i) => { // marching on the spot, then stamping their guns
        const beat = t * 5.2 + (i % 2) * 0.12, u = b.userData;
        u.legs[0].rotation.x = Math.max(0, Math.sin(beat)) * -0.6; u.legs[1].rotation.x = Math.max(0, -Math.sin(beat)) * -0.6;
        u.body.position.y = Math.abs(Math.sin(beat)) * 0.035; u.head.rotation.y = Math.sin(t * 0.8 + i * 1.9) * 0.16;
        u.gun.position.y = 0.98 + Math.abs(Math.sin(beat)) * 0.03;
      });
    },
  };
}

// ---------------------------------------------------------------- playing it
export class Intro {
  cutscene = true; // the main loop leaves the mouse free
  constructor(renderer, onDone) {
    Object.assign(this, { renderer, onDone, t: 0, i: -1, talk: 0, arms: [0, 0], over: false });
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 120);
    this.sets = { booth: buildBooth(renderer), lair: buildLair(renderer) };
    this.pos = new THREE.Vector3(); this.look = new THREE.Vector3();
    this.enterSet('booth');
    ui.showHUD(false);
    ui.cinema(true);
    ui.intro(() => this.finish());
    this.go(0);
    this.place(0);
  }
  enterSet(name) {
    this.set = this.sets[name];
    this.pipeline?.destroy();
    this.pipeline = new Pipeline(this.renderer, this.set.scene, this.camera, { exposure: this.set.exposure, bloom: 0.35, aoRadius: 0.5 });
    audio.scene({
      key: name, sounds: ['drip', 'grunt', 'rumble'], ...(name === 'booth' ? { rooms: ['booth'] } : {
        rooms: ['cave'], out: [['wind_low', 0.6, { gust: [0.3, 1.1], every: 4 }]],
        emitters: this.set.fires.map((at, i) => ({ name: 'hearth', at, vol: 0.55, rate: 1 + i * 0.07, ref: 1.6, far: 20 })),
        events: [
          { every: [1.2, 5], run: () => audio.play('drip', { at: audio.around(3, 11, 1), vol: 0.5, vary: 0.2, ref: 2.5, wet: 2 }) },
          { every: [12, 30], run: () => audio.play('rumble', { vol: 0.3, rate: 0.7, cut: 300 }) },
        ],
      }),
    });
    audio.startMusic('talk');
  }
  // start line i, going through black when it is in the other place
  async go(i) {
    const beat = SCRIPT[i], shot = SHOTS[beat.shot], set = this.sets[shot.set];
    if (this.set !== set) {
      this.waiting = true;
      ui.speech(null);
      await ui.fade(true, 350);
      if (this.over) return;
      this.enterSet(shot.set);
      this.waiting = false;
      ui.fade(false, 500);
    }
    if (beat.shot !== this.shotName) {
      this.blend = shot.cut || this.i < 0 ? null : { pos: this.pos.clone(), look: this.look.clone() };
      this.shotName = beat.shot; this.shot = shot; this.shotT = 0;
    }
    this.i = i; this.beat = beat; this.beatT = 0;
    set.set(beat);
    ui.speech(SPEAKERS[beat.who].name, beat.text, beat.who);
    this.secs = 0.7 + beat.text.split(' ').length * 0.34; // about as long as it takes to say
    this.voice = audio.speak(beat.id, beat.text, SPEAKERS[beat.who]);
  }
  place(dt) {
    const s = this.shot;
    this.shotT += dt;
    const u = smooth(this.shotT / s.secs);
    this.pos.copy(V(s.from[0])).lerp(V(s.to[0]), u);
    this.look.copy(V(s.from[1])).lerp(V(s.to[1]), u);
    if (this.blend) { const b = smooth(this.shotT / 1.1); this.pos.lerpVectors(this.blend.pos, this.pos, b); this.look.lerpVectors(this.blend.look, this.look, b); }
    const c = this.camera, fov = THREE.MathUtils.radToDeg(2 * Math.atan(0.364 * Math.max(1, 1.6 / c.aspect))); // keep the width on tall screens
    if (c.fov !== fov) { c.fov = Math.min(fov, 95); c.updateProjectionMatrix(); }
    c.position.copy(this.pos);
    c.lookAt(this.look);
    audio.listen(c.position, c.getWorldDirection(new THREE.Vector3()));
  }
  update(dt) {
    if (this.over) return;
    this.t += dt;
    if (input.justPressed('Escape')) { this.finish(); return; }
    if (!this.waiting) {
      this.beatT += dt;
      const spoken = this.voice.done() || this.beatT > this.secs * 2 + 3; // some browsers never say that they finished
      if (spoken && this.beatT > this.secs) {
        this.quiet = (this.quiet || 0) + dt;
        if (this.quiet > 0.35) { this.quiet = 0; if (this.i + 1 < SCRIPT.length) this.go(this.i + 1); else { this.finish(); return; } }
      }
    }
    const speaking = !this.waiting && !this.quiet, to = this.beat.arms || [0, 0], k = 1 - Math.exp(-dt * 6);
    this.talk += ((speaking ? 1 : 0) - this.talk) * k;
    this.arms = this.arms.map((a, i) => a + (to[i] - a) * k);
    this.place(dt);
    this.set.update(this.t, dt, this.talk, this.arms);
  }
  finish() {
    if (this.over) return;
    this.over = true;
    audio.hush();
    this.onDone();
  }
  exit() {
    this.over = true;
    audio.hush(); audio.stopMusic(); audio.stopScene();
    ui.intro(null); ui.speech(null); ui.cinema(false);
    this.pipeline?.destroy();
    this.pipeline = null;
    // free the graphics memory; anything the game still uses is simply uploaded again
    for (const { scene } of Object.values(this.sets)) scene.traverse((o) => { o.geometry?.dispose(); o.shadow?.dispose?.(); if (o.material?.map?.isCanvasTexture) o.material.map.dispose(); });
  }
}
