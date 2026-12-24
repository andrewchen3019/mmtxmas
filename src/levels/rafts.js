// Rafts of cooled lava on the crossings of Big Lion's Volcano. They wander about the stream at random, each at its own
// speed, and carry Fergs along. After a while one starts to glow and tremble, settles slowly into the melt and goes
// under; then it wells up again somewhere else. No two visits are alike, but there is always a way across: every part
// of the stream keeps its share of them, few go down at a time, and none under a Fergs who has only just stepped on.
import * as THREE from 'three';
import { surface, lavaLit } from '../materials.js';
import { cylCollider } from '../collide.js';

const COUNT = 8, HALF = 7.5, FREE = 0.36, UNDER = 1.4;  // rocks, metres of stream to either side, height afloat, depth sunk
const RISE = 2.5, WARN = 3, SETTLE = 6, GONE = 2;      // seconds: welling up, glowing, settling to the brim, going under
const STAY = [16, 45], SPEED = [0.8, 2.1], DOWN = 2, GRACE = 5; // seconds afloat, m/s, how many go down at once, seconds he is sure of
const { smoothstep, clamp } = THREE.MathUtils, rand = ([a, b]) => a + Math.random() * (b - a);

// a slab of basalt, 1 m in radius, its top at 0, glowing towards the edge.
// `hot`: how far the glow has crept in
function slab(k, hot) {
  const N = 36, rows = [[0, 0, 0], [0.45, 0, 0.05], [0.8, -0.005, 0.25], [0.95, -0.04, 0.6], [1.02, -0.16, 0.9], [1, -0.34, 1], [0.7, -0.75, 1]], pos = [], heat = [], idx = [];
  const out = (a) => 1 + 0.06 * Math.sin(a * 3 + k * 2.1) + 0.04 * Math.sin(a * 5 + k * 4.7) + 0.025 * Math.sin(a * 9 + k);
  rows.forEach(([r, y, g], j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = r * out(a); pos.push(Math.cos(a) * q, y + (j < 4 ? 0.022 * Math.sin(a * 4 + k + r * 5) * r : 0), Math.sin(a) * q); heat.push(Math.min(1, g * 0.92 + hot)); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (j) idx.push(a, b, c); idx.push(b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lavaGlow', new THREE.Float32BufferAttribute(heat, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// lane(k, s) -> [x, z]: the point s metres along the stream, k from -1 (outer bank) to 1 (inner); `off`: metres to k = 1;
// level(x, z): the surface of the lava
export function rafts(B, { lane, level, off }) {
  const m = lavaLit(surface('basalt', { object: true, scale: 0.55, normal: 1.3 })), group = new THREE.Group();
  group.userData.update = (t) => m.userData.update(t); B.scene.add(group); B.animated.push(group);
  const cool = [0, 1, 2, 3].map((k) => slab(k, 0)), hot = [0, 1, 2, 3].map((k) => slab(k, 0.62)), list = [];
  const spot = (f) => { // somewhere in its part of the stream with room round it
    let best = -1; for (let i = 0; i < 24; i++) { const s = rand([-HALF, HALF]), p = f.home + rand([-0.4, 0.4]), d = Math.min(9, ...list.filter((g) => g !== f && g.s !== undefined).map((g) => Math.hypot(g.s - s, g.p - p))); if (d > best) { best = d; f._s = s; f._p = p; } }
    f.s = f._s; f.p = f._p; f.speed = rand(SPEED); f.head = rand([0, Math.PI * 2]); f.turn = 0; f.vs = f.vp = 0; f.stay = rand(STAY); f.t = 0; f.fresh = true; return best;
  };
  for (let i = 0; i < COUNT; i++) {
    const r = rand([0.86, 1]), mesh = new THREE.Mesh(cool[i % 4], m); mesh.scale.set(r, 1, r); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
    // out of the way until the first frame, so the bears' map of the ground doesn't know them
    const c = cylCollider(0, 0, r * 0.98, -60, -59, { dyn: true, occlude: false, surf: 'rock', dx: 0, dy: 0, dz: 0 }); B.colliders.push(c);
    const f = { mesh, c, q: i % 4, r, home: (i % 3 - 1) * off, n: i * 2.4, dip: 0, sink: -1, on: 0 }; spot(f); f.t = RISE + Math.random() * f.stay * 0.6; list.push(f);
  }
  let time = 0;
  const update = (dt, lvl) => {
    time += dt;
    for (const f of list) { // where it wants to go: its own wandering way, back from the edges, and clear of the others
      f.turn += (Math.random() - 0.5) * 5 * dt; f.turn *= Math.exp(-0.5 * dt); f.head += f.turn * dt;
      if (Math.abs(f.s) > HALF && Math.cos(f.head) * f.s > 0) f.head = Math.PI - f.head;
      let ws = Math.cos(f.head) * f.speed, wp = Math.sin(f.head) * f.speed * 0.5 + (f.home - f.p) * 0.7;
      for (const g of list) if (g !== f) { const a = f.s - g.s, b = f.p - g.p, d = Math.hypot(a, b) || 1e-3, k = clamp((f.r + g.r + 0.5 - d) / 0.45, 0, 1.6) * 1.5; ws += a / d * k; wp += b / d * k; }
      const l = Math.hypot(ws, wp), k = l > 2.2 ? 2.2 / l : 1, e = 1 - Math.exp(-1.8 * dt); f.vs += (ws * k - f.vs) * e; f.vp += (wp * k - f.vp) * e;
    }
    for (let i = 0; i < COUNT; i++) for (let j = 0; j < i; j++) { // and never into each other
      const f = list[i], g = list[j], a = f.s - g.s, b = f.p - g.p, d = Math.hypot(a, b) || 1e-3, lap = f.r + g.r + 0.12 - d; if (lap <= 0) continue;
      const k = Math.min(lap / 2, 1.2 * dt) / d; f.s += a * k; f.p += b * k; g.s -= a * k; g.p -= b * k;
      const v = ((f.vs - g.vs) * a + (f.vp - g.vp) * b) / (d * d) / 2; if (v < 0) { f.vs -= v * a; f.vp -= v * b; g.vs += v * a; g.vp += v * b; f.head = Math.atan2(b, a); g.head = Math.atan2(-b, -a); }
    }
    let down = list.filter((f) => f.sink >= 0).length;
    for (const f of list) {
      const { c, mesh } = f, was = [c.cyl.x, c.max.y, c.cyl.z], ridden = lvl?.standOn === c;
      f.s = clamp(f.s + f.vs * dt, -HALF - 0.6, HALF + 0.6); f.p = clamp(f.p + f.vp * dt, -off * 1.06, off * 1.06); f.t += dt; f.on = ridden ? f.on + dt : 0;
      if (f.sink < 0 && f.t > f.stay && down < DOWN && (!ridden || f.on > GRACE)) { f.sink = 0; down++; }
      if (f.sink >= 0) { f.sink += dt; if (f.sink > WARN + SETTLE + GONE) { if (spot(f) > 2.15) { f.sink = -1; down--; } } }
      const [x, z] = lane(f.p / off, f.s), warn = f.sink < 0 ? 0 : Math.min(1, f.sink / (WARN + SETTLE)), settle = clamp((f.sink - WARN) / SETTLE, 0, 1), gone = smoothstep(f.sink, WARN + SETTLE, WARN + SETTLE + GONE);
      f.dip += ((ridden ? 0.06 : 0) - f.dip) * Math.min(1, dt * 6); // it gives under his weight
      const y = level(...lane((f.p + 0.5) / off, f.s)) + FREE + 0.03 * Math.sin(time * 1.1 + f.n) * (1 - settle) - f.dip * (1 - settle) - 0.16 * settle - UNDER * gone - UNDER * (1 - smoothstep(f.t, 0, RISE));
      Object.assign(c, f.fresh ? { dx: 0, dy: 0, dz: 0 } : { dx: x - was[0], dy: y - was[1], dz: z - was[2] }); f.fresh = false;
      c.cyl.x = x; c.cyl.z = z; c.min.set(x - f.r, y - 0.75, z - f.r); c.max.set(x + f.r, y, z + f.r);
      const shake = warn * 0.02; mesh.position.set(x, y, z); mesh.rotation.set(Math.sin(time * 0.8 + f.n) * 0.012 + Math.sin(time * 29) * shake, f.n + f.s * 0.1, Math.cos(time * 0.7 + f.n) * 0.012 + Math.cos(time * 25) * shake);
      mesh.geometry = warn && Math.sin(f.sink * (4 + warn * 5)) > 0.5 - warn * 1.2 ? hot[f.q] : cool[f.q]; mesh.visible = f.sink < WARN + SETTLE + GONE * 0.9;
    }
  };
  B.movers.push({ update, list });
}
