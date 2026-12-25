// Rafts of cooled lava at the crossings of Big Lion's Volcano. Each crossing is a broad basin where the river turns in a slow
// eddy, and the rafts go round and round with it: a big ring of them, and two little ones circling in the middle. They
// never stop or go under, with Fergs aboard or not, and he can always hop from one to the next. One that is landed on too
// hard (a big drop, or a jump that comes down near the edge) lurches and, a moment later, flips right over.
import * as THREE from 'three';
import { surface, lavaLit } from '../materials.js';
import { cylCollider } from '../collide.js';
import { audio } from '../audio.js';

const FREE = 0.42, SPEED = 0.85, SLOW = 0.5; // height afloat; m/s round the ring, and in the middle
const RING = 4.4, MID = 2.3, SMALL = [1.1, 0.2]; // half the straight part of the ring; the middle ones: where, half length and radius of their loop
export const BASIN = 7; // metres from the middle of a crossing to the end of its eddy
// radius (what Fergs stands on), thickness, how far it surges ahead and falls back in the current (metres, seconds), spin in
// rad/s, bob in metres, how hard it is to flip; outline: corners, how sharp, how long
const KINDS = [
  { r: 1.16, deep: 1.25, surge: 0.2, beat: 17, spin: 0.05, bob: 0.015, firm: 1.2, n: 3, cut: 0.05, long: 0 },
  { r: 0.96, deep: 0.95, surge: 0.4, beat: 13, spin: 0.14, bob: 0.03, firm: 1, n: 6, cut: 0.07, long: 0 },
  { r: 0.95, deep: 0.8, surge: 0.45, beat: 14, spin: 0, bob: 0.03, firm: 1, n: 4, cut: 0.03, long: 0.14 },
  { r: 0.82, deep: 0.8, surge: 0.6, beat: 11, spin: 0.4, bob: 0.045, firm: 0.94, n: 5, cut: 0.09, long: 0 },
];
const ORDER = [0, 3, 1, 2, 0, 2, 3, 1]; // round the ring
const HOP = 7.4, LURCH = 1.3, ROLL = 1.7; // m/s he lands at after a plain jump; seconds of warning, and to go right round
// how hard a landing is, at v m/s and e of the way from the middle to the edge: over 1 is too hard
export const force = (v, e) => v / HOP * (0.55 + 0.6 * e);
const UP = new THREE.Vector3(0, 1, 0), TAU = Math.PI * 2;
const { clamp } = THREE.MathUtils, rand = ([a, b]) => a + Math.random() * (b - a);

// a slab of basalt, 1 m in radius, its top at 0, glowing towards the edge
function slab(k) {
  const N = 36, rows = [[0, 0, 0], [0.45, 0, 0.05], [0.8, -0.005, 0.25], [0.95, -0.04, 0.6], [1.02, -0.16, 0.9], [1, -0.34, 1], [0.7, -0.66, 1], [0.4, -0.75, 0.9], [0, -0.78, 0.85]], pos = [], heat = [], idx = [];
  const K = KINDS[k], out = (a) => 1 + K.long * Math.cos(a * 2) + K.cut * Math.cos(a * K.n + k) + 0.03 * Math.sin(a * 5 + k * 4.7) + 0.02 * Math.sin(a * 9 + k);
  rows.forEach(([r, y, g], j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = r * out(a); pos.push(Math.cos(a) * q, y + (j < 4 ? 0.022 * Math.sin(a * 4 + k + r * 5) * r : 0), Math.sin(a) * q); heat.push(g * 0.92); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (j) idx.push(a, b, c); idx.push(b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lavaGlow', new THREE.Float32BufferAttribute(heat, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// d metres round a loop with straight sides of 2a and ends of radius r: [s, p], down the stream where p > 0
const length = (a, r) => 4 * a + TAU * r;
function loop(d, a, r) {
  const l = length(a, r); d = (d % l + l) % l;
  if (d < 2 * a) return [d - a, r]; d -= 2 * a;
  if (d < Math.PI * r) return [a + r * Math.sin(d / r), r * Math.cos(d / r)]; d -= Math.PI * r;
  if (d < 2 * a) return [a - d, -r]; d -= 2 * a;
  return [-a - r * Math.sin(d / r), -r * Math.cos(d / r)];
}

// lane(k, s) -> [x, z]: the point s metres along the stream, k from -1 (outer bank) to 1 (inner); `off`: metres to k = 1;
// level(x, z): the surface of the lava
export function rafts(B, { lane, level, off }) {
  const m = lavaLit(surface('basalt', { object: true, scale: 0.55, normal: 1.3 })), group = new THREE.Group();
  group.userData.update = (t) => m.userData.update(t); B.scene.add(group); B.animated.push(group);
  const shapes = KINDS.map((_, k) => slab(k)), first = Math.floor(Math.random() * ORDER.length), l = length(RING, off);
  const list = [...ORDER.keys(), 'a', 'b'].map((i, j) => {
    const mid = i === 'a' ? -MID : i === 'b' ? MID : 0, k = mid ? 3 : ORDER[(i + first) % ORDER.length], kind = KINDS[k], r = kind.r * rand([0.97, 1.03]);
    const mesh = new THREE.Mesh(shapes[k], m); mesh.scale.set(r, kind.deep, r); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    // out of the way until the first frame, so the bears' map of the ground doesn't know them
    const c = cylCollider(0, 0, r * 0.98, -60, -59, { dyn: true, occlude: false, surf: 'rock', dx: 0, dy: 0, dz: 0 }); B.colliders.push(c);
    return { mesh, c, r, kind, mid, d0: mid ? 0 : (i + rand([-0.05, 0.05])) * l / ORDER.length, n: j * 2.4 + Math.random(), yaw: j * 2.4, way: j % 2 ? -1 : 1, dip: 0, fresh: true, flip: -1, rock: 0, t: 0, lean: new THREE.Vector3(1, 0, 0) };
  });
  let time = Math.random() * 200, drop = 0; // drop: how fast Fergs is coming down, 0 on his feet
  const axis = new THREE.Vector3(), q = new THREE.Quaternion(), arm = new THREE.Vector3();
  const update = (dt, lvl) => {
    time += dt; const landed = lvl?.onGround ? drop : 0; drop = lvl && !lvl.onGround ? Math.max(0, -lvl.velY) : 0;
    for (const f of list) {
      const { c, mesh, kind } = f, wx = c.cyl.x, wy = c.max.y, wz = c.cyl.z, ridden = lvl?.standOn === c;
      const at = (ahead) => { const [s, p] = f.mid ? loop(time * SLOW + ahead, ...SMALL) : loop(time * SPEED + f.d0 + kind.surge * Math.sin(time / kind.beat * TAU + f.n) + ahead, RING, off); return [s + f.mid, p]; };
      [f.s, f.p] = at(0); const [x, z] = lane(f.p / off, f.s);
      if (ridden && landed && f.flip < 0) {
        const ex = lvl.pos.x - wx, ez = lvl.pos.z - wz, e = Math.hypot(ex, ez); f.lean.set(e > 0.02 ? ex / e : 1, 0, e > 0.02 ? ez / e : 0); f.rock = Math.min(1, landed / HOP) * (0.4 + e); f.t = 0;
        if (force(landed, Math.min(1, e / f.r)) > f.kind.firm) { f.flip = 0; audio.knock(1); }
      }
      if (f.flip >= 0) {
        const before = f.flip; f.flip += dt; c.off = f.flip > LURCH + 0.3 && f.flip < LURCH + ROLL; // no footing while it rolls
        if (before <= LURCH + 0.5 && f.flip > LURCH + 0.5) audio.splash(mesh.position, 0.8);
        if (f.flip > LURCH + ROLL) { f.flip = -1; f.rock = 0.5; f.t = 0; }
      }
      f.dip += ((ridden ? 0.06 : 0) - f.dip) * Math.min(1, dt * 6); // it gives under his weight
      const y = level(...lane((f.p + 0.5) / off, f.s)) + FREE + (f.r - 0.95) * 0.35 + kind.bob * Math.sin(time * 1.1 / kind.deep + f.n) - f.dip;
      if (f.fresh) { f.fresh = false; c.dx = c.dy = c.dz = 0; } else { c.dx = x - wx; c.dy = y - wy; c.dz = z - wz; }
      c.cyl.x = x; c.cyl.z = z; c.min.set(x - f.r, y - 0.75, z - f.r); c.max.set(x + f.r, y, z + f.r);
      // it sways, wobbles from a landing, lurches when it is about to go, and rolls about its own middle
      f.t += dt; const k = f.flip < 0 ? 0 : clamp((f.flip - LURCH) / ROLL, 0, 1), w = f.flip < 0 ? 0 : Math.min(1, f.flip / LURCH) * (1 - k);
      const tilt = f.rock * 0.1 * Math.cos(f.t * 9) * Math.exp(-f.t * 1.6) + w * (0.1 + 0.09 * Math.sin(f.flip * 17)) + TAU * k * k * (3 - 2 * k);
      if (kind.long) { const [s2, p2] = at(0.3), [x2, z2] = lane(p2 / off, s2); f.yaw = Math.atan2(z - z2, x2 - x) + 0.3 * Math.sin(time * 0.5 + f.n); } else f.yaw += kind.spin * f.way * dt; // long ones lie along the stream
      mesh.rotation.set(Math.sin(time * 0.8 + f.n) * 0.5 * kind.bob, f.yaw, Math.cos(time * 0.7 + f.n) * 0.5 * kind.bob);
      mesh.quaternion.premultiply(q.setFromAxisAngle(axis.crossVectors(UP, f.lean), tilt)); arm.set(0, 0.35, 0).applyQuaternion(q); mesh.position.set(x + arm.x, y - 0.35 + arm.y, z + arm.z);
    }
  };
  B.movers.push({ update, list });
}
