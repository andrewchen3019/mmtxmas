// Mini Fergs falls in the lava: he catches fire, chars black, and is eaten away from the feet up
// along a glowing edge until only smoke and drifting embers are left.
import * as THREE from 'three';

const CHAR = 1.0;                  // seconds until he is burnt black
const EAT = [0.75, 2.2];           // when the dissolve starts and ends
export const BURN_TIME = 3.1;      // the whole thing, including the last smoke drifting off
const N = 320;
const FLAME = 0, SMOKE = 1, EMBER = 2;
const rnd = (a, b) => a + Math.random() * (b - a);

export class Burn {
  // `height` is the figure's height in metres; the effect lives in `scene` but stays hidden until start()
  constructor(scene, figure, height) {
    this.figure = figure;
    this.height = height;
    this.active = false;
    this.u = { burnY: { value: 0 }, burnH: { value: height * 1.25 }, burnChar: { value: 0 }, burnEat: { value: 0 }, burnTime: { value: 0 } };
    this.swaps = null;

    const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
    geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
    this.pPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.pInfo = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage); // size, age 0..1, kind, seed
    geo.setAttribute('pPos', this.pPos); geo.setAttribute('pInfo', this.pInfo);
    geo.instanceCount = N;
    this.vel = new Float32Array(N * 3);
    this.dur = new Float32Array(N);
    this.points = new THREE.Mesh(geo, fireMaterial());
    this.points.frustumCulled = false; this.points.renderOrder = 4; this.points.visible = false;
    scene.add(this.points);
    // never added to the scene: the level's light pool borrows its settings
    this.light = new THREE.PointLight('#ff7a22', 0, 9, 1.6);
  }

  start() {
    this.stop();
    this.active = true;
    this.t = 0; this.next = 0; this.owed = [0, 0, 0]; this.puffed = false;
    this.pInfo.array.fill(0);
    this.u.burnY.value = this.figure.position.y;
    this.u.burnChar.value = this.u.burnEat.value = 0;
    this.swaps = [];
    const made = new Map();
    const burnt = (m) => { if (!made.has(m)) made.set(m, burningMaterial(m, this.u)); return made.get(m); };
    this.figure.traverse((o) => {
      if (!o.isMesh) return;
      this.swaps.push({ o, material: o.material, castShadow: o.castShadow });
      o.material = Array.isArray(o.material) ? o.material.map(burnt) : burnt(o.material);
    });
    this.made = [...made.values()];
    this.points.visible = true;
  }

  // put the figure back as it was
  stop() {
    for (const s of this.swaps || []) { s.o.material = s.material; s.o.castShadow = s.castShadow; }
    for (const m of this.made || []) m.dispose();
    this.swaps = this.made = null;
    this.active = false;
    this.points.visible = false;
    this.light.intensity = 0;
    this.figure.rotation.z = 0;
    this.figure.visible = true;
  }

  // returns true once it's all over
  update(dt) {
    if (!this.active) return true;
    const t = this.t += dt, u = this.u, f = this.figure;
    const eat = THREE.MathUtils.clamp((t - EAT[0]) / (EAT[1] - EAT[0]), 0, 1);
    u.burnTime.value = t;
    u.burnY.value = f.position.y;
    u.burnChar.value = Math.min(1, t / CHAR);
    u.burnEat.value = eat;
    if (eat > 0.55) for (const s of this.swaps) s.o.castShadow = false;
    f.visible = eat < 1;

    // arms up, legs kicking, until there's nothing left to kick with
    const panic = 1 - eat, L = f.userData.limbs || {};
    if (L.armL) L.armL.rotation.x = -2.3 + Math.sin(t * 27) * 0.5 * panic;
    if (L.armR) L.armR.rotation.x = -2.3 + Math.sin(t * 27 + 2) * 0.5 * panic;
    if (L.legL) L.legL.rotation.x = Math.sin(t * 24) * 0.5 * panic;
    if (L.legR) L.legR.rotation.x = -Math.sin(t * 24) * 0.5 * panic;
    f.rotation.z = Math.sin(t * 19) * 0.12 * panic;

    // the fire climbs with what is left of him
    const lo = eat * this.height, fire = t < 0.15 ? t / 0.15 : 1 - THREE.MathUtils.smoothstep(t, EAT[1] - 0.35, EAT[1] + 0.1);
    this.emit(FLAME, 95 * fire * dt, lo);
    this.emit(EMBER, (30 + 60 * eat) * fire * dt, lo);
    this.emit(SMOKE, 16 * (0.3 + eat) * fire * dt, lo);
    if (!this.puffed && t > EAT[1] - 0.25) { // vaporized
      this.puffed = true;
      this.emit(SMOKE, 16, this.height * 0.3, 1.6);
      this.emit(EMBER, 55, this.height * 0.3, 2.2);
      this.emit(FLAME, 18, this.height * 0.3, 1.5);
    }
    this.light.intensity = 16 * fire * (0.8 + 0.2 * Math.sin(t * 31) * Math.sin(t * 17));
    this.light.position.copy(f.position); this.light.position.y += 0.7;

    const p = this.pPos.array, q = this.pInfo.array, v = this.vel;
    for (let j = 0; j < N; j++) {
      const i = j * 3, k = j * 4;
      if (!q[k]) continue;
      q[k + 1] += dt / this.dur[j];
      if (q[k + 1] >= 1) { q[k] = 0; continue; }
      const kind = q[k + 2], drag = Math.exp(-dt * (kind === SMOKE ? 1.4 : 0.9));
      if (kind === EMBER) { v[i] += Math.sin(t * 9 + j) * 3 * dt; v[i + 2] += Math.cos(t * 8 + j * 2) * 3 * dt; }
      v[i] *= drag; v[i + 2] *= drag;
      p[i] += v[i] * dt; p[i + 1] += v[i + 1] * dt; p[i + 2] += v[i + 2] * dt;
    }
    this.pPos.needsUpdate = this.pInfo.needsUpdate = true;
    return t >= BURN_TIME;
  }

  emit(kind, count, lo, blast = 0) {
    this.owed[kind] += count;
    const o = this.figure.position, p = this.pPos.array, q = this.pInfo.array, v = this.vel;
    while (this.owed[kind] >= 1) {
      this.owed[kind]--;
      const j = this.next, i = j * 3, k = j * 4; this.next = (j + 1) % N;
      const a = rnd(0, Math.PI * 2), r = Math.sqrt(Math.random()) * 0.27, out = 0.15 + blast * Math.random();
      p[i] = o.x + Math.cos(a) * r; p[i + 2] = o.z + Math.sin(a) * r;
      p[i + 1] = o.y + rnd(Math.min(lo, this.height * 0.8), this.height * (kind === FLAME ? 0.85 : 1));
      v[i] = Math.cos(a) * out; v[i + 2] = Math.sin(a) * out;
      v[i + 1] = kind === FLAME ? rnd(0.7, 1.7) : kind === SMOKE ? rnd(0.5, 1.1) : rnd(0.6, 2.4);
      q[k] = kind === FLAME ? rnd(0.22, 0.46) : kind === SMOKE ? rnd(0.5, 0.95) : rnd(0.018, 0.045);
      q[k + 1] = 0.001; q[k + 2] = kind; q[k + 3] = Math.random();
      this.dur[j] = kind === FLAME ? rnd(0.3, 0.6) : kind === SMOKE ? rnd(0.8, 1.6) : rnd(0.6, 1.5);
    }
  }
}

const NOISE = /* glsl */`
float bH(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
float bN(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(bH(i), bH(i + vec3(1, 0, 0)), f.x), mix(bH(i + vec3(0, 1, 0)), bH(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(bH(i + vec3(0, 0, 1)), bH(i + vec3(1, 0, 1)), f.x), mix(bH(i + vec3(0, 1, 1)), bH(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

// A stand-in for one of the figure's materials that chars and dissolves (it's soon black, so the finer details can go)
function burningMaterial(src, u) {
  const m = new THREE.MeshStandardMaterial({
    color: src.color, map: src.map || null, normalMap: src.normalMap || null, vertexColors: src.vertexColors,
    roughness: src.roughness ?? 0.6, metalness: src.metalness ?? 0, side: THREE.DoubleSide,
  });
  if (src.emissive) { m.emissive.copy(src.emissive); m.emissiveIntensity = src.emissiveIntensity; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBurn;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvBurn = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vBurn; uniform float burnY, burnH, burnChar, burnEat, burnTime;
        ${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 bp = vec3(vBurn.x, vBurn.y - burnY, vBurn.z);
        float bn = bN(bp * 11.0) * 0.65 + bN(bp * 29.0) * 0.35;
        float bLeft = bp.y / burnH * 0.62 + bn * 0.38 - burnEat * 1.05 + 0.02;   // < 0: gone
        if (burnEat > 0.0 && bLeft < 0.0) discard;
        float bBlack = smoothstep(0.0, 0.35, burnChar * 1.35 - bp.y / burnH * 0.5 - bn * 0.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.01, 0.009), bBlack);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance *= 1.0 - bBlack;
        // smouldering cracks, and the white-hot edge where he's being eaten away
        float bCrack = smoothstep(0.07, 0.0, abs(bN(bp * 15.0 + 7.0) - 0.5)) * bBlack * (0.6 + 0.4 * sin(burnTime * 13.0 + bn * 20.0));
        totalEmissiveRadiance += vec3(2.2, 0.36, 0.03) * bCrack;
        if (burnEat > 0.0) totalEmissiveRadiance += mix(vec3(2.4, 0.3, 0.02), vec3(7.0, 2.8, 0.5), smoothstep(0.06, 0.0, bLeft)) * smoothstep(0.11, 0.02, bLeft);`);
  };
  m.customProgramCacheKey = () => 'burning';
  return m;
}

// Flames (added to the picture), smoke (laid over it) and sparks, all in one draw with premultiplied alpha
function fireMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec3 pPos; attribute vec4 pInfo;
      varying vec2 vQ; varying vec3 vI;
      void main() {
        float age = pInfo.y, kind = pInfo.z;
        float s = pInfo.x * (kind < 0.5 ? 1.0 - 0.55 * age : kind < 1.5 ? 0.6 + 1.1 * age : 1.0 - 0.6 * age);
        vec2 q = position.xy; vQ = q * 2.0; vI = pInfo.yzw;
        if (kind < 0.5) q.y *= 1.7;
        vec4 c = viewMatrix * vec4(pPos, 1.0);
        c.xy += q * s;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vI;
      ${NOISE}
      void main() {
        float age = vI.x, kind = vI.y, seed = vI.z * 61.0, r = length(vQ);
        if (kind < 0.5) {
          float n = bN(vec3(vQ.x * 2.0, vQ.y * 1.6 - age * 3.0, seed));
          float w = length(vec2(vQ.x * (1.25 + 0.6 * vQ.y), vQ.y));   // narrows to a tip
          float a = smoothstep(0.85, 0.15, w + (n - 0.5) * 0.9) * smoothstep(1.0, 0.45, age) * smoothstep(1.0, 0.8, r);
          vec3 c = mix(vec3(1.5, 0.2, 0.012), vec3(2.6, 1.0, 0.16), a * (1.0 - age));
          gl_FragColor = vec4(c * a * 0.6, a * 0.25);
        } else if (kind < 1.5) {
          float n = bN(vec3(vQ * 1.8, seed + age)) * 0.6 + bN(vec3(vQ * 4.0, seed)) * 0.4;
          float a = smoothstep(1.0, 0.2, r + (n - 0.5) * 0.9) * smoothstep(0.0, 0.15, age) * (1.0 - age) * smoothstep(1.0, 0.8, r) * 0.55;
          gl_FragColor = vec4(mix(vec3(0.12, 0.045, 0.02), vec3(0.035), min(1.0, age * 2.0)) * a, a);
        } else {
          float a = smoothstep(1.0, 0.3, r) * (1.0 - age * age);
          gl_FragColor = vec4(mix(vec3(6.0, 2.4, 0.4), vec3(1.6, 0.16, 0.01), age) * a, a * 0.5);
        }
      }`,
  });
}
