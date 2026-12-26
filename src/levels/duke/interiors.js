// The insides of the campus. Every building is laid out from its own surveyed outline: the outline is cut into
// wings, each wing gets a corridor with rooms along it, stairs go wherever they fit beside a corridor, and
// anything that would be cut off is joined up, so there is no room without a way in. The windows seen from the
// rooms are the ones the facade really has.
//
// The layout is only worked out when Fergs comes near, and only the building he is in (or at the door of) is drawn.
import * as THREE from 'three';
import { frame, Batch } from './gothic.js';
import { furnish, looks, M } from './rooms.js';
import { ui } from '../../ui.js';
import sheets from './dorms.json'; // the floor plans of the dormitories

const S = 0.5, WALL = 0.5, HEAD = 2.35;      // cell of the layout, thickness of the outer walls, height of inner doorways
const PUB = 1;                                // label of corridors and lobbies
export const houses = [];

const inPoly = (pts, x, z) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
};
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

export class Interior {
  // name; pts, holes: the outline; doors: [{x, z, nx, nz, w, h}] in the outer walls; Y: height of every floor, then of
  // the last ceiling; kind: what it is used for (rooms.js); halls: [{r: [x0,z0,x1,z1], kind, floor, tall, below}];
  // wins: windows of the facade; posts: [x, z, r] of turrets that reach into a corner; skip(x, z): parts of the outline that belong to something else
  constructor(o) {
    Object.assign(this, { holes: [], doors: [], halls: [], wins: [], posts: [], skip: null }, o);
    const X = o.pts.map((p) => p[0]), Z = o.pts.map((p) => p[1]);
    this.box = [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)];
    this.floors = this.Y.length - 1; this.stage = 0; this.groups = []; this.seed = Math.abs(Math.round(X[0] * 31 + Z[0] * 17)) % 99991 + 7;
    houses.push(this);
  }
  rnd() { return (this.seed = (this.seed * 16807) % 2147483647) / 2147483647; }
  has(x, z, y = null) {
    const b = this.box;
    if (x < b[0] || x > b[2] || z < b[1] || z > b[3] || (y !== null && (y < this.Y[0] - 1 || y > this.Y[this.floors] + 0.5))) return false;
    return inPoly(this.pts, x, z) && !this.holes.some((h) => inPoly(h, x, z)) && !this.skip?.(x, z);
  }
  away(x, z) { const b = this.box; return Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - z, 0, z - b[3])); }
  level(y) { let f = 0; while (f < this.floors - 1 && y > this.Y[f + 1] - 0.7) f++; return f; }
  loc(x, z) { const dx = x - this.ox, dz = z - this.oz; return [dx * this.rx + dz * this.rz, -dx * this.rz + dz * this.rx]; }
  world(u, w) { return [this.ox + u * this.rx - w * this.rz, this.oz + u * this.rz + w * this.rx]; }
  cell(x, z) { const [u, w] = this.loc(x, z); return [Math.floor((u - this.u0) / S), Math.floor((w - this.w0) / S)]; }
  labelAt(x, z, y) { const lab = this.labs && y !== undefined ? this.labs[this.level(y)] : this.lab; if (!lab) return 0; const [i, j] = this.cell(x, z); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 0 : lab[j * this.nx + i]; }

  // ------------------------------------------------------------ the layout
  plan() {
    // the grid lies along the building's longest wall
    let best = 0;
    this.pts.forEach((a, i) => { const b = this.pts[(i + 1) % this.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > best) { best = L; [this.ox, this.oz] = a; this.rx = (b[0] - a[0]) / L; this.rz = (b[1] - a[1]) / L; } });
    if (Math.abs(this.rx) > 0.999 || Math.abs(this.rz) > 0.999) { this.rx = Math.abs(this.rx) > 0.5 ? 1 : 0; this.rz = this.rx ? 0 : 1; this.square = true; }
    const P = this.pts.map(([x, z]) => this.loc(x, z)), U = P.map((p) => p[0]), W = P.map((p) => p[1]);
    this.u0 = Math.floor(Math.min(...U) / S) * S; this.w0 = Math.floor(Math.min(...W) / S) * S;
    const nx = this.nx = Math.ceil((Math.max(...U) - this.u0) / S) + 1, nz = this.nz = Math.ceil((Math.max(...W) - this.w0) / S) + 1, N = nx * nz;
    const free = this.free = new Uint8Array(N), slab = this.slab = new Uint8Array(N), lab = this.lab = new Int16Array(N);
    const rings = [P, ...this.holes.map((h) => h.map(([x, z]) => this.loc(x, z)))], E = rings.flatMap((r) => r.map((a, i) => [a, r[(i + 1) % r.length]]));
    this.cut = new Uint8Array(N);
    // distance of every cell from the outer walls, up to a metre
    const d2 = new Float32Array(N).fill(9);
    for (const [a, b] of E) {
      const i0 = Math.max(0, Math.floor((Math.min(a[0], b[0]) - 1 - this.u0) / S)), i1 = Math.min(nx - 1, Math.floor((Math.max(a[0], b[0]) + 1 - this.u0) / S));
      const j0 = Math.max(0, Math.floor((Math.min(a[1], b[1]) - 1 - this.w0) / S)), j1 = Math.min(nz - 1, Math.floor((Math.max(a[1], b[1]) + 1 - this.w0) / S));
      const ex = b[0] - a[0], ez = b[1] - a[1], LL = ex * ex + ez * ez || 1;
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = this.u0 + (i + 0.5) * S, z = this.w0 + (j + 0.5) * S, t = Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / LL)), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
        if (d < d2[j * nx + i]) d2[j * nx + i] = d;
      }
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = this.u0 + (i + 0.5) * S, z = this.w0 + (j + 0.5) * S; let c = false;
      for (const [a, b] of E) if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
      if (!c) continue;
      if (this.skip) { const w = this.world(x, z); if (this.skip(w[0], w[1])) { this.cut[k] = 1; continue; } }
      if (d2[k] > 0.12) slab[k] = 1;
      if (this.posts.length) { const w = this.world(x, z); if (this.posts.some((p) => Math.hypot(w[0] - p[0], w[1] - p[1]) < p[2] + 0.35)) { this.cut[k] = 1; continue; } }
      if (d2[k] > WALL + S / 2 - 0.03) free[k] = 1;
    }
    // nooks and necks less than a metre and a half wide are walled off
    const roomy = new Uint8Array(N); for (let k = 0; k < N; k++) if (free[k]) { let all = true; for (let b = -1; all && b < 2; b++) for (let a = -1; a < 2; a++) if (!free[k + b * nx + a]) { all = false; break; } if (all) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) roomy[k + b * nx + a] = 1; }
    for (let k = 0; k < N; k++) if (free[k] && !roomy[k]) { free[k] = 0; this.cut[k] = 1; }
    this.rooms = [null, { id: 1, kind: 'corridor' }];
    const room = (kind, o = {}) => { this.rooms.push({ id: this.rooms.length, kind, ...o }); return this.rooms.length - 1; };
    const fill = (i0, j0, i1, j1, id) => { for (let j = Math.max(0, j0); j < Math.min(nz, j1); j++) for (let i = Math.max(0, i0); i < Math.min(nx, i1); i++) { const k = j * nx + i; if (free[k] && !lab[k]) lab[k] = id; } };
    if (this.sheet) return this.drafted(room);
    for (const h of this.halls) {
      const id = room(h.kind, { hall: true, floor: h.floor || 0, tall: h.tall ?? this.floors - (h.floor || 0), below: h.below || 'lounge', every: h.every, kinds: h.kinds, group: h.group, front: h.front, land: h.land }), [a, b] = [this.loc(h.r[0], h.r[1]), this.loc(h.r[2], h.r[3])];
      if (h.group) this.rooms[id].rect = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
      fill(...[Math.min(a[0], b[0]) - this.u0, Math.min(a[1], b[1]) - this.w0, Math.max(a[0], b[0]) - this.u0, Math.max(a[1], b[1]) - this.w0].map((v) => Math.round(v / S)), id);
    }
    // wings: the largest rectangle that is left, over and over
    const use = looks[this.kind], CW = Math.round((use.corridor || 2.5) / S);
    for (let n = 0; n < 40; n++) {
      const r = this.largest((k) => free[k] && !lab[k]); if (!r || (r[2] - r[0]) * (r[3] - r[1]) < 40 || Math.min(r[2] - r[0], r[3] - r[1]) < 5) break;
      const [i0, j0, i1, j1] = r, flip = j1 - j0 > i1 - i0, L = flip ? j1 - j0 : i1 - i0, D = flip ? i1 - i0 : j1 - j0;
      const F = (a0, d0, a1, d1, id) => (flip ? fill(i0 + d0, j0 + a0, i0 + d1, j0 + a1, id) : fill(i0 + a0, j0 + d0, i0 + a1, j0 + d1, id));
      const open = use.open?.(L * S, D * S, n);
      if (open) { // an open floor, with the stairs and a few small rooms at one end of it
        const core = this.floors > 1 ? 15 : 0; F(core, 0, L, D, room(open, { hall: true, floor: 0, tall: 1, every: true }));
        if (core) { F(core - CW, 0, core, D, PUB); for (let at = 0; at < D; at += 12) F(0, at, core - CW, at + 12 > D - 6 ? D : at + 12, room('room')); }
        continue;
      }
      if (D * S < 4.5) { F(0, 0, L, D, PUB); continue; }
      const one = D * S < 7.5, lanes = one ? 1 : Math.max(1, Math.round(D * S / (2 * use.depth + CW * S)));
      if (lanes > 1 && L > 24) F((L >> 1) - (CW >> 1), 0, (L >> 1) - (CW >> 1) + CW, D, PUB);
      for (let q = 0; q < lanes; q++) {
        const a = Math.round(q * D / lanes), b = Math.round((q + 1) * D / lanes), c = one ? a : Math.round((a + b - CW) / 2);
        F(0, c, L, c + CW, PUB);
        for (const [d0, d1] of [[a, c], [c + CW, b]]) {
          if (d1 - d0 < 3) { F(0, d0, L, d1, PUB); continue; }
          const spans = lanes > 1 && L > 24 ? [[0, (L >> 1) - (CW >> 1)], [(L >> 1) - (CW >> 1) + CW, L]] : [[0, L]];
          for (const [p, e] of spans) for (let at = p; at < e;) { // rooms of the width their use asks for, the last one taking what is left
            let w = Math.round((use.width[0] + this.rnd() * (use.width[1] - use.width[0])) / S); if (e - at - w < use.width[0] / S * 0.75) w = e - at;
            F(at, d0, at + w, d1, room('room')); at += w;
          }
        }
      }
    }
    // corners and bays that are left over belong to the room next to them
    for (let again = true; again;) {
      again = false; const add = [];
      for (let k = 0; k < N; k++) if (free[k] && !lab[k]) for (const o of [1, -1, nx, -nx]) if (lab[k + o]) { add.push([k, lab[k + o]]); break; }
      for (const [k, l] of add) { lab[k] = l; again = true; }
      if (!again) { const k = free.findIndex((v, q) => v && !lab[q]); if (k >= 0) { lab[k] = PUB; again = true; } }
    }
    // a lobby behind every front door, and a way from there to everything else
    this.entries = this.doors.map((d) => { // the first cell behind the door
      for (let t = 0.6; t < 4; t += 0.25) { const [i, j] = this.cell(d.x - d.nx * t, d.z - d.nz * t), k = j * nx + i; if (free[k]) return k; }
      return -1;
    });
    const pub = (k) => lab[k] === PUB || this.rooms[lab[k]]?.hall;
    this.doors.forEach((d, n) => {
      const k = this.entries[n]; if (k < 0) return;
      const way = this.route([k], (c) => lab[c] === PUB || (this.rooms[lab[c]]?.hall && !this.rooms[lab[c]].floor)); if (way && !(this.rooms[lab[k]]?.hall && !this.rooms[lab[k]].floor)) this.carve([k, ...way]);
    });
    const first = this.entries.find((k) => k >= 0) ?? lab.findIndex((v) => v);
    for (let n = 0; n < 60; n++) {
      const seen = this.stroll(first, pub), block = (c) => pub(c) && pub(c + 1) && pub(c + nx) && pub(c + nx + 1), way = this.route([...seen].flatMap((v, k) => (v ? [k] : [])), (c) => !seen[c] && block(c));
      if (!way) break; this.carve(way);
    }
    this.reach = this.flood(first, (k) => lab[k]);
    if (this.floors > 1) this.placeStairs(first, room);
    this.tidy(room);
    this.openings(first);
  }
  // The layout of a dormitory comes from its floor plan: every storey has rooms of its own, the stairs go through all
  drafted(room) {
    const set = this.sheet.map((n) => sheets[n]), { nx, nz, free, rooms } = this, N = nx * nz, A = 3, W = 6, near4 = [1, -1, nx, -nx]; this.labs = []; this.gapsAt = []; this.pub = [];
    const plans = Array.from({ length: this.floors }, (_, f) => set.map((q) => q.floors[Math.min(f, q.floors.length - 1)]));
    plans.forEach((ps, f) => {
      const lab = new Int16Array(N); set.forEach((sheet, n) => { const p = ps[n], grid = [], ids = p.rooms.map((r, n) => { if (!n) return PUB; const [kind, name] = r.split(':'); return room(kind, { at: f, name }); });
      for (let q = 0; q < p.cells.length; q += 2) for (let n = p.cells[q + 1]; n--;) grid.push(p.cells[q]);
      for (let k = 0; k < N; k++) if (free[k]) { const [x, z] = this.world(this.u0 + (k % nx + 0.5) * S, this.w0 + (((k / nx) | 0) + 0.5) * S), i = Math.floor((x - sheet.o[0]) / S), j = Math.floor((z - sheet.o[1]) / S), v = i >= 0 && j >= 0 && i < sheet.w ? grid[j * sheet.w + i] : 0; if (v && !lab[k]) lab[k] = ids[v - 1]; } });
      this.spread(lab);
      this.trim(lab);
      this.spread(lab); this.labs.push(lab);
    });
    // corridors wide enough for Fergs and the camera: two metres
    for (const lab of this.labs) {
      const cov = new Uint8Array(N), sum = (k) => { let c = 0; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const q = k + b * nx + a; if (!free[q]) return -1; if (lab[q] === PUB) c++; } return c; };
      for (let k = 0; k < N - 4 * nx; k++) if (sum(k) === 16) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) cov[k + b * nx + a] = 1;
      for (let k = 4 * nx; k < N - 4 * nx; k++) if (lab[k] === PUB && !cov[k]) { let best = -1, bv = 5; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const v = sum(k - b * nx - a); if (v > bv) { bv = v; best = k - b * nx - a; } } if (best >= 0) for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { lab[best + b * nx + a] = PUB; cov[best + b * nx + a] = 1; } }
    }
    this.entries = this.doors.map((d) => { for (let t = 0.6; t < 4; t += 0.25) { const [i, j] = this.cell(d.x - d.nx * t, d.z - d.nz * t), k = j * nx + i; if (free[k]) return k; } return -1; });
    // stairs, as near as they will go to where the plan has them
    this.stairs = []; const ways = this.doors.map((d) => this.loc(d.x - d.nx, d.z - d.nz)), hints = [];
    if (this.floors > 1) {
      for (const p of plans.flat()) for (const r of p.stairs) { const [x, z] = [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2], q = this.loc(x, z), [i, j] = this.cell(x, z); if (!this.slab[j * nx + i] || hints.some((h) => Math.hypot(h[0] - q[0], h[1] - q[1]) < 7)) continue; hints.push(q); }
      const seek = (hint, far) => {
        let best = null, bv = -1e9; const [hi, hj] = hint ? [Math.floor((hint[0] - this.u0) / S), Math.floor((hint[1] - this.w0) / S)] : [0, 0];
        const [i0, i1, j0, j1] = hint ? [hi - far, hi + far, hj - far, hj + far] : [1, nx - 2, 1, nz - 2];
        for (const deep of [10, 9, 8]) for (let j = Math.max(1, j0); j <= Math.min(nz - 2, j1); j++) for (let i = Math.max(1, i0); i <= Math.min(nx - 2, i1); i++) for (let q = 0; q < 4; q++) {
          const at = (a, b) => (q === 0 ? [i + a, j + b] : q === 1 ? [i + b, j - a] : q === 2 ? [i - a, j - b] : [i - b, j + a]), [ei, ej] = at(W - 1, A + deep - 1); if (ei < 1 || ej < 1 || ei >= nx - 1 || ej >= nz - 1) continue;
          let ok = true, harm = 0; for (let b = 0; ok && b < A + deep; b++) for (let a = 0; a < W; a++) { const [x, z] = at(a, b), k = z * nx + x; if (!free[k] || rooms[this.labs[0][k]]?.stair || this.stairs.some((s) => s.strip.has(k))) { ok = false; break; } if (b >= A) for (const l of this.labs) if (l[k] === PUB) harm++; }
          if (!ok) continue;
          const mid = at(W / 2, A + deep / 2), foot = at(W / 2, A / 2), fu = this.u0 + foot[0] * S, fw = this.w0 + foot[1] * S;
          if (ways.some((p) => { const [a, b] = at(W / 2, A + deep / 2 + 0.5); return Math.hypot(p[0] - this.u0 - a * S, p[1] - this.w0 - b * S) < 3.3; })) continue;
          let touch = 1e9; for (const l of this.labs) { let t = 0; for (let b = 0; b < A; b++) for (let a = 0; a < W; a++) { const [x, z] = at(a, b); if (l[z * nx + x] === PUB) t++; } touch = Math.min(touch, t); }
          const v = (hint ? -Math.hypot(mid[0] - hi, mid[1] - hj) * 1.2 : -Math.min(...ways.map((p) => Math.hypot(p[0] - fu, p[1] - fw)), 60) * 0.1) - harm * 0.35 + Math.min(touch, 9) * 0.9 + deep * 0.3;
          if (v > bv) { bv = v; best = { i, j, q, at, deep, W, A }; }
        }
        return best;
      };
      const place = (s) => { if (!s) return; s.id = room('stairs', { stair: true }); s.strip = new Set(); for (let b = 0; b < A + s.deep; b++) for (let a = 0; a < W; a++) { const [x, z] = s.at(a, b), k = z * nx + x; if (b < A) s.strip.add(k); for (const l of this.labs) l[k] = b < A ? PUB : s.id; } this.stairs.push(s); };
      for (const h of hints) if (this.stairs.length < 8 && !this.stairs.some((s) => { const m = s.at(3, 7); return Math.hypot(this.u0 + m[0] * S - h[0], this.w0 + m[1] * S - h[1]) < 6; })) place(seek(h, 9));
      if (!this.stairs.length) place(seek(null));
    }
    const all = free.slice(); for (let k = 0; k < N; k++) if (rooms[this.labs[0][k]]?.stair) free[k] = 0; // nothing is carved through the stairs
    this.labs.forEach((lab, f) => {
      this.lab = lab; const pub = (k) => lab[k] === PUB, seeds = f ? this.stairs.map((s) => { const [a, b] = s.at(1, 1); return b * nx + a; }) : [];
      if (!f) for (const k of this.entries) if (k >= 0) { if (lab[k] !== PUB) { const way = this.route([k], pub); if (way) this.carve([k, ...way]); } seeds.push(k); }
      if (!seeds.length) seeds.push(lab.findIndex((v) => v === PUB));
      const dead = new Uint8Array(N); // cut off by a passage: it has doors of its own or none
      for (let n = 0; n < 40; n++) { // stretches of corridor that no stair and no front door leads to
        const seen = new Uint8Array(N); for (const k of seeds) if (k >= 0 && !seen[k]) this.stroll(k, pub).forEach((v, q) => { if (v) seen[q] = 1; });
        const lost = lab.findIndex((v, k) => v === PUB && !seen[k] && !dead[k] && pub(k + 1) && pub(k + nx) && pub(k + nx + 1)); if (lost < 0) break;
        const bit = this.flood(lost, (k) => pub(k) && !seen[k]), size = bit.reduce((a, v) => a + v, 0);
        if (size < 20 && !this.stairs.some((s) => [...s.strip].some((k) => bit[k]))) { for (let k = 0; k < N; k++) if (bit[k]) lab[k] = 0; this.spread(lab); if (lab[lost] === PUB) break; continue; }
        const way = this.route([...bit].flatMap((v, k) => (v ? [k] : [])), (k) => seen[k]); if (!way) { bit.forEach((v, k) => { if (v) dead[k] = 1; }); continue; } this.carve(way);
      }
      { const seen = new Uint8Array(N); for (const k of seeds) if (k >= 0 && !seen[k]) this.stroll(k, pub).forEach((v, q) => { if (v) seen[q] = 1; }); for (let k = 0; k < N; k++) if (lab[k] === PUB && !seen[k]) lab[k] = 0; this.spread(lab, true); this.spread(lab); } // slivers
      this.trim(lab, true); this.spread(lab, true); this.spread(lab);
      this.reach = new Uint8Array(N); for (const k of seeds) if (k >= 0 && !this.reach[k]) this.flood(k, (q) => lab[q]).forEach((v, q) => { if (v) this.reach[q] = 1; });
      this.tidy(room, f); rooms[PUB].doors = []; this.openings(seeds[0], seeds, plans[f].flatMap((p) => p.doors));
      this.gapsAt.push(this.gaps); this.pub.push({ cells: rooms[PUB].cells, size: rooms[PUB].size, doors: rooms[PUB].doors });
    });
    this.free = all; this.lab = this.labs[0];
  }
  // tongues of a room too narrow to stand in are given up to its neighbours, and so is a room that is nothing else
  trim(lab, whole) {
    const { nx, rooms } = this, N = lab.length, keep = new Uint8Array(N), wide = new Set();
    for (let k = nx; k < N - 3 * nx; k++) {
      const l = lab[k]; if (l <= PUB || rooms[l].stair) continue; let all = true;
      for (let b = 0; all && b < 3; b++) for (let c = 0; c < 3; c++) if (lab[k + b * nx + c] !== l) { all = false; break; }
      if (all) { wide.add(l); for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) keep[k + b * nx + c] = 1; }
    }
    for (let k = 0; k < N; k++) { const l = lab[k]; if (l > PUB && !keep[k] && !rooms[l].stair && (whole || wide.has(l))) lab[k] = 0; }
  }
  // cells without a room join the one next to them
  spread(lab, rooms = false) {
    const { nx, free } = this; for (let again = true; again;) { again = false; const add = []; for (let k = 0; k < lab.length; k++) if (free[k] && !lab[k]) for (const o of [1, -1, nx, -nx]) if (lab[k + o] > (rooms ? PUB : 0)) { add.push([k, lab[k + o]]); break; } for (const [k, l] of add) { lab[k] = l; again = true; } }
  }
  // largest rectangle of cells that pass `ok`
  largest(ok) {
    const { nx, nz } = this, h = new Int32Array(nx + 1); let best = null, most = 0;
    for (let j = 0; j < nz; j++) {
      for (let i = 0; i < nx; i++) h[i] = ok(j * nx + i) ? h[i] + 1 : 0;
      const st = [];
      for (let i = 0; i <= nx; i++) {
        let s = i;
        while (st.length && st.at(-1)[1] >= h[i]) { const [a, q] = st.pop(); s = a; const m = Math.min(q, i - a), v = q * (i - a) * (m < 5 ? 0.1 : 1); if (v > most) { most = v; best = [a, j - q + 1, i, j + 1]; } }
        st.push([s, h[i]]);
      }
    }
    return best;
  }
  flood(from, ok) {
    const seen = new Uint8Array(this.lab.length), st = [from], nx = this.nx; if (from < 0) return seen; seen[from] = 1;
    while (st.length) { const k = st.pop(); for (const o of [1, -1, nx, -nx]) if (!seen[k + o] && ok(k + o)) { seen[k + o] = 1; st.push(k + o); } }
    return seen;
  }
  // the same, for somebody who needs a metre to pass
  stroll(from, ok) {
    const { nx, lab } = this, seen = new Uint8Array(lab.length), done = new Uint8Array(lab.length), st = [], block = (c) => ok(c) && ok(c + 1) && ok(c + nx) && ok(c + nx + 1);
    if (from >= 0) { seen[from] = 1; for (const o of [0, -1, -nx, -nx - 1]) if (block(from + o)) st.push(from + o); }
    while (st.length) { const k = st.pop(); if (done[k]) continue; done[k] = 1; seen[k] = seen[k + 1] = seen[k + nx] = seen[k + nx + 1] = 1; for (const o of [1, -1, nx, -nx]) if (!done[k + o] && block(k + o)) st.push(k + o); }
    return seen;
  }
  // the straightest way over free cells from any of `from` to a cell that passes `goal`
  route(from, goal) {
    const { nx, free } = this, D = [1, -1, nx, -nx], cost = new Map(), back = new Map(), Q = [];
    const push = (k, d, c, b) => { const s = k * 4 + d; if ((cost.get(s) ?? 1e9) <= c) return; cost.set(s, c); back.set(s, b); (Q[c] ||= []).push(s); };
    for (const k of from) for (let d = 0; d < 4; d++) if (free[k + D[d]]) push(k, d, 0, -1);
    for (let c = 0; c < Q.length; c++) for (const s of Q[c] || []) {
      if (cost.get(s) !== c) continue;
      const k = s >> 2, d = s & 3;
      if (back.get(s) !== -1 && goal(k)) { const way = []; for (let q = s; q !== -1; q = back.get(q)) way.push(q >> 2); return way.reverse(); }
      for (let e = 0; e < 4; e++) { const n = k + D[e]; if (free[n]) push(n, e, c + (e === d ? 1 : 7), s); }
    }
    return null;
  }
  carve(way) {
    const { nx, free, lab } = this;
    for (const k of way) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const n = k + b * nx + a; if (free[n] && !this.rooms[lab[n]]?.hall) lab[n] = PUB; }
  }
  // Stairs: a 3 m wide block with two flights and a half landing, opening on a strip of corridor in front of it
  placeStairs(first, room) {
    const { nx, nz, lab, reach } = this , W = 6, A = 3;
    this.stairs = []; const ways = this.doors.map((d) => this.loc(d.x - d.nx, d.z - d.nz));
    // where a tall hall cuts the upper floors in two, either side needs stairs of its own
    const part = new Uint8Array(lab.length), low = (k) => { const r = this.rooms[lab[k]]; return !!r && !(r.hall && !r.every && r.tall > 1); }; let parts = 0;
    for (let k = 0; k < lab.length; k++) if (reach[k] && low(k) && !part[k]) { const f = this.flood(k, (c) => reach[c] && low(c)); parts++; f.forEach((v, c) => { if (v) part[c] = parts; }); }
    for (let p = 1; p <= parts; p++) for (const deep of [11, 10, 9, 8]) {
      const mine = this.stairs.filter((s) => s.part === p), size = part.reduce((a, v) => a + (v === p), 0) * S * S, want = size < 25 ? 0 : Math.min(4, Math.max(1, Math.round(size / 1000)));
      if (mine.length >= want) break;
      const spots = [];
      for (const loose of [false, true]) {
        if (loose && (spots.length || mine.length)) break;
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) for (let q = 0; q < 4; q++) { // (i, j): the near left corner, facing out along q
          const at = (a, b) => (q === 0 ? [i + a, j + b] : q === 1 ? [i + b, j - a] : q === 2 ? [i - a, j - b] : [i - b, j + a]);
          const [ei, ej] = at(W - 1, A + deep - 1); if (ei < 1 || ej < 1 || ei >= nx - 1 || ej >= nz - 1) continue;
          let ok = true;
          for (let b = 0; ok && b < A + deep; b++) for (let a = 0; a < W; a++) { const [x, z] = at(a, b), k = z * nx + x, l = lab[k]; if (part[k] !== p || !l || this.rooms[l].hall || this.rooms[l].stair || (!loose && l === PUB && b >= A)) { ok = false; break; } }
          if (!ok) continue;
          const [mi, mj] = at(W / 2, A), foot = [this.u0 + mi * S, this.w0 + mj * S]; if (ways.some((p) => Math.hypot(p[0] - foot[0], p[1] - foot[1]) < 3.2)) continue; // the leaves of a front door need their room
          let touch = 0; // how much of the arrival strip lies along a corridor
          for (let a = 0; a < W; a++) { const [x, z] = at(a, -1); if (lab[z * nx + x] === PUB) touch++; }
          for (let b = 0; b < A; b++) for (const a of [-1, W]) { const [x, z] = at(a, b); if (lab[z * nx + x] === PUB) touch++; }
          if (touch >= 3) spots.push({ i, j, q, at, touch });
        }
      }
      const home = [first % nx, Math.floor(first / nx)];
      while (mine.length < want && spots.length) {
        const far = (s) => (mine.length ? Math.min(...mine.map((t) => Math.hypot(t.i - s.i, t.j - s.j))) : -Math.hypot(home[0] - s.i, home[1] - s.j)) + Math.min(s.touch, 6);
        let s = null, sv = -1e9; for (const c of spots) { const v = far(c); if (v > sv) { sv = v; s = c; } }
        spots.splice(spots.indexOf(s), 1);
        if (mine.length && sv < 30) break;
        const keep = lab.slice(), before = this.stroll(first, (k) => lab[k] === PUB || this.rooms[lab[k]]?.hall), id = room('stairs', { stair: true });
        let clear = true;
        for (let b = 0; b < A + deep; b++) for (let a = 0; a < W; a++) { const [x, z] = s.at(a, b), k = z * nx + x; if (this.rooms[lab[k]].stair) clear = false; lab[k] = b < A ? PUB : id; }
        const seen = this.stroll(first, (k) => lab[k] === PUB || this.rooms[lab[k]]?.hall), [ax, az] = s.at(1, 1);
        const lost = clear && before.some((v, k) => v && lab[k] === PUB && !seen[k] && !(lab[k + 1] !== PUB || lab[k - 1] !== PUB || lab[k + nx] !== PUB || lab[k - nx] !== PUB));
        if (!clear || lost || !seen[az * nx + ax]) { lab.set(keep); this.rooms.pop(); continue; }
        Object.assign(s, { deep, W, A, id, part: p }); this.stairs.push(s); mine.push(s);
      }
    }
  }
  // rooms that were cut in two become two rooms, scraps go to their neighbours
  tidy(room, at) {
    const { nx, lab, reach } = this, done = new Uint8Array(lab.length);
    for (let pass = 0; pass < 2; pass++) {
      const owned = new Set(); done.fill(0);
      for (let k = 0; k < lab.length; k++) {
        const l = lab[k]; if (!l || l === PUB || done[k] || this.rooms[l].stair) continue;
        const cells = [k]; done[k] = 1;
        for (let n = 0; n < cells.length; n++) for (const o of [1, -1, nx, -nx]) { const q = cells[n] + o; if (!done[q] && lab[q] === l) { done[q] = 1; cells.push(q); } }
        const r = this.rooms[l];
        if (!r.hall && cells.length < (at === undefined ? 24 : 20)) { // a cupboard at best
          const by = {}; for (const c of cells) for (const o of [1, -1, nx, -nx]) { const q = lab[c + o]; if (q && q !== l && !this.rooms[q].stair) by[q] = (by[q] || 0) + 1; }
          const to = Object.entries(by).sort((a, b) => b[1] - a[1])[0]; if (to) for (const c of cells) lab[c] = +to[0];
        } else if (owned.has(l)) { const id = room(r.kind, r.hall ? { ...r, id: undefined } : at === undefined ? {} : { at }); this.rooms[id].id = id; for (const c of cells) lab[c] = id; owned.add(id); }
        else owned.add(l);
      }
    }
    const count = {}; for (let k = 0; k < lab.length; k++) if (lab[k] && !reach[k]) lab[k] = 0; else if (lab[k]) (count[lab[k]] ||= []).push(k);
    for (const r of this.rooms) if (r && (at === undefined || r.at === undefined || r.at === at)) { r.cells = count[r.id] || []; r.size = r.cells.length * S * S; }
  }
  // doorways between rooms: [i, j, across, length in cells] where `across` 0 lies between (i-1,j) and (i,j), 1 between (i,j-1) and (i,j)
  openings(first, seeds, swings) {
    const { nx, nz, lab } = this, runs = new Map(); this.gaps = [];
    // every stretch of corridor counts by itself: node numbers from 100000 up
    const node = Int32Array.from(lab), K = 100000, room = (n) => this.rooms[n >= K ? PUB : n]; let parts = 0;
    for (let k = 0; k < lab.length; k++) if (node[k] === PUB) { const f = this.flood(k, (c) => lab[c] === PUB), id = K + parts++; for (let c = 0; c < f.length; c++) if (f[c]) node[c] = id; }
    const note = (p, q, i, j, v) => { if (!p || !q || p === q) return; const key = Math.min(p, q) + ',' + Math.max(p, q); if (!runs.has(key)) runs.set(key, []); const R = runs.get(key), L = R.at(-1); if (L && L.v === v && (v ? L.j === j && L.i + L.n === i : L.i === i && L.j + L.n === j)) L.n++; else R.push({ i, j, v, n: 1 }); };
    for (let i = 1; i < nx; i++) for (let j = 1; j < nz; j++) note(node[j * nx + i - 1], node[j * nx + i], i, j, 0);
    for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) note(node[(j - 1) * nx + i], node[j * nx + i], i, j, 1);
    const near = {}; for (const [key, R] of runs) { const [a, b] = key.split(',').map(Number); if (room(a).stair || room(b).stair) continue; const L = R.filter((r) => r.n >= 3); if (L.length) { (near[a] ||= []).push([b, L]); (near[b] ||= []).push([a, L]); } }
    const link = {}, open = (a, b, R, w, most) => { (link[a] ||= new Set()).add(b); (link[b] ||= new Set()).add(a); for (const r of [...R].sort((p, q) => q.n - p.n).slice(0, most)) { const n = Math.min(w, r.n), o = swings && this.byPlan(r, n, swings) || w > 3 || r.n < 8 ? (r.n - n) >> 1 : 1 + Math.floor(this.rnd() * (r.n - n - 1)); this.gaps.push({ a: a >= K ? PUB : a, b: b >= K ? PUB : b, v: r.v, i: r.i + (r.v ? o : 0), j: r.j + (r.v ? 0 : o), n }); } };
    const join = (from, ok) => { // corridors first, so rooms open on a corridor whenever they touch one
      const seen = new Set(from), Q = [...seen];
      for (let n = 0; n < Q.length; n++) for (const b of link[Q[n]] || []) if (!seen.has(b) && ok(b)) { seen.add(b); Q.push(b); }
      for (const wide of [true, false]) for (let n = 0; n < Q.length; n++) for (const [b, R] of near[Q[n]] || []) {
        const A = room(Q[n]), C = room(b), halls = (A.hall || Q[n] >= K) && (C.hall || b >= K);
        if (seen.has(b) || !ok(b) || (wide && !halls && Q[n] < K)) continue;
        seen.add(b); Q.push(b); open(Q[n], b, R, halls ? 5 : 3, halls ? 3 : C.size > 90 ? 2 : 1);
      }
      return seen;
    };
    const seen = join(seeds ? seeds.filter((k) => k >= 0).map((k) => node[k]) : [node[first]], () => true);
    // upstairs the tall halls are no way through
    if (!seeds && this.stairs?.length) join(this.stairs.map((s) => { const [a, b] = s.at(1, 1); return node[b * nx + a]; }), (n) => { const r = room(n); return !(r.hall && !r.every && r.tall > 1); });
    if (seeds) for (let again = true; again;) { // a room whose only border is a slant has no wall to put a door in: it belongs to the next one
      again = false; for (const r of this.rooms) {
        if (!r?.cells?.length || r.stair || r.id === PUB || seen.has(r.id) || lab[r.cells[0]] !== r.id) continue;
        const n = {}; for (const k of r.cells) for (const o of [1, -1, nx, -nx]) { const l = lab[k + o]; if (l > PUB && l !== r.id && seen.has(l) && !this.rooms[l].stair) n[l] = (n[l] || 0) + 1; }
        const to = Object.keys(n).sort((a, b) => n[b] - n[a])[0]; if (!to) continue; const t = this.rooms[to]; for (const k of r.cells) lab[k] = t.id; t.cells.push(...r.cells); t.size += r.size; r.cells = []; r.size = 0; again = true;
      }
    }
    this.lost = this.rooms.filter((r) => r && r.cells?.length && !r.stair && r.id !== PUB && !seen.has(r.id) && (!seeds || r.cells.some((k) => lab[k] === r.id)));
    for (const r of this.lost) if (r.size < 12) { for (const k of r.cells) lab[k] = 0; r.cells = []; r.size = 0; } // a sliver nobody can enter is part of the wall
    for (const g of this.gaps) for (const id of [g.a, g.b]) (this.rooms[id].doors ||= []).push(g);
    if (seeds) for (const g of this.gaps) if (g.a !== PUB && g.b !== PUB) this.rooms[g.a].through = this.rooms[g.b].through = true; // somebody has to walk through here
  }
  // where along this stretch of wall the plan draws a door swinging, if it does
  byPlan(r, n, swings) {
    let best = 0, bv = 1.5; for (let o = 0; o <= r.n - n; o++) { const m = o + n / 2, [x, z] = this.world(this.u0 + (r.i + (r.v ? m : 0)) * S, this.w0 + (r.j + (r.v ? 0 : m)) * S); for (let q = 0; q < swings.length; q += 2) { const d = Math.hypot(swings[q] - x, swings[q + 1] - z); if (d < bv) { bv = d; best = o; } } }
    return best;
  }
  // rectangles that cover the cells passing `ok`
  cover(ok) {
    const { nx, nz } = this, done = new Uint8Array(nx * nz), out = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (done[j * nx + i] || !ok(j * nx + i)) continue;
      let i1 = i; while (i1 < nx && !done[j * nx + i1] && ok(j * nx + i1)) i1++;
      let j1 = j + 1; for (; j1 < nz; j1++) { let all = true; for (let q = i; q < i1; q++) if (done[j1 * nx + q] || !ok(j1 * nx + q)) { all = false; break; } if (!all) break; }
      for (let b = j; b < j1; b++) for (let a = i; a < i1; a++) done[b * nx + a] = 1;
      out.push([this.u0 + i * S, this.w0 + j * S, this.u0 + i1 * S, this.w0 + j1 * S]);
    }
    return out;
  }

  // ------------------------------------------------------------ building one floor
  solid(u0, y0, w0, u1, y1, w1, occlude = true, surf = 'stone') {
    if (!this.record) return;
    const B = this.B, n = B.colliders.length, [x, z] = this.world((u0 + u1) / 2, (w0 + w1) / 2);
    if (this.square) { const hx = (this.rx ? u1 - u0 : w1 - w0) / 2, hz = (this.rx ? w1 - w0 : u1 - u0) / 2; B.block(x - hx, y0, z - hz, x + hx, y1, z + hz, occlude, surf); }
    else B.oblock(x, z, u1 - u0, w1 - w0, Math.atan2(-this.rz, this.rx), y0, y1, occlude, surf);
    for (const c of B.colliders.splice(n)) this.grid.insert(c);
  }
  // is there a floor above the cell on storey f (or is it the upper part of a tall hall, or a stairwell)?
  void_(k, f) { const r = this.rooms[this.lab[k]]; return !!r && ((r.stair && f > 0) || (r.hall && !r.every && f > r.floor && f < r.floor + r.tall)); }
  storey(f, record) {
    this.record = record; if (this.labs) { this.lab = this.labs[f]; this.gaps = this.gapsAt[f]; Object.assign(this.rooms[PUB], this.pub[f]); this.floorOf = null; }
    const T = new Batch(), { nx, nz, lab, slab } = this, rooms = this.labs ? this.rooms.map((r) => (r && r.at !== undefined && r.at !== f ? { ...r, cells: [] } : r)) : this.rooms, F = this.F ||= frame([this.ox, this.oz], [this.ox + this.rx, this.oz + this.rz]);
    const y = this.Y[f], last = f === this.floors - 1, top = last ? this.Y[f + 1] : this.Y[f + 1] - 0.3, m = M(), use = looks[this.kind], over = last ? top : this.Y[f + 1], lights = [];
    const bx = (mt, u0, y0, w0, u1, y1, w1) => {
      if (mt !== m.books) return F.box(T, mt, u0, u1, y0, y1, w0, w1, true);
      const o = (u0 * 7 + w0 * 3 + y0 * 5) % 1, side = (a, b, c, d) => { const l = Math.hypot(c - a, d - b) / 1.15; if (l > 0.35) T.poly(mt, [F.at(a, y0, b), F.at(c, y0, d), F.at(c, y1, d), F.at(a, y1, b)], [[o, 0], [o + l, 0], [o + l, 1], [o, 1]]); }; // rows of spines
      side(u0, w1, u1, w1); side(u1, w0, u0, w0); side(u1, w1, u1, w0); side(u0, w0, u0, w1);
    };
    const flat = (mt, r, h, up) => { const p = [F.at(r[0], h, r[3]), F.at(r[2], h, r[3]), F.at(r[2], h, r[1]), F.at(r[0], h, r[1])]; T.poly(mt, up ? p : p.reverse()); };
    // floors: every room its own covering; under the walls it does not matter whose
    const kinds = new Map(), of = (k) => { let l = lab[k]; if (!l) for (const o of [1, -1, nx, -nx, nx + 1, nx - 1, 1 - nx, -nx - 1]) if (lab[k + o]) { l = lab[k + o]; break; } return l; };
    this.floorOf ||= Int16Array.from(lab, (_, k) => (slab[k] ? of(k) : 0));
    const own = this.floorOf, gone = (k, g) => { const r = rooms[own[k]]; return !!r && ((r.stair && g > 0) || (r.hall && !r.every && g > r.floor && g < r.floor + r.tall)); };
    for (const r of rooms) if (r?.cells.length) r.now = this.use(r, f, use);
    for (let k = 0; k < own.length; k++) if (own[k] && !gone(k, f)) { const c = m.floors[rooms[own[k]].now] || use.floor || 'tile'; kinds.set(c, (kinds.get(c) || new Set()).add(own[k])); }
    for (const [c, ids] of kinds) for (const r of this.cover((k) => own[k] && ids.has(own[k]) && !gone(k, f))) flat(m[c], r, y, true);
    if (record) for (const r of this.cover((k) => own[k] && !gone(k, f))) this.solid(r[0], y - 0.3, r[1], r[2], y, r[3], true, 'tile');
    // ceilings, unless the room goes on upwards; over the last floor there is a solid one
    const roofed = (k) => own[k] && (last || !gone(k, f + 1));
    for (const r of this.cover(roofed)) { flat(m[(last ? use.roof : use.ceil) || 'ceil'], r, top, false); if (last && record) this.solid(r[0], top, r[1], r[2], top + 0.3, r[3]); }
    // the walls between rooms, broken by the doorways
    const wallM = m[use.wall] || m.white, gapAt = new Map();
    for (const g of this.gaps) { if ([g.a, g.b].some((id) => rooms[id].hall && !rooms[id].every && f > rooms[id].floor && f < rooms[id].floor + rooms[id].tall)) continue; for (let n = 0; n < g.n; n++) gapAt.set((g.v ? g.j * nx + g.i + n : (g.j + n) * nx + g.i) * 2 + g.v, g); }
    const mouth = new Set(); for (const s of this.stairs || []) for (let a = 0; a < s.W; a++) { const [p, q] = [s.at(a, s.A - 1), s.at(a, s.A)], v = p[1] !== q[1] ? 1 : 0; mouth.add((Math.max(p[1], q[1]) * nx + Math.max(p[0], q[0])) * 2 + v); }
    const put = (v, i, j, n, y0, y1, e0 = 0, e1 = 0) => { // a stretch of wall on the line between cells
      const a = v ? this.u0 + i * S : this.w0 + j * S, c = v ? this.w0 + j * S : this.u0 + i * S, p = a - e0, q = a + n * S + e1, h = 0.08;
      if (v) { bx(wallM, p, y0, c - h, q, y1, c + h); this.solid(p, y0, c - h, q, y1, c + h); } else { bx(wallM, c - h, y0, p, c + h, y1, q); this.solid(c - h, y0, p, c + h, y1, q); }
    };
    for (const v of [0, 1]) for (let s = 1; s < (v ? nz : nx); s++) {
      let run = null; const len = v ? nx : nz;
      const type = (t) => { // 0 nothing, 1 wall, else a doorway
        const k = v ? s * nx + t : t * nx + s, o = v ? k - nx : k - 1, a = lab[k], b = lab[o];
        if (a === b) return 0;
        if (!a || !b) return this.cut[k] || this.cut[o] ? 1 : 0; // the outer walls have their own lining
        const A = rooms[a], C = rooms[b];
        if (A.group && A.group === C.group) { // one great space: open to each other, a balustrade round the well, shop fronts of glass
          const e = this.void_(k, f); if (e !== this.void_(o, f)) { const L = A.land || C.land, p = v ? this.world(this.u0 + (t + 0.5) * S, this.w0 + s * S) : this.world(this.u0 + s * S, this.w0 + (t + 0.5) * S); return L && p[0] > L[0] && p[0] < L[2] && p[1] > L[1] && p[1] < L[3] ? 0 : 3; }
          return !e && (A.front || C.front) ? gapAt.get(k * 2 + v) || 2 : 0;
        }
        if (mouth.has(k * 2 + v)) return 0;
        return gapAt.get(k * 2 + v) || 1;
      };
      const bare = (t) => { const k = v ? s * nx + t : t * nx + s; return !lab[k] && !lab[v ? k - nx : k - 1]; };
      for (let t = 0; t <= len; t++) {
        const c = t < len ? type(t) : 0;
        if (run && c !== run.c) {
          const n = t - run.t, i = v ? run.t : s, j = v ? s : run.t;
          if (run.c === 1) put(v, i, j, n, y, over, run.t > 0 && bare(run.t - 1) ? 0.45 : 0.08, t < len && bare(t) ? 0.45 : 0.08);
          else if (run.c === 2 || run.c === 3) {
            const a = v ? this.u0 + i * S : this.w0 + j * S, b = a + n * S, w = v ? this.w0 + j * S : this.u0 + i * S, part = (mt, p, y0, q, y1, d) => (v ? bx(mt, p, y0, w - d, q, y1, w + d) : bx(mt, w - d, y0, p, w + d, y1, q));
            const hard = (y0, y1, see) => (v ? this.solid(a, y0, w - 0.1, b, y1, w + 0.1, see) : this.solid(w - 0.1, y0, a, w + 0.1, y1, b, see));
            if (run.c === 3) { part(m.cast, a - 0.1, y - 0.62, b + 0.1, y + 0.98, 0.1); part(m.wood, a - 0.13, y + 0.98, b + 0.13, y + 1.06, 0.14); hard(y - 0.6, y + 1.06, false); }
            else { const N = Math.max(1, Math.round((b - a) / 1.5)); part(m.glassy, a, y, b, y + 2.7, 0.01); for (let q = 0; q <= N; q++) { const p = a + (b - a) * q / N; part(m.black, p - 0.035, y, p + 0.035, y + 2.7, 0.05); } for (const h of [0, 1.05, 2.62]) part(m.black, a, y + h, b, y + h + 0.08, 0.05); part(wallM, a, y + 2.7, b, over, 0.1); hard(y, over, false); }
          } else { // a doorway: the wall above it, its frame, and a leaf standing open
            put(v, i, j, n, y + HEAD, over); const g = run.c, fr = m.frame, a = v ? this.u0 + i * S : this.w0 + j * S, b = a + n * S, w = v ? this.w0 + j * S : this.u0 + i * S;
            const part = (mt, p, y0, q, y1, d0, d1) => (v ? bx(mt, p, y0, w + d0, q, y1, w + d1) : bx(mt, w + d0, y0, p, w + d1, y1, q));
            part(fr, a, y, a + 0.07, y + HEAD, -0.12, 0.12); part(fr, b - 0.07, y, b, y + HEAD, -0.12, 0.12); part(fr, a, y + HEAD - 0.07, b, y + HEAD, -0.12, 0.12);
            if (n === 3 && use.leaf !== false) { const side = rooms[lab[v ? s * nx + run.t : run.t * nx + s]].kind !== 'corridor' ? 1 : -1; part(m.door, b - 0.12, y + 0.02, b - 0.07, y + HEAD - 0.09, side > 0 ? 0.1 : -1.3, side > 0 ? 1.3 : -0.1); part(m.steel, b - 0.16, y + 1, b - 0.12, y + 1.05, side > 0 ? 1.08 : -1.22, side > 0 ? 1.22 : -1.08); }
          }
          run = null;
        }
        if (!run && c) run = { t, c };
      }
    }
    this.lining(T, f, y, over, m, wallM);
    for (const s of this.stairs || []) this.flight(T, s, f, y, last, m, bx);
    // what is in the rooms
    for (const r of rooms) {
      if (!r?.cells.length || (r.hall && !r.every && f > r.floor && f < r.floor + r.tall)) continue;
      const tall = r.hall && !r.every && f === r.floor ? r.tall : 1, t = f + tall >= this.floors ? this.Y[this.floors] : this.Y[f + tall] - 0.3;
      furnish(this, T, r, f, y, t, bx, lights);
    }
    const g = new THREE.Group(); g.visible = false; const E = { scene: g }; T.emit(E); for (const q of E.prebuilt) { q.castShadow = false; q.geometry.computeBoundingSphere(); }
    this.B.scene.add(g); this.groups[f] = g;
    if (record) for (const [u, h, w, power = 1] of lights) { const [x, z] = this.world(u, w), pos = new THREE.Vector3(x, h, z); pos.home = this; pos.floor = f; this.level_.lightSpecs.push({ pos, src: { color: m.lamp, intensity: 9 * power, distance: 14 * Math.sqrt(power), decay: 1.4 } }); }
  }
  // what a room is used for on this storey
  use(r, f, use) {
    if (r.id === PUB) return 'corridor'; if (r.stair) return 'stairs'; if (r.at !== undefined) return r.through ? (r.size < 60 ? 'lobby' : 'common') : r.kind; if (r.kinds) return r.kinds[f];
    if (r.hall && !r.every) return f < r.floor ? r.below : r.kind;
    if (r.every) return r.kind;
    let h = Math.sin(r.id * 12.9898 + f * 78.233 + this.box[0]) * 43758.5453; h -= Math.floor(h); return use.pick(r.size, f, h, r.id, this.floors);
  }
  // the inner face of the outer walls, with the facade's windows in it
  lining(T, f, y, top, m, wallM) {
    wallM = m[looks[this.kind].lining] || wallM;
    const gone = ([x, , z]) => { const r = this.rooms[this.labelAt(x, z)]; return !!r && r.hall && !r.every && f > r.floor && f < r.floor + r.tall; };
    for (const ring of [this.pts, ...this.holes]) for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.15) continue;
      const I = frame(b, a), mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; let s = 1; // I looks into the room
      if (!inPoly(this.pts, mid[0] + I.nx * 0.3, mid[1] + I.nz * 0.3) || this.holes.some((h) => inPoly(h, mid[0] + I.nx * 0.3, mid[1] + I.nz * 0.3))) s = -1;
      const K = s > 0 ? I : frame(a, b);
      if (this.skip) { const c = [0.1, 0.5, 0.9].filter((q) => this.skip(K.x + K.rx * L * q + K.nx * 0.8, K.z + K.rz * L * q + K.nz * 0.8)).length; if (c === 3) continue; }
      const out = [0, L].map((u) => { const p = K.at(u + (u ? 0.25 : -0.25), 0, 0.25), q = K.at(u + (u ? 0.25 : -0.25), 0, 0.75); return this.raw(p[0], p[2]) && this.raw(q[0], q[2]); }); // does the wall go on round an outward corner?
      const u0 = out[0] ? -WALL : 0, u1 = out[1] ? L + WALL : L, cuts = f ? [] : this.doors.filter((d) => Math.abs((d.x - K.x) * K.nx + (d.z - K.z) * K.nz) < 0.35).map((d) => [(d.x - K.x) * K.rx + (d.z - K.z) * K.rz, d.w, d.h]).filter(([u]) => u > 0 && u < L).sort((p, q) => p[0] - q[0]);
      let u = u0; const from = f ? y - 0.01 : y - 0.2;
      for (const [c, w, h] of cuts) { K.quad(T, wallM, u, c - w / 2, from, top, WALL); K.quad(T, wallM, c - w / 2, c + w / 2, Math.min(top, y + h - 0.02), top, WALL); for (const q of [-1, 1]) K.box(T, m.frame, c + q * w / 2 - 0.05, c + q * w / 2 + 0.05, y, y + h, WALL, WALL + 0.05); K.box(T, m.frame, c - w / 2 - 0.05, c + w / 2 + 0.05, y + h - 0.05, y + h + 0.05, WALL, WALL + 0.05); u = c + w / 2; }
      K.quad(T, wallM, u, u1, from, top, WALL);
      if (!f || !gone(K.at(L / 2, 0, 0.9))) K.box(T, m.base, u0, cuts.length ? cuts[0][0] - cuts[0][1] / 2 : u1, y, y + 0.12, WALL, WALL + 0.03);
      for (const [x, z, y0, w, h, n, gx, gz] of this.wins) {
        if (gx * -K.nx + gz * -K.nz < 0.9 || Math.abs((x - K.x) * K.nx + (z - K.z) * K.nz) > 0.7) continue;
        const c = (x - K.x) * K.rx + (z - K.z) * K.rz, lo = Math.max(y0, y + 0.05), hi = Math.min(y0 + h, top - 0.05); if (c < 0.3 || c > L - 0.3 || hi - lo < 0.5) continue;
        const p = Math.max(c - w / 2, u0 + 0.1), q = Math.min(c + w / 2, u1 - 0.1); if (q - p < 0.3) continue;
        K.quad(T, m.night, p, q, lo, hi, WALL + 0.015);
        for (let k = 0; k <= n; k++) { const v = p + (q - p) * k / n; K.box(T, m.mull, v - 0.04, v + 0.04, lo, hi, WALL, WALL + 0.06); }
        for (const v of [lo, (lo + hi) / 2, hi - 0.05]) K.box(T, m.mull, p, q, v, v + 0.05, WALL, WALL + (v === lo ? 0.16 : 0.06));
      }
    }
  }
  raw(x, z) { return inPoly(this.pts, x, z) && !this.holes.some((h) => inPoly(h, x, z)); }
  // one storey of a staircase: up on the left, a landing at the back, on up on the right
  flight(T, s, f, y, last, m, bx) {
    const c = (a, b) => { const p = s.q === 0 ? [s.i + a, s.j + b] : s.q === 1 ? [s.i + b, s.j + 1 - a] : s.q === 2 ? [s.i + 1 - a, s.j + 1 - b] : [s.i + 1 - b, s.j + a]; return [this.u0 + p[0] * S, this.w0 + p[1] * S]; };
    const put = (mt, a0, y0, b0, a1, y1, b1, hard = true, occ = false) => { const [p, q] = [c(a0, b0), c(a1, b1)], r = [Math.min(p[0], q[0]), y0, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y1, Math.max(p[1], q[1])]; bx(mt, ...r); if (hard) this.solid(...r, occ, 'tile'); };
    const { W, A, deep } = s, mid = W / 2, end = A + deep, land = end - 3;
    if (last) { // nothing further up: a rail across the foot of the next flight and along the well
      put(m.rail, 0, y + 0.95, A - 0.1, mid, y + 1.05, A + 0.05, false); for (let k = 0; k <= 6; k++) put(m.rail, k * mid / 6 - 0.03, y, A - 0.05, k * mid / 6 + 0.03, y + 0.95, A, false);
      const [p, q] = [c(0, A - 0.1), c(mid, A + 0.1)]; this.solid(Math.min(p[0], q[0]), y, Math.min(p[1], q[1]), Math.max(p[0], q[0]), y + 1.1, Math.max(p[1], q[1]), false, 'metal');
      return;
    }
    const H = this.Y[f + 1] - y, n = Math.ceil(H / 2 / 0.27), run = (land - A) / (n - 1), h = H / 2;
    for (let k = 1; k < n; k++) { // (the landing is the n-th step)
      put(m.step, 0, y + k * h / n - 0.3, A + (k - 1) * run, mid - 0.1, y + k * h / n, A + k * run + 0.02);
      put(m.step, mid + 0.1, y + h + k * h / n - 0.3, land - k * run - 0.02, W, y + h + k * h / n, land - (k - 1) * run);
    }
    put(m.step, 0, y + h - 0.25, land, W, y + h, end);
    put(m.white, mid - 0.1, y, A, mid + 0.1, y + H, land, true, true); // the wall between the flights
    if (!f) put(m.white, mid + 0.1, y, A + 0.02, W, y + H - 0.35, A + 0.25, true, true); // and the cupboard under the stairs
put(m.strip, mid - 0.8, y + h + 2.05, end - 0.05, mid + 0.8, y + h + 2.15, end - 0.01, false);
  }

  // ------------------------------------------------------------ coming and going
  *work() {
    this.plan(); yield;
    for (let f = 0; f < this.floors; f++) { this.storey(f, true); yield; }
  }
  *redraw() { for (let f = 0; f < this.floors; f++) { this.storey(f, false); yield; } }
  finish() { if (this.job) { while (!this.job.next().done); this.job = null; this.stage = 2; } }
  start(l) { this.level_ = l; this.B = l.B; this.grid = l.grid; this.job = this.built ? this.redraw() : this.work(); this.built = true; this.stage = 1; }
  drop() { for (const g of this.groups) { g.traverse((o) => o.geometry?.dispose()); this.B.scene.remove(g); } this.groups = []; this.stage = 0; }
}

// the building this point is inside of
export function insideOf(x, z, y) { for (const h of houses) if (h.has(x, z, y)) return h; return null; }

// Keeps the layout of the nearest buildings ready and shows only what can be seen
export function keeper() {
  let was = null, sun = null, k = 0, kk = 0, lift = 1.15;
  return {
    houses, looks,
    reset() { was = null; },
    update(dt, l) {
      const { x, y, z } = l.pos, here = insideOf(x, z, y);
      for (const h of houses) {
        const d = h.away(x, z), door = h.doors.reduce((a, q) => Math.min(a, Math.hypot(q.x - x, q.z - z)), 1e9);
        if (!h.stage && d < 45 && (door < 26 || h === here) && !houses.some((o) => o.job && o !== h)) h.start(l);
        if (h.job) { if (h === here || door < 4) h.finish(); else if (h.job.next().done) { h.job = null; h.stage = 2; } }
        if (h.stage === 2 && d > 90) h.drop();
        if (h.fake) h.fake.visible = !(h.stage === 2 && (h === here || (!here && door < (h.reach || 26))));
        if (h.stage !== 2) continue;
        const f = h.level(y), r = h === here && h.rooms[h.labelAt(x, z, y)], tall = r && r.hall && !r.every, well = h === here && (h.stairs || []).some((s) => { const p = s.at(3, 6), q = h.world(h.u0 + p[0] * S, h.w0 + p[1] * S); return Math.hypot(q[0] - x, q[1] - z) < 13; });
        h.groups.forEach((g, i) => { g.visible = h === here ? tall || !!(r && r.group && r.group !== 'x' && h.floors < 4) || Math.abs(i - f) < (well ? 2 : 1) : !here && (h.fake ? door < (h.reach || 26) : i === 0 && door < 18); });
      }
      // indoors the moon does not reach the floor, and the lamps are reflected from all sides
      sun ??= [l.moon.intensity, l.hemi.intensity]; k += Math.sign((here ? 1 : 0) - k) * Math.min(Math.abs((here ? 1 : 0) - k), dt * 3);
      if (here) lift = here.lift || 1.15; // raw concrete swallows the light, and the hall is deep
      if (k !== kk) { kk = k; l.moon.intensity = sun[0] * (1 - k); l.hemi.intensity = sun[1] + (lift - sun[1]) * k; }
      if (here !== was) { was = here; if (here && l.state === 'play') ui.toast(here.name, 1800); }
    },
  };
}
