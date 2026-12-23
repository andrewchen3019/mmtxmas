// Scene 1: Mew Mew City. Mew Mew Tower (modelled on Vancouver House) grows out of the gap between
// a bridge and Howe Street ("Howl Street" on the signs), with three wedge-shaped podium buildings
// and a spinning chandelier under the bridge deck, in a Manhattan-like grid of taller towers.
// The tree is up in one of the penthouses on floor 49: Howe Street door -> low-rise lift -> floor 20
// (walk around the core past the pool, library or gym) -> penthouse lift -> penthouse hall.
import * as THREE from 'three';
import { mat, glow } from '../models.js';
import { car, bench, facadeTextures, M } from './common.js';
import { surface } from '../materials.js';
import { buildTower, yOf, SKY, PH } from './vhouse.js';
import { wedge, block, bent, chandelier } from './vancouver/site.js';
import { concrete } from './vancouver/geo.js';
import { Builder } from '../builder.js';
import { snowbanks } from '../drifts.js';
import { audio } from '../audio.js';

const TX = -15, TZ = -38; // the tower's north-west corner
// the elevated bridge runs parallel to the tower's slanted face (keeping clear of it is what makes
// the tower a triangle at the bottom)
const VD = new THREE.Vector2(0.5906, -0.8071), VN = new THREE.Vector2(0.8071, 0.5906);
const V0 = new THREE.Vector2(0.33, 3.22);
const viaductDist = (x, z) => Math.abs((x - V0.x) * VN.x + (z - V0.y) * VN.y);
const ROAD_Z = [0, 12], AVE_X = [50, 64], HOWE_X = [-28, -19]; // the cross street, the avenue, and Howe Street past the front door
const onRoad = (x, z) => (z > ROAD_Z[0] && z < ROAD_Z[1]) || (x > AVE_X[0] && x < AVE_X[1]) || (z < 0 && x > HOWE_X[0] && x < HOWE_X[1]);

export default {
  id: 'city',
  resident: 'mewmew',
  title: 'Mew Mew Tower',
  objective: 'Ride up Mew Mew Tower, go to the bedroom of penthouse 4904 and leave a present under the tree for Mew Mew.',
  briefing: `<p>The sleigh lands on a snowy street in <b>Mew Mew City</b>. Skyscrapers glitter all around.</p>
    <p>The tree is in a penthouse at the very top of <b>Mew Mew Tower</b>, the white tower that starts as a sliver beside the bridge and widens as it climbs.
    Walk up Howl Street to the front door, take the low-rise lift to the <b>Sky Lounge on floor ${SKY}</b>, cross the lounge to the
    <b>penthouse lift</b> and ride it to <b>floor ${PH}</b>. The tree is in the <b>bedroom of penthouse 4904</b>, at the south end of the hall, and <b>Mew Mew</b> is waiting next to it.</p>`,
  success: 'Mew Mew has a present under the tree, 49 floors above Mew Mew City. It is going to be a very happy morning!',
  spawn: [-23.5, 14.2, Math.PI * 0.94],
  // jump points for Explore (test) mode
  explore: [
    { name: 'Street (start)', at: [-23.5, 14.2] },
    { name: 'Howe Street, front door', at: [-20.5, -66] },
    { name: 'Under the bridge, chandelier', at: [10, -12] },
    { name: 'Lobby', at: [-3, -73.6], y: 0 },
    { name: 'Sky Lounge · floor 20', at: [-3, -73.2], y: yOf(SKY) },
    { name: 'Penthouse hall · floor 49', at: [-2.3, -52], y: yOf(PH) },
    { name: 'Penthouse 4901, cedar court', at: [-4, -46.4], y: yOf(PH) },
    { name: 'Penthouse 4904, south', at: [7, -73], y: yOf(PH) },
  ],
  bounds: [-31.5, -96, 66, 19],
  info: { kicker: 'Delivery 1 · Downtown Mew Mew City', facts: ['🕛 11:48 PM', '🌡️ −4 °C', '🌨️ Light snow', '🏙️ Mew Mew Tower, 52 floors'] },
  establish: { from: [78, 150, 62], via: [30, 70, 78], to: [-34, 4, 26], look: [2, 118, -56], lookTo: [-3, 52, -52], dur: 10 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 10, fog: ['#1c2238', 60, 900], fogDensity: 1 / 650, sky: '#03050d', weather: 'snow', ambient: 0.55, moon: 1.2, moonColor: '#c4cfe8', moonDir: [-0.62, 0.5, 0.6],
      hemi: ['#5a6c9a', '#2a2016'], env: 1.2, exposure: 1.35,
      skyOpts: { glow: '#ff9a55', glowAmt: 0.5, milky: 0.1, stars: 0.4 }, // city light pollution
      ground: 'snow', killY: -20,
    };

    // ------------------------------------------------ ground: plaza, roads, sidewalks
    B.ground(1800, 1800, surface('asphalt', { color: '#6a6c70', snow: 0.75, sparkle: 0.8 }));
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
    plane(-300, ROAD_Z[0], 300, ROAD_Z[1], road, 0.012);
    plane(AVE_X[0], -400, AVE_X[1], 300, road, 0.011);
    plane(-60, -130, 50, -4, plaza, 0.008);
    plane(HOWE_X[0], -300, HOWE_X[1], ROAD_Z[0], road, 0.013);
    for (const [x0, z0, x1, z1] of [[-300, -4, HOWE_X[0], 0], [HOWE_X[1], -4, AVE_X[0], 0], [AVE_X[1], -4, 300, 0], [-300, 12, AVE_X[0], 16], [AVE_X[1], 12, 300, 16],
      [AVE_X[0] - 4, -400, AVE_X[0], -4], [AVE_X[0] - 4, 16, AVE_X[0], 300], [AVE_X[1], -400, AVE_X[1] + 4, -4], [AVE_X[1], 16, AVE_X[1] + 4, 300],
      [HOWE_X[0] - 4, -300, HOWE_X[0], -4]]) {
      B.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.15, z1 - z0, walk, { occlude: false, shadow: false, surf: 'snow' });
    }
    // lane markings, crosswalks
    const paint = mat('#e8e2c8', { roughness: 0.8 });
    const yel = mat('#d6b23a', { roughness: 0.8 });
    lift(paint, 3); lift(yel, 3);
    for (let x = -120; x <= 120; x += 6) if (x < AVE_X[0] - 1 || x > AVE_X[1] + 1) plane(x - 1.2, 5.9, x + 1.2, 6.1, yel, 0.02);
    for (let z = -200; z <= 120; z += 6) if (z < ROAD_Z[0] - 1 || z > ROAD_Z[1] + 1) plane(AVE_X[0] + 6.9, z - 1.2, AVE_X[0] + 7.1, z + 1.2, yel, 0.02);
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

    // ------------------------------------------------ Manhattan around the tower
    const F = facadeSet();
    // nearby blocks: kept low, so the tower stands clear above its neighbours as the real one does
    block(B, -43, -23, 20, 30, 36, { tone: '#8c9094' });
    walkup(B, F, -42, -56, 18, 24, 20);
    block(B, -45, -88, 22, 30, 63, { style: 'resi', tone: '#77615a' });
    walkup(B, F, -44, 28, 18, 20, 17); walkup(B, F, -18, 28, 18, 20, 22); block(B, 9, 30, 22, 22, 33, { tone: '#9a9c9a' }); walkup(B, F, 35, 28, 18, 20, 18);
    chrysler(B, F, 110, -22, 20, 178); block(B, 80, -20, 20, 28, 48, { tone: '#7d8388' }); block(B, 80, -62, 20, 26, 66, { style: 'resi', tone: '#8a7468' }); block(B, 82, 32, 20, 20, 54, { tone: '#a5a49e' });
    walkup(B, F, -6, -112, 18, 20, 18); walkup(B, F, 16, -112, 18, 20, 24); block(B, 37, -114, 18, 22, 45, { tone: '#868b90' });
    // invisible city limits round the playable streets
    B.block(-40, 0, -110, -32, 30, 40);
    B.block(-62, 0, -110, 80, 30, -97);
    B.block(67, 0, -110, 80, 30, 40);
    B.block(-62, 0, 18, 80, 30, 30);
    // the skyline beyond (no colliders): a street grid out to the horizon
    const rnd = mulberry(7);
    for (let gx = -380; gx <= 400; gx += 46) {
      for (let gz = -520; gz <= 364; gz += 52) {
        if (gx > -80 && gx < 125 && gz > -165 && gz < 90) continue;
        for (const [ox, oz] of [[-11, -12], [11, -12], [-11, 12], [11, 12]]) {
          const x = gx + ox + (rnd() - 0.5) * 3, z = gz + oz + (rnd() - 0.5) * 3;
          if (viaductDist(x, z) < 18 || Math.abs(x - 57) < 18 || Math.abs(x + 23.5) < 15 || Math.abs(z - 6) < 16) continue;
          const d = Math.hypot(x, z + 50), r = rnd();
          if (rnd() < 0.25) continue; // the odd low lot / plaza
          const hMax = d < 200 ? 60 : d < 300 ? 110 : 210;
          const w = 12 + rnd() * 8, dd = 12 + rnd() * 10, h = 20 + Math.pow(rnd(), 2.2) * hMax;
          if (r < 0.14 && h > 70) setback(B, F, x, z, w + 4, dd + 4, h * 1.2, Math.floor(rnd() * 6), false);
          else if (r < 0.22 && h > 90) pencil(B, x, z, 11, h * 1.5, false);
          else if (r < 0.42) walkup(B, F, x, z, w, dd, 14 + rnd() * 16, false);
          else glassTower(B, F, x, z, w, dd, h, Math.floor(rnd() * 6), false);
        }
      }
    }
    // a few famous-looking giants on the horizon
    setback(B, F, -170, -300, 40, 30, 300, 2, false, true);
    chrysler(B, F, -75, -290, 24, 240, false);
    oneTower(B, 150, -420, 44, 380);
    oneTower(B, -280, 220, 30, 230);

    // ------------------------------------------------ street furniture
    const [A0, A1] = AVE_X;
    for (const x of [-46, -34, -8, 6, 20, 34, 44]) { B.lamp(x, -2.6, 5, '#ffd27a', 0.15, 12); B.lamp(x + 6, 14.6, 5, '#ffd8a0', 0.15, 12); }
    for (const z of [-24, -44, -64, -84]) { B.lamp(A0 - 2.4, z, 5, '#ffd27a', 0.15, 12); B.lamp(A1 + 2.4, z + 8, 5, '#ffd27a', 0.15, 12); }
    for (const z of [-14, -30, -46, -62, -88]) { B.lamp(-17.4, z, 5, '#ffd8a0', 0, 12); B.lamp(-29.6, z + 7, 5, '#ffd8a0', 0.15, 12); }
    for (const [x, z, r] of [[-40, 2.2, Math.PI / 2], [-2, 9.8, -Math.PI / 2], [28, 2.2, Math.PI / 2], [A0 + 2.2, -20, 0], [A1 - 2.2, -36, Math.PI], [40, 9.8, -Math.PI / 2], [-20.4, -58, 0]]) taxi(B, x, z, r);
    for (const [x, z, r, c] of [[-6, 2.2, Math.PI / 2, '#1d2a44'], [14, 9.8, -Math.PI / 2, '#8a1c1c'], [A0 + 2.2, -60, 0, '#d8d8d8'], [-20.4, -20, 0, '#30343a'], [-20.4, -38, 0, '#7a1f22'], [-26.6, -28, Math.PI, '#c9ccd0'], [-26.6, -49, Math.PI, '#22344f'], [-26.6, -84, Math.PI, '#1b1c1e']]) car(B, x, z, r, c);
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
      sounds: ['car', 'horn', 'siren', 'lift_open', 'lift_close', 'compressor', 'wind_hollow'],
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

// ---------------------------------------------------------------- facades (shared, world-scaled)
function facadeSet() {
  const styles = [['office', 0.22], ['office', 0.14], ['resi', 0.3], ['resi', 0.24], ['office', 0.28], ['resi', 0.2]]; // it's nearly midnight
  const tints = ['#ffffff', '#cfe0ff', '#fff2dc', '#e8d8c8', '#d8e8f0', '#f4e2d0'];
  return styles.map(([st, lit], i) => {
    const T = facadeTextures(8, 16, lit, st);
    const m = new THREE.MeshPhysicalMaterial({
      color: tints[i], map: T.map, emissive: '#ffffff', emissiveMap: T.emissiveMap, emissiveIntensity: 0.7,
      roughnessMap: T.roughnessMap, roughness: 1, metalness: st === 'office' ? 0.45 : 0.15, clearcoat: 0.6, clearcoatRoughness: 0.08,
    });
    return m;
  });
}
const TILE_W = 8 * 1.6, TILE_H = 16 * 3.4;
function facadeBox(w, h, d, seed = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv;
  const ou = (seed * 0.37) % 1, ov = (seed * 0.61) % 1;
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k;
    if (f === 2 || f === 3) { uv.setXY(i, 0.004, 0.004); continue; }
    const span = f < 2 ? d : w;
    uv.setXY(i, ou + uv.getX(i) * span / TILE_W, ov + uv.getY(i) * h / TILE_H);
  }
  return g;
}
function addBox(B, geo, m, x, y, z, shadow = true) {
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.castShadow = shadow; me.receiveShadow = true;
  B.scene.add(me); return me;
}
const roofM = () => surface('pavers', { color: '#6e7076', snow: 1, sparkle: 1 });
const stoneM = () => surface('ashlar', { color: '#cfc6b4', scale: 3 });

function glassTower(B, F, x, z, w, d, h, v, solid = true) {
  addBox(B, facadeBox(w, h, d, x + z), F[v % F.length], x, h / 2, z, solid);
  addBox(B, new THREE.BoxGeometry(w + 0.4, 1.2, d + 0.4), roofM(), x, h + 0.6, z, false);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, true);
  if (solid || h > 60) { const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.4), glow('#ff1a1a', 8)); b.position.set(x + w * 0.35, h + 1.6, z + d * 0.35); B.scene.add(b); }
  if (h > 80 && (Math.round(x + z) % 3 === 0)) addBox(B, new THREE.CylinderGeometry(0.15, 0.3, 14, 6), M.steel(), x, h + 8, z, false);
}

// art-deco tower that steps back as it rises, crowned with a lit spire (Empire-State-like)
function setback(B, F, x, z, w, d, h, v, solid = true, lit = false) {
  const tiers = [[1, 0.22], [0.82, 0.55], [0.64, 0.78], [0.46, 0.9]];
  let y = 0;
  const m = F[(v % 3) + 2];
  for (const [s, top] of tiers) {
    const th = h * top - y;
    addBox(B, facadeBox(w * s, th, d * s, v + s * 10), m, x, y + th / 2, z, solid);
    addBox(B, new THREE.BoxGeometry(w * s + 0.6, 0.8, d * s + 0.6), stoneM(), x, y + th, z, false);
    y = h * top;
  }
  // lantern + mast, lit red and green for Christmas
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.14, w * 0.18, h * 0.05, 8), glow(lit ? '#ff3040' : '#ffe0a0', lit ? 3 : 1.6));
  lantern.position.set(x, y + h * 0.025, z); B.scene.add(lantern);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.2, w * 0.06, h * 0.12, 8), lit ? glow('#30ff60', 2.2) : M.steel());
  mast.position.set(x, y + h * 0.05 + h * 0.06, z); B.scene.add(mast);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h * 0.22, z + d / 2, true);
}

// a stainless-steel crown of stacked sunburst arches over a brick shaft (Chrysler-like)
let crownMat = null;
function chrysler(B, F, x, z, s, h, solid = true) {
  const shaftH = h * 0.7;
  addBox(B, facadeBox(s, shaftH * 0.35, s * 1.3, 3), F[3], x, shaftH * 0.175, z, solid);
  addBox(B, facadeBox(s * 0.8, shaftH, s * 0.8, 5), F[3], x, shaftH / 2, z, solid);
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
  if (solid) B.block(x - s / 2, 0, z - s * 0.65, x + s / 2, shaftH, z + s * 0.65, true);
}

// pencil-thin supertall with a square concrete grid (432 Park-like)
let pencilMat = null;
function pencil(B, x, z, s, h, solid = true) {
  if (!pencilMat) {
    const mk = (fn) => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; fn(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t; };
    const lit = [];
    for (let k = 0; k < 4; k++) lit.push(Math.random() < 0.3);
    const map = mk((g) => { g.fillStyle = '#e6e2da'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#121a24'; for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) g.fillRect(i * 64 + 10, j * 64 + 10, 44, 44); });
    const em = mk((g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) if (lit[i * 2 + j]) { g.fillStyle = '#ffd6a0'; g.fillRect(i * 64 + 10, j * 64 + 10, 44, 44); } });
    pencilMat = new THREE.MeshStandardMaterial({ map, color: '#8f8d8a', emissive: '#ffffff', emissiveMap: em, emissiveIntensity: 0.32, roughness: 0.5, metalness: 0.1 });
  }
  const g = new THREE.BoxGeometry(s, h, s);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) { const f = Math.floor(i / 4); if (f === 2 || f === 3) uv.setXY(i, 0.02, 0.02); else uv.setXY(i, uv.getX(i) * s / 6, uv.getY(i) * h / 6); }
  addBox(B, g, pencilMat, x, h / 2, z, solid);
  if (solid) B.block(x - s / 2, 0, z - s / 2, x + s / 2, h, z + s / 2, true);
}

// brick walk-up with a wooden water tank on the roof
let walkupWin = null;
function walkup(B, F, x, z, w, d, h, solid = true) {
  const brick = surface('brick', { color: ['#9a5a44', '#7a4a3a', '#a86a50', '#6a4a40'][Math.abs(Math.round(x * 7 + z)) % 4], scale: 2.4 });
  addBox(B, new THREE.BoxGeometry(w, h, d), brick, x, h / 2, z, solid);
  // windows: lit and dark panes on the street faces
  if (!walkupWin) walkupWin = [0, 1, 2, 3].map(() => { const T = facadeTextures(3, 6, 0.32, 'resi'); return new THREE.MeshStandardMaterial({ map: T.map, emissive: '#ffffff', emissiveMap: T.emissiveMap, emissiveIntensity: 0.7, roughness: 0.4, metalness: 0.2 }); });
  const wm = walkupWin[Math.abs(Math.round(x * 3 + z * 5)) % 4];
  for (const s of [-1, 1]) {
    const pg = new THREE.PlaneGeometry(w * 0.84, h - 2);
    const uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * (h - 2) / (6 * 3.4));
    const p = new THREE.Mesh(pg, wm);
    p.position.set(x, h / 2 + 0.5, z + s * (d / 2 + 0.03)); if (s < 0) p.rotation.y = Math.PI; B.scene.add(p);
  }
  addBox(B, new THREE.BoxGeometry(w + 0.5, 0.6, d + 0.5), stoneM(), x, h + 0.1, z, false);
  // the water tank
  const wood = surface('planks', { color: '#6a5040', scale: 1 });
  const tx = x + w * 0.2, tz = z - d * 0.15;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.2, 16), wood); tank.position.set(tx, h + 4.6, tz); B.scene.add(tank);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.75, 1.3, 16), surface('snow', { sparkle: 1 })); cap.position.set(tx, h + 6.85, tz); B.scene.add(cap);
  for (const [lx, lz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) addBox(B, new THREE.BoxGeometry(0.16, 3, 0.16), M.iron(), tx + lx * 1.1, h + 1.5, tz + lz * 1.1, false);
  if (solid) B.block(x - w / 2, 0, z - d / 2, x + w / 2, h, z + d / 2, true);
}

// tapering glass obelisk: a square that turns 45 degrees as it rises (One-WTC-like)
function oneTower(B, x, z, s, h) {
  const hb = h * 0.18, ht = h * 0.82, r0 = s / Math.SQRT2, r1 = s * 0.36;
  const pos = [];
  const b = [0, 1, 2, 3].map((k) => [x + Math.cos(Math.PI / 4 + k * Math.PI / 2) * r0, hb, z + Math.sin(Math.PI / 4 + k * Math.PI / 2) * r0]);
  const t = [0, 1, 2, 3].map((k) => [x + Math.cos(k * Math.PI / 2) * r1, hb + ht, z + Math.sin(k * Math.PI / 2) * r1]);
  for (let k = 0; k < 4; k++) {
    const k1 = (k + 1) % 4;
    pos.push(...b[k], ...t[k1], ...b[k1]);
    pos.push(...b[k], ...t[k], ...t[k1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const glass = new THREE.MeshPhysicalMaterial({ color: '#30425a', metalness: 0.9, roughness: 0.08, emissive: '#1a2840', emissiveIntensity: 0.6, side: THREE.DoubleSide });
  B.scene.add(new THREE.Mesh(g, glass));
  addBox(B, new THREE.BoxGeometry(s, hb, s), glass, x, hb / 2, z, false);
  const sp = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 1.2, h * 0.3, 8), glow('#e8f0ff', 2)); sp.position.set(x, h + h * 0.15, z); B.scene.add(sp);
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
  const bodyG = new THREE.BoxGeometry(1.8, 1.3, 4.3);
  const bodies = ['#c62828', '#1565c0', '#e0e0e0', '#2a2a2a', '#f2b705', '#2e7d32'].map((c) => new THREE.MeshPhysicalMaterial({ color: c, metalness: 0.6, roughness: 0.35, clearcoat: 1 }));
  const head = glow('#fff6e0', 8), tail = glow('#ff2010', 6);
  const cars = [];
  for (let i = 0; i < 18; i++) {
    const c = new THREE.Group();
    const b = new THREE.Mesh(bodyG, bodies[i % bodies.length]); b.position.y = 0.85; c.add(b);
    for (const s of [-0.6, 0.6]) {
      const h = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.05), head); h.position.set(s, 0.75, 2.17); c.add(h);
      const t = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.05), tail); t.position.set(s, 0.85, -2.17); c.add(t);
    }
    const dir = i % 2 ? 1 : -1;
    c.userData = { s: (i / 18) * 240 - 70, dir, lane: dir * (1.6 + (i % 4 < 2 ? 0 : 2.8)), v: 14 + (i % 5) * 2.5 };
    grp.add(c); cars.push(c);
  }
  B.scene.add(grp);
  grp.userData.update = (t, dt) => {
    for (const c of cars) {
      const u = c.userData;
      u.s += u.dir * u.v * dt;
      if (u.s > 170) u.s -= 240; if (u.s < -70) u.s += 240;
      c.position.set(V0.x + VD.x * u.s + VN.x * u.lane, 10.2, V0.y + VD.y * u.s + VN.y * u.lane);
      c.rotation.y = Math.atan2(VD.x * u.dir, VD.y * u.dir);
    }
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
