// Cameron Indoor Stadium and the athletic campus west of Towerview Road.
//
// athletics.json holds the surveyed footprints and paths (OpenStreetMap contributors, ODbL) on the same grid as
// campus.json. Cameron's own walls, roof and bowl are modelled here from photographs: the stepped, battlemented
// Duke stone front with its four-arched porch, the seats all round, the arched steel, and the hanging baskets.
// Everything is written for level ground at 0 and lifted by the caller (see `lifted` in campus.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import data from './athletics.json';
import { surface } from '../../materials.js';
import { mergeStatic } from '../../merge.js';
import { glow } from '../../models.js';
import { crazies } from './crazies.js';
import { G, Batch, frame, pickGlass, glassMat, archWall, archBand, mullioned, traceried, crenels, wallLantern } from './gothic.js';

export const CX = -509.75, CZ = 81.5;              // the middle of the court
const X0 = -550, X1 = -469.5, Z0 = 54, Z1 = 109;   // the outside of the walls
const EAVE = 11.2, RAKE = 0.8, RISE = 0.42, ROWS = 11, FOOT = 2.8; // the upper stand: rows from FOOT up
export const inCameron = (x, z, e = 0) => x > X0 + 0.5 - e && x < X1 - 0.5 + e && z > Z0 + 0.5 - e && z < Z1 - 0.5 + e;
export const onCourt = (x, z) => Math.abs(x - CX) < 29 && Math.abs(z - CZ) < 11.2;
export const athletics = data;
export const WOODS = [[-436, -10, -340, 108], [-590, -120, -546, 30], [-590, 135, -568, 185], [-336, 40, -330, 110]];

let seed = 77;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const std = new Map();
// paint under the arena's lamps: it gives back a little light of its own, as everything in there does
const lit = (color, e = 0.16, roughness = 0.7, o = {}) => { const k = color + e + roughness; if (!std.has(k)) std.set(k, new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: e, roughness, ...o })); return std.get(k); };
const BLUE = '#0a2a7c', BRASS = '#d8a83c';
const wood = () => surface('oakgrain', { color: new THREE.Color(1.5, 1.02, 0.5), roughness: 0.5, emissive: '#5a3a18', emissiveIntensity: 0.06 });
const bench = () => surface('oakgrain', { color: new THREE.Color(1.15, 0.9, 0.56), roughness: 0.6, emissive: '#5a3a18', emissiveIntensity: 0.04 });
// long narrow strips of maple, the same all over the floor
const strips = (g, w, h, k) => { g.fillStyle = '#d6b27a'; g.fillRect(0, 0, w, h); for (let y = 0, j = 0; y < h; y += k / 12, j++) for (let x = -((j * 97) % (k * 2.2)); x < w; x += k * 2.2) { const q = Math.sin(x * 12.9 + j * 78.2) * 43758.5; g.fillStyle = `rgba(${q - Math.floor(q) > 0.5 ? '255,232,185' : '130,85,35'},${0.03 + 0.1 * Math.abs(q % 1)})`; g.fillRect(x, y, k * 2.18, k / 13.6); } };
const maple = () => { const t = canvas(1024, 512, (g) => strips(g, 1024, 512, 60)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60 / 1024, 60 / 512); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.3, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.07 }); };
// the lamps hang over the court: how much of their light gets this far
const glowAt = (x, y, z) => { const d = Math.hypot(Math.max(0, Math.abs(x - CX) - 12), Math.max(0, Math.abs(z - CZ) - 6)); return Math.max(0.2, 1.05 - d * 0.042 - Math.max(0, y - 2) * 0.035); };

function canvas(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const print = (t, e = 0.3, o = {}) => new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: e, roughness: 0.6, ...o });

export function buildCameron(B, T, up) {
  outside(B, T);
  const inner = new THREE.Group(); inner.position.y = up;
  const TI = new Batch(), box = { scene: new THREE.Group(), prebuilt: [] };
  bowl(B, TI, inner); lobby(B, TI, inner); steel(B, TI, inner);
  TI.emit(box); // hands over meshes that are already merged by material
  const keep = inner.children.filter((o) => o.isInstancedMesh || o.userData.keep);
  mergeStatic(inner, keep); inner.add(box.scene);
  B.scene.add(inner); B.animated.push(inner); // `animated`: left alone by the level's own merging
  B.arena = { inner, up, ...B._arena };
  const lights = [[-15, 0], [-7, -5], [-7, 5], [7, -5], [7, 5], [15, 0]].map(([x, z]) => [CX + x, 9, CZ + z, 58, 44]);
  for (const [x, y, z, i, d] of [...lights, [X1 - 3, 2.5, CZ, 9, 12]]) { const l = new THREE.PointLight('#fff3df', i, d, 1.6); l.position.set(x, y + up, z); B.scene.add(l); }
}

// ================================================================ the building from outside
function outside(B, T) {
  const s = G.stone(), t = G.trim(), glass = (f = 0.6) => () => pickGlass('rect', rnd, f), C = 4;
  const P = [[X0 + C, Z1], [X1 - C, Z1], [X1, Z1 - C], [X1, Z0 + C], [X1 - C, Z0], [X0 + C, Z0], [X0, Z0 + C], [X0, Z1 - C]];
  const shift = (F, w) => { const a = F.at(0, 0, w), b = F.at(F.L, 0, w); return frame([a[0], a[2]], [b[0], b[2]]); };
  const plinth = (F, u0, u1, w = 0) => { F.box(T, t, u0, u1, 0, 0.55, w, w + 0.12); F.wedge(T, t, u0, u1, 0.55, 0.72, w, w + 0.12); };
  // a tall window in two halves with a carved panel between them, as all round the building
  const tall = (F, u, w = 1.5) => { mullioned(T, F, u, 0.95, w, 1.7, 2, glass(0.5)); F.box(T, t, u - w / 2, u + w / 2, 2.95, 3.85, 0, 0.07); traceried(T, F, u, 4.05, w, 3.3, 2, glass(0.8), { flat: 0.5, thick: 0.17 }); };
  const small = (F, u) => mullioned(T, F, u, 8.8, 0.8, 1.15, 1, glass(0.4));
  // the two long sides
  for (const i of [0, 4]) {
    const F = frame(P[i], P[i + 1]), n = 17;
    F.quad(T, s, 0, F.L, -1.5, EAVE); plinth(F, 0, F.L); crenels(T, F, 0, F.L, EAVE);
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * F.L / n, x = F.at(u, 0)[0];
      if (i === 0 && x > -521.5 && x < -498.5) traceried(T, F, u, 5.2, 1.5, 2.4, 2, glass(0.8), { flat: 0.5, thick: 0.17 }); else if (i === 0 || x < -541 || x > -480) tall(F, u);
      if (k % 2 === 0) small(F, u);
    }
    B.block(P[5][0], 0, i ? Z0 : Z1 - 0.6, P[4][0], EAVE + 1, i ? Z0 + 0.6 : Z1, true, 'stone');
  }
  for (const i of [1, 3, 5, 7]) { // the cut-off corners
    const F = frame(P[i], P[(i + 1) % 8]), m = F.at(F.L / 2, 0, -0.35);
    F.quad(T, s, 0, F.L, -1.5, EAVE); plinth(F, 0, F.L); crenels(T, F, 0, F.L, EAVE); tall(F, F.L / 2, 1.9); small(F, F.L / 2);
    B.oblock(m[0], m[2], F.L, 0.7, Math.atan2(-F.rz, F.rx), 0, EAVE + 1, true, 'stone');
  }
  // the ends step up to a high middle. The east one, towards K-ville, has the porch and is the way in
  for (const i of [2, 6]) {
    const F = frame(P[i], P[(i + 1) % 8]), east = i === 2, M = F.L / 2, doors = east ? [M - 1.9, M + 1.9] : [];
    for (const [a, b, h, w] of [[0, 6.5, EAVE, 0], [6.5, 14.5, 13.1, 0.25], [14.5, 32.5, 14.3, 0.5], [32.5, 40.5, 13.1, 0.25], [40.5, 47, EAVE, 0]]) {
      let u = a;
      for (const d of doors) if (d > a && d < b) { F.box(T, s, u, d - 1, -0.05, h, -0.6, w, true); F.box(T, s, d - 1, d + 1, 2.7, h, -0.6, w, true); u = d + 1; }
      F.box(T, s, u, b, -0.05, h, -0.6, w, true); crenels(T, shift(F, w), a, b, h); if (!(east && a === 14.5)) plinth(F, a, b, w);
    }
    // the bays of the raised part
    const bay = (u, w, k, low) => {
      const K = shift(F, k); if (low) mullioned(T, K, u, 1.1, w, 1.9, 2, glass(0.5));
      mullioned(T, K, u, 5.5, w, 1.5, 2, glass(0.55)); K.box(T, t, u - w / 2, u + w / 2, 7.2, 8.2, 0, 0.06); K.box(T, t, u - w / 2 - 0.17, u - w / 2, 7, 8.4, 0, 0.09); K.box(T, t, u + w / 2, u + w / 2 + 0.17, 7, 8.4, 0, 0.09);
      traceried(T, K, u, 8.4, w, 2.3, 2, glass(0.55), { flat: 0.55, thick: 0.16 });
    };
    for (const u of [9.1, 11.9, 35.1, 37.9]) bay(u, 1.3, 0.25, east);
    for (const u of [17.4, M - 1.4, M + 1.4, 29.6]) bay(u, u === 17.4 || u === 29.6 ? 1.1 : 1.45, 0.5, false);
    for (const u of [3.4, 43.6]) { tall(F, u); }
    // solid, but for the doorways
    const x = F.at(0, 0, -0.3)[0]; let z = P[i][1];
    for (const d of doors) { const c = P[i][1] - d; B.block(x - 0.3, 0, c + 1, x + 0.3 + 0.5, 14, z, true, 'stone'); B.block(x - 0.3, 2.7, c - 1, x + 0.8, 14, c + 1, true, 'stone'); z = c - 1; }
    B.block(x - 0.3, 0, Math.min(z, P[(i + 1) % 8][1]), x + 0.3 + (east ? 0.5 : 0), 14, Math.max(z, P[(i + 1) % 8][1]), true, 'stone');
    if (!east) continue;
    // ------------------------------------ the porch
    const W = 16, D = 3.9, K = frame([X1 + D, CZ + W / 2], [X1 + D, CZ - W / 2]), A = [-5.7, -1.9, 1.9, 5.7].map((q) => [W / 2 + q, 2.5, 3.7]), H = 5;
    archWall(T, K, s, 0, W, H, A); archWall(T, frame([X1 + D - 0.55, CZ - W / 2], [X1 + D - 0.55, CZ + W / 2]), s, 0, W, H, A);
    for (const [c] of A) { archBand(T, K, t, c, 0, 2.5, 3.7, 0.2, -0.55, 0.08); archBand(T, K, t, c, 0, 2.9, 3.93, 0.13, 0, 0.18); }
    crenels(T, K, 0, W, H, { h: 0.4 });
    let q = 0; for (const [c, w] of [...A, [W + 1.25, 2.5]]) { const a = q, b = c - w / 2; B.block(X1 + D - 0.55, 0, CZ + W / 2 - b, X1 + D, H, CZ + W / 2 - a, true, 'stone'); if (a) wallLantern(T, K, (a + b) / 2, 2.6); q = c + w / 2; }
    B.block(X1 + D - 0.55, 3.75, CZ - W / 2, X1 + D, H + 1, CZ + W / 2, true, 'stone');
    for (const z0 of [CZ - W / 2, CZ + W / 2 - 0.5]) { T.box(s, X1, 0, z0, X1 + D - 0.02, H + 0.5, z0 + 0.5); B.block(X1, 0, z0, X1 + D, H, z0 + 0.5, true, 'stone'); }
    T.poly(G.lead(), [[X1, H + 0.1, CZ + W / 2], [X1 + D, H + 0.1, CZ + W / 2], [X1 + D, H + 0.1, CZ - W / 2], [X1, H + 0.1, CZ - W / 2]]);
    T.poly(G.oak(), [[X1, H - 0.1, CZ - W / 2], [X1 + D, H - 0.1, CZ - W / 2], [X1 + D, H - 0.1, CZ + W / 2], [X1, H - 0.1, CZ + W / 2]]); // boarded underneath
    T.poly(G.flag(), [[X1 - 0.6, 0.045, CZ + W / 2], [X1 + D + 1.2, 0.045, CZ + W / 2], [X1 + D + 1.2, 0.045, CZ - W / 2], [X1 - 0.6, 0.045, CZ - W / 2]]);
    for (const c of [-5.7, 5.7]) mullioned(T, shift(F, 0.5), M + c, 1.1, 1.8, 2.1, 3, glass(1));
    B._lights = [...(B._lights || []), [X1 + 2, 3.6, CZ - 3.8], [X1 + 2, 3.6, CZ + 3.8]];
    // its name, cut into the band over the arches
    const m = new THREE.MeshStandardMaterial({ map: canvas(1024, 64, (g) => { g.font = '700 50px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#2b2620'; g.fillText('CAMERON  INDOOR  STADIUM', 512, 34); }), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 });
    K.box(T, t, 1.2, W - 1.2, 4.22, 4.82, 0, 0.05); const name = new THREE.Mesh(new THREE.PlaneGeometry(11, 0.69), m); name.position.set(X1 + D + 0.06, 4.52, CZ); name.rotation.y = Math.PI / 2; name.userData.lift = true; B.scene.add(name); (B._lift ||= []).push(name);
  }
  // ------------------------------------ the lobbies added on the south side and at the west end
  const added = (x0, z0, x1, z1, h, lights) => {
    const R = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]];
    for (let i = 0; i < 4; i++) {
      const F = frame(R[i], R[(i + 1) % 4]); F.quad(T, s, 0, F.L, -1.5, h); plinth(F, 0, F.L); crenels(T, F, 0, F.L, h, { h: 0.35 });
      const n = Math.max(1, Math.round(F.L / 3.6)); for (let k = 0; k < n; k++) { const u = (k + 0.5) * F.L / n; for (let y = 0.35; y < h - 2.4; y += 3.9) mullioned(T, F, u, y, F.L / n - 1.1, Math.min(2.8, h - 1.2), 3, () => glassMat('sheet', '#ffe2b0', rnd() < lights), { transom: 0.72 }); }
    }
    T.poly(G.lead(), [[x0, h + 0.05, z1], [x1, h + 0.05, z1], [x1, h + 0.05, z0], [x0, h + 0.05, z0]]); B.block(x0, 0, z0, x1, h + 0.9, z1, true, 'stone');
  };
  added(-520, Z1 - 0.2, -500.3, 115.4, 4.4, 0.9); added(-574.4, 66, X0 + 0.2, 98.5, 8.2, 0.7);
  // ------------------------------------ the roof: low slopes either side, a step, and the long gable down the middle
  const roof = G.lead(), y0 = 10.7;
  for (const q of [1, -1]) {
    const R = (z0, a, z1, b) => { const p = [[X0 + 0.4, a, CZ + q * z0], [X1 - 0.4, a, CZ + q * z0], [X1 - 0.4, b, CZ + q * z1], [X0 + 0.4, b, CZ + q * z1]]; T.poly(roof, q > 0 ? p : p.reverse()); };
    R(27.3, y0, 17, 11.6); R(17, 11.6, 17, 12.3); R(17, 12.3, 0, 14.0);
    for (const x of [-535, -487]) T.box(surface('metal', { color: '#a9b2b8', roughness: 0.6, metalness: 0.4, snow: 0.5 }), x - 7, 11.1, CZ + q * 22 - 2, x + 7, 13, CZ + q * 22 + 2);
  }
}

// ================================================================ the bowl
// an octagon `d` metres behind the front row of the upper stand, corners in the order of the outside walls
const ring = (d) => { const a = 29.3 + d, b = 18 + d, c = 3 + 0.586 * d; return [[-a + c, b], [a - c, b], [a, b - c], [a, -b + c], [a - c, -b], [-a + c, -b], [-a, -b + c], [-a, b - c]].map(([x, z]) => [CX + x, CZ + z]); };
const mid = (p) => p.reduce((s, q) => s.map((v, i) => v + q[i] / p.length), [0, 0, 0]);
// a flat piece seen from the side its normal should point to
function face(T, m, pts, n, uv) {
  const [a, b, c] = pts, u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]), k = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
  if (k[0] * n[0] + k[1] * n[1] + k[2] * n[2] < 0) { pts = [...pts].reverse(); uv = uv && [...uv].reverse(); }
  T.poly(m, pts, uv);
}
const inward = (pts) => { const m = mid(pts); return [CX - m[0], 0, (CZ - m[2]) * 2]; };
const wallAt = (T, m, p, q, y0, y1) => { const pts = [[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; let n = [-(q[1] - p[1]) / L, 0, (q[0] - p[0]) / L]; const i = inward(pts); if (n[0] * i[0] + n[2] * i[2] < 0) n = n.map((v) => -v); face(T, m, pts, n); };
const TUN = 2.2, LOB = 9.5, LX = 33.3; // half the width of the way in, of the lobby, and where the lobby starts

function bowl(B, T, S) {
  const conc = lit('#7d786b', 0.05, 0.9), blue = lit(BLUE, 0.16, 0.6), oak = wood(), plank = bench(), pale = lit('#c9c0a6', 0.07, 0.8), up = [0, 1, 0], seats = [];
  // ------------------------------------ the floor and the court painted on it
  const F = ring(0); const mp = maple(); for (let i = 1; i < 7; i++) face(T, mp, [F[0], F[i], F[i + 1]].map(([x, z]) => [x, 0.03, z]), up, [F[0], F[i], F[i + 1]]);
  const cw = 34, ch = 19.6, court = new THREE.Mesh(new THREE.PlaneGeometry(cw, ch).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: courtArt(cw, ch), roughness: 0.3, emissive: '#ffffff', emissiveIntensity: 0.07 }));
  court.material.emissiveMap = court.material.map; court.position.set(CX, 0.045, CZ); court.receiveShadow = true; court.userData.keep = true; S.add(court);
  // ------------------------------------ the upper stand
  for (let k = 0; k < ROWS; k++) {
    const I = ring(k * RAKE), O = ring((k + 1) * RAKE), y = FOOT + k * RISE;
    for (let j = 0; j < 8; j++) {
      const a = I[j], b = I[(j + 1) % 8], c = O[(j + 1) % 8], d = O[j];
      face(T, conc, [a, b, c, d].map(([x, z]) => [x, y, z]), up); if (k) wallAt(T, conc, a, b, y - RISE, y);
      // seats, with stairs up between the blocks
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux, flip = (CX - a[0]) * nx + (CZ - a[1]) * nz < 0 ? -1 : 1, turn = Math.atan2(nx * flip, nz * flip), pitch = j % 4 === 0 ? 9 : 7.5;
      for (let s = 0.4; s < L - 0.3; s += 0.56) {
        const x = a[0] + ux * s, z = a[1] + uz * s, at = j % 2 ? s - L / 2 : j % 4 === 0 ? x - CX : z - CZ; if (Math.abs(at - Math.round(at / pitch) * pitch) < 0.62) continue;
        seats.push([x - nx * flip * 0.42, y, z - nz * flip * 0.42, turn, j]);
      }
    }
  }
  const top = ring(ROWS * RAKE), yt = FOOT + (ROWS - 1) * RISE, A = 39.5, Bz = 26.9, W = [[-A + 4, Bz], [A - 4, Bz], [A, Bz - 4], [A, -Bz + 4], [A - 4, -Bz], [-A + 4, -Bz], [-A, -Bz + 4], [-A, Bz - 4]].map(([x, z]) => [CX + x, CZ + z]);
  const wall = lit('#9c8f6c', 0.035, 0.9);
  aisles(T, pale, S);
  for (let j = 0; j < 8; j++) {
    const n = (j + 1) % 8; face(T, conc, [top[j], top[n], W[n], W[j]].map(([x, z]) => [x, yt, z]), up);
    if (j === 2 || j === 6) { const x = W[j][0], q = Math.sign(CX - x), g = (z) => (Math.abs(z) < 17 ? 13.7 - Math.abs(z) * 0.112 : 11.2 - (Math.abs(z) - 17) * 0.11); for (let z = -23; z < 23; z += 2) face(T, wall, [[x, yt - 0.5, CZ + z], [x, yt - 0.5, CZ + z + 2], [x, g(z + 2), CZ + z + 2], [x, g(z), CZ + z]], [q, 0, 0]); }
    else wallAt(T, wall, W[j], W[n], yt - 0.5, 10.7);
  }
  // ------------------------------------ the front of it: blue pads below, oak panelling and a brass rail above
  const gaps = [-9, 9].map((x) => [x - 0.7, x + 0.7]);
  for (let j = 0; j < 8; j++) {
    const a = F[j], b = F[(j + 1) % 8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), at = (s) => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L];
    const cut = j % 4 === 0 ? gaps.map(([p, q]) => (j ? [L / 2 - q, L / 2 - p] : [L / 2 + p, L / 2 + q])).sort((p, q) => p[0] - q[0]) : [], spans = []; let s0 = 0; for (const [p, q] of cut) { spans.push([s0, p]); s0 = q; } spans.push([s0, L]);
    if (j === 2) { wallAt(T, blue, a, at(L / 2 - TUN), 0, 2.02); wallAt(T, blue, at(L / 2 + TUN), b, 0, 2.02); wallAt(T, oak, a, at(L / 2 - TUN), 2.02, 2.5); wallAt(T, oak, at(L / 2 + TUN), b, 2.02, 2.5); wallAt(T, oak, a, b, 2.5, 3.6); } else { wallAt(T, blue, a, b, 0, 2.02); wallAt(T, oak, a, b, 2.02, FOOT); if (j !== 6 && j !== 2) for (const [p, q] of spans) wallAt(T, oak, at(p), at(q), FOOT, 3.6); else wallAt(T, oak, a, b, FOOT, 3.6); }
    for (const [p, q] of spans) {
      const P = at(p), Q = at(q), mx = (P[0] + Q[0]) / 2, mz = (P[1] + Q[1]) / 2, l = q - p, rot = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
      const add = (w, h, d, y, m, off = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); const i = Math.hypot(CX - mx, CZ - mz) ? [Math.sin(rot), Math.cos(rot)] : [0, 0], sg = (CX - mx) * i[0] + (CZ - mz) * i[1] > 0 ? -1 : 1; o.position.set(mx + i[0] * sg * off, y, mz + i[1] * sg * off); o.rotation.y = rot; S.add(o); };
      add(l, 0.78, 0.1, 3.2, oak, 0.055); add(l + 0.04, 0.05, 0.05, 3.78, lit(BRASS, 0.35, 0.25, { metalness: 0.7 }), 0.05);
      for (let s = 0.2; s < l; s += 2.2) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.2, 6), lit(BRASS, 0.35, 0.25)); const c = at(p + s); o.position.set(c[0], 3.68, c[1]); S.add(o); }
      if (Math.abs(b[0] - a[0]) < 0.1 || Math.abs(b[1] - a[1]) < 0.1) { const h = Math.abs(b[1] - a[1]) < 0.1; B.block(Math.min(P[0], Q[0]) - (h ? 0 : 0.1), FOOT - 0.4, Math.min(P[1], Q[1]) - (h ? 0.1 : 0), Math.max(P[0], Q[0]) + (h ? 0 : 0.1), 3.8, Math.max(P[1], Q[1]) + (h ? 0.1 : 0), false, 'wood'); } else B.oblock(mx, mz, l, 0.2, rot, FOOT - 0.4, 3.8, false, 'wood');
    }
    // a string of Christmas lights along the panelling
    for (let s = 0.4; s < L; s += 0.75) { const c = at(s), o = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), glow(['#ff3040', '#ffc030', '#40d0ff', '#80ff40'][Math.round(s / 0.75) % 4], 3)), i = [CX - c[0], CZ - c[1]], q = Math.hypot(...i); o.position.set(c[0] + i[0] / q * 0.06, 3.42 - Math.abs(Math.sin(s * 0.7)) * 0.22, c[1] + i[1] / q * 0.06); S.add(o); }
  }
  // what is solid: every row reaches back to the wall, except over the way in and the lobby
  for (let k = 0; k < ROWS; k++) {
    const I = ring(k * RAKE), y = FOOT + k * RISE, [a, b] = [29.3 + k * RAKE, 18 + k * RAKE], c = 3 + 0.586 * k * RAKE, z = b - c, x = a - c;
    B.block(CX - x, 0, CZ + b, CX + x, y, Z1, true, 'stone'); B.block(CX - x, 0, Z0, CX + x, y, CZ - b, true, 'stone'); B.block(X0, 0, CZ - z, CX - a, y, CZ + z, true, 'stone');
    for (const q of [-1, 1]) { B.block(CX + a, 0, CZ + (q < 0 ? -z : LOB), X1 - 0.5, y, CZ + (q < 0 ? -LOB : z), true, 'stone'); if (a < LX) B.block(CX + a, 0, CZ + (q < 0 ? -LOB : TUN), CX + LX, y, CZ + (q < 0 ? -TUN : LOB), true, 'stone'); }
    if (a < LX) B.block(CX + a, 2.5, CZ - TUN, CX + LX, y, CZ + TUN, true, 'stone'); B.block(CX + Math.max(a, LX), 3.2, CZ - LOB, X1 - 0.5, Math.max(y, 3.4), CZ + LOB, true, 'stone');
    for (const j of [1, 3, 5, 7]) { const p = I[j], q = I[(j + 1) % 8], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, sx = Math.sign(mx - CX), sz = Math.sign(mz - CZ), dep = 12.6 - k * RAKE; B.oblock(mx + sx * dep / 2 * Math.SQRT1_2, mz + sz * dep / 2 * Math.SQRT1_2, Math.hypot(q[0] - p[0], q[1] - p[1]), dep, Math.atan2(-(q[1] - p[1]), q[0] - p[0]), 0, y, true, 'stone'); }
  }
  chairs(S, seats);
  // ------------------------------------ the wooden bleachers down by the court, where the students stand
  const rows = (n, make) => { for (let r = 0; r < n; r++) make(r, 0.4 * (r + 1)); };
  for (const q of [-1, 1]) {
    rows(6, (r, y) => {
      const z = CZ + q * (11.2 + r * 0.8), z1 = CZ + q * (r === 5 ? 18 : 12 + r * 0.8);
      face(T, plank, [[CX - 18, y, z], [CX + 18, y, z], [CX + 18, y, z1], [CX - 18, y, z1]], up); face(T, plank, [[CX - 18, y - 0.4, z], [CX + 18, y - 0.4, z], [CX + 18, y, z], [CX - 18, y, z]], [0, 0, -q]);
      for (const e of [-1, 1]) face(T, blue, [[CX + e * 18, 0, z], [CX + e * 18, y, z], [CX + e * 18, y, z1], [CX + e * 18, 0, z1]], [e, 0, 0]);
      B.block(CX - 18, 0, Math.min(z, CZ + q * 18), CX + 18, y, Math.max(z, CZ + q * 18), true, 'wood');
    });
  }
  rows(4, (r, y) => { // and a few rows behind the west basket
    const x = CX - 20.2 - r * 0.8, x1 = x - 0.8;
    face(T, plank, [[x, y, CZ - 7], [x, y, CZ + 7], [x1, y, CZ + 7], [x1, y, CZ - 7]], up); face(T, plank, [[x, y - 0.4, CZ - 7], [x, y - 0.4, CZ + 7], [x, y, CZ + 7], [x, y, CZ - 7]], [1, 0, 0]);
    for (const e of [-1, 1]) face(T, blue, [[x, 0, CZ + e * 7], [x, y, CZ + e * 7], [x1, y, CZ + e * 7], [x1, 0, CZ + e * 7]], [0, 0, e]);
    if (r === 3) face(T, blue, [[x1, 0, CZ - 7], [x1, 0, CZ + 7], [x1, y, CZ + 7], [x1, y, CZ - 7]], [-1, 0, 0]);
    B.block(CX - 23.4, 0, CZ - 7, x, y, CZ + 7, true, 'wood');
  });
  for (const q of [-1, 1]) rows(4, (r, y) => { // and either side of the way in
    const x = CX + 20.4 + r * 0.8, x1 = x + 0.8, a = CZ + q * 3.4, b = CZ + q * 12.4;
    face(T, plank, [[x, y, a], [x, y, b], [x1, y, b], [x1, y, a]], up); face(T, plank, [[x, y - 0.4, a], [x, y - 0.4, b], [x, y, b], [x, y, a]], [-1, 0, 0]);
    for (const [e, n] of [[a, -q], [b, q]]) face(T, blue, [[x, 0, e], [x, y, e], [x1, y, e], [x1, 0, e]], [0, 0, n]); if (r === 3) face(T, blue, [[x1, 0, a], [x1, 0, b], [x1, y, b], [x1, y, a]], [1, 0, 0]);
    B.block(x, 0, Math.min(a, b), CX + 23.6, y, Math.max(a, b), true, 'wood');
  });
  // ------------------------------------ the scorers' table and the team benches
  const add = (w, h, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(CX + x, y, CZ + z); o.castShadow = o.receiveShadow = true; S.add(o); };
  const panel = print(canvas(1024, 72, (g) => { g.fillStyle = BLUE; g.fillRect(0, 0, 1024, 72); g.fillStyle = '#fff'; g.font = '800 46px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('DUKE   \u2022   MERRY CHRISTMAS   \u2022   DUKE', 512, 38); }), 1.1);
  add(9, 0.72, 0.6, 0, 0.36, 10.1, blue); add(9.2, 0.05, 0.72, 0, 0.745, 10.1, oak); B.block(CX - 4.6, 0, CZ + 9.75, CX + 4.6, 0.77, CZ + 10.46, false, 'wood');
  const led = new THREE.Mesh(new THREE.PlaneGeometry(8.9, 0.62), panel); led.position.set(CX, 0.38, CZ + 9.79); led.rotation.y = Math.PI; S.add(led);
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const x = s * (5.2 + i * 0.62 + (i > 4 ? 1.95 : 0)); // with a way through to the stairs
    add(0.52, 0.07, 0.5, x, 0.45, 10.1, blue); add(0.52, 0.5, 0.06, x, 0.72, 10.36, blue); add(0.05, 0.42, 0.42, x, 0.21, 10.1, lit('#30343a', 0.1)); }
  for (const [a, b] of [[4.9, 8], [9.95, 12.4]]) for (const s of [-1, 1]) B.block(CX + Math.min(s * a, s * b), 0, CZ + 9.85, CX + Math.max(s * a, s * b), 0.95, CZ + 10.4, false, 'wood');
  // lit boards in front of the students across the court, and tables for the press
  const far = print(canvas(2048, 72, (g) => { g.fillStyle = '#0b1f5c'; g.fillRect(0, 0, 2048, 72); ['GO DUKE', 'MERRY CHRISTMAS', 'CAMERON INDOOR', 'LET\u2019S GO DUKE'].forEach((t, i) => { g.fillStyle = ['#1238a0', '#8c1420', '#e9edf6', '#1238a0'][i]; g.fillRect(i * 512 + 4, 4, 504, 64); g.fillStyle = i === 2 ? BLUE : '#fff'; g.font = '800 44px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, i * 512 + 256, 38); }); }), 1.1);
  add(20, 0.72, 0.5, 0, 0.36, -10.35, lit('#15181e', 0.05)); add(20.1, 0.04, 0.6, 0, 0.74, -10.35, oak); B.block(CX - 10, 0, CZ - 10.65, CX + 10, 0.77, CZ - 10.05, false, 'wood');
  const wide = new THREE.Mesh(new THREE.PlaneGeometry(19.9, 0.62), far); wide.position.set(CX, 0.38, CZ - 10.09); S.add(wide);
  for (let i = 0; i < 12; i++) { const x = -9 + i * 1.64; add(0.34, 0.22, 0.02, x, 0.88, -10.4, lit('#1a1d22', 0.05)); add(0.3, 0.18, 0.004, x, 0.88, -10.415, glow('#9fc4ff', 0.9)); }
  house(B, S, seats);
}

// painted seats, all of them one draw
function chairs(S, at) {
  const part = (w, h, d, y, z, rx = 0) => new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(0, y, z);
  const g = mergeGeometries([part(0.46, 0.05, 0.36, 0.4, 0.05), part(0.46, 0.42, 0.045, 0.62, -0.16, -0.12)]), I = new THREE.InstancedMesh(g, lit('#1238a0', 0.28, 0.45), at.length), o = new THREE.Object3D();
  at.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r; o.updateMatrix(); I.setMatrixAt(i, o.matrix); }); I.receiveShadow = true; I.computeBoundingSphere(); S.add(I);
}
// The Cameron Crazies on the bleachers, up on their feet, and a full house behind them
function house(B, S, seats) {
  const near = [], far = [], put = (x, y, z, r, part) => near.push([x, y, z, r + (rnd() - 0.5) * 0.5, 0.92 + rnd() * 0.3, glowAt(x, y, z), part]);
  for (const q of [-1, 1]) for (let r = 0; r < 6; r++) for (let x = -17.6; x < 17.7; x += 0.6) if (Math.abs(Math.abs(x) - 9) > 0.95 && rnd() < 0.94) put(CX + x + (rnd() - 0.5) * 0.16, 0.4 * (r + 1), CZ + q * (11.72 + r * 0.8), q > 0 ? Math.PI : 0, q * 10 + Math.sign(x));
  for (let r = 0; r < 4; r++) {
    for (let z = -6.6; z < 6.7; z += 0.6) if (rnd() < 0.94) put(CX - 20.7 - r * 0.8, 0.4 * (r + 1), CZ + z, Math.PI / 2, 40);
    for (const q of [-1, 1]) for (let z = 3.8; z < 12.2; z += 0.6) if (rnd() < 0.94) put(CX + 20.9 + r * 0.8, 0.4 * (r + 1), CZ + q * z, -Math.PI / 2, 50 + q);
  }
  for (const [x, y, z, r, j] of seats) if (rnd() < 0.9) far.push([x, y + 0.12, z, r + (rnd() - 0.5) * 0.4, 0.86 + rnd() * 0.22, glowAt(x, y, z), j % 4 === 0 ? j * 10 + (x > CX ? 1 : 0) : j]);
  B._arena = { ...B._arena, ...crazies(S, near, far, rnd) };
}
// the stairs up through the stands: half steps, handrails, and pale concrete walls round the ways out
function aisles(T, pale, S) {
  const rail = [], step = [], dark = [], tint = lit('#b8a888', 0.06, 0.5, { metalness: 0.3 }), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const box = (list, w, h, d, x, y, z, rot, tilt = 0) => list.push(new THREE.BoxGeometry(w, h, d).rotateX(tilt).applyMatrix4(M.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(Y, rot), new THREE.Vector3(1, 1, 1))));
  const I = ring(0); for (let j = 0; j < 8; j++) {
    const a = I[j], b = I[(j + 1) % 8], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let nx = -uz, nz = ux; if ((CX - a[0]) * nx + (CZ - a[1]) * nz > 0) { nx = -nx; nz = -nz; } // away from the court
    const rot = Math.atan2(nx, nz), pitch = j % 4 === 0 ? 9 : 7.5, at = [a, b].map((p) => (j % 2 ? 0 : j % 4 === 0 ? p[0] - CX : p[1] - CZ)), n0 = Math.ceil(Math.min(...at) / pitch), n1 = Math.floor(Math.max(...at) / pitch);
    for (let n = n0; n <= n1; n++) {
      const c = j % 2 ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : j % 4 === 0 ? [CX + n * pitch, a[1]] : [a[0], CZ + n * pitch], P = (d, s = 0) => [c[0] + nx * d + ux * s, c[1] + nz * d + uz * s], out = n % 2 !== 0 && j !== 2;
      for (let k = 1; k < ROWS; k++) { const [x, z] = P(k * RAKE - 0.18); box(step, 1.0, RISE / 2, 0.36, x, FOOT + (k - 0.75) * RISE, z, rot); const [e, g] = P(k * RAKE + 0.03); box(dark, 1.0, 0.012, 0.05, e, FOOT + k * RISE + 0.006, g, rot); }
      const len = Math.hypot(RAKE, RISE) * (ROWS - 2.6), tilt = -Math.atan2(RISE, RAKE), [x, z] = P(RAKE * (ROWS / 2 + 0.2)); box(rail, 0.045, 0.045, len, x, FOOT + RISE * (ROWS / 2 - 0.3) + 0.9, z, rot, tilt);
      for (let k = 1.4; k < ROWS - 0.5; k += 1.8) { const [u, v] = P(k * RAKE), y = FOOT + Math.floor(k) * RISE; box(rail, 0.04, 0.95, 0.04, u, y + 0.47, v, rot); }
      if (out) for (const s of [-0.68, 0.68]) { const [u, v] = P(RAKE * 8.5, s); box(step, 0.12, 0.95, RAKE * 3.6, u, FOOT + 8 * RISE + 0.32, v, rot, tilt); }
    }
  }
  for (const [l, m] of [[rail, tint], [step, pale], [dark, lit('#d8b83a', 0.12, 0.7)]]) if (l.length) S.add(new THREE.Mesh(mergeGeometries(l), m));
}

// the maple, its blue border and lanes, and the white lines
function courtArt(w, h) {
  const k = 60;
  return canvas(w * k, h * k, (g) => {
    const X = (x) => (x + w / 2) * k, Z = (z) => (z + h / 2) * k, HL = 14.325, HW = 7.62;
    strips(g, w * k, h * k, k);
    const blue = '#0b2f8f', line = '#ffffff'; g.lineWidth = 0.05 * k * 1.3;
    // the border
    g.fillStyle = blue; g.beginPath(); g.rect(X(-HL - 1.75), Z(-HW - 1.25), (HL + 1.75) * 2 * k, (HW + 1.25) * 2 * k); g.rect(X(-HL), Z(-HW), HL * 2 * k, HW * 2 * k); g.fill('evenodd');
    // the lanes and the middle
    for (const s of [-1, 1]) g.fillRect(X(s < 0 ? -HL : HL - 5.8), Z(-1.83), 5.8 * k, 3.66 * k);
    g.beginPath(); g.arc(X(0), Z(0), 1.83 * k, 0, 7); g.arc(X(0), Z(0), 1.42 * k, 7, 0, true); g.fill('evenodd');
    g.strokeStyle = line; g.strokeRect(X(-HL), Z(-HW), HL * 2 * k, HW * 2 * k); g.beginPath(); g.moveTo(X(0), Z(-HW)); g.lineTo(X(0), Z(HW)); g.stroke(); g.beginPath(); g.arc(X(0), Z(0), 1.83 * k, 0, 7); g.stroke();
    for (const s of [-1, 1]) {
      const bx = s * (HL - 1.575); g.strokeRect(X(s < 0 ? -HL : HL - 5.8), Z(-1.83), 5.8 * k, 3.66 * k);
      g.beginPath(); g.arc(X(s * (HL - 5.8)), Z(0), 1.83 * k, 0, 7); g.stroke();
      const a = Math.asin(6.6 / 6.75), mid = s < 0 ? 0 : Math.PI; g.beginPath(); g.moveTo(X(s * HL), Z(s < 0 ? -6.6 : 6.6)); g.arc(X(bx), Z(0), 6.75 * k, mid - a, mid + a); g.lineTo(X(s * HL), Z(s < 0 ? 6.6 : -6.6)); g.stroke();
      g.beginPath(); g.arc(X(bx), Z(0), 1.22 * k, mid - Math.PI / 2, mid + Math.PI / 2); g.stroke();
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) g.fillRect(X(s * (HL - 2.2 - i * 0.95)) - 3, Z(q * 1.95) - 9, 6, 18);
      // the name along the baseline, read from the court
      g.save(); g.translate(X(s * (HL + 0.9)), Z(0)); g.rotate(s < 0 ? -Math.PI / 2 : Math.PI / 2); g.fillStyle = '#fff'; g.font = `900 ${1.25 * k}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '58px'; g.fillText('DUKE', 24, 4); g.restore(); g.fillStyle = blue;
    }
    g.fillStyle = blue; g.font = `900 ${2.3 * k}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', X(0), Z(0) + 8);
    for (const s of [-1, 1]) { g.save(); g.translate(X(s * 5.2), Z(4.9)); g.fillStyle = '#1a1a1a'; g.font = `800 ${0.42 * k}px Arial, sans-serif`; g.fillText('COACH', 0, -30); g.font = `900 ${0.8 * k}px Georgia, serif`; g.fillText('K', 0, 6); g.font = `800 ${0.42 * k}px Arial, sans-serif`; g.fillText('COURT', 0, 42); g.restore(); }
  });
}

// ================================================================ under the east stand: the way in and the lobby
function lobby(B, T, S) {
  const cream = lit('#cfc3a2', 0.12, 0.9), blue = lit(BLUE, 0.22, 0.6), oak = wood(), a = CX + 29.3, l = CX + LX, e = CX + 39.5, tile = lit('#a49c8a', 0.16, 0.45);
  const flat = (m, x0, z0, x1, z1, y, n) => face(T, m, [[x0, y, CZ + z0], [x1, y, CZ + z0], [x1, y, CZ + z1], [x0, y, CZ + z1]], [0, n, 0]);
  const wz = (m, x0, x1, z, y0, y1, n) => face(T, m, [[x0, y0, CZ + z], [x1, y0, CZ + z], [x1, y1, CZ + z], [x0, y1, CZ + z]], [0, 0, n]), wx = (m, x, z0, z1, y0, y1, n) => face(T, m, [[x, y0, CZ + z0], [x, y0, CZ + z1], [x, y1, CZ + z1], [x, y1, CZ + z0]], [n, 0, 0]);
  flat(tile, a, -TUN, l, TUN, 0.03, 1); flat(tile, l, -LOB, X1, LOB, 0.03, 1); flat(cream, a, -TUN, l, TUN, 2.5, -1); flat(cream, l, -LOB, e, LOB, 3.15, -1);
  for (const q of [-1, 1]) { wz(oak, a, l, q * TUN, 0, 1.2, -q); wz(blue, a, l, q * TUN, 1.2, 2.5, -q); wz(oak, l, e, q * LOB, 0, 1.2, -q); wz(cream, l, e, q * LOB, 1.2, 3.15, -q); wx(oak, l, q * TUN, q * LOB, 0, 1.2, 1); wx(blue, l, q * TUN, q * LOB, 1.2, 3.15, 1); }
  wx(blue, l, -TUN, TUN, 2.5, 3.15, 1);
  for (const [p, q] of [[-LOB, -2.9], [-0.9, 0.9], [2.9, LOB]]) { wx(oak, e, p, q, 0, 1.2, -1); wx(cream, e, p, q, 1.2, 3.15, -1); } for (const c of [-1.9, 1.9]) wx(cream, e, c - 1, c + 1, 2.7, 3.15, -1);
  const add = (geo, m, x, y, z, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, CZ + z); o.rotation.y = ry; o.receiveShadow = true; S.add(o); return o; };
  for (const c of [-1.9, 1.9]) for (const s of [-1, 1]) { // the doors stand open
    const z = c + s * 1.0; add(new THREE.BoxGeometry(0.95, 2.6, 0.06), blue, e - 0.5, 1.33, z); for (const q of [-1, 1]) add(new THREE.PlaneGeometry(0.6, 1.3), lit('#9fc0d8', 0.3, 0.1), e - 0.5, 1.6, z + q * 0.032, q > 0 ? 0 : Math.PI);
    B.block(e - 1, 0, CZ + z - 0.04, e, 2.6, CZ + z + 0.04, false, 'wood');
  }
  // trophies behind glass, and the years they were won
  const gold = lit('#e8b840', 0.35, 0.25, { metalness: 0.8 }), cup = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.13, 0.08], [0.03, 0.12], [0.03, 0.24], [0.12, 0.34], [0.15, 0.55], [0.13, 0.55]].map(([x, y]) => new THREE.Vector2(x, y)), 14);
  for (const q of [-1, 1]) {
    const z = q * (LOB - 0.35), x = (l + e) / 2; add(new THREE.BoxGeometry(4, 0.8, 0.6), oak, x, 0.4, z); add(new THREE.BoxGeometry(4, 0.06, 0.6), oak, x, 2.2, z); B.block(x - 2, 0, CZ + z - 0.32, x + 2, 2.2, CZ + z + 0.32, false, 'wood');
    for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.05, 1.4, 0.6), oak, x + s * 1.98, 1.5, z); for (let i = 0; i < 5; i++) add(cup, gold, x - 1.4 + i * 0.7, 0.8, z).scale.setScalar(i === 2 ? 1.7 : 1.2);
  }
  const sign = print(canvas(1024, 128, (g) => { g.fillStyle = BLUE; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '800 70px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WELCOME TO CAMERON', 512, 68); }), 0.7);
  add(new THREE.PlaneGeometry(4.2, 0.5), sign, l + 0.02, 2.82, 0, Math.PI / 2);
  for (const z of [-6, 0, 6]) add(new THREE.BoxGeometry(1.2, 0.04, 0.3), glow('#fff0d0', 2.2), (l + e) / 2, 3.12, z);
}

// ================================================================ up under the roof
// the underside of the roof: ribbed steel deck, its seams running across
function ribbed() { const t = canvas(256, 256, (g) => { g.fillStyle = '#857a5a'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 32) { g.fillStyle = 'rgba(20,16,8,0.5)'; g.fillRect(0, y, 256, 8); g.fillStyle = 'rgba(255,240,200,0.16)'; g.fillRect(0, y + 9, 256, 4); } g.fillStyle = 'rgba(20,16,8,0.4)'; g.fillRect(0, 0, 3, 256); for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(30,22,10,${rnd() * 0.12})`; g.fillRect(rnd() * 256, rnd() * 256, 30 + rnd() * 70, 3 + rnd() * 14); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.25, 0.8); return new THREE.MeshStandardMaterial({ map: t, roughness: 0.9, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.035 }); }
function steel(B, T, S) {
  const cream = lit('#a89c78', 0.05, 0.75), deck = ribbed(), arch = (z) => 8.2 + 4.3 * (1 - (z / 26.9) ** 2) ** 0.6, sky = (z) => (z < 17 ? 13.7 - z * 0.112 : 11.2 - (z - 17) * 0.11), x0 = CX - 39.5, x1 = CX + 39.5;
  for (const q of [-1, 1]) for (const [a, ya, b, yb] of [[0, 13.7, 17, 11.8], [17, 11.8, 17, 11.2], [17, 11.2, 26.9, 10.1]]) face(T, deck, [[x0, ya, CZ + q * a], [x1, ya, CZ + q * a], [x1, yb, CZ + q * b], [x0, yb, CZ + q * b]], a === b ? [0, 0, -q] : [0, -1, 0], [[0, a], [79, a], [79, b], [0, b]]);
  const bar = (p, r, w, m = cream) => { const P = new THREE.Vector3(...p), R = new THREE.Vector3(...r), o = new THREE.Mesh(new THREE.BoxGeometry(w, w, P.distanceTo(R)), m); o.position.copy(P).add(R).multiplyScalar(0.5); o.lookAt(o.position.clone().add(R.sub(P))); S.add(o); return o; };
  for (let i = 0; i < 10; i++) { // the great curved girders
    const x = CX - 36 + i * 8, n = 9;
    for (const q of [-1, 1]) for (let k = 0; k < n; k++) {
      const a = 26.8 * k / n, b = 26.8 * (k + 1) / n, ya = arch(a), yb = arch(b);
      for (const s of [-1, 1]) face(T, cream, [[x + s * 0.06, ya, CZ + q * a], [x + s * 0.06, yb, CZ + q * b], [x + s * 0.06, sky(b), CZ + q * b], [x + s * 0.06, sky(a), CZ + q * a]], [s, 0, 0]);
      face(T, cream, [[x - 0.2, ya, CZ + q * a], [x + 0.2, ya, CZ + q * a], [x + 0.2, yb, CZ + q * b], [x - 0.2, yb, CZ + q * b]], [0, -1, 0]);
    }
  }
  // purlins on little brackets, wind bracing, sprinkler pipes and a round duct down each side
  for (const z of [2, 4.6, 7.2, 9.8, 12.4, 15, 19.4, 22, 24.6]) for (const q of [-1, 1]) { bar([x0, sky(z) - 0.16, CZ + q * z], [x1, sky(z) - 0.16, CZ + q * z], 0.13); }
  for (let i = 0; i < 9; i++) for (const q of [-1, 1]) { const x = CX - 36 + i * 8; for (const [a, b] of [[2, 9.8], [9.8, 16.6]]) if (i % 2 === (a > 5 ? 1 : 0)) { bar([x + 0.2, sky(a) - 0.35, CZ + q * a], [x + 7.8, sky(b) - 0.35, CZ + q * b], 0.055); bar([x + 0.2, sky(b) - 0.35, CZ + q * b], [x + 7.8, sky(a) - 0.35, CZ + q * a], 0.055); } bar([x, arch(9.8) + 0.1, CZ + q * 9.8], [x + 2, sky(9.8) - 0.2, CZ + q * 9.8], 0.07); bar([x + 8, arch(9.8) + 0.1, CZ + q * 9.8], [x + 6, sky(9.8) - 0.2, CZ + q * 9.8], 0.07); }
  for (const q of [-1, 1]) { const tube = (r, y, z, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 77, 14).rotateZ(Math.PI / 2), m); o.position.set(CX, y, CZ + q * z); S.add(o); }; tube(0.045, 10.6, 6, lit('#7a2a22', 0.05, 0.5)); tube(0.3, 10.25, 18.6, lit('#8d8468', 0.05, 0.6)); tube(0.05, 10.5, 14, cream); }
  // the lamps: big glass bells, brightest over the court, and their glare
  const shade = lit('#b9bcbc', 0.05, 0.35, { metalness: 0.5 }), bell = new THREE.CylinderGeometry(0.1, 0.27, 0.36, 14, 1, true), glare = new THREE.SpriteMaterial({ map: canvas(64, 64, (g) => { const h = g.createRadialGradient(32, 32, 0, 32, 32, 32); h.addColorStop(0, 'rgba(255,248,230,0.85)'); h.addColorStop(0.18, 'rgba(255,240,210,0.28)'); h.addColorStop(1, 'rgba(255,230,190,0)'); g.fillStyle = h; g.fillRect(0, 0, 64, 64); }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 });
  const lamp = (x, y, z, hot) => { const at = (g, m, yy) => { const o = new THREE.Mesh(g, m); o.position.set(CX + x, yy, CZ + z); S.add(o); }; at(new THREE.CylinderGeometry(0.09, 0.11, 0.3, 10), shade, y + 0.32); at(bell, glow(hot ? '#fff6e2' : '#ffe6b8', hot ? 5 : 1.6), y); at(new THREE.CylinderGeometry(0.012, 0.012, sky(Math.abs(z)) - y - 0.45, 4), shade, (y + 0.45 + sky(Math.abs(z))) / 2); if (hot) { const s = new THREE.Sprite(glare); s.position.set(CX + x, y - 0.05, CZ + z); s.scale.setScalar(2.1); s.userData.keep = true; S.add(s); } };
  for (let i = 0; i < 7; i++) for (const z of [-8.4, -4.2, 4.2, 8.4]) lamp(-18 + i * 6, 9.7 + (i % 2) * 0.35, z, true);
  for (let i = 0; i < 9; i++) for (const z of [-21, -14.5, 14.5, 21]) lamp(-32 + i * 8, Math.abs(z) > 17 ? 9.5 : 10.2, z, false);
  // ------------------------------------ banners: pale ones in staggered ranks over the court, blue ones between the girders
  const years = ['1991', '1992', '2001', '2010', '2015'], N = 16, tex = canvas(2048, 320, (g) => {
    for (let i = 0; i < N; i++) {
      const x = i * 128, navy = i > 10, ink = navy ? '#e8ecf4' : '#16204a'; g.fillStyle = navy ? '#12308c' : '#d9dbd6'; g.fillRect(x, 0, 128, 320); const f = g.createLinearGradient(x, 0, x + 128, 0); for (let k = 0; k < 6; k++) f.addColorStop(k / 5, k % 2 ? 'rgba(0,0,0,0.12)' : 'rgba(255,255,255,0.06)'); g.fillStyle = f; g.fillRect(x, 0, 128, 320);
      g.fillStyle = '#15171c'; g.fillRect(x, 0, 128, 9); g.fillRect(x, 304, 128, 16); g.strokeStyle = ink; g.lineWidth = 2.5; g.strokeRect(x + 7, 15, 114, 283); g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      const say = (s, y, px, f = 'Arial, sans-serif') => { g.font = `800 ${px}px ${f}`; g.fillText(s, x + 64, y); };
      if (i < 5) { say('NATIONAL', 42, 18); say('CHAMPIONS', 64, 16); say('1', 154, 116, 'Georgia, serif'); say(years[i], 262, 42); } else if (i < 11) { say('DUKE', 46, 30, 'Georgia, serif'); say(['10', '32', '44', '22', '4', '31'][i - 5], 160, 88); say('RETIRED', 262, 20); } else { say('FINAL', 48, 30); say('FOUR', 80, 30); say('D', 164, 90, 'Georgia, serif'); say(['1978', '1986', '1988', '1999', '2022'][i - 11], 262, 40); }
    }
  }), cloth = print(tex, 0.09, { roughness: 0.85 }), wire = lit('#2a2c30', 0.03);
  const hang = (c, x, y, z, turn, w = 0.86, h = 2.15) => { for (const s of [0, Math.PI]) { const g = new THREE.PlaneGeometry(w, h, 6, 1), u = g.attributes.uv, p = g.attributes.position; for (let j = 0; j < u.count; j++) { u.setX(j, (c + u.getX(j)) / N); p.setZ(j, Math.sin((s ? -1 : 1) * p.getX(j) * 9 + c) * 0.03 * (s ? -1 : 1) + 0.004); } g.computeVertexNormals(); const o = new THREE.Mesh(g, cloth); o.position.set(CX + x, y, CZ + z); o.rotation.y = turn + s; S.add(o); }
    const dx = Math.cos(turn) * w / 2, dz = -Math.sin(turn) * w / 2, t = y + h / 2; bar([CX + x - dx, t, CZ + z - dz], [CX + x + dx, t, CZ + z + dz], 0.035, wire); for (const q of [-1, 1]) bar([CX + x + q * dx, t, CZ + z + q * dz], [CX + x + q * dx, sky(Math.abs(z)) - 0.2, CZ + z + q * dz], 0.012, wire); };
  let n = 0; for (let i = 0; i < 11; i++) for (const z of [-6.3, -3.4, 3.4, 6.3]) { const x = -17.5 + i * 3.5; if (Math.abs(Math.abs(x) - 16) < 3.4 && Math.abs(z) < 4) { continue; } hang((n * 7 + 1) % 11, x + (Math.abs(z) > 5 ? 1.2 : 0), 11.15 - ((n * 5) % 4) * 0.22, z, Math.PI / 2); n++; }
  for (let i = 0; i < 9; i++) for (const q of [-1, 1]) for (const e of [-1.9, 0, 1.9]) hang(11 + ((i * 3 + e + 5 + q | 0) % 5 + 5) % 5, -32 + i * 8 + e, 9.65, q * 16.4, q > 0 ? Math.PI : 0, 0.8, 1.7);
  // tall windows in tan arches high in the end walls, a flag, red exit signs and loudspeakers
  for (const s of [-1, 1]) { const x = CX + s * 39.42; for (const z of [-14, -9.5, 9.5, 14]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.9, 1.5), lit('#6f6448', 0.03, 0.9)), p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 1.2), lit('#1a2740', 0.12, 0.2)); o.position.set(x, 9.3, CZ + z); p.position.set(x, 9.3, CZ + z); S.add(o, p); for (const d of [-0.2, 0.2]) bar([x - s * 0.07, 8.5, CZ + z + d], [x - s * 0.07, 10.1, CZ + z + d], 0.04); } }
  const exit = print(canvas(128, 56, (g) => { g.fillStyle = '#1a0505'; g.fillRect(0, 0, 128, 56); g.fillStyle = '#ff4030'; g.font = '800 40px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', 64, 30); }), 1.6);
  for (const s of [-1, 1]) for (const z of [-19, 19]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.33), exit); o.position.set(CX + s * 39.38, 8.9, CZ + z); o.rotation.y = -s * Math.PI / 2; S.add(o); }
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.7), print(canvas(380, 200, (g) => { for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#e8e8e8' : '#a82032'; g.fillRect(0, i * 200 / 13, 380, 16); } g.fillStyle = '#26305c'; g.fillRect(0, 0, 152, 108); g.fillStyle = '#fff'; for (let r = 0; r < 9; r++) for (let c = r % 2; c < 11; c += 2) { g.beginPath(); g.arc(12.7 * (c + 1), 10.8 * (r + 1), 3.4, 0, 7); g.fill(); } }), 0.12)); flag.position.set(CX - 39.3, 10.4, CZ); flag.rotation.y = Math.PI / 2; S.add(flag);
  for (const s of [-1, 1]) for (const z of [-2.2, 2.2]) for (let k = 0; k < 3; k++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.6), lit('#1c1e22', 0.03)); o.position.set(CX + s * (4.2 + k * 0.1), 11.6 - k * 0.45, CZ + z); o.rotation.z = -s * k * 0.12; S.add(o); }
  // ------------------------------------ the board over the middle: hoops.js draws on it
  const c = document.createElement('canvas'); c.width = 512; c.height = 384; const board = new THREE.CanvasTexture(c); board.colorSpace = THREE.SRGBColorSpace;
  const cube = new THREE.Mesh(new THREE.BoxGeometry(3.3, 2.45, 3.3), new THREE.MeshBasicMaterial({ map: board, color: '#d8d8d8' })); cube.position.set(CX, 7.9, CZ); cube.userData.keep = true; S.add(cube);
  { const band = print(canvas(512, 64, (g) => { g.fillStyle = '#f0e2bc'; g.fillRect(0, 0, 512, 64); g.fillStyle = BLUE; g.font = '800 38px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CAMERON INDOOR STADIUM', 256, 34); }), 0.75), dark = lit('#14181f', 0.05, 0.5);
    for (const [y, h] of [[6.5, 0.3], [9.33, 0.4]]) { const o = new THREE.Mesh(new THREE.BoxGeometry(3.56, h, 3.56), dark); o.position.set(CX, y, CZ); S.add(o); for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.4, h * 0.86), band); p.position.set(CX + Math.sin(i * Math.PI / 2) * 1.79, y, CZ + Math.cos(i * Math.PI / 2) * 1.79); p.rotation.y = i * Math.PI / 2; S.add(p); } }
    for (const a of [-1, 1]) for (const b of [-1, 1]) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.6, 0.16), dark); o.position.set(CX + a * 1.68, 7.9, CZ + b * 1.68); S.add(o); }
    const under = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 3.3).rotateX(Math.PI / 2), print(canvas(256, 256, (g) => { g.fillStyle = '#0f2f94'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#d8b24a'; g.lineWidth = 8; g.strokeRect(8, 8, 240, 240); g.fillStyle = '#fff'; g.font = '900 170px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', 128, 138); }), 0.3)); under.position.set(CX, 6.34, CZ); S.add(under); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) bar([CX + a * 1.3, 9.2, CZ + b * 1.3], [CX + a * 1.3, 12.9, CZ + b * 1.3], 0.04);
  // ------------------------------------ the baskets, held from the roof by long white struts
  const white = lit('#cfc6a6', 0.08, 0.5), red = lit('#e0401c', 0.3, 0.4), pane = new THREE.MeshPhysicalMaterial({ color: '#dfeef8', transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false });
  const mesh = canvas(128, 64, (g) => { g.strokeStyle = '#fff'; g.lineWidth = 3.4; for (let i = -4; i < 12; i++) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 32, 64); g.moveTo(i * 16 + 32, 0); g.lineTo(i * 16, 64); g.stroke(); } }); mesh.wrapS = THREE.RepeatWrapping; mesh.repeat.x = 1.5;
  const nets = [];
  for (const s of [-1, 1]) { // s: which end; the basket faces the middle
    const rx = CX + s * 12.75, bx = rx + s * 0.4, add = (g, m, x, y, z, keep) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, CZ + z); o.castShadow = !keep; if (keep) o.userData.keep = true; S.add(o); return o; };
    add(new THREE.TorusGeometry(0.2286, 0.013, 8, 32).rotateX(Math.PI / 2), red, rx, 3.05, 0); add(new THREE.BoxGeometry(0.17, 0.05, 0.12), red, rx + s * 0.31, 3.04, 0);
    const net = add(new THREE.CylinderGeometry(0.2286, 0.13, 0.42, 20, 3, true).translate(0, -0.21, 0), new THREE.MeshStandardMaterial({ map: mesh, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, emissive: '#777777' }), rx, 3.05, 0, true); nets.push(net);
    add(new THREE.BoxGeometry(0.03, 1.07, 1.83), pane, bx, 3.43, 0, true);
    for (const y of [2.9, 3.96]) add(new THREE.BoxGeometry(0.05, 0.05, 1.86), white, bx, y, 0); for (const z of [-0.92, 0.92]) add(new THREE.BoxGeometry(0.05, 1.1, 0.05), white, bx, 3.43, z);
    for (const y of [3.13, 3.58]) add(new THREE.BoxGeometry(0.012, 0.045, 0.61), white, bx - s * 0.022, y, 0); for (const z of [-0.3, 0.3]) add(new THREE.BoxGeometry(0.012, 0.49, 0.045), white, bx - s * 0.022, 3.355, z);
    add(new THREE.BoxGeometry(0.1, 0.12, 1.86), lit(BLUE, 0.35), bx, 2.84, 0);
    // the red light round the glass, and the shot clock on top
    for (const y of [2.93, 3.93]) add(new THREE.BoxGeometry(0.02, 0.022, 1.8), glow('#ff3a58', 1.5), bx - s * 0.03, y, 0); for (const z of [-0.89, 0.89]) add(new THREE.BoxGeometry(0.02, 1, 0.022), glow('#ff3a58', 1.5), bx - s * 0.03, 3.43, z);
    add(new THREE.BoxGeometry(0.2, 0.46, 0.8), lit('#14161a', 0.04), bx + s * 0.1, 4.28, 0); { const o = add(new THREE.PlaneGeometry(0.74, 0.4), print(canvas(148, 80, (g) => { g.fillStyle = '#050505'; g.fillRect(0, 0, 148, 80); g.fillStyle = '#ff9a20'; g.font = '800 34px monospace'; g.textAlign = 'center'; g.fillText('12:25', 74, 34); g.fillStyle = '#ff3020'; g.fillText('30', 74, 70); }), 1.8), bx - s * 0.006, 4.28, 0); o.rotation.y = -s * Math.PI / 2; }
    const back = bx + s * 0.35; add(new THREE.BoxGeometry(0.4, 0.5, 0.5), white, bx + s * 0.22, 3.4, 0);
    for (const z of [-1, 1]) { bar([back, 3.4, CZ + z * 0.25], [rx - s * 5.5, 11.4, CZ + z * 2.6], 0.1, white); bar([back, 3.6, CZ + z * 0.25], [rx + s * 1.5, 11.6, CZ + z * 2.2], 0.09, white); for (let k = 1; k < 5; k++) { const f = k / 5; bar([back + (rx - s * 5.5 - back) * f, 3.4 + 8 * f, CZ + z * (0.25 + 2.35 * f)], [back + (rx + s * 1.5 - back) * (f - 0.1), 3.6 + 8 * (f - 0.1), CZ + z * (0.25 + 1.95 * (f - 0.1))], 0.045, white); } }
    for (let k = 1; k < 5; k++) { const f = k / 5; bar([back + (rx - s * 5.5 - back) * f, 3.4 + 8 * f, CZ - (0.25 + 2.35 * f)], [back + (rx - s * 5.5 - back) * f, 3.4 + 8 * f, CZ + (0.25 + 2.35 * f)], 0.05, white); }
  }
  B._arena = { ...B._arena, canvas: c, board, nets, rim: { x: CX - 12.75, z: CZ } };
}

// ================================================================ K-ville, the plazas and the parking lot (on level ground at `up`)
export function buildKville(B, T, up, tar) {
  const paving = surface('flagstone', { color: '#d08a72', scale: 0.8, snow: 0.35, sparkle: 0.2 }), brick = G.brick(), cap = G.trim();
  const flat = (m, x0, z0, x1, z1, y) => T.poly(m, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]);
  flat(paving, -465.4, 72, -444, 115.6, 0.022); flat(paving, -590, 65, -575, 106, 0.022); flat(paving, -564, 108, -551, 140, 0.022); flat(tar, -434, 125.6, -341, 180.6, 0.045); // over the snowy edges of the drives that lead into it
  // low brick walls with stone caps
  const low = (x0, z0, x1, z1, h = 0.8) => { T.box(brick, x0, 0, z0, x1, h, z1); T.box(cap, x0 - 0.06, h, z0 - 0.06, x1 + 0.06, h + 0.12, z1 + 0.06); B.block(x0, 0, z0, x1, h + 0.12, z1, false, 'stone'); };
  low(-441, 60, -440.5, 113.5); low(-441, 113, -428, 113.5); low(-466, 71, -444.5, 71.5); low(-440.6, 122.5, -440.1, 146); low(-440.6, 150, -440.1, 180);
  // the parking lot, empty over Christmas
  const white = lit('#c8ccd0', 0.05, 0.9); for (const z of [127.6, 136.4, 141.9, 158.4, 163.9, 177.9]) for (let x = -425.4; x < -352; x += 2.75) flat(white, x - 0.05, Math.max(125.9, z - 2.4), x + 0.05, Math.min(180.3, z + 2.4), 0.052);
}
// the tents of K-ville, in rows on the lawn, with snow on them
export function tents(B, up) {
  const cols = ['#1f7a52', '#c2562a', '#8c98a4', '#2456b8', '#b89a62', '#6b3f9a', '#a8262c'], snow = surface('snow', { object: true, scale: 1.2, sparkle: 0.6 });
  let i = 0;
  for (const x of [-462, -456.6, -447]) for (let z = 126; z < 177; z += 4.3) {
    if (rnd() < 0.18) continue; const r = 1.25 + rnd() * 0.35, h = 0.95 + rnd() * 0.2, a = rnd() * 6.28, px = x + rnd() * 0.8, pz = z + rnd() * 0.6;
    const g = new THREE.Group(), add = (geo, m, sx = 1, sy = 1) => { const o = new THREE.Mesh(geo, m); o.scale.set(r * sx, r * h * sy, r * sx); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    const cloth = new THREE.MeshStandardMaterial({ color: cols[i % 7], roughness: 0.6, emissive: cols[i % 7], emissiveIntensity: i % 3 ? 0.03 : 0.5, flatShading: true, side: THREE.DoubleSide }); // somebody has a lamp on in every third
    add(new THREE.SphereGeometry(1, 6, 6, 0, Math.PI * 2, 0, Math.PI / 2), cloth); add(new THREE.SphereGeometry(1.03, 12, 5, 0, Math.PI * 2, 0, Math.PI * 0.2), snow);
    for (let k = 0; k < 3; k++) { const p = add(new THREE.TorusGeometry(1.01, 0.016, 5, 20, Math.PI), lit('#23262a', 0.05)); p.rotation.y = k * Math.PI / 3; }
    g.position.set(px, up, pz); g.rotation.y = a; B.scene.add(g); B.cyl(px, pz, r * 0.92, up, up + r * h * 0.8, false, 'fabric'); i++;
  }
  // and its sign
  const c = canvas(1024, 160, (q) => { q.fillStyle = '#0a2a7c'; q.fillRect(0, 0, 1024, 160); q.strokeStyle = '#fff'; q.lineWidth = 8; q.strokeRect(10, 10, 1004, 140); q.fillStyle = '#fff'; q.font = '800 92px Georgia, serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('KRZYZEWSKIVILLE', 512, 84); });
  for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.56), print(c, 0.35)); m.position.set(-452.3, up + 1.25, 122.4 - s * 0.05); m.rotation.y = s > 0 ? Math.PI : 0; B.scene.add(m); }
  for (const x of [-454, -450.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.6, 0.08), lit('#23262a', 0.05)); p.position.set(x, up + 0.8, 122.4); B.scene.add(p); B.block(x - 0.06, up, 122.3, x + 0.06, up + 1.6, 122.5); }
}
