// Pika's little wooden sled, and the things along the run that are made of planks and paint.
import * as THREE from 'three';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';

const tube = (pts, r, n = 40) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, 8);

// 1.5 m long, facing +z, on its runners at y = 0; the seat is at y = 0.3
export function makeSled() {
  const g = new THREE.Group();
  const add = (geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const wood = surface('oakgrain', { object: true, color: '#c98f4e', scale: 0.5 }), dark = surface('oakgrain', { object: true, color: '#8a5528', scale: 0.5 });
  const red = mat('#c4242b', { roughness: 0.4 }), iron = mat('#8d949c', { roughness: 0.3, metalness: 0.8 }), rope = mat('#d9c08a', { roughness: 0.95 }), gold = mat('#ffc62e', { roughness: 0.3, metalness: 0.7 });
  for (const s of [-1, 1]) {
    const x = s * 0.27;
    add(tube([[x, 0.03, -0.75], [x, 0.03, 0], [x, 0.03, 0.5], [x, 0.12, 0.76], [x, 0.3, 0.86], [x, 0.42, 0.76], [x, 0.4, 0.66]], 0.028), red);
    add(new THREE.BoxGeometry(0.03, 0.012, 1.28), iron, x, 0.006, -0.12);
    for (const z of [-0.55, -0.05, 0.42]) add(new THREE.BoxGeometry(0.045, 0.24, 0.05), dark, x, 0.15, z);
  }
  for (const z of [-0.55, -0.05, 0.42]) add(new THREE.BoxGeometry(0.62, 0.04, 0.06), dark, 0, 0.255, z);
  for (let i = 0; i < 5; i++) add(new THREE.BoxGeometry(0.115, 0.028, 1.3 - Math.abs(i - 2) * 0.05), wood, (i - 2) * 0.128, 0.288, -0.06);
  add(new THREE.CylinderGeometry(0.022, 0.022, 0.56, 10).rotateZ(Math.PI / 2), dark, 0, 0.4, 0.7);
  // a low back to lean on, painted Pika yellow
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.04, 0.3, 0.04), dark, s * 0.24, 0.43, -0.66).rotation.x = -0.18;
  add(new THREE.BoxGeometry(0.56, 0.13, 0.03), mat('#f3c22c', { roughness: 0.45 }), 0, 0.52, -0.69).rotation.x = -0.18;
  // the rope he steers with, bells, and a lantern on the bow
  add(tube([[-0.24, 0.41, 0.72], [-0.2, 0.44, 0.5], [-0.1, 0.5, 0.3], [0, 0.51, 0.26], [0.1, 0.5, 0.3], [0.2, 0.44, 0.5], [0.24, 0.41, 0.72]], 0.012), rope);
  for (const x of [-0.14, 0, 0.14]) add(new THREE.SphereGeometry(0.03, 12, 8), gold, x, 0.365, 0.72);
  add(new THREE.CylinderGeometry(0.045, 0.045, 0.1, 10), glow('#ffc060', 6), 0.2, 0.47, 0.72);
  add(new THREE.ConeGeometry(0.065, 0.05, 10), iron, 0.2, 0.545, 0.72);
  return g;
}

const board = (w, h, paint) => {
  const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w);
  paint(c.getContext('2d'), c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.55 }));
};
// the arch at the end of the run, w metres wide; it is read by whoever comes from -z
export function makeArch(w) {
  const g = new THREE.Group(), wood = surface('oakgrain', { object: true, color: '#7a4a28', scale: 1 });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 7.5, 12), wood); p.position.set(s * w / 2, 2.75, 0); p.castShadow = true; g.add(p); }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(w + 1, 1.7, 0.2), wood); beam.position.y = 5.8; beam.castShadow = true; g.add(beam);
  const sign = board(w, 1.4, (c, W, H) => {
    c.fillStyle = '#b3202a'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff6e8'; const q = H / 3;
    for (let x = 0; x < W; x += q) for (let k = 0; k < 3; k++) if ((Math.round(x / q) + k) % 2 && (x < W * 0.2 || x > W * 0.78)) c.fillRect(x, k * q, q, q);
    c.fillStyle = '#b3202a'; c.fillRect(W * 0.22, 0, W * 0.56, H); c.fillStyle = '#ffe08a'; c.font = `bold ${H * 0.72}px Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('FINISH', W / 2, H * 0.54);
  });
  sign.position.set(0, 5.8, -0.11); sign.rotation.y = Math.PI; g.add(sign);
  const cols = ['#ff1744', '#ffd600', '#00e5ff', '#76ff03'], n = Math.round(w / 0.7);
  for (let i = 0; i <= n; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow(cols[i % 4], 5)); b.position.set(-w / 2 + (i / n) * w, 4.85 - Math.sin(i / n * Math.PI) * 0.3, -0.15); g.add(b); }
  return g;
}

// a ramp of planks: `len` long and `h` high, rising along +z from the origin
export function makeRamp(len, half, h) {
  const g = new THREE.Group(), n = 16, y = (t) => h * t ** 1.4, plank = surface('planks', { object: true, color: '#b98a55', scale: 1 }), red = mat('#d8262e', { roughness: 0.5, emissive: '#d8262e', emissiveIntensity: 0.25 }), white = mat('#fff4e2', { roughness: 0.5, emissive: '#fff4e2', emissiveIntensity: 0.2 });
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, L = len / n, rise = Math.atan2(y(b) - y(a), L), hi = y(b) + 1.2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 0.07, L * 1.03), plank); p.position.set(0, (y(a) + y(b)) / 2 - 0.035, (a + b) / 2 * len); p.rotation.x = -rise; p.castShadow = p.receiveShadow = true; g.add(p);
    for (const s of [-1, 1]) {
      const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, L * 1.03), i % 2 ? red : white); e.position.set(s * half, (y(a) + y(b)) / 2 + 0.03, (a + b) / 2 * len); e.rotation.x = -rise; g.add(e);
      const w = new THREE.Mesh(new THREE.BoxGeometry(0.08, hi, L), plank); w.position.set(s * (half - 0.05), y(a) - hi / 2, (a + b) / 2 * len); w.castShadow = true; g.add(w);
    }
  }
  return g;
}
