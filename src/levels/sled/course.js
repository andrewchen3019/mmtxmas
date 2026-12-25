// The sled run down Pika's mountain: where it goes, what stands on it, and how the sled slides. No graphics here.
// The run goes towards +z. `u` is the distance to the left (+x) of its middle.
import { fbm, ridged } from '../../noise.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const TOP = 380;                          // height of the castle's forecourt over the foot of the run
export const PLAT = { x: 2, z: -31, r: 31 };     // the levelled summit, as in mountain.js
export const START = { x: 2, z: 0 };
export const FINISH = 1420;                      // the arch
export const REST = 1478;                        // where the sled comes to a halt, next to the Mew Mew sleigh
export const HALF = 10;                          // half the width of the run

// ------------------------------------------------------------ the run
const bends = (z) => sstep(30, 170, z) * (1 - sstep(1290, FINISH, z));
export const middle = (z) => 2 + bends(z) * (26 * Math.sin(z / 52.5) + 7 * Math.sin(z / 23.4 + 1));
export const bearing = (z) => Math.atan((middle(z + 0.5) - middle(z - 0.5)));

// how steep it is, metre by metre, added up into heights
const steep = (z) => sstep(-4, 45, z) * (1 - sstep(FINISH - 60, FINISH + 30, z)) * (0.25 + 0.05 * Math.sin(z / 71) + 0.05 * Math.sin(z / 29 + 2));
const FALL = [0];
for (let i = 1; i <= 2000; i++) FALL.push(FALL[i - 1] + steep(i - 0.5));
const SCALE = TOP / FALL[2000];
function drop(z) {
  if (z <= 0) return TOP;
  const i = Math.min(1999, Math.floor(z)), f = Math.min(1, z - i);
  return TOP - (FALL[i] + (FALL[i + 1] - FALL[i]) * f) * SCALE;
}

// height of the snow
export function height(x, z) {
  const a = Math.abs(x - middle(z)), b = Math.max(0, a - HALF);
  let h = drop(z) + 0.004 * Math.min(a, HALF) ** 2 + fbm(x * 0.09, z * 0.09, 2, 9) * 0.16;
  if (b > 0) {
    // a bank, then the flanks: they fall away from the ridge at the top and rise into a valley further down
    const k = -0.34 + 0.62 * sstep(120, 420, z) - 0.2 * sstep(FINISH - 60, FINISH + 120, z);
    h += 3 * (1 - Math.exp(-b / 4)) + k * 170 * (1 - Math.exp(-b / 170));
    h += ((ridged(x * 0.017 + 3.1, z * 0.017 - 1.7, 5, 11) - 0.4) * 22 + fbm(x * 0.05, z * 0.05, 3, 5) * 3) * sstep(4, 60, b);
  }
  if (z < -20) h -= sstep(-20, -140, z) * 90;
  const d = Math.hypot(x - PLAT.x, z - PLAT.z);
  if (d < PLAT.r + 16) h = TOP + (h - TOP) * sstep(PLAT.r, PLAT.r + 16, d);
  return h;
}

// ------------------------------------------------------------ what stands on it
export const RAMP = { len: 8, half: 2.6, h: 1.5 };
export const LOG = { half: 3.4, r: 0.36 };
function lay() {
  let s = 20;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const things = [], ramps = [], coins = [], kinds = ['tree', 'snowman', 'rock', 'log', 'tree', 'ramp', 'rock', 'snowman', 'log', 'tree'];
  const put = (kind, u, z, o) => things.push({ kind, u, x: middle(z) + u, z, y: height(middle(z) + u, z), turn: rnd() * 6.28, ...o });
  let z = 135, side = 1;
  for (let i = 0; z < FINISH - 70; i++) {
    const kind = kinds[i % kinds.length];
    side = rnd() < 0.7 ? -side : side;
    const u = side * (1 + rnd() * (HALF - 4)), gap = 26 - 7 * (z / FINISH) + rnd() * 8; // closer together further down
    if (kind === 'ramp') {
      const v = side * rnd() * 4;
      ramps.push({ z, u: v, x: middle(z + RAMP.len / 2) + v, turn: bearing(z + RAMP.len / 2) });
      for (let k = 0; k < 6; k++) coins.push({ ramp: ramps.length - 1, t: k });
      z += RAMP.len + 58; // room to land
      continue;
    }
    if (kind === 'tree') put('tree', u, z, { r: 0.55, top: 6, size: 5 + rnd() * 3 });
    else if (kind === 'rock') { const size = 1 + rnd() * 0.6; put('rock', u, z, { r: size * 1.05, top: size * 0.8, size }); }
    else if (kind === 'snowman') put('snowman', u * 0.7, z, { r: 0.6, top: 1.8 });
    else put('log', u * 0.6, z, { top: LOG.r * 2, turn: bearing(z) });
    // a row of coins shows a way past
    if (i % 2 === 0) for (let k = 0; k < 5; k++) { const q = z - 6 + k * 3; coins.push({ x: middle(q) - side * 4, z: q, up: 0.7 }); }
    z += gap;
  }
  for (const c of coins) {
    if (c.ramp !== undefined) { // an arc through the air behind the ramp
      const R = ramps[c.ramp], q = R.z + RAMP.len + 3 + c.t * 3;
      c.x = R.x + Math.sin(R.turn) * (q - R.z - RAMP.len / 2) ; c.z = q; c.up = 1.9 + 0.9 * Math.sin((c.t + 0.5) / 6 * Math.PI);
    }
    c.y = height(c.x, c.z) + c.up;
  }
  return { things, ramps, coins };
}
export const { things: THINGS, ramps: RAMPS, coins: COINS } = lay();

// where a ramp is: along it (0 to len) and across it
export const onRamp = (R, x, z) => {
  const dx = x - R.x, dz = z - (R.z + RAMP.len / 2), c = Math.cos(R.turn), s = Math.sin(R.turn);
  return [dx * s + dz * c + RAMP.len / 2, dx * c - dz * s];
};
// what the sled slides on: the snow, or a ramp
export function surfaceAt(x, z) {
  let h = height(x, z);
  for (const R of RAMPS) {
    if (Math.abs(z - R.z - RAMP.len / 2) > RAMP.len) continue;
    const [a, b] = onRamp(R, x, z);
    if (a > 0 && a < RAMP.len && Math.abs(b) < RAMP.half) h += RAMP.h * (a / RAMP.len) ** 1.4;
  }
  return h;
}

// ------------------------------------------------------------ the sled
const G = 9.8, FALLING = 13, HOP = 5.2, DT = 1 / 120;
export class Sled {
  constructor() { this.reset(); }
  reset() {
    Object.assign(this, { x: START.x, z: START.z, yaw: 0, v: 4, vy: 0, grounded: true, safe: 0, turn: 0, time: 0, done: false, stopped: false, air: 0, down: 0, rest: 0, rate: undefined });
    this.y = surfaceAt(this.x, this.z);
    for (const t of THINGS) t.gone = false;
  }
  // steer: 1 left to -1 right. Returns what happened: [{ what: 'hop' | 'air' | 'land' | 'hit' | 'burst' | 'finish', ... }]
  step(dt, { steer = 0, tuck = false, brake = false, hop = false } = {}) {
    const events = [];
    this.rest += dt;
    if (hop && this.grounded && this.down > 0.25 && !this.done) { this.vy = Math.max(this.vy, this.rate || 0) + HOP; this.grounded = false; this.air = 0; events.push({ what: 'hop' }); }
    while (this.rest >= DT) { this.rest -= DT; this.tick(DT, this.done ? 0 : steer, tuck, brake, events); }
    return events;
  }
  tick(dt, steer, tuck, brake, events) {
    if (this.stopped) return;
    if (!this.done) this.time += dt;
    this.safe = Math.max(0, this.safe - dt);
    const way = bearing(this.z), u = this.x - middle(this.z), over = Math.abs(u) - HALF;
    this.turn += (steer * (this.grounded ? 1.35 : 0.4) - this.turn) * Math.min(1, dt * 7);
    let turn = this.turn;
    if (this.grounded) {
      turn += (way - this.yaw) * (steer ? 0.15 : 0.8);          // it likes to run straight down
      if (over > 0) turn -= Math.sign(u) * over * 0.55;          // the banks turn it back
      if (this.done) turn += clamp(-u * 0.08, -0.5, 0.5);
    }
    this.yaw = clamp(this.yaw + turn * dt, way - 0.95, way + 0.95);
    const sx = Math.sin(this.yaw), sz = Math.cos(this.yaw);
    this.down = this.grounded ? this.down + dt : 0;            // how long it has been on the snow
    if (this.grounded) {
      const slope = (surfaceAt(this.x + sx * 0.6, this.z + sz * 0.6) - surfaceAt(this.x - sx * 0.6, this.z - sz * 0.6)) / 1.2;
      let a = -G * slope / Math.hypot(1, slope) - 0.35 - (tuck ? 0.0025 : 0.0042) * this.v * this.v - Math.abs(this.turn) * this.v * 0.035;
      if (brake) a -= 5.5;
      if (over > 0) a -= over * this.v * 0.12;                   // deep snow
      this.v += a * dt;
      if (!this.done) this.v = Math.max(this.v, 5);
    }
    if (this.done) { // glide to a halt next to the big sleigh
      const left = REST - this.z;
      this.v = Math.min(Math.max(this.v, 7), Math.sqrt(Math.max(0, left) * 14));
      if (left < 0.15 || this.v < 0.3) { this.v = 0; this.stopped = true; return; }
    }
    this.x += sx * this.v * dt; this.z += sz * this.v * dt;
    const m = middle(this.z), far = HALF + 7;
    this.x = clamp(this.x, m - far, m + far);

    // up and down: it leaves the ground where that falls away faster than the sled can follow
    const g = surfaceAt(this.x, this.z);
    if (this.grounded) {
      const rate = (g - this.y) / dt;
      if (this.rate !== undefined && rate < this.rate - 25) { this.grounded = false; this.vy = this.rate; this.air = 0; this.y += this.vy * dt; events.push({ what: 'air' }); } else { this.rate = (this.rate ?? 0) + (clamp(rate, -14, 8) - (this.rate ?? 0)) * Math.min(1, dt * 14); this.y = g; }
    } else {
      this.air += dt;
      this.vy -= FALLING * dt; this.y += this.vy * dt;
      if (this.y <= g) { events.push({ what: 'land', air: this.air, hard: this.rateAt(g) - this.vy }); this.y = g; this.grounded = true; this.rate = undefined; this.vy = 0; }
    }
    this.meet(events);
    if (!this.done && this.z > FINISH) { this.done = true; events.push({ what: 'finish' }); }
  }
  rateAt(g) { return (surfaceAt(this.x + Math.sin(this.yaw) * 0.1, this.z + Math.cos(this.yaw) * 0.1) - g) / 0.1 * this.v; }
  meet(events) {
    for (const t of THINGS) {
      if (t.gone || Math.abs(t.z - this.z) > 5 || this.y > t.y + t.top) continue;
      const dx = this.x - t.x, dz = this.z - t.z;
      if (t.kind === 'log') {
        const c = Math.cos(t.turn), s = Math.sin(t.turn), along = dx * s + dz * c, across = dx * c - dz * s;
        if (Math.abs(along) > 0.6 || Math.abs(across) > LOG.half + 0.3) continue;
        if (this.safe) continue;
        this.hurt(t, events, 0.4); this.vy = 4; this.grounded = false; this.air = 0; // thrown over it
        continue;
      }
      const d = Math.hypot(dx, dz), r = t.r + 0.4;
      if (d > r) continue;
      if (t.kind === 'snowman') { t.gone = true; this.v *= 0.85; events.push({ what: 'burst', t }); continue; }
      const side = Math.sign(dx) || 1;                            // slide off round the nearer side
      this.x = t.x + side * Math.sqrt(Math.max(0, r * r - dz * dz)) * 1.02;
      if (this.safe) continue;
      this.hurt(t, events, 0.35);
      this.yaw = clamp(this.yaw + side * 0.3, bearing(this.z) - 0.95, bearing(this.z) + 0.95);
    }
  }
  hurt(t, events, keep) { events.push({ what: 'hit', t, cost: Math.round(8 + this.v * 0.6) }); this.v = Math.max(5, this.v * keep); this.safe = 1.5; }
}
