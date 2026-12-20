// Scene 3: Mount Roarfire — deliver to a scientific observatory high on an active volcano.
// Rivers of lava wrap around the mountain; cross on bridges or stepping stones.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow } from '../models.js';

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

function lavaTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = '#ff5a00';
  g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 160; i++) {
    g.fillStyle = Math.random() < 0.5 ? 'rgba(255,220,60,0.55)' : 'rgba(120,20,0,0.5)';
    g.beginPath();
    g.arc(Math.random() * 128, Math.random() * 128, 2 + Math.random() * 9, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
  bounds: [-84, -84, 84, 84],
  build() {
    const B = new Builder();
    B.config = { vision: 12, sky: '#1e0c0a', fog: ['#3a1810', 30, 120], weather: 'embers', ambient: 1.2, moon: 1.0, killY: -30, hemi: ['#9a7aa0', '#6a2810'] };

    const cRock = new THREE.Color('#5e4c45'), cAsh = new THREE.Color('#857368'), cHot = new THREE.Color('#a83a14'), cPlat = new THREE.Color('#9a9088');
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
    });

    // ------------------------------------------- lava surfaces
    const tex = lavaTexture();
    const lavaMat = new THREE.MeshStandardMaterial({ color: '#ff6a00', emissive: '#ff4500', emissiveIntensity: 1.6, map: tex, emissiveMap: tex, roughness: 0.6 });
    B.lavaMat = lavaMat;
    const anim = new THREE.Object3D();
    anim.userData.update = (t) => { tex.offset.set(t * 0.03, t * 0.05); lavaMat.emissiveIntensity = 1.5 + Math.sin(t * 2) * 0.25; };
    B.animated.push(anim);
    // ring ribbons following the terrain
    for (const ring of RINGS) {
      const seg = 180;
      const pos = [], uv = [], idx = [];
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2 - Math.PI;
        for (const side of [-1, 1]) {
          const rr = ring.r + side * ring.w;
          const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
          pos.push(x, height(x, z) + 0.18, z);
          uv.push(i / 6, side > 0 ? 1 : 0);
        }
        if (i < seg) {
          const k = i * 2;
          idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, lavaMat);
      m.material.side = THREE.DoubleSide;
      B.scene.add(m);
      // crossings
      for (const c of ring.crossings) {
        const x = Math.cos(c.a) * ring.r, z = Math.sin(c.a) * ring.r;
        const y = height(x, z);
        const rot = -c.a; // the bridge spans radially
        if (c.type === 'bridge') {
          // stone bridge with rails, spans the ring radially
          const len = ring.w * 2 + 3;
          const plank = mat('#6d5f55'), railM = mat('#4e4038');
          for (let t = -len / 2; t <= len / 2 + 0.01; t += 0.6) {
            const bx = x + Math.cos(c.a) * t, bz = z + Math.sin(c.a) * t;
            const top = rawHeight(bx, bz) + 0.3;
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 2.6), plank);
            p.position.set(bx, top - 0.2, bz); p.rotation.y = rot; p.castShadow = p.receiveShadow = true;
            B.scene.add(p);
            B.block(bx - 0.55, top - 4, bz - 0.55, bx + 0.55, top, bz + 0.55, false);
            for (const sd of [-1, 1]) {
              const post = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.5, 0.12), railM);
              post.position.set(bx - Math.sin(c.a) * sd * 1.25, top + 0.45, bz + Math.cos(c.a) * sd * 1.25);
              post.rotation.y = rot;
              B.scene.add(post);
            }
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
            const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.95, 1.2, 8), mat('#2d2724'));
            stone.position.set(sx, sy - 0.6, sz); stone.castShadow = true;
            B.scene.add(stone);
            B.block(sx - 0.6, sy - 5, sz - 0.6, sx + 0.6, sy, sz + 0.6, false);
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
    const lavaDisc = (cx, cz, r, lift) => {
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
      ring.computeVertexNormals();
      const m = new THREE.Mesh(ring, lavaMat);
      m.material.side = THREE.DoubleSide;
      B.scene.add(m);
      g.dispose();
    };
    for (const p of POOLS) lavaDisc(p.x, p.z, p.r, 0.2);
    lavaDisc(0, 0, CRATER_R, 0.4);
    const cl = new THREE.PointLight('#ff4400', 60, 60, 1.4);
    cl.position.set(0, height(0, 0) + 8, 0);
    B.scene.add(cl);
    // smoke plume
    const smokeMat = new THREE.MeshStandardMaterial({ color: '#6a5652', emissive: '#3a1408', transparent: true, opacity: 0.3, depthWrite: false });
    const plume = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(3 + i * 0.6, 10, 8), smokeMat);
      s.position.set(Math.sin(i) * 2, PEAK + 2 + i * 3.2, Math.cos(i * 1.3) * 2);
      plume.add(s);
    }
    plume.userData.update = (t) => { plume.rotation.y = t * 0.05; };
    B.scene.add(plume);
    B.animated.push(plume);

    // ------------------------------------------- the observatory (hollow, door facing south)
    const ox = OBS.x, oz = OBS.z, oy = OBS_H;
    const white = mat('#e6e6e6', { roughness: 0.5 });
    const n = 16, R0 = 6.5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      if (Math.abs(angDiff(a, Math.PI / 2)) < 0.25) continue; // door gap (south, +z)
      const x = ox + Math.cos(a) * R0, z = oz + Math.sin(a) * R0;
      B.box(x, oy, z, 2.65, 4.2, 0.5, white, { rotY: -a + Math.PI / 2 });
    }
    // ceiling ring + dome
    B.box(ox, oy + 4.2, oz, 13.6, 0.3, 13.6, mat('#cfd8dc'), { shadow: false });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(7, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat('#cfd8dc', { metalness: 0.7, roughness: 0.25 }));
    dome.position.set(ox, oy + 4.4, oz); dome.castShadow = true;
    B.scene.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1, 14.2), glow('#ffd27a', 0.8));
    slit.position.set(ox, oy + 10.4, oz); B.scene.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.9, 6, 16), mat('#90a4ae', { metalness: 0.8, roughness: 0.3 }));
    scope.position.set(ox, oy + 3.2, oz - 1); scope.rotation.x = 0.7; B.scene.add(scope);
    B.box(ox, oy, oz - 1.5, 1.6, 1.4, 1.6, mat('#455a64'));
    // lab equipment, desks with glowing monitors
    for (const [dx, dz, r] of [[-4, -2, 0.5], [4, -2, -0.5], [-3.5, 3, 2.4], [3.8, 2.6, -2.4]]) {
      B.box(ox + dx, oy, oz + dz, 1.8, 0.8, 0.8, mat('#5d4037'), { rotY: r, occlude: false });
      const mon = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.05), glow('#4dd0e1', 1.2));
      mon.position.set(ox + dx, oy + 1.1, oz + dz); mon.rotation.y = r; B.scene.add(mon);
    }
    for (const [dx, dz] of [[0, 4], [-4.5, 0.5], [4.5, 0.5]]) {
      const l = new THREE.PointLight('#ffe0b2', 4, 10, 1.4);
      l.position.set(ox + dx, oy + 3.6, oz + dz); B.scene.add(l);
    }
    // sign + lights over the door
    B.lights(new THREE.Vector3(ox - 2, oy + 3.8, oz + R0 + 0.3), new THREE.Vector3(ox + 2, oy + 3.8, oz + R0 + 0.3), 10, 0.3);
    // outbuildings: seismograph shed, weather mast, satellite dish
    B.box(ox + 12, height(ox + 12, oz + 2), oz + 2, 4, 2.6, 3, mat('#b0bec5'));
    B.box(ox - 12, height(ox - 12, oz - 1), oz - 1, 3, 2.4, 4, mat('#b0bec5'));
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 8, 6), mat('#cfd8dc'));
    mast.position.set(ox + 7, height(ox + 7, oz + 9) + 4, oz + 9); B.scene.add(mast);
    const blink = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), glow('#ff1744', 3));
    blink.position.set(ox + 7, height(ox + 7, oz + 9) + 8.1, oz + 9); B.scene.add(blink);
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, 1.0), mat('#eceff1', { side: THREE.DoubleSide }));
    const dy = height(ox - 8, oz + 8);
    dish.position.set(ox - 8, dy + 2.4, oz + 8); dish.rotation.x = -0.9; B.scene.add(dish);
    B.box(ox - 8, dy, oz + 8, 0.4, 1.6, 0.4, mat('#90a4ae'));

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
    const rockM = mat('#76625a', { roughness: 1 });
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
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockM);
      const y = height(x, z);
      rock.position.set(x, y + s * 0.5, z); rock.rotation.set(r() * 3, r() * 3, r() * 3);
      rock.castShadow = rock.receiveShadow = true;
      B.scene.add(rock);
      B.block(x - s * 0.75, y - 2, z - s * 0.75, x + s * 0.75, y + s * 1.3, z + s * 0.75, true);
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
