// Scene 1: Mew Mew City. Mew Mew Tower (modelled on Vancouver House) grows out of the gap between
// a bridge and Howe Street ("Howl Street" on the signs), with three wedge-shaped podium buildings
// and a spinning chandelier under the bridge deck, in a Manhattan-like grid of taller towers.
// The tree is up in one of the penthouses on floor 49: Howe Street door -> low-rise lift -> floor 20
// (walk around the core past the pool, library or gym) -> penthouse lift -> penthouse hall.
import * as THREE from 'three';
import { mat, glow } from '../models.js';
import { car, carFleet, CAR_KINDS } from './cars.js';
import { bench, M } from './common.js';
import { surface } from '../materials.js';
import { buildTower, yOf, SKY, PH } from './vhouse.js';
import { wedge, block, bent, chandelier } from './vancouver/site.js';
import { concrete } from './vancouver/geo.js';
import { Skyline } from './skyline.js';
import { Builder } from '../builder.js';
import { snowbanks } from '../drifts.js';
import { audio } from '../audio.js';

const TX = -15, TZ = -38; // the tower's north-west corner
// the elevated bridge runs parallel to the tower's slanted face (keeping clear of it is what makes
// the tower a triangle at the bottom)
const VD = new THREE.Vector2(0.5906, -0.8071), VN = new THREE.Vector2(0.8071, 0.5906);
const V0 = new THREE.Vector2(0.33, 3.22);
const SHORE = -356; // the waterfront, west of the last avenue
const viaductDist = (x, z) => Math.abs((x - V0.x) * VN.x + (z - V0.y) * VN.y);
const ROAD_Z = [0, 12], AVE_X = [50, 64], HOWE_X = [-28, -19]; // the cross street, the avenue, and Howe Street past the front door
const onRoad = (x, z) => (z > ROAD_Z[0] && z < ROAD_Z[1]) || (x > AVE_X[0] && x < AVE_X[1]) || (z < 0 && x > HOWE_X[0] && x < HOWE_X[1]);

// the playable blocks lie in this hole in the backdrop's street grid
const INNER = [-97, -128, 130.5, 56];

export default {
  id: 'city',
  resident: 'mewmew',
  title: 'Mew Mew Tower',
  briefing: 'Enter Mew Mew Tower, take the elevator to the Sky Lobby on the 20th floor, then the penthouse elevator up to the 49th floor to find the Christmas Tree.',
  details: `<p class="facts">11:48 PM · −4 °C · Light snow · Mew Mew Tower, 52 floors</p>
    <p>The sleigh lands on a snowy street in <b>Mew Mew City</b>. Skyscrapers glitter all around.</p>
    <p>The tree is in a penthouse at the very top of <b>Mew Mew Tower</b>, the white tower that starts as a sliver beside the bridge and widens as it climbs.
    Walk up Howl Street to the front door, take the low-rise elevator to the <b>Sky Lobby on floor ${SKY}</b>, cross the lounge to the
    <b>penthouse elevator</b> and ride it to <b>floor ${PH}</b>. The tree is in the <b>bedroom of penthouse 4904</b>, at the south end of the hall, and <b>Mew Mew</b> is waiting next to it.</p>`,
  spawn: [-23.5, 14.2, Math.PI * 0.94],
  bounds: [-31.5, -96, 66, 19],
  establish: { from: [78, 150, 62], via: [30, 70, 78], to: [-34, 4, 26], look: [2, 118, -56], lookTo: [-3, 52, -52], dur: 10 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 10, fog: ['#1c2238', 60, 900], fogDensity: 1 / 1300, far: 3600, sky: '#03050d', weather: 'snow', ambient: 0.55, moon: 1.2, moonColor: '#c4cfe8', moonDir: [-0.62, 0.5, 0.6],
      hemi: ['#5a6c9a', '#2a2016'], env: 1.2, exposure: 1.35,
      skyOpts: { glow: '#ffbf8a', glowAmt: 0.17, milky: 0.1, stars: 0.5, ground: '#3a3238' }, // city light pollution
      ground: 'snow', killY: -20,
    };

    // ------------------------------------------------ ground: plaza, roads, sidewalks
    const [IX0, IZ0, IX1, IZ1] = INNER; // beyond this the backdrop has its own ground
    B.ground(IX1 - IX0, IZ1 - IZ0, surface('asphalt', { color: '#6a6c70', snow: 0.75, sparkle: 0.8 }), (IX0 + IX1) / 2, (IZ0 + IZ1) / 2);
    const plaza = surface('pavers', { color: '#c8c2b8', snow: 0.85, sparkle: 1 });
    const walk = surface('pavers', { color: '#b8b4ac', snow: 0.8, sparkle: 1 });
    const road = surface('asphalt', { snow: 0.35, sparkle: 0.5 });
    // from the air these thin layers are closer together than the depth buffer can tell apart
    const lift = (m, n) => { m.polygonOffset = true; m.polygonOffsetFactor = -n; m.polygonOffsetUnits = -n * 4; };
    lift(plaza, 1); lift(road, 2);
    const plane = (x0, z0, x1, z1, m, y = 0.01) => {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), m);
      p.rotation.x = -Math.PI / 2; p.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); p.receiveShadow = true;
      B.scene.add(p);
    };
    plane(IX0, ROAD_Z[0], IX1, ROAD_Z[1], road, 0.012);
    plane(AVE_X[0], IZ0, AVE_X[1], IZ1, road, 0.011);
    plane(-60, IZ0, 50, -4, plaza, 0.008);
    plane(HOWE_X[0], IZ0, HOWE_X[1], ROAD_Z[0] + 0.5, road, 0.013); // laps over the cross street: butted together, the snow below shows through the joint
    for (const [x0, z0, x1, z1] of [[IX0, -4, HOWE_X[0], 0], [HOWE_X[1], -4, AVE_X[0], 0], [AVE_X[1], -4, IX1, 0], [IX0, 12, AVE_X[0], 16], [AVE_X[1], 12, IX1, 16],
      [AVE_X[0] - 4, IZ0, AVE_X[0], -4], [AVE_X[0] - 4, 16, AVE_X[0], IZ1], [AVE_X[1], IZ0, AVE_X[1] + 4, -4], [AVE_X[1], 16, AVE_X[1] + 4, IZ1],
      [HOWE_X[0] - 4, IZ0, HOWE_X[0], -4]]) {
      B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.15, z1 - z0, walk, { occlude: false, shadow: false, surf: 'snow' });
    }
    // lane markings, crosswalks
    const paint = mat('#e8e2c8', { roughness: 0.8 });
    const yel = mat('#d6b23a', { roughness: 0.8 });
    lift(paint, 3); lift(yel, 3);
    for (let x = IX0 + 3; x <= IX1 - 3; x += 6) if (x < AVE_X[0] - 1 || x > AVE_X[1] + 1) plane(x - 1.2, 5.9, x + 1.2, 6.1, yel, 0.02);
    for (let z = IZ0 + 3; z <= IZ1 - 3; z += 6) if (z < ROAD_Z[0] - 1 || z > ROAD_Z[1] + 1) plane(AVE_X[0] + 6.9, z - 1.2, AVE_X[0] + 7.1, z + 1.2, yel, 0.02);
    for (let z = -120; z <= -10; z += 6) plane(-23.6, z - 1.2, -23.4, z + 1.2, yel, 0.021);
    for (let k = 0; k < 7; k++) {
      plane(AVE_X[0] - 3.6, 0.6 + k * 1.6, AVE_X[0] - 0.4, 1.2 + k * 1.6, paint, 0.021);
      plane(AVE_X[0] + 0.6 + k * 1.95, -3.4, AVE_X[0] + 1.3 + k * 1.95, -0.4, paint, 0.021);
      plane(AVE_X[0] + 0.6 + k * 1.95, 12.4, AVE_X[0] + 1.3 + k * 1.95, 15.4, paint, 0.021);
    }
    // ploughed snowbanks along the kerbs
    const [HW, HE] = HOWE_X, [AW, AE] = AVE_X, k0 = { w: 0.72, h: 0.4 };
    const along = (z, ...spans) => spans.map(([x0, x1]) => ({ x0, z0: z, x1, z1: z, ...k0 })), up = (x, ...spans) => spans.map(([z0, z1]) => ({ x0: x, z0, x1: x, z1, ...k0 }));
    this._drifts = snowbanks(B, [
      ...along(0.2, [-54, HW - 0.8], [HE + 0.8, -3], [-0.6, AW - 4.2], [AE + 0.8, 60]), ...along(11.8, [-54, 7.5], [10, AW - 4.2], [AE + 0.8, 60]),
      ...up(HE - 0.2, [-101, -79], [-68, -43], [-41, -5]), ...up(HW + 0.2, [-101, -79], [-68, -31], [-29, -5]),
    ]);
    for (let k = 0; k < 6; k++) plane(HOWE_X[0] + 0.5 + k * 1.5, -3.4, HOWE_X[0] + 1.2 + k * 1.5, -0.4, paint, 0.022);

    // ------------------------------------------------ Mew Mew Tower
    this._tower = buildTower(B, TX, TZ);
    // the wedge-shaped podium buildings of the site plan, tucked up against the bridge
    wedge(B, [[-14, -6.5, 9], [-3.3, -6.5, 7.4], [17, -34.2, 13.5], [-14, -34.2, 11]], { seed: 1, sign: { text: "FROSTY'S MARKET", x: -8.7, y: 3.6, z: -6.24, w: 8 } });
    wedge(B, [[16.8, -5.5, 7], [45.5, -5.5, 12.5], [45.5, -43.5, 21]], { seed: 2, sign: { text: 'DUKE UNIVERSITY · DOWNTOWN', x: 31, y: 5.6, z: -5.2, w: 13 } });
    wedge(B, [[19.6, -38, 15], [45, -74, 25], [19.6, -74, 21]], { seed: 3, style: 'resi', storey: 3.0, bay: 4 });

    // ------------------------------------------------ the elevated highway, on concrete piers
    const conc = concrete('#a39f96');
    const deckA = Math.atan2(-VD.y, VD.x);
    for (let t = -70; t <= 170; t += 12) {
      const cx = V0.x + VD.x * (t + 6), cz = V0.y + VD.y * (t + 6);
      B.box(cx, 9, cz, 12.2, 1.2, 13, conc, { rotY: deckA });
      B.box(cx, 10.2, cz, 12.2, 0.02, 12, road, { rotY: deckA, collide: false, shadow: false });
      for (const s of [-1, 1]) B.box(cx + VN.x * s * 6.3, 10.2, cz + VN.y * s * 6.3, 12.2, 1.0, 0.35, conc, { rotY: deckA, collide: false });
    }
    // portal frames, with girders and cross-ribs under the slab
    const bentM = concrete('#a39f96');
    for (let t = -64; t <= 170; t += 19) {
      const px = V0.x + VD.x * t, pz = V0.y + VD.y * t;
      if ([-4.1, 4.1].some((k) => onRoad(px + VN.x * k, pz + VN.y * k))) continue;
      bent(B, px, pz, deckA, bentM);
      for (const k of [-5.9, 5.9]) { const l = new THREE.PointLight('#ffc080', 9, 11, 1.4); l.position.set(px + VN.x * k, 0.6, pz + VN.y * k); B.scene.add(l); B.box(px + VN.x * k, 0, pz + VN.y * k, 0.3, 0.12, 0.3, glow('#ffd9a0', 5), { collide: false }); }
    }
    for (let t = -70; t <= 170; t += 12) {
      const cx = V0.x + VD.x * (t + 6), cz = V0.y + VD.y * (t + 6);
      for (const k of [-4.6, -2.3, 0, 2.3, 4.6]) B.box(cx + VN.x * k, 7.95, cz + VN.y * k, 12.05, 1.06, 0.5, bentM, { rotY: deckA, collide: false });
      for (const k of [0, 6]) B.box(cx + VD.x * (k - 3), 8.3, cz + VD.y * (k - 3), 0.35, 0.7, 10, bentM, { rotY: deckA, collide: false });
    }
    // highway lamps and moving traffic on the deck
    for (let t = -60; t <= 170; t += 20) {
      const x = V0.x + VD.x * t + VN.x * 6.1, z = V0.y + VD.y * t + VN.y * 6.1;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7, 8), M.steel()); pole.position.set(x, 13.7, z); B.scene.add(pole);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), glow('#ffcf80', 7)); head.position.set(x - VN.x * 0.9, 17.1, z - VN.y * 0.9); B.scene.add(head);
    }
    B.animated.push(traffic(B));
    // under the bridge: a huge crystal chandelier that slowly turns (a nod to the real one)
    B.animated.push(chandelier(B, V0.x + VD.x * 21.5, 7.9, V0.y + VD.y * 21.5));

    // ------------------------------------------------ the city around the tower
    const S = new Skyline(B, { color: B.config.fog[0], glow: B.config.skyOpts.glow, amount: B.config.skyOpts.glowAmt, density: 1 / 1500 });
    // nearby blocks: kept low, so the tower stands clear above its neighbours as the real one does
    const low = (x, z, w, d, h, kind = 'brick') => { S[kind](x, z, w, d, h); S.solid(x, z, w, d, h); }; // with a full set of details
    const slab = (x, z, w, d, h, o) => { block(B, x, z, w, d, h, o); S.kit(x, z, w - 1.5, d - 1.5, h + 0.2, { tank: h < 40 }); S.parapet(x, z, w, d, h + 0.1, 0.9, [0.3, 0.29, 0.27]); };
    slab(-43, -23, 20, 30, 36, { tone: '#8c9094' });
    low(-42, -56, 18, 24, 20);
    slab(-45, -88, 22, 30, 63, { style: 'resi', tone: '#77615a' });
    low(-44, 28, 18, 20, 17); low(-18, 28, 18, 20, 22); slab(9, 30, 22, 22, 33, { tone: '#9a9c9a' }); low(35, 28, 18, 20, 18);
    slab(80, -20, 20, 28, 48, { tone: '#7d8388' }); slab(80, -62, 20, 26, 66, { style: 'resi', tone: '#8a7468' }); slab(82, 32, 20, 20, 54, { tone: '#a5a49e' });
    low(-6, -112, 18, 20, 18); low(16, -112, 18, 20, 24); slab(37, -114, 18, 22, 45, { tone: '#868b90' }); low(-44, -115, 20, 18, 27);
    chrysler(B, S, 110, -22, 20, 178);
    // and what fills the rest of these blocks, out of reach
    const clear = (x, z, r) => viaductDist(x, z) > r + 8;
    for (const z of [-124, -95, -66, -37]) S.fill(-93, z, -59, z + 28, clear, true);
    S.fill(-93, 17, -57, 51, clear, true); S.fill(-32, 40, 46, 52, clear, true); S.fill(72, 43, 126, 52, clear, true); S.fill(96, 17, 126, 42, clear, true);
    for (const z of [-124, -95, -66]) S.fill(94, z, 126, z + 28, clear, true);
    S.fill(70, -124, 92, -79, clear, true);
    // invisible city limits round the playable streets
    B.block(-40, 0, -110, -32, 30, 40);
    B.block(-62, 0, -110, 80, 30, -97);
    B.block(67, 0, -110, 80, 30, 40);
    B.block(-62, 0, 18, 80, 30, 30);
    // the city beyond (no colliders), from the waterfront in the west to the horizon
    const aves = Array.from({ length: 18 }, (_, i) => -23.5 + 80.5 * (i - 4)), streets = [...Array.from({ length: 13 }, (_, i) => -134 - 68 * (12 - i)), -64, 6, ...Array.from({ length: 12 }, (_, i) => 62 + 68 * i)];
    const giants = [[-184.5, -304, 46, 50, 300, 'deco'], [-64, -372, 40, 44, 235, 'deco'], [177.75, -440, 46, 46, 330, 'obelisk'], [-264, 232, 34, 34, 215, 'obelisk'], [258, 28, 40, 40, 260, 'deco']];
    const free = (x, z, r) => viaductDist(x, z) > r + 8 && giants.every(([a, b, w]) => Math.max(Math.abs(x - a), Math.abs(z - b)) > w / 2 + r * 0.8);
    S.town({ aves, streets, inner: INNER, free, parks: [[2, 10], [5, 10], [1, 17], [4, 18], [7, 13]] });
    for (const [x, z, w, d, h, kind] of giants) if (kind === 'deco') S.deco(x, z, w, d, h, { christmas: x === -184.5 }); else S.obelisk(x, z, w, h);
    // the highway runs on: north-east through town, south-west over the harbour on a suspension bridge
    const on = (t) => [V0.x + VD.x * t, V0.y + VD.y * t], overRoad = (x, z) => aves.some((a) => Math.abs(x - a) < 11) || streets.some((a) => Math.abs(z - a) < 10);
    S.viaduct(on(170), on(1150), { skip: overRoad });
    S.suspension(S.viaduct(on(-70), on(-2100), { skip: (x, z) => x > SHORE && overRoad(x, z) }), 660, 1080);
    // the harbour, a far shore full of lights, and mountains behind it
    S.ground(SHORE - 9, -1000, SHORE, 900, 2); S.ground(-1250, -2600, SHORE - 9, 2600, 3, { y: -1.2 });
    S.ground(-2700, -2600, -1250, 2600, 4); S.ground(SHORE, 804, 2700, 2700, 4); S.ground(SHORE, -2700, 2700, -956, 4); S.ground(1072, -956, 2700, 804, 4);
    { const r = mulberry(5), warm = ['#ffb866', '#ffd9a0', '#ffe9cc', '#cfe2ff', '#ffb866'];
      for (let k = 0; k < 3200; k++) { const a = r(), x = -1255 - 900 * a * a, z = (r() - 0.5) * 3600; S.light(x, 2 + r() * 14 + (x < -1500 ? (-1500 - x) * 0.09 : 0), z, warm[Math.floor(r() * 5)], 0.8 + r() * 1.2); }
      for (let k = 0; k < 90; k++) { const h = 14 + r() ** 3 * 110, z = (r() - 0.5) * 2600; S.prism(S.rect(-1290 - r() * 160, z, 22, 26), 0, h, { kind: 0, col: [0.05, 0.06, 0.08], seed: k, lit: 0.3, bay: 3, fl: 3.6 }); }
      for (let k = 0; k < 2200; k++) { const a = r() * 6.283, d = 1100 + r() * 1300, x = Math.cos(a) * d, z = Math.sin(a) * d; if (x > 1080 || (x > SHORE && (z > 810 || z < -960))) S.light(x, 4 + r() * 16, z, warm[Math.floor(r() * 5)], 0.9 + r()); }
      for (let k = 0; k < 9; k++) { const x = SHORE - 60 - r() * 600, z = (r() - 0.5) * 1200, l = 20 + r() * 40, hull = [0.05, 0.05, 0.06]; S.box(x, -1.2, z, 9, 5, l, hull, { snow: 0.6 }); S.box(x, 3.8, z + l * 0.3, 7, 7, l * 0.2, [0.4, 0.4, 0.4]); for (let i = 0; i < 9; i++) S.light(x, 5 + (i % 3) * 2.4, z - l / 2 + i * l / 8, '#ffe0b0', 0.8); } // ships at anchor
    }
    S.mountains();
    for (const x of [-46, -34, -8, 6, 20, 34, 44]) { S.pool(x, -2.6); S.pool(x + 6, 14.6); }
    for (const z of [-24, -44, -64, -84]) { S.pool(AVE_X[0] - 2.4, z); S.pool(AVE_X[1] + 2.4, z + 8); }
    for (const z of [-14, -30, -46, -62, -88]) { S.pool(-17.4, z); S.pool(-29.6, z + 7); }
    for (const x of [-84, -66, 74, 92, 110, 126]) for (const z of [-0.8, 12.8]) { S.pool(x, z); S.box(x, 0, z, 0.16, 7.6, 0.16, [0.02, 0.02, 0.025]); S.light(x, 7.4, z, '#ffb866', 0.85); }
    for (const z of [-104, -122, 26, 44]) for (const x of [49.2, 64.8]) { S.pool(x, z); S.box(x, 0, z, 0.16, 7.6, 0.16, [0.02, 0.02, 0.025]); S.light(x, 7.4, z, '#ffb866', 0.85); }
    S.finish();

    // ------------------------------------------------ street furniture
    const [A0, A1] = AVE_X;
    for (const x of [-46, -34, -8, 6, 20, 34, 44]) { B.lamp(x, -2.6, 5, '#ffd27a', 0.15, 12); B.lamp(x + 6, 14.6, 5, '#ffd8a0', 0.15, 12); }
    for (const z of [-24, -44, -64, -84]) { B.lamp(A0 - 2.4, z, 5, '#ffd27a', 0.15, 12); B.lamp(A1 + 2.4, z + 8, 5, '#ffd27a', 0.15, 12); }
    for (const z of [-14, -30, -46, -62, -88]) { B.lamp(-17.4, z, 5, '#ffd8a0', 0, 12); B.lamp(-29.6, z + 7, 5, '#ffd8a0', 0.15, 12); }
    for (const [x, z, r] of [[-40, 2.2, Math.PI / 2], [-2, 9.8, -Math.PI / 2], [28, 2.2, Math.PI / 2], [A0 + 2.2, -20, 0], [A1 - 2.2, -36, Math.PI], [40, 9.8, -Math.PI / 2], [-20.4, -58, 0]]) taxi(B, x, z, r);
    for (const [i, [x, z, r, c]] of [[-6, 2.2, Math.PI / 2, '#1d2a44'], [14, 9.8, -Math.PI / 2, '#8a1c1c'], [A0 + 2.2, -60, 0, '#d8d8d8'], [-20.4, -20, 0, '#30343a'], [-20.4, -38, 0, '#7a1f22'], [-26.6, -28, Math.PI, '#c9ccd0'], [-26.6, -49, Math.PI, '#22344f'], [-26.6, -84, Math.PI, '#1b1c1e']].entries()) car(B, x, z, r, c, CAR_KINDS[(i + 1) % 3]);
    trafficLights(B, A0 - 1, -1); trafficLights(B, A1 + 1, 13, Math.PI); trafficLights(B, HOWE_X[1] + 1, -1);
    streetSign(B, HOWE_X[1] + 1, -1, 'HOWL ST');
    subway(B, 38, 14); newsstand(B, 2, 14.2);
    for (const [x, z] of [[-14, -2.8], [6, -2.8], [A0 - 2.6, -10], [-16.4, -52]]) hydrant(B, x, z);
    for (const [x, z, r] of [[-8, 14.8, Math.PI], [A1 + 2.2, -28, -Math.PI / 2], [-15.9, -26, -Math.PI / 2], [9, -86, 0], [-8, -86, 0]]) bench(B, x, z, r, 0.02);
    steam(B, 31, 4); steam(B, -24.8, -46);
    // strings of lights across the streets
    for (const x of [-12, 8, 30]) B.lights(new THREE.Vector3(x, 6.5, -2.6), new THREE.Vector3(x + 6, 6.5, 14.6), 24, 1.0);
    for (const z of [-30, -46, -62]) B.lights(new THREE.Vector3(-17.4, 5.6, z), new THREE.Vector3(-29.6, 5.6, z + 7), 18, 0.8);
    // street trees and planting along Howe Street and in the back court
    for (const [x, z, h] of [[-30.6, -14, 7], [-30.8, -36, 8.5], [-30.6, -70, 7.5], [-30.8, -92, 8], [-17, -84, 6], [4, -90, 7], [16, -88, 8.5], [28, -84, 7]]) B.fir(x, z, h, 0);
    for (const [x, z] of [[-16.2, -40], [-16.2, -56], [17.4, -46], [17.6, -62], [-2, -84], [22, -82]]) B.bush(x, z, 0.9, 0.0);
    B.snowman(12, -84); B.snowman(-16, -10);
    nameWall(B, -5.5, -82.6);

    // ------------------------------------------------ bear security guards
    B.patrol([[-17, -2, 1.5], [12, -2, 1.5]]);
    B.patrol([[-17, -12, 1], [-17, -60, 1]]);
    B.patrol([[17.4, -40, 1], [17.4, -78, 0]]);
    B.patrol([[-2.3, -60, 1.5], [-2.3, -47, 1.5]], yOf(PH));  // penthouse hall
    B.patrol([[2, -75, 2], [-8, -75, 2]], yOf(SKY));          // Sky Lounge
    B.coinFloor(-3, -73.2, yOf(SKY), 3, 24);
    B.coinFloor(-2.3, -52, yOf(PH), 3, 24);
    return B;
  },
  groundSurface(x, z) { return this.snowDepth(x, z) > 0.08 ? 'deepsnow' : onRoad(x, z) ? 'asphalt' : 'snow'; },
  snowDepth(x, z) { return this._drifts?.(x, z) || 0; }, // loose snow to wade through
  indoor(x, z, y) { return this._tower?.inside(x, z, y) ? 1 : 0; },
  room(x, z, y) { return this.indoor(x, z, y) ? this._tower.room(x, z, y) : y < 25 ? 'street' : 'open'; },
  // Midnight in the big city: cars hiss past on the slush, with horns and sirens streets away. Up the
  // tower the street sinks into a far hum and the wind takes over.
  soundscape(lvl) {
    const T = this._tower, at = (u, v, y) => { const [x, z] = T.at(u, v); return new THREE.Vector3(x, y, z); }, rand = (a, b) => a + Math.random() * (b - a);
    const pass = () => {
      const p = lvl.ear, r = Math.random();
      if (p.y > 40) return;
      // a lane of the cross street, the avenue or Howe Street, driven at 30 to 50 km/h
      const alongX = r < 0.45, lane = alongX ? rand(ROAD_Z[0] + 2, ROAD_Z[1] - 2) : r < 0.75 ? rand(HOWE_X[0] + 2, HOWE_X[1] - 2) : rand(AVE_X[0] + 3, AVE_X[1] - 3);
      const point = (k) => (alongX ? new THREE.Vector3(p.x + k, 0.6, lane) : new THREE.Vector3(lane, 0.6, p.z + k)), side = Math.random() < 0.5 ? 1 : -1, near = point(0);
      if (!alongX && r < 0.75 && near.z > 0) near.z = 0; // Howe Street ends at the cross street
      // the recording swells and fades by itself, so only the distance to the lane is left to add
      audio.play('car', { at: point(-48 * side), path: point(48 * side), rolloff: 0, vol: 0.95 * 7 / (7 + near.distanceTo(p)), far: 400, wet: 0.9, walls: lvl.wallsTo(near), outside: true });
    };
    return {
      rooms: ['street', 'open', 'lobby', 'lift', 'lounge', 'pool', 'flat'],
      out: [['city_far', 0.5], ['city_near', 0.3, { gust: [0.4, 1.1], every: 6 }], ['wind_mid', 0.3, { gust: [0.2, 1.1], every: 4 }]],
      emitters: [
        { name: 'steam', at: new THREE.Vector3(31, 0.3, 4), vol: 0.4, rate: 0.85, ref: 2, far: 18, out: true }, { name: 'steam', at: new THREE.Vector3(-24.8, 0.3, -46), vol: 0.4, rate: 0.8, ref: 2, far: 18, out: true },
        { name: 'pool', at: at(5.4, 19, yOf(SKY) + 0.5), vol: 0.8, ref: 3.4, far: 24 }, { name: 'pool', at: at(5.4, 28, yOf(SKY) + 0.5), vol: 0.8, rate: 0.93, ref: 3.4, far: 24 },
        ...[[22.6, 9.4], [17, 10.6], [5, 33.9]].map(([u, v]) => ({ name: 'fridge', at: at(u, v, yOf(PH) + 1), vol: 0.45, ref: 1.6, far: 11 })), // the kitchens
      ],
      events: [
        { every: [3, 10], first: 1, run: pass },
        { every: [16, 45], run: () => audio.play('horn', { at: audio.around(70, 150, 5), vol: 0.5, ref: 26, far: 1e4, walls: 1, wet: 2.4, outside: true }) },
        { every: [60, 150], first: 20, run: () => { const from = audio.around(180, 260, 5), to = audio.around(180, 260, 5); audio.play('siren', { at: from, path: to, vol: 0.5, ref: 45, far: 1e4, walls: 1, wet: 2.4, attack: 1.5, outside: true }); } },
      ],
      sounds: ['car', 'horn', 'siren', 'splatter', 'lift_open', 'lift_close', 'compressor', 'wind_hollow'],
    };
  },
  sound(lvl) {
    const h = Math.round(THREE.MathUtils.clamp(lvl.ear.y / 130, 0, 1) * 20) / 20;
    if (h === lvl._high) return;
    lvl._high = h;
    audio.bed('city_near', { vol: Math.max(0, 1 - h * 1.6) }); audio.bed('city_far', { vol: 1 - 0.45 * h }); audio.bed('wind_mid', { vol: 0.45 + 1.3 * h });
  },
  safe(x, z, y) { return y < 0.5 || Math.abs(y - yOf(SKY)) < 0.5 || Math.abs(y - yOf(PH)) < 0.5; },
};


function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// a stainless-steel crown of stacked sunburst arches over a brick shaft (Chrysler-like)
let crownMat = null;
function chrysler(B, S, x, z, s, h) {
  const shaftH = h * 0.7;
  const st = { kind: 1, col: [0.42, 0.40, 0.37], seed: 77, lit: 0.18, bay: 2.3, fl: 3.7 }, trim = [0.5, 0.48, 0.44];
  for (const [w, d, y0, y1, wash] of [[s, s * 1.3, 0, shaftH * 0.35, 0], [s * 0.8, s * 0.8, shaftH * 0.35, shaftH, 0.5]]) {
    const P = S.rect(x, z, w, d); S.prism(P, y0, y1, { ...st, wash }); S.lid(P, y1, [0.04, 0.04, 0.045]); S.parapet(x, z, w, d, y1, 1, trim);
    for (const a of [-1, 1]) for (const b of [-1, 1]) S.box(x + a * (w / 2 - 1), y0, z + b * (d / 2 - 1), 2.5, y1 - y0 + 1.8, 2.5, trim, { a: wash });
  }
  if (!crownMat) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#fff3d0';
    for (let k = 0; k < 16; k++) { g.beginPath(); g.moveTo(k * 16 + 3, 60); g.lineTo(k * 16 + 8, 8); g.lineTo(k * 16 + 13, 60); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    crownMat = new THREE.MeshPhysicalMaterial({ color: '#c8ccd2', metalness: 1, roughness: 0.22, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 2.2, clearcoat: 0.5 });
  }
  let r = s * 0.8 * 0.72, y = shaftH;
  for (let k = 0; k < 6; k++) {
    const hk = h * 0.045, rt = r * 0.82;
    const fr = new THREE.Mesh(new THREE.CylinderGeometry(rt, r, hk, 4, 1, false), crownMat);
    fr.rotation.y = Math.PI / 4; fr.position.set(x, y + hk / 2, z); B.scene.add(fr);
    r = rt * 0.98; y += hk;
  }
  const needle = new THREE.Mesh(new THREE.ConeGeometry(r * 0.6, h * 0.12, 8), crownMat);
  needle.position.set(x, y + h * 0.06, z); B.scene.add(needle);
  B.block(x - s / 2, 0, z - s * 0.65, x + s / 2, shaftH, z + s * 0.65, true);
}

// ---------------------------------------------------------------- street props
function taxi(B, x, z, r) {
  car(B, x, z, r, '#f2b705');
  const sign = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.22, 0.24), glow('#fff2c0', 2.5));
  sign.position.set(x, 1.66, z); sign.rotation.y = r; B.scene.add(sign);
}
function hydrant(B, x, z) {
  const m = mat('#b81c1c', { roughness: 0.5, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.75, 12), m); body.position.set(x, 0.52, z); B.scene.add(body);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), m); top.position.set(x, 0.9, z); B.scene.add(top);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 8), m); arm.rotation.z = Math.PI / 2; arm.position.set(x, 0.65, z); B.scene.add(arm);
  B.cyl(x, z, 0.24, 0, 0.95, false, 'metal');
}
function trafficLights(B, x, z, r = 0) {
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 10), M.iron()); pole.position.set(x, 2.7, z); B.scene.add(pole);
  B.cyl(x, z, 0.15, 0, 5, false, 'metal');
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.12, 6), M.iron());
  const g = new THREE.Group(); g.position.set(x, 5.3, z); g.rotation.y = r; B.scene.add(g);
  arm.position.set(0, 0, 3); g.add(arm);
  for (const az of [3.2, 5.6]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.1, 0.35), mat('#1a1c10')); box.position.set(0, -0.6, az); g.add(box);
    const lamps = [['#ff3020', 0], ['#ffb020', 0], ['#30ff80', 1]];
    lamps.forEach(([c, on], i) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), on ? glow(c, 6) : mat('#2a2a22')); l.position.set(0.21, -0.25 - i * 0.33, az); l.rotation.y = Math.PI / 2; g.add(l); });
  }
}
function subway(B, x, z) {
  // a stair down to the subway, with railings and the two green globes
  const rail = M.iron();
  B.box(x, 0, z, 3.6, 0.9, 0.08, rail, { surf: 'metal' });
  B.box(x - 1.8, 0, z + 1.1, 0.08, 0.9, 2.2, rail);
  B.box(x + 1.8, 0, z + 1.1, 0.08, 0.9, 2.2, rail);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 2.1), mat('#0a0a0c')); hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.16, z + 1.1); B.scene.add(hole);
  B.block(x - 1.8, 0, z, x + 1.8, 0.9, z + 2.2, false);
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8), rail); post.position.set(x + s * 1.8, 1.1, z); B.scene.add(post);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), glow('#40ff80', 4)); gl.position.set(x + s * 1.8, 2.3, z); B.scene.add(gl);
  }
  const l = new THREE.PointLight('#60ff90', 3, 6, 1.6); l.position.set(x, 2.2, z); B.scene.add(l);
}
function newsstand(B, x, z) {
  B.box(x, 0.15, z + 1, 3, 2.4, 1.6, mat('#2a4a30', { roughness: 0.6 }), { surf: 'metal' });
  B.box(x, 2.55, z + 1, 3.3, 0.12, 2.0, mat('#1e3424'), { collide: false });
  const front = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.2), glow('#ffd9a0', 1.4)); front.position.set(x, 1.4, z + 0.19); front.rotation.y = Math.PI; B.scene.add(front);
}
function nameWall(B, x, z) {
  B.box(x, 0, z, 9, 0.9, 0.6, surface('marble', { color: '#e8e4dc', scale: 1.4 }), { surf: 'stone' });
  const c = document.createElement('canvas'); c.width = 1024; c.height = 96;
  const g = c.getContext('2d'); g.font = '600 64px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#20242a'; g.fillText('MEW MEW TOWER · 1480', 512, 52);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const p = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 0.75), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5 }));
  p.position.set(x, 0.48, z + 0.31); B.scene.add(p);
}
function steam(B, x, z) {
  // an orange-and-white steam stack venting into the cold air
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 1.6, 12), mat('#ff6a10', { roughness: 0.6 }));
  cone.position.set(x, 0.8, z); B.scene.add(cone);
  for (const y of [0.4, 1.0]) { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.31 - y * 0.05, 0.36 - y * 0.05, 0.18, 12), mat('#f4f4f0')); st.position.set(x, y, z); B.scene.add(st); }
  B.cyl(x, z, 0.42, 0, 1.6, false, 'metal');
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const grp = new THREE.Group(); B.scene.add(grp); B.animated.push(grp);
  const puffs = [];
  for (let i = 0; i < 14; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#dfe6f0', transparent: true, depthWrite: false, opacity: 0.5 }));
    s.userData.t = i / 14; grp.add(s); puffs.push(s);
  }
  grp.userData.update = (t, dt) => {
    for (const s of puffs) {
      s.userData.t = (s.userData.t + dt * 0.22) % 1;
      const k = s.userData.t;
      s.position.set(x + Math.sin(k * 5 + s.id) * 0.4 * k + k * 1.2, 1.6 + k * 6, z + Math.cos(k * 4 + s.id) * 0.3 * k);
      const sc = 0.8 + k * 3.5; s.scale.set(sc, sc, 1);
      s.material.opacity = 0.45 * (1 - k) * Math.min(1, k * 8);
    }
  };
}

// headlights and tail lights streaming along the highway deck
function traffic(B) {
  const grp = new THREE.Group();
  B.scene.add(grp);
  const colours = ['#c62828', '#1565c0', '#e0e0e0', '#2a2a2a', '#f2b705', '#2e7d32'], at = new THREE.Vector3();
  const cars = Array.from({ length: 18 }, (_, i) => { const dir = i % 2 ? 1 : -1; return { color: colours[i % 6], kind: i % 6 === 4 ? 'sedan' : CAR_KINDS[(i * 7 >> 1) % 3], s: (i / 18) * 240 - 70, dir, lane: dir * (1.6 + (i % 4 < 2 ? 0 : 2.8)), v: 14 + (i % 5) * 2.5 }; });
  const fleet = carFleet(grp, cars);
  grp.userData.update = (t, dt) => {
    cars.forEach((u, i) => {
      u.s += u.dir * u.v * dt;
      if (u.s > 170) u.s -= 240; if (u.s < -70) u.s += 240;
      fleet.place(i, at.set(V0.x + VD.x * u.s + VN.x * u.lane, 10.2, V0.y + VD.y * u.s + VN.y * u.lane), Math.atan2(VD.x * u.dir, VD.y * u.dir));
    });
    fleet.done();
  };
  return grp;
}

function streetSign(B, x, z, text) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128;
  const g = c.getContext('2d'); g.fillStyle = '#0c5a3c'; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#e8f4ee'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
  g.font = '600 80px "Helvetica Neue", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.fillText(text, 256, 68);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 1.7), new THREE.MeshStandardMaterial({ map: t, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35, roughness: 0.4 }));
  m.position.set(x, 5.75, z + 1.5); m.rotation.y = 0; B.scene.add(m);
}
