// Inside Pika's Castle: the principal floor and the south-east bedroom floor of Balintore, room by room from the survey.
// px coordinates are those of the principal floor plan (the bedroom floor sheet sits 93 px further right).
import * as THREE from 'three';
import { X, Z, Y, S, EH, PF, F1, V2, headPts, litGlass, nightGlass } from './kit.js';
import { surface } from '../../materials.js';
import { wreath } from '../common.js';
import * as U from './furniture.js';
const { T, put, on } = U;

const CP = 6.35, CF = 10.0, HC = 10.35;      // ceilings: principal floor, bedroom floor, Great Hall
const m = (px) => px * S;

// One wall seen from its room. `ops` are openings: { at (px), w, h (m), y, arch, kind: 'way' | 'door' | 'shut' | 'window', ... }
function wall(K, xa, za, xb, zb, y0, y1, ops = [], { mat = T.cream(), wood = T.dark(), skirt = 0.24, rail = null, cornice = true, pts, hop = false } = {}) {
  const F = K.face(xa, za, xb, zb), gaps = [];
  for (const o of ops) {
    const u = F.u(o.at), y = o.y ?? y0, w = o.w ?? 0.92, h = o.h ?? 2.45, arch = o.arch || 'flat', wd = o.wood || wood;
    if (o.kind === 'window') { U.nightWindow(F, u, y, w, h, { ...o, wood: o.wood }); continue; }
    if (y < y0 + 0.3) gaps.push([u - w / 2 - 0.17, u + w / 2 + 0.17]);
    if (o.kind === 'shut') { U.architrave(F, u, y, w, h, wd); const [x, z] = F.pt(u - w / 2, 0.012); U.leaf(new U.Prop(K, x, y, z, Math.atan2(F.nx, F.nz)), w, h, wd, 0.02); continue; }
    const p = headPts(u, y, w, h, arch); F.holes.push(p.map((q) => V2(q.x, q.y <= y0 + 0.001 ? y0 - 0.02 : q.y)));
    F.reveal(o.kind === 'door' ? wd : mat, p, 0, -(o.d ?? 0.4));
    if (o.kind === 'door') U.architrave(F, u, y, w, h, wd);
    if (o.leaf) U.door(F, u, y, w, h, { side: o.leaf, two: o.two, ...(wd === T.white() ? { mat: wd } : {}) });
  }
  F.wall(mat, pts || [V2(0, y0 - 0.06), V2(F.L, y0 - 0.06), V2(F.L, y1), V2(0, y1)]);
  const run = (yy, h, w, M) => { let a = 0; for (const [p, q] of [...gaps.sort((i, j) => i[0] - j[0]), [F.L, 0]]) { if (p > a + 0.02) { F.box(M, a, p, yy, yy + h, 0, w); F.box(M, a, p, yy + h, yy + h + 0.03, 0, w * 0.55); } a = Math.max(a, q); } };
  if (skirt) run(y0, skirt, 0.035, wood);
  if (rail) { // picture rail, broken where an opening or its curtains cross it
    let a = 0; const cut = ops.filter((o) => { const y = o.y ?? y0; return y < rail && y + (o.h ?? 2.45) + (o.kind === 'way' ? 0 : 0.2) > rail; }).map((o) => { const k = (o.w ?? 0.92) / 2 + (o.kind === 'window' ? (o.curtain === null ? 0.25 : 0.62) : 0), u = F.u(o.at); return [u - k, u + k]; }).sort((p, q) => p[0] - q[0]);
    for (const [p, q] of [...cut, [F.L, F.L]]) { if (p > a + 0.03) F.mould(wood, a, p, rail, 0.07, 0.05); a = q; }
  }
  if (cornice && !pts) { const C = T.ceil(); F.mould(C, 0, F.L, y1 - 0.2, 0.12, 0.1); F.box(C, 0, F.L, y1 - 0.12, y1, 0, 0.2); F.box(C, 0, F.L, y1 - 0.16, y1 - 0.08, 0, 0.13); }
  return F;
}
const flat = (K, mat, P, y, up = true) => { const q = P.map(([x, z]) => [X(x), y, Z(z)]); K.poly(mat, up ? q.reverse() : q); };
const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
function room(K, tag, [x0, z0, x1, z1], y0, y1, { e = [], s = [], w = [], n = [], floor = T.boards(), ceil = T.ceil(), ...o } = {}) {
  K.tag = tag; if (floor) flat(K, floor, rect(x0, z0, x1, z1), y0 + 0.004); if (ceil) flat(K, ceil, rect(x0, z0, x1, z1), y1, false);
  return { e: wall(K, x0, z0, x1, z0, y0, y1, e, o), s: wall(K, x1, z0, x1, z1, y0, y1, s, o), w: wall(K, x1, z1, x0, z1, y0, y1, w, o), n: wall(K, x0, z1, x0, z0, y0, y1, n, o) };
}
// a doorway's threshold floor through the thickness of a wall
const sill = (K, mat, a, b, c, d, y) => flat(K, mat, rect(a, b, c, d), y + 0.002);

// the tall gothic screens of the Great Hall: cream panels, a pierced balustrade, three arched lights above
function gothic(F, px, y, w, h, back) {
  const u = F.u(px), O = T.ochre(), p = headPts(u, y, w, h, 'tudor'), d = 0.26; F.holes.push(p); F.reveal(T.cream(), p, 0, -d);
  const lw = (w - 0.4) / 3, holes = [], yb = y + h * 0.33, yl = y + h * 0.56;
  for (let i = 0; i < 3; i++) { const c = u - w / 2 + 0.1 + (lw + 0.1) * i + lw / 2; holes.push(headPts(c, y + 0.12, lw, yb - y - 0.22)); holes.push(headPts(c, yl + 0.08, lw, y + h - yl - (i === 1 ? 0.2 : 0.4), 'round')); for (let k = 0; k < 4; k++) holes.push(headPts(c - lw / 2 + (k + 0.5) * lw / 4, yb + 0.07, lw / 4 - 0.055, yl - yb - 0.14, 'round')); }
  F.slab(O, p, -d, -d + 0.09, holes, 0.012); F.box(O, u - w / 2, u + w / 2, yb - 0.05, yb + 0.03, -d, -d + 0.15); F.box(O, u - w / 2, u + w / 2, yl - 0.03, yl + 0.05, -d, -d + 0.15);
  F.box(T.cream(), u - w / 2, u + w / 2, y, yb, -d - 0.03, -d + 0.02); if (back) F.glass(back, p, -d - 0.02); F.box(O, u - w / 2 - 0.1, u + w / 2 + 0.1, y - 0.1, y, -0.02, 0.1);
  hood(F, u, y + h, w);
}
// the brown picture rail hops up over every arch
function hood(F, u, top, w, col = T.dark()) { const o = headPts(u, top - w * 0.2 - 0.02, w + 0.44, w * 0.2 + 0.3, 'tudor').slice(2), q = headPts(u, top - w * 0.2 - 0.02, w + 0.28, w * 0.2 + 0.22, 'tudor').slice(2).reverse(); F.slab(col, [...o, ...q], 0, 0.05); return [u - w / 2 - 0.22, u + w / 2 + 0.22]; }
// inward-facing curved wall of the stair tower; angle a: 0 = west, 90 = south (degrees)
function arc(K, mat, cx, cz, r, a0, a1, y0, y1) {
  const n = Math.max(1, Math.round((a1 - a0) / 7)), P = [], N = [], v = (a, y) => { const q = a * Math.PI / 180; P.push(cx + Math.sin(q) * r, y, cz + Math.cos(q) * r); N.push(-Math.sin(q), 0, -Math.cos(q)); };
  for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n; v(a, y0); v(b, y1); v(b, y0); v(a, y0); v(a, y1); v(b, y1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); K.add(g, mat);
}
function railing(K, pts, h = 0.95, mat = T.iron(), hit = true) { // iron balusters under an oak handrail through 3D points [x, y, z] (metres)
  for (let i = 0; i < pts.length - 1; i++) { const a = new THREE.Vector3(...pts[i]), b = new THREE.Vector3(...pts[i + 1]), L = a.distanceTo(b), n = Math.max(1, Math.round(Math.hypot(b.x - a.x, b.z - a.z) / 0.15));
    const g = new THREE.BoxGeometry(0.065, 0.05, L + 0.03); K.add(g, T.mahog(), new THREE.Matrix4().lookAt(a, b, new THREE.Vector3(0, 1, 0)).setPosition(a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, h, 0))));
    for (let k = 0; k <= n; k++) { const p = a.clone().lerp(b, k / n); K.box(mat, p.x - 0.009, p.y, p.z - 0.009, p.x + 0.009, p.y + h, p.z + 0.009); if (k % 2) K.at(new THREE.TorusGeometry(0.045, 0.007, 5, 12), mat, p.x, p.y + h * 0.55, p.z, 0, Math.atan2(b.x - a.x, b.z - a.z) + Math.PI / 2); }
    if (hit) K.obb((a.x + b.x) / 2, (a.z + b.z) / 2, 0.08, Math.hypot(b.x - a.x, b.z - a.z), Math.atan2(b.x - a.x, b.z - a.z), Math.min(a.y, b.y) - 0.3, Math.max(a.y, b.y) + h, false, 'wood'); }
}

export function buildInterior(K) {
  K.cast = false; K.fires = [];
  const B = K.B, oak = T.boards(), flags = T.flags(), cream = T.cream(), dark = T.dark(), stair = surface('sandstone', { color: '#efe8dc', scale: 1.0, variation: 0.05 });
  const step = (x0, z0, x1, z1, y, h = 0.5) => { K.box(stair, Math.min(X(x0), X(x1)), y - h, Z(z0), Math.max(X(x0), X(x1)), y, Z(z1)); K.solid(x0, z0, x1, z1, y - h, y, false, 'stone'); };

  // ================================================================ entrance hall (RP1)
  {
    const H = room(K, 'hall', [782, 761.4, 884, 861], EH, 4.2, { floor: flags,
      w: [{ at: 834, w: 1.5, h: Y(831) - EH, arch: 'round', kind: 'way', d: 0.05 }], s: [{ at: 809, w: m(56), h: 3.55, arch: 'seg', kind: 'way', d: 0.75 }], e: [{ at: 831.5, w: m(37), h: 3.4, arch: 'round', kind: 'way', d: 0.5 }] });
    U.hearth(H.n, 810, EH, { w: 1.7, h: 1.4, mat: stair }); U.painting(on(H.n, 810, 2.95, 0.01), 1.1, 0.8, 2, 'entrance-hall-1-landscape'); U.stag(on(H.n, 781, 3.0)); U.stag(on(H.n, 845, 3.0), 0.9);
    U.rug(put(K, 833, 812, EH, Math.PI / 2), 2.6, 1.7, 3, '#7a1d20', '#20304a'); U.ringLight(K, 833, 811, 3.1, 4.2, 0.36, 9);
    U.settle(on(H.e, 798, EH), 1.0); U.sideTable(put(K, 874, 850, EH), 0.24); U.candelabrum(put(K, 874, 850, EH), 0, 0.69, 0, false); U.shield(on(H.e, 868, 2.4)); U.shield(on(H.w, 868, 2.6)); U.shield(on(H.w, 800, 2.6));
    U.swag(on(H.s, 809, EH), -1.3, 1.3, 3.75, 0.1, 0.35);
    sill(K, flags, 815, 861, 852, 880, EH);
  }
  // ================================================================ the stair up to the principal floor (RP2)
  {
    K.tag = 'hall'; const n = 10, r = (PF - EH) / n, t = 106 / n; for (let i = 0; i < n - 1; i++) step(884 + i * t, 781, 884 + (i + 1) * t + 1, 837, EH + r * (i + 1));
    flat(K, flags, rect(884 + (n - 1) * t, 781, 1034, 837), PF + 0.004); K.box(stair, X(884 + 9 * t), PF - 0.6, Z(781), X(884 + 9 * t) + 0.05, PF, Z(837));
    K.box(surface('fabric', { color: '#8c1f22', scale: 0.4 }), X(980), PF + 0.005, Z(797), X(1026), PF + 0.014, Z(821)); for (let i = 0; i < n - 1; i++) { const a = X(884 + i * t), y = EH + r * (i + 1); K.box(T.cloth('#8c1f22', 0.4), a, y, Z(797), a + m(t), y + 0.01, Z(821)); K.box(T.cloth('#8c1f22', 0.4), a - 0.008, y - r, Z(797), a, y, Z(821)); K.box(T.brass(), a - 0.025, y - r + 0.01, Z(796), a - 0.008, y - r + 0.03, Z(822)); }
    const top = (px) => 4.45 + (px - 884) / 150 * 1.45, L = m(150), P = (a, b) => [V2(0, EH - 0.1), V2(L, EH - 0.1), V2(L, b), V2(0, a)];
    wall(K, 884, 781, 1034, 781, EH, 6, [{ at: 1015, y: PF, w: m(33), h: 2.55, kind: 'door', d: 0.446, wood: dark }], { pts: P(top(884), top(1034)), skirt: 0 });
    const W = wall(K, 1034, 837, 884, 837, EH, 6, [[929, 866], [971, 855], [1010, 840]].map(([at, y]) => ({ at, y: Y(y), w: 0.4, h: 1.5, arch: 'round', kind: 'window', d: 0.2, cols: 1, curtain: null })), { pts: P(top(1034), top(884)), skirt: 0 });
    wall(K, 1034, 781, 1034, 837, PF, 5.9, []); K.face(884, 837, 884, 781).rect(cream, 0, 4.2, m(56), 4.5);
    K.poly(T.ceil(), [[X(884), top(884), Z(781)], [X(1034), top(1034), Z(781)], [X(1034), top(1034), Z(837)], [X(884), top(884), Z(837)]]);
    U.painting(new U.Prop(K, X(930), 3.6, Z(781) + 0.01), 0.8, 1.0, 1, 'front-stair-1-portrait'); U.painting(new U.Prop(K, X(965), 4.0, Z(781) + 0.01), 0.75, 0.95, 5, 'front-stair-2-portrait'); U.clock(on(K.face(1034, 781, 1034, 837), 815, PF)); U.sconce(new U.Prop(K, X(990), 4.3, Z(781) + 0.01));
    const y0 = EH, y1 = PF; railing(K, [[X(884), y0, Z(834)], [X(980), y1, Z(834)]], 0.9);
  }
  // ================================================================ second stair and the cloakroom passage (RP14)
  {
    K.tag = 'passage'; const n = 10, r = (PF - EH) / n, t = 7.5, C = 5.1;
    sill(K, flags, 813, 735, 850, 762, EH); for (let i = 0; i < n - 1; i++) step(813, 735 - (i + 1) * t - 0.5, 850, 735 - i * t, EH + r * (i + 1));
    flat(K, flags, rect(773, 590, 813, 705), PF + 0.004); flat(K, flags, rect(813, 576, 850, 667.5), PF + 0.004); flat(K, T.ceil(), rect(773, 590, 850, 761), C, false); K.box(stair, X(811.5), EH, Z(667), X(813), PF, Z(705)); K.box(stair, X(813), EH, Z(666.5), X(850), PF, Z(667.5));
    wall(K, 773, 706, 773, 590, PF, C, [611, 650, 688].map((at, i) => ({ at, y: Y(850), w: i === 1 ? 1 : 0.55, h: 1.5, kind: 'window', d: 0.25, cols: i === 1 ? 2 : 1, curtain: null })));
    wall(K, 773, 590, 814, 590, PF, C); wall(K, 813, 705, 773, 705, PF, C); wall(K, 813, 760, 813, 705, EH, C, [], { skirt: 0 }); wall(K, 850, 590, 850, 760, EH, C, [{ at: 611, y: PF, w: m(28), h: 2.5, kind: 'door', d: 0.4 }], { skirt: 0 }); wall(K, 850, 760, 813, 760, EH, C, [{ at: 831.5, w: m(37), h: 3.4, arch: 'round', kind: 'way', d: 0.02 }], { skirt: 0, cornice: false });
    railing(K, [[X(812), PF, Z(705)], [X(812), PF, Z(668)]]);
    K.solid(810, 705, 813, 760, 0, 6); U.radiator(on(K.face(773, 706, 773, 590), 650, PF), 1.2); U.settle(on(K.face(773, 590, 814, 590), 793, PF), 1.3); U.stag(on(K.face(773, 590, 814, 590), 793, 4.0), 0.8); U.sconce(on(K.face(850, 574, 850, 760), 672, 4.0)); U.painting(on(K.face(850, 574, 850, 760), 640, 3.9, 0.01), 0.7, 0.6, 4, 'cloakroom-passage-1-landscape');
  }
  // ================================================================ back stair (RP13)
  {
    K.tag = 'stair'; const n = 12, r = (F1 - PF) / 24, t = 70 / n;
    flat(K, flags, rect(812, 510, 850, 576), PF + 0.004); flat(K, T.ceil(), rect(812, 510, 850, 590), CP, false);
    for (let i = 0; i < n; i++) { step(812 - i * t, 545, 812 - (i + 1) * t, 575, PF + r * (i + 1), 0.45); if (i < n - 1) step(742 + i * t, 510, 742 + (i + 1) * t, 542, PF + r * (n + i + 1), 0.45); }
    step(722, 510, 742, 575, PF + r * n, 0.3); step(812 - t, 510, 812, 542, F1, 0.45);
    wall(K, 722, 575, 722, 510, PF - 0.1, CF, [{ at: 543, y: Y(792), w: 1.18, h: 3, kind: 'window', curtain: null, d: 0.4 }], { skirt: 0 }); wall(K, 722, 510, 812, 510, PF - 0.1, CF, [], { skirt: 0 }); wall(K, 812, 575, 722, 575, PF - 0.1, CF, [], { skirt: 0 });
    K.box(cream, X(742), PF - 0.1, Z(542), X(812), CF, Z(545)); K.solid(742, 542, 812, 545, PF, CF); K.box(dark, X(742) - 0.03, PF + r * n, Z(541), X(742) + 0.02, CF, Z(546)); flat(K, T.ceil(), rect(722, 510, 858, 590), CF, false);
    wall(K, 812, 510, 850, 510, PF, CP); wall(K, 850, 510, 850, 590, PF, CP, [{ at: 525, w: m(24), h: 2.5, kind: 'door', d: 0.4 }]); K.face(850, 590, 812, 590).rect(cream, 0, 5.1, m(38), CP); K.face(812, 590, 812, 575).rect(cream, 0, PF, m(15), CP);
    wall(K, 812, 542, 812, 510, PF, F1 - 0.3, [{ at: 526, w: 0.8, h: 2.1, kind: 'shut' }], { cornice: false }); K.solid(806, 510, 812, 545, PF - 0.2, F1 - 0.45); // cupboard under the stair
    // bedroom-floor landing
    K.tag = 'upper'; flat(K, oak, rect(812, 510, 858, 590), F1 + 0.004); wall(K, 812, 510, 858, 510, F1, CF); wall(K, 858, 590, 812, 590, F1, CF); wall(K, 858, 510, 858, 590, F1, CF, [{ at: 526, w: m(26), h: 2.5, kind: 'way', d: 0.02 }]);
    railing(K, [[X(812.5), F1, Z(545)], [X(812.5), F1, Z(590)]]); K.face(812, 545, 812, 575).rect(cream, 0, CP, m(30), F1); K.face(812, 590, 812, 575).rect(cream, 0, F1, m(15), CF); // the landing's edge, and the end of the wall beside it
    U.clock(on(K.face(858, 590, 812, 590), 834, F1)); U.sconce(on(K.face(812, 510, 858, 510), 834, 8.7));
    U.sconce(new U.Prop(K, X(770), 6.4, Z(575) - 0.01, Math.PI));
  }
  // ================================================================ the Great Hall (RP3)
  {
    const D = { kind: 'door', wood: dark }, [x0, z0, x1, z1] = [869, 558, 1129, 761], rail = PF + 3.12;
    K.tag = 'saloon'; flat(K, oak, rect(x0, z0, x1, z1), PF + 0.004);
    // coffered plaster ceiling on a deep cove
    const C = T.ceil(), cy = HC; flat(K, C, rect(x0, z0, x1, z1), cy, false);
    for (let i = 1; i < 6; i++) { const x = X(x0 + i * 260 / 6); K.box(C, x - 0.11, cy - 0.16, Z(z0), x + 0.11, cy, Z(z1)); K.box(C, x - 0.16, cy - 0.06, Z(z0), x + 0.16, cy, Z(z1)); } for (let i = 1; i < 5; i++) { const z = Z(z0 + i * 203 / 5); K.box(C, X(x0), cy - 0.159, z - 0.11, X(x1), cy, z + 0.11); K.box(C, X(x0), cy - 0.059, z - 0.16, X(x1), cy, z + 0.16); }
    const mk = (a, b, c, d, ops, uppers) => {
      const F = K.face(a, b, c, d); for (const q of uppers) { if (q.g) gothic(F, q.at, 5.62, 2.1, 3.45, q.back); else { const u = F.u(q.at); U.nightWindow(F, u, q.y, q.w, q.h, { arch: 'tudor', d: 0.5, cols: q.n, rows: 2, mullions: q.n - 1, curtain: null, wood: T.oak() }); if (q.w > 1) hood(F, u, q.y + q.h, q.w + 0.26); } }
      const real = K.face; let W; K.face = () => F; try { W = wall(K, a, b, c, d, PF, HC, ops, { rail, wood: dark, skirt: 0.32, cornice: false }); } finally { K.face = real; }
      const sp = [...uppers.map((q) => { const w = q.g ? 2.1 : q.w + (q.w > 1 ? 0.26 : -0.1), u = F.u(q.at); return [u - w / 2 - 0.22, u + w / 2 + 0.22]; }), [F.L, F.L]].sort((p, q) => p[0] - q[0]); let s = 0; const ry = 5.62 + 3.45 - 2.1 * 0.2; for (const [p, q] of sp) { if (p > s + 0.05) F.mould(dark, s, p, ry, 0.08, 0.05); s = q; }
      F.mould(C, 0, F.L, cy - 0.28, 0.2, 0.16); F.box(C, 0, F.L, cy - 0.19, cy, 0, 0.26); return W;
    };
    const dr = (at, w, o = {}) => ({ at, w: m(w), h: 2.6, d: 0.44, ...D, ...o });
    const E = mk(x0, z0, x1, z0, [dr(937, 33, { leaf: -1 }), dr(1098, 33, { leaf: 1 })], [{ g: 1, at: 936 }, { g: 1, at: 1097 }]);
    const So = mk(x1, z0, x1, z1, [dr(598, 38, { two: true, leaf: 1, d: 0.42 }), { ...D, at: 713, w: 1.1, h: 2.5, kind: 'shut' }], [{ g: 1, at: 602 }, { g: 1, at: 718 }]);
    const W = mk(x1, z1, x0, z1, [{ at: 1097.5, w: m(43), h: 2.95, arch: 'tudor', kind: 'way', d: 0.3 }, dr(1015, 33, { leaf: 1 })], [{ g: 1, at: 1093, back: litGlass(6) }, { at: 950, y: Y(774), w: 2.05, h: 3.85, n: 3 }]);
    const N = mk(x0, z1, x0, z0, [dr(611, 28, { h: 2.5, leaf: 1 }), { ...D, at: 700, w: 1.1, h: 2.5, kind: 'shut' }], [{ at: 611, y: Y(783), w: 0.72, h: 3.6, n: 1 }, { at: 660, y: Y(783), w: 2.1, h: 3.6, n: 3 }, { at: 709, y: Y(783), w: 0.72, h: 3.6, n: 1 }]);
    for (const [a, b, c, d] of [[869, 558, 905, 583], [869, 741, 901, 760.5]]) { K.box(cream, X(a), PF, Z(b), X(c), HC, Z(d)); K.box(dark, X(a), PF, Z(b), X(c) + 0.035, PF + 0.32, Z(d) + (b === 558 ? 0.035 : 0)); K.box(dark, X(a), rail - 0.03, Z(b) - (b === 741 ? 0.05 : 0), X(c) + 0.05, rail + 0.03, Z(d) + (b === 558 ? 0.05 : 0)); K.solid(a, b, c, d, PF, HC); }
    // chimney-breast, grey marble hearth and overmantel mirror
    U.hearth(E, 1017, PF, { w: 2.0, h: 1.5 }); U.mirror(on(E, 1017, 4.35, 0.02), 1.25, 1.35); U.candelabrum(on(E, 1002, PF + 1.5, 0.22), 0, 0, 0, false); U.candelabrum(on(E, 1032, PF + 1.5, 0.22), 0, 0, 0);
    U.stag(on(E, 1017, 7.0), 1.35); for (const p of [986, 1048]) U.stag(on(E, p, 6.5)); U.painting(on(E, 977, 4.0, 0.01), 0.75, 1.0, 1, 'great-hall-1-portrait'); U.painting(on(E, 1058, 4.0, 0.01), 0.75, 1.0, 3, 'great-hall-2-portrait');
    U.painting(on(So, 660, 7.6, 0.01), 1.35, 1.7, 2, 'great-hall-3-landscape'); for (const p of [645, 660, 675]) U.stag(on(So, p, 5.75), 0.75); U.sideboard(on(So, 657, PF), 2.6); { const p = on(So, 657, PF); U.candelabrum(p, -0.95, 1.01, 0.28); U.candelabrum(p, 0.95, 1.01, 0.28, false); ship(p, 0, 1.01, 0.28); } U.painting(on(So, 657, 4.45, 0.01), 0.95, 0.68, 4, 'great-hall-4-landscape'); U.painting(on(So, 634, 4.4, 0.01), 0.45, 0.6, 5, 'great-hall-5-portrait'); U.painting(on(So, 680, 4.4, 0.01), 0.45, 0.6, 3, 'great-hall-6-portrait');
    U.clock(on(So, 740, PF)); U.painting(on(So, 742, 4.7, 0.01), 0.5, 0.4, 6, 'great-hall-7-landscape');
    U.tapestry(on(W, 950, 3.85, 0.0), 2.9, 2.2); U.settle(on(W, 950, PF), 1.8); for (const p of [985, 1021, 1050]) U.stag(on(W, p, 7.2), 0.95); U.painting(on(W, 1020, 8.55, 0.01), 1.2, 0.65, 8, 'great-hall-8-landscape'); U.painting(on(W, 1052, 4.0, 0.01), 0.7, 0.85, 7, 'great-hall-9-portrait'); U.radiator(on(W, 1052, PF), 1.3);
    U.tapestry(on(N, 655, 3.8, 0.0), 2.4, 2.1); U.sideboard(on(N, 655, PF), 1.7); U.lamp(on(N, 645, PF), 0, 1.01, 0.28);
    U.rug(put(K, 1075, 660, PF, Math.PI / 2), 4.8, 3.3, 5, '#7d1f22', '#1d2848'); U.rug(put(K, 935, 655, PF, Math.PI / 2), 3.6, 2.4, 7, '#8a4a2c', '#2a2430');
    for (const [x, z] of [[1062, 690], [1092, 640]]) { U.clothTable(put(K, x, z, PF, Math.PI / 2), 1.5, 0.95); U.candelabrum(put(K, x, z, PF, Math.PI / 2), 0, 0.77, 0, x < 1070); for (const s of [-1, 1]) for (const d of [-9, 9]) U.chair(put(K, x + s * 20, z + d, PF, -s * Math.PI / 2)); }
    U.tub(put(K, 990, 592, PF, 0.75)); U.tub(put(K, 1046, 594, PF, -0.75)); U.tub(put(K, 900, 705, PF, Math.PI / 2), '#a8762a'); U.sideTable(put(K, 975, 588, PF)); U.sofa(put(K, 1017, 634, PF, Math.PI), 1.7); U.lamp(put(K, 975, 588, PF), 0, 0.69, 0);
    U.lantern(K, 999, 660, 7.6, HC - 0.16); U.swag(on(So, 657, 0), -1.1, 1.1, 5.35, 0.08, 0.35); U.swag(on(N, 655, 0), -1.4, 1.4, 5.35, 0.08, 0.35); U.swag(on(W, 1097.5, 0), -1.1, 1.1, 5.15, 0.08, 0.3);
    U.sconce(on(W, 1070, 4.1), false); U.sconce(on(W, 1126, 4.1)); const fl = (a, b, c, d) => sill(K, oak, a, b, c, d, PF);
    fl(920, 538, 955, 558); fl(1081, 538, 1115, 558); fl(1129, 584, 1148, 612); fl(998, 761, 1033, 781); fl(850, 597, 869, 625); fl(1076, 761, 1120, 800);
    U.put(K, 1100, 575, PF);
  }
  // ================================================================ principal corridor (RP9)
  {
    const C = room(K, 'corridor', [858, 512, 1053, 538], PF, CP, { rail: PF + 2.95, e: [{ at: 906, w: m(26), kind: 'door', d: 0.25 }, { at: 977, w: m(26), kind: 'door', d: 0.25 }], w: [{ at: 937, w: m(33), h: 2.6, kind: 'door', d: 0.44 }], s: [{ at: 525, w: 0.96, h: 2.55, kind: 'way', d: 0.02 }], n: [{ at: 525, w: m(24), h: 2.5, kind: 'door', d: 0.1, leaf: 1 }] });
    sill(K, flags, 849, 512, 859, 538, PF); sill(K, oak, 890, 500, 923, 513, PF); sill(K, oak, 960, 497, 995, 513, PF);
    K.box(T.cloth('#7c1c22', 0.4), X(862), PF + 0.005, Z(517.5), X(1050), PF + 0.014, Z(532.5)); U.painting(on(C.w, 890, 4.0, 0.01), 0.8, 0.6, 2, 'corridor-1-landscape'); U.painting(on(C.w, 985, 4.0, 0.01), 1.0, 0.7, 6, 'corridor-2-landscape'); U.painting(on(C.w, 1020, 4.0, 0.01), 0.55, 0.75, 7, 'corridor-3-portrait'); U.painting(on(C.e, 1022, 4.0, 0.01), 0.6, 0.8, 1, 'corridor-4-portrait'); U.painting(on(C.e, 942, 4.0, 0.01), 0.6, 0.45, 8, 'corridor-5-landscape');
    U.sconce(on(C.w, 1002, 4.0)); U.sconce(on(C.w, 872, 4.0));
  }
  // ================================================================ library (RP10)
  {
    const R = room(K, 'library', [798, 384, 941, 501], PF, CP, { mat: T.green(), rail: PF + 2.95, e: [{ at: 873, y: Y(853), w: 1.3, h: 3.05, kind: 'window', curtain: '#3c4a2a', floor: PF + 0.03 }], w: [{ at: 906, w: m(26), kind: 'door', d: 0.25, leaf: 1 }], n: [{ at: 394, w: 0.72, h: 2.3, kind: 'shut' }] });
    U.hearth(R.n, 443, PF, { w: 1.7, mat: T.marble() }); U.painting(on(R.n, 443, 4.4, 0.01), 1.1, 0.8, 4, 'library-1-landscape'); U.stag(on(R.n, 443, 5.4), 0.8);
    U.bookcase(on(R.s, 415, PF), 2.2); U.bookcase(on(R.s, 470, PF), 2.0); U.bookcase(on(R.w, 847, PF), 2.4); U.bookcase(on(R.e, 918, PF), 1.5);
    U.rug(put(K, 868, 443, PF), 3.6, 2.6, 9, '#234236', '#7a1f22'); U.desk(put(K, 890, 420, PF, -0.35)); U.chair(put(K, 896, 403, PF, -0.35), '#24452f', true); U.tub(put(K, 836, 462, PF, -Math.PI * 0.72), '#7a2a24'); U.tub(put(K, 838, 424, PF, -Math.PI * 0.32), '#7a2a24'); U.sideTable(put(K, 825, 480, PF)); U.lamp(put(K, 825, 480, PF), 0, 0.69, 0);
    U.ringLight(K, 870, 443, 5.0, CP, 0.4, 9);
  }
  // ================================================================ serving room (RP8)
  {
    const R = room(K, 'pantry', [949, 383, 1034, 498], PF, CP, { rail: PF + 2.95, e: [{ at: 991, y: Y(853), w: 1.3, h: 3.05, kind: 'window', curtain: '#6b5a34', floor: PF + 0.03 }], w: [{ at: 977, w: m(26), kind: 'door', d: 0.25, leaf: 1 }], s: [{ at: 399, w: m(22), kind: 'door', d: 0.4 }] });
    sill(K, oak, 1034, 385, 1053, 413, PF); U.hearth(R.s, 456, PF, { w: 1.5, h: 1.35, mat: stair, garland: false }); U.sideboard(on(R.n, 440, PF), 2.4); { const p = on(R.n, 440, PF); for (let i = 0; i < 7; i++) p.turn(T.silver(), [[0.14, 1.05], [0.09, 1.025], [0.0, 1.02]], -1 + i * 0.33, 0.28, 18); } U.painting(on(R.n, 440, 4.1, 0.01), 0.9, 0.7, 6, 'serving-room-1-landscape');
    U.clothTable(put(K, 985, 442, PF), 1.3, 0.85, '#e6decb', false); { const p = put(K, 985, 442, PF); p.turn(surface('planks', { color: '#3a1d10', scale: 0.3 }), [[0, 0.8], [0.17, 0.8], [0.19, 0.88], [0.14, 0.98], [0, 1.02]], -0.3, 0, 20); p.turn(T.enamel(), [[0.24, 0.79], [0.25, 0.8], [0, 0.8]], -0.3, 0, 24); p.turn(T.candle(), [[0.0, 1.03], [0.1, 1.0], [0.12, 0.96]], -0.3, 0, 14); U.candelabrum(p, 0.35, 0.78, 0); }
  }
  // ================================================================ dining room (RP6) and its oriel
  {
    const R = room(K, 'dining', [1053, 383, 1305, 538], PF, CP, { mat: T.red(), wood: dark, rail: PF + 2.95,
      e: [{ at: 1178, w: m(108), h: 3.75, arch: 'seg', kind: 'way', d: 0.02 }], s: [{ at: 466, y: Y(857), w: 1.36, h: 2.75, kind: 'window', curtain: '#6b4a1c', floor: PF + 0.03 }, { at: 395, w: 0.72, h: 2.3, kind: 'shut' }], w: [{ at: 1098, w: m(33), h: 2.6, kind: 'door', d: 0.44 }, { at: 1286, w: m(27), h: 2.5, kind: 'door', d: 0.4 }], n: [{ at: 525, w: 0.96, h: 2.55, kind: 'way', d: 0.05 }, { at: 399, w: m(22), kind: 'door', d: 0.4, leaf: 1 }] });
    const O = [[1232, 383], [1232, 362], [1204, 331], [1152, 331], [1124, 362], [1124, 383]], Cc = CP - 0.35; flat(K, oak, [...O].reverse(), PF + 0.004); flat(K, T.ceil(), [...O].reverse(), Cc, false);
    for (let i = 0; i < 5; i++) { const a = O[5 - i], b = O[4 - i], L = Math.hypot(a[0] - b[0], a[1] - b[1]) * S, F = K.face(...a, ...b); const y = Y(853), h = 2.88; if (i === 2) for (const k of [0.27, 0.73]) U.nightWindow(F, L * k, y, 0.72, h, { d: 0.1, curtain: null, wood: T.oak() }); else if (i === 1 || i === 3) U.nightWindow(F, L / 2, y, 0.8, h, { d: 0.1, curtain: null, wood: T.oak() }); F.rect(T.red(), 0, PF, L, Cc); F.box(dark, 0, L, PF, PF + 0.24, 0, 0.035); F.mould(T.ceil(), 0, L, Cc - 0.12, 0.16, 0.12); }
    U.hearth(R.w, 1180, PF, { w: 1.9, h: 1.5, mat: T.marble() }); U.mirror(on(R.w, 1180, 4.35, 0.02), 1.5, 1.1); U.candelabrum(on(R.w, 1195, PF + 1.5, 0.2), 0, 0, 0);
    U.rug(put(K, 1178, 458, PF), 6.2, 3.4, 11, '#7a1a1f', '#1c2745'); U.clothTable(put(K, 1178, 456, PF), 4.2, 1.35, '#e9e2d2'); { const p = put(K, 1178, 456, PF); U.swag(p, -1.9, 1.9, 0.8, 0, 0); for (const x of [-1.1, 0, 1.1]) U.candelabrum(p, x, 0.78, 0, x === 0); }
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) U.chair(put(K, 1178 + (i - 2) * 19, 456 + s * 23, PF, s > 0 ? Math.PI : 0)); for (const s of [-1, 1]) U.chair(put(K, 1178 + s * 60, 456, PF, -s * Math.PI / 2), '#7c1f22', true);
    U.sideboard(on(R.n, 456, PF), 2.4); { const p = on(R.n, 456, PF); U.lamp(p, -0.9, 1.01, 0.28); p.turn(T.silver(), [[0, 1.02], [0.1, 1.02], [0.05, 1.1], [0.16, 1.2], [0.19, 1.34]], 0.3, 0.28, 20); } U.painting(on(R.n, 456, 4.3, 0.01), 1.7, 1.1, 8, 'dining-room-1-landscape'); U.painting(on(R.w, 1140, 4.2, 0.01), 0.8, 1.05, 3, 'dining-room-2-portrait'); U.painting(on(R.w, 1225, 4.2, 0.01), 0.8, 1.05, 1, 'dining-room-3-portrait'); U.painting(on(R.e, 1085, 4.2, 0.01), 1.0, 0.8, 2, 'dining-room-4-landscape'); U.painting(on(R.e, 1268, 4.2, 0.01), 0.8, 1.0, 5, 'dining-room-5-portrait'); U.painting(on(R.s, 515, 4.2, 0.01), 0.7, 0.9, 7, 'dining-room-6-portrait');
    U.radiator(on(R.e, 1085, PF), 1.4); U.ringLight(K, 1178, 456, 4.75, CP, 0.6, 14); ribs(K, 1068, 400, 1290, 520, CP);
  }
  // ================================================================ drawing room (RP5) with the south bay
  {
    const bl = T.cream(), w = T.white();
    const R = room(K, 'drawing', [1148, 556, 1308, 810], PF, CP, { mat: bl, wood: w, rail: PF + 3.3,
      e: [{ at: 1286, w: m(27), h: 2.5, kind: 'door', d: 0.4, leaf: 1 }], n: [{ at: 598, w: m(38), h: 2.6, kind: 'door', d: 0.4 }], s: [{ at: 601, w: m(71), h: 3.95, kind: 'way', d: 0.02 }, { at: 730, y: Y(857), w: 1.36, h: 2.75, kind: 'window', curtain: '#355a6b', floor: PF + 0.03 }], w: [{ at: 1229, y: Y(857), w: 1.3, h: 3.05, kind: 'window', curtain: '#355a6b', floor: PF + 0.03 }] });
    bay(K, PF, CP, bl, w, '#355a6b', Y(857), 2.82, 0.95);
    ribs(K, 1160, 645, 1296, 800, CP); ribs(K, 1160, 566, 1296, 640, CP); U.hearth(R.n, 734, PF, { w: 1.9, h: 1.45, mat: T.wmarble() }); U.mirror(on(R.n, 734, 4.4, 0.02), 1.4, 1.5); U.hearth(R.e, 1216, PF, { w: 1.7, h: 1.4, mat: T.wmarble(), fire: false }); U.painting(on(R.e, 1216, 4.3, 0.01), 1.3, 0.95, 4, 'drawing-room-1-landscape');
    U.rug(put(K, 1222, 725, PF, Math.PI / 2), 4.4, 3.0, 13, '#2c4a66', '#6d1f28'); U.sofa(put(K, 1246, 742, PF, -Math.PI / 2), 2.0, '#355a6b'); U.tub(put(K, 1190, 768, PF, Math.PI * 0.8)); U.tub(put(K, 1192, 693, PF, 0.3)); U.sideTable(put(K, 1215, 733, PF), 0.42); U.candelabrum(put(K, 1215, 733, PF), 0, 0.69, 0); U.piano(on(R.s, 690, PF)); U.chair(put(K, 1284, 690, PF, Math.PI / 2), '#355a6b');
    U.rug(put(K, 1232, 602, PF, 0), 4.2, 2.4, 15, '#7f2a2c', '#22304a'); U.radiator(on(R.s, 775, PF), 1.0); U.sideTable(put(K, 1296, 652, PF)); U.lamp(put(K, 1296, 652, PF), 0, 0.69, 0); U.lantern(K, 1228, 722, 5.0, CP); U.shield(on(R.s, 660, 5.0)); U.shield(on(R.s, 545 + 14, 5.0)); U.painting(on(R.n, 665, 4.2, 0.01), 0.9, 1.15, 5, 'drawing-room-2-portrait'); U.painting(on(R.w, 1175, 4.2, 0.01), 0.8, 1.0, 1, 'drawing-room-3-portrait'); U.painting(on(R.s, 780, 4.4, 0.01), 0.7, 0.9, 6, 'drawing-room-4-landscape');
    sill(K, oak, 1272, 537, 1300, 557, PF);
  }
  // ================================================================ the round stair (RP4)
  {
    K.tag = 'round'; const cx = X(1098), cz = Z(830), r = m(40), N = 22, a0 = 208, da = 252 / N, rise = (F1 - PF) / N, P = Math.PI / 180;
    arc(K, cream, cx, cz, r, 212, 508, PF - 0.1, 5.05); arc(K, cream, cx, cz, r, 0, 360, 5.05, F1); arc(K, cream, cx, cz, r, 162, 477, F1, 9.0); arc(K, cream, cx, cz, r, 0, 360, 9.0, HC);
    K.at(new THREE.CylinderGeometry(r, r, 0.01, 32), oak, cx, PF, cz); K.at(new THREE.CylinderGeometry(r, r, 0.01, 32), T.ceil(), cx, HC, cz); K.cyl(cx, cz, 0.22, PF, F1 + 1.05); K.lathe(stair, [[0.2, PF], [0.2, F1 + 1.0], [0.25, F1 + 1.05], [0.25, F1 + 1.12], [0.0, F1 + 1.25]], cx, cz, 20);
    const wedge = (b0, b1, y, h, ri = 0.1) => { const s = new THREE.Shape(); const n = 6, q = (a, rr) => [Math.sin(a * P) * rr, -Math.cos(a * P) * rr]; s.moveTo(...q(b0, ri)); for (let i = 0; i <= n; i++) s.lineTo(...q(b0 + (b1 - b0) * i / n, r)); s.lineTo(...q(b1, ri)); const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); K.at(g, stair, cx, y - h, cz); };
    for (let i = 0; i < N; i++) { const b = a0 + i * da, y = PF + rise * (i + 1), am = (b + da / 2) * P; wedge(b - 0.6, b + da, y, i ? 0.3 : rise); K.obb(cx + Math.sin(am) * r * 0.52, cz + Math.cos(am) * r * 0.52, 0.34, r * 0.92, am, y - 0.35, y, false, 'stone'); }
    wedge(460, 526, F1, 0.3); for (const a of [472, 490, 508, 520]) K.obb(cx + Math.sin(a * P) * r * 0.55, cz + Math.cos(a * P) * r * 0.55, 0.62, r * 0.9, a * P, F1 - 0.3, F1, false, 'stone');
    const e = 526 * P; railing(K, [[cx + Math.sin(e) * 0.2, F1, cz + Math.cos(e) * 0.2], [cx + Math.sin(e) * (r - 0.02), F1, cz + Math.cos(e) * (r - 0.02)]]);
    // rope handrail on the wall
    { const c = new THREE.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => { const t = i / 39, a = (214 + t * 250) * P; return new THREE.Vector3(cx + Math.sin(a) * (r - 0.06), PF + 1.05 + t * (F1 - PF), cz + Math.cos(a) * (r - 0.06)); })); K.add(new THREE.TubeGeometry(c, 160, 0.02, 8), T.cloth('#8c1f22', 0.1)); }
    for (let i = 0; i < 24; i++) { const a = 7.5 + i * 15, q = a * P, R = r + 0.24, seg = (y0, y1) => K.obb(cx + Math.sin(q) * R, cz + Math.cos(q) * R, 0.56, 0.44, q, y0, y1, true); if (a < 150 || a > 210) seg(PF - 0.5, CP); if (a < 110 || a > 165) seg(CP, 11); } // the gap at the top is the way out to the gallery: the segment at 112.5° would jut into it
    // windows to the front, lit by the moon
    for (const [y, h] of [[Y(832), 1.7], [Y(734), 1.85]]) { const F = K.faceM(cx + 0.7, cz + r - 0.09, cx - 0.7, cz + r - 0.09); F.glass(nightGlass(), headPts(0.7, y, 0.95, h, 'seg'), 0.02); F.sash(0.7, y, 0.95, h, 'seg', 0.06, { mat: T.oak() }); for (const s of [-1, 1]) F.box(T.oak(), 0.7 + s * 0.52 - 0.06, 0.7 + s * 0.52 + 0.06, y - 0.05, y + h + 0.05, -0.1, 0.05); F.box(T.oak(), 0.12, 1.28, y - 0.1, y, -0.1, 0.1); F.box(T.oak(), 0.12, 1.28, y + h, y + h + 0.1, -0.1, 0.05); }
    // passage from the Great Hall, and the way out to the bedroom floor
    const A = K.face(1076, 797, 1076, 761), C = K.face(1119, 761, 1119, 797); A.rect(cream, 0, PF, A.L, 5.05); C.rect(cream, 0, PF, C.L, 5.05); K.poly(T.ceil(), [[X(1076), 5.04, Z(761)], [X(1119), 5.04, Z(761)], [X(1119), 5.04, Z(800)], [X(1076), 5.04, Z(800)]]);
    flat(K, oak, [[1108, 792], [1148, 792], [1148, 812], [1130, 812]], F1 + 0.003); K.face(1107, 792, 1148, 792).rect(cream, 0, F1, m(41), 9); K.face(1148, 812, 1132, 812).rect(cream, 0, F1, m(16), 9); K.poly(T.ceil(), [[X(1107), 8.99, Z(792)], [X(1148), 8.99, Z(792)], [X(1148), 8.99, Z(812)], [X(1130), 8.99, Z(812)]]);
    U.sconce(new U.Prop(K, cx - r + 0.03, 4.6, cz, Math.PI / 2)); U.sconce(new U.Prop(K, cx + (r - 0.03) * Math.sin(0.9), 8.6, cz + (r - 0.03) * Math.cos(0.9), 0.9 + Math.PI));
  }

  // ================================================================ bedroom floor: the gallery corridors
  const up = { rail: F1 + 2.72 };
  {
    const light = { w: 2.0, h: 2.34, y: 6.74, arch: 'tudor', kind: 'way', d: 0.5 }, dr = { w: 0.9, h: 2.2, wood: dark };
    const A = room(K, 'upper', [858, 512, 1192, 540], F1, CF, { ...up, e: [{ ...dr, at: 905, kind: 'shut' }, { ...dr, at: 965, kind: 'shut' }, { ...dr, at: 1085, kind: 'shut' }, { ...dr, at: 1168, kind: 'shut' }], w: [{ ...light, at: 936 }, { ...light, at: 1097 }, { at: 1167, w: m(39.5), h: CF - F1 - 0.45, kind: 'way', d: 0.01 }], s: [{ ...dr, at: 527, kind: 'door', d: 0.02 }], n: [{ at: 526, w: m(26), h: 2.5, kind: 'way', d: 0.02 }] });
    const C = room(K, 'upper', [1147, 540, 1187, 811], F1, CF, { ...up, e: [{ at: 1167, w: m(39.5), h: CF - F1 - 0.45, kind: 'way', d: 0.01 }], n: [{ ...light, at: 602 }, { ...light, at: 718 }, { at: 802, w: m(19), h: 2.28, kind: 'way', d: 0.02 }], s: [{ ...dr, at: 624, kind: 'door', d: 0.12 }, { ...dr, at: 782, kind: 'door', d: 0.12 }] });
    for (const [F, p] of [[A.w, 936], [A.w, 1097], [C.n, 602], [C.n, 718]]) { const u = F.u(p); F.box(T.ochre(), u - 1.05, u + 1.05, F1, F1 + 0.08, -0.5, 0.05); const [a, b] = F.pt(u - 1.05, -0.02), [c, d] = F.pt(u + 1.05, -0.45); K.solidM(a, b, c, d, F1 - 0.3, F1 + 1.05, false, 'wood'); }
    const run = T.cloth('#7c1c22', 0.4); K.box(run, X(862), F1 + 0.005, Z(518), X(1188), F1 + 0.014, Z(534)); K.box(run, X(1159), F1 + 0.005, Z(534), X(1175), F1 + 0.014, Z(806));
    U.painting(on(A.w, 1016, 8.4, 0.01), 1.5, 0.95, 2, 'gallery-1-landscape'); U.settle(on(A.w, 1016, F1), 1.5); U.painting(on(A.e, 935, 8.4, 0.01), 0.6, 0.8, 3, 'gallery-2-portrait'); U.painting(on(A.e, 1025, 8.4, 0.01), 1.2, 0.85, 8, 'gallery-3-landscape'); U.painting(on(A.e, 1127, 8.4, 0.01), 0.7, 0.9, 1, 'gallery-4-portrait'); U.sconce(on(A.w, 985, 8.5)); U.sconce(on(A.w, 1140, 8.5)); U.stag(on(C.n, 660, 8.7), 1); U.sideTable(put(K, 1154, 660, F1), 0.26); U.lamp(put(K, 1154, 660, F1), 0, 0.69, 0); U.painting(on(C.s, 700, 8.4, 0.01), 1.1, 0.8, 4, 'gallery-5-landscape'); U.painting(on(C.s, 575, 8.4, 0.01), 0.7, 0.9, 7, 'gallery-6-portrait'); U.sconce(on(C.s, 745, 8.5)); U.clock(on(C.w, 1167, F1));
  }
  // ================================================================ red bedroom (RF14)
  {
    const wn = { y: Y(735), w: 1.1, h: 1.86, kind: 'window', curtain: '#8a6a34', wood: T.white() }, W = T.white();
    const R = room(K, 'bedroom', [1192, 652, 1308, 811], F1, CF, { mat: T.red(), wood: W, ...up, w: [{ ...wn, at: 1229 }], s: [{ ...wn, at: 730 }], n: [{ at: 782, w: 0.9, h: 2.2, kind: 'door', d: 0.1, leaf: 1 }] });
    U.bed(put(K, 1255, 726, F1, 0)); U.rug(put(K, 1246, 742, F1, Math.PI / 2), 4.0, 2.8, 17, '#7d2a28', '#2a2430'); U.hearth(R.e, 1255, F1, { w: 1.4, h: 1.25, mat: T.wmarble() }); U.painting(on(R.e, 1255, 8.75, 0.01), 0.9, 0.65, 6, 'red-bedroom-1-landscape'); U.wardrobe(on(R.n, 715, F1)); U.sideTable(put(K, 1230, 695, F1), 0.24); U.lamp(put(K, 1230, 695, F1), 0, 0.69, 0); U.tub(put(K, 1210, 672, F1, 0.6)); U.sideboard(on(R.w, 1280, F1), 1.0); U.mirror(on(R.w, 1280, 8.4, 0.02), 0.6, 0.8); U.radiator(on(R.s, 690, F1), 1.0); ribs(K, 1205, 665, 1296, 798, CF);
  }
  // ================================================================ green dressing and bath room in the bay (RF12)
  {
    const W = T.white(), R = room(K, 'bathroom', [1192, 559, 1308, 641], F1, CF, { mat: T.green(), wood: W, ...up, n: [{ at: 624, w: 0.9, h: 2.2, kind: 'door', d: 0.1, leaf: -1 }], s: [{ at: 601, w: m(71), h: 2.8, kind: 'way', d: 0.02 }] });
    bay(K, F1, CF, T.green(), W, '#d8ccb0', Y(735), 1.9, 0.85); U.bath(put(K, 1282, 600, F1, 0)); U.basin(on(R.w, 1252, F1)); U.mirror(on(R.w, 1252, 8.3, 0.02), 0.55, 0.75); U.hearth(R.e, 1244, F1, { w: 1.35, h: 1.2, mat: T.marble() }); U.rug(put(K, 1236, 603, F1), 2.0, 1.4, 19, '#2e4f40', '#7a1f22'); U.sconce(on(R.w, 1222, 8.4)); U.tub(put(K, 1208, 575, F1, 0.6), '#d6c9a6'); U.radiator(on(R.w, 1290, F1), 0.8); U.painting(on(R.e, 1244, 8.7, 0.01), 0.8, 0.6, 2, 'green-bathroom-1-landscape');
  }
  // ================================================================ blue bedroom (RF10)
  {
    const wn = { y: Y(735), w: 1.1, h: 1.86, kind: 'window', curtain: '#7a1f22', wood: T.white() }, W = T.white();
    const R = room(K, 'blueroom', [1192, 386, 1308, 540], F1, CF, { mat: T.blue(), wood: W, ...up, e: [{ ...wn, at: 1231 }], s: [{ ...wn, at: 466 }], n: [{ at: 527, w: 0.9, h: 2.2, kind: 'door', d: 0.02, leaf: 1 }] });
    U.bed(put(K, 1219, 450, F1, Math.PI / 2), '#2f4a63'); U.rug(put(K, 1255, 455, F1, Math.PI / 2), 3.6, 2.6, 21, '#23385a', '#8b2b2a'); U.hearth(R.w, 1255, F1, { w: 1.4, h: 1.25, mat: T.marble() }); U.painting(on(R.w, 1255, 8.75, 0.01), 0.9, 0.65, 8, 'blue-bedroom-1-landscape'); U.wardrobe(on(R.n, 500, F1)); U.desk(put(K, 1290, 425, F1, -Math.PI / 2)); U.chair(put(K, 1270, 425, F1, Math.PI / 2), '#2f4a63'); U.sideTable(put(K, 1202, 422, F1), 0.24); U.lamp(put(K, 1202, 422, F1), 0, 0.69, 0); U.painting(on(R.n, 450, 8.5, 0.01), 1.0, 0.7, 4, 'blue-bedroom-2-landscape'); ribs(K, 1205, 398, 1296, 528, CF);
  }
  // Christmas touches
  for (const [x, y, z, a] of [[X(1017), 6.05, Z(558) + 0.08, 0], [X(1097.5), 8.0 - 2.6, Z(761) - 0.05, Math.PI], [X(1180), 5.35, Z(538) - 0.06, Math.PI], [X(1148) + 0.06, 5.55, Z(734), Math.PI / 2]]) wreath(B, K.ox + x, K.oy + y, K.oz + z, a);
  U.presents(K, 1115, 700, PF, 5); U.presents(K, 1160, 795, PF, 4); U.presents(K, 1075, 400, PF, 4); U.presents(K, 842, 398, PF, 3); U.presents(K, 1300, 800, F1, 3);
  K.cast = true;
  collide(K);
}

function ship(p, x, y, z) { // model of a three-master on the sideboard
  const W = T.dark(), C = T.cloth('#e8dfc8'); p.box(W, 0.5, 0.04, 0.12, x, y + 0.02, z); p.ball(W, 0.1, x, y + 0.13, z, 2.6, 0.7, 0.7); for (const [d, h] of [[-0.14, 0.4], [0.02, 0.5], [0.16, 0.36]]) { p.cyl(W, 0.006, 0.004, h, x + d, y + 0.14 + h / 2, z, 6); for (const k of [0.35, 0.62, 0.85]) p.box(C, 0.006, h * 0.2, 0.2 * (1.25 - k), x + d + 0.01, y + 0.14 + h * k, z); }
}
// Jacobean strapwork ribs on the ceiling: interlaced quatrefoils and squares
function ribs(K, x0, z0, x1, z1, y) {
  const C = T.ceil(), W = m(x1 - x0), D = m(z1 - z0), nx = Math.max(1, Math.round(W / 1.9)), nz = Math.max(1, Math.round(D / 1.9)), a = W / nx, b = D / nz;
  const strip = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, y - 0.012, z)), true, 'catmullrom', 0.5), g = new THREE.TubeGeometry(c, P.length * 6, 0.035, 5, true); K.add(g, C); };
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const cx = X(x0) + (i + 0.5) * a, cz = Z(z0) + (j + 0.5) * b, P = []; for (let k = 0; k < 32; k++) { const t = k / 32 * 6.2832, r = 0.38 + 0.12 * Math.cos(4 * t); P.push([cx + Math.cos(t) * a * r, cz + Math.sin(t) * b * r]); } strip(P); for (let k = 0; k < 4; k++) { const t = k * Math.PI / 2, g = new THREE.BoxGeometry(0.06, 0.04, 0.34 * Math.hypot(a, b) / 1.414); K.at(g, C, cx + Math.cos(t + 0.785) * a * 0.17, y - 0.015, cz + Math.sin(t + 0.785) * b * 0.17, 0, t % Math.PI ? 0.785 : -0.785); } K.at(new THREE.SphereGeometry(0.07, 10, 6), C, cx, y - 0.01, cz); }
}
// the canted south bay, open to its room
function bay(K, y0, y1, mat, wood, curtain, wy, wh, ww) {
  const P = [[1307, 565], [1322, 565], [1345, 586], [1345, 616], [1322, 637], [1307, 637]], c = y1 - 0.3; flat(K, T.boards(), P, y0 + 0.004); flat(K, T.ceil(), P, c, false);
  for (let i = 0; i < 5; i++) { const F = K.face(...P[i], ...P[i + 1]); if (i > 0 && i < 4) U.nightWindow(F, F.L / 2, wy, i === 2 ? 0.95 : 0.88, wh, { d: 0.28, curtain: null, wood }); F.rect(mat, 0, y0, F.L, c); F.box(wood, 0, F.L, y0, y0 + 0.24, 0, 0.035); F.mould(T.ceil(), 0, F.L, c - 0.1, 0.14, 0.11); }
}

// ---------------------------------------------------------------- what Fergs walks on and bumps into
function collide(K) {
  // outer walls
  const b = (...a) => K.barrier(...a);
  b(780, 363, 1326, 383, -3, 13, [[1126, 1232, 6.1]]); b(1308, 363, 1330, 829, -3, 13, [[565, 637, 6.1]]); b(1138, 811, 1326, 829, -3, 13); b(778, 383, 798, 512, -3, 13);
  K.solid(1308, 565, 1330, 637, 9.7, 13); K.solid(1308, 560, 1363, 637, 6.0, F1, true, 'wood');
  K.solid(1345, 574, 1363, 620, -3, 13); for (const [xa, za, xb, zb] of [[1322, 553, 1354, 580], [1322, 649, 1354, 622]]) { const L = Math.hypot(X(xb) - X(xa), Z(zb) - Z(za)); K.obb((X(xa) + X(xb)) / 2, (Z(za) + Z(zb)) / 2, L + 0.4, 0.62, -Math.atan2(Z(zb) - Z(za), X(xb) - X(xa)), -3, 13); }
  K.solid(1150, 322, 1206, 331, B0, 7); for (const [xa, za, xb, zb] of [[1236, 357, 1207, 325], [1120, 357, 1149, 325]]) { const L = Math.hypot(X(xb) - X(xa), Z(zb) - Z(za)); K.obb((X(xa) + X(xb)) / 2, (Z(za) + Z(zb)) / 2, L + 0.2, 0.2, -Math.atan2(Z(zb) - Z(za), X(xb) - X(xa)), B0, 7); }
  K.solid(1126, 331, 1232, 383, 6.0, 7);
  // back-stair block
  b(704, 455, 722, 590, -1, 13); K.solid(704, 455, 812, 510, -1, 13); K.solid(704, 575, 814, 590, -1, 13); K.solid(812, 500, 858, 512, PF, 13); K.solid(814, 575, 858, 592, 5.1, 6.7); K.solid(812, 588, 858, 600, F1, 13);
  // passage, stair to it, entrance hall
  b(757, 590, 773, 706, -2, 6); K.solid(757, 705, 811, 722, -2, 6); b(764, 748, 884, 760, -2, 13, [[813, 850, 3.9]]); b(764, 748, 782, 879, -1, 13); b(764, 861, 902, 879, -1, 13, [[815.5, 852.5, 3.68]]); b(884, 760, 902, 879, -1, 13, [[781, 837, 4.05]]);
  b(884, 837, 1040, 853, -1, 6.6); K.solid(1034, 781, 1050, 853, -1, 6.6); b(850, 588, 869, 781, -1, HC, [[597, 625, PF + 2.5]]); K.solid(764, 748, 902, 879, 4.2, 4.6); K.solid(773, 574, 850, 748, 5.1, 5.45);
  for (let i = 0; i < 5; i++) K.solid(884 + i * 30, 781, 914 + i * 30, 853, 4.45 + i * 0.29 + 0.15, 6.9);
  // Great Hall
  b(869, 761, 1138, 781, -1, HC, [[998.5, 1031.5, PF + 2.55], [1076, 1119, 4.9]]); b(850, 538, 1053, 558, PF, HC, [[920.5, 953.5, PF + 2.6]]); b(1053, 538, 1129, 558, PF, HC, [[1081.5, 1114.5, PF + 2.6]]); K.solid(850, 538, 869, 588, PF, CP);
  b(1129, 540, 1148, 815, PF, CP, [[579, 617, PF + 2.6]]); b(1129, 540, 1147, 790, F1, HC); K.solid(1076, 781, 1050, 800, PF, CP); K.solid(1119, 781, 1138, 812, PF, CP);
  // the rooms along the east and south
  b(850, 501, 1053, 512, PF, CP, [[893, 919, PF + 2.45], [964, 990, PF + 2.45]]); K.solid(941, 383, 949, 501, PF, CP); b(1034, 383, 1053, 512, PF, CP, [[388, 410, PF + 2.45]]); K.solid(1036, 536, 1053, 540, PF, CP);
  b(1129, 538, 1326, 556, PF, CP, [[1272.5, 1299.5, PF + 2.5]]); K.solid(849, 510, 858, 513.5, PF, CP); K.solid(849, 536.5, 858, 540, PF, CP);
  // bedroom floor partitions
  b(858, 500, 1192, 512, F1, CF + 0.3); K.solid(858, 540, 862, 592, F1, CF); b(1187, 383, 1192, 556, F1, CF, [[516.4, 537.6, F1 + 2.2]]); b(1187, 556, 1192, 829, F1, CF, [[613.4, 634.6, F1 + 2.2], [771.4, 792.6, F1 + 2.2]]); K.solid(1192, 540, 1326, 559, F1, CF); K.solid(1192, 641, 1326, 652, F1, CF); K.solid(1104, 780, 1147, 792, F1, CF); K.solid(1134, 812, 1192, 829, F1, 13);
  // floors
  const f = (...a) => K.floor(...a);
  f(764, 748, 902, 880, EH, 'stone', 1.0); f(813, 735, 850, 762, EH, 'stone', 1.0); f(757, 588, 813, 706, PF, 'stone'); f(812, 505, 859, 667, PF, 'stone'); f(979, 781, 1050, 845, PF, 'stone'); f(780, 372, 1326, 558, PF); f(850, 558, 1345, 781, PF); f(1040, 760, 1345, 829, PF); f(1120, 328, 1238, 372, PF);
  const g = (a, bb, c, d) => K.solid(a, bb, c, d, 6.4, F1, true, 'wood'); g(812, 505, 859, 592); g(859, 372, 1326, 541); g(1145, 541, 1326, 829); g(1110, 792, 1147, 812); g(1308, 560, 1345, 640);
  // lids, so the camera stays indoors and nobody lands in the attics
  K.solid(780, 363, 1326, 558, CF, HC + 0.5); K.solid(1129, 556, 1363, 829, CF, HC + 0.5); K.solid(850, 540, 1145, 781, HC, HC + 0.5); K.solid(704, 455, 860, 592, CF, HC + 0.5);
}
const B0 = 0.8;
