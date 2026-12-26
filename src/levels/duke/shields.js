// The shields of the residential quads ("Quad Arches"), hung over the doors of their houses. Each keeps the colours,
// the division of the field, the emblems and the motto the quad chose in 2023; the drawings here are the game's own.
//   Few: a chevron upside down, the tower, two squirrels. Craven: three chevrons, a raven, the four heads.
//   Kilgo: quartered, belfry, magnolias, rabbit. Crowell: battlements, a crow with goldenrod, three bosses.
//   Wannamaker: a bend with blue sage, griffin and serpent. Keohane: the bridge, two cats, two maple leaves.
import * as THREE from 'three';

const cache = new Map(), INK = '#15161a', PALE = '#ece7da', STONE = '#cfcac0';
const QUADS = {
  Few: ['Libertas et Disciplina', '#24458c', '#2f7a3c', '#e79ac0'], Craven: ['Studia et Circenses', '#8f1d1d', '#2f7a34', '#e32626'], Kilgo: ['Pererratio et Repertum', '#0f5a36', '#2f8a52', '#f3dfe8'],
  Crowell: ['Ambitio et Humilitas', '#f2a51c', '#4b9a3a', '#f3dba0'], Wannamaker: ['Audacia et Contemplatio', '#8f99a4', '#5c7a35', '#3a55b4'], Keohane: ['Levitas et Gravitas', '#e6771c', '#a8a032', '#c8281f'],
};
function draw(quad) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 592; const g = c.getContext('2d'), [motto, main, leaf, bloom] = QUADS[quad]; g.lineJoin = g.lineCap = 'round';
  const shape = (fill, pts, line = 4) => { g.beginPath(); pts.forEach((p, i) => (p.length === 2 ? g[i ? 'lineTo' : 'moveTo'](...p) : p.length === 4 ? g.quadraticCurveTo(...p) : g.bezierCurveTo(...p))); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const at = (x, y, s, fn, flip = 1, turn = 0) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(s * flip, s); fn(); g.restore(); };
  const oval = (fill, x, y, a, b, r = 0, line = 3) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = INK; g.lineWidth = line; g.stroke(); } };
  const stroke = (col, w, pts) => { g.beginPath(); pts.forEach((p, i) => (p.length === 2 ? g[i ? 'lineTo' : 'moveTo'](...p) : g.quadraticCurveTo(...p))); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
  const arch = (d) => { g.beginPath(); g.moveTo(124 - d, 462); g.lineTo(124 - d, 292); g.quadraticCurveTo(126 - d, 182 - d * 0.5, 256, 112 - d * 1.15); g.quadraticCurveTo(386 + d, 182 - d * 0.5, 388 + d, 292); g.lineTo(388 + d, 462); g.closePath(); };
  // ---- the figures
  const bird = (branch) => { // facing right
    shape('#3d3f45', [[-52, 34], [-30, 8, -8, -18], [2, -44, 24, -46], [38, -46, 42, -34], [62, -28], [42, -22], [44, 0, 26, 18], [6, 38, -24, 32], [-70, 58]]); stroke(INK, 3, [[-28, 14], [0, 16, 18, -10]]); stroke(INK, 3, [[-34, 26], [-4, 26, 14, 6]]); stroke(INK, 5, [[-2, 34], [2, 58], [16, 62]]); stroke(INK, 5, [[12, 30], [20, 52], [34, 52]]); oval('#f4f0e4', 30, -36, 4, 4, 0, 0); if (branch) branch();
  };
  const sprig = (x, y, col) => { stroke('#3d7a34', 4, [[x, y], [x + 24, y - 20, x + 48, y - 26]]); for (let k = 0; k < 7; k++) oval(col, x + 10 + k * 6, y - 12 - k * 3 + (k % 2 ? 7 : -7), 5, 4, 0, 1); };
  const squirrel = () => { shape(PALE, [[34, 40], [62, 20, 48, -14], [38, -42, 60, -50], [22, -58, 16, -14], [18, 18, 22, 40]]); shape(PALE, [[-26, 42], [-34, 6, -14, -8], [-34, -8, -40, -22], [-34, -44, -16, -46], [-14, -60, -8, -46], [10, -40, 8, -14], [30, 8, 26, 42]]); oval(INK, -20, -28, 4, 4, 0, 0); stroke(INK, 3, [[-14, -4], [-32, 0, -34, -12]]); stroke(INK, 3, [[-4, 40], [-4, 14, 16, 16]]); };
  const rabbit = () => { shape(PALE, [[-28, 48], [-26, 16, -20, -4], [-44, -8, -40, -24], [-30, -38, -20, -38], [-26, -74, -14, -76], [-8, -60, -8, -42], [2, -72, 10, -70], [8, -44, 0, -34], [10, -16, 4, -6], [40, 6, 38, 48]]); oval(INK, -24, -24, 4, 4, 0, 0); oval(PALE, 38, 40, 9, 9); stroke(INK, 3, [[-14, 48], [-14, 20]]); stroke(INK, 3, [[6, 46], [2, 20, 26, 18]]); };
  const magnolia = () => { for (const a of [2.5, 0.6]) at(0, 6, 1, () => shape('#2f7a3c', [[0, 0], [24, -18, 52, 0], [24, 18, 0, 0]], 3), 1, a); for (let k = 0; k < 7; k++) at(0, 0, 1, () => shape('#f3d3df', [[0, 6], [20, -14, 0, -40], [-20, -14, 0, 6]], 3), 1, -1.8 + k * 0.6); oval('#f0d060', 0, -4, 7, 7, 0, 2); };
  const beast = (lion) => { // rampant
    shape(PALE, [[-10, 52], [-26, 20, -20, -6], [-40, -14], [-42, -24], [-14, -24], [-22, -56, 0, -62], [24, -60, 20, -32], [26, 0, 22, 18], [36, 40], [34, 54], [18, 52], [6, 26], [2, 52]]); stroke(INK, 13, [[20, 22], [54, 14, 40, -30]]); stroke(PALE, 7, [[20, 22], [54, 14, 40, -30]]); stroke(INK, 11, [[-14, 0], [-38, 8]]); stroke(PALE, 6, [[-14, 0], [-38, 8]]); oval(INK, -8, -44, 4, 4, 0, 0);
    if (lion) { shape(PALE, [[4, -14], [18, -60, 58, -56], [50, -30, 38, -22], [30, -10, 10, 0]]); stroke(INK, 3, [[14, -14], [30, -40, 48, -46]]); shape(PALE, [[-18, -44], [-38, -42], [-22, -32]]); } else for (const x of [-12, 8]) shape(PALE, [[x - 6, -58], [x - 2, -76], [x + 8, -60]], 3);
  };
  const serpent = () => { const P = [[14, 56], [-44, 52, -30, 26], [-8, 2, 24, 22], [40, 48, 4, 40], [-46, 10, -6, -30]]; stroke(INK, 24, P); stroke(PALE, 17, P); shape(PALE, [[-18, -28], [-16, -58, 14, -56], [44, -44], [18, -34], [2, -18]]); oval(INK, 8, -46, 4, 4, 0, 0); };
  const mapleLeaf = () => { shape('#c8281f', [[0, 44], [-3, 22], [-26, 26], [-22, 16], [-46, -4], [-36, -8], [-40, -26], [-24, -20], [-20, -28], [-10, -14], [-14, -44], [-6, -38], [0, -56], [6, -38], [14, -44], [10, -14], [20, -28], [24, -20], [40, -26], [36, -8], [46, -4], [22, 16], [26, 26], [3, 22]], 3); };
  const head = (k) => { oval(PALE, 0, 0, 25, 31); stroke(INK, 3, [[-20, -14], [0, -32, 20, -14]]); if (k !== 1) for (const s of k === 2 ? [-1] : [-1, 1]) oval(INK, s * 9, -4, 3, 3, 0, 0); stroke(INK, 3, [[0, -2], [3, 8], [-2, 9]]); if (k === 0) oval(PALE, 0, 17, 15, 8, 0.2); else stroke(INK, 3, [[-7, 17], [0, 20, 7, 17]]); if (k === 1) for (const s of [-1, 1]) oval(PALE, s * 10, -2, 9, 12, s * 0.5); if (k === 2) oval(PALE, 13, 0, 8, 14, -0.4); };
  const boss = (k) => { oval(PALE, 0, 0, 33, 41); oval('#d6d0c2', 0, 0, 28, 36, 0, 2); oval(PALE, -8, -10, 10, 12); oval(PALE, 11, k === 1 ? 6 : 0, 8, 10); stroke(INK, 3, [[-22, 26], [-14, 2, 4, 14], [20, 18, 22, 28]]); stroke(INK, 3, [[-12, 4], [-10, 18], [-4, 6]]); };
  const towers = (kind) => {
    if (kind === 'few') { shape('#a9b3bd', [[-52, 46], [-52, -40], [-44, -54], [-36, -40], [-8, -40], [0, -58], [8, -40], [36, -40], [44, -54], [52, -40], [52, 46], [0, 84]], 4); for (const x of [-22, 22]) shape('#2b3c58', [[x - 11, 34], [x - 11, -4], [x - 10, -20, x, -26], [x + 10, -20, x + 11, -4], [x + 11, 34]], 3); stroke(INK, 3, [[0, -36], [0, 82]]); }
    else { shape(PALE, [[-26, 60], [-26, 0], [-18, 0], [-18, -34], [-12, -34], [0, -62, 12, -34], [18, -34], [18, 0], [26, 0], [26, 60]]); stroke(INK, 4, [[0, -52], [0, -72]]); for (const [y, h] of [[-28, 24], [8, 42]]) for (const x of [-8, 8]) shape('#26302c', [[x - 5, y + h], [x - 5, y + 8], [x, y - 2, x + 5, y + 8], [x + 5, y + h]], 2); }
  };
  // ---- stone frame, leaves down both sides, the scrolls
  let s = quad.length * 131 + 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  arch(40); g.fillStyle = STONE; g.fill(); g.lineWidth = 6; g.strokeStyle = INK; g.stroke(); for (const d of [28, 14]) { arch(d); g.lineWidth = 2.5; g.strokeStyle = '#8b867c'; g.stroke(); }
  for (const e of [-1, 1]) { const X = (v) => 256 + e * v; stroke('#5c4632', 6, [[X(150), 70], [X(222), 150], [X(196), 440]]);
    for (let k = 0; k < 21; k++) { const y = 74 + k * 18, x = X(186 + (r() - 0.5) * 50 + (k < 4 ? -30 + k * 9 : 14)); at(x, y, 0.62 + r() * 0.25, () => shape(quad === 'Keohane' ? ['#c8281f', '#e8791e', '#a8a032', '#3f8a3c'][k % 4] : leaf, [[0, -26], [30, -14, 6, 28], [-26, -10, 0, -26]], 3), 1, (r() - 0.5) * 2.2); }
    if (quad !== 'Keohane') for (let k = 0; k < 6; k++) { const y = 66 + k * (quad === 'Crowell' ? 62 : 17), x = X(196 + (r() - 0.5) * 48); for (let q = 0; q < 5; q++) at(x, y, 0.55, () => shape(bloom, [[0, 0], [13, -14, 0, -27], [-13, -14, 0, 0]], 3), 1, q * 1.257 + k); oval('#f0d060', x, y, 4, 4, 0, 1.5); }
    shape(main, [[X(20), 84], [X(66), 60, X(112), 84], [X(160), 104, X(166), 146], [X(140), 122, X(118), 130], [X(96), 134, X(96), 160], [X(84), 118, X(60), 108], [X(34), 98, X(20), 84]], 3); }
  arch(0); g.fillStyle = main; g.fill(); g.save(); arch(0); g.clip();
  if (quad === 'Few') { shape('#0f2f70', [[100, 100], [412, 100], [412, 480], [100, 480]], 0); shape(PALE, [[100, 196], [256, 346], [412, 196], [412, 262], [256, 414], [100, 262]], 3); at(256, 232, 0.98, () => towers('few')); at(170, 412, 0.84, squirrel); at(342, 412, 0.84, squirrel, -1); at(256, 436, 0.6, () => { for (const a of [-0.7, 0.7, 0]) at(0, 0, 1, () => shape('#e79ac0', [[0, 24], [22, -4, 0, -36], [-22, -4, 0, 24]], 4), 1, a); }); }
  if (quad === 'Craven') { shape(PALE, [[100, 292], [172, 262], [214, 300], [256, 262], [298, 300], [340, 262], [412, 292], [412, 346], [340, 308], [298, 346], [256, 308], [214, 346], [172, 308], [100, 346]], 3); at(256, 212, 1.02, () => { bird(); shape('#3d3f45', [[-34, 0], [-62, -44, -44, -70], [-8, -56, 16, -20]]); }); for (const e of [-1, 1]) for (let k = 0; k < 4; k++) at(250 + e * (8 + k * 11), 270 - (k % 2) * 5, 0.5, () => shape('#4c8a3a', [[0, 0], [10, -14, 0, -30], [-10, -14, 0, 0]], 3), 1, e * 1.2); for (let k = 0; k < 4; k++) at(162 + k * 63, 402, 0.98, () => head(k)); }
  if (quad === 'Kilgo') { shape('#1d1f1f', [[256, 90], [420, 90], [420, 312], [256, 312]], 0); shape('#1d1f1f', [[100, 312], [256, 312], [256, 480], [100, 480]], 0); at(198, 244, 0.98, () => towers('kilgo')); at(316, 246, 0.95, magnolia); at(190, 396, 1.05, magnolia); at(322, 396, 1, rabbit); }
  if (quad === 'Crowell') { const P = [[100, 296]]; for (let k = 0; k < 9; k++) { const x = 124 + k * 29.4; P.push([x, k % 2 ? 318 : 296], [x + 29.4, k % 2 ? 318 : 296]); } shape('#0c0d0f', [...P, [412, 480], [100, 480]], 0); at(248, 232, 1.05, () => bird(() => sprig(58, -26, '#f6d23c'))); for (let k = 0; k < 3; k++) at(176 + k * 80, 394, 0.98, () => boss(k)); }
  if (quad === 'Wannamaker') { shape('#1a1a1c', [[90, 190], [170, 140], [430, 440], [350, 500]], 0); at(320, 226, 1, () => beast(true)); at(184, 406, 0.98, serpent); stroke('#3d7a34', 5, [[202, 232], [250, 320, 306, 398]]); for (let k = 0; k < 13; k++) { const t = k / 12, x = 202 + t * 92, y = 232 + t * 148; oval('#3f5cc4', x + (k % 2 ? 11 : -11), y + (k % 2 ? -5 : 7), 9, 7, 0.8, 2); } at(318, 376, 0.9, () => shape('#4f9a4a', [[0, 34], [24, 0, 4, -38], [-6, 0, 0, 34]], 3)); }
  if (quad === 'Keohane') { shape('#2c3f66', [[100, 288], [412, 288], [412, 324], [100, 324]], 0); g.beginPath(); g.ellipse(256, 480, 146, 164, 0, Math.PI, 0); g.lineWidth = 24; g.strokeStyle = '#2c3f66'; g.stroke(); at(212, 232, 0.82, () => beast(false)); at(306, 236, 0.86, mapleLeaf); at(208, 408, 0.86, mapleLeaf); at(302, 408, 0.82, () => beast(false)); }
  g.restore(); arch(0); g.lineWidth = 7; g.strokeStyle = INK; g.stroke();
  const scroll = (y, h, x0, x1, text, size) => { for (const e of [-1, 1]) { const X = e < 0 ? x0 : x1; shape('#b3ada1', [[X, y + 14], [X + e * 44, y + 8], [X + e * 30, y + 8 + h / 2], [X + e * 44, y + h + 8], [X, y + h + 6]]); } shape('#ddd8cc', [[x0, y + 6], [256, y - 10, x1, y + 6], [x1, y + h + 6], [256, y + h - 10, x0, y + h + 6]]); g.fillStyle = INK; g.font = `700 ${size}px Georgia, 'Times New Roman', serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, y + h / 2 - 1, x1 - x0 - 24); };
  scroll(8, 50, 92, 420, quad, 40); scroll(474, 54, 62, 450, motto, 31);
  return c;
}
export function shieldM(quad) {
  if (!cache.has(quad)) { const t = new THREE.CanvasTexture(draw(quad)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; cache.set(quad, new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, roughness: 0.8, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.24 })); }
  return cache.get(quad);
}
let board_ = null; const board = () => (board_ ||= new THREE.MeshStandardMaterial({ color: '#14161a', roughness: 0.5 }));
// on wall F, its middle at u and its foot at height y
export function shield(T, F, quad, u, y, w = 1.9) {
  const h = w * 592 / 512, e = 0.05, d = 0.115; F.box(T, board(), u - w / 2 - e, u + w / 2 + e, y - e, y + h + e, 0, d - 0.01, true); // a near-black board, as the houses' own signs have
  T.poly(shieldM(quad), [F.at(u - w / 2, y, d), F.at(u + w / 2, y, d), F.at(u + w / 2, y + h, d), F.at(u - w / 2, y + h, d)], [[0, 0], [1, 0], [1, 1], [0, 1]]);
}
// the free piece of wall nearest above a door, looking past the windows [x, z, y, w, h]
export function hang(T, F, quad, u0, y0, wins, top = 99, reach = 1.6, sizes = [1.3, 1.15, 1], from = 0) {
  for (const w of sizes) for (let d = from; d <= from + 6; d += 0.25) for (const e of d ? [-1, 1] : [1]) for (let y = y0; y < y0 + reach; y += 0.05) {
    const u = u0 + e * d, h = w * 592 / 512; if (u < w / 2 + 0.3 || u > F.L - w / 2 - 0.3 || y + h > top) continue;
    if (wins.some(([x, z, b, a, k]) => { const v = (x - F.x) * F.rx + (z - F.z) * F.rz, n = (x - F.x) * F.nx + (z - F.z) * F.nz; return Math.abs(n) < 0.8 && Math.abs(v - u) < (a + w) / 2 + 0.15 && F.y + y < b + k + 0.15 && F.y + y + h > b - 0.15; })) continue;
    shield(T, F, quad, u, y, w); return true;
  }
  return false;
}
