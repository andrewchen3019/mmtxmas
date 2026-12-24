// A swimming pool with water that behaves like water: waves run over a height field (the shallow wave equation on
// a grid), bounce off the walls and are pushed about by whatever swims in it. The surface reflects at a flat
// angle and shows the tiles below, bent by the waves and lit by the bright lines (caustics) they throw.
import * as THREE from 'three';
import { audio } from '../audio.js';

const CELL = 0.12, STEP = 1 / 60, SPEED = 1.9, DROPS = 260;
const half = THREE.DataUtils.toHalfFloat, { clamp } = THREE.MathUtils;

export class Pool {
  // the water lies in x0..x1, z0..z1 with its surface at `y`, `depth` metres deep
  constructor({ x0, z0, x1, z1, y, depth }) {
    Object.assign(this, { x0, z0, x1, z1, y, depth });
    const nx = this.nx = Math.round((x1 - x0) / CELL), nz = this.nz = Math.round((z1 - z0) / CELL);
    this.cx = (x1 - x0) / nx; this.cz = (z1 - z0) / nz;
    this.h = new Float32Array(nx * nz); this.v = new Float32Array(nx * nz);
    this.data = new Uint16Array(nx * nz * 4); // height, slope along x, slope along z, curvature
    this.tex = new THREE.DataTexture(this.data, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
    this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    this.uniforms = { waves: { value: this.tex }, poolBox: { value: new THREE.Vector4(x0, z0, x1 - x0, z1 - z0) }, poolY: { value: y }, poolT: { value: 0 } };
    this.left = 0; this.time = 0; this.dropT = 0;
    this.group = new THREE.Group();
    this.buildSurface();
    this.buildDrops();
  }

  buildSurface() {
    const w = this.x1 - this.x0, d = this.z1 - this.z0;
    const fine = new THREE.TextureLoader().load(`${import.meta.env.BASE_URL}textures/water_n.jpg`);
    fine.wrapS = fine.wrapT = THREE.RepeatWrapping; fine.repeat.set(w / 1.6, d / 1.6);
    this.fine = fine;
    const m = new THREE.MeshPhysicalMaterial({ color: '#0d5468', roughness: 0.05, ior: 1.33, transparent: true, opacity: 0.2, depthWrite: false, normalMap: fine, normalScale: new THREE.Vector2(0.1, 0.1), envMapIntensity: 1.5 });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = `uniform sampler2D waves;\n${s.vertexShader}`
        .replace('#include <beginnormal_vertex>', 'vec4 wave = texture2D(waves, uv);\nvec3 objectNormal = normalize(vec3(-wave.y, 1.0, -wave.z));')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + vec3(0.0, wave.x, 0.0);');
      // see-through from above, a mirror at a flat angle
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float flat_ = pow(1.0 - saturate(abs(dot(normal, normalize(vViewPosition)))), 4.0);
        diffuseColor.a = saturate(mix(opacity, 0.92, flat_) + dot(reflectedLight.directSpecular + reflectedLight.indirectSpecular, vec3(0.33)));
        #include <opaque_fragment>`);
    };
    const g = new THREE.PlaneGeometry(1, 1, this.nx, this.nz).rotateX(-Math.PI / 2), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i) + 0.5, v = p.getZ(i) + 0.5; p.setXYZ(i, this.x0 + u * w, this.y, this.z0 + v * d); uv.setXY(i, u, v); }
    const s = new THREE.Mesh(g, m);
    s.receiveShadow = true; s.renderOrder = 1; s.frustumCulled = false;
    this.group.add(s);
  }

  // Give a material the look of something under this water: bent, bluer with depth, with dancing lines of light
  submerge(m) {
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.uniforms);
      s.vertexShader = `varying vec3 vPool;\n${s.vertexShader}`.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPool = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = `uniform sampler2D waves; uniform vec4 poolBox; uniform float poolY, poolT; varying vec3 vPool;
        float dance(vec2 p) { // the net of light under moving water
          vec2 i = p; float c = 1.0;
          for (int n = 0; n < 4; n++) { float t = poolT * 0.55 * (1.0 - 3.5 / float(n + 1)); i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + t) / 0.005), p.y / (cos(i.y + t) / 0.005))); }
          return pow(abs(1.17 - pow(c / 4.0, 1.4)), 8.0);
        }
        ${s.fragmentShader}`
        .replace('#include <map_fragment>', `float under = max(0.0, poolY - vPool.y), wet = step(0.001, under);
          vec3 ray = normalize(cameraPosition - vPool);
          vec2 top = vPool.xz + ray.xz * under / max(0.25, ray.y); // where the look comes through the surface
          vec4 wv = texture2D(waves, clamp((top - poolBox.xy) / poolBox.zw, 0.0, 1.0));
          vec4 lens = texture2D(waves, clamp((vPool.xz - poolBox.xy) / poolBox.zw, 0.0, 1.0));
          diffuseColor *= texture2D(map, vMapUv + wv.yz * under * 0.75);
          float way = under * (1.0 + 1.0 / max(0.3, ray.y));
          diffuseColor.rgb *= mix(vec3(1.0), exp(-way * vec3(0.62, 0.13, 0.08)), wet);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          float net = min(1.6, dance(mod((vPool.xz + wv.yz * under + vec2(vPool.y * 0.6)) * 2.6, 6.28318) - 250.0));
          float focus = clamp(-lens.w * under * 0.35, -0.5, 1.6);
          totalEmissiveRadiance += wet * (vec3(0.012, 0.075, 0.095) + diffuseColor.rgb * vec3(0.55, 0.95, 1.0) * (net * 0.55 + max(0.0, focus)) * smoothstep(0.0, 0.3, under));`);
    };
    return m;
  }

  buildDrops() {
    this.dp = new Float32Array(DROPS * 3).fill(-1e6); this.dv = new Float32Array(DROPS * 3); this.live = new Uint8Array(DROPS); this.di = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.dp, 3));
    const c = document.createElement('canvas'); c.width = c.height = 32;
    const x = c.getContext('2d'), r = x.createRadialGradient(13, 12, 1, 16, 16, 15);
    r.addColorStop(0, '#fff'); r.addColorStop(0.5, 'rgba(210,240,250,0.8)'); r.addColorStop(1, 'rgba(160,215,235,0)'); x.fillStyle = r; x.fillRect(0, 0, 32, 32);
    this.drops = new THREE.Points(g, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(c), size: 0.055, color: '#cfeaf2', transparent: true, opacity: 0.85, depthWrite: false }));
    this.drops.frustumCulled = false; this.drops.renderOrder = 2;
    this.group.add(this.drops);
  }

  inside(x, z) { return x > this.x0 && x < this.x1 && z > this.z0 && z < this.z1; }
  // Height of the surface over a place in the pool (feet at p.y); -Infinity elsewhere
  level(p) { return this.inside(p.x, p.z) && p.y < this.y + 0.3 && p.y > this.y - this.depth - 0.3 ? this.y + this.h[this.cell(p.x, p.z)] : -Infinity; }
  cell(x, z) { return clamp(Math.floor((z - this.z0) / this.cz), 0, this.nz - 1) * this.nx + clamp(Math.floor((x - this.x0) / this.cx), 0, this.nx - 1); }

  // push the water within r of (x, z) down (-) or up (+) by about `by` metres
  push(x, z, r, by) {
    const i0 = Math.max(0, Math.floor((x - r - this.x0) / this.cx)), i1 = Math.min(this.nx - 1, Math.ceil((x + r - this.x0) / this.cx));
    const j0 = Math.max(0, Math.floor((z - r - this.z0) / this.cz)), j1 = Math.min(this.nz - 1, Math.ceil((z + r - this.z0) / this.cz));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const d = Math.hypot(this.x0 + (i + 0.5) * this.cx - x, this.z0 + (j + 0.5) * this.cz - z) / r;
      if (d < 1) this.h[j * this.nx + i] += by * (0.5 + 0.5 * Math.cos(d * Math.PI));
    }
  }
  // A body in the water: it takes the place of water, which piles up where it goes and rushes in where it was
  body(pos, deep) {
    const b = this.was;
    if (b) this.push(b.x, b.z, 0.42, b.deep * 0.16);
    if (deep > 0) this.push(pos.x, pos.z, 0.42, -deep * 0.16);
    this.was = deep > 0 ? { x: pos.x, z: pos.z, deep } : null;
  }
  // something hits the surface; power 0 to 1
  splash(x, z, power) {
    this.push(x, z, 0.25 + power * 0.3, -0.05 - power * 0.13);
    for (let n = Math.round(6 + power * 60); n--;) {
      const i = this.di++ % DROPS, a = Math.random() * 6.283, v = (0.4 + Math.random()) * (0.5 + power), r = 0.05 + power * 0.22;
      this.live[i] = 1;
      this.dp.set([x + Math.cos(a) * r, this.y + 0.03, z + Math.sin(a) * r], i * 3);
      this.dv.set([Math.cos(a) * v, (1 + Math.random() * 1.6) * (0.8 + power), Math.sin(a) * v], i * 3);
    }
    audio.splash(new THREE.Vector3(x, this.y, z), power);
  }
  // a shot that goes through the surface on its next `len` metres
  shot(p, dir, len) {
    const t = (this.y - p.y) / dir.y;
    if (!(t >= 0 && t <= len)) return;
    const x = p.x + dir.x * t, z = p.z + dir.z * t;
    if (this.inside(x, z)) this.splash(x, z, 0.12);
  }

  update(dt, eye) {
    const near = Math.abs(eye.y - this.y) < 8 && Math.hypot(eye.x - (this.x0 + this.x1) / 2, eye.z - (this.z0 + this.z1) / 2) < 45;
    this.group.visible = near;
    if (!near) return;
    this.time += dt;
    this.uniforms.poolT.value = this.time;
    this.fine.offset.set(Math.sin(this.time * 0.13) * 0.1, this.time * 0.02);
    // the inlets at both ends keep it moving a little
    for (const [z, s] of [[this.z0 + 0.3, 1], [this.z1 - 0.3, -1]]) this.push((this.x0 + this.x1) / 2 + Math.sin(this.time * 0.7 * s) * 0.9, z, 0.4, Math.sin(this.time * 5.3 + s) * 0.05 * dt * 10 * 0.35);
    this.left = Math.min(this.left + dt, STEP * 4);
    while (this.left >= STEP) { this.left -= STEP; this.flow(); }
    this.rain(dt);
    this.upload();
  }
  flow() {
    const { nx, nz, h, v } = this, kx = (SPEED / this.cx) ** 2 * STEP, kz = (SPEED / this.cz) ** 2 * STEP;
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const c = h[i], a = k ? h[i - 1] : c, b = k < nx - 1 ? h[i + 1] : c, d = j ? h[i - nx] : c, e = j < nz - 1 ? h[i + nx] : c; // walls throw the waves back
      v[i] = (v[i] + (a + b - 2 * c) * kx + (d + e - 2 * c) * kz) * 0.994;
    }
    let sum = 0;
    for (let i = 0; i < h.length; i++) { h[i] = clamp(h[i] + v[i] * STEP, -0.25, 0.25); sum += h[i]; }
    sum /= h.length; // no water is made or lost
    for (let i = 0; i < h.length; i++) h[i] -= sum;
  }
  upload() {
    const { nx, nz, h, data } = this;
    for (let j = 0, i = 0; j < nz; j++) for (let k = 0; k < nx; k++, i++) {
      const c = h[i], a = k ? h[i - 1] : c, b = k < nx - 1 ? h[i + 1] : c, d = j ? h[i - nx] : c, e = j < nz - 1 ? h[i + nx] : c, q = i * 4;
      data[q] = half(c); data[q + 1] = half((b - a) / (2 * this.cx)); data[q + 2] = half((e - d) / (2 * this.cz)); data[q + 3] = half((a + b + d + e - 4 * c) / (this.cx * this.cz));
    }
    this.tex.needsUpdate = true;
  }
  rain(dt) {
    const { dp, dv, live } = this;
    for (let i = 0; i < DROPS; i++) {
      if (!live[i]) continue;
      const q = i * 3;
      dv[q + 1] -= 9.8 * dt;
      for (let k = 0; k < 3; k++) dp[q + k] += dv[q + k] * dt;
      if (dp[q + 1] > this.y || dv[q + 1] > 0) continue;
      if (this.inside(dp[q], dp[q + 2])) this.push(dp[q], dp[q + 2], 0.14, -0.012);
      live[i] = 0; dp[q + 1] = -1e6;
    }
    this.drops.geometry.attributes.position.needsUpdate = true;
  }
}
