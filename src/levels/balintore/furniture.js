// Victorian furniture and fittings for Pika's Castle, after the photographs of the restored Great Hall.
// A Prop is a small local frame (x right, y up, z towards the viewer) that writes straight into the kit's batches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { X, Z, V2, headPts, nightGlass, litGlass, rnd } from './kit.js';
import { persian, verdure, picture } from './art.js';
import { addDoor } from '../doors.js';
import { surface, foliage, addDetail } from '../../materials.js';
import { roundedBox } from '../common.js';
import { glow, makePresent } from '../../models.js';

const gloss = (c, s = 1.2, k = 0.35) => surface('oakgrain', { color: c, scale: s, roughness: 1, physical: { clearcoat: k, clearcoatRoughness: 0.35 } });
const plain = new Map(); // painted plaster: flat colour with only a fine tooth to it
const paint = (c, k = 0.35) => { const id = c + k; if (!plain.has(id)) plain.set(id, addDetail(new THREE.MeshStandardMaterial({ color: c, roughness: 0.96 }), k, 0.28)); return plain.get(id); };
export const T = {
  oak: () => gloss('#a8794f'), dark: () => gloss('#5b3d2a'), mahog: () => gloss('#7d4630', 1.0, 0.55), ochre: () => gloss('#c08f48', 0.9, 0.2),
  boards: () => surface('oakfloor', { color: '#e6cfae', scale: 2.6, roughness: 0.9, physical: { clearcoat: 0.18, clearcoatRoughness: 0.5 } }),
  flags: () => surface('flagstone', { color: '#d5c8b6', scale: 2.2 }),
  cream: () => paint('#e2d3b2'), ceil: () => paint('#e6dfcd', 0.2), red: () => paint('#7a3d35'), green: () => paint('#73846a'), blue: () => paint('#75858f'),
  white: () => paint('#dcd7ca', 0.15),
  brass: () => surface('metal', { color: '#b8944f', roughness: 0.5, metalness: 0.95 }), iron: () => surface('metal', { color: '#2a2724', roughness: 0.65, metalness: 0.7 }),
  silver: () => surface('metal', { color: '#cfd2d2', roughness: 0.35, metalness: 1 }), gilt: () => surface('metal', { color: '#b08a4c', roughness: 0.6, metalness: 0.75 }),
  marble: () => surface('marble', { color: '#a7a8a6', scale: 1.4, physical: { clearcoat: 0.5, clearcoatRoughness: 0.2 } }), wmarble: () => surface('marble', { color: '#e4dfd6', scale: 1.4, physical: { clearcoat: 0.5, clearcoatRoughness: 0.2 } }),
  cloth: (c, k = 0.3) => { const q = new THREE.Color(c), h = {}; q.getHSL(h); q.setHSL(h.h, h.s * 0.72, h.l * 0.9); return surface('fabric', { color: '#' + q.getHexString(), scale: k, physical: { sheen: 0.4, sheenColor: q.clone().offsetHSL(0, -0.1, 0.15), sheenRoughness: 0.6 } }); },
  bone: () => paint('#b5a27e'), hide: () => surface('fabric', { color: '#8a7460', scale: 0.12 }), candle: () => paint('#e9e0c8', 0.1),
  enamel: () => { if (!plain.has('enamel')) plain.set('enamel', new THREE.MeshPhysicalMaterial({ color: '#ebe9e0', roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 })); return plain.get('enamel'); },
  mirror: () => new THREE.MeshPhysicalMaterial({ color: '#b9ac98', metalness: 1, roughness: 0.16, envMapIntensity: 0.35 }), soot: () => surface('rock', { color: '#1b1613', scale: 0.8 }),
};
const cache = new Map(), memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const flame = () => memo('flame', () => glow('#ffc46b', 6)), ember = () => memo('ember', () => glow('#ff6a1e', 3)), shade = () => memo('shade', () => new THREE.MeshStandardMaterial({ color: '#d9823c', emissive: '#ff9a3c', emissiveIntensity: 0.75, roughness: 0.9, side: THREE.DoubleSide }));
const mirrorM = () => memo('mirror', T.mirror);

export class Prop {
  constructor(K, x, y, z, rot = 0) { Object.assign(this, { K, x, y, z, rot }); this.m = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z); }
  add(g, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); g.translate(x, y, z); this.K.add(g, mat, this.m); return this; }
  box(mat, w, h, d, x, y, z, rx, ry, rz) { return this.add(new THREE.BoxGeometry(w, h, d), mat, x, y, z, rx, ry, rz); }
  soft(mat, w, h, d, x, y, z, r = 0.05, rx, ry, rz) { return this.add(roundedBox(w, h, d, r).clone(), mat, x, y, z, rx, ry, rz); }
  cyl(mat, r0, r1, h, x, y, z, n = 14, rx, ry, rz) { return this.add(new THREE.CylinderGeometry(r1, r0, h, n), mat, x, y, z, rx, ry, rz); }
  turn(mat, prof, x = 0, z = 0, n = 16) { return this.add(new THREE.LatheGeometry(prof.map(([r, y]) => V2(r, y)), n), mat, x, 0, z); }
  ball(mat, r, x, y, z, sx = 1, sy = 1, sz = 1) { const g = new THREE.SphereGeometry(r, 14, 10); g.scale(sx, sy, sz); return this.add(g, mat, x, y, z); }
  leg(mat, x, z, h, r = 0.035) { return this.turn(mat, [[r * 0.7, 0], [r, h * 0.05], [r * 0.6, h * 0.16], [r, h * 0.3], [r * 1.25, h * 0.55], [r * 0.7, h * 0.66], [r * 1.3, h * 0.72], [r * 1.3, h]], x, z, 10); }
  hit(w, d, h, x = 0, z = 0, occ = false, surf = 'wood') { const p = new THREE.Vector3(x, 0, z).applyMatrix4(this.m); this.K.obb(p.x, p.z, w, d, this.rot, this.y, this.y + h, occ, surf); return this; }
  light(x, y, z, c = '#ffb566', i = 5, d = 7) { const p = new THREE.Vector3(x, y, z).applyMatrix4(this.m); this.K.light(p.x, p.y, p.z, new THREE.Color(c).lerp(new THREE.Color('#fff1dc'), 0.45), i, d); return this; }
}
// standing on the floor (plan px) or fixed to a face
export const put = (K, px, pz, y, rot = 0) => new Prop(K, X(px), y, Z(pz), rot);
export const on = (F, px, y, w = 0) => { const [x, z] = F.pt(F.u(px), w); return new Prop(F.K, x, y, z, Math.atan2(F.nx, F.nz)); };

const candle = (p, x, y, z, h = 0.2) => { p.cyl(T.candle(), 0.014, 0.013, h, x, y + h / 2, z, 8); p.ball(flame(), 0.014, x, y + h + 0.03, z, 0.8, 1.9, 0.8); };
export function candelabrum(p, x, y, z, light = true) {
  p.turn(T.silver(), [[0.07, y], [0.07, y + 0.02], [0.025, y + 0.05], [0.015, y + 0.12], [0.028, y + 0.18], [0.014, y + 0.24], [0.02, y + 0.3]], x, z, 12);
  p.box(T.silver(), 0.3, 0.015, 0.015, x, y + 0.27, z); for (const d of [-0.15, 0, 0.15]) candle(p, x + d, y + 0.29, z, 0.17);
  if (light) p.light(x, y + 0.65, z, '#ffb35c', 3.5, 6);
}
export function lamp(p, x, y, z, light = true) { // table lamp with a fringed silk shade
  p.turn(T.brass(), [[0.09, y], [0.09, y + 0.03], [0.03, y + 0.06], [0.055, y + 0.14], [0.06, y + 0.2], [0.02, y + 0.27], [0.015, y + 0.36]], x, z);
  p.add(new THREE.CylinderGeometry(0.1, 0.2, 0.23, 20, 1, true), shade(), x, y + 0.46, z);
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283; p.ball(T.gilt(), 0.008, x + Math.cos(a) * 0.2, y + 0.325, z + Math.sin(a) * 0.2, 1, 2.4, 1); }
  if (light) p.light(x, y + 0.5, z, '#ffa850', 6, 8);
}
export function chair(p, seat = '#7c1f22', arms = false) {
  const W = T.mahog(), C = T.cloth(seat); for (const [x, z] of [[-0.2, 0.2], [0.2, 0.2]]) p.leg(W, x, z, 0.42, 0.024);
  for (const s of [-1, 1]) { p.box(W, 0.035, 1.0, 0.035, s * 0.2, 0.5, -0.21, -0.05); if (arms) { p.box(W, 0.045, 0.03, 0.42, s * 0.25, 0.68, 0); p.box(W, 0.03, 0.26, 0.03, s * 0.25, 0.55, 0.17); } }
  p.box(W, 0.46, 0.06, 0.45, 0, 0.42, 0); p.soft(C, 0.44, 0.08, 0.43, 0, 0.48, 0.005, 0.035); p.soft(C, 0.33, 0.3, 0.05, 0, 0.78, -0.215, 0.02, -0.05);
  p.box(W, 0.44, 0.07, 0.035, 0, 1.0, -0.235, -0.05); p.ball(W, 0.06, 0, 1.04, -0.235, 1.8, 0.7, 0.4); p.hit(0.44, 0.44, 0.5);
}
export function tub(p, col = '#b8842c') { // buttoned tub chair in gold velvet
  const C = T.cloth(col), n = 13; p.soft(C, 0.6, 0.18, 0.58, 0, 0.34, 0.04, 0.07); p.soft(C, 0.56, 0.12, 0.54, 0, 0.45, 0.06, 0.055);
  for (let i = 0; i < n; i++) { const a = -2.05 + i / (n - 1) * 4.1, h = 0.4 + 0.24 * Math.cos(a / 2) ** 2; p.soft(C, 0.19, h, 0.13, Math.sin(a) * 0.35, 0.3 + h / 2, -Math.cos(a) * 0.32, 0.05, 0, -a, 0); }
  for (const [x, z] of [[-0.24, 0.26], [0.24, 0.26], [-0.22, -0.24], [0.22, -0.24]]) p.cyl(T.dark(), 0.018, 0.03, 0.25, x, 0.125, z, 8); p.hit(0.74, 0.72, 0.5);
}
export function sofa(p, w = 1.9, col = '#7a2a24') {
  const C = T.cloth(col); p.soft(C, w, 0.26, 0.8, 0, 0.3, 0, 0.06); p.soft(C, w, 0.62, 0.2, 0, 0.62, -0.32, 0.09, -0.1); for (const s of [-1, 1]) { p.soft(C, 0.2, 0.5, 0.8, s * (w / 2 - 0.02), 0.42, 0, 0.08); p.cyl(C, 0.11, 0.11, 0.8, s * (w / 2 - 0.02), 0.66, 0, 14, Math.PI / 2); }
  for (let i = 0; i < 3; i++) p.soft(C, (w - 0.24) / 3 - 0.01, 0.13, 0.62, (i - 1) * (w - 0.24) / 3, 0.48, 0.06, 0.05); for (const s of [-1, 1]) for (const z of [-0.3, 0.32]) p.cyl(T.dark(), 0.02, 0.035, 0.18, s * (w / 2 - 0.08), 0.09, z, 8);
  p.soft(T.cloth('#c9a35c'), 0.38, 0.36, 0.13, -w * 0.32, 0.7, -0.1, 0.06, -0.3, 0.25); p.hit(w + 0.18, 0.82, 0.55);
}
export function clothTable(p, w, d, col = '#8c1d1f', set = true) { // table under a cloth falling to the floor in folds
  const C = T.cloth(col, 0.5), H = 0.76, n = 96, pos = [], idx = []; p.box(C, w, 0.02, d, 0, H, 0);
  for (let i = 0; i <= n; i++) { // walk round the edge
    const t = i / n * 2 * (w + d), q = t < w ? [t - w / 2, d / 2, 0, 1] : t < w + d ? [w / 2, d / 2 - (t - w), 1, 0] : t < 2 * w + d ? [w / 2 - (t - w - d), -d / 2, 0, -1] : [-w / 2, -d / 2 + (t - 2 * w - d), -1, 0], f = 0.035 + 0.03 * Math.sin(i * 1.31) + 0.018 * Math.sin(i * 0.53);
    pos.push(q[0], H + 0.01, q[1], q[0] + q[2] * f, 0.1 + 0.03 * Math.sin(i * 0.4), q[1] + q[3] * f); if (i < n) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); p.add(g, C);
  if (set) { const W = T.enamel(); for (const s of [-1, 1]) for (let i = 0; i < Math.max(1, Math.round(w / 0.75)); i++) { const x = -w / 2 + (i + 0.5) * w / Math.max(1, Math.round(w / 0.75)); p.turn(W, [[0.0, H + 0.012], [0.08, H + 0.014], [0.125, H + 0.03], [0.12, H + 0.032], [0.0, H + 0.02]], x, s * (d / 2 - 0.19), 20); for (const q of [-1, 1]) p.box(T.silver(), 0.012, 0.004, 0.19, x + q * 0.165, H + 0.014, s * (d / 2 - 0.19)); p.turn(memo('glass', () => new THREE.MeshPhysicalMaterial({ color: '#dfe9ec', roughness: 0.05, transparent: true, opacity: 0.35 })), [[0.03, H + 0.012], [0.004, H + 0.02], [0.004, H + 0.08], [0.035, H + 0.11], [0.032, H + 0.18]], x + 0.13, s * (d / 2 - 0.36), 12); } }
  p.hit(w + 0.06, d + 0.06, H);
}
export function sideboard(p, w = 2.4) {
  const W = T.dark(), B = T.brass(); p.box(W, w, 0.06, 0.56, 0, 0.98, 0.28); p.box(W, w - 0.08, 0.24, 0.5, 0, 0.83, 0.27); p.box(W, w - 0.02, 0.09, 0.54, 0, 0.05, 0.28); p.box(W, w - 0.1, 0.65, 0.42, 0, 0.42, 0.23);
  const n = Math.round(w / 0.6); for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * w / n; p.box(T.mahog(), w / n - 0.14, 0.5, 0.03, x, 0.42, 0.45); p.box(W, w / n - 0.26, 0.36, 0.02, x, 0.42, 0.47); p.ball(B, 0.016, x + w / n * 0.38, 0.45, 0.48); p.box(T.mahog(), w / n - 0.08, 0.15, 0.02, x, 0.83, 0.53); p.ball(B, 0.018, x, 0.83, 0.555); }
  for (let i = 0; i <= n; i++) p.turn(W, [[0.04, 0.1], [0.022, 0.2], [0.034, 0.4], [0.045, 0.5], [0.022, 0.64], [0.04, 0.7]], -w / 2 + 0.03 + i * (w - 0.06) / n, 0.49, 10); p.hit(w, 0.58, 1, 0, 0.29);
}
export function clock(p) { // longcase clock
  const W = T.mahog(), face = memo('clock', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#efe5cc'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#a57c34'; g.lineWidth = 6; g.beginPath(); g.arc(128, 128, 118, 0, 7); g.stroke(); g.fillStyle = '#1d140c'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 6); g.fillText(t, 0, -95); g.restore(); }); g.lineWidth = 7; g.strokeStyle = '#1d140c'; for (const [a, l] of [[0.87 + 4 * Math.PI / 12 * 0, 50], [4.19, 82]]) { g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * l, 128 - Math.cos(a) * l); g.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.4, clearcoat: 1 }); });
  p.box(W, 0.52, 0.55, 0.28, 0, 0.28, 0.14); p.box(W, 0.36, 1.0, 0.22, 0, 1.05, 0.12); p.box(T.dark(), 0.24, 0.8, 0.02, 0, 1.05, 0.235); p.box(W, 0.52, 0.52, 0.28, 0, 1.81, 0.14); p.box(W, 0.6, 0.06, 0.33, 0, 1.56, 0.16); p.box(W, 0.6, 0.06, 0.33, 0, 2.08, 0.16);
  p.add(new THREE.CircleGeometry(0.19, 28), face, 0, 1.82, 0.285); for (const s of [-1, 1]) { p.cyl(T.brass(), 0.016, 0.016, 0.42, s * 0.23, 1.81, 0.285, 8); p.ball(T.brass(), 0.035, s * 0.22, 2.16, 0.16); } p.ball(T.brass(), 0.04, 0, 2.17, 0.16); p.hit(0.54, 0.32, 2, 0, 0.16);
}
export function stag(p, s = 1) { // mounted stag's head on an oak shield
  p.add(new THREE.ExtrudeGeometry(new THREE.Shape([V2(-0.2 * s, 0.22 * s), V2(-0.17 * s, -0.12 * s), V2(0, -0.32 * s), V2(0.17 * s, -0.12 * s), V2(0.2 * s, 0.22 * s)]), { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), T.dark());
  const H = T.hide(), tube = (pts, r, m, taper = 0.4) => { const c = new THREE.CatmullRomCurve3(pts.map((q) => new THREE.Vector3(...q).multiplyScalar(s))), g = new THREE.TubeGeometry(c, 12, r * s, 8), a = g.attributes.position; const v = new THREE.Vector3(); for (let i = 0; i <= 12; i++) { const o = c.getPointAt(i / 12), k = 1 - (1 - taper) * i / 12; for (let j = 0; j <= 8; j++) { const q = i * 9 + j; v.fromBufferAttribute(a, q).sub(o).multiplyScalar(k).add(o); a.setXYZ(q, v.x, v.y, v.z); } } g.computeVertexNormals(); p.add(g, m); };
  tube([[0, -0.12, 0.0], [0, -0.02, 0.14], [0, 0.12, 0.24], [0, 0.2, 0.3]], 0.13, H, 0.6); tube([[0, 0.24, 0.24], [0, 0.2, 0.36], [0, 0.12, 0.5], [0, 0.09, 0.56]], 0.088, H, 0.5); p.ball(T.dark(), 0.036 * s, 0, 0.09 * s, 0.565 * s);
  for (const k of [-1, 1]) {
    p.ball(H, 0.05 * s, k * 0.13 * s, 0.25 * s, 0.24 * s, 1.7, 0.55, 0.7); p.ball(T.dark(), 0.014 * s, k * 0.065 * s, 0.2 * s, 0.37 * s);
    const B = T.bone(); tube([[k * 0.04, 0.27, 0.27], [k * 0.16, 0.42, 0.2], [k * 0.3, 0.6, 0.18], [k * 0.27, 0.82, 0.24], [k * 0.2, 0.94, 0.3]], 0.019, B);
    for (const [a, b] of [[[0.06, 0.31, 0.26], [0.1, 0.38, 0.45]], [[0.14, 0.4, 0.21], [0.2, 0.48, 0.4]], [[0.29, 0.58, 0.18], [0.36, 0.7, 0.32]], [[0.28, 0.76, 0.22], [0.4, 0.92, 0.22]]]) tube([[k * a[0], a[1], a[2]], [k * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 0.02, (a[2] + b[2]) / 2 + 0.03], [k * b[0], b[1], b[2]]], 0.014, B, 0.25);
  }
}
export const PAINTINGS = []; // every framed picture in the castle, for tools/gen_paintings.mjs
// `id` names its picture, public/paintings/<id>.jpg; `s` is the painted scene it had to begin with
export function painting(p, w, h, s, id, wide = 0.09) {
  PAINTINGS.push({ id, w, h, s });
  const g = new THREE.PlaneGeometry(w, h); p.add(g, picture(id, w, h, s), 0, 0, 0.03); const G = T.gilt();
  const f = new THREE.Shape([V2(-w / 2 - wide, -h / 2 - wide), V2(w / 2 + wide, -h / 2 - wide), V2(w / 2 + wide, h / 2 + wide), V2(-w / 2 - wide, h / 2 + wide)]); f.holes.push(new THREE.Path([V2(-w / 2, -h / 2), V2(w / 2, -h / 2), V2(w / 2, h / 2), V2(-w / 2, h / 2)]));
  p.add(new THREE.ExtrudeGeometry(f, { depth: 0.035, bevelSize: 0.02, bevelThickness: 0.025, bevelSegments: 3, bevelOffset: -0.02 }), G);
}
export function tapestry(p, w, h) { p.box(T.dark(), w + 0.2, 0.04, 0.04, 0, h / 2 + 0.03, 0.05); const g = new THREE.PlaneGeometry(w, h, 24, 1), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, 0.045 + Math.sin(a.getX(i) * 9) * 0.012 * (a.getY(i) < 0 ? 1 : 0.2)); g.computeVertexNormals(); p.add(g, verdure(1)); }
export function rug(p, w, d, s = 5, field, border) { const g = new THREE.BoxGeometry(w, 0.012, d); p.add(g, persian(field, border, undefined, s), 0, 0.012, 0); const c = T.cloth('#d8c8a0'); for (const k of [-1, 1]) p.box(c, 0.07, 0.008, d - 0.02, k * (w / 2 + 0.03), 0.008, 0); }
export function radiator(p, w = 1.1) { const n = Math.round(w / 0.075), I = surface('metal', { color: '#6d675e', roughness: 0.7, metalness: 0.5 }); for (let i = 0; i < n; i++) for (const z of [0.08, 0.16]) p.soft(I, 0.062, 0.68, 0.07, (i - (n - 1) / 2) * 0.075, 0.42, z, 0.03); p.cyl(T.brass(), 0.012, 0.012, 0.2, w / 2 + 0.05, 0.1, 0.12, 8); p.hit(w, 0.24, 0.75, 0, 0.12); }
export function mirror(p, w, h) { p.add(new THREE.PlaneGeometry(w, h), mirrorM(), 0, 0, 0.03); for (const s of [-1, 1]) { p.soft(T.gilt(), 0.09, h + 0.16, 0.06, s * (w / 2 + 0.03), 0, 0.03, 0.02); p.soft(T.gilt(), w + 0.16, 0.09, 0.06, 0, s * (h / 2 + 0.03), 0.03, 0.02); } p.ball(T.gilt(), 0.12, 0, h / 2 + 0.11, 0.03, 1.8, 0.8, 0.3); }
export function shield(p) { p.add(new THREE.ExtrudeGeometry(new THREE.Shape([V2(-0.16, 0.2), V2(0, 0.16), V2(0.16, 0.2), V2(0.15, -0.06), V2(0, -0.24), V2(-0.15, -0.06)]), { depth: 0.02, bevelSize: 0.015, bevelThickness: 0.015 }), T.iron()); p.box(T.gilt(), 0.22, 0.03, 0.02, 0, 0.02, 0.035, 0, 0, 0.6); }
export function bookcase(p, w = 1.8, h = 2.6) {
  const W = T.dark(), cols = ['#5a1a18', '#24382a', '#2a2f48', '#6b4a22', '#3a2416', '#7a5a34']; p.box(W, w, h, 0.03, 0, h / 2, 0.02); for (const s of [-1, 1]) p.box(W, 0.06, h, 0.36, s * (w / 2 - 0.03), h / 2, 0.18); p.box(W, w + 0.12, 0.1, 0.44, 0, h + 0.03, 0.2); p.box(W, w + 0.06, 0.12, 0.4, 0, 0.06, 0.19);
  for (let y = 0.14, k = 0; y < h - 0.25; y += 0.36, k++) { p.box(W, w - 0.1, 0.03, 0.33, 0, y, 0.18); let x = -w / 2 + 0.08; while (x < w / 2 - 0.13) { const t = 0.026 + rnd() * 0.032, bh = 0.2 + rnd() * 0.1; if (rnd() > 0.05) { const lean = rnd() < 0.05 ? 0.16 : 0; p.box(surface('fabric', { color: cols[Math.floor(rnd() * 6)], scale: 0.3, physical: { clearcoat: 0.2 } }), t, bh, 0.2, x + t / 2, y + 0.015 + bh / 2, 0.2, 0, 0, lean); p.box(T.gilt(), t * 1.01, 0.006, 0.201, x + t / 2, y + 0.015 + bh * 0.82, 0.2, 0, 0, lean); } x += t + 0.002; } }
  p.hit(w, 0.4, h, 0, 0.2, true);
}
export function desk(p) { const W = T.mahog(); p.box(W, 1.6, 0.05, 0.8, 0, 0.76, 0); p.box(T.cloth('#24452f'), 1.4, 0.006, 0.6, 0, 0.787, 0); for (const s of [-1, 1]) { p.box(W, 0.42, 0.7, 0.74, s * 0.56, 0.37, 0); for (let i = 0; i < 3; i++) { p.box(T.dark(), 0.36, 0.19, 0.02, s * 0.56, 0.17 + i * 0.22, 0.375); p.ball(T.brass(), 0.014, s * 0.56, 0.17 + i * 0.22, 0.395); } } p.box(T.enamel(), 0.21, 0.004, 0.3, 0.1, 0.793, 0.05, 0, 0.2); lamp(p, -0.55, 0.785, -0.15); p.hit(1.6, 0.8, 0.8); }
export function bed(p, cover = '#8b2b2a') { // brass and iron bedstead
  const B = T.brass(), I = T.iron(), end = (z, h) => { for (const s of [-1, 1]) { p.cyl(I, 0.025, 0.025, h, s * 0.72, h / 2, z, 12); p.ball(B, 0.045, s * 0.72, h + 0.03, z); } p.cyl(B, 0.018, 0.018, 1.44, 0, h - 0.06, z, 10, 0, 0, Math.PI / 2); p.cyl(I, 0.015, 0.015, 1.44, 0, 0.5, z, 10, 0, 0, Math.PI / 2); for (let i = 1; i < 9; i++) p.cyl(i % 2 ? I : B, 0.009, 0.009, h - 0.56, -0.72 + i * 0.16, 0.5 + (h - 0.56) / 2, z, 8); };
  end(-1.02, 1.35); end(1.02, 0.95); p.box(I, 1.4, 0.08, 2.0, 0, 0.34, 0); p.soft(T.cloth('#ece4d2'), 1.42, 0.26, 1.98, 0, 0.5, 0, 0.1); p.soft(T.cloth(cover, 0.5), 1.56, 0.2, 1.36, 0, 0.58, 0.3, 0.09); p.soft(T.cloth('#d9c79e', 0.4), 1.58, 0.1, 0.34, 0, 0.67, -0.36, 0.045); for (const s of [-1, 1]) p.soft(T.cloth('#f3eee2'), 0.6, 0.16, 0.4, s * 0.34, 0.72, -0.74, 0.075, 0.18); p.hit(1.5, 2.08, 0.62);
}
export function wardrobe(p) { const W = T.mahog(); p.box(W, 1.4, 2.1, 0.55, 0, 1.1, 0.28); p.box(W, 1.54, 0.12, 0.64, 0, 2.2, 0.3); p.box(W, 1.46, 0.14, 0.6, 0, 0.07, 0.29); for (const s of [-1, 1]) { p.box(T.dark(), 0.58, 1.6, 0.02, s * 0.33, 1.2, 0.56); p.box(W, 0.44, 1.4, 0.02, s * 0.33, 1.2, 0.575); p.ball(T.brass(), 0.016, s * 0.06, 1.15, 0.59); } p.add(new THREE.PlaneGeometry(0.4, 1.3), mirrorM(), 0.33, 1.2, 0.588); p.hit(1.4, 0.6, 2.2, 0, 0.3, true); }
export function bath(p) { const E = T.enamel(), B = T.brass(), g = new THREE.LatheGeometry([V2(0, 0.17), V2(0.28, 0.18), V2(0.37, 0.3), V2(0.4, 0.58), V2(0.44, 0.61), V2(0.44, 0.585), V2(0.42, 0.57), V2(0.4, 0.3)].concat([V2(0.36, 0.58), V2(0.33, 0.3), V2(0.24, 0.21), V2(0, 0.2)].slice(1)), 40); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const z = a.getZ(i); a.setZ(i, z + Math.sign(z) * Math.min(0.45, Math.abs(z) * 6)); } g.computeVertexNormals(); p.add(g, E); p.cyl(memo('water', () => new THREE.MeshPhysicalMaterial({ color: '#9fc4c8', roughness: 0.05, clearcoat: 1 })), 0.3, 0.3, 0.001, 0, 0.45, 0, 24); for (const z of [-0.38, 0.38]) p.cyl(memo('water'), 0.3, 0.3, 0.001, 0, 0.4495, z, 24); p.box(memo('water'), 0.6, 0.001, 0.76, 0, 0.449, 0); for (const x of [-0.24, 0.24]) for (const z of [-0.58, 0.58]) { p.ball(B, 0.05, x, 0.05, z); p.cyl(B, 0.03, 0.05, 0.16, x, 0.13, z, 8); } for (const s of [-1, 1]) p.cyl(B, 0.014, 0.014, 0.75, s * 0.08, 0.38, -0.98, 8); p.box(B, 0.26, 0.04, 0.05, 0, 0.76, -0.95); p.hit(0.9, 1.8, 0.6); }
export function basin(p) { const E = T.enamel(); p.turn(E, [[0.14, 0], [0.09, 0.1], [0.08, 0.6], [0.2, 0.74], [0.27, 0.84], [0.25, 0.85], [0.17, 0.77], [0, 0.74]], 0, 0.28, 24); for (const s of [-1, 1]) p.cyl(T.brass(), 0.012, 0.012, 0.12, s * 0.09, 0.9, 0.06, 8); p.hit(0.5, 0.52, 0.85, 0, 0.27); }
export function piano(p) { const W = T.dark(); p.box(W, 1.5, 1.22, 0.4, 0, 0.62, 0.22); p.box(W, 1.56, 0.05, 0.48, 0, 1.25, 0.24); p.box(W, 1.5, 0.12, 0.3, 0, 0.66, 0.52); p.box(T.candle(), 1.32, 0.02, 0.15, 0, 0.73, 0.58); for (let i = 0; i < 36; i++) if (![2, 6].includes(i % 7)) p.box(T.soot(), 0.018, 0.02, 0.09, -0.64 + i * 0.0365, 0.745, 0.55); for (const s of [-1, 1]) { p.leg(W, s * 0.7, 0.62, 0.6); p.cyl(T.brass(), 0.01, 0.01, 0.14, s * 0.6, 0.98, 0.5, 8); candle(p, s * 0.6, 1.03, 0.5, 0.12); } p.box(T.enamel(), 0.42, 0.28, 0.01, 0, 0.98, 0.46, -0.2); p.hit(1.55, 0.7, 1.25, 0, 0.35); }
export function sideTable(p, r = 0.3) { p.turn(T.mahog(), [[0.18, 0], [0.16, 0.05], [0.04, 0.1], [0.05, 0.3], [0.03, 0.55], [0.06, 0.64], [r, 0.66], [r, 0.69], [0, 0.69]], 0, 0, 24); p.hit(r * 1.8, r * 1.8, 0.7); }
export function settle(p, w = 1.7) { const W = T.dark(); p.box(W, w, 0.06, 0.48, 0, 0.45, 0.26); p.box(W, w, 0.38, 0.4, 0, 0.24, 0.24); p.box(W, w, 0.8, 0.05, 0, 0.85, 0.04); for (let i = 0; i < 4; i++) p.box(T.oak(), w / 4 - 0.08, 0.5, 0.02, -w / 2 + (i + 0.5) * w / 4, 0.86, 0.07); for (const s of [-1, 1]) { p.box(W, 0.06, 0.7, 0.5, s * w / 2, 0.4, 0.27); p.box(W, 0.08, 0.05, 0.52, s * w / 2, 0.76, 0.27); } p.hit(w + 0.08, 0.52, 0.5, 0, 0.26); }

// gilded lantern chandelier with sprays of leaves (Great Hall)
export function lantern(K, px, pz, y, top) {
  const p = put(K, px, pz, y), G = T.gilt(); p.cyl(T.iron(), 0.012, 0.012, top - y - 1.1, 0, 1.1 + (top - y - 1.1) / 2, 0, 6);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, c = Math.cos(a), s = Math.sin(a), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.05, -0.55], [0.16, -0.25], [0.21, 0.15], [0.17, 0.55], [0.05, 1.05]].map(([r, h]) => new THREE.Vector3(c * r, h, s * r))), 14, 0.011, 6); p.add(g, G); for (const [h, l, t] of [[0.6, 0.38, 0.75], [0.2, 0.3, 0.95], [-0.3, 0.24, 2.3]]) { const f = new THREE.ConeGeometry(0.035, l, 4); f.scale(1, 1, 0.25); f.translate(0, l / 2, 0); f.rotateX(t); f.rotateY(a + h); p.add(f, G, Math.sin(a + h) * 0.17, h, Math.cos(a + h) * 0.17); } }
  for (const [h, r] of [[-0.3, 0.17], [0.15, 0.22], [0.55, 0.18]]) p.add(new THREE.TorusGeometry(r, 0.014, 6, 28), G, 0, h, 0, Math.PI / 2); for (let i = 0; i < 5; i++) { const a = i * 1.257; candle(p, Math.cos(a) * 0.09, -0.12, Math.sin(a) * 0.09, 0.2); } p.ball(G, 0.05, 0, -0.62, 0);
  p.light(0, -0.2, 0, '#ffbe74', 22, 15);
}
export function ringLight(K, px, pz, y, top, r = 0.42, i = 9) { // wrought-iron ring of candles
  const p = put(K, px, pz, y), I = T.iron(); p.add(new THREE.TorusGeometry(r, 0.018, 6, 32), I, 0, 0, 0, Math.PI / 2); for (let k = 0; k < 3; k++) { const a = k * 2.094, L = Math.hypot(r, 0.6); const g = new THREE.CylinderGeometry(0.007, 0.007, L, 6); g.rotateZ(Math.atan2(r, 0.6)); g.translate(r / 2, 0.3, 0); g.rotateY(a); p.add(g, I); }
  p.cyl(I, 0.01, 0.01, Math.max(0.05, top - y - 0.6), 0, 0.6 + (top - y - 0.6) / 2, 0, 6); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; p.cyl(I, 0.035, 0.035, 0.012, Math.cos(a) * r, 0.03, Math.sin(a) * r, 10); candle(p, Math.cos(a) * r, 0.035, Math.sin(a) * r, 0.14); } p.light(0, 0.0, 0, '#ffbd78', i, 10);
}
export function sconce(p, light = true) { p.soft(T.brass(), 0.09, 0.22, 0.02, 0, 0, 0.015, 0.01); for (const s of [-1, 1]) { p.add(new THREE.TorusGeometry(0.07, 0.008, 6, 14, Math.PI), T.brass(), s * 0.07, 0, 0.09, 0, 0, Math.PI); candle(p, s * 0.14, 0.01, 0.09, 0.12); } if (light) p.light(0, 0.3, 0.75, '#ffb464', 3, 7); }

// ---------------------------------------------------------------- hearths
export function hearth(F, px, y, { w = 1.75, h = 1.45, mat = T.marble(), garland = true, fire = true } = {}) {
  const p = on(F, px, y), K = F.K, iw = w * 0.56, ih = h * 0.62;
  for (const s of [-1, 1]) { p.box(mat, (w - iw) / 2, h - 0.12, 0.26, s * (iw / 2 + (w - iw) / 4), (h - 0.12) / 2, 0.13); p.box(mat, (w - iw) / 2 - 0.1, h - 0.5, 0.04, s * (iw / 2 + (w - iw) / 4), h * 0.42, 0.27); p.box(mat, (w - iw) / 2 + 0.05, 0.16, 0.33, s * (iw / 2 + (w - iw) / 4), 0.08, 0.15); }
  p.box(mat, iw + 0.02, h - ih - 0.12, 0.26, 0, ih + (h - ih - 0.12) / 2, 0.13); p.box(mat, iw * 0.8, 0.14, 0.04, 0, (ih + h) / 2 - 0.05, 0.27); p.box(mat, w + 0.08, 0.05, 0.34, 0, h - 0.15, 0.17); p.box(mat, w + 0.2, 0.06, 0.42, 0, h - 0.03, 0.2); p.box(T.flags(), w + 0.4, 0.05, 0.62, 0, 0.02, 0.44);
  const S = T.soot(); p.box(S, iw, ih, 0.02, 0, ih / 2, 0.012); for (const s of [-1, 1]) p.box(S, 0.02, ih, 0.25, s * (iw / 2 - 0.01), ih / 2, 0.125); p.box(S, iw, 0.02, 0.25, 0, ih - 0.01, 0.125);
  const I = T.iron(); for (let i = 0; i < 4; i++) p.box(I, iw * 0.8, 0.018, 0.018, 0, 0.16 + i * 0.055, 0.27); for (const s of [-1, 1]) { p.box(I, 0.03, 0.36, 0.03, s * iw * 0.41, 0.18, 0.27); p.ball(T.brass(), 0.035, s * iw * 0.41, 0.39, 0.27); }
  if (fire) {
    for (let i = 0; i < 9; i++) p.ball(i % 3 ? ember() : S, 0.05 + rnd() * 0.03, (rnd() - 0.5) * iw * 0.65, 0.2 + rnd() * 0.05, 0.12 + rnd() * 0.1); for (let i = 0; i < 3; i++) p.cyl(surface('bark', { object: true, scale: 0.2 }), 0.045, 0.04, iw * 0.65, 0, 0.28 + i * 0.04, 0.13 + (i % 2) * 0.06, 9, 0, (i - 1) * 0.25, Math.PI / 2);
    const G = new THREE.Group(), m = memo('fire', () => new THREE.MeshBasicMaterial({ map: flameMap(), color: new THREE.Color('#ffffff').multiplyScalar(2.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })), fl = [];
    for (let i = 0; i < 9; i++) { const q = new THREE.PlaneGeometry(iw * 0.34, 0.5); q.translate(0, 0.25, 0); const f = new THREE.Mesh(q, m); f.position.set((i / 8 - 0.5) * iw * 0.58, 0.2, 0.08 + (i % 3) * 0.05); f.userData.s = 0.65 + rnd() * 0.5 * (1 - Math.abs(i / 4 - 1) * 0.5); G.add(f); fl.push(f); }
    const l = new THREE.PointLight('#ff8a34', 7, 8, 1.6); l.position.set(0, 0.65, 0.8); G.add(l); G.applyMatrix4(new THREE.Matrix4().makeTranslation(K.ox, K.oy, K.oz).multiply(p.m)); K.B.scene.add(G); K.B.animated.push(G); K.fires.push(new THREE.Vector3(K.ox + p.x, K.oy + y + 0.5, K.oz + p.z));
    G.userData.update = (t) => { fl.forEach((f, i) => { f.scale.y = f.userData.s * (1 + Math.sin(t * (7 + i * 1.7) + i) * 0.22); f.scale.x = 1 + Math.sin(t * 7 + i * 2) * 0.15; f.rotation.z = Math.sin(t * 5 + i) * 0.08; }); l.intensity = 7 + Math.sin(t * 17) * 0.9 + Math.sin(t * 29) * 0.6; };
  }
  if (garland) { swag(p, -w / 2 - 0.05, w / 2 + 0.05, h - 0.02, 0.38, 0.16); for (const s of [-1, 1]) stocking(p, s * w * 0.27, h - 0.1, 0.42, s < 0 ? '#a31c22' : '#2c5f36'); }
  p.hit(w + 0.1, 0.4, h, 0, 0.2);
  return p;
}
const stocking = (p, x, y, z, c) => { p.soft(T.cloth(c, 0.2), 0.14, 0.34, 0.06, x, y - 0.2, z, 0.028); p.soft(T.cloth(c, 0.2), 0.22, 0.12, 0.06, x + 0.05, y - 0.39, z, 0.028); p.soft(T.cloth('#f2ede2', 0.15), 0.17, 0.09, 0.08, x, y - 0.04, z, 0.028); };
// soft tongue of fire
function flameMap() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'), d = g.createImageData(64, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const t = 1 - y / 127, u = (x - 31.5) / 31.5 - Math.sin(t * 5) * 0.16 * t, w = 0.62 * Math.pow(1 - t, 0.75) * (0.55 + 0.9 * Math.min(1, t * 5)), k = Math.max(0, 1 - Math.abs(u) / (w + 0.001)), a = Math.pow(k, 1.2) * Math.min(1, t * 7) * (1 - t * 0.6), i = (y * 64 + x) * 4; d.data[i] = 255; d.data[i + 1] = 60 + 150 * Math.pow(k, 1.3) * (1 - t * 0.65); d.data[i + 2] = 10 + 80 * k * k * (1 - t); d.data[i + 3] = 255 * a; }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// evergreen garland with berries and warm fairy lights, sagging between two points
export function swag(p, x0, x1, y, z, sag = 0.2) {
  const n = Math.max(6, Math.round(Math.abs(x1 - x0) / 0.1)), N = foliage('needles', '#bfd8b8'), b = memo('berry', () => new THREE.MeshPhysicalMaterial({ color: '#b3121b', roughness: 0.2, clearcoat: 1 }));
  for (let i = 0; i <= n; i++) { const t = i / n, x = x0 + (x1 - x0) * t, h = y - Math.sin(t * Math.PI) * sag; p.add(new THREE.PlaneGeometry(0.3, 0.2), N, x, h, z, rnd() * 0.8 - 0.4, 0, rnd() - 0.5); p.add(new THREE.PlaneGeometry(0.28, 0.18), N, x, h, z, 1.2, 0, rnd() - 0.5); if (i % 3 === 1) p.ball(b, 0.018, x + 0.03, h, z + 0.05); if (i % 2) p.ball(flame(), 0.009, x - 0.02, h + 0.02, z + 0.06); }
}
export function presents(K, px, pz, y, n = 4) { for (let i = 0; i < n; i++) { const g = makePresent(0.26 + rnd() * 0.18, i + n); g.position.set(K.ox + X(px) + (rnd() - 0.5) * 0.9, K.oy + y, K.oz + Z(pz) + (rnd() - 0.5) * 0.9); g.rotation.y = rnd() * 3; K.B.scene.add(g); } }

// ---------------------------------------------------------------- joinery
export function leaf(p, w, h, mat = T.mahog(), z = 0.025) { // panelled door lying in the local xy plane, hinged at x = 0
  p.box(mat, w, h, 0.045, w / 2, h / 2, 0); const t = 0.012;
  for (const s of [-1, 1]) for (const [a, b] of [[0.1, 0.4], [0.47, 0.93]]) for (const c of [0.28, 0.72]) { p.box(mat, w * 0.33, h * (b - a), t, w * c, h * (a + b) / 2, s * (z + 0.004)); p.box(mat, w * 0.22, h * (b - a) - 0.13, t, w * c, h * (a + b) / 2, s * (z + 0.013)); }
  for (const s of [-1, 1]) p.ball(T.brass(), 0.03, w - 0.07, h * 0.43, s * 0.065);
}
// A door that opens, in an opening of wall face F centred at u: shut at depth `at` behind the face, opening to the
// face's side (`dir` 1) or away from it (-1). `side` is the hinge's end of the opening; `two` makes a pair of leaves.
const doorWood = (c) => surface('oakgrain', { color: c, scale: 1.2, roughness: 1, object: true, physical: { clearcoat: 0.35, clearcoatRoughness: 0.35 } });
export function door(F, u, y, w, h, { side = 1, two = false, dir = 1, at = 0.03, color = '#5b3d2a', mat = doorWood(color), name = 'the door', always = false } = {}) {
  const K = F.K, [ax, az] = F.pt(0, 0), [bx, bz] = F.pt(1, 0), ux = bx - ax, uz = bz - az, ang = (x, z) => Math.atan2(-z, x), lw = two ? w / 2 - 0.009 : w - 0.012;
  const D = addDoor(K.B, { y: K.oy + y, h, name,
    leaves: (two ? [-1, 1] : [side]).map((s) => { const [x, z] = F.pt(u + s * (w / 2 - 0.006), -at), a = ang(-s * ux, -s * uz), o = ang(dir * F.nx, dir * F.nz); return { at: [K.ox + x, K.oz + z], w: lw, shut: a, swing: Math.atan2(Math.sin(o - a), Math.cos(o - a)) * 0.98 }; }),
    build(g) {
      const by = new Map(), take = { add(geo, m, m4) { geo = geo.index ? geo.toNonIndexed() : geo; geo.applyMatrix4(m4); by.has(m) ? by.get(m).push(geo) : by.set(m, [geo]); } };
      leaf(new Prop(take, 0, 0.008, 0), lw, h - 0.014, mat);
      for (const [m, geos] of by) { const o = new THREE.Mesh(mergeGeometries(geos), m); o.castShadow = always; o.receiveShadow = true; g.add(o); }
    } });
  if (!always) K.inside.push(...D.groups);
  return D;
}
export function architrave(F, u, y, w, h, mat = T.mahog(), t = 0.17) {
  for (const s of [-1, 1]) { F.box(mat, u + s * (w / 2 + t / 2) - t / 2, u + s * (w / 2 + t / 2) + t / 2, y, y + h, 0, 0.04); F.box(mat, u + s * (w / 2 + t * 0.78) - 0.03, u + s * (w / 2 + t * 0.78) + 0.03, y, y + h + t * 0.8, 0.03, 0.065); }
  F.box(mat, u - w / 2 - t, u + w / 2 + t, y + h, y + h + t, 0, 0.04); F.mould(mat, u - w / 2 - t - 0.05, u + w / 2 + t + 0.05, y + h + t + 0.03, 0.09, 0.11);
}
// a sash window seen from inside: splayed panelled ingoes, frosted night glass, seat board and curtains
export function nightWindow(F, u, y, w, h, { arch = 'flat', d = 0.5, cols = 2, rows = 2, curtain = '#7a1f22', wood = T.white(), meet = true, mullions = 0, floor = null } = {}) {
  const s = 0.13, p = headPts(u, y, w + 2 * s, h, arch); F.holes.push(p); F.reveal(wood, p, 0, -d, -s);
  F.glass(nightGlass(), headPts(u, y, w + 0.06, h, arch), -d + 0.02); F.sash(u, y, w, h, arch, -d + 0.1, { cols, rows, meet, mat: wood }); for (let i = 1; i <= mullions; i++) { const x = u - w / 2 + i * w / (mullions + 1); F.box(wood, x - 0.06, x + 0.06, y, y + h - (arch === 'flat' ? 0 : w * 0.04), -d + 0.02, -d + 0.18); }
  if (arch === 'flat') architrave(F, u, y, w + 2 * s, h, wood, 0.12); F.box(wood, u - w / 2 - s - 0.12, u + w / 2 + s + 0.12, y - 0.05, y, -0.05, 0.09);
  if (curtain) { const C = T.cloth(curtain, 0.6), top = y + h + 0.3, bot = floor ?? y - 0.35, hw = w / 2 + s; F.box(T.brass(), u - hw - 0.3, u + hw + 0.3, top - 0.02, top + 0.015, 0.1, 0.135);
    for (const k of [-1, 1]) { const g = new THREE.PlaneGeometry(0.42, top - bot, 40, 14), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), t = (a.getY(i) + (top - bot) / 2) / (top - bot), pinch = 1 - 0.42 * Math.exp(-(((t - 0.36) / 0.16) ** 2)); a.setXYZ(i, k * 0.21 - (k * 0.21 - x) * pinch, a.getY(i), Math.sin(x * 70) * 0.03 * pinch); } g.computeVertexNormals(); g.translate(u + k * (hw + 0.08), (top + bot) / 2, 0.12); const B = g.clone(); const q = B.index.array; for (let i = 0; i < q.length; i += 3) [q[i], q[i + 1]] = [q[i + 1], q[i]]; B.computeVertexNormals(); F.add(g, C); F.add(B, C); F.box(T.gilt(), u + k * (hw + 0.19) - 0.12, u + k * (hw + 0.19) + 0.12, bot + (top - bot) * 0.36 - 0.02, bot + (top - bot) * 0.36 + 0.02, 0.07, 0.17); } }
}
