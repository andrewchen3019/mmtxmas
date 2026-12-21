// Small deterministic 2D noise helpers for terrain.
function hash(i, j, seed) {
  let h = (i * 374761393 + j * 668265263 + seed * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

// gradient-ish value noise in [-1, 1]
export function noise2(x, y, seed = 0) {
  const i = Math.floor(x), j = Math.floor(y);
  const fx = x - i, fy = y - j;
  const g = (a, b) => {
    const h = hash(a, b, seed) * Math.PI * 2;
    return [Math.cos(h), Math.sin(h)];
  };
  const dot = (a, b, dx, dy) => { const v = g(a, b); return v[0] * dx + v[1] * dy; };
  const u = fade(fx), v = fade(fy);
  const n00 = dot(i, j, fx, fy), n10 = dot(i + 1, j, fx - 1, fy), n01 = dot(i, j + 1, fx, fy - 1), n11 = dot(i + 1, j + 1, fx - 1, fy - 1);
  return ((n00 * (1 - u) + n10 * u) * (1 - v) + (n01 * (1 - u) + n11 * u) * v) * 1.41;
}

// fractal Brownian motion in about [-1, 1]
export function fbm(x, y, oct = 5, seed = 0) {
  let a = 0.5, f = 1, s = 0, n = 0;
  for (let o = 0; o < oct; o++) { s += noise2(x * f, y * f, seed + o) * a; n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

// ridged multifractal in [0, 1]: sharp crests like eroded alpine ridges and arêtes
export function ridged(x, y, oct = 6, seed = 0) {
  let a = 0.5, f = 1, s = 0, n = 0, w = 1;
  for (let o = 0; o < oct; o++) {
    let r = 1 - Math.abs(noise2(x * f, y * f, seed + o * 7));
    r *= r;
    r *= w;
    w = Math.min(1, r * 1.6);
    s += r * a; n += a;
    a *= 0.5; f *= 2.1;
  }
  return s / n;
}
