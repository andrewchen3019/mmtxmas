// The outside of Mew Mew Tower, following Vancouver House's permit drawings and photographs:
//  - a 30.2 x 41.15 m plate in twelve 3.43 m bays; at street level it is cut back to a triangle by
//    the bridge ramp and the straight hypotenuse swings out until the plate is a full rectangle
//  - west:  balcony boxes two bays wide on every second floor, stepping sideways, with a glass-railed
//           terrace on each roof
//  - east:  the twisting face, a chequerboard of enclosed rooms and terraces that melts into loggias
//  - north: a flush running bond of long windows and white panels
//  - south: deep loggias behind a white running-bond screen, with copper soffits
//  - an open screen of the same bond round the roof, and the window-cleaning crane
import * as THREE from 'three';
import { glow } from '../../models.js';
import { Batch, hash, subtract, cladding, copper, railMetal, railGlass, roomGlass, roofSnow, terraceFloor, concrete } from './geo.js';

export const TW = 30.2, TD = 41.15, BAYS = 12, BAY = TD / BAYS, BAL = 1.68, FH = 2.95, SLAB = 0.3, LOBBY = 6.4, TOP = 52;
export const CEIL = FH - SLAB, VS = TD - BAL; // clear height; the glass line of the south loggias
export const yOf = (n) => (n <= 1 ? 0 : LOBBY + (n - 2) * FH);

// width of the plate at its narrow north tip, measured off the published plans (floors 10/20/28/38/48)
const TIP = [[2, 4.0], [10, 4.8], [20, 10.3], [28, 18.3], [38, 26.4], [46, TW], [60, TW]];
export function tipAt(n) {
  for (let i = 1; i < TIP.length; i++) {
    const [n0, a] = TIP[i - 1], [n1, b] = TIP[i];
    if (n <= n1) { const t = Math.max(0, (n - n0) / (n1 - n0)); return a + (b - a) * (i === 1 ? t * t : i === 5 ? 1 - (1 - t) * (1 - t) : t); }
  }
  return TW;
}
const stepAt = (n) => (TW - tipAt(n)) / (BAYS - 1);
const twisting = (n) => stepAt(n) >= 0.6;
export const outer = (n, r) => tipAt(n) + stepAt(n) * r;            // edge of the floor plate in bay r
export const isRoom = (n, r) => twisting(n) && (n + r) % 2 === 0 && r < BAYS - 1; // enclosed right to the edge
export function inner(n, r) {                                       // the glass line on the east side
  if (isRoom(n, r)) return outer(n, r) - 0.14;
  const w = outer(n, r) - BAL;
  return twisting(n) && r > 0 ? Math.min(w, outer(n, r - 1)) : w;
}
// west side: is bay r part of a balcony box on floor n, or a terrace on the roof of one?
export const westBox = (n, r) => (n % 4 === 0 ? r % 3 < 2 : n % 4 === 2 ? r % 3 > 0 : false);
export const westFloor = (n, r) => westBox(n, r) || (n > 2 && westBox(n - 1, r));

// lit rooms: mostly dark at a quarter to midnight
const litOf = (seed) => { const h = hash(seed, 5.1); return h < 0.6 ? 0 : 0.35 + 0.65 * hash(seed, 9.3); };

/** holes: [{u0,v0,u1,v1,n0,n1}] lift shafts; walk: floors with real interiors (their glass is drawn elsewhere) */
export function buildShell(B, TX, TZ, { holes = [], walk = [] } = {}) {
  const G = new Batch(TX, TZ, 30);
  const X = (u) => TX + u, Z = (v) => TZ - v;
  const white = cladding(), rail = railMetal(), glass = railGlass(), room = roomGlass(), terr = terraceFloor(), roofM = roofSnow();
  const isWalk = new Set(walk), H = FH - SLAB, SP = 0.28;
  const block = (u0, v0, u1, v1, y0, y1, occ = true, surf) => B.block(X(u0), y0, Z(v1), X(u1), y1, Z(v0), occ, surf);
  let seed = 1;
  const win = (w) => { seed += 1; return [w, H, seed * 3, litOf(seed)]; };
  const rects = (R, n) => holes.reduce((l, h) => (n < h.n0 || n > h.n1 ? l : l.flatMap((q) => subtract(q, [h.u0, h.v0, h.u1, h.v1]))), [R]);
  // glass balustrade with a top rail and slim posts, from plan point a to b
  const balustrade = (u0, v0, u1, v1, y, y0 = SP) => {
    const L = Math.hypot(u1 - u0, v1 - v0); if (L < 0.15) return;
    G.wall(glass, u0, v0, u1, v1, y + y0, y + 1.06);
    const alongV = Math.abs(v1 - v0) > Math.abs(u1 - u0), t = 0.025;
    const lo = [Math.min(u0, u1), Math.min(v0, v1)], hi = [Math.max(u0, u1), Math.max(v0, v1)];
    if (alongV) G.box(rail, lo[0] - t, lo[1], y + 1.05, hi[0] + t, hi[1], y + 1.1); else G.box(rail, lo[0], lo[1] - t, y + 1.05, hi[0], hi[1] + t, y + 1.1);
    const k = Math.max(1, Math.round(L / 1.7));
    for (let i = 0; i <= k; i++) { const u = u0 + (u1 - u0) * i / k, v = v0 + (v1 - v0) * i / k; G.box(rail, u - 0.018, v - 0.018, y, u + 0.018, v + 0.018, y + 1.06, { skip: 'tb' }); }
  };

  for (let n = 2; n <= TOP; n++) {
    const y = yOf(n), ceil = y + H, real = isWalk.has(n), loggia = !twisting(n);
    const solid = real || isWalk.has(n - 1) || n === 2;
    const sof = (k) => copper(hash(n, k) < 0.42);
    const slab = (u0, v0, u1, v1, bottom, top = terr) => {
      for (const [a, b, c, d] of rects([u0, v0, u1, v1], n)) {
        G.box(white, a, b, y - SLAB, c, d, y, { bottom, top });
        if (solid) block(a, b, c, d, y - SLAB, y, true, 'stone');
      }
    };
    // ---------------------------------------------------------- plate, east face
    for (let r = 0; r < BAYS; r++) {
      const v0 = r * BAY, v1 = v0 + BAY, w = outer(n, r), e = inner(n, r), rm = isRoom(n, r);
      const wp = r ? outer(n, r - 1) : 0, wn = r < BAYS - 1 ? outer(n, r + 1) : w;
      const vEnd = r === BAYS - 1 ? VS : v1;
      slab(BAL, v0, w, v1, sof(r));
      if (rm) {
        // a white-framed room standing out over the terrace below: French window behind a low rail
        const f = 0.36;
        G.box(white, w - 0.16, v0, y, w, v1, y + SP);
        G.box(white, w - 0.16, v0, y + SP, w, v0 + f, ceil); G.box(white, w - 0.16, v1 - f, y + SP, w, v1, ceil);
        G.box(white, w - 0.16, v0 + f, ceil - 0.1, w, v1 - f, ceil);
        G.wall(glass, w - 0.04, v0 + f, w - 0.04, v1 - f, y + SP, y + 1.06);
        G.box(rail, w - 0.06, v0 + f, y + 1.05, w - 0.01, v1 - f, y + 1.09);
        // blank flanks, down to whatever glass line the neighbours have
        const a = r ? Math.min(inner(n, r - 1), e) : 0, b = Math.min(inner(n, r + 1), e);
        if (r) G.box(white, Math.max(BAL, a - 0.02), v0, y, w - 0.16, v0 + 0.16, ceil, { skip: 'tb' });
        if (b < w - 0.2) G.box(white, b - 0.02, v1 - 0.16, y, w - 0.16, v1, ceil, { skip: 'tb' });
      } else {
        // terrace / loggia: spandrel, balustrade, and a blade wall every second bay up in the loggias
        G.box(white, w - 0.1, v0, y, w, v1, y + SP);
        balustrade(w - 0.05, v0, w - 0.05, v1, y);
        if (w - wp > 0.12 && r) { G.box(white, wp, v0, y, w - 0.1, v0 + 0.1, y + SP); balustrade(wp, v0 + 0.05, w - 0.05, v0 + 0.05, y); }
        if (!r) { G.box(white, e, 0, y, w - 0.1, 0.1, y + SP); balustrade(e, 0.05, w - 0.05, 0.05, y); }
        if (loggia && (r + (n % 2)) % 2 === 0) {
          G.box(white, e, v0 - (r ? 0.28 : 0), y, w, v0 + 0.28, ceil, { skip: 'tb' });
          if (real) block(e, v0 - 0.28, w, v0 + 0.28, y, ceil);
        }
        // returns between glass lines of neighbouring bays
        if (r && !isRoom(n, r - 1) && inner(n, r - 1) < e - 0.02) G.wall(white, inner(n, r - 1), v0, e, v0, y, ceil);
      }
      if (!real) G.wall(room, e, v0, e, vEnd, y, ceil, win(BAY));
      if (loggia && !rm && r === BAYS - 1) { G.box(white, e, v1 - 0.28, y, w, v1, ceil, { skip: 'tb' }); }
      if (r < BAYS - 1 && n < TOP && wn > w + 0.05 && !isRoom(n, r + 1) && rm) { /* open terrace beyond: its own rail closes it */ }
    }
    // ---------------------------------------------------------- west face
    for (let r = 0; r < BAYS; r++) {
      const v0 = r * BAY, v1 = v0 + BAY, box = westBox(n, r), fl = westFloor(n, r), vEnd = r === BAYS - 1 ? VS : v1;
      const has = (k) => k >= 0 && k < BAYS && westFloor(n, k), hb = (k) => k >= 0 && k < BAYS && westBox(n, k);
      if (fl) {
        slab(0, v0, BAL, v1, sof(r + 40));
        G.box(white, 0, v0, y, 0.1, v1, y + SP);
        balustrade(0.05, v1, 0.05, v0, y);
        if (!box) {
          if (!has(r - 1)) { G.box(white, 0.1, v0, y, BAL, v0 + 0.1, y + SP); balustrade(0.05, v0 + 0.05, BAL, v0 + 0.05, y); }
          if (!has(r + 1)) { G.box(white, 0.1, v1 - 0.1, y, BAL, v1, y + SP); balustrade(BAL, v1 - 0.05, 0.05, v1 - 0.05, y); }
        } else {
          const c = 0.36;
          if (!hb(r - 1)) G.box(white, 0, v0, y, BAL, v0 + c, ceil, { skip: 'tb' });
          if (!hb(r + 1)) G.box(white, 0, v1 - c, y, BAL, v1, ceil, { skip: 'tb' });
        }
        if (real) {
          block(-0.05, v0, 0.12, v1, y, ceil, false);
          if (!has(r - 1)) block(0, v0 - 0.02, BAL, v0 + 0.12, y, ceil, false);
          if (!has(r + 1)) block(0, v1 - 0.12, BAL, v1 + 0.02, y, ceil, false);
        }
      }
      // the lid of a box when nothing stands on it
      if (box && !westFloor(n + 1, r)) G.box(white, 0, v0, ceil, BAL, v1, ceil + SLAB, { bottom: sof(r + 40) });
      if (!box) { // flush white bands and piers between the boxes
        G.box(white, BAL - 0.12, v0, y - SLAB, BAL, v1, y + (fl ? 0.02 : SP), { skip: 'e' });
        G.box(white, BAL - 0.12, v0, y, BAL, v0 + 0.55, ceil, { skip: 'etb' });
      }
      if (!real) G.wall(room, BAL, vEnd, BAL, v0, y, ceil, win(BAY));
    }
    // ---------------------------------------------------------- north face: flush running bond
    {
      const w = isRoom(n, 0) ? outer(n, 0) : inner(n, 0), M = 7.55, P = 1.9, off = n % 2 ? -M / 2 : 0;
      G.box(white, BAL - 0.12, -0.12, y - SLAB, w, 0.02, y + SP);
      for (let a = off; a < w; a += M) {
        const p0 = Math.max(BAL - 0.12, a - P / 2), p1 = Math.min(w, a + P / 2);
        if (p1 > p0 + 0.05) G.box(white, p0, -0.12, y + SP, p1, 0.02, ceil);
        const q0 = Math.max(BAL, a + P / 2), q1 = Math.min(w, a + M - P / 2);
        if (q1 > q0 + 0.05 && !real) G.wall(room, q0, 0, q1, 0, y, ceil, win(M));
      }
      G.box(white, w - 0.32, -0.12, y + SP, w, 0.1, ceil);
      G.box(white, BAL - 0.12, -0.12, y + SP, BAL + 0.3, 0.02, ceil);
    }
    // ---------------------------------------------------------- south face: loggias behind a white screen
    {
      const w = outer(n, BAYS - 1), M = w / 4, P = 1.6, off = n % 2 ? -M / 2 : 0;
      G.box(white, 0, TD - 0.1, y - (westFloor(n, 11) ? 0 : SLAB), w, TD, y + SP);
      balustrade(w - 0.1, TD - 0.05, 0.1, TD - 0.05, y);
      for (let k = 0; k <= 5; k++) {
        const c = off + k * M, p0 = Math.max(0, c - P / 2), p1 = Math.min(w, c + P / 2);
        if (p1 > p0 + 0.05) { G.box(white, p0, TD - 0.22, y, p1, TD, ceil, { skip: 'tb' }); if (real) block(p0, TD - 0.22, p1, TD, y, ceil, false); }
      }
      if (!westFloor(n, 11)) {
        slab(0, VS, BAL, TD, sof(77)); G.box(white, 0, VS, y, 0.1, TD, y + SP); balustrade(0.05, TD, 0.05, VS, y);
        G.box(white, 0.1, VS, y, BAL, VS + 0.1, y + SP); balustrade(0.05, VS + 0.05, BAL, VS + 0.05, y); // and round the corner, back to the glass
        if (real) block(0, VS - 0.02, BAL, VS + 0.12, y, ceil, false);
      }
      if (!real) for (let k = 0; k < 8; k++) { const a = BAL + k * (inner(n, 11) - BAL) / 8, b = BAL + (k + 1) * (inner(n, 11) - BAL) / 8; G.wall(room, b, VS, a, VS, y, ceil, win(b - a)); }
      if (real) {
        block(0, TD - 0.1, w, TD + 0.05, y, ceil, false);
        block(-0.05, VS, 0.12, TD, y, ceil, false);
        for (let r = 0; r < BAYS; r++) { // terraces: an invisible wall on the rail so nobody hops off
          if (isRoom(n, r)) continue;
          block(outer(n, r) - 0.12, r * BAY, outer(n, r) + 0.05, (r + 1) * BAY, y, ceil, false);
          block(r ? outer(n, r - 1) - 0.1 : inner(n, 0), r * BAY - 0.04, outer(n, r), r * BAY + 0.12, y, ceil, false);
        }
      }
    }
  }
  // the tower is out of reach between the floors you can visit: coarse blockers keep the camera outside
  const stops = [2, ...walk, TOP + 1];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i] + (i ? 1 : 0), b = stops[i + 1] - 1;
    for (let n = a; n <= b; n += 3) for (let r = 0; r < BAYS; r++) {
      for (const [p, q, c, d] of holes.reduce((l, h) => l.flatMap((R) => subtract(R, [h.u0, h.v0, h.u1, h.v1])), [[BAL, r * BAY, inner(n, r), Math.min(VS, (r + 1) * BAY)]])) {
        block(p, q, c, d, yOf(n), yOf(Math.min(b + 1, n + 3)) - SLAB);
      }
    }
  }

  // ------------------------------------------------------------------ roof and crown
  const yR = yOf(TOP + 1), CH = 3.3;
  G.box(white, 0, 0, yR - SLAB, TW, TD, yR, { top: roofM, bottom: copper() });
  const screen = (along, fixed, len) => { // open running-bond screen
    const put = (a, b, y0, y1) => (along === 'u' ? G.box(white, a, fixed, y0, b, fixed + 0.4, y1) : G.box(white, fixed, a, y0, fixed + 0.4, b, y1));
    put(0, len, yR, yR + 0.45); put(0, len, yR + CH - 0.4, yR + CH);
    const M = len / (along === 'u' ? 4 : 6);
    for (let k = 0; k <= len / M + 0.1; k++) put(Math.max(0, k * M - 0.7), Math.min(len, k * M + 0.7), yR + 0.45, yR + CH - 0.4);
    if (along === 'u') G.wall(glass, 0, fixed + 0.2, len, fixed + 0.2, yR + 0.45, yR + CH - 0.4); else G.wall(glass, fixed + 0.2, 0, fixed + 0.2, len, yR + 0.45, yR + CH - 0.4);
  };
  screen('u', 0, TW); screen('u', TD - 0.4, TW); screen('v', 0, TD); screen('v', TW - 0.4, TD);
  // plant room, cooling units, and the window-cleaning crane reaching over the parapet
  const conc = concrete('#9a9c9e');
  G.box(conc, 8.1, 19, yR, 17.2, 34, yR + 3.6, { top: roofM });
  for (let k = 0; k < 4; k++) G.box(railMetal(), 20, 6 + k * 4, yR, 23.2, 8.8 + k * 4, yR + 2.1);
  G.flush(B);
  const crane = new THREE.Group(); crane.position.set(X(6), yR, Z(9));
  const add = (w, h, d, x, y, z, rz = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rail); m.position.set(x, y, z); m.rotation.z = rz; crane.add(m); };
  add(2.6, 1.2, 2, 0, 0.7, 0); add(0.7, 3.6, 0.7, 0, 3, 0); add(9.5, 0.45, 0.5, -3.6, 5.2, 0, -0.09); add(0.3, 1.6, 0.3, -8.1, 5.0, 0); add(2.2, 0.9, 1.1, 1.8, 4.9, 0);
  crane.rotation.y = -0.35; B.scene.add(crane);
  for (const [u, v] of [[0.3, 0.3], [TW - 0.3, 0.3], [0.3, TD - 0.3], [TW - 0.3, TD - 0.3]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), glow('#ff2020', 10)); b.position.set(X(u), yR + CH + 0.3, Z(v)); B.scene.add(b);
  }
  // a star of lights on the crown, as every tower in Animal Land has at Christmas
  const star = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.08, 6, 5), glow('#ffd040', 8));
  star.position.set(X(12.6), yR + 7, Z(26)); star.rotation.y = Math.PI / 5; B.scene.add(star);
}
