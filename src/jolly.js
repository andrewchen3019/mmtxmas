// Fergs' two numbers. Health: Grinch guns drain it, potions restore it, and at 0 he dies. Jollyness:
// the Jolly Blaster's ammunition, collected as Jolly coins. This file holds the rules, the coins and
// potions, the guns' bolts and their splashes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, glow } from './models.js';
import { sparkTexture } from './materials.js';

export const JOLLY = {
  start: 100, max: 200,
  coin: 5,        // gained per Jolly coin
  shot: 2,        // spent per Jolly Blaster shot
  bearHits: 5,    // Jolly Blaster hits it takes to defeat a bear
  bearCoins: 5,   // coins a defeated bear drops: the shots it took and then some
};
export const HEALTH = {
  max: 100,       // full again at the start of every scene
  grinch: 3,      // lost to each Grinch bolt; bears fire bursts of three
  potion: 40,     // restored by a potion
  drinkBelow: 60, // a stored potion is drunk as soon as health is below this
  potions: 4,     // lying around outdoors in each scene; there is one more on each indoor floor, and one from the last bear of each squad
};

// ---------------------------------------------------------------- coins
let coinParts = null;
export function coinLook() {
  if (coinParts) return coinParts;
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  const disc = (r, col) => { g.fillStyle = col; g.beginPath(); g.arc(128, 128, r, 0, 7); g.fill(); };
  disc(128, '#ffc21a');
  // candy-cane rim
  for (let i = 0; i < 24; i++) {
    g.fillStyle = i % 2 ? '#fff6e8' : '#d81f2a';
    g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 122, (i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2); g.fill();
  }
  disc(98, '#b87800'); disc(93, '#ffc928');
  g.fillStyle = '#fff3b0'; g.strokeStyle = '#b87800'; g.lineWidth = 6;
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 32 : 74; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  const face = new THREE.MeshStandardMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.35, metalness: 0.3 });
  const edge = new THREE.MeshStandardMaterial({ color: '#ffc21a', emissive: '#ff9a10', emissiveIntensity: 0.5, roughness: 0.3, metalness: 0.7 });
  const geo = new THREE.CylinderGeometry(1, 1, 0.22, 32);
  geo.rotateX(Math.PI / 2); // faces forward, so it can spin upright
  return (coinParts = { geo, mats: [edge, face, face] });
}

// a round red flask with a heart-warming glow
let potionParts = null;
export function potionLook() {
  if (potionParts) return potionParts;
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 24);
  const flask = lathe([[0, -1], [0.45, -1], [0.8, -0.75], [0.92, -0.35], [0.8, 0.05], [0.42, 0.38], [0.26, 0.55], [0.26, 0.85]]);
  const band = lathe([[0.27, 0.72], [0.38, 0.74], [0.38, 0.88], [0.24, 0.9]]);
  const cork = lathe([[0.22, 0.8], [0.24, 1.15], [0, 1.17]]);
  const bar = (w, h) => new THREE.BoxGeometry(w, h, 1.98).translate(0, -0.35, 0); // a white cross, front and back
  const geo = mergeGeometries([flask, band, cork, mergeGeometries([bar(0.72, 0.24), bar(0.24, 0.72)])], true);
  const m = (color, e, k, r, metalness = 0) => new THREE.MeshStandardMaterial({ color, emissive: e, emissiveIntensity: k, roughness: r, metalness });
  return (potionParts = { geo, mats: [m('#e0142c', '#ff1030', 0.7, 0.12), m('#ffc21a', '#ff9a10', 0.3, 0.3, 0.7), m('#a8743c', '#000000', 0, 0.9), m('#ffffff', '#ffffff', 0.6, 0.4)], glow: '#ff3a55' });
}

const PULL = 0.28; // seconds a coin takes to fly to whoever collects it
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);

// Things to collect: Jolly coins, or whatever `look` gives (potions)
export class Coins {
  // radius: coin size. reach / reachY: how near you must come. halo: glow size (in pixels if haloPx).
  // wrap: the world repeats every `wrap` metres (the overworld)
  // count: how many coins there can ever be, dropped ones included
  constructor(scene, count, { radius = 0.2, reach = 0.9, reachY = 1.2, halo = 1.1, haloPx = false, bob = 0.06, wrap = 0, look = coinLook() } = {}) {
    Object.assign(this, { radius, reach, reachY, bob, wrap });
    const { geo, mats } = look;
    this.items = [];
    this.mesh = new THREE.InstancedMesh(geo, mats, Math.max(1, count));
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.haloPos = new Float32Array(Math.max(1, count) * 3);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.BufferAttribute(this.haloPos, 3).setUsage(THREE.DynamicDrawUsage));
    this.halo = new THREE.Points(hg, new THREE.PointsMaterial({ color: look.glow || '#ffb637', size: halo, sizeAttenuation: !haloPx, map: sparkTexture(), transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.halo.frustumCulled = false;
    scene.add(this.mesh, this.halo);
  }
  set(spots) { this.items = spots.map((p) => ({ x: p.x, y: p.y, z: p.z, taken: false, pull: 0 })); this.base = this.mesh.count = this.items.length; }
  drop(p) { this.items.push({ x: p.x, y: p.y, z: p.z, taken: false, pull: 0 }); this.mesh.count = this.items.length; }
  reset() { this.items.length = this.mesh.count = this.base; // dropped coins go
    for (const c of this.items) { c.taken = false; c.pull = 0; } }

  // spin the coins and collect those near `who` (null: just spin). Calls onCollect for each one.
  update(t, dt, who, onCollect) {
    const W = this.wrap;
    this.items.forEach((c, i) => {
      _p.set(c.x, c.y, c.z);
      let size = c.taken ? 0 : this.radius;
      if (!c.taken) {
        if (W && who) { _p.x -= W * Math.round((c.x - who.x) / W); _p.z -= W * Math.round((c.z - who.z) / W); }
        _p.y += Math.sin(t * 2.2 + i) * this.bob;
        if (who && !c.pull && Math.abs(_p.y - who.y) < this.reachY && Math.hypot(_p.x - who.x, _p.z - who.z) < this.reach) c.pull = 1e-3;
        if (c.pull && who) {
          c.pull += dt / PULL;
          if (c.pull >= 1) { c.taken = true; size = 0; onCollect?.(c); } else { _p.lerp(who, c.pull * c.pull); size *= 1 - 0.7 * c.pull; }
        }
      }
      this.haloPos[i * 3] = _p.x; this.haloPos[i * 3 + 1] = size ? _p.y : -1e6; this.haloPos[i * 3 + 2] = _p.z;
      _q.setFromAxisAngle(Y, t * 2.4 + i * 0.5);
      this.mesh.setMatrixAt(i, _m.compose(_p, _q, _s.setScalar(size)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.halo.geometry.setDrawRange(0, this.items.length);
    this.halo.geometry.attributes.position.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the Jolly Blaster
// A toy blaster: candy-cane barrel, holly-green body, gold star. Points along +Z, grip at the origin.
export function makeJollyBlaster() {
  const g = new THREE.Group();
  const add = (geo, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
  const red = mat('#d81f2a', { roughness: 0.35 }), white = mat('#fff6e8', { roughness: 0.35 }), green = mat('#1f7a3a', { roughness: 0.4 }), gold = mat('#ffc21a', { roughness: 0.3, metalness: 0.6 });
  add(new THREE.BoxGeometry(0.075, 0.09, 0.2), green, 0, 0.05, 0);
  add(new THREE.BoxGeometry(0.05, 0.12, 0.055), red, 0, -0.03, -0.05, 0.25);
  for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.034, 0.034, 0.045, 14), i % 2 ? white : red, 0, 0.06, 0.12 + i * 0.045, Math.PI / 2);
  add(new THREE.CylinderGeometry(0.058, 0.04, 0.05, 16), gold, 0, 0.06, 0.4, Math.PI / 2);
  add(new THREE.SphereGeometry(0.03, 12, 8), glow('#ff5a3a', 4), 0, 0.06, 0.41);
  add(new THREE.SphereGeometry(0.045, 14, 10), glow('#ffc040', 2), 0, 0.12, -0.02); // the jollyness tank
  return g;
}

// ---------------------------------------------------------------- bolts and splashes
const KINDS = {
  jolly: { core: [3.2, 1.1, 0.35], halo: '#ff5a48', size: 0.07, speed: 85, life: 0.9 },
  grinch: { core: [0.5, 3.0, 0.3], halo: '#3dff4a', size: 0.1, speed: 48, life: 2 },
};
const SPARKS = 240;

export class Bolts {
  constructor(scene) {
    this.scene = scene;
    this.live = [];
    this.spare = { jolly: [], grinch: [] };
    this.geo = new THREE.SphereGeometry(1, 12, 8);
    // splash sparks, shared by every hit
    const g = new THREE.BufferGeometry();
    this.sp = new Float32Array(SPARKS * 3).fill(-1e6); this.sc = new Float32Array(SPARKS * 3);
    this.sv = new Float32Array(SPARKS * 3); this.sl = new Float32Array(SPARKS); this.sb = new Float32Array(SPARKS * 3); this.si = 0;
    g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.16, map: sparkTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.sparks.frustumCulled = false;
    scene.add(this.sparks);
  }
  fire(kind, from, dir, target = null) {
    const K = KINDS[kind];
    let mesh = this.spare[kind].pop();
    if (!mesh) {
      mesh = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(...K.core) }));
      mesh.scale.set(K.size, K.size, K.size * 9); // a streak along the line of flight
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTexture(), color: K.halo, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false }));
      halo.scale.setScalar(9);
      mesh.add(halo);
    }
    mesh.position.copy(from);
    mesh.lookAt(from.clone().add(dir));
    this.scene.add(mesh);
    this.live.push({ kind, mesh, pos: from.clone(), dir: dir.clone().normalize(), speed: K.speed, life: K.life, target });
  }
  remove(b) { this.scene.remove(b.mesh); this.spare[b.kind].push(b.mesh); this.live.splice(this.live.indexOf(b), 1); }
  clear() { while (this.live.length) this.remove(this.live[0]); this.sl.fill(0); this.sp.fill(-1e6); }

  // advance every bolt; hit(bolt, length) tells how it ends: null to fly on, or the point it struck
  update(dt, hit) {
    for (const b of [...this.live]) {
      b.life -= dt;
      const at = hit(b, b.speed * dt);
      if (!this.live.includes(b)) continue; // everything was cleared by the hit
      if (at || b.life <= 0) { if (at) this.splash(b.kind, at, 14); this.remove(b); continue; }
      b.pos.addScaledVector(b.dir, b.speed * dt);
      b.mesh.position.copy(b.pos);
    }
    const { sp, sc, sv, sl, sb } = this;
    for (let i = 0; i < SPARKS; i++) {
      if (sl[i] <= 0) continue;
      sl[i] -= dt * 1.7;
      const k = i * 3, a = Math.max(0, sl[i]);
      sv[k + 1] -= 6 * dt;
      for (let q = 0; q < 3; q++) { sp[k + q] = a ? sp[k + q] + sv[k + q] * dt : -1e6; sc[k + q] = sb[k + q] * a; }
    }
    this.sparks.geometry.attributes.position.needsUpdate = this.sparks.geometry.attributes.color.needsUpdate = true;
  }
  splash(kind, at, n = 14, power = 2.6) {
    const pal = kind === 'potion' ? [[1, 0.15, 0.3], [1, 0.5, 0.6], [1, 1, 1]] : kind === 'grinch' ? [[0.2, 1, 0.2], [0.7, 1, 0.2]] : [[1, 0.25, 0.2], [1, 0.8, 0.25], [0.3, 1, 0.45], [1, 1, 1]];
    for (let j = 0; j < n; j++) {
      const i = this.si++ % SPARKS, k = i * 3, a = Math.random() * 6.283, c = pal[j % pal.length], v = power * (0.4 + Math.random() * 0.6);
      this.sl[i] = 0.7 + Math.random() * 0.3;
      this.sp[k] = at.x; this.sp[k + 1] = at.y; this.sp[k + 2] = at.z;
      this.sv[k] = Math.cos(a) * v; this.sv[k + 1] = v * (Math.random() * 1.4 - 0.2); this.sv[k + 2] = Math.sin(a) * v;
      for (let q = 0; q < 3; q++) this.sb[k + q] = c[q];
    }
  }
}

// Where along a -> a + dir*len does a bolt touch an upright capsule (feet at `feet`)? Point or null.
export function strike(a, dir, len, feet, height, r) {
  const n = Math.max(1, Math.ceil(len / 0.12));
  for (let i = 1; i <= n; i++) {
    const t = (i / n) * len, x = a.x + dir.x * t, y = a.y + dir.y * t, z = a.z + dir.z * t;
    const dy = y - THREE.MathUtils.clamp(y, feet.y + r * 0.6, feet.y + height - r * 0.6);
    if ((x - feet.x) ** 2 + (z - feet.z) ** 2 + dy * dy < r * r) return new THREE.Vector3(x, y, z);
  }
  return null;
}
