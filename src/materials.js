// Physically based surface materials.
//
// Every surface uses tileable PBR textures (colour, normal, ambient-occlusion/roughness/height)
// projected "triplanar" in world space, so boxes, terrain and merged geometry all get
// correctly scaled, seam-free textures without needing UVs. Options add a second texture on
// steep slopes (terrain), a layer of snow on everything facing up, and sparkling snow glints.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { fbm } from './noise.js';
import { phone } from './touch.js';

const base = import.meta.env.BASE_URL + 'textures/';
const loader = new THREE.TextureLoader();
const cache = new Map();

// A phone's browser gives up on a page that takes too much memory: there textures are halved, down to 512 pixels
function shrink(t) {
  const im = t.image, k = Math.max(0.5, 512 / Math.max(im.width, im.height));
  if (k >= 1) return;
  const c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  t.image = c; t.needsUpdate = true;
}
// whether a texture's picture has arrived
export const arrived = (t) => !!t.image && (t.image instanceof HTMLCanvasElement || t.image.complete || !!t.image.naturalWidth);

export function tex(file, srgb = false, repeat = true) {
  const key = file + srgb;
  if (cache.has(key)) return cache.get(key);
  const t = loader.load(base + file, phone ? shrink : undefined);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  cache.set(key, t);
  return t;
}

// name -> default physical scale (metres covered by one texture tile) and normal strength
export const SURFACES = {
  snow: { scale: 3.2, normal: 1.0 },
  rock: { scale: 4.5, normal: 1.2 },
  basalt: { scale: 3.5, normal: 1.3 },
  scoria: { scale: 2.2, normal: 1.0 },
  asphalt: { scale: 3.0, normal: 0.8 },
  pavers: { scale: 4.0, normal: 1.0 },
  flagstone: { scale: 4.6, normal: 0.9 },
  ashlar: { scale: 3.2, normal: 1.2 },
  dukestone: { scale: 2.6, normal: 1.0 },
  balintore: { scale: 4.0, normal: 1.0 },
  sandstone: { scale: 1.5, normal: 0.8 },
  oakgrain: { scale: 1.1, normal: 0.6 },
  oakfloor: { scale: 3.0, normal: 0.8 },
  ybrick: { scale: 1.5, normal: 0.8 },
  castconcrete: { scale: 2.4, normal: 0.9 },
  rubble: { scale: 2.4, normal: 1.1 },
  waffle: { scale: 1.5, normal: 0.8 },
  brick: { scale: 2.2, normal: 1.1 },
  plaster: { scale: 2.0, normal: 0.6 },
  planks: { scale: 1.8, normal: 0.8 },
  logs: { scale: 2.4, normal: 1.4 },
  bark: { scale: 1.2, normal: 1.3 },
  fabric: { scale: 0.5, normal: 0.7 },
  metal: { scale: 1.2, normal: 0.4 },
  slate: { scale: 2.2, normal: 1.2 },
  lawn: { scale: 1.6, normal: 1.0 },
  marble: { scale: 1.6, normal: 0.5 },
  ice: { scale: 5.0, normal: 0.6 },
  detail: { scale: 1.3, normal: 0.35 },
};

function setOf(name) {
  return {
    c: tex(`${name}_c.jpg`, true),
    n: tex(`${name}_n.jpg`),
    o: tex(`${name}_orm.jpg`),
  };
}

// Load every texture up front (called while the loading screen shows).
export async function preloadTextures(onProgress) {
  const files = [];
  for (const k of Object.keys(SURFACES)) files.push([`${k}_c.jpg`, true], [`${k}_n.jpg`, false], [`${k}_orm.jpg`, false]);
  files.push(['needles.png', true], ['needles_snow.png', true], ['leaves.png', true], ['water_n.jpg', false],
    ['lava_crust.jpg', false], ['lava_crust_n.jpg', false], ['moon.jpg', true]);
  let done = 0;
  await Promise.all(files.map(([f, srgb]) => new Promise((res) => {
    const t = tex(f, srgb);
    const finish = () => { done++; onProgress?.(done / files.length); res(); };
    if (arrived(t)) finish();
    else {
      // TextureLoader has already started; poll the image element it created
      const check = () => (arrived(t) ? finish() : setTimeout(check, 30));
      check();
    }
  })));
}

// The tracks in the snow around Fergs (tracks.js), shared by every surface that takes them
// How far inside a path a point of the ground lies: 0 at its edge, 1 well within (drawn by the level that has paths)
export const edgeUniforms = { edgeMap: { value: null }, edgeWin: { value: new THREE.Vector4(0, 0, 1, 1) } };
export const trackUniforms = {
  trkMap: { value: null }, trkOn: { value: 0 },
  trkWin: { value: new THREE.Vector4() },   // centres of the sharp and the coarse tile
  trkTexel: { value: new THREE.Vector2(0.013, 0.06) }, // metres to a texel in each
};

// ------------------------------------------------------------------ shader code
const TRACK_PARS = /* glsl */`
#ifdef TP_TRACK
uniform highp sampler2D trkMap; uniform float trkOn; uniform vec4 trkWin; uniform vec2 trkTexel;
#ifdef TP_DRIFT
varying float vDrift; // how high the bank was before anybody waded through
#endif
// how deep the snow is trodden and how much is pushed up at a point of one tile (k: 0 sharp, 1 coarse)
vec2 trkAt(vec2 xz, float y, float k, float lod) {
  float size = k < 0.5 ? 20.0 : 90.0;
  vec2 uv = (xz - (k < 0.5 ? trkWin.xy : trkWin.zw)) / size + 0.5;
  if (uv.x < 0.003 || uv.y < 0.003 || uv.x > 0.997 || uv.y > 0.997) return vec2(0.0);
  vec4 s = textureLod(trkMap, vec2((uv.x + k) * 0.5, uv.y), lod);
  if (s.b < 0.002) return vec2(0.0);
  float dy = y - s.g / s.b; // a floor above or below this one is not trodden
  #ifndef TP_DRIFT
    s.a = mix(s.a, min(s.a, 0.012), smoothstep(0.0, 2.0, -s.r));
  #endif
  return vec2(s.a, clamp(s.r, 0.0, 0.12)) * smoothstep(-0.6, -0.35, dy) * (1.0 - smoothstep(0.75, 0.95, dy));
}
float trkNear(vec2 xz) { vec2 d = abs(xz - trkWin.xy); return 1.0 - smoothstep(5.8, 6.9, max(d.x, d.y)); }
float trkOpen(float a) { return smoothstep(0.07, 0.36, a); } // of a bank
#endif
`;
const VERT_PARS = /* glsl */`
varying vec3 vTpPos;
varying vec3 vTpNrm;
#ifdef TP_OBJECT
varying vec3 vTpAx; varying vec3 vTpAy; varying vec3 vTpAz;
#endif
#ifdef TP_PATH
attribute float aPath; varying float vPath; // metres inside the edge of the trail
#endif
` + TRACK_PARS;
const VERT_MAIN = /* glsl */`
#ifdef TP_PATH
  vPath = aPath;
#endif
#ifdef TP_DRIFT
  vDrift = max(0.0, transformed.y);
  if (trkOn > 0.5) {
    float tn = trkNear(transformed.xz);
    vec2 t = tn > 0.0 ? trkAt(transformed.xz, 0.0, 0.0, 1.5) : vec2(0.0);
    if (tn < 1.0) t = mix(trkAt(transformed.xz, 0.0, 1.0, 0.0), t, tn);
    float open = trkOpen(t.x);
    transformed.y = transformed.y * (1.0 - 0.72 * open) + t.y * (1.0 - open) * min(1.0, vDrift * 6.0);
  }
#endif
{
  vec4 tpP = vec4(transformed, 1.0);
  vec3 tpN = objectNormal;
  #ifdef USE_INSTANCING
    tpP = instanceMatrix * tpP;
    tpN = mat3(instanceMatrix) * tpN;
  #endif
  #ifdef TP_OBJECT
    vTpPos = tpP.xyz;
    vTpNrm = tpN;
    vTpAx = normalize(modelMatrix[0].xyz); vTpAy = normalize(modelMatrix[1].xyz); vTpAz = normalize(modelMatrix[2].xyz);
  #else
    vTpPos = (modelMatrix * tpP).xyz;
    vTpNrm = mat3(modelMatrix) * tpN;
    vTpNrm /= max(length(vTpNrm), 1e-6);
  #endif
}
`;

const FRAG_PARS = /* glsl */`
varying vec3 vTpPos;
varying vec3 vTpNrm;
#ifdef TP_OBJECT
varying vec3 vTpAx; varying vec3 vTpAy; varying vec3 vTpAz;
#endif
uniform sampler2D tpC; uniform sampler2D tpN; uniform sampler2D tpO;
uniform float tpScale; uniform float tpNStr; uniform float tpVar;
#ifdef TP_SLOPE
uniform sampler2D tsC; uniform sampler2D tsN; uniform sampler2D tsO;
uniform float tsScale; uniform float tsNStr; uniform vec2 tsRange; uniform vec3 tsTint;
#endif
#ifdef TP_PATH
varying float vPath;
#endif
#ifdef TP_SNOW
uniform sampler2D snC; uniform sampler2D snN; uniform sampler2D snO;
uniform float snAmt; uniform float snSpark;
#ifdef TP_EDGE
uniform sampler2D edgeMap; uniform vec4 edgeWin;
#endif
#endif
#ifdef TP_SPARK
uniform float snSparkOnly;
#endif
` + TRACK_PARS + /* glsl */`

#ifdef TP_TRACK
#ifndef TP_SNOW
uniform float trkSoft;
#endif
// (trodden depth, pushed up, slope of the ground x and z) at p; the slope of a bank is worked out from how far it opened
#ifdef TP_ASH
#define TRK_SMOOTH 0.9
#else
#define TRK_SMOOTH 0.35
#endif
vec4 trkGround(vec2 xz, float y, float k, float wide) {
  float tx = k < 0.5 ? trkTexel.x : trkTexel.y, lod = clamp(log2(max(wide / tx, 1e-3)), 0.0, 6.0), e = max(tx, wide * 0.75);
  vec2 c = trkAt(xz, y, k, lod), r = trkAt(xz + vec2(e, 0.0), y, k, lod), l = trkAt(xz - vec2(e, 0.0), y, k, lod), f = trkAt(xz + vec2(0.0, e), y, k, lod), b = trkAt(xz - vec2(0.0, e), y, k, lod);
  #ifdef TP_DRIFT
    #define TRK_H(t) (t.y * (1.0 - trkOpen(t.x)) * min(1.0, vDrift * 6.0) - 0.72 * vDrift * trkOpen(t.x) - min(t.x, 0.05) * 0.5)
  #else
    #define TRK_H(t) (t.y * (1.0 - smoothstep(0.004, 0.03, t.x)) - min(t.x, 0.09))
  #endif
  return vec4(c, (TRK_H(r) - TRK_H(l)) / (2.0 * e), (TRK_H(f) - TRK_H(b)) / (2.0 * e));
}
#endif

// normalize() of a zero vector is NaN, and bloom smears one NaN pixel into a big black block
vec3 tpSafe(vec3 v, vec3 fallback) { float l = dot(v, v); return l > 1e-10 ? v * inversesqrt(l) : fallback; }
float tpHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float tpNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(tpHash(i), tpHash(i + vec3(1,0,0)), f.x), mix(tpHash(i + vec3(0,1,0)), tpHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(tpHash(i + vec3(0,0,1)), tpHash(i + vec3(1,0,1)), f.x), mix(tpHash(i + vec3(0,1,1)), tpHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}

// Triplanar sample: colour, world-space normal (whiteout blend), orm.
void tpSample(sampler2D C, sampler2D Nm, sampler2D O, vec3 p, vec3 n, float sc, float nstr, out vec3 col, out vec3 nrm, out vec3 orm) {
  vec3 w = pow(abs(n), vec3(6.0));
  w /= (w.x + w.y + w.z);
  vec3 q = p / sc;
  vec2 ux = vec2(q.z * sign(n.x), q.y), uy = vec2(q.x, q.z * sign(n.y)), uz = vec2(-q.x * sign(n.z), q.y);
  #ifdef TP_TURN // boards that stand upright
    ux = vec2(ux.y, -ux.x); uz = vec2(uz.y, -uz.x);
  #endif
  col = vec3(0.0); orm = vec3(0.0);
  vec3 tx = vec3(0.0, 0.0, 1.0), ty = tx, tz = tx;
  if (w.x > 0.01) { col += texture2D(C, ux).rgb * w.x; orm += texture2D(O, ux).rgb * w.x; tx = texture2D(Nm, ux).xyz * 2.0 - 1.0; }
  if (w.y > 0.01) { col += texture2D(C, uy).rgb * w.y; orm += texture2D(O, uy).rgb * w.y; ty = texture2D(Nm, uy).xyz * 2.0 - 1.0; }
  if (w.z > 0.01) { col += texture2D(C, uz).rgb * w.z; orm += texture2D(O, uz).rgb * w.z; tz = texture2D(Nm, uz).xyz * 2.0 - 1.0; }
  #ifdef TP_TURN
    tx.xy = vec2(-tx.y, tx.x); tz.xy = vec2(-tz.y, tz.x);
  #endif
  tx.xy *= nstr; ty.xy *= nstr; tz.xy *= nstr;
  tx.x *= sign(n.x); ty.y *= sign(n.y); tz.x *= -sign(n.z);
  // whiteout blend into world space
  tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x);
  ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y);
  tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
  nrm = tpSafe(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z, n);
}
`;

const FRAG_MAP = /* glsl */`
float tpFace = gl_FrontFacing ? 1.0 : -1.0;
#ifdef TP_OBJECT
  mat3 tpToWorld = mat3(vTpAx, vTpAy, vTpAz);
#endif
vec3 tpGeoN = tpSafe(vTpNrm, vec3(0.0, 1.0, 0.0)) * tpFace;
vec3 tpCol, tpWN, tpOrm;
tpSample(tpC, tpN, tpO, vTpPos, tpGeoN, tpScale, tpNStr, tpCol, tpWN, tpOrm);
// break up visible tiling with a slow brightness variation
tpCol *= 1.0 + tpVar * (tpNoise(vTpPos * 0.23) + tpNoise(vTpPos * 0.71) * 0.5 - 0.75);
#ifdef TP_OBJECT
  tpWN = tpToWorld * tpWN;
  vec3 tpUpN = tpToWorld * tpGeoN;
#else
  vec3 tpUpN = tpGeoN;
#endif
#ifdef TP_RADIAL
  float tpUp = dot(tpGeoN, normalize(vTpPos)); // "up" on a planet points away from its centre
#else
  float tpUp = tpUpN.y;
#endif
#ifdef TP_SLOPE
float tpSteep = 0.0;
{
  vec3 sCol, sN, sO;
  tpSample(tsC, tsN, tsO, vTpPos, tpGeoN, tsScale, tsNStr, sCol, sN, sO);
  #ifdef TP_OBJECT
    sN = tpToWorld * sN;
  #endif
  // rock shows through in patches of every size, stretched down the fall line, and first where it stands proud
  float lie = tpUp + (tpNoise(vTpPos * vec3(0.33, 0.2, 0.33)) - 0.5) * 0.13 + (tpNoise(vTpPos * vec3(1.4, 0.6, 1.4)) - 0.5) * 0.12 + (tpNoise(vTpPos * vec3(5.3, 2.4, 5.3)) - 0.5) * 0.11 + (tpNoise(vTpPos * vec3(19.0, 9.0, 19.0)) - 0.5) * 0.07 - (sO.b - 0.45) * 0.24;
  float edge = (tsRange.y - tsRange.x) * 0.22 + min(fwidth(lie), 0.2) * 0.7;
  float steep = 1.0 - smoothstep(-edge, edge, lie - (tsRange.x + tsRange.y) * 0.5);
  #ifdef TP_PATH
    steep *= smoothstep(1.2, -0.4, vPath);
  #endif
  tpSteep = steep;
  tpCol = mix(tpCol, sCol * tsTint, steep); tpWN = tpSafe(mix(tpWN, sN, steep), tpGeoN); tpOrm = mix(tpOrm, sO, steep);
}
#endif
#ifdef TP_PATH
{ // a trail: snow trodden hard and dirty, with grit and gravel showing where most feet have gone
  vec3 q = vTpPos;
  float n1 = tpNoise(q * 0.9), n2 = tpNoise(q * 3.7), n3 = tpNoise(q * 13.0), n4 = tpNoise(q * 41.0);
  float in0 = vPath + (n1 - 0.5) * 0.9 + (n2 - 0.5) * 0.45 + (n3 - 0.5) * 0.18, soft = 0.07 + min(fwidth(in0), 0.6) * 0.6;
  float on = smoothstep(-soft, soft, in0);
  if (on > 0.0) {
    vec3 gC, gN, gO; tpSample(tsC, tsN, tsO, q, tpGeoN, 1.7, tsNStr * 1.3, gC, gN, gO);
    float grit = smoothstep(0.44, 0.62, n1 * 0.32 + n2 * 0.26 + n3 * 0.22 + n4 * 0.20 + smoothstep(0.3, 1.5, vPath) * 0.13 - (gO.b - 0.5) * 0.12);
    vec3 packed = tpCol * mix(vec3(0.46, 0.45, 0.46), vec3(0.62, 0.65, 0.70), n2) * (0.82 + 0.3 * n4);
    vec3 e = vec3(0.045, 0.0, 0.0); float h0 = tpNoise(q * 9.0); // lumps and heel marks
    vec3 lump = vec3(h0 - tpNoise((q + e.xyy) * 9.0), 0.0, h0 - tpNoise((q + e.yyx) * 9.0)) * 1.1;
    tpCol = mix(tpCol, mix(packed, gC * vec3(0.50, 0.44, 0.38), grit), on);
    tpWN = tpSafe(mix(tpWN, normalize(mix(tpWN, gN, grit) + lump), on), tpGeoN);
    tpOrm = mix(tpOrm, mix(vec3(0.95, 0.55 + 0.25 * n3, 0.5), gO, grit), on);
  }
}
#endif
float tpSnow = 0.0;
#ifdef TP_SNOW
vec3 tpBare;
{
  vec3 wp = vTpPos;
  #ifdef TP_OBJECT
    wp = tpToWorld * vTpPos;
  #endif
  vec2 su = wp.xz / 3.2;
  // blown snow: long wisps across the wind that break up into ever finer patches, thickest in the hollows
  vec3 wd = vec3(wp.x * 0.8 + wp.z * 0.6, wp.y, (wp.z * 0.8 - wp.x * 0.6) * 0.5);
  float drift = tpNoise(wd * 0.8) * 0.42 + tpNoise(wd * 2.9) * 0.28 + tpNoise(wd * 8.7) * 0.18 + tpNoise(wd * 26.0) * 0.12;
  float cover = tpUpN.y * snAmt + (drift - 0.5) * 0.5 + snAmt * 0.25 - 0.25 + (0.62 - tpOrm.b) * 0.16;
  #ifdef TP_EDGE // snow creeps in over the sides of a path
    vec2 eu = (wp.xz - edgeWin.xy) / edgeWin.zw;
    cover += 1.05 * pow(1.0 - texture2D(edgeMap, vec2(eu.x, 1.0 - eu.y)).r, 1.6);
  #endif
  float melt = 0.035 + min(fwidth(cover), 0.2) * 0.7;
  tpSnow = smoothstep(0.52 - melt, 0.52 + melt, cover);
  tpSnow *= step(0.15, tpUpN.y);
  vec3 sc = texture2D(snC, su).rgb;
  vec3 sn = texture2D(snN, su).xyz * 2.0 - 1.0;
  vec3 so = texture2D(snO, su).rgb;
  vec3 snw = normalize(vec3(sn.x, sn.z, -sn.y) * vec3(0.6, 1.0, 0.6) + vec3(tpUpN.x, 0.0, tpUpN.z) * 0.3);
  // fallen snow is never quite level: soft humps and hollows
  vec3 hp = wp * vec3(2.1, 0.0, 2.1); float h0 = tpNoise(hp) + tpNoise(hp * 3.3) * 0.3;
  snw = normalize(snw + 0.35 * vec3(h0 - tpNoise(hp + vec3(0.25, 0.0, 0.0)) - tpNoise(hp * 3.3 + vec3(0.25, 0.0, 0.0)) * 0.3, 0.0, h0 - tpNoise(hp + vec3(0.0, 0.0, 0.25)) - tpNoise(hp * 3.3 + vec3(0.0, 0.0, 0.25)) * 0.3));
  tpBare = tpCol;
  tpCol = mix(tpCol, sc / max(diffuseColor.rgb, vec3(0.05)), tpSnow);
  tpWN = tpSafe(mix(tpWN, snw, tpSnow), snw);
  tpOrm = mix(tpOrm, so, tpSnow);
}
#endif
float trkPress = 0.0, trkPit = 0.0;
#ifdef TP_TRACK
if (trkOn > 0.5 && tpUpN.y > 0.35) {
  #ifdef TP_SNOW
    float loose = tpSnow;
  #else
    float loose = trkSoft;
  #endif
  #ifdef TP_SLOPE
    loose *= 1.0 - smoothstep(0.3, 0.9, tpSteep);
  #endif
  vec2 xz = vTpPos.xz;
  float wide = max(length(dFdx(xz)), length(dFdy(xz))) * 0.6, tn = trkNear(xz);
  if (loose > 0.02) {
    vec4 t = vec4(0.0);
    if (tn > 0.0) t = trkGround(xz, vTpPos.y, 0.0, wide);
    if (tn < 1.0) t = mix(trkGround(xz, vTpPos.y, 1.0, wide), t, tn);
    if (t.x + t.y > 0.0005) {
      vec2 slope = -tpWN.xz / max(tpWN.y, 0.2);
      trkPress = smoothstep(0.006, 0.04, t.x) * loose;
      #ifdef TP_DRIFT
        slope *= 1.0 - 0.72 * trkOpen(t.x);
      #endif
      vec2 dent = t.zw * loose;
      dent *= min(1.0, 1.5 / max(length(dent), 1e-4)); // loose snow slumps, it has no cliffs
      slope = slope * (1.0 - TRK_SMOOTH * trkPress) + dent;
      tpWN = normalize(vec3(-slope.x, 1.0, -slope.y));
      trkPit = clamp(t.x / 0.09, 0.0, 1.0) * loose;
      #ifdef TP_SNOW
        // the snow here is thin: trodden down to wet, icy grit over whatever lies beneath
        float bare = trkPress * (1.0 - smoothstep(0.75, 1.0, snAmt)) * (0.35 + 0.4 * tpNoise(vTpPos * 21.0));
        tpCol = mix(tpCol, tpBare * 0.7, bare);
        tpOrm.g = mix(tpOrm.g, 0.45, bare);
        tpSnow *= 1.0 - bare;
      #endif
      // packed snow is greyer and bluer than the loose crystals, and a little icy
      #if defined(TP_SNOW) || !defined(TP_ASH)
        tpCol *= mix(vec3(1.0), vec3(0.78, 0.86, 0.97), trkPress);
      #else // ash is crushed to a smooth, darker powder
        tpCol = mix(tpCol, vec3(dot(tpCol, vec3(0.333))) * 0.5, trkPress * 0.8);
      #endif
      tpCol *= 1.0 + 0.1 * smoothstep(0.004, 0.02, t.y) * (1.0 - trkPress) * loose;
      tpOrm.g *= 1.0 - 0.22 * trkPress;
    }
  }
}
#endif
diffuseColor.rgb *= tpCol;
`;

const FRAG_ROUGH = /* glsl */`
float roughnessFactor = roughness * tpOrm.g;
`;

const FRAG_NORMAL = /* glsl */`
normal = normalize((viewMatrix * vec4(tpWN, 0.0)).xyz);
`;

const FRAG_AO = /* glsl */`
{
  float tpAO = mix(1.0, tpOrm.r, 0.8);
  reflectedLight.indirectDiffuse *= tpAO;
  reflectedLight.indirectSpecular *= tpAO;
  #ifdef TP_TRACK // little light finds its way down into a footprint
    reflectedLight.indirectDiffuse *= 1.0 - 0.55 * trkPit; reflectedLight.directDiffuse *= 1.0 - 0.38 * trkPit;
  #endif
}
#if defined(TP_SNOW) || defined(TP_SPARK)
{
  // sparkling snow crystals: tiny glints that twinkle as the camera moves
  #ifdef TP_SPARK
    float sAmt = snSparkOnly;
    float sMask = 1.0;
  #else
    float sAmt = snSpark;
    float sMask = tpSnow;
  #endif
  // the crystals get coarser with distance, so that they stay about a pixel wide instead of flickering between pixels
  vec3 cell = floor(vTpPos * 55.0 / exp2(max(0.0, ceil(log2(max(length(fwidth(vTpPos)) * 60.0, 1e-4))))));
  float g = tpHash(cell);
  vec3 vdir = normalize(vViewPosition);
  float tw = fract(g * 91.7 + dot(vdir, vec3(23.1, 17.3, 31.7)) * 2.5);
  float glint = step(0.996, tpHash(cell + 7.1)) * smoothstep(0.82, 1.0, tw);
  totalEmissiveRadiance += vec3(0.85, 0.92, 1.0) * glint * sAmt * sMask * 1.2;
}
#endif
`;

function patch(material, defines) {
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, material.userData.tpUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n' + VERT_PARS)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_MAIN);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_PARS)
      .replace('#include <map_fragment>', '#include <map_fragment>\n' + FRAG_MAP)
      .replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n' + FRAG_AO);
  };
  material.defines = Object.assign(material.defines || {}, defines);
  const key = 'tp' + Object.keys(defines).sort().join(',');
  material.customProgramCacheKey = () => key;
}

const surfCache = new Map();

/**
 * surface('rock', { color, scale, normal, roughness, metalness, slope: {name, scale, range:[a,b], tint},
 *                   path: true (needs `slope`, and an attribute aPath: metres inside the edge of a trail),
 *                   snow: 0..1, sparkle, soft: 0..1 (takes footprints), object: bool, physical: {...MeshPhysicalMaterial params} })
 */
export function surface(name, opts = {}) {
  const key = name + JSON.stringify(opts);
  if (surfCache.has(key)) return surfCache.get(key);
  const def = SURFACES[name] || SURFACES.detail;
  const S = setOf(name);
  const params = {
    color: opts.color ?? '#ffffff',
    roughness: opts.roughness ?? 1,
    metalness: opts.metalness ?? 0,
    vertexColors: !!opts.vertexColors,
    side: opts.side ?? THREE.FrontSide,
  };
  if (opts.emissive) Object.assign(params, { emissive: opts.emissive, emissiveIntensity: opts.emissiveIntensity ?? 1 });
  const m = opts.physical ? new THREE.MeshPhysicalMaterial({ ...params, ...opts.physical }) : new THREE.MeshStandardMaterial(params);
  const u = {
    tpC: { value: S.c }, tpN: { value: S.n }, tpO: { value: S.o },
    tpScale: { value: opts.scale ?? def.scale },
    tpNStr: { value: (opts.normal ?? 1) * def.normal },
    tpVar: { value: opts.variation ?? 0.18 },
  };
  const defines = {};
  if (opts.object) defines.TP_OBJECT = '';
  if (opts.radial) defines.TP_RADIAL = '';
  if (opts.turn) defines.TP_TURN = '';
  if (opts.slope) {
    const sl = opts.slope;
    const T = setOf(sl.name);
    defines.TP_SLOPE = '';
    if (opts.path) defines.TP_PATH = '';
    Object.assign(u, {
      tsC: { value: T.c }, tsN: { value: T.n }, tsO: { value: T.o },
      tsScale: { value: sl.scale ?? SURFACES[sl.name].scale },
      tsNStr: { value: (sl.normal ?? 1) * SURFACES[sl.name].normal },
      tsRange: { value: new THREE.Vector2(...(sl.range || [0.55, 0.8])) },
      tsTint: { value: new THREE.Color(sl.tint || '#ffffff') },
    });
  }
  if (opts.snow) {
    const T = setOf('snow');
    defines.TP_SNOW = '';
    Object.assign(u, { snC: { value: T.c }, snN: { value: T.n }, snO: { value: T.o }, snAmt: { value: opts.snow }, snSpark: { value: opts.sparkle ?? 1 } });
    if (opts.edge) { defines.TP_EDGE = ''; Object.assign(u, edgeUniforms); }
  } else if (opts.sparkle) {
    defines.TP_SPARK = '';
    u.snSparkOnly = { value: opts.sparkle };
  }
  // snow takes tracks, and so does anything else that is told how `soft` it is (ash)
  if (!opts.object && !opts.radial && (opts.snow || name === 'snow' || opts.soft)) {
    defines.TP_TRACK = '';
    Object.assign(u, trackUniforms);
    if (!opts.snow) u.trkSoft = { value: opts.soft ?? 1 };
    if (opts.soft) defines.TP_ASH = '';
    if (opts.drift) defines.TP_DRIFT = '';
  }
  m.userData.tpUniforms = u;
  m.userData.tpArgs = [name, opts];
  patch(m, defines);
  surfCache.set(key, m);
  return m;
}
// The same material fixed to the object, so that the texture goes along when the object moves (a door).
export function onObject(m) {
  const a = m.userData?.tpArgs;
  return !a || a[1].object || a[1].radial || a[1].edge ? m : surface(a[0], { ...a[1], object: true });
}

// Fine surface detail for plain painted/plastic materials (object space so it doesn't swim on moving parts).
export function addDetail(m, strength = 1, scale = 1.3) {
  const S = setOf('detail');
  m.userData.tpUniforms = {
    tpC: { value: S.c }, tpN: { value: S.n }, tpO: { value: S.o },
    tpScale: { value: scale }, tpNStr: { value: SURFACES.detail.normal * strength }, tpVar: { value: 0.0 },
  };
  patch(m, { TP_OBJECT: '' });
  return m;
}

// Whatever of a tree comes right in front of the camera dissolves (between a and b metres) instead of filling the picture
export function nearFade(m, a, b, more) {
  m.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      { float near = length(vViewPosition);
        if (near < ${b.toFixed(2)} && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(${a.toFixed(2)}, ${b.toFixed(2)}, near)) discard; }`);
    more?.(sh);
  };
  m.customProgramCacheKey = () => `near${a},${b},${more ? 1 : 0}`;
  return m;
}
// Snow-covered evergreen branch cards (alpha tested)
const cardCache = new Map();
export function foliage(kind = 'needles', color = '#ffffff') {
  const key = kind + color;
  if (!cardCache.has(key)) {
    const m = new THREE.MeshStandardMaterial({
      map: tex(`${kind}.png`, true, false), color, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
    });
    // light passing through needles: soften the dark back faces a little
    const indoors = kind === 'needles'; // (a Christmas tree is there to be looked at from close by)
    nearFade(m, indoors ? 0.3 : 1.0, indoors ? 0.8 : 2.3, (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>',
        '#include <lights_fragment_end>\nreflectedLight.indirectDiffuse += diffuseColor.rgb * 0.04;');
    });
    cardCache.set(key, m);
  }
  return cardCache.get(key);
}

// ------------------------------------------------------------------ molten lava
// Colour of glowing rock by temperature (0 = cold, 1 = fresh from the vent), in HDR so the hot parts bloom.
const LAVA_HEAT = /* glsl */`
vec3 lavaHeat(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(vec3(0.0), vec3(0.16, 0.008, 0.001), smoothstep(0.0, 0.25, t));
  c = mix(c, vec3(0.95, 0.085, 0.006), smoothstep(0.2, 0.48, t));
  c = mix(c, vec3(2.1, 0.38, 0.028), smoothstep(0.45, 0.72, t));
  return mix(c, vec3(3.6, 1.35, 0.2), smoothstep(0.7, 1.0, t));
}
`;
// Lava as it looks in a real channel: rafts of dark, ropy, cooling crust ride on the melt, torn apart
// along incandescent cracks. The fast middle of a stream stays open and bright, the slow edges skin over.
// Geometry attributes: lavaFlow (world velocity in m/s, xz) and lavaEdge (metres from the shore, > 0 inside).
// `vents` holds up to 6 fountains as (x, z, radius, level): the surface domes up and runs hot round them.
export const LAVA_VENTS = 6;
export function lavaMaterial() {
  const u = {
    lavaTime: { value: 0 },
    lavaCrustT: { value: tex('lava_crust.jpg') },
    lavaCrustN: { value: tex('lava_crust_n.jpg') },
    lavaVents: { value: Array.from({ length: LAVA_VENTS }, () => new THREE.Vector4(0, 0, 1, 0)) },
  };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, emissive: '#ffffff' });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 lavaFlow; attribute float lavaEdge;
        uniform float lavaTime; uniform vec4 lavaVents[${LAVA_VENTS}];
        varying vec3 vLavaPos; varying vec2 vLavaFlow; varying float vLavaEdge; varying float vLavaVent;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        {
          vec3 p = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vLavaPos = p; vLavaFlow = lavaFlow; vLavaEdge = lavaEdge; vLavaVent = 0.0;
          float deep = smoothstep(0.2, 1.4, lavaEdge);
          // slow heavy swells carried along with the stream
          vec2 q = p.xz;
          float sw = sin(q.x * 1.1 + q.y * 0.7 - lavaTime * 0.9) * sin(q.y * 1.3 - q.x * 0.5 + lavaTime * 0.7);
          transformed.y += sw * 0.05 * deep;
          for (int i = 0; i < ${LAVA_VENTS}; i++) {
            vec4 v = lavaVents[i];
            float r = length(p.xz - v.xy) / v.z;
            float k = exp(-r * r);
            transformed.y += (k * 0.55 * v.w + sin(r * 7.0 - lavaTime * 7.0) * 0.05 * exp(-r * 0.9) * v.w) * deep;
            vLavaVent += exp(-r * r * 0.35) * (0.25 + 0.75 * v.w);
          }
        }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vLavaPos; varying vec2 vLavaFlow; varying float vLavaEdge; varying float vLavaVent;
        uniform float lavaTime; uniform sampler2D lavaCrustT; uniform sampler2D lavaCrustN;
        float lavaSkin, lavaRough; vec3 lavaGlow, lavaNrm;
        ${LAVA_HEAT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        {
          const float P = 5.0, S = 0.105;       // seconds per flow phase, texture tiles per metre
          vec3 vd = normalize(cameraPosition - vLavaPos);
          vec2 par = vd.xz / max(vd.y, 0.35) * 0.09;
          vec2 vel = vLavaFlow, p = vLavaPos.xz;
          // edge distance roughened, so the shore of the melt is ragged
          float slow0 = texture2D(lavaCrustT, p * 0.021).b;
          // two copies of the crust drift with the stream and take turns being reset (flow map)
          vec2 ph = vec2(fract(lavaTime / P), fract(lavaTime / P + 0.5));
          vec4 F[2]; vec4 N[2];
          for (int i = 0; i < 2; i++) {
            float t = ph[i] - 0.5;
            float id = floor(lavaTime / P + (i == 0 ? 0.0 : 0.5));
            vec2 uv = (p - vel * t * P) * S + vec2(0.37, 0.71) * float(i) + vec2(0.31, 0.17) * mod(id, 13.0);
            float h0 = texture2D(lavaCrustN, uv).b;
            uv += par * S * (h0 - 0.4);         // crust stands proud of the melt
            N[i] = texture2D(lavaCrustN, uv);
            F[i] = texture2D(lavaCrustT, uv);
            F[i].b = texture2D(lavaCrustT, uv * 0.23 + 0.4).b;
            // finer cracks and grain for close up
            vec4 fine = texture2D(lavaCrustN, uv * 5.3);
            F[i].r += (fine.b - 0.5) * 0.16; F[i].g += (fine.b - 0.5) * 0.3;
            N[i].xy += (fine.xy - 0.5) * 0.6;
          }
          float w1 = abs(2.0 * ph.x - 1.0);     // weight of the second copy
          // the higher crust wins, so rafts sink and surface instead of cross-fading
          float k = smoothstep(-0.16, 0.16, (w1 - 0.5) * 1.6 + (N[1].b - N[0].b) * 0.8 * (1.0 - abs(2.0 * w1 - 1.0)));
          vec4 f = mix(F[0], F[1], k), n = mix(N[0], N[1], k);
          // fine churning detail
          vec2 duv = p * 0.37 + vec2(lavaTime * 0.013, -lavaTime * 0.017);
          vec4 fd = texture2D(lavaCrustT, duv + f.rg * 0.12);

          // how much of the surface has skinned over
          float edge = vLavaEdge + (slow0 - 0.5) * 1.1 + (f.g - 0.5) * 0.5;
          float speed = length(vel);
          float open = 0.1 + 0.34 * smoothstep(0.3, 2.4, edge) * smoothstep(0.2, 1.3, speed) + (f.b - 0.5) * 0.75 + vLavaVent * 0.75;
          open = clamp(open - 0.5 * (1.0 - smoothstep(-0.1, 0.8, edge)), 0.0, 1.2);
          float d = f.r * (0.85 + 0.3 * fd.g);  // distance from a crack
          float lim = open * 0.62 + 0.015;
          float aa = fwidth(d) + 0.012;
          lavaSkin = smoothstep(lim - aa, lim + aa + 0.035, d);

          // open melt: hottest where it wells up, streaked and mottled
          float swirl = f.g * 0.55 + fd.g * 0.3 + f.b * 0.15;
          float melt = 0.50 + 0.62 * (swirl - 0.45) + 0.08 * smoothstep(0.0, 0.5, open) + vLavaVent * 0.12 - 0.12 * smoothstep(0.0, lim + 0.01, d);
          melt -= 0.16 * (1.0 - smoothstep(0.0, 0.9, edge));
          // crust: glows dull red next to the cracks and cools to black in the middle of a raft
          float gap = max(0.0, d - lim);
          float cool = 0.40 * exp(-gap * 15.0) + 0.24 * exp(-gap * 4.0) * (0.5 + open) + (0.12 * fd.g - 0.06);
          cool *= 0.75 + 0.35 * sin(lavaTime * 0.8 + f.b * 20.0) * f.g; // breathing embers
          float T = mix(melt, cool, lavaSkin);
          lavaGlow = lavaHeat(T);
          diffuseColor.rgb = mix(vec3(0.03, 0.008, 0.003), mix(vec3(0.035, 0.032, 0.034), vec3(0.11, 0.1, 0.1), n.b * f.g), lavaSkin);
          lavaRough = mix(1.0, 0.66 + 0.3 * fd.g, lavaSkin);
          vec2 nx = (n.xy * 2.0 - 1.0) * mix(0.3, 1.0, lavaSkin);
          lavaNrm = vec3(nx.x, 0.0, -nx.y);
        }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = lavaRough;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (viewMatrix * vec4(lavaNrm, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = lavaGlow;');
  };
  m.customProgramCacheKey = () => 'lava3';
  m.userData.update = (t) => { u.lavaTime.value = t; };
  m.userData.vents = u.lavaVents.value;
  return m;
}

// Ground beside the lava, lit by its glow. `lavaGlow` (a vertex attribute, 0..1) is how strongly it is lit;
// right at the shore the gaps between the stones are themselves red hot.
export function lavaLit(m) {
  if (m.userData.lavaLit) return m;
  m.userData.lavaLit = true;
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
  const u = { lavaTime: { value: 0 } };
  m.onBeforeCompile = (sh, r) => {
    prev(sh, r);
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lavaGlow; varying float vLavaGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLavaGlow = lavaGlow;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vLavaGlow; uniform float lavaTime;\n' + LAVA_HEAT)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          float fl = 0.88 + 0.12 * sin(lavaTime * 1.9 + vTpPos.x * 0.35) * sin(lavaTime * 1.3 + vTpPos.z * 0.3);
          float g = vLavaGlow * fl;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.2, 0.03) * g * g * 1.7 * mix(1.0, tpOrm.r, 0.7);
          float ember = smoothstep(0.80, 1.0, vLavaGlow + (tpNoise(vTpPos * 1.7) - 0.5) * 0.25);
          totalEmissiveRadiance += lavaHeat(ember * 0.56 * fl * (1.15 - tpOrm.b));
        }`);
  };
  m.customProgramCacheKey = () => key + 'lavaLit';
  m.userData.update = (t) => { u.lavaTime.value = t; };
  return m;
}

// Gobbets of molten rock thrown up by a fountain: quads stretched along their flight, torn into
// ragged shapes, cooling from yellow to dark clots. Attributes: gPos, gVel, gInfo (size, heat, seed).
export function lavaSprayMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 gPos; attribute vec3 gVel; attribute vec3 gInfo;
      varying vec2 vQ; varying vec3 vInfo; varying float vLen;
      void main() {
        vec4 c = viewMatrix * vec4(gPos, 1.0);
        vec2 v = (viewMatrix * vec4(gVel, 0.0)).xy;
        float sp = length(v);
        vec2 a = sp > 0.01 ? v / sp : vec2(0.0, 1.0);
        vLen = 1.0 + min(sp * 0.16, 2.2);
        vQ = position.xy * 2.0; vInfo = gInfo;
        c.xy += (a * position.y * vLen + vec2(-a.y, a.x) * position.x) * gInfo.x;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vQ; varying vec3 vInfo; varying float vLen;
      ${LAVA_HEAT}
      float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      void main() {
        vec2 q = vec2(vQ.x * (1.0 + 0.45 * vQ.y), vQ.y);   // tapers towards the tail
        float n = n2(vec2(q.x * 2.2, q.y * 1.6 * vLen) + vInfo.z * 57.0);
        float r = length(q) + (n - 0.5) * 0.85;
        float a = 1.0 - smoothstep(0.55, 0.72, r);
        if (a < 0.02) discard;
        // the skin cools first and the core stays bright
        float t = vInfo.y - 0.16 * smoothstep(0.1, 0.7, r) + (n - 0.5) * 0.25;
        gl_FragColor = vec4(lavaHeat(t) + vec3(0.012, 0.01, 0.01), a);
      }`,
  });
}

// Boulders: a ball cut by a dozen or so random planes, the way rock breaks, with the edges worn round and the
// faces a little uneven. Smooth normals over a fine mesh, so no triangles show. Cached variants.
const rockGeoCache = new Map();
export function rockGeometry(variant = 0) {
  if (rockGeoCache.has(variant)) return rockGeoCache.get(variant);
  let seed = 911 + variant * 7919;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 5; i++) rnd();
  const cuts = [];
  for (let i = 0; i < 15; i++) { const y = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - y * y); cuts.push([Math.cos(a) * q, y, Math.sin(a) * q, 0.66 + rnd() * 0.34]); }
  const ball = new THREE.IcosahedronGeometry(1, 10); ball.deleteAttribute('uv'); ball.deleteAttribute('normal');
  const g = mergeVertices(ball, 1e-4), p = g.attributes.position, v = new THREE.Vector3(), q = variant * 5.3;
  const far = (x, y, z) => { // how far out the surface is in this direction
    let sum = Math.exp(-20 * 0.98);
    for (const [a, b, c, d] of cuts) { const k = x * a + y * b + z * c; if (k > 0.2) sum += Math.exp((-20 * d) / k); }
    return -Math.log(sum) / 20 + (fbm(x * 1.6 + y * 0.9 + q, z * 1.6 - y * 1.1 + q, 3, 7) + fbm(x * 5 + y * 3.1 + q, z * 5 - y * 3.7, 4, 9) * 0.5) * 0.15;
  };
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // below its widest part it spreads into a craggy foot, so that on a slope no hollow shows under the downhill side
    const h = Math.hypot(v.x, v.z), low = Math.max(0, -v.y);
    if (low > 0 && h > 1e-4) {
      const x = v.x / h, z = v.z / h, y = low * 2.4, k = Math.min(1, low * 5);
      const crag = fbm(x * 2.2 + z * 0.7 + q, z * 2.2 - y * 1.3 + q, 4, 5) * 0.34 + Math.abs(fbm(x * 4.5 + q, z * 4.5 + y * 2.1, 3, 13)) * 0.22 - 0.05;
      const w = far(x, 0, z) * (1 + 0.42 * low + crag * k) * Math.min(1, (1 - low) * 5);
      v.set(x * w, -y, z * w);
    } else v.multiplyScalar(far(v.x, v.y, v.z));
    p.setXYZ(i, v.x * 1.1, v.y * 0.85, v.z * 1.1);
  }
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.count * 2), 2)); // merges with everything else
  rockGeoCache.set(variant, g);
  return g;
}

// Soft, billowy smoke sprite texture (procedural)
let smokeTex = null;
export function smokeTexture() {
  if (smokeTex) return smokeTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  for (let i = 0; i < 60; i++) {
    const x = 64 + (Math.random() - 0.5) * 50, y = 64 + (Math.random() - 0.5) * 50, r = 12 + Math.random() * 26;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.12)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
  }
  smokeTex = new THREE.CanvasTexture(c);
  return smokeTex;
}

// a soft round glow, for sparks and halos
let sparkTex = null;
export function sparkTexture() {
  if (sparkTex) return sparkTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,240,180,0.8)');
  grad.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return (sparkTex = new THREE.CanvasTexture(c));
}
