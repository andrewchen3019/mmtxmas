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
import { makeSled } from './sled/model.js';

const PLAT = { x: 2, z: -31, r: 31, h: 40 };   // the summit plateau the castle stands on
// the trail: [x, z, height] switchbacks from the col to the castle forecourt
const TRAIL = [[0, 86, 0.4], [22, 70, 6], [-18, 52, 14], [20, 34, 23], [-16, 18, 32], [4, 4, 39.6], [2, -4, 40]];
const TRAIL_HW = 1.9;
// far peaks ringing the scene (the photo's jagged massif): [x, z, height, radius]
const PEAKS = [[-150, -110, 185, 140], [70, -190, 230, 170], [170, -50, 160, 120], [-175, 40, 150, 120], [150, 110, 120, 110], [-120, 160, 110, 110], [10, -330, 260, 200], [-300, -120, 240, 200], [300, -180, 250, 200]];
const CASTLE = { x: 8, z: -32 };
const HALF_DROP = 1.55; // the ground on the south and east sides lies half a storey below the forecourt

// how far the levelled summit is cut down at a point: a retaining wall holds up the forecourt on the south,
// and a grass bank runs down beside the kitchens on the east
function sunk(x, z) {
  const lx = x - CASTLE.x, lz = z - CASTLE.z;
  const w = 0.7 + Math.max(0, lz - 22.6) * 0.8;
  const south = sstep(4.75, 4.75 + w, lx), east = sstep(-15.2, -13.1, lx) * (1 - sstep(-9.0, -5.5, lz));
  return HALF_DROP * Math.max(south, east);
}

const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// distance to the trail polyline and the trail's height there: that of the nearest leg, passing smoothly
// into the height of the next leg up or down halfway between the two
function trailInfo(x, z) {
  let best = 1e9, sum = 0, bh = 0;
  for (let i = 0; i < TRAIL.length - 1; i++) {
    const [ax, az, ah] = TRAIL[i], [bx, bz, bh2] = TRAIL[i + 1];
    const dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / L2));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    const w = Math.pow(0.2 + Math.max(0, d - TRAIL_HW), -3);
    best = Math.min(best, d); sum += w; bh += w * (ah + (bh2 - ah) * t);
  }
  return [best, bh / sum];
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
  if (r < PLAT.r + 10) h = THREE.MathUtils.lerp(PLAT.h - sunk(x, z) + fbm(x * 0.1, z * 0.1, 3, 9) * 0.12, h, sstep(PLAT.r, PLAT.r + 10, r));
  // the trail: a shelf cut into (or built up on) the slope
  const [d, th] = trailInfo(x, z);
  if (d < TRAIL_HW + 7) h = THREE.MathUtils.lerp(th, h, sstep(TRAIL_HW, TRAIL_HW + 7, d));
  return h;
}

export default {
  id: 'mountain',
  resident: 'pika',
  sled: true, // the way home is down the mountain on Pika's sled (./sled)
  title: "Pika's Castle",
  briefing: "Go up the switchbacks to find Pika's Castle. Then go up to the 2nd floor to find the Christmas Tree. Once the present is there, ride the sled down the mountain!",
  details: `<p class="facts">1:40 AM · −17 °C · Light snow, gusting wind · Pika's Castle, 3,050 m</p>
    <p>High on a jagged, wind-scoured peak above the <b>Frostpaw</b> range stands <b>Pika's Castle</b> — a
    Scottish-baronial tower house of weathered brown sandstone, all turrets, crow-stepped gables and candle-snuffer roofs.</p>
    <p>Follow the <b>switchback trail</b> up the mountain; it's a long way down from the edges. Open the doors with <kbd>E</kbd>; the round
    stair in the great tower climbs to the bedrooms, and the little gate tower leads to the kitchen court. The tree is in the
    <b>blue bedroom</b>, at the far end of the gallery upstairs, and <b>Pika</b> is waiting next to it.</p>
    <p>With the present under the tree, <b>Pika's sled</b> is the way home: a wild ride down the far side of the mountain.</p>
    <p>Fresh snow everywhere — you'll leave footprints!</p>`,
  spawn: [0, 84, Math.PI],
  bounds: [-75, -78, 75, 92],
  coinRoute: [[-1, -14], [-8.9, -27.3], [23.6, -26.5]], // up the trail to the forecourt, the kitchen court and the south lawn
  establish: { from: [70, 95, 60], via: [40, 70, 95], to: [-4, 4, 92], look: [8, 50, -32], lookTo: [0, 3, 70], dur: 9 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 10, sky: '#0a1226', fog: ['#3e4c68', 40, 420], fogDensity: 1 / 340, weather: 'snow', ambient: 0.65, moon: 1.7, killY: -40,
      hemi: ['#94a8d4', '#3a4252'], env: 1.0, exposure: 1.25, moonDir: [0.72, 0.62, 0.55],
      skyOpts: { milky: 0.5, stars: 0.8 },
      ground: 'snow', floorSurface: 'wood',
    };

    // ------------------------------------------ terrain: fresh snow, with bare dark rock on the steep faces
    const cSnow = new THREE.Color('#ffffff'), cShade = new THREE.Color('#d6e2f4');
    // the trail is trodden down to grey-brown packed snow and grit, so it reads clearly against the drifts
    const cTrail = new THREE.Color('#5a5048'), cEdge = new THREE.Color('#9a9088');
    const snowTone = (x, z) => cSnow.clone().lerp(cShade, THREE.MathUtils.clamp(fbm(x * 0.03, z * 0.03, 3, 2) * 0.8 + 0.4, 0, 1) * 0.6);
    const colorFn = (x, z, h, sl) => {
      const c = snowTone(x, z);
      const [d] = trailInfo(x, z);
      if (d < TRAIL_HW + 1.2 && Math.hypot(x - PLAT.x, z - PLAT.z) > PLAT.r - 6) {
        const wear = 1 - sstep(TRAIL_HW - 0.6, TRAIL_HW + 1.2, d + fbm(x * 0.5, z * 0.5, 2, 4) * 0.5);
        c.lerp(d < TRAIL_HW - 0.3 ? cTrail : cEdge, wear);
      }
      return c;
    };
    const terrM = surface('snow', { vertexColors: true, sparkle: 0, scale: 7, normal: 0.45, path: true, slope: { name: 'rock', range: [0.36, 0.45], tint: '#b0b0b8', scale: 6 } });
    {
      const m = B.terrain(height, 170, 190, 0.5, (x, z) => snowTone(x, z), 0, 7, terrM), g = m.geometry, p = g.attributes.position, a = new Float32Array(p.count);
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), z = p.getZ(i); // the trail ends where the forecourt begins
        a[i] = Math.max(-3, Math.min(TRAIL_HW + 0.15 - trailInfo(x, z)[0], (Math.hypot(x - PLAT.x, z - PLAT.z) - PLAT.r + 9) * 0.25));
      }
      g.setAttribute('aPath', new THREE.BufferAttribute(a, 1));
      B.animated.push(m); // keeps its trail attribute (not merged)
    }
    const farM = B.terrainInfo.material = surface('snow', { vertexColors: true, sparkle: 0, scale: 9, slope: { name: 'rock', range: [0.5, 0.6], tint: '#a8a8b0', scale: 18 } });
    // the wider massif all around, coarser (slightly sunk inside the play area so it never pokes through)
    {
      const S = 1400, R = 5;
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
      const m = new THREE.Mesh(geo, farM);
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
      rock.position.set(x, y + s * 0.15, z);
      B.rock(rock, { bed: true });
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
    // forecourt: boundary wall with gate piers, retaining wall and steps down to the south lawn
    const stoneWall = surface('balintore', { snow: 1.0, sparkle: 0.5 }), cope = surface('sandstone', { snow: 1.1, sparkle: 0.5 });
    const wall = (x, z, w, d, h, y = oy) => { B.box(x, y, z, w, h, d, stoneWall, { occlude: false }); B.box(x, y + h, z, w + 0.14, 0.14, d + 0.14, cope, { occlude: false }); };
    wall(-15, -10, 24, 0.55, 1.0); wall(9.4, -10, 4.8, 0.55, 1.0);
    for (const x of [-3, 7]) {
      B.box(x, oy, -10, 0.95, 2.5, 0.95, stoneWall); B.box(x, oy + 2.5, -10, 1.2, 0.2, 1.2, cope);
      const ball = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 14), cope); ball.position.set(x, oy + 3.02, -10); ball.castShadow = true; B.scene.add(ball);
    }
    wall(12.5, -17, 0.55, 4.8, 2.0, oy - 1.6); wall(12.5, -10.6, 0.55, 2.2, 2.0, oy - 1.6);
    B.box(12.5, oy - 2.4, -13.05, 0.64, 2.43, 2.9, cope, { occlude: false, surf: 'stone' });
    for (let i = 0; i < 6; i++) B.box(13.0 + i * 0.36, oy - 2.4, -13.05, 0.36, 2.4 - (i + 1) * 0.26, 2.6, cope, { occlude: false, surf: 'stone' });
    for (const [x, z] of [[-9.5, -11.6], [-13, -11.6], [-16.5, -11.6], [-20, -11.6]]) B.bush(x, z, 1.0, oy, '#20402a', false);
    for (const [x, z] of [[-4.6, -18.3], [2.6, -18.3], [-3, -7.6], [7, -7.6]]) B.lamp(x, z, 3.2, '#ffd08a', oy, 9);
    B.snowman(-8.5, -15.5, oy);
    for (const [x, z, h] of [[-25, -16, 9], [27.5, -14, 8], [-26, -44, 11], [28, -46, 10], [6, -57, 12], [-10, -57, 9], [19, -56, 10], [30.5, -34, 8]]) B.fir(x, z, h, height(x, z) - 0.2);
    B.box(-5.6, oy, -13.5, 1.6, 0.35, 0.7, surface('planks', { color: '#a0302a', scale: 0.7, snow: 1 }), { occlude: false, surf: 'wood' });

    // ------------------------------------------ Pika's sled, waiting by the gate
    {
      const x = 9.6, z = -8.2, s = makeSled(); s.position.set(x, height(x, z), z); s.rotation.y = 0.5; B.scene.add(s);
      B.oblock(x, z, 0.65, 1.5, 0.5, oy, oy + 0.45);
      B.interactables.push({
        prompt: (l) => (Math.hypot(l.pos.x - x, l.pos.z - z) > 1.9 || Math.abs(l.pos.y - oy) > 1.5 ? null : l.exploring ? 'Press <kbd>E</kbd> to ride the sled down the mountain' : "Pika's sled! First the present has to go under the tree"),
        act: (l) => { if (l.exploring) l.game.rideDown(); },
      });
    }

    // ------------------------------------------ the tree in the blue bedroom, and Pika beside it
    B.tree(C.tree.x, C.tree.z, 0, C.tree.y);
    B.waiting('pika', C.waiting.x, C.waiting.z, C.waiting.x - 4, C.waiting.z + 1, C.waiting.y);

    // ------------------------------------------ bear guards 
    B.patrol([[-12, 60, 1], [16, 58, 1]]);
    B.patrol([[-4, 23.3, 1], [10, 29.5, 1]]);
    B.patrol([[-20, -8, 1.5], [24, -8, 1.5]]);
    B.patrol([[2, -30.2, 2], [8, -30.2, 2]], oy + 2.1);   // Great Hall
    B.coinFloor(4.6, -30.2, oy + 2.1, 3);                 // principal floor
    B.coinFloor(12.95, -27, oy + 6.7, 2);                 // bedroom floor
    return B;
  },
  groundSurface(x, z) { return 'snow'; },
  deepSnow: true,
  lightCost(l, p) { return this._castle ? this._castle.lightCost(l, p) : 0; },
  indoor(x, z, y) { return this._castle ? this._castle.indoor(x, z, y) : 0; },
  room(x, z, y) { return this.indoor(x, z, y) ? this._castle.room(x, z, y) : 'glen'; },
  // a blizzard over the glen; inside, it moans in the chimneys and at the sashes while fires crackle and clocks tick
  soundscape(lvl) {
    const C = this._castle, inside = () => this.indoor(lvl.pos.x, lvl.pos.z, lvl.pos.y);
    return {
      rooms: ['glen', 'stonehall', 'greathall', 'chamber'],
      out: [['snowstorm', 0.42, { gust: [0.35, 1.1], every: 3 }], ['wind_low', 0.5, { gust: [0.5, 1.15], every: 4 }], ['wind_hollow', 0.2, { gust: [0, 1], every: 5 }], ['wind_trees', 0.18, { gust: [0.2, 1], every: 4 }]],
      emitters: [
        ...C.fires.map((at) => ({ name: 'hearth', at, vol: 1, ref: 2.4, far: 15 })),
        ...C.clocks.map((at, i) => ({ name: 'clock', at, vol: 0.55, rate: 1 - i * 0.05, ref: 1.3, far: 11 })),
      ],
      events: [
        { every: [40, 110], first: 10, run: () => { if (!inside()) audio.play('wolf', { at: audio.around(80, 170, 30), vol: 0.75, ref: 34, far: 1e4, walls: 0, wet: 2.2, outside: true }); } },
        { every: [9, 26], run: () => { if (inside()) audio.play('creak', { at: audio.around(2, 7, 2), vol: 0.3, rate: 1.05, vary: 0.12, ref: 2, far: 20 }); } },
        { every: [70, 150], first: 25, run: () => audio.play('chime', { at: C.clocks[0], vol: 0.7, vary: 0, ref: 3, far: 34 }) },
      ],
      sounds: ['wolf', 'creak', 'chime', 'door_open', 'door_close'],
    };
  },
  // the furnished rooms are only drawn once Fergs is up at the castle
  sound(lvl) { this._castle?.near(lvl.pos.x, lvl.pos.z); },
  safe(x, z, y, lvl) {
    return lvl.onGround && Math.abs(height(x, z) - y) < 0.6 && trailInfo(x, z)[0] < TRAIL_HW + 1 || Math.hypot(x - PLAT.x, z - PLAT.z) < PLAT.r - 2;
  },
};
