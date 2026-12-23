// The outside of Pika's Castle, face by face after the four survey elevations of Balintore Castle.
// Plan positions are survey px (see kit.js); heights use Y(px of the west elevation).
import * as THREE from 'three';
import * as U from './furniture.js';
import { X, Z, Y, S, EH, PF, F1, EAVES, RIDGE, LOW, MAT, V2, headPts, litGlass } from './kit.js';
import { surface } from '../../materials.js';

const SOUTH = Math.PI / 2, WEST = 0, EAST = Math.PI, NORTH = -Math.PI / 2;
const BASE = Y(907);                                   // top of the plinth on the forecourt side
const B1 = Y(870), B2 = Y(762), B3 = Y(663);           // the three string courses
const wpx = (p) => p * S;

// plinth, wall face, string courses and wallhead cornice of one straight stretch of wall
function range(K, F, { u0 = 0, u1 = F.L, base = LOW, top = EAVES, strings = [B1, B2, B3], q0, q1, cornice = true, pts, start = u0, end = u1, plinth = end, gap } = {}) {
  const D = MAT.dress();
  F.wall(MAT.stone(), pts || [V2(u0, base - 1), V2(u1, base - 1), V2(u1, top), V2(u0, top)]);
  const p = base + 1.05;
  // the plinth, broken where a doorway (`gap`) comes down through it
  if (base < 4) for (const [a, b] of gap ? [[start, gap[0]], [gap[1], plinth]] : [[start, plinth]]) { F.box(D, a, b, base - 1, p - 0.1, -0.2, 0.13); F.slab(D, [V2(a, p - 0.1), V2(b, p - 0.1), V2(b, p), V2(a, p)], -0.2, 0.09, [], 0.02); }
  for (const y of strings) F.mould(D, y < EAVES ? start : u0, y < EAVES ? end : u1, y, 0.24, 0.11);
  if (cornice) { let a = u0; for (const [p0, p1] of [...(F.dormers || []).sort((i, j) => i[0] - j[0]), [u1, u1]]) { F.mould(D, a, p0, top - 0.06, 0.26, 0.15); a = p1; } }
  if (q0) F.quoins(u0, base + 1.05, q0 === true ? top - 0.2 : q0, 1);
  if (q1) F.quoins(u1, base + 1.05, q1 === true ? top - 0.2 : q1, -1);
}

// wallhead dormer: sash window rising through the eaves under a scrolled strapwork pediment with a shield
function dormer(K, F, u, lit) {
  const D = MAT.dress(), St = MAT.stone(), y = Y(647), w = wpx(26), h = wpx(38), top = y + h, hw = w / 2 + 0.36, back = -2.3;
  (F.dormers ||= []).push([u - w / 2 - 0.34, u + w / 2 + 0.34]);
  F.window(u, y, w, h, { lit });
  // the face above the wallhead has to be drawn here, with its own hole
  const face = [V2(u - hw, EAVES - 0.1), V2(u + hw, EAVES - 0.1), V2(u + hw, top + 0.3), V2(u - hw, top + 0.3)];
  const s = new THREE.Shape(face); const cut = headPts(u, y, w, h).map((p) => V2(p.x, Math.max(p.y, EAVES - 0.09)));
  s.holes.push(new THREE.Path(cut)); const g = new THREE.ShapeGeometry(s); g.translate(0, 0, 0.012); F.add(g, St);
  for (const sd of [-1, 1]) F.box(St, u + sd * (hw - 0.15) - 0.15, u + sd * (hw - 0.15) + 0.15, EAVES - 0.1, top + 0.3, back, -0.0);
  F.box(D, u - hw - 0.1, u + hw + 0.1, top + 0.3, top + 0.44, -0.4, 0.14);
  const c = top + 0.44, P = [V2(u - 0.98, c)]; // outline: scroll, shoulder, shoulder, round top
  const arc = (cx, cy, r, a0, a1, n = 9) => { for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; P.push(V2(u + cx + Math.cos(a) * r, c + cy + Math.sin(a) * r)); } };
  P.length = 0; P.push(V2(u + 0.72, c));
  arc(0.72, 0.27, 0.27, -Math.PI / 2, Math.PI * 0.72); arc(0.46, 0.66, 0.14, -0.6, Math.PI * 0.55, 6); arc(0, 0.98, 0.4, 0, Math.PI, 14);
  arc(-0.46, 0.66, 0.14, Math.PI * 0.45, Math.PI + 0.6, 6); arc(-0.72, 0.27, 0.27, Math.PI * 0.28, Math.PI * 1.5);
  F.slab(D, P, -0.18, 0.05, [], 0.03);
  for (const sd of [-1, 1]) { // the scrolls themselves
    const t = new THREE.TorusGeometry(0.16, 0.045, 8, 20, 5.2); t.rotateZ(sd > 0 ? -1.2 : 1.2 + Math.PI - 5.2); t.translate(u + sd * 0.72, c + 0.27, 0.05); F.add(t, D);
    const b = new THREE.SphereGeometry(0.06, 8, 6); b.translate(u + sd * 0.72, c + 0.27, 0.07); F.add(b, D);
  }
  const ring = new THREE.TorusGeometry(0.37, 0.045, 8, 22, Math.PI); ring.translate(u, c + 0.98, 0.05); F.add(ring, D);
  F.slab(D, [V2(u - 0.2, c + 0.95), V2(u - 0.2, c + 0.55), V2(u, c + 0.36), V2(u + 0.2, c + 0.55), V2(u + 0.2, c + 0.95)], 0.0, 0.12, [], 0.025);
  const [fx, fz] = F.pt(u, -0.07); K.lathe(D, [[0.11, c + 1.36], [0.06, c + 1.45], [0.12, c + 1.56], [0.08, c + 1.68], [0.0, c + 1.78]], fx, fz, 12);
  // small slated roof running back into the slope
  const R = (du, y1, w1) => { const [x, z] = F.pt(u + du, w1); return [x, y1, z]; };
  for (const sd of [-1, 1]) K.slope(MAT.slate(), R(sd * (hw + 0.1), top + 0.36, -0.1), R(sd * (hw + 0.1), top + 0.36, back), R(0, top + 1.25, back - 1), R(0, top + 1.25, -0.1));
}

// The doorcase: clustered shafts with annulets, a bracketed frieze, urns and a scrolled armorial panel
function doorcase(K, F, u) {
  const D = MAT.dressDark(), y0 = Y(909), top = Y(812), hw = wpx(43), w = 1.5, h = Y(831) - EH;
  const p = headPts(u, EH, w, h, 'round');
  F.holes.push(p);
  // stepped mouldings round the arch
  F.slab(D, [V2(u - hw, y0), V2(u - w / 2 - 0.42, y0), V2(u - w / 2 - 0.42, top - 0.62), V2(u + w / 2 + 0.42, top - 0.62), V2(u + w / 2 + 0.42, y0), V2(u + hw, y0), V2(u + hw, top - 0.3), V2(u - hw, top - 0.3)], 0, 0.3, [], 0.02);
  for (const [g, d] of [[0.42, 0.2], [0.28, 0.13], [0.14, 0.06]]) {
    const i = headPts(u, EH, w + 2 * (g - 0.14), h + g - 0.14, 'round');
    const o = g === 0.42 ? [V2(u - w / 2 - g, y0), V2(u + w / 2 + g, y0), V2(u + w / 2 + g, top - 0.62), V2(u - w / 2 - g, top - 0.62)] : headPts(u, EH - 0.001, w + 2 * g, h + g, 'round');
    F.slab(D, o, 0, d, [i], 0.018);
  }
  F.reveal(D, p, 0.06, -0.72);
  for (const sd of [-1, 1]) {
    F.box(D, u + sd * (hw - 0.3) - 0.33, u + sd * (hw - 0.3) + 0.33, y0 - 0.45, y0 + 0.32, 0, 0.62);
    for (const [du, r, wz] of [[0.14, 0.1, 0.4], [0.46, 0.085, 0.36]]) { // shafts, each with three annulets
      const [x, z] = F.pt(u + sd * (hw - du), wz), a = y0 + 0.32, H = top - 0.36 - a, q = [[r * 1.6, a], [r * 1.6, a + 0.1], [r * 1.15, a + 0.16], [r, a + 0.2]];
      for (const t of [0.26, 0.5, 0.74]) q.push([r, a + H * t - 0.07], [r * 1.5, a + H * t - 0.03], [r * 1.5, a + H * t + 0.03], [r, a + H * t + 0.07]);
      q.push([r, a + H - 0.2], [r * 1.35, a + H - 0.12], [r * 1.7, a + H - 0.05], [r * 1.7, a + H]);
      K.lathe(D, q, x, z, 16);
    }
    // pedestal and urn above each cluster
    F.box(D, u + sd * (hw - 0.22) - 0.24, u + sd * (hw - 0.22) + 0.24, top + 0.12, top + 0.72, -0.05, 0.4);
    F.mould(D, u + sd * (hw - 0.22) - 0.29, u + sd * (hw - 0.22) + 0.29, top + 0.72, 0.12, 0.47);
    const [x, z] = F.pt(u + sd * (hw - 0.22), 0.17), b = top + 0.78;
    K.lathe(D, [[0.13, b], [0.06, b + 0.1], [0.2, b + 0.26], [0.22, b + 0.36], [0.12, b + 0.45], [0.05, b + 0.5], [0.08, b + 0.58], [0.0, b + 0.72]], x, z, 16);
  }
  for (const du of [-0.62, -0.21, 0.21, 0.62]) { // frieze brackets
    F.box(D, u + du * 1.25 - 0.08, u + du * 1.25 + 0.08, top - 0.52, top - 0.12, 0.2, 0.46); F.box(D, u + du * 1.25 - 0.06, u + du * 1.25 + 0.06, top - 0.68, top - 0.52, 0.2, 0.34);
  }
  F.box(D, u - hw, u + hw, top - 0.62, top - 0.05, 0, 0.27);
  F.mould(D, u - hw - 0.14, u + hw + 0.14, top, 0.26, 0.66);
  // armorial panel with scrolls and a triangular cap
  const c = top + 0.12, name = plaque();
  F.box(D, u - 0.62, u + 0.62, c, c + 1.32, 0, 0.17);
  F.slab(D, [V2(u - 0.62, c + 0.02), V2(u + 0.62, c + 0.02), V2(u + 0.62, c + 1.28), V2(u - 0.62, c + 1.28)], 0.15, 0.25, [[V2(u - 0.5, c + 0.14), V2(u + 0.5, c + 0.14), V2(u + 0.5, c + 1.16), V2(u - 0.5, c + 1.16)]], 0.02);
  const g = new THREE.PlaneGeometry(1.0, 1.02); g.translate(u, c + 0.65, 0.176); F.add(g, name);
  F.mould(D, u - 0.78, u + 0.78, c + 1.34, 0.16, 0.36);
  F.slab(D, [V2(u - 0.78, c + 1.4), V2(u + 0.78, c + 1.4), V2(u, c + 1.86)], 0, 0.26, [], 0.03);
  for (const sd of [-1, 1]) {
    const q = [V2(u + sd * 0.62, c), V2(u + sd * 1.5, c), V2(u + sd * 1.52, c + 0.2), V2(u + sd * 1.3, c + 0.42), V2(u + sd * 1.08, c + 0.46), V2(u + sd * 0.95, c + 0.75), V2(u + sd * 0.8, c + 1.05), V2(u + sd * 0.62, c + 1.12)];
    F.slab(D, q, 0, 0.14, [], 0.02);
    for (const [dx, dy, r] of [[1.24, 0.24, 0.17], [0.8, 0.86, 0.13]]) { const t = new THREE.TorusGeometry(r, 0.045, 8, 20, 5); t.translate(u + sd * dx, c + dy, 0.14); F.add(t, D); }
  }
  // double doors opening inwards, a lunette of panelling above
  const oak = surface('oakgrain', { color: '#6a452c', scale: 1.1, physical: { clearcoat: 0.25 } });
  F.slab(oak, headPts(u, EH, w, h, 'round').slice(2).concat([V2(u - w / 2, EH + 2.45), V2(u + w / 2, EH + 2.45)]), -0.6, -0.52);
  U.door(F, u, EH, w, 2.45, { two: true, dir: -1, at: 0.56, color: '#6a452c', name: 'the front door', always: true });
  // steps between two rough blocks (three risers on the survey)
  const hs = (EH + 0.04) / 3;
  const hit = (a, b, y, w) => K.solidM(...F.pt(a, 0), ...F.pt(b, w), -0.6, y, false, 'stone');
  for (let i = 0; i < 3; i++) { F.box(MAT.dress(), u - 1.05, u + 1.05, -0.6, (i + 1) * hs - 0.02, 0, 1.75 - i * 0.36); hit(u - 1.05, u + 1.05, (i + 1) * hs - 0.02, 1.75 - i * 0.36); }
  for (const sd of [-1, 1]) F.box(MAT.dress(), u + sd * 1.42 - 0.36, u + sd * 1.42 + 0.36, -0.6, 0.42, 0, 1.6), hit(u + sd * 1.42 - 0.36, u + sd * 1.42 + 0.36, 0.42, 1.6), hit(u + sd * (hw - 0.3) - 0.33, u + sd * (hw - 0.3) + 0.33, top, 0.5);
}
function plaque() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#a08a70'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(60,45,30,.12)' : 'rgba(255,240,215,.10)'; g.fillRect(Math.random() * 512, Math.random() * 512, 4, 2); }
  const cut = (t, x, y, f) => { g.font = f; g.textAlign = 'center'; g.fillStyle = 'rgba(255,240,215,.55)'; g.fillText(t, x + 2, y + 3); g.fillStyle = '#4a3828'; g.fillText(t, x, y); };
  cut('PIKA’S', 256, 190, 'bold 92px Georgia, serif'); cut('CASTLE', 256, 290, 'bold 92px Georgia, serif'); cut('·  1860  ·', 256, 390, '54px Georgia, serif');
  g.strokeStyle = '#5a4532'; g.lineWidth = 6; g.strokeRect(34, 34, 444, 444);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
}

// cast-iron rainwater pipe with a hopper head
function pipe(K, F, u, y0, y1) {
  const L = MAT.lead(), [x, z] = F.pt(u, 0.1); K.at(new THREE.CylinderGeometry(0.055, 0.055, y1 - y0, 8), L, x, (y0 + y1) / 2, z);
  F.box(L, u - 0.16, u + 0.16, y1 - 0.12, y1 + 0.2, 0, 0.26); for (let y = y0 + 0.6; y < y1; y += 1.9) F.box(L, u - 0.09, u + 0.09, y, y + 0.09, 0, 0.17);
}

export function buildExterior(K) {
  const D = MAT.dress(), St = MAT.stone();
  K.tag = 'outside'; K.cast = true;

  // ------------------------------------------------------------ WEST: entrance wing
  {
    const F = K.face(764, 879, 902, 879), c = F.u(833), y0 = Y(607);
    doorcase(K, F, c);
    F.window(c, Y(733), wpx(25), wpx(44), { lit: true }); F.window(c, Y(647), wpx(22), wpx(39), { lit: false });
    F.window(c, Y(573), wpx(9), wpx(9), { lit: false, cols: 1, rows: 1, meet: false, big: 0.7 });
    const crow = K.crow(F, c, y0, F.L / 2 - 0.25, Y(514), 11);
    range(K, F, { base: 0, gap: [c - 1.0, c + 1.0], strings: [B2, B3], cornice: false, q0: B3 - 1, q1: B3 - 1, pts: [V2(0, -1), V2(F.L, -1), V2(F.L, y0), ...crow, V2(0, y0)] });
    // north of the stair corridor this wall only shows above its roof: no plinth across the stair inside, nothing below its ceiling
    const s = K.face(902, 879, 902, 750); range(K, s, { base: 0, strings: [B2, B3], top: y0, q0: B3 - 0.4, pts: [V2(0, -1), V2(s.u(853), -1), V2(s.u(853), 4.625), V2(s.u(781), 4.625), V2(s.u(781), 10.6), V2(s.L, 10.6), V2(s.L, y0), V2(0, y0)], end: s.u(781), plinth: s.u(853) });
    const n = K.face(764, 750, 764, 879);
    n.window(n.u(812), Y(892), wpx(28), wpx(52), { lit: true }); n.window(n.u(812), Y(807), wpx(25), wpx(32), { lit: true }); n.window(n.u(812), Y(742), wpx(28), wpx(46), { lit: false });
    range(K, n, { base: 0, strings: [B2, B3], top: y0, q1: B3 - 0.4 });
    const b = K.face(902, 748, 764, 748), bc = b.L / 2; b.wall(St, [V2(0, B3), V2(b.L, B3), V2(b.L, y0), ...K.crow(b, bc, y0, b.L / 2 - 0.15, Y(520), 11, 0.4), V2(0, y0)]);
    K.roof('z', Z(752), Z(752), Z(872), Z(872), X(833), 2.75, 2.75, y0 - 0.05, Y(524));
    for (const [px, a] of [[770, -0.75], [896, 0.75]]) K.bartizan(X(px), Z(872), 0.88, B3, Y(607), Y(553), { drop: 0.95, slits: [[a, Y(630), 0.24, 0.55, px < 800]] });
    K.tower(X(780), Z(735), 1.2, { arc: [62, 276], base: 0, eave: Y(590), apex: Y(507), strings: [B2, B3], slits: [[NORTH - 0.55, Y(885), 0.26, 0.9, true], [NORTH - 0.55, Y(795), 0.26, 0.9], [NORTH - 0.55, Y(700), 0.26, 1.2, true], [NORTH - 0.55, Y(625), 0.26, 0.6]], ball: 0.19 });
    K.chimney(X(833), Z(753), wpx(26), 0.62, Y(530), Y(465), 2); K.chimney(X(893), Z(815), 0.72, wpx(34), Y(600), Y(492), 3);
    pipe(K, F, F.L - 0.25, 0.3, B3 - 0.3);
  }
  // ------------------------------------------------------------ WEST: stair corridor with its stepped parapet
  {
    const F = K.face(902, 853, 1040, 853), L = F.L, st = [[0, 4.98], [0.2, 5.5], [0.41, 6.0], [0.62, 6.42], [0.8, 6.72]], pts = [V2(0, -1), V2(L, -1)];
    for (let i = st.length - 1; i >= 0; i--) { const a = st[i][0] * L, b = (st[i + 1]?.[0] ?? 1) * L; pts.push(V2(b, st[i][1]), V2(a, st[i][1])); F.box(D, a - 0.04, b + 0.05, st[i][1], st[i][1] + 0.12, -0.5, 0.09); F.box(St, a, b, st[i][1] - 0.6, st[i][1], -0.46, -0.01); }
    [[929, 866], [971, 855], [1012, 840]].forEach(([p, y], i) => F.window(F.u(p), Y(y), 0.4, 1.62, { arch: 'round', lit: true, cols: 1, big: 0.62, depth: 0.28 }));
    for (const p of [927, 972, 1014]) { const u = F.u(p); F.window(u, 0.12, 0.55, 0.5, { arch: 'round', lit: false, cols: 1, rows: 1, meet: false, big: 0.7, sill: false }); }
    F.wall(St, pts); F.box(D, 0, L, -1, 0.1, -0.1, 0.1); F.box(D, 0, L, 0.1, 0.16, -0.1, 0.05);
    K.poly(MAT.lead(), [[X(902), 4.62, Z(853)], [X(1040), 6.0, Z(853)], [X(1040), 6.15, Z(778)], [X(902), 4.77, Z(778)]]);
    // the Saloon's west wall above it: great gothic window and a dormer
    const W = K.face(900, 780, 1040, 780), u = W.u(950);
    W.window(u, Y(775), wpx(51), wpx(94), { arch: 'tudor', cols: 3, rows: 2, lit: true, depth: 0.4, big: 1.1 });
    for (const k of [-1, 1]) W.box(D, u + k * 0.36 - 0.07, u + k * 0.36 + 0.07, Y(775), Y(692), -0.42, -0.16);
    dormer(K, W, u, true);
    range(K, W, { base: 5.9, strings: [B3], pts: [V2(0, 4.6), V2(W.L, 6.0), V2(W.L, EAVES), V2(0, EAVES)] });
  }
  // ------------------------------------------------------------ WEST: the square tower
  {
    const T0 = 1037, T1 = 1160, ZF = 889, ZB = 772, top = Y(490);
    const F = K.face(T0, ZF, T1, ZF), c = F.u(1099);
    for (const p of [1078, 1099, 1120]) F.window(F.u(p), Y(913), 0.28, 1.12, { arch: 'round', lit: false, cols: 1, big: 0.55, depth: 0.3 });
    F.window(c, Y(832), wpx(30), wpx(47), { arch: 'seg', lit: true }); F.window(c, Y(734), wpx(25), wpx(50), { lit: true }); F.window(c, Y(640), wpx(25), wpx(43), { lit: false }); F.window(c, Y(552), wpx(23), wpx(39), { arch: 'seg', lit: true });
    range(K, F, { base: 0, top, strings: [B1, B2, B3, Y(572)], q0: Y(596), q1: Y(596), cornice: false });
    const s = K.face(T1, ZF, T1, ZB); range(K, s, { base: -0.4, top, strings: [B1, B2, B3, Y(572)], cornice: false, q0: Y(596), pts: [V2(0, -1.4), V2(s.u(829), -1.4), V2(s.u(829), EAVES - 1), V2(s.L, EAVES - 1), V2(s.L, top), V2(0, top)], end: s.u(829) });
    s.window(s.u(812), Y(552), wpx(20), wpx(36), { lit: true });
    const n = K.face(T0, ZB, T0, ZF); range(K, n, { base: 0, top, strings: [B1, B2, B3, Y(572)], cornice: false, q1: Y(596), pts: [V2(n.u(853), -1), V2(n.L, -1), V2(n.L, top), V2(0, top), V2(0, 6), V2(n.u(853), 6)], start: n.u(853) });
    const b = K.face(T1, ZB, T0, ZB); b.rect(St, 0, EAVES - 1, b.L, top); // (lower down it would stand in the bedroom gallery)
    // bracketed corbel table, cope and pierced balustrade
    for (const f of [F, s, n, b]) {
      const N = Math.round(f.L / 0.36);
      for (let i = 0; i < N; i++) { const u = (i + 0.5) * f.L / N; f.box(D, u - 0.09, u + 0.09, top - 0.34, top - 0.02, 0, 0.17); f.box(D, u - 0.09, u + 0.09, top - 0.18, top - 0.02, 0, 0.3); f.box(D, u + 0.05, u + 0.3, top - 0.5, top - 0.34, 0, 0.09); }
      f.box(St, -0.3, f.L + 0.3, top - 0.02, top + 0.5, -0.25, 0.3); f.mould(D, -0.34, f.L + 0.34, top + 0.02, 0.2, 0.1, 0.3); f.mould(D, -0.34, f.L + 0.34, top + 0.5, 0.18, 0.1, 0.3);
      K.balustrade(f, 0.2, f.L - 0.2, top + 0.55, 0.92, 0.25);
    }
    K.box(MAT.lead(), X(T0), top - 0.1, Z(ZB), X(T1), top + 0.12, Z(ZF));
    for (const [px, pz, a] of [[T0 + 3, ZF - 3, -0.8], [T1 - 3, ZF - 3, 0.8], [T1 - 3, ZB + 3, 2.4]]) {
      K.bartizan(X(px), Z(pz), 0.57, Y(572), Y(440), Y(398), { drop: 0.8, band: Y(516), slits: [[a, Y(556), 0.09, 1.0]], ball: 0.17 });
      const q = K.faceM(X(px) + Math.sin(a) * 0.71 - Math.cos(a), Z(pz) + Math.cos(a) * 0.71 + Math.sin(a), X(px) + Math.sin(a) * 0.71 + Math.cos(a), Z(pz) + Math.cos(a) * 0.71 - Math.sin(a));
      const o = new THREE.TorusGeometry(0.24, 0.06, 10, 24); o.scale(1, 1.25, 1); o.translate(1, Y(458), 0.0); q.add(o, D); // oval light under the eaves
      const g = new THREE.CircleGeometry(0.22, 20); g.scale(1, 1.25, 1); g.translate(1, Y(458), 0.0); q.add(g, MAT.lead());
    }
    // the cap-house stair, corbelled out of the angle and rising above everything with the weathervane
    const sx = X(1040), sz = Z(791); K.corbel(sx, sz, 1.24, Y(700), Y(700) - Y(748), 7);
    K.drum(St, sx, sz, 1.18, Y(700), 1.18, Y(417)); for (const y of [B3, Y(572)]) K.ring(D, sx, sz, 1.18, y, 0.24, 0.1); K.ring(D, sx, sz, 1.18, Y(425), 0.18, 0.08); K.ring(D, sx, sz, 1.18, Y(417), 0.42, 0.24);
    for (const [y, h] of [[640, 1.2], [547, 1.2], [452, 0.9]]) K.towerSlit(sx, sz, 1.18, -0.75, Y(y), 0.36, h, y !== 547);
    K.snuffer(sx, sz, 1.56, Y(415), Y(347), 0.27, true);
    // clasping buttresses with weathered set-offs
    const but = (f, u0, u1, d) => {
      f.box(St, u0, u1, -1, Y(872), 0, d); f.box(St, u0, u1, Y(872), Y(792), 0, d * 0.72);
      const wedge = (y, y1, w0, w1) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape([V2(0, y), V2(w1, y), V2(w0, y1), V2(0, y1)]), { depth: u1 - u0 + 0.06, bevelEnabled: false }); g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, u1 + 0.03, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1)); f.add(g, D); };
      wedge(Y(872), Y(850), d * 0.72, d + 0.07); wedge(Y(792), Y(757), 0.02, d * 0.72 + 0.07); f.box(D, u0 - 0.03, u1 + 0.03, -1, 0.35, 0, d + 0.09);
      for (const u of [u0, u1]) f.K.solidM(...f.pt(u0, 0), ...f.pt(u1, d), -2, Y(757));
    };
    but(F, 0, wpx(23), wpx(19)); but(F, F.L - wpx(23), F.L, wpx(19)); but(n, n.L - wpx(22), n.L, wpx(20)); but(s, 0, wpx(23), wpx(20));
  }
  // ------------------------------------------------------------ WEST: Drawing Room front
  {
    const F = K.face(1160, 829, 1312, 829), u = F.u(1229);
    F.window(u, Y(926), wpx(26), wpx(38), { lit: true }); F.window(u, Y(857), wpx(32), wpx(74), { lit: true, big: 1.15 }); F.window(u, Y(735), wpx(26), wpx(44), { lit: true });
    dormer(K, F, u, false); range(K, F, {}); pipe(K, F, 0.25, LOW + 0.2, EAVES - 0.5);
  }
  // ------------------------------------------------------------ SOUTH front and its bay
  {
    const F = K.face(1326, 829, 1326, 366), W = (z, lit) => { const u = F.u(z); F.window(u, Y(857), wpx(34), wpx(65), { lit: lit[0], big: 1.15 }); F.window(u, Y(735), wpx(26), wpx(44), { lit: lit[1] }); dormer(K, F, u, lit[2]); };
    W(730, [true, true, true]); W(466, [true, false, true]);
    for (const z of [672, 519]) F.window(F.u(z), Y(925), wpx(13), wpx(40), { lit: false, cols: 1 });
    F.holes.push(headPts(F.u(601), PF - 0.3, wpx(70), 4.4), headPts(F.u(601), F1 - 0.2, wpx(70), 3.5));
    range(K, F, {});
    pipe(K, F, F.u(790), LOW + 0.2, EAVES - 0.4);
    // canted bay: basement to bedroom floor, squared up on corbels to carry a crow-stepped gable
    const P = [[1326, 656], [1363, 620], [1363, 574], [1326, 538]], yT = Y(676);
    P.slice(0, 3).forEach(([x, z], i) => {
      const G = K.face(x, z, ...P[i + 1]), c = G.L / 2, w = i === 1 ? wpx(27) : wpx(23);
      G.window(c, Y(925), w, wpx(38), { lit: false, big: 0.75, cols: i === 1 ? 2 : 1 }); G.window(c, Y(857), w + 0.12, wpx(67), { lit: true, big: 0.85 }); G.window(c, Y(735), w, wpx(46), { lit: i !== 2, big: 0.75 });
      range(K, G, { top: B3, strings: [B1, B2], cornice: false });
      if (i === 1) { // panel in a scrolled frame between the storeys
        G.slab(D, [V2(c - 0.5, Y(772)), V2(c + 0.5, Y(772)), V2(c + 0.5, Y(757)), V2(c + 0.68, Y(752)), V2(c + 0.6, Y(745)), V2(c + 0.3, Y(747)), V2(c, Y(742)), V2(c - 0.3, Y(747)), V2(c - 0.6, Y(745)), V2(c - 0.68, Y(752)), V2(c - 0.5, Y(757))], 0, 0.16, [], 0.03);
        G.slab(D, [V2(c - 0.2, Y(755)), V2(c - 0.2, Y(763)), V2(c, Y(769)), V2(c + 0.2, Y(763)), V2(c + 0.2, Y(755))], 0.1, 0.24, [], 0.03);
      }
    });
    const G = K.face(1363, 652, 1363, 542), c = G.L / 2, y0 = Y(628);
    G.window(c, Y(649), wpx(25), wpx(38), { lit: true });
    G.wall(St, [V2(0, B3), V2(G.L, B3), V2(G.L, y0), ...K.crow(G, c, y0, G.L / 2 - 0.05, Y(517), 13), V2(0, y0)]);
    G.mould(D, 0, G.L, B3, 0.24, 0.11); G.quoins(0, B3 + 0.15, y0, 1); G.quoins(G.L, B3 + 0.15, y0, -1);
    for (const [a, b] of [[[1326, 652], [1363, 652]], [[1363, 542], [1326, 542]]]) { const q = K.face(...a, ...b); q.rect(St, 0, B3, q.L, y0); q.mould(D, 0, q.L, B3, 0.24, 0.11); q.mould(D, 0, q.L, y0, 0.24, 0.12); }
    for (const [zc, sd] of [[647, 1], [547, -1]]) for (let i = 0; i < 4; i++) { const k = 1 - i * 0.24; K.box(D, X(1363) - 1.1 * k, B3 - 0.14 - (i + 1) * 0.17, Z(zc) - 0.55 * k + sd * (1 - k) * 0.0 - 0.0, X(1363) - 0.0 - i * 0.24, B3 - 0.14 - i * 0.17, Z(zc) + 0.2 * k); } // squinch corbels
    K.poly(St, [[X(1326), B3 - 0.05, Z(652)], [X(1326), B3 - 0.05, Z(542)], [X(1363), B3 - 0.05, Z(542)], [X(1363), B3 - 0.05, Z(652)]]);
    K.roof('x', X(1236), X(1236), X(1360), X(1360), Z(597), wpx(55), wpx(55), y0, RIDGE);
    for (const z of [548, 646]) K.chimney(X(1318), Z(z), 0.72, 0.72, Y(640), Y(497), 1);
  }
  // ------------------------------------------------------------ EAST front with the Dining Room oriel
  {
    const F = K.face(1312, 363, 790, 363), at = (p) => F.u(p);
    for (const [p, a, b, c] of [[1231, null, true, false], [1110, null, false, true], [991, true, true, false], [873, true, false, true]]) {
      if (a) { F.window(at(p), Y(853), wpx(32), wpx(73), { lit: p === 873, big: 1.15 }); F.window(at(p), Y(924), wpx(33), wpx(36), { lit: false }); }
      F.window(at(p), Y(733), wpx(26), wpx(46), { lit: b }); dormer(K, F, at(p), c);
    }
    F.window(at(1077), Y(924), wpx(24), wpx(36), { lit: true }); for (const p of [1215, 1125]) F.window(at(p), Y(922), wpx(13), wpx(30), { lit: false, cols: 1 });
    F.holes.push(headPts(at(1178), PF - 0.3, wpx(106), 4.25));
    range(K, F, {}); pipe(K, F, at(1131 - 230), LOW + 0.2, EAVES - 0.5); pipe(K, F, at(822), LOW + 0.2, EAVES - 0.5);
    // oriel: canted timber-sashed bay on one stout pier, bell-cast stone roof
    const O = [[1236, 363], [1207, 324], [1149, 324], [1120, 363]], yb = B1 + 0.02, yt = Y(776);
    O.slice(0, 3).forEach(([x, z], i) => {
      const G = K.face(x, z, ...O[i + 1]), n = i === 1 ? 2 : 1, y = Y(853);
      for (let k = 0; k < n; k++) G.window(G.L * (k + 0.5) / n, y, 0.92, wpx(70), { lit: true, margins: false });
      G.rect(D, 0, yb, G.L, yt); G.mould(D, -0.06, G.L + 0.06, yb + 0.12, 0.3, 0.16); G.mould(D, -0.06, G.L + 0.06, yt, 0.28, 0.24); G.box(D, 0, G.L, y - 0.12, y, -0.1, 0.07);
      for (const u of [0.12, G.L - 0.12]) G.box(D, u - 0.1, u + 0.1, yb + 0.2, yt - 0.1, -0.05, 0.05);
    });
    const c = [X(1178), Z(363)], sh = (k, y, q = 0) => O.map(([x, z], i) => [c[0] + (X(x) - c[0]) * k, y, c[1] + (Z(z) - c[1]) * k - (i === 1 || i === 2 ? q : 0)]);
    const loft = (M, A, C) => { for (let i = 0; i < 3; i++) K.poly(M, [A[i], A[i + 1], C[i + 1], C[i]]); };
    loft(D, sh(0.62, yb - 0.75), sh(0.95, yb - 0.32)); loft(D, sh(0.95, yb - 0.32), sh(1.03, yb)); loft(D, sh(0.22, yb - 1.25), sh(0.62, yb - 0.75)); // moulded underside
    K.box(D, X(1165), LOW - 1, Z(363) - 1.35, X(1191), yb - 1.2, Z(363)); K.box(D, X(1160), LOW - 1, Z(363) - 1.55, X(1196), LOW + 0.6, Z(363));
    const cv = [[1.12, yt + 0.05], [0.95, yt + 0.42], [0.74, yt + 0.8], [0.55, yt + 1.3], [0.42, yt + 1.9], [0.34, yt + 2.5]], lead = surface('sandstone', { color: '#b7b2a8', snow: 0.95, sparkle: 0.4 });
    for (let i = 0; i < cv.length - 1; i++) { loft(lead, sh(cv[i][0], cv[i][1]), sh(cv[i + 1][0] + 0.015, cv[i + 1][1])); loft(lead, sh(cv[i][0] - 0.02, cv[i][1] - 0.06), sh(cv[i][0], cv[i][1])); }
    const u = at(1178); F.box(D, u - 0.75, u + 0.75, yt + 2.4, Y(662), 0, 0.17);
    F.slab(D, [V2(u - 0.45, Y(699)), V2(u + 0.45, Y(699)), V2(u + 0.45, Y(676)), V2(u - 0.45, Y(676))], 0.1, 0.27, [[V2(u - 0.35, Y(696.5)), V2(u + 0.35, Y(696.5)), V2(u + 0.35, Y(678.5)), V2(u - 0.35, Y(678.5))]], 0.02);
    F.slab(D, [V2(u - 0.2, Y(680.5)), V2(u - 0.2, Y(688)), V2(u, Y(695)), V2(u + 0.2, Y(688)), V2(u + 0.2, Y(680.5))], 0.15, 0.26, [], 0.03);
    K.solid(1120, 324, 1236, 366, LOW - 1, LOW + 0.6, false, 'stone'); K.solid(1160, 326, 1196, 366, LOW - 1, B1, false);
  }
  // ------------------------------------------------------------ NORTH: stair block, Saloon gable, light-well front
  {
    const n0 = K.face(780, 366, 780, 460); range(K, n0, { base: 0 });
    const N = K.face(704, 455, 704, 590), u = N.u(543), y0 = Y(618), c = N.L / 2;
    N.window(u, Y(792), wpx(28), wpx(71), { lit: true }); N.window(u, Y(651), wpx(26), wpx(39), { lit: false });
    N.wall(St, [V2(0, 3), V2(N.L, 3), V2(N.L, y0), ...K.crow(N, c, y0, N.L / 2 - 0.05, Y(528), 12), V2(0, y0)]); N.quoins(0, 6.8, y0, 1); N.quoins(N.L, 6.8, y0, -1);
    const e = K.face(782, 455, 704, 455); e.rect(St, 0, 3, e.L, y0); e.mould(D, 0, e.L, y0, 0.24, 0.12);
    // (a little outside the rooms' own wall at 590, so that the two don't share a plane)
    const w = K.face(704, 591.5, 850, 591.5); w.wall(St, [V2(0, 0), V2(w.u(757), 0), V2(w.u(757), 5.2), V2(w.L, 5.2), V2(w.L, y0), V2(0, y0)]); w.mould(D, 0, w.L, y0, 0.24, 0.12);
    K.roof('x', X(706), X(706), X(900), X(900), Z(522.5), wpx(68), wpx(68), y0, Y(531)); K.chimney(X(723), Z(475), wpx(37), wpx(39), y0 - 0.6, Y(500), 3);
    // Saloon gable with the triple gothic light
    const G = K.face(850, 591.5, 850, 768), gc = G.u(660), gy = Y(622);
    for (const [z, wd] of [[611, 0.8], [660, wpx(52)], [709, 0.8]]) { const k = G.u(z); G.window(k, Y(784), wd, wpx(88), { arch: 'tudor', cols: wd > 1 ? 3 : 1, lit: true, depth: 0.4, big: 0.8 }); if (wd > 1) for (const s of [-1, 1]) G.box(D, k + s * 0.37 - 0.07, k + s * 0.37 + 0.07, Y(784), Y(699), -0.42, -0.16); }
    G.window(gc, Y(651), wpx(29), wpx(38), { lit: true });
    G.wall(St, [V2(0, 5.2), V2(G.L, 5.2), V2(G.L, gy), ...K.crow(G, gc, gy, 3.0, Y(528), 12), V2(0, gy)]); G.mould(D, 0, G.L, B3, 0.24, 0.1);
    // cloakroom range with three small lights over the servants' hall arch
    const L = K.face(757, 588, 757, 721), lt = Y(790); for (const [z, wd] of [[611, 0.55], [650, 1.0], [688, 0.55]]) L.window(L.u(z), Y(850), wd, 1.55, { lit: true, cols: wd > 0.9 ? 2 : 1, big: 0.7 });
    const h = headPts(L.u(650), -0.8, 4.0, 2.5, 'seg'); L.holes.push(h); L.reveal(D, h, 0, -0.4); L.glass(MAT.lead(), h, -0.4); for (const s of [-0.85, 0.85]) L.box(D, L.u(650) + s - 0.14, L.u(650) + s + 0.14, -1, 1.7, -0.4, -0.05); for (const s of [-1.5, 0, 1.5]) { const p = headPts(L.u(650) + s, 0.1, 0.95, 1.2 + (s ? 0 : 0.25)); L.glass(litGlass(3), p, -0.36); }
    range(K, L, { base: -0.9, top: lt, strings: [], cornice: true }); K.box(MAT.lead(), X(757), lt - 0.2, Z(591.5), X(852), lt + 0.02, Z(748));
  }
  // ------------------------------------------------------------ corner towers
  const sl = (list) => list.map(([a, y, w, h, lit]) => [a, y, w, h, lit]);
  const slits = (a, l) => sl([[a, Y(910), 0.3, 0.95], [a, Y(836), 0.32, 1.85, l], [a, Y(737), 0.32, 1.55, !l], [a, Y(616), 0.36, 0.62]]);
  const strings = [B1, B2];
  K.tower(X(1328), Z(830), wpx(35), { arc: [-95, 280], eave: Y(591), apex: Y(498), band: B3, strings, spouts: [SOUTH - 0.1, WEST - 0.25], slits: slits(0.8, true) });
  K.tower(X(1324), Z(365), wpx(34), { arc: [-5, 280], eave: Y(591), apex: Y(498), band: B3, strings, spouts: [SOUTH + 0.15, EAST + 0.1], slits: [...slits(2.35, false), ...slits(SOUTH - 0.05, true).slice(1, 3)] });
  K.tower(X(778), Z(366), wpx(35), { arc: [85, 280], base: LOW, eave: Y(591), apex: Y(498), band: B3, strings, spouts: [EAST + 0.2, NORTH + 0.1], slits: slits(EAST + 0.75, true) });
{ const a = 1.72, d = wpx(35) + 0.1, F = K.faceM(X(1328) + Math.sin(a) * d - Math.cos(a) * 0.7, Z(830) + Math.cos(a) * d + Math.sin(a) * 0.7, X(1328) + Math.sin(a) * d + Math.cos(a) * 0.7, Z(830) + Math.cos(a) * d - Math.sin(a) * 0.7); F.box(D, 0, 0.24, LOW - 0.3, LOW + 2.35, -0.4, 0.16); F.box(D, 1.16, 1.4, LOW - 0.3, LOW + 2.35, -0.4, 0.16); F.box(D, 0, 1.4, LOW + 2.1, LOW + 2.4, -0.4, 0.18); F.box(surface('planks', { color: '#4d5b52', scale: 0.8 }), 0.24, 1.16, LOW - 0.2, LOW + 2.1, -0.4, 0.06); }

  // ------------------------------------------------------------ main roofs: three hipped ranges round the Saloon
  const e = EAVES - 0.02;
  K.roof('x', X(783), X(872), X(1233), X(1323), Z(463), wpx(97), wpx(90), e, RIDGE);
  K.roof('x', X(853), X(853), X(1231), X(1300), Z(660), wpx(110), wpx(116), e, RIDGE - 0.02);
  K.roof('z', Z(366), Z(463), Z(741), Z(826), X(1231), wpx(92), wpx(92), e, RIDGE - 0.01);
  K.roof('z', Z(463), Z(463), Z(660), Z(660), X(944), wpx(80), wpx(80), e, RIDGE - 0.03);
  K.box(MAT.lead(), X(790), e - 0.2, Z(372), X(1318), e, Z(778)); // lead flats and valley gutters below
  const top = Y(465);
  K.chimney(X(1040), Z(462), 0.8, wpx(62), Y(545), top, 5); K.chimney(X(919), Z(549), wpx(47), 0.82, Y(560), top, 4); K.chimney(X(1040), Z(549), wpx(38), 0.82, Y(560), top, 3);
  K.chimney(X(1163), Z(549), wpx(48), 0.82, Y(560), top, 4); K.chimney(X(1143), Z(662), 0.82, wpx(62), Y(545), top, 5);

  buildKitchen(K);
}

// ---------------------------------------------------------------- the single-storey kitchen offices round their court
function buildKitchen(K) {
  const D = MAT.dress(), St = MAT.stone(), E = 3.75, R = 7.45, G0 = 0;
  K.litM = litGlass(3);
  const lo = (F, o = {}) => { F.wall(St, o.pts || [V2(0, -1.5), V2(F.L, -1.5), V2(F.L, E), V2(0, E)]); F.box(D, 0, F.L, -1.5, 0.32, -0.1, 0.09); if (!o.pts) F.mould(D, 0, F.L, E - 0.05, 0.22, 0.13); if (o.q0) F.quoins(0, 0.32, E - 0.2, 1); if (o.q1) F.quoins(F.L, 0.32, E - 0.2, -1); };
  // kitchen range (east-west ridge between the castle and the office range)
  { const F = K.face(745, 387, 541, 387); for (const p of [559, 617, 676, 733]) F.window(F.u(p), Y(877), p === 733 ? 0.55 : wpx(27), wpx(45), { lit: p > 600, cols: p === 733 ? 1 : 2 }); lo(F); }
  { const F = K.face(553, 591, 757, 591); for (const p of [582, 660, 742]) F.window(F.u(p), 1.0, wpx(28), 1.55, { lit: true }); lo(F); }
  // its roof stops in the wall of the stair block; only the strip east of the block runs on to the castle
  K.roof('x', X(469), X(469), X(712), X(712), Z(489), wpx(102), wpx(102), E, R);
  { const k = 2 / 3, z0 = Z(489) - wpx(102), z1 = z0 + wpx(102) * k, y1 = E + (R - E) * k; K.slope(MAT.slate(), [X(712), E, z0], [X(765), E, z0], [X(765), y1, z1], [X(712), y1, z1]); }
  // office range (north-south ridge) with a crow-stepped gable and a stepped chimney-breast on the east
  { const F = K.face(541, 362, 385, 362), c = F.L / 2; lo(F, { q0: 1, q1: 1, pts: [V2(0, -1.5), V2(F.L, -1.5), V2(F.L, E), ...K.crow(F, c, E, F.L / 2 - 0.05, R + 0.45, 11), V2(0, E)] });
    F.box(St, c - 1.42, c + 1.42, -1.5, 3.2, 0, 0.32); F.box(St, c - 1.05, c + 1.05, 3.2, 5.2, 0, 0.28); F.box(St, c - 0.85, c + 0.85, 5.2, R, 0, 0.2); for (const [y, a] of [[3.2, 1.42], [5.2, 1.05]]) F.slab(D, [V2(c - a, y), V2(c + a, y), V2(c + a - 0.35, y + 0.5), V2(c - a + 0.35, y + 0.5)], 0, 0.3);
    K.chimney(X(463), Z(369), 1.7, 0.8, R - 0.1, R + 2.2, 3); }
  { const F = K.face(385, 818, 541, 818), c = F.L / 2; lo(F, { q0: 1, pts: [V2(0, -1.5), V2(F.L, -1.5), V2(F.L, E), ...K.crow(F, c, E, F.L / 2 - 0.05, R + 0.45, 11), V2(0, E)] }); }
  { const F = K.face(541, 387, 541, 362); lo(F); }
  { const F = K.face(385, 362, 385, 530); F.window(F.u(428), 1.2, wpx(33), 1.9, { lit: false }); F.window(F.u(512), 1.2, 0.95, 1.9, { lit: true, cols: 1 }); lo(F, { q0: 1 }); }
  { const F = K.face(385, 655, 385, 818); for (const [p, w] of [[669, 0.85], [752, 0.95]]) { const u = F.u(p), h = headPts(u, 0, w, 2.1); F.holes.push(h); F.reveal(D, h, 0, -0.25); F.rybats(u, 0, w, 2.1, 'flat', { sill: false }); F.glass(surface('planks', { color: '#56665c', scale: 0.7 }), h, -0.2); } lo(F, { q1: 1 }); }
  { const F = K.face(368, 530, 368, 653), c = F.L / 2; F.window(F.u(590), 1.15, wpx(36), 1.95, { lit: true }); lo(F, { q0: 1, q1: 1, pts: [V2(0, -1.5), V2(F.L, -1.5), V2(F.L, E), ...K.crow(F, c, E, F.L / 2 - 0.05, R + 0.3, 10), V2(0, E)] }); K.chimney(X(374), Z(591), 0.8, 1.2, R - 0.2, R + 2.2, 2); }
  for (const [a, b] of [[[385, 530], [368, 530]], [[368, 653], [385, 653]]]) { const F = K.face(...a, ...b); F.rect(St, 0, -1.5, F.L, E); }
  K.roof('z', Z(366), Z(366), Z(814), Z(814), X(469), wpx(85), wpx(85), E, R);
  K.roof('x', X(371), X(371), X(469), X(469), Z(591), wpx(63), wpx(63), E, R - 0.02);
  // covered walk: two stone columns along the court
  { const F = K.face(499, 800, 499, 591); F.rect(St, 0, 0, F.L, E); }
  { const F = K.face(499, 592, 499, 800); for (const p of [669, 752]) { const u = F.u(p), h = headPts(u, 0.02, 0.95, 2.1); F.holes.push(h); F.reveal(D, h, 0, -0.2); F.rybats(u, 0.02, 0.95, 2.1, 'flat', { sill: false }); F.glass(surface('planks', { color: '#56665c', scale: 0.7 }), h, -0.15); } F.rect(St, 0, 0, F.L, E); F.box(D, 0, F.L, E - 0.55, E - 0.05, wpx(43), wpx(54)); F.box(surface('planks', { color: '#8c7a66' }), 0, F.L, E - 0.09, E - 0.04, 0, wpx(48)); }
  for (const z of [664, 734]) { K.lathe(D, [[0.3, -0.3], [0.3, 0.14], [0.2, 0.24], [0.185, 2.9], [0.27, 3.05], [0.27, 3.25]], X(546), Z(z), 20); K.cyl(X(546), Z(z), 0.24, 0, 3.3); }
  // gate tower with its pyramid roof and arched entry from the north
  { const y = Y(806), x0 = 482, x1 = 554, z0 = 803, z1 = 878;
    const F = K.face(x0, z1, x1, z1); F.window(F.u(519), 1.5, 0.36, 1.75, { lit: false, cols: 1, big: 0.8 }); F.rect(St, 0, -1.5, F.L, y); F.quoins(0, 0.3, y - 0.2, 1); F.quoins(F.L, 0.3, y - 0.2, -1);
    const N = K.face(x0, z0, x0, z1), u = N.u(842), h = headPts(u, 0.02, 1.55, 2.9, 'round'); N.holes.push(h); N.reveal(D, h, 0, -0.5); N.rybats(u, 0.02, 1.55, 2.9, 'round', { sill: false }); N.rect(St, 0, -1.5, N.L, y); N.quoins(N.L, 0.3, y - 0.2, -1);
    const Sf = K.face(x1, z1, x1, z0); Sf.rect(St, 0, -1.5, Sf.L, y); const Ef = K.face(x1, z0, x0, z0); Ef.rect(St, 0, E - 0.4, Ef.L, y);
    for (const f of [F, N, Sf, Ef]) { f.mould(D, -0.05, f.L + 0.05, y, 0.3, 0.2); }
    for (const [a, b, c, d] of [[x0 + 12, z1 - 14, x0 + 12, 860], [x0 + 12, 824, x0 + 12, z0 + 14], [x0 + 12, z1 - 14, x1 - 12, z1 - 14], [x1 - 12, z1 - 14, x1 - 12, z0 + 14]]) { // inside faces
      const f = K.face(c, d, a, b); f.rect(St, 0, 0, f.L, y - 0.4); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, o = 5.5, P = [[x0 - o, z0 - o], [x1 + o, z0 - o], [x1 + o, z1 + o], [x0 - o, z1 + o]].map(([a, b]) => [X(a), y + 0.1, Z(b)]), T = [X(cx), Y(712), Z(cz)];
    for (let i = 0; i < 4; i++) K.slope(MAT.slate(), P[i], P[(i + 1) % 4], T, T);
    K.lathe(MAT.lead(), [[0.14, T[1] - 0.2], [0.05, T[1] + 0.1], [0.13, T[1] + 0.25], [0.05, T[1] + 0.42], [0, T[1] + 0.8]], T[0], T[2], 12);
    K.solid(x0, z1 - 14, x1, z1, -1, y); K.solid(x1 - 12, z0, x1, z1, -1, y); K.solid(x0, z0, x0 + 12, 823, -1, y); K.solid(x0, 861, x0 + 12, z1, -1, y); K.solid(x0, z0, 503, z0 + 14, -1, y); K.solid(533, z0, x1, z0 + 14, -1, y); K.solid(x0, z0, x1, z1, 3.2, y);
    K.face(503, z0 + 14, 482, z0 + 14).rect(St, 0, 0, 0.9, E); K.face(482 + 12, z0 + 14, 503, z0 + 14).rect(St, 0, 0, 0.36, y - 0.4); K.face(533, z0 + 14, x1 - 12, z0 + 14).rect(St, 0, 0, 0.38, y - 0.4); K.face(x1, z0, 533, z0).rect(St, 0, 0, 0.9, E); K.face(503, z0 + 14, 533, z0 + 14).rect(St, 0, 2.6, 1.27, y - 0.4);
    K.light(X(cx), 3.0, Z(cz), '#ffb868', 6, 9); K.lathe(K.litM, [[0.02, 2.95], [0.13, 2.8], [0.13, 2.5], [0.02, 2.4]], X(cx), Z(cz), 10); }
  // court wall with its balustrade
  { const F = K.face(554, 862, 764, 862), top = 2.55; F.rect(St, 0, -1, F.L, top); F.box(D, 0, F.L, -1, 0.32, 0, 0.09); F.mould(D, 0, F.L, top, 0.22, 0.12); K.balustrade(F, 0, F.L, top + 0.08, 0.9, 0.04, 0.3); for (let i = 1; i < 4; i++) F.box(D, F.L * i / 4 - 0.18, F.L * i / 4 + 0.18, top, top + 1.02, -0.32, 0.08);
    K.face(764, 850, 554, 850).rect(St, 0, -1, F.L, top); K.box(D, X(554), top - 0.05, Z(850), X(764), top + 0.05, Z(862)); K.solid(554, 850, 764, 862, -1, 3.5); }
  // solids: the offices are not entered
  K.solid(533, 387, 704, 591, -2, 7); K.solid(704, 387, 757, 591, -2, 1.5); K.solid(385, 357, 541, 591, -2, 7); K.solid(368, 530, 499, 653, -2, 7); K.solid(385, 640, 499, 818, -2, 7); K.solid(430, 352, 496, 362, -2, 5);
  K.solid(499, 591, 552, 803, E - 0.1, 7);
}
