// Scene 3: Big Lion's Volcano — deliver to a scientific observatory high on an active volcano.
// Rivers of lava wrap around the mountain; cross on rocks that circle in them (rafts.js), or on the one bridge.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { surface, lavaMaterial, lavaLit, lavaSprayMaterial } from '../materials.js';
import { rafts, BASIN } from './rafts.js';
import { noise2, fbm, ridged } from '../noise.js';
import { observatory, hut, mast, dish, station, ropeFence, bollard, PRINT } from './observatory.js';
import { brokenRock, clinker, smoke, flanks, cloudSea, peaks } from './volcanoscape.js';
import { audio } from '../audio.js';

const rand = (a, b) => a + Math.random() * (b - a);
const PEAK = 34;     // summit height
const RAD = 80;      // base radius of the cone
const OBS = { x: 0, z: -21, r: 9 };   // observatory plateau (north flank)
const OBS_H = 26;

// lava rings: [radius, half-width, gap angle centers] — each ring wraps most of the way around
const RINGS = [
  { r: 58, w: 2.6, crossings: [{ a: 2.2, type: 'stones' }] },
  { r: 43, w: 2.2, crossings: [{ a: 1.0, type: 'stones' }, { a: -2.3, type: 'bridge' }] },
  { r: 33.5, w: 1.9, crossings: [{ a: -1.16, type: 'stones' }] },
];
const POOLS = [
  { x: 16, z: 50, r: 4 }, { x: -22, z: 44, r: 3.5 }, { x: 21, z: 21, r: 3.2 }, { x: -36, z: 6, r: 3.5 },
  { x: -12, z: -40, r: 3 }, { x: 29.5, z: -27.5, r: 2.6 },
];
const CRATER_R = 9;
const MOON = new THREE.Vector3(-0.8, 0.5, 0.33).normalize(); // from the side, so the slopes and the dome have relief
const HAZE = '#151a29';
// steaming vents, crusted yellow with sulphur: [x, z, size]
const FUMAROLES = [[-11.5, 9.5, 1], [12.5, 7, 0.8], [-27, 12, 1.1], [27, -22, 1], [-20, 30, 0.9], [36, 36, 1.2], [6, 64.5, 0.7]];

function rawHeight(x, z) {
  const r = Math.hypot(x, z);
  let h = r < RAD ? PEAK * Math.pow(1 - r / RAD, 1.15) : 0;
  // bumps
  h += Math.sin(x * 0.21) * Math.cos(z * 0.17) * 0.8 + Math.sin(x * 0.07 + z * 0.05) * 1.2;
  // crater
  if (r < CRATER_R + 3) h -= Math.pow(Math.max(0, 1 - r / (CRATER_R + 3)), 1.5) * 14;
  return h;
}

// angle distance helper
function angDiff(a, b) { const d = a - b; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }

// the slope before the lava cut into it
function slope(x, z) {
  const h = rawHeight(x, z), dO = Math.hypot(x - OBS.x, z - OBS.z);
  return dO < OBS.r + 6 ? THREE.MathUtils.lerp(OBS_H, h, THREE.MathUtils.smoothstep(dO, OBS.r, OBS.r + 6)) : h;
}

// Signed distance to a flow's shore in metres (negative on the lava). The streams meander and their width varies.
const WIDER = 1.8, meander = (a, ring) => Math.sin(a * 5 + ring.r) * 0.35 + Math.sin(a * 11 + ring.r * 2) * 0.2;
function ringShore(x, z, ring) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), s = ring.r;
  const mid = ring.r + meander(a, ring);
  let wide = 0; for (const c of ring.crossings) if (c.type === 'stones') wide = WIDER * Math.exp(-((angDiff(a, c.a) * ring.r / 9.5) ** 4)); // room for the rafts
  return Math.abs(r - mid) - ring.w - wide + Math.sin(a * 9 + s * 3) * 0.2 + Math.sin(a * 23 + s) * 0.14;
}
function poolShore(x, z, p) {
  const a = Math.atan2(z - p.z, x - p.x);
  return Math.hypot(x - p.x, z - p.z) - p.r + Math.sin(a * 3 + p.x) * 0.3 + Math.sin(a * 7 + p.z) * 0.15;
}
const craterShore = (x, z) => Math.hypot(x, z) - CRATER_R + Math.sin(Math.atan2(z, x) * 5) * 0.35;
// the same to the closest lava, from any distance
const nearestShore = (x, z) => Math.min(craterShore(x, z), ...RINGS.map((q) => ringShore(x, z, q)), ...POOLS.map((p) => poolShore(x, z, p)));
const CRATER_Y = 25.6;   // the lava lake in the crater is level
const TILT = 0.55;       // the streams lie on benches flatter than the mountainside

// levelled ground under the two huts: [x, z, half-size, blend]
const PADS = [[OBS.x + 12, OBS.z + 2, 2.7, 3], [OBS.x - 12, OBS.z - 1, 2.7, 3]];

// Everything about the lava at (x, z): d = distance to the shore (< 0 on lava), y = level of its surface,
// (fx, fz) = flow velocity. Where flows meet, their levels and currents blend into each other.
const L = { d: 0, y: 0, fx: 0, fz: 0 };
function lava(x, z) {
  let W = 0, y = 0, fx = 0, fz = 0, d = 1e9;
  const h = slope(x, z);
  const add = (di, yi, vx, vz) => {
    d = Math.min(d, di);
    const w = Math.exp(-Math.max(-4, di) * 1.6);
    W += w; y += yi * w; fx += vx * w; fz += vz * w;
  };
  const r = Math.hypot(x, z) || 1e-6;
  for (const [i, ring] of RINGS.entries()) {
    const di = ringShore(x, z, ring);
    if (di > 9) continue;
    const c = slope((x / r) * ring.r, (z / r) * ring.r);
    // fastest in the middle of the channel, dragging along the banks
    const v = (i ? 1 : -1) * (1.2 + i * 0.25) * (0.25 + 0.75 * THREE.MathUtils.smoothstep(-di, 0, ring.w));
    // nearly level at the top crossing, where the mountainside is too steep for rafts to lie on
    const flat = i === 2 ? Math.exp(-((angDiff(Math.atan2(z, x), ring.crossings[0].a) / 0.36) ** 4)) : 0;
    let along = v, out = 0; // at a rock crossing the current turns in an eddy, like the rafts in it
    for (const q of ring.crossings) if (q.type === 'stones') {
      const da = Math.atan2(z, x) - q.a, s = Math.atan2(Math.sin(da), Math.cos(da)) * ring.r, k = Math.exp(-((s / (BASIN + 1)) ** 6)), way = i ? 1 : -1;
      const p = THREE.MathUtils.clamp((ring.r + meander(q.a + da, ring) - r) / ((ring.w + WIDER) * 0.63), -1, 1);
      along += (way * 0.95 * p - along) * k; out = 0.95 * s / BASIN * k;
    }
    add(di, c + (h - c) * TILT * (1 - 0.65 * flat) - 0.35, (-z * along + x * out) / r, (x * along + z * out) / r);
  }
  for (const p of POOLS) {
    const di = poolShore(x, z, p);
    if (di > 9) continue;
    const c = slope(p.x, p.z), dx = x - p.x, dz = z - p.z, dd = Math.hypot(dx, dz) || 1, v = 0.35 * Math.min(1, dd);
    add(di, c + (h - c) * TILT - 0.35, ((dx - dz) / dd) * v, ((dz + dx) / dd) * v); // wells up and spirals outwards
  }
  const dc = craterShore(x, z);
  if (dc < 9) { const v = 0.6 * Math.min(1, r / 3); add(dc, CRATER_Y, ((x * 0.8 - z * 0.6) / r) * v, ((z * 0.8 + x * 0.6) / r) * v); }
  L.d = d; L.y = W ? y / W : h; L.fx = W ? fx / W : 0; L.fz = W ? fz / W : 0;
  return L;
}

// Erosion gullies, old flow lobes and hummocks of clinker. It fades out beside the lava, at the crossings, on the
// observatory's terrace and at the landing place, whose shapes matter to the game.
const CROSS = RINGS.flatMap((ring) => ring.crossings.map((c) => [Math.cos(c.a) * ring.r, Math.sin(c.a) * ring.r]));
function rough(x, z, d) {
  const S = THREE.MathUtils.smoothstep, r = Math.hypot(x, z);
  let k = S(d, 0.8, 5.5) * S(Math.hypot(x - OBS.x, z - OBS.z), OBS.r - 0.5, OBS.r + 6) * (0.25 + 0.75 * S(Math.hypot(x, z - 74), 3, 11));
  if (k <= 0) return 0;
  for (const [cx, cz] of CROSS) k *= S(Math.hypot(x - cx, z - cz), 4, 8);
  const u = x / (r || 1), v = z / (r || 1);
  const gully = noise2(u * 5.5 + r * 0.012, v * 5.5, 21) * 1.5 * S(r, 14, 40);
  const lobes = (ridged(x * 0.052, z * 0.052, 3, 4) - 0.5) * 2.1;
  for (const [px, pz, a, b] of PADS) k *= S(Math.hypot(x - px, z - pz), a, a + b);
  return k * (gully + lobes + fbm(x * 0.33, z * 0.33, 3, 9) * 0.55);
}
// beyond the playing field the mountain falls away into the clouds
const away = (x, z) => { const q = Math.max(0, Math.hypot(x, z) - 92); return q ? -q * 0.34 * Math.min(1, q / 40) + fbm(x * 0.02, z * 0.02, 4, 31) * Math.min(1, q / 30) * 7 : 0; };

const BANK = 3; // metres over which the ground eases from the shore back to the mountainside
function heightAt(x, z) {
  const { d, y } = lava(x, z);
  let h = slope(x, z) + rough(x, z, d) + away(x, z);
  for (const [px, pz, a, b] of PADS) { const q = Math.hypot(x - px, z - pz); if (q < a + b) h = THREE.MathUtils.lerp(slope(px, pz), h, THREE.MathUtils.smoothstep(q, a, a + b)); }
  if (d >= BANK) return h;
  if (d < 0) return y - Math.min(0.8, -d * 0.5);
  // chilled lava builds a low levee along the downhill shore
  const S = THREE.MathUtils.smoothstep;
  const levee = 0.42 * S(d, 0, 0.7) * (1 - S(d, 1, BANK)) * S(y - h, -0.4, 0.5);
  let g = THREE.MathUtils.lerp(y, h, S(d, 0, BANK)) + levee;
  // the top crossing lands under the observatory's terrace: a ledge to stand on, leading round to where it is less steep
  const a = Math.atan2(z, x);
  if (a > -1.6 && a < -1 && Math.hypot(x, z) < RINGS[2].r) g = THREE.MathUtils.lerp(g, Math.min(g, y + 0.1 + d * 0.35), (1 - S(d, 1.7, BANK)) * S(a, -1.55, -1.42) * (1 - S(a, -1.18, -1.08)));
  return g;
}

// the terrain asks for the same half-metre grid several times over
const GRID = 183, memo = new Float32Array((GRID * 2 + 1) ** 2).fill(NaN);
function height(x, z) {
  const i = x * 2 + GRID, j = z * 2 + GRID;
  if (i !== Math.floor(i) || j !== Math.floor(j) || i < 0 || j < 0 || i > GRID * 2 || j > GRID * 2) return heightAt(x, z);
  const k = j * (GRID * 2 + 1) + i;
  return Number.isNaN(memo[k]) ? (memo[k] = heightAt(x, z)) : memo[k];
}

// is (x,z) on lava? (ignoring bridges, which are handled by height)
function lavaAt(x, z) { return lava(x, z).d < 0; }
// on the deck of a bridge, seen from above
function onBridge(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  return RINGS.some((ring) => Math.abs(r - ring.r) < ring.w + 2 && ring.crossings.some((c) => c.type === 'bridge' && Math.abs(Math.sin(a - c.a) * r) < 1.4 && angDiff(a, c.a) < 1));
}

export default {
  id: 'volcano',
  resident: 'biglion',
  title: "Big Lion's Volcano Observatory",
  briefing: 'The Christmas Tree is in the Volcano Observatory.',
  details: `<p class="facts">1:02 AM · 34 °C near the vents · Lava flows active · Observatory at 2,140 m</p>
    <p>Glowing embers drift through the air around <b>Big Lion's Volcano</b>. High on its northern flank sits the
    <b>volcano observatory</b>, where scientists study the mountain. The Christmas tree
    stands inside, under the dome, and <b>Big Lion</b> is waiting next to it.</p>
    <p><b>Hot lava is dangerous!</b> Rivers of lava wrap around the volcano — jump across the rocks circling in the lava. Only the middle river has a bridge. They flip over if Fergs lands on them too hard,
    with <kbd>Space</kbd>. Touch the lava and Fergs is vaporized: you have to start the whole climb again!</p>`,
  spawn: [0, 74, Math.PI],
  bounds: [-84, -84, 84, 84],
  coinRoute: [[OBS.x - 12, OBS.z + 3.5], [-26, -6], [24, -14]], // round the observatory and out to the lonely ridges
  establish: { from: [72, 80, 68], via: [36, 46, 86], to: [-7, 6, 84], look: [0, 12, -10], lookTo: [0, 4, 50], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 12, sky: '#050914', fog: [HAZE, 30, 150], fogDensity: 0.0042, weather: 'embers', ambient: 1.7, moon: 3.0, killY: -30,
      hemi: ['#5d6f9c', '#33261f'], env: 1.0, exposure: 1.5, moonColor: '#b9c8f2', moonDir: MOON.toArray(), envGround: '#1a1210',
      skyOpts: { glow: '#ff5a1c', glowAmt: 0.01, milky: 1.6, stars: 1.8, ground: HAZE },
      post: { bloom: 0.42, bloomThreshold: 1.0 },
      ground: 'gravel',
    };
    B.snowy = false;
    B.squad = 2; // many patrols, small ones

    // (the scoria texture is reddish brown: these multipliers turn it to) black clinker, ash drifted into the hollows, oxidised red cinder, sulphur round the vents
    const cRock = new THREE.Color(0.95, 1.95, 2.8), cAsh = new THREE.Color(1.95, 4.0, 6.0), cRust = new THREE.Color(2.1, 2.5, 2.6), cSulphur = new THREE.Color(3.6, 7.0, 2.4), cChar = new THREE.Color(0.45, 0.85, 1.2), cPlat = new THREE.Color(1.6, 3.3, 4.8);
    const S = THREE.MathUtils.smoothstep, STEEP = new THREE.Color(2.1, 0.95, 0.62);
    const tone = (x, z, h, sl) => {
      const c = cRock.clone().lerp(cAsh, S(fbm(x * 0.06, z * 0.06, 4, 40) - sl * 0.45, -0.3, 0.35) * 0.85);
      c.lerp(cRust, S(fbm(x * 0.045 + 9, z * 0.045, 4, 50), 0.12, 0.5) * 0.75 + S(Math.hypot(x, z), 17, 11) * 0.3);
      return c.multiplyScalar(0.92 + 0.28 * noise2(x * 0.9, z * 0.9, 60));
    };
    const groundM = lavaLit(surface('scoria', { vertexColors: true, normal: 1.35, soft: 1, slope: { name: 'basalt', range: [0.6, 0.86], tint: STEEP } }));
    const ground = B.terrain(height, 180, 180, 0.5, (x, z, h, sl) => {
      const c = tone(x, z, h, sl);
      c.lerp(cPlat, 0.7 * (1 - S(Math.hypot(x - OBS.x, z - OBS.z), OBS.r - 1, OBS.r + 3)));
      for (const [fx, fz, k] of FUMAROLES) { const q = Math.hypot(x - fx, z - fz) + noise2(x * 1.3, z * 1.3, 7) * 0.9; if (q < 2.6 * k) c.lerp(cSulphur, 0.8 * S(2.6 * k - q, 0, 1.8 * k)); }
      // scorched beside the lava
      const near = lava(x, z).d;
      if (near < 2.5) c.lerp(cChar, 0.85 * (1 - Math.max(0, near) / 2.5));
      return c;
    }, 0, 0, groundM);
    // the world beyond: the mountain's lower flanks, a sea of cloud, and the Frostpaw peaks standing out of it
    B.terrainInfo = null; // no flat apron
    flanks(B, height, 90, (x, z, h) => tone(x, z, h, 0.3), surface('scoria', { vertexColors: true, normal: 1.35, scale: 5, slope: { name: 'basalt', range: [0.6, 0.86], scale: 9, tint: STEEP } }));
    cloudSea(B, -34, MOON, HAZE);
    peaks(B, -34, MOON, HAZE, [[-38, 470, 190, 105], [-14, 640, 260, 150], [17, 520, 170, 84], [52, 430, 150, 74], [84, 600, 240, 120], [128, 500, 190, 88], [171, 620, 270, 140], [207, 460, 150, 70], [243, 560, 230, 118], [291, 440, 170, 92]]);
    const gp = ground.geometry.attributes.position, glowA = new Float32Array(gp.count);
    for (let i = 0; i < gp.count; i++) glowA[i] = Math.exp(-Math.max(0, lava(gp.getX(i), gp.getZ(i)).d) / 1.9);
    ground.geometry.setAttribute('lavaGlow', new THREE.BufferAttribute(glowA, 1));
    B.animated.push(ground); // keeps its glow attribute (not merged)

    // ------------------------------------------- lava surfaces
    const lavaMat = lavaMaterial();
    B.lavaMat = lavaMat;
    const anim = new THREE.Object3D();
    anim.userData.update = (t) => { lavaMat.userData.update(t); groundM.userData.update(t); };
    B.animated.push(anim);
    B.scene.add(lavaSheet(B, lavaMat));
    for (const ring of RINGS) {
      // crossings
      for (const c of ring.crossings) {
        const x = Math.cos(c.a) * ring.r, z = Math.sin(c.a) * ring.r;
        const y = lava(x, z).y;
        if (c.type === 'bridge') {
          stairBridge(B, ring, c.a);
          const sign = new THREE.PointLight('#ffcc80', 5, 10, 1.5);
          sign.position.set(x, y + 3.6, z); B.scene.add(sign);
        } else {
          // rafts of cooled lava go round in the eddy there (jump!)
          const i = RINGS.indexOf(ring), way = i ? 1 : -1, off = (ring.w + WIDER) * 0.63;
          rafts(B, { off, level: (px, pz) => lava(px, pz).y, lane: (k, s) => { const r = ring.r - k * off, a = c.a + way * s / r, m = r + meander(a, ring); return [Math.cos(a) * m, Math.sin(a) * m]; } });
          const glowMark = new THREE.PointLight('#ffd27a', 4, 8, 1.5);
          glowMark.position.set(x, y + 2.8, z); B.scene.add(glowMark);
        }
      }
      // ambient lava glow lights around the ring
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ring.r;
        const l = new THREE.PointLight('#ff5500', 12, 22, 1.6);
        const x = Math.cos(a) * ring.r, z = Math.sin(a) * ring.r;
        l.position.set(x, lava(x, z).y + 2.6, z);
        B.scene.add(l);
      }
    }
    // ------------------------------------------- lava fountains: the crater and the hottest pools erupt
    const vent = (x, z, power, size) => fountain(B, x, z, lava(x, z).y, power, size, lavaMat.userData.vents);
    const onRing = (i, a) => [Math.cos(a) * RINGS[i].r, Math.sin(a) * RINGS[i].r];
    lavaMat.userData.vents.used = 0;
    this._fountains = [
      vent(0, 0, 17, 1.5), vent(POOLS[0].x, POOLS[0].z, 9, 1), vent(POOLS[3].x, POOLS[3].z, 8, 0.95),
      vent(POOLS[2].x, POOLS[2].z, 7.5, 0.9), vent(...onRing(0, 1.6), 7, 0.85), vent(...onRing(1, -2.8), 6.5, 0.8),
    ];
    const cl = new THREE.PointLight('#ff4400', 30, 50, 1.5);
    cl.position.set(0, CRATER_Y + 6, 0);
    B.scene.add(cl);
    // the crater's plume bends away on the wind; fumaroles steam on the slopes
    smoke(B, [
      { x: 0, y: CRATER_Y + 1, z: 0, n: 74, rise: 105, spread: [4.2, 27], speed: 0.0125, wind: 88, ash: 0.85, glow: 1.5 },
      { x: 1, y: CRATER_Y, z: 1, n: 12, rise: 17, spread: [2.4, 6], speed: 0.05, wind: 7, ash: 0.35, glow: 1.6, opacity: 0.32 },
      ...FUMAROLES.map(([x, z, k]) => ({ x, y: height(x, z) + 0.1, z, n: 30, rise: 7.5 * k, spread: [0.36 * k, 2.3 * k], speed: 0.09, wind: 3.6, ash: 0, glow: 0.05, opacity: 0.27 })),
    ], MOON);

    // ------------------------------------------- the observatory (door facing south) and its outstations
    const ox = OBS.x, oz = OBS.z, oy = OBS_H;
    observatory(B, ox, oy, oz);
    // a trodden concrete apron round it
    const apron = new THREE.Mesh(new THREE.RingGeometry(6.6, 8.25, 72, 1), surface('pavers', { color: '#77736d', scale: 3.2 }));
    apron.rotation.x = -Math.PI / 2; apron.position.set(ox, oy + 0.03, oz); apron.receiveShadow = true; B.scene.add(apron);
    hut(B, ox + 12, oz + 2, 4, 3, 2.5, { face: 3, color: '#7b8a80', sign: PRINT.hut });
    hut(B, ox - 12, oz - 1, 3, 4, 2.4, { face: 1, color: '#8a7f66', sign: PRINT.gas, generator: true });
    mast(B, ox + 8.6, oz + 5.4);
    dish(B, ox - 8.4, oz + 7.4, -0.9);
    for (const [x, z, ry] of [[-6, 15.5, 0.4], [24, 9.5, -0.5], [-31, 24, 0.9], [27, 48, -0.2], [-16.5, -31, 2.6]]) if (!lavaAt(x, z)) station(B, x, z, ry);
    // a rope along the rim in front of the observatory, and lamps on the way to the door
    ropeFence(B, Array.from({ length: 12 }, (_, i) => { const a = (-128 + i * 7) * Math.PI / 180; return [Math.cos(a) * 10.4, Math.sin(a) * 10.4]; }), [[2, Math.PI], [9, Math.PI]]);
    for (const [x, z] of [[-2.6, 9.1], [2.6, 9.1], [-6.6, 10.2], [6.6, 10.2]]) bollard(B, ox + x, oz + z);

    // ------------------------------------------- bear guards
    B.patrol([[ox - 8, oz + 10, 1.5], [ox + 8, oz + 10, 1.5]]);          // in front of the observatory
    B.patrol([[ox, oz + 4.5, 0], [ox - 3.1, oz + 1.6, 1.5], [ox + 2.9, oz + 1.9, 1.5]]);  // inside
    B.patrol([[ox + 16.5, oz - 0.5, 1], [ox + 16.5, oz + 9, 1]]);          // east sheds
    B.patrol([[ox - 15.5, oz - 2.5, 1], [ox - 15.5, oz + 11, 1]]);         // west sheds
    B.patrol([[-12, 47, 1], [8, 47, 1]]);                                // lower slope, between rings 1 and 2
    B.patrol([[-8, 10, 1], [10, 8, 1], [14, -4, 1], [9, -12, 0], [-12, -7, 1], [-13, 2, 0]]); // around the crater rim
    B.patrol([[-35, 35, 1], [-48, 10, 1]]);
    B.patrol([[30, 40, 1], [44, 24, 1]]);

    // ------------------------------------------- rocks (cover) and ash shrubs (hiding)
    const rockM = surface('basalt', { scale: 2.1, normal: 1.3, color: new THREE.Color(1.7, 1.68, 1.66) });
    const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;
    const r = rng(1234);
    let placed = 0;
    for (let i = 0; i < 260 && placed < 46; i++) {
      const a = r() * Math.PI * 2, rr = 14 + r() * 64;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      if (lavaAt(x, z) || Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 3) continue;
      let ok = true;
      for (const ring of RINGS) if (Math.abs(Math.hypot(x, z) - ring.r) < ring.w + 2.5) ok = false;
      for (const ring of RINGS) for (const c of ring.crossings) if (Math.hypot(x - Math.cos(c.a) * ring.r, z - Math.sin(c.a) * ring.r) < 7) ok = false;
      if (Math.abs(x) < 3 && z > 60) ok = false;
      // keep the guards' routes clear
      for (const path of B.patrols) for (let k = 0; k < path.length; k++) {
        const p0 = path[k].p, p1 = path[(k + 1) % path.length].p;
        const dx = p1.x - p0.x, dz = p1.z - p0.z, L2 = dx * dx + dz * dz || 1;
        const t = THREE.MathUtils.clamp(((x - p0.x) * dx + (z - p0.z) * dz) / L2, 0, 1);
        if (Math.hypot(x - p0.x - dx * t, z - p0.z - dz * t) < 4.5) ok = false;
      }
      if (!ok) continue;
      const s = 1 + r() * 1.8;
      const rock = new THREE.Mesh(brokenRock(placed % 9), rockM);
      const y = height(x, z);
      rock.scale.set(s * (0.9 + r() * 0.4), s * (0.8 + r() * 0.5), s * (0.9 + r() * 0.4));
      rock.position.set(x, y + s * 0.35, z); rock.rotation.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4);
      B.rock(rock, { bed: true }); // solid to the exact shape of the stone
      placed++;
    }
    // loose clinker everywhere, thickest on the levees beside the flows
    clinker(B, rockM, 2700, (q) => {
      const a = q() * Math.PI * 2, rr = 11 + Math.sqrt(q()) * 74, x = Math.cos(a) * rr, z = Math.sin(a) * rr, d = lava(x, z).d;
      if (d < 0.5 || q() > 0.35 + Math.exp(-d / 3) || Math.hypot(x - ox, z - oz) < 9.5) return null;
      return [x, B.groundAt(x, z), z, 0.05 + 0.3 * q() ** 3.5];
    });
    const shrubs = [[6, 66], [-10, 60], [18, 54], [-30, 50], [-8, 50], [26, 40], [-14, 38], [-40, 26], [36, 6], [16, 24], [-24, 20], [8, 14], [-10, -10], [12, -12], [-16, -26], [16, -26], [-6, -36], [10, -38]];
    for (const [x, z] of shrubs) if (!lavaAt(x, z)) B.bush(x, z, 1.1, null, '#4a3b2a', false, { tint: '#ff9a5c', wood: '#1d150e', core: 0.62 });

    // ------------------------------------------- the tree in the observatory, and Big Lion beside it
    B.tree(ox - 1.75, oz - 4.85);
    B.waiting('biglion', ox - 3.75, oz - 2.75, ox - 0.4, oz - 1.1);

    return B;
  },
  groundSurface(x, z) { return Math.hypot(x - OBS.x, z - OBS.z) < 8.2 ? 'stone' : 'gravel'; },
  indoor(x, z, y) { return Math.hypot(x - OBS.x, z - OBS.z) < 6.5 && y > OBS_H - 1 && y < OBS_H + 11 ? 0.8 : 0; },
  // the drum's walls keep its lamps in and the glow of the lava out
  lightCost(l, p) { const a = this.indoor(l.x, l.z, l.y), b = this.indoor(p.x, p.z, p.y); return a === b ? 0 : b ? Infinity : 30; },
  room(x, z, y) { return this.indoor(x, z, y) ? 'dome' : 'slope'; },
  // the crater roars, the flows churn and gloop along their banks, vents hiss, and the mountain grumbles
  soundscape() {
    const at = (x, y, z) => new THREE.Vector3(x, y, z), D = Math.PI / 180, inObs = (deg, r, h) => at(OBS.x + Math.cos(deg * D) * r, OBS_H + h, OBS.z + Math.sin(deg * D) * r);
    this._shore = at(0, 1e4, 0); // the lava nearest to the listener, see sound()
    return {
      rooms: ['slope', 'dome'],
      out: [['furnace', 0.24, { cut: 1600 }], ['mudpots', 0.1, { cut: 900 }], ['wind_low', 0.3, { gust: [0.45, 1.1], every: 4 }], ['wind_mid', 0.13, { gust: [0.1, 1], every: 5 }]],
      emitters: [
        { name: 'furnace', at: at(0, CRATER_Y + 2, 0), vol: 0.75, rate: 0.85, ref: 11, far: 130, out: true },
        { name: 'churn', at: this._shore, vol: 0.75, ref: 3.5, far: 34, out: true },
        { name: 'mudpots', at: this._shore, vol: 0.8, ref: 3, far: 26, out: true },
        { name: 'crust', at: this._shore, vol: 1, ref: 2, far: 16, out: true },
        ...FUMAROLES.map(([x, z, k]) => ({ name: 'steam', at: at(x, slope(x, z) + 0.4, z), vol: 0.5 * k, rate: 1.15 - k * 0.2, ref: 2.2, far: 26, out: true })),
        ...this._fountains.map((f) => ({ name: 'furnace', at: at(f.x, lava(f.x, f.z).y + 2, f.z), vol: 0.6, rate: 1.75 - f.power * 0.04, ref: 3 + f.power * 0.35, far: 70, out: true, level: () => Math.max(0, f.level() - 0.12) })),
        { name: 'generator', at: at(OBS.x - 12, OBS_H + 1.4, OBS.z - 1), vol: 0.6, ref: 2.4, far: 34, out: true, walls: 0 },
        { name: 'compressor', at: at(OBS.x + 12, OBS_H + 1.7, OBS.z + 2), vol: 0.25, ref: 1.8, far: 16, out: true, walls: 0 },
        { name: 'fans', at: inObs(178, 5.4, 1.2), vol: 0.5, ref: 1.4, far: 13 }, // the racks of instruments
        { name: 'pen', at: inObs(273, 5.3, 1.1), vol: 0.6, ref: 0.9, far: 8 }, { name: 'pen', at: inObs(284, 5.3, 1.1), vol: 0.6, rate: 0.9, ref: 0.9, far: 8 }, // the seismographs
      ],
      events: [
        { every: [11, 30], run: () => audio.play('rumble', { at: at(0, 10, 0), vol: 0.9, rate: rand(0.75, 1), vary: 0, ref: 60, far: 1e4, rolloff: 0.4, outside: true, walls: 0 }) },
        { every: [35, 90], first: 12, run: () => audio.play('blast', { at: at(0, CRATER_Y + 4, 0), vol: 0.5, rate: 0.8, ref: 26, far: 1e4, outside: true, walls: 0 }) },
      ],
      sounds: ['rumble', 'blast', 'splatter', 'sear'],
    };
  },
  sound(lvl) {
    // each fountain goes up with a boom, and what it threw comes down a moment later
    for (const f of this._fountains || []) {
      if (f.burst) {
        const at = new THREE.Vector3(f.x, lava(f.x, f.z).y + 2, f.z), ref = 3 + f.power * 0.5;
        audio.play('blast', { at, vol: 0.5, rate: 1.7 - f.power * 0.045, ref, far: 130, outside: true });
        for (const t of [0.9, 1.9, 2.8]) audio.play('splatter', { at, vol: 0.4, rate: 1.25 - f.power * 0.03, ref: ref * 0.7, far: 60, delay: t + Math.random() * 0.5, outside: true });
      }
      f.burst = false;
    }
    // walk down the distance field to the closest shore
    this._sndT = (this._sndT || 0) - 1;
    if (this._sndT > 0) return;
    this._sndT = 6;
    let { x, z } = lvl.ear;
    for (let i = 0; i < 5; i++) {
      const d = nearestShore(x, z);
      if (d < 0.2) break;
      const gx = nearestShore(x + 0.4, z) - d, gz = nearestShore(x, z + 0.4) - d, k = d / (Math.hypot(gx, gz) || 1);
      x -= gx * k; z -= gz * k;
    }
    this._shore?.set(x, lava(x, z).y, z);
  },
  // automatic checkpoints: any spot on solid ground well away from lava
  safe(x, z) {
    for (let a = 0; a < 8; a++) if (lavaAt(x + Math.cos(a) * 3, z + Math.sin(a) * 3)) return false;
    return !lavaAt(x, z);
  },
  lavaLevel(x, z) { return lava(x, z).y; },
  // `nav`: asked by the guards' path grid, which looks at the ground and doesn't know about the bridges above it
  hazard(x, z, y, lvl, nav) {
    const { d, y: top } = lava(x, z);
    if (d > (nav ? 0.3 : -0.12) || (nav && onBridge(x, z))) return null;
    // only when Fergs' feet are at the lava's surface (bridges and stones lift him above it)
    return y < top + 0.1 ? 'lava' : null;
  },
};

// One continuous sheet over all the flows. It dips under the banks, so the shore is wherever ground and lava meet.
function lavaSheet(B, material) {
  const S = 0.4, R = 64, n = Math.ceil((R * 2) / S), id = new Int32Array((n + 1) * (n + 1)).fill(-1);
  const pos = [], nor = [], flow = [], edge = [], idx = [], D = new Float32Array(id.length);
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) D[j * (n + 1) + i] = lava(-R + i * S, -R + j * S).d;
  const surf = (x, z) => { const q = lava(x, z); return q.y - Math.max(0, q.d) * 1.1; };
  const vert = (i, j) => {
    const k = j * (n + 1) + i;
    if (id[k] < 0) {
      const x = -R + i * S, z = -R + j * S, y = surf(x, z), e = 0.3;
      const nx = surf(x - e, z) - surf(x + e, z), nz = surf(x, z - e) - surf(x, z + e), l = Math.hypot(nx, 2 * e, nz);
      const q = lava(x, z);
      id[k] = pos.length / 3;
      pos.push(x, y, z); nor.push(nx / l, (2 * e) / l, nz / l); flow.push(q.fx, q.fz); edge.push(-q.d);
    }
    return id[k];
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = j * (n + 1) + i;
    if (Math.min(D[k], D[k + 1], D[k + n + 1], D[k + n + 2]) > 0.7) continue;
    const a = vert(i, j), b = vert(i, j + 1), c = vert(i + 1, j + 1), d = vert(i + 1, j);
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('lavaFlow', new THREE.Float32BufferAttribute(flow, 2));
  g.setAttribute('lavaEdge', new THREE.Float32BufferAttribute(edge, 1));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  B.animated.push(m); // keeps its own attributes (not merged)
  return m;
}

// A steel stair-bridge climbing the mountainside over a ring of lava, from bank to bank along angle `a`.
// Treads, stringers and railings are laid out from the same numbers as their colliders.
// (`out`: how far beyond the lower shore it starts; less where another stream is close by).
function stairBridge(B, ring, a, out = 2.4) {
  const W = 2.6, RUN = 0.33, ca = Math.cos(a), sa = Math.sin(a), rot = -a;
  const r0 = ring.r + ring.w + out, r1 = ring.r - ring.w - 1.9, n = Math.round((r0 - r1) / RUN), run = (r0 - r1) / n;
  const g = (r) => Math.min(...[-1, 0, 1].map((s) => B.groundAt(ca * r - sa * s * W * 0.45, sa * r + ca * s * W * 0.45)));
  const gTop = (r) => Math.max(...[-1, 0, 1].map((s) => B.groundAt(ca * r - sa * s * W * 0.45, sa * r + ca * s * W * 0.45)));
  const y0 = g(r0 + 0.25) + 0.2, y1 = gTop(r1) + 0.1;
  // arched just enough to stay clear of the lava
  let arch = 0;
  const deck = (i) => { const t = i / (n - 1); return y0 + (y1 - y0) * t + arch * Math.sin(Math.PI * t); };
  for (; arch < 1.6; arch += 0.05) {
    let clear = true;
    for (let i = 1; i < n - 1; i++) { const r = r0 - (i + 0.5) * run, q = lava(ca * r, sa * r); if (deck(i) < (q.d < 0.3 ? q.y + 0.5 : gTop(r) - 0.12)) clear = false; }
    if (clear) break;
  }
  // leave out the lowest steps where the bank already covers them
  let first = 0;
  for (let i = 0; i < n / 2; i++) if (deck(i) < g(r0 - (i + 0.5) * run) + 0.02) first = i + 1;
  const plank = surface('metal', { color: '#6f7479', roughness: 0.95, metalness: 0.6, scale: 0.8, normal: 2.2 }), beamM = surface('metal', { color: '#5c3b2c', roughness: 1.2, metalness: 0.3 }), iron = surface('metal', { color: '#b98a1c', roughness: 1.0, metalness: 0.15 }); // galvanised treads, rusty stringers, yellow rails
  const put = (geo, m, r, y, side, tilt = 0) => {
    const o = new THREE.Mesh(geo, m);
    o.position.set(ca * r - sa * side, y, sa * r + ca * side);
    o.rotation.set(0, rot, tilt); o.castShadow = o.receiveShadow = true;
    B.scene.add(o);
  };
  const tread = new THREE.BoxGeometry(run + 0.05, 0.09, W), riser = new THREE.BoxGeometry(0.05, 1, W - 0.1), post = new THREE.BoxGeometry(0.07, 1.0, 0.07);
  for (let i = first; i < n; i++) {
    const r = r0 - (i + 0.5) * run, y = deck(i), x = ca * r, z = sa * r;
    put(tread, plank, r, y - 0.045, 0);
    const rise = i ? y - deck(i - 1) : 0.3;
    if (rise > 0.02) { const o = riser.clone(); o.scale(1, rise + 0.02, 1); put(o, beamM, r + run / 2 - 0.03, y - rise / 2 - 0.05, 0); }
    B.oblock(x, z, run, W, rot, y - 3, y, false, 'metal');
    B.colliders[B.colliders.length - 1].step = true;
    const next = Math.min(n - 1, i + 1), dy = (deck(next) - deck(Math.max(0, i - 1))) / (next - Math.max(0, i - 1));
    const len = Math.hypot(run, dy) + 0.03, tilt = -Math.atan2(dy, run);
    for (const sd of [-1, 1]) {
      const e = sd * (W / 2 - 0.05);
      put(new THREE.BoxGeometry(len, 0.42, 0.1), beamM, r, y - 0.2 - dy * 0.5, sd * (W / 2 + 0.03), tilt);   // stringer
      put(new THREE.BoxGeometry(len, 0.08, 0.1), iron, r, y + 0.98, e, tilt);     // hand rail
      put(new THREE.BoxGeometry(len, 0.045, 0.045), iron, r, y + 0.52, e, tilt);  // mid rail
      if ((i - first) % 4 === 0 || i === n - 1) put(post, iron, r, y + 0.48, e);
      // solid railing, following the steps
      B.oblock(x - sa * e, z + ca * e, run + 0.02, 0.12, rot, y - 3, y + 1.02, false, 'metal');
    }
  }
}

// ---------------------------------------------------------------- a lava fountain
// Pulses of ragged gobbets thrown up on ballistic arcs. They cool as they fly and splash back into the lava.
function fountain(B, x, z, y, power, size, vents) {
  const N = Math.round(300 + power * 45);
  const pos = new Float32Array(N * 3), vel = new Float32Array(N * 3), info = new Float32Array(N * 3), life = new Float32Array(N).fill(-1), full = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -999; info[i * 3 + 2] = Math.random(); }
  const quad = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry();
  geo.index = quad.index; geo.setAttribute('position', quad.attributes.position);
  const attr = { gPos: pos, gVel: vel, gInfo: info };
  for (const k in attr) { const at = new THREE.InstancedBufferAttribute(attr[k], 3); at.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, at); }
  geo.instanceCount = N;
  const spray = new THREE.Mesh(geo, lavaSprayMaterial()); spray.frustumCulled = false; spray.renderOrder = 3;
  B.scene.add(spray);
  // light that flares with each eruption
  const light = new THREE.PointLight('#ff6a1a', 0, 18 + power * 2, 1.6); light.position.set(x, y + 3, z); B.scene.add(light);
  const slot = vents[vents.used++];
  slot.set(x, z, 0.7 + size * 0.7, 0);
  let next = 1 + Math.random() * 5, until = 0, acc = 0, lvl = 0, k = 0;
  const F = { x, z, power, burst: false, level: () => lvl };
  spray.userData.update = (t, dt) => {
    dt = Math.min(dt, 0.05);
    if (t > next) { until = t + 2.2 + Math.random() * 3; next = until + 4 + Math.random() * 8; F.burst = true; }
    const on = t < until;
    lvl += ((on ? 1 : 0.12) - lvl) * Math.min(1, dt * 3);
    slot.w = lvl;
    // the jet surges and sags several times a second
    const surge = 0.72 + 0.2 * Math.sin(t * 7.3 + x) + 0.12 * Math.sin(t * 17.1 + z);
    acc += dt * (on ? (130 + power * 14) * (0.5 + surge) : 9);
    while (acc >= 1) {
      acc -= 1;
      const i = k * 3, a = Math.random() * Math.PI * 2, q = Math.random(), j = k; k = (k + 1) % N;
      // a tight fast core, with a skirt of slower, wider spatter
      const core = q < 0.65, spread = (on ? (core ? 0.09 : 0.26) : 0.3) * power * Math.sqrt(Math.random());
      const up = power * (on ? surge * (core ? 0.8 + Math.random() * 0.35 : 0.35 + Math.random() * 0.45) : 0.18 + Math.random() * 0.22);
      const o = Math.random() * 0.25 * size;
      pos[i] = x + Math.cos(a) * o; pos[i + 1] = y + 0.1; pos[i + 2] = z + Math.sin(a) * o;
      vel[i] = Math.cos(a) * spread; vel[i + 1] = up; vel[i + 2] = Math.sin(a) * spread;
      full[j] = size * (0.07 + 0.3 * Math.random() ** 3 + (core ? 0.04 : 0));
      life[j] = 0;
    }
    for (let j = 0; j < N; j++) {
      if (life[j] < 0) continue;
      const i = j * 3;
      life[j] += dt;
      vel[i + 1] -= 9.8 * dt;
      pos[i] += vel[i] * dt; pos[i + 1] += vel[i + 1] * dt; pos[i + 2] += vel[i + 2] * dt;
      if (pos[i + 1] < y - 0.2) { life[j] = -1; pos[i + 1] = -999; info[i] = 0; continue; }
      info[i] = full[j] * Math.min(1, 0.5 + life[j] * 3);
      // small drops cool faster than big ones
      info[i + 1] = 0.98 - Math.min(0.72, life[j] * (0.13 + 0.05 / (full[j] + 0.08)));
    }
    for (const n in attr) geo.attributes[n].needsUpdate = true;
    light.intensity = (3 + power * 1.5) * lvl * (0.8 + surge * 0.25);
  };
  B.animated.push(spray);
  return F;
}
