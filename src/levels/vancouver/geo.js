// Batched box / quad geometry in the tower's plan coordinates (u = east, v = back, y = up; world
// x = TX + u, z = TZ - v), and the materials of the Vancouver House facade.
import * as THREE from 'three';
import { surface } from '../../materials.js';

// ---------------------------------------------------------------- batcher
// Collects faces per material (and per height band, so the engine can cull what's out of view).
export class Batch {
  constructor(TX = 0, TZ = 0, band = 1e9) { this.TX = TX; this.TZ = TZ; this.band = band; this.map = new Map(); this.key = 0; }
  bucket(m, y) {
    const k = m.uuid + '|' + Math.floor(y / this.band);
    if (!this.map.has(k)) this.map.set(k, { m, pos: [], nrm: [], uv: [], win: [] });
    return this.map.get(k);
  }
  // corners a,b,c,d (world space) counter-clockwise from outside, with metre uvs
  quad(m, a, b, c, d, n, uv, win = null) {
    const g = this.bucket(m, a[1]);
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = [a, b, c, d][i];
      g.pos.push(p[0], p[1], p[2]); g.nrm.push(n[0], n[1], n[2]); g.uv.push(uv[i * 2], uv[i * 2 + 1]);
      if (win) g.win.push(...win);
    }
  }
  // upright wall facing world direction (nx, nz): from (u0,v0) to (u1,v1) running left to right as seen from outside
  wall(m, u0, v0, u1, v1, y0, y1, win = null, off = 0) {
    const ax = this.TX + u0, az = this.TZ - v0, bx = this.TX + u1, bz = this.TZ - v1;
    const L = Math.hypot(bx - ax, bz - az) || 1, n = [-(bz - az) / L, 0, (bx - ax) / L];
    this.quad(m, [ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], n, [off, 0, off + L, 0, off + L, y1 - y0, off, y1 - y0], win);
  }
  // box in plan coordinates; o.top / o.bottom override those faces, o.skip lists faces to leave out (n s e w t b)
  box(m, u0, v0, y0, u1, v1, y1, o = {}) {
    if (u1 - u0 < 1e-3 || v1 - v0 < 1e-3 || y1 - y0 < 1e-3) return;
    const sk = o.skip || '';
    if (!sk.includes('n')) this.wall(m, u0, v0, u1, v0, y0, y1, null, u0);        // front (+z)
    if (!sk.includes('s')) this.wall(m, u1, v1, u0, v1, y0, y1, null, u0);        // back
    if (!sk.includes('e')) this.wall(m, u1, v0, u1, v1, y0, y1, null, v0);        // east
    if (!sk.includes('w')) this.wall(m, u0, v1, u0, v0, y0, y1, null, v0);        // west
    const X0 = this.TX + u0, X1 = this.TX + u1, Z0 = this.TZ - v0, Z1 = this.TZ - v1, uv = [u0, v0, u1, v0, u1, v1, u0, v1];
    if (!sk.includes('t')) this.quad(o.top || m, [X0, y1, Z0], [X1, y1, Z0], [X1, y1, Z1], [X0, y1, Z1], [0, 1, 0], uv);
    if (!sk.includes('b')) this.quad(o.bottom || m, [X0, y0, Z1], [X1, y0, Z1], [X1, y0, Z0], [X0, y0, Z0], [0, -1, 0], uv);
  }
  flush(B, { cast = true, receive = true } = {}) {
    for (const { m, pos, nrm, uv, win } of this.map.values()) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      if (win.length) g.setAttribute('aWin', new THREE.Float32BufferAttribute(win, 4));
      const me = new THREE.Mesh(g, m);
      me.castShadow = cast && !m.transparent; me.receiveShadow = receive;
      if (m.transparent) me.renderOrder = 3;
      B.scene.add(me);
      (B.prebuilt = B.prebuilt || []).push(me);
    }
    this.map.clear();
  }
}

export const hash = (a, b = 0, c = 0) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };

// rectangles left over after cutting a hole out of [u0, v0, u1, v1]
export function subtract(R, H) {
  const [a, b, c, d] = R, [p, q, r, s] = H;
  if (p >= c || r <= a || q >= d || s <= b) return [R];
  const out = [];
  if (q > b) out.push([a, b, c, q]);
  if (s < d) out.push([a, s, c, d]);
  const y0 = Math.max(b, q), y1 = Math.min(d, s);
  if (p > a) out.push([a, y0, p, y1]);
  if (r < c) out.push([r, y0, c, y1]);
  return out.filter((t) => t[2] - t[0] > 0.02 && t[3] - t[1] > 0.02);
}

// ---------------------------------------------------------------- materials
function canvasTex(w, h, draw, srgb = true, size = 0) { // `size`: metres it covers
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (size) t.repeat.set(1 / size, 1 / size);
  return t;
}
const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());

// Aluminium composite panels: satin off-white sheets of slightly different tone with fine shadow gaps.
export const cladding = (tone = 'white') => once('clad' + tone, () => {
  const P = 4, mPer = 1.715; // panels per tile, metres per panel
  const map = canvasTex(1024, 256, (g, w, h) => {
    for (let i = 0; i < P; i++) for (let j = 0; j < 2; j++) {
      const k = 226 + Math.floor(hash(i, j) * 22);
      g.fillStyle = `rgb(${k},${k},${k + 2})`; g.fillRect(i * w / P, j * h / 2, w / P, h / 2);
      // faint rain streaks
      for (let s = 0; s < 40; s++) { g.fillStyle = `rgba(60,64,70,${0.012 + hash(i, j, s) * 0.022})`; g.fillRect((i + hash(s, i)) * w / P, j * h / 2, 1 + hash(s, j) * 5, h / 2 * hash(s, i, j)); }
    }
    g.fillStyle = '#5c6066'; for (let i = 0; i < P; i++) g.fillRect(i * w / P, 0, 2.5, h);
  });
  map.repeat.set(1 / (P * mPer), 1 / 3.43);
  const c = tone === 'white' ? '#eceef0' : tone;
  return new THREE.MeshStandardMaterial({ color: c, map, roughness: 0.42, metalness: 0.25, emissive: c, emissiveMap: map, emissiveIntensity: tone === 'white' ? 0.05 : 0.02, envMapIntensity: 1.3 });
});

// the warm copper-coloured soffits; `lit` ones catch the light of the room behind
export const copper = (lit = false) => once('cop' + lit, () => {
  const map = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a87a54'; g.fillRect(0, 0, w, h);
    for (let s = 0; s < 260; s++) { g.fillStyle = `rgba(${hash(s) < 0.5 ? '70,40,20' : '255,215,170'},${0.03 + hash(s, 2) * 0.06})`; g.fillRect(hash(s, 3) * w, 0, 1 + hash(s, 4) * 3, h); }
    g.fillStyle = '#3c2010'; g.fillRect(0, 0, 2, h); g.fillRect(0, 0, w, 2);
  });
  map.repeat.set(1 / 1.7, 1 / 1.7);
  return new THREE.MeshStandardMaterial({ color: '#d8b594', map, roughness: 0.42, metalness: 0.55, emissive: '#ffe0b8', emissiveMap: map, emissiveIntensity: lit ? 0.42 : 0.03 });
});
export const railMetal = () => once('rail', () => new THREE.MeshStandardMaterial({ color: '#c4c9ce', metalness: 0.9, roughness: 0.3 }));
export const frameMetal = () => once('frame', () => new THREE.MeshStandardMaterial({ color: '#23272c', metalness: 0.7, roughness: 0.4 }));
export const railGlass = () => once('rglass', () => new THREE.MeshStandardMaterial({
  color: '#8fb4b8', transparent: true, opacity: 0.2, roughness: 0.05, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.6,
}));
export const clearGlass = () => once('cglass', () => new THREE.MeshPhysicalMaterial({
  color: '#bcd6de', map: paneTex(), emissive: '#a9cbd6', emissiveMap: paneTex(), emissiveIntensity: 0.1, transparent: true, roughness: 0.04, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4, side: THREE.DoubleSide, envMapIntensity: 1.6,
}));
// What tells a pane from an opening: a cool tint, slanting streaks of sheen, frost creeping up from the sill and
// the band of small etched dots that real floor-to-ceiling windows have. 2.65 m square, the height of a storey
const paneTex = () => once('pane', () => canvasTex(1024, 1024, (g, S) => {
  const m = S / 2.65;
  g.fillStyle = 'rgba(190,220,230,0.15)'; g.fillRect(0, 0, S, S);
  g.save(); g.transform(1, 0, -0.5, 1, 0, 0);
  for (const [x, w, a] of [[0.1, 0.16, 0.1], [0.32, 0.05, 0.08], [0.62, 0.24, 0.07], [0.93, 0.07, 0.09]]) for (const k of [0, 1]) { const q = g.createLinearGradient((x + k) * S, 0, (x + k + w) * S, 0); q.addColorStop(0, 'rgba(255,255,255,0)'); q.addColorStop(0.5, `rgba(255,255,255,${a})`); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect((x + k) * S, 0, w * S, S); }
  g.restore();
  const f = g.createLinearGradient(0, S, 0, S - 0.42 * m); f.addColorStop(0, 'rgba(235,246,252,0.5)'); f.addColorStop(0.4, 'rgba(235,246,252,0.14)'); f.addColorStop(1, 'rgba(235,246,252,0)'); g.fillStyle = f; g.fillRect(0, S - 0.42 * m, S, 0.42 * m);
  for (let k = 0; k < 900; k++) { const h = hash(k, 2) ** 2.4 * 0.4 * m, r = 1 + hash(k, 3) * 5; g.fillStyle = `rgba(240,249,255,${0.05 + hash(k, 4) * 0.12})`; g.beginPath(); g.arc(hash(k, 1) * S, S - h, r, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(240,248,252,0.42)';
  for (const h of [0.86, 0.93, 1.5, 1.57]) for (let k = 0; k < 32; k++) { g.beginPath(); g.arc((k + (h === 0.93 || h === 1.57 ? 0.75 : 0.25)) * S / 32, S - h * m, 0.013 * m, 0, 7); g.fill(); }
}, true, 2.65));

// board-marked architectural concrete: large pours, tie holes and soft staining
export const concrete = (color = '#8d8d8a', o = {}) => once('conc' + color + JSON.stringify(o), () => {
  const S = 512;
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = '#c4c4c1'; g.fillRect(0, 0, S, S);
    for (let s = 0; s < 420; s++) {
      const x = hash(s, 1) * S, y = hash(s, 2) * S, r = 12 + hash(s, 3) * 80, d = hash(s, 4) < 0.5;
      const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, d ? 'rgba(70,70,72,0.05)' : 'rgba(255,255,252,0.05)'); gr.addColorStop(1, 'rgba(128,128,128,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    for (let s = 0; s < 900; s++) { g.fillStyle = `rgba(40,40,42,${0.1 + hash(s, 8) * 0.25})`; const r = 0.4 + hash(s, 7) * 1.1; g.beginPath(); g.arc(hash(s, 5) * S, hash(s, 6) * S, r, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(40,40,42,0.55)'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
    for (const x of [0.17, 0.5, 0.83]) for (const y of [0.25, 0.75]) { g.fillStyle = 'rgba(30,30,32,0.7)'; g.beginPath(); g.arc(x * S, y * S, 4, 0, 7); g.fill(); }
  });
  map.repeat.set(1 / 2.44, 1 / 2.44);
  return new THREE.MeshStandardMaterial({ color, map, roughness: 0.78, metalness: 0, bumpMap: map, bumpScale: 0.6, ...o });
});

// honed grey travertine in long planks, light terrazzo: both with metre uvs
export const travertine = () => once('trav', () => {
  const W = 1024, H = 512, rows = 4;
  const map = canvasTex(W, H, (g) => {
    for (let r = 0; r < rows; r++) for (let c = 0; c < 2; c++) {
      const x0 = c * W / 2 + (r % 2) * W / 4, k = 142 + hash(r, c) * 26;
      for (const ox of [0, -W]) {
        g.fillStyle = `rgb(${k + 6},${k},${k - 9})`; g.fillRect(x0 + ox, r * H / rows, W / 2, H / rows);
        for (let s = 0; s < 46; s++) { g.fillStyle = `rgba(${hash(s, r, c) < 0.5 ? '70,62,54' : '214,206,196'},${0.05 + hash(s, c) * 0.14})`; g.fillRect(x0 + ox, (r + hash(s, r + 9, c)) * H / rows, W / 2, 0.6 + hash(s, 5, r) * 3); }
        g.fillStyle = 'rgba(40,36,32,0.6)'; g.fillRect(x0 + ox, r * H / rows, 1.6, H / rows);
      }
      g.fillStyle = 'rgba(40,36,32,0.6)'; g.fillRect(0, r * H / rows, W, 1.4);
    }
  });
  map.repeat.set(1 / 4.8, 1 / 2.4);
  return new THREE.MeshPhysicalMaterial({ color: '#d2cdc6', map, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.3 });
});
export const terrazzo = () => once('terr', () => {
  const S = 1024;
  const map = canvasTex(S, S, (g) => {
    g.fillStyle = '#d9d6d0'; g.fillRect(0, 0, S, S);
    const cs = ['#8c8a86', '#f4f2ee', '#b9b0a4', '#5e5c5a', '#c9b9a2'];
    for (let s = 0; s < 5200; s++) { g.fillStyle = cs[s % 5]; g.globalAlpha = 0.5; const x = hash(s, 1) * S, y = hash(s, 2) * S, r = 1 + hash(s, 3) * 3.4; g.beginPath(); g.moveTo(x + r, y); g.lineTo(x, y + r * (0.5 + hash(s, 4))); g.lineTo(x - r, y + r * 0.2); g.lineTo(x - r * 0.3, y - r); g.fill(); }
    g.globalAlpha = 1; g.fillStyle = '#8b8780'; g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
  });
  map.repeat.set(1 / 3, 1 / 3);
  return new THREE.MeshPhysicalMaterial({ color: '#d8d6d2', map, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12 });
});
// flat-cut American walnut veneer (metre uvs, vertical grain)
export const walnut = (color = '#ffffff') => once('wal' + color, () => {
  const map = canvasTex(512, 1024, (g, W, H) => {
    for (let p = 0; p < 4; p++) {
      const x0 = p * W / 4, k = hash(p, 3);
      g.fillStyle = `rgb(${104 + k * 16},${66 + k * 10},${42 + k * 7})`; g.fillRect(x0, 0, W / 4, H);
      const cx = x0 + W / 8 + (k - 0.5) * 30;
      for (let s = 0; s < 34; s++) {
        const a = 3 + s * 3.2; g.strokeStyle = `rgba(${s % 3 ? '46,26,15' : '168,116,78'},${0.14 + hash(s, p) * 0.2})`; g.lineWidth = 0.7 + hash(s, p, 2) * 1.4;
        g.save(); g.beginPath(); g.rect(x0, 0, W / 4, H); g.clip(); g.beginPath();
        for (let y = 0; y <= H; y += 16) { const o = a * (0.55 + 0.45 * Math.sin(y / H * Math.PI * 2 + k * 6)) + Math.sin(y / 60 + s) * 1.5; const x = cx + (s % 2 ? o : -o); if (y) g.lineTo(x, y); else g.moveTo(x, y); }
        g.stroke(); g.restore();
      }
      g.fillStyle = 'rgba(20,10,5,0.75)'; g.fillRect(x0, 0, 1.5, H);
    }
  });
  map.repeat.set(1 / 2.4, 1 / 2.65);
  return new THREE.MeshPhysicalMaterial({ color, map, roughness: 0.48, clearcoat: 0.25, clearcoatRoughness: 0.35 });
});
export const roofSnow = () => surface('pavers', { color: '#8a8c90', snow: 1, sparkle: 1 });
export const terraceFloor = () => surface('pavers', { color: '#9a9a98', scale: 2.4, snow: 0.55, sparkle: 0.6 });

// ---------------------------------------------------------------- windows with real rooms behind them
// Interior mapping: for every pixel the view ray is traced into a box-shaped room behind the glass,
// so furniture, lamps, curtains and Christmas trees shift with parallax as you move. aWin = (room
// width, room height, seed, lit 0..1); uv = metres along the wall and up from the floor.
// vWin is flat: an interpolated seed is off by a hair from pixel to pixel, and the room would flicker.
export const roomGlass = (o = {}) => once('room' + JSON.stringify(o), () => {
  const m = new THREE.MeshPhysicalMaterial({ color: o.color || '#10181f', roughness: 0.06, metalness: 0.35, envMapIntensity: 1.5, emissive: '#000000' });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMull = { value: o.mullion ?? 1.35 };
    sh.uniforms.uDepth = { value: o.depth ?? 5.2 };
    sh.uniforms.uShop = { value: o.shop ? 1 : 0 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWin; flat varying vec4 vWin; varying vec2 vRm; varying vec3 vRw; varying vec3 vRn;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWin = aWin; vRm = uv; vRw = (modelMatrix * vec4(transformed, 1.0)).xyz; vRn = mat3(modelMatrix) * normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        flat varying vec4 vWin; varying vec2 vRm; varying vec3 vRw; varying vec3 vRn;
        uniform float uMull; uniform float uDepth; uniform float uShop;
        float rh(float n) { return fract(sin(n * 91.345 + 3.7) * 47453.5453); }
        float rbox(vec2 p, vec2 lo, vec2 hi) { vec2 s = step(lo, p) * step(p, hi); return s.x * s.y; }
        float rFrame;
        // goods on shelves, up to a little above head height
        vec3 goodsAt(vec2 b, float s, vec3 wall) {
          if (b.y > 2.25) return wall;
          vec2 g = vec2(b.x / 0.21, b.y / 0.44), i = floor(g), f = fract(g); float h = rh(i.x * 1.7 + i.y * 31.0 + s), row = rh(floor(i.x / 5.0) * 3.1 + i.y * 7.0 + s);
          vec3 c = 0.05 + 0.5 * pow(vec3(rh(row * 91.0), rh(row * 47.0) * 0.9, rh(row * 23.0) * 0.8), vec3(1.5)) * (0.7 + 0.5 * h);
          return f.y < 0.10 ? vec3(0.42, 0.40, 0.36) : f.y < 0.42 + 0.4 * row && abs(f.x - 0.5) < 0.43 ? c * (0.75 + 0.35 * f.y) : vec3(0.13, 0.12, 0.11);
        }
        vec3 roomLight(vec2 st, vec3 V, vec3 N, vec4 w) {
          float W = w.x, H = w.y, s = floor(w.z), lit = w.w;
          vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), N));
          vec3 d = vec3(dot(V, T), V.y, max(1e-3, -dot(V, N)));
          float cell = floor(st.x / W);
          s += cell * 17.0;
          vec3 p = vec3(st.x - cell * W, st.y, 0.0);
          float D = uDepth * (0.75 + 0.5 * rh(s + 1.0));
          vec3 tt = vec3(((d.x > 0.0 ? W : 0.0) - p.x) / (abs(d.x) < 1e-4 ? 1e-4 : d.x), ((d.y > 0.0 ? H : 0.0) - p.y) / (abs(d.y) < 1e-4 ? 1e-4 : d.y), D / d.z);
          float t = min(tt.x, min(tt.y, tt.z));
          vec3 q = p + d * t;
          float r1 = rh(s + 2.0), r2 = rh(s + 3.0), r3 = rh(s + 4.0), r4 = rh(s + 5.0), r5 = rh(s + 6.0), r6 = rh(s + 7.0);
          vec3 wall = mix(vec3(0.82, 0.77, 0.70), r1 < 0.33 ? vec3(0.36, 0.22, 0.13) : r1 < 0.6 ? vec3(0.55, 0.58, 0.58) : vec3(0.88, 0.84, 0.78), step(0.3, r2));
          vec3 col;
          if (t == tt.y) {
            if (d.y > 0.0) { // ceiling with recessed downlights
              vec2 c = fract(q.xz / vec2(W * 0.5, 1.7)) - 0.5;
              col = vec3(0.80, 0.78, 0.74) + 3.0 * vec3(1.0, 0.85, 0.65) * smoothstep(0.085, 0.05, length(c * vec2(W * 0.5, 1.7)));
            } else col = vec3(0.34, 0.24, 0.16) * (0.82 + 0.25 * rh(floor(q.x * 6.0)));
          } else if (t == tt.z) {
            col = wall;
            vec2 b = q.xy;
            if (r3 < 0.45) { // framed picture
              vec2 c = vec2(W * (0.3 + 0.4 * r4), 1.6);
              float f = rbox(b, c - vec2(0.62, 0.42), c + vec2(0.62, 0.42));
              vec2 a = b - c + vec2(r5 - 0.5, r6 - 0.5) * 1.6; // an abstract: broad brush strokes in two or three related colours
              float k = sin(a.x * (2.0 + 5.0 * r5) + sin(a.y * 4.0 + s) * 1.3) * 0.5 + 0.5, k2 = smoothstep(0.42, 0.5, fract(a.y * (0.8 + r6) + a.x * (r4 - 0.5) + 0.2 * sin(a.x * 5.0)));
              vec3 art = mix(mix(vec3(0.60, 0.54, 0.44), vec3(0.10, 0.17, 0.24), k), r6 < 0.5 ? vec3(0.50, 0.17, 0.08) : vec3(0.16, 0.25, 0.17), k2 * 0.85);
              col = mix(col, vec3(0.05), f); col = mix(col, art, rbox(b, c - vec2(0.57, 0.37), c + vec2(0.57, 0.37)));
            } else if (r3 < 0.75) { // kitchen: dark cabinets with a glowing splashback
              col = mix(col, r4 < 0.5 ? vec3(0.09) : vec3(0.75), max(rbox(b, vec2(0.0, 0.0), vec2(W, 0.92)), rbox(b, vec2(0.0, 1.5), vec2(W, 2.25))));
              col += vec3(1.1, 0.8, 0.5) * rbox(b, vec2(0.0, 0.94), vec2(W, 1.48)) * 0.7;
            } else { // book shelves
              vec2 c = vec2(b.x, b.y / 0.36);
              float bk = rbox(b, vec2(W * 0.15, 0.1), vec2(W * 0.8, 2.2));
              vec3 bc = 0.12 + 0.5 * vec3(rh(floor(c.x * 14.0) + floor(c.y) * 7.0), rh(floor(c.x * 14.0) * 3.0 + floor(c.y)), rh(floor(c.x * 14.0) * 5.0 + 2.0));
              col = mix(col, fract(c.y) > 0.86 || fract(c.y) < 0.12 ? vec3(0.16, 0.10, 0.06) : bc, bk);
            }
          } else col = wall * 0.86;
          // a shop: shelves of goods all round
          if (uShop > 0.5 && t != tt.y) col = goodsAt(vec2(t == tt.z ? q.x : q.z + 31.0, q.y), s, col);
          // light pooling round the ceiling fittings, corners darker
          float fall = 1.0 / (0.55 + 0.16 * dot(q - vec3(W * 0.5, H - 0.2, D * 0.5), q - vec3(W * 0.5, H - 0.2, D * 0.5)));
          float ao = smoothstep(0.0, 0.5, min(q.x, W - q.x)) * 0.25 + 0.75;
          vec3 warm = r5 < 0.72 ? vec3(1.0, 0.70, 0.40) : r5 < 0.9 ? vec3(1.0, 0.86, 0.68) : vec3(0.75, 0.86, 1.0);
          vec3 L = col * fall * ao * warm;
          // furniture on a plane part-way back
          float zf = D * 0.55; vec3 f = p + d * (zf / d.z);
          if (uShop > 0.5) { // islands of shelving, with a way between them
            for (int i = 0; i < 2; i++) {
              float z = i == 0 ? D * 0.62 : D * 0.32; vec3 g = p + d * (z / d.z);
              if (z / d.z < t && g.y < 1.32 && abs(fract(g.x / W + (i == 0 ? 0.5 : 0.25 + 0.5 * r4)) - 0.5) < 0.30) L = goodsAt(g.xy + float(i) * 9.0 * vec2(1.0, 0.0), s + 5.0, vec3(0.5)) * warm * (0.75 + 0.35 * g.y);
            }
          } else if (zf / d.z < t) {
            vec2 b = f.xy; float cx = W * (0.25 + 0.5 * r4);
            float so = max(rbox(b, vec2(cx - 0.95, 0.12), vec2(cx + 0.95, 0.5)), rbox(b, vec2(cx - 0.95, 0.3), vec2(cx + 0.95, 0.82)));
            vec3 sc = r6 < 0.4 ? vec3(0.30, 0.29, 0.27) : r6 < 0.7 ? vec3(0.13, 0.17, 0.22) : vec3(0.36, 0.17, 0.11);
            L = mix(L, sc * warm * 0.9, so);
            float lx = cx + (r2 < 0.5 ? 1.25 : -1.25);                         // standard lamp
            L = mix(L, vec3(0.02), rbox(b, vec2(lx - 0.02, 0.0), vec2(lx + 0.02, 1.4)));
            L = mix(L, vec3(2.6, 1.7, 0.85), rbox(b, vec2(lx - 0.2, 1.35), vec2(lx + 0.2, 1.68)));
          }
          float zt = D * 0.3; f = p + d * (zt / d.z);
          if (r6 > 0.80 && zt / d.z < t) { // a Christmas tree in the window
            vec2 b = f.xy - vec2(W * (0.2 + 0.6 * r3), 0.0);
            float k = 1.0 - (b.y - 0.25) / 1.75;
            float tr = step(abs(b.x), 0.58 * k * (0.78 + 0.22 * fract(k * 4.0))) * step(0.25, b.y) * step(b.y, 2.0);
            vec2 g = floor(b * 9.0); float h = rh(g.x * 3.1 + g.y * 7.7 + s);
            vec3 bulb = h < 0.25 ? vec3(1.0, 0.15, 0.12) : h < 0.5 ? vec3(1.0, 0.7, 0.2) : h < 0.75 ? vec3(0.2, 0.9, 0.35) : vec3(0.25, 0.5, 1.0);
            float dotb = smoothstep(0.26, 0.08, length(fract(b * 9.0) - 0.5)) * step(0.45, rh(h * 57.0));
            L = mix(L, vec3(0.015, 0.06, 0.025) + bulb * dotb * 3.2, tr);
            L += vec3(2.4, 1.7, 0.5) * smoothstep(0.13, 0.05, length(b - vec2(0.0, 2.04)));
          }
          L *= 0.3 + 0.9 * lit;
          if (uShop < 0.5) {
            // curtains / roller blinds just inside the glass
            f = p + d * (0.14 / d.z);
            if (r3 > 0.35) {
              float cw = W * 0.5 * (r1 < 0.12 ? 1.0 : 0.10 + 0.22 * r4);
              float cu = step(f.x, cw) + step(W - cw, f.x);
              float fold = 0.72 + 0.28 * sin(f.x * 46.0 + sin(f.x * 13.0) * 2.0);
              L = mix(L, vec3(0.62, 0.50, 0.38) * warm * fold * (0.12 + 0.55 * lit), min(1.0, cu));
            } else L = mix(L, vec3(0.7, 0.6, 0.48) * warm * (0.1 + 0.6 * lit), step(H - 1.5 * r4, f.y));
          }
          // rooms with the lights off: only a breath of city glow
          return lit < 0.02 ? L * vec3(0.022, 0.028, 0.045) * (0.6 + r4) : L;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        {
          float mx = abs(fract(vRm.x / uMull + 0.5) - 0.5) * uMull, fw = fwidth(vRm.x) + 1e-4;
          float e = 0.032 + fw * 0.5;
          float ey = min(vRm.y, vWin.y - vRm.y), fy = fwidth(vRm.y) + 1e-4;
          rFrame = max(1.0 - smoothstep(e - fw, e + fw, mx), 1.0 - smoothstep(0.05 - fy, 0.05 + fy, ey));
          rFrame *= min(1.0, 0.07 / fw + 0.35);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.11, 0.12), rFrame);
        }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.45, rFrame);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec3 V = normalize(vRw - cameraPosition), N = normalize(vRn);
          float fr = pow(1.0 - clamp(-dot(V, N), 0.0, 1.0), 4.0);
          totalEmissiveRadiance += roomLight(vRm, V, N, vWin) * vec3(0.86, 0.95, 0.92) * (1.0 - 0.85 * fr) * (1.0 - rFrame) * ${(o.gain ?? 0.62).toFixed(3)};
        }`);
  };
  m.customProgramCacheKey = () => 'room' + JSON.stringify(o);
  return m;
});
