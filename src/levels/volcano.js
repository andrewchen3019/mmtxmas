// Scene 3: Mount Roarfire — deliver to a scientific observatory high on an active volcano.
// Rivers of lava wrap around the mountain; cross on bridges or stepping stones.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow } from '../models.js';
import { surface, lavaMaterial, rockGeometry, smokeTexture } from '../materials.js';
import { M } from './common.js';
import { audio } from '../audio.js';

const PEAK = 34;     // summit height
const RAD = 80;      // base radius of the cone
const OBS = { x: 0, z: -21, r: 9 };   // observatory plateau (north flank)
const OBS_H = 26;

// lava rings: [radius, half-width, gap angle centers] — each ring wraps most of the way around
const RINGS = [
  { r: 58, w: 2.6, crossings: [{ a: -0.6, type: 'bridge' }, { a: 2.2, type: 'stones' }] },
  { r: 42, w: 2.4, crossings: [{ a: 1.0, type: 'stones' }, { a: -2.3, type: 'bridge' }] },
  { r: 34, w: 2.0, crossings: [{ a: -1.2, type: 'stones' }, { a: 0.4, type: 'bridge' }] },
];
const POOLS = [
  { x: 16, z: 50, r: 4 }, { x: -22, z: 44, r: 3.5 }, { x: 26, z: 16, r: 3.2 }, { x: -36, z: 6, r: 3.5 },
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

function ringDist(x, z, ring) {
  return Math.abs(Math.hypot(x, z) - ring.r);
}
// angle distance helper
function angDiff(a, b) { const d = a - b; return Math.abs(Math.atan2(Math.sin(d), Math.cos(d))); }

function height(x, z) {
  let h = rawHeight(x, z);
  // observatory plateau
  const dO = Math.hypot(x - OBS.x, z - OBS.z);
  if (dO < OBS.r + 6) {
    const t = THREE.MathUtils.smoothstep(dO, OBS.r, OBS.r + 6);
    h = THREE.MathUtils.lerp(OBS_H, h, t);
  }
  // lava channels are carved a little into the slope
  for (const ring of RINGS) {
    const d = ringDist(x, z, ring);
    if (d < ring.w + 1) h -= (1 - d / (ring.w + 1)) * 0.8;
  }
  for (const p of POOLS) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r + 1) h -= (1 - d / (p.r + 1)) * 0.7;
  }
  return h;
}

// is (x,z) on lava? (ignoring bridges, which are handled by height)
function lavaAt(x, z) {
  const r = Math.hypot(x, z);
  if (r < CRATER_R) return true;
  for (const ring of RINGS) {
    if (Math.abs(r - ring.r) < ring.w) {
      const a = Math.atan2(z, x);
      const bridged = ring.crossings.some((c) => c.type === 'bridge' && angDiff(a, c.a) < 2.4 / ring.r);
      if (!bridged) return true;
    }
  }
  for (const p of POOLS) if (Math.hypot(x - p.x, z - p.z) < p.r) return true;
  return false;
}

export default {
  id: 'volcano',
  title: 'Mount Roarfire Observatory',
  objective: 'Climb the volcano, find the hidden Christmas tree near the observatory, and leave a present.',
  briefing: `<p>Glowing embers drift through the air around <b>Mount Roarfire</b>. High on its northern flank sits the
    <b>Roarfire Volcano Observatory</b>, where scientists study the mountain.</p>
    <p>🔥 <b>Hot lava is dangerous!</b> Rivers of lava wrap around the volcano — find the bridges or hop across the stepping stones
    with <kbd>Space</kbd>. Touching lava sends you back to the last 🚩 checkpoint.</p>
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

    const cRock = new THREE.Color(1.7, 1.6, 1.55), cAsh = new THREE.Color(2.0, 1.85, 1.75), cHot = new THREE.Color(2.2, 1.0, 0.7), cPlat = new THREE.Color(2.0, 1.95, 1.9);
    B.terrain(height, 180, 180, 1, (x, z, h, sl) => {
      const c = cRock.clone().lerp(cAsh, THREE.MathUtils.clamp(Math.sin(x * 0.3) * Math.cos(z * 0.25) * 0.5 + 0.5, 0, 1) * 0.6);
      if (Math.hypot(x - OBS.x, z - OBS.z) < OBS.r + 1) c.copy(cPlat);
      // glow near lava
      let near = 99;
      for (const ring of RINGS) near = Math.min(near, ringDist(x, z, ring) - ring.w);
      for (const p of POOLS) near = Math.min(near, Math.hypot(x - p.x, z - p.z) - p.r);
      near = Math.min(near, Math.hypot(x, z) - CRATER_R);
      if (near < 2) c.lerp(cHot, 1 - Math.max(0, near) / 2);
      return c;
    }, 0, 0, surface('scoria', { vertexColors: true, slope: { name: 'basalt', range: [0.62, 0.86] } }));

    // ------------------------------------------- lava surfaces
    const lavaMat = lavaMaterial();
    B.lavaMat = lavaMat;
    const anim = new THREE.Object3D();
    anim.userData.update = (t) => lavaMat.userData.update(t);
    B.animated.push(anim);
    // ring ribbons following the terrain
    for (const [ri, ring] of RINGS.entries()) {
      const seg = 180;
      const pos = [], uv = [], idx = [], flow = [];
      const dir = ri % 2 ? 1 : -1, speed = 1.3 + ri * 0.3;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2 - Math.PI;
        for (const side of [-1, 1]) {
          const rr = ring.r + side * ring.w;
          const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
          pos.push(x, height(x, z) + 0.18, z);
          uv.push(i / 6, side > 0 ? 1 : 0);
          flow.push(-Math.sin(a) * dir * speed, Math.cos(a) * dir * speed);
        }
        if (i < seg) {
          const k = i * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('lavaFlow', new THREE.Float32BufferAttribute(flow, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, lavaMat);
      m.material.side = THREE.DoubleSide;
      B.scene.add(m); B.animated.push(m); // keeps its flow attribute (not merged)
      // crossings
      for (const c of ring.crossings) {
        const x = Math.cos(c.a) * ring.r, z = Math.sin(c.a) * ring.r;
        const y = height(x, z);
        const rot = -c.a; // the bridge spans radially
        if (c.type === 'bridge') {
          // stone bridge with rails, spans the ring radially
          const len = ring.w * 2 + 3;
          const plank = surface('planks', { color: '#a08a78', scale: 2.0 }), railM = M.iron();
          for (let t = -len / 2; t <= len / 2 + 0.01; t += 0.6) {
            const bx = x + Math.cos(c.a) * t, bz = z + Math.sin(c.a) * t;
            const top = rawHeight(bx, bz) + 0.3;
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 2.6), plank);
            p.position.set(bx, top - 0.2, bz); p.rotation.y = rot; p.castShadow = p.receiveShadow = true;
            B.scene.add(p);
            B.oblock(bx, bz, 0.66, 2.6, rot, top - 4, top, false, 'wood');
            for (const sd of [-1, 1]) {
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.12), railM);
              post.position.set(bx - Math.sin(c.a) * sd * 1.25, top + 0.45, bz + Math.cos(c.a) * sd * 1.25);
              post.rotation.y = rot;
              B.scene.add(post);
            }
          }
          // hand rails along both sides (solid: no stepping off the bridge into the lava)
          let tMin = 1e9, tMax = -1e9;
          for (let t = -len / 2; t <= len / 2 + 0.01; t += 0.6) { const tp = rawHeight(x + Math.cos(c.a) * t, z + Math.sin(c.a) * t) + 0.3; tMin = Math.min(tMin, tp); tMax = Math.max(tMax, tp); }
          for (const sd of [-1, 1]) {
            const rx = x - Math.sin(c.a) * sd * 1.25, rz = z + Math.cos(c.a) * sd * 1.25;
            B.oblock(rx, rz, len + 0.6, 0.22, rot, tMin - 4, tMax + 1.0, false, 'wood');
            const bar = new THREE.Mesh(new THREE.BoxGeometry(len + 0.6, 0.08, 0.08), railM);
            bar.position.set(rx, (tMin + tMax) / 2 + 0.7, rz); bar.rotation.y = rot; B.scene.add(bar);
          }
          const sign = new THREE.PointLight('#ffcc80', 6, 10, 1.5);
          sign.position.set(x, y + 3, z); B.scene.add(sign);
        } else {
          // stepping stones (jump!)
          const n = 3;
          for (let i = 0; i < n; i++) {
            const t = -ring.w + ((i + 0.5) / n) * ring.w * 2;
            const sx = Math.cos(c.a) * (ring.r + t), sz = Math.sin(c.a) * (ring.r + t);
            const sy = rawHeight(sx, sz) + 0.5;
            const stone = new THREE.Mesh(rockGeometry(i + 3), surface('basalt', { scale: 1.6 }));
            stone.scale.set(0.95, 1.0, 0.95);
            stone.position.set(sx, sy - 0.32, sz); stone.castShadow = true; stone.receiveShadow = true;
            B.scene.add(stone);
            B.cyl(sx, sz, 0.75, sy - 5, sy, false, 'rock');
          }
          const glowMark = new THREE.PointLight('#ffd27a', 4, 8, 1.5);
          glowMark.position.set(x, height(x, z) + 2.5, z); B.scene.add(glowMark);
        }
      }
      // ambient lava glow lights around the ring
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + ring.r;
        const l = new THREE.PointLight('#ff5500', 12, 22, 1.6);
        const x = Math.cos(a) * ring.r, z = Math.sin(a) * ring.r;
        l.position.set(x, height(x, z) + 2, z);
        B.scene.add(l);
      }
    }
    // lava discs draped over the terrain
    const lavaDisc = (cx, cz, r, lift, swirl = 0.5) => {
      const g = new THREE.CircleGeometry(r, 40, 0, Math.PI * 2);
      g.rotateX(-Math.PI / 2);
      // add inner rings so the disc can bend with the ground
      const ring = new THREE.RingGeometry(0.01, r, 40, 6);
      ring.rotateX(-Math.PI / 2);
      const pos = ring.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
        pos.setXYZ(i, x, height(x, z) + lift, z);
      }
      // slow swirl round the pool
      const fl = new Float32Array(pos.count * 2);
      for (let i = 0; i < pos.count; i++) { const dx = pos.getX(i) - cx, dz = pos.getZ(i) - cz, d = Math.hypot(dx, dz) || 1; fl[i * 2] = (-dz / d) * swirl * Math.min(1, d / r * 2); fl[i * 2 + 1] = (dx / d) * swirl * Math.min(1, d / r * 2); }
      ring.setAttribute('lavaFlow', new THREE.BufferAttribute(fl, 2));
      ring.computeVertexNormals();
      const m = new THREE.Mesh(ring, lavaMat);
      m.material.side = THREE.DoubleSide;
      B.scene.add(m); B.animated.push(m);
      g.dispose();
    };
    for (const p of POOLS) lavaDisc(p.x, p.z, p.r, 0.2);
    lavaDisc(0, 0, CRATER_R, 0.4, 1.4);
    // ------------------------------------------- lava fountains: the crater and the hottest pools erupt
    this._fountains = [
      fountain(B, 0, 0, height(0, 0) + 0.4, 17, 1.15),
      fountain(B, POOLS[0].x, POOLS[0].z, height(POOLS[0].x, POOLS[0].z) + 0.2, 9, 0.8),
      fountain(B, POOLS[3].x, POOLS[3].z, height(POOLS[3].x, POOLS[3].z) + 0.2, 8, 0.7),
      fountain(B, POOLS[2].x, POOLS[2].z, height(POOLS[2].x, POOLS[2].z) + 0.2, 7.5, 0.6),
      fountain(B, Math.cos(1.6) * RINGS[0].r, Math.sin(1.6) * RINGS[0].r, height(Math.cos(1.6) * RINGS[0].r, Math.sin(1.6) * RINGS[0].r) + 0.2, 7, 0.6),
      fountain(B, Math.cos(-2.8) * RINGS[1].r, Math.sin(-2.8) * RINGS[1].r, height(Math.cos(-2.8) * RINGS[1].r, Math.sin(-2.8) * RINGS[1].r) + 0.2, 6.5, 0.55),
    ];
    const cl = new THREE.PointLight('#ff4400', 30, 50, 1.5);
    cl.position.set(0, height(0, 0) + 8, 0);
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
    B.patrol([[-8, 10, 1], [10, 8, 1], [14, -4, 1], [9, -12, 0], [-10, -10, 1], [-13, 2, 0]]); // around the crater rim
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
      for (const ring of RINGS) if (ringDist(x, z, ring) < ring.w + 2.5) ok = false;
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
      rock.castShadow = rock.receiveShadow = true;
      B.scene.add(rock);
      // a cylinder hugging the lumpy rock (the old box was far too small)
      B.cyl(x, z, Math.max(rock.scale.x, rock.scale.z) * 1.08, y - 2, y + s * 0.35 + rock.scale.y * 0.95, true, 'rock');
      placed++;
    }
    const shrubs = [[6, 66], [-10, 60], [18, 54], [-30, 50], [-8, 50], [26, 40], [-14, 38], [-40, 26], [36, 6], [16, 24], [-24, 20], [8, 14], [-10, -10], [12, -12], [-16, -26], [16, -26], [-6, -36], [10, -38]];
    for (const [x, z] of shrubs) if (!lavaAt(x, z)) B.bush(x, z, 1.1, null, '#4a3b2a', false);

    // path markers: little lanterns zig-zagging up to the observatory
    for (const [x, z] of [[2, 64], [-3, 54], [5, 46], [-2, 38], [-8, 24], [-12, 14], [-13, 4], [-12, -6]]) B.lamp(x, z, 2.2, '#ffb74d', null, 5);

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
    const x = lvl.pos.x, z = lvl.pos.z, r = Math.hypot(x, z);
    let d = r - CRATER_R;
    for (const ring of RINGS) d = Math.min(d, Math.abs(r - ring.r) - ring.w);
    for (const p of POOLS) d = Math.min(d, Math.hypot(x - p.x, z - p.z) - p.r);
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
  hazard(x, z, y) {
    if (!lavaAt(x, z)) return null;
    // only when standing at lava level (bridges / stones lift you above it)
    return y < height(x, z) + 0.35 ? 'lava' : null;
  },
};

// ---------------------------------------------------------------- a lava fountain
let blobTex = null;
function fountain(B, x, z, y, power, size) {
  if (!blobTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,230,1)'); gr.addColorStop(0.3, 'rgba(255,190,80,0.9)'); gr.addColorStop(0.7, 'rgba(255,80,10,0.35)'); gr.addColorStop(1, 'rgba(120,20,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    blobTex = new THREE.CanvasTexture(c);
  }
  const N = Math.round(90 + power * 10);
  const pos = new Float32Array(N * 3), col = new Float32Array(N * 3), vel = new Float32Array(N * 3), life = new Float32Array(N);
  for (let i = 0; i < N; i++) { pos[i * 3 + 1] = -999; life[i] = -1; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const pm = new THREE.PointsMaterial({ size: size, map: blobTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true });
  const pts = new THREE.Points(geo, pm); pts.frustumCulled = false;
  B.scene.add(pts);
  // a glowing jet at the base, and light that flares with each eruption
  const jet = new THREE.Mesh(new THREE.ConeGeometry(power * 0.09, power * 0.5, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ff8a30', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  jet.position.set(x, y + power * 0.25, z); jet.rotation.x = Math.PI; B.scene.add(jet);
  const light = new THREE.PointLight('#ff6a1a', 0, 18 + power * 2, 1.6); light.position.set(x, y + 2.5, z); B.scene.add(light);
  const grp = new THREE.Object3D();
  let next = 1 + Math.random() * 5, until = 0, acc = 0, lvl = 0, k = 0;
  const F = { x, z, power, burst: false, level: () => lvl };
  grp.userData.update = (t, dt) => {
    dt = Math.min(dt, 0.05);
    if (t > next) { until = t + 2.2 + Math.random() * 3; next = until + 4 + Math.random() * 8; F.burst = true; }
    const on = t < until;
    lvl += ((on ? 1 : 0.12) - lvl) * Math.min(1, dt * 3);
    // spawn
    acc += dt * (on ? 70 + power * 4 : 6);
    while (acc >= 1) {
      acc -= 1;
      const i = k; k = (k + 1) % N;
      const a = Math.random() * Math.PI * 2, spread = (on ? 0.22 : 0.35) * power * Math.random();
      pos[i * 3] = x + Math.cos(a) * 0.3; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z + Math.sin(a) * 0.3;
      vel[i * 3] = Math.cos(a) * spread; vel[i * 3 + 1] = power * (on ? 0.75 + Math.random() * 0.4 : 0.25 + Math.random() * 0.3); vel[i * 3 + 2] = Math.sin(a) * spread;
      life[i] = 0;
    }
    // ballistic flight, cooling from yellow-white to deep red
    for (let i = 0; i < N; i++) {
      if (life[i] < 0) continue;
      life[i] += dt;
      vel[i * 3 + 1] -= 9.8 * dt;
      pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (pos[i * 3 + 1] < y - 0.3) { life[i] = -1; pos[i * 3 + 1] = -999; continue; }
      const c = Math.min(1, life[i] / 2.2);
      col[i * 3] = 2.2 - c * 0.8; col[i * 3 + 1] = 1.2 - c * 1.0; col[i * 3 + 2] = 0.5 - c * 0.48;
    }
    geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    jet.material.opacity = 0.55 * lvl; jet.scale.y = 0.4 + lvl;
    light.intensity = (4 + power * 2.2) * lvl * (0.85 + Math.random() * 0.3);
  };
  B.animated.push(grp, pts, jet);
  return F;
}
