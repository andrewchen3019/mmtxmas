// Props shared between levels.
import * as THREE from 'three';
import { mat, glow, makePresent, makeSantaHat } from '../models.js';

export function windowTexture(cols = 6, rows = 12, lit = 0.55, palette = ['#ffd27a', '#ffe9a8', '#ff8a65', '#bfe3ff']) {
  const c = document.createElement('canvas');
  c.width = cols * 16; c.height = rows * 16;
  const g = c.getContext('2d');
  g.fillStyle = '#1b2130';
  g.fillRect(0, 0, c.width, c.height);
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    g.fillStyle = Math.random() < lit ? palette[Math.floor(Math.random() * palette.length)] : '#2a3346';
    g.fillRect(x * 16 + 3, y * 16 + 3, 10, 10);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function skyscraper(B, x, z, w, d, h, base = '#3e4658') {
  const tex = windowTexture(Math.max(2, Math.round(w)), Math.max(3, Math.round(h / 1.2)), 0.5);
  const m = new THREE.MeshStandardMaterial({ color: base, map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.85, roughness: 0.6 });
  B.box(x, 0, z, w, h, d, m);
  // christmas crown on some rooftops
  if (Math.random() < 0.5) {
    const tip = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.25, 3, 8), glow(Math.random() < 0.5 ? '#ff1744' : '#00e676', 1.2));
    tip.position.set(x, h + 1.5, z);
    B.scene.add(tip);
  }
  const roofLight = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), glow('#ff1744', 3));
  roofLight.position.set(x + w * 0.3, h + 0.4, z + d * 0.3);
  B.scene.add(roofLight);
}

export function car(B, x, z, rotY = 0, color = '#c62828') {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.7, 4), mat(color, { metalness: 0.5, roughness: 0.35 }));
  body.position.y = 0.6; body.castShadow = true;
  g.add(body);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 2), mat('#263238', { metalness: 0.6, roughness: 0.2 }));
  cab.position.set(0, 1.2, -0.2);
  g.add(cab);
  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.12, 1.9), mat('#f4f8ff'));
  snow.position.set(0, 1.56, -0.2);
  g.add(snow);
  for (const [wx, wz] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.25, 12), mat('#111'));
    w.rotation.z = Math.PI / 2; w.position.set(wx, 0.35, wz);
    g.add(w);
  }
  for (const sx of [-0.6, 0.6]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.05), glow('#fff8e1', 1));
    l.position.set(sx, 0.7, 2.01);
    g.add(l);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  B.scene.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const hw = (1.8 * c + 4 * s) / 2, hd = (1.8 * s + 4 * c) / 2;
  B.block(x - hw, 0, z - hd, x + hw, 1.5, z + hd, true);
}

export function bench(B, x, z, rotY = 0, y = 0) {
  B.box(x, y, z, rotY ? 0.6 : 2, 0.5, rotY ? 2 : 0.6, '#5d4037');
}

// ---------------------------------------------------------------- furniture
export function sofa(B, x, z, rotY = 0, color = '#8e2430') {
  const g = new THREE.Group();
  const m = mat(color, { roughness: 1 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.45, 0.9), m); seat.position.y = 0.22; g.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.6, 0.25), m); back.position.set(0, 0.6, -0.33); g.add(back);
  for (const sx of [-1.05, 1.05]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.6, 0.9), m); a.position.set(sx, 0.3, 0); g.add(a); }
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.4, 0.15), mat('#2e7d32')); pillow.position.set(-0.6, 0.6, -0.15); pillow.rotation.z = 0.2; g.add(pillow);
  g.traverse((o) => { o.castShadow = true; });
  place(B, g, x, z, rotY, 2.2, 0.9, 0.9);
}
export function table(B, x, z, w = 1.4, d = 0.9, color = '#6d4c41') {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), mat(color)); top.position.y = 0.75; g.add(top);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.75, 0.07), mat(color)); l.position.set(sx * (w / 2 - 0.1), 0.37, sz * (d / 2 - 0.1)); g.add(l);
  }
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.2, 8), mat('#fafafa')); candle.position.set(0, 0.9, 0); g.add(candle);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 4), glow('#ffb300', 3)); flame.position.set(0, 1.02, 0); g.add(flame);
  g.position.set(x, 0, z);
  B.scene.add(g);
  B.block(x - w / 2, 0, z - d / 2, x + w / 2, 0.8, z + d / 2, false);
}
export function bed(B, x, z, rotY = 0, color = '#3949ab') {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.45, 2.2), mat('#5d4037')); frame.position.y = 0.22; g.add(frame);
  const blanket = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.15, 1.6), mat(color, { roughness: 1 })); blanket.position.set(0, 0.5, 0.3); g.add(blanket);
  const pil = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.15, 0.45), mat('#fafafa')); pil.position.set(0, 0.52, -0.8); g.add(pil);
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.12), mat('#4e342e')); head.position.set(0, 0.45, -1.1); g.add(head);
  const stocking = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.08), mat('#c62828')); stocking.position.set(0.5, 0.75, -1.2); g.add(stocking);
  place(B, g, x, z, rotY, 1.6, 2.2, 0.6);
}
export function shelf(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.4), mat('#5d4037')); s.position.y = 1.1; g.add(s);
  const cols = ['#c62828', '#1565c0', '#2e7d32', '#f9a825', '#6a1b9a'];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.35, 0.3), mat(cols[(r + i) % 5])); b.position.set(-0.6 + i * 0.22, 0.35 + r * 0.5, 0.06); g.add(b);
  }
  place(B, g, x, z, rotY, 1.6, 0.4, 2.2, true);
}
export function counter(B, x, z, w, rotY = 0) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.95, 0.7), mat('#eceff1')); c.position.y = 0.47; g.add(c);
  const top = new THREE.Mesh(new THREE.BoxGeometry(w + 0.05, 0.06, 0.75), mat('#37474f')); top.position.y = 0.97; g.add(top);
  const cookies = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), mat('#fafafa')); cookies.position.set(0, 1.02, 0); g.add(cookies);
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.18, 8), mat('#ffffff')); milk.position.set(0.3, 1.09, 0); g.add(milk);
  place(B, g, x, z, rotY, w, 0.7, 1.0);
}
export function fireplace(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.6), mat('#8d4b3a')); body.position.y = 0.7; g.add(body);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.05), mat('#111')); hole.position.set(0, 0.45, 0.31); g.add(hole);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.45, 8), glow('#ff6d00', 3)); fire.position.set(0, 0.35, 0.25); g.add(fire);
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.4, 0.08), mat(i % 2 ? '#2e7d32' : '#c62828')); st.position.set(-0.5 + i * 0.5, 1.1, 0.34); g.add(st);
  }
  const l = new THREE.PointLight('#ff8f00', 3, 6, 1.5); l.position.set(0, 0.6, 0.8); g.add(l);
  place(B, g, x, z, rotY, 1.8, 0.6, 1.4);
  g.userData.update = (t) => { fire.scale.y = 1 + Math.sin(t * 13) * 0.15; l.intensity = 3 + Math.sin(t * 17) * 0.6; };
  B.animated.push(g);
}
export function tv(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.45), mat('#3e2723')); stand.position.y = 0.25; g.add(stand);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.7, 0.06), glow('#3d5afe', 0.5)); screen.position.y = 0.9; g.add(screen);
  place(B, g, x, z, rotY, 1.4, 0.45, 1.25);
}
export function presentPile(B, x, z, n = 3, y = 0) {
  for (let i = 0; i < n; i++) {
    const p = makePresent(0.3 + Math.random() * 0.2, i + 2);
    p.position.set(x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8);
    p.rotation.y = Math.random() * 3;
    B.scene.add(p);
  }
}
export function rug(B, x, z, w, d, color = '#b71c1c') {
  const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(color, { roughness: 1 }));
  r.rotation.x = -Math.PI / 2; r.position.set(x, 0.03, z); r.receiveShadow = true;
  B.scene.add(r);
}
export function ceilingLight(B, x, z, y, color = '#ffe0b2', intensity = 4, dist = 11) {
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), glow(color, 2));
  bulb.position.set(x, y - 0.25, z);
  B.scene.add(bulb);
  const l = new THREE.PointLight(color, intensity, dist, 1.3);
  l.position.set(x, y - 0.5, z);
  B.scene.add(l);
}
export function wreath(B, x, y, z, rotY = 0) {
  const w = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.12, 8, 18), mat('#1b5e20'));
  w.position.set(x, y, z); w.rotation.y = rotY;
  B.scene.add(w);
  const bow = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), glow('#e53935', 0.8));
  bow.position.set(x, y - 0.4, z); B.scene.add(bow);
}

// rotate a prop group and add an axis-aligned collider for its footprint
function place(B, g, x, z, rotY, w, d, h, occlude = false) {
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  B.scene.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  B.block(x - hw, 0, z - hd, x + hw, h, z + hd, occlude);
}

export { makeSantaHat };
