// Procedural models: santa hats, bear security guards, Christmas trees, presents,
// plus loading / preparing the Blender models (Mini Fergs + the Mew Mew sleigh).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts }));
  }
  return matCache.get(key);
}
export function glow(color, intensity = 1.5) {
  return mat(color, { emissive: color, emissiveIntensity: intensity, roughness: 0.4 });
}

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------- Santa hat
export function makeSantaHat(size = 1) {
  const g = new THREE.Group();
  const red = mat('#d32f2f', { roughness: 0.9 });
  const white = mat('#f5f5f5', { roughness: 1 });
  // Cone made of 3 segments so it flops over to one side
  const seg = [
    { r0: 0.5, r1: 0.36, h: 0.42, tilt: 0.12 },
    { r0: 0.36, r1: 0.2, h: 0.38, tilt: 0.45 },
    { r0: 0.2, r1: 0.04, h: 0.36, tilt: 0.85 },
  ];
  let parent = g;
  let y = 0.06;
  for (const s of seg) {
    const piece = new THREE.Group();
    piece.position.y = y;
    piece.rotation.z = -s.tilt * 0.6;
    const cone = mesh(new THREE.CylinderGeometry(s.r1, s.r0, s.h, 18), red, 0, s.h / 2, 0);
    piece.add(cone);
    parent.add(piece);
    parent = piece;
    y = s.h;
  }
  const pom = mesh(new THREE.SphereGeometry(0.13, 14, 10), white, 0, y + 0.02, 0);
  parent.add(pom);
  const brim = mesh(new THREE.TorusGeometry(0.5, 0.12, 10, 28), white, 0, 0.06, 0);
  brim.rotation.x = Math.PI / 2;
  g.add(brim);
  g.scale.setScalar(size);
  return g;
}

// ---------------------------------------------------------------- Present
const presentPalettes = [
  ['#c62828', '#ffd54f'], ['#2e7d32', '#e53935'], ['#1565c0', '#eeeeee'],
  ['#6a1b9a', '#ffd54f'], ['#f9a825', '#c62828'], ['#eeeeee', '#2e7d32'],
];
export function makePresent(size = 0.5, paletteIndex = 0) {
  const [box, ribbon] = presentPalettes[paletteIndex % presentPalettes.length];
  const g = new THREE.Group();
  const s = size;
  g.add(mesh(new THREE.BoxGeometry(s, s * 0.8, s), mat(box, { roughness: 0.5 }), 0, s * 0.4, 0));
  const rm = mat(ribbon, { roughness: 0.35, metalness: 0.3 });
  g.add(mesh(new THREE.BoxGeometry(s * 1.02, s * 0.82, s * 0.16), rm, 0, s * 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(s * 0.16, s * 0.82, s * 1.02), rm, 0, s * 0.4, 0));
  for (const a of [0.7, -0.7]) {
    const loop = mesh(new THREE.TorusGeometry(s * 0.16, s * 0.05, 8, 16), rm, a * s * 0.18, s * 0.86, 0);
    loop.rotation.y = Math.PI / 2;
    loop.rotation.x = a;
    g.add(loop);
  }
  return g;
}

// ---------------------------------------------------------------- Christmas tree
export function makeChristmasTree(height = 3.2, withLight = true) {
  const g = new THREE.Group();
  const trunk = mesh(new THREE.CylinderGeometry(0.12, 0.16, 0.5, 10), mat('#5d4037'), 0, 0.25, 0);
  g.add(trunk);
  const pot = mesh(new THREE.CylinderGeometry(0.32, 0.26, 0.38, 14), mat('#b71c1c', { roughness: 0.4 }), 0, 0.19, 0);
  g.add(pot);
  const green = mat('#1b5e20', { roughness: 0.9 });
  const layers = 4;
  const ornColors = ['#ff1744', '#ffd600', '#2979ff', '#e040fb', '#ffffff', '#ff9100'];
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const r = (1 - t * 0.72) * height * 0.33;
    const h = height * 0.36;
    const y = 0.45 + t * height * 0.68;
    const cone = mesh(new THREE.ConeGeometry(r, h, 18), green, 0, y + h / 2, 0);
    g.add(cone);
    // ornaments around the cone rim
    const n = Math.round(9 - i * 1.6);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + i;
      const c = ornColors[(k + i) % ornColors.length];
      const orn = mesh(new THREE.SphereGeometry(0.07 + 0.02 * (i === 0), 8, 6), glow(c, 0.9), Math.cos(a) * r * 0.9, y + 0.12, Math.sin(a) * r * 0.9);
      g.add(orn);
    }
  }
  // star
  const star = new THREE.Mesh(starGeometry(0.28, 0.12, 0.08), glow('#ffd600', 2.5));
  star.position.y = 0.45 + height * 0.68 + height * 0.36 * 0.75 + 0.22;
  g.add(star);
  g.userData.star = star;
  if (withLight) {
    const light = new THREE.PointLight('#ffcc80', 6, 9, 1.6);
    light.position.y = height * 0.6;
    g.add(light);
    g.userData.light = light;
  }
  return g;
}

export function starGeometry(outer, inner, depth) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const x = Math.cos(a) * r, y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

// ---------------------------------------------------------------- Bear security guard
// Built to resemble the reference picture: a fuzzy brown teddy bear in a black vest
// holding a grey light machine gun with a bipod and a camo ammo box... and, because it
// is Christmas, a Santa hat instead of the black beret. Origin at the feet, facing +Z.
export function makeBearGuard() {
  const g = new THREE.Group();
  const fur = mat('#9a5b2c', { roughness: 1 });
  const furLight = mat('#c58a55', { roughness: 1 });
  const black = mat('#141414', { roughness: 0.7 });
  const gunMat = mat('#4a4d52', { roughness: 0.45, metalness: 0.6 });
  const gunDark = mat('#2b2d31', { roughness: 0.5, metalness: 0.5 });

  const body = new THREE.Group();
  g.add(body);
  g.userData.body = body;

  // legs
  const legs = [];
  for (const sx of [-1, 1]) {
    const leg = new THREE.Group();
    leg.position.set(sx * 0.17, 0.55, 0);
    const l = mesh(new THREE.CapsuleGeometry(0.15, 0.32, 6, 12), fur, 0, -0.27, 0);
    leg.add(l);
    const foot = mesh(new THREE.SphereGeometry(0.17, 12, 10), fur, 0, -0.5, 0.06);
    foot.scale.set(1, 0.6, 1.3);
    leg.add(foot);
    const pad = mesh(new THREE.CircleGeometry(0.1, 12), furLight, 0, -0.5, 0.27);
    leg.add(pad);
    body.add(leg);
    legs.push(leg);
  }
  g.userData.legs = legs;

  // torso: brown with a black vest
  const torso = mesh(new THREE.SphereGeometry(0.4, 18, 14), fur, 0, 0.88, 0);
  torso.scale.set(1, 1.12, 0.85);
  body.add(torso);
  const vest = mesh(new THREE.SphereGeometry(0.415, 18, 14, 0, Math.PI * 2, 0.35, 2.0), black, 0, 0.86, 0.0);
  vest.scale.set(1.0, 1.08, 0.88);
  body.add(vest);

  // head
  const head = new THREE.Group();
  head.position.set(0, 1.42, 0.02);
  body.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.31, 18, 14), fur));
  const muzzle = mesh(new THREE.SphereGeometry(0.15, 14, 10), furLight, 0, -0.07, 0.25);
  muzzle.scale.set(1.15, 0.85, 0.8);
  head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.055, 10, 8), black, 0, -0.02, 0.37);
  nose.scale.set(1.3, 0.85, 0.9);
  head.add(nose);
  for (const sx of [-1, 1]) {
    head.add(mesh(new THREE.SphereGeometry(0.04, 8, 6), black, sx * 0.11, 0.07, 0.27));
    const ear = mesh(new THREE.SphereGeometry(0.1, 10, 8), fur, sx * 0.22, 0.22, -0.02);
    ear.scale.set(1, 1, 0.55);
    head.add(ear);
    const inner = mesh(new THREE.SphereGeometry(0.06, 8, 6), furLight, sx * 0.22, 0.22, 0.03);
    inner.scale.set(1, 1, 0.4);
    head.add(inner);
  }
  const hat = makeSantaHat(0.5);
  hat.position.set(0.02, 0.14, -0.02);
  hat.rotation.set(-0.25, 0, 0.12);
  head.add(hat);
  g.userData.head = head;

  // arms reaching forward to hold the gun
  for (const sx of [-1, 1]) {
    const arm = mesh(new THREE.CapsuleGeometry(0.11, 0.34, 6, 10), fur, sx * 0.36, 0.98, 0.17);
    arm.rotation.x = -1.15;
    arm.rotation.z = sx * 0.35;
    body.add(arm);
  }

  // light machine gun, held across the chest
  const gun = new THREE.Group();
  gun.position.set(0.02, 0.98, 0.42);
  gun.rotation.y = -0.45;
  body.add(gun);
  const receiver = mesh(new THREE.BoxGeometry(0.5, 0.13, 0.12), gunMat);
  gun.add(receiver);
  const rail = mesh(new THREE.BoxGeometry(0.4, 0.03, 0.08), gunDark, 0.05, 0.08, 0);
  gun.add(rail);
  const barrel = mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 8), gunDark, 0.52, 0.02, 0);
  barrel.rotation.z = Math.PI / 2;
  gun.add(barrel);
  const shroud = mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), gunMat, 0.32, 0.02, 0);
  shroud.rotation.z = Math.PI / 2;
  gun.add(shroud);
  const stock = mesh(new THREE.BoxGeometry(0.28, 0.12, 0.07), gunDark, -0.36, -0.03, 0);
  gun.add(stock);
  const butt = mesh(new THREE.BoxGeometry(0.06, 0.2, 0.08), gunDark, -0.5, -0.05, 0);
  gun.add(butt);
  const grip = mesh(new THREE.BoxGeometry(0.06, 0.15, 0.06), gunDark, -0.12, -0.12, 0);
  grip.rotation.z = 0.25;
  gun.add(grip);
  const scope = mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.2, 10), gunDark, 0.0, 0.14, 0);
  scope.rotation.z = Math.PI / 2;
  gun.add(scope);
  const ammo = mesh(new THREE.BoxGeometry(0.14, 0.15, 0.1), mat('#5b6b3a', { roughness: 0.9 }), 0.06, -0.13, 0.02);
  gun.add(ammo);
  for (const sz of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), gunDark, 0.62, -0.14, sz * 0.05);
    leg.rotation.x = sz * 0.25;
    gun.add(leg);
  }

  // Alert icon floating above the head
  const icon = makeTextSprite('!', '#ff1744');
  icon.position.set(0, 2.25, 0);
  icon.visible = false;
  g.add(icon);
  g.userData.icon = icon;
  return g;
}

// ---------------------------------------------------------------- Sprites / labels
export function makeTextSprite(text, color = '#ffffff', opts = {}) {
  const { fontSize = 96, bg = null, width = 128, height = 128, scale = 0.6 } = opts;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (bg) {
    ctx.fillStyle = bg;
    roundRect(ctx, 4, 4, width - 8, height - 8, 24);
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 6; ctx.stroke();
  }
  ctx.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(6, fontSize / 8);
  ctx.strokeStyle = '#000000';
  ctx.strokeText(text, width / 2, height / 2 + 4);
  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sprite.scale.set(scale * (width / height), scale, 1);
  sprite.renderOrder = 999;
  sprite.userData.setText = (t, c = color) => {
    ctx.clearRect(0, 0, width, height);
    ctx.font = `bold ${fontSize}px "Trebuchet MS", sans-serif`;
    ctx.strokeText(t, width / 2, height / 2 + 4);
    ctx.fillStyle = c;
    ctx.fillText(t, width / 2, height / 2 + 4);
    tex.needsUpdate = true;
  };
  return sprite;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// ---------------------------------------------------------------- Blender models
const loader = new GLTFLoader();
const assets = {};

export async function loadAssets(onProgress) {
  const base = import.meta.env.BASE_URL;
  const files = { frog: 'models/minifergs.glb', sleigh: 'models/sleigh.glb' };
  let done = 0;
  await Promise.all(Object.entries(files).map(async ([k, f]) => {
    const gltf = await loader.loadAsync(base + f);
    assets[k] = gltf.scene;
    done++;
    onProgress?.(done / 2);
  }));
}

function normalize(root, targetHeight, { alignAxis = 'y' } = {}) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  const s = targetHeight / size[alignAxis];
  const wrapper = new THREE.Group();
  root.position.set(-center.x, -box.min.y, -center.z);
  const scaler = new THREE.Group();
  scaler.scale.setScalar(s);
  scaler.add(root);
  wrapper.add(scaler);
  wrapper.userData.size = size.clone().multiplyScalar(s);
  return wrapper;
}

// Mini Fergs, height `h`, origin at the feet, facing +Z, wearing a Santa hat.
// Limbs get pivots so we can make him waddle.
export function makeFergs(h = 1) {
  const root = assets.frog.clone(true);
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.material = o.material.clone();
      o.material.roughness = Math.max(0.55, o.material.roughness);
    }
  });
  root.updateMatrixWorld(true);
  const limbs = { armL: null, armR: null, legL: null, legR: null };
  const meshes = [];
  root.traverse((o) => { if (o.isMesh) meshes.push(o); });
  const nameOf = (o) => (o.name + ' ' + (o.parent?.name || '')).toLowerCase();
  const fullBox = new THREE.Box3().setFromObject(root);
  const midX = (fullBox.min.x + fullBox.max.x) / 2;
  for (const m of meshes) {
    const n = nameOf(m);
    const b = new THREE.Box3().setFromObject(m);
    const side = (b.min.x + b.max.x) / 2 > midX ? 'L' : 'R';
    let key = null;
    if (n.includes('arm')) key = 'arm' + side;
    else if (n.includes('leg')) key = 'leg' + side;
    if (!key || limbs[key]) continue;
    const pivot = new THREE.Group();
    const c = b.getCenter(new THREE.Vector3());
    pivot.position.set(c.x, b.max.y - (b.max.y - b.min.y) * 0.12, c.z);
    root.add(pivot);
    pivot.attach(m);
    limbs[key] = pivot;
  }
  // top of head for the hat
  const box = new THREE.Box3().setFromObject(root);
  const wrapper = normalize(root, h);
  const scale = h / (box.max.y - box.min.y);
  const hat = makeSantaHat(0.36 * h);
  hat.position.set(0, h * 0.9, -0.02 * h);
  hat.rotation.set(-0.3, 0, 0.18);
  wrapper.add(hat);
  wrapper.userData.limbs = limbs;
  wrapper.userData.scale = scale;
  wrapper.userData.hat = hat;
  return wrapper;
}

export function animateFergs(fergs, t, speed) {
  const L = fergs.userData.limbs;
  const a = Math.sin(t * 11) * Math.min(1, speed) * 0.6;
  if (L.legL) L.legL.rotation.x = a;
  if (L.legR) L.legR.rotation.x = -a;
  if (L.armL) L.armL.rotation.x = -a * 0.8;
  if (L.armR) L.armR.rotation.x = a * 0.8;
}

// The Mew Mew sleigh, length `len`, facing +Z (the Blender model's bow points +X).
export function makeSleigh(len = 3) {
  const root = assets.sleigh.clone(true);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  const inner = new THREE.Group();
  inner.add(root);
  inner.rotation.y = -Math.PI / 2; // +X -> +Z
  const holder = new THREE.Group();
  holder.add(inner);
  return normalize(holder, len, { alignAxis: 'z' });
}
