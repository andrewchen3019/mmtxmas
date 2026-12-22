// Mew Mew Tower: a twisting residential tower modelled on Vancouver House (BIG).
// The floor plate starts as a right triangle at street level (held back from the elevated
// road) and, floor by floor, grows back out into the full 30 m x 41 m rectangle at the top:
// the stepped "pixelated" edge gives the white grid facade its cantilevered balconies.
//
// Local plan coordinates: u = 0..30 (west -> east), v = 0..41 (front/street -> back).
// World: x = TX + u, z = TZ - v.  Floors: lobby (double height) then storeys 2..52.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mat, glow } from '../models.js';
import { surface } from '../materials.js';
import { addElevator } from './elevator.js';
import { sofa, table, bed, shelf, counter, fireplace, tv, rug, ceilingLight, wreath, presentPile, furnish, M } from './common.js';

export const TW = 30, TD = 41, ROWS = 14, RD = TD / ROWS, FH = 3.2, LOBBY = 6.4, TOP = 52, BAL = 1.2;
export const yOf = (n) => (n <= 1 ? 0 : LOBBY + (n - 2) * FH);
export const SKY = 20, PH = 49; // the sky lounge (lift transfer) and penthouse floors

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 1.7);
// width of row r on floor n, snapped to the 1.5 m balcony module
export function widthAt(n, r) {
  const f = n <= 2 ? 0 : ease((n - 2) / 44);
  const w = TW * Math.min(1, (r + 0.5) / ROWS + f);
  const q = Math.round(w / 1.5) * 1.5;
  return q < 2 ? 0 : q;
}
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// A box whose UVs are in metres / tile so a window texture keeps its real size on any box.
function tiledBox(w, h, d, tw, th) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    for (let k = 0; k < 4; k++) {
      const i = f * 4 + k;
      if (f === 2 || f === 3) { uv.setXY(i, 0.01, 0.01); continue; } // roof/underside: frame colour
      const span = f < 2 ? d : w;
      uv.setXY(i, uv.getX(i) * span / tw, uv.getY(i) * h / th);
    }
  }
  return g;
}

// window module textures: white frame, dark glass, and a lit room behind it for the lit variants
function moduleMaterials() {
  const mk = (draw) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 112;
    draw(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  };
  const frame = (g, col) => { g.fillStyle = col; g.fillRect(0, 0, 64, 112); };
  const map = mk((g) => {
    frame(g, '#e9e8e2');
    const gr = g.createLinearGradient(0, 6, 0, 108); gr.addColorStop(0, '#2a3a4c'); gr.addColorStop(1, '#101822');
    g.fillStyle = gr; g.fillRect(4, 4, 56, 104);
    g.fillStyle = '#c8c8c2'; g.fillRect(4, 70, 56, 2); // transom
  });
  const lit = (top, bottom, extra) => mk((g) => {
    frame(g, '#000');
    const gr = g.createLinearGradient(0, 4, 0, 108); gr.addColorStop(0, top); gr.addColorStop(0.7, top); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(4, 4, 56, 104);
    g.fillStyle = '#000'; g.fillRect(4, 70, 56, 2);
    if (extra) extra(g);
  });
  const base = { map, roughness: 0.16, metalness: 0.55, envMapIntensity: 1.2 };
  const mats = [
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff' }),
    new THREE.MeshStandardMaterial({ ...base, color: '#dfe4ea' }),
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.9, emissiveMap: lit('#ffd9a0', '#5a3a20') }),
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.6, emissiveMap: lit('#ffc27a', '#40281a', (g) => { g.fillStyle = 'rgba(60,15,10,0.85)'; g.fillRect(4, 4, 14, 104); g.fillRect(46, 4, 14, 104); }) }),
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.7, emissiveMap: lit('#e6eeff', '#303848') }),
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 1, emissiveMap: lit('#3a4a90', '#10142a', (g) => { const c = ['#ff3040', '#40ff70', '#ffd040', '#40b0ff']; for (let k = 0; k < 7; k++) { g.fillStyle = c[k % 4]; g.fillRect(8 + k * 7, 10 + (k % 2) * 3, 4, 4); } }) }),
    new THREE.MeshStandardMaterial({ ...base, color: '#ffffff', emissive: '#ffffff', emissiveIntensity: 0.8, emissiveMap: lit('#ffcf8a', '#3a2412', (g) => { g.fillStyle = 'rgba(0,0,0,0.5)'; for (let y = 4; y < 60; y += 4) g.fillRect(4, y, 56, 2); }) }),
  ];
  // mostly dark windows (it's nearly midnight), a third lit, a few with Christmas lights
  return () => { const r = Math.random(); return r < 0.42 ? mats[0] : r < 0.62 ? mats[1] : r < 0.76 ? mats[2] : r < 0.84 ? mats[3] : r < 0.91 ? mats[6] : r < 0.96 ? mats[4] : mats[5]; };
}

export function buildTower(B, TX, TZ) {
  const X = (u) => TX + u, Z = (v) => TZ - v;
  const concrete = surface('plaster', { color: '#f3f1ea', scale: 3, emissive: '#6a6e7a', emissiveIntensity: 0.45 });
  const roofM = surface('pavers', { color: '#8a8c90', snow: 1, sparkle: 1 });
  const railM = mat('#cfd3d6', { metalness: 0.8, roughness: 0.3 });
  const mullM = mat('#2e3338', { metalness: 0.7, roughness: 0.35 });
  const pick = moduleMaterials();
  const clear = new THREE.MeshPhysicalMaterial({ color: '#9fb8c8', transparent: true, opacity: 0.16, roughness: 0.04, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.5 });
  const lbox = (u0, v0, u1, v1, y0, y1, m, o = {}) => B.box(X((u0 + u1) / 2), y0, Z((v0 + v1) / 2), u1 - u0, y1 - y0, v1 - v0, m, o);
  const wallU = (v, u0, u1, y0, h, m, gaps = [], t = 0.2) => B.wallX(Z(v), X(u0), X(u1), h, m, gaps.map(([a, b]) => [X(a), X(b)]), t, y0);
  const wallV = (u, v0, v1, y0, h, m, gaps = [], t = 0.2) => B.wallZ(X(u), Z(v1), Z(v0), h, m, gaps.map(([a, b]) => [Z(b), Z(a)]), t, y0);
  const at = (u, v) => [X(u), Z(v)];

  // the two lifts: a low-rise car (lobby -> sky lounge) in the core, and a high-rise car
  // (sky lounge -> penthouses) at the back of the plate
  const LA = { u: 8, v: 23 }, LB = { u: 22, v: 38.2 }, LH = 1.2 + 0.12 + 0.25;
  const holes = [
    { u0: LA.u - LH, u1: LA.u + LH, v0: LA.v - LH, v1: LA.v + LH, slab: [2, SKY], fill: [0, SKY - 1] },
    { u0: LB.u - LH, u1: LB.u + LH, v0: LB.v - LH, v1: LB.v + LH, slab: [SKY + 1, PH], fill: [SKY, PH - 1] },
  ];
  const cut = (a, b, r, n, kind) => {
    let segs = [[a, b]];
    const v0 = r * RD, v1 = v0 + RD;
    for (const h of holes) {
      const [n0, n1] = h[kind];
      if (n < n0 || n > n1 || h.v1 <= v0 || h.v0 >= v1) continue;
      segs = segs.flatMap(([p, q]) => {
        if (h.u1 <= p || h.u0 >= q) return [[p, q]];
        const out = [];
        if (h.u0 > p) out.push([p, h.u0]);
        if (h.u1 < q) out.push([h.u1, q]);
        return out;
      });
    }
    return segs.filter(([p, q]) => q - p > 0.05);
  };

  // ------------------------------------------------------------------ the stacked floors
  const solidSlab = new Set([2, SKY, SKY + 1, PH, PH + 1]);
  const floors = [0]; for (let n = 2; n <= TOP + 1; n++) floors.push(n);
  for (const n of floors) {
    const y = yOf(n);
    const walk = n === 0 || n === SKY || n === PH;
    for (let r = 0; r < ROWS; r++) {
      const w = widthAt(Math.min(n, TOP), r);
      if (!w) continue;
      const v0 = r * RD, v1 = v0 + RD;
      if (n >= 2) {
        // floor slab (its white edge is the facade grid), last one is the roof
        const slabM = n > TOP ? roofM : concrete, so = { collide: solidSlab.has(n) || n > TOP, occlude: true, shadow: true };
        for (const [a, b] of cut(0, w, r, n, 'slab')) lbox(a, v0, b, v1, y - 0.45, y, slabM, so);
        // the cut takes the whole row's depth: put back the slab in front of and behind each shaft
        for (const h of holes) {
          if (n < h.slab[0] || n > h.slab[1] || h.v1 <= v0 || h.v0 >= v1) continue;
          const a = Math.max(0, h.u0), b = Math.min(w, h.u1);
          if (b - a < 0.05) continue;
          if (h.v0 > v0 + 0.05) lbox(a, v0, b, h.v0, y - 0.45, y, slabM, so);
          if (h.v1 < v1 - 0.05) lbox(a, h.v1, b, v1, y - 0.45, y, slabM, so);
        }
      }
      if (n > TOP) continue;
      if (n >= 2) {
        // balcony rail along the stepped edge
        lbox(w - 0.08, v0, w - 0.02, v1, y + 1.0, y + 1.06, railM, { collide: false, shadow: false });
        for (let k = 0.5; k < RD; k += 1.45) lbox(w - 0.07, v0 + k, w - 0.03, v0 + k + 0.04, y, y + 1.0, railM, { collide: false, shadow: false });
      }
      if (walk) continue;
      // the rest of the storey: glazing set back behind the balcony
      const inL = n > 2 && hash(n, r) < 0.22 ? 1.0 : 0;
      const g = n === 0 ? w : w - BAL;
      if (n === 0) continue;
      for (const [a0, b0] of cut(inL, g, r, n, 'fill')) {
        // split into 1-3 module chunks so neighbouring windows light up independently
        for (let a = a0; a < b0 - 0.05;) {
          const b = Math.min(b0, a + 1.5 * (1 + Math.floor(hash(a + n, r * 3.1) * 3)));
          const m = new THREE.Mesh(tiledBox(b - a, FH - 0.45, RD, 1.5, FH - 0.45), pick());
          m.position.set(X((a + b) / 2), y + (FH - 0.45) / 2, Z((v0 + v1) / 2));
          m.receiveShadow = true;
          B.scene.add(m);
          a = b;
        }
      }
    }
  }
  // the tower is out of reach above the lobby; one coarse occluder per row keeps the camera outside
  for (let r = 0; r < ROWS; r++) {
    const w = widthAt(2, r);
    if (w) for (const [a, b] of cut(0, w - BAL, r, 10, 'fill')) B.block(X(a), yOf(2) + 0.1, Z((r + 1) * RD), X(b), yOf(SKY) - 0.5, Z(r * RD), true);
  }

  // ------------------------------------------------------------------ glazing on walkable floors
  const glazing = (n, y0, h, gs, door) => {
    const panes = [];
    const r0 = gs.findIndex((g) => g > 0);
    const seg = (alongV, fixed, a, b) => {
      if (b - a < 0.05) return;
      let pieces = [[a, b]];
      if (door && alongV && Math.abs(fixed - door.u) < 0.01 && door.v0 >= a && door.v1 <= b) pieces = [[a, door.v0], [door.v1, b]];
      for (const [p, q] of pieces) {
        if (q - p < 0.05) continue;
        const len = q - p, mid = (p + q) / 2;
        const pl = new THREE.PlaneGeometry(len, h);
        if (alongV) { pl.rotateY(Math.PI / 2); pl.translate(X(fixed), y0 + h / 2, Z(mid)); } else pl.translate(X(mid), y0 + h / 2, Z(fixed));
        panes.push(pl);
        // mullions every 1.5 m, and a collider
        const nM = Math.max(1, Math.round(len / 1.5));
        for (let k = 0; k <= nM; k++) {
          const t = p + (len * k) / nM;
          if (alongV) lbox(fixed - 0.04, t - 0.04, fixed + 0.04, t + 0.04, y0, y0 + h, mullM, { collide: false, shadow: false });
          else lbox(t - 0.04, fixed - 0.04, t + 0.04, fixed + 0.04, y0, y0 + h, mullM, { collide: false, shadow: false });
        }
        if (alongV) B.block(X(fixed) - 0.1, y0, Z(q), X(fixed) + 0.1, y0 + h, Z(p), true);
        else B.block(X(p), y0, Z(fixed) - 0.1, X(q), y0 + h, Z(fixed) + 0.1, true);
      }
      if (door && alongV && Math.abs(fixed - door.u) < 0.01) {
        // door frame and a canopy
        lbox(fixed - 0.1, door.v0 - 0.12, fixed + 0.1, door.v0, y0, y0 + 2.6, mullM, { collide: false });
        lbox(fixed - 0.1, door.v1, fixed + 0.1, door.v1 + 0.12, y0, y0 + 2.6, mullM, { collide: false });
        lbox(fixed - 0.1, door.v0, fixed + 0.1, door.v1, y0 + 2.5, y0 + 2.62, mullM, { collide: false });
        panes.push(new THREE.PlaneGeometry(door.v1 - door.v0, h - 2.62).rotateY(Math.PI / 2).translate(X(fixed), y0 + 2.62 + (h - 2.62) / 2, Z((door.v0 + door.v1) / 2)));
        B.block(X(fixed) - 0.1, y0 + 2.6, Z(door.v1), X(fixed) + 0.1, y0 + h, Z(door.v0), true);
      }
    };
    seg(true, 0, r0 * RD, TD);
    seg(false, r0 * RD, 0, gs[r0]);
    for (let r = r0; r < ROWS; r++) {
      seg(true, gs[r], r * RD, (r + 1) * RD);
      if (r + 1 < ROWS) seg(false, (r + 1) * RD, Math.min(gs[r], gs[r + 1]), Math.max(gs[r], gs[r + 1]));
    }
    seg(false, TD, 0, gs[ROWS - 1]);
    const mesh = new THREE.Mesh(mergeGeometries(panes, false), clear);
    mesh.renderOrder = 3;
    B.scene.add(mesh);
  };
  const gsOf = (n) => [...Array(ROWS).keys()].map((r) => { const w = widthAt(n, r); return w ? Math.max(0, w - (n === 0 ? 0 : BAL)) : 0; });

  // ================================================================== LOBBY (street level)
  const lobbyGs = gsOf(0).map((g, r) => (r < 3 ? 0 : g));
  const H0 = LOBBY - 0.45;
  const entrance = { u: lobbyGs[10], v0: 10 * RD + 0.4, v1: 10 * RD + 2.6 };
  glazing(0, 0, H0, lobbyGs, entrance);
  // the narrow tip at the front is solid (structure + services), clad in white
  for (let r = 1; r < 3; r++) { const w = widthAt(0, r); if (w) lbox(0, r * RD, w, (r + 1) * RD, 0, H0, concrete); }
  const marble = surface('marble', { color: '#efece6', scale: 2, physical: { clearcoat: 0.5, clearcoatRoughness: 0.1 } });
  const terr = surface('marble', { color: '#3a3836', scale: 1.4, physical: { clearcoat: 0.5, clearcoatRoughness: 0.1 } });
  for (let r = 3; r < ROWS; r++) {
    lbox(0, r * RD, lobbyGs[r], (r + 1) * RD, 0, 0.02, r % 2 ? marble : marble, { collide: false, shadow: false });
    B.zone(X(0), Z((r + 1) * RD), X(lobbyGs[r]), Z(r * RD), 'marble', -0.5, 1);
  }
  lbox(entrance.u, entrance.v0, entrance.u + 1.5, entrance.v1, 0, 0.03, terr, { collide: false, shadow: false }); // door mat
  // the core: warm timber slats around the lift lobby
  const slats = surface('planks', { color: '#b88a5c', scale: 1.2 });
  lbox(1, 18, LA.u - LH, 28, 0, H0, slats, { surf: 'wood' });
  lbox(LA.u - LH, 18, LA.u + LH, LA.v - LH, 0, H0, slats);
  lbox(LA.u - LH, LA.v + LH, LA.u + LH, 28, 0, H0, slats);
  addElevator(B, {
    x: X(LA.u), z: Z(LA.v), rot: Math.PI / 2, w: 2.4, d: 2.4, name: 'Low-rise lift', speed: 12,
    stops: [{ y: 0, label: 'Lobby' }, { y: yOf(SKY), label: `${SKY} · Sky Lounge` }],
    shaft: slats, storeyAt: (y) => (y < LOBBY - 1 ? 'L' : String(Math.round(2 + (y - LOBBY) / FH))),
  });
  // lobby sign and wreath on the core
  const sign = signTexture('MEW MEW TOWER', '#1c1c1c', '#f4f0e8');
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 0.8), new THREE.MeshStandardMaterial({ map: sign, roughness: 0.4, metalness: 0.3 }));
  sg.rotation.y = Math.PI / 2; sg.position.set(X(LA.u + LH + 0.03), 4.2, Z(LA.v));
  B.scene.add(sg);
  wreath(B, X(LA.u + LH + 0.06), 3.3, Z(LA.v + 3.3), Math.PI / 2);
  wreath(B, X(LA.u + LH + 0.06), 3.3, Z(LA.v - 3.3), Math.PI / 2);
  // garlands of lights under the ceiling, pendant lights, concierge desk, lounge
  B.lights(new THREE.Vector3(X(10), H0 - 0.1, Z(16)), new THREE.Vector3(X(20), H0 - 0.1, Z(39)), 20, 0.6);
  B.lights(new THREE.Vector3(X(2), H0 - 0.1, Z(30)), new THREE.Vector3(X(26), H0 - 0.1, Z(40)), 20, 0.6);
  ceilingLight(B, ...xz(at(14, 24)), H0, '#ffe2b8', 4, 14);
  ceilingLight(B, ...xz(at(18, 33)), H0, '#ffe2b8', 4, 14);
  ceilingLight(B, ...xz(at(8, 34)), H0, '#ffe2b8', 4, 14);
  ceilingLight(B, ...xz(at(10, 13)), H0, '#ffe2b8', 3, 10);
  lbox(16, 26.4, 19.4, 27.3, 0, 1.05, marble, { surf: 'marble' });
  lbox(16, 26.4, 19.4, 27.3, 1.05, 1.12, terr, { collide: false });
  furnish(B, (F) => {
    sofa(F, 12, -36.5, 0, '#d8d0c0'); sofa(F, 12, -40, Math.PI, '#d8d0c0');
    table(F, 12, -38.2, 1.2, 0.8);
    rug(F, 12, -38.2, 4.2, 4.6, '#5a6470');
    sofa(F, 22, -38.4, Math.PI / 2, '#2e3a48');
    shelf(F, 1.0, -38, Math.PI / 2);
  }, TX, 0, TZ);
  for (const [u, v] of [[2.2, 30], [11, 17.5], [20.6, 39.6], [5.5, 39.4]]) B.bush(X(u), Z(v), 0.6, 0, '#2e6b34', true);
  presentPile(B, X(16.8), Z(28), 3);

  // ================================================================== SKY LOUNGE (floor 20)
  const Y1 = yOf(SKY), C1 = Y1 + FH - 0.45;
  glazing(SKY, Y1, FH - 0.45, gsOf(SKY));
  const oak = surface('planks', { color: '#c9a77e', scale: 1.6, physical: { clearcoat: 0.4, clearcoatRoughness: 0.2 } });
  const plaster = surface('plaster', { color: '#eeeae2' });
  const gs1 = gsOf(SKY);
  for (let r = 0; r < ROWS; r++) {
    lbox(0, r * RD, gs1[r], (r + 1) * RD, Y1, Y1 + 0.015, oak, { collide: false, shadow: false });
    B.zone(X(0), Z((r + 1) * RD), X(gs1[r]), Z(r * RD), 'wood', Y1 - 0.5, Y1 + 1.5);
  }
  lbox(1, 18, LA.u - LH, 28, Y1, C1, plaster);
  lbox(LA.u - LH, 18, LA.u + LH, LA.v - LH, Y1, C1, plaster);
  lbox(LA.u - LH, LA.v + LH, LA.u + LH, 28, Y1, C1, plaster);
  // a glass-and-oak partition splitting the lounge from the library, door near the core
  wallU(27, 10, gs1[9], Y1, FH - 0.45, plaster, [[12, 14.4]]);
  // indoor pool with a stone rim (walk around it)
  const rimM = surface('marble', { color: '#d9d4ca', scale: 1.2 });
  const P0 = { u0: 15, u1: 25.5, v0: 11, v1: 21 };
  lbox(P0.u0, P0.v0, P0.u1, P0.v0 + 0.4, Y1, Y1 + 0.55, rimM, { surf: 'tile' });
  lbox(P0.u0, P0.v1 - 0.4, P0.u1, P0.v1, Y1, Y1 + 0.55, rimM, { surf: 'tile' });
  lbox(P0.u0, P0.v0 + 0.4, P0.u0 + 0.4, P0.v1 - 0.4, Y1, Y1 + 0.55, rimM, { surf: 'tile' });
  lbox(P0.u1 - 0.4, P0.v0 + 0.4, P0.u1, P0.v1 - 0.4, Y1, Y1 + 0.55, rimM, { surf: 'tile' });
  lbox(P0.u0 + 0.4, P0.v0 + 0.4, P0.u1 - 0.4, P0.v1 - 0.4, Y1, Y1 + 0.25, mat('#2a6f8a'), { collide: true, surf: 'tile' });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(P0.u1 - P0.u0 - 0.8, P0.v1 - P0.v0 - 0.8, 1, 1), new THREE.MeshPhysicalMaterial({ color: '#3fb6d6', roughness: 0.03, metalness: 0.1, transmission: 0, clearcoat: 1, emissive: '#0d5a74', emissiveIntensity: 0.8 }));
  water.rotation.x = -Math.PI / 2; water.position.set(X((P0.u0 + P0.u1) / 2), Y1 + 0.45, Z((P0.v0 + P0.v1) / 2));
  B.scene.add(water);
  B.zone(X(P0.u0), Z(P0.v1), X(P0.u1), Z(P0.v0), 'tile', Y1 - 0.5, Y1 + 1.5);
  const pl = new THREE.PointLight('#7fdcff', 6, 12, 1.5); pl.position.set(X(20), Y1 + 1.2, Z(16)); B.scene.add(pl);
  for (const [u, v] of [[15, 9.4], [17, 9.4], [19, 9.4]]) { // loungers
    lbox(u, v - 1.8, u + 0.7, v, Y1, Y1 + 0.35, mat('#f0ede6', { roughness: 0.7 }), { occlude: false });
  }
  furnish(B, (F) => {
    sofa(F, 5, -5, 0, '#c8a030'); sofa(F, 5, -9.6, Math.PI, '#c8a030'); sofa(F, 8.2, -7.3, -Math.PI / 2, '#2e5a34');
    table(F, 5, -7.3, 1.4, 0.9);
    rug(F, 5.6, -7.3, 5.6, 5.4, '#7a2a2a');
    fireplace(F, 0.55, -7.3, Math.PI / 2);
    counter(F, 13.5, -3.2, 4, 0); // the bar
    for (const v of [30.5, 32.7, 34.9]) shelf(F, 10.4 + (v - 30.5) * 0, -v, Math.PI / 2);
    shelf(F, 14, -40.4, 0); shelf(F, 16, -40.4, 0);
    table(F, 15, -34, 2.4, 1.2);
    sofa(F, 5, -37.5, 0, '#283593');
    tv(F, 5, -40.6, 0);
  }, TX, Y1, TZ);
  // gym corner: treadmills and a weight bench
  for (const u of [17, 19.2, 21.4]) {
    lbox(u, 23.4, u + 0.8, 25.3, Y1, Y1 + 0.25, mat('#1c1c1e'), { occlude: false });
    lbox(u, 23.4, u + 0.8, 23.6, Y1, Y1 + 1.3, mat('#2a2a2e', { metalness: 0.6 }), { collide: false });
  }
  lbox(25, 23, 26, 25, Y1, Y1 + 0.5, mat('#30303a'), { occlude: false });
  for (const [u, v] of [[9.6, 1.2], [16, 26.2], [27.6, 26.2], [1.6, 16.8], [23.5, 10]]) B.bush(X(u), Z(v), 0.55, Y1, '#2e6b34', true);
  for (const [u, v] of [[5, 7], [12, 20], [17, 5], [20, 24], [5, 33], [15, 34], [24, 32]]) ceilingLight(B, X(u), Z(v), C1, '#ffe2b8', 3, 10);
  addElevator(B, {
    x: X(LB.u), z: Z(LB.v), rot: 0, w: 2.4, d: 2.4, name: 'Penthouse lift', speed: 12,
    stops: [{ y: Y1, label: `${SKY} · Sky Lounge` }, { y: yOf(PH), label: `${PH} · Penthouses` }],
    shaft: surface('plaster', { color: '#2e3136' }), storeyAt: (y) => String(Math.round(2 + (y - LOBBY) / FH)),
  });
  lbox(LB.u - 2.3, LB.v - LH - 0.02, LB.u - 1.7, LB.v - LH + 0.02, Y1 + 1.4, Y1 + 1.9, glow('#ffe0a0', 1.2), { collide: false });

  // ================================================================== PENTHOUSES (floor 49)
  const Y2 = yOf(PH), C2 = Y2 + FH - 0.45, h2 = FH - 0.45;
  glazing(PH, Y2, h2, gsOf(PH));
  const G = TW - BAL; // 28.8
  const walnut = surface('planks', { color: '#9c7452', scale: 1.5, physical: { clearcoat: 0.5, clearcoatRoughness: 0.2 } });
  const carpet = M.fabric('#3a2a4a');
  lbox(0, 0, G, TD, Y2, Y2 + 0.015, walnut, { collide: false, shadow: false });
  B.zone(X(0), Z(TD), X(G), Z(0), 'wood', Y2 - 0.5, Y2 + 1.5);
  lbox(12, 0.2, 15, 40.8, Y2 + 0.016, Y2 + 0.03, carpet, { collide: false, shadow: false });
  B.zone(X(12), Z(40.8), X(15), Z(0.2), 'carpet', Y2 - 0.5, Y2 + 1.5);
  const wallM = surface('plaster', { color: '#f1ede6' });
  // corridor walls with the front doors of the four penthouses
  wallV(12, 0, 18, Y2, h2, wallM, [[8, 9.6]]);
  wallV(12, 28, TD, Y2, h2, wallM, [[30, 31.6]]);
  wallV(15, 0, 33, Y2, h2, wallM, [[8, 9.6], [24, 25.6]]);
  wallU(17, 15, G, Y2, h2, wallM);
  wallU(33, 15, G, Y2, h2, wallM);
  wallU(18, 0, 12, Y2, h2, wallM);
  wallU(28, 0, 12, Y2, h2, wallM);
  lbox(0.2, 18.1, 10.5, 27.9, Y2, C2, surface('plaster', { color: '#d9d2c6' })); // core (stairs, services)
  // bedrooms
  wallU(11, 0, 12, Y2, h2, wallM, [[8, 9.4]]);
  wallV(22, 9, 17, Y2, h2, wallM, [[11, 12.4]]);
  wallU(35, 0, 12, Y2, h2, wallM, [[4, 5.4]]);
  wallV(23, 17, 33, Y2, h2, wallM, [[20, 21.4]]);
  // door wreaths and number plates
  for (const [u, v, rot] of [[11.88, 8.8, -Math.PI / 2], [11.88, 30.8, -Math.PI / 2], [15.12, 8.8, Math.PI / 2], [15.12, 24.8, Math.PI / 2]]) {
    wreath(B, X(u + (rot > 0 ? 0.02 : -0.02)), Y2 + 2.25, Z(v), rot);
  }
  furnish(B, (F) => {
    // PH 4901 (front-west): living room with a fireplace, bedroom behind
    sofa(F, 5, -4.2, 0, '#e8e0cc'); sofa(F, 8.6, -6, -Math.PI / 2, '#e8e0cc');
    table(F, 5, -6.2, 1.4, 0.9); rug(F, 5.4, -6, 5, 4.4, '#4a5a6a');
    fireplace(F, 0.55, -6, Math.PI / 2); tv(F, 5, -0.4, Math.PI);
    bed(F, 3, -15.6, Math.PI / 2, '#7a1a2a'); shelf(F, 10.8, -17.6, 0);
    // PH 4902 (front-east): dining + kitchen, bedroom at the back
    counter(F, 17.4, -1.0, 4, 0); table(F, 18.5, -5.5, 2.4, 1.1); sofa(F, 24, -4, Math.PI, '#5a2a3a');
    rug(F, 25.5, -5.5, 3.6, 3.6, '#7a5a2a');
    bed(F, 27.4, -13, -Math.PI / 2, '#1f4a6a'); shelf(F, 25, -16.6, 0);
    // PH 4903 (back-west)
    sofa(F, 6, -32, Math.PI, '#2e5a34'); table(F, 6, -30.2, 1.4, 0.9); fireplace(F, 0.55, -31.5, Math.PI / 2);
    bed(F, 6, -39.6, 0, '#5a2a6a'); shelf(F, 11.6, -37, -Math.PI / 2);
    // PH 4904 (middle-east)
    sofa(F, 19, -19.4, 0, '#8e2430'); table(F, 19, -21.4, 1.2, 0.8); tv(F, 15.6, -29, Math.PI / 2);
    counter(F, 18.5, -32.4, 3.6, Math.PI); bed(F, 27.2, -24, -Math.PI / 2, '#c8a030'); shelf(F, 28.4, -30.5, -Math.PI / 2);
    // lift lobby
    rug(F, 22, -35, 5, 2.4, '#6a1a1a');
  }, TX, Y2, TZ);
  for (const [u, v] of [[1.2, 1.2], [27.8, 1.2], [14.2, 40.2], [1.2, 40.2], [28, 18], [13.4, 1]]) B.bush(X(u), Z(v), 0.5, Y2, '#2e6b34', true);
  presentPile(B, X(16), Z(34.2), 3, Y2);
  for (const [u, v] of [[5, 5], [5, 14.5], [19, 5], [25.5, 13], [6, 31.5], [6, 38], [19, 21], [26, 24], [13.5, 6], [13.5, 22], [13.5, 36], [22, 35.5]]) {
    ceilingLight(B, X(u), Z(v), C2, '#ffe4c0', 3, 9);
  }
  // the Christmas tree waits in one of the penthouses
  for (const [u, v] of [[1.5, 9.5], [10.5, 2.0], [1.5, 12.5], [27.3, 2.0], [16.5, 15.4], [27.2, 10.2], [1.6, 29.5], [1.6, 36.6], [21.4, 30.8], [16.6, 18.6]]) {
    B.tree(X(u), Z(v), 0, Y2);
  }

  // ------------------------------------------------------------------ roof: parapet, plant room, beacons
  const yR = yOf(TOP + 1);
  for (let r = 0; r < ROWS; r++) {
    const w = widthAt(TOP, r);
    lbox(w - 0.25, r * RD, w, (r + 1) * RD, yR, yR + 1.1, concrete, { collide: false });
  }
  lbox(0, 0, 0.25, TD, yR, yR + 1.1, concrete, { collide: false });
  lbox(0, 0, TW, 0.25, yR, yR + 1.1, concrete, { collide: false });
  lbox(0, TD - 0.25, TW, TD, yR, yR + 1.1, concrete, { collide: false });
  lbox(4, 16, 13, 30, yR, yR + 4.5, concrete, { collide: false });
  for (const [u, v] of [[1, 1], [29, 1], [1, 40], [29, 40]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 8), glow('#ff2020', 10));
    b.position.set(X(u), yR + 1.5, Z(v)); B.scene.add(b);
  }
  // a giant star of lights on the crown, visible across the city
  const star = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.1, 6, 5), glow('#ffd040', 8));
  star.position.set(X(8.5), yR + 8, Z(23)); star.rotation.y = Math.PI / 2;
  B.scene.add(star);

  const inside = (x, z, y) => {
    const u = x - TX, v = TZ - z, r = Math.floor(v / RD);
    if (r < 0 || r >= ROWS || u < 0) return false;
    const n = y < LOBBY ? 0 : Math.min(TOP, Math.max(2, Math.floor(2 + (y - LOBBY + 0.3) / FH)));
    return u <= widthAt(n, r) - (n === 0 ? 0 : BAL) + 0.2;
  };
  return { inside, entrance: at(entrance.u + 3, (entrance.v0 + entrance.v1) / 2), liftA: at(LA.u, LA.v) };
}
const xz = (p) => p;

function signTexture(text, bg, fg) {
  const c = document.createElement('canvas'); c.width = 768; c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 768, 128);
  g.font = '600 64px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = fg; g.letterSpacing = '12px'; g.fillText(text, 384, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
