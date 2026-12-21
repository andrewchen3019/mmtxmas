// Pika's Castle: a Scottish-baronial castle modelled on Balintore Castle (Angus, 1859–60), after
// the 2007 measured survey (principal floor plan, west/south/east/north elevations) and photos.
//
// Local frame (metres): x runs north (-) to south (+) along the entrance front, z runs from the
// back (east, -) to the entrance front (west, +). y = 0 is the ground at the castle.
// The principal floor is walkable; upper floors, attics and the kitchen wing are solid.
import * as THREE from 'three';
import { glow, mat } from '../models.js';
import { surface } from '../materials.js';
import { cylCollider } from '../collide.js';
import { sofa, table, fireplace, rug, shelf, bed, presentPile, wreath, M, roundedBox } from './common.js';

export const PF = 0.9;          // principal floor level above the ground
const E = 9.8;                  // eaves of the main block
const RIDGE = 15.4;
const CEIL = PF + 4.4;          // ceiling of ordinary rooms
const HALL_CEIL = PF + 8.2;     // the double-height great hall

export function buildCastle(B, ox, oy, oz) {
  const W = (x, z) => [ox + x, oz + z];
  const stone = surface('ashlar', { color: '#c99c84', scale: 2.6, snow: 0.7, sparkle: 0.6 });
  const dress = surface('ashlar', { color: '#e0c2a8', scale: 1.6, snow: 0.9, sparkle: 0.6 });
  const slate = surface('slate', { color: '#7d8590', snow: 1.6, sparkle: 1, scale: 1.8 });
  const lead = surface('metal', { color: '#6f767c', metalness: 0.5, roughness: 0.8, snow: 1.2 });
  const plaster = surface('plaster', { color: '#efe8dc' });
  const hallPlaster = surface('plaster', { color: '#f3ede2' });
  const oak = surface('planks', { color: '#9a6a44', scale: 1.4, physical: { clearcoat: 0.6, clearcoatRoughness: 0.25 } });
  const flags = surface('pavers', { color: '#cfc6b8', scale: 2.4, physical: { clearcoat: 0.3 } });

  // ---------------------------------------------------------------- primitives in local coords
  const box = (x0, y0, z0, x1, y1, z1, m, o = {}) => {
    const [cx, cz] = W((x0 + x1) / 2, (z0 + z1) / 2);
    return B.box(cx, oy + y0, cz, x1 - x0, y1 - y0, z1 - z0, m, o);
  };
  const deco = (geo, m, x, y, z, ry = 0, shadow = true) => {
    const me = new THREE.Mesh(geo, m);
    const [wx, wz] = W(x, z);
    me.position.set(wx, oy + y, wz); me.rotation.y = ry;
    me.castShadow = shadow; me.receiveShadow = true;
    B.scene.add(me);
    return me;
  };
  // axis-aligned wall from (x0,z0) to (x1,z1) (one of them equal), with openings [a, b, bottom, top]
  const wall = (x0, z0, x1, z1, y0, y1, t, m, gaps = []) => {
    const alongX = z0 === z1;
    const a0 = alongX ? Math.min(x0, x1) : Math.min(z0, z1), a1 = alongX ? Math.max(x0, x1) : Math.max(z0, z1);
    const seg = (a, b, ya, yb) => {
      if (b - a < 0.01 || yb - ya < 0.01) return;
      if (alongX) box(a, ya, z0 - t / 2, b, yb, z0 + t / 2, m);
      else box(x0 - t / 2, ya, a, x0 + t / 2, yb, b, m);
    };
    let s = a0;
    for (const [a, b, bot, top] of [...gaps].sort((p, q) => p[0] - q[0])) {
      seg(s, a, y0, y1);
      seg(a, b, y0, bot);   // sill / threshold
      seg(a, b, top, y1);   // lintel and wall above
      s = b;
    }
    seg(s, a1, y0, y1);
  };

  // ---------------------------------------------------------------- windows
  const glassLit = new THREE.MeshStandardMaterial({ color: '#2a1a0c', emissive: '#ffb45e', emissiveIntensity: 2.2, roughness: 0.15 });
  const glassDark = new THREE.MeshPhysicalMaterial({ color: '#0d1626', roughness: 0.05, metalness: 0.2, clearcoat: 1, emissive: '#18243a', emissiveIntensity: 0.4 });
  const glassIn = new THREE.MeshStandardMaterial({ color: '#0a1220', emissive: '#3a4e78', emissiveIntensity: 0.55, roughness: 0.1 });
  const sashM = surface('planks', { color: '#f2eee6', scale: 0.6 });
  const curtainM = M.fabric('#7a1c24');
  // A sash window with a dressed-stone surround. face: 'z+','z-','x+','x-' (outward normal). u = along-wall coord.
  const windowAt = (face, plane, u, sill, w, h, { lit = Math.random() < 0.55, inside = false, wallT = 0.7, pediment = false } = {}) => {
    const n = face[1] === '+' ? 1 : -1, alongX = face[0] === 'z';
    const ry = alongX ? (n > 0 ? 0 : Math.PI) : (n > 0 ? Math.PI / 2 : -Math.PI / 2);
    const P = (off, y, du = 0) => (alongX ? [u + du, y, plane + n * off] : [plane + n * off, y, u + du]);
    const g = new THREE.PlaneGeometry(w, h);
    deco(g, lit ? glassLit : glassDark, ...P(0.02, sill + h / 2), ry, false);
    // stone architrave (lighter dressings) and projecting sill
    const fr = 0.22;
    deco(new THREE.BoxGeometry(w + 2 * fr, fr, 0.14), dress, ...P(0.06, sill + h + fr / 2), ry);
    deco(new THREE.BoxGeometry(w + 2 * fr + 0.1, 0.16, 0.26), dress, ...P(0.1, sill - 0.08), ry);
    for (const s of [-1, 1]) deco(new THREE.BoxGeometry(fr, h, 0.14), dress, ...P(0.06, sill + h / 2, s * (w / 2 + fr / 2)), ry);
    // sash bars: two sashes of four panes
    deco(new THREE.BoxGeometry(w, 0.06, 0.05), sashM, ...P(0.05, sill + h / 2), ry, false);
    deco(new THREE.BoxGeometry(0.05, h, 0.05), sashM, ...P(0.05, sill + h / 2), ry, false);
    for (const k of [0.25, 0.75]) deco(new THREE.BoxGeometry(w, 0.035, 0.04), sashM, ...P(0.05, sill + h * k), ry, false);
    if (pediment) { // a small triangular pediment over principal windows
      const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.3, 0), new THREE.Vector2(w / 2 + 0.3, 0), new THREE.Vector2(0, 0.45)]);
      deco(new THREE.ExtrudeGeometry(sh, { depth: 0.18, bevelEnabled: false }), dress, ...P(0.0, sill + h + fr), ry);
    }
    if (inside) { // the same window seen from the room, with curtains
      const back = -wallT - 0.02;
      deco(g, glassIn, ...P(back, sill + h / 2), ry + Math.PI, false);
      for (const s of [-1, 1]) deco(new THREE.BoxGeometry(0.35, h + 0.5, 0.08), curtainM, ...P(back - 0.06, sill + h / 2 + 0.1, s * (w / 2 + 0.05)), ry);
      deco(new THREE.BoxGeometry(w + 0.9, 0.12, 0.12), M.darkWood(), ...P(back - 0.08, sill + h + 0.4), ry);
    }
  };

  // ---------------------------------------------------------------- towers, turrets, roofs
  const cone = (x, z, r, y0, h, m = slate, finial = true) => {
    deco(new THREE.ConeGeometry(r, h, 28), m, x, y0 + h / 2, z);
    // bell-cast eaves: a short flared ring at the foot of the roof
    deco(new THREE.CylinderGeometry(r * 0.98, r * 1.06, 0.18, 28), m, x, y0 + 0.09, z);
    if (finial) {
      deco(new THREE.SphereGeometry(0.12, 10, 8), lead, x, y0 + h + 0.12, z);
      deco(new THREE.CylinderGeometry(0.025, 0.025, 0.9, 6), lead, x, y0 + h + 0.55, z);
    }
  };
  // round tower from the ground (or corbelled out from a wall if y0 > 0)
  const roundTower = (x, z, r, y0, y1, roofH, { corbel = y0 > 0, collide = y0 < 2 } = {}) => {
    deco(new THREE.CylinderGeometry(r, r, y1 - y0, 36), stone, x, (y0 + y1) / 2, z);
    // string courses and the moulded band under the roof
    for (const y of [PF + 4.4, PF + 8.4]) if (y > y0 + 0.5 && y < y1 - 0.5) deco(new THREE.CylinderGeometry(r + 0.06, r + 0.06, 0.18, 36), dress, x, y, z);
    deco(new THREE.CylinderGeometry(r + 0.14, r + 0.06, 0.35, 36), dress, x, y1 - 0.1, z);
    if (corbel) { // stepped corbels: the turret is carried out on rings of stone
      for (let k = 0; k < 4; k++) deco(new THREE.CylinderGeometry(r * (1 - k * 0.2), r * (1 - (k + 1) * 0.2), 0.32, 28), dress, x, y0 - 0.16 - k * 0.32, z);
    }
    // little slit windows up the tower
    for (let y = y0 + 1.6; y < y1 - 1; y += 3.4) {
      for (const a of [0, Math.PI / 2, -Math.PI / 2]) deco(new THREE.PlaneGeometry(0.32, 0.9), Math.random() < 0.4 ? glassLit : glassDark, x + Math.sin(a) * (r + 0.01), y, z + Math.cos(a) * (r + 0.01), a, false);
    }
    cone(x, z, r + 0.15, y1, roofH);
    if (collide) { const [wx, wz] = W(x, z); B.colliders.push(cylCollider(wx, wz, r, oy + y0, oy + y1, { occlude: true })); }
  };
  // pitched roof over a rectangle, ridge along x (alongX) or z
  const gableRoof = (x0, z0, x1, z1, y, h, alongX, m = slate) => {
    const span = alongX ? z1 - z0 : x1 - x0, len = alongX ? x1 - x0 : z1 - z0;
    const sh = new THREE.Shape([new THREE.Vector2(-span / 2 - 0.35, -0.05), new THREE.Vector2(span / 2 + 0.35, -0.05), new THREE.Vector2(0, h)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len / 2);
    const r = deco(g, m, (x0 + x1) / 2, y, (z0 + z1) / 2, alongX ? Math.PI / 2 : 0);
    // ridge cresting
    deco(new THREE.BoxGeometry(alongX ? len : 0.22, 0.22, alongX ? 0.22 : len), lead, (x0 + x1) / 2, y + h, (z0 + z1) / 2);
    return r;
  };
  // crow-stepped gable wall in the plane z = zc (alongX) or x = xc, filling a roof triangle
  const crowGable = (cu, plane, span, y, h, alongX, t = 0.6) => {
    const steps = 7;
    for (let i = 0; i < steps; i++) {
      const frac = i / steps;
      const halfW = (span / 2 + 0.3) * (1 - frac);
      const yb = y + h * frac, yt = y + h * (i + 1) / steps;
      if (alongX) box(cu - halfW, yb, plane - t / 2, cu + halfW, yt, plane + t / 2, stone, { collide: false });
      else box(plane - t / 2, yb, cu - halfW, plane + t / 2, yt, cu + halfW, stone, { collide: false });
      // a dressed-stone cap on each step ("corbie steps")
      const c = 0.06;
      if (alongX) box(cu - halfW - c, yt, plane - t / 2 - c, cu + halfW + c, yt + 0.12, plane + t / 2 + c, dress, { collide: false });
      else box(plane - t / 2 - c, yt, cu - halfW - c, plane + t / 2 + c, yt + 0.12, cu + halfW + c, dress, { collide: false });
    }
  };
  // a chimney stack with pots
  const chimney = (x, z, w, d, y0, y1, pots = 3) => {
    box(x - w / 2, y0, z - d / 2, x + w / 2, y1, z + d / 2, stone, { collide: false });
    box(x - w / 2 - 0.1, y1 - 0.35, z - d / 2 - 0.1, x + w / 2 + 0.1, y1, z + d / 2 + 0.1, dress, { collide: false });
    for (let i = 0; i < pots; i++) {
      const px = x - w / 2 + (i + 0.5) * (w / pots);
      deco(new THREE.CylinderGeometry(0.13, 0.16, 0.6, 10), surface('brick', { color: '#c27a5a', scale: 0.6, snow: 1 }), px, y1 + 0.3, z);
    }
  };
  // Jacobean dormer: a little gabled window with a scrolled (ogee) pediment
  const scrollShape = (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.85, 0); s.lineTo(-0.85, 0.35);
    s.bezierCurveTo(-0.95, 0.75, -0.35, 0.65, -0.45, 1.05);
    s.bezierCurveTo(-0.5, 1.35, -0.15, 1.45, 0, 1.7);
    s.bezierCurveTo(0.15, 1.45, 0.5, 1.35, 0.45, 1.05);
    s.bezierCurveTo(0.35, 0.65, 0.95, 0.75, 0.85, 0.35);
    s.lineTo(0.85, 0); s.lineTo(-0.85, 0);
    return new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2 });
  })();
  // front face of the dormer at `plane` (the wall's outer face), body reaching back into the roof
  const dormer = (u, plane, face) => {
    const n = face[1] === '+' ? 1 : -1, alongX = face[0] === 'z';
    const back = 2.4;
    const P = (off) => (alongX ? [u, plane + n * off] : [plane + n * off, u]);
    const [fx, fz] = P(0), [bx, bz] = P(-back);
    if (alongX) box(u - 0.8, E - 0.4, Math.min(fz, bz), u + 0.8, E + 1.7, Math.max(fz, bz), stone, { collide: false });
    else box(Math.min(fx, bx), E - 0.4, u - 0.8, Math.max(fx, bx), E + 1.7, u + 0.8, stone, { collide: false });
    windowAt(face, plane, u, E - 0.1, 0.8, 1.3, {});
    const ry = alongX ? (n > 0 ? 0 : Math.PI) : (n > 0 ? Math.PI / 2 : -Math.PI / 2);
    const [px, pz] = P(-0.1);
    deco(scrollShape, dress, px, E + 1.65, pz, ry);
    deco(new THREE.SphereGeometry(0.1, 8, 6), dress, px, E + 3.45, pz);
    const [rx, rz] = P(-back / 2);
    const sh = new THREE.Shape([new THREE.Vector2(-1.0, 0), new THREE.Vector2(1.0, 0), new THREE.Vector2(0, 0.9)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: back, bevelEnabled: false }); g.translate(0, 0, -back / 2);
    deco(g, slate, rx, E + 1.7, rz, alongX ? 0 : Math.PI / 2);
  };

  // ================================================================= MAIN BLOCK
  const X0 = -11.8, X1 = 11.8, Z0 = -10.0, Z1 = 8.8;
  const T = 0.7;
  // floors (the walkable principal floor) and plinth
  box(X0, -0.5, Z0, X1, PF, Z1, stone, { occlude: false, surf: 'wood' });
  box(X0 - 0.15, 0, Z0 - 0.15, X1 + 0.15, 0.55, Z1 + 0.15, dress, { collide: false });
  // entrance wing (x -11.8..-7, z 8.8..11.5) and the front range by the stair (x -7..-2.4, z 8.8..10.2)
  box(X0, -0.5, Z1 - 0.1, -7, PF, 11.5, stone, { occlude: false, surf: 'stone' });
  box(-7, -0.5, Z1 - 0.1, -2.4, PF, 10.2, stone, { occlude: false });
  // the square tower projects forward (x -2.4..3.0, z 6.8..11.6) and the round tower beside it
  box(-2.4, -0.5, Z1 - 0.1, 3.0, PF, 11.6, stone, { occlude: false, surf: 'wood' });

  // ---- outer walls, full height to the eaves (doors and openings at principal-floor level)
  const D = (a, b) => [a, b, PF, PF + 2.6];
  wall(X0, Z0 + T / 2, X1, Z0 + T / 2, 0, E, T, stone);                                   // back (east)
  wall(X1 - T / 2, Z0, X1 - T / 2, Z1, 0, E, T, stone, [[-2.3, 1.4, PF, PF + 3.6]]);     // south, open to the bay window
  wall(X0 + T / 2, Z0, X0 + T / 2, 11.5, 0, E, T, stone, [[0.0, 1.4, PF, PF + 2.5]]);    // north, door to the kitchen court
  // front (west): entrance wing front + returns, stair range, tower, then the drawing-room front
  wall(X0, 11.5 - T / 2, -7, 11.5 - T / 2, 0, E, T, stone, [[-9.9, -8.5, PF, PF + 2.7]]);
  wall(-7 + T / 2, 10.2, -7 + T / 2, 11.5, 0, E, T, stone);
  wall(-7, 10.2 - T / 2, -2.4, 10.2 - T / 2, 0, E, T, stone);
  wall(3.0, Z1 - T / 2, X1, Z1 - T / 2, 0, E, T, stone);
  // tower: walls rise to 15.6 with an overhanging corbelled parapet
  const TW = [-2.4, 6.8, 3.0, 11.6], TH = 15.6;
  wall(TW[0], TW[3] - 0.25, TW[2], TW[3] - 0.25, 0, TH, 0.5, stone);
  wall(TW[0] + 0.25, 10.2, TW[0] + 0.25, TW[3], 0, TH, 0.5, stone);
  wall(TW[2] - 0.25, Z1, TW[2] - 0.25, TW[3], 0, TH, 0.5, stone);
  box(TW[0], E, TW[1], TW[2], TH, Z1, stone, { collide: false });      // the tower above the roof
  box(TW[0] - 0.25, TH, TW[1] - 0.25, TW[2] + 0.25, TH + 0.4, TW[3] + 0.25, dress, { collide: false }); // corbel table
  for (let i = 0; i < 10; i++) { // corbels under the parapet
    const u = TW[0] + 0.3 + i * (TW[2] - TW[0] - 0.6) / 9;
    box(u - 0.12, TH - 0.5, TW[3] - 0.05, u + 0.12, TH, TW[3] + 0.25, dress, { collide: false });
  }
  // balustraded parapet
  for (const [a, b, c, d] of [[TW[0] - 0.25, TW[3], TW[2] + 0.25, TW[3] + 0.25], [TW[0] - 0.25, TW[1] - 0.25, TW[2] + 0.25, TW[1]], [TW[0] - 0.25, TW[1], TW[0], TW[3]], [TW[2], TW[1], TW[2] + 0.25, TW[3]]]) {
    box(a, TH + 1.0, b, c, TH + 1.2, d, dress, { collide: false });
  }
  for (let u = TW[0]; u <= TW[2]; u += 0.36) deco(new THREE.CylinderGeometry(0.07, 0.09, 0.6, 8), dress, u, TH + 0.7, TW[3] + 0.12);
  // bartizans: corbelled round turrets at the tower's corners, with candle-snuffer roofs
  roundTower(TW[0] - 0.1, TW[3] + 0.1, 0.75, 12.6, TH + 1.4, 3.0);
  roundTower(TW[2] + 0.1, TW[3] + 0.1, 0.75, 12.6, TH + 1.4, 3.0);
  // the taller stair turret behind, carrying the weathervane
  roundTower(TW[0] + 0.2, TW[1] + 0.4, 1.05, E - 0.5, TH + 2.6, 4.4);
  // big mullioned stair window on the tower front, and windows up its face
  windowAt('z+', TW[3], 0.3, PF + 1.0, 1.6, 2.6, { lit: true, pediment: true });
  windowAt('z+', TW[3], 0.3, PF + 5.4, 1.1, 1.9, {});
  windowAt('z+', TW[3], 0.3, 11.0, 1.0, 1.6, {});
  // round tower (drawing-room tower) at the front, south of the square tower
  roundTower(5.4, 10.6, 2.0, 0, 13.0, 6.2);
  // the round towers at the corners of the main block
  roundTower(X1 + 0.4, 9.9, 1.7, 0, 12.4, 5.4);
  roundTower(X1, Z0 - 0.4, 1.6, 0, 12.0, 5.0);
  roundTower(X0 + 0.4, Z0 - 0.4, 1.3, 0, 11.0, 4.4);
  // corbelled turrets flanking the entrance gable
  roundTower(X0 - 0.1, 11.6, 0.7, 7.2, 10.6, 2.8);
  roundTower(-6.9, 11.6, 0.7, 7.2, 10.6, 2.8);
  // string courses round the main block
  for (const y of [PF + 4.4, PF + 8.4]) {
    box(X0 - 0.1, y - 0.1, Z0 - 0.1, X1 + 0.1, y + 0.1, Z0 + 0.05, dress, { collide: false });
    box(X1 - 0.05, y - 0.1, Z0, X1 + 0.1, y + 0.1, Z1, dress, { collide: false });
    box(3.0, y - 0.1, Z1 - 0.05, X1, y + 0.1, Z1 + 0.1, dress, { collide: false });
  }
  // eaves cornice
  box(X0 - 0.25, E - 0.25, Z0 - 0.25, X1 + 0.25, E, Z1 + 0.25, dress, { collide: false });

  // ---- roofs
  gableRoof(X0, Z0, X1, Z1, E, RIDGE - E, true);
  crowGable(-0.6, X1 + 0, Z1 - Z0, E, RIDGE - E, false);     // south gable end
  crowGable(-0.6, X0, Z1 - Z0, E, RIDGE - E, false);         // north gable end
  // entrance wing: crow-stepped gable to the front
  gableRoof(X0, 8.6, -7, 11.5, E, 3.6, false);
  crowGable(-9.4, 11.5, 4.8, E, 3.6, true);
  windowAt('z+', 11.5, -9.4, PF + 5.4, 0.9, 1.6, {});
  windowAt('z+', 11.5, -9.4, E + 0.6, 0.7, 1.1, {});
  // dormers: two on the front, four on the back (east), like the survey elevations
  dormer(-4.8, 10.2, 'z+');
  dormer(8.6, Z1, 'z+');
  for (const u of [-8.5, -3.2, 2.0, 7.2]) dormer(u, Z0, 'z-');
  // chimney stacks along the ridge and gables
  chimney(-6.5, -0.6, 2.4, 1.0, RIDGE - 1.6, RIDGE + 1.8, 4);
  chimney(-1.2, -2.0, 1.6, 0.9, RIDGE - 1.6, RIDGE + 1.6, 3);
  chimney(4.6, -0.6, 2.4, 1.0, RIDGE - 1.6, RIDGE + 1.8, 4);
  chimney(X1 - 0.2, -4.6, 0.8, 1.2, E, RIDGE + 1.2, 2);
  chimney(X0 + 0.2, 3.4, 0.8, 1.2, E, RIDGE + 1.0, 2);
  // weathervane on the stair turret
  const vy = TH + 2.6 + 4.4 + 0.9;
  deco(new THREE.BoxGeometry(0.9, 0.04, 0.04), lead, TW[0] + 0.2, vy, TW[1] + 0.4);
  deco(new THREE.ConeGeometry(0.08, 0.3, 4), lead, TW[0] + 0.65, vy, TW[1] + 0.4, 0).rotation.z = -Math.PI / 2;

  // ---- south canted bay window (drawing room), two storeys with a balustrade on top
  {
    const bz0 = -2.7, bz1 = 1.8, bx = X1 + 1.5;
    box(X1, -0.5, bz0 + 0.6, bx, PF, bz1 - 0.6, stone, { occlude: false, surf: 'wood' });
    wall(bx - 0.3, bz0 + 0.6, bx - 0.3, bz1 - 0.6, 0, PF + 8.4, 0.6, stone);
    // the two canted cheeks of the bay
    for (const [zz, a] of [[bz0 + 0.3, -Math.PI / 4], [bz1 - 0.3, Math.PI / 4]]) {
      const [cx, cz] = W(X1 + 0.75, zz);
      B.box(cx, oy, cz, 0.9, PF + 8.4, 0.9, stone, { rotY: a });
    }
    box(X1, PF + 8.4, bz0, bx + 0.1, PF + 8.7, bz1, dress, { collide: false });
    for (let u = bz0 + 0.3; u < bz1 - 0.2; u += 0.35) deco(new THREE.CylinderGeometry(0.06, 0.08, 0.6, 8), dress, bx - 0.1, PF + 9.0, u);
    windowAt('x+', bx, -0.45, PF + 0.7, 1.4, 2.8, { lit: true, inside: true, wallT: 0.6 });
    windowAt('x+', bx, -0.45, PF + 5.2, 1.2, 2.2, {});
  }

  // ---- front windows and doorway
  windowAt('z+', 10.2, -4.8, PF + 1.0, 1.1, 2.4, { inside: true, pediment: true, lit: true });
  windowAt('z+', 10.2, -4.8, PF + 5.2, 1.0, 2.0, {});
  windowAt('z+', Z1, 9.4, PF + 1.0, 1.2, 2.6, { inside: true, pediment: true });
  windowAt('z+', Z1, 9.4, PF + 5.2, 1.0, 2.0, {});
  for (const u of [-9.0, -5.6, -2.2, 1.2, 4.6, 8.4]) {
    windowAt('z-', Z0, u, PF + 1.0, 1.1, 2.4, { inside: true, lit: u > 0 });
    windowAt('z-', Z0, u, PF + 5.2, 1.0, 2.0, {});
    windowAt('z-', Z0, u, 0.1, 0.9, 0.6, { lit: false });
  }
  for (const u of [-7.0, 5.6]) {
    windowAt('x+', X1, u, PF + 1.0, 1.1, 2.4, { inside: true, lit: true });
    windowAt('x+', X1, u, PF + 5.2, 1.0, 2.0, {});
  }
  for (const u of [-6.0, -2.6, 4.2, 7.2]) windowAt('x-', X0, u, PF + 5.2, 1.0, 2.0, {});
  windowAt('x-', X0, 4.2, PF + 1.0, 1.0, 2.2, { inside: true });

  // the Jacobean doorway: pilasters, entablature, a scrolled crest with a carved plaque
  {
    const dz = 11.5, cxp = -9.2;
    for (const s of [-1, 1]) {
      box(cxp + s * 1.05 - 0.2, 0.3, dz - 0.05, cxp + s * 1.05 + 0.2, 3.9, dz + 0.35, dress, { collide: false });
      deco(new THREE.CylinderGeometry(0.12, 0.14, 3.0, 12), dress, cxp + s * 1.05, 2.0, dz + 0.42);
    }
    box(cxp - 1.35, 3.9, dz - 0.05, cxp + 1.35, 4.35, dz + 0.45, dress, { collide: false });
    deco(scrollShape, dress, cxp, 4.35, dz + 0.1).scale.set(1.3, 1.1, 1);
    // name plaque
    const c = document.createElement('canvas'); c.width = 512; c.height = 160;
    const g = c.getContext('2d');
    g.fillStyle = '#d8b898'; g.fillRect(0, 0, 512, 160);
    g.strokeStyle = '#8a6a50'; g.lineWidth = 8; g.strokeRect(10, 10, 492, 140);
    g.fillStyle = '#5a3a26'; g.font = 'italic bold 66px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText("Pika's Castle", 256, 84);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
    deco(new THREE.PlaneGeometry(1.9, 0.6), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.9 }), cxp, 4.9, dz + 0.37, 0, false);
    // round-arched double doors, standing open
    const doorM = surface('planks', { color: '#6a3f22', scale: 0.8, physical: { clearcoat: 0.4 } });
    for (const s of [-1, 1]) {
      const leaf = deco(new THREE.BoxGeometry(0.7, 2.6, 0.09), doorM, cxp + s * 1.15, PF + 1.3, dz - 0.15, s * 1.2);
      leaf.position.x += 0; // swung open against the reveals
    }
    deco(new THREE.TorusGeometry(0.72, 0.12, 8, 20, Math.PI), dress, cxp, PF + 2.6, dz + 0.36);
    wreath(B, ox + cxp, oy + 3.55, oz + dz + 0.5);
    // steps up to the door
    for (let i = 0; i < 3; i++) box(cxp - 1.4 - (2 - i) * 0.3, 0, dz + (3 - i) * 0.4 - 0.4, cxp + 1.4 + (2 - i) * 0.3, (i + 1) * 0.3, dz + (3 - i) * 0.4, dress, { occlude: false, surf: 'stone' });
    // lanterns either side
    for (const s of [-1, 1]) {
      deco(new THREE.BoxGeometry(0.22, 0.36, 0.22), new THREE.MeshStandardMaterial({ color: '#fff0d0', emissive: '#ffb060', emissiveIntensity: 4 }), cxp + s * 1.65, 3.0, dz + 0.4, 0, false);
      const l = new THREE.PointLight('#ffb060', 7, 9, 1.6); const [lx, lz] = W(cxp + s * 1.65, dz + 0.9); l.position.set(lx, oy + 3.0, lz); B.scene.add(l);
    }
    B.lights(new THREE.Vector3(ox + X0, oy + E - 0.4, oz + 11.6), new THREE.Vector3(ox - 7, oy + E - 0.4, oz + 11.6), 20, 0.4);
  }

  // ================================================================= KITCHEN WING (solid)
  {
    const KX0 = -28.5, KZ0 = -10.6, KZ1 = 11.2, KE = 6.0;
    // north range
    box(KX0, 0, KZ0, X0, KE, -1.2, stone);
    gableRoof(KX0, KZ0, X0, -1.2, KE, 3.4, true);
    crowGable(-5.9, KX0, 9.4, KE, 3.4, false);
    // west range
    box(KX0, 0, -1.2, -20.8, KE, KZ1, stone);
    gableRoof(KX0, -1.2, -20.8, KZ1, KE, 3.0, false);
    crowGable(-24.65, KZ1, 7.7, KE, 3.0, true);
    box(KX0 - 0.1, KE - 0.2, KZ0 - 0.1, X0, KE, KZ1 + 0.1, dress, { collide: false });
    // courtyard wall to the front, with an arched gateway
    wall(-20.8, KZ1 - 0.3, X0, KZ1 - 0.3, 0, 3.2, 0.5, stone, [[-17.2, -15.4, 0, 2.6]]);
    deco(new THREE.TorusGeometry(0.9, 0.18, 8, 16, Math.PI), dress, -16.3, 2.6, KZ1 - 0.05);
    // the little conical-roofed lodge tower at the wing's front corner (seen on the west elevation)
    roundTower(-20.4, KZ1 + 0.4, 1.4, 0, 5.2, 4.0);
    chimney(-24.6, -6, 1.6, 0.8, KE + 2.0, KE + 4.6, 3);
    chimney(-15, -6, 1.6, 0.8, KE + 2.0, KE + 4.2, 3);
    for (const u of [-26.5, -23.0]) windowAt('z+', KZ1, u, 1.6, 0.9, 1.6, {});
    for (const u of [-18.5, -15.5, -13.2]) windowAt('z+', -1.2, u, 1.4, 0.9, 1.6, { lit: true });
    for (const u of [2, 6]) windowAt('x+', -20.8, u, 1.4, 0.9, 1.6, { lit: u > 3 });
    for (const u of [-26, -22, -17, -14]) windowAt('z-', KZ0, u, 1.4, 0.9, 1.6, {});
    // a kitchen door into the court and a log pile
    deco(new THREE.BoxGeometry(1.1, 2.2, 0.08), surface('planks', { color: '#4e3424', scale: 0.8 }), -16.8, 1.1, -1.15, 0, false);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 4 - (i % 2); j++) {
      deco(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 8), surface('bark', { object: true, scale: 0.3 }), -19.6 + j * 0.3 + (i % 2) * 0.15, 0.15 + i * 0.26, -0.3).rotation.z = Math.PI / 2;
    }
    const [wx, wz] = W(-18.8, -0.3); B.block(wx - 0.8, oy, wz - 0.4, wx + 0.8, oy + 1.4, wz + 0.4, false, 'wood');
  }

  // ================================================================= INTERIOR (principal floor)
  const y0 = PF, iw = 0.35;
  const IW = (x0, z0, x1, z1, gaps = [], top = CEIL, m = plaster) => wall(x0, z0, x1, z1, y0, top, iw, m, gaps.map(([a, b]) => [a, b, y0, y0 + 2.5]));
  // rooms (see header): stair hall, entrance hall, front corridor, great hall, drawing room, north corridor, library, morning room, dining room
  IW(-11.45, 5.4, -7.2, 5.4, [[-9.9, -8.6]]);           // entrance hall / stair hall
  IW(-7.2, -2.6, -7.2, 6.6, [[0.8, 2.4]], HALL_CEIL);    // stair hall / great hall
  IW(-7.2, 6.6, 4.4, 6.6, [[-1.4, 0.6]], HALL_CEIL);     // great hall / front corridor
  IW(4.4, -2.6, 4.4, 8.45, [[1.4, 3.0], [7.0, 8.2]], HALL_CEIL); // great hall / drawing room ; corridor / drawing room
  IW(-11.45, -2.6, 11.45, -2.6, [[-9.1, -7.7], [-2.2, -0.6], [7.2, 8.8]], HALL_CEIL); // north side of hall
  IW(-11.45, -4.6, 11.45, -4.6, [[-8.2, -6.8], [-1.6, -0.2], [5.4, 6.8]]); // north rooms
  IW(-4.4, -9.65, -4.4, -4.6);
  IW(2.0, -9.65, 2.0, -4.6);
  // ceilings (solid above) and the great hall's lofty ceiling
  box(X0, CEIL, Z0, -7.2, CEIL + 0.5, 11.5, plaster);
  box(-7.2, CEIL, 6.6, 3.0, CEIL + 0.5, 11.6, plaster);
  box(4.4, CEIL, -2.6, X1, CEIL + 0.5, Z1, plaster);
  box(X0, CEIL, Z0, X1, CEIL + 0.5, -2.6, plaster);
  box(-7.2, HALL_CEIL, -2.6, 4.4, HALL_CEIL + 0.5, 6.6, hallPlaster);
  // coffered ceiling beams in the great hall
  for (let x = -6.2; x < 4; x += 2.1) box(x - 0.12, HALL_CEIL - 0.3, -2.6, x + 0.12, HALL_CEIL, 6.6, surface('plaster', { color: '#ffffff' }), { collide: false });
  for (let z = -1.5; z < 6.4; z += 2.1) box(-7.2, HALL_CEIL - 0.3, z - 0.12, 4.4, HALL_CEIL, z + 0.12, surface('plaster', { color: '#ffffff' }), { collide: false });
  // gilded picture rail and dado moulding
  const gilt = new THREE.MeshPhysicalMaterial({ color: '#b8893c', metalness: 0.9, roughness: 0.35 });
  for (const [a, b, c, d] of [[-7.0, -2.4, 4.2, -2.3], [-7.0, 6.3, 4.2, 6.4], [-7.0, -2.4, -6.9, 6.4], [4.1, -2.4, 4.2, 6.4]]) {
    box(a, y0 + 4.6, b, c, y0 + 4.72, d, gilt, { collide: false });
    box(a, y0 + 1.0, b, c, y0 + 1.08, d, gilt, { collide: false });
    box(a, HALL_CEIL - 0.5, b, c, HALL_CEIL - 0.4, d, gilt, { collide: false });
  }
  // clerestory windows high up in the great hall (as in the restored hall photos)
  for (const u of [-4.8, -1.4, 2.0]) {
    deco(new THREE.PlaneGeometry(1.2, 2.2), glassIn, u, PF + 5.8, -2.4, 0, false);
    box(u - 0.7, PF + 4.65, -2.42, u + 0.7, PF + 4.75, -2.3, gilt, { collide: false });
  }
  // floors: oak boards, flagstones in the halls
  const floorPlane = (x0, z0, x1, z1, m) => { const me = deco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m, (x0 + x1) / 2, PF + 0.012, (z0 + z1) / 2, 0, false); me.rotation.x = -Math.PI / 2; };
  floorPlane(X0 + 0.35, 5.4, -7.2, 11.1, flags);
  floorPlane(X0 + 0.35, -2.6, -7.2, 5.4, flags);
  floorPlane(-7.2, 6.6, 4.4, 8.45, flags);
  floorPlane(-2.0, 8.45, 2.6, 11.3, flags);
  floorPlane(-7.2, -2.6, 4.4, 6.6, oak);
  floorPlane(4.4, -2.6, 11.45, 8.45, oak);
  floorPlane(X0 + 0.35, -9.65, X1 - 0.35, -2.6, oak);
  B.zone(...W(X0, -2.6), ...W(-7.2, 11.5), 'stone', oy + PF - 0.2, oy + PF + 1);
  B.zone(...W(-7.2, 6.6), ...W(4.4, 11.6), 'stone', oy + PF - 0.2, oy + PF + 1);
  // ---- great hall furnishings: Persian rug, yellow velvet chairs, centre table, fireplace, stag heads, chandelier
  const F = new (B.constructor)();
  rug(F, -1.4, 2.0, 7, 5, '#a0302a');
  table(F, -1.4, 2.4, 2.4, 1.1);
  for (const [x, z, r] of [[-4.2, 0.6, 0.9], [-4.4, 2.6, 1.6], [-3.6, 4.4, 2.3], [1.2, 0.2, -0.8], [1.6, 4.4, -2.3]]) sofa(F, x, z, r, '#c8a030');
  fireplace(F, -6.6, 2.0, Math.PI / 2);
  shelf(F, 3.8, -1.6, -Math.PI / 2);
  // stair hall: the grand staircase climbing to the first floor (blocked by a rope at the landing)
  for (let i = 0; i < 10; i++) F.box(-10.9 + 0.75, 0, 2.6 - i * 0.42, 1.6, (i + 1) * 0.32, 0.42, surface('planks', { color: '#7a4a2e', scale: 1 }), { occlude: false, surf: 'wood' });
  F.box(-10.15, 0, -1.75, 1.6, 3.2, 0.9, surface('planks', { color: '#7a4a2e', scale: 1 }), { occlude: false, surf: 'wood' });
  for (let i = 0; i < 10; i++) F.box(-9.3, 0.32 * (i + 1), 2.6 - i * 0.42, 0.06, 0.9, 0.42, M.darkWood(), { occlude: false }); // banister
  // drawing room
  rug(F, 8, 3, 5, 4, '#2a4a6a');
  sofa(F, 8, 1.2, 0, '#5a2a3a'); sofa(F, 8, 5.2, Math.PI, '#5a2a3a');
  table(F, 8, 3.2, 1.2, 0.8);
  fireplace(F, 11.1, 4.6, -Math.PI / 2);
  // dining room: long table and chairs
  table(F, 6.6, -7.0, 5.0, 1.3);
  // library: book cases all round
  for (const x of [-10.2, -8.4, -6.6]) shelf(F, x, -9.35, 0);
  shelf(F, -11.1, -7.2, Math.PI / 2);
  sofa(F, -7.8, -6.0, Math.PI, '#2e5a34');
  fireplace(F, -4.75, -7.2, -Math.PI / 2);
  // morning room
  bed(F, -1.2, -7.4, 0, '#6a1b2a');
  rug(F, -1.2, -6.6, 3, 2.4, '#6a5a2a');
  // tower room: a round table and presents
  table(F, 0.3, 9.6, 1.2, 1.2);
  presentPile(F, -1.2, 10.4, 2);
  // copy the furnishings into place
  for (const c of F.scene.children.slice()) {
    const p = c.position; const [wx, wz] = W(p.x, p.z); p.set(wx, p.y + oy + PF, wz); B.scene.add(c);
  }
  for (const c of F.colliders) {
    c.min.x += ox; c.max.x += ox; c.min.z += oz; c.max.z += oz; c.min.y += oy + PF; c.max.y += oy + PF;
    if (c.obb) { c.obb.cx += ox; c.obb.cz += oz; }
    if (c.cyl) { c.cyl.x += ox; c.cyl.z += oz; }
    B.colliders.push(c);
  }
  for (const a of F.animated) B.animated.push(a);
  // stag heads on the hall walls
  const antler = mat('#d8c8a8', { roughness: 0.6 });
  for (const [x, z, ry] of [[-6.98, -0.2, Math.PI / 2], [-6.98, 4.2, Math.PI / 2], [4.18, 0.8, -Math.PI / 2], [4.18, 4.4, -Math.PI / 2]]) {
    const g = new THREE.Group();
    const plaque = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 16), M.darkWood()); plaque.rotation.x = Math.PI / 2; g.add(plaque);
    const head = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.35, 4, 8), mat('#7a5a3e', { roughness: 0.9 })); head.rotation.x = Math.PI / 2.4; head.position.set(0, -0.05, 0.25); g.add(head);
    for (const s of [-1, 1]) {
      const a = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.6, 6), antler); a.position.set(s * 0.18, 0.28, 0.12); a.rotation.z = -s * 0.5; g.add(a);
      for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, 0.22, 5), antler); t.position.set(s * (0.2 + k * 0.06), 0.3 + k * 0.12, 0.12); t.rotation.z = -s * 1.1; g.add(t); }
    }
    const [wx, wz] = W(x, z); g.position.set(wx, oy + PF + 3.6, wz); g.rotation.y = ry;
    B.scene.add(g);
  }
  // brass chandelier and wall lights
  const brass = new THREE.MeshPhysicalMaterial({ color: '#c8a050', metalness: 1, roughness: 0.3 });
  {
    const [cx, cz] = W(-1.4, 2.0);
    const g = new THREE.Group(); g.position.set(cx, oy + HALL_CEIL - 2.4, cz);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 2.0, 6), brass)).position.y = 1.2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.04, 8, 32), brass); ring.rotation.x = Math.PI / 2; g.add(ring);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow('#ffd8a0', 8)); b.position.set(Math.cos(a) * 0.6, 0.12, Math.sin(a) * 0.6); g.add(b);
    }
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.15, 0.6, 12), new THREE.MeshStandardMaterial({ color: '#ffe8b0', emissive: '#ffb860', emissiveIntensity: 3, transparent: true, opacity: 0.9 }));
    lamp.position.y = -0.2; g.add(lamp);
    B.scene.add(g);
    const l = new THREE.PointLight('#ffcf8a', 22, 16, 1.4); l.position.set(cx, oy + HALL_CEIL - 2.6, cz); B.scene.add(l);
  }
  const roomLight = (x, z, y = CEIL - 0.5, i = 9, d = 10) => { const [wx, wz] = W(x, z); const l = new THREE.PointLight('#ffd09a', i, d, 1.5); l.position.set(wx, oy + y, wz); B.scene.add(l); deco(new THREE.SphereGeometry(0.12, 10, 8), glow('#ffe0b0', 6), x, y + 0.2, z, 0, false); };
  roomLight(-9.2, 8.2); roomLight(-9.2, 1.4); roomLight(-1.4, 7.5, CEIL - 0.4, 6, 8); roomLight(0.3, 9.8);
  roomLight(8, 3); roomLight(6.6, -7); roomLight(-7.8, -7); roomLight(-1.2, -7); roomLight(0, -3.6, CEIL - 0.3, 5, 14);

  // the castle's footprint as solid for the bears' nav and the camera (upper storeys)
  for (const [a, b, c, d] of [[X0, Z0, X1, -2.6], [X0, -2.6, -7.2, 11.5], [4.4, -2.6, X1, Z1], [-7.2, 6.6, 3.0, 11.6]]) {
    const [p, q] = W(a, b), [r, t] = W(c, d);
    B.block(p, oy + CEIL + 0.5, q, r, oy + E, t, true);
  }
  // steps from the kitchen court up to the stair-hall door
  box(X0 - 0.9, 0, 0, X0 - 0.45, 0.45, 1.4, dress, { occlude: false, surf: 'stone' });
  box(X0 - 0.45, 0, 0, X0, PF, 1.4, dress, { occlude: false, surf: 'stone' });

  return {
    // candidate spots for the Christmas tree (local coords) — inside the castle and the courtyard
    trees: [
      [2.8, -1.6], [-5.6, -1.6], [10.4, 7.2], [10.4, -7.6], [-10.0, -5.6], [-10.6, 7.0], [-0.4, 10.8], [-16.0, 6.0], [12.6, -0.4], [1.2, -5.6],
    ].map(([x, z]) => ({ x: ox + x, z: oz + z, y: oy + (x < -11.8 ? 0 : PF) })),
    indoor(x, z, y) {
      const lx = x - ox, lz = z - oz;
      return y > oy + PF - 0.3 && lx > X0 && lx < X1 + 1.6 && lz > Z0 && lz < 11.6 ? 1 : 0;
    },
    // hearths, for the crackling-fire sound
    fires: [[-6.6, 2.0], [11.1, 4.6], [-4.75, -7.2]].map(([x, z]) => new THREE.Vector3(ox + x, oy + PF, oz + z)),
  };
}
