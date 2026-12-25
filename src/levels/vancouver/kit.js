// Interior building kit for Mew Mew Tower: walls, glazing, slatted ceilings and the furniture seen
// in photographs of Vancouver House. Everything is placed in plan coordinates (u, v) on one floor.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { M } from '../common.js';
import { hash, frameMetal, railMetal, clearGlass, walnut, concrete } from './geo.js';

// a sword fern: a rosette of arching, tapering fronds cut into leaflets
let fernGeos = null;
function fern(i) {
  if (!fernGeos) fernGeos = [0, 1, 2].map((v) => {
    // each frond arches out and droops at the tip, carrying some thirty pairs of narrow leaflets that hang a little from the rib
    const pos = [], nrm = [], n = 17 + v * 3, N = new THREE.Vector3(), A = new THREE.Vector3(), Q = new THREE.Vector3();
    const tri = (a, b, c) => { pos.push(...a, ...b, ...c); N.crossVectors(A.fromArray(b).sub(Q.fromArray(a)), Q.fromArray(c).sub(new THREE.Vector3(...a))).normalize(); if (N.y < 0) N.negate(); N.y += 0.5; N.normalize(); for (let k = 0; k < 3; k++) nrm.push(N.x, N.y, N.z); };
    for (let f = 0; f < n; f++) {
      const a = f / n * 6.283 + (hash(f, v) - 0.5) * 0.7, L = 0.62 + hash(f, v, 2) * 0.55, K = 30, lift = 0.5 + hash(f, v, 5) * 0.6, twist = (hash(f, v, 7) - 0.5) * 0.7, ca = Math.cos(a), sa = Math.sin(a);
      const P = (t, w, d = 0) => { const r = Math.sin(t * 1.62) * L * 0.86, h = (Math.sin(t * 2.45) * 0.72 * lift + t * 0.12) * L - d, b = a + twist * t * t; return [Math.cos(b) * r - Math.sin(b) * w, h, Math.sin(b) * r + Math.cos(b) * w]; };
      for (let k = 0; k < 9; k++) { const t = k / 9, u = (k + 1) / 9, r = 0.006 * (1 - t) + 0.0012; tri(P(t, -r), P(t, r), P(u, r)); tri(P(t, -r), P(u, r), P(u, -r)); } // the rib
      for (let k = 0; k < K; k++) {
        const t = 0.13 + k / K * 0.87, len = 0.17 * L * Math.pow(Math.sin(Math.PI * Math.pow(1 - k / K * 0.97, 0.72)), 0.75) + 0.006, w = 0.42 / K, sag = len * 0.28;
        for (const s of [-1, 1]) { // a leaflet: broadest near the rib, bowed towards the tip of the frond
          const m0 = P(t - w * 0.25, s * len * 0.42, sag * 0.2), m1 = P(t + w * 1.25, s * len * 0.42, sag * 0.2), e = P(Math.min(1, t + w * 1.9), s * len, sag);
          tri(P(t, 0), m0, m1); tri(m0, e, m1);
        }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); return g;
  });
  return fernGeos[i % 3];
}
// the same fern, its fronds bending back where they would grow through a wall or a pane: `room` is the free space
// [-x, +x, -z, +z] around it (m), for a fern turned by `ry` and scaled by `sc`
function fernIn(i, ry, sc, room) {
  const g = fern(i).clone(), p = g.attributes.position, c = Math.cos(ry), s = Math.sin(ry);
  const bend = (d, lim) => { const soft = lim * 0.6; return d <= soft ? d : soft + (lim - soft) * Math.tanh((d - soft) / (lim - soft)); };
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k) * sc[0], z = p.getZ(k) * sc[2], X = x * c + z * s, Z = z * c - x * s;
    const A = X < 0 ? -bend(-X, room[0]) : bend(X, room[1]), B = Z < 0 ? -bend(-Z, room[2]) : bend(Z, room[3]);
    if (A !== X || B !== Z) p.setXYZ(k, (A * c - B * s) / sc[0], p.getY(k) + (Math.hypot(X, Z) - Math.hypot(A, B)) * 0.35 / sc[1], (B * c + A * s) / sc[2]);
  }
  return g;
}
const fernM = (k) => mat(['#4d7a38', '#3d6a34', '#6a8a3c', '#2f5a34'][k % 4], { side: THREE.DoubleSide, roughness: 0.65 });

const blackM = () => mat('#141516', { roughness: 0.42, metalness: 0.35 });
const stoneTop = () => surface('marble', { color: '#2c2b2b', scale: 1.1, physical: { clearcoat: 0.6, clearcoatRoughness: 0.18 } });
const linen = (c = '#8d867c') => M.fabric(c);

export class Kit {
  constructor(B, G, TX, TZ, y) { Object.assign(this, { B, G, TX, TZ, y }); }
  X(u) { return this.TX + u; }
  Z(v) { return this.TZ - v; }
  // box with metre uvs; collides unless told otherwise. h0 / h1 are heights above this floor
  box(m, u0, v0, h0, u1, v1, h1, { solid = true, occ = false, surf, ...o } = {}) {
    this.G.box(m, u0, v0, this.y + h0, u1, v1, this.y + h1, o);
    if (solid) this.block(u0, v0, h0, u1, v1, h1, occ, surf);
  }
  block(u0, v0, h0, u1, v1, h1, occ = false, surf) { this.B.block(this.X(u0), this.y + h0, this.Z(v1), this.X(u1), this.y + h1, this.Z(v0), occ, surf); }
  mesh(geo, m, u, v, h, { ry = 0, rx = 0, rz = 0, s, shadow = true } = {}) {
    const me = new THREE.Mesh(geo, m);
    me.position.set(this.X(u), this.y + h, this.Z(v)); me.rotation.set(rx, ry, rz); if (s) me.scale.set(...s);
    me.castShadow = shadow; me.receiveShadow = true; this.B.scene.add(me); return me;
  }
  soft(m, u0, v0, h0, u1, v1, h1, r = 0.08, solid = true) { // upholstered block
    this.mesh(new RoundedBoxGeometry(u1 - u0, h1 - h0, v1 - v0, 3, r), m, (u0 + u1) / 2, (v0 + v1) / 2, (h0 + h1) / 2);
    if (solid) this.block(u0, v0, h0, u1, v1, h1, false, 'carpet');
  }
  light(u, v, h, color = '#ffd9ae', i = 5, d = 9) { const l = new THREE.PointLight(color, i, d, 1.5); l.position.set(this.X(u), this.y + h, this.Z(v)); this.B.scene.add(l); }
  floor(m, u0, v0, u1, v1, surf, h = 0.012) {
    this.G.box(m, u0, v0, this.y, u1, v1, this.y + h, { skip: 'nsewb' });
    this.B.zone(this.X(u0), this.Z(v1), this.X(u1), this.Z(v0), surf, this.y - 0.5, this.y + 1.5);
  }
  // partition along u (at v) or along v (at u), with doorways [[a, b], ...] in black frames
  wallU(m, v, u0, u1, H, gaps = [], t = 0.16) { this.part(true, m, v, u0, u1, H, gaps, t); }
  wallV(m, u, v0, v1, H, gaps = [], t = 0.16) { this.part(false, m, u, v0, v1, H, gaps, t); }
  part(alongU, m, c, a, b, H, gaps, t) {
    const put = (mm, p, q, h0, h1, tt = t, o = {}) => (alongU ? this.box(mm, p, c - tt / 2, h0, q, c + tt / 2, h1, { occ: true, ...o }) : this.box(mm, c - tt / 2, p, h0, c + tt / 2, q, h1, { occ: true, ...o }));
    let s = a; const DH = 2.3, fr = frameMetal(), sk = mat('#2a2b2d', { roughness: 0.5 });
    const seg = (p, q) => { if (q - p > 0.02) { put(m, p, q, 0, H); put(sk, p, q, 0, 0.09, t + 0.03, { solid: false }); } };
    for (const [p, q] of [...gaps].sort((x, y) => x[0] - y[0])) {
      seg(s, p); s = q;
      put(m, p, q, DH, H);
      put(fr, p, p + 0.06, 0, DH, t + 0.08, { solid: false }); put(fr, q - 0.06, q, 0, DH, t + 0.08, { solid: false }); put(fr, p, q, DH - 0.06, DH, t + 0.08, { solid: false });
    }
    seg(s, b);
  }
  // floor-to-ceiling glass with slim dark mullions; doors are open gaps with a glass leaf slid aside
  glazing(u0, v0, u1, v1, H, doors = []) {
    const alongU = Math.abs(u1 - u0) > Math.abs(v1 - v0), a = alongU ? Math.min(u0, u1) : Math.min(v0, v1), b = alongU ? Math.max(u0, u1) : Math.max(v0, v1), c = alongU ? v0 : u0;
    if (b - a < 0.05) return;
    const fr = frameMetal(), gl = clearGlass(), DH = 2.3;
    const put = (m, p, q, h0, h1, t, o) => (alongU ? this.box(m, p, c - t / 2, h0, q, c + t / 2, h1, o) : this.box(m, c - t / 2, p, h0, c + t / 2, q, h1, o));
    const pane = (p, q, h0, h1, off = 0) => {
      if (alongU) this.G.wall(gl, p, c + off, q, c + off, this.y + h0, this.y + h1); else this.G.wall(gl, c + off, p, c + off, q, this.y + h0, this.y + h1);
    };
    const no = { solid: false };
    const seg = (p, q) => {
      if (q - p < 0.04) return;
      pane(p, q, 0, H);
      put(fr, p, q, 0, 0.07, 0.1, no); put(fr, p, q, H - 0.07, H, 0.1, no);
      const n = Math.max(1, Math.round((q - p) / 1.6));
      for (let k = 0; k <= n; k++) { const s = p + (q - p) * k / n; put(fr, s - 0.03, s + 0.03, 0, H, 0.12, no); }
      if (H > 3.5) put(fr, p, q, DH + 0.3, DH + 0.36, 0.1, no);
      if (alongU) this.block(p, c - 0.08, 0, q, c + 0.08, H, true); else this.block(c - 0.08, p, 0, c + 0.08, q, H, true);
    };
    let s = a;
    for (const [p, q] of [...doors].sort((x, y) => x[0] - y[0])) {
      if (q <= a || p >= b) continue;
      seg(s, p); s = q;
      put(fr, p, q, DH, DH + 0.08, 0.12, { occ: true }); if (H > DH + 0.1) pane(p, q, DH + 0.08, H);
      pane(q, Math.min(b, q + q - p), 0.05, DH, 0.09); // the slid-back leaf
    }
    seg(s, b);
  }
  // timber battens under a black ceiling; dir 'u' or 'v' is the way they run
  slats(u0, v0, u1, v1, H, dir = 'v', m = walnut()) {
    this.G.box(mat('#0b0a09', { roughness: 0.9 }), u0, v0, this.y + H - 0.012, u1, v1, this.y + H, { skip: 'nsewt' });
    const L = dir === 'v' ? u1 - u0 : v1 - v0, n = Math.floor(L / 0.13);
    for (let k = 0; k < n; k++) {
      const a = (dir === 'v' ? u0 : v0) + (k + 0.25) * L / n, b = a + 0.055;
      if (dir === 'v') this.G.box(m, a, v0, this.y + H - 0.085, b, v1, this.y + H - 0.012, { skip: 'nst' }); else this.G.box(m, u0, a, this.y + H - 0.085, u1, b, this.y + H - 0.012, { skip: 'ewt' });
    }
  }
  // the same battens standing up against a wall; at u (facing `s` = +1 east / -1 west)
  slatWallV(u, v0, v1, H, s = 1, m = walnut()) {
    const n = Math.floor((v1 - v0) / 0.12);
    this.G.box(mat('#0b0a09', { roughness: 0.9 }), Math.min(u, u + s * 0.01), v0, this.y, Math.max(u, u + s * 0.01), v1, this.y + H);
    for (let k = 0; k < n; k++) { const a = v0 + (k + 0.2) * (v1 - v0) / n; this.G.box(m, Math.min(u, u + s * 0.06), a, this.y, Math.max(u, u + s * 0.06), a + 0.06, this.y + H, { skip: 'tb' }); }
  }
  slatWallU(v, u0, u1, H, s = 1, m = walnut()) {
    const n = Math.floor((u1 - u0) / 0.12);
    this.G.box(mat('#0b0a09', { roughness: 0.9 }), u0, Math.min(v, v + s * 0.01), this.y, u1, Math.max(v, v + s * 0.01), this.y + H);
    for (let k = 0; k < n; k++) { const a = u0 + (k + 0.2) * (u1 - u0) / n; this.G.box(m, a, Math.min(v, v + s * 0.06), this.y, a + 0.06, Math.max(v, v + s * 0.06), this.y + H, { skip: 'tb' }); }
  }
  downlights(u0, v0, u1, v1, H, nu, nv, i = 4.5, d = 9, color = '#ffd2a0') {
    for (let a = 0; a < nu; a++) for (let b = 0; b < nv; b++) {
      const u = u0 + (a + 0.5) * (u1 - u0) / nu, v = v0 + (b + 0.5) * (v1 - v0) / nv;
      this.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.1, 12), blackM(), u, v, H - 0.1, { shadow: false });
      this.mesh(new THREE.CircleGeometry(0.038, 12), glow('#ffe2ba', 8), u, v, H - 0.152, { rx: Math.PI / 2, shadow: false });
    }
    this.light((u0 + u1) / 2, (v0 + v1) / 2, H - 0.35, color, i, d);
  }
  ledStrip(u0, v0, u1, v1, h, color = '#ffd9b0', i = 3) { this.G.box(glow(color, i), u0, v0, this.y + h, u1, v1, this.y + h + 0.025); }

  // ------------------------------------------------------------------ furniture
  // low modular sofa: a grid of deep cushions with a few back rests. cells: strings, 'o' seat, 'b' seat + back
  modular(u, v, cells, color = '#8d867c', S = 1.02) {
    const m = linen(color);
    cells.forEach((row, j) => [...row].forEach((c, i) => {
      if (c === '.') return;
      const a = u + i * S, b = v + j * S;
      this.soft(m, a + 0.012, b + 0.012, 0.07, a + S - 0.012, b + S - 0.012, 0.42, 0.09);
      if (c === 'b') this.soft(m, a + 0.03, b + S - 0.36, 0.4, a + S - 0.03, b + S - 0.02, 0.74, 0.12, false);
      if (c === 'f') this.soft(m, a + 0.03, b + 0.02, 0.4, a + S - 0.03, b + 0.36, 0.74, 0.12, false);
      if (c === 'l') this.soft(m, a + 0.02, b + 0.03, 0.4, a + 0.36, b + S - 0.03, 0.74, 0.12, false);
      if (c === 'r') this.soft(m, a + S - 0.36, b + 0.03, 0.4, a + S - 0.02, b + S - 0.03, 0.74, 0.12, false);
      if (hash(i, j, u) < 0.35) this.mesh(new RoundedBoxGeometry(0.46, 0.14, 0.44, 3, 0.07), linen('#b7a58c'), a + 0.5, b + 0.55, 0.5, { ry: hash(i, j) * 2 });
    }));
  }
  rug(u0, v0, u1, v1, color = '#5d5850') { this.G.box(linen(color), u0, v0, this.y + 0.012, u1, v1, this.y + 0.055); // well clear of the thickest floor
    this.B.zone(this.X(u0), this.Z(v1), this.X(u1), this.Z(v0), 'carpet', this.y - 0.5, this.y + 1.5); }
  coffee(u, v, w = 1.3, d = 0.8) { this.soft(stoneTop(), u - w / 2, v - d / 2, 0.2, u + w / 2, v + d / 2, 0.32, 0.03); this.box(blackM(), u - w * 0.35, v - d * 0.3, 0, u + w * 0.35, v + d * 0.3, 0.2, { solid: false }); this.mesh(new THREE.CylinderGeometry(0.09, 0.06, 0.2, 16), mat('#d8d2c8', { roughness: 0.6 }), u + 0.2, v, 0.42); }
  chair(u, v, ry = 0) {
    const g = new THREE.Group(), w = mat('#161413', { roughness: 0.5 });
    const add = (geo, x, y, z, rx = 0, rz = 0) => { const m = new THREE.Mesh(geo, w); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; g.add(m); };
    add(new RoundedBoxGeometry(0.46, 0.05, 0.44, 2, 0.02), 0, 0.45, 0);
    const back = new THREE.TorusGeometry(0.25, 0.035, 8, 20, Math.PI); add(back, 0, 0.74, 0.02, Math.PI / 2);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(new THREE.CylinderGeometry(0.018, 0.013, z > 0 ? 0.74 : 0.45, 8), x * 0.2, z > 0 ? 0.37 : 0.225, z * 0.18, 0, x * 0.05);
    g.position.set(this.X(u), this.y, this.Z(v)); g.rotation.y = ry; this.B.scene.add(g);
    this.block(u - 0.2, v - 0.2, 0, u + 0.2, v + 0.2, 0.5, false, 'wood');
  }
  stool(u, v) {
    const w = mat('#121212', { roughness: 0.5 });
    this.mesh(new RoundedBoxGeometry(0.4, 0.06, 0.36, 2, 0.025), w, u, v, 0.68);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) this.mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 6), w, u + x * 0.15, v + z * 0.14, 0.34, { rz: x * 0.07, rx: z * 0.07 });
    this.block(u - 0.17, v - 0.16, 0, u + 0.17, v + 0.16, 0.7, false, 'wood');
  }
  dining(u, v, L = 2.8, alongU = true, seats = 4) {
    const top = new THREE.CylinderGeometry(0.5, 0.5, 0.05, 48);
    this.mesh(top, stoneTop(), u, v, 0.74, { s: alongU ? [L, 1, 1.15] : [1.15, 1, L] });
    this.mesh(new THREE.CylinderGeometry(0.16, 0.38, 0.72, 24), blackM(), u, v, 0.36);
    const h = L * 0.42; if (alongU) this.block(u - h, v - 0.42, 0, u + h, v + 0.42, 0.76, false, 'stone'); else this.block(u - 0.42, v - h, 0, u + 0.42, v + h, 0.76, false, 'stone');
    for (let k = 0; k < seats; k++) { const t = (k - (seats - 1) / 2) * (L * 0.78 / seats); for (const s of [-1, 1]) { if (alongU) this.chair(u + t, v + s * 0.82, s > 0 ? Math.PI : 0); else this.chair(u + s * 0.82, v + t, s > 0 ? Math.PI / 2 : -Math.PI / 2); } }
  }
  // branching glass-bubble pendant
  bubbleLamp(u, v, H, n = 5) {
    const br = mat('#2b2620', { metalness: 0.8, roughness: 0.35 });
    this.mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.75, 6), br, u, v, H - 0.38, { shadow: false });
    for (let k = 0; k < n; k++) {
      const a = k * 2.4, r = 0.2 + 0.12 * (k % 3), h = H - 0.72 - 0.09 * (k % 3);
      this.mesh(new THREE.CylinderGeometry(0.007, 0.007, r * 2, 6), br, u + Math.cos(a) * r / 2, v + Math.sin(a) * r / 2, h, { rz: Math.PI / 2, ry: a, shadow: false });
      this.mesh(new THREE.SphereGeometry(0.075, 16, 12), glow('#ffe0b0', 2.6), u + Math.cos(a) * r * 1.4, v + Math.sin(a) * r * 1.4, h, { shadow: false });
    }
    this.light(u, v, H - 0.8, '#ffd6a2', 4, 7);
  }
  // cluster of blown-glass globes on looping wires
  bocci(u, v, H, n = 14, spread = 1, drop = 1.4) {
    const wire = mat('#4a3626', { metalness: 0.7, roughness: 0.4 });
    for (let k = 0; k < n; k++) {
      const uu = u + (hash(k, 1, u) - 0.5) * spread * 2, vv = v + (hash(k, 2, u) - 0.5) * spread, h = H - 0.25 - hash(k, 3, u) * drop, r = 0.05 + hash(k, 4) * 0.05;
      this.mesh(new THREE.CylinderGeometry(0.004, 0.004, H - h, 4), wire, uu, vv, (H + h) / 2, { shadow: false });
      this.mesh(new THREE.SphereGeometry(r, 14, 10), glow(hash(k, 5) < 0.5 ? '#ffdca8' : '#ffc98a', 2.4 + hash(k, 6) * 2), uu, vv, h, { shadow: false });
    }
    this.light(u, v, H - 0.8, '#ffcf96', 5, 7);
  }
  // kitchen island with leathered black stone and an open steel canopy over it
  island(u0, v0, u1, v1, H, { stools = 4, side = -1, white = false } = {}) {
    const body = white ? mat('#e9e7e2', { roughness: 0.4 }) : blackM(), top = white ? surface('marble', { color: '#f2efe9', scale: 1.4, physical: { clearcoat: 0.6, clearcoatRoughness: 0.12 } }) : stoneTop();
    this.box(body, u0 + 0.05, v0 + (side < 0 ? 0.3 : 0.05), 0, u1 - 0.05, v1 - (side > 0 ? 0.3 : 0.05), 0.86, { surf: 'stone' });
    this.box(body, u0, v0, 0, u0 + 0.06, v1, 0.86); this.box(body, u1 - 0.06, v0, 0, u1, v1, 0.86);
    this.box(top, u0, v0, 0.86, u1, v1, 0.93, { surf: 'stone' });
    for (let k = 0; k < stools; k++) this.stool(u0 + (k + 0.5) * (u1 - u0) / stools, side < 0 ? v0 - 0.18 : v1 + 0.18);
    if (!white) {
      const f = frameMetal(), a = u0 + 0.5, b = u1 - 0.5, c = (v0 + v1) / 2 - 0.32, d = (v0 + v1) / 2 + 0.32, h0 = 1.72, h1 = H - 0.1;
      for (const h of [h0, (h0 + h1) / 2, h1 - 0.04]) this.box(f, a, c, h, b, d, h + 0.04, { solid: false });
      for (let k = 0; k <= 4; k++) for (const vv of [c, d - 0.03]) { const uu = a + k * (b - a - 0.03) / 4; this.box(f, uu, vv, h0, uu + 0.03, vv + 0.03, h1, { solid: false }); }
      this.ledStrip(a + 0.1, (c + d) / 2 - 0.02, b - 0.1, (c + d) / 2 + 0.02, h0 - 0.03, '#ffdcae', 5);
      for (let k = 0; k < 9; k++) this.mesh(new THREE.CylinderGeometry(0.035, 0.03, 0.16, 12), mat(['#b9b2a4', '#5a4a3a', '#d8d4cc'][k % 3], { roughness: 0.3 }), a + 0.3 + k * (b - a - 0.6) / 8, (c + d) / 2, h0 + 0.12, { shadow: false });
    }
    // tap, bowl of clementines
    const st = railMetal(), tu = u0 + (u1 - u0) * 0.68, tv = (v0 + v1) / 2;
    this.mesh(new THREE.TorusGeometry(0.1, 0.012, 8, 16, Math.PI), st, tu, tv, 1.2); this.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 8), st, tu + 0.1, tv, 1.07);
    this.mesh(new THREE.SphereGeometry(0.17, 20, 8, 0, 6.29, Math.PI / 2, Math.PI / 2), mat('#3a332c', { side: THREE.DoubleSide, roughness: 0.6 }), u0 + 0.8, tv, 1.1);
    for (let k = 0; k < 6; k++) this.mesh(new THREE.SphereGeometry(0.045, 12, 8), mat('#e07a1c', { roughness: 0.6 }), u0 + 0.8 + Math.cos(k) * 0.08, tv + Math.sin(k) * 0.08, 1.08);
  }
  // tall joinery along a wall at v (fronts face -v if s=-1) with ovens and a glowing splashback
  cabinetsU(v, u0, u1, H, s = -1, { white = false, splash = null } = {}) {
    const w = white ? mat('#efede8', { roughness: 0.38 }) : walnut(), d = 0.62, L = u1 - u0, f = v + s * d;
    const strip = (m, p, q, h0, h1, dd, o = {}) => this.box(m, p, Math.min(v, v + s * dd), h0, q, Math.max(v, v + s * dd), h1, o);
    const mid0 = u0 + L * 0.28, mid1 = u1 - L * 0.2;
    strip(w, u0, mid0, 0, H, d, { surf: 'wood', occ: true }); strip(w, mid1, u1, 0, H, d, { surf: 'wood', occ: true });
    strip(white ? w : blackM(), mid0, mid1, 0, 0.88, d, { surf: 'wood' }); strip(white ? surface('marble', { color: '#f2efe9', scale: 1.4 }) : stoneTop(), mid0, mid1, 0.88, 0.93, d + 0.01, { solid: false });
    strip(splash || stoneTop(), mid0, mid1, 0.93, 1.5, 0.03, { solid: false });
    strip(white ? w : blackM(), mid0, mid1, 1.5, H, 0.36, { occ: true });
    this.ledStrip(mid0 + 0.05, v + s * 0.2 - 0.015, mid1 - 0.05, v + s * 0.2 + 0.015, 1.475, '#ffd6a0', 6);
    this.light((mid0 + mid1) / 2, v + s * 0.75, 1.35, '#ffcf98', 2, 4);
    // shadow gaps, long pulls, two wall ovens
    const gap = mat('#0c0a09'), n0 = Math.round((mid0 - u0) / 0.6), pull = blackM();
    for (let k = 1; k < n0; k++) { const p = u0 + k * (mid0 - u0) / n0; this.G.box(gap, p - 0.003, Math.min(f, f + s * 0.002), this.y + 0.08, p + 0.003, Math.max(f, f + s * 0.002), this.y + H); if (k % 2) for (const o of [-0.06, 0.05]) this.G.box(pull, p + o, Math.min(f, f + s * 0.03), this.y + 0.9, p + o + 0.012, Math.max(f, f + s * 0.03), this.y + 1.45); }
    const ov = (mid1 + u1) / 2;
    for (const h of [0.78, 1.36]) {
      this.G.box(mat('#08090a', { roughness: 0.08, metalness: 0.4 }), ov - 0.3, Math.min(f, f + s * 0.012), this.y + h, ov + 0.3, Math.max(f, f + s * 0.012), this.y + h + 0.52);
      this.G.box(railMetal(), ov - 0.26, Math.min(f, f + s * 0.05), this.y + h + 0.42, ov + 0.26, Math.max(f, f + s * 0.05), this.y + h + 0.435);
      this.G.box(glow('#ffb060', 2.4), ov - 0.06, Math.min(f, f + s * 0.014), this.y + h + 0.465, ov + 0.06, Math.max(f, f + s * 0.014), this.y + h + 0.49);
    }
  }
  // platform bed. head: direction of the headboard, 'n' 's' 'e' 'w' (n = towards v 0)
  bed(u, v, head = 's', color = '#8b8276') {
    const L = 2.15, W = 1.9, al = head === 'n' || head === 's', s = head === 's' || head === 'e' ? 1 : -1;
    const R = (a0, w0, a1, w1) => { const p = s > 0 ? [a0, a1] : [L - a1, L - a0]; return al ? [u - W / 2 + w0, v - L / 2 + p[0], u - W / 2 + w1, v - L / 2 + p[1]] : [u - L / 2 + p[0], v - W / 2 + w0, u - L / 2 + p[1], v - W / 2 + w1]; };
    const q = (m, a0, w0, h0, a1, w1, h1, r, solid) => { const [a, b, c, d] = R(a0, w0, a1, w1); this.soft(m, a, b, h0, c, d, h1, r, solid); };
    q(walnut(), 0, -0.12, 0.1, L, W + 0.12, 0.26, 0.02, true);
    q(linen('#e9e5dd'), 0.03, 0.03, 0.26, L - 0.05, W - 0.03, 0.5, 0.09, true);
    q(linen(color), -0.02, -0.03, 0.34, L * 0.62, W + 0.03, 0.55, 0.08, false);
    for (const w of [0.12, 1.0]) { q(linen('#f1eee8'), L - 0.52, w, 0.5, L - 0.1, w + 0.78, 0.66, 0.08, false); q(linen('#a39a8c'), L - 0.72, w + 0.12, 0.52, L - 0.42, w + 0.62, 0.7, 0.08, false); }
    q(walnut(), L, -0.7, 0, L + 0.08, W + 0.7, 1.15, 0.01, true);
    for (const w of [-0.62, W + 0.16]) { q(blackM(), L - 0.4, w, 0.18, L, w + 0.46, 0.44, 0.02, true); const [a, b, c, d] = R(L - 0.25, w + 0.18, L - 0.15, w + 0.28); this.mesh(new THREE.SphereGeometry(0.09, 16, 12), glow('#ffd9a4', 2.6), (a + c) / 2, (b + d) / 2, 0.56, { shadow: false }); }
    this.light(u, v, 1.5, '#ffc88e', 2.6, 5);
  }
  // freestanding oval tub with a floor-mounted tap
  tub(u, v, ry = 0) {
    const pts = [[0, 0.05], [0.42, 0.05], [0.5, 0.1], [0.62, 0.36], [0.7, 0.62], [0.67, 0.63], [0.58, 0.36], [0.45, 0.16], [0, 0.13]].map(([x, y]) => new THREE.Vector2(x, y));
    this.mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshPhysicalMaterial({ color: '#f4f2ee', roughness: 0.3, clearcoat: 0.6 }), u, v, 0, { ry, s: [1.3, 1, 0.68] });
    this.B.cyl(this.X(u), this.Z(v), 0.62, this.y, this.y + 0.62, false, 'stone');
    const st = blackM(); this.mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), st, u - 0.1, v + 0.68, 0.5); this.mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.3, 8), st, u - 0.1, v + 0.55, 0.99, { rx: Math.PI / 2 });
  }
  // vanity: floating white stone slab, basins and a lit mirror on a wall at v (facing s)
  vanityU(v, u0, u1, s = -1) {
    const mb = surface('marble', { color: '#f4f2ee', scale: 1.5, physical: { clearcoat: 0.7, clearcoatRoughness: 0.1 } });
    this.box(mb, u0, Math.min(v, v + s * 0.55), 0.45, u1, Math.max(v, v + s * 0.55), 0.86, { surf: 'stone' });
    this.G.box(new THREE.MeshStandardMaterial({ color: '#c6d2d6', metalness: 1, roughness: 0.04, userData: { indoors: true } }), u0, Math.min(v, v + s * 0.02), this.y + 1.05, u1, Math.max(v, v + s * 0.02), this.y + 2.15);
    this.ledStrip(u0, v + s * 0.05 - 0.01, u1, v + s * 0.05 + 0.01, 2.17, '#fff0da', 4);
    for (const t of [0.28, 0.72]) this.mesh(new THREE.CylinderGeometry(0.2, 0.15, 0.1, 28), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.25 }), u0 + (u1 - u0) * t, v + s * 0.28, 0.91);
  }
  // framed picture on a wall: at v facing s, or (alongV) at u facing s. A bold abstract, painted here
  art(c, a, w, h, h0, s, alongV, seed = 1) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w); const g = cv.getContext('2d');
    const pal = [['#1fa39a', '#e2583a', '#15181c', '#f0b89a', '#8c2f2a'], ['#23395b', '#d9a441', '#efe9dc', '#8a3324', '#15181c'], ['#d8d2c4', '#2d2d2d', '#a34a28', '#6b7b78', '#e9e4da']][seed % 3];
    g.fillStyle = pal[0]; g.fillRect(0, 0, cv.width, cv.height);
    for (let k = 0; k < 16; k++) { g.fillStyle = pal[1 + (k % 4)]; g.beginPath(); const y = hash(k, seed) * cv.height; g.moveTo(-20, y); g.bezierCurveTo(160, y - 90 + hash(k, 2, seed) * 180, 340, y + 90 - hash(k, 3, seed) * 180, 540, hash(k, 4, seed) * cv.height); g.lineTo(540, hash(k, 4, seed) * cv.height + 14 + hash(k, 5) * 44); g.bezierCurveTo(340, y + 130 - hash(k, 3, seed) * 180, 160, y - 40 + hash(k, 2, seed) * 180, -20, y + 10 + hash(k, 6) * 40); g.fill(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 }), ry = alongV ? s * Math.PI / 2 : s > 0 ? Math.PI : 0;
    const off = 0.045 * s, u = alongV ? c + off : a, v = alongV ? a : c + off;
    this.mesh(new THREE.BoxGeometry(w + 0.06, h + 0.06, 0.05), blackM(), alongV ? c + off * 0.5 : a, alongV ? a : c + off * 0.5, h0 + h / 2, { ry });
    this.mesh(new THREE.PlaneGeometry(w, h), m, alongV ? c + s * 0.053 : u, alongV ? v : c + s * 0.053, h0 + h / 2, { ry, shadow: false });
  }
  // backlit lettering standing off a wall
  sign(text, c, a, w, h, h0, s, alongV, { fg = '#dfe3e6', back = '#bfe0ff', font = '600 150px "Helvetica Neue", Arial, sans-serif', bg = null } = {}) {
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * h / w); const g = cv.getContext('2d');
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, cv.width, cv.height); }
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (back) { g.shadowColor = back; g.shadowBlur = 34; }
    g.fillStyle = fg; g.fillText(text, 512, cv.height / 2, 980); if (back) g.fillText(text, 512, cv.height / 2, 980);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: !bg, depthWrite: false });
    this.mesh(new THREE.PlaneGeometry(w, h), m, alongV ? c + s * 0.03 : a, alongV ? a : c + s * 0.03, h0 + h / 2, { ry: alongV ? s * Math.PI / 2 : s > 0 ? Math.PI : 0, shadow: false });
  }
  // linear gas fire in a stone surround on a wall at v, facing s
  fire(v, u, s, w = 1.8) {
    this.box(concrete('#6f6d6a'), u - w / 2 - 0.5, Math.min(v, v + s * 0.34), 0, u + w / 2 + 0.5, Math.max(v, v + s * 0.34), 0.34, { surf: 'stone' });
    this.G.box(mat('#080808'), u - w / 2, Math.min(v, v + s * 0.05), this.y + 0.4, u + w / 2, Math.max(v, v + s * 0.05), this.y + 0.95);
    const grp = new THREE.Group(); const fl = [];
    for (let k = 0; k < 16; k++) { const m = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.3, 7), glow(k % 2 ? '#ff7a20' : '#ffb040', 4)); m.position.set(this.X(u - w / 2 + (k + 0.5) * w / 16), this.y + 0.52, this.Z(v + s * 0.12)); grp.add(m); fl.push(m); }
    grp.userData.update = (t) => fl.forEach((m, k) => { const f = 0.6 + 0.5 * Math.abs(Math.sin(t * (5 + k % 3) + k * 1.7)); m.scale.set(1, f, 1); m.position.y = this.y + 0.4 + 0.15 * f; });
    this.B.scene.add(grp); this.B.animated.push(grp);
    this.light(u, v + s * 0.6, 0.7, '#ff8a3a', 4, 6);
  }
  // the penthouse's signature: a full-size red cedar growing in a glazed court full of ferns
  cedarCourt(u0, v0, u1, v1, H) {
    const con = concrete('#77756f'), fr = frameMetal(), gl = clearGlass(), y = this.y;
    this.box(con, u0 - 0.35, v0 - 0.35, 0, u1 + 0.35, v1 + 0.35, 0.3, { surf: 'stone' });
    this.box(surface('bark', { color: '#4b3b2c', scale: 0.6 }), u0 + 0.05, v0 + 0.05, 0.3, u1 - 0.05, v1 - 0.05, 0.42, { solid: false });
    for (const [a, b] of [[u0, v0], [u1, v0], [u0, v1], [u1, v1]]) this.box(fr, a - 0.07, b - 0.07, 0.3, a + 0.07, b + 0.07, H, { solid: false });
    for (const h of [0.3, H - 0.1]) { this.box(fr, u0, v0 - 0.05, h, u1, v0 + 0.05, h + 0.09, { solid: false }); this.box(fr, u0, v1 - 0.05, h, u1, v1 + 0.05, h + 0.09, { solid: false }); this.box(fr, u0 - 0.05, v0, h, u0 + 0.05, v1, h + 0.09, { solid: false }); this.box(fr, u1 - 0.05, v0, h, u1 + 0.05, v1, h + 0.09, { solid: false }); }
    this.G.wall(gl, u0, v0, u1, v0, y + 0.3, y + H); this.G.wall(gl, u1, v1, u0, v1, y + 0.3, y + H); this.G.wall(gl, u1, v0, u1, v1, y + 0.3, y + H); this.G.wall(gl, u0, v1, u0, v0, y + 0.3, y + H);
    this.block(u0 - 0.08, v0 - 0.08, 0.3, u1 + 0.08, v1 + 0.08, H, false, 'stone');
    // fluted trunk
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2, tr = new THREE.CylinderGeometry(0.36, 0.55, H - 0.3, 40, 12, true), p = tr.attributes.position;
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), h = p.getY(i) / H + 0.5, k = 1 + 0.09 * Math.sin(a * 7 + h * 1.4) + 0.05 * Math.sin(a * 13 - h * 2) + 0.25 * Math.pow(1 - h, 4) * (0.6 + 0.4 * Math.sin(a * 5)); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    tr.computeVertexNormals(); this.mesh(tr, surface('bark', { color: '#d08a62', scale: 0.9, normal: 1.4 }), cu, cv, 0.3 + (H - 0.3) / 2);
    for (let k = 0; k < 24; k++) {
      const a = k * 2.399, r = 0.62 + 0.75 * hash(k, 3), uu = Math.min(u1 - 0.4, Math.max(u0 + 0.4, cu + Math.cos(a) * r * (u1 - u0) / 2.8)), vv = Math.min(v1 - 0.4, Math.max(v0 + 0.4, cv + Math.sin(a) * r * (v1 - v0) / 2.8));
      const f = 0.62 + hash(k, 4) * 0.45; const x = this.X(uu), z = this.Z(vv), xs = [this.X(u0), this.X(u1)], zs = [this.Z(v0), this.Z(v1)], gap = 0.07;
      this.mesh(fernIn(k, a, [f, f, f], [x - Math.min(...xs) - gap, Math.max(...xs) - x - gap, z - Math.min(...zs) - gap, Math.max(...zs) - z - gap]), fernM(k), uu, vv, 0.4, { ry: a, s: [f, f, f] });
      if (k % 3 === 0) this.mesh(new THREE.IcosahedronGeometry(0.17 + hash(k, 6) * 0.12, 1), surface('rock', { color: '#7d7f7c', scale: 1 }), uu + 0.2, vv - 0.15, 0.46);
    }
    for (const [a, b] of [[0.2, 0.2], [0.8, 0.75]]) this.light(u0 + (u1 - u0) * a, v0 + (v1 - v0) * b, 1.75, '#ffe6c0', 9, 7);
  }
  bookcaseU(v, u0, u1, H, s = -1) {
    const w = walnut(), d = 0.34, f = (dd, from = 0) => [Math.min(v + s * from, v + s * dd), Math.max(v + s * from, v + s * dd)];
    const [d0, d1] = f(d, 0.03); // all that stands in it starts in front of the back panel, or it would show through
    this.block(u0, f(d)[0], 0, u1, f(d)[1], H, true, 'wood'); this.G.box(w, u0, f(0.03)[0], this.y, u1, f(0.03)[1], this.y + H);
    const nb = Math.max(1, Math.round((u1 - u0) / 0.9)), sh = 6;
    for (let k = 0; k <= nb; k++) { const a = u0 + k * (u1 - u0 - 0.03) / nb; this.G.box(w, a, d0, this.y, a + 0.03, d1, this.y + H); }
    for (let j = 0; j <= sh; j++) { const h = j * (H - 0.04) / sh; this.G.box(w, u0 + 0.03, d0, this.y + h, u1 - 0.03, d1, this.y + h + 0.035, { skip: 'ew' }); }
    const cols = ['#7a2f28', '#2f4a5a', '#c9b894', '#3c3a36', '#5e6e54', '#a8763c', '#e2dccf'].map((c) => mat(c, { roughness: 0.75 }));
    for (let k = 0; k < nb; k++) for (let j = 0; j < sh; j++) {
      const a = u0 + k * (u1 - u0) / nb + 0.05, e = u0 + (k + 1) * (u1 - u0) / nb - 0.05, h = this.y + j * (H - 0.04) / sh + 0.036; let x = a; const fill = 0.35 + 0.6 * hash(k, j, v);
      while (x < a + (e - a) * fill) { const t = 0.022 + hash(x * 31, j) * 0.03, hh = 0.2 + hash(x * 17, k) * 0.11; const [p, q] = f(0.2 + hash(x * 7, j) * 0.06, 0.035); this.G.box(cols[Math.floor(hash(x * 13, j, k) * 7)], x, p, h, x + t, q, h + hh, { skip: 'b' }); x += t + 0.002; }
    }
  }
  plant(u, v, r = 0.45) { this.mesh(new THREE.CylinderGeometry(0.3, 0.22, 0.45, 24), concrete('#5c5b59'), u, v, 0.225); this.mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.02, 24), mat('#1d1510', { roughness: 1 }), u, v, 0.45); 
    const x = this.X(u), z = this.Z(v), y = this.y + 0.9, room = [9, 9, 9, 9]; // up to the nearest wall or window on each side
    for (const { min, max } of this.B.colliders) {
      if (!min || min.y > y || max.y < y) continue;
      if (min.z < z + 0.2 && max.z > z - 0.2) { if (max.x <= x) room[0] = Math.min(room[0], x - max.x); if (min.x >= x) room[1] = Math.min(room[1], min.x - x); }
      if (min.x < x + 0.2 && max.x > x - 0.2) { if (max.z <= z) room[2] = Math.min(room[2], z - max.z); if (min.z >= z) room[3] = Math.min(room[3], min.z - z); }
    }
    for (let k = 0; k < 2; k++) { const ry = k + u, sc = [r * 1.7, r * (2.1 + k * 0.7), r * 1.7]; this.mesh(fernIn(k + Math.floor(u), ry, sc, room.map((q) => Math.max(0.25, q - 0.03))), fernM(k + Math.floor(v)), u, v, 0.42, { ry, s: sc }); }
    this.B.cyl(this.X(u), this.Z(v), 0.32, this.y, this.y + 1.1, false, 'leaves'); }
}
export { blackM, stoneTop, linen };
