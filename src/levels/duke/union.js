// Furniture shared by the two student centres, the Bryan Center (bryaninside.js) and West Union: sofas, booths, counters,
// planters and signs. `c` is a room in local metres, as Kit.set() makes it.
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
