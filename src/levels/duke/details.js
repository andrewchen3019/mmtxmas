// Parts of single buildings picked out from photographs (Wikimedia Commons): the front of the Allen Building with its
// tower, the arched bridge between Perkins and Bostock, the tall windows of Social Sciences, Card Gymnasium's hall,
// Bostock's glazed bays and the twin towers of Rubenstein Hall.
import { G, frame, pickGlass, glassMat, mullioned, traceried, buttress, pinnacle, archWall, archBand, archPts, wallDormer, seen, opens, wallLantern } from './gothic.js';

let seed = 1930;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const lit = (p = 0.5) => () => pickGlass('rect', rnd, p);
const shifted = (F, w) => Object.assign(Object.create(Object.getPrototypeOf(F)), F, { x: F.x + F.nx * w, z: F.z + F.nz * w });
const uOf = (F, x, z) => (x - F.x) * F.rx + (z - F.z) * F.rz;

// ---------------------------------------------------------------- Allen Building, towards the circle
function allenFront(T, F, eave) {
  const t = G.trim(), s = G.stone();
  { // the gabled bay beside the tower: two storeys of glass in a ribbed limestone frame
    const u = uOf(F, 39.4, 253.6), r = 2.7; F.box(T, t, u - r, u + r, 0.9, 8.6, 0, 0.7); F.wedge(T, t, u - r, u + r, 8.6, 9, 0, 0.7); const K = shifted(F, 0.7);
    for (const y of [1.5, 5.3]) mullioned(T, K, u, y, 4.4, 2.7, 6, lit(0.6), { transom: 0.6, cusp: true });
    for (let k = 0; k <= 6; k++) K.box(T, t, u - 2.2 + k * 0.733 - 0.07, u - 2.2 + k * 0.733 + 0.07, 4.35, 5.15, 0, 0.14);
    mullioned(T, F, u, 9.1, 2.8, 1.7, 4, lit(), { hood: true }); wallDormer(T, F, u, eave, 1.05, lit(), 5.6);
    for (const e of [-1, 1]) { buttress(T, F, u + e * 3.5, eave, { w: 0.8, d: 0.9 }); const c = F.at(u + e * 3.5, 0, 0.3); pinnacle(T, c[0], c[2], 0.34, eave + 0.2, 2.8); }
  }
  { // the tower: paired windows over the door, then an oriel three storeys high under a traceried panel
    const u = uOf(F, 39.4, 265.85), O = shifted(F, 0.06), d = 0.95, r = 1.75, P = [[-r, 0], [-1, d], [1, d], [r, 0]], ring = (k, y) => P.map(([a, w]) => O.at(u + a * k, y, w * k));
    mullioned(T, O, u, 5, 2.2, 1.7, 3, lit(0.7), { cusp: true });
    for (let i = 0; i < 2; i++) { const [a, b] = [ring([0.2, 0.65][i], [7, 7.6][i]), ring([0.65, 1][i], [7.6, 8.2][i])]; for (let k = 0; k < 3; k++) T.poly(t, [a[k], a[k + 1], b[k + 1], b[k]]); }
    for (let k = 0; k < 3; k++) {
      const a = ring(1, 0)[k], b = ring(1, 0)[k + 1], K = frame([a[0], a[2]], [b[0], b[2]], F.y); K.quad(T, t, 0, K.L, 8.2, 18.6);
      for (const y of [8.7, 12.1, 15.5]) { const n = k === 1 ? 3 : 1, w = K.L / n; for (let i = 0; i < n; i++) for (const [p, q] of [[0, 1.05], [1.2, 2.1]]) K.quad(T, lit(0.6)(), i * w + 0.1, (i + 1) * w - 0.1, y + p, y + q, 0.02); K.box(T, t, 0, K.L, y - 0.35, y - 0.2, 0, 0.1); for (let i = 0; i < n * 2; i++) K.box(T, t, i * w / 2 + 0.06, (i + 1) * w / 2 - 0.06, y + 2.3, y + 2.9, 0, 0.07); }
      K.box(T, t, 0, K.L, 18.5, 18.75, -0.2, 0.14, true); K.box(T, t, K.L * 0.25, K.L * 0.75, 18.75, 19.3, -0.2, 0.05, true);
    }
    T.poly(G.lead(), ring(1, 18.6)); traceried(T, O, u, 19.3, 2.3, 2.2, 3, lit(0.8), { flat: 0.45, thick: 0.16 });
    for (const e of [-1, 1]) { O.box(T, s, u + e * 4.6 - 1.3, u + e * 4.6 + 1.3, 0, 24.5, 0, 0.35); for (const y of [4.8, 11.5, 18.5, 22.4]) O.box(T, t, u + e * 4.6 - 1.36, u + e * 4.6 + 1.36, y, y + 0.2, 0, 0.45); for (const y of [14, 20]) O.box(T, G.iron(), u + e * 4.6 - 0.12, u + e * 4.6 + 0.12, y, y + 1.6, 0.35, 0.36); }
    for (const e of [-1, 1]) wallLantern(T, F, u + e * 2.2, 2.6);
  }
}

// ---------------------------------------------------------------- Social Sciences: a door under a gable, tall gridded windows either side
function socialFront(T, F, eave) {
  const t = G.trim(), u = uOf(F, 112, 214.8), door = 3.4;
  mullioned(T, F, u, 5.1, 0.8, 1.7, 1, lit(0.8)); wallDormer(T, F, u, eave, 1.05, lit(), 4.6);
  for (const e of [-1, 1]) F.box(T, G.copper(), u + e * 2.9 - 0.07, u + e * 2.9 + 0.07, 0.2, eave - 0.4, 0, 0.14);
  for (const [a, b] of [[0.5, u - door], [u + door, F.L - 0.5]]) { const n = Math.max(1, Math.round((b - a) / 3.6)), p = (b - a) / n; for (let k = 0; k < n; k++) { const c = a + (k + 0.5) * p, w = Math.min(2.9, p - 0.6), top = eave - 0.6; F.box(T, t, c - w / 2 - 0.2, c + w / 2 + 0.2, 1.1, top, 0, 0.08); const K = shifted(F, 0.08); mullioned(T, K, c, 1.4, w, 2.3, 4, lit(0.7), { transom: 0.6 }); mullioned(T, K, c, 4.7, w, top - 5, 4, lit(0.5), { transom: 0.55, cusp: true }); for (let i = 0; i <= 4; i++) K.box(T, t, c - w / 2 + i * w / 4 - 0.06, c - w / 2 + i * w / 4 + 0.06, 3.7, 4.7, 0, 0.1); } }
}
// Page Auditorium's gable towards the Chapel steps: a stone oriel on corbels between two wide windows
function pageFront(T, F) {
  const t = G.trim(), u = uOf(F, -28.79, 87.3), r = 2.3, d = 0.8;
  mullioned(T, F, u, 1.3, 4, 2.1, 5, lit(0.8), { hood: true, cusp: true });
  for (let k = 0; k < 4; k++) F.box(T, t, u - 1.5 - k * 0.27, u + 1.5 + k * 0.27, 4.1 + k * 0.28, 4.4 + k * 0.28, 0, 0.2 + k * 0.2);
  const P = [[-r, 0], [-r + 0.5, d], [r - 0.5, d], [r, 0]].map(([a, w]) => F.at(u + a, 0, w));
  for (let k = 0; k < 3; k++) { const K = frame([P[k][0], P[k][2]], [P[k + 1][0], P[k + 1][2]], F.y), n = k === 1 ? 4 : 1, w = K.L / n; K.quad(T, t, 0, K.L, 5.2, 8.3); for (let i = 0; i < n; i++) K.quad(T, lit(0.8)(), i * w + 0.1, (i + 1) * w - 0.1, 5.6, 7.8, 0.02); K.box(T, t, 0, K.L, 8.1, 8.4, -0.1, 0.12, true); }
  T.poly(t, [F.at(u - r, 8.4, 0), F.at(u - r + 0.5, 8.4, d), F.at(u + r - 0.5, 8.4, d), F.at(u + r, 8.4, 0)]);
  mullioned(T, F, u, 9.2, 2.6, 1.8, 4, lit(0.6)); F.box(T, t, u - 1.6, u + 1.6, 8.75, 9.1, 0, 0.3); F.box(T, t, u - 4, u + 4, 8.5, 8.65, 0, 0.09);
}
// a low square dormer clad in lead, set back behind the eaves
export function leadDormer(T, F, u, eave, slope) {
  const w = 1.15, d = -0.9, y0 = eave + 0.8 * slope, h = 1.45, m = G.lead(), b = -(y0 + h - eave) / slope, p = (a, y, q) => F.at(u + a, y, q);
  F.quad(T, m, u - w, u + w, y0, y0 + h, d); T.poly(m, [p(-w, y0, d), p(-w, y0 + h, d), p(-w, y0 + h, b)]); T.poly(m, [p(w, y0 + h, d), p(w, y0, d), p(w, y0 + h, b)]);
  F.box(T, m, u - w - 0.12, u + w + 0.12, y0 + h, y0 + h + 0.12, b, d + 0.15, true);
  for (let k = 0; k < 2; k++) F.quad(T, lit(0.5)(), u - w + 0.14 + k * w, u - 0.1 + k * w, y0 + 0.2, y0 + h - 0.12, d + 0.02);
}
export const FRONTS = [[[-28.79, 87.3], pageFront, [[-28.79, 87.3, 5.6]]], [[39.38, 253.6], allenFront, [[39.4, 253.6, 4.4], [39.4, 265.85, 7.2]]], [[112, 214.79], socialFront, null]];

// ---------------------------------------------------------------- whole-wall styles
export function gymHall(T, F, eave) { // a row of tall three-light windows between buttresses
  const n = Math.max(1, Math.round(F.L / 5)), p = F.L / n;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) * p; if (![0, -1.3, 1.3].some((d) => opens(T, F, u + d))) mullioned(T, F, u, 2.1, Math.min(2.9, p - 1.6), 4.3, 3, lit(0.55), { transom: 0.7 }); if (i) buttress(T, F, i * p, eave - 0.8, { w: 0.8, d: 0.9 }); }
}
export function glazed(T, F, eave, near) { // Bostock: stone piers, limestone heads and three storeys of glass in pale steel
  const n = Math.max(1, Math.round(F.L / 5.6)), p = F.L / n, t = G.trim(), s = G.stone(), top = eave - 1.3, st = G.lead();
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) * p, w = p - 1.7, g = 4;
    if (!near(u)) mullioned(T, F, u, 1.1, 2.6, 1.9, 4, lit(0.6), { hood: true });
    F.quad(T, G.lead(), u - w / 2, u + w / 2, 4.4, top, 0.02); F.box(T, t, u - w / 2 - 0.15, u + w / 2 + 0.15, 4.1, 4.4, 0, 0.2); F.box(T, t, u - w / 2 - 0.3, u + w / 2 + 0.3, top, top + 0.7, 0, 0.2);
    for (let f = 0; f < 3; f++) { const y = 4.7 + f * (top - 4.5) / 3, h = (top - 4.5) / 3 - 0.5; for (let k = 0; k < g; k++) F.quad(T, glassMat('sheet', '#ffe6bc', rnd() < 0.55), u - w / 2 + (k + 0.06) * w / g, u - w / 2 + (k + 0.94) * w / g, y, y + h, 0.04); seen(T, F, u, y, w, h, g); F.box(T, st, u - w / 2, u + w / 2, y + h * 0.62, y + h * 0.62 + 0.07, 0.03, 0.1); }
    for (let k = 0; k <= g; k++) F.box(T, st, u - w / 2 + k * w / g - 0.05, u - w / 2 + k * w / g + 0.05, 4.4, top, 0.02, 0.18);
  }
  for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.5, Math.max(0.5, i * p)); F.box(T, s, u - 0.5, u + 0.5, 0, eave - 0.5, 0, 0.45); F.wedge(T, t, u - 0.55, u + 0.55, eave - 0.5, eave + 0.1, 0, 0.5); F.box(T, t, u - 0.55, u + 0.55, 3.9, 4.1, 0, 0.52); }
}
export function tan(T, F, eave, near) { // Rubenstein Hall: pale piers and bands round wide dark panes
  const n = Math.max(1, Math.round(F.L / 4.2)), p = F.L / n, m = G.trim(), ir = G.iron();
  for (let y = 0.9, f = 0; y < eave - 1.8; y += 3.6, f++) { for (let i = 0; i < n; i++) { const u = (i + 0.5) * p; if (!f && near(u)) continue; for (let k = 0; k < 3; k++) F.quad(T, glassMat('sheet', '#ffe6bc', rnd() < 0.3), u - p * 0.36 + k * p * 0.24 + 0.04, u - p * 0.36 + (k + 1) * p * 0.24 - 0.04, y, y + 2.3, 0.03); F.box(T, ir, u - p * 0.36, u + p * 0.36, y + 1.6, y + 1.67, 0, 0.07); seen(T, F, u, y, p * 0.72, 2.3, 3); } F.box(T, m, 0, F.L, y + 2.5, y + 2.72, 0, 0.12); }
  for (let i = 0; i <= n; i++) { const u = Math.min(F.L - 0.3, Math.max(0.3, i * p)); if (!near(u)) F.box(T, G.tan(), u - 0.3, u + 0.3, 0, eave, 0, 0.22); }
}
function finialTower(B, T, x0, z0, x1, z1, y0, h) {
  const m = G.tan(), t = G.trim(), C = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
  C.forEach((a, i) => { const F = shifted(frame(a, C[(i + 1) % 4]), 0.12), L = F.L; F.quad(T, m, 0, L, y0 - 0.2, h); for (const u of [0.7, L - 0.7]) F.box(T, m, u - 0.7, u + 0.7, i < 2 ? 3.4 : y0, h, 0, 0.3); for (const y of [y0 + 0.4, h - 1.2, h - 0.2]) F.box(T, t, 0, L, y, y + 0.2, 0, 0.36);
    for (let k = 0; k < 4; k++) F.quad(T, glassMat('sheet', '#ffe2b0', rnd() < 0.6), 1.6 + k * (L - 3.2) / 4 + 0.05, 1.6 + (k + 1) * (L - 3.2) / 4 - 0.05, y0 + 0.9, h - 1.5, 0.04);
    for (let u = 1.4; u < L - 1.2; u += 0.5) F.box(T, t, u - 0.05, u + 0.05, h, h + 0.9, -0.2, -0.1, true); F.box(T, t, 1, L - 1, h + 0.9, h + 1, -0.25, -0.05, true); });
  for (const [x, z] of C) { const a = x + (x === x0 ? 0.5 : -0.5), b = z + (z === z0 ? 0.5 : -0.5); T.box(m, a - 0.7, h - 0.2, b - 0.7, a + 0.7, h + 1.5, b + 0.7); for (const [p, q] of [[-0.45, -0.45], [0.45, -0.45], [0.45, 0.45], [-0.45, 0.45]]) T.box(t, a + p - 0.22, h + 1.5, b + q - 0.22, a + p + 0.22, h + 2.3, b + q + 0.22); }
  T.poly(G.lead(), [[x0, h + 0.05, z1], [x1, h + 0.05, z1], [x1, h + 0.05, z0], [x0, h + 0.05, z0]]);
}

// ---------------------------------------------------------------- the bridge from Perkins to Bostock
const BR = [154.11, 99, 171.7, 107];
export function bridge(B, T) {
  const [x0, z0, x1, z1] = BR, s = G.stone(), t = G.trim(), H = 9.6, L = x1 - x0, main = [6.6, 7.2, 5.6], side = [13.6, 2.2, 3.7];
  for (const south of [true, false]) {
    const F = south ? frame([x0, z1], [x1, z1]) : frame([x1, z0], [x0, z0]), U = (u) => (south ? u : L - u), A = [main, side].map(([u, w, h]) => [U(u), w, h]).sort((a, b) => a[0] - b[0]);
    archWall(T, F, s, 0, L, H, A); const u = U(main[0]);
    { const K = shifted(F, 0.25); archWall(T, K, t, u - 4.9, u + 4.9, H - 0.4, [[u, main[1], main[2]]]); for (const e of [-1, 1]) F.box(T, t, u + e * 4.9 - 0.02, u + e * 4.9 + 0.02, 0, H - 0.4, 0, 0.25); F.box(T, t, u - 4.9, u + 4.9, H - 0.5, H - 0.4, 0, 0.25);
      for (let k = 0; k < 3; k++) archBand(T, K, t, u, 0, main[1] + k * 0.4, main[2] + k * 0.22, 0.2, k ? 0 : -0.25, 0.08 + k * 0.09);
      for (let k = 0; k < 5; k++) mullioned(T, K, u - 3 + k * 1.5, 6.6, 0.85, 1.7, 1, lit(0.8), { cusp: true }); for (let k = 0; k < 6; k++) K.box(T, t, u - 3.75 + k * 1.5 - 0.14, u - 3.75 + k * 1.5 + 0.14, 6.1, H - 0.5, 0, 0.22); }
    const v = U(side[0]); for (let k = 0; k < 3; k++) archBand(T, F, t, v, 0, side[1] + k * 0.3, side[2] + k * 0.17, 0.15, k ? 0 : -0.4, 0.06 + k * 0.08); for (const y of [4.8, 7.2]) mullioned(T, F, v, y, 1.2, 1.4, 2, lit());
    F.box(T, t, 0, L, H - 0.15, H + 0.1, -0.2, 0.2, true); buttress(T, F, U(16.4), H, { w: 0.9, d: 0.7 }); wallLantern(T, F, U(11.8), 2.6);
    // the walkway on top: a band of glass under a thin metal roof
    F.quad(T, glassMat('sheet', '#ffe2b0', true), 0, L, H + 0.5, H + 2.3, -0.8); F.box(T, t, 0, L, H, H + 0.5, -1.2, -0.75, true); for (let k = 0; k <= 12; k++) F.box(T, G.iron(), k * L / 12 - 0.05, k * L / 12 + 0.05, H + 0.5, H + 2.3, -0.85, -0.7, true); F.box(T, G.seam(), 0, L, H + 2.3, H + 2.55, -z1 + z0 + 0.4, -0.2, true);
  }
  for (const [u, w, h] of [main, side]) { const P = [[w / 2, 0], ...archPts(w, h, 7), [-w / 2, 0]]; for (let i = 0; i < P.length - 1; i++) { const a = x0 + u + P[i][0], b = x0 + u + P[i + 1][0]; T.poly(i && i < P.length - 2 ? t : s, [[a, P[i][1], z1], [b, P[i + 1][1], z1], [b, P[i + 1][1], z0], [a, P[i][1], z0]]); } T.poly(G.flag(), [[x0 + u - w / 2, 0.04, z1], [x0 + u + w / 2, 0.04, z1], [x0 + u + w / 2, 0.04, z0], [x0 + u - w / 2, 0.04, z0]]); }
  let u = 0; for (const [c, w, h] of [main, side, [L, 0, 0]]) { B.block(x0 + u, 0, z0, x0 + c - w / 2, H, z1, true, 'stone'); u = c + w / 2; if (w) B.block(x0 + c - w / 2, h - 0.2, z0, x0 + c + w / 2, H, z1, true, 'stone'); }
  T.box(G.lantern(), x0 + main[0] - 0.15, 4.4, 102.85, x0 + main[0] + 0.15, 4.85, 103.15); T.box(G.iron(), x0 + main[0] - 0.02, 4.85, 102.98, x0 + main[0] + 0.02, 5.6, 103.02);
  B._lights = [...(B._lights || []), [x0 + main[0], 4, 103]];
}
export function extras(B, T) {
  bridge(B, T);
  finialTower(B, T, -375.6, -46.7, -368.5, -39.6, 11, 17); finialTower(B, T, -387, -46.7, -379.9, -39.6, 11, 17);
}
