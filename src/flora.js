// Realistic vegetation: fir trees built from hundreds of drooping, needle-textured branch
// sprays around a bark-covered trunk, and dense shrubs made of leaf cards. Geometry is cached
// and shared between instances.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { foliage, surface } from './materials.js';

function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

// One branch spray card, attached at the origin and pointing along +X, drooping down.
function branchCard(len, width, droop, rng) {
  const g = new THREE.PlaneGeometry(len, width, 4, 1);
  g.rotateX(-Math.PI / 2);
  g.translate(len / 2, 0, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / len;
    p.setY(i, p.getY(i) - droop * len * x * x + (rng() - 0.5) * 0.02);
  }
  return g;
}

const coniferCache = new Map();

// Fir/spruce geometry (crown cards + trunk), normalised to height 1.
function coniferGeometry(variant, density) {
  const key = variant + ':' + density;
  if (coniferCache.has(key)) return coniferCache.get(key);
  const rng = rand(1234 + variant * 97);
  const cards = [];
  const H = 1;
  const crownBase = 0.1;
  const whorls = Math.round(22 * density);
  for (let w = 0; w < whorls; w++) {
    const t = w / (whorls - 1);
    const y = crownBase + t * (H - crownBase) * 0.97;
    const n = Math.max(3, Math.round((9 - t * 5) * density));
    const L = (Math.pow(1 - t, 0.95) * 0.38 + 0.035) * (0.9 + rng() * 0.2);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + rng() * 0.7 + w * 2.39;
      const g = branchCard(L, L * 0.62, 0.25 + rng() * 0.25 + (1 - t) * 0.15, rng);
      const m = new THREE.Matrix4();
      const tilt = 0.12 + t * 0.5 + (rng() - 0.5) * 0.15; // upper branches point upward
      const roll = (rng() - 0.5) * 1.1;
      const e = new THREE.Euler(roll, a, tilt, 'YZX');
      m.makeRotationFromEuler(e);
      m.setPosition(0, y + (rng() - 0.5) * 0.02, 0);
      g.applyMatrix4(m);
      cards.push(g);
    }
  }
  // crown tip
  for (let k = 0; k < 3; k++) {
    const g = new THREE.PlaneGeometry(0.06, 0.1);
    g.rotateY((k / 3) * Math.PI);
    g.translate(0, H - 0.03, 0);
    cards.push(g);
  }
  const crown = mergeGeometries(cards.map((g) => g.toNonIndexed()));
  // soft "volumetric" normals: point away from the trunk and upward so the crown shades like foliage
  const p = crown.attributes.position, nn = crown.attributes.normal;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.set(p.getX(i), 0, p.getZ(i));
    const r = v.length();
    v.normalize().multiplyScalar(Math.min(1, r * 6));
    v.y = 0.75;
    v.normalize();
    nn.setXYZ(i, v.x, v.y, v.z);
  }
  // dark inner volume so the tree isn't see-through
  const core = new THREE.ConeGeometry(0.16, H * 0.86, 10, 1, true);
  core.translate(0, crownBase + H * 0.43, 0);
  const trunk = new THREE.CylinderGeometry(0.012, 0.035, H * 0.95, 8);
  trunk.translate(0, H * 0.475, 0);
  const res = { crown, core, trunk };
  coniferCache.set(key, res);
  return res;
}

/** A fir tree of height h. opts: snow (bool), variant, density, width scale */
export function makeConifer(h = 6, { snow = true, variant = 0, density = 1, width = 1, tint = '#ffffff' } = {}) {
  const G = coniferGeometry(variant % 4, density);
  const g = new THREE.Group();
  const crown = new THREE.Mesh(G.crown, foliage(snow ? 'needles_snow' : 'needles', tint));
  crown.castShadow = true;
  crown.receiveShadow = true;
  crown.customDepthMaterial = undefined;
  const core = new THREE.Mesh(G.core, new THREE.MeshStandardMaterial({ color: '#0b1a0e', roughness: 1 }));
  core.castShadow = true;
  const trunk = new THREE.Mesh(G.trunk, surface('bark', { object: true, scale: 0.15 }));
  trunk.castShadow = true;
  g.add(crown, core, trunk);
  g.scale.set(h * width, h, h * width);
  g.userData.crown = crown;
  return g;
}

const shrubCache = new Map();
function shrubGeometry(variant) {
  if (shrubCache.has(variant)) return shrubCache.get(variant);
  const rng = rand(777 + variant * 31);
  const cards = [];
  for (let i = 0; i < 44; i++) {
    // points spread through a squashed sphere
    const u = rng() * 2 - 1, a = rng() * Math.PI * 2, r = Math.pow(rng(), 0.4);
    const x = Math.sqrt(1 - u * u) * Math.cos(a) * r, z = Math.sqrt(1 - u * u) * Math.sin(a) * r, y = (u * 0.5 + 0.5) * r * 0.9 + 0.1;
    const s = 0.55 + rng() * 0.35;
    const g = new THREE.PlaneGeometry(s, s);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI));
    m.setPosition(x * 0.8, y * 0.95, z * 0.8);
    g.applyMatrix4(m);
    // normals: outward from the shrub centre
    const p = g.attributes.position, nn = g.attributes.normal;
    for (let k = 0; k < p.count; k++) {
      const v = new THREE.Vector3(p.getX(k), p.getY(k) - 0.35, p.getZ(k)).normalize();
      nn.setXYZ(k, v.x, v.y, v.z);
    }
    cards.push(g);
  }
  const geo = mergeGeometries(cards);
  shrubCache.set(variant, geo);
  return geo;
}

/** A dense shrub of radius r (origin at its base). */
// `tint` and `wood` colour the leaves and the shade inside (dry volcanic scrub is brown, not green).
export function makeShrub(r = 1, { variant = 0, snow = true, tint = '#e6f0dc', wood = '#15301b', core: k = 1 } = {}) {
  const g = new THREE.Group();
  const leaves = new THREE.Mesh(shrubGeometry(variant % 3), foliage('leaves', tint));
  leaves.castShadow = true;
  leaves.receiveShadow = true;
  leaves.scale.set(r, r * 1.05, r);
  g.add(leaves);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.72, 12, 8), new THREE.MeshStandardMaterial({ color: wood, roughness: 1 }));
  core.scale.set(r * k, r * 0.8 * k, r * k);
  core.position.y = r * 0.55;
  g.add(core);
  if (snow) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 0.72, 16, 8, 0, Math.PI * 2, 0, 1.0), surface('snow', { sparkle: 1 }));
    cap.scale.set(1, 0.45, 1);
    cap.position.y = r * 0.72;
    cap.receiveShadow = true;
    g.add(cap);
  }
  return g;
}
