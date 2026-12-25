// Post-processing pipeline: HDR rendering -> ambient occlusion (N8AO) -> bloom on lights,
// lava and windows -> filmic tone mapping -> anti-aliasing -> a camera-like finish
// (vignette, tiny chromatic aberration, film grain, gentle night colour grade).
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { N8AOPass } from 'n8ao';
import { phone } from './touch.js';
import { SoftBloomPass } from './bloom.js';
import { SHADE_GLSL, shadeUniforms } from './shade.js';

// Quality: 'high' (AO + bloom + SMAA), 'medium' (MSAA + bloom), 'low' (no AO/bloom, lower resolution)
const urlQ = new URLSearchParams(location.search).get('quality');
export const quality = {
  level: ['high', 'medium', 'low'].includes(urlQ) ? urlQ : phone ? 'medium' : 'high',
  forced: !!urlQ,
  listeners: new Set(),
  set(l) { this.level = l; this.listeners.forEach((f) => f(l)); },
  cycle() { this.set({ high: 'medium', medium: 'low', low: 'high' }[this.level]); },
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null },
    time: { value: 0 },
    vignette: { value: 0.35 },
    grain: { value: 0.045 },
    aberration: { value: 0.0005 },
    lift: { value: new THREE.Vector3(0.006, 0.008, 0.02) },
    resolution: { value: new THREE.Vector2(1, 1) },
  },
  vertexShader: /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; uniform float time; uniform float vignette; uniform float grain; uniform float aberration;
    uniform vec3 lift; uniform vec2 resolution;
    varying vec2 vUv;
    float hash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
    void main() {
      vec2 c = vUv - 0.5;
      float r2 = dot(c, c);
      vec2 off = c * r2 * aberration * 12.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv - off).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv + off).b;
      // cool, slightly lifted shadows like a night-time film stock
      col = col + lift * (1.0 - col);
      float lum = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(lum), col, 1.06);
      col *= 1.0 - vignette * smoothstep(0.1, 0.75, r2 * 1.6);
      float g = hash(vUv * resolution + fract(time * 13.7) * 100.0) - 0.5;
      col += g * grain * (1.0 - lum * 0.6);
      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }`,
};

// Repairs invalid (NaN / infinite) and absurdly bright pixels before bloom, whose wide blur would
// otherwise turn a single bad pixel into a black block that flashes across the screen.
// The exponent bits are tested directly because some drivers optimise isnan() away.
// The same pass lays the soft shadows of the characters on the ground (shade.js).
const RepairShader = {
  uniforms: { tDiffuse: { value: null }, ...shadeUniforms() },
  vertexShader: /* glsl */`void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */`
    uniform highp sampler2D tDiffuse;
${SHADE_GLSL}
    bool bad(vec3 c) { return any(equal(floatBitsToUint(c) & uvec3(0x7f800000u), uvec3(0x7f800000u))); }
    void main() {
      ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(tDiffuse, 0) - 1;
      vec3 c = texelFetch(tDiffuse, p, 0).rgb;
      if (bad(c)) { // use the good neighbours instead
        vec3 sum = vec3(0.0); float n = 0.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
          vec3 s = texelFetch(tDiffuse, clamp(p + ivec2(x, y), ivec2(0), top), 0).rgb;
          if (!bad(s)) { sum += min(s, vec3(500.0)); n += 1.0; }
        }
        c = sum / max(n, 1.0);
      }
      gl_FragColor = vec4(clamp(c, 0.0, 500.0) * groundShade(p, vec2(top + 1)), 1.0);
    }`,
};

export class Pipeline {
  constructor(renderer, scene, camera, opts = {}) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.opts = Object.assign({ bloom: 0.45, bloomRadius: 0.5, bloomThreshold: 1.0, ao: 1.0, aoRadius: 1.6, exposure: 1.0 }, opts);
    this.time = 0;
    this.build();
    this.onQ = () => { this.dispose(); this.build(); };
    quality.listeners.add(this.onQ);
  }

  build() {
    const r = this.renderer;
    const q = quality.level;
    r.setPixelRatio(Math.min(devicePixelRatio, q === 'low' ? (phone ? 1.25 : 1) : q === 'medium' ? 1.5 : 2));
    const size = r.getDrawingBufferSize(new THREE.Vector2());
    const w = size.x, h = size.y;
    const depth = () => (q === 'high' && this.opts.ao > 0 ? null : new THREE.DepthTexture(w, h, THREE.UnsignedIntType));
    const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: q === 'medium' ? 4 : 0, depthTexture: depth() });
    const c = new EffectComposer(r, rt);
    c.renderTarget2.depthTexture = depth(); // its own: a cloned one shares its pixels with the first, which would then be read while drawn into
    c.setPixelRatio(1);
    c.setSize(w, h);
    if (q === 'high' && this.opts.ao > 0) {
      const ao = new N8AOPass(this.scene, this.camera, w, h);
      ao.configuration.gammaCorrection = false;
      ao.configuration.aoRadius = this.opts.aoRadius;
      ao.configuration.distanceFalloff = 1.0;
      ao.configuration.intensity = 2.5 * this.opts.ao;
      ao.configuration.halfRes = true;
      ao.setQualityMode('Medium');
      this.aoPass = ao;
      c.addPass(ao);
    } else {
      c.addPass(new RenderPass(this.scene, this.camera));
    }
    this.repair = new ShaderPass(RepairShader);
    c.addPass(this.repair);
    if (q !== 'low' && this.opts.bloom > 0) {
      this.bloom = new SoftBloomPass(w, h, this.opts.bloom, this.opts.bloomRadius, this.opts.bloomThreshold);
      c.addPass(this.bloom);
    }
    c.addPass(new OutputPass());
    if (q === 'high') c.addPass(new SMAAPass(w, h));
    this.grade = new ShaderPass(GradeShader);
    this.grade.uniforms.resolution.value.set(w, h);
    if (q === 'low') this.grade.uniforms.grain.value = 0.02;
    c.addPass(this.grade);
    this.composer = c;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = this.opts.exposure;
    r.shadowMap.enabled = true;
    r.shadowMap.type = q === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.w = w; this.h = h;
  }

  setExposure(e) { this.opts.exposure = e; this.renderer.toneMappingExposure = e; }

  resize() {
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    if (size.x === this.w && size.y === this.h) return;
    this.dispose();
    this.build();
  }

  render(dt) {
    this.time += dt;
    this.renderer.toneMappingExposure = this.opts.exposure;
    this.grade.uniforms.time.value = this.time;
    const u = this.repair.uniforms;
    if (u.shN.value) {
      this.camera.updateMatrixWorld();
      u.shInv.value.multiplyMatrices(this.camera.matrixWorld, this.camera.projectionMatrixInverse);
      u.tDepth.value = (this.aoPass ? this.aoPass.beautyRenderTarget : this.composer.readBuffer).depthTexture;
    }
    this.composer.render(dt);
  }

  dispose() {
    this.composer?.passes.forEach((p) => p.dispose?.());
    this.composer?.renderTarget1.dispose();
    this.composer?.renderTarget2.dispose();
    this.composer = null;
    this.aoPass = null;
    this.bloom = null;
  }

  destroy() {
    quality.listeners.delete(this.onQ);
    this.dispose();
  }
}

// Simple frame-time watchdog: if the game runs slowly for a few seconds, step quality down once.
export class AutoQuality {
  constructor() { this.acc = 0; this.n = 0; this.cool = 4; }
  tick(dt) {
    if (quality.forced || quality.level === 'low') return;
    this.cool -= dt;
    if (this.cool > 0) return;
    this.acc += dt; this.n++;
    if (this.acc > 3) {
      const avg = this.acc / this.n;
      this.acc = 0; this.n = 0;
      if (avg > 1 / 28) {
        quality.set(quality.level === 'high' ? 'medium' : 'low');
        this.cool = 5;
      }
    }
  }
}
