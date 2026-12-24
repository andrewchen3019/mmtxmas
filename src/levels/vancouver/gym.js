// The gym on the 20th floor, machine by machine: treadmills, spin bikes, a power rack with a bench, dumbbells,
// kettlebells and mats. Each is built facing +x round its own middle and set down on the floor plan by the caller.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, glow } from '../../models.js';
import { hash } from './geo.js';

const black = () => mat('#15171a', { roughness: 0.5, metalness: 0.2 }), rubber = () => mat('#1d1e20', { roughness: 0.95 }), grip = () => mat('#0d0e0f', { roughness: 0.85 }), steel = () => mat('#c4c9ce', { roughness: 0.22, metalness: 0.95 }), silver = () => mat('#8f969d', { roughness: 0.38, metalness: 0.75 }), white = () => mat('#d9dcdf', { roughness: 0.35, metalness: 0.1 }), red = () => mat('#c0242c', { roughness: 0.45 }), pad = () => mat('#23262b', { roughness: 0.6 });
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const cache = {}, once = (k, f) => (cache[k] ||= f());

class Rig {
  constructor(K, u, v, ry = 0) { this.K = K; this.g = new THREE.Group(); this.g.position.set(K.X(u), K.y + 0.03, K.Z(v)); this.g.rotation.y = ry; K.B.scene.add(this.g); }
  add(geo, m, x, y, z, rx = 0, ry = 0, rz = 0) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = o.receiveShadow = true; this.g.add(o); return o; }
  box(m, w, h, d, x, y, z, rz = 0, r = 0.012) { return this.add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), m, x, y, z, 0, 0, rz); }
  bar(m, a, b, r) { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), o = this.add(new THREE.CylinderGeometry(r, r, A.distanceTo(B), 14), m, 0, 0, 0); o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); return o; }
  tube(m, pts, r, n = 24) { return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.25), n, r, 10), m, 0, 0, 0); }
  disc(m, r, t, x, y, z, seg = 32) { return this.add(new THREE.CylinderGeometry(r, r, t, seg), m, x, y, z, Math.PI / 2); } // its axle along z
}

const screen = () => once('screen', () => new THREE.MeshBasicMaterial({ color: '#d0d0d0', map: canvas(512, 288, (g, w, h) => {
  const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#0d2036'); s.addColorStop(1, '#07101c'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#17395c'; g.beginPath(); g.moveTo(0, 190); for (let x = 0; x <= w; x += 16) g.lineTo(x, 150 - 34 * Math.sin(x / 60) - 18 * Math.sin(x / 23)); g.lineTo(w, 214); g.lineTo(0, 214); g.fill();
  g.strokeStyle = '#ff7a2e'; g.lineWidth = 5; g.beginPath(); for (let x = 0; x <= 300; x += 12) g.lineTo(x, 146 - 34 * Math.sin(x / 60) - 18 * Math.sin(x / 23)); g.stroke(); g.fillStyle = '#081424'; g.fillRect(0, 212, w, 76); g.textAlign = 'center'; [['8.5', 'KM/H'], ['12:25', 'TIME'], ['1.74', 'KM'], ['2.0', 'INCLINE']].forEach(([a, b], i) => { g.fillStyle = '#fff'; g.font = '700 34px Arial, sans-serif'; g.fillText(a, 64 + i * 128, 250); g.fillStyle = '#7fb4e0'; g.font = '600 15px Arial, sans-serif'; g.fillText(b, 64 + i * 128, 274); });
  g.fillStyle = '#fff'; g.font = '700 24px Arial, sans-serif'; g.textAlign = 'left'; g.fillText('Winter Trail Run', 18, 36);
}) }));
const belt = () => once('belt', () => { const t = canvas(256, 256, (g) => { g.fillStyle = '#202123'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.25)'; g.fillRect(hash(i, 1) * 256, hash(i, 2) * 256, 3, 1.4); } g.fillStyle = 'rgba(255,255,255,0.13)'; g.fillRect(0, 22, 256, 3); g.fillRect(0, 231, 256, 3); }); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }); });
const label = (text, fg = '#e8eaec', bg = '#15171a') => once(`l${text}${fg}${bg}`, () => new THREE.MeshStandardMaterial({ roughness: 0.6, map: canvas(256, 64, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 256, 64); g.fillStyle = fg; g.font = '800 38px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 34); }) }));

export function treadmill(K, u, v) { // 1.95 long, 0.86 wide
  const T = new Rig(K, u, v), b = black(), s = silver();
  T.box(b, 1.5, 0.1, 0.62, -0.2, 0.13, 0); T.add(new THREE.PlaneGeometry(1.46, 0.5).rotateX(-Math.PI / 2), belt(), -0.2, 0.1825, 0); T.disc(rubber(), 0.045, 0.5, -0.94, 0.137, 0, 20); T.disc(rubber(), 0.045, 0.5, 0.52, 0.137, 0, 20);
  for (const q of [-1, 1]) {
    T.box(s, 1.62, 0.075, 0.13, -0.18, 0.165, q * 0.325, 0, 0.02); T.box(grip(), 1.3, 0.008, 0.09, -0.24, 0.205, q * 0.325); T.box(b, 0.1, 0.13, 0.15, -0.97, 0.13, q * 0.325, 0, 0.03); T.disc(rubber(), 0.045, 0.05, 0.82, 0.045, q * 0.3, 20); T.add(new THREE.CylinderGeometry(0.035, 0.04, 0.05, 16), rubber(), -0.85, 0.025, q * 0.32);
    T.box(b, 0.12, 1.12, 0.065, 0.7, 0.7, q * 0.385, 0.16, 0.025); T.box(s, 0.02, 0.95, 0.05, 0.645, 0.72, q * 0.385, 0.16); // the raked uprights
    T.tube(grip(), [[0.6, 1.14, q * 0.385], [0.42, 1.13, q * 0.385], [0.22, 1.08, q * 0.375], [0.12, 0.99, q * 0.365]], 0.021); T.box(b, 0.17, 0.1, 0.15, 0.62, 1.13, q * 0.335, -0.35, 0.03); T.add(new THREE.TorusGeometry(0.042, 0.007, 8, 20), s, 0.6, 1.2, q * 0.335, Math.PI / 2, 0.35);
  }
  // the motor hood, sloping up to the front
  { const h = new THREE.Shape(); h.moveTo(0.5, 0.17); h.lineTo(0.62, 0.285); h.quadraticCurveTo(0.74, 0.32, 0.9, 0.28); h.quadraticCurveTo(0.98, 0.25, 0.97, 0.09); h.lineTo(0.5, 0.09); const e = new THREE.ExtrudeGeometry(h, { depth: 0.66, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 8 }); T.add(e, b, 0, 0, -0.33); }
  // the console: the screen, keys, a heart-rate bar and the red stop
  const C = new THREE.Group(); C.position.set(0.68, 1.22, 0); C.rotation.z = -0.3; T.g.add(C); const put = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; C.add(o); return o; };
  put(new RoundedBoxGeometry(0.055, 0.42, 0.78, 3, 0.025), b, 0, 0.14, 0); put(new THREE.PlaneGeometry(0.56, 0.315), screen(), -0.029, 0.17, 0, -Math.PI / 2); put(new THREE.PlaneGeometry(0.3, 0.06), label('SUMMIT'), 0.029, 0.16, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) if (i !== 4) put(new RoundedBoxGeometry(0.012, 0.022, 0.04, 2, 0.004), s, -0.03, -0.03, -0.26 + i * 0.065); put(new THREE.CylinderGeometry(0.02, 0.02, 0.022, 20).rotateZ(Math.PI / 2), red(), -0.034, -0.03, 0);
  T.bar(s, [0.5, 1.07, -0.24], [0.5, 1.07, 0.24], 0.017); for (const q of [-1, 1]) T.bar(b, [0.5, 1.07, q * 0.24], [0.64, 1.1, q * 0.3], 0.016); T.bar(red(), [0.6, 1.17, 0.03], [0.44, 0.9, 0.05], 0.0025); // the safety cord
  K.block(u - 1, v - 0.4, 0.02, u + 0.5, v + 0.4, 0.21, false, 'metal'); K.block(u + 0.5, v - 0.42, 0.02, u + 1, v + 0.42, 1.5, false, 'metal');
}

export function spinBike(K, u, v) { // 1.15 long, 0.52 wide
  const T = new Rig(K, u, v), b = black(), s = silver(), w = white();
  for (const x of [-0.46, 0.5]) { T.box(b, 0.09, 0.055, 0.52, x, 0.06, 0, 0, 0.02); for (const q of [-1, 1]) { T.add(new THREE.CylinderGeometry(0.03, 0.035, 0.035, 14), rubber(), x, 0.018, q * 0.21); } } for (const q of [-1, 1]) T.disc(rubber(), 0.035, 0.03, 0.56, 0.05, q * 0.18, 18);
  T.bar(w, [-0.46, 0.08, 0], [0.5, 0.08, 0], 0.03); T.bar(w, [-0.4, 0.09, 0], [-0.12, 0.66, 0], 0.035); T.bar(w, [-0.18, 0.55, 0], [0.33, 0.7, 0], 0.035); T.bar(w, [0.46, 0.1, 0], [0.3, 0.78, 0], 0.035); T.bar(w, [-0.12, 0.3, 0], [0.4, 0.3, 0], 0.028);
  // flywheel in its guard, the brake, the crank and pedals
  T.disc(steel(), 0.225, 0.028, 0.37, 0.33, 0, 48); T.disc(b, 0.17, 0.032, 0.37, 0.33, 0, 40); T.disc(red(), 0.055, 0.05, 0.37, 0.33, 0, 24); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; T.disc(steel(), 0.026, 0.034, 0.37 + Math.cos(a) * 0.115, 0.33 + Math.sin(a) * 0.115, 0, 16); } T.add(new THREE.TorusGeometry(0.245, 0.014, 8, 40, Math.PI * 1.1), b, 0.37, 0.33, 0, 0, 0, 0.1); T.box(b, 0.1, 0.06, 0.07, 0.35, 0.585, 0, 0.1, 0.02);
  T.box(b, 0.5, 0.15, 0.045, 0.12, 0.31, 0.055, 0, 0.07); T.disc(s, 0.075, 0.03, -0.06, 0.31, 0.085, 28); T.bar(steel(), [-0.06, 0.31, -0.11], [-0.06, 0.31, 0.12], 0.012);
  for (const q of [-1, 1]) { const a = 0.6, x = -0.06 + q * Math.cos(a) * 0.17, y = 0.31 + q * Math.sin(a) * 0.17; T.bar(s, [-0.06, 0.31, q * 0.115], [x, y, q * 0.12], 0.013); T.box(b, 0.1, 0.025, 0.09, x, y, q * 0.175, 0, 0.008); T.add(new THREE.TorusGeometry(0.045, 0.008, 6, 18, Math.PI), grip(), x + 0.02, y + 0.012, q * 0.175, 0, Math.PI / 2); }
  // saddle and bars on their posts
  T.bar(steel(), [-0.12, 0.6, 0], [-0.22, 0.88, 0], 0.021); T.box(b, 0.2, 0.03, 0.045, -0.24, 0.885, 0, 0, 0.01); { const o = T.add(new THREE.SphereGeometry(0.1, 20, 12), pad(), -0.29, 0.935, 0); o.scale.set(0.95, 0.34, 1.0); const p = T.add(new THREE.CapsuleGeometry(0.03, 0.16, 6, 14), pad(), -0.18, 0.935, 0, 0, 0, Math.PI / 2); p.scale.set(0.9, 1, 1); }
  T.bar(steel(), [0.3, 0.74, 0], [0.26, 0.97, 0], 0.021); T.box(b, 0.17, 0.03, 0.05, 0.29, 0.98, 0, 0, 0.01); T.bar(grip(), [0.31, 1.0, -0.21], [0.31, 1.0, 0.21], 0.016); for (const q of [-1, 1]) { T.tube(grip(), [[0.31, 1.0, q * 0.2], [0.37, 1.02, q * 0.21], [0.46, 1.06, q * 0.2], [0.5, 1.12, q * 0.18]], 0.016); T.tube(grip(), [[0.31, 1.0, q * 0.08], [0.42, 1.03, q * 0.075], [0.5, 1.05, q * 0.06]], 0.014); }
  const t = T.box(b, 0.022, 0.16, 0.25, 0.42, 1.16, 0, -0.35, 0.01); T.add(new THREE.PlaneGeometry(0.235, 0.135), screen(), 0.408, 1.165, 0).rotation.set(0, -Math.PI / 2, 0); T.g.children.at(-1).rotation.set(-0.35, -Math.PI / 2, 0, 'YXZ'); T.bar(b, [0.36, 1.0, 0], [0.42, 1.1, 0], 0.012); t.castShadow = false;
  const bottle = T.add(new THREE.CylinderGeometry(0.034, 0.034, 0.17, 18), mat('#2f74c8', { roughness: 0.3 }), 0.17, 0.79, 0, 0, 0, 0.3); bottle.scale.x = 0.95; T.add(new THREE.CylinderGeometry(0.02, 0.03, 0.035, 14), b, 0.14, 0.885, 0, 0, 0, 0.3);
  K.block(u - 0.5, v - 0.24, 0.02, u + 0.56, v + 0.24, 1.0, false, 'metal');
}

const plate = (T, r, t, x, y, z, m = rubber(), text) => { // a bumper plate, axle along z
  T.disc(m, r, t, x, y, z, 48); for (const q of [-1, 1]) { T.add(new THREE.TorusGeometry(r * 0.9, r * 0.035, 8, 48), m, x, y, z + q * t / 2); T.disc(steel(), r * 0.24, 0.006, x, y, z + q * (t / 2 + 0.002), 32); T.disc(grip(), 0.026, 0.008, x, y, z + q * (t / 2 + 0.003), 20); if (text) { const o = T.add(new THREE.RingGeometry(r * 0.44, r * 0.78, 48), plateFace(text, `#${m.color.getHexString()}`), x, y, z + q * (t / 2 + 0.0015)); if (q < 0) o.rotation.y = Math.PI; } }
};
const plateFace = (text, bg) => once(`p${text}${bg}`, () => new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvas(512, 512, (g) => { g.fillStyle = bg; g.fillRect(0, 0, 512, 512); g.fillStyle = '#f0f0ee'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 72px Arial, sans-serif'; for (const a of [0, Math.PI]) { g.save(); g.translate(256, 256); g.rotate(a); g.fillText(text, 0, -200); g.restore(); } g.font = '700 34px Arial, sans-serif'; for (const a of [Math.PI / 2, -Math.PI / 2]) { g.save(); g.translate(256, 256); g.rotate(a); g.fillText('SUMMIT', 0, -200); g.restore(); } }) }));

export function powerRack(K, u, v) { // its back to -x: 1.25 deep, 2.3 wide with the bar in it
  const T = new Rig(K, u, v), f = black(), H = 2.2, W = 0.58, x0 = -0.58, x1 = 0.3;
  for (const q of [-1, 1]) {
    T.box(f, x1 - x0 + 0.55, 0.075, 0.075, (x0 + x1) / 2 + 0.24, 0.045, q * W); T.box(f, x1 - x0, 0.075, 0.075, (x0 + x1) / 2, H, q * W); for (const x of [x0, x1]) { T.box(f, 0.075, H, 0.075, x, H / 2 + 0.03, q * W); for (let k = 0; k < 21; k++) T.disc(steel(), 0.0115, 0.079, x, 0.35 + k * 0.085, q * W, 10); }
    T.box(red(), 0.13, 0.05, 0.095, x1 + 0.07, 0.93, q * W, 0, 0.01); T.box(red(), 0.02, 0.12, 0.095, x1 + 0.13, 0.98, q * W, 0, 0.008); T.box(grip(), 0.1, 0.012, 0.08, x1 + 0.075, 0.962, q * W); // the hooks that hold the bar
    T.box(red(), x1 - x0, 0.05, 0.05, (x0 + x1) / 2, 0.62, q * (W - 0.01)); for (const [y, r, m, t] of [[0.55, 0.2, mat('#1c4f9c', { roughness: 0.85 }), '20'], [1.05, 0.2, mat('#d2a516', { roughness: 0.85 }), '15']]) { T.bar(steel(), [x0, y, q * W], [x0, y, q * (W + 0.24)], 0.022); plate(T, r, 0.055, x0, y, q * (W + 0.09), m, t); plate(T, r, 0.055, x0, y, q * (W + 0.15), m, t); }
  }
  for (const x of [x0]) for (const y of [0.05, H]) T.box(f, 0.075, 0.075, W * 2, x, y, 0); T.box(f, 0.075, 0.16, W * 2, x1, H - 0.01, 0); T.add(new THREE.PlaneGeometry(0.52, 0.13), label('SUMMIT'), x1 + 0.046, H - 0.01, 0, 0, Math.PI / 2); T.bar(steel(), [x1 - 0.32, H, -W], [x1 - 0.32, H, W], 0.017);
  // the bar, knurled where it is held, a red and a green plate each side, and collars
  const bx = x1 + 0.075, by = 0.984; T.bar(steel(), [bx, by, -0.655], [bx, by, 0.655], 0.0145); for (const q of [-1, 1]) { T.bar(silver(), [bx, by, q * 0.2], [bx, by, q * 0.5], 0.0152); T.bar(steel(), [bx, by, q * 0.66], [bx, by, q * 1.08], 0.025); T.disc(steel(), 0.04, 0.025, bx, by, q * 0.665, 24); plate(T, 0.225, 0.065, bx, by, q * 0.715, mat('#a81c24', { roughness: 0.85 }), '25'); plate(T, 0.225, 0.045, bx, by, q * 0.775, mat('#1f7a3c', { roughness: 0.85 }), '10'); T.disc(silver(), 0.042, 0.05, bx, by, q * 0.825, 20); }
  // the bench under it: pads with piping on a steel frame
  const p = pad(); T.box(p, 0.78, 0.075, 0.28, 0.42, 0.44, 0, 0, 0.03); T.box(p, 0.32, 0.075, 0.28, -0.15, 0.44, 0, 0, 0.03); for (const y of [0.408]) { T.box(f, 1.1, 0.02, 0.2, 0.25, y, 0); } T.box(f, 1.1, 0.06, 0.06, 0.25, 0.37, 0); for (const [x, w] of [[-0.24, 0.3], [0.74, 0.5]]) { T.bar(f, [x, 0.36, 0], [x, 0.06, 0], 0.028); T.box(f, 0.06, 0.05, w, x, 0.045, 0); for (const q of [-1, 1]) T.box(rubber(), 0.07, 0.03, 0.04, x, 0.018, q * w / 2); }
  const towel = T.box(mat('#86a9c4', { roughness: 1 }), 0.2, 0.012, 0.3, 0.68, 0.484, 0, 0, 0.005); towel.receiveShadow = true; for (const q of [-1, 1]) T.box(mat('#86a9c4', { roughness: 1 }), 0.2, 0.13, 0.012, 0.68, 0.42, q * 0.15, 0, 0.005);
  K.block(u - 0.64, v - 0.86, 0.02, u + 0.36, v - 0.5, 2.2, false, 'metal'); K.block(u - 0.64, v + 0.5, 0.02, u + 0.36, v + 0.86, 2.2, false, 'metal'); K.block(u - 0.5, v - 0.25, 0.02, u + 0.82, v + 0.25, 0.48, false, 'metal'); K.block(u + 0.32, v - 1.08, 0.75, u + 0.44, v + 1.08, 1.2, false, 'metal');
}

function dumbbell(T, x, y, z, kg, tilt) { // handle along x, lying on a shelf tilted towards the room
  const r = 0.042 + kg * 0.00125, t = 0.05 + kg * 0.0014, G = new THREE.Group(); G.position.set(x, y, z); G.rotation.z = tilt; T.g.add(G); const add = (g, m, a) => { const o = new THREE.Mesh(g, m); o.position.x = a; o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.13, 12).rotateZ(Math.PI / 2), steel(), 0); { const o = add(new THREE.CylinderGeometry(0.0168, 0.0168, 0.07, 12).rotateZ(Math.PI / 2), silver(), 0); o.castShadow = false; }
  for (const q of [-1, 1]) { const a = q * (0.065 + t / 2); add(new THREE.CylinderGeometry(r, r, t * 0.72, 6).rotateX(0).rotateZ(Math.PI / 2), rubber(), a); add(new THREE.CylinderGeometry(q > 0 ? r : r * 0.86, q > 0 ? r * 0.86 : r, t * 0.14, 6).rotateZ(Math.PI / 2), rubber(), a - t * 0.43); add(new THREE.CylinderGeometry(q > 0 ? r * 0.86 : r, q > 0 ? r : r * 0.86, t * 0.14, 6).rotateZ(Math.PI / 2), rubber(), a + t * 0.43); const c = add(new THREE.CircleGeometry(r * 0.62, 20), label(String(kg), '#f0f0ee', '#1d1e20'), a + q * t * 0.503); c.rotation.y = q * Math.PI / 2; }
}
export function dumbbells(K, u, v, L = 2.5) { // three tilted tiers against a wall at -x
  const T = new Rig(K, u, v), f = black(), tiers = [[0.24, 0.12, [22, 24, 26, 28, 30, 32]], [0.58, 0.04, [12, 14, 16, 18, 20]], [0.92, -0.04, [2, 4, 6, 8, 10]]];
  for (const q of [-1, 1]) { T.bar(f, [0.24, 0.03, q * (L / 2 - 0.08)], [-0.14, 1.1, q * (L / 2 - 0.08)], 0.03); T.bar(f, [-0.18, 0.03, q * (L / 2 - 0.08)], [-0.14, 1.1, q * (L / 2 - 0.08)], 0.026); T.box(f, 0.55, 0.05, 0.07, 0.02, 0.035, q * (L / 2 - 0.08)); }
  for (const [y, x, kgs] of tiers) { // two rails and a lip; weights in pairs
    T.box(f, 0.33, 0.012, L, x, y, 0, -0.26, 0.004); T.box(silver(), 0.012, 0.05, L, x + 0.165, y - 0.03, 0, -0.26, 0.004); const n = kgs.length * 2, p = (L - 0.16) / n; for (let k = 0; k < n; k++) { const kg = kgs[kgs.length - 1 - (k >> 1)], r = 0.042 + kg * 0.00125; dumbbell(T, x + 0.01, y + 0.004 + r * 0.9, -L / 2 + 0.08 + p * (k + 0.5), kg, -0.26); }
  }
  K.block(u - 0.22, v - L / 2, 0.02, u + 0.3, v + L / 2, 1.12, false, 'metal');
}

export function storage(K, u, v, L = 1.6) { // kettlebells, medicine balls and rolled mats on an open shelf, wall at -x
  const T = new Rig(K, u, v), f = black(), wood = mat('#a8794c', { roughness: 0.6 }); for (const q of [-1, 1]) for (const x of [-0.16, 0.2]) T.box(f, 0.035, 1.3, 0.035, x, 0.65, q * (L / 2 - 0.02)); for (const y of [0.12, 0.56, 1.0]) { T.box(wood, 0.4, 0.03, L, 0.02, y, 0, 0, 0.006); } for (const q of [-1, 1]) T.bar(f, [-0.16, 1.28, q * (L / 2 - 0.02)], [0.2, 1.28, q * (L / 2 - 0.02)], 0.012);
  const bell = new THREE.LatheGeometry([[0, 0], [0.055, 0], [0.085, 0.035], [0.093, 0.085], [0.075, 0.14], [0.04, 0.168], [0, 0.172]].map((p) => new THREE.Vector2(...p)), 28), cols = ['#2a2c30', '#c0242c', '#1c4f9c', '#d2a516', '#1f7a3c'];
  for (let i = 0; i < 6; i++) { const s = 1.12 - i * 0.07, z = -L / 2 + 0.16 + i * (L - 0.3) / 5; T.add(bell, rubber(), 0.03, 0.135, z).scale.setScalar(s); T.tube(steel(), [[0, 0.14, -0.045], [0, 0.2, -0.062], [0, 0.245, -0.035], [0, 0.245, 0.035], [0, 0.2, 0.062], [0, 0.14, 0.045]], 0.0135).position.set(0.03, 0.135 + 0.0 * s, z); T.disc(mat(cols[i % 5], { roughness: 0.5 }), 0.03, 0.004, 0, 0, 0, 20).position.set(0.03 + 0.093 * s, 0.135 + 0.085 * s, z); T.g.children.at(-1).rotation.set(0, 0, Math.PI / 2); }
  for (let i = 0; i < 5; i++) { const r = 0.13 - i * 0.008, z = -L / 2 + 0.18 + i * (L - 0.34) / 4, o = T.add(new THREE.SphereGeometry(r, 24, 18), mat(cols[(i + 1) % 5], { roughness: 0.85 }), 0.03, 0.576 + r, z); o.rotation.set(i, i * 2, 0); T.add(new THREE.TorusGeometry(r * 1.002, 0.004, 6, 36), grip(), 0.03, 0.576 + r, z, i * 0.7, i); }
  for (let i = 0; i < 7; i++) { const z = -L / 2 + 0.16 + i * (L - 0.32) / 6, m = mat(['#4a7fb8', '#7a5aa0', '#3f8f7a', '#c4634f'][i % 4], { roughness: 0.95 }), r = 0.062; T.add(new THREE.CylinderGeometry(r, r, 0.42, 24), m, 0.02, 1.017 + r, z, 0, 0, Math.PI / 2); for (const q of [0.021, 0.038]) T.add(new THREE.TorusGeometry(q + 0.006, 0.0025, 6, 24), grip(), 0.2315, 1.017 + r, z, 0, Math.PI / 2); for (const x of [-0.1, 0.14]) T.add(new THREE.TorusGeometry(r + 0.001, 0.005, 6, 28), grip(), x, 1.017 + r, z, 0, Math.PI / 2); }
  K.block(u - 0.2, v - L / 2, 0.02, u + 0.24, v + L / 2, 1.3, false, 'wood');
}

export function heavyBag(K, u, v, H) { // hanging on chains from the ceiling
  const T = new Rig(K, u, v), b = mat('#7a1a1e', { roughness: 0.5 }); T.add(new THREE.CapsuleGeometry(0.16, 0.86, 8, 32), b, 0, 1.08, 0); for (const y of [0.72, 1.44]) T.add(new THREE.CylinderGeometry(0.1625, 0.1625, 0.05, 32), black(), 0, y, 0); T.add(new THREE.PlaneGeometry(0.2, 0.05), label('SUMMIT', '#f0e8e0', '#7a1a1e'), -0.163, 1.12, 0, 0, -Math.PI / 2);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; T.bar(steel(), [Math.cos(a) * 0.13, 1.62, Math.sin(a) * 0.13], [0, 1.95, 0], 0.005); } T.bar(steel(), [0, 1.95, 0], [0, H - 0.05, 0], 0.007); T.box(black(), 0.2, 0.03, 0.2, 0, H - 0.045, 0); K.B.cyl(K.X(u), K.Z(v), 0.18, K.y + 0.45, K.y + 1.7, false, 'carpet');
}

// speckled rubber tiles, and light strips to work out by
export const gymFloor = () => once('floor', () => { const t = canvas(512, 512, (g) => { g.fillStyle = '#3a3c40'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#565a60', '#2c2e31', '#5d7fa8', '#74787e'][i % 4]; g.fillRect(hash(i, 5) * 512, hash(i, 6) * 512, 1.5 + hash(i, 7) * 3, 1.5 + hash(i, 8) * 2.5); } g.strokeStyle = '#1c1d1f'; g.lineWidth = 3; g.strokeRect(0, 0, 512, 512); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }); });
export function gymLights(K, us, v0, v1, H) { for (const u of us) { K.box(black(), u - 0.05, v0, H - 0.09, u + 0.05, v1, H - 0.02, { solid: false }); K.box(glow('#f2f6ff', 2.2), u - 0.035, v0 + 0.03, H - 0.096, u + 0.035, v1 - 0.03, H - 0.088, { solid: false }); } }
