// Rafts of cooled lava on the crossings of Big Lion's Volcano. The current carries them all the same way, faster in the
// middle of the stream than along its banks, and Fergs with them. Past the crossing they slip under and others well up
// at its head, but never with him aboard: a raft he rides runs aground there and waits. One that is landed on too hard
// (a big drop, or a jump that comes down near the edge) lurches and, a moment later, flips right over.
// Broad thick ones plough along, small ones scoot past, bob and spin, and long ones turn with the current.
import * as THREE from 'three';
import { surface, lavaLit } from '../materials.js';
import { cylCollider } from '../collide.js';
import { audio } from '../audio.js';

const COUNT = 9, HALF = 8.5, FREE = 0.36, END = 1.6, UNDER = 1.4; // rocks, metres of stream to either side, height afloat, metres in which they go under, how deep
const FLOW = [0.7, 1.15, 0.8]; // m/s: outer bank, middle, inner bank
// radius (what Fergs stands on), thickness, pace in the current, how fast it answers to it, sideways sway, spin in rad/s, bob in
// metres, how hard it is to flip; outline: corners, how sharp, how long
const KINDS = [
  { r: 1.18, deep: 1.25, pace: 0.82, heed: 1.1, sway: 0.5, spin: 0.05, bob: 0.015, firm: 1.2, n: 3, cut: 0.05, long: 0 },
  { r: 0.96, deep: 0.95, pace: 1, heed: 1.8, sway: 1, spin: 0.14, bob: 0.03, firm: 1, n: 6, cut: 0.07, long: 0 },
  { r: 0.95, deep: 0.8, pace: 1.08, heed: 2, sway: 1.2, spin: 0, bob: 0.03, firm: 1, n: 4, cut: 0.03, long: 0.14 },
  { r: 0.82, deep: 0.8, pace: 1.25, heed: 3, sway: 1.7, spin: 0.4, bob: 0.045, firm: 0.94, n: 5, cut: 0.09, long: 0 },
];
const WAIT = 4; // s an empty raft stays at the end after he left it
const HOP = 7.4, LURCH = 1.3, ROLL = 1.7; // m/s he lands at after a plain jump; seconds of warning, and to go right round
// how hard a landing is, at v m/s and e of the way from the middle to the edge: over 1 is too hard
export const force = (v, e) => v / HOP * (0.55 + 0.6 * e);
const UP = new THREE.Vector3(0, 1, 0);
const { clamp } = THREE.MathUtils, rand = ([a, b]) => a + Math.random() * (b - a);

// a slab of basalt, 1 m in radius, its top at 0, glowing towards the edge
function slab(k) {
  const N = 36, rows = [[0, 0, 0], [0.45, 0, 0.05], [0.8, -0.005, 0.25], [0.95, -0.04, 0.6], [1.02, -0.16, 0.9], [1, -0.34, 1], [0.7, -0.66, 1], [0.4, -0.75, 0.9], [0, -0.78, 0.85]], pos = [], heat = [], idx = [];
  const K = KINDS[k], out = (a) => 1 + K.long * Math.cos(a * 2) + K.cut * Math.cos(a * K.n + k) + 0.03 * Math.sin(a * 5 + k * 4.7) + 0.02 * Math.sin(a * 9 + k);
  rows.forEach(([r, y, g], j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = r * out(a); pos.push(Math.cos(a) * q, y + (j < 4 ? 0.022 * Math.sin(a * 4 + k + r * 5) * r : 0), Math.sin(a) * q); heat.push(g * 0.92); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (j) idx.push(a, b, c); idx.push(b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lavaGlow', new THREE.Float32BufferAttribute(heat, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// lane(k, s) -> [x, z]: the point s metres along the stream, k from -1 (outer bank) to 1 (inner); `off`: metres to k = 1;
// level(x, z): the surface of the lava
export function rafts(B, { lane, level, off }) {
  const m = lavaLit(surface('basalt', { object: true, scale: 0.55, normal: 1.3 })), group = new THREE.Group();
  group.userData.update = (t) => m.userData.update(t); B.scene.add(group); B.animated.push(group);
  const shapes = [0, 1, 2, 3].map((k) => slab(k)), list = [];
  // at the head of the stream, or `any`where in it: false if there is no room yet
  const spot = (f, any) => {
    let best = -1; for (let i = 0; i < 24; i++) { const s = any ? rand([-HALF + 1, HALF - END]) : -HALF, p = f.home + rand([-0.4, 0.4]), d = Math.min(9, ...list.filter((g) => g !== f && (g.under < 0.6 || g.s < 0)).map((g) => Math.hypot(g.s - s, g.p - p))); if (d > best) { best = d; f._s = s; f._p = p; } }
    if (!any && best < 2.3) return false;
    f.s = f._s; f.p = f._p; f.pace = f.kind.pace * rand([0.93, 1.07]); f.turn = 0; f.vs = 0.8; f.vp = 0; f.under = any ? 0 : 1; f.fresh = true; return true;
  };
  for (let i = 0; i < COUNT; i++) {
    const kind = KINDS[i % 4], r = kind.r * rand([0.96, 1.04]), mesh = new THREE.Mesh(shapes[i % 4], m); mesh.scale.set(r, kind.deep, r); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    // out of the way until the first frame, so the bears' map of the ground doesn't know them
    const c = cylCollider(0, 0, r * 0.98, -60, -59, { dyn: true, occlude: false, surf: 'rock', dx: 0, dy: 0, dz: 0 }); B.colliders.push(c);
    const f = { mesh, c, r, kind, idle: 9, yaw: i * 2.4, way: Math.random() < 0.5 ? -1 : 1, home: (i % 3 - 1) * off, n: i * 2.4, dip: 0, fresh: true, under: 0, flip: -1, rock: 0, lean: new THREE.Vector3(1, 0, 0) }; spot(f, true); list.push(f);
  }
  let time = 0, drop = 0; // drop: how fast Fergs is coming down, 0 on his feet
  const lean = new THREE.Vector3(), q = new THREE.Quaternion(), arm = new THREE.Vector3();
  const update = (dt, lvl) => {
    time += dt; const landed = lvl?.onGround ? drop : 0; drop = lvl && !lvl.onGround ? Math.max(0, -lvl.velY) : 0;
    for (const f of list) { // with the current, swaying a little from side to side, and clear of the others
      const u = clamp(f.p / off, -1, 1), bank = u < 0 ? FLOW[0] : FLOW[2], aboard = lvl?.standOn === f.c;
      f.turn += (Math.random() - 0.5) * 1.6 * f.kind.sway * dt; f.turn *= Math.exp(-0.6 * dt);
      let ws = (FLOW[1] + (bank - FLOW[1]) * u * u) * f.pace, wp = f.turn + (f.home - f.p) * 0.5;
      for (const g of list) if (g !== f && (g.under < 0.6 || g.s < 0)) { const a = f.s - g.s, b = f.p - g.p, d = Math.hypot(a, b) || 1e-3, k = clamp((f.r + g.r + 0.5 - d) / 0.45, 0, 1.6); ws += a / d * k * 0.6; wp += b / d * k * 0.6; }
      ws = clamp(ws, 0.15, 1.5); if (aboard) ws *= clamp((HALF - END - f.s) / 1.5, 0, 1);
      const e = 1 - Math.exp(-f.kind.heed * dt); f.vs += (ws - f.vs) * e; f.vp += (clamp(wp, -0.45, 0.45) - f.vp) * e;
    }
    for (let i = 0; i < COUNT; i++) for (let j = 0; j < i; j++) { // and never into each other
      const f = list[i], g = list[j], a = f.s - g.s, b = f.p - g.p, d = Math.hypot(a, b) || 1e-3, lap = f.r + g.r + 0.12 - d; if (lap <= 0 || f.s > 0 && f.under > 0.6 || g.s > 0 && g.under > 0.6) continue;
      const k = Math.min(lap / 2, 1.2 * dt) / d; f.s += a * k; f.p += b * k; g.s -= a * k; g.p -= b * k;
    }
    for (const f of list) {
      const { c, mesh } = f, was = [c.cyl.x, c.max.y, c.cyl.z], ridden = lvl?.standOn === c;
      // at the end it goes under, unless he is on it, has just left it or is in the air above it
      f.idle = ridden ? 0 : f.idle + dt; const over = lvl && !lvl.onGround && Math.hypot(lvl.pos.x - was[0], lvl.pos.z - was[2]) < 4, end = f.s > HALF - END && f.idle > WAIT && !over; f.under = clamp(f.under + (end ? dt / 2 : -dt), 0, 1);
      if (end && f.under === 1) spot(f, false);
      f.s = clamp(f.s + f.vs * dt, -HALF, HALF + 0.6); f.p = clamp(f.p + f.vp * dt, -off * 1.06, off * 1.06);
      const [x, z] = lane(f.p / off, f.s);
      if (ridden && landed && f.flip < 0) {
        const ex = lvl.pos.x - was[0], ez = lvl.pos.z - was[2], e = Math.hypot(ex, ez); f.lean.set(e > 0.02 ? ex / e : 1, 0, e > 0.02 ? ez / e : 0); f.rock = Math.min(1, landed / HOP) * (0.4 + e); f.t = 0;
        if (force(landed, Math.min(1, e / f.r)) > f.kind.firm) { f.flip = 0; audio.knock(1); }
      }
      if (f.flip >= 0) {
        const before = f.flip; f.flip += dt; c.off = f.flip > LURCH + 0.3 && f.flip < LURCH + ROLL; // no footing while it rolls
        if (before <= LURCH + 0.5 && f.flip > LURCH + 0.5) audio.splash(mesh.position, 0.8);
        if (f.flip > LURCH + ROLL) { f.flip = -1; f.rock = 0.5; f.t = 0; }
      }
      f.dip += ((ridden ? 0.06 : 0) - f.dip) * Math.min(1, dt * 6); // it gives under his weight
      const y = level(...lane((f.p + 0.5) / off, f.s)) + FREE + (f.r - 0.95) * 0.35 + f.kind.bob * Math.sin(time * 1.1 / f.kind.deep + f.n) - f.dip - UNDER * f.under * f.under * (3 - 2 * f.under);
      Object.assign(c, f.fresh ? { dx: 0, dy: 0, dz: 0 } : { dx: x - was[0], dy: y - was[1], dz: z - was[2] }); f.fresh = false;
      c.cyl.x = x; c.cyl.z = z; c.min.set(x - f.r, y - 0.75, z - f.r); c.max.set(x + f.r, y, z + f.r);
      // it sways, wobbles from a landing, lurches when it is about to go, and rolls about its own middle
      f.t = (f.t || 0) + dt; const k = f.flip < 0 ? 0 : clamp((f.flip - LURCH) / ROLL, 0, 1), w = f.flip < 0 ? 0 : Math.min(1, f.flip / LURCH) * (1 - k);
      const tilt = f.rock * 0.1 * Math.cos(f.t * 9) * Math.exp(-f.t * 1.6) + w * (0.1 + 0.09 * Math.sin(f.flip * 17)) + Math.PI * 2 * k * k * (3 - 2 * k);
      if (f.kind.long) { const [x2, z2] = lane(f.p / off, f.s + 0.5); f.yaw = Math.atan2(z - z2, x2 - x) + 0.35 * Math.sin(time * 0.5 + f.n); } else f.yaw += f.kind.spin * f.way * dt; // long ones lie along the stream
      mesh.rotation.set(Math.sin(time * 0.8 + f.n) * 0.5 * f.kind.bob, f.yaw, Math.cos(time * 0.7 + f.n) * 0.5 * f.kind.bob);
      mesh.quaternion.premultiply(q.setFromAxisAngle(lean.crossVectors(UP, f.lean), tilt)); arm.set(0, 0.35, 0).applyQuaternion(q); mesh.position.set(x + arm.x, y - 0.35 + arm.y, z + arm.z);
    }
  };
  B.movers.push({ update, list });
}
