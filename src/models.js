// Procedural models: santa hats, bear security guards, Christmas trees, presents,
// plus loading / preparing the Blender models (Mini Fergs + the Mew Mew sleigh).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { addDetail, surface } from './materials.js';
import { makeConifer } from './flora.js';
import { mergeStatic } from './merge.js';

const matCache = new Map();
export function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0, ...opts });
    // every plain material gets a little real-world surface detail (no perfectly flat CG plastic)
    if (!opts.emissive && !opts.transparent) addDetail(m, opts.metalness > 0.3 ? 0.4 : 1);
    matCache.set(key, m);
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
// (surface() keeps one material for each colour)
function hatVelvet(color = '#b3121b') {
  return surface('fabric', {
    object: true, scale: 0.06, color, normal: 1.2,
    physical: { sheen: 1, sheenColor: new THREE.Color(color).offsetHSL(0, 0, 0.3), sheenRoughness: 0.45, roughness: 0.75 },
  });
}
function hatFur(color = '#f2f0ea') {
  return surface('snow', {
    object: true, scale: 0.12, color, normal: 2.5,
    physical: { sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.8, roughness: 1 },
  });
}
// tufts: pushes a round surface in and out along its normals (points that share a place move together)
function fluffy(geo, k) {
  const p = geo.attributes.position, n = geo.attributes.normal, r = (v) => Math.round(v * 1e4) / 1e4;
  for (let i = 0; i < p.count; i++) {
    const x = r(p.getX(i)), y = r(p.getY(i)), z = r(p.getZ(i));
    const d = k * (Math.sin(x * 47 + z * 31) * Math.sin(y * 43 + x * 29 + 1) + 0.7 * Math.sin(x * 97 + y * 83 + z * 61) + 0.5 * Math.sin(y * 171 - x * 139 + z * 113));
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  geo.computeVertexNormals();
  // the seams of the sphere and the ring: same normal on both sides
  const at = new Map(), m = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const key = `${r(p.getX(i))},${r(p.getY(i))},${r(p.getZ(i))}`; (at.get(key) ?? at.set(key, []).get(key)).push(i); }
  for (const same of at.values()) if (same.length > 1) {
    const v = new THREE.Vector3(); for (const i of same) v.add(new THREE.Vector3().fromBufferAttribute(m, i)); v.normalize();
    for (const i of same) m.setXYZ(i, v.x, v.y, v.z);
  }
  return geo;
}
export function makeSantaHat(size = 1, { velvet, trim } = {}) {
  const g = new THREE.Group();
  const red = hatVelvet(velvet);
  const white = hatFur(trim);
  // a cone that curls over to one side: rings along a line that bends more and more
  const cone = new THREE.CylinderGeometry(1, 1, 1, 20, 18, true), p = cone.attributes.position, line = [];
  for (let i = 0, x = 0, y = 0.06; i <= 18; i++) {
    const u = i / 18, a = 1.05 * u ** 1.6;
    line.push({ x, y, a, r: 0.5 - 0.46 * u ** 0.9 });
    x += Math.sin(a) * 1.16 / 18; y += Math.cos(a) * 1.16 / 18;
  }
  for (let i = 0; i < p.count; i++) {
    const { x, y, a, r } = line[Math.round((p.getY(i) + 0.5) * 18)], s = p.getX(i) * r;
    p.setXYZ(i, x + Math.cos(a) * s, y - Math.sin(a) * s, p.getZ(i) * r);
  }
  cone.computeVertexNormals();
  g.add(mesh(cone, red));
  const tip = line[18];
  g.add(mesh(fluffy(new THREE.SphereGeometry(0.13, 28, 20), 0.013), white, tip.x, tip.y, 0));
  const brim = mesh(fluffy(new THREE.TorusGeometry(0.5, 0.115, 16, 84), 0.016), white, 0, 0.06, 0);
  brim.rotation.x = Math.PI / 2;
  g.add(brim);
  g.scale.setScalar(size);
  return g;
}

// ---------------------------------------------------------------- Present
const presentPalettes = [
  ['#b71c1c', '#e8c25a', 'stripes'], ['#1b5e20', '#d32f2f', 'dots'], ['#0d47a1', '#e0e0e0', 'flakes'],
  ['#4a148c', '#e8c25a', 'stars'], ['#e8c25a', '#b71c1c', 'dots'], ['#f2efe8', '#1b5e20', 'stripes'],
];
const paperCache = new Map();
function wrappingPaper(base, accent, pattern) {
  const key = base + accent + pattern;
  if (paperCache.has(key)) return paperCache.get(key);
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, 256, 256);
  g.fillStyle = accent;
  g.strokeStyle = accent;
  if (pattern === 'stripes') {
    g.lineWidth = 14;
    for (let i = -256; i < 512; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 256, 256); g.stroke(); }
  } else if (pattern === 'dots') {
    for (let y = 16; y < 256; y += 32) for (let x = (y / 32) % 2 ? 32 : 16; x < 256; x += 32) { g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); }
  } else if (pattern === 'flakes') {
    g.lineWidth = 3;
    for (let y = 32; y < 256; y += 64) for (let x = (y / 64) % 2 ? 64 : 32; x < 256; x += 64) {
      for (let k = 0; k < 3; k++) { const a = k * Math.PI / 3; g.beginPath(); g.moveTo(x - Math.cos(a) * 14, y - Math.sin(a) * 14); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); }
    }
  } else {
    for (let y = 32; y < 256; y += 64) for (let x = (y / 64) % 2 ? 64 : 32; x < 256; x += 64) {
      g.beginPath();
      for (let i = 0; i < 10; i++) { const r = i % 2 ? 5 : 13, a = i * Math.PI / 5 - Math.PI / 2; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  paperCache.set(key, m);
  return m;
}
const ribbonCache = new Map();
function ribbonMat(color) {
  if (!ribbonCache.has(color)) {
    ribbonCache.set(color, new THREE.MeshPhysicalMaterial({
      color, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.2, sheen: 1, sheenColor: new THREE.Color(color).multiplyScalar(1.4), sheenRoughness: 0.3,
    }));
  }
  return ribbonCache.get(color);
}
// A tied bow of flat ribbon, for a box of side 1: two loops, two notched tails lying on the lid, and the knot
let bowGeo = null;
function bowGeometry() {
  if (bowGeo) return bowGeo;
  const pos = [], idx = [];
  const band = (line, width, notch = 0) => { // a ribbon along `line` (x, y, sideways), `width(u)` wide
    const n = line.length, base = pos.length / 3;
    line.forEach(([x, y, z], i) => {
      const w = width(i / (n - 1)) / 2, cut = notch && i === n - 1 ? notch : 0;
      for (let j = -2; j <= 2; j++) pos.push(x + (cut ? Math.sign(x) * cut * (Math.abs(j) / 2 - 1) : 0), y + 0.008 * (1 - (j / 2) ** 2), z + (j / 2) * w);
    });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < 4; j++) { const a = base + i * 5 + j; idx.push(a, a + 5, a + 1, a + 1, a + 5, a + 6); }
  };
  for (const side of [1, -1]) {
    const loop = [];
    for (let i = 0; i <= 22; i++) { // a teardrop: out over the top, back underneath
      const a = (i / 22) * Math.PI * 2, r = Math.sin(a / 2);
      loop.push([side * (0.015 + 0.27 * r ** 1.3 * (0.62 + 0.38 * Math.sin(a / 2))), 0.045 + 0.105 * r * (1 + Math.cos(a) * 0.9) * 0.9, side * 0.02 * r]);
    }
    band(loop, (u) => 0.055 + 0.085 * Math.sin(u * Math.PI) ** 0.7);
    const tail = [];
    for (let i = 0; i <= 12; i++) { const u = i / 12; tail.push([side * (0.02 + 0.33 * u), 0.04 * (1 - u) ** 2 + 0.008 + 0.022 * Math.sin(u * Math.PI * 2) ** 2 * (1 - u * 0.5), 0.02 + 0.15 * u * u + 0.05 * u]); }
    band(tail, (u) => 0.05 + 0.06 * Math.min(1, u * 2.5), 0.045);
  }
  const knot = new THREE.SphereGeometry(1, 14, 10).scale(0.045, 0.036, 0.042).translate(0, 0.045, 0), k = knot.attributes.position, base = pos.length / 3;
  for (let i = 0; i < k.count; i++) pos.push(k.getX(i), k.getY(i), k.getZ(i));
  for (const i of knot.index.array) idx.push(base + i);
  bowGeo = new THREE.BufferGeometry();
  bowGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  bowGeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  bowGeo.setIndex(idx); bowGeo.computeVertexNormals();
  return bowGeo;
}
export function makePresent(size = 0.5, paletteIndex = 0) {
  const [box, ribbon, pattern] = presentPalettes[paletteIndex % presentPalettes.length];
  const g = new THREE.Group();
  const s = size;
  const body = new THREE.Mesh(new RoundedBox(s, s * 0.8, s, s * 0.03), wrappingPaper(box, ribbon, pattern));
  body.position.y = s * 0.4;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);
  const rm = ribbonMat(ribbon);
  g.add(mesh(new THREE.BoxGeometry(s * 1.012, s * 0.812, s * 0.14), rm, 0, s * 0.4, 0));
  g.add(mesh(new THREE.BoxGeometry(s * 0.14, s * 0.812, s * 1.012), rm, 0, s * 0.4, 0));
  const bow = mesh(bowGeometry(), rm, 0, s * 0.806, 0);
  bow.scale.setScalar(s);
  bow.rotation.y = 0.45;
  g.add(bow);
  return g;
}

// Box with softly rounded edges (cardboard corners catch the light)
class RoundedBox extends THREE.BoxGeometry {
  constructor(w, h, d, r) {
    super(w, h, d, 6, 6, 6);
    const p = this.attributes.position;
    const v = new THREE.Vector3();
    const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const c = new THREE.Vector3(THREE.MathUtils.clamp(v.x, -hw, hw), THREE.MathUtils.clamp(v.y, -hh, hh), THREE.MathUtils.clamp(v.z, -hd, hd));
      const dlt = v.clone().sub(c);
      if (dlt.lengthSq() > 0) v.copy(c).add(dlt.normalize().multiplyScalar(r));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    this.computeVertexNormals();
  }
}

// ---------------------------------------------------------------- Christmas tree
export function makeChristmasTree(height = 3.2, withLight = true) {
  const g = new THREE.Group();
  // tree stand + skirt
  const stand = mesh(new THREE.CylinderGeometry(0.3, 0.36, 0.22, 20), new THREE.MeshPhysicalMaterial({ color: '#7a0f12', roughness: 0.35, clearcoat: 0.6 }), 0, 0.11, 0);
  g.add(stand);
  const skirt = mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.05, 32), surface('fabric', { object: true, scale: 0.12, color: '#9e1b20', physical: { sheen: 1, sheenColor: new THREE.Color('#ff8080'), sheenRoughness: 0.5 } }), 0, 0.025, 0);
  skirt.receiveShadow = true;
  g.add(skirt);
  const trim = mesh(new THREE.TorusGeometry(1.0, 0.05, 8, 40), hatFur(), 0, 0.05, 0);
  trim.rotation.x = Math.PI / 2;
  g.add(trim);
  const tree = makeConifer(height, { snow: false, variant: 3, density: 1.35, width: 0.95, tint: '#d8ecd0' });
  tree.position.y = 0.12;
  g.add(tree);
  const H = height, base = 0.12;
  const radiusAt = (y) => Math.max(0.05, (1 - (y - base) / H) * H * 0.36 + 0.02);
  // glass baubles: shiny, reflective
  const ornColors = ['#c62828', '#f9a825', '#1565c0', '#8e24aa', '#e0e0e0', '#ef6c00', '#2e7d32'];
  const ornMats = ornColors.map((c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.85, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 }));
  const ornGeo = new THREE.SphereGeometry(1, 16, 12);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < Math.round(26 * H / 3.2); i++) {
    const t = 0.08 + rnd() * 0.8;
    const y = base + t * H;
    const r = radiusAt(y) * (0.8 + rnd() * 0.12);
    const a = rnd() * Math.PI * 2;
    const o = mesh(ornGeo, ornMats[i % ornMats.length], Math.cos(a) * r, y - 0.06, Math.sin(a) * r);
    o.scale.setScalar(0.055 + rnd() * 0.035);
    g.add(o);
  }
  // spiral string of warm fairy lights (one instanced mesh)
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 6, 4), new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffb347', emissiveIntensity: 6 }), 160);
  for (let i = 0; i < 160; i++) {
    const t = i / 160;
    const y = base + 0.15 + t * H * 0.85;
    const r = radiusAt(y) * 0.86;
    const a = t * Math.PI * 2 * 7;
    bulbs.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.cos(a) * r, y - 0.05, Math.sin(a) * r));
  }
  g.add(bulbs);
  // star
  const star = new THREE.Mesh(starGeometry(0.24, 0.1, 0.07), new THREE.MeshStandardMaterial({ color: '#ffe082', emissive: '#ffc400', emissiveIntensity: 4, metalness: 0.6, roughness: 0.3 }));
  star.position.y = base + H + 0.18;
  g.add(star);
  g.userData.star = star;
  if (withLight) {
    const light = new THREE.PointLight('#ffb870', 6, 9, 1.6);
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
// holding a Grinch gun (a sour green blaster with a glowing slime tank)... and, because it
// is Christmas, a Santa hat instead of the black beret. Origin at the feet, facing +Z.
// Every bear shares the geometry of the first one, with each moving part merged to a few meshes.
let bearProto = null;
export function makeBearGuard() {
  if (!bearProto) {
    bearProto = buildBear();
    const { body, legs, head, gun } = bearProto.userData, parts = [...legs, head, gun];
    for (const p of parts) mergeStatic(p);
    mergeStatic(body, parts);
    body.name = 'body'; legs.forEach((l, i) => { l.name = `leg${i}`; }); head.name = 'head'; gun.name = 'gun';
    bearProto.userData = {};
  }
  const g = bearProto.clone(true), at = (n) => g.getObjectByName(n);
  g.userData = { body: at('body'), legs: [at('leg0'), at('leg1')], head: at('head'), gun: at('gun') };
  return g;
}
function buildBear() {
  const g = new THREE.Group();
  const plush = (c) => surface('fabric', {
    object: true, scale: 0.05, color: c, normal: 2.2,
    physical: { sheen: 1, sheenColor: new THREE.Color(c).offsetHSL(0, 0, 0.25), sheenRoughness: 0.55, roughness: 1 },
  });
  const fur = plush('#8a4f24');
  const furLight = plush('#c08550');
  const black = mat('#141414', { roughness: 0.7 });
  const gunMat = mat('#4f9a2c', { roughness: 0.45, metalness: 0.3 });
  const gunDark = mat('#23381c', { roughness: 0.5, metalness: 0.4 });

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

  // Grinch gun, held across the chest (the level swings it forward to aim)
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
  const ammo = mesh(new THREE.BoxGeometry(0.14, 0.15, 0.1), glow('#5dff3a', 1.6), 0.06, -0.13, 0.02);
  gun.add(ammo);
  const nozzle = mesh(new THREE.CylinderGeometry(0.075, 0.03, 0.12, 12), gunMat, 0.82, 0.02, 0);
  nozzle.rotation.z = -Math.PI / 2;
  gun.add(nozzle);
  gun.add(mesh(new THREE.SphereGeometry(0.045, 10, 8), glow('#5dff3a', 4), 0.86, 0.02, 0));
  g.userData.gun = gun;
  for (const sz of [-1, 1]) {
    const leg = mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.3, 6), gunDark, 0.62, -0.14, sz * 0.05);
    leg.rotation.x = sz * 0.25;
    gun.add(leg);
  }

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
      o.receiveShadow = true;
      const src = o.material;
      const m = new THREE.MeshPhysicalMaterial({
        color: src.color, map: src.map, normalMap: src.normalMap, vertexColors: src.vertexColors,
        roughness: Math.max(0.45, src.roughness ?? 0.5), metalness: 0,
        clearcoat: 0.55, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color('#d8ffd0'), sheenRoughness: 0.6,
      });
      addDetail(m, 0.7, 0.25);
      o.material = m;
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
    if (key.startsWith('arm')) c.x = side === 'L' ? b.min.x + (b.max.x - b.min.x) * 0.08 : b.max.x - (b.max.x - b.min.x) * 0.08; // the shoulder
    pivot.position.set(c.x, b.max.y - (b.max.y - b.min.y) * 0.12, c.z);
    root.add(pivot);
    pivot.attach(m);
    limbs[key] = pivot;
  }
  // top of head for the hat
  const box = new THREE.Box3().setFromObject(root);
  const wrapper = normalize(root, h);
  const scale = h / (box.max.y - box.min.y);
  // (behind his eyes, which sit right on top)
  const hat = makeSantaHat(0.3 * h);
  hat.position.set(0.01 * h, h * 0.925, -0.105 * h);
  hat.rotation.set(-0.42, 0, 0.14);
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
