// The balls on the pool table: sliding, rolling, spin, knocks, cushions and pockets. Metres and seconds, the middle of
// the cloth at 0, x along the table. A ball is {n, x, z, vx, vz, sx, sz, in}: (sx, sz) is how fast its underside turns,
// written as the speed it would roll at, so follow and draw come out of the friction by themselves.
export const A = 1.2, C = 0.6, R = 0.0286, SPOT = -A / 2, FOOT = A / 2;
const STEP = 1 / 900, SLIDE = 2.1, ROLL = 0.115, HOLE = 0.078, SIDE = 0.066;
export const POCKETS = [[-A - 0.022, -C - 0.022, HOLE], [0, -C - 0.047, SIDE], [A + 0.022, -C - 0.022, HOLE], [-A - 0.022, C + 0.022, HOLE], [0, C + 0.047, SIDE], [A + 0.022, C + 0.022, HOLE]];
const K = 0.088, M = 0.068; // how far the cushions stop short of a corner, and half the mouth of a side pocket
export const CUSHIONS = [];
for (const q of [-1, 1]) { CUSHIONS.push([[-A + K, q * C], [-M, q * C]], [[M, q * C], [A - K, q * C]], [[q * A, -C + K], [q * A, C - K]]); }
// the jaws lead from the end of each cushion back into the pocket
export const JAWS = [];
for (const s of [-1, 1]) for (const q of [-1, 1]) JAWS.push([[s * (A - K), q * C], [s * (A - K + 0.05), q * (C + 0.05)]], [[s * A, q * (C - K)], [s * (A + 0.05), q * (C - K + 0.05)]], [[s * M, q * C], [s * (M - 0.012), q * (C + 0.05)]]);
const EDGES = [...CUSHIONS, ...JAWS];

export const ball = (n, x, z) => ({ n, x, z, vx: 0, vz: 0, sx: 0, sz: 0, in: false });
// nine in a diamond: seven colours, a stripe, and the black one in the middle
export function rack(rnd = Math.random) {
  const rest = [1, 2, 3, 4, 5, 6, 7, 9], out = [ball(0, SPOT, 0)], d = R * 2 + 0.0006;
  for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
  [1, 2, 3, 2, 1].forEach((k, r) => { for (let i = 0; i < k; i++) out.push(ball(r === 2 && i === 1 ? 8 : rest.pop(), FOOT + (r - 2) * d * 0.8661, (i - (k - 1) / 2) * d)); });
  return out;
}
export const strike = (b, yaw, v, spin = 0) => { const c = Math.cos(yaw), s = Math.sin(yaw), k = spin > 0 ? spin * 1.15 : spin * 0.85; Object.assign(b, { vx: c * v, vz: s * v, sx: c * v * k, sz: s * v * k }); };
export const moving = (B) => B.some((b) => !b.in && (b.vx || b.vz || b.sx || b.sz));
// is there room for a ball here?
export const clear = (B, x, z, but) => B.every((b) => b === but || b.in || Math.hypot(b.x - x, b.z - z) > R * 2 + 0.002);
export function place(B, b, x) { // back on its spot, or as near as it fits
  for (let k = 0; k < 60; k++) { const at = x + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * R; if (Math.abs(at) < A - R * 2 && clear(B, at, 0, b)) { Object.assign(b, { x: at, z: 0, vx: 0, vz: 0, sx: 0, sz: 0, in: false }); return; } }
}

function one(B, say) {
  for (const b of B) {
    if (b.in) continue;
    const ux = b.vx - b.sx, uz = b.vz - b.sz, u = Math.hypot(ux, uz);
    if (u > 0.012) { // sliding: the cloth drags the ball one way and turns it the other
      const k = Math.min(SLIDE * STEP, u / 3.5) / u; b.vx -= ux * k; b.vz -= uz * k; b.sx += ux * k * 2.5; b.sz += uz * k * 2.5;
    } else {
      const v = Math.hypot(b.vx, b.vz), k = v > 0 ? Math.max(0, 1 - (ROLL + v * 0.035) * STEP / v) : 0; b.vx *= k; b.vz *= k; b.sx = b.vx; b.sz = b.vz;
      if (v < 0.004) b.vx = b.vz = b.sx = b.sz = 0;
    }
    b.x += b.vx * STEP; b.z += b.vz * STEP;
  }
  for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
    const a = B[i], b = B[j]; if (a.in || b.in) continue; const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); if (d >= R * 2 || !d) continue;
    const nx = dx / d, nz = dz / d, lap = (R * 2 - d) / 2; a.x -= nx * lap; a.z -= nz * lap; b.x += nx * lap; b.z += nz * lap;
    const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn <= 0) continue; const p = vn * 0.975; a.vx -= p * nx; a.vz -= p * nz; b.vx += p * nx; b.vz += p * nz; say('ball', vn, a, b);
  }
  for (const b of B) {
    if (b.in) continue;
    for (const [x, z, r] of POCKETS) if (Math.hypot(b.x - x, b.z - z) < r - R * 0.35) { b.in = true; b.px = x; b.pz = z; say('pot', Math.hypot(b.vx, b.vz), b); break; }
    if (b.in || (Math.abs(b.x) < A - R && Math.abs(b.z) < C - R)) continue;
    for (const [p, q] of EDGES) {
      const ex = q[0] - p[0], ez = q[1] - p[1], k = Math.max(0, Math.min(1, ((b.x - p[0]) * ex + (b.z - p[1]) * ez) / (ex * ex + ez * ez))), dx = b.x - p[0] - ex * k, dz = b.z - p[1] - ez * k, d = Math.hypot(dx, dz);
      if (d >= R || !d) continue; const nx = dx / d, nz = dz / d, vn = b.vx * nx + b.vz * nz; b.x += nx * (R - d); b.z += nz * (R - d);
      if (vn < 0) { b.vx -= 1.76 * vn * nx; b.vz -= 1.76 * vn * nz; const sn = b.sx * nx + b.sz * nz; b.sx -= 1.35 * sn * nx; b.sz -= 1.35 * sn * nz; say('rail', -vn, b); }
    }
    if (Math.abs(b.x) > A + 0.2 || Math.abs(b.z) > C + 0.2) { const h = POCKETS.reduce((m, h) => (Math.hypot(b.x - h[0], b.z - h[1]) < Math.hypot(b.x - m[0], b.z - m[1]) ? h : m)); b.in = true; b.px = h[0]; b.pz = h[1]; say('pot', 0, b); }
  }
}
// moves everything on by dt, telling say(what, speed, ball) of each knock and pot
export function run(B, dt, say) { for (let n = Math.max(1, Math.round(dt / STEP)), i = 0; i < n; i++) one(B, say); }
// where the cue ball first meets something along the line: {x, z} of its middle then, and the ball it meets, if any
export function sight(B, b, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw); let t = Math.min(c > 0 ? (A - R - b.x) / c : c < 0 ? (-A + R - b.x) / c : 9, s > 0 ? (C - R - b.z) / s : s < 0 ? (-C + R - b.z) / s : 9), hit = null;
  for (const o of B) { if (o === b || o.in) continue; const dx = o.x - b.x, dz = o.z - b.z, a = dx * c + dz * s, h = Math.abs(dx * s - dz * c); if (a <= 0 || h >= R * 2) continue; const d = a - Math.sqrt(4 * R * R - h * h); if (d < t) { t = Math.max(0, d); hit = o; } }
  return { x: b.x + c * t, z: b.z + s * t, hit };
}
