// What the rooms on campus are used for, and what stands in them.
import * as THREE from 'three';
import { wash, toilet, shower, basins } from './restroom.js';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { UNION } from './union.js';

const S = 0.5;
// ---------------------------------------------------------------- materials
let M_ = null;
function books() { // a shelf full of spines
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#1c130c'; g.fillRect(0, 0, 256, 64);
  const C = ['#6e2430', '#23405e', '#2f5140', '#8a6a32', '#4a3a5e', '#9a8f7a', '#7c3a22', '#1f2c44', '#5d6a3a', '#b8a888']; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let x = 1; x < 254;) { const w = 4 + r() * 7, h = 38 + r() * 22; g.fillStyle = C[Math.floor(r() * C.length)]; g.fillRect(x, 64 - h, w - 0.8, h); g.fillStyle = 'rgba(255,230,170,.5)'; g.fillRect(x + 1, 64 - h * 0.8, w - 2.8, 2); x += w; }
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
}
export const M = () => (M_ ||= {
  white: mat('#ece8dc', { roughness: 0.9 }), cream: mat('#e6d9b8', { roughness: 0.9 }), plaster: mat('#d9d4c8', { roughness: 0.9 }), brickw: surface('ybrick', { color: '#e6dccb', scale: 0.95, variation: 0.12 }), stonew: surface('dukestone', { color: '#e0d6cb', variation: 0.2 }), panel: surface('oakgrain', { color: '#9a6a40', scale: 1 }), raw: mat('#b4aea2', { roughness: 0.95 }), blue: mat('#1c3f8f', { roughness: 0.7 }),
  ceil: mat('#efeee8', { roughness: 0.95 }), base: mat('#5a5148', { roughness: 0.8 }), frame: mat('#7a5a3c', { roughness: 0.6 }), door: surface('oakgrain', { color: '#b98a5c', scale: 1 }), mull: mat('#5a5650', { roughness: 0.6 }), night: new THREE.MeshStandardMaterial({ color: '#141c2c', roughness: 0.12, metalness: 0.4 }),
  step: mat('#8a8780', { roughness: 0.7 }), rail: mat('#3a3f44', { roughness: 0.4, metalness: 0.6 }), steel: mat('#a4aab0', { roughness: 0.35, metalness: 0.7 }), strip: glow('#fff1d8', 2.4), lamp: new THREE.Color('#ffe6c4'),
  tile: surface('marble', { color: '#cfc9be', scale: 0.8 }), carpet: mat('#3d4a63', { roughness: 1 }), carpet2: mat('#6a3a34', { roughness: 1 }), grey: mat('#6f7276', { roughness: 1 }), boards: surface('oakfloor', { color: '#d8b48c' }), court: surface('oakfloor', { color: '#f0cf9c' }), flag: surface('flagstone', { color: '#b8b4aa', snow: 0 }), rubber: mat('#2f3338', { roughness: 0.95 }), green: mat('#2f6b4a', { roughness: 0.9 }), conc: mat('#8d8a84', { roughness: 0.95 }), vinyl: mat('#c4ccc8', { roughness: 0.6 }),
  wood: surface('oakgrain', { color: '#a87848', scale: 1 }), dark: surface('oakgrain', { color: '#5c3a22', scale: 1 }), pale: mat('#d8c4a0', { roughness: 0.6 }), cloth: mat('#27457f', { roughness: 1 }), cloth2: mat('#7a2f36', { roughness: 1 }), cloth3: mat('#4c6b52', { roughness: 1 }), sheet: mat('#eef0f2', { roughness: 1 }), black: mat('#1b1d20', { roughness: 0.5 }), screen: glow('#5a86c8', 0.9), board: mat('#24423a', { roughness: 0.8 }), wboard: mat('#f6f8f8', { roughness: 0.3 }), paint: mat('#f4f1e6', { roughness: 0.6 }), red: mat('#a83232', { roughness: 0.5 }), yellow: mat('#d8a832', { roughness: 0.6 }), porcelain: mat('#f4f6f6', { roughness: 0.25 }), stone: mat('#3a3c40', { roughness: 0.4 }), lampshade: glow('#7ad69a', 1.1), candle: glow('#ffd48a', 2), glassy: new THREE.MeshStandardMaterial({ color: '#cfe6ea', transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }), books: books(),
  cast: surface('castconcrete', { emissive: '#a08a68', emissiveIntensity: 0.16 }), waffle: surface('waffle', { emissive: '#a08a68', emissiveIntensity: 0.16 }), rubblew: surface('rubble', { emissive: '#8a8078', emissiveIntensity: 0.1 }), warmstone: surface('dukestone', { color: '#cfd4d6', variation: 0.15 }), slatef: surface('flagstone', { color: '#94979a', snow: 0, scale: 3, emissive: '#80776c', emissiveIntensity: 0.1 }), brcarpet: surface('fabric', { color: '#6a5a48', scale: 0.9 }),
  floors: { atrium: 'slatef', gallery: 'slatef', brfood: 'slatef', unistore: 'brcarpet', brlounge: 'slatef', venues: 'flag', pub: 'boards', commons: 'boards', towerhall: 'flag', greathall: 'boards', pool: 'tile', corridor: null, dorm: 'boards', common: 'carpet', lobby: 'carpet', bath: 'vinyl', office: 'carpet', seminar: 'carpet', lecture: 'grey', class: 'grey', lab: 'vinyl', stacks: 'carpet', reading: 'boards', gothic: 'boards', lounge: 'boards', dining: 'tile', kitchen: 'vinyl', theatre: 'carpet2', court: 'court', tennis: 'green', gym: 'rubber', weights: 'rubber', garage: 'conc', exam: 'vinyl', waiting: 'carpet', shop: 'boards', trophy: 'boards', server: 'grey', lockers: 'vinyl', store: 'conc', machine: 'conc', hall: 'flag', chapelroom: 'flag', music: 'boards' },
});

// ---------------------------------------------------------------- what is in each kind of building
// width: of the rooms along a corridor; depth: how deep they like to be; open(L, D, n): is this whole wing one space?
const pick = (...list) => (size, f, h) => { let a = 0; const sum = list.reduce((s, q) => s + q[1], 0); for (const [k, p] of list) if ((a += p / sum) > h) return k; return list[0][0]; };
const sized = (small, mid, big) => (size, f, h, id, n) => (size < 26 ? small : size < 62 ? mid : big)(size, f, h, id, n);
export const looks = {
  dorm: { depth: 4, width: [3.5, 4.5], floor: 'tile', wall: 'white', pick: (size, f, h) => (size > 34 ? 'common' : size < 9 ? 'store' : h < 0.1 ? 'bath' : h < 0.17 ? 'common' : 'dorm') },
  academic: { depth: 6, width: [4, 8], floor: 'tile', wall: 'cream', pick: sized(pick(['office', 9], ['store', 1]), pick(['seminar', 4], ['office', 3], ['class', 4]), pick(['class', 3], ['lecture', 3], ['reading', 1])) },
  science: { depth: 7, width: [5, 9], floor: 'vinyl', wall: 'white', pick: sized(pick(['office', 6], ['store', 2]), pick(['lab', 5], ['office', 2], ['server', 1], ['seminar', 1]), pick(['lab', 5], ['machine', 2], ['lecture', 2])) },
  library: { depth: 7, width: [5, 9], floor: 'carpet', wall: 'cream', open: (L, D, n) => (D >= 11 && n < 3 ? 'stacks' : null), pick: sized(pick(['office', 3], ['seminar', 2]), pick(['reading', 3], ['seminar', 2], ['stacks', 2]), pick(['stacks', 3], ['reading', 3])) },
  divinity: { depth: 6, width: [4, 8], floor: 'flag', wall: 'cream', pick: sized(pick(['office', 9], ['store', 1]), pick(['seminar', 4], ['class', 3], ['music', 1]), pick(['lecture', 2], ['class', 2], ['reading', 2])) },
  union: { depth: 9, width: [6, 11], corridor: 3.5, floor: 'tile', wall: 'plaster', pick: sized(pick(['office', 4], ['store', 1]), pick(['shop', 2], ['lounge', 3], ['seminar', 2], ['office', 2]), pick(['lounge', 3], ['dining', 3], ['shop', 2])) },
  bryan: { depth: 9, width: [6, 11], corridor: 3.5, floor: 'brcarpet', wall: 'cast', lining: 'rubblew', roof: 'waffle', pick: sized(pick(['office', 4], ['store', 1]), pick(['lounge', 3], ['seminar', 3], ['office', 2]), pick(['lounge', 3], ['seminar', 2], ['music', 1])) },
  brodhead: { depth: 9, width: [6, 11], corridor: 3.5, floor: 'flag', wall: 'cream', lining: 'warmstone', pick: sized(pick(['office', 4], ['store', 1]), pick(['lounge', 3], ['seminar', 2], ['kitchen', 1]), pick(['lounge', 3], ['dining', 2])) },
  pavilion: { depth: 9, width: [6, 11], floor: 'boards', wall: 'plaster', open: (L, D, n) => (n === 0 ? 'dining' : null), pick: sized(pick(['store', 1]), pick(['kitchen', 1]), pick(['lounge', 1])) },
  clinic: { depth: 4.5, width: [3.5, 5], floor: 'vinyl', wall: 'white', pick: sized(pick(['exam', 6], ['office', 3], ['bath', 1]), pick(['waiting', 2], ['exam', 1], ['seminar', 1]), pick(['waiting', 1], ['weights', 1])) },
  gym: { depth: 6, width: [5, 9], floor: 'tile', wall: 'brickw', pick: sized(pick(['office', 3], ['store', 1]), pick(['lockers', 3], ['weights', 2], ['office', 1]), pick(['weights', 3], ['lockers', 1])) },
  team: { depth: 6, width: [4.5, 8], floor: 'carpet', wall: 'white', pick: sized(pick(['office', 3]), pick(['office', 2], ['lockers', 1], ['trophy', 2], ['seminar', 1]), pick(['trophy', 2], ['weights', 2], ['lecture', 1])) },
  garage: { depth: 99, width: [9, 9], floor: 'conc', wall: 'raw', leaf: false, open: () => 'garage', pick: () => 'store' },
  office: { depth: 6, width: [4, 7], floor: 'tile', wall: 'white', pick: sized(pick(['office', 6], ['store', 1]), pick(['server', 3], ['office', 3], ['seminar', 1]), pick(['server', 2], ['lounge', 1])) },
  sports: { depth: 9, width: [6, 11], floor: 'rubber', wall: 'raw', pick: sized(pick(['store', 1]), pick(['lockers', 1]), pick(['weights', 1])) },
};

// the largest rectangle of cells that belongs to a room, in local metres
function rectOf(H, r) {
  if (r.rect) return r.rect;
  const { nx, lab } = H; let i0 = 1e9, i1 = -1, j0 = 1e9, j1 = -1;
  for (const k of r.cells) { const i = k % nx, j = (k / nx) | 0; if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  const n = i1 - i0 + 1, h = new Int32Array(n + 1); let best = [i0, j0, i0 + 1, j0 + 1], most = 0;
  for (let j = j0; j <= j1; j++) {
    for (let a = 0; a < n; a++) h[a] = lab[j * nx + i0 + a] === r.id ? h[a] + 1 : 0;
    const st = [];
    for (let a = 0; a <= n; a++) { let s = a; while (st.length && st.at(-1)[1] >= h[a]) { const [b, q] = st.pop(); s = b; if (q * (a - b) > most) { most = q * (a - b); best = [i0 + b, j - q + 1, i0 + a, j + 1]; } } st.push([s, h[a]]); }
  }
  return (r.rect = [H.u0 + best[0] * S, H.w0 + best[1] * S, H.u0 + best[2] * S, H.w0 + best[3] * S]);
}

// ---------------------------------------------------------------- furnishing
export function furnish(H, T, r, f, y, top, bx, lights) {
  const m = M(), kind = r.now, [X0, Z0, X1, Z1] = rectOf(H, r), W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2, lamp = Math.min(top - 0.1, y + 5.5);
  let seed = (r.id * 977 + f * 331 + 17) % 9973 + 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  // keep the way in clear: a square metre and a half inside every doorway, and behind the front doors
  const doors = (r.doors || []).map((g) => (g.v ? [H.u0 + (g.i + g.n / 2) * S, H.w0 + g.j * S, g.n * S / 2] : [H.u0 + g.i * S, H.w0 + (g.j + g.n / 2) * S, g.n * S / 2]));
  if (!f) for (const d of H.doors) { const p = H.loc(d.x - d.nx, d.z - d.nz); doors.push([p[0], p[1], 1.3]); }
  const clash = (a, b, c, d) => doors.some(([x, z, w]) => a < x + w + 0.75 && c > x - w - 0.75 && b < z + w + 0.75 && d > z - w - 0.75);
  const hold = []; // a piece of furniture is all or nothing
  const piece = (x, z, q, w, d, make) => { // w wide along the wall, d deep, its back at (x, z), facing q: 0 +z, 1 +x, 2 -z, 3 -x
    const P = (a, b) => (q === 0 ? [x + a, z + b] : q === 1 ? [x + b, z - a] : q === 2 ? [x - a, z - b] : [x - b, z + a]), [a0, b0] = P(-w / 2, 0), [a1, b1] = P(w / 2, d), B = [Math.min(a0, a1), Math.min(b0, b1), Math.max(a0, a1), Math.max(b0, b1)];
    if (B[0] < X0 - 0.12 || B[1] < Z0 - 0.12 || B[2] > X1 + 0.12 || B[3] > Z1 + 0.12 || clash(...B) || hold.some((o) => B[0] < o[2] - 0.02 && B[2] > o[0] + 0.02 && B[1] < o[3] - 0.02 && B[3] > o[1] + 0.02)) return false;
    hold.push(B);
    make((mt, p, h0, b, s, h1, c) => { const [u0, w0] = P(p, b), [u1, w1] = P(s, c); bx(mt, Math.min(u0, u1), y + h0, Math.min(w0, w1), Math.max(u0, u1), y + h1, Math.max(w0, w1)); }, (h, occ = false) => H.solid(B[0], y, B[1], B[2], y + h, B[3], occ, 'wood'), P);
    return true;
  };
  const walls = [[X0, Z0, 0, W], [X0, Z1, 1, D], [X1, Z1, 2, W], [X1, Z0, 3, D]]; // corner, direction it looks, length
  const spot = (q, s) => (q === 0 ? [X0 + s, Z0] : q === 1 ? [X0, Z1 - s] : q === 2 ? [X1 - s, Z1] : [X1, Z0 + s]);
  const along = (q, w, gap, fn, from = 0.1, most = 99) => { const L = walls[q][3]; let n = 0; for (let s = from + w / 2; s + w / 2 <= L - 0.05 && n < most; s += w + gap) { fn(...spot(q, s), q, s); n++; } };
  const long = W >= D ? 0 : 1;

  // ---- the pieces
  const chair = (x, z, q, c = m.wood) => piece(x, z, q, 0.44, 0.44, (b, s) => { b(c, -0.22, 0.42, 0, 0.22, 0.47, 0.44); b(c, -0.22, 0.47, 0, 0.22, 0.88, 0.05); for (const p of [-0.2, 0.16]) for (const d of [0.02, 0.38]) b(m.rail, p, 0, d, p + 0.04, 0.42, d + 0.04); });
  const desk = (x, z, q, w = 1.3, screen = true, c = m.wood) => piece(x, z, q, w, 1.25, (b, s, P) => { b(c, -w / 2, 0.7, 0, w / 2, 0.75, 0.65); b(c, -w / 2, 0, 0.02, -w / 2 + 0.04, 0.7, 0.62); b(c, w / 2 - 0.42, 0, 0.02, w / 2, 0.7, 0.6); if (screen) { b(m.black, -0.32, 0.84, 0.14, 0.24, 1.2, 0.17); b(m.screen, -0.3, 0.86, 0.17, 0.22, 1.18, 0.175); b(m.black, -0.3, 0.75, 0.32, 0.16, 0.77, 0.46); } b(m.cloth, -0.24, 0.42, 0.78, 0.2, 0.48, 1.2); b(m.cloth, -0.24, 0.48, 1.16, 0.2, 0.95, 1.22); b(m.rail, -0.05, 0, 0.95, 0.01, 0.42, 1.01); const [p, d] = P(-w / 2, 0), [e, g] = P(w / 2, 0.65); H.solid(Math.min(p, e), y, Math.min(d, g), Math.max(p, e), y + 0.75, Math.max(d, g), false, 'wood'); });
  const shelf = (x, z, q, w = 0.95, h = 2.05, c = m.wood) => piece(x, z, q, w, 0.34, (b, s) => { b(c, -w / 2, 0, 0, w / 2, h, 0.03); for (const p of [-w / 2, w / 2 - 0.03]) b(c, p, 0, 0, p + 0.03, h, 0.34); for (let k = 0; k * 0.38 < h - 0.1; k++) { b(c, -w / 2, k * 0.38 + 0.02, 0, w / 2, k * 0.38 + 0.05, 0.33); if (k * 0.38 + 0.36 < h) b(m.books, -w / 2 + 0.03, k * 0.38 + 0.05, 0.03, w / 2 - 0.03, k * 0.38 + 0.33, 0.27); } b(c, -w / 2, h - 0.03, 0, w / 2, h, 0.34); s(h, true); });
  const sofa = (x, z, q, w = 1.9, c = m.cloth) => piece(x, z, q, w, 0.85, (b, s) => { b(c, -w / 2, 0.1, 0, w / 2, 0.42, 0.85); b(c, -w / 2, 0.42, 0, w / 2, 0.85, 0.22); for (const p of [-w / 2, w / 2 - 0.18]) b(c, p, 0.42, 0, p + 0.18, 0.62, 0.85); s(0.45); });
  const table = (x, z, w = 1.4, d = 0.9, h = 0.74, c = m.wood) => piece(x, z - d / 2, 0, w, d, (b, s) => { b(c, -w / 2, h - 0.05, 0, w / 2, h, d); for (const p of [-w / 2 + 0.05, w / 2 - 0.11]) for (const e of [0.05, d - 0.11]) b(m.rail, p, 0, e, p + 0.06, h - 0.05, e + 0.06); s(h); });
  const lampsAt = (gap = 6, power = 1, c = m.strip) => { // rows of ceiling lights, a real one for every few
    const nx = Math.max(1, Math.round(W / gap)), nz = Math.max(1, Math.round(D / gap)); let k = 0;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = X0 + (i + 0.5) * W / nx, z = Z0 + (j + 0.5) * D / nz; bx(c, x - (long ? 0.12 : 0.6), lamp - 0.06, z - (long ? 0.6 : 0.12), x + (long ? 0.12 : 0.6), lamp, z + (long ? 0.6 : 0.12)); if (nx * nz < 5 || (i + j * nx) % Math.ceil(nx * nz / 8) === 0) lights.push([x, lamp - 0.5, z, power]); k++; }
    if (top > lamp + 0.3) for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = X0 + (i + 0.5) * W / nx, z = Z0 + (j + 0.5) * D / nz; bx(m.rail, x - 0.015, lamp, z - 0.015, x + 0.015, top, z + 0.015); }
  };
  const grid = (gx, gz, fn, pad = 1.2) => { const nx = Math.floor((W - 2 * pad) / gx + 0.01), nz = Math.floor((D - 2 * pad) / gz + 0.01); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) fn(cx + (i - (nx - 1) / 2) * gx, cz + (j - (nz - 1) / 2) * gz, i, j); };
  const seatedTable = (x, z, w = 1.4, c = m.wood) => { if (table(x, z, w, 0.9, 0.74, c)) for (const s of [-1, 1]) for (let p = -w / 2 + 0.4; p <= w / 2 - 0.3; p += 0.6) s < 0 ? chair(x + p, z - 1.0, 0) : chair(x + p, z + 1.0, 2); };
  // rows of seats facing wall q; `step` raises every row
  const rows = (q, gap, make, from, back = 1.1, aisle = 1.3) => { const L = walls[q][3], depth = q % 2 ? W : D; for (let d = from; d < depth - back; d += gap) for (const [a, b] of L > 9 ? [[aisle, L / 2 - 0.7], [L / 2 + 0.7, L - aisle]] : [[Math.min(aisle, 1.2), L - Math.min(aisle, 1.2)]]) if (b - a > 0.8) { const [x, z] = spot(q, (a + b) / 2), o = q === 0 ? [0, d] : q === 1 ? [d, 0] : q === 2 ? [0, -d] : [-d, 0]; make(x + o[0], z + o[1], (q + 2) % 4, b - a, d); } };
  const front = () => { const s = walls.map(([, , q, L]) => { const e = [[cx, Z0], [X0, cz], [cx, Z1], [X1, cz]][q]; return Math.min(6, ...doors.map(([x, z]) => Math.hypot(x - e[0], z - e[1]))) + (q % 2 === long ? 0 : 2) + (L > 3 ? 1 : -5) - (H.wins.some(([a, b, h]) => { const p = H.loc(a, b); return h > y && h < y + 3 && Math.abs(q % 2 ? p[0] - e[0] : p[1] - e[1]) < 1.2 && Math.abs(q % 2 ? p[1] - e[1] : p[0] - e[0]) < 2.5; }) ? 2.5 : 0); }); return s.indexOf(Math.max(...s)); };

  switch (kind) {
    case 'corridor': { // lamps down the whole of it, notice boards and benches where there is wall
      const nx = H.nx, seen = new Set(); let n = 0;
      for (const k of r.cells) { const i = k % nx, j = (k / nx) | 0, a = Math.floor(i / 11), b = Math.floor(j / 11), key = a + ',' + b; if (seen.has(key) || i % 11 < 5 || j % 11 < 5 && !(j % 11)) continue; if ([1, -1, nx, -nx].some((o) => H.lab[k + o] !== 1)) continue; seen.add(key); const x = H.u0 + (i + 0.5) * S, z = H.w0 + (j + 0.5) * S; bx(m.strip, x - 0.3, lamp - 0.05, z - 0.3, x + 0.3, lamp, z + 0.3); lights.push([x, lamp - 0.5, z]); n++; }
      break;
    }
    case 'lobby': lampsAt(5); break; // one walks through here to the rooms behind it
    case 'stairs': lights.push([cx, y + 2.6, cz, 0.8]); break;
    case 'dorm': {
      const bed = (x, z, q) => piece(x, z, q, 2.0, 0.95, (b, s) => { const c = [m.cloth, m.cloth2, m.cloth3][Math.floor(rnd() * 3)]; b(m.wood, -1, 0.2, 0, 1, 0.42, 0.95); b(m.wood, -1, 0, 0, -0.94, 0.9, 0.95); b(m.wood, 0.94, 0, 0, 1, 0.7, 0.95); b(m.sheet, -0.94, 0.42, 0.03, 0.94, 0.6, 0.92); b(c, -0.35, 0.58, 0.01, 0.95, 0.64, 0.95); b(m.sheet, -0.9, 0.6, 0.2, -0.5, 0.7, 0.75); s(0.62); });
      const q0 = 1 - long === 0 ? 0 : 1; let beds = 0; for (const q of [front(), 0, 1, 2, 3]) { for (const s of [1.1, walls[q][3] - 1.1]) if (beds < 2 && walls[q][3] > 2.2 && bed(...spot(q, s), q)) beds++; }
      let n = 0; for (const q of [q0, 2, 3, 1, 0]) along(q, 1.15, 0.2, (x, z, w) => { if (n < 2 && desk(x, z, w, 1.1)) n++; });
      let c = 0; for (const q of [0, 1, 2, 3]) along(q, 0.9, 0.3, (x, z, w) => { if (c < 2 && piece(x, z, w, 0.9, 0.55, (b, s) => { b(m.pale, -0.45, 0, 0, 0.45, 1.95, 0.55); b(m.rail, -0.01, 0.1, 0.55, 0.01, 1.85, 0.56); s(1.95, true); })) c++; });
      { const q = Math.floor(rnd() * 4), [x, z] = spot(q, walls[q][3] / 2), P = [m.blue, m.red, m.yellow, m.green][Math.floor(rnd() * 4)]; if (!clash(x - 0.4, z - 0.4, x + 0.4, z + 0.4)) q % 2 ? bx(P, x - 0.02, y + 1.3, z - 0.35, x + 0.02, y + 2.1, z + 0.35) : bx(P, x - 0.35, y + 1.3, z - 0.02, x + 0.35, y + 2.1, z + 0.02); }
      bx([m.carpet, m.carpet2, m.grey][r.id % 3], cx - Math.min(0.9, W / 4), y, cz - Math.min(0.9, D / 4), cx + Math.min(0.9, W / 4), y + 0.02, cz + Math.min(0.9, D / 4)); lampsAt(6, 0.8); break;
    }
    case 'common': case 'lounge': case 'waiting': {
      const q = front(); piece(...spot(q, walls[q][3] / 2), q, 1.6, 0.25, (b) => { b(m.black, -0.75, 1.1, 0.02, 0.75, 2.0, 0.08); b(m.screen, -0.71, 1.14, 0.08, 0.71, 1.96, 0.085); });
      for (const w of [0, 1, 2, 3]) if (r.through ? w === (q + 2) % 4 : w !== q || kind !== 'common') along(w, 1.9, kind === 'waiting' ? 0.5 : 1.6, (x, z, v, s) => sofa(x, z, v, 1.9, [m.cloth, m.cloth2, m.cloth3][(r.id + w) % 3]), 0.8);
      if (!r.through) grid(4.6, 4.2, (x, z, i, j) => { if ((i + j) % 2) seatedTable(x, z, 1.4); else { table(x, z, 1.1, 0.7, 0.42, m.dark); sofa(x, z - 0.75, 2, 1.9, m.cloth3); sofa(x, z + 0.75, 0, 1.9, m.cloth2); } }, 1.4);
      if (kind === 'waiting') { const [x, z] = spot((q + 2) % 4, walls[(q + 2) % 4][3] / 2); piece(x, z, (q + 2) % 4, 3, 1.5, (b, s, P) => { b(m.wood, -1.5, 0, 1.1, 1.5, 1.1, 1.5); b(m.paint, -1.55, 1.1, 1.05, 1.55, 1.14, 1.55); s(1.1); }); }
      lampsAt(5.5); break;
    }
    case 'office': {
      const q = front(); let n = 0; along(q, 1.5, 0.6, (x, z, w) => { if (n < Math.ceil(walls[q][3] / 4)) { if (desk(x, z, w, 1.5)) n++; } }, 0.4);
      for (const w of [0, 1, 2, 3]) if (w !== q) along(w, 0.95, 0.02, (x, z, v, s) => { if (rnd() < 0.55) shelf(x, z, v, 0.95, 1.9); });
      chair(cx, cz + 0.2, 0); lampsAt(6); break;
    }
    case 'seminar': { const L = Math.max(1.4, (long ? D : W) - 3.2); if (long) { if (piece(cx, cz - L / 2, 0, 1.3, L, (b, s) => { b(m.dark, -0.65, 0.69, 0, 0.65, 0.75, L); b(m.dark, -0.2, 0, 0.4, 0.2, 0.69, L - 0.4); s(0.75); })) for (let p = -L / 2 + 0.5; p < L / 2; p += 0.8) { chair(cx - 1.25, cz + p, 1, m.cloth); chair(cx + 1.25, cz + p, 3, m.cloth); } } else if (piece(cx, cz - 0.65, 0, L, 1.3, (b, s) => { b(m.dark, -L / 2, 0.69, 0, L / 2, 0.75, 1.3); b(m.dark, -L / 2 + 0.4, 0, 0.45, L / 2 - 0.4, 0.69, 0.85); s(0.75); })) for (let p = -L / 2 + 0.5; p < L / 2; p += 0.8) { chair(cx + p, cz - 1.25, 0, m.cloth); chair(cx + p, cz + 1.25, 2, m.cloth); }
      const q = front(); piece(...spot(q, walls[q][3] / 2), q, 2.4, 0.1, (b) => { b(m.wboard, -1.2, 0.9, 0, 1.2, 2.1, 0.04); b(m.steel, -1.2, 0.86, 0, 1.2, 0.9, 0.09); }); lampsAt(5); break; }
    case 'class': case 'lecture': {
      const q = front(), L = walls[q][3], w = Math.min(L - 1, 5), big = kind === 'lecture'; piece(...spot(q, L / 2), q, w, 0.12, (b) => { b(big ? m.wboard : m.board, -w / 2, 0.85, 0, w / 2, 2.2, 0.04); b(m.wood, -w / 2, 0.8, 0, w / 2, 0.85, 0.12); });
      const [x, z] = spot(q, L / 2), o = [[0, 1.1], [1.1, 0], [0, -1.1], [-1.1, 0]][q]; piece(x + o[0], z + o[1], q, 1.5, 0.65, (b, s) => { b(m.wood, -0.75, 0, 0, 0.75, big ? 1.1 : 0.76, 0.65); s(big ? 1.1 : 0.76); });
      rows(q, big ? 1.35 : 1.5, (a, c, p, w) => piece(a, c, p, w, 1.0, (b, s, P) => { b(m.pale, -w / 2, 0.68, 0.55, w / 2, 0.73, 1); b(m.wood, -w / 2, 0.1, 0.94, w / 2, 0.68, 0.98); for (let e = -w / 2 + 0.35; e < w / 2 - 0.1; e += 0.65) { b(m.cloth, e - 0.23, 0.42, 0, e + 0.23, 0.47, 0.42); b(m.cloth, e - 0.23, 0.47, 0, e + 0.23, 0.9, 0.05); b(m.rail, e - 0.03, 0, 0.2, e + 0.03, 0.42, 0.26); } s(0.73); }), 3.2);
      lampsAt(5.5); break;
    }
    case 'lab': { const q = long ? 0 : 1, Ln = (long ? D : W); for (let s = 2; s < (long ? W : D) - 1.6; s += 2.9) { const w = Ln - 2.8; if (w < 1.2) break; const [x, z] = long ? [X0 + s, cz] : [cx, Z0 + s]; piece(long ? x - 0.65 : x, long ? z : z - 0.65, long ? 1 : 0, w, 1.3, (b, st) => { b(m.pale, -w / 2, 0, 0.1, w / 2, 0.86, 1.2); b(m.stone, -w / 2 - 0.03, 0.86, 0, w / 2 + 0.03, 0.92, 1.3); b(m.steel, -w / 2, 1.35, 0.55, w / 2, 1.38, 0.75); for (let p = -w / 2 + 0.3; p < w / 2 - 0.2; p += 0.75) { const k = Math.floor(rnd() * 5); if (k === 0) b(m.black, p, 0.92, 0.15, p + 0.35, 1.25, 0.45); else if (k === 1) { b(m.glassy, p, 0.92, 0.2, p + 0.12, 1.15, 0.32); b(m.lampshade, p + 0.01, 0.93, 0.21, p + 0.11, 1.03, 0.31); } else if (k === 2) { b(m.steel, p, 0.92, 0.85, p + 0.4, 1.3, 1.15); b(m.screen, p + 0.05, 1.05, 1.15, p + 0.35, 1.25, 1.155); } else if (k === 3) b(m.yellow, p, 0.92, 0.9, p + 0.25, 1.1, 1.1); } st(0.92); }); }
      for (const w of [0, 1, 2, 3]) along(w, 1.5, 0.9, (x, z, v) => { if (rnd() < 0.5) piece(x, z, v, 1.5, 0.75, (b, s) => { b(m.white, -0.75, 0, 0, 0.75, 2.2, 0.72); b(m.black, -0.65, 0.95, 0.72, 0.65, 1.95, 0.73); b(m.glassy, -0.65, 0.95, 0.74, 0.65, 1.95, 0.745); s(2.2, true); }); }, 0.5); void q; lampsAt(5); break; }
    case 'stacks': { const q = long, L = q ? D : W, A = q ? W : D, n = Math.floor((A - 2.4) / 2.1); // ranges of double-sided shelves with a cross aisle every ten metres
      for (let i = 0; i < n; i++) { const c = (i - (n - 1) / 2) * 2.1; for (let s = 1.6; s < L - 2.4;) { const w = Math.min(6, L - 1.6 - s), p = s + w / 2; if (w > 1) piece(q ? cx + c - 0.3 : X0 + p, q ? Z0 + p : cz + c - 0.3, q ? 1 : 0, w, 0.6, (b, st) => { b(m.steel, -w / 2, 0, 0.28, w / 2, 2.15, 0.32); for (const e of [-w / 2, w / 2 - 0.04]) b(m.wood, e, 0, 0, e + 0.04, 2.2, 0.6); for (let k = 0; k < 6; k++) { b(m.steel, -w / 2, k * 0.36 + 0.04, 0, w / 2, k * 0.36 + 0.06, 0.6); for (let e = -w / 2 + 0.04; e < w / 2 - 0.1; e += 0.98) b(m.books, e, k * 0.36 + 0.06, 0.03, Math.min(e + 0.95, w / 2 - 0.04), k * 0.36 + 0.33, 0.57); } b(m.steel, -w / 2, 2.15, 0, w / 2, 2.18, 0.6); st(2.2, true); }); s += w + 1.7; } }
      lampsAt(5.5, 1.8); break; }
    case 'reading': grid(3.4, 3.0, (x, z) => seatedTable(x, z, 2.0, m.dark), 0.9); for (const w of [0, 1, 2, 3]) along(w, 0.95, 0.01, (x, z, v) => shelf(x, z, v, 0.95, 2.05, m.dark)); lampsAt(5.5); break;
    case 'gothic': gothicRoom(); break;
    case 'greathall': greatHall(); break;
    case 'chapelroom': { const q = long ? 0 : 1, L = walls[q ? 1 : 0][3]; void L; const e = long ? 1 : 0; piece(...spot(e, walls[e][3] / 2), e, 3, 2, (b, s) => { b(m.wood, -1.5, 0, 0, 1.5, 0.2, 2); b(m.dark, -1, 0.2, 0.8, 1, 1.15, 1.5); b(m.sheet, -0.4, 1.15, 0.75, 0.4, 1.17, 1.55); b(m.wood, -0.08, 1.4, 0, 0.08, 4, 0.1); b(m.wood, -0.6, 3.1, 0, 0.6, 3.26, 0.1); s(1.1); }); rows(e, 1.1, (x, z, p, w) => piece(x, z, p, w, 0.6, (b, s) => { b(m.wood, -w / 2, 0.38, 0.05, w / 2, 0.44, 0.5); b(m.wood, -w / 2, 0.38, 0, w / 2, 0.92, 0.05); for (const c of [-w / 2, w / 2 - 0.06]) b(m.wood, c, 0, 0, c + 0.06, 0.95, 0.55); s(0.46); }), 4); lampsAt(5, 1.2); break; }
    case 'dining': grid(3.4, 3.1, (x, z, i, j) => seatedTable(x, z, 1.6, (i + j) % 2 ? m.wood : m.pale), 1); { const q = front(), w = Math.min(walls[q][3] - 2, 8); if (w > 2) piece(...spot(q, walls[q][3] / 2), q, w, 2, (b, s) => { b(m.wood, -w / 2, 0, 1.4, w / 2, 1.05, 2); b(m.stone, -w / 2 - 0.05, 1.05, 1.35, w / 2 + 0.05, 1.1, 2.05); b(m.steel, -w / 2, 0, 0, w / 2, 0.9, 0.6); b(m.black, -w / 2 + 0.3, 1.9, 0.02, w / 2 - 0.3, 2.5, 0.06); for (let p = -w / 2 + 0.5; p < w / 2 - 0.9; p += 1.5) b(m.candle, p, 2.05, 0.06, p + 0.9, 2.1, 0.07); s(1.1); }); } lampsAt(5.5); break;
    case 'kitchen': for (const w of [0, 1, 2, 3]) along(w, 1.2, 0.02, (x, z, v) => piece(x, z, v, 1.2, 0.7, (b, s) => { b(m.steel, -0.6, 0, 0, 0.6, 0.9, 0.7); b(m.black, -0.5, 0.2, 0.7, 0.5, 0.7, 0.71); b(m.steel, -0.6, 1.5, 0, 0.6, 2.1, 0.35); s(0.9); })); table(cx, cz, Math.min(3, W - 3), 1, 0.9, m.steel); lampsAt(5); break;
    case 'bath': { // stalls and showers along one wall, basins under a mirror opposite (the fixtures of restroom.js)
      const W0 = wash(), base = Math.atan2(-H.rz, H.rx), set = (fn, x, z, q, ...a) => { const [p, o] = H.world(x, z); fn(T, p, y, o, base + q * Math.PI / 2, ...a); }, q = front(); let n = 0;
      const stall = (x, z, v) => piece(x, z, v, 0.95, 1.4, (b, s, P) => {
        b(W0.stall, -0.475, 0.28, 0, -0.45, 2.0, 1.4); b(W0.stall, 0.45, 0.28, 0, 0.475, 2.0, 1.4); b(W0.steel, -0.475, 2.0, 1.36, 0.475, 2.05, 1.4); b(W0.steel, -0.475, 0, 1.36, -0.44, 2.0, 1.4); b(W0.steel, 0.44, 0, 1.36, 0.475, 2.0, 1.4);
        if (n++ % 3 === 2) { b(W0.shower, -0.45, 0, 0, 0.45, 2.3, 0.02); b(W0.top, -0.45, 0, 0.9, 0.45, 0.06, 0.98); b(W0.cloth, -0.45, 0.12, 0.93, -0.1, 1.98, 0.96); b(W0.chrome, -0.45, 1.98, 0.93, 0.45, 2.0, 0.95); set(shower, ...P(0, 0.02), v); }
        else { set(toilet, ...P(0, 0), v); b(W0.stall, 0.0, 0.28, 1.37, 0.44, 2.0, 1.39); b(W0.steel, 0.36, 0.6, 0.5, 0.45, 0.76, 0.75); } s(2.0, false); });
      along(q, 0.95, 0, stall); if (!n) for (const w of [0, 1, 2, 3]) if (!n) along(w, 0.95, 0, stall, 0.1, 2);
      let k = 0; for (const w of [(q + 2) % 4, 0, 1, 2, 3]) for (const L of [2.2, 1.5, 0.8]) if (!k) along(w, L, 0.3, (x, z, v) => { if (!k && piece(x, z, v, L, 0.55, (b, s) => { const c = L > 2 ? [-0.72, 0, 0.72] : L > 1 ? [-0.36, 0.36] : [0]; set(basins, x, z, v, L, c); s(0.87); })) k++; });
      lampsAt(5); break;
    }
    case 'exam': piece(...spot(front(), walls[front()][3] / 2), front(), 1.0, 2.0, (b, s) => { b(m.pale, -0.35, 0, 0.1, 0.35, 0.6, 1.9); b(m.cloth3, -0.36, 0.6, 0.05, 0.36, 0.72, 1.95); b(m.sheet, -0.3, 0.72, 0.1, 0.3, 0.74, 1.9); s(0.74); }); for (const w of [0, 1, 2, 3]) along(w, 1.2, 0.6, (x, z, v) => { if (rnd() < 0.5) piece(x, z, v, 1.2, 0.5, (b, s) => { b(m.white, -0.6, 0, 0, 0.6, 0.86, 0.5); b(m.stone, -0.62, 0.86, 0, 0.62, 0.9, 0.52); b(m.white, -0.6, 1.5, 0, 0.6, 2.1, 0.3); s(0.9); }); else chair(x, z, v, m.cloth); }); lampsAt(5); break;
    case 'shop': for (const w of [0, 1, 2, 3]) along(w, 1.2, 0.04, (x, z, v, s0) => piece(x, z, v, 1.2, 0.45, (b, s) => { b(m.wood, -0.6, 0, 0, 0.6, 2.2, 0.04); for (let k = 0; k < 4; k++) { b(m.wood, -0.6, k * 0.52 + 0.1, 0, 0.6, k * 0.52 + 0.13, 0.45); for (let p = -0.5; p < 0.4; p += 0.26) b([m.blue, m.sheet, m.black, m.blue, m.red][Math.floor(rnd() * 5)], p, k * 0.52 + 0.13, 0.06, p + 0.22, k * 0.52 + 0.3 + rnd() * 0.12, 0.38); } s(2.2, true); })); grid(3, 2.8, (x, z) => piece(x, z - 0.4, 0, 1.5, 0.8, (b, s) => { b(m.pale, -0.75, 0, 0, 0.75, 0.8, 0.8); for (let p = -0.65; p < 0.5; p += 0.32) b([m.blue, m.sheet, m.cloth][Math.floor(rnd() * 3)], p, 0.8, 0.15, p + 0.28, 0.92, 0.6); s(0.85); }), 1.5); lampsAt(5); break;
    case 'theatre': theatre(); break;
    case 'court': court(); break;
    case 'tennis': tennis(); break;
    case 'pool': pool(); break;
    case 'weights': case 'gym': grid(3.1, 2.9, (x, z, i, j) => piece(x, z - 0.9, 0, 1.5, 1.8, (b, s) => { if ((i + j) % 3 === 0) { b(m.black, -0.4, 0.05, 0, 0.4, 0.22, 1.8); b(m.rail, -0.42, 0.2, 0, -0.36, 1.25, 0.1); b(m.rail, 0.36, 0.2, 0, 0.42, 1.25, 0.1); b(m.screen, -0.3, 1.15, 0.02, 0.3, 1.4, 0.06); s(0.22); } else if ((i + j) % 3 === 1) { b(m.cloth, -0.16, 0.38, 0.4, 0.16, 0.46, 1.6); b(m.steel, -0.12, 0, 0.5, 0.12, 0.38, 0.6); b(m.steel, -0.12, 0, 1.4, 0.12, 0.38, 1.5); b(m.steel, -0.7, 0.98, 0.52, 0.7, 1.02, 0.56); for (const e of [-0.68, 0.58]) b(m.black, e, 0.8, 0.36, e + 0.1, 1.2, 0.72); for (const e of [-0.3, 0.26]) b(m.steel, e, 0, 0.45, e + 0.04, 1.0, 0.5); s(0.9); } else { b(m.steel, -0.7, 0, 0.2, 0.7, 0.08, 0.7); for (const h of [0.35, 0.75]) { b(m.steel, -0.7, h, 0.2, 0.7, h + 0.04, 0.6); for (let p = -0.62; p < 0.6; p += 0.24) b(m.black, p, h + 0.04, 0.25, p + 0.16, h + 0.2, 0.55); } s(0.95); } }), 0.9); { const q = front(), w = walls[q][3] - 1; piece(...spot(q, walls[q][3] / 2), q, w, 0.05, (b) => b(m.glassy, -w / 2, 0.4, 0.01, w / 2, 2.2, 0.03)); } lampsAt(5.5); break;
    case 'lockers': for (const w of [0, 1, 2, 3]) along(w, 1.2, 0.03, (x, z, v) => piece(x, z, v, 1.2, 0.5, (b, s) => { for (const p of [-0.6, -0.2, 0.2]) { b(m.blue, p, 0.1, 0, p + 0.39, 1.95, 0.48); b(m.steel, p + 0.3, 1, 0.48, p + 0.34, 1.12, 0.5); } s(1.95, true); })); grid(3, 3, (x, z) => piece(x, z - 0.2, 0, 1.8, 0.4, (b, s) => { b(m.wood, -0.9, 0.4, 0, 0.9, 0.46, 0.4); for (const p of [-0.7, 0.6]) b(m.steel, p, 0, 0.1, p + 0.1, 0.4, 0.3); s(0.46); }), 1); lampsAt(5); break;
    case 'trophy': for (const w of [0, 1, 2, 3]) along(w, 1.8, 0.25, (x, z, v) => piece(x, z, v, 1.8, 0.5, (b, s) => { b(m.dark, -0.9, 0, 0, 0.9, 0.7, 0.5); b(m.blue, -0.9, 0.7, 0, 0.9, 2.2, 0.03); b(m.glassy, -0.9, 0.7, 0.47, 0.9, 2.2, 0.49); b(m.dark, -0.9, 2.2, 0, 0.9, 2.3, 0.5); for (const h of [0.7, 1.45]) { b(m.wood, -0.88, h, 0.03, 0.88, h + 0.03, 0.42); for (let p = -0.7; p < 0.7; p += 0.4) { b(m.stone, p, h + 0.03, 0.16, p + 0.16, h + 0.13, 0.32); b(m.yellow, p + 0.04, h + 0.13, 0.2, p + 0.12, h + 0.3, 0.28); b(m.yellow, p, h + 0.3, 0.15, p + 0.16, h + 0.46, 0.33); } } s(2.3, true); })); grid(5, 4, (x, z) => sofa(x, z, 0, 1.9), 1.6); lampsAt(5); break;
    case 'server': case 'machine': grid(kind === 'server' ? 1.6 : 3.6, 2.4, (x, z) => (kind === 'server' ? piece(x, z - 0.5, 0, 1.55, 1, (b, s) => { b(m.black, -0.77, 0, 0, 0.77, 2.1, 1); for (let k = 0; k < 9; k++) b(k % 3 ? m.lampshade : m.screen, -0.6 + (k % 4) * 0.3, 0.3 + k * 0.19, 1, -0.5 + (k % 4) * 0.3, 0.33 + k * 0.19, 1.01); s(2.1, true); }) : piece(x, z - 0.7, 0, 2.2, 1.4, (b, s) => { b(m.steel, -1.1, 0, 0, 1.1, 1.1, 1.4); b(m.green, -0.9, 1.1, 0.2, 0.2, 1.8, 1.2); b(m.black, 0.4, 1.1, 0.5, 0.9, 1.5, 1.2); b(m.screen, 0.45, 1.15, 1.2, 0.85, 1.45, 1.205); s(1.4, true); })), 1); lampsAt(5); break;
    case 'store': for (const w of [0, 1, 2, 3]) along(w, 1.1, 0.2, (x, z, v) => { if (rnd() < 0.6) piece(x, z, v, 1.1, 0.5, (b, s) => { for (let k = 0; k < 4; k++) { b(m.steel, -0.55, k * 0.5 + 0.1, 0, 0.55, k * 0.5 + 0.13, 0.5); for (let p = -0.5; p < 0.3; p += 0.4) if (rnd() < 0.7) b(m.pale, p, k * 0.5 + 0.13, 0.05, p + 0.34, k * 0.5 + 0.45, 0.42); } for (const p of [-0.55, 0.51]) b(m.steel, p, 0, 0, p + 0.04, 2, 0.04); s(2, true); }); }); lampsAt(6, 0.7); break;
    case 'garage': garage(); break;
    case 'music': grid(1.5, 1.5, (x, z, i, j) => { if (j) chair(x, z, 2, m.cloth); }, 1.2); piece(...spot(front(), walls[front()][3] / 2), front(), 1.6, 1.5, (b, s) => { b(m.black, -0.75, 0, 0, 0.75, 1.2, 0.5); b(m.black, -0.7, 0.65, 0.5, 0.7, 0.75, 0.8); b(m.sheet, -0.62, 0.75, 0.56, 0.62, 0.77, 0.78); b(m.dark, -0.35, 0, 1.05, 0.35, 0.5, 1.4); s(1.2); }); lampsAt(5); break;
    default: if (UNION[kind]) UNION[kind]({ H, T, r, f, y, top, bx, lights, m, rnd, piece, along, chair, clash }); else lampsAt(6);
  }

  // ---- the big rooms
  // the Gothic Reading Room: oak tables under chandeliers, panelled bookcases, portraits, a painted timber ceiling
  function gothicRoom() {
    const q = long, L = q ? D : W, A = q ? W : D, P = (s, a) => (q ? [cx + a, Z0 + s] : [X0 + s, cz + a]);
    for (let s = 2.8; s < L - 2; s += 3.4) for (const a of A > 7 ? [-A / 4, A / 4] : [0]) { const [x, z] = P(s, a), w = Math.min(3.2, A / 2 - 1.4); if (q ? piece(x, z - 0.6, 0, w, 1.2, make(w)) : piece(x - 0.6, z, 1, w, 1.2, make(w))) for (const e of [-1, 1]) for (let p = -w / 2 + 0.45; p < w / 2; p += 0.75) q ? chair(x + p, z + e * 1.15, e < 0 ? 0 : 2, m.dark) : chair(x + e * 1.15, z + p, e < 0 ? 1 : 3, m.dark); }
    function make(w) { return (b, s) => { b(m.dark, -w / 2, 0.7, 0, w / 2, 0.77, 1.2); for (const p of [-w / 2 + 0.1, w / 2 - 0.35]) b(m.dark, p, 0, 0.2, p + 0.25, 0.7, 1); for (let p = -w / 2 + 0.6; p < w / 2 - 0.3; p += 1.1) { b(m.yellow, p - 0.02, 0.77, 0.58, p + 0.02, 1.1, 0.62); b(m.lampshade, p - 0.2, 1.1, 0.5, p + 0.2, 1.2, 0.7); } s(0.77); }; }
    for (const w of [0, 1, 2, 3]) along(w, 1.0, 0, (x, z, v) => shelf(x, z, v, 1.0, 2.25, m.dark), 0);
    for (let s = 1.5; s < L; s += 3) { const [a, b] = [P(s - 0.15, -A / 2), P(s + 0.15, A / 2)]; bx(m.dark, Math.min(a[0], b[0]), top - 0.55, Math.min(a[1], b[1]), Math.max(a[0], b[0]), top, Math.max(a[1], b[1])); }
    for (const e of [-0.3, 0, 0.3]) { const [a, b] = [P(0, e * A - 0.1), P(L, e * A + 0.1)]; bx(m.dark, Math.min(a[0], b[0]), top - 0.35, Math.min(a[1], b[1]), Math.max(a[0], b[0]), top, Math.max(a[1], b[1])); }
    for (let s = 3.5; s < L - 1; s += 5.5) { const [x, z] = P(s, 0), h = y + Math.min(4.2, top - y - 1.5); bx(m.rail, x - 0.02, h, z - 0.02, x + 0.02, top, z + 0.02); for (const [a, b] of [[0.9, 0.05], [0.05, 0.9]]) bx(m.yellow, x - a, h - 0.05, z - b, x + a, h, z + b); for (const [a, b] of [[-0.85, 0], [0.85, 0], [0, -0.85], [0, 0.85]]) bx(m.candle, x + a - 0.06, h, z + b - 0.06, x + a + 0.06, h + 0.22, z + b + 0.06); lights.push([x, h - 0.4, z, 2.4]); }
  }
  // the Great Hall: oak panelling, long tables, banners between the windows, chandeliers under a timbered roof
  function greatHall() {
    const q = long, L = q ? D : W, A = q ? W : D, P = (s, a) => (q ? [cx + a, Z0 + s] : [X0 + s, cz + a]), at = (mt, s0, a0, s1, a1, h0, h1) => { const [p, r] = [P(s0, a0), P(s1, a1)]; bx(mt, Math.min(p[0], r[0]), y + h0, Math.min(p[1], r[1]), Math.max(p[0], r[0]), y + h1, Math.max(p[1], r[1])); };
    for (const e of [-1, 1]) for (let s = 0.3; s < L - 1.6; s += 1.6) { const g = e * (A / 2 - 0.02), [px, pz] = P(s + 0.8, g); if (clash(px - 0.7, pz - 0.7, px + 0.7, pz + 0.7)) continue; at(m.dark, s, g, s + 1.6, g - e * 0.06, 0, 0.95); at(m.wood, s + 0.14, g - e * 0.06, s + 1.46, g - e * 0.09, 0.14, 0.8); at(m.dark, s, g, s + 1.6, g - e * 0.12, 0.95, 1.03); }
    for (let s = 3.5; s < L - 4; s += 5) for (const a of [-A / 4, A / 4]) { const [x, z] = P(s, a), w = 3.8; const t = (b, k) => { b(m.dark, -w / 2, 0.7, 0, w / 2, 0.77, 1); for (const p of [-w / 2 + 0.2, w / 2 - 0.4]) b(m.dark, p, 0, 0.2, p + 0.2, 0.7, 0.8); b(m.green, -0.5, 0.77, 0.38, 0.5, 0.83, 0.62); for (const p of [-0.3, 0, 0.3]) b(m.candle, p - 0.02, 0.83, 0.48, p + 0.02, 1.05, 0.52); k(0.77); }; if (q ? piece(x - 0.5, z, 1, w, 1, t) : piece(x, z - 0.5, 0, w, 1, t)) for (const e of [-1, 1]) for (let p = -1.5; p <= 1.6; p += 0.75) q ? chair(x + e * 1.05, z + p, e < 0 ? 1 : 3, m.dark) : chair(x + p, z + e * 1.05, e < 0 ? 0 : 2, m.dark); }
    const H0 = top - y; for (let s = 2; s < L; s += 4.4) { at(m.dark, s - 0.16, -A / 2, s + 0.16, A / 2, H0 - 0.5, H0); for (const e of [-1, 1]) for (let k = 0; k < 5; k++) at(m.dark, s - 0.1, e * (A / 2 - 0.02 - k * 0.32), s + 0.1, e * (A / 2 - 0.36 - k * 0.32), H0 - 2.3 + k * 0.4, H0 - 1.85 + k * 0.4); } for (const a of [-0.33, 0, 0.33]) at(m.dark, 0, a * A - 0.1, L, a * A + 0.1, H0 - 0.35, H0);
    for (let s = 6; s < L - 3; s += 7.5) { const [x, z] = P(s, 0), h = y + 4.6; bx(m.rail, x - 0.02, h, z - 0.02, x + 0.02, top, z + 0.02); for (const [a, b] of [[1.2, 0.06], [0.06, 1.2]]) bx(m.yellow, x - a, h - 0.06, z - b, x + a, h, z + b); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, u = x + Math.cos(a) * 1.15, w = z + Math.sin(a) * 1.15; bx(m.candle, u - 0.06, h, w - 0.06, u + 0.06, h + 0.26, w + 0.06); } lights.push([x, h - 0.4, z, 3.4]); }
  }
  // rows of seats in front of a stage with a curtain
  function theatre() {
    const q = long ? 0 : 1, L = walls[q][3], A = long ? D : W, st = Math.min(6, A * 0.24), w = L - 0.4, h = Math.min(top - y - 0.3, 6.5);
    piece(...spot(q, L / 2), q, w, st, (b, s) => { b(m.boards, -w / 2, 0, 0, w / 2, 0.85, st); b(m.cloth2, -w / 2, 0.85, 0, w / 2, h, 0.12); for (const e of [-1, 1]) b(m.cloth2, e < 0 ? -w / 2 : w / 2 - w * 0.16, 0.85, st - 0.6, e < 0 ? -w / 2 + w * 0.16 : w / 2, h, st - 0.35); b(m.cloth2, -w / 2, h - 0.9, st - 0.6, w / 2, h, st - 0.35); b(m.dark, -0.4, 0.85, st - 1.6, 0.4, 1.95, st - 1.1); s(0.85); });
    { const [x, z] = spot(q, 0.9), o = q ? [st, 0] : [0, st]; for (const k of [0, 1]) piece(x + o[0] + (q ? k * 0.35 : 0), z + o[1] + (q ? 0 : k * 0.35), q, 1.1, 0.34, (b, s) => { b(m.wood, -0.55, 0, 0, 0.55, 0.57 - k * 0.28, 0.34); s(0.57 - k * 0.28); }); }
    rows(q, 1.05, (x, z, p, w) => piece(x, z, p, w, 0.62, (b, s) => { for (let e = -w / 2 + 0.3; e < w / 2 - 0.2; e += 0.58) { b(m.cloth, e - 0.25, 0.3, 0.08, e + 0.25, 0.46, 0.58); b(m.cloth, e - 0.25, 0.46, 0, e + 0.25, 1.0, 0.12); b(m.dark, e + 0.25, 0, 0.06, e + 0.32, 0.62, 0.55); } s(0.48); }), st + 2.2, 1.4);
    lampsAt(6.5, 3.5);
  }
  function lines(x0, z0, x1, z1, c = m.paint, w = 0.05) { for (const [a, b, d, e] of [[x0, z0, x1, z0 + w], [x0, z1 - w, x1, z1], [x0, z0, x0 + w, z1], [x1 - w, z0, x1, z1]]) bx(c, a, y, b, d, y + 0.012, e); }
  function court() { // a basketball floor with folded bleachers along the walls
    const q = long, L = Math.min(28, (q ? D : W) - 3), A = Math.min(15, (q ? W : D) - 3), hx = (q ? A : L) / 2, hz = (q ? L : A) / 2; lines(cx - hx, cz - hz, cx + hx, cz + hz); q ? bx(m.paint, cx - hx, y, cz - 0.025, cx + hx, y + 0.012, cz + 0.025) : bx(m.paint, cx - 0.025, y, cz - hz, cx + 0.025, y + 0.012, cz + hz);
    for (const e of [-1, 1]) { const k = L / 2 - 5.8, a = [e * k, e * L / 2].sort((p, s) => p - s); q ? bx(m.blue, cx - 2.45, y, cz + a[0], cx + 2.45, y + 0.008, cz + a[1]) : bx(m.blue, cx + a[0], y, cz - 2.45, cx + a[1], y + 0.008, cz + 2.45); // the key, a backboard and its post
      const at = (d, s, w, h0, d1, s1, mt) => { const u = [e * d, e * d1].sort((p, v) => p - v); q ? bx(mt, cx + s, y + h0, cz + u[0], cx + s1, y + w, cz + u[1]) : bx(mt, cx + u[0], y + h0, cz + s, cx + u[1], y + w, cz + s1); };
      at(L / 2 - 1.25, -0.9, 3.95, 2.9, L / 2 - 1.2, 0.9, m.glassy); at(L / 2 - 1.7, -0.23, 3.07, 3.03, L / 2 - 1.24, 0.23, m.red); at(L / 2 - 1.2, -0.08, 3.4, 3.2, L / 2 + 0.7, 0.08, m.rail); at(L / 2 + 0.6, -0.15, 3.4, 0, L / 2 + 0.9, 0.15, m.blue); const p = (L / 2 + 0.75) * e; H.solid(q ? cx - 0.2 : cx + p - 0.2, y, q ? cz + p - 0.2 : cz - 0.2, q ? cx + 0.2 : cx + p + 0.2, y + 3.4, q ? cz + p + 0.2 : cz + 0.2, false, 'metal'); }
    for (const w of q ? [1, 3] : [0, 2]) along(w, 4, 0.5, (x, z, v) => piece(x, z, v, 4, 1.1, (b, s) => { for (let k = 0; k < 3; k++) b(k % 2 ? m.blue : m.wood, -2, 0, k * 0.36, 2, 1.3 - k * 0.42, (k + 1) * 0.36 + 0.02); s(1.3); }), 1.5);
    lampsAt(7, 4);
  }
  function pool() { // eight lanes behind a low tiled rim, with starting blocks
    const L = Math.min(25, W - 6), A = Math.min(16, D - 7), x0 = cx - L / 2, z0 = cz - A / 2, x1 = cx + L / 2, z1 = cz + A / 2, r = 0.4; bx(m.water ||= new THREE.MeshStandardMaterial({ color: '#2aa7c4', roughness: 0.08, metalness: 0.1, emissive: '#0e5f78', emissiveIntensity: 0.55 }), x0, y, z0, x1, y + 0.3, z1);
    for (const [a, b, c, d] of [[x0 - r, z0 - r, x1 + r, z0], [x0 - r, z1, x1 + r, z1 + r], [x0 - r, z0, x0, z1], [x1, z0, x1 + r, z1]]) bx(m.white, a, y, b, c, y + 0.44, d);
    H.solid(x0 - r, y, z0 - r, x1 + r, y + 0.44, z1 + r, false, 'tile');
    for (let k = 1; k < 8; k++) { const z = z0 + k * A / 8; for (let x = x0; x < x1 - 0.1; x += 0.5) bx(Math.round((x - x0) * 2) % 2 ? m.red : m.white, x, y + 0.29, z - 0.05, x + 0.48, y + 0.36, z + 0.05); }
    for (let k = 0; k < 8; k++) { const z = z0 + (k + 0.5) * A / 8; bx(m.blue, x0 - r, y + 0.44, z - 0.3, x0, y + 0.85, z + 0.3); bx(m.paint, x0 + 0.6, y + 0.302, z - 0.1, x1 - 0.6, y + 0.306, z + 0.1); }
    along(2, 4, 0.5, (x, z, v) => piece(x, z, v, 4, 1.1, (b, s) => { for (let k = 0; k < 3; k++) b(k % 2 ? m.blue : m.wood, -2, 0, k * 0.36, 2, 1.3 - k * 0.42, (k + 1) * 0.36 + 0.02); s(1.3); }), 1.5);
    lampsAt(7, 4);
  }
  function tennis() { // as many courts as fit side by side, each fenced off by a net curtain
    const q = long, L = q ? D : W, A = q ? W : D, n = Math.max(1, Math.floor(L / 17.5)), p = L / n;
    for (let i = 0; i < n; i++) { const c = (i + 0.5) * p, x = q ? cx : X0 + c, z = q ? Z0 + c : cz, hl = Math.min(11.9, A / 2 - 2), hw = 5.5, hx = q ? hl : hw, hz = q ? hw : hl; bx(m.blue, x - hx, y, z - hz, x + hx, y + 0.006, z + hz); lines(x - hx, z - hz, x + hx, z + hz); q ? lines(x - hl * 0.54, z - 4.1, x + hl * 0.54, z + 4.1) : lines(x - 4.1, z - hl * 0.54, x + 4.1, z + hl * 0.54);
      const N = q ? [x - 0.03, z - 6.4, x + 0.03, z + 6.4] : [x - 6.4, z - 0.03, x + 6.4, z + 0.03]; bx(m.glassy, N[0], y, N[1], N[2], y + 0.9, N[3]); bx(m.paint, N[0], y + 0.9, N[1], N[2], y + 0.98, N[3]); H.solid(N[0], y, N[1], N[2], y + 0.95, N[3], false, 'metal'); for (const e of [-6.4, 6.4]) q ? bx(m.rail, x - 0.05, y, z + e - 0.05, x + 0.05, y + 1.05, z + e + 0.05) : bx(m.rail, x + e - 0.05, y, z - 0.05, x + e + 0.05, y + 1.05, z + 0.05); }
    lampsAt(9, 4.5);
  }
  // rows of parked cars between concrete columns
  function garage() {
    const paint = [m.red, m.blue, m.steel, m.black, m.white, m.cloth3];
    grid(8.4, 16, (x, z, i, j) => { piece(x - 4.1, z - 0.25, 0, 0.5, 0.5, (b, s) => { b(m.raw, -0.25, 0, 0, 0.25, top - y, 0.5); s(top - y, true); });
      for (const e of [-1, 1]) for (const a of [-2.4, 0.1, 2.6]) { bx(m.paint, x + a - 1.27, y, z + (e < 0 ? -5.3 : 0.3), x + a - 1.2, y + 0.01, z + (e < 0 ? -0.3 : 5.3)); if (rnd() < 0.62) piece(x + a, z + e * 0.4, e < 0 ? 2 : 0, 1.8, 4.4, (b, s) => { const c = paint[Math.floor(rnd() * paint.length)]; b(c, -0.88, 0.28, 0, 0.88, 0.78, 4.4); b(m.black, -0.76, 0.78, 0.9, 0.76, 1.32, 3.1); b(c, -0.74, 1.32, 1.1, 0.74, 1.38, 2.8); for (const p of [-0.9, 0.68]) for (const d of [0.5, 3.2]) b(m.black, p, 0, d, p + 0.22, 0.62, d + 0.65); b(m.candle, -0.8, 0.52, 4.4, -0.45, 0.66, 4.41); b(m.candle, 0.45, 0.52, 4.4, 0.8, 0.66, 4.41); s(1.35); }); } }, 1);
    lampsAt(9, 1.3);
  }
}
