// Inside West Union (the Richard H. Brodhead Center), after Grimshaw's floor plans, section and photographs of 2016.
//
// Three stone ranges of 1931 stand round a new glass core: the Great Hall to the north, the Cambridge Inn towards Abele
// Quad and the student-life wing to the south. An "interior street" under a skylight runs between them and the core, which
// is ringed by food stalls below and hung with cedar shelves above. Blackened-steel portals two metres deep cut through the
// old walls; glass bridges cross to balconies among the roof trusses.
//   garden level   the pub under the Great Hall, the bakery and its seats behind the glass, washrooms, kitchen, meeting rooms
//   plaza level    JB's and the Skillet in the Great Hall, Ginger + Soy and the sushi bar in the Cambridge Inn, Il Forno,
//                  Tandoor, Farmstead and Sprout round the core, the Cafe and the fireplace in the south wing, the tower hall
//   second floor   the Chef's Kitchen, the balconies, lounges and meeting rooms, a lounge over the arches
//   third floor    the Commons and its terrace; a bridge to the rooms under the south roof and in the tower
//
// Places are read off the plans (x, z in campus metres). Ceiling heights follow the old windows, which keep the storeys a
// little taller than the section draws them. What hangs on the walls of the meeting rooms, and the back kitchens, are guesses.
import * as THREE from 'three';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { addElevator } from '../elevator.js';
import { octagon } from './gothic.js';
import { M } from './rooms.js';
import { houses } from './interiors.js';
import { HandHouse, Kit, shellTools } from './bryaninside.js';

export const G0 = -4.28, P0 = 0.12, S0 = 4.42, T0 = 8.72;
export const RX = -96.9, HX = -100.9, LX = -94.1, Z0 = 114.87, Z1 = 134.7;    // the glass room upstairs, the glass front, the doors, the core
const TH = 0.35, CORE = [-89, 114.87, -57.5, 134.7];                           // the second floor of the core
const inR = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3];
// openings through the old walls, by the plans: [from, to] along x (Great Hall, south wing) or z (Cambridge Inn)
const HALLGAPS = [[-91.9, -89.8], [-88.1, -85.9], [-84.1, -82], [-80.2, -78.1], [-76.4, -74.2], [-72.5, -70.3], [-66.2, -64], [-62, -59.8], [-57.7, -55.7]];
const WINGGAPS = [[-91.8, -89.8], [-88.1, -85.9], [-84.1, -82], [-80.2, -78.1], [-76.4, -74.2], [-68, -65.9], [-63.9, -61.7], [-59.5, -55.7]];
const INNGAPS = [[110.1, 111.8], [114, 115.7], [117.9, 119.7], [122, 123.8], [126, 127.8], [130, 131.8], [133.9, 135.8]];
const LIFTHOLE = [-73.72, 128, -71.4, 130.4], WELLSTAIR = [-73.7, 121, -69.2, 125.1], NSTAIR = [-80.9, 110.05, -77.3, 111.95], SSTAIR = [-80.9, 137.65, -77.3, 139.6];
const FIRE = [-61.3, 149.4, -57.7, 153.4], HELV = '600 56px Helvetica, Arial, sans-serif';

let q_ = null;
const stripes = (base, gap, n = 8) => { // timber battens over a dark ground
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d'); g.fillStyle = gap; g.fillRect(0, 0, 128, 256); let s = 9; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const l = 0.86 + r() * 0.2, y = i * 256 / n; g.fillStyle = `rgb(${base.map((v) => Math.min(255, Math.round(v * l))).join()})`; g.fillRect(0, y, 128, 256 / n * 0.72); g.fillStyle = 'rgba(60,25,5,.16)'; for (let k = 0; k < 5; k++) g.fillRect(0, y + r() * 22, 128, 1); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12 });
};
const W = () => (q_ ||= {
  slat: stripes([196, 132, 82], '#3a2416'), slatc: stripes([206, 148, 92], '#4a3220', 12), cedar: surface('oakgrain', { color: '#f0b478', scale: 1, emissive: '#7a4a1e', emissiveIntensity: 0.22 }), steel: mat('#3d454b', { roughness: 0.5, metalness: 0.35 }), black: mat('#363b40', { roughness: 0.42, metalness: 0.45 }),
  street: surface('flagstone', { color: '#767c82' }), terrazzo: surface('marble', { color: '#d8cfba', scale: 0.5 }), plaster: mat('#efebe1', { roughness: 0.95 }), truss: surface('oakgrain', { color: '#8a4f2c', scale: 1, emissive: '#3a1a0a', emissiveIntensity: 0.25 }), roofb: surface('planks', { color: '#8a5030', scale: 1.4, emissive: '#3a1c0c', emissiveIntensity: 0.3 }), corbel: surface('plaster', { color: '#cfc4ae', scale: 1.2 }),
  oak: surface('oakgrain', { color: '#f2cc98', scale: 1 }), redwood: surface('planks', { color: '#a8422e', scale: 0.9 }), barn: surface('planks', { color: '#a89884', scale: 0.8 }), pale: surface('planks', { color: '#e8e0d0', scale: 0.5 }), moss: mat('#4f8a2e', { roughness: 1 }), lime: mat('#a4c02c', { roughness: 0.6 }), marble: surface('marble', { color: '#eceae4', scale: 0.8 }), inox: mat('#b9bec2', { roughness: 0.28, metalness: 0.75 }),
  yellow: mat('#d8b11c', { roughness: 0.6 }), red: mat('#b3242a', { roughness: 0.6 }), white: mat('#ecebe6', { roughness: 0.6 }), sofa: mat('#c9cdb8', { roughness: 0.95 }), grey: mat('#8c9298', { roughness: 0.9 }), navy: mat('#1f3a68', { roughness: 0.9 }), leather: mat('#4a2c22', { roughness: 0.55 }), rug: mat('#4b4a5c', { roughness: 1 }), blue: surface('ybrick', { color: '#31598f' }), copper: mat('#b8693a', { roughness: 0.3, metalness: 0.7 }), brass: mat('#b48a3e', { roughness: 0.35, metalness: 0.7 }),
  india: mat('#d2622a', { roughness: 0.6 }), teal: mat('#1f7f86', { roughness: 0.6 }), leaf: mat('#4d8a3a', { roughness: 0.9 }), leaf2: mat('#76a848', { roughness: 0.9 }), fire: glow('#ff8a2a', 3.2), ember: glow('#ff4a12', 2), coal: mat('#1c1512', { roughness: 1 }), warm: glow('#ffd69a', 2), disc: glow('#fff0d2', 2.4), screen: glow('#9fc4ff', 0.9), food: ['#c8402c', '#e0a030', '#6a9a34', '#d8c080', '#8a4a28', '#e8e0c8'].map((c) => mat(c, { roughness: 0.8 })),
  frost: new THREE.MeshStandardMaterial({ color: '#dfecef', transparent: true, opacity: 0.62, roughness: 0.5, emissive: '#cfe2e6', emissiveIntensity: 0.18, depthWrite: false, side: THREE.DoubleSide }), rail: new THREE.MeshStandardMaterial({ color: '#c4d8dc', transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.4, depthWrite: false, side: THREE.DoubleSide }), chalk: mat('#22282a', { roughness: 0.9 }), stone: surface('dukestone', { color: '#e4d8c4', variation: 0.3 }), concrete: mat('#8f8f8a', { roughness: 0.7 }), felt: mat('#5c6a48', { roughness: 1 }),
});

export class WestInside extends HandHouse {
  constructor(B, zones, doors, wins) {
    super();
    Object.assign(this, { B, zones, name: 'Brodhead Center, West Union', kind: 'west', doors, wins, groups: [], stage: 0, stairs: [], lift: 1.95, reach: 12, floors: 4, Y: [G0, P0, S0, T0], parts: [shell, core, garden, plaza, wing, second, third], rx: 1, rz: 0, u0: 0, w0: 0, nx: 0, lab: [] });
    this.box = [-115.2, 99.2, -35.34, 155.93]; this.rooms = [null, null, { id: 2, hall: true, size: 900, cells: [] }]; houses.push(this);
    addElevator(B, { x: -72.62, z: 129.2, rot: -Math.PI / 2, w: 1.9, d: 1.9, name: 'The elevator', speed: 1.7, start: 1, shaft: mat('#4a5157', { roughness: 0.6, metalness: 0.3 }), stops: [{ y: G0, label: 'Garden level' }, { y: P0, label: 'Plaza level' }, { y: S0, label: 'Second floor' }, { y: T0, label: 'The Commons' }], storeyAt: (y) => (y < -2 ? '0' : y < 2.4 ? '1' : y < 6.6 ? '2' : '3') });
  }
  level(y) { return y < -2.2 ? 0 : y < 2.6 ? 1 : y < 6.9 ? 2 : 3; }
  has(x, z, y = null) {
    if (x < -115.4 || x > -35.3 || z < 99 || z > 156) return false; if (y === null) return this.zones.plaza(x, z);
    if (y < -5 || y > 12.6) return false; return y < -0.75 ? this.zones.garden(x, z) : y < 3.6 ? this.zones.plaza(x, z) : y < 8.2 ? this.zones.plaza(x, z) || inR([-115.3, 146.3, -103.3, 152.2], x, z) || inR([-103.5, 144.9, -98, 152.8], x, z) : this.zones.plaza(x, z) && !(x < RX);
  }
}

// ---------------------------------------------------------------- pieces on top of the kit
class West extends Kit {
  constructor(H) { super(H); this.w = W(); }
  // a face of a wall along x (at z) or along z (at x), seen from side d (+1 or -1), with its texture in metres
  face(mt, ax, at, a, b, y0, y1, d) {
    const p = ax === 'x' ? (d > 0 ? [[a, y0, at], [b, y0, at], [b, y1, at], [a, y1, at]] : [[b, y0, at], [a, y0, at], [a, y1, at], [b, y1, at]]) : d > 0 ? [[at, y0, b], [at, y0, a], [at, y1, a], [at, y1, b]] : [[at, y0, a], [at, y0, b], [at, y1, b], [at, y1, a]];
    const L = (b - a) / 1.2, v0 = y0 / 1.2, v1 = y1 / 1.2; this.T.poly(mt, p, [[0, v0], [L, v0], [L, v1], [0, v1]]);
  }
  under(mt, x0, z0, x1, z1, y) { this.T.poly(mt, [[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], [[0, x0 / 1.2], [0, x1 / 1.2], [(z1 - z0) / 1.2, x1 / 1.2], [(z1 - z0) / 1.2, x0 / 1.2]]); }
  // an old wall two metres thick: gaps are [from, to, sill, head], lined with blackened steel; mA towards the smaller coordinate
  thick(ax, lo, hi, a, b, y0, y1, gaps, mA, mB, jamb = this.w.black) {
    const X = ax === 'x', B = (p, u, v, y, h) => (X ? [u, y, p, v, h] : [p, y, u, h, v]); void B;
    for (const [u, v, p, q] of shellTools.around(a, b, y0, y1, gaps)) { if (mA) this.face(mA, ax, lo, u, v, p, q, -1); if (mB) this.face(mB, ax, hi, u, v, p, q, 1); if (X) this.H.solid(u, p, lo, v, q, hi, true); else this.H.solid(lo, p, u, hi, q, v, true); }
    const o = X ? 'z' : 'x'; for (const [u, v, p, q] of gaps) { // the lining, and a thin frame proud of the plaster
      this.face(jamb, o, u, lo, hi, p, q, 1); this.face(jamb, o, v, lo, hi, p, q, -1); if (X) { this.under(jamb, u, lo, v, hi, q); this.flat(this.w.street, u, lo, v, hi, p + 0.004); } else { this.under(jamb, lo, u, hi, v, q); this.flat(this.w.street, lo, u, hi, v, p + 0.004); }
      for (const [s, e] of [[lo, -1], [hi, 1]]) { const f = (c, d, y, h) => (X ? this.box(jamb, c, y, Math.min(s, s + e * 0.05), d, h, Math.max(s, s + e * 0.05)) : this.box(jamb, Math.min(s, s + e * 0.05), y, c, Math.max(s, s + e * 0.05), h, d)); f(u - 0.07, u, p, q + 0.07); f(v, v + 0.07, p, q + 0.07); f(u, v, q, q + 0.07); }
    }
  }
  // glass balustrade with a steel rail, along x or z
  guard(x0, z0, x1, z1, y, h = 1.05) {
    const X = z0 === z1, L = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 1.7)), t = 0.025;
    this.T.poly(this.w.rail, [[x0, y + 0.06, z0], [x1, y + 0.06, z1], [x1, y + h - 0.04, z1], [x0, y + h - 0.04, z0]]); this.box(this.w.inox, x0 - (X ? 0 : t), y + h - 0.04, z0 - (X ? t : 0), x1 + (X ? 0 : t), y + h, z1 + (X ? t : 0));
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; this.box(this.w.steel, x - 0.02, y - 0.12, z - 0.02, x + 0.02, y + h - 0.04, z + 0.02); }
    this.H.solid(x0 - 0.05, y - 0.1, z0 - 0.05, x1 + 0.05, y + h, z1 + 0.05, false, 'metal');
  }
  // a bridge of frosted glass between steel beams
  bridge(x0, z0, x1, z1, y, alongZ, rails = [1, 1]) {
    this.T.poly(this.w.frost, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]); this.H.solid(x0, y - 0.25, z0, x1, y, z1, false, 'tile');
    const e = alongZ ? [[x0, z0, x0, z1], [x1, z0, x1, z1]] : [[x0, z0, x1, z0], [x0, z1, x1, z1]]; for (const [i, [a, b, c, d]] of e.entries()) { this.box(this.w.steel, a - (alongZ ? 0.06 : 0), y - 0.34, b - (alongZ ? 0 : 0.06), c + (alongZ ? 0.06 : 0), y - 0.02, d + (alongZ ? 0 : 0.06)); if (rails[i]) this.guard(a, b, c, d, y); }
    const L = alongZ ? z1 - z0 : x1 - x0; for (let u = 0.6; u < L; u += 0.6) alongZ ? this.box(this.w.steel, x0, y - 0.1, z0 + u - 0.012, x1, y + 0.003, z0 + u + 0.012) : this.box(this.w.steel, x0 + u - 0.012, y - 0.1, z0, x0 + u + 0.012, y + 0.003, z1);
  }
  // open steps between steel strings; d is the way it climbs, glass on either side
  steps(x, z, d, w, run, y0, y1, sides = [1, 1], tread = this.w.frost) {
    const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d], S = [-D[1], D[0]], n = Math.ceil((y1 - y0) / 0.275), h = (y1 - y0) / n, P = (a, p, y) => [x + D[0] * a + S[0] * p, y, z + D[1] * a + S[1] * p], L = (n - 1) * run;
    for (let k = 1; k < n; k++) { const a = P((k - 1) * run, -w / 2, 0), b = P(k * run + 0.03, w / 2, 0), y = y0 + k * h, r = [Math.min(a[0], b[0]), Math.min(a[2], b[2]), Math.max(a[0], b[0]), Math.max(a[2], b[2])]; this.box(tread, r[0], y - 0.045, r[1], r[2], y, r[3]); const e = P((k - 1) * run + 0.02, -w / 2, 0), f = P((k - 1) * run + 0.05, w / 2, 0); this.box(this.w.steel, Math.min(e[0], f[0]), y - 0.05, Math.min(e[2], f[2]), Math.max(e[0], f[0]), y + 0.004, Math.max(e[2], f[2])); this.H.solid(r[0], Math.max(y0, y - 0.4), r[1], r[2], y, r[3], false, 'tile'); }
    for (const s of [-1, 1]) { const c = s * (w / 2 + 0.04); this.beam(this.w.steel, P(0, c, y0 - 0.1), P(L, c, y1 - h - 0.1), 0.03, 0.34); if (!sides[(s + 1) / 2]) continue; const a = P(0, c, y0 + 0.25), b = P(L, c, y1 - h + 0.25); this.T.poly(this.w.rail, [a, b, [b[0], b[1] + 0.95, b[2]], [a[0], a[1] + 0.95, a[2]]]); this.beam(this.w.inox, [a[0], a[1] + 0.95, a[2]], [b[0], b[1] + 0.95, b[2]], 0.025, 0.045);
      for (let k = 1; k < n; k++) { const p = P((k - 1) * run, c, 0), q = P(k * run, c, 0); this.H.solid(Math.min(p[0], q[0]) - 0.04, Math.max(y0, y0 + k * h - 0.3), Math.min(p[2], q[2]) - 0.04, Math.max(p[0], q[0]) + 0.04, y0 + k * h + 1.05, Math.max(p[2], q[2]) + 0.04, false, 'metal'); } }
    return L;
  }
  // up one lane, round on a landing, back on the other: from the line at (x, z); lanes at offsets a and b to its side
  dogleg(x, z, d, w, run, y0, y1, first, half, deep = 1.4, tread = this.w.frost, outer = 1) {
    const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d], S = [-D[1], D[0]], back = { n: 's', s: 'n', e: 'w', w: 'e' }[d], m = (y0 + y1) / 2, c = (w + 0.16) / 2, at = (a, p) => [x + D[0] * a + S[0] * p, z + D[1] * a + S[1] * p];
    const [x1, z1] = at(0, first * c), L = this.steps(x1, z1, d, w, run, y0, m, first > 0 ? [1, outer] : [outer, 1], tread), e = L + 0.02, [a, b] = [at(e, -w - 0.1), at(e + deep, w + 0.1)], r = [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])];
    this.box(tread === this.w.frost ? this.w.steel : this.m.step, r[0], m - 0.14, r[1], r[2], m, r[3]); this.H.solid(r[0], m - 0.25, r[1], r[2], m, r[3], false, 'tile'); if (half) { const [p, q] = [at(e + deep, -w - 0.1), at(e + deep, w + 0.1)]; this.guard(Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]), Math.max(p[1], q[1]), m); for (const s of [-1, 1]) { const [u, v] = [at(e, s * (w + 0.1)), at(e + deep, s * (w + 0.1))]; this.guard(Math.min(u[0], v[0]), Math.min(u[1], v[1]), Math.max(u[0], v[0]), Math.max(u[1], v[1]), m); } }
    const [x2, z2] = at(L, -first * c); this.steps(x2, z2, back, w, run, m, y1, first > 0 ? [1, outer] : [outer, 1], tread); return L + deep;
  }
  pendant(x, y, z, top, kind = 'can') { this.box(this.w.steel, x - 0.008, y, z - 0.008, x + 0.008, top, z + 0.008); if (kind === 'can') { octagon(this.T, this.w.steel, x, z, 0.1, y - 0.42, y, 0.1, this.w.steel); this.under(this.w.disc, x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.425); } else { octagon(this.T, kind === 'brass' ? this.w.brass : this.w.black, x, z, 0.2, y - 0.24, y, 0.05); this.under(this.w.disc, x - 0.13, z - 0.13, x + 0.13, z + 0.13, y - 0.235); } }
  // the cedar shelves hung round the core: bays between steel posts, some of shelves, some open with a trough of herbs
  lattice(ax, at, a, b, d, y0, y1, open = []) {
    const n = Math.round((b - a) / 1.56), s = (b - a) / n, c = this.w.cedar, put = (mt, u, v, lo, hi, p, q) => { const e = [at + d * p, at + d * q].sort((i, j) => i - j); ax === 'x' ? this.box(mt, u, lo, e[0], v, hi, e[1]) : this.box(mt, e[0], lo, u, e[1], hi, v); };
    for (let i = 0; i <= n; i++) { const u = a + i * s; put(this.w.steel, u - 0.06, u + 0.06, y0 - 0.35, y1 + 0.25, 0.02, 0.2); }
    for (let i = 0; i < n; i++) {
      const u = a + i * s + 0.12, v = a + (i + 1) * s - 0.12, way = open.some(([p, q]) => v > p && u < q), kind = (i * 5 + (i >> 1)) % 4, mid = (u + v) / 2; if (way) { frame_(u, v, S0 + 2.7, y1); shelves(u, v, S0 + 2.7, y1); frame_(u, v, y0, S0 - 0.4); shelves(u, v, y0, S0 - 0.4); continue; }
      const trough = (y) => { put(c, u, v, y, y + 0.3, 0.02, 0.42); for (let k = u + 0.08; k < v - 0.04; k += 0.13) { const h = 0.12 + this.rnd() * 0.3; put(this.rnd() < 0.5 ? this.w.leaf : this.w.leaf2, k - 0.05, k + 0.05, y + 0.28, y + 0.28 + h, 0.12, 0.34); } };
      if (kind === 0) { frame_(u, v, S0 + 0.1, y1); trough(S0 + 0.1); frame_(u, v, y0, S0); shelves(u, v, y0, S0); } else if (kind === 2) { frame_(u, v, y0, S0 - 0.5); shelves(u, v, y0 + 0.1, S0 - 0.5); frame_(u, v, S0 - 0.35, S0 + 1.9); trough(S0 - 0.35); frame_(u, v, S0 + 2.3, y1); shelves(u, v, S0 + 2.3, y1); } else { frame_(u, v, y0, y1); shelves(u, v, y0, S0 + (kind === 1 ? 0.9 : 1.3)); if (kind === 1) shelves(mid, v, S0 + 0.9, y1); else shelves(u, v, S0 + 2.6, y1); }
    }
    const self = this; void self;
    function frame_(u, v, lo, hi) { if (hi - lo < 0.3) return; for (const e of [u, v - 0.05]) put(c, e, e + 0.05, lo, hi, 0.02, 0.26); for (const e of [lo, hi - 0.05]) put(c, u, v, e, e + 0.05, 0.02, 0.26); }
    function shelves(u, v, lo, hi) { const m = (u + v) / 2; put(c, m - 0.02, m + 0.02, lo, hi, 0.04, 0.24); for (let y = lo + 0.2; y < hi - 0.1; y += 0.21) put(c, u, v, y, y + 0.028, 0.03, 0.25); }
  }
  // a run of serving counter along x or z, guests on side d: front, marble top, glass, dishes, a canopy with lamps, a name
  serve(ax, at, a, b, d, y, o = {}) {
    const w = this.w, X = ax === 'x', put = (mt, u, v, lo, hi, p, q, hard) => { const e = [at + d * p, at + d * q].sort((i, j) => i - j); X ? this.box(mt, u, lo, e[0], v, hi, e[1], hard) : this.box(mt, e[0], lo, u, e[1], hi, v, hard); };
    put(o.front || w.oak, a, b, y + 0.08, y + 0.94, -0.75, 0); put(w.black, a + 0.03, b - 0.03, y, y + 0.08, -0.72, -0.06); put(o.top || w.marble, a - 0.03, b + 0.03, y + 0.94, y + 1, -0.8, 0.06); if (X) this.H.solid(a, y, Math.min(at, at - d * 0.75), b, y + 1.02, Math.max(at, at - d * 0.75), false, 'wood'); else this.H.solid(Math.min(at, at - d * 0.75), y, a, Math.max(at, at - d * 0.75), y + 1.02, b, false, 'wood');
    if (o.glass !== false) { const u = a + 0.25, v = b - 0.9; if (v > u) { put(this.m.glassy, u, v, y + 1, y + 1.42, -0.14, -0.13); put(w.inox, u, v, y + 1.42, y + 1.45, -0.42, -0.1); for (let k = u + 0.25; k < v - 0.2; k += 0.46) { put(w.black, k - 0.19, k + 0.19, y + 1, y + 1.03, -0.62, -0.24); put(w.food[Math.floor(this.rnd() * 6)], k - 0.16, k + 0.16, y + 1.03, y + 1.09, -0.59, -0.27); } } put(w.black, b - 0.6, b - 0.25, y + 1, y + 1.34, -0.32, -0.28); put(w.screen, b - 0.57, b - 0.28, y + 1.05, y + 1.31, -0.281, -0.275); }
    if (o.moss) for (let u = a + 0.05; u < b - 0.05; u += 0.12) { const h = this.rnd(); put(h < 0.45 ? w.moss : w.pale, u, u + 0.11, y + 0.1 + (h < 0.45 ? this.rnd() * 0.3 : 0), y + 0.92 - (h < 0.45 ? this.rnd() * 0.3 : 0), 0, h < 0.45 ? 0.05 : 0.025); }
    if (o.tiles) for (let u = a + 0.04, i = 0; u < b - 0.15; u += 0.22, i++) for (let j = 0; j < 4; j++) put([w.india, w.teal, w.yellow, w.white][(i + j * 3) % 4], u, u + 0.2, y + 0.11 + j * 0.205, y + 0.3 + j * 0.205, 0, 0.015);
    if (o.lamps !== false) for (let u = a + 0.6; u < b - 0.3; u += 1.1) { const c = at - d * 0.38; this.pendant(X ? u : c, y + 2.35, X ? c : u, y + (o.high || 3.2), o.lamp || 'brass'); }
    if (o.name) { const c = o.at ?? (a + b) / 2, L = o.wide || Math.min(b - a - 0.2, 3.6), h = o.tall || 0.62, yy = y + (o.up || 2.55); put(o.board || w.barn, c - L / 2, c + L / 2, yy, yy + h, -0.32, 0.04); const f = X ? [c, at + d * 0.045] : [at + d * 0.045, c]; this.sign(o.name, o.bg || '#6b5c49', f[0], f[1], X ? (d > 0 ? 's' : 'n') : d > 0 ? 'e' : 'w', L - 0.12, h - 0.1, yy + 0.05, o.fg || '#f6efe0', o.font || HELV); }
  }
  // the kitchen line behind: a steel bench, ovens under a hood, shelves, menu boards. d is the way it looks
  line(ax, at, a, b, d, y, top, back = this.w.white, boards = true) {
    const w = this.w, X = ax === 'x', put = (mt, u, v, lo, hi, p, q) => { const e = [at + d * p, at + d * q].sort((i, j) => i - j); X ? this.box(mt, u, lo, e[0], v, hi, e[1]) : this.box(mt, e[0], lo, u, e[1], hi, v); };
    put(back, a, b, y, top, 0, 0.02); put(w.inox, a, b, y, y + 0.9, 0.02, 0.66); if (X) this.H.solid(a, y, Math.min(at, at + d * 0.66), b, y + 1.6, Math.max(at, at + d * 0.66), false, 'metal'); else this.H.solid(Math.min(at, at + d * 0.66), y, a, Math.max(at, at + d * 0.66), y + 1.6, b, false, 'metal');
    for (let u = a + 0.15, i = 0; u < b - 0.8; u += 0.95, i++) { if (i % 3 === 0) { put(w.black, u, u + 0.8, y + 0.12, y + 0.8, 0.66, 0.68); put(w.ember, u + 0.1, u + 0.7, y + 0.42, y + 0.46, 0.68, 0.685); put(w.black, u, u + 0.8, y + 0.9, y + 0.94, 0.08, 0.6); } else if (i % 3 === 1) { put(w.inox, u, u + 0.8, y + 0.9, y + 1.62, 0.05, 0.6); put(w.black, u + 0.08, u + 0.72, y + 1, y + 1.5, 0.6, 0.61); } else { for (let k = 0; k < 4; k++) put(w.food[(i + k) % 6], u + k * 0.2, u + k * 0.2 + 0.14, y + 0.9, y + 1.1, 0.2, 0.36); } }
    put(w.inox, a, b, y + 2.15, y + 2.65, 0.02, 0.85); if (boards) for (let u = a + 0.3; u < b - 1; u += 1.5) { put(w.chalk, u, u + 1.2, y + 2.72, Math.min(top - 0.05, y + 3.3), 0.1, 0.14); for (let r = 0; r < 4; r++) put(w.white, u + 0.1, u + 0.35 + this.rnd() * 0.6, y + 3.2 - r * 0.13, y + 3.22 - r * 0.13, 0.14, 0.142); }
  }
  // tables: tall ones with yellow stools, oak ones with chairs; al: along x
  table(x, z, y, al, L = 1.4, o = {}) {
    const w = this.w, h = o.tall ? 1.02 : 0.74, D = o.deep || 0.75, hx = al ? L / 2 : D / 2, hz = al ? D / 2 : L / 2; this.box(o.top || w.oak, x - hx, y + h - 0.05, z - hz, x + hx, y + h, z + hz);
    for (const s of [-1, 1]) { const u = (al ? hx : hz) - 0.14; al ? this.box(w.black, x + s * u - 0.03, y, z - hz + 0.08, x + s * u + 0.03, y + h - 0.05, z + hz - 0.08) : this.box(w.black, x - hx + 0.08, y, z + s * u - 0.03, x + hx - 0.08, y + h - 0.05, z + s * u + 0.03); }
    this.H.solid(x - hx, y, z - hz, x + hx, y + h, z + hz, false, 'wood'); const n = Math.max(1, Math.floor(L / 0.62)); for (const s of o.sides || [-1, 1]) for (let i = 0; i < n; i++) { const p = -L / 2 + (i + 0.5) * L / n, c = D / 2 + 0.22; this.chair(al ? x + p : x + s * c, al ? z + s * c : z + p, y, al ? (s > 0 ? 'n' : 's') : s > 0 ? 'w' : 'e', o.seat || w.yellow, o.tall); }
  }
  chair(x, z, y, d, mt, tall) { // looks towards d
    const w = this.w, h = tall ? 0.7 : 0.44, D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d], r = 0.2; this.box(mt, x - r, y + h, z - r, x + r, y + h + 0.05, z + r); const a = [x - D[0] * (r - 0.02), z - D[1] * (r - 0.02)], p = Math.abs(D[0]) ? [0.025, r] : [r, 0.025]; this.box(mt, a[0] - p[0], y + h + 0.05, a[1] - p[1], a[0] + p[0], y + h + (tall ? 0.24 : 0.4), a[1] + p[1]); for (const e of [-1, 1]) for (const f of [-1, 1]) this.box(w.oak, x + e * 0.16 - 0.015, y, z + f * 0.16 - 0.015, x + e * 0.16 + 0.015, y + h, z + f * 0.16 + 0.015);
  }
  sofa(x, z, y, d, L, mt = this.w.sofa, deep = 0.9) { // its back at (x, z), looking towards d
    const D = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[d], S = [-D[1], D[0]], put = (m, a, b, lo, hi, p, q, hard) => { const u = [x + S[0] * a + D[0] * p, z + S[1] * a + D[1] * p], v = [x + S[0] * b + D[0] * q, z + S[1] * b + D[1] * q]; this.box(m, Math.min(u[0], v[0]), y + lo, Math.min(u[1], v[1]), Math.max(u[0], v[0]), y + hi, Math.max(u[1], v[1]), hard); };
    put(mt, -L / 2, L / 2, 0.08, 0.44, 0, deep, true); const n = Math.max(1, Math.round(L / 0.8)); for (let i = 0; i < n; i++) put(mt, -L / 2 + i * L / n + 0.015, -L / 2 + (i + 1) * L / n - 0.015, 0.44, 0.82, 0, 0.24); for (const s of [-L / 2, L / 2 - 0.16]) put(mt, s, s + 0.16, 0.44, 0.64, 0, deep);
  }
  round(x, z, y, r, h, mt = this.w.marble, seats = 0, seat = this.w.navy) { octagon(this.T, mt, x, z, r, y + h - 0.04, y + h, r, mt); octagon(this.T, this.w.black, x, z, 0.04, y, y + h - 0.04); octagon(this.T, this.w.black, x, z, r * 0.55, y, y + 0.03, r * 0.5, this.w.black); this.H.solid(x - r * 0.8, y, z - r * 0.8, x + r * 0.8, y + h, z + r * 0.8, false, 'wood'); for (let i = 0; i < seats; i++) { const d = ['w', 'n', 'e', 's'][i % 4], o = { w: [1, 0], n: [0, 1], e: [-1, 0], s: [0, -1] }[d]; this.chair(x + o[0] * (r + 0.26), z + o[1] * (r + 0.26), y, d, seat); } }
  door(ax, at, u, wd, y, name, d = 1, bg = '#2c3034') { // a glazed frame round an opening, its name beside it
    const j = this.w.steel, t = 0.13, h = 2.35; for (const s of [-1, 1]) { const e = u + s * wd / 2; ax === 'x' ? this.box(j, e - 0.04, y, at - t, e + 0.04, y + h, at + t) : this.box(j, at - t, y, e - 0.04, at + t, y + h, e + 0.04); } ax === 'x' ? this.box(j, u - wd / 2, y + h, at - t, u + wd / 2, y + h + 0.08, at + t) : this.box(j, at - t, y + h, u - wd / 2, at + t, y + h + 0.08, u + wd / 2);
    if (name) { const v = u + wd / 2 + 0.62, f = ax === 'x' ? [v, at + d * 0.125] : [at + d * 0.125, v]; this.sign(name, bg, f[0], f[1], ax === 'x' ? (d > 0 ? 's' : 'n') : d > 0 ? 'e' : 'w', 0.95, 0.2, y + 1.55, '#f4f2ea', HELV); }
  }
  // the old windows from within, on a lining at `at`
  windows(ax, at, a, b, y0, y1, nx, nz, reach = 1.2) {
    const m = this.m, X = ax === 'x', d = X ? -nz : -nx, put = (mt, u, v, lo, hi, e) => (X ? this.box(mt, u, lo, Math.min(at, at + d * e), v, hi, Math.max(at, at + d * e)) : this.box(mt, Math.min(at, at + d * e), lo, u, Math.max(at, at + d * e), hi, v));
    for (const [x, z, y, w, h, n, gx, gz] of this.H.wins) { if (gx * nx + gz * nz < 0.9) continue; const off = X ? z - at : x - at, c = X ? x : z; if (Math.abs(off) > reach || c - w / 2 < a || c + w / 2 > b) continue; const lo = Math.max(y, y0 + 0.2), hi = Math.min(y + h, y1 - 0.1); if (hi - lo < 0.6) continue;
      put(m.night, c - w / 2, c + w / 2, lo, hi, 0.012); put(this.w.corbel, c - w / 2 - 0.16, c - w / 2, lo - 0.1, hi + 0.12, 0.06); put(this.w.corbel, c + w / 2, c + w / 2 + 0.16, lo - 0.1, hi + 0.12, 0.06); put(this.w.corbel, c - w / 2, c + w / 2, hi, hi + 0.12, 0.06); put(this.w.corbel, c - w / 2 - 0.2, c + w / 2 + 0.2, lo - 0.14, lo, 0.18);
      for (let i = 1; i < n; i++) put(this.w.corbel, c - w / 2 + i * w / n - 0.04, c - w / 2 + i * w / n + 0.04, lo, hi, 0.05); for (let v = lo + 0.5; v < hi - 0.2; v += 0.5) put(this.w.black, c - w / 2, c + w / 2, v, v + 0.012, 0.022); }
  }
  // an open timber roof over [x0, z0, x1, z1]: boards, purlins, and arched trusses on stone corbels
  timberRoof([x0, z0, x1, z1], alongX, eave, ridge, gap, posts = null) {
    const w = this.w, c = alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, r = alongX ? (z1 - z0) / 2 : (x1 - x0) / 2, a = alongX ? x0 : z0, b = alongX ? x1 : z1, P = (u, s, y) => (alongX ? [u, y, c + s * r] : [c + s * r, y, u]), both = (mt, p) => { this.T.poly(mt, p); this.T.poly(mt, [...p].reverse()); };
    for (const s of [-1, 1]) { both(w.roofb, [P(a, s, eave), P(b, s, eave), P(b, 0, ridge), P(a, 0, ridge)]); for (const k of [0.25, 0.5, 0.75]) { const y = eave + (ridge - eave) * k - 0.14; this.beam(w.truss, P(a, s * (1 - k), y), P(b, s * (1 - k), y), 0.07, 0.13); } for (let u = a + 0.4; u < b; u += 0.75) this.beam(w.truss, P(u, s, eave - 0.08), P(u, 0, ridge - 0.08), 0.035, 0.07); }
    this.beam(w.truss, P(a, 0, ridge - 0.3), P(b, 0, ridge - 0.3), 0.08, 0.26); const n = Math.round((b - a) / gap), U = posts || Array.from({ length: n + 1 }, (_, i) => a + 0.25 + i * (b - a - 0.5) / n);
    for (const u of U) { const lo = eave - 1.9, A = Array.from({ length: 11 }, (_, i) => { const t = -1 + i / 5, y = lo + (ridge - 1.55 - lo) * (1 - Math.abs(t) ** 2.6); return [t * 0.95, y]; }); for (let i = 0; i < 10; i++) { const p = P(u, A[i][0], A[i][1]), q = P(u, A[i + 1][0], A[i + 1][1]); arch(this, p, q); }
      for (const s of [-1, 1]) { this.beam(w.truss, P(u, s * 0.98, eave - 0.28), P(u, 0, ridge - 0.32), 0.1, 0.26); const o = P(u, s * 0.95, 0); octagon(this.T, w.truss, o[0], o[2], 0.12, lo, eave - 0.1); octagon(this.T, w.corbel, o[0], o[2], 0.1, lo - 0.45, lo, 0.26); for (const t of [0.62, 0.34]) { const p = P(u, s * t, 0), y = lo + (ridge - 1.55 - lo) * (1 - t ** 2.6); this.box(w.truss, p[0] - 0.06, y, p[2] - 0.06, p[0] + 0.06, eave + (ridge - eave) * (1 - t) - 0.1, p[2] + 0.06); } } this.beam(w.truss, P(u, -0.42, eave + (ridge - eave) * 0.56), P(u, 0.42, eave + (ridge - eave) * 0.56), 0.08, 0.2); }
    function arch(k, p, q) { const e = 0.09, f = (o, t, h) => (alongX ? [o[0] + t, o[1] + h, o[2]] : [o[0], o[1] + h, o[2] + t]); for (const t of [-e, e]) both(w.truss, [f(p, t, -0.14), f(q, t, -0.14), f(q, t, 0.14), f(p, t, 0.14)]); for (const h of [-0.14, 0.14]) both(w.truss, [f(p, -e, h), f(q, -e, h), f(q, e, h), f(p, e, h)]); }
  }
  slatCeil(x0, z0, x1, z1, y) { this.under(this.w.slatc, x0, z0, x1, z1, y); }
  spots(x0, z0, x1, z1, y, gap, power, floor, every = 3) { const nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap)); let n = 0; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz; octagon(this.T, this.w.black, x, z, 0.1, y - 0.05, y, 0.1); this.under(this.w.disc, x - 0.07, z - 0.07, x + 0.07, z + 0.07, y - 0.052); if (n++ % every === 0) this.lamp(x, y - 0.5, z, power, floor); } }
}
const part = (fn) => (k) => { Object.setPrototypeOf(k, West.prototype); k.w = W(); fn(k); };

// ---------------------------------------------------------------- floors, old walls and their linings, the old roofs
const shell = part((k) => {
  const { w, m } = k;
  // garden level
  k.slab(G0, [[-100.85, 114.95, -94, 133.86], [-94, 110, -80.5, 139.75], [-80.5, 110, -53.9, 139.75]], [LIFTHOLE], w.street, null, 0.3); k.slab(G0, [[-100.75, 99.5, -69.6, 108]], [], w.concrete, null, 0.3); k.slab(G0, [[-98, 141.7, -77.5, 153.55], [-97.95, 153.55, -89.8, 155.6]], [], m.grey, null, 0.3);
  // plaza level: slate in the street, terrazzo in the old halls
  const HOLES = [NSTAIR, SSTAIR, LIFTHOLE, WELLSTAIR]; k.slab(P0, [[LX + 0.1, 110, -53.9, 139.75]], HOLES, w.street, m.ceil, TH); k.slab(P0, [[-100.75, 99.5, -35.7, 108], [-52.4, 108, -41.5, 141]], [], w.terrazzo, m.ceil, TH); k.slab(P0, [[-98, 141.7, -41.55, 153.55], [-97.95, 153.55, -89.8, 155.6], [-53.8, 153.55, -41.55, 154.35]], [], w.terrazzo, m.ceil, TH);
  // second floor
  k.slab(S0, [CORE], [LIFTHOLE, WELLSTAIR], w.street, null, TH); k.slatCeil(CORE[0], CORE[1], CORE[2], CORE[3], S0 - TH); k.slab(S0, [[-98, 141.7, -51.65, 153.55], [-97.95, 153.55, -89.8, 155.6]], [FIRE], m.boards, null, TH); k.slab(S0, [[-103.2, 145.1, -98, 152.6], [-115.1, 146.5, -103.2, 151.95]], [], m.carpet, null, 0.1);
  // third floor
  k.slab(T0, [[HX + 0.2, Z0 + 0.1, -57.7, Z1 - 0.1]], [LIFTHOLE, WELLSTAIR], null, null, TH); k.flat(w.concrete, HX + 0.2, Z0 + 0.1, RX, Z1 - 0.1, T0 + 0.003); k.flat(m.boards, RX, Z0 + 0.1, LIFTHOLE[0], Z1 - 0.1, T0 + 0.003); k.flat(m.boards, LIFTHOLE[0], Z0 + 0.1, -69.2, 121, T0 + 0.003); k.flat(m.boards, LIFTHOLE[0], 125.1, -69.2, 128, T0 + 0.003); k.flat(m.boards, LIFTHOLE[0], 130.4, -69.2, Z1 - 0.1, T0 + 0.003); k.slatCeil(HX + 0.2, Z0 + 0.1, LIFTHOLE[0], Z1 - 0.1, T0 - TH); k.slatCeil(-71.4, Z0 + 0.1, -57.7, Z1 - 0.1, T0 - TH); k.box(w.steel, HX + 0.15, T0 - TH - 0.02, Z0, -57.6, T0 - 0.01, Z0 + 0.12); k.box(w.steel, HX + 0.15, T0 - TH - 0.02, Z1 - 0.12, -57.6, T0 - 0.01, Z1);

  // the Great Hall's wall: nine tall steel portals, a door to the pub below
  const tall = HALLGAPS.map(([a, b]) => [a, b, P0, 7.4]); k.thick('x', 108, 110, LX, -52.4, P0 - 0.01, 8.05, tall, w.plaster, w.slat); k.thick('x', 108, 110, LX, -69, G0 - 0.1, P0 - 0.02, [[-91.9, -89.8, G0, G0 + 2.7]], w.stone, w.stone); k.face(w.plaster, 'x', 108, LX, -52.4, 8.05, 8.7, -1);
  k.face(w.plaster, 'x', 108, -100.7, LX, P0 - 0.2, 8.7, -1); k.face(w.plaster, 'x', 108, -52.4, -35.8, P0 - 0.2, 8.7, -1); k.H.solid(-100.9, G0, 108, LX, 9, 108.5, true); k.H.solid(-52.6, P0, 108, -35.4, 9, 108.9, true); k.H.solid(-53.9, P0, 108, -52.3, 9, 110.1, true);
  k.face(w.plaster, 'x', 99.6, -100.7, -35.8, P0 - 0.2, 8.7, 1); k.windows('x', 99.6, -100.7, -35.8, P0, 8.7, 0, -1); for (const [x, d] of [[-100.66, 1], [-35.8, -1]]) { k.face(w.plaster, 'z', x, 99.6, 108, P0 - 0.2, 14, d); k.windows('z', x, 99.6, 108, P0, 12.5, -d, 0); }
  for (const [a, b] of [[-100.7, LX], [-52.4, -35.8], [LX, -91.9], ...HALLGAPS.slice(1).map((g, i) => [HALLGAPS[i][1], g[0]]), [-55.7, -52.4]]) k.box(w.oak, a, P0, 107.94, b, P0 + 1.25, 108); k.box(w.oak, -100.7, P0, 99.6, -35.8, P0 + 1.25, 99.66);
  k.timberRoof([-100.7, 99.6, -35.8, 108], true, 8.7, 13.9, 5.4);
  // the pointed arch between its two halves, high over the balcony
  { const x = -69.2, both = (p) => { k.T.poly(w.plaster, p); k.T.poly(w.plaster, [...p].reverse()); }, A = [[2.1, S0 + 2.6], [2, S0 + 3.6], [1.5, S0 + 4.5], [0.8, S0 + 5.1], [0, S0 + 5.5]], y = (d) => 8.7 + (4.2 - d) * 5.2 / 4.2; for (const s of [-1, 1]) { both([[x, S0, 103.8 + s * 4.2], [x, S0, 103.8 + s * 2.1], [x, S0 + 2.6, 103.8 + s * 2.1], [x, 8.7, 103.8 + s * 4.2]]); for (let i = 0; i < 4; i++) both([[x, A[i][1], 103.8 + s * A[i][0]], [x, A[i + 1][1], 103.8 + s * A[i + 1][0]], [x, y(A[i + 1][0]), 103.8 + s * A[i + 1][0]], [x, y(A[i][0]), 103.8 + s * A[i][0]]]); both([[x, S0 + 2.6, 103.8 + s * 2.1], [x, y(2.1), 103.8 + s * 2.1], [x, 8.7, 103.8 + s * 4.2]]); k.H.solid(x - 0.1, S0, s < 0 ? 99.6 : 105.9, x + 0.1, 9, s < 0 ? 101.7 : 108, true); } }

  // the south wing's wall
  const low = [...WINGGAPS.map(([a, b]) => [a, b, P0, 3.75]), ...WINGGAPS.map(([a, b]) => [a, b, S0, S0 + 3])], below = [[-91.8, -89.8, G0, G0 + 2.7], [-84.1, -82, G0, G0 + 2.7]];
  k.thick('x', 139.75, 141.7, LX, -54, P0 - 0.01, 8.05, low, w.slat, w.plaster); k.thick('x', 139.75, 141.7, LX, -69, G0 - 0.1, P0 - 0.02, below, w.stone, w.plaster); k.face(w.plaster, 'x', 141.7, LX, -54, 8.05, 8.37, 1); for (const [a, b] of WINGGAPS) if (!(a > -76.5 && a < -74) && a !== -68) k.guard(a, 139.85, b, 139.85, S0);
  k.face(w.plaster, 'x', 141.7, -98, LX, G0, 8.37, 1); k.H.solid(-98.2, G0, 140.05, LX, 8.4, 141.7, true);
  // the Cambridge Inn's wall, with two doors below and windows onto the bridges above
  k.thick('z', -53.9, -52.4, 110, 141, P0 - 0.01, 8.05, [[113.7, 115.8, P0, 3.1], [133.8, 135.9, P0, 3.1], ...INNGAPS.map(([a, b]) => [a, b, S0, S0 + 3])], w.slat, w.plaster); k.H.solid(-54, P0, 139.7, -41.4, 9, 142.55, true);
  for (const [a, b] of INNGAPS) if (a !== 117.9 && a !== 130) k.guard(-53.8, a, -53.8, b, S0);
  k.face(w.plaster, 'z', -52.4, 108, 141, 8.05, 8.5, 1); k.face(w.plaster, 'x', 108, -52.4, -43.9, P0, 12.6, 1); k.face(w.plaster, 'x', 141, -52.4, -41.5, P0, 12.6, -1);
  // the arcade in front of it: a low stone lounge, open to the Inn through pointed doors
  k.thick('z', -44.25, -43.85, 108, 141, P0 - 0.01, 4.45, [109.7, 113.95, 117.85, 121.85, 125.95, 129.95, 133.95].map((z) => [z + 0.1, z + 1.8, P0, 3.1]), w.plaster, w.stone, w.corbel); k.face(w.plaster, 'z', -43.85, 108, 141, 4.45, 8.5, -1); k.windows('z', -43.85, 108, 141, S0, 8.5, 1, 0, 3); k.under(m.ceil, -43.85, 108, -41.5, 141, 4.2); k.H.solid(-44, 4.2, 108, -41.4, 4.5, 141, true);
  k.face(w.stone, 'z', -41.5, 108.6, 137.5, P0, 4.2, -1); k.face(w.stone, 'z', -41.5, 139.7, 141, P0, 4.2, -1); k.face(w.stone, 'z', -41.5, 137.5, 139.7, 3.6, 4.2, -1); k.windows('z', -41.5, 108.6, 137.4, P0, 4.2, 1, 0); k.face(w.stone, 'x', 108.75, -43.85, -41.5, P0, 4.2, 1); k.face(w.stone, 'x', 140.95, -43.85, -41.5, P0, 4.2, -1);
  k.timberRoof([-52.4, 108, -43.85, 141], false, 8.5, 11.9, 4.1);

  // south wing: outer walls on every floor, plain ceilings
  const south = (y0, y1, a, b, door) => { const g = door.map(([c, wd]) => [c - wd / 2, c + wd / 2, P0, 3.4]); for (const [u, v, p, q] of shellTools.around(a, b, y0, y1, g)) k.face(w.plaster, 'x', 153.5, u, v, p, q, -1); k.windows('x', 153.5, a, b, y0, y1, 0, 1); };
  south(P0 - 0.2, 4.07, -89.75, -54, [[-71.685, 2.1], [-56.2, 1.3]]); south(S0, 8.37, -89.75, -54, []); k.face(m.white, 'x', 153.5, -88.7, -77.5, G0, -0.23, -1);
  for (const [y0, y1] of [[G0, -0.23], [P0, 4.07], [S0, 8.37]]) { k.face(w.plaster, 'x', 155.55, -97.9, -89.85, y0, y1, -1); if (y0 > -1) k.windows('x', 155.55, -97.9, -89.85, y0, y1, 0, 1, 1.4); k.face(w.plaster, 'z', -89.85, 153.5, 155.55, y0, y1, -1); if (y0 !== S0) k.face(w.plaster, 'z', -97.9, 141.7, 155.55, y0, y1, 1); }
  for (const [u, v, p, q] of shellTools.around(141.7, 155.55, S0, 8.37, [[147, 148.7, S0, S0 + 2.5]])) k.face(w.plaster, 'z', -97.9, u, v, p, q, 1);
  k.under(w.plaster, -98, 141.7, -61.4, 153.55, 8.37); k.under(w.plaster, -98, 153.55, -89.7, 155.6, 8.37); k.under(w.plaster, -61.4, 141.7, -41.55, 149.3, 8.37); k.under(w.plaster, -52.3, 149.3, -41.55, 154.35, 8.37); k.under(m.ceil, -98, 141.7, -51.65, 149.3, S0 - TH); k.under(m.ceil, -98, 149.3, -61.4, 153.55, S0 - TH); k.under(m.ceil, -98, 153.55, -89.7, 155.6, S0 - TH);
});

// ---------------------------------------------------------------- the core, from the garden to the roof
const core = part((k) => {
  const { w, m } = k, B1 = [-67.6, 117.6, -61.5, 132.1], B2 = [-73.7, 117.6, -69.2, 132.1], B3 = [-85.3, 117.6, -75.4, 132.1];
  // the bank of lifts and the stair, on every floor: a lobby at the north end, open towards the cross passage
  for (const [y, top] of [[G0, -0.23], [P0, 4.07], [S0, 8.37], [T0, 12.55]]) {
    k.wall('z', B2[2], 117.6, 132.1, y, top, w.white); k.wall('x', 117.6, B2[0], B2[2], y, top, w.white); k.wall('x', 132.1, B2[0], B2[2], y, top, w.white); k.wall('z', B2[0], 117.6, 132.1, y, top, w.white, [[118.2, 119.6, y + 2.3], [128.22, 130.18, y + 2.75]]); k.door('z', B2[0], 118.9, 1.4, y, 'Stairs', -1);
    k.wall('x', 125.2, B2[0], B2[2], y, top, w.white); for (const [z0, z1] of [[125.6, 127.8]]) { k.box(w.inox, B2[0] - 0.13, y, z0, B2[0] - 0.1, y + 2.3, z1); k.box(w.black, B2[0] - 0.135, y, (z0 + z1) / 2 - 0.01, B2[0] - 0.13, y + 2.3, (z0 + z1) / 2 + 0.01); } k.sign('Elevator', '#2c3034', B2[0] - 0.13, 129.2, 'w', 1, 0.2, y + 2.42, '#f4f2ea', HELV);
  }
  for (const [a, b] of [[G0, P0], [P0, S0], [S0, T0]]) { k.dogleg(-71.45, 121, 's', 1.7, 0.3, a, b, 1, 0, 1.7, m.step, 0); k.lamp(-71.4, a + 3.4, 119.4, 0.7, [G0, P0, S0].indexOf(a)); k.box(w.disc, -71.9, b - TH - 0.06, 119.1, -70.9, b - TH - 0.02, 119.3); } k.guard(-73.3, 121, -71.5, 121, T0); k.lamp(-71.4, 11.6, 119.4, 0.7, 3);
  // washrooms on three floors, a plant room above
  for (const [f, y, top] of [[0, G0, -0.23], [1, P0, 4.07], [2, S0, 8.37]]) {
    k.box(w.white, B1[0], y, B1[1], B1[2], top, 121.9, true, true); k.wall('z', B1[0], 121.9, 132.1, y, top, w.white, [[125.2, 126.3, y + 2.3], [127.6, 128.7, y + 2.3]]); k.wall('x', 126.95, B1[0], B1[2], y, top, w.white); k.wall('x', 132.1, B1[0], B1[2], y, top, w.white); k.wall('z', B1[2], 121.9, 132.1, y, top, w.white);
    k.room('bath', B1[0] + 0.05, 121.9, B1[2], 126.9, y, Math.min(top, y + 3.2), [[B1[0], 125.75, 1.1, 0]], 'tile', f); k.room('bath', B1[0] + 0.05, 127, B1[2], 132.1, y, Math.min(top, y + 3.2), [[B1[0], 128.15, 1.1, 0]], 'tile', f); k.door('z', B1[0], 125.75, 1.1, y, null); k.door('z', B1[0], 128.15, 1.1, y, null); k.sign('Restrooms', '#2c3034', B1[0] - 0.12, 126.95, 'w', 0.9, 0.2, y + 1.6, '#f4f2ea', HELV); for (const z of [124.4, 129.6]) k.under(m.ceil, B1[0], z - 2.5, B1[2], z + 2.5, Math.min(top, y + 3.2));
  }
  // the kitchens at its western end: closed on the plaza, open upstairs
  k.box(w.white, B3[0], P0, B3[1], B3[2], 4.07, B3[3], true, true); k.box(m.white, -80.5, G0, 117.4, -75.4, -0.23, 132.4, true, true);
  k.box(w.white, -81.6, S0, 117.6, -75.4, 8.37, 132.1, true, true); k.box(w.white, -84.4, T0, 117.6, -76.6, 12.55, 132.1, true, true); k.box(w.white, -69.2, T0, Z0 + 0.1, -57.75, 12.55, Z1 - 0.1, true, true);
  for (const [f, y, top] of [[0, G0, -0.23], [1, P0, 4.07], [2, S0, 8.37]]) for (const x of [-74.55, -68.4]) for (const z of [119.6, 124.8, 130.2]) { k.box(w.disc, x - 0.07, top - 0.05, z - 0.8, x + 0.07, top, z + 0.8); k.lamp(x, top - 0.5, z, 0.7, f); }
  // steel columns, the edge beam and the cedar round the second floor
  const [x0, z0, x1, z1] = CORE; for (const x of [-88.6, -82, -74.6, -65.8, -57.9]) for (const z of [z0 + 0.35, z1 - 0.35]) { k.box(w.steel, x - 0.12, P0, z - 0.09, x + 0.12, 8.37, z + 0.09, true); }
  for (const x of [-88.6, -57.9]) for (const z of [121.4, 128.2]) k.box(w.steel, x - 0.09, P0, z - 0.12, x + 0.09, 8.37, z + 0.12, true);
  k.box(w.steel, x0 - 0.02, S0 - TH - 0.04, z0 - 0.03, x1 + 0.02, S0 + 0.003, z0 + 0.06); k.box(w.steel, x0 - 0.02, S0 - TH - 0.04, z1 - 0.06, x1 + 0.02, S0 + 0.003, z1 + 0.03); k.box(w.steel, x0 - 0.03, S0 - TH - 0.04, z0, x0 + 0.06, S0 + 0.003, z1); k.box(w.steel, x1 - 0.06, S0 - TH - 0.04, z0, x1 + 0.03, S0 + 0.003, z1);
  k.lattice('x', z0, x0, x1, -1, 3.05, 8.05, [[-76.3, -74.3], [-65.8, -64.2]]); k.lattice('x', z1, x0, x1, 1, 3.05, 8.05, [[-76.3, -74.3], [-67.9, -66]]); k.lattice('z', x0, z0, z1, -1, 3.05, 8.05); k.lattice('z', x1, z0, z1, 1, 3.05, 8.05, [[117.9, 119.7], [130, 131.8]]);
  const edge = (ax, at, a, b, gaps) => { let u = a; for (const [p, q] of [...gaps, [b, b]]) { if (p - u > 0.1) ax === 'x' ? k.guard(u, at, p, at, S0) : k.guard(at, u, at, p, S0); u = q; } }; edge('x', z0 + 0.1, x0, x1, [[-76.3, -74.3], [-65.8, -64.2]]); edge('x', z1 - 0.1, x0, x1, [[-76.3, -74.3], [-67.9, -66]]); edge('z', x0 + 0.1, z0, z1, []); edge('z', x1 - 0.1, z0, z1, [[117.9, 119.7], [130, 131.8]]);
  // bridges to the balconies and the wing
  k.bridge(-65.8, 107.7, -64.2, z0 + 0.05, S0, true); k.bridge(-76.3, 107.7, -74.3, z0 + 0.05, S0, true, [0, 0]); k.bridge(-67.9, z1 - 0.05, -66, 141.75, S0, true); k.bridge(-76.3, z1 - 0.05, -74.3, 141.75, S0, true, [0, 0]); for (const z of [117.9, 130]) k.bridge(x1 - 0.05, z, -52.3, z + (z < 120 ? 1.8 : 1.8), S0, false);
  for (const [a, b] of [[107.75, 110.05], [112, z0]]) { k.guard(-76.3, a, -76.3, b, S0); } k.guard(-74.3, 107.75, -74.3, 111.95, S0); k.guard(-74.3, 113.8, -74.3, z0, S0); for (const [a, b] of [[z1, 137.6], [139.6, 141.7]]) k.guard(-76.3, a, -76.3, b, S0); k.guard(-74.3, 137.65, -74.3, 141.7, S0); k.guard(-74.3, z1, -74.3, 135.75, S0);
  // the street's stairs: straight up from the garden and on to the second floor, then doubling back to the third
  for (const [z, s, a, b] of [[111, 1, 112.95, 111], [138.62, -1, 136.7, 138.6]]) {
    k.steps(-85.3, z, 'e', 1.7, 0.5, G0, P0); k.steps(-83.8, z, 'e', 1.7, 0.5, P0, S0); void a; void b;
    k.guard(-80.9, z - 0.95, -77.3, z - 0.95, P0); k.guard(-80.9, z + 0.95, -77.3, z + 0.95, P0);
    k.dogleg(-74.28, z + s * 0.92, 'e', 1.64, 0.32, S0, T0, s, 1, 1.4); // foot in the lane nearer the core, head over the wall
    const u = s > 0 ? 110.05 : Z1 - 0.05, v = s > 0 ? Z0 + 0.05 : 139.75; k.box(w.steel, -76.6, T0 - 0.28, u, -74.28, T0, v, true); k.guard(-76.55, u + 0.06, -76.55, v - 0.06, T0); k.guard(-74.3, s > 0 ? 111.95 : Z1 + 0.05, -74.3, s > 0 ? Z0 : 137.7, T0); k.guard(-80.95, z - 0.95, -80.95, z + 0.95, P0); if (s > 0) k.guard(-76.5, 110.12, -74.3, 110.12, T0);
  }
  // lamps down the street, slung from the skylight
  for (const x of [-91.5, -86, -80.2, -68.5, -62.5, -56]) for (const z of [112.4, 137.3]) { k.pendant(x, 6.6, z, 8.2); k.lamp(x, 5.6, z, 1.5, 1); } for (const z of [118, 124.8, 131.6]) { k.pendant(-55.6, 6.6, z, 8.2); k.lamp(-55.6, 5.6, z, 1.5, 1); } for (const z of [118.5, 124.8, 131]) for (const x of [-91.6, -98]) { k.pendant(x, 7.4, z, 8.4); k.lamp(x, x < -95 ? 2.2 : 5.8, z, 1.6, 1); }
});

// ---------------------------------------------------------------- garden level
const garden = part((k) => {
  const { w, m, T } = k, y = G0, top = P0 - TH;
  // walls behind the shops: passages either side of the core lead to the washrooms, the lift and the kitchen
  k.wall('z', -77.4, 110, 113, y, top, w.white); k.wall('z', -77.4, 136.9, 139.75, y, top, w.white); k.wall('x', 113, -77.4, -54, y, top, w.white); k.wall('x', 136.9, -77.4, -54, y, top, w.white); k.wall('z', -60.9, 113, 136.9, y, top, w.white, [[114.4, 115.9, y + 2.4]]); k.wall('x', 117.5, -67.6, -60.9, y, top, w.white); k.wall('x', 132.3, -67.6, -60.9, y, top, w.white); k.wall('x', 117.5, -80.5, -75.4, y, top, w.white); k.wall('x', 132.3, -80.5, -75.4, y, top, w.white); k.wall('z', -53.95, 110, 139.75, y, top, w.white); k.wall('z', -80.5, Z0 + 0.3, 117.5, y, top, w.white, []); k.wall('z', -80.5, 132.3, Z1 - 0.3, y, top, w.white); 
  k.sign('Restrooms   Elevator', '#1f3a68', -77.52, 114.1, 'w', 1.8, 0.26, y + 2.6, '#f4f2ea', HELV); k.sign('Restrooms   Elevator', '#1f3a68', -77.52, 135.8, 'w', 1.8, 0.26, y + 2.6, '#f4f2ea', HELV); k.strips(-77, 113.4, -61.4, 117, top, 5, 0.8, 0); k.strips(-77, 133, -61.4, 136.4, top, 5, 0.8, 0);
  // the shared kitchen
  k.room('kitchen', -60.8, 113.1, -54.05, 136.8, y, top, [[-60.8, 115.1, 1.5, 0]], 'tile', 0); k.sign('Kitchen', '#2c3034', -61.02, 116.5, 'w', 0.8, 0.2, y + 1.6, '#f4f2ea', HELV);
  // Panera: dark blue tile, bread behind the counter, the seats run out to the glass
  k.line('z', -80.62, 118.2, 131.8, -1, y, top, w.blue); k.serve('z', -83.4, 118.6, 131.4, -1, y, { name: 'PANERA BREAD', bg: '#3f5230', board: w.oak, wide: 4.4, tall: 0.7, up: 2.75, high: 3.9 }); k.box(w.oak, -80.95, y + 1.2, 119, -80.65, y + 2.1, 131);
  for (let z = 119.2; z < 131; z += 0.42) for (let j = 0; j < 2; j++) k.box(w.food[j ? 4 : 3], -81.05, y + 1.26 + j * 0.42, z, -80.8, y + 1.44 + j * 0.42, z + 0.3); for (const [z0, z1] of [[Z0 + 0.4, 118.1], [131.9, Z1 - 0.4]]) k.box(w.oak, -83.5, y, z0, -83.3, y + 1.1, z1, true);
  for (const z of [116.6, 119.6]) k.box(w.oak, -87.6, y, z, -86.4, y + 1.1, z + 0.7, true); k.spots(-93, 115.4, -84, 134.2, top, 3, 1.2, 0, 2); k.slatCeil(-93.9, 115.2, -84, 134.4, top - 0.01);
  for (const z of [117, 132.5]) for (const x of [-89.2, -91.8]) k.table(x, z, y, false, 1.4, { seat: w.navy }); for (const z of [121.4, 124.8, 128.2]) k.table(-90.6, z, y, true, 2.2, { seat: w.yellow, tall: 1 });
  // white sofas on blue rugs in the tall bay behind the glass, with yellow stools at high tables
  for (const z of [119, 130.6]) { k.box(w.navy, -99.7, y, z - 2.6, -95.4, y + 0.015, z + 2.6); k.sofa(-95.3, z, y, 'w', 2.4, w.white); k.sofa(-99.9, z, y, 'e', 2.4, w.white); k.box(w.navy, -98.1, y, z - 0.6, -97.1, y + 0.4, z + 0.6, true); k.round(-97.6, z - 1.9, y, 0.4, 0.44, w.oak); } for (const x of [-95.6, -99.2]) k.table(x, 124.8, y, false, 2.6, { tall: 1 }); for (const z of [116.1, 133.2]) k.table(-97.6, z, y, true, 2, { tall: 1 });
  for (const z of [118.2, 131.4]) { octagon(T, w.plaster, -95.2, z, 0.26, y, 8.37); k.H.solid(-95.45, y, z - 0.25, -94.95, 8.37, z + 0.25); }
  k.spots(-93, 110.4, -86.4, 114.4, top, 3, 1, 0, 2); k.spots(-93, 135.2, -86.4, 139.4, top, 3, 1, 0, 2);

  // the Devil's Krafthouse: old stone, concrete floor, a long bar of rough wood, leather booths, screens
  const ps = 'x'; k.face(w.stone, ps, 99.6, -100.7, -69.8, y, top, 1); for (const [u, v, p, q] of shellTools.around(99.6, 108, y, top, [[102.7, 105.1, y, y + 2.6]])) k.face(w.stone, 'z', -100.68, u, v, p, q, 1); k.face(w.stone, 'x', 108, -100.7, LX, y, top, -1); k.wall('z', -69.75, 99.5, 108, y, top, w.barn); k.H.solid(-101, y, 99.2, -69.6, top, 99.62, true);
  for (const x of [-97, -92, -87, -82, -77, -72.6]) { k.box(w.steel, x - 0.14, y, 103.66, x + 0.14, top, 103.94, true); for (const e of [-0.25, 0.25]) k.box(w.steel, x - 0.3, top - 0.3, 99.6, x + 0.3, top - 0.24, 108); }
  k.box(w.barn, -90.2, y, 100.9, -83.2, y + 1.08, 101.5, true); k.box(w.oak, -90.4, y + 1.08, 100.75, -83, y + 1.15, 101.8); for (let x = -89.8; x < -83.3; x += 0.75) { octagon(T, w.leather, x, 102.25, 0.18, y + 0.72, y + 0.78, 0.18, w.leather); octagon(T, w.steel, x, 102.25, 0.03, y, y + 0.72); octagon(T, w.steel, x, 102.25, 0.17, y, y + 0.03, 0.17, w.steel); }
  k.box(w.barn, -90.4, y, 99.62, -83, y + 3.1, 99.7); for (let j = 0; j < 3; j++) { k.box(w.oak, -90.2, y + 1.3 + j * 0.45, 99.7, -83.2, y + 1.34 + j * 0.45, 99.95); for (let x = -90; x < -83.4; x += 0.17) k.box([w.copper, w.leaf, w.leather, w.brass, w.teal][Math.floor(k.rnd() * 5)], x, y + 1.34 + j * 0.45, 99.76, x + 0.075, y + 1.56 + j * 0.45 + k.rnd() * 0.08, 99.84); } k.box(w.warm, -90.2, y + 1.27, 99.72, -83.2, y + 1.29, 99.76); k.box(w.copper, -87.8, y + 1.15, 100.98, -85.6, y + 1.6, 101.1); for (let x = -87.7; x < -85.6; x += 0.2) k.box(w.black, x, y + 1.6, 101, x + 0.04, y + 1.85, 101.08);
  k.sign("THE DEVIL'S KRAFTHOUSE", '#241a14', -86.7, 99.98, 's', 5, 0.6, y + 2.75, '#e8b45a', '700 56px Georgia, serif');
  for (const [i, x] of [-99.2, -97.3, -95.4, -93.5].entries()) for (const s of [1]) { void s; if (i > 0) k.box(w.leather, x - 0.9, y, 99.7, x - 0.78, y + 1.2, 101.5, true); k.box(w.leather, x - 0.78, y, 99.7, x - 0.4, y + 0.46, 101.5, true); k.box(w.leather, x + 0.4, y, 99.7, x + 0.78, y + 0.46, 101.5, true); k.box(w.oak, x - 0.3, y + 0.7, 99.7, x + 0.3, y + 0.76, 101.4); k.box(w.steel, x - 0.03, y, 100.6, x + 0.03, y + 0.7, 100.66); k.pendant(x, y + 2.3, 100.6, top, 'black'); }
  for (const x of [-98.6, -95.6]) { k.sofa(x, 107.9, y, 'n', 2.6, w.leather, 0.6); k.table(x, 106.5, y, true, 2.2, { sides: [-1], seat: w.black }); } for (const x of [-81, -78.4, -75.8, -73.2]) for (const z of [101.4, 105.9]) k.round(x + 0.4, z, y, 0.5, 0.75, w.oak, 4, w.leather);
  for (const [x, z, d] of [[-80.5, 99.72, 's'], [-74.5, 99.72, 's']]) { k.box(w.black, x - 0.95, y + 1.85, z - 0.08, x + 0.95, y + 2.95, z); k.box(w.screen, x - 0.9, y + 1.9, z, x + 0.9, y + 2.9, z + 0.01); void d; } k.sign('LET’S GO DUKE', '#12305f', -69.88, 103.8, 'w', 5.2, 1.1, y + 1.9, '#ffffff', '800 56px Helvetica, Arial, sans-serif');
  for (const x of [-98, -91, -84.5, -78, -72]) for (const z of [102.2, 106]) { k.pendant(x, y + 2.9, z, top, 'black'); k.lamp(x, y + 2.5, z, 0.85, 0); }

  // under the south wing: the screening room, a classroom, two lounges
  k.wall('z', -88.75, 141.7, 153.5, y, top, w.white, [[150.9, 152.3, y + 2.4]]); k.wall('x', 148.85, -88.75, -77.6, y, top, w.white); k.wall('z', -77.6, 141.7, 153.5, y, top, w.white); k.wall('x', 149.7, -98, -88.75, y, top, w.white, [[-91.5, -90, y + 2.4]]); k.door('z', -88.75, 151.6, 1.4, y, '067', -1); k.door('x', 149.7, -90.75, 1.5, y, null);
  k.room('lecture', -88.65, 141.75, -77.7, 148.75, y, top, [[-83.05, 141.75, 2.1]], 'carpet', 0); k.room('class', -88.65, 148.95, -77.7, 153.45, y, top, [[-88.65, 151.6, 1.4, 0]], 'carpet', 0); k.sign('068', '#2c3034', -81.4, 139.7, 'n', 0.8, 0.22, y + 1.6, '#f4f2ea', HELV);
  k.sofa(-97.7, 145.6, y, 'e', 4.6, w.grey); k.sofa(-94.6, 149.5, y, 'n', 3, w.grey); k.round(-95.8, 146.6, y, 0.6, 0.42, w.oak); k.box(w.navy, -96.7, y, 144, -92.6, y + 0.015, 148.4); for (const z of [143, 147]) k.round(-90.4, z, y, 0.45, 0.75, w.oak, 4); k.sofa(-97.7, 153.2, y, 'e', 3, w.sofa); k.sofa(-93.8, 155.4, y, 'n', 4, w.sofa); k.round(-95.3, 153.3, y, 0.6, 0.42); k.box(w.rug, -96.6, y, 151, -91.5, y + 0.015, 154.4); k.spots(-97.6, 142, -89, 149.4, top, 3.4, 1, 0, 2); k.spots(-97.6, 150, -90, 155.4, top, 3.4, 1, 0, 2);
});


// ---------------------------------------------------------------- plaza level: the food
const plaza = part((k) => {
  const { w, T } = k, y = P0;
  // ---- JB's Roast & Chops and the Skillet, back to back in the middle of the Great Hall, the fire between them
  const fire = (x, z) => { k.box(w.inox, x - 1, y, z - 1.7, x + 1, y + 0.72, z + 1.7, true); k.box(w.coal, x - 0.85, y + 0.72, z - 1.5, x + 0.85, y + 0.78, z + 1.5); for (let i = 0; i < 26; i++) { const a = x - 0.7 + k.rnd() * 1.4, b = z - 1.3 + k.rnd() * 2.6, h = 0.12 + k.rnd() * 0.5; octagon(T, k.rnd() < 0.5 ? w.fire : w.ember, a, b, 0.05 + k.rnd() * 0.06, y + 0.78, y + 0.78 + h, 0.005); } for (const s of [-1, 1]) { octagon(T, w.copper, x, z + s * 1.62, 0.5, y + 0.7, y + 0.72, 0.5, w.copper); k.box(w.copper, x - 0.55, y + 0.7, z + s * 1.6 - 0.04, x + 0.55, y + 1.5, z + s * 1.6 + 0.04); } for (let i = 0; i < 9; i++) k.box(w.black, x - 0.8, y + 1.16, z - 1.4 + i * 0.16, x + 0.8, y + 1.18, z - 1.37 + i * 0.16); octagon(T, w.black, x, z + 0.8, 0.42, y + 1.16, y + 1.26, 0.48, w.food[1]); k.box(w.inox, x - 1.3, y + 2.5, z - 2.1, x + 1.3, y + 3.3, z + 2.1); octagon(T, w.inox, x, z, 0.55, y + 3.3, 11.6); k.lamp(x, y + 1.7, z, 1.3, 1); };
  fire(-66.6, 103.2); k.box(w.inox, -74.8, y, 102.2, -71.6, y + 0.92, 104.4, true); for (const x of [-74.3, -73.2, -72.2]) k.box(w.black, x - 0.35, y + 0.92, 102.6, x + 0.35, y + 0.97, 104); k.box(w.inox, -75, y + 2.5, 101.9, -71.4, y + 3.2, 104.7); octagon(T, w.inox, -73.2, 103.3, 0.45, y + 3.2, 11.6);
  k.line('x', 99.68, -80.4, -59.4, 1, y, y + 2.7, w.black, false);
  for (const [s, a] of [[1, -58.6], [-1, -81.2]]) { // each end: a counter across the hall with its corner cut off
    const o = s > 0 ? { name: "JB'S ROAST & CHOPS", bg: '#2a1a14', fg: '#e9b872', board: w.black, front: w.black } : { name: 'THE SKILLET', bg: '#7a2f1c', fg: '#fff1d6', board: w.oak, front: w.oak }; k.serve('z', a, 99.8, 104.8, s, y, { ...o, wide: 4.4, high: 3.6, lamp: 'black' }); k.beam(o.front, [a - s * 0.35, y + 0.08, 104.9], [a - s * 2.7, y + 0.08, 107.2], 0.36, 0.86); k.beam(w.marble, [a - s * 0.3, y + 0.94, 104.85], [a - s * 2.75, y + 0.94, 107.25], 0.42, 0.06); for (let i = 0; i < 6; i++) { const X = a - s * (0.35 + i * 0.47), Z = 104.9 + i * 0.46; k.H.solid(X - 0.4, y, Z - 0.36, X + 0.4, y + 1, Z + 0.36, false, 'wood'); } }
  for (const [a, b] of [[-78.1, -76.6], [-74, -72.6], [-70.2, -66.3], [-63.9, -62.1]]) k.serve('x', 107.75, a, b, 1, y, { front: w.black, glass: false, lamps: false });
  // long oak tables, brown banquettes under the portals, yellow stools at the window
  for (const x of [-98.4, -95.4, -92.4, -89.4, -86.4]) { k.table(x, 101.4, y, false, 2.4, { seat: w.oak, deep: 0.85 }); k.table(x, 105.4, y, false, 1.4, { seat: w.oak }); } for (const x of [-55, -52, -49, -46, -43, -40]) { k.table(x, 101.4, y, false, 2.4, { seat: w.oak, deep: 0.85 }); k.table(x, 105.6, y, false, 1.4, { seat: w.oak }); } k.table(-37.6, 103.8, y, false, 5, { tall: 1 });
  for (const x of [-97.4, -50, -46.5, -41]) k.sofa(x, 107.9, y, 'n', 2.4, w.leather, 0.55); for (const [a, b] of HALLGAPS.slice(1).map((g, i) => [HALLGAPS[i][1], g[0]])) { const x = (a + b) / 2; k.box(w.black, x - 0.02, y + 2.5, 107.6, x + 0.02, y + 2.54, 108); octagon(T, w.black, x, 107.62, 0.13, y + 2.22, y + 2.5, 0.05); k.under(w.disc, x - 0.08, 107.54, x + 0.08, 107.7, y + 2.225); }
  // iron rings of candles hanging from the ridge
  const ring = (x, z, yy, topp, r = 1.15) => { let p = null; for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 8, q = [x + Math.cos(a) * r, yy, z + Math.sin(a) * r]; if (p) k.beam(w.black, p, q, 0.03, 0.07); p = q; if (i < 16) { octagon(T, w.disc, q[0], q[2], 0.045, yy + 0.07, yy + 0.24); } } for (const a of [0, 2.09, 4.19]) k.beam(w.black, [x + Math.cos(a) * r, yy, z + Math.sin(a) * r], [x, topp, z], 0.008, 0.02); };
  for (const x of [-96, -87, -57, -48, -40]) { ring(x, 103.8, 6.4, 13.4); k.lamp(x, 5.6, 103.8, 1.9, 1); } k.lamp(-79, 3.4, 104, 1.2, 1); k.lamp(-70, 3.4, 102, 1.2, 1);

  // ---- the Cambridge Inn: Ginger + Soy with its round steamers under the balcony, the sushi bar at the north end
  k.line('z', -52.3, 116.9, 133, 1, y, 4, w.white); k.serve('z', -48.9, 116.6, 133.2, 1, y, { name: 'GINGER + SOY', bg: '#8c2a1c', board: w.black, front: w.black, wide: 5, high: 3.8 }); for (const z of [116.6, 133.2]) { octagon(T, w.oak, -49.5, z, 0.62, y, y + 0.92, 0.62, w.marble); for (let i = 0; i < 3; i++) octagon(T, w.oak, -49.5, z, 0.5, y + 0.96 + i * 0.2, y + 1.14 + i * 0.2, 0.5, w.pale); k.H.solid(-50, y, z - 0.5, -49, y + 1.5, z + 0.5); }
  for (let j = 0; j < 4; j++) for (let z = 121.6; z < 128.4; z += 0.22) k.box([w.red, w.yellow, w.leaf, w.india, w.leather][Math.floor(k.rnd() * 5)], -52.2, y + 2.8 + j * 0.24, z, -52.05, y + 2.96 + j * 0.24, z + 0.14); // the spice shelf
  k.line('x', 108.12, -52, -47, 1, y, 3.6, w.oak); k.serve('x', 112.3, -52.2, -47.6, 1, y, { name: 'GYOTAKU', bg: '#16324f', board: w.oak, front: w.oak, glass: true, wide: 3, high: 3.4 }); k.serve('z', -47, 108.5, 111.9, 1, y, { front: w.oak, lamps: false }); for (let x = -51.8; x < -47.6; x += 0.62) stool(k, x, 112.85, y); for (let z = 109; z < 112; z += 0.62) stool(k, -46.45, z, y);
  for (let z = 118; z < 139.5; z += 2.75) k.table(-45.4, z, y, false, 1.5, { tall: 1, sides: [-1, 1] }); for (const x of [-51, -48.4]) k.table(x, 139.2, y, true, 1.8, { seat: w.navy }); k.table(-49.6, 136.6, y, true, 2.4, { tall: 1 });
  for (let z = 110; z < 140; z += 1) for (let i = 0; i < 2; i++) k.flat((z + i) % 2 ? w.black : w.white, -44.8 + i * 0.42, z, -44.38 + i * 0.42, z + 0.5, y + 0.006); // the chequered strip along the arcade
  for (const z of [112, 119, 126, 133, 138.5]) { ring(-46.9, z, 6.3, 11.4, 0.9); k.lamp(-46.6, 5.6, z, 1.7, 1); } for (const z of [118.5, 124.8, 131]) k.lamp(-50.8, 3.3, z, 0.9, 1);
  // the arcade lounge
  for (const z of [111.5, 116.8, 121, 125, 129, 133]) { k.round(-42.6, z, y, 0.42, 0.74, w.oak, 0); k.chair(-42.6, z - 0.75, y, 's', w.navy); k.chair(-42.6, z + 0.75, y, 'n', w.navy); } for (const z of [113, 121, 129, 137]) { octagon(T, w.warm, -42.7, z, 0.14, 3.4, 3.7); k.lamp(-42.7, 3.1, z, 0.7, 1); }

  // ---- round the core. West, towards the glass: Il Forno and its two wood ovens
  k.box(w.redwood, -85.45, y, 119, -85.3, 4, 130.8); for (const z of [122.6, 127]) { octagon(T, w.stone, -86.2, z, 0.95, y, y + 1.5, 0.95); octagon(T, w.copper, -86.2, z, 0.95, y + 1.5, y + 2.1, 0.35, w.copper); k.box(w.black, -87.1, y + 1, z - 0.32, -87.02, y + 1.4, z + 0.32); k.box(w.fire, -87.13, y + 1.03, z - 0.24, -87.1, y + 1.2, z + 0.24); k.H.solid(-87.1, y, z - 0.9, -85.3, y + 2, z + 0.9); }
  k.serve('z', -89.1, 118, 131.6, -1, y, { name: 'IL FORNO', bg: '#7f1d1d', board: w.redwood, front: w.barn, wide: 4, up: 2.5, high: 3 }); for (const s of [-1, 1]) { const zz = s < 0 ? 118 : 131.6, n = s < 0 ? 115.7 : 133.9; k.beam(w.barn, [-88.75, y + 0.08, zz], [-86.6, y + 0.08, n], 0.36, 0.86); k.beam(w.marble, [-88.75, y + 0.94, zz], [-86.6, y + 0.94, n], 0.42, 0.06); for (let i = 0; i < 6; i++) k.H.solid(-89.1 + i * 0.44, y, zz + s * i * 0.46 - 0.35, -88.4 + i * 0.44, y + 1, zz + s * i * 0.46 + 0.35, false, 'wood'); k.serve('x', s < 0 ? 115.35 : 134.25, -86.4, -80.4, s, y, { front: w.barn, lamps: false }); }
  // East, towards the Inn: Tandoor's copper ovens behind glass, Farmstead on the corner, Sprout between them
  k.line('z', -61.4, 118, 131.8, 1, y, 4, w.lime); k.serve('z', -57.9, 122.4, 127, 1, y, { name: 'SPROUT', bg: '#4b7a26', board: w.barn, moss: 1, front: w.pale, wide: 2.6, up: 2.35, high: 2.9 });
  k.serve('z', -57.9, 117.6, 121.9, 1, y, { name: 'TANDOOR', bg: '#b0461a', board: w.copper, tiles: 1, front: w.india, wide: 3, up: 2.35, high: 2.9 }); k.serve('x', 115.35, -65.2, -59.6, -1, y, { tiles: 1, front: w.india, name: 'TANDOOR', bg: '#b0461a', board: w.copper, wide: 3, up: 2.35, high: 2.9 }); for (const x of [-64.2, -62.6]) { octagon(T, w.copper, x, 116.9, 0.55, y, y + 1.05, 0.42, w.black); octagon(T, w.ember, x, 116.9, 0.3, y + 1.05, y + 1.06, 0.3, w.ember); k.H.solid(x - 0.5, y, 116.4, x + 0.5, y + 1.05, 117.4); }
  k.serve('z', -57.9, 127.5, 132, 1, y, { front: w.redwood, name: 'THE FARMSTEAD', bg: '#6f6150', wide: 3.6, up: 2.35, high: 2.9 }); k.serve('x', 134.25, -65.2, -59.6, 1, y, { front: w.redwood, name: 'THE FARMSTEAD', bg: '#6f6150', wide: 4, tall: 0.8, up: 2.25, high: 2.9 });
  for (const [s, f] of [[-1, w.india], [1, w.redwood]]) { const zz = s < 0 ? 117.5 : 132.1, n = s < 0 ? 115.7 : 133.9; k.beam(f, [-58.25, y + 0.08, zz], [-59.6, y + 0.08, n], 0.36, 0.86); k.beam(w.marble, [-58.25, y + 0.94, zz], [-59.6, y + 0.94, n], 0.42, 0.06); for (let i = 0; i < 5; i++) k.H.solid(-58.6 - i * 0.34, y, zz + s * i * 0.45 - 0.35, -57.9 - i * 0.34, y + 1, zz + s * i * 0.45 + 0.35, false, 'wood'); }
  k.spots(-68.8, 115.2, -57.8, 117.3, S0 - TH, 2.6, 0.9, 1, 2); k.spots(-68.8, 132.4, -57.8, 134.4, S0 - TH, 2.6, 0.9, 1, 2); k.spots(-60.6, 118, -58, 131.6, S0 - TH, 2.6, 0.9, 1, 2); k.spots(-88.7, 115.4, -86, 134.2, S0 - TH, 2.8, 1, 1, 2);
  // tables down the street: oak against the old walls, yellow stools beside the stalls, red chairs along the glass
  for (const x of [-69.4, -63, -58.75]) k.table(x, 110.75, y, true, 1.4, { seat: w.oak, sides: [1] }); for (const x of [-64.9, -60.6]) k.table(x, 138.95, y, true, 1.4, { seat: w.oak, sides: [-1] }); k.table(-71.1, 138.95, y, true, 3, { seat: w.yellow, tall: 1, sides: [-1] });
  for (const z of [117.6, 121, 124.8, 128.6, 132]) k.table(-52.4 - 2.05, z, y, false, 1.3, { seat: w.yellow, tall: 1, sides: [-1] }); for (let z = 116.4; z < 134; z += 2.05) k.table(-93.1, z, y, true, 1.2, { seat: w.red }); k.guard(-93.95, 115, -93.95, 134.6, y);
  for (const x of [-72.6, -79.5]) for (const z of [116.3, 133.3]) k.table(x, z, y, true, 1.5, { seat: w.yellow, tall: 1 });
});
function stool(k, x, z, y) { const w = k.w; octagon(k.T, w.yellow, x, z, 0.17, y + 0.7, y + 0.76, 0.17, w.yellow); octagon(k.T, w.steel, x, z, 0.025, y, y + 0.7); octagon(k.T, w.steel, x, z, 0.16, y, y + 0.03, 0.16, w.steel); }

// ---------------------------------------------------------------- plaza level: the south wing and the tower
const wing = part((k) => {
  const { w, m, T } = k, y = P0, top = S0 - TH;
  // the slatted ceiling over the lounge, black steel posts
  k.slatCeil(-84, 143.4, -62, 152.4, top - 0.12); for (const [x0, z0, x1, z1] of [[-84, 143.3, -62, 143.4], [-84, 152.4, -62, 152.5], [-84.1, 143.3, -84, 152.5], [-62, 143.3, -61.9, 152.5]]) k.box(w.cedar, x0, top - 0.24, z0, x1, top, z1); for (const x of [-94, -88, -82.6, -76, -69, -63]) for (const z of [145.6, 149.6]) if (!(x > -84 && x < -80 && z < 147) && x !== -94) k.box(w.steel, x - 0.12, y, z - 0.12, x + 0.12, top, z + 0.12, true);
  // the fireplace, between two walls of walnut
  k.box(m.panel, -74, y, 141.7, -68.2, top, 141.82); { const x = -71.1, z = 141.82; k.box(w.corbel, x - 1.5, y, z, x - 0.85, y + 1.5, z + 0.34, true); k.box(w.corbel, x + 0.85, y, z, x + 1.5, y + 1.5, z + 0.34, true); k.box(w.corbel, x - 1.6, y + 1.5, z, x + 1.6, y + 2, z + 0.42); k.box(w.corbel, x - 1.7, y + 2, z, x + 1.7, y + 2.1, z + 0.5); k.box(w.coal, x - 0.85, y, z, x + 0.85, y + 1.5, z + 0.03); k.box(w.corbel, x - 1.6, y, z, x + 1.6, y + 0.06, z + 0.8); for (let i = 0; i < 12; i++) octagon(T, i % 2 ? w.fire : w.ember, x - 0.5 + k.rnd(), z + 0.15 + k.rnd() * 0.12, 0.07, y + 0.2, y + 0.45 + k.rnd() * 0.4, 0.005); for (const e of [-0.4, 0, 0.35]) k.box(m.dark, x + e - 0.1, y + 0.08, z + 0.08, x + e + 0.25, y + 0.22, z + 0.3); k.H.solid(x - 0.85, y, z, x + 0.85, y + 1.5, z + 0.3); k.lamp(x, y + 1, z + 1.3, 1, 1); }
  k.box(w.rug, -75.6, y, 143.2, -66.6, y + 0.012, 149.2); for (const x of [-74.6, -67.6]) { k.sofa(x, 144.6, y, x < -71 ? 'e' : 'w', 1.1, w.sofa); } k.box(w.sofa, -72.4, y, 143.5, -69.8, y + 0.44, 144.3, true); k.sofa(-71.1, 149, y, 'n', 5.4); k.sofa(-75.4, 147.2, y, 'e', 2.6); k.sofa(-66.8, 147.2, y, 'w', 2.6); for (const x of [-72.3, -69.9]) k.box(w.sofa, x - 0.8, y, 145.4, x + 0.8, y + 0.42, 146.4, true); for (const x of [-73.7, -68.5]) k.round(x, 147.1, y, 0.45, 0.42); for (const [x, z] of [[-75.2, 145.4], [-67, 145.4], [-75.3, 149.2]]) { octagon(T, w.steel, x, z, 0.02, y, y + 1.4); octagon(T, w.steel, x, z, 0.16, y, y + 0.03, 0.16, w.steel); octagon(T, w.warm, x, z, 0.27, y + 1.4, y + 1.75); k.lamp(x, y + 1.9, z, 0.6, 1); }
  // the Cafe: an island with pastries and coffee, stools at its west end
  { const X0 = -87.4, X1 = -80.4, A = 144.7, B = 149.1; k.serve('z', X1, A, B, 1, y, { front: w.white, lamps: false, name: 'THE CAFE', bg: '#20262a', board: w.black, up: 2.3, wide: 2.8, high: 3 }); k.serve('z', X0, A, B, -1, y, { front: w.white, glass: false, lamps: false }); k.serve('x', A, X0, X1, -1, y, { front: w.white, high: 3.2 }); k.serve('x', B, X0, X1, 1, y, { front: w.white, high: 3.2 }); k.box(w.inox, -86, y, 146.5, -81.8, y + 0.92, 147.3, true); k.box(w.copper, -84.8, y + 0.92, 146.6, -83.6, y + 1.5, 147.2); k.box(w.black, -83.2, y + 0.92, 146.6, -82.4, y + 1.35, 147.2); k.box(w.black, X0 + 0.2, y + 3.1, A + 0.3, X1 - 0.2, y + 3.2, B - 0.3); for (let z = 145.2; z < 149; z += 0.65) stool(k, X0 - 0.5, z, y); k.box(w.screen, X1 - 0.36, y + 2.35, 147.9, X1 - 0.3, y + 2.85, 148.8); }
  // booths under the windows, cafe tables at the west end, the information desk
  for (const x of [-88.2, -85.6, -83, -80.4, -77.8, -75.2]) { k.table(x, 152.6, y, false, 1.3, { seat: w.navy }); } k.box(m.wood, -65.6, y, 150.3, -62.4, y + 1.08, 151, true); k.box(m.wood, -65.6, y, 148.4, -64.9, y + 1.08, 150.3, true); k.box(w.marble, -65.7, y + 1.08, 150.2, -62.3, y + 1.13, 151.1); k.box(w.marble, -65.7, y + 1.08, 148.3, -64.8, y + 1.13, 150.2); k.sign('Information', '#1f3a68', -63.9, 151.02, 's', 1.7, 0.28, y + 0.5, '#fff', HELV); k.box(w.screen, -64, y + 1.13, 150.4, -63.4, y + 1.5, 150.43);
  for (const [x, z] of [[-96, 143.2], [-93.4, 142.9], [-96.2, 146.2], [-93.2, 146], [-90.6, 143.4]]) k.round(x, z, y, 0.45, 0.74, w.oak, 4, w.white); k.spots(-97.6, 142, -84.6, 149, top, 3.2, 1, 1, 2); k.spots(-83.6, 143.8, -62.4, 152.2, top - 0.12, 3.6, 1, 1, 2); k.spots(-61.4, 142, -52.6, 148.6, top, 3.4, 1, 1, 2);
  // the living room in the gabled bay
  k.wall('x', 149.9, -98, -96.2, y, top, w.plaster); k.wall('x', 149.9, -93.6, -89.7, y, top, w.plaster); k.wall('x', 149.9, -96.2, -93.6, y + 2.9, top, w.plaster); k.wall('z', -89.72, 149.9, 153.5, y, top, w.plaster, [[150.3, 151.6, y + 2.6]]); k.box(w.rug, -97, y, 151, -90.6, y + 0.012, 155); k.sofa(-97.7, 153, y, 'e', 2.6, w.navy); k.sofa(-90.1, 153.4, y, 'w', 1.8, w.navy); k.sofa(-93.9, 155.3, y, 'n', 2.6, w.sofa); k.round(-93.9, 153, y, 0.6, 0.42); for (const x of [-95.6, -92.2]) k.sofa(x, 151.3, y, 's', 0.9, w.felt); k.spots(-97.4, 150.4, -90.2, 155.2, top, 3.6, 1, 1, 2); k.sign('Living Room', '#2c3034', -91.8, 149.78, 'n', 1.2, 0.22, y + 1.7, '#f4f2ea', HELV);
  // the closed stair by the little red door, all the way up to the roof
  for (const [f, a, b] of [[1, P0, top], [2, S0, 8.37], [3, T0, 11]]) { k.wall('x', 149.25, -61.4, -52.2, a, b, w.plaster, f === 3 ? [[-57, -55.6, a + 2.2]] : [[-55.6, -54.2, a + 2.4]]); k.wall('z', -61.45, 149.25, 153.5, a, b, w.plaster); k.wall('z', -52.2, 149.25, 153.5, a, b, w.plaster); if (f < 3) k.door('x', 149.25, -54.9, 1.4, a, 'Stairs', -1); k.lamp(-54.8, a + 2.1, 151.4, 0.7, f); if (f === 3) k.guard(-57.62, 151.45, -57.62, 153.4, a); }
  k.slab(T0, [[-57.7, 149.3, -52.2, 153.45]], [], m.boards, w.plaster, 0.3); k.face(w.plaster, 'x', 153.42, -61.4, -52.3, 8.37, 9.75, -1); k.H.solid(-61.4, 8.3, 153.4, -52.2, 11, 153.9, true); { const p = [[-61.4, 9.75, 153.45], [-52.2, 9.75, 153.45], [-52.2, 11.05, 152], [-61.4, 11.05, 152]]; T.poly(w.plaster, p); T.poly(w.plaster, [...p].reverse()); } k.under(w.plaster, -61.4, 149.2, -52.2, 152, 11);
  k.H.solid(-54.4, P0, 153.42, -52.1, 12.4, 153.95, true); k.dogleg(-57.7, 151.4, 'w', 1.75, 0.32, P0, S0, -1, 0, 1.35, m.step, 0); k.dogleg(-57.7, 151.4, 'w', 1.75, 0.32, S0, T0, -1, 0, 1.35, m.step, 0);

  // the hall under the tower: two storeys high, a stage, an oak stair along the wall
  k.wall('z', -51.75, 148.8, 154.35, y, 8.37, w.plaster); for (const [u, v, p, q] of shellTools.around(-51.7, -41.5, y - 0.2, 8.37, [[-48.97, -46.47, y, 4.1]])) k.face(w.plaster, 'x', 154.3, u, v, p, q, -1); k.windows('x', 154.3, -53, -41.5, y, 8.37, 0, 1, 1.5); k.face(w.plaster, 'z', -41.55, 141.7, 154.35, y - 0.2, 8.37, -1); k.windows('z', -41.55, 146.6, 154.3, y, 8.37, 1, 0, 1.2); k.face(w.plaster, 'x', 142.6, -53.9, -41.55, y - 0.2, 8.37, 1); k.face(w.plaster, 'z', -54, 141.7, 142.6, y, 8.37, 1); k.wall('z', -51.7, 141.8, 142.1, S0, S0 + 1, w.plaster);
  k.box(w.oak, -51.62, S0 - TH, 143.7, -51.5, S0 + 0.003, 148.8); k.guard(-51.6, 143.75, -51.6, 148.7, S0); k.steps(-44.6, 143.1, 'w', 1.0, 0.47, P0, S0, [1, 1], w.oak); k.H.solid(-51.8, P0, 142.55, -44, 8.3, 142.62, true);
  k.box(m.boards, -43.9, y, 148.6, -41.7, y + 0.3, 153.4, true); k.box(w.oak, -44, y, 148.5, -43.9, y + 0.29, 153.5); octagon(T, w.steel, -42.8, 150.6, 0.015, y + 0.3, y + 1.4); octagon(T, w.black, -42.8, 150.6, 0.04, y + 1.4, y + 1.52); for (const z of [149.1, 152.7]) k.box(w.black, -42.4, y + 0.3, z, -41.9, y + 1.4, z + 0.5);
  for (const [x, z] of [[-50, 146.6], [-49.8, 151.8], [-46.3, 147]]) k.round(x, z, y, 0.5, 0.74, w.oak, 4, w.navy); for (const [x, z] of [[-49.4, 148.6], [-45.4, 151]]) { k.pendant(x, 5.4, z, 8.3); k.lamp(x, 4.9, z, 1.6, 1); } k.lamp(-47, 7.2, 146, 1, 2);
});

// ---------------------------------------------------------------- second floor
const second = part((k) => {
  const { w, m, T } = k, y = S0, top = 8.37;
  // the Chef's Kitchen: benches with hobs, a long steel island under mirrors, a dining corner by the cedar
  k.line('z', -81.7, 119, 127.2, -1, y, top, w.white, false); k.box(w.inox, -83.9, y, 120, -83, y + 0.92, 126.4, true); k.box(w.marble, -84, y + 0.92, 119.9, -82.9, y + 0.96, 126.5); { const p = [[-83.6, y + 2.9, 120], [-83.6, y + 2.9, 126.4], [-82.9, y + 2.3, 126.4], [-82.9, y + 2.3, 120]]; T.poly(m.glassy, p); k.beam(w.inox, [-83.6, y + 2.88, 120], [-83.6, y + 2.88, 126.4], 0.03, 0.05); }
  for (const z of [120.4, 125.6]) { k.box(w.black, -87.7, y, z - 0.45, -84.9, y + 0.9, z + 0.45, true); k.box(w.marble, -87.8, y + 0.9, z - 0.55, -84.8, y + 0.95, z + 0.55); for (const x of [-87.2, -86.3, -85.4]) for (const s of [-0.28, 0.28]) { k.box(w.black, x - 0.17, y + 0.95, z + s - 0.17, x + 0.17, y + 0.96, z + s + 0.17); k.box(w.ember, x - 0.08, y + 0.96, z + s - 0.08, x + 0.08, y + 0.962, z + s + 0.08); } k.box(w.inox, -87.4, y + 2.4, z - 0.4, -85.2, y + 2.8, z + 0.4); k.box(w.inox, -86.5, y + 2.8, z - 0.15, -86.1, top, z + 0.15); }
  k.sign("CHEF'S KITCHEN", '#20262a', -81.02 - 0.72, 129.9, 'w', 3, 0.5, y + 2.6, '#f4f2ea', HELV); for (const [x, z] of [[-83.6, 129.6], [-86.4, 129.6], [-83.6, 132.9], [-86.8, 132.9]]) k.table(x, z, y, false, 1.4, { seat: w.navy }); for (const z of [116.2]) for (const x of [-86.8, -84]) k.table(x, z + 0.3, y, true, 1.2, { seat: w.navy });
  // tables behind the cedar all the way round, a long sofa at the back
  for (const x of [-79.6, -72, -69.4]) for (const z of [115.9, 133.6]) k.table(x, z, y, true, 1.1, { seat: w.white }); for (const z of [116.4, 121.8, 124.4, 127, 133.2]) k.table(-58.7, z, y, false, 1.2, { seat: w.white }); k.sofa(-61.3, 124.8, y, 'e', 4.4, w.felt, 0.8);
  k.spots(-88.6, 115.2, -82, 134.4, top, 3.2, 1, 2, 2); k.spots(-81, 115.2, -58, 117.3, top, 3.6, 0.9, 2, 2); k.spots(-81, 132.4, -58, 134.4, top, 3.6, 0.9, 2, 2); k.spots(-61, 118, -58, 132, top, 3.4, 0.9, 2, 2);
  // balconies of steel and glass among the trusses
  k.slab(y, [[-78.2, 100.3, -62.7, 107.8]], [], w.concrete, w.steel, 0.3); k.box(w.steel, -78.25, y - 0.9, 100.25, -62.65, y - 0.02, 100.33); for (const x of [-78.22, -62.7]) k.box(w.steel, x - 0.03, y - 0.9, 100.3, x + 0.03, y - 0.02, 107.95); k.guard(-78.15, 100.36, -62.75, 100.36, y); k.guard(-78.15, 100.36, -78.15, 107.9, y); k.guard(-62.75, 100.36, -62.75, 107.9, y); for (const [a, b] of HALLGAPS) if (a !== -76.4 && a !== -66.2) { const inside = a > -78.3 && b < -62.6; k.guard(a, inside ? 109.6 : 109.6, b, 109.6, y); if (inside) { k.H.solid(a, y - 0.3, 107.7, b, y, 109.7, false, 'metal'); k.box(w.steel, a, y - 0.3, 107.8, b, y, 109.7); } }
  for (const x of [-76.8, -74.4, -72, -66.4, -64.2]) for (const z of [101.6, 104]) k.table(x, z, y, true, 1.1, { seat: w.white }); for (const x of [-77, -72.6]) k.lamp(x, y + 2.8, 104, 1, 2); k.lamp(-65.6, y + 2.8, 104, 1, 2);
  k.slab(y, [[-52.4, 116.2, -48.9, 133.6]], [], w.concrete, w.steel, 0.3); k.box(w.steel, -48.98, y - 0.9, 116.2, -48.88, y - 0.02, 133.6); k.guard(-48.95, 116.25, -48.95, 133.55, y); k.guard(-52.4, 116.25, -48.95, 116.25, y); k.guard(-52.4, 133.55, -48.95, 133.55, y); for (const z of [117, 121.6, 124.6, 127.4, 132.6]) k.table(-49.8, z, y, true, 1, { seat: w.white }); for (const z of [119, 126, 132]) k.lamp(-50.4, y + 2.8, z, 1, 2);

  // the wing: lounges along the street, glass-fronted meeting rooms along the lawn
  const rooms = [[-67.7, -61.45, '216'], [-81.2, -76, '238'], [-88.7, -81.2, '241']], Z = 149.05; for (const [a, b, n] of rooms) { const d = b - 0.95; k.glass('x', Z, a + 0.05, d - 0.5, y, y + 2.7); k.wall('x', Z, a, b, y + 2.7, top, w.plaster); k.glass('x', Z, d + 0.5, b, y, y + 2.7, 1); k.door('x', Z, d, 1, y, null); k.sign('Room ' + n, '#2c3034', a + 0.8, Z - 0.13, 'n', 1, 0.2, y + 1.6, '#f4f2ea', HELV); k.room('seminar', a + 0.05, Z + 0.05, b - 0.05, 153.45, y, y + 3.4, [[d, Z, 1]], 'carpet', 2); k.under(m.ceil, a, Z, b, 153.5, y + 3.4); k.wall('z', a, Z, 153.5, y, top, w.plaster); if (b !== -61.45) k.wall('z', b, Z, 153.5, y, top, w.plaster); }
  for (const x of [-74.6, -71.8, -69]) k.table(x, 152.2, y, false, 1.5, { seat: w.yellow }); k.table(-71.8, 149.6, y, true, 5.6, { tall: 1, sides: [-1], deep: 0.5 }); k.lamp(-71.8, y + 2.8, 151.4, 1, 2);
  k.box(m.panel, -74, y, 141.7, -68.2, y + 2.6, 141.8); for (const [x, n] of [[-79.5, 0], [-60.6, 1]]) { k.box(n ? w.felt : w.navy, x - 2.8, y, 142.6, x + 2.8, y + 0.012, 147.4); k.sofa(x, 142.6, y, 's', 3.4, w.grey); k.sofa(x, 147.4, y, 'n', 3.4, w.grey); k.round(x, 145, y, 0.6, 0.42); } k.box(w.rug, -73.6, y, 142.4, -68.6, y + 0.012, 147); for (const x of [-73.4, -68.8]) k.sofa(x, 144.4, y, x < -71 ? 'e' : 'w', 1.9, w.sofa); k.box(w.oak, -71.8, y, 143.4, -70.4, y + 0.42, 145.4, true); for (const x of [-86.4, -55.6]) k.table(x, 144.8, y, true, 2.4, { seat: w.navy, deep: 1.1 }); for (const x of [-83.4, -65.2]) k.round(x, 144.4, y, 0.5, 0.74, w.oak, 4, w.yellow);
  k.spots(-88.2, 142.2, -52.4, 148.6, top, 4, 1.05, 2, 2);
  // kitchenette, room 248, and the parlour with the grand piano in the gabled bay
  k.wall('z', -88.75, 141.7, 146.75, y, top, w.plaster); k.wall('x', 146.8, -98, -88.75, y, top, w.plaster, [[-92.4, -90, y + 2.4], [-94.6, -93.5, y + 2.4]]); k.wall('z', -93.05, 141.7, 146.8, y, top, w.plaster); k.box(w.white, -92.9, y, 141.8, -88.9, y + 0.92, 142.4, true); k.box(w.white, -92.9, y + 1.5, 141.8, -88.9, y + 2.2, 142.15); k.box(w.inox, -89.7, y, 142.5, -88.9, y + 1.9, 143.3, true); k.lamp(-91, y + 2.8, 144.4, 0.8, 2); k.room('seminar', -97.9, 141.8, -93.15, 146.7, y, y + 3.4, [[-94.05, 146.7, 1.1]], 'carpet', 2); k.under(m.ceil, -98, 141.7, -93.05, 146.8, y + 3.4); k.sign('Room 248', '#2c3034', -95.6, 146.92, 's', 1, 0.2, y + 1.6, '#f4f2ea', HELV);
  k.wall('x', 149.6, -98, -88.75, y, top, w.plaster, [[-90.9, -89.9, y + 2.4]]); k.wall('z', -89.7, 149.6, 153.5, y, top, w.plaster); k.box(w.rug, -96.8, y, 151, -90.8, y + 0.012, 155); { octagon(T, w.black, -96.4, 151.4, 0.85, y + 0.65, y + 0.95, 0.85, w.black); k.box(w.black, -97.2, y + 0.65, 151.4, -95.6, y + 0.95, 152.6); k.box(w.white, -97.1, y + 0.72, 152.6, -95.7, y + 0.76, 152.75); for (const [a, b] of [[-97, 152.4], [-95.8, 152.4], [-96.4, 150.8]]) k.box(w.black, a - 0.05, y, b - 0.05, a + 0.05, y + 0.65, b + 0.05); k.box(w.leather, -96.8, y, 153.1, -96, y + 0.48, 153.4); k.H.solid(-97.2, y, 150.6, -95.6, y + 0.95, 152.7); } k.sofa(-90.1, 153.2, y, 'w', 2, w.sofa); k.sofa(-93, 155.3, y, 'n', 2.4, w.sofa); k.round(-92.6, 153.2, y, 0.5, 0.42); k.lamp(-93.8, y + 2.8, 152.6, 1.2, 2); k.sign('Parlor', '#2c3034', -92.2, 149.48, 'n', 0.8, 0.2, y + 1.6, '#f4f2ea', HELV); k.lamp(-93.5, y + 2.8, 148.2, 0.9, 2);
  // through the stair landing to the lounge over the three arches
  k.wall('z', -98.05, 146.9, 149.7, y, 7.6, w.plaster, [[147, 148.7, y + 2.5]]); k.face(w.plaster, 'x', 145.15, -103.4, -98.2, y, 7.6, 1); k.face(w.plaster, 'x', 152.55, -103.4, -98.2, y, 7.6, -1); k.windows('x', 145.15, -103.4, -98.2, y, 7.6, 0, -1); k.windows('x', 152.55, -103.4, -98.2, y, 7.6, 0, 1); k.under(w.plaster, -103.4, 145.1, -98, 152.6, 7.6); k.wall('z', -103.4, 145.1, 152.6, y, 7.6, w.plaster, [[147.6, 150.4, y + 2.5]]); k.lamp(-100.8, y + 2.4, 148.8, 0.9, 2);
  k.face(w.stone, 'x', 146.55, -115.05, -103.5, y, 8.5, 1); k.face(w.stone, 'x', 151.9, -115.05, -103.5, y, 8.5, -1); k.face(w.stone, 'z', -115.05, 146.5, 151.95, y, 8.5, 1); k.windows('x', 146.55, -115, -103.5, y, 8.5, 0, -1); k.windows('x', 151.9, -115, -103.5, y, 8.5, 0, 1); k.under(w.roofb, -115.1, 146.5, -103.4, 151.95, 8.5); for (let x = -114; x < -103.6; x += 2.1) k.box(w.truss, x - 0.12, 8.2, 146.5, x + 0.12, 8.5, 151.95); for (const [x, c] of [[-105.6, w.navy], [-109.4, w.felt], [-113.2, w.navy]]) { k.sofa(x - 0.6, 147, y, 's', 0.95, c); k.sofa(x + 0.7, 147, y, 's', 0.95, c); k.sofa(x - 0.6, 151.5, y, 'n', 0.95, c); k.sofa(x + 0.7, 151.5, y, 'n', 0.95, c); k.round(x + 0.05, 148.6, y, 0.4, 0.45, w.oak); k.pendant(x, 7, 149.2, 8.2, 'black'); k.lamp(x, 6.7, 149.2, 0.9, 2); }
});

// ---------------------------------------------------------------- third floor
const third = part((k) => {
  const { w, m, T } = k, y = T0, top = 12.55;
  // the Commons: an open kitchen, curved booths, white cloths, a wall of glass on the terrace
  k.slatCeil(RX + 0.05, Z0 + 0.1, -69.2, Z1 - 0.1, top); k.face(w.cedar, 'z', -84.52, 117.6, 132.1, y, top, -1); k.line('z', -84.54, 120, 130, -1, y, y + 2.75, w.white, false); k.serve('z', -87, 120.2, 124.2, -1, y, { front: w.oak, glass: false, high: 3.8 }); k.serve('z', -87, 125.6, 129.6, -1, y, { front: w.oak, glass: false, high: 3.8 }); k.sign('THE COMMONS', '#20262a', -84.56, 124.9, 'w', 4.4, 0.6, y + 3, '#ecd9b0', '600 56px Georgia, serif');
  const dine = (x, z) => { k.round(x, z, y, 0.52, 0.75, w.white, 4, w.leather); octagon(T, w.warm, x, z, 0.04, y + 0.75, y + 0.86); }; for (const x of [-94.4, -91.8]) for (const z of [119.4, 122.4, 127.2, 130.2]) dine(x, z); for (const z of [116.4, 133.2]) for (const x of [-89.2, -92.4, -95.2]) { const s = z < 120 ? 1 : -1; k.sofa(x, z - s * 1.2, y, s > 0 ? 's' : 'n', 2.4, w.felt, 0.6); k.box(w.white, x - 0.8, y + 0.7, z - 0.3, x + 0.8, y + 0.75, z + 0.3); octagon(T, w.steel, x, z, 0.05, y, y + 0.7); k.H.solid(x - 0.8, y, z - 0.3, x + 0.8, y + 0.75, z + 0.3); }
  k.box(w.cedar, -90.2, y, 123.4, -89.9, y + 1.4, 126.2, true); k.spots(-96.4, 115.4, -86, 134.2, top, 3, 1.1, 3, 2); k.spots(-76.4, 115.4, -74, 134.2, top, 3.4, 0.9, 3, 2);
  // passages past the kitchen
  for (const z of [116.2, 133.3]) { k.box(w.disc, -81, top - 0.05, z - 0.07, -79.4, top, z + 0.07); k.lamp(-80.2, top - 0.6, z, 0.9, 3); } for (const [a, b] of [[Z0 + 0.12, 1], [Z1 - 0.12, -1]]) { for (const [p, q] of [[-86, -76.9], [-74.3, -69.2]]) k.face(w.slat, 'x', a, p, q, y, top, b); }
  // the glass bridge over the street, and the rooms under the south roof
  k.bridge(-76.25, 139.7, -74.35, 149, y, true, [0, 0]); for (const x of [-76.2, -74.4]) k.H.solid(x - 0.06, y, 139.7, x + 0.06, 11.2, x < -75 ? 148.9 : 148.9, false, 'metal'); for (const x of [-76.1, -74.5]) k.face(w.plaster, 'z', x, 144.3, 149, y, 11, x < -75 ? 1 : -1); k.under(w.plaster, -76.2, 144.3, -74.4, 149, 11);
  const floor = (...r) => { k.slab(y, [r], [], m.carpet, null, 0.25); k.under(w.plaster, ...r, 10.95); }, H = 10.95; floor(-81.4, 148.9, -61, 150.8); floor(-62.6, 147.3, -51.9, 149.2); floor(-89.4, 147.3, -81.4, 152.2); floor(-97, 149, -89.4, 154.2); floor(-91.6, 147.3, -89.4, 149); 
  k.wall('x', 148.95, -81.4, -62.6, y, H, w.plaster, [[-76.15, -74.45, y + 2.2]]); k.wall('x', 150.8, -81.4, -61, y, H, w.plaster); k.wall('z', -61, 149.2, 150.8, y, H, w.plaster); k.wall('z', -62.6, 147.3, 148.95, y, H, w.plaster); k.wall('x', 147.3, -62.6, -51.9, y, H, w.plaster); 
  k.wall('z', -81.4, 147.3, 152.2, y, H, w.plaster, [[149.2, 150.5, y + 2.2]]); k.wall('x', 147.3, -91.6, -81.4, y, H, w.plaster); k.wall('x', 152.2, -89.4, -81.4, y, H, w.plaster); k.wall('z', -89.4, 147.3, 154.2, y, H, w.plaster, [[150.2, 151.4, y + 2.2]]); k.wall('x', 154.2, -97, -89.4, y, H, w.plaster); k.wall('z', -97, 149, 154.2, y, H, w.plaster); k.wall('x', 149, -97, -89.4, y, H, w.plaster);
  k.sofa(-85.4, 152, y, 'n', 3, w.navy); k.sofa(-88.9, 148.6, y, 'e', 1.6, w.felt); k.round(-85.4, 150, y, 0.5, 0.42, w.oak); k.box(w.rug, -87.6, y, 148.4, -83, y + 0.012, 151.4); k.room('seminar', -96.9, 149.1, -89.5, 154.1, y, H, [[-89.5, 150.8, 1.2, 0]], 'carpet', 3); k.sign('Commons Conference Room', '#2c3034', -89.28, 152, 'e', 1.3, 0.2, y + 1.6, '#f4f2ea', HELV); k.strips(-81, 149, -61, 150.7, H, 5, 0.8, 3); k.lamp(-85.4, H - 0.6, 149.6, 1, 3); k.lamp(-57, H - 0.6, 148.2, 0.8, 3); k.lamp(-75.3, H - 0.6, 146.4, 0.7, 3); k.sign('Student Organizations', '#1f3a68', -75.3, 150.68, 'n', 1.7, 0.26, y + 1.6, '#fff', HELV);
  // the Bolton Family Tower Room: rows of chairs towards the north window
  k.slab(y, [[-53.75, 142.95, -41.6, 154.25]], [], m.carpet2, null, 0.3); k.under(w.plaster, -53.75, 142.95, -41.6, 154.25, 12.4); for (const [ax, at, a, b, d] of [['x', 143, -53.75, -41.6, 1], ['x', 154.25, -53.75, -41.6, -1], ['z', -41.62, 142.95, 154.25, -1]]) k.face(m.panel, ax, at, a, b, y, 12.4, d); k.wall('z', -53.8, 142.95, 154.25, y, 12.4, w.plaster, [[147.45, 149.1, y + 2.3]]); k.H.solid(-53.9, y, 142.6, -41.4, 12.4, 143, true); k.windows('x', 154.25, -53.7, -41.6, y, 12.4, 0, 1, 1.4); k.windows('z', -41.62, 146.8, 154.2, y, 12.4, 1, 0, 1.4);
  k.door('z', -53.8, 148.27, 1.65, y, null); k.sign('Bolton Family Tower Room', '#2c3034', -53.92, 150, 'w', 0.1, 0.1, y + 1.6); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { const x = -50.6 + j * 0.85 + (j > 2 ? 0.9 : 0), z = 147.2 + i * 1.35; k.chair(x, z, y, 'n', w.navy); k.H.solid(x - 0.2, y, z - 0.2, x + 0.2, y + 0.5, z + 0.2, false, 'wood'); } k.box(w.white, -50.4, y + 1.1, 143, -45.4, y + 3.1, 143.06); k.box(m.wood, -47.2, y, 144.4, -46.4, y + 1.1, 144.9, true); for (const [x, z] of [[-50, 146], [-45.5, 151]]) k.lamp(x, 11.8, z, 1.3, 3); k.strips(-52, 144.5, -44, 153.5, 12.4, 4, 0.1, 3, 99);
  // the terrace: white chairs along the glass
  for (let z = 116.5; z < 133.8; z += 2.3) k.round(-98.9, z, y, 0.4, 0.74, w.white, 4, w.white); k.lamp(-98.8, 11, 124.8, 1.2, 3);
});
