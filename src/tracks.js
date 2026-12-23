// Tracks in the snow. Every foot that comes down is stamped into a height map of the ground around Fergs, seen
// from above; the snow surfaces (materials.js) read it and are dented, shaded and packed down there, and the
// snowbanks (drifts.js) really open up. The map is two tiles side by side: a sharp one close by and a coarse one
// for the trails further off. Stamps are remembered, so a trail is still there when Fergs comes back to it.
//   r: snow pushed up at the edges (m), far below 0 where a bank was ploughed   g, b: height of the ground stamped (weighted), weight   a: how deep (m)
import * as THREE from 'three';
import { trackUniforms as U } from './materials.js';
import { quality } from './render.js';

const NEAR = 20, FAR = 90; // metres across
const MAX = 12000, FRESH = 96;
export const FOOT = { frog: 0, bear: 1, trench: 2, body: 3 };
const REACH = [0.2, 0.32, 0.5, 0.8]; // half the size of each stamp, with what it pushes up around it

const VERT = /* glsl */`
attribute vec4 a; attribute vec4 b; // x, z, height, yaw; kind, width (negative: a left foot), length, depth
uniform vec3 win; // centre and half size of the tile
varying vec2 vP; varying vec2 vW; varying vec4 vB; varying float vY;
void main() {
  float R = b.x < 0.5 ? ${REACH[0]} : b.x < 1.5 ? ${REACH[1]} : b.x < 2.5 ? ${REACH[2]} : ${REACH[3]};
  vec2 q = position.xy * R * vec2(abs(b.y), b.z);
  float c = cos(a.w), s = sin(a.w);
  vec2 w = a.xy + vec2(c * q.x + s * q.y, -s * q.x + c * q.y); // local +y is the way the foot points
  vP = position.xy * R * vec2(sign(b.y), 1.0); vW = w; vB = b; vY = a.z;
  gl_Position = vec4((w - win.xy) / win.z, 0.0, 1.0);
}`;
const FRAG = /* glsl */`
precision highp float;
varying vec2 vP; varying vec2 vW; varying vec4 vB; varying float vY;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float ell(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
float cap(vec2 p, vec2 a, vec2 b, float r) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)) - r; }
void main() {
  vec2 p = vP;
  float n = noise(vW * 34.0), m = noise(vW * 11.0 + 7.0), d, soft = 0.012, floorK = 1.0, lip = 0.42;
  if (vB.x < 0.5) { // a frog's webbed foot: heel, three long toes with round tips, and the web between them
    p.x += 0.012;
    d = ell(p - vec2(0.0, -0.062), vec2(0.044, 0.056));
    vec2 o = vec2(0.0, -0.045), t1 = vec2(-0.088, 0.075), t2 = vec2(0.004, 0.125), t3 = vec2(0.082, 0.082);
    d = min(d, min(cap(p, o, t1, 0.016), min(cap(p, o, t2, 0.017), cap(p, o, t3, 0.016))));
    d = min(d, min(length(p - t1), min(length(p - t2), length(p - t3))) - 0.024);
    float web = max(ell(p - vec2(0.0, -0.03), vec2(0.085, 0.1)), -p.y - 0.05);
    floorK = d < 0.0 ? 1.0 : mix(1.0, 0.55, smoothstep(0.0, 0.014, d));
    d = min(d, web);
  } else if (vB.x < 1.5) { // a bear's paw: a broad sole and four toes
    d = ell(p - vec2(0.0, -0.05), vec2(0.108, 0.135));
    d = min(d, min(min(length(p - vec2(-0.09, 0.09)), length(p - vec2(0.088, 0.085))) - 0.036, min(length(p - vec2(-0.034, 0.135)), length(p - vec2(0.034, 0.133))) - 0.04));
    floorK = 0.88 + 0.12 * smoothstep(0.03, -0.05, d) - 0.18 * smoothstep(0.05, 0.075, p.y) * (1.0 - smoothstep(0.075, 0.1, p.y));
  } else if (vB.x < 2.5) { // ploughed through a bank
    d = length(p) - 0.27 + (m - 0.5) * 0.1; soft = 0.11; n = 0.5;
    floorK = 0.85 + 0.15 * m;
  } else { // somebody fell over
    d = ell(p, vec2(0.4, 0.62)) + (m - 0.5) * 0.08; soft = 0.05; floorK = 0.75 + 0.25 * m; lip = 0.3;
  }
  d += (n - 0.5) * soft * 0.9;
  float in_ = 1.0 - smoothstep(-soft, soft, d);
  float depth = vB.w * in_ * floorK * (0.88 + 0.24 * n);
  // what was in the way is pushed up in crumbs around it, most of it behind the foot
  float w = soft * 2.2, rim = exp(-pow((d - w) / (w * 0.75), 2.0)) * vB.w * lip * (0.25 + 1.3 * m * n + 0.35 * smoothstep(0.05, -0.12, p.y));
  if (vB.x > 1.5 && vB.x < 2.5) rim = -10.0 * in_; // marks what only concerns the banks, not the flat ground beside them
  float on = step(0.0015, depth + max(rim, 0.0));
  if (on < 0.5) discard;
  gl_FragColor = vec4(rim, vY, 1.0, depth);
}`;

const cellOf = (x, z) => `${Math.round(x / 0.14)},${Math.round(z / 0.14)}`;

export class Tracks {
  constructor(renderer, scene) {
    this.renderer = renderer;
    const n = (this.n = quality.level === 'low' ? 768 : quality.level === 'medium' ? 1024 : 1536);
    this.rt = new THREE.WebGLRenderTarget(n * 2, n, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
    this.mat = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, uniforms: { win: { value: new THREE.Vector3() } }, side: THREE.DoubleSide,
      transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending,
      blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      blendEquationAlpha: THREE.MaxEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor,
    });
    const batch = (max) => {
      const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(2, 2);
      g.index = q.index; g.setAttribute('position', q.attributes.position);
      for (const k of ['a', 'b']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage));
      g.instanceCount = 0;
      const m = new THREE.Mesh(g, this.mat); m.frustumCulled = false;
      const s = new THREE.Scene(); s.add(m); s.matrixWorldAutoUpdate = false;
      return { g, s, a: g.attributes.a, b: g.attributes.b };
    };
    this.all = batch(MAX); this.fresh = batch(FRESH);
    this.cam = new THREE.Camera();
    this.near = new THREE.Vector2(1e9, 0); this.far = new THREE.Vector2(1e9, 0);
    this.carved = new Set(); this.cells = new Array(MAX);
    this.crumbs = new Crumbs(scene);
    this.clear();
    U.trkMap.value = this.rt.texture;
    U.trkTexel.value.set(NEAR / n, FAR / n);
  }
  clear() { this.i = this.count = this.nFresh = 0; this.carved.clear(); this.cells.fill(undefined); this.redraw = true; this.uploadFrom = MAX; this.uploadTo = 0; this.crumbs.clear(); }

  // Stamp a foot (or a body) at x, z on ground at height y. `side` is -1 for the left foot
  add(kind, x, y, z, yaw, depth, { side = 1, size = 1, cell } = {}) {
    const i = this.i, L = size * (0.96 + Math.random() * 0.08), A = [x, z, y, yaw], B = [kind, side < 0 ? -L : L, L, depth];
    if (this.cells[i] !== undefined) this.carved.delete(this.cells[i]); // the oldest one is snowed over
    this.cells[i] = cell;
    this.all.a.array.set(A, i * 4); this.all.b.array.set(B, i * 4);
    this.uploadFrom = Math.min(this.uploadFrom, i); this.uploadTo = Math.max(this.uploadTo, i + 1);
    if (this.nFresh < FRESH) { this.fresh.a.array.set(A, this.nFresh * 4); this.fresh.b.array.set(B, this.nFresh * 4); }
    this.nFresh++;
    this.i = (i + 1) % MAX;
    if (this.count === MAX) this.redraw = true; else this.count++;
  }
  // Somebody `r` wide wades through a bank `depth` deep: it opens up where nobody has been yet.
  // Returns how deep the loose snow in front of them still is.
  wade(x, y, z, r, depth) {
    const k = cellOf(x, z);
    if (this.carved.has(k)) return 0;
    this.carved.add(k);
    this.add(FOOT.trench, x, y, z, Math.random() * 6.28, Math.min(0.45, depth * 1.35), { size: r / 0.3, cell: k });
    return depth;
  }

  looseAt(x, z) { return !this.carved.has(cellOf(x, z)); }

  update(at, dt) {
    this.crumbs.update(dt);
    if (Math.max(Math.abs(at.x - this.near.x), Math.abs(at.z - this.near.y)) > 3) { this.near.set(at.x, at.z); this.redraw = true; }
    if (Math.max(Math.abs(at.x - this.far.x), Math.abs(at.z - this.far.y)) > 10) { this.far.set(at.x, at.z); this.redraw = true; }
    if (!this.redraw && !this.nFresh) return;
    if (this.nFresh > FRESH) this.redraw = true;
    if (this.redraw) { // also what was only drawn as fresh ones since the last time
      for (const k of ['a', 'b']) { const t = this.all[k]; t.clearUpdateRanges(); if (this.uploadTo > this.uploadFrom) { t.addUpdateRange(this.uploadFrom * 4, (this.uploadTo - this.uploadFrom) * 4); t.needsUpdate = true; } }
      this.uploadFrom = MAX; this.uploadTo = 0;
      this.all.g.instanceCount = this.count;
    } else { this.fresh.g.instanceCount = this.nFresh; this.fresh.a.needsUpdate = this.fresh.b.needsUpdate = true; }
    const r = this.renderer, scene = (this.redraw ? this.all : this.fresh).s, n = this.n, t = this.rt;
    const old = { rt: r.getRenderTarget(), auto: r.autoClear, alpha: r.getClearAlpha(), color: r.getClearColor(new THREE.Color()), shadow: r.shadowMap.autoUpdate };
    r.autoClear = false; r.shadowMap.autoUpdate = false; r.setClearColor(0x000000, 0);
    U.trkMap.value = null; // never read while it is being drawn
    t.scissorTest = true;
    [[this.near, NEAR], [this.far, FAR]].forEach(([c, size], k) => {
      t.viewport.set(k * n, 0, n, n); t.scissor.set(k * n, 0, n, n);
      t.texture.generateMipmaps = k === 1 || !this.made; // once both are done
      this.mat.uniforms.win.value.set(c.x, c.y, size / 2);
      r.setRenderTarget(t);
      if (this.redraw) r.clear(true, false, false);
      r.render(scene, this.cam);
    });
    this.made = true;
    r.setRenderTarget(old.rt); r.autoClear = old.auto; r.setClearColor(old.color, old.alpha); r.shadowMap.autoUpdate = old.shadow;
    U.trkMap.value = t.texture;
    U.trkWin.value.set(this.near.x, this.near.y, this.far.x, this.far.y);
    U.trkOn.value = 1;
    this.redraw = false; this.nFresh = 0;
  }
  dispose() { U.trkOn.value = 0; U.trkMap.value = null; this.rt.dispose(); this.mat.dispose(); this.all.g.dispose(); this.fresh.g.dispose(); }
}

// Little clumps of snow that feet kick up
class Crumbs {
  constructor(scene, max = 160) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: '#f2f6ff', roughness: 0.95 }), max);
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
    this.p = Array.from({ length: max }, () => ({ life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0, floor: 0 }));
    this.k = 0; this.m = new THREE.Matrix4(); this.busy = true;
    scene.add(this.mesh);
  }
  clear() { for (const p of this.p) p.life = 0; this.busy = true; }
  // n clumps from x, y, z, thrown along (dx, dz)
  kick(n, x, y, z, dx, dz, up = 1.1, spread = 0.12) {
    const R = () => Math.random() - 0.5;
    while (n-- > 0) {
      const p = this.p[(this.k = (this.k + 1) % this.p.length)], s = 0.35 + Math.random() * 0.6;
      Object.assign(p, { life: 1, x: x + R() * 2 * spread, y: y + 0.03 + Math.random() * spread, z: z + R() * 2 * spread, vx: dx * s + R() * 0.9, vy: up * (0.5 + Math.random()), vz: dz * s + R() * 0.9, r: 0.006 + Math.random() ** 3 * 0.022, floor: y });
    }
    this.busy = true;
  }
  update(dt) {
    if (!this.busy) return;
    this.busy = false;
    this.p.forEach((p, i) => {
      if (p.life > 0) {
        this.busy = true;
        if (p.y > p.floor || p.vy > 0) { p.vy -= 9 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; } else p.life -= dt * 0.9; // lies there, then melts into the rest
      }
      const s = p.life > 0 ? p.r * Math.min(1, p.life * 2) : 0;
      this.m.makeScale(s, s * 0.8, s).setPosition(p.x, p.y, p.z);
      this.mesh.setMatrixAt(i, this.m);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
