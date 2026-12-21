// The overworld: Mini Fergs flies the Mew Mew sleigh around the tiny planet "Animal Land"
// at night. The planet rotates beneath the sleigh; the camera can look around 360°.
import * as THREE from 'three';
import { mergeStatic } from './merge.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeFergs, makeSleigh, makeSantaHat, makePresent, makeTextSprite, mat, glow, makeChristmasTree } from './models.js';
import { Weather, WEATHER } from './weather.js';
import { input } from './input.js';
import { ui } from './ui.js';
import { audio } from './audio.js';
import { surface, tex, lavaMaterial, smokeTexture } from './materials.js';
import { makeSky, skyEnvironment } from './sky.js';
import { Pipeline } from './render.js';
import { makeConifer } from './flora.js';
import { facadeTextures, wallsRoofBox } from './levels/common.js';

const R = 50;          // planet radius
const ALT = R + 9;     // sleigh altitude (world y)

// Fixed pseudo-random so the world is the same every time
function rng(seed) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
function hash3(x, y, z) {
  const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise3(x, y, z) {
  // cheap value noise
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const xf = x - xi, yf = y - yi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
  let r = 0;
  for (let dx = 0; dx < 2; dx++) for (let dy = 0; dy < 2; dy++) for (let dz = 0; dz < 2; dz++) {
    const h = hash3(xi + dx, yi + dy, zi + dz);
    r += h * (dx ? u : 1 - u) * (dy ? v : 1 - v) * (dz ? w : 1 - w);
  }
  return r;
}
function fbm(p) {
  return noise3(p.x * 3, p.y * 3, p.z * 3) * 0.6 + noise3(p.x * 7, p.y * 7, p.z * 7) * 0.3 + noise3(p.x * 15, p.y * 15, p.z * 15) * 0.1;
}
function dirFromLatLon(lat, lon) {
  const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(Math.cos(la) * Math.sin(lo), Math.sin(la), Math.cos(la) * Math.cos(lo));
}

export const BIOMES = [
  { id: 'city', name: 'Mew Mew City', dir: dirFromLatLon(18, 0), color: '#9aa4b0', weather: 'snow' },
  { id: 'uni', name: 'Lion University', dir: dirFromLatLon(-12, 62), color: '#5f8f4a', weather: 'rain' },
  { id: 'volcano', name: 'Mount Roarfire', dir: dirFromLatLon(30, 130), color: '#3a2a27', weather: 'embers' },
  { id: 'mountain', name: 'Frostpaw Peaks', dir: dirFromLatLon(42, -80), color: '#e9f0fb', weather: 'blizzard' },
  { id: 'forest', name: 'Whisker Woods', dir: dirFromLatLon(-28, -35), color: '#2d5a36', weather: 'snow' },
  { id: 'desert', name: 'Purrsian Dunes', dir: dirFromLatLon(-35, 160), color: '#c7a46b', weather: 'sand' },
  { id: 'ocean', name: 'Great Meow Ocean', dir: dirFromLatLon(5, -140), color: '#1b3550', weather: 'rain' },
  { id: 'ocean', name: 'Great Meow Ocean', dir: dirFromLatLon(-55, 90), color: '#1b3550', weather: 'rain' },
  { id: 'ocean', name: 'Pawcific Sea', dir: dirFromLatLon(-5, -90), color: '#1b3550', weather: 'rain' },
  { id: 'polar', name: 'North Pole', dir: new THREE.Vector3(0, 1, 0), color: '#f4f8ff', weather: 'sparkle' },
  { id: 'polar', name: 'South Pole', dir: new THREE.Vector3(0, -1, 0), color: '#f4f8ff', weather: 'sparkle' },
];

// The four delivery destinations (scene ids match levels/index.js)
export const DESTINATIONS = [
  { level: 'city', biome: 'city', title: 'Apartment in Mew Mew City', offset: [3, -4] },
  { level: 'uni', biome: 'uni', title: 'Lion University', offset: [-3, 2] },
  { level: 'volcano', biome: 'volcano', title: 'Volcano Observatory', offset: [4, 3] },
  { level: 'mountain', biome: 'mountain', title: 'Snowy Mountain Lodge', offset: [-3, -3] },
];

function biomeAt(dir) {
  let best = null, bd = -2;
  const n = (fbm(dir) - 0.5) * 0.25;
  for (const b of BIOMES) {
    let d = dir.dot(b.dir) + n * (b.id === 'polar' ? 0.5 : 1);
    if (b.id === 'polar') d -= 0.18;
    if (b.id === 'ocean') d -= 0.02;
    if (d > bd) { bd = d; best = b; }
  }
  return best;
}

// Terrain height above the base radius for a unit direction
function heightAt(dir, biome = biomeAt(dir)) {
  const n = fbm(dir);
  let h = 0.4 + n * 0.6;
  const near = (b) => Math.acos(THREE.MathUtils.clamp(dir.dot(b.dir), -1, 1)); // angle
  switch (biome.id) {
    case 'ocean': h = -1.2; break;
    case 'city': h = 0.35; break;
    case 'uni': h = 0.4 + n * 0.2; break;
    case 'desert': h = 0.3 + Math.sin(dir.x * 40 + dir.z * 25) * 0.25 + n * 0.3; break;
    case 'volcano': {
      const a = near(biome);
      const cone = Math.max(0, 1 - a / 0.42);
      h = 0.4 + cone * cone * 9 + n * 0.5;
      if (a < 0.05) h -= (0.05 - a) * 40; // crater
      break;
    }
    case 'mountain': {
      const r = fbm(dir.clone().multiplyScalar(2.3));
      h = 0.6 + Math.pow(Math.max(0, r - 0.3), 1.4) * 14 + n;
      break;
    }
    case 'polar': h = 0.6 + n * 0.8; break;
    case 'forest': h = 0.5 + n * 0.8; break;
  }
  return h;
}

function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,240,180,0.8)');
  grad.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function windowTexture(lit = 0.55, warm = true) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2433';
  g.fillRect(0, 0, 64, 128);
  const r = Math.random;
  for (let y = 4; y < 124; y += 10) for (let x = 4; x < 60; x += 10) {
    if (r() < lit) {
      const hue = warm ? (r() < 0.8 ? '#ffd27a' : '#ff8a65') : (r() < 0.5 ? '#bfe3ff' : '#ffe9a8');
      g.fillStyle = hue;
    } else g.fillStyle = '#2b3447';
    g.fillRect(x, y, 6, 6);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}

export class Overworld {
  constructor(renderer, game) {
    this.renderer = renderer;
    this.game = game;
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2('#0c1630', 0.0065);
    this.camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 1200);
    this.planet = new THREE.Group();
    this.scene.add(this.planet);
    this.speed = 0.09;  // angular speed rad/s
    this.camYaw = 0;
    this.camPitch = 0.32;
    this.camDist = 11;
    this.firstPerson = false;
    this.buttons = [];
    this.weather = new Weather(this.scene, 46);
    this.time = 0;
    this.currentBiome = null;
    this.raycaster = new THREE.Raycaster();
    this.build();
    this.pipeline = new Pipeline(renderer, this.scene, this.camera, { exposure: 1.25, bloom: 0.55, aoRadius: 0.8, ao: 0.8 });
  }

  build() {
    const s = this.scene;
    // --- lighting (night)
    s.add(new THREE.HemisphereLight('#4a62a0', '#10131c', 0.55));
    const moonDir = new THREE.Vector3(-0.55, 0.5, -0.67).normalize();
    const moon = new THREE.DirectionalLight('#b8c8ff', 1.9);
    moon.position.copy(moonDir).multiplyScalar(120);
    s.add(moon);
    const fill = new THREE.AmbientLight('#283a6a', 0.2);
    s.add(fill);
    this.sky = makeSky({ horizon: '#132042', zenith: '#02040b', moonDir, moonSize: 0.05, moonBright: 3.2, ground: '#0c1630' });
    s.add(this.sky);
    s.environment = skyEnvironment(this.renderer, this.sky, '#0a1020');
    s.environmentIntensity = 1.0;

    // aurora curtains
    this.aurora = new THREE.Group();
    const ac = document.createElement('canvas');
    ac.width = 256; ac.height = 64;
    const ag = ac.getContext('2d');
    const img = ag.createImageData(256, 64);
    for (let y = 0; y < 64; y++) for (let x = 0; x < 256; x++) {
      const v = y / 63, u = x / 255;
      const a = Math.pow(Math.sin(Math.PI * u), 0.8) * Math.pow(v, 2) * (1 - v) * 6.75 * (0.7 + 0.3 * Math.sin(u * 40));
      const k = (y * 256 + x) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255;
      img.data[k + 3] = Math.max(0, Math.min(255, a * 255));
    }
    ag.putImageData(img, 0, 0);
    const aTex = new THREE.CanvasTexture(ac);
    const aMat = new THREE.MeshBasicMaterial({ color: '#4dffb5', map: aTex, transparent: true, opacity: 0.12, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    for (let i = 0; i < 3; i++) {
      const geo = new THREE.PlaneGeometry(260, 40, 40, 1);
      const pos = geo.attributes.position;
      for (let k = 0; k < pos.count; k++) pos.setZ(k, Math.sin(pos.getX(k) * 0.04 + i) * 20);
      const m = new THREE.Mesh(geo, aMat.clone());
      m.material.color.set(i === 1 ? '#7a6bff' : '#4dffb5');
      m.position.set(0, 120 + i * 12, -200 - i * 20);
      m.rotation.x = 0.3;
      this.aurora.add(m);
    }
    s.add(this.aurora);

    // --- planet surface
    let geo = new THREE.IcosahedronGeometry(1, 72);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    const v = new THREE.Vector3();
    const col = new THREE.Color();
    const cache = new Map();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).normalize();
      const key = `${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)}`;
      let entry = cache.get(key);
      if (!entry) {
        const b = biomeAt(v);
        const h = heightAt(v, b);
        col.set(b.color);
        const n = fbm(v);
        if (b.id === 'mountain' && h < 3) col.lerp(new THREE.Color('#7c8796'), 0.5 - h / 6);
        if (b.id === 'volcano') {
          const a = Math.acos(v.dot(b.dir));
          if (a < 0.07) col.set('#ff5a1a');
          else if (h > 6) col.lerp(new THREE.Color('#5b3b2b'), 0.4);
        }
        if (b.id === 'forest' || b.id === 'uni') col.lerp(new THREE.Color('#ffffff'), n * 0.35);
        if (b.id === 'ocean') col.set('#0d2238');
        if (b.id === 'city') col.set('#5a5e66');
        if (b.id === 'desert') col.set('#b08a58');
        if (b.id === 'forest') col.set('#dfe8f0').lerp(new THREE.Color('#2a4a30'), n * 0.6);
        if (b.id === 'uni') col.set('#cfd8de').lerp(new THREE.Color('#3a5a32'), n * 0.7);
        col.offsetHSL(0, 0, (n - 0.5) * 0.08);
        entry = { h, c: col.clone() };
        cache.set(key, entry);
      }
      pos.setXYZ(i, v.x * (R + entry.h), v.y * (R + entry.h), v.z * (R + entry.h));
      colors[i * 3] = entry.c.r; colors[i * 3 + 1] = entry.c.g; colors[i * 3 + 2] = entry.c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // weld shared corners so the terrain gets smooth, rolling normals instead of facets
    geo.deleteAttribute('normal');
    geo.deleteAttribute('uv');
    geo = mergeVertices(geo, 1e-4);
    geo.computeVertexNormals();
    const ground = new THREE.Mesh(geo, surface('snow', {
      object: true, radial: true, vertexColors: true, scale: 1.4, normal: 1.3, variation: 0.3,
      slope: { name: 'rock', scale: 2.2, range: [0.82, 0.95], tint: '#9a9aa0' },
    }));
    ground.receiveShadow = true;
    this.planet.add(ground);
    this.ground = ground;
    // lava glow in the crater (emissive)
    const volcano = BIOMES.find((b) => b.id === 'volcano');
    this.lava = lavaMaterial();
    const crater = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), this.lava);
    this.placeOnSurface(crater, volcano.dir, 0, 7.6);
    crater.rotateX(-Math.PI / 2);
    const lavaLight = new THREE.PointLight('#ff5a1a', 30, 24, 1.5);
    this.placeOnSurface(lavaLight, volcano.dir, 0, 11);
    // ocean
    // ocean: dark, glassy water with rolling normal-mapped waves that mirror the moon
    const wn = tex('water_n.jpg').clone();
    wn.wrapS = wn.wrapT = THREE.RepeatWrapping;
    wn.repeat.set(40, 20);
    wn.needsUpdate = true;
    this.waterNormal = wn;
    const water = new THREE.Mesh(
      new THREE.SphereGeometry(R - 0.1, 160, 96),
      new THREE.MeshPhysicalMaterial({ color: '#06182a', roughness: 0.06, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 0.6, clearcoatRoughness: 0.15, ior: 1.33, specularIntensity: 1 }),
    );
    this.planet.add(water);
    this.water = water;
    // atmosphere glow
    const atmo = new THREE.Mesh(
      new THREE.SphereGeometry(R + 14, 64, 48),
      new THREE.MeshBasicMaterial({ color: '#2a4a9a', transparent: true, opacity: 0.04, side: THREE.BackSide, depthWrite: false }),
    );
    this.planet.add(atmo);

    this.decorate();
    mergeStatic(this.planet, [ground, water, atmo, this.clouds, ...(this.noMerge || [])]);
    this.makeButtons();

    // --- the sleigh with Mini Fergs on board
    this.rig = new THREE.Group();
    this.rig.position.set(0, ALT, 0);
    this.rig.rotation.y = Math.PI; // models face +Z, we fly toward -Z
    s.add(this.rig);
    this.bank = new THREE.Group();
    this.rig.add(this.bank);
    const sleigh = makeSleigh(4);
    this.bank.add(sleigh);
    const fergs = makeFergs(1.7);
    fergs.position.set(0, 1.12, -0.62);
    this.bank.add(fergs);
    this.fergs = fergs;
    // presents in the back of the sleigh
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), surface('fabric', { object: true, scale: 0.12, color: '#9e1b1b', physical: { sheen: 1, sheenColor: new THREE.Color('#ff7070'), sheenRoughness: 0.6 } }));
    sack.scale.set(1, 1.1, 1);
    sack.position.set(0.45, 1.25, -1.6);
    this.bank.add(sack);
    for (let i = 0; i < 4; i++) {
      const p = makePresent(0.38, i);
      p.position.set(-0.55 + (i % 2) * 0.4, 1.0 + Math.floor(i / 2) * 0.32, -1.55 + (i % 2) * 0.1);
      p.rotation.y = i;
      this.bank.add(p);
    }
    // little lantern + magic sparkle trail
    const lamp = new THREE.PointLight('#ffd27a', 10, 12, 1.4);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), new THREE.MeshStandardMaterial({ color: '#fff0d0', emissive: '#ffc060', emissiveIntensity: 6 }));
    lantern.position.set(0, 1.9, 1.75);
    this.bank.add(lantern);
    lamp.position.set(0, 2.2, 1.5);
    this.bank.add(lamp);
    const trailGeo = new THREE.BufferGeometry();
    this.trail = new Float32Array(120 * 3);
    trailGeo.setAttribute('position', new THREE.BufferAttribute(this.trail, 3));
    this.trailPts = new THREE.Points(trailGeo, new THREE.PointsMaterial({ color: '#ffd54f', size: 0.35, map: sparkTexture(), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.trailPts.frustumCulled = false;
    s.add(this.trailPts);
    this.trailIdx = 0;
  }

  placeOnSurface(obj, dir, extra = 0, fixedH = null) {
    const d = dir.clone().normalize();
    const h = fixedH ?? heightAt(d);
    obj.position.copy(d).multiplyScalar(R + h + extra);
    obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
    this.planet.add(obj);
    return obj;
  }

  // Random direction within `spread` radians of center
  scatter(center, spread, r) {
    const t = new THREE.Vector3(1, 0, 0);
    if (Math.abs(center.dot(t)) > 0.9) t.set(0, 0, 1);
    const u = new THREE.Vector3().crossVectors(center, t).normalize();
    const w = new THREE.Vector3().crossVectors(center, u).normalize();
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * spread;
    return center.clone().multiplyScalar(Math.cos(d)).add(u.multiplyScalar(Math.sin(d) * Math.cos(a))).add(w.multiplyScalar(Math.sin(d) * Math.sin(a))).normalize();
  }

  decorate() {
    const r = rng(42);
    const B = Object.fromEntries(BIOMES.filter((b) => b.id !== 'ocean' && b.id !== 'polar').map((b) => [b.id, b]));
    const inBiome = (d, id) => biomeAt(d).id === id;

    // Mew Mew City skyscrapers
    // three shared glass-and-steel facades, repeated per floor
    const facades = [facadeTextures(4, 4, 0.5, 'office'), facadeTextures(4, 4, 0.6, 'resi'), facadeTextures(4, 4, 0.4, 'office')];
    const roofM = surface('pavers', { object: true, color: '#6a6e76', scale: 1 });
    for (let i = 0; i < 70; i++) {
      const d = this.scatter(B.city.dir, 0.36, r);
      if (!inBiome(d, 'city')) continue;
      const hgt = 1 + r() * r() * 6;
      const w = 0.5 + r() * 0.6;
      const T = facades[i % 3];
      const rep = (t) => { const c = t.clone(); c.repeat.set(Math.max(1, Math.round(w * 2)) / 4, Math.max(1, Math.round(hgt * 2.5)) / 4); c.needsUpdate = true; return c; };
      const fm = new THREE.MeshPhysicalMaterial({ map: rep(T.map), emissive: '#ffffff', emissiveMap: rep(T.emissiveMap), emissiveIntensity: 1.4, roughnessMap: rep(T.roughnessMap), roughness: 1, metalness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.08 });
      const m = new THREE.Mesh(wallsRoofBox(w, hgt, w), [fm, roofM]);
      m.geometry.translate(0, hgt / 2, 0);
      m.castShadow = true;
      this.placeOnSurface(m, d, -0.05);
      m.rotateY(r() * Math.PI);
      if (r() < 0.35) {
        const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 0.3, 0.6, 6), glow(r() < 0.5 ? '#ff1744' : '#00e676', 1.2));
        tip.position.y = hgt + 0.3;
        m.add(tip);
      }
    }
    // A giant city Christmas tree in the central plaza
    const cityTree = makeChristmasTree(3, false);
    (this.noMerge ??= []).push(cityTree);
    this.placeOnSurface(cityTree, this.scatter(B.city.dir, 0.02, r));

    // Lion University: gothic halls + a chapel spire
    const stone = surface('ashlar', { object: true, scale: 0.9 });
    const roof = surface('slate', { object: true, scale: 0.7 });
    const winGlow = glow('#ffcf70', 2.2);
    for (let i = 0; i < 14; i++) {
      const d = this.scatter(B.uni.dir, 0.2, r);
      const g = new THREE.Group();
      const L = 1.2 + r() * 1.5, W = 0.7, H = 0.8 + r() * 0.6;
      const body = new THREE.Mesh(new THREE.BoxGeometry(L, H, W), stone);
      body.position.y = H / 2;
      g.add(body);
      const rf = new THREE.Mesh(new THREE.CylinderGeometry(0.01, W * 0.62, L, 4, 1), roof);
      rf.rotation.z = Math.PI / 2; rf.rotation.x = Math.PI / 4;
      rf.position.y = H + 0.25;
      rf.scale.set(1, 1, 0.6);
      g.add(rf);
      for (let k = 0; k < 4; k++) {
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.3), winGlow);
        win.position.set(-L / 2 + (k + 0.5) * (L / 4), H * 0.55, W / 2 + 0.01);
        g.add(win);
      }
      for (const sx of [-1, 1]) {
        const tw = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, H + 0.6, 6), stone);
        tw.position.set(sx * L / 2, (H + 0.6) / 2, W / 2);
        g.add(tw);
      }
      this.placeOnSurface(g, d, -0.05);
      g.rotateY(r() * Math.PI);
    }
    const chapel = new THREE.Group();
    const nave = new THREE.Mesh(new THREE.BoxGeometry(1, 1.4, 3), stone);
    nave.position.y = 0.7;
    chapel.add(nave);
    const tower = new THREE.Mesh(new THREE.BoxGeometry(0.7, 4, 0.7), stone);
    tower.position.set(0, 2, 1.6);
    chapel.add(tower);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.7, 6), stone);
      p.position.set(x * 0.32, 4.3, 1.6 + z * 0.32);
      chapel.add(p);
    }
    const spireWin = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.8), winGlow);
    spireWin.position.set(0, 3, 1.96);
    chapel.add(spireWin);
    this.placeOnSurface(chapel, B.uni.dir);

    // Observatory on the volcano flank
    const obs = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.9, 0.8, 24), surface('metal', { object: true, color: '#e6e6e2', metalness: 0.2, scale: 0.6 }));
    base.position.y = 0.4;
    obs.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), surface('metal', { object: true, color: '#dfe3e6', metalness: 1, roughness: 0.7, scale: 0.5 }));
    dome.position.y = 0.8;
    obs.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.3, 1.62), glow('#ffd27a', 1));
    slit.position.y = 1.35;
    obs.add(slit);
    const obsDir = this.scatter(B.volcano.dir, 0.0, r);
    obsDir.add(new THREE.Vector3(0.14, -0.1, 0)).normalize();
    this.placeOnSurface(obs, obsDir, -0.2);
    // lava streams: glowing blobs running down from the crater
    for (let k = 0; k < 4; k++) {
      const ang = (k / 4) * Math.PI * 2 + 0.4;
      const t = new THREE.Vector3(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(B.volcano.dir, t).normalize();
      const w = new THREE.Vector3().crossVectors(B.volcano.dir, u).normalize();
      const side = u.multiplyScalar(Math.cos(ang)).add(w.multiplyScalar(Math.sin(ang)));
      for (let j = 0; j < 22; j++) {
        const a = 0.05 + j * 0.016;
        const d = B.volcano.dir.clone().multiplyScalar(Math.cos(a)).add(side.clone().multiplyScalar(Math.sin(a))).normalize();
        d.add(side.clone().cross(B.volcano.dir).multiplyScalar(Math.sin(j * 0.5) * 0.01)).normalize();
        const blob = new THREE.Mesh(new THREE.SphereGeometry(0.35 - j * 0.008, 10, 6), this.lava);
        blob.scale.y = 0.3;
        this.placeOnSurface(blob, d, -0.05);
      }
    }

    // Frostpaw Peaks: lodge, pines
    const lodge = new THREE.Group();
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1), surface('logs', { object: true, scale: 0.6, color: '#c8a888' }));
    cabin.position.y = 0.4;
    lodge.add(cabin);
    const lroof = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.7, 4), surface('snow', { object: true, scale: 0.8, sparkle: 0.5 }));
    lroof.position.y = 1.15; lroof.rotation.y = Math.PI / 4; lroof.scale.set(1.2, 1, 0.9);
    lodge.add(lroof);
    for (const x of [-0.35, 0.35]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.25), glow('#ffb74d', 1.5));
      w.position.set(x, 0.45, 0.51);
      lodge.add(w);
    }
    const lodgeDir = this.scatter(B.mountain.dir, 0.0, r);
    this.placeOnSurface(lodge, lodgeDir, -0.1);

    // forests (Whisker Woods + scattered elsewhere)
    const lightCols = ['#ff1744', '#ffd600', '#00e5ff', '#76ff03'];
    let tv = 0;
    const tree = (d, scale, snowy = true) => {
      const g = makeConifer(1.6 * scale, { snow: snowy, variant: tv++, density: 0.55, width: 1.1 });
      if (r() < 0.12) {
        for (let k = 0; k < 6; k++) {
          const bl = new THREE.Mesh(new THREE.SphereGeometry(0.03, 5, 4), glow(lightCols[k % 4], 6));
          const ang = k * 1.3;
          bl.position.set(Math.cos(ang) * 0.4, 0.35 + k * 0.12, Math.sin(ang) * 0.4).divide(g.scale);
          g.add(bl);
        }
      }
      this.placeOnSurface(g, d, -0.08);
      g.rotateY(r() * 6.28);
    };
    for (let i = 0; i < 260; i++) {
      const d = this.scatter(B.forest.dir, 0.55, r);
      if (inBiome(d, 'forest')) tree(d, 0.8 + r() * 0.9);
    }
    for (let i = 0; i < 400; i++) {
      const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      const b = biomeAt(d).id;
      if (b === 'mountain' || b === 'polar' || b === 'uni') tree(d, 0.6 + r() * 0.6);
    }

    // Purrsian Dunes: cacti with fairy lights + glowing pyramid
    const cactus = surface('bark', { object: true, color: '#7a9a6a', scale: 0.3 });
    for (let i = 0; i < 40; i++) {
      const d = this.scatter(B.desert.dir, 0.4, r);
      if (!inBiome(d, 'desert')) continue;
      const g = new THREE.Group();
      const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.09, 0.5, 4, 6), cactus);
      c.position.y = 0.35;
      g.add(c);
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.2, 4, 6), cactus);
      arm.position.set(0.13, 0.45, 0);
      g.add(arm);
      const hat = makeSantaHat(0.12);
      hat.position.y = 0.72;
      g.add(hat);
      this.placeOnSurface(g, d, -0.05);
    }
    for (let i = 0; i < 3; i++) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(1.4 - i * 0.3, 1.6 - i * 0.3, 4), surface('ashlar', { object: true, color: '#e8d0a0', scale: 0.5 }));
      p.geometry.translate(0, (1.6 - i * 0.3) / 2, 0);
      this.placeOnSurface(p, this.scatter(B.desert.dir, 0.12, r), -0.1);
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.15), glow('#ffd600', 2.5));
      star.position.y = 1.7 - i * 0.3;
      p.add(star);
    }

    // little villages with lit cottages everywhere on land
    const wall = surface('logs', { object: true, scale: 0.3, color: '#c0a080' });
    const snowRoof = surface('snow', { object: true, scale: 0.6, sparkle: 0.4 });
    for (let i = 0; i < 140; i++) {
      const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      const b = biomeAt(d).id;
      if (b === 'ocean' || b === 'volcano' || b === 'city') continue;
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.35, 0.4), wall);
      body.position.y = 0.17;
      g.add(body);
      const rf = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.3, 4), snowRoof);
      rf.position.y = 0.5; rf.rotation.y = Math.PI / 4;
      g.add(rf);
      const w = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.12), glow('#ffc966', 3.5));
      w.position.set(0, 0.2, 0.201);
      g.add(w);
      this.placeOnSurface(g, d, -0.05);
      g.rotateY(r() * 6);
    }

    // icebergs in the ocean
    for (let i = 0; i < 50; i++) {
      const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      if (biomeAt(d).id !== 'ocean') continue;
      const berg = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4 + r() * 0.5, 1), surface('ice', { object: true, color: '#e6f6ff', scale: 0.8, physical: { roughness: 0.4, clearcoat: 1 } }));
      berg.scale.y = 0.6;
      this.placeOnSurface(berg, d, 0, -0.1);
    }

    // drifting clouds
    this.clouds = new THREE.Group();
    this.planet.add(this.clouds);
    // soft, moonlit cumulus made of overlapping billboards
    const cloudMats = [0, 1, 2].map((k) => new THREE.SpriteMaterial({ map: smokeTexture(), color: new THREE.Color('#9aa8c4').multiplyScalar(0.8 + k * 0.15), transparent: true, opacity: 0.55, depthWrite: false }));
    for (let i = 0; i < 45; i++) {
      const d = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize();
      const c = new THREE.Group();
      for (let k = 0; k < 9; k++) {
        const puff = new THREE.Sprite(cloudMats[k % 3]);
        puff.position.set((r() - 0.5) * 3.2, (r() - 0.3) * 0.6, (r() - 0.5) * 2);
        const sz = 1.8 + r() * 2.2;
        puff.scale.set(sz, sz * 0.75, 1);
        c.add(puff);
      }
      c.position.copy(d).multiplyScalar(R + 6 + r() * 2);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
      this.clouds.add(c);
    }
  }

  makeButtons() {
    for (const dest of DESTINATIONS) {
      const biome = BIOMES.find((b) => b.id === dest.biome);
      // offset the button a little from the biome center
      const t = new THREE.Vector3(0, 1, 0);
      if (Math.abs(biome.dir.y) > 0.9) t.set(1, 0, 0);
      const u = new THREE.Vector3().crossVectors(biome.dir, t).normalize();
      const w = new THREE.Vector3().crossVectors(biome.dir, u).normalize();
      const d = biome.dir.clone().add(u.multiplyScalar(dest.offset[0] * 0.012)).add(w.multiplyScalar(dest.offset[1] * 0.012)).normalize();
      const g = new THREE.Group();
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 0.5, 24), mat('#eeeeee', { roughness: 0.4 }));
      ped.position.y = 0.25;
      g.add(ped);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(1.05, 0.12, 10, 32), mat('#ffca28', { metalness: 0.7, roughness: 0.3 }));
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.55;
      g.add(rim);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e53935', emissive: '#e53935', emissiveIntensity: 0.8, roughness: 0.3 }));
      dome.scale.y = 0.45; dome.position.y = 0.5;
      g.add(dome);
      const gift = makePresent(0.7, DESTINATIONS.indexOf(dest));
      gift.position.y = 0.85;
      g.add(gift);
      const beam = new THREE.Mesh(
        new THREE.CylinderGeometry(0.5, 1.1, 22, 20, 1, true),
        new THREE.MeshBasicMaterial({ color: '#ff5252', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
      );
      beam.position.y = 11;
      g.add(beam);
      const label = makeTextSprite(dest.title, '#ffffff', { width: 640, height: 110, fontSize: 52, bg: 'rgba(183,28,28,0.85)', scale: 1.6 });
      label.position.y = 4.2;
      g.add(label);
      const light = new THREE.PointLight('#ff5252', 8, 8, 1.5);
      light.position.y = 2;
      g.add(light);
      this.placeOnSurface(g, d, -0.1);
      g.scale.setScalar(0.9);
      const btn = { dest, group: g, dome, beam, label, light, dir: d, hit: [dome, beam, ped, gift] };
      g.traverse((o) => { o.userData.button = btn; });
      this.buttons.push(btn);
    }
  }

  refreshButtons(delivered) {
    for (const b of this.buttons) {
      const done = delivered.has(b.dest.level);
      const c = done ? '#43a047' : '#e53935';
      b.dome.material.color.set(c);
      b.dome.material.emissive.set(c);
      b.beam.material.color.set(done ? '#69f0ae' : '#ff5252');
      b.light.color.set(c);
      b.label.userData.setText?.(done ? `${b.dest.title} ✓` : b.dest.title, '#ffffff');
      b.done = done;
    }
  }

  enter(delivered, fromLevel = null) {
    this.refreshButtons(delivered);
    // When returning from a level, park the sleigh next to that location's button
    if (fromLevel) {
      const b = this.buttons.find((x) => x.dest.level === fromLevel);
      if (b) this.lookFrom(b.dir, 0.12);
    } else if (!this.started) {
      // start near Whisker Woods, between destinations
      this.lookFrom(dirFromLatLon(5, -25), 0);
    }
    this.started = true;
    ui.showHUD(true);
    audio.startMusic('sleigh');
    this.hoverBtn = null;
  }

  // rotate the planet so that direction `dir` (planet-local) sits under the sleigh, slightly behind
  lookFrom(dir, back) {
    const q = new THREE.Quaternion().setFromUnitVectors(dir.clone().normalize(), new THREE.Vector3(0, 1, 0));
    this.planet.quaternion.copy(q);
    if (back) this.planet.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -back));
  }

  localUnderSleigh() {
    return new THREE.Vector3(0, 1, 0).applyQuaternion(this.planet.quaternion.clone().invert());
  }

  update(dt) {
    this.time += dt;
    const k = input;
    // --- steering
    let turn = 0;
    if (k.down('KeyA') || k.down('ArrowLeft')) turn += 1;
    if (k.down('KeyD') || k.down('ArrowRight')) turn -= 1;
    if (k.down('KeyW') || k.down('ArrowUp')) this.speed = Math.min(0.32, this.speed + dt * 0.12);
    if (k.down('KeyS') || k.down('ArrowDown')) this.speed = Math.max(0.02, this.speed - dt * 0.12);
    if (k.justPressed('KeyV')) {
      this.firstPerson = !this.firstPerson;
      ui.toast(this.firstPerson ? "👀 Fergs' eye view" : '🎥 Chase camera', 1200);
    }
    if (k.justPressed('KeyF') && this.focusTarget()) ui.toast('🧭 Autopilot engaged!', 1200);
    if (k.justPressed('KeyM')) ui.toast(audio.toggleMute() ? '🔇 Muted' : '🔊 Sound on', 1000);

    // autopilot toward the next undelivered destination
    if (this.autopilot) {
      if (turn !== 0 || k.down('KeyS')) this.autopilot = null;
      else {
        const ang = this.targetAngle(this.autopilot.dir);
        turn = THREE.MathUtils.clamp(ang * 2, -1, 1);
        if (this.targetDistance(this.autopilot.dir) < 0.08) {
          this.autopilot = null;
          this.speed = 0.04;
          ui.toast('🎁 Destination below! Click the glowing button.', 2500);
        }
      }
    }

    const yawRate = 1.1;
    const dq = new THREE.Quaternion();
    dq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -turn * yawRate * dt);
    this.planet.quaternion.premultiply(dq);
    dq.setFromAxisAngle(new THREE.Vector3(1, 0, 0), this.speed * dt);
    this.planet.quaternion.premultiply(dq);
    this.planet.quaternion.normalize();

    // --- sleigh body motion
    this.bankAngle = THREE.MathUtils.lerp(this.bankAngle || 0, turn * 0.35, dt * 3);
    this.bank.rotation.z = -this.bankAngle;
    this.bank.position.y = Math.sin(this.time * 2) * 0.25;
    this.bank.rotation.x = Math.sin(this.time * 1.3) * 0.04;
    this.fergs.rotation.y = Math.sin(this.time * 0.7) * 0.25;
    const L = this.fergs.userData.limbs;
    if (L.armL) L.armL.rotation.z = Math.sin(this.time * 3) * 0.15;
    if (L.armR) L.armR.rotation.z = -Math.sin(this.time * 3 + 1) * 0.15;
    this.clouds.rotation.y += dt * 0.004;
    this.sky.userData.update(this.time);
    this.lava.userData.update(this.time);
    this.waterNormal.offset.set(this.time * 0.004, this.time * 0.0025);
    this.aurora.children.forEach((a, i) => { a.material.opacity = 0.35 + Math.sin(this.time * 0.5 + i) * 0.15; });

    // trail sparkles
    const back = new THREE.Vector3(0, 1.1, -2.2).applyMatrix4(this.bank.matrixWorld);
    for (let i = 0; i < 2; i++) {
      const j = this.trailIdx++ % 120;
      this.trail[j * 3] = back.x + (Math.random() - 0.5) * 0.8;
      this.trail[j * 3 + 1] = back.y + (Math.random() - 0.5) * 0.5;
      this.trail[j * 3 + 2] = back.z + (Math.random() - 0.5) * 0.5;
    }
    for (let i = 0; i < 120; i++) this.trail[i * 3 + 2] += this.speed * dt * ALT * 0.9;
    this.trailPts.geometry.attributes.position.needsUpdate = true;

    // --- camera (drag to look around 360°)
    const sens = 0.005;
    this.camYaw -= k.mouseDX * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + k.mouseDY * sens, -1.2, 1.35);
    this.camDist = THREE.MathUtils.clamp(this.camDist + k.wheel * 1.2, 5, 30);
    if (this.firstPerson) {
      const head = new THREE.Vector3(0, 1.75, 0);
      this.fergs.localToWorld(head);
      this.camera.position.copy(head);
      const dir = new THREE.Vector3(
        -Math.sin(this.camYaw) * Math.cos(this.camPitch),
        -Math.sin(this.camPitch) + 0.15,
        -Math.cos(this.camYaw) * Math.cos(this.camPitch),
      );
      this.camera.lookAt(head.clone().add(dir));
    } else {
      const target = new THREE.Vector3(0, ALT + 1.5, 0);
      const off = new THREE.Vector3(
        Math.sin(this.camYaw) * Math.cos(this.camPitch),
        Math.sin(this.camPitch),
        Math.cos(this.camYaw) * Math.cos(this.camPitch),
      ).multiplyScalar(this.camDist);
      this.camera.position.copy(target).add(off);
      this.camera.lookAt(target);
    }

    // --- weather of the biome below
    const below = this.localUnderSleigh();
    const biome = biomeAt(below);
    if (biome !== this.currentBiome) {
      this.currentBiome = biome;
      this.weather.set(biome.weather, 1.6);
      this.scene.fog.color.set(biome.id === 'volcano' ? '#2a1410' : biome.weather === 'blizzard' ? '#4a5a78' : '#0a1430');
      this.scene.fog.near = biome.weather === 'blizzard' ? 25 : 70;
    }
    this.weather.update(dt, this.camera.position);

    // --- buttons: hover + click
    for (const b of this.buttons) {
      const s = b === this.hoverBtn ? 1.15 : 1;
      b.dome.scale.set(s, 0.45 * s, s);
      b.beam.material.opacity = 0.16 + Math.sin(this.time * 4) * 0.06;
      b.group.children[3].rotation.y += dt;
    }
    this.hoverBtn = null;
    if (!this.firstPerson || true) {
      // hover is computed from the last mouse position
      if (this.mouseNDC) {
        const hit = this.pick(this.mouseNDC);
        this.hoverBtn = hit;
        this.renderer.domElement.style.cursor = hit && !hit.done ? 'pointer' : 'grab';
      }
    }
    for (const c of k.clicks) {
      const hit = this.pick(c);
      if (hit) {
        if (hit.done) ui.toast(`✅ Already delivered to ${hit.dest.title}!`, 1600);
        else {
          audio.click();
          this.game.enterLevel(hit.dest.level);
          return;
        }
      }
    }

    this.updateHUD(biome);
  }

  pick(ndc) {
    this.raycaster.setFromCamera(new THREE.Vector2(ndc.x, ndc.y), this.camera);
    const objs = [this.ground, ...this.buttons.flatMap((b) => b.hit)];
    const hits = this.raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      if (h.object === this.ground) {
        // the planet is in front... unless it's the translucent beam behind the ground
        return null;
      }
      let o = h.object;
      while (o && !o.userData.button) o = o.parent;
      if (o) return o.userData.button;
    }
    return null;
  }

  // signed angle (radians) from the sleigh's heading to a planet-local direction; + = left
  targetAngle(dir) {
    const w = dir.clone().applyQuaternion(this.planet.quaternion);
    return Math.atan2(-w.x, -w.z);
  }
  targetDistance(dir) {
    const w = dir.clone().applyQuaternion(this.planet.quaternion);
    return Math.acos(THREE.MathUtils.clamp(w.y, -1, 1));
  }
  nextTarget() {
    let best = null, bd = 9;
    for (const b of this.buttons) {
      if (b.done) continue;
      const d = this.targetDistance(b.dir);
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  }
  focusTarget() {
    const t = this.nextTarget();
    if (!t) return false;
    this.autopilot = t;
    this.speed = 0.22;
    return true;
  }

  updateHUD(biome) {
    const delivered = this.game.delivered;
    const list = DESTINATIONS.map((d) => `<div class="delivery ${delivered.has(d.level) ? 'done' : ''}"><div class="dot"></div><span>${d.title}</span></div>`).join('');
    ui.setTopLeft(`<h3>🎁 Presents to deliver (${delivered.size}/4)</h3>${list}`);
    const w = WEATHER[biome.weather];
    const t = this.nextTarget();
    let compass = '';
    if (t) {
      const ang = this.targetAngle(t.dir);
      const deg = -THREE.MathUtils.radToDeg(ang);
      const km = Math.round(this.targetDistance(t.dir) * R * 40);
      compass = `<div style="margin-top:8px">Nearest: <b>${t.dest.title}</b><br>
        <span style="display:inline-block;font-size:26px;transform:rotate(${deg}deg)">⬆️</span> ${km} km
        ${this.autopilot ? ' · <b style="color:#ffd76a">autopilot</b>' : ''}</div>`;
    }
    ui.setTopRight(`<h3>🌍 Animal Land</h3>Flying over <b>${biome.name}</b><br>Weather: ${w?.label || 'Calm night'}<br>Speed: ${'❄'.repeat(Math.max(1, Math.round(this.speed * 20)))}${compass}`);
    ui.setBottom(`<kbd>W</kbd><kbd>S</kbd> speed &nbsp; <kbd>A</kbd><kbd>D</kbd> steer &nbsp; drag mouse = look around 360° &nbsp; scroll = zoom &nbsp; <kbd>V</kbd> Fergs' eyes &nbsp; <kbd>F</kbd> autopilot &nbsp; <b>click a glowing button</b> to land`);
  }

  setMouse(ndc) { this.mouseNDC = ndc; }

  exit() {
    audio.stopMusic();
    this.renderer.domElement.style.cursor = '';
  }
}
