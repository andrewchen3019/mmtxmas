// The great spaces of West Union, furnished by hand, and the furniture it shares with the Bryan Center (bryaninside.js).
// West Union (the Brodhead Center): the food hall with its named counters, the pub, the dining room upstairs and the
// lobby under the tower.
//
// `c` is what furnish() in rooms.js hands over: the room in local metres and the pieces to put in it.
import * as THREE from 'three';
import { mat, glow } from '../../models.js';
import { surface } from '../../materials.js';
import { octagon } from './gothic.js';

let U_ = null; const signs = new Map();
export const U = () => (U_ ||= {
  cast: surface('castconcrete', { emissive: '#a08a68', emissiveIntensity: 0.16 }), col: mat('#a39d96', { roughness: 0.8, emissive: '#6a5c48', emissiveIntensity: 0.28 }), oak: surface('oakgrain', { color: '#b9824e', scale: 1 }),
  lime: mat('#a9bf1f', { roughness: 0.75 }), orange: mat('#dd5a1c', { roughness: 0.6 }), navy: mat('#1d2546', { roughness: 0.5 }), magenta: mat('#b3177c', { roughness: 0.7 }), teal: mat('#16687c', { roughness: 0.9 }), stoneg: mat('#777a7e', { roughness: 1 }),
  blue: mat('#2b4590', { roughness: 0.85 }), white: mat('#e8e6df', { roughness: 0.5 }), leaf: mat('#3f7a35', { roughness: 0.8 }), leaf2: mat('#6a9a48', { roughness: 0.8 }), chrome: mat('#b8bcc0', { roughness: 0.25, metalness: 0.8 }), black: mat('#191b1e', { roughness: 0.5 }),
  disc: glow('#fff3dc', 2.2), glass: [['#dfeaff', 0.55], ['#5fb6ff', 0.6], ['#5fe08a', 0.55], ['#f2dc4a', 0.6]].map(([k, i]) => glow(k, i)), warm: glow('#ffca80', 1.3), brass: mat('#b08a3c', { roughness: 0.35, metalness: 0.7 }),
  art: ['#e9c54a', '#dfe3e6', '#c5502a', '#9cbf3a', '#d9b8cc', '#efe6c4'].map((k) => mat(k, { roughness: 0.7 })), linen: mat('#f3efe6', { roughness: 1 }), chalk: mat('#22302a', { roughness: 0.9 }),
});
export function signM(text, bg, fg = '#fff6e0', font = '600 56px Georgia, serif') {
  const k = text + bg; if (signs.has(k)) return signs.get(k);
  const e = document.createElement('canvas'); e.width = 1024; e.height = 128; const g = e.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, 1024, 128); g.fillStyle = fg; g.font = font.replace('56', '78'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 66, 980);
  const t = new THREE.CanvasTexture(e); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const s = new THREE.MeshStandardMaterial({ color: '#111111', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.85, roughness: 0.6 }); signs.set(k, s); return s;
}

// helpers that take places and directions on the campus map instead of the room's own axes
export function tools(c) {
  const { H, T, bx } = c, u = U(), Q = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] };
  const q = (d) => { const [a, b] = Q[d], x = a * H.rx + b * H.rz, z = -a * H.rz + b * H.rx; return Math.abs(z) > 0.5 ? (z > 0 ? 0 : 2) : x > 0 ? 1 : 3; };
  const two = (x0, z0, x1, z1) => { const a = H.loc(x0, z0), b = H.loc(x1, z1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])]; };
  const box = (mt, x0, y0, z0, x1, y1, z1, hard = false) => { const [a, b, d, e] = two(x0, z0, x1, z1); bx(mt, a, y0, b, d, y1, e); if (hard) H.solid(a, y0, b, d, y1, e, false, 'stone'); };
  const at = (x, z, d, w, deep, make) => c.piece(...H.loc(x, z), q(d), w, deep, make);
  const both = (mt, p) => { T.poly(mt, p); T.poly(mt, [...p].reverse()); };
  const disc = (mt, x, z, r, h) => both(mt, Array.from({ length: 12 }, (_, i) => [x + Math.cos(i * Math.PI / 6) * r, h, z + Math.sin(i * Math.PI / 6) * r]));
  const lamp = (x, h, z, p = 1) => c.lights.push([...((v) => [v[0], h, v[1]])(H.loc(x, z)), p]);
  const sign = (text, bg, x, z, d, w, h, y) => { const [a, b] = Q[d], o = [-b * w / 2, a * w / 2], P = (s, k) => [x - o[0] * s, k, z - o[1] * s]; T.poly(signM(text, bg), [P(-1, y), P(1, y), P(1, y + h), P(-1, y + h)], [[0, 0], [1, 0], [1, 1], [0, 1]]); };
  return { u, at, box, both, disc, lamp, sign };
}

// ---------------------------------------------------------------- pieces
const RUG = ['magenta', 'teal', 'orange', 'stoneg', 'navy', 'lime'];
export const pieces = (c, t) => {
  const { u, at, box } = t, { y, rnd } = c, m = c.m;
  const planter = (x, z, d = 's', w = 1.5) => at(x, z, d, w, 0.55, (b, s) => { b(u.white, -w / 2, 0, 0, w / 2, 0.6, 0.55); b(m.dark, -w / 2 + 0.05, 0.6, 0.05, w / 2 - 0.05, 0.62, 0.5); for (let k = -w / 2 + 0.12; k < w / 2 - 0.1; k += 0.17) for (const e of [0.12, 0.32]) { const h = 0.3 + rnd() * 0.42, r = 0.04 + rnd() * 0.07; b(rnd() < 0.5 ? u.leaf : u.leaf2, k - r, 0.6, e - r, k + r, 0.6 + h, e + r); b(u.leaf2, k - r * 1.9, 0.6 + h * 0.6, e - 0.02, k + r * 1.9, 0.6 + h * 0.72, e + 0.08); } s(0.8); });
  // a quilted shell on a swivel foot
  const shell = (x, z, d, mt) => at(x, z, d, 0.8, 0.8, (b, s) => { b(mt, -0.38, 0.34, 0.1, 0.38, 0.44, 0.78); b(mt, -0.38, 0.44, 0.04, 0.38, 0.75, 0.16); b(mt, -0.36, 0.75, 0, 0.36, 1.12, 0.1); for (const e of [-0.42, 0.34]) b(mt, e, 0.4, 0.1, e + 0.08, 0.56, 0.62); b(u.black, -0.04, 0.03, 0.36, 0.04, 0.34, 0.44); b(u.black, -0.28, 0, 0.12, 0.28, 0.035, 0.68); s(0.5); });
  const couch = (x, z, d, w, mt) => at(x, z, d, w, 0.85, (b, s) => { b(mt, -w / 2, 0.18, 0, w / 2, 0.44, 0.85); const n = Math.round(w / 0.65); for (let k = 0; k < n; k++) b(mt, -w / 2 + k * w / n + 0.02, 0.44, 0, -w / 2 + (k + 1) * w / n - 0.02, 0.82, 0.2); for (const e of [-w / 2, w / 2 - 0.1]) b(mt, e, 0.18, 0, e + 0.1, 0.62, 0.85); for (const e of [-w / 2 + 0.05, w / 2 - 0.1]) for (const k of [0.05, 0.75]) b(u.chrome, e, 0, k, e + 0.05, 0.18, k + 0.05); s(0.46); });
  const drum = (x, z, r = 0.32, h = 0.45, mt = u.oak) => { if (at(x, z - r, 's', r * 2, r * 2, (b, s) => s(h))) { octagon(c.T, mt, x, z, r * 0.82, y, y + h - 0.03, r); octagon(c.T, mt, x, z, r + 0.02, y + h - 0.03, y + h, r + 0.02, mt); } };
  const rug = (x, z, w, d) => { const nx = Math.round(w / 0.9), nz = Math.round(d / 0.9); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) box(u[RUG[(i * 2 + j * 3 + (i * j) % 2) % 6]], x - w / 2 + i * w / nx, y, z - d / 2 + j * d / nz, x - w / 2 + (i + 1) * w / nx, y + 0.012, z - d / 2 + (j + 1) * d / nz); };
  const lounge = (x, z, n = 0) => { // a rug with a sofa, shells and drum tables
    rug(x, z, 3.6, 2.7); couch(x, z - 1.75, 's', 2.2, u.navy); drum(x - 0.55, z - 0.1); drum(x + 0.6, z + 0.25);
    shell(x - 1.5, z + 1.45, 'n', n % 2 ? u.magenta : u.lime); shell(x + 0.1, z + 1.65, 'n', n % 2 ? u.lime : u.orange); shell(x + 1.5, z + 1.45, 'n', n % 2 ? u.orange : u.magenta);
  };
  const cafe = (x, z, mt = u.white) => { if (at(x, z - 0.4, 's', 0.8, 0.8, (b, s) => { b(u.chrome, -0.03, 0.03, 0.37, 0.03, 0.72, 0.43); b(u.chrome, -0.25, 0, 0.15, 0.25, 0.03, 0.65); s(0.75); })) octagon(c.T, mt, x, z, 0.4, y + 0.72, y + 0.75, 0.4, mt); for (const [d, a, b] of [['e', -0.95, 0], ['w', 0.95, 0]]) at(x + a, z + b, d, 0.46, 0.46, (k) => { k(u.orange, -0.22, 0.42, 0, 0.22, 0.46, 0.44); k(u.orange, -0.22, 0.5, 0, 0.22, 0.85, 0.04); for (const p of [-0.2, 0.17]) for (const e of [0.02, 0.39]) k(u.chrome, p, 0, e, p + 0.03, 0.42, e + 0.03); }); };
  const booth = (x, z) => at(x, z - 0.95, 's', 1.5, 1.9, (b, s) => { for (const [p, e] of [[0, 0.02], [1.9, 1.88]]) { const o = p ? -1 : 1; const f = (mt, a, h0, k0, a1, h1, k1) => b(mt, a, h0, Math.min(p + o * k0, p + o * k1), a1, h1, Math.max(p + o * k0, p + o * k1)); void e; f(u.black, -0.75, 0, 0.05, 0.75, 0.1, 0.5); f(u.lime, -0.75, 0.1, 0, 0.75, 0.45, 0.55); f(u.lime, -0.75, 0.45, 0, 0.75, 1.05, 0.14); f(u.oak, -0.77, 1.05, -0.01, 0.77, 1.09, 0.16); } b(u.white, -0.72, 0.7, 0.6, 0.72, 0.75, 1.3); b(u.chrome, -0.05, 0, 0.9, 0.05, 0.7, 1); s(1.05); });
  // a serving counter with its back wall, menu boards, lamps and name
  const counter = (x, z, d, w, name, bg, front = u.oak) => at(x, z, d, w, 2.5, (b, s) => {
    b(u.black, -w / 2, 0, 0, w / 2, 2.35, 0.06); b(u.warm, -w / 2 + 0.2, 1.15, 0.06, w / 2 - 0.2, 1.2, 0.3); b(u.chrome, -w / 2 + 0.1, 0, 0.06, w / 2 - 0.1, 0.9, 0.65); for (let k = -w / 2 + 0.3; k < w / 2 - 0.7; k += 0.8) { b(u.black, k, 0.94, 0.12, k + 0.55, 1.12, 0.5); b(u.chalk, k, 1.45, 0.06, k + 0.7, 2.05, 0.09); for (let q = 0; q < 4; q++) b(m.paint || u.white, k + 0.08, 1.92 - q * 0.12, 0.09, k + 0.3 + rnd() * 0.3, 1.94 - q * 0.12, 0.095); }
    b(front, -w / 2, 0, 1.6, w / 2, 0.98, 2.3); for (let k = -w / 2 + 0.06; k < w / 2 - 0.05; k += 0.24) b(u.black, k, 0.1, 2.3, k + 0.03, 0.9, 2.31); b(u.white, -w / 2 - 0.05, 0.98, 1.55, w / 2 + 0.05, 1.03, 2.42); b(m.glassy, -w / 2 + 0.3, 1.03, 2.1, w / 2 - 0.9, 1.42, 2.12); b(u.black, w / 2 - 0.65, 1.03, 1.85, w / 2 - 0.25, 1.35, 1.95);
    b(u.black, -w / 2, 2.35, 0, w / 2, 3, 2.3); for (let k = -w / 2 + 0.6; k < w / 2; k += 1.2) b(u.disc, k - 0.1, 2.33, 1.9, k + 0.1, 2.35, 2.1);
    s(3, true);
    const D = { s: [0, 1], n: [0, -1], e: [1, 0], w: [-1, 0] }[d]; t.sign(name, bg, x + D[0] * 2.32, z + D[1] * 2.32, d, Math.min(w, 4.6), 0.55, y + 2.4);
  });
  // a grid of small painted panels under a picture lamp
  const art = (x, z, d) => at(x, z, d, 2.6, 0.12, (b) => { for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) b(u.art[Math.floor(rnd() * 6)], -1.2 + i * 0.27, 1.25 + j * 0.27, 0, -0.99 + i * 0.27, 1.46 + j * 0.27, 0.05); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b(u.art[(i * 3 + j) % 6], 0.35 + i * 0.32, 1.45 + j * 0.36, 0, 0.63 + i * 0.32, 1.75 + j * 0.36, 0.05); b(u.chrome, -1.1, 2.5, 0.02, 1.2, 2.58, 0.12); b(u.disc, -1.08, 2.48, 0.03, 1.18, 2.5, 0.11); });
  return { planter, shell, couch, drum, rug, lounge, cafe, booth, counter, art };
};

// ---------------------------------------------------------------- West Union
const VENUES = [['Ginger + Soy', '#7a2a1c'], ['Tandoor', '#8a4a12'], ['The Farmstead', '#2f5a34'], ['Il Forno', '#8c1f28'], ['The Skillet', '#24406e'], ['Sprout', '#4a6e24'], ['Gyotaku', '#20313f'], ["JB's Roasts & Chops", '#5a2618']];
function pendants(c, t, x0, z0, x1, z1, gap, h) { let n = 0; const nx = Math.max(1, Math.round((x1 - x0) / gap)), nz = Math.max(1, Math.round((z1 - z0) / gap)); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = x0 + (i + 0.5) * (x1 - x0) / nx, z = z0 + (j + 0.5) * (z1 - z0) / nz; t.box(t.u.black, x - 0.012, h + 0.3, z - 0.012, x + 0.012, c.top, z + 0.012); octagon(c.T, t.u.brass, x, z, 0.26, h, h + 0.3, 0.08); t.disc(t.u.disc, x, z, 0.22, h + 0.02); if (n++ % 2 === 0) t.lamp(x, h - 0.2, z, 1.2); } }
function beams(c, t, x0, z0, x1, z1) { for (let z = z0 + 1.6; z < z1; z += 3.1) t.box(c.m.dark, x0, c.top - 0.34, z - 0.14, x1, c.top, z + 0.14); for (const k of [0.33, 0.67]) { const x = x0 + (x1 - x0) * k; t.box(c.m.dark, x - 0.11, c.top - 0.24, z0, x + 0.11, c.top, z1); } }
function venues(c) {
  const t = tools(c), p = pieces(c, t), { u, at } = t, V = c.f ? VENUES.slice(4) : VENUES.slice(0, 4);
  V.forEach(([name, bg], i) => p.counter(-71.35, 113 + i * 6.6, 'e', 5.4, name, bg));
  for (let z = 112; z < 137; z += 2.7) for (const x of [-65.6, -61.4]) at(x, z - 0.45, 's', 2.4, 0.9, (b, s) => { b(u.oak, -1.2, 0.7, 0, 1.2, 0.77, 0.9); for (const e of [-1, 0.92]) b(u.black, e, 0, 0.12, e + 0.08, 0.7, 0.78); b(u.leaf, -0.1, 0.77, 0.38, 0.1, 0.95, 0.52); s(0.77); }) && [-0.8, 0, 0.8].forEach((k) => { c.chair(...c.H.loc(x + k, z - 1), 0, u.oak); c.chair(...c.H.loc(x + k, z + 1), 2, u.oak); });
  beams(c, t, -71.5, 109, -58.3, 139.6); pendants(c, t, -67.5, 110, -59.5, 138.5, 4, c.y + 2.75);
}
function pub(c) { // the Krafthouse: a long bar with taps and bottles, high tables, brick and dark wood
  const t = tools(c), { u, at } = t, m = c.m;
  at(-41.9, 115.4, 'w', 8, 2.7, (b, s) => { b(m.dark, -4, 0, 0, 4, 2.7, 0.08); for (let r = 0; r < 3; r++) { b(u.oak, -3.8, 1.1 + r * 0.45, 0.08, 3.8, 1.14 + r * 0.45, 0.32); for (let k = -3.7; k < 3.7; k += 0.16) if (c.rnd() < 0.85) b([u.leaf, u.brass, u.orange, u.chrome][Math.floor(c.rnd() * 4)], k, 1.14 + r * 0.45, 0.14, k + 0.08, 1.38 + r * 0.45 + c.rnd() * 0.08, 0.22); } b(u.warm, -3.8, 2.5, 0.08, 3.8, 2.54, 0.2); b(m.dark, -4, 0, 1.9, 4, 1.05, 2.5); b(u.oak, -4.05, 1.05, 1.8, 4.05, 1.12, 2.65); for (let k = -1.4; k < 1.4; k += 0.3) { b(u.chrome, k, 1.12, 2.1, k + 0.05, 1.5, 2.15); b(u.navy, k - 0.01, 1.5, 2.09, k + 0.06, 1.72, 2.16); } s(1.12); });
  t.sign("The Devil's Krafthouse", '#0d1f4a', -44.7, 115.4, 'w', 5, 0.6, c.y + 2.55); t.box(m.dark, -44.66, c.y + 2.5, 112.8, -44.55, c.y + 3.2, 118);
  for (let z = 111; z < 120.5; z += 1.05) at(-45.5, z, 'w', 0.4, 0.4, (b) => { b(m.dark, -0.18, 0.7, 0, 0.18, 0.76, 0.38); b(u.black, -0.03, 0, 0.16, 0.03, 0.7, 0.22); b(u.black, -0.16, 0, 0.04, 0.16, 0.03, 0.34); });
  for (const z of [111.6, 114.8, 118]) { for (const x of [-51.6, -48.9]) { t.at(x, z - 0.4, 's', 0.8, 0.8, (b, s) => { b(m.dark, -0.4, 1.02, 0, 0.4, 1.08, 0.8); b(u.black, -0.05, 0, 0.35, 0.05, 1.02, 0.45); s(1.08); }); for (const e of [-0.75, 0.4]) t.at(x, z + e, 's', 0.38, 0.36, (b) => { b(m.dark, -0.18, 0.7, 0, 0.18, 0.76, 0.34); b(u.black, -0.03, 0, 0.14, 0.03, 0.7, 0.2); }); } }
  beams(c, t, -53.8, 109, -41.5, 122); pendants(c, t, -53, 110, -45, 121, 3.6, c.y + 2.6);
}
function commons(c) { // white cloths, candles and brass lamps
  const t = tools(c), { u, at } = t, m = c.m, up = c.f > 0;
  for (let x = -51.6; x < -42.4; x += 2.95) for (let z = (up ? 111 : 124.4); z < 135; z += 2.9) { if (at(x, z - 0.55, 's', 1.1, 1.1, (b, s) => { b(u.linen, -0.55, 0.12, 0, 0.55, 0.76, 1.1); for (const [p, q] of [[-0.3, 0.2], [0.1, 0.65]]) { b(u.white, p, 0.76, q, p + 0.22, 0.775, q + 0.22); } b(m.candle, -0.03, 0.76, 0.5, 0.03, 0.96, 0.56); s(0.76); })); for (const [d, a] of [['e', -1.1], ['w', 1.1]]) at(x + a, z, d, 0.46, 0.46, (k) => { k(u.navy, -0.22, 0.4, 0, 0.22, 0.48, 0.44); k(m.dark, -0.22, 0.48, 0, 0.22, 0.98, 0.05); for (const p of [-0.2, 0.16]) for (const e of [0.02, 0.38]) k(m.dark, p, 0, e, p + 0.04, 0.4, e + 0.04); }); }
  for (const w of [0, 1, 2, 3]) c.along(w, 1.5, 0.02, (x, z, v) => c.piece(x, z, v, 1.5, 0.07, (b) => { b(m.dark, -0.75, 0, 0, 0.75, 1.15, 0.05); b(m.panel, -0.62, 0.15, 0.05, 0.62, 1, 0.07); }));
  const z0 = up ? 109 : 122.5; beams(c, t, -53.8, z0, -41.5, 136); pendants(c, t, -53, z0 + 1, -42, 135, 3.6, c.y + 2.6);
}
function towerhall(c) { // under the tower: flagstones, a ribbed ceiling, oak settles and a great lantern
  const t = tools(c), { u, box } = t, m = c.m, [x0, z0, x1, z1] = [-50.8, 142.6, -44.6, 154.2], h = c.top;
  for (let k = 0; k <= 3; k++) { const z = z0 + (z1 - z0) * k / 3; box(m.lime || u.col, x0, h - 0.32, z - 0.14, x1, h, z + 0.14); if (k < 3) for (const [a, b, d, e] of [[x0, z, x1, z + (z1 - z0) / 3], [x1, z, x0, z + (z1 - z0) / 3]]) for (let i = 0; i < 14; i++) { const p = (i + 0.5) / 14, X = a + (d - a) * p, Z = b + (e - b) * p; box(u.col, X - 0.24, h - 0.22, Z - 0.16, X + 0.24, h, Z + 0.16); } }
  for (const z of [145.5, 151]) for (const [x, d] of [[x0 + 0.02, 'e'], [x1 - 0.02, 'w']]) t.at(x, z, d, 1.9, 0.55, (b, s) => { b(m.dark, -0.95, 0.42, 0, 0.95, 0.48, 0.55); b(m.dark, -0.95, 0.1, 0, 0.95, 1.35, 0.06); for (const e of [-0.95, 0.87]) b(m.dark, e, 0, 0, e + 0.08, 0.75, 0.55); b(u.navy, -0.85, 0.48, 0.06, 0.85, 0.55, 0.53); s(0.55); });
  const X = (x0 + x1) / 2, Z = 148.4; box(u.black, X - 0.02, h - 1, Z - 0.02, X + 0.02, h, Z + 0.02); octagon(c.T, u.warm, X, Z, 0.24, h - 1.65, h - 1.1, 0.3); octagon(c.T, u.black, X, Z, 0.36, h - 1.1, h - 0.9, 0.06); octagon(c.T, u.black, X, Z, 0.06, h - 1.8, h - 1.65, 0.28); t.lamp(X, h - 1.6, Z, 1.6); t.lamp(X, h - 1, z0 + 1.8, 0.8);
}
export const UNION = { venues, pub, commons, towerhall };
