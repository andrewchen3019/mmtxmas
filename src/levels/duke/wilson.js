// Wilson Recreation Center, south of Card Gymnasium: on its surveyed footprint (athletics.json), modelled after a photograph
// taken from K-ville and the view from above. Duke stone bays between limestone piers under a pale parapet, a low
// buttressed wing, the glass drum with its open steel crown, and the old gymnasium's tower where the two buildings meet.
// Everything is written for level ground at 0 and lifted by the caller.
import * as THREE from 'three';
import { surface } from '../../materials.js';
import { glow } from '../../models.js';
import { hollow, outside, cutWall } from './campus.js';
import { G, frame, pickGlass, mullioned, traceried, crenels, buttress, doorway } from './gothic.js';

let seed = 1999;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
// the volumes [x0, z0, x1, z1, height, kind]
const LOW = [-480.2, 187.3, -470.5, 201.3, 6.1], NORTH = [-525, 187.9, -479.35, 239, 8.3], EAST = [-525.5, 237.2, -472.3, 275.5, 9.5], GYM = [-565.8, 188.9, -523.6, 238.9, 10.6];
const BAYS = [[-540, 179, -523.7, 190, 6.2], [-507.7, 183.8, -500.1, 189, 5.4]], TOWER = [-492.3, 177.25, -480.2, 187.7, 15.2], DRUM = [-473.7, 231.1, 3.8];
const all = [LOW, NORTH, EAST, GYM, ...BAYS, TOWER];
// what can be walked through: the swimming hall in the east, the courts in the west, weights between them, and the tower with the door
const INNER = [[-565.8, 188.9], [-525, 188.9], [-525, 187.9], [-492.3, 187.9], [-492.3, 177.25], [-480.2, 177.25], [-480.2, 187.9], [-479.35, 187.9], [-479.35, 232.4], [-474.6, 232.4], [-474.6, 237.2], [-472.3, 237.2], [-472.3, 275.5], [-525.5, 275.5], [-525.5, 238.9], [-565.8, 238.9]], IN = 7.75;
const WAYS = [{ x: -480.2, z: 182.475, nx: 1, nz: 0, w: 2, h: 2.9, arch: true }, { x: -478.3, z: 232.4, nx: 0, nz: -1, w: 1.4, h: 2.5, arch: false }];
// F.quad down to the ground, but not where the next part of the building is open behind it
const face = (T, F, m, y1) => { if (y1 > IN) F.quad(T, m, 0, F.L, IN, y1); const O = outside(F, INNER); for (const [a, b] of O) cutWall(T, F, m, a, b, -1.5, Math.min(IN, y1)); return O; };
const panel = () => surface('plaster', { color: '#d9d5c8', scale: 3, variation: 0.25, snow: 0.35, emissive: '#3a3830', emissiveIntensity: 0.3 }), steel = () => surface('metal', { color: '#c9ced2', roughness: 0.5, metalness: 0.45 });
const sides = ([x0, z0, x1, z1]) => { const P = [[x0, z1], [x1, z1], [x1, z0], [x0, z0]]; return P.map((p, i) => frame(p, P[(i + 1) % 4])); };
// is this spot, `out` metres off a wall, free up to height y?
const open = (F, u, y, out = 0.6) => { const [x, , z] = F.at(u, 0, out); return !all.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3] && r[4] > y) && Math.hypot(x - DRUM[0], z - DRUM[1]) > DRUM[2]; };

export function buildWilson(B, T, up) {
  const s = G.stone(), t = G.trim(), glass = (f) => () => pickGlass('rect', rnd, f);
  const deck = (r, y) => T.poly(G.lead(), [[r[0], y, r[3]], [r[2], y, r[3]], [r[2], y, r[1]], [r[0], y, r[1]]]);
  for (const r of [LOW, ...BAYS]) B.block(r[0], 0, r[1], r[2], r[4] + 0.8, r[3], true, 'stone');
  for (const r of [NORTH, EAST, GYM, TOWER]) B.block(r[0], IN, r[1], r[2], r[4] + 0.8, r[3], true, 'stone');
  T.wins = [];
  hollow(B, T, { name: 'Wilson Recreation Center', kind: 'gym', pts: INNER, h: IN, doors: WAYS, Y: [0.12, 4.1, IN], wins: T.wins, posts: [[DRUM[0], DRUM[1], DRUM[2] + 0.15]], halls: [[-524, 246, -474, 275, 'pool', 0, 2], [-565, 190, -527, 238, 'court', 0, 2]] });

  // ------------------------------------ the bays: stone between limestone piers, windows in twos, a pale band on top
  for (const r of [NORTH, EAST, GYM, ...BAYS]) {
    const h = r[4], big = h > 9; deck(r, h - 0.45);
    for (const F of sides(r)) {
      for (const [a, b] of face(T, F, s, h - 0.9)) { F.box(T, t, a, b, 0, 0.6, 0, 0.14); F.wedge(T, t, a, b, 0.6, 0.76, 0, 0.14); }
      if (!outside(F, INNER).length) continue;
      F.box(T, panel(), -0.1, F.L + 0.1, h - 1.15, h - 0.08, -0.35, 0.16, true); F.box(T, t, -0.16, F.L + 0.16, h - 0.08, h + 0.08, -0.4, 0.24, true); // the parapet, and its coping
      F.box(T, t, 0, F.L, h - 1.32, h - 1.15, 0, 0.24);
      const n = Math.max(1, Math.round(F.L / 5.7)), w = F.L / n, ww = Math.min(w - 2.1, 3.6), top = h - 2.75, y0 = big ? 1.9 : 1.7;
      for (let k = 0; k <= n; k++) { // piers
        const u = Math.min(F.L - 0.32, Math.max(0.32, k * w)); if (!open(F, u, 3)) continue;
        F.box(T, t, u - 0.3, u + 0.3, 0, h - 2.1, 0, 0.3); F.wedge(T, t, u - 0.3, u + 0.3, h - 2.1, h - 1.5, 0, 0.3); F.box(T, t, u - 0.42, u + 0.42, 0, 0.95, 0, 0.46); F.wedge(T, t, u - 0.42, u + 0.42, 0.95, 1.2, 0.2, 0.46);
      }
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) * w, free = [-w / 2 + 0.4, 0, w / 2 - 0.4].every((d) => open(F, u + d, 1)); if (!free || w < 3.2) continue;
        if (h > 6.5) { const g = (ww - 0.55) / 2; for (const q of [-1, 1]) mullioned(T, F, u + q * (g / 2 + 0.275), y0, g, top - y0, 2, glass(big ? 0.5 : 0.42), { transom: 0.68 }); F.box(T, t, u - ww / 2 - 0.3, u + ww / 2 + 0.3, top + 0.2, top + 0.42, 0, 0.16); }
        else mullioned(T, F, u, 1.7, ww * 0.8, 2.1, 3, glass(0.4));
      }
    }
  }
  // the set-back upper roofs, the long skylight over the pool and the solar panels
  const flat = (m, x0, y0, z0, x1, y1, z1) => T.box(m, x0, y0, z0, x1, y1, z1);
  flat(panel(), -558, 10, 197, -531, 12, 231); flat(panel(), -497.5, 7.7, 226, -485, 9.4, 236.9);
  for (const [x, z] of [[-548, 235], [-519, 204], [-516, 222]]) flat(steel(), x - 1.4, 7.7, z - 1, x + 1.4, z > 230 ? 11.6 : 9.5, z + 1);
  { const sky = surface('metal', { color: '#9fd0e4', roughness: 0.25, metalness: 0.1, emissive: '#ffdca0', emissiveIntensity: 0.35 }), Y = 9.05, A = -519.5, C = -478, z = 257; flat(t, A, Y, z - 1.1, C, Y + 0.4, z + 1.1); for (const q of [-1, 1]) { const p = [[A, Y + 0.4, z + q], [C, Y + 0.4, z + q], [C, Y + 1.35, z], [A, Y + 1.35, z]]; T.poly(sky, q > 0 ? p : p.reverse()); } for (let x = A; x <= C; x += 2.075) flat(steel(), x - 0.04, Y + 0.4, z - 0.06, x + 0.04, Y + 1.42, z + 0.06); }
  { const cell = surface('metal', { color: '#16233f', roughness: 0.3, metalness: 0.5, snow: 0.25 }), tilt = (x0, z0, x1, z1) => T.poly(cell, [[x0, 8.1, z1], [x1, 8.1, z1], [x1, 8.75, z0], [x0, 8.75, z0]]); for (let z = 197; z < 224; z += 2.6) for (let x = -512.4; x < -508; x += 1.15) tilt(x, z, x + 1.05, z + 1.7); for (let x = -500; x < -482; x += 1.15) for (const z of [191, 193.4]) tilt(x, z, x + 1.05, z + 1.7); }

  // ------------------------------------ the low wing: old, dark and windowless, with buttresses and a stepped top
  deck(LOW, 5.9);
  for (const F of sides(LOW)) {
    F.quad(T, s, 0, F.L, -1.5, 5.9); F.box(T, t, 0, F.L, 0, 0.5, 0, 0.12); F.wedge(T, t, 0, F.L, 0.5, 0.66, 0, 0.12); F.box(T, t, 0, F.L, 5.35, 5.5, 0, 0.12);
    const n = Math.max(2, Math.round(F.L / 3.6)), out = open(F, F.L / 2, 5);
    for (let k = 0; k < n; k++) { const a = k * F.L / n, b = a + F.L / n, y = k % 2 ? 6.15 : 6.75; F.box(T, s, a, b, 5.9, y, -0.4, 0.03, true); F.box(T, t, a, b, y, y + 0.14, -0.46, 0.1, true); }
    if (out) for (let k = 0; k <= n; k++) buttress(T, F, Math.min(F.L - 0.45, Math.max(0.45, k * F.L / n)), 4.9, { w: 0.75, d: 0.75 });
  }

  // ------------------------------------ the tower: battlements round a pointed slate roof, a window over the door
  for (const F of sides(TOWER)) {
    const h = TOWER[4], M = F.L / 2, front = F.nx > 0.5;
    for (const [a, b] of face(T, F, s, h)) for (const [p, q] of front ? [[a, M - 1.3], [M + 1.3, b]] : [[a, b]]) F.box(T, t, p, q, 0, 0.6, 0, 0.12);
    F.box(T, t, 0, F.L, h - 0.75, h - 0.55, 0, 0.14); crenels(T, F, 0.02, F.L - 0.02, h, { h: 0.7 });
    if (open(F, M, 12)) for (const q of [-1, 0, 1]) { const u = M + q * 1.15; F.quad(T, G.iron(), u - 0.2, u + 0.2, h - 3.2, h - 1.5, 0.02); for (const e of [-1, 1]) F.box(T, t, u + e * 0.28 - 0.08, u + e * 0.28 + 0.08, h - 3.3, h - 1.4, 0, 0.07); F.box(T, t, u - 0.36, u + 0.36, h - 3.45, h - 3.25, 0, 0.09); F.box(T, t, u - 0.36, u + 0.36, h - 1.45, h - 1.3, 0, 0.09); }
    if (!open(F, M, 3)) continue;
    traceried(T, F, M, 6.3, 2.2, 3.3, 3, glass(0.9), { flat: 0.6, thick: 0.18 });
    if (front) { doorway(T, F, M, { w: 2, h: 2.9 }); F.box(T, t, M - 1.2, M + 1.2, 4.75, 5.75, 0, 0.09); for (const q of [-1, 1]) mullioned(T, F, M + q * 3.4, 1.4, 0.55, 1.8, 1, glass(0.6)); } else mullioned(T, F, M, 1.5, 2.4, 2.2, 3, glass(0.4));
    for (const u of [0.55, F.L - 0.55]) buttress(T, F, u, 10.5, { w: 0.9, d: 0.7 });
  }
  { const [x0, z0, x1, z1, h] = TOWER, e = 0.5, y = h + 0.35, P = [[x0 + e, y, z1 - e], [x1 - e, y, z1 - e], [x1 - e, y, z0 + e], [x0 + e, y, z0 + e]], top = [(x0 + x1) / 2, h + 5.6, (z0 + z1) / 2]; deck(TOWER, h + 0.1); for (let i = 0; i < 4; i++) T.poly(G.slate(), [P[i], P[(i + 1) % 4], top]); flat(G.iron(), top[0] - 0.05, top[1] - 0.1, top[2] - 0.05, top[0] + 0.05, top[1] + 2.4, top[2] + 0.05); flat(G.iron(), top[0] - 0.4, top[1] + 1.5, top[2] - 0.03, top[0] + 0.4, top[1] + 1.56, top[2] + 0.03); }

  drum(B, T, up); T.wins = null;
  B._lights = [...(B._lights || []), [TOWER[2] + 1.6, 3.4, (TOWER[1] + TOWER[3]) / 2]];
}

// The glass drum in the corner, with the hall behind its panes, and the entrance beside it
function drum(B, T, up) {
  const [cx, cz, R] = DRUM, t = G.trim(), n = 20, m = steel(), at = (r, i, y) => { const a = i / n * Math.PI * 2; return [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r]; };
  const ring = (mat, r0, r1, y0, y1) => { for (let i = 0; i < n; i++) { T.poly(mat, [at(r1, i + 1, y0), at(r1, i, y0), at(r1, i, y1), at(r1, i + 1, y1)]); T.poly(mat, [at(r0, i, y1), at(r0, i + 1, y1), at(r1, i + 1, y1), at(r1, i, y1)]); T.poly(mat, [at(r1, i, y0), at(r1, i + 1, y0), at(r0, i + 1, y0), at(r0, i, y0)]); T.poly(mat, [at(r0, i, y0), at(r0, i + 1, y0), at(r0, i + 1, y1), at(r0, i, y1)]); } };
  const add = (geo, mat, p, q) => { const o = new THREE.Mesh(geo, mat); const a = new THREE.Vector3(...p).setY(p[1] + up), b = new THREE.Vector3(...q).setY(q[1] + up); o.position.copy(a).add(b).multiplyScalar(0.5); o.lookAt(b); o.castShadow = true; B.scene.add(o); };
  const bar = (p, q, w) => add(new THREE.BoxGeometry(w, w, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])), m, p, q);
  ring(t, R - 0.5, R + 0.16, -1.2, 0.85); ring(t, R - 0.4, R + 0.24, 0.85, 1);
  // the hall inside: two floors, a lit wall behind, people on the treadmills
  const c = document.createElement('canvas'); c.width = 1024; c.height = 384; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 384); sky.addColorStop(0, '#6a5838'); sky.addColorStop(0.45, '#4b4334'); sky.addColorStop(1, '#2b2a2c'); g.fillStyle = sky; g.fillRect(0, 0, 1024, 384);
  for (const [y, h] of [[0, 190], [204, 180]]) for (let x = 0; x < 1024; x += 128) { g.fillStyle = x % 256 ? '#7c6a48' : '#2c4686'; g.fillRect(x + 6, y + 34, 116, h - 34); g.fillStyle = '#ffe9bd'; g.fillRect(x + 20, y + 14, 88, 7); const k = x + 34 + rnd() * 40; g.fillStyle = '#15171c'; g.fillRect(k - 14, y + h - 10, 50, 6); g.fillRect(k + 28, y + h - 58, 5, 52); g.beginPath(); g.arc(k, y + h - 84, 9, 0, 7); g.fill(); g.fillRect(k - 8, y + h - 76, 16, 36); g.fillRect(k - 8, y + h - 42, 6, 32); g.fillRect(k + 3, y + h - 42, 6, 32); }
  g.fillStyle = '#d8d2c2'; g.fillRect(0, 190, 1024, 14); const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.RepeatWrapping;
  const cyl = (r, y0, y1, mat, sides = n) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, y1 - y0, sides, 1, true), mat); o.position.set(cx, up + (y0 + y1) / 2, cz); B.scene.add(o); return o; };
  cyl(R - 1.1, 1, 6.1, new THREE.MeshBasicMaterial({ map: tex }), 40);
  const pane = cyl(R - 0.02, 1, 6.1, new THREE.MeshPhysicalMaterial({ color: '#8fb6c4', transparent: true, opacity: 0.24, roughness: 0.06, metalness: 0.2, depthWrite: false })); pane.rotation.y = Math.PI / 2;
  T.poly(t, Array.from({ length: n }, (_, i) => at(R - 0.4, n - i, 1.01)));
  for (let i = 0; i < n; i++) { bar(at(R, i, 1), at(R, i, 6.1), i % 2 ? 0.07 : 0.15); for (let y = 1.75; y < 6; y += 0.72) bar(at(R, i, y), at(R, i + 1, y), 0.05); }
  ring(panel(), R - 0.4, R + 0.1, 6.1, 7.9); ring(m, R - 0.4, R + 0.2, 6.05, 6.2); ring(m, R - 0.4, R + 0.2, 7, 7.08); ring(m, R - 0.4, R + 0.2, 7.85, 8);
  T.poly(G.lead(), Array.from({ length: n }, (_, i) => at(R - 0.3, n - i, 7.84)));
  // the crown: posts, three hoops and braces, open to the sky
  for (let i = 0; i < n; i++) { const r = R - 0.1; for (const [y, w] of [[8.8, 0.09], [9.7, 0.09], [10.35, 0.12]]) bar(at(r, i, y), at(r, i + 1, y), w); if (i % 2 === 0) { bar(at(r, i, 7.9), at(r, i, 10.75), 0.14); bar(at(r, i, 8), at(r, i + 1, 9.7), 0.06); bar(at(r, i + 2, 8), at(r, i + 1, 9.7), 0.06); bar(at(r, i, 9.7), at(0.5, i, 9.7), 0.06); } else bar(at(r, i, 9.7), at(r, i, 10.6), 0.08); }
  for (let i = 0; i < n; i += 2) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.1), glow(['#ff3040', '#ffd060', '#40ff80'][i / 2 % 3], 3)), p = at(R - 0.1, i, 10.85); o.position.set(p[0], p[1] + up, p[2]); B.scene.add(o); }
  B.cyl(cx, cz, R + 0.15, 0, 10, true, 'stone');
  // the way in, set back between the drum and the wall
  const E = frame([-474.6, 232.4], [-479.35, 232.4]); cutWall(T, E, panel(), 0, E.L, 0, 6.6); T.box(t, -479.4, 6.6, 232.3, -474.5, 6.8, 237.2); B.block(-479.4, IN - 1.3, 232.4, -472.4, 6.6, 237.3, true, 'stone');
 for (const u of [E.L - 1.8, E.L - 0.3]) E.box(T, m, u - 0.05, u + 0.05, 0, 2.5, 0.02, 0.08); E.box(T, m, E.L - 1.85, E.L - 0.25, 2.5, 2.62, 0, 0.6); E.quad(T, pickGlass('rect', rnd, 1), E.L - 1.7, E.L - 0.4, 2.75, 3.6, 0.02);
}

// ------------------------------------ in front of it: the brick walk across the lawn, planting and the sign (`up` is the ground)
export function wilsonGrounds(B, T) {
  const brick = surface('flagstone', { color: '#d08a72', scale: 0.8, snow: 0.35, sparkle: 0.2 }), walk = surface('flagstone', { color: '#d9d4c6', scale: 0.5, snow: 0.4 });
  const flat = (m, x0, z0, x1, z1, y) => T.poly(m, [[x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]]);
  flat(brick, -480, 178.6, -469, 186.4, 0.03); flat(brick, -465.2, 180.2, -441, 184.8, 0.03); flat(walk, -469, 121.5, -465.2, 285, 0.02);
  for (const z of [180, 184.8]) flat(walk, -465.2, z - 0.2, -441, z + 0.2, 0.036);
}
export function wilsonPlants(B, up) {
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, up + y, z); B.scene.add(o); return o; };
  // slim arborvitae against the wing, round shrubs along the glazed bays
  for (const [x, z] of [[-469, 191], [-469, 192.9], [-469, 197.2], [-477.6, 205.5], [-477.6, 207.3], [-477.6, 209.1], [-477.6, 215.4], [-477.6, 217.2]]) B.bush(x, z, 0.75, up, '#2e5e34', false, { core: 0.35, snow: false }).scale.set(0.95, 3.4 + rnd() * 0.9, 0.95);
  for (const [x, z] of [[-477.8, 221.4], [-477.7, 223.3], [-477.8, 225.2], [-470.8, 241], [-470.7, 243], [-470.8, 250], [-470.7, 252], [-470.8, 262], [-470.7, 264]]) B.bush(x, z, 0.85, up, '#2e5e34', false);
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#10151c'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#8a93a0'; g.lineWidth = 4; g.strokeRect(8, 8, 240, 240); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 40px Georgia, serif'; g.fillText('WILSON', 128, 112); g.font = '700 30px Georgia, serif'; g.fillText('RECREATION', 128, 156); g.fillText('CENTER', 128, 196);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; add(new THREE.BoxGeometry(0.08, 1.5, 1.24), G.iron(), -468.2, 1.05, 188.4); const f = add(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshStandardMaterial({ map: tex, emissive: '#fff', emissiveMap: tex, emissiveIntensity: 0.35 }), -468.155, 1.15, 188.4); f.rotation.y = Math.PI / 2; B.block(-468.3, up, 187.75, -468.1, up + 1.8, 189.05, false, 'metal');
}
