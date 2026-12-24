// Rafts of cooled lava that ride the current across the crossings of Big Lion's Volcano. Each lane of the stream
// carries a row of them: they well up at its upstream end, drift past, and at the far end they tremble, glow and go
// under. Fergs is carried along by whichever one he stands on.
import * as THREE from 'three';
import { surface, lavaLit } from '../materials.js';
import { cylCollider } from '../collide.js';

export const REACH = 8.5;    // metres of stream they show on, up and down from the middle of the crossing
const LEN = REACH * 2, RISE = 1.7, SINK = 1.5, WARN = 4, FREE = 0.36, DOWN = 1.4, ROW = 5;
const LANES = [0.85, 1.3, 1.0]; // m/s, outer lane first: fastest in the middle, like the lava
const { smoothstep } = THREE.MathUtils;

// a slab of basalt, 1 m in radius, its top at 0. `hot`: how far the glow has crept in from the edge
function slab(k, hot) {
  const N = 36, rows = [[0, 0, 0], [0.45, 0, 0.05], [0.8, -0.005, 0.25], [0.95, -0.04, 0.6], [1.02, -0.16, 0.9], [1, -0.34, 1], [0.7, -0.75, 1]], pos = [], heat = [], idx = [];
  const out = (a) => 1 + 0.06 * Math.sin(a * 3 + k * 2.1) + 0.04 * Math.sin(a * 5 + k * 4.7) + 0.025 * Math.sin(a * 9 + k);
  rows.forEach(([r, y, g], j) => { for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, q = r * out(a); pos.push(Math.cos(a) * q, y + (j < 4 ? 0.022 * Math.sin(a * 4 + k + r * 5) * r : 0), Math.sin(a) * q); heat.push(Math.min(1, g * 0.92 + hot)); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < N; i++) { const a = j * N + i, b = j * N + (i + 1) % N, c = a + N, d = b + N; if (j) idx.push(a, b, c); idx.push(b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('lavaGlow', new THREE.Float32BufferAttribute(heat, 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

// lanes(k) -> { at(s) -> [x, z] } for k = -1, 0, 1 (outer, middle, inner): the point s metres down the stream
export function rafts(B, { lane, level, seed = 0, pace = 1 }) {
  const m = lavaLit(surface('basalt', { object: true, scale: 0.55, normal: 1.3 })), group = new THREE.Group(), list = [];
  group.userData.update = (t) => m.userData.update(t); B.scene.add(group); B.animated.push(group);
  const cool = [0, 1, 2, 3].map((k) => slab(k + seed, 0)), hot = [0, 1, 2, 3].map((k) => slab(k + seed, 0.62));
  LANES.forEach((v, l) => {
    for (let i = 0; i < ROW; i++) {
      const q = (i * 2 + l * 3 + seed) % 4, r = 0.98 - ((i * 3 + l * 2 + seed) % 5) * 0.035, mesh = new THREE.Mesh(cool[q], m); mesh.scale.set(r, 1, r); mesh.castShadow = mesh.receiveShadow = true; group.add(mesh);
      // out of the way until the first frame, so the bears' map of the ground doesn't know them
      const c = cylCollider(0, 0, r * 0.98, -60, -59, { dyn: true, occlude: false, surf: 'rock', dx: 0, dy: 0, dz: 0 }); B.colliders.push(c);
      list.push({ mesh, c, q, l: l - 1, r, v: v * pace, s: ((i + l * 0.37 + seed * 0.21) / ROW * LEN) % LEN, spin: (i % 2 ? 1 : -1) * 0.07, dip: 0, n: i * 2.4 + l });
    }
  });
  let time = 0;
  const move = (dt, lvl) => {
    time += dt;
    for (const f of list) {
      const { c, mesh } = f, was = [c.cyl.x, c.max.y, c.cyl.z]; f.s += f.v * dt; const wrapped = f.s >= LEN || !dt; if (f.s >= LEN) f.s -= LEN;
      const [x, z] = lane(f.l, f.s - REACH), left = LEN - f.s, warn = 1 - smoothstep(left, SINK, WARN), ridden = lvl?.standOn === c;
      f.dip += ((ridden ? 0.07 : 0) - f.dip) * Math.min(1, dt * 6); // it settles under his weight
      const y = level(...lane(f.l + 0.25, f.s - REACH)) + FREE + 0.03 * Math.sin(time * 1.1 + f.n) - f.dip - DOWN * (1 - smoothstep(f.s, 0, RISE)) - DOWN * (1 - smoothstep(left, 0, SINK));
      Object.assign(c, wrapped ? { dx: 0, dy: 0, dz: 0 } : { dx: x - was[0], dy: y - was[1], dz: z - was[2] });
      c.cyl.x = x; c.cyl.z = z; c.min.set(x - f.r, y - 0.75, z - f.r); c.max.set(x + f.r, y, z + f.r);
      const shake = warn * 0.022; mesh.position.set(x, y, z); mesh.rotation.set(Math.sin(time * 0.8 + f.n) * 0.012 + Math.sin(time * 31) * shake, time * f.spin + f.n, Math.cos(time * 0.7 + f.n) * 0.012 + Math.cos(time * 27) * shake);
      mesh.geometry = warn > 0 && Math.sin(time * (7 + warn * 9)) > 0.3 - warn * 0.9 ? hot[f.q] : cool[f.q]; mesh.visible = y > level(x, z) - 0.9;
    }
  };
  B.movers.push({ update: move, list });
  return { list, move };
}
