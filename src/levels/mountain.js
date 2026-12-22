// Scene 4: Pika's Castle — a Scottish-baronial castle (after Balintore Castle) on the summit of a
// jagged, snow-plastered alpine mountain. Climb the switchback trail up from the col, then
// sneak inside to find the tree.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { glow, mat } from '../models.js';
import { surface, rockGeometry } from '../materials.js';
import { makeConifer } from '../flora.js';
import { ridged, fbm } from '../noise.js';
import { buildCastle } from './castle.js';
import { M } from './common.js';
import { audio } from '../audio.js';

const PLAT = { x: 0, z: -30, r: 30, h: 40 };   // the summit plateau the castle stands on
// the trail: [x, z, height] switchbacks from the col to the castle forecourt
const TRAIL = [[0, 86, 0.4], [22, 70, 6], [-18, 52, 14], [20, 34, 23], [-16, 18, 32], [4, 4, 39.6], [2, -4, 40]];
const TRAIL_HW = 1.9;
// far peaks ringing the scene (the photo's jagged massif): [x, z, height, radius]
const PEAKS = [[-150, -110, 185, 140], [70, -190, 230, 170], [170, -50, 160, 120], [-175, 40, 150, 120], [150, 110, 120, 110], [-120, 160, 110, 110], [10, -330, 260, 200], [-300, -120, 240, 200], [300, -180, 250, 200]];
const CASTLE = { x: 6, z: -30 };

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// distance to the trail polyline and the trail's height at the nearest point
function trailInfo(x, z) {
  let best = 1e9, bh = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az, ah] = TRAIL[i], [bx, bz, bh2] = TRAIL[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) { best = d; bh = ah + (bh2 - ah) * t; }
  }
  return [best, bh];
}

// the mountain without the trail cut into it
function natural(x, z) {
  const r = Math.hypot(x - PLAT.x, z - PLAT.z);
  const s = sstep(PLAT.r - 8, 135, r);
  let h = 47 * Math.pow(1 - s, 1.3);
  // jagged rock ribs and gullies down the flanks (ridged multifractal), stronger away from the top
  const rough = sstep(PLAT.r, PLAT.r + 25, r);
  h += (ridged(x * 0.022 + 3.1, z * 0.022 - 1.7, 6, 11) - 0.45) * 16 * rough;
  h += fbm(x * 0.06, z * 0.06, 4, 5) * 2.0;
  // the surrounding massif
  for (const [px, pz, ph, pr] of PEAKS) {
    const d = Math.hypot(x - px, z - pz);
    if (d < pr) {
      const k = Math.pow(1 - d / pr, 1.7);
      h += ph * k * (0.55 + 0.75 * ridged(x * 0.011 + px * 0.01, z * 0.011, 7, 3));
    }
  }
  return h;
}

function height(x, z) {
  let h = natural(x, z);
  // the summit plateau: levelled for the castle and its forecourt
  const r = Math.hypot(x - PLAT.x, z - PLAT.z);
  if (r < PLAT.r + 10) h = THREE.MathUtils.lerp(PLAT.h + fbm(x * 0.1, z * 0.1, 3, 9) * 0.12, h, sstep(PLAT.r, PLAT.r + 10, r));
  // the trail: a shelf cut into (or built up on) the slope
  const [d, th] = trailInfo(x, z);
  if (d < TRAIL_HW + 7) h = THREE.MathUtils.lerp(th, h, sstep(TRAIL_HW, TRAIL_HW + 7, d));
  return h;
}

export default {
  id: 'mountain',
  title: "Pika's Castle",
  objective: "Climb the mountain to Pika's Castle, find the Christmas tree inside and leave a present.",
  briefing: `<p>High on a jagged, wind-scoured peak above the <b>Frostpaw</b> range stands <b>Pika's Castle</b> — a
    Scottish-baronial castle of red sandstone, all turrets, crow-stepped gables and candle-snuffer roofs.</p>
    <p>🧗 Follow the <b>switchback trail</b> up the mountain; it's a long way down from the edges. The front door is open, and
    there's a gate into the kitchen courtyard round the side. The tree is somewhere in the castle's rooms or grounds.</p>
    <p>❄️ Fresh snow everywhere — you'll leave footprints!</p>`,
  success: "The pikas will find a present under their tree in the castle tomorrow morning — and a trail of tiny frog footprints in the snow.",
  spawn: [0, 84, Math.PI],
  // jump points for Explore (test) mode (castle principal floor is 0.9 m above the plateau at 40)
  explore: [
    { name: 'Foot of the trail (start)', at: [0, 84] },
    { name: 'Castle forecourt', at: [-3.2, -14], y: 40 },
    { name: 'Entrance hall', at: [-3.3, -21.5], y: 40.9 },
    { name: 'Great hall', at: [4.6, -31], y: 40.9 },
    { name: 'Drawing room', at: [16, -31], y: 40.9 },
    { name: 'Library', at: [-3.6, -37.8], y: 40.9 },
    { name: 'Kitchen court', at: [-10, -26], y: 40 },
  ],
  bounds: [-75, -78, 75, 92],
  info: { kicker: "Delivery 4 · Frostpaw Peaks", facts: ['🕛 1:40 AM', '🌡️ −17 °C', '🌨️ Light snow, gusting wind', '🏰 Pika\'s Castle, 3,050 m'] },
  establish: { from: [70, 95, 60], via: [40, 70, 95], to: [-4, 4, 92], look: [6, 50, -30], lookTo: [0, 3, 70], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 10, sky: '#0a1226', fog: ['#3e4c68', 40, 420], fogDensity: 1 / 340, weather: 'snow', ambient: 0.55, moon: 1.15, killY: -40,
      hemi: ['#94a8d4', '#3a4252'], env: 1.0, exposure: 1.25, moonDir: [-0.45, 0.5, -0.75],
      skyOpts: { milky: 0.5, stars: 0.8 },
      ground: 'snow', floorSurface: 'wood', ambience: ['blizzard', 'fire'],
    };

    // ------------------------------------------ terrain: fresh snow, with bare dark rock on the steep faces
    const cSnow = new THREE.Color('#ffffff'), cShade = new THREE.Color('#d6e2f4');
    // the trail is trodden down to grey-brown packed snow and grit, so it reads clearly against the drifts
    const cTrail = new THREE.Color('#5a5048'), cEdge = new THREE.Color('#9a9088');
    const colorFn = (x, z, h, sl) => {
      const c = cSnow.clone().lerp(cShade, THREE.MathUtils.clamp(fbm(x * 0.03, z * 0.03, 3, 2) * 0.8 + 0.4, 0, 1) * 0.6);
      const [d] = trailInfo(x, z);
      if (d < TRAIL_HW + 1.2 && Math.hypot(x - PLAT.x, z - PLAT.z) > PLAT.r - 6) {
        const wear = 1 - sstep(TRAIL_HW - 0.6, TRAIL_HW + 1.2, d + fbm(x * 0.5, z * 0.5, 2, 4) * 0.5);
        c.lerp(d < TRAIL_HW - 0.3 ? cTrail : cEdge, wear);
      }
      return c;
    };
    const terrM = surface('snow', { vertexColors: true, sparkle: 0, scale: 7, normal: 0.45, slope: { name: 'rock', range: [1.05, 1.6], tint: '#b0b0b8', scale: 6 } });
    B.terrain(height, 170, 190, 0.9, colorFn, 0, 7, terrM);
    // the wider massif all around, coarser (slightly sunk inside the play area so it never pokes through)
    {
      const S = 1400, R = 7;
      const geo = new THREE.PlaneGeometry(S, S, S / R, S / R);
      geo.rotateX(-Math.PI / 2);
      const p = geo.attributes.position, cols = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i) + 7;
        const inside = Math.min(1, Math.max(0, Math.min(85 - Math.abs(x), 95 - Math.abs(z - 7)) / 6));
        const h = height(x, z) - inside * 6;
        p.setXYZ(i, x, h, z);
        const c = colorFn(x, z, h, 0);
        cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
      }
      geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, surface('snow', { vertexColors: true, sparkle: 0, scale: 9, slope: { name: 'rock', range: [1.2, 2.0], tint: '#a8a8b0', scale: 18 } }));
      m.receiveShadow = true;
      B.scene.add(m);
    }

    // ------------------------------------------ the trail: marker poles, lanterns, a few ropes on the exposed bends
    for (let i = 0; i < TRAIL.length - 1; i++) {
      const [ax, az, ah] = TRAIL[i], [bx, bz, bh] = TRAIL[i + 1];
      const L = Math.hypot(bx - ax, bz - az), n = Math.floor(L / 7);
      const nx = -(bz - az) / L, nz = (bx - ax) / L;
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1), x = ax + (bx - ax) * t + nx * (TRAIL_HW + 0.5) * (k % 2 ? 1 : -1), z = az + (bz - az) * t + nz * (TRAIL_HW + 0.5) * (k % 2 ? 1 : -1);
        const y = height(x, z);
        // orange-and-black snow pole
        for (let s = 0; s < 4; s++) {
          const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.4, 6), s % 2 ? M.rubber() : surface('plaster', { color: '#ff7a1a' }));
          seg.position.set(x, y + 0.2 + s * 0.4, z); seg.castShadow = true; B.scene.add(seg);
        }
        B.cyl(x, z, 0.12, y, y + 1.6, false, 'wood');
      }
      if (i % 2 === 1) B.lamp(ax + nx * (TRAIL_HW + 1.2), az + nz * (TRAIL_HW + 1.2), 2.4, '#ffcf80', null, 6);
    }
    B.lamp(TRAIL[0][0] + 3, TRAIL[0][1] - 2, 2.6, '#ffcf80', null, 8);
    // little glowing edge markers both sides of the trail every few metres, so the route reads at night
    {
      const postG = new THREE.CylinderGeometry(0.05, 0.06, 0.55, 6), capG = new THREE.SphereGeometry(0.09, 8, 6);
      const postM = mat('#3a3e44', { roughness: 0.6 }), capM = glow('#ffd28a', 6);
      for (let i = 0; i < TRAIL.length - 1; i++) {
        const [ax, az] = TRAIL[i], [bx, bz] = TRAIL[i + 1];
        const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 4.5));
        const nx = -(bz - az) / L, nz = (bx - ax) / L;
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          for (const sd of [-1, 1]) {
            const x = ax + (bx - ax) * t + nx * (TRAIL_HW + 0.25) * sd, z = az + (bz - az) * t + nz * (TRAIL_HW + 0.25) * sd;
            if (Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r - 4) continue;
            if (trailInfo(x, z)[0] < TRAIL_HW) continue; // inside the next leg at a bend
            const y = height(x, z);
            const post = new THREE.Mesh(postG, postM); post.position.set(x, y + 0.27, z); B.scene.add(post);
            const cap = new THREE.Mesh(capG, capM); cap.position.set(x, y + 0.6, z); B.scene.add(cap);
          }
        }
      }
    }

    // ------------------------------------------ rocks and wind-bent firs on the lower slopes
    const rockM = surface('rock', { snow: 1.1, sparkle: 1, scale: 3 });
    let seed = 5;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0, placed = 0; i < 500 && placed < 40; i++) {
      const x = -70 + rnd() * 140, z = -70 + rnd() * 158;
      const [d] = trailInfo(x, z);
      if (d < TRAIL_HW + 2.5 || Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r + 3) continue;
      const y = height(x, z), s = 0.8 + rnd() * 1.8;
      const rock = new THREE.Mesh(rockGeometry(placed % 6), rockM);
      rock.scale.set(s, s * (0.7 + rnd() * 0.5), s * (0.8 + rnd() * 0.4));
      rock.rotation.y = rnd() * 6;
      rock.position.set(x, y + s * 0.15, z); rock.castShadow = rock.receiveShadow = true;
      B.scene.add(rock);
      B.cyl(x, z, s * 1.05, y - 1, y + s * 0.15 + rock.scale.y * 0.9, true, 'rock');
      placed++;
    }
    for (let i = 0, placed = 0; i < 600 && placed < 55; i++) {
      const x = -72 + rnd() * 144, z = -40 + rnd() * 130;
      const [d] = trailInfo(x, z);
      const y = height(x, z);
      if (d < TRAIL_HW + 2 || y > 34 || Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r + 4) continue;
      // keep to gentler ground
      const sl = Math.hypot(height(x + 1, z) - y, height(x, z + 1) - y);
      if (sl > 0.9) continue;
      const h = 5 + rnd() * 5;
      const t = makeConifer(h, { snow: true, variant: placed, width: 0.85 });
      t.position.set(x, y - 0.2, z); t.rotation.y = rnd() * 6;
      B.scene.add(t);
      B.cyl(x, z, 0.35, y, y + h, true);
      placed++;
    }

    // ------------------------------------------ Pika's Castle and its grounds
    const oy = PLAT.h;
    const C = buildCastle(B, CASTLE.x, oy, CASTLE.z);
    this._castle = C;
    // forecourt: a low stone boundary wall with gate piers, yew hedges, lamps, a snowman
    const stoneWall = surface('ashlar', { color: '#b89a86', scale: 1.4, snow: 1.2, sparkle: 1 });
    for (const [x0, x1] of [[-26, -3], [7, 28]]) B.box((x0 + x1) / 2, oy, -10, x1 - x0, 1.1, 0.6, stoneWall, { occlude: false });
    for (const x of [-3, 7]) {
      B.box(x, oy, -10, 1.0, 2.6, 1.0, stoneWall);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 12), surface('ashlar', { color: '#d8bca4', snow: 1 }));
      ball.position.set(x, oy + 3.0, -10); ball.castShadow = true; B.scene.add(ball);
    }
    for (const z of [-26, -40]) { B.box(-26, oy, z + 8, 0.6, 1.1, 16, stoneWall, { occlude: false }); B.box(28, oy, z + 8, 0.6, 1.1, 16, stoneWall, { occlude: false }); }
    for (const [x, z] of [[-8, -12.5], [-1, -13], [10, -12.5], [16, -13], [22, -12.5], [-22, -12.5], [-14, -12.5], [24, -30], [24, -40], [-24, -36]]) B.bush(x, z, 1.1, oy, '#20402a', false);
    for (const [x, z] of [[-4, -12], [8, -12], [24, -18], [-24, -18]]) B.lamp(x, z, 3.4, '#ffd08a', oy, 9);
    B.snowman(14, -6, oy);
    for (const [x, z, h] of [[-24, -6, 9], [26, -6, 8], [-27, -48, 11], [27, -50, 10], [0, -55, 12], [-12, -56, 9], [14, -57, 10]]) B.fir(x, z, h, oy - 0.2);
    // a sledge by the door and presents
    B.box(-6, oy, -13.5, 1.6, 0.35, 0.7, surface('planks', { color: '#a0302a', scale: 0.7, snow: 1 }), { occlude: false, surf: 'wood' });

    // ------------------------------------------ tree candidates (all at the castle)
    for (const t of C.trees) B.tree(t.x, t.z, 0, t.y);

    // ------------------------------------------ bear guards (disabled for testing, kept for later)
    B.patrol([[-12, 60, 1], [16, 58, 1]]);
    B.patrol([[-8, 18, 1], [12, 22, 1]]);
    B.patrol([[-20, -8, 1.5], [24, -8, 1.5]]);
    B.patrol([[CASTLE.x - 1.4, CASTLE.z + 2, 1], [CASTLE.x - 1.4, CASTLE.z - 1, 1]]);
    return B;
  },
  groundSurface(x, z) { return 'snow'; },
  indoor(x, z, y) { return this._castle ? this._castle.indoor(x, z, y) : 0; },
  sound(lvl) {
    // the crackling hearths get louder as you come near
    const fires = this._castle?.fires || [];
    let d = 1e9;
    for (const f of fires) d = Math.min(d, f.distanceTo(lvl.pos));
    const ind = this._castle?.indoor(lvl.pos.x, lvl.pos.z, lvl.pos.y) || 0;
    const v = Math.round(ind * Math.max(0, 1 - d / 9) * 20) / 20;
    if (v !== lvl._fireV) { lvl._fireV = v; audio.setLayer('fire', v * 0.9); }
  },
  safe(x, z, y, lvl) {
    return lvl.onGround && Math.abs(height(x, z) - y) < 0.6 && trailInfo(x, z)[0] < TRAIL_HW + 1 || Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r - 2;
  },
};
