// The city round the playable streets: a street grid with lamps and traffic, blocks of prewar brick, concrete,
// glass and art-deco buildings with everything that stands on real roofs, a harbour with a bridge, and mountains.
// Everything is batched into a few chunks that share one facade shader: windows are not a picture but computed per
// pixel (rooms with depth close by, averaged light far away, so nothing shimmers).
import * as THREE from 'three';

const DETAIL = 470; // buildings nearer than this get their full set of roof and facade details
const rng = (a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const rgb = (c) => { const k = new THREE.Color(c); return [k.r, k.g, k.b]; };
const T = { CURTAIN: 0, MASONRY: 1, RIBBON: 2, GRID: 3, CONDO: 4, ROOF: 6, PLAIN: 7, GLOW: 8 };

// ------------------------------------------------------------------ shaders
const NOISE = /* glsl */`
  float h1(float n) { return fract(sin(n * 91.345 + 3.7) * 47453.5453); }
  float h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  // share of a pixel (w wide) covered by the stripes a..b that repeat every P
  float pulse(float x, float P, float a, float b, float w) {
    w = max(w, 1e-4); float x0 = (x - w * 0.5) / P, x1 = (x + w * 0.5) / P, n = b - a;
    return clamp(((floor(x1) - floor(x0)) * n + clamp(fract(x1) * P - a, 0.0, n) - clamp(fract(x0) * P - a, 0.0, n)) / w, 0.0, 1.0);
  }`;
const HAZE = /* glsl */`
  uniform vec3 hzCol; uniform vec3 hzGlow; uniform float hzDen;
  vec3 haze(vec3 c, vec3 wp) { // far things sink into the colour of the sky behind them
    vec3 d = wp - cameraPosition; float L = length(d), f = L * hzDen;
    return mix(c, hzCol + hzGlow * pow(1.0 - abs(d.y / L), 10.0), 1.0 - exp(-f * f));
  }`;
function patch(m, uniforms, vary, head, body, rough, emis, norm = '') {
  m.fog = false;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    // flat: the values are the same all over a face, and interpolating them would shake the random numbers drawn from them
    const V = 'flat varying vec4 vA, vB, vC; varying vec2 vU; varying vec3 vP, vNw;';
    s.vertexShader = `attribute vec4 aA, aB, aC; attribute vec2 aU; ${V}\n${s.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA; vB = aB; vC = aC; vU = aU; vP = (modelMatrix * vec4(transformed, 1.0)).xyz; vNw = normal;');
    s.fragmentShader = `${V}\n${NOISE}${HAZE}${head}\n${s.fragmentShader}`
      .replace('#include <color_fragment>', body)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = gMetal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${norm}`)
      .replace('#include <emissivemap_fragment>', emis)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = haze(gl_FragColor.rgb, vP);');
  };
  m.customProgramCacheKey = () => vary;
  return m;
}

// vA: wall width, bottom and top of this part, seed   vB: kind, share of lit rooms, bay, storey   vC: colour, floodlight
const facadeMaterial = (U) => patch(new THREE.MeshStandardMaterial(), U, 'skyline-facade', /* glsl */`
  float gRough, gMetal, gGlass; vec3 gEmis;
  // a look into a room: s across, V going in; lit ceiling with fittings, back wall, floor
  vec3 room(vec2 p, vec2 size, vec3 d, float id, float office) {
    float D = office > 0.5 ? 7.0 : 4.2;
    vec3 k = vec3(((d.x > 0.0 ? size.x : 0.0) - p.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x), ((d.y > 0.0 ? size.y : 0.0) - p.y) / (abs(d.y) < 1e-3 ? 1e-3 : d.y), D / d.z);
    float t = min(k.x, min(k.y, k.z)); vec3 q = vec3(p, 0.0) + d * t;
    vec3 wall = mix(vec3(0.85, 0.80, 0.72), vec3(0.55, 0.42, 0.34), step(0.6, h1(id + 3.0)));
    vec3 c = wall * (0.55 + 0.25 * q.y / size.y);
    if (t == k.y) c = d.y > 0.0 ? vec3(0.8) + 2.2 * (office > 0.5 ? step(0.72, fract(q.z / 2.4)) * step(0.25, fract(q.x / 1.6)) : smoothstep(0.5, 0.2, length(q.xz - vec2(size.x, D) * 0.5))) : vec3(0.26, 0.2, 0.16);
    else if (t == k.z) { // furniture, shelves and pictures against the back wall
      float a = h2(floor(vec2(q.x * 1.3, 1.0)) + id); c *= q.y < 0.7 + a * 1.1 ? 0.35 + 0.3 * a : 1.0;
    }
    return c / (1.0 + 0.03 * t * t);
  }
  uniform sampler2D signs;
  // the same for a shop: goods on shelves at the back and along the sides, spotlights, and a display just inside the pane
  vec3 shopRoom(vec2 p, vec2 size, vec3 d, float id) {
    float D = 5.5;
    vec3 k = vec3(((d.x > 0.0 ? size.x : 0.0) - p.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x), ((d.y > 0.0 ? size.y : 0.0) - p.y) / (abs(d.y) < 1e-3 ? 1e-3 : d.y), D / d.z);
    float t = min(k.x, min(k.y, k.z)); vec3 q = vec3(p, 0.0) + d * t, c;
    if (k.y <= min(k.x, k.z)) c = d.y > 0.0 ? vec3(0.55) + 3.0 * smoothstep(0.13, 0.08, length(fract(q.xz / vec2(size.x / 4.0, 1.4)) * vec2(size.x / 4.0, 1.4) - vec2(size.x / 8.0, 0.7))) : vec3(0.34, 0.27, 0.21) * (0.85 + 0.2 * h1(floor(q.x * 5.0) + id));
    else {
      vec2 b = vec2(k.z <= k.x ? q.x : q.z + 20.0, q.y), g = vec2(b.x / 0.24, b.y / 0.42); float r = h2(floor(g) + id), f = fract(g.y);
      vec3 goods = 0.04 + 0.46 * pow(vec3(h1(r * 91.0), h1(r * 47.0 + 2.0), h1(r * 23.0 + 5.0)) * vec3(1.0, 0.85, 0.7), vec3(1.7));
      c = b.y > 2.35 ? vec3(0.62, 0.56, 0.48) : f < 0.12 ? vec3(0.30, 0.21, 0.14) : f < 0.35 + 0.5 * h1(r * 13.0) && abs(fract(g.x) - 0.5) < 0.42 ? goods : vec3(0.20, 0.17, 0.14);
      c *= 0.75 + 0.5 * smoothstep(0.0, 2.3, b.y);
    }
    c /= 1.0 + 0.02 * t * t;
    float z = 0.7 / d.z; vec3 e = vec3(p, 0.0) + d * z; // the display: boxes of different heights on a plinth, some with a figure on them
    if (z < t) {
      float w = size.x / 7.0, i = floor(e.x / w), h = h1(i * 3.0 + id), x = (fract(e.x / w) - 0.5) * w, top = 0.35 + 0.5 * h;
      vec3 col = 0.03 + 0.42 * pow(vec3(h1(h * 33.0), h1(h * 71.0) * 0.8, h1(h * 19.0) * 0.8), vec3(1.6)); col = mix(vec3(dot(col, vec3(0.34))), col, 0.45);
      if (e.y < top && abs(x) < 0.42 * w) c = mix(vec3(0.72, 0.68, 0.62), col, step(0.5, h)) * (0.6 + 0.5 * e.y);
      else if (h > 0.45 && length(vec2(x / 0.17, (e.y - top - 0.32) / 0.34)) < 1.0) c = col * 0.8;
      else if (h > 0.45 && length(vec2(x, e.y - top - 0.76)) < 0.11) c = vec3(0.62, 0.55, 0.48);
    }
    return c;
  }`, /* glsl */`
  float kind = floor(vB.x + 0.5), seed = vA.w; vec2 fw = fwidth(vU) + 1e-4;
  gRough = 0.85; gMetal = 0.0; gGlass = 0.0; gEmis = vec3(0.0);
  vec3 base = vC.rgb; float up = step(0.5, vNw.y);
  vec3 street = vec3(1.0, 0.56, 0.25) * (0.5 * exp(-max(vP.y, 0.0) / 7.0) + 0.10 * exp(-vP.y / 38.0)), sky = vec3(0.055, 0.05, 0.065);
  if (kind < 5.5) {
    float W = vA.x, nb = max(1.0, floor(W / vB.z + 0.5)), bw = W / nb, fl = vB.w, y = vU.y - 4.8, shop = step(y, 0.0) * step(vA.y, 1.0);
    vec2 cell = vec2(floor(vU.x / bw), floor(y / fl)), p = vec2(vU.x - cell.x * bw, y - cell.y * fl);
    float r0 = h1(seed), r1 = h1(seed + 1.0), office = kind == 0.0 || kind == 2.0 ? 1.0 : 0.0;
    vec4 w = vec4(0.05, bw - 0.05, 0.95, fl - 0.04);                                      // glass from slab to slab
    if (kind == 1.0) { float m = bw * (0.5 - mix(0.2, 0.3, r0)); w = vec4(m, bw - m, 0.85, fl - 0.6); }
    if (kind == 2.0) w = vec4(0.04, bw - 0.04, 1.0, fl - 0.8);
    if (kind == 3.0) w = vec4(bw * 0.15, bw * 0.85, 0.45, fl - 0.45);
    if (kind == 4.0) w = vec4(0.1, bw - 0.1, 0.12, fl - 0.4);
    float far = smoothstep(0.35, 1.1, max(fw.x / bw, fw.y / fl)), near = 1.0 - smoothstep(0.06, 0.22, max(fw.x, fw.y));
    float cov = pulse(vU.x, bw, w.x, w.y, fw.x) * pulse(y, fl, w.z, w.w, fw.y);
    float solidBay = kind == 4.0 ? step(h2(vec2(cell.x, seed)), 0.28) * (1.0 - far) : 0.0;
    cov *= (1.0 - solidBay) * step(4.0, W) * smoothstep(vA.z - 0.9, vA.z - 1.2, vU.y) * step(vA.y + 0.4, vU.y) * (1.0 - shop);
    // ---- the wall
    float grime = 0.72 + 0.36 * vn(vU * vec2(0.35, 0.06) + seed) + 0.12 * vn(vU * vec2(2.3, 0.35) + seed * 2.0) - 0.05;
    base *= grime;
    if (kind == 1.0) {
      base *= 1.0 - 0.22 * near * pulse(vU.y, 0.24, 0.0, 0.05, fw.y);                    // brick courses
      float s = pulse(vU.x, bw, w.x - 0.12, w.y + 0.12, fw.x);
      base = mix(base, vec3(0.42, 0.38, 0.33) * grime, s * (pulse(y, fl, w.z - 0.2, w.z, fw.y) + pulse(y, fl, w.w, w.w + 0.22, fw.y)) * (1.0 - shop)); // sills and lintels
      base *= 1.0 - 0.3 * s * pulse(y, fl, w.z - 0.75, w.z - 0.2, fw.y) * h2(cell + seed); // streaks under them
    } else if (kind == 0.0) { base = mix(base * 0.35, base, pulse(vU.x, bw, 0.0, 0.05, fw.x)); gRough = 0.22; gMetal = 0.55; }
    else base *= 1.0 - 0.4 * max(pulse(y, fl, 0.0, 0.05, fw.y), pulse(vU.x, bw, 0.0, 0.03, fw.x)); // panel joints
    // ---- the rooms behind the glass
    float id = h2(cell + vec2(seed * 7.0, seed * 3.0)), fr = h2(vec2(cell.y, seed + 5.0));
    float want = vB.y * (office > 0.5 ? (fr < 0.09 ? 6.0 : fr < 0.55 ? 0.25 : 1.25) : 1.0);
    float on = office > 0.5 ? step(h2(vec2(floor(cell.x / 4.0), cell.y) + seed), want) * step(0.12, id) : step(id, want);
    float q = h1(id * 57.0 + 1.0), dim = 0.22 + 0.78 * q * q;
    vec3 warm = mix(vec3(1.0, 0.62, 0.30), vec3(1.0, 0.80, 0.55), h1(id * 31.0)), cool = mix(vec3(1.0, 0.90, 0.72), vec3(0.78, 0.90, 1.0), step(0.75, fr));
    vec3 tint = office > 0.5 ? cool : (h1(id * 13.0) > 0.93 ? vec3(0.45, 0.6, 1.0) : warm), glow = tint * dim;
    if (near > 0.01) {
      vec3 V = normalize(vP - cameraPosition), N = normalize(vNw), S = normalize(cross(vec3(0, 1, 0), N));
      vec3 inside = room(p, vec2(bw, fl), vec3(dot(V, S), V.y, max(0.05, -dot(V, N))), id * 91.0, office);
      float blind = office < 0.5 ? step(fl - 0.4 - (h1(id * 71.0) - 0.35) * fl, p.y) : 0.0; // drawn part of the way down
      float side = office < 0.5 ? step(min(p.x - w.x, w.y - p.x), 0.16 * bw * h1(id * 17.0)) : 0.0;
      glow = mix(glow, tint * dim * mix(inside * 1.25, vec3(0.62) * (0.8 + 0.2 * sin(p.x * 40.0)), max(blind, side)), near);
      float bar = kind == 1.0 ? max(1.0 - smoothstep(0.03, 0.05, abs(p.y - mix(w.z, w.w, 0.52))), 0.0) : 1.0 - smoothstep(0.02, 0.04, abs(p.x - bw * 0.5));
      cov *= 1.0 - bar * near * 0.9;
      cov *= 1.0 - 0.6 * near * smoothstep(w.w - 0.22, w.w - 0.1, p.y) * (1.0 - office);  // shadow of the reveal
    }
    gEmis = mix(glow * on + vec3(0.006, 0.008, 0.013), (office > 0.5 ? cool * 1.0 : warm) * vB.y * 0.5, far) * cov * 1.15;
    gGlass = cov;
    // ---- shops at street level
    if (shop > 0.5) {
      float sw = max(3.6, W / max(1.0, floor(W / 5.5 + 0.5))), c = floor(vU.x / sw), hs = h2(vec2(c, seed)), sx = pulse(vU.x, sw, 0.3, sw - 0.3, fw.x);
      float win = sx * pulse(vU.y, 99.0, 0.55, 3.3, fw.y), sgn = sx * pulse(vU.y, 99.0, 3.55, 4.25, fw.y), open = step(0.35, hs);
      float pc = floor(h1(hs * 9.0) * 6.0); // the painted board: bottle green, burgundy, navy, black, teal or cream
      vec3 sc = pc < 1.0 ? vec3(0.02, 0.09, 0.045) : pc < 2.0 ? vec3(0.17, 0.02, 0.028) : pc < 3.0 ? vec3(0.022, 0.04, 0.13) : pc < 4.0 ? vec3(0.02) : pc < 5.0 ? vec3(0.016, 0.055, 0.065) : vec3(0.42, 0.35, 0.24);
      vec3 light = mix(vec3(1.0, 0.76, 0.48), vec3(0.95, 0.97, 1.0), step(0.8, hs)), inside = vec3(0.19, 0.17, 0.145);
      float close = 1.0 - smoothstep(0.05, 0.16, max(fw.x, fw.y));
      if (close > 0.01) { vec3 V = normalize(vP - cameraPosition), N = normalize(vNw), S = normalize(cross(vec3(0, 1, 0), N)); inside = mix(inside, shopRoom(vec2(vU.x - c * sw, vU.y - 0.45), vec2(sw, 3.4), vec3(dot(V, S), V.y, max(0.05, -dot(V, N))), floor(hs * 997.0)), close); }
      float post = near * max(1.0 - smoothstep(0.03, 0.05, abs(fract(vU.x / sw * 3.0 + 0.5) - 0.5) * sw / 3.0), 1.0 - smoothstep(0.03, 0.05, abs(vU.y - 2.75)));
      win *= 1.0 - post;
      // the name over the door, from the sheet of signs
      vec2 sq = vec2((vU.x - c * sw - 0.3) / (sw - 0.6), (vU.y - 3.55) / 0.7); float asp = (sw - 0.6) / 0.7, row = floor(h1(hs * 57.0) * 16.0);
      vec2 su = vec2(0.5 + (sq.x - 0.5) * asp / 8.0, (row + clamp(sq.y, 0.04, 0.96)) / 16.0);
      float ink = abs(su.x - 0.5) < 0.495 ? textureLod(signs, su, clamp(log2(max(fw.x * 1024.0 / 5.6, fw.y * 64.0 / 0.7)), 0.0, 5.0)).r : 0.0;
      float lit = step(0.45, h1(hs * 5.0));
      gEmis = win * (open * light * inside * 0.95 + (1.0 - open) * vec3(0.006, 0.008, 0.013)) + sgn * open * (ink * (pc > 4.5 ? vec3(0.0) : vec3(1.0, 0.86, 0.62) * (0.35 + 0.75 * lit)) + (1.0 - ink) * sc * (0.12 + 0.55 * lit));
      gGlass = win; base = mix(base, sc * (1.0 - ink * step(4.5, pc)), sgn);
    }
    base = mix(base, vec3(0.02, 0.028, 0.038), gGlass); gRough = mix(gRough, 0.07, gGlass); gMetal = mix(gMetal, 0.75, gGlass);
    gEmis += base * (1.0 - gGlass) * (street + sky);
    gEmis += vC.a * vec3(1.0, 0.78, 0.5) * (base * (1.0 - gGlass) * 1.5 + 0.012) * exp(-(vU.y - vA.y) / 9.0) * (0.45 + 0.55 * pow(abs(cos(vU.x / bw * 3.1416)), 3.0));
  } else if (kind < 6.5) { // roofs: snow blown thin over gravel and tar, deeper against the edges
    float n = vn(vU * 0.16 + seed) * 0.6 + vn(vU * 0.7 + seed) * 0.28 + vn(vU * 3.1) * 0.12, e = min(min(vU.x, vA.x - vU.x), min(vU.y, vA.z - vU.y));
    float snow = smoothstep(0.30, 0.50, n + 0.28 * exp(-e / 1.1) - 0.06 * h1(seed));
    float seam = max(pulse(vU.x, 5.0, 0.0, 0.07, fw.x), pulse(vU.y, 5.0, 0.0, 0.07, fw.y));
    base = mix(base * (0.7 + 0.6 * vn(vU * 6.0)) * (1.0 - 0.4 * seam), vec3(0.50, 0.53, 0.58) * (0.8 + 0.25 * vn(vU * 1.3)), snow);
    gEmis = base * (sky + street * 0.4);
  } else if (kind < 7.5) {
    base *= 0.8 + 0.35 * vn(vP.xz * 1.1 + vP.y);
    base = mix(base, vec3(0.52, 0.55, 0.60), up * smoothstep(0.25, 0.5, vn(vP.xz * 0.9)) * vA.x);
    gEmis = base * (sky + street) + vC.a * vec3(1.0, 0.78, 0.5) * base * exp(-(vP.y - vA.y) / 5.0);
  } else { gEmis = vC.rgb * vC.a; base = vec3(0.02); }
  diffuseColor.rgb = base;`, '', 'totalEmissiveRadiance += gEmis;',
  /* glsl */`if (gGlass > 0.01) { // no two panes hang quite straight, so each mirrors another bit of sky
    vec2 c = floor(vec2(vU.x / vB.z, vU.y / vB.w)); vec3 j = vec3(h2(c + vA.w), h2(c + 7.0), h2(c + 13.0)) - 0.5;
    normal = normalize(normal + (viewMatrix * vec4(j, 0.0)).xyz * 0.05 * gGlass);
  }`);

// vA: width, length, kind, seed. Kinds: 0 road, 1 crossing, 2 pavement and yards, 3 harbour, 4 park
const groundMaterial = (U) => patch(new THREE.MeshStandardMaterial(), U, 'skyline-ground', /* glsl */`
  uniform float hzT; float gRough, gMetal; vec3 gEmis;
  float lampAt(float across, float along) { return pow(1.0 + (across * across + along * along) / 22.0, -1.6); }`, /* glsl */`
  float kind = floor(vA.z + 0.5), W = vA.x, L = vA.y; vec2 fw = fwidth(vU) + 1e-4;
  gRough = 0.8; gMetal = 0.0; gEmis = vec3(0.0);
  vec3 snow = vec3(0.50, 0.53, 0.58) * (0.8 + 0.3 * vn(vP.xz * 0.6)), base = snow; float light = 0.05, n = vn(vP.xz * 0.35) * 0.6 + vn(vP.xz * 1.9) * 0.4;
  if (kind < 1.5) {
    vec3 tar = vec3(0.055, 0.056, 0.06) * (0.75 + 0.5 * vn(vP.xz * 2.7));
    float c = abs(vU.x - W * 0.5), edge = W * 0.5 - c, slush = 0.25 * n;
    if (kind < 0.5) {
      float lane = abs(fract(c / 3.3) - 0.5); // wheels keep two tracks per lane clear
      slush += 0.55 * smoothstep(1.7, 0.3, edge) + 0.32 * smoothstep(0.36, 0.5, lane) * n;
      base = mix(tar, snow * 0.62, clamp(slush, 0.0, 0.9)); gRough = mix(0.28, 0.8, slush);
      float ends = min(vU.y, L - vU.y), mid = step(5.5, ends);
      float yel = (pulse(vU.x - W * 0.5 + 0.22, 999.0, 0.0, 0.13, fw.x) + pulse(vU.x - W * 0.5 - 0.10, 999.0, 0.0, 0.13, fw.x)) * mid;
      float dash = pulse(c - 3.3, 999.0, 0.0, 0.14, fw.x) * pulse(vU.y, 9.0, 0.0, 3.0, fw.y) * mid * step(12.5, W);
      float zebra = pulse(vU.x, 1.2, 0.3, 0.9, fw.x) * step(1.0, ends) * step(ends, 3.8), stop = step(4.7, ends) * step(ends, 5.1);
      base = mix(base, vec3(0.55, 0.38, 0.06), 0.75 * yel); base = mix(base, vec3(0.6), 0.65 * max(dash, max(zebra, stop)));
      float a = mod(vU.y, 28.0) - 14.0, b = mod(vU.y + 14.0, 28.0) - 14.0;
      light += 0.95 * (lampAt(vU.x + 0.8, a) + lampAt(W - vU.x + 0.8, b));
    } else { base = mix(tar, snow * 0.6, 0.35 * n); gRough = 0.4; light += 0.5; }
  } else if (kind < 2.5) {
    float e = min(min(vU.x, W - vU.x), min(vU.y, L - vU.y)), walk = step(e, 4.6);
    vec3 slab = vec3(0.24, 0.235, 0.225) * (0.8 + 0.3 * n) * (1.0 - 0.35 * max(pulse(vU.x, 1.5, 0.0, 0.05, fw.x), pulse(vU.y, 1.5, 0.0, 0.05, fw.y)));
    base = mix(snow * (0.55 + 0.45 * smoothstep(0.3, 0.6, n)), mix(slab, snow, smoothstep(0.45, 0.62, n + 0.35 * smoothstep(0.9, 0.2, e))), walk);
    bool side = min(vU.x, W - vU.x) < min(vU.y, L - vU.y); float al = side ? vU.y : vU.x, lo = side ? step(vU.x, W * 0.5) : step(vU.y, L * 0.5);
    light += walk * 1.0 * lampAt(e - 0.8, mod(al + lo * 14.0, 28.0) - 14.0) + walk * 0.35 * smoothstep(2.0, 4.6, e) * vn(vec2(al * 0.22, W));
  } else if (kind < 3.5) {
    base = vec3(0.004, 0.008, 0.012); gRough = 0.12; gMetal = 0.4; light = 0.0;
    vec3 d = vP - cameraPosition; float a = atan(d.z, d.x) * 300.0, l = length(d.xz); // lights of the far shore run towards you over the water
    float off = vP.x + 1250.0, chop = vn(vec2(a * 0.8, l * 0.045 - hzT * 0.5)) * vn(vec2(a * 2.3 + 9.0, l * 0.13 + hzT * 0.8));
    float col = pow(vn(vec2(a, 3.0)), 4.0) * exp(-off / (45.0 + 130.0 * vn(vec2(a * 0.7, 21.0)))) + 0.04 * vn(vec2(a * 0.2, 5.0)) * exp(-off / 400.0);
    gEmis = mix(vec3(1.0, 0.55, 0.22), vec3(0.9, 0.95, 1.0), step(0.78, vn(vec2(a * 0.31, 40.0)))) * col * smoothstep(0.08, 0.5, chop) * 1.3 + vec3(0.010, 0.009, 0.012);
  } else {
    float path = smoothstep(1.6, 1.2, abs(vU.x - W * 0.5 + 9.0 * sin(vU.y * 0.07))) + smoothstep(1.6, 1.2, abs(vU.y - L * 0.5 + 6.0 * sin(vU.x * 0.08)));
    float e = min(min(vU.x, W - vU.x), min(vU.y, L - vU.y)), pond = smoothstep(1.0, 0.9, length((vU - vec2(W * 0.72, L * 0.3)) / vec2(W * 0.17, L * 0.15)));
    base = mix(snow, vec3(0.26, 0.24, 0.21), clamp(path + step(e, 3.0), 0.0, 1.0) * 0.8); base = mix(base, vec3(0.30, 0.42, 0.50), pond); gRough = mix(0.85, 0.12, pond);
    light += 0.7 * step(e, 5.0) * lampAt(e, mod(vU.x + vU.y, 28.0) - 14.0) + 0.35 * path * vn(vU * 0.15) + pond * 0.3;
  }
  gEmis += base * (vec3(1.0, 0.60, 0.29) * light * 1.7 + vec3(0.03, 0.03, 0.04));
  diffuseColor.rgb = base;`, '', 'totalEmissiveRadiance += gEmis;', /* glsl */`if (vA.z > 2.5 && vA.z < 3.5) {
    float k = exp(-length(vP - cameraPosition) / 700.0) * 0.12; vec2 q = vP.xz * 0.22 + hzT * vec2(0.25, 0.11);
    normal = normalize(normal + (viewMatrix * vec4(vn(q) + vn(q * 2.7) - 1.0, 0.0, vn(q + 31.0) + vn(q * 2.7 + 17.0) - 1.0, 0.0)).xyz * k);
  }`);

// the names over the shops: 16 of them, white on black, 8 times as wide as high
let signSheet = null;
function shopSigns() {
  if (signSheet) return signSheet;
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const fonts = ['600 40px Georgia, serif', '800 38px "Helvetica Neue", Arial, sans-serif', 'italic 600 42px Georgia, serif', '500 36px "Helvetica Neue", Arial, sans-serif'];
  ['PAWS & CO.', 'CORNER DELI', 'The Honey Pot', 'BOOKS', 'NOODLE HOUSE', 'TOY BOX', 'Gingerbread Bakery', 'PHARMACY', 'FLOWERS', 'RECORDS', 'Antiques', 'ESPRESSO BAR', 'TAILOR', 'HARDWARE', 'Chocolatier', 'WINE & SPIRITS'].forEach((t, i) => { g.font = fonts[i % 4]; g.fillText(t, 512, 1024 - (i + 0.5) * 64 + 2, 960); });
  signSheet = new THREE.CanvasTexture(c); signSheet.anisotropy = 4;
  return signSheet;
}

// ------------------------------------------------------------------ geometry in chunks
class Chunks {
  constructor(size) { this.size = size; this.map = new Map(); }
  at(x, z) {
    const k = `${Math.floor(x / this.size)},${Math.floor(z / this.size)}`;
    if (!this.map.has(k)) this.map.set(k, { p: [], n: [], u: [], a: [], b: [], c: [], i: [] });
    return this.map.get(k);
  }
  // points (any convex polygon, counter-clockwise from outside), their uvs, one normal and one set of values for all
  face(pts, uvs, n, a, b, c, home = pts[0]) {
    const g = this.at(home[0], home[2] ?? home[1]), k = g.p.length / 3;
    pts.forEach((p, i) => { g.p.push(...p); g.n.push(...n); g.u.push(uvs[i][0], uvs[i][1]); g.a.push(...a); g.b.push(...b); g.c.push(...c); });
    for (let i = 1; i + 1 < pts.length; i++) g.i.push(k, k + i, k + i + 1);
  }
  flush(B, material, castNear = 0) {
    for (const g of this.map.values()) {
      const o = new THREE.BufferGeometry(), f = (name, v, n) => o.setAttribute(name, new THREE.Float32BufferAttribute(v, n));
      f('position', g.p, 3); f('normal', g.n, 3); f('aU', g.u, 2); f('aA', g.a, 4); f('aB', g.b, 4); f('aC', g.c, 4); o.setIndex(g.i);
      o.computeBoundingSphere();
      const m = new THREE.Mesh(o, material), s = o.boundingSphere;
      m.receiveShadow = true; m.castShadow = Math.hypot(s.center.x, s.center.z + 40) - s.radius < castNear;
      m.matrixAutoUpdate = false;
      B.scene.add(m); (B.prebuilt ||= []).push(m);
    }
    this.map.clear();
  }
}

export class Skyline {
  // haze: { color, glow, amount, density }
  constructor(B, haze) {
    this.B = B; this.r = rng(11); this.walls = new Chunks(190); this.floor = new Chunks(400); this.lights = []; this.cars = []; this.pools = [];
    const glow = new THREE.Color(haze.glow).multiplyScalar(haze.amount);
    this.U = { hzCol: { value: new THREE.Color(haze.color) }, hzGlow: { value: glow }, hzDen: { value: haze.density }, hzT: { value: 0 }, signs: { value: shopSigns() } };
    this.seed = 1;
  }

  // ---------------------------------------------------------------- building blocks
  rect(x, z, w, d) { const a = w / 2, b = d / 2; return [[x - a, z + b], [x + a, z + b], [x + a, z - b], [x - a, z - b]]; }
  cut(x, z, w, d, c) { const a = w / 2, b = d / 2; return [[x - a + c, z + b], [x + a - c, z + b], [x + a, z + b - c], [x + a, z - b + c], [x + a - c, z - b], [x - a + c, z - b], [x - a, z - b + c], [x - a, z + b - c]]; }
  ngon(x, z, r, n, t = 0) { return Array.from({ length: n }, (_, i) => { const a = t - i / n * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; }); }
  // upright walls round a plan, from y0 to y1; `top` is another plan to taper to
  prism(P, y0, y1, st, top = P) {
    const home = P[0], n = P.length;
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], c = top[(i + 1) % n], d = top[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.02) continue;
      const mx = (c[0] + d[0] - a[0] - b[0]) / 2, mz = (c[1] + d[1] - a[1] - b[1]) / 2, nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L, ny = -(mx * nx + mz * nz) / (y1 - y0), k = Math.hypot(1, ny);
      const l2 = Math.hypot(c[0] - d[0], c[1] - d[1]), o = (L - l2) / 2;
      this.walls.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], [[0, y0], [L, y0], [L - o, y1], [o, y1]], [nx / k, ny / k, nz / k], [L, y0, y1, st.seed], [st.kind, st.lit ?? 0.2, st.bay ?? 3, st.fl ?? 3.4], [...st.col, st.wash ?? 0], home);
    }
  }
  lid(P, y, col, kind = T.ROOF, a = 0) {
    const xs = P.map((p) => p[0]), zs = P.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, d = Math.max(...zs) - z0;
    this.walls.face(P.map((p) => [p[0], y, p[1]]), P.map((p) => [p[0] - x0, p[1] - z0]), [0, 1, 0], kind === T.ROOF ? [w, y, d, this.seed] : [1, y, d, 0], [kind, 0, 1, 1], [...col, a], P[0]);
  }
  box(x, y, z, w, h, d, col, { kind = T.PLAIN, a = 0, base = y, snow = 1, under = false } = {}) {
    const P = this.rect(x, z, w, d), y1 = y + h;
    for (let i = 0; i < 4; i++) { const p = P[i], q = P[(i + 1) % 4], n = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]][i]; this.walls.face([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], n, [snow, base, 0, 0], [kind, 0, 1, 1], [...col, a], [x, z]); }
    this.walls.face(P.map((p) => [p[0], y1, p[1]]), P, [0, 1, 0], [snow, base, 0, 0], [kind, 0, 1, 1], [...col, a], [x, z]);
    if (under) this.walls.face([...P].reverse().map((p) => [p[0], y, p[1]]), P, [0, -1, 0], [0, base, 0, 0], [kind, 0, 1, 1], [...col, a], [x, z]);
  }
  drum(x, y, z, r, h, col, { n = 10, r1 = r, lid = true, a = 0, kind = T.PLAIN } = {}) {
    const P = this.ngon(x, z, r, n), Q = this.ngon(x, z, Math.max(r1, 0.01), n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, N = [(P[i][0] + P[j][0]) / 2 - x, 0, (P[i][1] + P[j][1]) / 2 - z], k = Math.hypot(N[0], N[2]) || 1, ny = (r - r1) / h, m = Math.hypot(1, ny);
      this.walls.face([[P[i][0], y, P[i][1]], [P[j][0], y, P[j][1]], [Q[j][0], y + h, Q[j][1]], [Q[i][0], y + h, Q[i][1]]], [[0, 0], [1, 0], [1, 1], [0, 1]], [N[0] / k / m, ny / m, N[2] / k / m], [1, y, 0, 0], [kind, 0, 1, 1], [...col, a], [x, z]);
    }
    if (lid && r1 > 0.05) this.walls.face(Q.map((p) => [p[0], y + h, p[1]]), Q, [0, 1, 0], [1, y, 0, 0], [kind, 0, 1, 1], [...col, a], [x, z]);
  }
  light(x, y, z, col, size, o = {}) { this.lights.push({ x, y, z, col: rgb(col), size, blink: o.blink || 0, dx: 0, dz: 0, L: 0, v: 0 }); }

  // ---------------------------------------------------------------- what stands on a flat roof
  parapet(x, z, w, d, y, h, col, t = 0.35) {
    for (const s of [-1, 1]) { this.box(x, y, z + s * (d - t) / 2, w, h, t, col); this.box(x + s * (w - t) / 2, y, z, t, h, d - 2 * t, col); }
  }
  cornice(x, z, w, d, y, col, out = 0.5, h = 0.9) {
    const o = out * 2;
    this.prism(this.rect(x, z, w + out, d + out), y - h * 1.5, y - h, { kind: T.PLAIN, col, seed: 0 });
    this.box(x, y - h, z, w + o, h, d + o, col, { under: true });
  }
  tank(x, y, z, r = 1.7) {
    const wood = rgb('#5b4433'), iron = rgb('#2a2c2f');
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.box(x + a * r * 0.62, y, z + b * r * 0.62, 0.18, 2.6, 0.18, iron);
    this.box(x, y + 2.4, z, r * 1.9, 0.2, r * 1.9, iron, { under: true });
    this.drum(x, y + 2.6, z, r, 3.3, wood, { n: 14, lid: false });
    for (const k of [0.5, 1.5, 2.5]) this.drum(x, y + 2.6 + k, z, r + 0.04, 0.09, iron, { n: 14, lid: false });
    this.drum(x, y + 5.9, z, r + 0.15, 1.2, rgb('#8d929a'), { n: 14, r1: 0.05, lid: false });
  }
  kit(x, z, w, d, y, { tank = false, full = true } = {}) {
    const r = this.r, grey = rgb('#6d7278'), dark = rgb('#23262a'), pale = rgb('#9aa0a6'), put = (mw, md) => [x + (r() - 0.5) * Math.max(0, w - mw - 1.6), z + (r() - 0.5) * Math.max(0, d - md - 1.6)];
    if (Math.min(w, d) < 5) return;
    { // stair and lift housing with a lamp over its door
      const bw = Math.min(w * 0.4, 4 + r() * 3), bd = Math.min(d * 0.4, 3.5 + r() * 3), [bx, bz] = put(bw, bd), h = 2.8 + r() * 1.8, c = [grey, rgb('#7c6a5c'), rgb('#8b8a84')][Math.floor(r() * 3)];
      this.box(bx, y, bz, bw, h, bd, c, { a: 0.0 });
      if (full) { this.box(bx, y, bz + bd / 2 + 0.03, 1, 2.1, 0.06, dark); this.light(bx, y + 2.4, bz + bd / 2 + 0.25, '#ffcf8a', 0.5); if (r() < 0.4) this.box(bx, y + h, bz, bw * 0.5, 1.4, bd * 0.5, c); }
    }
    if (!full) return;
    const n = Math.min(9, Math.floor(w * d / 60));
    for (let i = 0; i < n; i++) {
      const q = r(), [px, pz] = put(3.4, 3.4);
      if (q < 0.42) { // cooling units: louvred box with fans on top
        const a = 1.5 + r() * 1.4, b = 1.5 + r(), h = 1.2 + r(); this.box(px, y + 0.25, pz, a, h, b, pale, { snow: 0.3 });
        this.drum(px, y + 0.25 + h, pz, Math.min(a, b) * 0.38, 0.14, dark, { n: 8 }); this.box(px, y + 0.5, pz, a + 0.04, h * 0.5, b + 0.04, dark, { snow: 0 });
      } else if (q < 0.62) { const al = r() < 0.5, l = 3 + r() * Math.min(w, d) * 0.35; this.box(px, y + 0.4, pz, al ? l : 0.7, 0.6, al ? 0.7 : l, pale); } // ducts
      else if (q < 0.86) { this.drum(px, y, pz, 0.2, 0.9 + r() * 0.8, grey, { n: 6 }); this.drum(px + 0.9, y, pz + 0.4, 0.3, 0.6, pale, { n: 6 }); } // vents
      else { this.box(px, y, pz, 2.6, 0.35, 1.6, dark); this.box(px, y + 0.35, pz, 2.3, 0.12, 1.3, rgb('#ffc37a'), { kind: T.GLOW, a: 0.35 }); } // a skylight over a lit stairwell
    }
    if (tank) { const [tx, tz] = put(5, 5); this.tank(tx, y, tz, 1.5 + r() * 0.5); }
    if (r() < 0.25) { const [ax, az] = put(1, 1); this.box(ax, y, az, 0.12, 6 + r() * 5, 0.12, dark); }
  }
  top(x, z, w, d, y, { col = rgb('#55585c'), rim = col, tank, full = true, h = 1.0 } = {}) {
    this.lid(this.rect(x, z, w, d), y, rgb('#33353a')); if (full) this.parapet(x, z, w, d, y, h, rim); this.kit(x, z, w, d, y, { tank, full });
  }
  beacon(x, y, z) { this.light(x, y, z, '#ff2a1c', 1.3, { blink: 1 + this.r() * 3 }); }
  solid(x, z, w, d, h) { this.B.block(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, true); }

  // ---------------------------------------------------------------- the kinds of building
  pick(list) { return rgb(list[Math.floor(this.r() * list.length)]); }
  brick(x, z, w, d, h, full = true) { // walk-ups and lofts with a heavy cornice
    const r = this.r, col = this.pick(['#7d4434', '#8c5a43', '#6a3b30', '#a07a5c', '#94897a', '#5f4a42', '#b09a80']), stone = this.pick(['#a89c88', '#8d8478', '#b7ad9b']), seed = this.seed++;
    this.prism(this.rect(x, z, w, d), 0, h, { kind: T.MASONRY, col, seed, lit: 0.12 + r() * 0.2, bay: 2 + r() * 0.8, fl: 3.3 + r() * 0.5 });
    if (full) { this.cornice(x, z, w, d, h + 0.25, stone, 0.35 + r() * 0.35, 0.6 + r() * 0.4); this.box(x, 4.45, z, w + 0.4, 0.4, d + 0.4, stone, { under: true }); }
    this.top(x, z, w, d, h + (full ? 0.26 : 0), { col, rim: full ? stone : col, tank: r() < 0.45, full, h: 0.7 });
  }
  prewar(x, z, w, d, h, full = true) { // stone-trimmed apartment house that steps back near the top
    const r = this.r, col = this.pick(['#a5907a', '#8f7460', '#b3a592', '#7e5d4c', '#9b9588', '#8a5644']), stone = this.pick(['#c0b5a0', '#a79c8a']), seed = this.seed++;
    const st = { kind: T.MASONRY, col, seed, lit: 0.14 + r() * 0.16, bay: 2.3 + r() * 0.9, fl: 3.4 }, n = 1 + Math.floor(r() * 3); let y = h * (0.62 + r() * 0.12), ww = w, dd = d;
    this.prism(this.rect(x, z, w, d), 0, y, st);
    if (full) { this.box(x, 9.4, z, w + 0.5, 0.45, d + 0.5, stone, { under: true }); this.cornice(x, z, w, d, y + 0.2, stone, 0.4, 0.7); }
    for (let k = 0; k < n; k++) {
      this.lid(this.rect(x, z, ww + 0.5, dd + 0.5), y + 0.21, rgb('#3a3b3e')); if (full) this.parapet(x, z, ww, dd, y + 0.2, 0.9, stone);
      const s = 1 - 0.16 - r() * 0.08, y1 = k === n - 1 ? h : y + (h - y) * (0.4 + r() * 0.3); ww *= s; dd *= s;
      this.prism(this.rect(x, z, ww, dd), y, y1, { ...st, wash: k === n - 1 && r() < 0.35 ? 0.8 : 0 }); y = y1;
    }
    this.top(x, z, ww, dd, y, { col, rim: stone, tank: r() < 0.7, full }); if (h > 75) this.beacon(x + ww * 0.4, y + 2, z + dd * 0.4);
  }
  office(x, z, w, d, h, full = true) { // glass or concrete slab on a wider base, with a plant floor behind louvres
    const r = this.r, glass = r() < 0.6, col = glass ? this.pick(['#33434f', '#3d4a4c', '#2c3646', '#4a4d50', '#51463c']) : this.pick(['#8f8b83', '#77736c', '#a29c90', '#696a6c']), seed = this.seed++;
    const st = { kind: glass ? T.CURTAIN : T.RIBBON, col, seed, lit: 0.10 + r() * 0.16, bay: glass ? 1.5 + r() * 1.5 : 2.8 + r() * 1.6, fl: 3.7 + r() * 0.4 }, pod = 10 + r() * 9, slim = h > 45 ? 0.72 + r() * 0.16 : 0.94, tw = w * slim, td = d * slim, q = r();
    this.prism(this.rect(x, z, w, d), 0, pod, st); this.top(x, z, w, d, pod, { col, full, h: 0.8 });
    const P = q < 0.3 ? this.cut(x, z, tw, td, Math.min(tw, td) * (0.1 + r() * 0.12)) : this.rect(x, z, tw, td), mech = h - 6;
    this.prism(P, pod, mech, st);
    this.prism(P, mech, h, { kind: T.PLAIN, col: col.map((c) => c * 0.55), seed: 0 }); this.lid(P, h, rgb('#33353a'));
    if (full) for (let k = 0; k < 7; k++) { const Q = q < 0.3 ? null : 1; if (Q) this.prism(this.rect(x, z, tw + 0.3, td + 0.3), mech + 0.4 + k * 0.75, mech + 0.6 + k * 0.75, { kind: T.PLAIN, col, seed: 0 }); }
    if (full && glass && q >= 0.3 && r() < 0.6) { // fins that stand proud of the glass
      const m = Math.round(tw / 4.5); for (let i = 0; i <= m; i++) for (const s of [-1, 1]) this.box(x - tw / 2 + i * tw / m, pod, z + s * (td / 2 + 0.2), 0.22, h - pod, 0.4, col.map((c) => c * 1.6 + 0.05));
    }
    this.kit(x, z, tw * 0.85, td * 0.85, h, { full });
    if (r() < 0.3) this.prism(this.rect(x, z, tw + 0.05, td + 0.05), h - 1.2, h - 0.7, { kind: T.GLOW, col: this.pick(['#ffd9a0', '#7fb4ff', '#ff5a4a', '#58e08a']), wash: 1.1, seed: 0 });
    if (h > 70) { this.beacon(x + tw * 0.45, h + 1.5, z + td * 0.45); this.beacon(x - tw * 0.45, h + 1.5, z - td * 0.45); if (r() < 0.3) { this.drum(x, h, z, 0.5, 16 + r() * 12, rgb('#8a8f94'), { n: 6, r1: 0.12 }); } }
  }
  condo(x, z, w, d, h, full = true) { // flats with a balcony on every floor
    const r = this.r, col = this.pick(['#8d9092', '#a8a49b', '#6f7478', '#b4aea2', '#7d6c60']), seed = this.seed++, fl = 3.05, pod = 4.8 + fl * 2, tw = w * 0.8, td = d * 0.8;
    const st = { kind: T.CONDO, col, seed, lit: 0.16 + r() * 0.14, bay: 3.1 + r() * 1.4, fl };
    this.prism(this.rect(x, z, w, d), 0, pod, { ...st, kind: T.MASONRY }); this.top(x, z, w, d, pod, { col, full, h: 0.9 });
    const n = Math.floor((h - pod) / fl), top = pod + n * fl; this.prism(this.rect(x, z, tw, td), pod, top + 1.2, st); this.top(x, z, tw, td, top + 1.2, { col, full });
    if (full) {
      const ax = r() < 0.5, l = (ax ? tw : td) * (0.36 + r() * 0.1), slab = col.map((c) => Math.min(1, c * 1.25)), rail = rgb('#39444c');
      for (let k = 1; k < n; k++) for (const s of [-1, 1]) for (const e of [-1, 1]) {
        const o = e * (ax ? tw : td) * 0.25, y = pod + k * fl, bx = ax ? x + o : x + s * (tw / 2 + 0.7), bz = ax ? z + s * (td / 2 + 0.7) : z + o;
        this.box(bx, y - 0.1, bz, ax ? l : 1.4, 0.2, ax ? 1.4 : l, slab, { under: true });
        this.box(ax ? bx : bx + s * 0.66, y + 0.1, ax ? bz + s * 0.66 : bz, ax ? l : 0.05, 0.95, ax ? 0.05 : l, rail, { snow: 0 });
      }
    }
    if (h > 70) this.beacon(x + tw * 0.4, top + 4, z + td * 0.4);
  }
  deco(x, z, w, d, h, { full = true, col = this.pick(['#a99b86', '#94826c', '#b5aa98', '#83705f']), mast = true, christmas = false } = {}) { // stepped tower, floodlit at every terrace
    const seed = this.seed++, st = { kind: T.MASONRY, col, seed, lit: 0.17, bay: 2.4, fl: 3.7 }, stone = rgb('#cabfa9');
    let y = 0;
    [[1, 0.2, 0], [0.84, 0.5, 0.25], [0.68, 0.76, 0.6], [0.5, 0.9, 1], [0.34, 1, 1.5]].forEach(([s, t, wash]) => {
      const P = this.rect(x, z, w * s, d * s), y1 = h * t; this.prism(P, y, y1, { ...st, wash });
      if (full) { const m = Math.max(2, Math.round(w * s / 5)); for (let i = 0; i <= m; i++) for (const e of [-1, 1]) { this.box(x + (i / m - 0.5) * (w * s - 0.8), y, z + e * (d * s / 2 + 0.15), 0.8, y1 - y + 0.9, 0.5, col, { a: wash }); this.box(x + e * (w * s / 2 + 0.15), y, z + (i / m - 0.5) * (d * s - 0.8), 0.5, y1 - y + 0.9, 0.8, col, { a: wash }); } } // piers run up past the roof line
      this.lid(P, y1, rgb('#3a3b3e')); this.parapet(x, z, w * s, d * s, y1, 0.8, stone); y = y1;
    });
    if (!mast) return;
    const r = w * 0.12, ring = christmas ? ['#ff3a3a', '#39e070'] : ['#ffc98a', '#ffc98a'];
    this.drum(x, y, z, r, h * 0.03, col, { n: 12, a: 1.5 }); this.drum(x, y + h * 0.03, z, r * 0.8, h * 0.012, rgb(ring[0]), { n: 12, kind: T.GLOW, a: 1.3 });
    this.drum(x, y + h * 0.042, z, r * 0.75, h * 0.035, col, { n: 12, r1: r * 0.4, a: 1.2 }); this.drum(x, y + h * 0.077, z, r * 0.35, h * 0.02, rgb(ring[1]), { n: 10, kind: T.GLOW, a: 1.3 });
    this.drum(x, y + h * 0.097, z, r * 0.2, h * 0.12, rgb('#9da2a8'), { n: 8, r1: 0.12 }); this.beacon(x, y + h * 0.217, z);
  }
  pencil(x, z, s, h, full = true) { // a slim concrete grid with open wind floors
    const col = this.pick(['#c4bfb4', '#aaa69d']), st = { kind: T.GRID, col, seed: this.seed++, lit: 0.13, bay: s / Math.round(s / 3.6), fl: 4.2 }; let y = 0;
    const part = 12 * 4.2;
    while (y < h) {
      const y1 = Math.min(h, y + part); this.prism(this.rect(x, z, s, s), y, y1, st); y = y1; if (y >= h) break;
      this.prism(this.rect(x, z, s * 0.6, s * 0.6), y, y + 5, { kind: T.PLAIN, col: col.map((c) => c * 0.4), seed: 0, wash: 0.8 }); this.lid(this.rect(x, z, s, s), y, rgb('#44464a'));
      for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (a || b) this.box(x + a * (s / 2 - 0.4), y, z + b * (s / 2 - 0.4), 0.8, 5, 0.8, col); y += 5;
    }
    this.top(x, z, s, s, h, { col, full }); this.beacon(x + s * 0.4, h + 2, z + s * 0.4); this.beacon(x - s * 0.4, h + 2, z - s * 0.4);
  }
  obelisk(x, z, s, h) { // the square plan turns by 45 degrees on the way up
    const st = { kind: T.CURTAIN, col: rgb('#46586a'), seed: this.seed++, lit: 0.2, bay: 1.6, fl: 4 }, b = h * 0.14, a = s / 2, k = s * 0.36;
    this.prism(this.rect(x, z, s, s), 0, b, st);
    const lo = [[x - a, z + a], [x, z + a], [x + a, z + a], [x + a, z], [x + a, z - a], [x, z - a], [x - a, z - a], [x - a, z]], hi = [[x - k / 2, z + k / 2], [x, z + k], [x + k / 2, z + k / 2], [x + k, z], [x + k / 2, z - k / 2], [x, z - k], [x - k / 2, z - k / 2], [x - k, z]];
    this.prism(lo, b, h, st, hi); this.lid(hi, h, rgb('#33353a')); this.prism(hi, h, h + 2, { kind: T.GLOW, col: rgb('#cfe2ff'), wash: 1, seed: 0 });
    this.drum(x, h, z, 1.4, h * 0.25, rgb('#b8bec6'), { n: 8, r1: 0.2, a: 1.5 }); this.beacon(x, h * 1.25, z);
  }
  fir(x, z, h, lit = false) {
    const c = rgb('#16281c');
    this.drum(x, 0, z, 0.16, h * 0.2, rgb('#2b2119'), { n: 5, lid: false });
    for (let k = 0; k < 3; k++) this.drum(x, h * (0.14 + k * 0.26), z, h * (0.24 - k * 0.06), h * 0.4, k === 2 ? rgb('#4a5a58') : c.map((v, i) => v + k * 0.02 * (i + 1)), { n: 7, r1: 0.02, lid: false });
    if (lit) for (let k = 0; k < 9; k++) { const t = k / 9, a = k * 2.4; this.light(x + Math.cos(a) * h * 0.2 * (1 - t), h * (0.2 + 0.75 * t), z + Math.sin(a) * h * 0.2 * (1 - t), ['#ffcf80', '#ff5040', '#60d0ff'][k % 3], 0.3); }
  }
  parked(x, z, along, col) { // a small car: body, cabin, snow on top
    const s = (a, b) => (along ? [a, b] : [b, a]), [w, l] = s(1.8, 4.4), [cw, cl] = s(1.55, 2.3), P = this.rect(x, z, cw, cl), Q = this.rect(x, z, cw * 0.86, cl * 0.72);
    this.box(x, 0.32, z, w, 0.6, l, col, { snow: 0.6 }); this.prism(P, 0.92, 1.45, { kind: T.PLAIN, col: [0.015, 0.018, 0.022], seed: 0 }, Q); this.lid(Q, 1.46, [0.5, 0.53, 0.58], T.PLAIN);
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const [ox, oz] = s(a * 0.8, b * 1.35), [ww, wl] = s(0.24, 0.64); this.box(x + ox, 0.02, z + oz, ww, 0.6, wl, [0.012, 0.012, 0.012], { snow: 0 }); }
  }

  // ---------------------------------------------------------------- streets and blocks
  // ground rectangle; `turn` makes its length run along x instead of z
  ground(x0, z0, x1, z1, kind, { turn = false, y = 0.0 } = {}) {
    const w = x1 - x0, l = z1 - z0, uv = turn ? [[0, 0], [0, w], [l, w], [l, 0]] : [[0, l], [w, l], [w, 0], [0, 0]];
    this.floor.face([[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]], uv, [0, 1, 0], [turn ? l : w, turn ? w : l, kind, this.seed++], [0, 0, 0, 0], [1, 1, 1, 0], [(x0 + x1) / 2, (z0 + z1) / 2]);
  }
  lamps(x0, z0, x1, z1, turn, full) { // where the pools of light in the ground shader are
    const L = turn ? x1 - x0 : z1 - z0, dark = rgb('#24272b');
    for (let s = 0; s < 2; s++) for (let v = s ? 0 : 14; v < L; v += 28) {
      if (v < 5 || v > L - 5) continue;
      const x = turn ? x0 + v : s ? x1 + 0.8 : x0 - 0.8, z = turn ? (s ? z1 + 0.8 : z0 - 0.8) : z0 + v, ix = turn ? 0 : s ? -1.4 : 1.4, iz = turn ? (s ? -1.4 : 1.4) : 0;
      if (full) { this.box(x, 0, z, 0.16, 7.6, 0.16, dark, { snow: 0 }); this.box(x + ix / 2, 7.5, z + iz / 2, turn ? 0.12 : 1.5, 0.12, turn ? 1.5 : 0.12, dark); }
      this.light(x + ix, 7.4, z + iz, '#ffb866', 0.85);
    }
  }
  route(x0, z0, x1, z1, n, y = 0) { // cars from one end to the other, for ever
    const L = Math.hypot(x1 - x0, z1 - z0), r = this.r;
    for (let i = 0; i < n; i++) this.cars.push({ y, x: x0, z: z0, dx: (x1 - x0) / L, dz: (z1 - z0) / L, L, s: (i + r() * 0.8) / n * L, v: 9 + r() * 4, col: this.pick(['#d8dade', '#15171a', '#7d1c1a', '#22375c', '#f0b010', '#6c7176', '#f0b010']) });
  }
  near(x, z) { return Math.hypot(x, z + 55); }
  // fill x0..x1, z0..z1 with buildings, wall to wall along the streets; `free(x, z, r)` says where one may stand
  fill(x0, z0, x1, z1, free, solid = false) {
    const r = this.r, rows = z1 - z0 > 34 ? 2 : 1, D = (z1 - z0) / rows;
    for (let k = 0; k < rows; k++) for (let x = x0; x < x1 - 7;) {
      let w = 13 + r() * 17; if (x1 - x - w < 11) w = x1 - x;
      const gap = r() < 0.3 ? 1.5 : 0, cx = x + w / 2, dd = D - (rows > 1 ? 1 + r() * 4 : 0), cz = k ? z1 - dd / 2 : z0 + dd / 2, bw = w - gap; x += w;
      if (!free(cx, cz, Math.hypot(bw, dd) / 2)) continue;
      const dist = this.near(cx, cz), full = dist < DETAIL, q = r();
      // low round Mew Mew Tower, a cluster of high-rises beyond, then lower again towards the edge of town
      const peak = dist < 190 ? 46 : 60 + 170 * Math.exp(-(((dist - 420) / 260) ** 2)) * (0.45 + 0.55 * Math.sin(cx * 0.011 + 1.3) * Math.sin(cz * 0.009 + 0.4) + 0.3), h = 15 + (r() ** 2.4) * Math.max(20, peak);
      if (h < 30) this.brick(cx, cz, bw, dd, h, full);
      else if (q < 0.3) this.prewar(cx, cz, bw, dd, h, full);
      else if (q < 0.55) this.condo(cx, cz, bw, dd, h, full && dist < 330);
      else if (q < 0.9 || h < 85) this.office(cx, cz, bw, dd, h, full);
      else if (q < 0.96) this.deco(cx, cz, bw, dd, h * 1.25, { full });
      else this.pencil(cx, cz, 13, h * 1.5, full);
      if (solid) this.solid(cx, cz, bw, dd, h);
    }
  }
  park(x0, z0, x1, z1) {
    const r = this.r; this.ground(x0, z0, x1, z1, 4);
    const w = x1 - x0, l = z1 - z0;
    for (let i = 0; i < w * l / 38; i++) {
      const u = r() * w, v = r() * l;
      if (Math.abs(u - w / 2 + 9 * Math.sin(v * 0.07)) < 2.5 || Math.abs(v - l / 2 + 6 * Math.sin(u * 0.08)) < 2.5 || Math.hypot((u - w * 0.72) / (w * 0.2), (v - l * 0.3) / (l * 0.2)) < 1) continue;
      this.fir(x0 + u, z0 + v, 4.5 + r() * 6, r() < 0.12);
    }
    for (let i = 0; i < 14; i++) { const v = i / 14 * l; this.light(x0 + w / 2 - 9 * Math.sin(v * 0.07) + 2, 3.6, z0 + v, '#ffd49a', 0.5); }
  }
  // the grid. `inner` is the hole for the playable streets: avenues in aves[i0..i1], streets in rows [z0, z1]
  town({ aves, streets, inner, free, parks = [], AW = 14, SW = 12 }) {
    const r = this.r, [ix0, iz0, ix1, iz1] = inner, inX = (x) => x > ix0 && x < ix1, inZ = (z) => z > iz0 && z < iz1;
    for (const x of aves) for (const z of streets) if (!(inX(x) && inZ(z))) {
      this.ground(x - AW / 2, z - SW / 2, x + AW / 2, z + SW / 2, 1);
      if (this.near(x, z) < DETAIL) for (const [a, b] of [[-1, -1], [1, 1]]) { const px = x + a * (AW / 2 + 0.7), pz = z + b * (SW / 2 + 0.7), g = r() < 0.5; this.box(px, 0, pz, 0.18, 5.6, 0.18, rgb('#2a2d30')); this.box(px, 4.4, pz, 0.45, 1.2, 0.45, rgb('#c08a10')); this.light(px - a * 0.4, g ? 4.6 : 5.4, pz, g ? '#30ff90' : '#ff3020', 0.55); }
    }
    for (const x of aves) for (let j = 0; j + 1 < streets.length; j++) {
      const z0 = streets[j] + SW / 2, z1 = streets[j + 1] - SW / 2; if (inX(x) && inZ((z0 + z1) / 2)) continue;
      this.ground(x - AW / 2, z0, x + AW / 2, z1, 0); const near = this.near(x, (z0 + z1) / 2) < DETAIL; this.lamps(x - AW / 2, z0, x + AW / 2, z1, false, near);
      if (near) for (const s of [-1, 1]) for (let z = z0 + 9; z < z1 - 8; z += 5.6) if (r() < 0.62) this.parked(x + s * (AW / 2 - 1.15), z, true, this.pick(['#9da1a6', '#17191c', '#6d1a18', '#24365a', '#c9ccd0', '#4a4f45']));
    }
    for (const z of streets) for (let i = 0; i + 1 < aves.length; i++) {
      const x0 = aves[i] + AW / 2, x1 = aves[i + 1] - AW / 2; if (inZ(z) && inX((x0 + x1) / 2)) continue;
      this.ground(x0, z - SW / 2, x1, z + SW / 2, 0, { turn: true }); const near = this.near((x0 + x1) / 2, z) < DETAIL; this.lamps(x0, z - SW / 2, x1, z + SW / 2, true, near);
      if (near) for (const s of [-1, 1]) for (let x = x0 + 9; x < x1 - 8; x += 5.6) if (r() < 0.55) this.parked(x, z + s * (SW / 2 - 1.1), false, this.pick(['#9da1a6', '#17191c', '#6d1a18', '#24365a', '#c9ccd0', '#4a4f45']));
    }
    for (let i = 0; i + 1 < aves.length; i++) for (let j = 0; j + 1 < streets.length; j++) {
      const x0 = aves[i] + AW / 2, x1 = aves[i + 1] - AW / 2, z0 = streets[j] + SW / 2, z1 = streets[j + 1] - SW / 2, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      if (inX(cx) && inZ(cz)) continue;
      if (parks.some(([a, b]) => a === i && b === j)) { this.park(x0, z0, x1, z1); continue; }
      this.ground(x0, z0, x1, z1, 2); this.fill(x0 + 4.6, z0 + 4.6, x1 - 4.6, z1 - 4.6, free);
      if (this.near(cx, cz) < 330) for (let x = x0 + 7; x < x1 - 5; x += 11) for (const z of [z0 + 1.6, z1 - 1.6]) if (r() < 0.6 && free(x, z, 1)) this.fir(x, z, 3.6 + r() * 1.8, r() < 0.5);
    }
    // traffic keeps to the streets nobody walks in
    const lo = streets[0], hi = streets[streets.length - 1], go = (x, a, b, n) => { for (const [o, s] of [[1.7, 1], [4.4, 1], [-1.7, -1], [-4.4, -1]]) if (Math.abs(o) < AW / 2 - 2.4) this.route(x - o * 1, s > 0 ? a : b, x - o * 1, s > 0 ? b : a, n); };
    for (const x of aves) { if (Math.abs(x) > 560) continue; if (inX(x)) { go(x, Math.max(lo, -620), iz0 - SW / 2, 4); go(x, iz1 + SW / 2, Math.min(hi, 560), 4); } else go(x, Math.max(lo, -620), Math.min(hi, 560), 8); }
    const e0 = aves[0], e1 = Math.min(560, aves[aves.length - 1]);
    for (const z of streets) { if (z < -560 || z > 500) continue; for (const [a, b] of inZ(z) ? [[e0, ix0 - AW / 2], [ix1 + AW / 2, e1]] : [[e0, e1]]) for (const s of [-1, 1]) this.route(s > 0 ? a : b, z + s * 1.8, s > 0 ? b : a, z + s * 1.8, b - a > 500 ? 5 : 3); }
  }

  // a stretch of elevated road from a to b (points on its middle line), carried on piers; `skip(x, z)` leaves one out
  viaduct(a, b, { y = 10.2, w = 12.6, step = 24, skip = () => false, col = rgb('#6d6a64') } = {}) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, at = (s, o) => [a[0] + dx * s - dz * o, a[1] + dz * s + dx * o];
    const bar = (s0, s1, o0, o1, y0, y1, lid = true) => { const P = [at(s0, o1), at(s1, o1), at(s1, o0), at(s0, o0)]; this.prism(P, y0, y1, { kind: T.PLAIN, col, seed: 0 }); if (lid) this.lid(P, y1, col, T.PLAIN); this.walls.face([...P].reverse().map((p) => [p[0], y0, p[1]]), P, [0, -1, 0], [0, 0, 0, 0], [T.PLAIN, 0, 1, 1], [...col, 0], P[0]); };
    for (let s = 0; s < L; s += step) {
      const e = Math.min(L, s + step), h = w / 2; bar(s, e, -h, h, y - 1.6, y - 0.02, false); for (const k of [-1, 1]) bar(s, e, k * h - 0.2, k * h + 0.2, y - 0.02, y + 1);
      const Q = [at(s, h - 0.2), at(e, h - 0.2), at(e, 0.2 - h), at(s, 0.2 - h)];
      this.floor.face(Q.map((p) => [p[0], y, p[1]]), [[w, s + 14], [w, e + 14], [0, e + 14], [0, s + 14]], [0, 1, 0], [w, 1e6, 0, 3], [0, 0, 0, 0], [1, 1, 1, 0], [...Q[0]]);
      const p = at(s, 0); if (!skip(...p)) for (const k of [-3.6, 3.6]) bar(s - 0.8, s + 0.8, k - 0.8, k + 0.8, -2, y - 1.6, false);
    }
    for (let s = 0; s < L; s += 14) { const [x, z] = at(s, (s / 14) % 2 ? w / 2 - 1 : 1 - w / 2); this.light(x, y + 7, z, '#ffb866', 0.9); }
    for (const [o, k] of [[1.7, 1], [4.3, 1], [-1.7, -1], [-4.3, -1]]) { const p = at(0, o), q = at(L, o); this.route(...(k > 0 ? p : q), ...(k > 0 ? q : p), Math.round(L / 75), y); }
    return at;
  }
  // a pair of towers with strings of light for cables, over the water
  suspension(at, s0, s1, y = 10.2, h = 95) {
    const col = rgb('#6f7f78'), span = s1 - s0;
    for (const s of [s0, s1]) { for (const o of [-8, 8]) { const [x, z] = at(s, o); this.box(x, -2, z, 3.4, h + 2, 3.4, col, { a: 1.2, base: 0, snow: 0.6 }); this.box(x, 40, z, 3.0, h - 40, 3.0, col, { a: 1.6 }); this.beacon(x, h + 2, z); } for (const k of [0.3, 0.62, 0.95]) { const P = [at(s - 1, 8), at(s + 1, 8), at(s + 1, -8), at(s - 1, -8)]; this.prism(P, h * k, h * k + 4, { kind: T.PLAIN, col, seed: 0, wash: 1 }); this.lid(P, h * k + 4, col, T.PLAIN); } }
    for (const o of [-7, 7]) for (let s = s0 - span * 0.5; s <= s1 + span * 0.5; s += 6) {
      const t = s < s0 ? (s0 - s) / (span * 0.5) : s > s1 ? (s - s1) / (span * 0.5) : null, q = t === null ? Math.abs((s - (s0 + s1) / 2) / (span / 2)) ** 2 : (1 - t) ** 1.5, [x, z] = at(s, o); this.light(x, y + 3 + (h - y - 3) * q, z, '#ffe2b0', 0.7);
    }
  }

  // ---------------------------------------------------------------- the horizon
  mountains(R = 2700) {
    const N = 360, M = 10, pos = [], idx = [], n1 = (a, f, s) => { const x = a * f + s, i = Math.floor(x), t = x - i, h = (k) => { const v = Math.sin(((k % f) + f) % f * 127.1 + s * 31.7) * 43758.5453; return v - Math.floor(v); }; return h(i) + (h(i + 1) - h(i)) * t * t * (3 - 2 * t); };
    for (let i = 0; i <= N; i++) {
      const a = i / N, t = a * Math.PI * 2; let h = 0, amp = 0.5; for (let o = 0, f = 9; o < 6; o++, f *= 2, amp *= 0.52) h += amp * (1 - Math.abs(2 * n1(a, f, o * 5) - 1));
      const side = 0.35 + 0.65 * Math.max(0, Math.cos(t - Math.PI * 1.2)); // highest beyond the harbour, to the north-west
      for (let j = 0; j <= M; j++) { const k = j / M, y = -30 + (60 + 620 * h * h * side) * k ** 1.25 * (0.86 + 0.14 * n1(a + j * 0.013, 90, j)); pos.push(Math.cos(t) * (R + k * 300), y, Math.sin(t) * (R + k * 300)); if (i < N && j < M) { const q = i * (M + 1) + j; idx.push(q, q + 1, q + M + 1, q + 1, q + M + 2, q + M + 1); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.U, side: THREE.DoubleSide,
      vertexShader: 'varying vec3 vP, vN; void main() { vP = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec3 vP, vN; ${NOISE} uniform vec3 hzCol, hzGlow;
        void main() { vec3 N = normalize(vN); if (dot(N, vP) > 0.0) N = -N; float a = atan(vP.z, vP.x) * 260.0, n = vn(vec2(a, vP.y * 0.05)) * 0.6 + vn(vec2(a * 3.0, vP.y * 0.16)) * 0.4;
          float snow = smoothstep(0.25, 0.65, n + vP.y / 700.0); vec3 c = mix(vec3(0.012, 0.016, 0.022), vec3(0.13, 0.15, 0.20), snow) * (0.35 + 0.9 * max(0.0, dot(N, normalize(vec3(-0.62, 0.5, 0.6)))));
          vec3 d = normalize(vP - cameraPosition), h = hzCol + hzGlow * pow(1.0 - abs(d.y), 10.0);
          gl_FragColor = vec4(mix(c, h, 0.30 + 0.62 * exp(-max(vP.y, 0.0) / 110.0)), 1.0); }` }));
    m.frustumCulled = false; this.B.scene.add(m); (this.B.prebuilt ||= []).push(m);
  }
  // Shine round a lamp in the playable streets, seen from high up (close by the real lights do that)
  pool(x, z, r = 9) { this.pools.push([x, z, r]); }

  finish() {
    const { B, U } = this, group = new THREE.Group();
    this.walls.flush(B, facadeMaterial(U), 90); this.floor.flush(B, groundMaterial(U));
    // ---- every small light of the city, a point each; those of the cars move along with them
    const HEAD = rgb('#fff0d0'), TAIL = rgb('#ff1a0c'), pts = [...this.lights];
    for (const c of this.cars) for (const [f, col, size] of [[2.2, HEAD, 0.75], [-2.2, TAIL, 0.55]]) for (const s of [-0.65, 0.65]) pts.push({ x: c.x - c.dz * s, y: c.y + 0.75, z: c.z + c.dx * s, col, size, blink: 0, dx: c.dx, dz: c.dz, L: c.L, v: c.v, s: c.s, f });
    const g = new THREE.BufferGeometry(), arr = (n, f) => new THREE.Float32BufferAttribute(pts.flatMap(f), n);
    g.setAttribute('position', arr(3, (p) => [p.x, p.y, p.z])); g.setAttribute('aCol', arr(4, (p) => [...p.col, p.blink])); g.setAttribute('aMove', arr(4, (p) => [p.dx, p.dz, p.L, p.v])); g.setAttribute('aMore', arr(3, (p) => [p.s || 0, p.f || 0, p.size]));
    const MOVE = 'vec3 drive(vec3 p, vec4 m, vec2 o) { if (m.z > 0.0) { float s = mod(o.x + hzT * m.w, m.z); p.xz += m.xy * (s + o.y); if (s < 6.0 || s > m.z - 6.0) p.y -= 60.0; } return p; }';
    const PU = { ...U, px: { value: 500 } };
    const lights = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: PU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aCol, aMove; attribute vec3 aMore; uniform float hzT, px, hzDen; varying vec3 vC; ${MOVE}
        void main() { vec4 v = viewMatrix * vec4(drive(position, aMove, aMore.xy), 1.0); gl_Position = projectionMatrix * v; float d = length(v.xyz), s = aMore.z * 2.4 * px * projectionMatrix[1][1] / max(d, 1.0), lo = 2.2;
          gl_PointSize = clamp(s, lo, 90.0); vC = aCol.rgb * 1.7 * pow(min(1.0, s / lo), 0.9) * exp(-pow(d * hzDen, 2.0) * 0.6) * smoothstep(3.0, 14.0, d);
          if (aCol.a > 0.0) vC *= 0.12 + 1.6 * smoothstep(0.55, 0.95, sin(hzT * 2.1 + aCol.a * 9.0)); }`,
      fragmentShader: 'varying vec3 vC; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vC * (smoothstep(0.42, 0.18, r) * 2.0 + 0.22 * pow(max(0.0, 1.0 - r), 2.0)), 1.0); }' }));
    lights.frustumCulled = false; lights.renderOrder = 4;
    const size = new THREE.Vector2(); lights.onBeforeRender = (r) => { PU.px.value = r.getDrawingBufferSize(size).y / 2; };
    group.add(lights);
    // ---- the cars themselves, and the light they throw on the road
    const one = (x, y, z, w, h, d, shade, top = 1) => { const b = new THREE.BoxGeometry(w, h, d), p = b.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * top); p.setZ(i, p.getZ(i) * top); } b.translate(x, y, z); return { b, shade }; };
    const parts = [one(0, 0.62, 0, 1.8, 0.6, 4.4, 1), one(0, 1.18, -0.2, 1.6, 0.52, 2.5, 0, 0.8), one(0, 1.46, -0.2, 1.26, 0.04, 1.96, 1), ...[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => one(a * 0.8, 0.32, b * 1.35, 0.24, 0.62, 0.62, 0))];
    const P = [], N = [], S = [], I = []; for (const { b, shade } of parts) { const k = P.length / 3; P.push(...b.attributes.position.array); N.push(...b.attributes.normal.array); for (let i = 0; i < b.attributes.position.count; i++) S.push(shade); for (const i of b.index.array) I.push(i + k); }
    const inst = (geo) => { const q = new THREE.InstancedBufferGeometry(); q.index = geo.index; for (const k of Object.keys(geo.attributes)) q.setAttribute(k, geo.attributes[k]); const put = (name, n, f) => q.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(this.cars.flatMap(f)), n)); put('iPos', 4, (c) => [c.x, c.z, c.s, c.y]); put('iMove', 4, (c) => [c.dx, c.dz, c.L, c.v]); put('iCol', 3, (c) => c.col); q.instanceCount = this.cars.length; return q; };
    const body = new THREE.BufferGeometry(); body.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); body.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); body.setAttribute('shade', new THREE.Float32BufferAttribute(S, 1)); body.setIndex(I);
    const V = `attribute vec4 iPos; attribute vec4 iMove; attribute vec3 iCol; uniform float hzT; ${MOVE} vec3 turn(vec3 p) { return vec3(-iMove.y * p.x + iMove.x * p.z, p.y, iMove.x * p.x + iMove.y * p.z); }`;
    const cars = new THREE.Mesh(inst(body), new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
      vertexShader: `${V} attribute float shade; varying vec3 vP, vC; void main() { vec3 n = turn(normal); vP = drive(turn(position) + vec3(iPos.x, iPos.w, iPos.y), iMove, vec2(iPos.z, 0.0)); vC = mix(vec3(0.012), iCol, shade) * (0.10 + 0.22 * max(n.y, 0.0) + 0.10 * max(0.0, dot(n, vec3(-0.6, 0.3, 0.6)))) * vec3(1.15, 0.95, 0.8); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }`,
      fragmentShader: `varying vec3 vP, vC; ${HAZE} void main() { gl_FragColor = vec4(haze(vC, vP), 1.0); }` }));
    cars.frustumCulled = false; group.add(cars);
    const quad = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    const beams = new THREE.Mesh(inst(quad), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: `${V} varying vec2 vU; varying float vD; void main() { vU = vec2(position.x * 2.0, position.z + 0.5); vec3 p = drive(turn(vec3(position.x * 5.5, 0.12, position.z * 17.0 + 10.5)) + vec3(iPos.x, iPos.w, iPos.y), iMove, vec2(iPos.z, 0.0)); vD = length(p - cameraPosition); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: 'varying vec2 vU; varying float vD; uniform float hzDen; void main() { float w = 0.35 + 0.65 * vU.y; gl_FragColor = vec4(vec3(1.0, 0.86, 0.62) * 0.16 * smoothstep(w, 0.0, abs(vU.x)) * smoothstep(0.0, 0.12, vU.y) * pow(1.0 - vU.y, 1.5) * exp(-pow(vD * hzDen, 2.0)), 1.0); }' }));
    beams.frustumCulled = false; beams.renderOrder = 2; group.add(beams);
    // ---- pools of lamplight in the playable streets
    if (this.pools.length) {
      const p = [], u = [], ix = []; this.pools.forEach(([x, z, r], k) => { for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { p.push(x + a * r, 0.2, z + b * r); u.push(a, b); } ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); });
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); q.setIndex(ix);
      const m = new THREE.Mesh(q, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24,
        vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = smoothstep(28.0, 80.0, length(position - cameraPosition)); gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
        fragmentShader: 'varying vec2 vU; varying float vK; void main() { float r2 = dot(vU, vU); gl_FragColor = vec4(vec3(1.0, 0.6, 0.29) * 0.3 * vK * max(0.0, pow(1.0 + r2 * 4.0, -1.6) - 0.076), 1.0); }' }));
      m.renderOrder = 2; group.add(m);
    }
    group.userData.update = (t) => { U.hzT.value = t; };
    B.scene.add(group); B.animated.push(group);
  }
}
