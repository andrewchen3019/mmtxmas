// Soft shadows under the characters. Only the moon casts real (shadow-mapped) shadows, so indoors and on shaded
// streets everybody would seem to hover. Here each character near the camera is an upright capsule, and every
// pixel of the ground around them is darkened by how much of the sky, and of the nearest lamp, that capsule hides.
// The pixel's place in the world is worked out from the depth buffer, so it falls right on steps and slopes too.
import * as THREE from 'three';

export const CASTERS = 8;
const vec4s = () => Array.from({ length: CASTERS }, () => new THREE.Vector4());

export const shadeUniforms = () => ({
  tDepth: { value: null }, shN: { value: 0 }, shInv: { value: new THREE.Matrix4() },
  shFoot: { value: vec4s() }, // feet, and the radius of the body
  shHead: { value: vec4s() }, // the ground below the feet (y), the height of the body, how dark, how much of the light is the lamp's
  shUp: { value: vec4s() },   // the way the ground faces
  shLamp: { value: vec4s() }, // the lamp
});

export const SHADE_GLSL = /* glsl */`
  uniform highp sampler2D tDepth; uniform int shN; uniform mat4 shInv;
  uniform vec4 shFoot[${CASTERS}]; uniform vec4 shHead[${CASTERS}]; uniform vec4 shUp[${CASTERS}]; uniform vec4 shLamp[${CASTERS}];
  // how near the ray p + s * d (s in 0..1) passes the upright line from a, h high; .y = s at that point
  vec2 shNear(vec3 p, vec3 d, vec3 a, float h) {
    vec3 r = p - a; float A = dot(d, d), C = dot(d, r), f = r.y, b = d.y, D = A - b * b;
    float s = D > 1e-5 ? clamp((b * f - C) / D, 0.0, 1.0) : 0.0, t = clamp(b * s + f, 0.0, h);
    s = clamp((b * t - C) / A, 0.0, 1.0);
    return vec2(length(r + d * s - vec3(0.0, t, 0.0)), s);
  }
  float groundShade(ivec2 px, vec2 size) {
    if (shN == 0) return 1.0;
    float z = texelFetch(tDepth, px, 0).r;
    if (z >= 1.0) return 1.0;
    vec4 w = shInv * vec4(vec3((vec2(px) + 0.5) / size, z) * 2.0 - 1.0, 1.0); vec3 p = w.xyz / w.w;
    float lit = 1.0;
    for (int i = 0; i < ${CASTERS}; i++) {
      if (i >= shN) break;
      vec4 F = shFoot[i], H = shHead[i]; vec3 g = vec3(F.x, H.x, F.z), q = p - g; float far = length(q.xz);
      if (far > 3.2 * H.y || abs(q.y) > 2.2) continue;
      float up = dot(q, shUp[i].xyz), on = (1.0 - smoothstep(0.035, 0.11, up)) * smoothstep(-1.6, -0.3, up);
      if (on <= 0.0) continue;
      float gap = max(0.0, F.y - H.x);
      // the sky, hidden by the body overhead
      float k = far / (F.w * (1.15 + gap * 1.5)); lit *= 1.0 - on * H.z * exp(-k * k) * 0.62 * exp(-gap * 1.6);
      // the lamp: the edge gets softer the further the shadow falls from the feet
      if (H.w > 0.004) {
        vec3 L = shLamp[i].xyz - p; vec2 c = shNear(p, L, F.xyz + vec3(0.0, F.w * 0.7, 0.0), max(0.01, H.y - F.w * 1.5));
        float soft = 0.05 + 0.10 * c.y * length(L);
        lit *= 1.0 - on * H.w * (1.0 - smoothstep(F.w - soft, F.w + soft, c.x)) * (1.0 - smoothstep(1.2, 3.0, far / H.y));
      }
    }
    return lit;
  }`;

const _n = new THREE.Vector3(), _d = new THREE.Vector3();

// Fills the uniforms once per frame.
export class Shade {
  constructor(level) { this.l = level; this.list = []; this.state = new WeakMap(); }

  // who: any object that stays the same from frame to frame; feet: Vector3; r and h: of the body; y: of the ground below
  add(who, feet, r, h, y, dark = 1) { this.list.push({ who, feet, r, h, y, dark }); }

  // the lamp that lights a spot the most, and its share of the light there
  lamp(p) {
    let best = null, most = 0, sum = 0.10 + 0.22 * this.l.moon.intensity;
    for (const o of this.l.lightPool) {
      if (o.intensity <= 0) continue;
      _d.copy(o.position).sub(p); const d = _d.length(); if (d >= o.distance && o.distance > 0) continue;
      const fade = o.distance > 0 ? Math.max(0, 1 - (d / o.distance) ** 4) ** 2 : 1;
      const e = o.intensity * Math.pow(Math.max(d, 0.1), -o.decay) * fade * Math.max(0, _d.y / d);
      sum += e; if (e > most && _d.y > 0.7) { most = e; best = o; }
    }
    return best && { at: best.position, k: (most / sum) * 0.85 };
  }

  update(dt, uniforms) {
    const { camera } = this.l, list = this.list; this.list = [];
    for (const c of list) c.far = c.feet.distanceToSquared(camera.position);
    list.sort((a, b) => a.far - b.far);
    let n = 0;
    for (const c of list) {
      if (n === CASTERS || c.far > 45 * 45) break;
      let s = this.state.get(c.who);
      if (!s) this.state.set(c.who, (s = { lamp: new THREE.Vector3(), k: 0, n: new THREE.Vector3(0, 1, 0) }));
      // another lamp takes over: this one's shadow fades out before the next one's fades in
      const w = this.lamp(c.feet), same = w && s.lamp.distanceToSquared(w.at) < 0.01, ease = 1 - Math.exp(-dt * 7);
      if (w && !same && s.k < 0.02) s.lamp.copy(w.at);
      s.k += ((same ? w.k : 0) - s.k) * ease;
      // which way the ground faces, on a step or a floor straight up
      const G = (x, z) => this.l.ground(x, z), { x, z } = c.feet, e = 0.25;
      if (Math.abs(G(x, z) - c.y) < 0.05) _n.set(G(x - e, z) - G(x + e, z), 2 * e, G(x, z - e) - G(x, z + e)).normalize(); else _n.set(0, 1, 0);
      s.n.lerp(_n, ease).normalize();
      const dark = c.dark * (1 - Math.min(1, Math.max(0, Math.sqrt(c.far) - 30) / 15));
      uniforms.shFoot.value[n].set(x, c.feet.y, z, c.r);
      uniforms.shHead.value[n].set(c.y, c.h, dark, s.k * dark);
      uniforms.shUp.value[n].set(s.n.x, s.n.y, s.n.z, 0);
      uniforms.shLamp.value[n].set(s.lamp.x, s.lamp.y, s.lamp.z, 0);
      n++;
    }
    uniforms.shN.value = n;
  }
}
