// Bloom that spreads light the way a lens does. The picture is halved again and again with a wide filter and
// added back up with a soft tent filter, so the glow round a lamp is round at every size (a separable blur with
// short kernels leaves square halos), and the first step weighs very bright pixels down, so a light smaller than
// a pixel does not flash on and off as the camera moves.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const VERT = /* glsl */`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DOWN = /* glsl */`
  uniform sampler2D src; uniform vec2 texel; uniform float threshold;
  varying vec2 vUv;
  #ifdef FIRST
  vec3 lights(vec3 c) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return min(c, vec3(60.0)) * smoothstep(threshold * 0.9, threshold * 1.3, l); }
  #else
  #define lights(c) (c)
  #endif
  vec3 at(float x, float y) { return lights(texture2D(src, vUv + vec2(x, y) * texel).rgb); }
  void main() {
    vec3 a = at(-2.0, 2.0), b = at(0.0, 2.0), c = at(2.0, 2.0), d = at(-2.0, 0.0), e = at(0.0, 0.0), f = at(2.0, 0.0), g = at(-2.0, -2.0), h = at(0.0, -2.0), i = at(2.0, -2.0);
    vec3 j = at(-1.0, 1.0), k = at(1.0, 1.0), l = at(-1.0, -1.0), m = at(1.0, -1.0);
    vec3 q0 = (j + k + l + m) * 0.25, q1 = (a + b + d + e) * 0.25, q2 = (b + c + e + f) * 0.25, q3 = (d + e + g + h) * 0.25, q4 = (e + f + h + i) * 0.25;
    #ifdef FIRST
      const vec3 L = vec3(0.2126, 0.7152, 0.0722);
      vec4 w = vec4(0.125) / (1.0 + 0.12 * vec4(dot(q1, L), dot(q2, L), dot(q3, L), dot(q4, L))); float w0 = 0.5 / (1.0 + 0.12 * dot(q0, L));
      gl_FragColor = vec4((q0 * w0 + q1 * w.x + q2 * w.y + q3 * w.z + q4 * w.w) / (w0 + w.x + w.y + w.z + w.w), 1.0);
    #else
      gl_FragColor = vec4(q0 * 0.5 + (q1 + q2 + q3 + q4) * 0.125, 1.0);
    #endif
  }`;

const UP = /* glsl */`
  uniform sampler2D src; uniform vec2 texel; uniform float gain;
  varying vec2 vUv;
  void main() {
    vec4 d = vec4(texel, -texel.x, 0.0);
    vec3 s = texture2D(src, vUv).rgb * 4.0;
    s += (texture2D(src, vUv - d.xw).rgb + texture2D(src, vUv + d.xw).rgb + texture2D(src, vUv - d.wy).rgb + texture2D(src, vUv + d.wy).rgb) * 2.0;
    s += texture2D(src, vUv - d.xy).rgb + texture2D(src, vUv + d.xy).rgb + texture2D(src, vUv - d.zy).rgb + texture2D(src, vUv + d.zy).rgb;
    gl_FragColor = vec4(s / 16.0 * gain, 1.0);
  }`;

const LEVELS = 6;

export class SoftBloomPass extends Pass {
  // radius: 0 keeps the glow tight, 1 spreads it wide
  constructor(w, h, strength, radius, threshold) {
    super();
    this.needsSwap = false;
    this.strength = strength;
    this.targets = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }));
    // the share of each size of glow, small to large
    const share = Array.from({ length: LEVELS }, (_, i) => { const f = 1 - i * 0.17; return THREE.MathUtils.lerp(f, 1.15 - f, radius); });
    const sum = share.reduce((a, b) => a + b, 0);
    this.share = share.map((s) => s * 3 / sum);
    const U = () => ({ src: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: threshold }, gain: { value: 1 } });
    const make = (fragmentShader, extra) => new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: U(), depthTest: false, depthWrite: false, toneMapped: false, ...extra });
    const add = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, transparent: true };
    this.first = make(DOWN, { defines: { FIRST: '' } });
    this.down = make(DOWN);
    this.up = make(UP, add);
    this.quad = new FullScreenQuad(this.first);
    this.setSize(w, h);
  }

  setSize(w, h) {
    this.w = w; this.h = h;
    for (const t of this.targets) { w = Math.max(1, Math.round(w / 2)); h = Math.max(1, Math.round(h / 2)); t.setSize(w, h); }
  }

  pass(renderer, material, src, sw, sh, target, gain = 1) {
    const u = material.uniforms;
    u.src.value = src; u.texel.value.set(1 / sw, 1 / sh); u.gain.value = gain;
    this.quad.material = material;
    renderer.setRenderTarget(target);
    this.quad.render(renderer);
  }

  render(renderer, writeBuffer, readBuffer) {
    const T = this.targets, auto = renderer.autoClear;
    renderer.autoClear = false;
    this.pass(renderer, this.first, readBuffer.texture, this.w, this.h, T[0]);
    for (let i = 1; i < LEVELS; i++) this.pass(renderer, this.down, T[i - 1].texture, T[i - 1].width, T[i - 1].height, T[i]);
    for (let i = LEVELS - 1; i > 0; i--) {
      // what is in level i already includes the wider ones, relative to its own share
      this.pass(renderer, this.up, T[i].texture, T[i].width, T[i].height, T[i - 1], this.share[i] / this.share[i - 1]);
    }
    this.pass(renderer, this.up, T[0].texture, T[0].width, T[0].height, readBuffer, this.strength * this.share[0]);
    renderer.autoClear = auto;
  }

  dispose() {
    for (const t of this.targets) t.dispose();
    for (const m of [this.first, this.down, this.up]) m.dispose();
    this.quad.dispose();
  }
}
