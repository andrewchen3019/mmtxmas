// Physically-inspired night sky: gradient with horizon glow (city light pollution or lava
// glow), thousands of real-looking stars with colour and twinkle, the Milky Way with dust
// lanes, and a textured full moon with a soft halo. Also builds the reflection environment.
import * as THREE from 'three';
import { tex } from './materials.js';

const VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize((modelMatrix * vec4(position, 0.0)).xyz);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww; // always at the far plane
}`;

const FRAG = /* glsl */`
uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glowColor; uniform float glowAmt;
uniform vec3 moonDir; uniform sampler2D moonTex; uniform float moonSize; uniform float moonBright;
uniform float starAmt; uniform float time; uniform float milky; uniform vec3 groundColor;
varying vec3 vDir;

float h13(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p *= 2.03; a *= 0.5; } return s; }

vec3 starLayer(vec3 d, float scale, float thresh, float sizeK) {
  vec3 p = d * scale;
  vec3 cell = floor(p);
  vec3 r = h33(cell);
  if (r.x < thresh) return vec3(0.0);
  vec3 c = cell + 0.25 + h33(cell + 3.7) * 0.5;
  float dist = length(p - c);
  float mag = pow((r.x - thresh) / (1.0 - thresh), 3.0);
  float core = exp(-dist * dist * sizeK / (0.25 + mag));
  float tw = 0.75 + 0.25 * sin(time * (2.0 + r.y * 5.0) + r.z * 40.0);
  // star colour from temperature: orange -> white -> blue
  vec3 col = mix(vec3(1.0, 0.72, 0.45), vec3(1.0), smoothstep(0.0, 0.5, r.y));
  col = mix(col, vec3(0.7, 0.82, 1.0), smoothstep(0.6, 1.0, r.y));
  return col * core * (0.25 + mag * 5.0) * tw;
}

void main() {
  vec3 d = normalize(vDir);
  float y = d.y;
  float hz = pow(1.0 - max(y, 0.0), 6.0);
  vec3 col = mix(zenith, horizon, pow(1.0 - max(y, 0.0), 3.0));
  col += glowColor * glowAmt * pow(1.0 - abs(y), 10.0);
  // stars fade into the horizon haze
  float vis = smoothstep(-0.02, 0.25, y) * starAmt;
  vec3 stars = starLayer(d, 180.0, 0.92, 700.0) + starLayer(d, 420.0, 0.965, 1400.0) * 0.6;
  // milky way band
  vec3 bn = normalize(vec3(0.35, 0.55, 0.75));
  float band = exp(-pow(dot(d, bn) * 3.2, 2.0));
  float mw = fbm(d * 6.0) * 0.6 + fbm(d * 18.0) * 0.4;
  float dust = smoothstep(0.45, 0.75, fbm(d * 9.0 + 4.0));
  vec3 milkyCol = vec3(0.55, 0.6, 0.8) * band * mw * (1.0 - dust * 0.85) * milky * 0.09;
  stars *= 1.0 + band * milky * 1.5;
  stars += starLayer(d, 900.0, 0.9, 2000.0) * band * milky * 0.8;
  col += (stars + milkyCol) * vis;
  // moon
  float md = dot(d, moonDir);
  float ang = acos(clamp(md, -1.0, 1.0));
  if (ang < moonSize) {
    vec3 up = abs(moonDir.y) > 0.99 ? vec3(1, 0, 0) : vec3(0, 1, 0);
    vec3 mx = normalize(cross(up, moonDir)); vec3 my = cross(moonDir, mx);
    vec2 uv = vec2(dot(d, mx), dot(d, my)) / sin(moonSize);
    float rr = length(uv);
    float z = sqrt(max(0.0, 1.0 - rr * rr));
    vec3 sp = vec3(uv, z);
    float lon = atan(sp.x, sp.z) / 6.28318 + 0.5; float lat = asin(clamp(sp.y, -1.0, 1.0)) / 3.14159 + 0.5;
    vec3 mt = texture2D(moonTex, vec2(lon * 0.5 + 0.25, lat)).rgb;
    float limb = 0.55 + 0.45 * z;
    float edge = smoothstep(1.0, 0.97, rr);
    col = mix(col, mt * moonBright * limb * vec3(1.0, 0.97, 0.9), edge);
  }
  col += vec3(0.6, 0.65, 0.8) * moonBright * 0.05 * exp(-ang * 9.0) + vec3(0.4, 0.45, 0.6) * moonBright * 0.02 * exp(-ang * 2.5);
  // below the horizon: dark ground colour (only visible from high up)
  col = mix(col, groundColor, smoothstep(0.0, -0.08, y));
  gl_FragColor = vec4(col, 1.0);
}`;

export function makeSky(opts = {}) {
  const o = {
    zenith: '#01030a', horizon: '#0d1a33', glow: '#ff9a4a', glowAmt: 0.0,
    moonDir: new THREE.Vector3(-0.45, 0.55, -0.7), moonSize: 0.035, moonBright: 3.0,
    stars: 1.0, milky: 1.0, ground: '#05070c', ...opts,
  };
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      zenith: { value: new THREE.Color(o.zenith) },
      horizon: { value: new THREE.Color(o.horizon) },
      glowColor: { value: new THREE.Color(o.glow) },
      glowAmt: { value: o.glowAmt },
      moonDir: { value: o.moonDir.clone().normalize() },
      moonTex: { value: tex('moon.jpg', true, false) },
      moonSize: { value: o.moonSize },
      moonBright: { value: o.moonBright },
      starAmt: { value: o.stars },
      milky: { value: o.milky },
      time: { value: 0 },
      groundColor: { value: new THREE.Color(o.ground) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(500, 48, 32), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  // (the matrix too, or the sky would lag a frame behind and be missing altogether after a jump)
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.matrixWorld.setPosition(cam.position); };
  mesh.userData.update = (t) => { mat.uniforms.time.value = t; };
  return mesh;
}

// Reflection/ambient environment rendered from the sky itself (plus a dim ground), so shiny
// things reflect the real horizon glow and the moon.
export function skyEnvironment(renderer, sky, groundColor = '#0a0c12') {
  const scene = new THREE.Scene();
  const clone = new THREE.Mesh(sky.geometry, sky.material.clone());
  clone.material.uniforms = THREE.UniformsUtils.clone(sky.material.uniforms);
  clone.material.uniforms.moonTex.value = sky.material.uniforms.moonTex.value;
  clone.material.uniforms.starAmt.value = 0; // stars only add noise to reflections
  clone.material.uniforms.moonSize.value *= 3; // a bigger, softer moon for nicer glints
  scene.add(clone);
  const g = new THREE.Mesh(new THREE.CircleGeometry(400, 32), new THREE.MeshBasicMaterial({ color: groundColor }));
  g.rotation.x = -Math.PI / 2;
  g.position.y = -3;
  scene.add(g);
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(scene, 0.02, 0.1, 1000);
  pm.dispose();
  clone.material.dispose();
  return rt.texture;
}
