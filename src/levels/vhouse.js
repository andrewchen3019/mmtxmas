// Mew Mew Tower: Vancouver House (BIG, 1480 Howe Street) rebuilt from its permit drawings and photos.
// The facade lives in vancouver/shell.js; this file lays out the three storeys you can walk through:
// the concrete lobby on Howe Street, the amenity floor (lift transfer) and the penthouses.
//
// Plan coordinates: u = 0..30.2 (west -> east), v = 0..41.15 (north tip -> south). World x = TX + u, z = TZ - v.
import * as THREE from 'three';
import { mat, glow } from '../models.js';
import { surface } from '../materials.js';
import { addElevator } from './elevator.js';
import { wreath, presentPile, M } from './common.js';
import { Batch, concrete, copper, travertine, terrazzo, walnut, frameMetal, railMetal, cladding, clearGlass, hash, subtract } from './vancouver/geo.js';
import { Pool } from './water.js';
import { Kit, blackM, stoneTop, linen } from './vancouver/kit.js';
import { buildShell, yOf, inner, outer, TW, TD, BAYS, BAY, BAL, VS, CEIL, FH, LOBBY, TOP } from './vancouver/shell.js';

export { yOf, TW, TD };
export const SKY = 20, PH = 49; // the amenity floor (lift transfer) and the penthouses

// the concrete core: two banks either side of a lift corridor
const CORE = { u0: 8.1, u1: 17.1, v0: 20.5, v1: 33.3, c0: 11.6, c1: 13.8 };
const LH = 1.2 + 0.12 + 0.25, LA = { u: CORE.c1 + LH, v: 31.6 }, LB = { u: CORE.c1 + LH, v: 22.2 };
// the water of the pool on floor 20: its surface `h` above the floor, `deep` metres of it, sunk through the slab
const POOL = { u0: 3.95, u1: 6.85, v0: 14.95, v1: 31.85, h: 0.4, deep: 1.35 };
const E0 = 1.3; // the ground floor is set back under the balconies
const lobbyE = (r) => (r < 3 ? 0 : outer(2, r) - E0);

export function buildTower(B, TX, TZ) {
  const holes = [
    { u0: LA.u - LH, v0: LA.v - LH, u1: LA.u + LH, v1: LA.v + LH, n0: 2, n1: SKY },
    { u0: LB.u - LH, v0: LB.v - LH, u1: LB.u + LH, v1: LB.v + LH, n0: SKY + 1, n1: PH },
    { ...POOL, n0: SKY, n1: SKY },
  ];
  buildShell(B, TX, TZ, { holes, walk: [SKY, PH] });
  const G = new Batch(TX, TZ);
  const con = concrete();
  const X = (u) => TX + u, Z = (v) => TZ - v;

  // glass all round a walkable floor, following the stepped east side
  const perimeter = (K, eOf, H, doors = {}, r0 = 0) => {
    K.glazing(BAL, r0 * BAY, BAL, VS, H, doors.w || []);
    K.glazing(BAL, r0 * BAY + (r0 ? 0 : 0.12), eOf(r0), r0 * BAY + (r0 ? 0 : 0.12), H);
    for (let r = r0; r < BAYS; r++) {
      const v1 = r === BAYS - 1 ? VS : (r + 1) * BAY;
      K.glazing(eOf(r), r * BAY, eOf(r), v1, H, doors.e || []);
      if (r + 1 < BAYS) K.glazing(eOf(r), v1, eOf(r + 1), v1, H);
    }
    K.glazing(BAL, VS, eOf(BAYS - 1), VS, H, doors.s || []);
  };
  // the core on one floor: solid stair bank to the west, lift bank to the east
  const core = (K, H, wallM, lifts) => {
    const { u0, u1, v0, v1, c0, c1 } = CORE;
    K.box(wallM, u0, v0, 0, c0, v1, H, { occ: true });
    let s = v0;
    for (const L of lifts) { if (L.v - LH > s) K.box(wallM, c1, s, 0, u1, L.v - LH, H, { occ: true }); K.box(wallM, L.u + LH, L.v - LH, 0, u1, L.v + LH, H, { occ: true }); s = L.v + LH; }
    if (v1 > s) K.box(wallM, c1, s, 0, u1, v1, H, { occ: true });
    // the third car, always somewhere else
    const st = railMetal();
    for (const d of [-0.76, 0.02]) K.box(st, c1 - 0.02, 26.9 + d, 0, c1 + 0.01, 26.9 + d + 0.74, 2.3, { solid: false });
    K.box(frameMetal(), c1 - 0.03, 26.08, 0, c1 + 0.01, 26.14, 2.36, { solid: false }); K.box(frameMetal(), c1 - 0.03, 27.66, 0, c1 + 0.01, 27.72, 2.36, { solid: false }); K.box(frameMetal(), c1 - 0.03, 26.08, 2.3, c1 + 0.01, 27.72, 2.36, { solid: false });
    // stair door with its lit exit sign
    K.box(blackM(), c0 - 0.01, 25, 0, c0 + 0.02, 26, 2.2, { solid: false }); K.box(glow('#40ff80', 2), c0, 25.25, 2.3, c0 + 0.05, 25.75, 2.44, { solid: false });
  };
  const shaft = concrete('#83837f');
  addElevator(B, {
    x: X(LA.u), z: Z(LA.v), rot: -Math.PI / 2, w: 2.4, d: 2.4, name: 'Low-rise elevator', speed: 12, shaft,
    stops: [{ y: 0, label: 'Lobby' }, { y: yOf(SKY), label: `${SKY} · Sky Lobby` }],
    storeyAt: (y) => (y < LOBBY - 1 ? 'L' : String(Math.round(2 + (y - LOBBY) / FH))),
  });
  addElevator(B, {
    x: X(LB.u), z: Z(LB.v), rot: -Math.PI / 2, w: 2.4, d: 2.4, name: 'Penthouse elevator', speed: 12, shaft,
    stops: [{ y: yOf(SKY), label: `${SKY} · Sky Lobby` }, { y: yOf(PH), label: `${PH} · Penthouses` }],
    storeyAt: (y) => String(Math.round(2 + (y - LOBBY) / FH)),
  });

  lobby(new Kit(B, G, TX, TZ, 0), { perimeter, core, con });
  amenities(new Kit(B, G, TX, TZ, yOf(SKY)), { perimeter, core, con });
  penthouses(new Kit(B, G, TX, TZ, yOf(PH)), { perimeter, core, con });
  G.flush(B);

  const inside = (x, z, y) => {
    const u = x - TX, v = TZ - z, r = Math.floor(v / BAY);
    if (r < 0 || r >= BAYS || u < BAL - 0.1 || v > VS + 0.1) return false;
    const n = y < LOBBY - 0.5 ? 0 : Math.min(TOP, Math.max(2, Math.floor(2 + (y - LOBBY + 0.3) / FH)));
    return u <= (n === 0 ? lobbyE(r) : inner(n, r)) + 0.1;
  };
  // how a place inside sounds: a lift car, the lobby, the pool hall, the lounge round it, or a penthouse
  const room = (x, z, y) => {
    const u = x - TX, v = TZ - z;
    if ([LA, LB].some((l) => Math.abs(u - l.u) < 1.25 && Math.abs(v - l.v) < 1.25)) return 'lift';
    if (y < LOBBY - 0.5) return 'lobby';
    return y > yOf(PH) - 3 ? 'flat' : u < CORE.u0 && v > 13 && v < 35 ? 'pool' : 'lounge';
  };
  return { inside, room, at: (u, v) => [X(u), Z(v)] };
}

// ==================================================================== lobby, Howe Street
function lobby(K, { perimeter, core, con }) {
  const { B } = K, H = LOBBY - 0.3, dark = concrete('#6f6f6d');
  const door = [34.4, 36.8];
  perimeter(K, lobbyE, H, { w: [door] }, 3);
  // the narrow tip is structure and services: raw concrete
  K.box(con, BAL, 0, 0, outer(2, 0) - 0.4, BAY, H, { occ: true }); K.box(con, BAL, BAY, 0, outer(2, 1) - 1, 3 * BAY, H, { occ: true });
  const T = terrazzo();
  for (let r = 3; r < BAYS; r++) K.floor(T, BAL, r * BAY, lobbyE(r), Math.min(VS, (r + 1) * BAY), 'marble', 0.035);
  core(K, H, con, [LA]);
  // ceiling: smooth plaster with light slots washing the concrete
  K.G.box(mat('#d9d6d0', { roughness: 0.9 }), BAL, 3 * BAY, H - 0.02, TW - 2, VS, H, { skip: 'nsewt' });
  const { u0, u1, v0, v1, c0, c1 } = CORE;
  for (const [a, b, c, d] of [[u0 - 0.12, v0, u0 - 0.06, v1], [u1 + 0.06, v0, u1 + 0.12, v1], [u0, v1 + 0.06, c0, v1 + 0.12], [c1, v1 + 0.06, u1, v1 + 0.12]]) K.ledStrip(a, b, c, d, H - 0.06, '#ffcf9a', 7);
  for (const [a, b] of [[4.9, 24], [4.9, 31], [18.6, 28.6], [22, 32], [6, 36.4], [12.7, 36.5], [19, 36.5], [25.5, 36.8], [12.7, 27], [9, 15]]) K.light(a, b, 4.4, '#ffd9ae', 11, 13);
  // big free-standing concrete columns leaning like the walking columns of the tower above
  for (const [u, v, w, d] of [[4.2, 13.4, 0.7, 1.5], [22.3, 28.9, 0.75, 1.9], [17.9, 22.3, 0.75, 1.5], [15.8, 17.6, 0.7, 1.4]]) K.box(con, u - w / 2, v - d / 2, 0, u + w / 2, v + d / 2, H, { occ: true });
  // walnut lining inside the lift corridor
  K.slatWallU(v1, c1 + 0.05, u1 - 0.05, 3.2, 1); K.box(walnut(), c0 + 0.001, v0, 0, c0 + 0.03, 24.9, 2.6, { solid: false }); K.box(walnut(), c0 + 0.001, 26.1, 0, c0 + 0.03, v1, 2.6, { solid: false });
  K.sign('MEW MEW TOWER', v1, 9.85, 3.2, 0.42, 2.5, 1, false, { font: '500 96px "Helvetica Neue", Arial, sans-serif', fg: '#ffffff', back: '#ffcf9a' });
  wreath(B, K.X(12.7), 3.35, K.Z(v1 + 0.04), Math.PI); 
  // concierge desk: a folded slab of black stone in front of a mirrored, faceted wall
  const desk = stoneTop();
  K.box(desk, 17.8, 37.2, 0, 22, 37.8, 1.08, { surf: 'stone' }); K.box(desk, 21.4, 37.8, 0, 22, 38.9, 1.08, { surf: 'stone' }); K.ledStrip(17.85, 37.17, 21.95, 37.2, 0.06, '#ffd9ae', 5);
  K.box(mat('#111', { roughness: 0.3 }), 19.3, 37.45, 1.08, 19.9, 37.5, 1.5, { solid: false });
  const mirror = new THREE.MeshStandardMaterial({ color: '#cfd6da', metalness: 1, roughness: 0.09, side: THREE.DoubleSide, flatShading: true });
  { // facets on the end of the core
    const n = 7, m = 5, pos = [], P = (i, j) => [K.X(CORE.u1 + 0.05 + ((i * 7 + j * 5) % 3) * 0.16), 0.02 + j * 5.6 / m, K.Z(24.9 + i * 8.2 / n)];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1); pos.push(...((i + j) % 2 ? [...a, ...b, ...c, ...a, ...c, ...d] : [...a, ...b, ...d, ...b, ...c, ...d])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const me = new THREE.Mesh(g, mirror); me.receiveShadow = true; B.scene.add(me); K.block(CORE.u1, 24.9, 0, CORE.u1 + 0.4, 33.1, H, true);
  }
  // the X-shaped black mailbox sculpture
  {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#0d0e10'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#2c2f33'; for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { g.strokeRect(i * 32, j * 32, 32, 32); g.fillStyle = '#b9bec4'; g.fillRect(i * 32 + 14, j * 32 + 20, 4, 4); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshStandardMaterial({ map: t, metalness: 0.5, roughness: 0.32 });
    for (const a of [0.42, -0.42]) K.mesh(new THREE.BoxGeometry(3.4, 0.9, 0.5), m, 25.4, 37, 0.85, { ry: a });
    for (const s of [-1, 1]) K.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10), blackM(), 25.4 + s * 0.2, 37, 0.2);
    K.block(23.9, 36.2, 0, 26.9, 37.8, 1.3, false, 'metal');
  }
  // pink light loops hanging in the void, as in the real lobby
  for (const [u, v, h, rx, ry, s] of [[7, 36.2, 4.5, 0.5, 0.4, 1.1], [7.9, 36.6, 4.0, -0.5, 1.2, 0.8], [6.2, 36, 3.7, 1.0, -0.3, 0.7], [20.8, 34.9, 4.6, 0.6, 0.9, 1.0]]) {
    K.mesh(new THREE.TorusGeometry(0.8 * s, 0.035, 10, 56), glow('#ffb49a', 3.4), u, v, h, { rx, ry, s: [1.35, 1, 1], shadow: false });
    K.mesh(new THREE.CylinderGeometry(0.006, 0.006, H - h, 4), blackM(), u, v, (H + h) / 2, { shadow: false });
  }
  K.light(7, 36.3, 3.6, '#ffb49a', 6, 9);
  // lounge under the north glass, with a long bench and planters
  K.rug(3.4, 15.2, 7.4, 19.2, '#6c6a66'); K.modular(3.9, 17.4, ['bbb'], '#7d7a74'); K.coffee(5.4, 16.2, 1.6, 0.7);
  K.modular(18.9, 27.9, ['l', 'l', 'l'], '#9a5b3c'); K.coffee(20.5, 29.4, 0.7, 1.1);
  K.box(walnut(), 2.4, 21.4, 0, 3, 31, 0.44, { surf: 'wood' });
  for (const [u, v] of [[2.7, 32.4], [8.6, 38.6], [25.3, 35.4], [8.7, 12.2], [7.5, 20]]) K.plant(u, v, 0.55);
  presentPile(B, K.X(16.6), K.Z(38.4), 3);
  B.decoTree(K.X(14.2), K.Z(37.9), 3.6, 0);
  B.cyl(K.X(14.2), K.Z(37.9), 0.7, 0, 3, false, 'leaves');
  K.B.lights(new THREE.Vector3(K.X(3), H - 0.3, K.Z(34.2)), new THREE.Vector3(K.X(26), H - 0.3, K.Z(38.8)), 40, 0.7);

  // ------------------------------------------------ the projecting box over the front door, lined in copper
  const fr = cladding('#7f8488'), cop = copper(true), b = { u0: -4.2, u1: BAL, v0: 31, v1: 39.6, h0: 3.15, h1: 6.0 };
  const G = K.G, bx = (m, a, c, h0, d, e, h1, o) => G.box(m, a, c, h0, d, e, h1, o);
  bx(fr, b.u0, b.v0, b.h0, b.u1, b.v1, b.h0 + 0.42, { bottom: copper(true) }); bx(fr, b.u0, b.v0, b.h1 - 0.4, b.u1, b.v1, b.h1, { top: surface('pavers', { color: '#8a8c90', snow: 1, sparkle: 1 }), bottom: cop });
  for (const v of [b.v0, b.v1 - 0.36]) { bx(fr, b.u0, v, b.h0, b.u0 + 0.36, v + 0.36, b.h1); }
  bx(cop, b.u0 + 0.3, b.v0, b.h0 + 0.42, b.u1, b.v0 + 0.08, b.h1 - 0.4); bx(cop, b.u0 + 0.3, b.v1 - 0.08, b.h0 + 0.42, b.u1, b.v1, b.h1 - 0.4);
  bx(cop, b.u1 - 0.3, b.v0, b.h0 + 0.42, b.u1 - 0.2, b.v1, b.h1 - 0.4);
  G.wall(clearGlass(), b.u0 + 0.12, b.v1 - 0.3, b.u0 + 0.12, b.v0 + 0.3, b.h0 + 0.42, b.h1 - 0.4);
  for (let k = 1; k < 4; k++) bx(frameMetal(), b.u0 + 0.08, b.v0 + k * 2.15 - 0.03, b.h0 + 0.42, b.u0 + 0.18, b.v0 + k * 2.15 + 0.03, b.h1 - 0.4);
  B.block(K.X(b.u0), b.h0, K.Z(b.v1), K.X(b.u1), b.h1, K.Z(b.v0), true);
  K.ledStrip(b.u0 + 0.3, b.v0 + 0.3, b.u0 + 0.36, b.v1 - 0.3, b.h0 - 0.03, '#fff0dc', 7); K.ledStrip(b.u0 + 0.3, b.v0 + 0.3, b.u1, b.v0 + 0.36, b.h0 - 0.03, '#fff0dc', 7); K.ledStrip(b.u0 + 0.3, b.v1 - 0.36, b.u1, b.v1 - 0.3, b.h0 - 0.03, '#fff0dc', 7);
  for (const [v, h, r] of [[37.6, 5, 0.26], [37.1, 4.6, 0.2], [32.6, 5.1, 0.24]]) { K.mesh(new THREE.SphereGeometry(r, 20, 14), glow('#fff0da', 2.2), -2, v, h, { shadow: false }); }
  K.mesh(new THREE.TorusGeometry(0.62, 0.05, 10, 32, Math.PI), glow('#fff4e4', 6), -2.2, 34.6, 3.95, { ry: Math.PI / 2, shadow: false });
  K.mesh(new THREE.BoxGeometry(1.5, 0.9, 0.6), blackM(), -1.6, 32.7, 4.05, { ry: Math.PI / 2 });
  K.light(-1.8, 35.3, 4.8, '#ffb070', 14, 12); K.light(-1.5, 35.6, 2.6, '#ffe2bc', 9, 10);
  // steps, a perforated steel screen, the house number
  K.box(concrete('#a6a5a1'), -4.2, 31, 0, BAL, 39.6, 0.02, { solid: false });
  K.box(railMetal(), -4, 39.3, 0, 1.2, 39.42, 2.9, { surf: 'metal' });
  K.sign('1480', BAL - 0.06, 33.3, 0.9, 0.36, 2.35, -1, true, { font: '600 260px "Helvetica Neue", Arial, sans-serif', fg: '#ffffff', back: '#ffd9ae' });
  for (const v of [33.9, 37.3]) wreath(B, K.X(BAL - 0.12), 1.9, K.Z(v), -Math.PI / 2);
  for (const v of [32.4, 38.4]) K.plant(0.7, v, 0.55);
}

// ==================================================================== floor 20: pool, gym, library, bar
function amenities(K, { perimeter, core, con }) {
  const { B } = K, H = CEIL, n = SKY, e = (r) => inner(n, r);
  perimeter(K, e, H, { w: [[23.4, 24.8]] });
  const { u0, u1, v0, v1, c0, c1 } = CORE;
  core(K, H, con, [LB, LA]);
  const oak = surface('planks', { color: '#cdb08a', scale: 1.7, physical: { clearcoat: 0.35, clearcoatRoughness: 0.25 } }), stone = travertine();
  for (let r = 0; r < BAYS; r++) {
    const a = r * BAY, b = Math.min(VS, a + BAY);
    // pool hall in stone, everything else in oak
    for (const [p, q, pool] of [[BAL, u0, a >= 13 && b <= 35], [u0, e(r), false]]) if (q > p) for (const [p1, a1, q1, b1] of subtract([p, a, Math.min(q, e(r)), b], [POOL.u0, POOL.v0, POOL.u1, POOL.v1])) K.floor(pool ? stone : oak, p1, a1, q1, b1, pool ? 'tile' : 'wood');
  }
  K.floor(M.fabric('#4a4c50'), c0, v0, c1, v1, 'carpet', 0.02);
  // a fire door halfway along the corridor: the two lifts are reached from opposite ends
  K.box(blackM(), c0, 26.0, 0, c1, 26.08, H, { occ: true }); K.box(railMetal(), c0 + 0.3, 25.96, 0.95, c1 - 0.3, 26.12, 1.0, { solid: false });
  K.sign('PENTHOUSE ELEVATOR  →  WALK AROUND', 26.08, 12.7, 1.9, 0.24, 1.6, 1, false, { font: '600 46px "Helvetica Neue", Arial, sans-serif', fg: '#ffe9c4', back: null });
  K.sign('20', c0, 31.6, 0.9, 0.6, 1.35, 1, true, { font: '300 520px "Helvetica Neue", Arial, sans-serif' });
  K.sign('20', c0, 22.2, 0.9, 0.6, 1.35, 1, true, { font: '300 520px "Helvetica Neue", Arial, sans-serif' });
  const white = mat('#e2dfd9', { roughness: 0.9 });
  K.G.box(white, BAL, 33.3, K.y + H - 0.02, e(11), VS, K.y + H, { skip: 'nsewt' });
  for (const v of [23, 30.5]) K.light(12.7, v, 2.2, '#ffd9ae', 4, 7);

  // ---------------- west: a lane pool between timber-slatted walls and the balcony glass
  const P = POOL, rim = concrete('#8f8d88'), TOP_ = 0.5, UNDER = P.h - P.deep; // heights over the floor
  for (const [a, b, c, d] of [[P.u0 - 0.35, P.v0 - 0.35, P.u1 + 0.35, P.v0], [P.u0 - 0.35, P.v1, P.u1 + 0.35, P.v1 + 0.35], [P.u0 - 0.35, P.v0, P.u0, P.v1], [P.u1, P.v0, P.u1 + 0.35, P.v1]]) {
    K.box(rim, a, b, 0, c, d, TOP_, { solid: false }); K.block(a, b, UNDER - 0.2, c, d, TOP_, false, 'tile');
  }
  K.block(P.u0, P.v0, UNDER - 0.2, P.u1, P.v1, UNDER, false, 'tile');
  const pool = B.water = new Pool({ x0: K.X(P.u0), x1: K.X(P.u1), z0: K.Z(P.v1), z1: K.Z(P.v0), y: K.y + P.h, depth: P.deep });
  // the basin is tiled: small blue mosaic, a dark lane down the middle, and steps to climb out at one end
  const mosaic = (lane) => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) { const q = hash(a, b, lane ? 9 : 4); g.fillStyle = lane ? `hsl(208, 55%, ${16 + q * 8}%)` : `hsl(${190 + q * 8}, ${34 + q * 16}%, ${66 + q * 12}%)`; g.fillRect(a * 32 + 1, b * 32 + 1, 30, 30); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return pool.submerge(new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }));
  };
  const tiles = mosaic(false), lane = mosaic(true), T = 0.8, inner_ = new Batch(K.TX, K.TZ), y0 = K.y + UNDER, y1 = K.y + TOP_ - 0.005, mid = (P.u0 + P.u1) / 2;
  inner_.wall(tiles, P.u1, P.v0 + 0.002, P.u0, P.v0 + 0.002, y0, y1); inner_.wall(tiles, P.u0, P.v1 - 0.002, P.u1, P.v1 - 0.002, y0, y1);
  inner_.wall(tiles, P.u0 + 0.002, P.v0, P.u0 + 0.002, P.v1, y0, y1); inner_.wall(tiles, P.u1 - 0.002, P.v1, P.u1 - 0.002, P.v0, y0, y1);
  inner_.box(tiles, P.u0, P.v0, y0 - 0.02, P.u1, P.v1, y0, { skip: 'nsewb' }); inner_.box(lane, mid - 0.15, P.v0 + 1.9, y0, mid + 0.15, P.v1 - 0.9, y0 + 0.004, { skip: 'nsewb' });
  for (let k = 0; k < 3; k++) { // each is 35 to 40 cm: low enough for a frog
    const h = UNDER + 0.36 * (k + 1), v = P.v0 + 0.42 * (3 - k);
    inner_.box(tiles, P.u0, P.v0, K.y + UNDER, P.u1, v, K.y + h, { skip: 'ewb' }); K.block(P.u0, P.v0, UNDER, P.u1, v, h, false, 'tile');
  }
  const basin = { scene: pool.group }; inner_.flush(basin);
  pool.group.traverse((o) => { if (o.isMesh && (o.material === tiles || o.material === lane)) { o.material.map.repeat.set(1 / T, 1 / T); o.castShadow = false; } });
  B.scene.add(pool.group); B.animated.push(pool.group);
  for (const v of [18, 23.5, 29]) K.light(5.4, v, 0.9, '#6fdcff', 5, 7);
  K.slatWallV(u0, v0, v1, H, -1, walnut('#d8b088')); K.slats(BAL, 13.2, u0 - 0.06, 33.3, H, 'v', walnut('#d8b088'));
  K.wallU(con, 33.3, BAL, u0, H, [[2, 3.4]], 0.2); K.wallU(con, 13.2, BAL, u0, H, [[2, 3.4]], 0.2);
  // ---------------- south: arrival lounge and bar
  K.downlights(8, 34, 20, 39, H, 5, 2, 7, 11); K.light(24.5, 36.6, 2, '#ffd2a0', 5, 8); K.light(4.6, 36.6, 2, '#ffd2a0', 5, 8);
  K.rug(3, 34.6, 8, 38.6, '#5e5a54'); K.modular(3.4, 37.2, ['bbbb'], '#8b8477'); K.coffee(5.4, 36, 1.6, 0.8);
  K.box(walnut(), 19, 38.6, 0, 26, 38.95, H, { solid: false }); K.block(19, 38.3, 0, 26, 38.95, H, true, 'wood');
  for (const h of [1.15, 1.6, 2.05]) { K.G.box(frameMetal(), 19.3, 38.3, K.y + h, 25.7, 38.6, K.y + h + 0.03); K.ledStrip(19.3, 38.56, 25.7, 38.59, h + 0.03, '#ffb870', 3); for (let k = 0; k < 26; k++) { const uu = 19.5 + k * 0.24, hh = 0.2 + hash(k, h) * 0.12; K.mesh(new THREE.CylinderGeometry(0.03, 0.036, hh, 10), mat(['#3c5a34', '#7a4a1c', '#b9c4c4', '#58241c'][k % 4], { roughness: 0.15, metalness: 0.1 }), uu, 38.42, h + 0.03 + hh / 2, { shadow: false }); } }
  K.island(19.4, 36.1, 25.6, 37, H, { stools: 6, side: -1 });
  B.decoTree(K.X(10.4), K.Z(38), 2.3, K.y); B.cyl(K.X(10.4), K.Z(38), 0.5, K.y, K.y + 2, false, 'leaves'); presentPile(B, K.X(11.6), K.Z(38.3), 2, K.y);
  // ---------------- east: gym on rubber tiles against the stepped glass
  const rub = mat('#2a2b2e', { roughness: 0.95 });
  K.G.box(rub, u1, 23, K.y + 0.012, Math.min(e(7), e(6)), 32, K.y + 0.03, { skip: 'b' });
  for (const v of [24.4, 26.1, 27.8]) { // treadmills facing the view
    K.box(mat('#17181a', { roughness: 0.6 }), 18.6, v, 0.03, 20.5, v + 0.8, 0.2, { surf: 'metal' }); for (const o of [0.02, 0.72]) K.box(frameMetal(), 20.3, v + o, 0.2, 20.38, v + o + 0.06, 1.25, { solid: false });
    K.box(blackM(), 20.2, v, 1.2, 20.45, v + 0.8, 1.3, { solid: false }); K.box(glow('#6fc4ff', 1.4), 20.18, v + 0.2, 1.31, 20.22, v + 0.6, 1.5, { solid: false });
  }
  K.box(blackM(), 17.15, 24, 0.3, 17.5, 28, 0.36, { surf: 'metal' }); K.box(blackM(), 17.15, 24, 0.75, 17.5, 28, 0.81, { surf: 'metal' });
  for (let k = 0; k < 12; k++) for (const h of [0.45, 0.9]) { K.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 6), mat('#101112', { roughness: 0.7 }), 17.24, 24.2 + k * 0.31, h, { rz: Math.PI / 2 }); K.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.13, 6), mat('#101112', { roughness: 0.7 }), 17.44, 24.2 + k * 0.31, h, { rz: Math.PI / 2 }); }
  K.downlights(17.4, 23, 22, 32, H, 2, 3, 6, 9, '#ffeed6');
  // ---------------- north: library and games room round a billiard table, narrowing to the tip
  K.slats(BAL, 0.2, e(0), 13.1, H, 'v'); for (let r = 1; r < 4; r++) K.slats(e(r - 1), r * BAY, e(r), 13.1, H, 'v');
  K.bookcaseU(13.1, 8.2, 13.2, H, -1);
  const felt = linen('#1f5a3c'), tw = walnut();
  K.box(tw, 6.4, 7.2, 0.62, 9.2, 8.7, 0.88, { surf: 'wood' }); K.box(felt, 6.52, 7.32, 0.88, 9.08, 8.58, 0.885, { solid: false }); for (const [a, b] of [[6.5, 7.3], [9.0, 7.3], [6.5, 8.5], [9.0, 8.5]]) K.box(tw, a, b, 0, a + 0.12, b + 0.12, 0.62, { solid: false });
  K.block(6.4, 7.2, 0, 9.2, 8.7, 0.88, false, 'wood');
  for (let k = 0; k < 9; k++) K.mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshPhysicalMaterial({ color: ['#e8c020', '#2040a0', '#c02020', '#e8e4d8', '#602080', '#e07020', '#106030', '#801818', '#111111'][k], roughness: 0.1, clearcoat: 1 }), 6.9 + hash(k, 1) * 1.9, 7.5 + hash(k, 2) * 0.9, 0.915);
  for (const u of [7.1, 7.8, 8.5]) { K.mesh(new THREE.ConeGeometry(0.17, 0.2, 20, 1, true), mat('#141414', { side: THREE.DoubleSide }), u, 7.95, 1.75, { shadow: false }); K.mesh(new THREE.SphereGeometry(0.06, 10, 8), glow('#ffe0a8', 6), u, 7.95, 1.7, { shadow: false }); K.mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.8, 4), blackM(), u, 7.95, 2.2, { shadow: false }); }
  K.light(7.8, 7.95, 1.6, '#ffdca4', 6, 8); K.light(5, 3, 2, '#ffcf98', 4, 7); K.light(11.5, 11.5, 2, '#ffcf98', 4, 8); K.light(14, 17, 2, '#ffcf98', 6, 10);
  K.rug(2.6, 1.6, 6.8, 5.6, '#6a4636'); K.modular(2.9, 2, ['l', 'l', 'l'], '#9a5b3c'); K.coffee(5, 3.5, 0.8, 1.2); K.modular(5.9, 2.4, ['r', 'r'], '#4d5250');
  // golf simulator bay in the widest corner
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const g = cv.getContext('2d'); const s = g.createLinearGradient(0, 0, 0, 150); s.addColorStop(0, '#5aa0dc'); s.addColorStop(1, '#d6e8f0'); g.fillStyle = s; g.fillRect(0, 0, 512, 150); g.fillStyle = '#4a6a7a'; g.beginPath(); g.moveTo(0, 150); for (let i = 0; i <= 16; i++) g.lineTo(i * 32, 120 - hash(i, 3) * 46); g.lineTo(512, 150); g.fill(); g.fillStyle = '#3f8a3a'; g.fillRect(0, 148, 512, 152); g.fillStyle = '#62ac50'; g.beginPath(); g.ellipse(270, 190, 90, 18, 0, 0, 7); g.fill(); g.fillStyle = '#e4d6a4'; g.beginPath(); g.ellipse(150, 200, 40, 9, 0, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(284, 130, 2, 58); g.fillStyle = '#e02020'; g.fillRect(286, 130, 18, 11);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; K.mesh(new THREE.PlaneGeometry(3.8, 2.1), new THREE.MeshBasicMaterial({ map: t }), 15.4, 20.44, 1.3, { shadow: false }); K.box(blackM(), 13.4, 20.46, 0.1, 17.1, 20.5, 2.5, { solid: false }); K.box(linen('#2f6a38'), 14.4, 16.4, 0.012, 16.4, 18.4, 0.04, { solid: false }); K.light(15.4, 19.4, 1.4, '#bfe0c8', 3, 5); }
  for (const [u, v] of [[11.4, 9.5], [2.4, 34], [26.8, 35.2], [19.6, 22], [17.6, 33.2]]) K.plant(u, v, 0.5);
}

// ==================================================================== floor 49: four penthouses
function penthouses(K, { perimeter, core, con }) {
  const { B } = K, H = CEIL, n = PH, E = inner(n, 5);
  perimeter(K, (r) => inner(n, r), H, { w: [[2.6, 4], [13, 14.4]], e: [[12.4, 13.8]], s: [[5, 6.4], [22, 23.4]] });
  const { u0, u1, v0, v1, c0, c1 } = CORE;
  core(K, H, walnut('#9a8f86'), [LB]);
  const trav = travertine(), wal = walnut(), plaster = surface('plaster', { color: '#e9e5dd' }), oak = surface('planks', { color: '#b98d62', scale: 1.7, physical: { clearcoat: 0.4, clearcoatRoughness: 0.25 } });
  const white = mat('#e6e3dd', { roughness: 0.92 });
  // ---------------- the shared hall: dark carpet, black doors, brushed numbers
  K.floor(M.fabric('#3a3b3f'), c0, 10, c1, v1, 'carpet', 0.02);
  K.wallU(wal, 10, BAL, E, H, [[12, 13.4]], 0.2);
  K.wallV(plaster, c0, 10, v0, H, [[14.4, 15.8]], 0.2); K.wallV(plaster, c1, 10, v0, H, [[17, 18.4]], 0.2);
  K.wallU(plaster, v1, BAL, u0, H, [], 0.2); K.wallU(wal, v1, c0, c1, H, [[12, 13.4]], 0.14);
  K.wallU(plaster, 27.5, u1, E, H, [], 0.2);
  for (const v of [11.6, 14.6, 17.6, 21.8, 25.6, 29.4, 32]) { K.ledStrip(c0 + 0.1, v - 0.6, c0 + 0.13, v + 0.6, H - 0.05, '#ffd9ae', 5); K.ledStrip(c1 - 0.13, v - 0.6, c1 - 0.1, v + 0.6, H - 0.05, '#ffd9ae', 5); }
  for (const v of [12.5, 18, 23.5, 29.5]) K.light(12.7, v, 2.1, '#ffd2a2', 4, 7);
  K.sign('49', c0, 22.2, 0.9, 0.6, 1.35, 1, true, { font: '300 520px "Helvetica Neue", Arial, sans-serif' });
  const num = { font: '500 230px "Helvetica Neue", Arial, sans-serif', fg: '#e8eaec', back: '#9fc8e8' };
  K.sign('4901', 10.1, 11.82, 0.36, 0.13, 1.55, 1, false, num); K.sign('4902', c0 + 0.1, 16.1, 0.36, 0.13, 1.55, 1, true, num); K.sign('4903', c1 - 0.1, 16.7, 0.36, 0.13, 1.55, -1, true, num); K.sign('4904', v1 - 0.07, 11.82, 0.3, 0.12, 1.55, -1, false, num);
  wreath(B, K.X(c0 + 0.12), K.y + 1.75, K.Z(12.4), Math.PI / 2); wreath(B, K.X(c1 - 0.12), K.y + 1.75, K.Z(14.6), -Math.PI / 2);

  // ---------------- 4901, the whole north end: walnut battens, grey stone and the cedar court
  K.floor(trav, BAL, 0.1, E, 9.9, 'tile');
  K.slats(BAL, 0.15, E, 9.9, H, 'v');
  K.cedarCourt(14.9, 3.4, 18.5, 7.2, H);
  K.box(con, 14, 9.72, 0, 20.2, 9.9, H, { solid: false }); K.bocci(17.2, 8.2, H, 16, 1.4, 1.5);
  K.modular(3.6, 3.2, ['boob', 'llbo', 'oobb'], '#8a8378', 1.12); K.rug(2.9, 2.5, 9.6, 7.4, '#6b665e'); K.coffee(8.9, 4.9, 0.8, 1.3);
  K.box(wal, 2.2, 9.42, 0.28, 9.8, 9.9, 0.52, { surf: 'wood' }); K.art(9.88, 5.6, 2.7, 1.5, 0.85, -1, false, 0); K.slatWallU(9.9, 9.9, 11.9, H, -1);
  K.box(blackM(), BAL, 6.7, 0, BAL + 0.5, 7.3, H, { occ: true }); K.box(blackM(), BAL, 0.12, 0, BAL + 0.5, 0.7, H, { occ: true }); K.box(blackM(), E - 0.5, 0.12, 0, E, 0.7, H, { occ: true }); K.box(blackM(), 11.8, 0.12, 0, 12.4, 0.7, H, { occ: true }); K.box(wal, 19.6, 0.12, 0, 20.2, 0.72, H, { occ: true });
  K.island(21.4, 5.2, 26.2, 6.6, H, { stools: 5, side: -1 }); K.cabinetsU(9.9, 20.6, E, H, -1); K.dining(23.8, 2.3, 3.4, true, 4); K.bubbleLamp(23.8, 2.3, H, 7);
  K.downlights(2.5, 1.5, 11, 8.5, H, 4, 3, 6, 10); K.downlights(20.5, 6.6, 27.6, 8.6, H, 5, 1, 5, 8);

  // ---------------- 4902, west: living room, then a bedroom suite along the core with the tub at the window
  K.floor(trav, BAL, 10.1, c0 - 0.1, v0, 'tile'); K.floor(oak, BAL, v0, u0, v1 - 0.1, 'wood');
  K.slats(BAL, 10.1, c0 - 0.1, v0, H, 'u'); K.G.box(white, BAL, v0, K.y + H - 0.015, u0, v1, K.y + H, { skip: 'nsewt' });
  K.fire(10.1, 6.4, 1, 2); K.art(10.1, 6.4, 1.9, 1.0, 1.25, 1, false, 1); K.rug(3.6, 11.7, 9.2, 16.2, '#55504a'); K.modular(4.2, 13.6, ['oooo', 'bbbb'], '#6f7478'); K.coffee(6.2, 12.6, 1.6, 0.6);
  K.dining(9.6, 18.3, 2.2, true, 3); K.bubbleLamp(9.6, 18.3, H, 5); K.cabinetsU(20.42, 8.2, 11.5, H, -1); K.downlights(2.4, 10.8, 11, 17, H, 3, 2, 6, 9);
  K.wallU(wal, 24.4, BAL, u0, H, [[2.2, 3.6]]); K.slatWallV(u0, 24.5, v1 - 0.1, H, -1); K.bed(6.7, 27, 'e', '#5d6a70'); K.rug(3.4, 25.4, 7, 28.6, '#8c8375');
  K.tub(3.1, 31.4); K.vanityU(v1 - 0.1, 4.8, 7.6, -1); K.light(5, 31.6, 2.1, '#ffe2c0', 4, 6); K.light(5, 22.4, 2.1, '#ffd2a2', 4, 6); K.bookcaseU(24.32, 4.2, 7.9, H, -1);

  // ---------------- 4903, east: the paler scheme of the show suites, white kitchen and copper splashback
  K.floor(oak, c1 + 0.1, 10.1, E, 27.4, 'wood'); K.G.box(white, c1 + 0.1, 10.1, K.y + H - 0.015, E, 27.5, K.y + H, { skip: 'nsewt' });
  K.cabinetsU(10.1, 14.2, 20.2, H, 1, { white: true, splash: copper(true) }); K.island(15.4, 12.2, 19, 13.2, H, { stools: 3, side: 1, white: true });
  K.rug(21.6, 11.2, 27, 16.4, '#b5ab9b'); K.modular(22, 14.6, ['bbbb'], '#c9c2b4'); K.modular(25.9, 12.4, ['r', 'r'], '#c9c2b4'); K.coffee(23.8, 13, 1.5, 0.8); K.art(10.1, 24.4, 2.4, 1.4, 0.8, 1, false, 2);
  K.dining(18.2, 17.6, 2.4, true, 3); K.bubbleLamp(18.2, 17.6, H, 5); K.downlights(15, 11, 27, 18, H, 5, 2, 7, 11); K.light(25, 12.8, 2.1, '#ffdcb0', 5, 8);
  K.wallU(plaster, v0, u1, E, H, [[18, 19.4]]); K.bed(24.6, 24, 's', '#9a6a4c'); K.rug(22.6, 21.8, 26.8, 24.4, '#a79c8c'); K.tub(18.6, 25.6, 0.3); K.vanityU(27.4, 19.8, 22.4, -1); K.light(20, 24, 2.1, '#ffe8cc', 5, 7);

  // ---------------- 4904, south: long living room behind the loggias, bedroom over the east side
  K.floor(trav, BAL, v1 + 0.08, E, VS, 'tile'); K.floor(oak, u1, 27.6, E, v1, 'wood'); K.slats(BAL, v1 + 0.08, E, VS - 0.05, H, 'v'); K.G.box(white, u1, 27.6, K.y + H - 0.015, E, v1, K.y + H, { skip: 'nsewt' });
  K.cabinetsU(v1 + 0.1, 2, 8.2, H, 1); K.island(3, 35.6, 7, 36.6, H, { stools: 4, side: 1 });
  K.rug(15, 34.4, 21, 38.6, '#4c4a47'); K.modular(15.4, 37.2, ['bbbbb'], '#7a4a34'); K.coffee(18, 36, 1.8, 0.7); K.fire(v1, 15.4, 1, 1.4); K.art(v1, 15.4, 1.6, 1.0, 1.25, 1, false, 4);
  K.dining(25.4, 36.6, 2.6, true, 4); K.bubbleLamp(25.4, 36.6, H, 6); K.downlights(8, 34, 22, 39, H, 6, 2, 7, 11); K.light(5, 37, 2, '#ffd2a2', 4, 7);
  K.wallU(wal, v1, u1, E, H, [[24, 25.4]]); K.bed(20.4, 30.6, 'w', '#3f4a44'); K.rug(18.2, 28.8, 23, 32.4, '#8c8375'); K.bookcaseU(27.6, 24.6, 28.2, H, 1); K.light(26, 30.4, 2.1, '#ffd2a2', 4, 7);

  for (const [u, v] of [[2.8, 8.6], [27.7, 1.4], [2.4, 19.6], [27.6, 19.4], [27.6, 34.2], [9.2, 38.6], [13.6, 38.8]]) K.plant(u, v, 0.45);
  presentPile(B, K.X(11.2), K.Z(7.9), 2, K.y);
  // loungers and a dusting of lights out on the terraces
  K.modular(0.5, 1, ['f'], '#8b8f90', 0.9); K.modular(0.5, 11, ['f'], '#8b8f90', 0.9);
  // the Christmas tree is in the bedroom of 4904, as far from the lift as it gets, and Mew Mew waits beside it
  B.tree(K.X(26.8), K.Z(29.1), 0, K.y, CEIL - 0.58); // the star just clears the ceiling
  B.waiting('mewmew', K.X(25), K.Z(29.3), K.X(24.7), K.Z(33), K.y);
}
