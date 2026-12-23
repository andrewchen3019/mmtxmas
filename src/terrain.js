// The ground of the overworld: a height map, and a mesh that follows the camera over it.
//
// The mesh is a geometry clipmap: square rings around the camera, each with cells twice as big as the ring
// inside it. Every vertex sits exactly on a sample of the height map and stays there while the camera moves;
// a ring only ever steps by whole cells. Towards its outer edge a ring blends into the shape of the next one,
// so nothing shimmers, pops or cracks open as the mountains come closer.
import * as THREE from 'three';
import { WORLD } from './worlddata.js';

const S = WORLD.size;
const HN = 1024;            // the height map as stored
const FN = HN * 2;          // and as used: smoothly refined, so nearby slopes aren't made of big flat facets
const STEP = S / FN;        // metres between samples
const M = 128;              // a ring reaches this many of its cells from the centre
const LEVELS = 7;           // the outermost ring reaches 96 km, far beyond the haze
const MASK = FN - 1;

let H = null;               // Float32Array of surface heights (m); sample (i, j) is at z = i * STEP, x = j * STEP
let HTEX = null;

// `px`: RGBA pixels of world_h.png (16-bit heights in R and G)
export function setHeights(px) {
  const src = new Float32Array(HN * HN), k0 = (WORLD.hmax - WORLD.hmin) / 65535;
  for (let k = 0; k < HN * HN; k++) src[k] = WORLD.hmin + (px[k * 4] * 256 + px[k * 4 + 1]) * k0;
  // The pixels are the odd samples; the even ones lie halfway between (Catmull-Rom). First along x, then along z.
  const w = HN - 1, mid = (a, b, c, d) => (9 * (b + c) - a - d) / 16;
  const rows = new Float32Array(HN * FN);
  for (let i = 0; i < HN; i++) for (let j = 0; j < HN; j++) {
    const o = i * HN;
    rows[i * FN + j * 2 + 1] = src[o + j];
    rows[i * FN + j * 2] = mid(src[o + ((j - 2) & w)], src[o + ((j - 1) & w)], src[o + j], src[o + ((j + 1) & w)]);
  }
  H = new Float32Array(FN * FN);
  for (let i = 0; i < HN; i++) {
    const a = ((i - 2) & w) * FN, b = ((i - 1) & w) * FN, c = i * FN, d = ((i + 1) & w) * FN;
    for (let j = 0; j < FN; j++) {
      // water is flat at sea level
      H[(i * 2 + 1) * FN + j] = Math.max(0, rows[c + j]);
      H[i * 2 * FN + j] = Math.max(0, mid(rows[a + j], rows[b + j], rows[c + j], rows[d + j]));
    }
  }
  HTEX = new THREE.DataTexture(H, FN, FN, THREE.RedFormat, THREE.FloatType);
  HTEX.needsUpdate = true;
}

// Height of the surface (land or water), exactly as the finest ring of the mesh draws it
export function heightAt(x, z) {
  const u = x / STEP, v = z / STEP, j = Math.floor(u), i = Math.floor(v), fx = u - j, fz = v - i;
  const r0 = (i & MASK) * FN, r1 = ((i + 1) & MASK) * FN, c0 = j & MASK, c1 = (j + 1) & MASK;
  const b = H[r0 + c1], c = H[r1 + c0];
  if (fx + fz < 1) { const a = H[r0 + c0]; return a + (b - a) * fx + (c - a) * fz; }
  const d = H[r1 + c1];
  return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
}

const VERT = /* glsl */`
uniform highp sampler2D hMap; uniform ivec2 uOrigin; uniform int uCell; uniform vec2 uCam;
varying vec3 vWorld;
float h(ivec2 n) { return texelFetch(hMap, n & ${MASK}, 0).r; }
void main() {
  ivec2 g = ivec2(position.xz);
  ivec2 n = uOrigin + g * uCell;
  // on the outer edge, sit on the corners of the next ring's cells: a vertex between them would let pinholes through
  if (abs(g.x) == ${M} || abs(g.y) == ${M}) n -= (g & 1) * uCell;
  vec2 w = vec2(n) * ${STEP.toFixed(8)};
  float y = h(n);
  // blend into the next ring, which only has every other vertex of this one
  vec2 d = abs(w - uCam) / (float(uCell) * ${STEP.toFixed(8)});
  float m = clamp((max(d.x, d.y) - ${(M * 0.6).toFixed(1)}) / ${(M * 0.3).toFixed(1)}, 0.0, 1.0);
  ivec2 odd = (n / uCell) & 1;
  if (m > 0.0 && odd != ivec2(0)) {
    ivec2 e = ivec2(odd.x, odd.x == 1 ? -odd.y : odd.y) * uCell;   // along the edge, or the diagonal, of the bigger cell
    y = mix(y, 0.5 * (h(n + e) + h(n - e)), m);
  }
  vWorld = vec3(w.x, y, w.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}`;

// The grid of a ring. `hole`: the offset (0 or 1 cells) of the ring inside it, or null for the innermost, which is whole
function gridIndex(hole) {
  const idx = [], n = M * 2 + 1;
  for (let i = -M; i < M; i++) for (let j = -M; j < M; j++) {
    if (hole && j >= hole[0] - M / 2 && j < hole[0] + M / 2 && i >= hole[1] - M / 2 && i < hole[1] + M / 2) continue;
    const a = (i + M) * n + j + M, b = a + 1, c = a + n;
    idx.push(a, c, b, b, c, c + 1);
  }
  return new THREE.Uint32BufferAttribute(idx, 1);
}

export class Terrain extends THREE.Group {
  // `uniforms` and `fragmentShader` colour the ground; the shader is handed `varying vec3 vWorld`
  constructor(uniforms, fragmentShader) {
    super();
    const pos = new Float32Array((M * 2 + 1) ** 2 * 3);
    let k = 0;
    for (let i = -M; i <= M; i++) for (let j = -M; j <= M; j++) { pos[k] = j; pos[k + 2] = i; k += 3; }
    const position = new THREE.BufferAttribute(pos, 3);
    const geo = (hole) => new THREE.BufferGeometry().setAttribute('position', position).setIndex(gridIndex(hole));
    this.whole = geo(null);
    this.rings = [[0, 0], [1, 0], [0, 1], [1, 1]].map(geo);
    this.cam = new THREE.Vector2();
    this.levels = [];
    for (let l = 0; l < LEVELS; l++) {
      const own = { hMap: { value: HTEX }, uCam: { value: this.cam }, uCell: { value: 1 << l }, uOrigin: { value: new THREE.Vector2() } };
      const mesh = new THREE.Mesh(this.whole, new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms: { ...uniforms, ...own } }));
      mesh.frustumCulled = false; // its bounds are not where it is drawn
      mesh.renderOrder = -20 + l; // near to far, so hidden slopes cost nothing
      this.add(mesh);
      this.levels.push({ mesh, origin: own.uOrigin.value });
    }
  }

  // centre the rings on the camera
  follow(x, z) {
    this.cam.set(x, z);
    this.levels.forEach(({ mesh, origin }, l) => {
      const two = 2 << l, half = 1 << l; // cells of the next ring, and of this one
      origin.set(Math.floor(x / STEP / two) * two, Math.floor(z / STEP / two) * two);
      if (!l) return;
      const inner = this.levels[l - 1].origin;
      mesh.geometry = this.rings[(inner.x - origin.x) / half + 2 * ((inner.y - origin.y) / half)];
    });
  }
}
