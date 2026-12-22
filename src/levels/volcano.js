// Scene 3: Mount Roarfire — deliver to a scientific observatory high on an active volcano.
// Rivers of lava wrap around the mountain; cross on bridges or stepping stones.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow } from '../models.js';
import { surface, lavaMaterial, lavaLit, lavaSprayMaterial, rockGeometry, steppingStoneGeometry, smokeTexture } from '../materials.js';
import { M } from './common.js';
import { audio } from '../audio.js';

const PEAK = 34;     // summit height
const RAD = 80;      // base radius of the cone
const OBS = { x: 0, z: -21, r: 9 };   // observatory plateau (north flank)
const OBS_H = 26;

// lava rings: [radius, half-width, gap angle centers] — each ring wraps most of the way around
const RINGS = [
  { r: 58, w: 2.6, crossings: [{ a: -0.6, type: 'bridge' }, { a: 2.2, type: 'stones' }] },
  { r: 43, w: 2.2, crossings: [{ a: 1.0, type: 'stones' }, { a: -2.3, type: 'bridge' }] },
  { r: 33.5, w: 1.9, crossings: [{ a: -1.2, type: 'stones' }, { a: 0.4, type: 'bridge', out: 2 }] },
];
const POOLS = [
  { x: 16, z: 50, r: 4 }, { x: -22, z: 44, r: 3.5 }, { x: 21, z: 21, r: 3.2 }, { x: -36, z: 6, r: 3.5 },
  { x: -12, z: -40, r: 3 }, { x: 18, z: -36, r: 2.6 },
];
const CRATER_R = 9;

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
function ringShore(x, z, ring) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), s = ring.r;
  const mid = ring.r + Math.sin(a * 5 + s) * 0.35 + Math.sin(a * 11 + s * 2) * 0.2;
  return Math.abs(r - mid) - ring.w + Math.sin(a * 9 + s * 3) * 0.2 + Math.sin(a * 23 + s) * 0.14;
}
function poolShore(x, z, p) {
  const a = Math.atan2(z - p.z, x - p.x);
  return Math.hypot(x - p.x, z - p.z) - p.r + Math.sin(a * 3 + p.x) * 0.3 + Math.sin(a * 7 + p.z) * 0.15;
}
const craterShore = (x, z) => Math.hypot(x, z) - CRATER_R + Math.sin(Math.atan2(z, x) * 5) * 0.35;
const CRATER_Y = 25.6;   // the lava lake in the crater is level
const TILT = 0.55;       // the streams lie on benches flatter than the mountainside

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
    const v = (i % 2 ? 1 : -1) * (1.2 + i * 0.25) * (0.25 + 0.75 * THREE.MathUtils.smoothstep(-di, 0, ring.w));
    add(di, c + (h - c) * TILT - 0.35, (-z / r) * v, (x / r) * v);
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

const BANK = 3; // metres over which the ground eases from the shore back to the mountainside
function height(x, z) {
  const h = slope(x, z), { d, y } = lava(x, z);
  if (d >= BANK) return h;
  if (d < 0) return y - Math.min(0.8, -d * 0.5);
  // chilled lava builds a low levee along the downhill shore
  const S = THREE.MathUtils.smoothstep;
  const levee = 0.42 * S(d, 0, 0.7) * (1 - S(d, 1, BANK)) * S(y - h, -0.4, 0.5);
  return THREE.MathUtils.lerp(y, h, S(d, 0, BANK)) + levee;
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
  title: 'Mount Roarfire Observatory',
  place: ['lava', 'observatory'], // what the bears call it on the radio: outdoors, indoors
  objective: 'Climb the volcano, find the hidden Christmas tree near the observatory, and leave a present.',
  briefing: `<p>Glowing embers drift through the air around <b>Mount Roarfire</b>. High on its northern flank sits the
    <b>Roarfire Volcano Observatory</b>, where scientists study the mountain.</p>
    <p>🔥 <b>Hot lava is dangerous!</b> Rivers of lava wrap around the volcano — find the bridges or hop across the stepping stones
    with <kbd>Space</kbd>. Touch the lava and Fergs is vaporized: you have to start the whole climb again!</p>
    <p>The bear guards here won't set foot in lava either…</p>`,
  success: 'The volcanologists will find a present under their tree, right next to the seismograph. Toasty!',
  spawn: [0, 74, Math.PI],
  // jump points for Explore (test) mode
  explore: [
    { name: 'Foot of the volcano (start)', at: [0, 74] },
    { name: 'Observatory', at: [4, -14] },
    { name: 'Crater rim', at: [0, 13] },
  ],
  bounds: [-84, -84, 84, 84],
  info: { kicker: 'Delivery 3 · Mount Roarfire', facts: ['🕛 1:02 AM', '🌡️ 34 °C near the vents', '🌋 Lava flows active', '🔭 Observatory at 2,140 m'] },
  establish: { from: [72, 80, 68], via: [36, 46, 86], to: [-7, 6, 84], look: [0, 12, -10], lookTo: [0, 4, 50], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 12, sky: '#050208', fog: ['#2a120c', 30, 150], weather: 'embers', ambient: 1.15, moon: 1.4, killY: -30,
      hemi: ['#a090c0', '#a04a20'], env: 1.25, exposure: 1.6, moonColor: '#b0b8ff',
      skyOpts: { glow: '#ff4a10', glowAmt: 0.55, milky: 0.8, stars: 0.9 },
      post: { bloom: 0.5, bloomThreshold: 1.0 },
      ambience: 'lava', ground: 'gravel',
    };
    B.snowy = false;
    B.squad = 2; // many patrols, small ones

    const cRock = new THREE.Color(1.7, 1.6, 1.55), cAsh = new THREE.Color(2.0, 1.85, 1.75), cChar = new THREE.Color(0.75, 0.62, 0.58), cPlat = new THREE.Color(2.0, 1.95, 1.9);
    const groundM = lavaLit(surface('scoria', { vertexColors: true, slope: { name: 'basalt', range: [0.62, 0.86] } }));
    const ground = B.terrain(height, 180, 180, 0.5, (x, z, h, sl) => {
      const c = cRock.clone().lerp(cAsh, THREE.MathUtils.clamp(Math.sin(x * 0.3) * Math.cos(z * 0.25) * 0.5 + 0.5, 0, 1) * 0.6);
      if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 1) c.copy(cPlat);
      // scorched beside the lava
      const near = lava(x, z).d;
      if (near < 2.5) c.lerp(cChar, 0.75 * (1 - Math.max(0, near) / 2.5));
      return c;
    }, 0, 0, groundM);
    const gp = ground.geometry.attributes.position, glowA = new Float32Array(gp.count);
    for (let i = 0; i < gp.count; i++) glowA[i] = Math.exp(-Math.max(0, lava(gp.getX(i), gp.getZ(i)).d) / 3.2);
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
          stairBridge(B, ring, c.a, c.out);
          const sign = new THREE.PointLight('#ffcc80', 5, 10, 1.5);
          sign.position.set(x, y + 3.6, z); B.scene.add(sign);
        } else {
          // stepping stones (jump!), rising from the lower bank to the upper one
          const n = 3, at = (r) => B.groundAt(Math.cos(c.a) * r, Math.sin(c.a) * r);
          const y0 = at(ring.r + ring.w + 0.5), y1 = at(ring.r - ring.w - 0.5);
          for (let i = 0; i < n; i++) {
            const t = ring.w - ((i + 0.5) / n) * ring.w * 2;
            const sx = Math.cos(c.a) * (ring.r + t), sz = Math.sin(c.a) * (ring.r + t);
            const top = Math.max(lava(sx, sz).y + 0.42, y0 + (y1 - y0) * ((i + 0.5) / n));
            const g = steppingStoneGeometry(i + 3);
            const stone = new THREE.Mesh(g, surface('basalt', { scale: 1.6 }));
            stone.scale.set(0.95, 1.5, 0.95);
            stone.rotation.y = i * 2.1;
            g.computeBoundingBox();
            stone.position.set(sx, top - g.boundingBox.max.y * 1.5, sz);
            B.rock(stone, { occlude: false });
          }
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
    // billowing smoke plume, lit orange from the crater below
    const plume = new THREE.Group();
    const puffs = [];
    for (let i = 0; i < 46; i++) {
      const sm = new THREE.SpriteMaterial({ map: smokeTexture(), color: '#8a7068', transparent: true, depthWrite: false, opacity: 0.9, fog: true });
      const sp = new THREE.Sprite(sm);
      sp.userData.t = i / 46;
      sp.userData.a = Math.random() * 6.28;
      sp.userData.s = 0.8 + Math.random() * 0.5;
      sm.rotation = Math.random() * 6.28;
      plume.add(sp);
      puffs.push(sp);
    }
    plume.userData.update = (t) => {
      for (const sp of puffs) {
        const k = (sp.userData.t + t * 0.012) % 1;
        const h = PEAK - 4 + k * 70;
        sp.position.set(Math.sin(sp.userData.a + k * 3) * (2 + k * 14) + k * 18, h, Math.cos(sp.userData.a) * (2 + k * 10));
        const sz = (6 + k * 30) * sp.userData.s;
        sp.scale.set(sz, sz, 1);
        sp.material.opacity = Math.sin(k * Math.PI) * 0.75;
        // glow from the lava at the bottom of the plume, grey smoke above
        sp.material.color.setRGB(0.5 + (1 - k) * 1.6, 0.4 + (1 - k) * 0.45, 0.38 + (1 - k) * 0.1);
        sp.material.rotation += 0.0006;
      }
    };
    B.scene.add(plume);
    B.animated.push(plume);

    // ------------------------------------------- the observatory (hollow, door facing south)
    const ox = OBS.x, oz = OBS.z, oy = OBS_H;
    const white = surface('metal', { color: '#e9e9e6', metalness: 0.15, roughness: 1.2, scale: 2 });
    const n = 16, R0 = 6.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(angDiff(a, Math.PI / 2)) < 0.25) continue; // door gap (south, +z)
      const x = ox + Math.cos(a) * R0, z = oz + Math.sin(a) * R0;
      B.box(x, oy, z, 2.65, 4.2, 0.5, white, { rotY: -a + Math.PI / 2 });
    }
    // ceiling ring + dome
    B.box(ox, oy + 4.2, oz, 13.6, 0.3, 13.6, M.plaster('#d8d8d4'), { shadow: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 64, 24, 0, Math.PI * 2, 0, Math.PI / 2), surface('metal', { object: true, color: '#dfe3e6', metalness: 1, roughness: 0.75, scale: 2.5 }));
    // panel seams on the dome
    for (let i = 0; i < 12; i++) {
      const seam = new THREE.Mesh(new THREE.TorusGeometry(7.02, 0.04, 4, 48, Math.PI / 2), M.iron());
      seam.rotation.y = (i / 12) * Math.PI * 2;
      seam.position.set(ox, oy + 4.4, oz);
      B.scene.add(seam);
    }
    dome.position.set(ox, oy + 4.4, oz); dome.castShadow = true;
    B.scene.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 14.2), glow('#ffd27a', 0.8));
    slit.position.set(ox, oy + 10.4, oz); B.scene.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 6, 32), new THREE.MeshPhysicalMaterial({ color: '#f2f2f2', metalness: 0.3, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 }));
    scope.position.set(ox, oy + 3.2, oz - 1); scope.rotation.x = 0.7; B.scene.add(scope);
    B.box(ox, oy, oz - 1.5, 1.6, 1.4, 1.6, M.iron());
    const labFloor = new THREE.Mesh(new THREE.CircleGeometry(6.4, 48), surface('pavers', { color: '#9aa0a6', scale: 3, physical: { clearcoat: 0.4 } }));
    labFloor.rotation.x = -Math.PI / 2; labFloor.position.set(ox, oy + 0.02, oz); labFloor.receiveShadow = true;
    B.scene.add(labFloor);
    // lab equipment, desks with glowing monitors
    for (const [dx, dz, r] of [[-4, -2, 0.5], [4, -2, -0.5], [-3.5, 3, 2.4], [3.8, 2.6, -2.4]]) {
      B.box(ox + dx, oy, oz + dz, 1.8, 0.8, 0.8, M.darkWood(), { rotY: r, occlude: false });
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.05), new THREE.MeshPhysicalMaterial({ color: '#05080a', emissive: '#3fc2d6', emissiveIntensity: 1.4, roughness: 0.1, clearcoat: 1 }));
      mon.position.set(ox + dx, oy + 1.1, oz + dz); mon.rotation.y = r; B.scene.add(mon);
    }
    for (const [dx, dz] of [[0, 4], [-4.5, 0.5], [4.5, 0.5]]) {
      const l = new THREE.PointLight('#ffe0b2', 4, 10, 1.4);
      l.position.set(ox + dx, oy + 3.6, oz + dz); B.scene.add(l);
    }
    // sign + lights over the door
    B.lights(new THREE.Vector3(ox - 2, oy + 3.8, oz + R0 + 0.3), new THREE.Vector3(ox + 2, oy + 3.8, oz + R0 + 0.3), 10, 0.3);
    // outbuildings: seismograph shed, weather mast, satellite dish
    const shedM = surface('metal', { color: '#9aa6ab', metalness: 0.6, roughness: 1.3, scale: 1.5 });
    B.box(ox + 12, height(ox + 12, oz + 2), oz + 2, 4, 2.6, 3, shedM);
    B.box(ox - 12, height(ox - 12, oz - 1), oz - 1, 3, 2.4, 4, shedM);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 8, 8), M.steel());
    B.cyl(ox + 7, oz + 9, 0.12, height(ox + 7, oz + 9), height(ox + 7, oz + 9) + 8, false, 'metal');
    mast.position.set(ox + 7, height(ox + 7, oz + 9) + 4, oz + 9); B.scene.add(mast);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glow('#ff1744', 3));
    blink.position.set(ox + 7, height(ox + 7, oz + 9) + 8.1, oz + 9); B.scene.add(blink);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 32, 12, 0, Math.PI * 2, 0, 1.0), new THREE.MeshPhysicalMaterial({ color: '#eef0f0', roughness: 0.5, clearcoat: 0.5, side: THREE.DoubleSide }));
    const dy = height(ox - 8, oz + 8);
    dish.position.set(ox - 8, dy + 2.4, oz + 8); dish.rotation.x = -0.9; B.scene.add(dish);
    B.box(ox - 8, dy, oz + 8, 0.4, 1.6, 0.4, M.steel());

    // ------------------------------------------- bear guards
    B.patrol([[ox - 8, oz + 10, 1.5], [ox + 8, oz + 10, 1.5]]);          // in front of the observatory
    B.patrol([[ox, oz + 4.5, 0], [ox - 1.6, oz + 1.5, 1.5], [ox + 1.6, oz + 1.5, 1.5]]);  // inside
    B.patrol([[ox + 16.5, oz - 4, 1], [ox + 16.5, oz + 9, 1]]);          // east sheds
    B.patrol([[ox - 15.5, oz - 4, 1], [ox - 15.5, oz + 11, 1]]);         // west sheds
    B.patrol([[-12, 47, 1], [8, 47, 1]]);                                // lower slope, between rings 1 and 2
    B.patrol([[-8, 10, 1], [10, 8, 1], [14, -4, 1], [9, -12, 0], [-12, -7, 1], [-13, 2, 0]]); // around the crater rim
    B.patrol([[-35, 35, 1], [-48, 10, 1]]);
    B.patrol([[30, 40, 1], [44, 24, 1]]);

    // ------------------------------------------- rocks (cover) and ash shrubs (hiding)
    const rockM = surface('basalt', { scale: 2.4 });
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
      const rock = new THREE.Mesh(rockGeometry(placed % 6), rockM);
      const y = height(x, z);
      rock.scale.set(s * (0.9 + r() * 0.4), s * (0.8 + r() * 0.5), s * (0.9 + r() * 0.4));
      rock.position.set(x, y + s * 0.35, z); rock.rotation.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4);
      B.rock(rock, { bed: true }); // solid to the exact shape of the stone
      placed++;
    }
    const shrubs = [[6, 66], [-10, 60], [18, 54], [-30, 50], [-8, 50], [26, 40], [-14, 38], [-40, 26], [36, 6], [16, 24], [-24, 20], [8, 14], [-10, -10], [12, -12], [-16, -26], [16, -26], [-6, -36], [10, -38]];
    for (const [x, z] of shrubs) if (!lavaAt(x, z)) B.bush(x, z, 1.1, null, '#4a3b2a', false);

    // ------------------------------------------- tree candidates
    B.tree(ox - 3.5, oz - 4.2);        // inside the observatory
    B.tree(ox - 3.6, oz + 4.4);        // inside, by the door
    B.tree(ox + 12, oz + 6);           // by the seismograph shed
    B.tree(ox - 12, oz + 3.5);         // by the store shed
    B.tree(ox - 8, oz + 12);           // under the satellite dish
    B.tree(-26, -6);                   // lonely ridge west
    B.tree(24, -14);                   // lonely ridge east

    return B;
  },
  groundSurface() { return 'gravel'; },
  // lava roar gets louder near the flows; the fountains whoomp when they erupt
  sound(lvl) {
    const x = lvl.pos.x, z = lvl.pos.z;
    const d = lava(x, z).d;
    let fv = 0;
    for (const f of this._fountains || []) {
      const fd = Math.hypot(x - f.x, z - f.z);
      const near = Math.max(0, 1 - fd / (30 + f.power * 2));
      fv = Math.max(fv, near * f.level());
      if (f.burst && near > 0.02) audio.lavaBurst(Math.min(1.2, near * 1.4));
      f.burst = false;
    }
    this._sndT = (this._sndT || 0) - 1;
    if (this._sndT <= 0) {
      this._sndT = 6;
      audio.setLayer('near', 0.25 + 0.75 * Math.max(0, 1 - Math.max(0, d) / 22));
      audio.setLayer('fountain', fv);
    }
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

// A timber stair-bridge climbing the mountainside over a ring of lava, from bank to bank along angle `a`.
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
  const plank = surface('planks', { color: '#a08a78', scale: 2.0 }), beamM = surface('planks', { color: '#5f4d40', scale: 1.4 }), iron = M.iron();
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
    B.oblock(x, z, run, W, rot, y - 3, y, false, 'wood');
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
