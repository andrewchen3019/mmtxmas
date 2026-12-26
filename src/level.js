// Stealth level engine: Mini Fergs sneaks around at night on his way to the Christmas
// tree, where the one who lives there is waiting, while bear security guards patrol with Grinch guns. Shared by all four present-giving scenes.
import * as THREE from 'three';
import { makeFergs, animateFergs, makeBearGuard, makeChristmasTree, makePresent, mat } from './models.js';
import { Weather } from './weather.js';
import { mergeStatic } from './merge.js';
import { input } from './input.js';
import { touch, phone } from './touch.js';
import { ui, COMMON_CONTROLS } from './ui.js';
import { audio } from './audio.js';
import { makeSky, skyEnvironment } from './sky.js';
import { Pipeline } from './render.js';
import { ColliderGrid, obbCollider, touches, pushOut, rayCollider, closest, topUnder } from './collide.js';
import { Tracks, FOOT } from './tracks.js';
import { Burn } from './burn.js';
import { RESIDENTS } from './residents.js';
import { Shade } from './shade.js';
import { roomLight } from './intro.js';
import { makePlush, animateResident, thinPlush, plushReady } from './plush.js';
import { BearTalk } from './bearTalk.js';
import { JOLLY, HEALTH, Coins, potionLook, Bolts, makeJollyBlaster, strike } from './jolly.js';

const UP = new THREE.Vector3(0, 1, 0);
const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), tmp3 = new THREE.Vector3();

// Set to false to test the scenes without bear security guards.
const BEARS_ENABLED = true;

const P = {
  radius: 0.3, height: 0.9, walk: 4.6, sneak: 2.1, jump: 7.4, gravity: 20, stepUp: 0.45,
};
const BEAR = {
  radius: 0.35, eye: 1.45, height: 1.75, girth: 0.5,
  patrol: 2.3, search: 3.6, chase: 5.2, strafe: 1.5, // m/s; chase is faster than Fergs can walk
  // the ranges are about half of Gogo Tower's, because these scenes hold far more squads in far less space
  sight: [13, 22], alertSight: [26, 40], // metres they see, all round: [indoors, outdoors], and once alerted
  standOff: 8, // closer than this they side-step instead of closing in
  burst: 3, reload: 1.35, // shots in a burst, and seconds between bursts
  hearing: 20, radio: 30, // how far a Jolly Blaster is heard, and how near a squad must be to answer a call
};

// a bear's health bar, floating over its head
function makeHealthBar() {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 20;
  const g = c.getContext('2d'), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }));
  s.scale.set(0.9, 0.14, 1);
  s.position.y = 1.98;
  s.renderOrder = 998;
  s.userData.set = (k) => {
    g.fillStyle = '#101010'; g.fillRect(0, 0, 128, 20);
    g.fillStyle = k > 0.5 ? '#6adf4a' : k > 0.25 ? '#ffc030' : '#ff4a3a'; g.fillRect(3, 3, 122 * k, 14);
    t.needsUpdate = true;
  };
  return s;
}

const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const _dir = new THREE.Vector3(), _mx = new THREE.Vector3(), _my = new THREE.Vector3();
const FAN = [0.05, 0.1, 0.16, 0.23, 0.31, 0.4, 0.5, 0.62, 0.76, 0.92, 1.1, 1.3, 1.5]; // radians either side of the view the camera checks for walls

const SHADOW = phone ? 2048 : 4096; // the moon's shadow map
const CONTROLS = [['W A S D', 'Move'], ['Mouse', 'Look (click to lock, Esc to free)'], ['Click / F', 'Fire the Jolly Blaster'], ['Shift', 'Sneak, hide in bushes'], ['Space', 'Jump'],
  ['E', 'Place the present, open doors, use elevators'], ['Q', 'Back to the sleigh'], ['I', 'Show / hide the location info'], ...COMMON_CONTROLS];
const EXPLORING = CONTROLS.map(([key, what]) => [key, key === 'E' ? 'Open doors, use elevators' : key === 'Shift' ? 'Sneak' : what]);

// how far the snow packed underfoot in a bank holds somebody up. Banks lie at street level: on the floors below it there is none
const packed = (depth, y) => (depth > 0 && Math.abs(y) < 0.4 ? Math.max(0, depth * 0.28 - y) : 0);

export class Level {
  constructor(renderer, game, def) {
    this.renderer = renderer;
    this.game = game;
    this.def = def;
    this.exploring = game.finished; // after the ending: no bears, and the presents are under the tree
    this.ear = new THREE.Vector3(); // where the listener is
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.05, 900);
    this.entryJolly = game.jolly; this.entryPotions = game.potions; // what a restart goes back to
    this.load();
    const pp = this.cfg.post || {};
    this.pipeline = new Pipeline(renderer, this.scene, this.camera, { exposure: this.cfg.exposure ?? 1.0, ...pp });
  }

  load() {
    const B = this.def.build();
    this.B = B;
    this.scene = B.scene;
    this.colliders = B.colliders;
    this.ground = B.terrainFn || (() => 0);
    this.cfg = Object.assign({ vision: 11, killY: -20, sky: '#070d24', fog: ['#0b1430', 25, 90], weather: 'snow', moon: 1.0, ambient: 0.55 }, B.config || {});
    if (this.cfg.far) { this.camera.far = this.cfg.far; this.camera.updateProjectionMatrix(); }
    const s = this.scene;
    // physically based night sky, used for both the backdrop and reflections
    const md = new THREE.Vector3(...(this.cfg.moonDir || [-0.5, 0.42, -0.75])).normalize();
    this.moonDir = md;
    const sk = this.cfg.skyOpts || {};
    this.sky = makeSky({ horizon: this.cfg.fog[0], zenith: this.cfg.sky, moonDir: md, ...sk });
    s.add(this.sky);
    s.environment = skyEnvironment(this.renderer, this.sky, this.cfg.envGround || '#0b0d14');
    s.environmentIntensity = this.cfg.env ?? 1.0;
    // exponential fog that thickens with distance like real night haze
    s.fog = new THREE.FogExp2(this.cfg.fog[0], this.cfg.fogDensity ?? 1.25 / this.cfg.fog[2]);

    // night lighting: moonlight with soft shadows following the player
    const hemi = this.cfg.hemi || ['#4a66b0', '#151020'];
    this.hemi = new THREE.HemisphereLight(hemi[0], hemi[1], this.cfg.ambient);
    s.add(this.hemi);
    this.moon = new THREE.DirectionalLight(this.cfg.moonColor || '#a9c0ff', this.cfg.moon);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(SHADOW, SHADOW);
    const sc = this.moon.shadow.camera;
    sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 1; sc.far = 200;
    this.moon.shadow.bias = -0.0004;
    this.moon.shadow.normalBias = 0.03;
    this.moon.shadow.radius = 3;
    s.add(this.moon, this.moon.target);

    this.addApron(B);
    // polished things deep inside a building mirror a lit room instead of the sky
    s.traverse((o) => { const m = o.material; if (m?.userData?.indoors && !m.envMap) { m.envMap = roomLight(this.renderer); m.envMapIntensity = 0.32; } });
    this.initLightPool();
    mergeStatic(s, [...B.animated, ...(B.prebuilt || []), this.sky]); // prebuilt: already batched in chunks

    this.weather = new Weather(s, 36);
    this.weather.set(this.cfg.weather, 1);

    this.placeResident(B.resident);

    // collision broadphase: static shapes in a grid, moving ones (lifts, doors) checked every time
    this.dynamic = this.colliders.filter((c) => c.dyn);
    this.grid = new ColliderGrid(this.colliders.filter((c) => !c.dyn));
    this.water = B.water || null; // a pool to swim in
    this.table = B.billiards || null; // pool, in the Sky Lobby too
    this.golf = B.golf || null; // the simulator in the Sky Lobby
    this.hoops = B.hoops || null; // Duke Bear on his court in Cameron Indoor
    this.movers = B.movers || [];
    this.interactables = B.interactables || [];
    this.zones = B.zones || [];
    // what feet leave in the snow
    this.tracks = new Tracks(this.renderer, s);

    // player
    this.fergs = makeFergs(P.height);
    s.add(this.fergs);
    this.carry = makePresent(0.32, 0);
    this.carry.position.set(0, 0.32, 0.3);
    this.fergs.add(this.carry);
    this.burn = new Burn(s, this.fergs, P.height);
    this.lightSpecs.push({ src: this.burn.light, pos: this.burn.light.position });

    // the Jolly Blaster, the coins and everything that flies
    this.fergs.rotation.order = 'YXZ';
    this.gun = makeJollyBlaster();
    this.gun.position.set(-0.27, 0.36, 0.16);
    this.fergs.add(this.gun);
    this.bolts = new Bolts(s);

    // nav grid for chasing bears
    this.buildNav();

    // bears
    const survey = this.survey();
    this.bears = (BEARS_ENABLED && !this.exploring && survey ? [...B.patrols, ...this.extraPatrols(survey)] : []).flatMap((path, squad) => Array.from({ length: path.size }, (_, rank) => ({ path, squad, rank }))).map(({ path, squad, rank }, i) => {
      const mesh = makeBearGuard();
      mesh.rotation.order = 'YXZ';
      s.add(mesh);
      const bar = makeHealthBar();
      mesh.add(bar);
      return { mesh, bar, path, i, squad, rank, floor: path.y ?? null, phase: Math.random() * 10 };
    });

    // squads: what they know, and the places they roam between
    this.roam = survey ? survey.near.filter((p) => p.distanceTo(survey.start) > 34).slice(0, 4000) : [];
    const homes = this.bears.filter((b) => b.rank === 0).map((b) => b.path[0].p);
    // a squad's beat stays on its own side of the doors
    const open = new Uint8Array(this.nav.nx * this.nav.nz), sideOf = (p) => open[this.navCell(p.x, p.z)];
    if (survey && this.B._gates?.some((c) => c.gate.route)) { const f = []; this.findPath(survey.start, null, Infinity, f); for (const k of f) open[k] = 1; }
    this.squads = [...new Set(this.bears.map((b) => b.squad))].map((k) => {
      const bears = this.bears.filter((b) => b.squad === k), { path, floor } = bears[0];
      let home = path[0].p, beat = path.map((w) => w.p);
      if (floor === null && this.roam.length) { // never beside the place where Fergs lands
        beat = beat.filter((p) => Math.hypot(p.x - survey.start.x, p.z - survey.start.z) > 34);
        if (!beat.includes(home)) {
          const free = this.roam.filter((p) => homes.every((q) => q === path[0].p || Math.hypot(p.x - q.x, p.z - q.z) > 16));
          home = (free.length ? free : this.roam).reduce((a, b) => (b.distanceToSquared(path[0].p) < a.distanceToSquared(path[0].p) ? b : a));
          homes.push(home);
        }
      }
      const g = { bears, floor, home, roam: [home, ...beat, ...(floor === null ? this.roam.filter((p) => Math.hypot(p.x - home.x, p.z - home.z) < 20 && sideOf(p) === sideOf(home)).slice(0, 40) : [])] };
      for (const b of bears) b.g = g;
      return g;
    });
    this.talk = new BearTalk(this);

    const spots = survey ? this.coinSpots(survey) : [];
    this.coins = new Coins(s, spots.length + this.bears.length * JOLLY.bearCoins);
    this.coins.set(spots);
    const flasks = survey ? this.potionSpots(survey, spots) : [];
    this.potions = new Coins(s, flasks.length + this.squads.length, { radius: 0.26, halo: 1.5, look: potionLook() });
    this.potions.set(flasks);
    this.reset();
  }

  // A wide skirt of ground around a terrain-based scene, so long establishing shots
  // never see the edge of the world. It has a hole where the real terrain is.
  addApron(B) {
    const T = B.terrainInfo;
    if (!T) return;
    const hx = T.sizeX / 2, hz = T.sizeZ / 2;
    let minH = Infinity;
    const col = new THREE.Color(0, 0, 0);
    let n = 0;
    for (let k = 0; k <= 40; k++) {
      const t = -1 + (k / 40) * 2;
      for (const [x, z] of [[T.cx + t * hx, T.cz - hz], [T.cx + t * hx, T.cz + hz], [T.cx - hx, T.cz + t * hz], [T.cx + hx, T.cz + t * hz]]) {
        const h = B.terrainFn(x, z);
        minH = Math.min(minH, h);
        col.add(T.colorFn(x, z, h, 0));
        n++;
      }
    }
    col.multiplyScalar(1 / n);
    const R = 1500;
    const shape = new THREE.Shape([new THREE.Vector2(-R, -R), new THREE.Vector2(R, -R), new THREE.Vector2(R, R), new THREE.Vector2(-R, R)]);
    shape.holes.push(new THREE.Path([new THREE.Vector2(-hx + 0.5, -hz + 0.5), new THREE.Vector2(-hx + 0.5, hz - 0.5), new THREE.Vector2(hx - 0.5, hz - 0.5), new THREE.Vector2(hx - 0.5, -hz + 0.5)]));
    const geo = new THREE.ShapeGeometry(shape);
    geo.rotateX(Math.PI / 2);
    const cols = new Float32Array(geo.attributes.position.count * 3);
    for (let i = 0; i < cols.length; i += 3) { cols[i] = col.r; cols[i + 1] = col.g; cols[i + 2] = col.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const m = new THREE.Mesh(geo, T.material || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.position.set(T.cx, minH - 0.05, T.cz);
    m.receiveShadow = true;
    this.scene.add(m);
  }

  reset() {
    const B = this.B;
    const sp = this.def.spawn;
    this.pos = new THREE.Vector3(sp[0], 0, sp[1]);
    this.pos.y = this.supportAt(this.pos.x, this.pos.z, this.ground(this.pos.x, this.pos.z) + 0.3);
    this.vel = new THREE.Vector3();
    this.velY = 0;
    this.wading = 0; this.sunk = 0; // in a snowbank: loose snow in front of Fergs, and what is packed under his feet
    this.slope = 0; this.stepOff = 0; // of the stairs under Fergs, see updatePlayer
    this.onGround = true;
    this.respawn = this.pos.clone();
    this.yaw = sp[2] ?? Math.PI;
    this.camYaw = this.yaw + Math.PI;
    this.camPitch = 0.22;
    this.camDist = 4.2;
    this.camCur = null;
    this.time = 0;
    this.golf?.reset(); this.table?.reset(); this.hoops?.reset();
    this.state = 'play';
    this.burn.stop();
    this.fergs.rotation.x = 0;
    this.bolts.clear();
    this.coins.reset();
    this.potions.reset();
    this.game.health = HEALTH.max;
    this.aim = null;
    this.reload = this.firedT = this.grinchT = 0;
    for (const c of B.checkpoints) c.reached = false;
    this.pendingHurt = null;
    this.fallFrom = undefined;
    this.hurtTimer = 0;
    this.placed = false;
    this.alertLevel = 0;

    if (this.tree) this.scene.remove(this.tree);
    const t = this.B.treeSpot;
    this.tree = makeChristmasTree(t.h, true);
    const ty = t.y ?? this.supportAt(t.x, t.z, this.ground(t.x, t.z) + 0.3);
    this.tree.position.set(t.x, ty, t.z);
    this.tree.rotation.y = t.rot || 0;
    this.scene.add(this.tree);
    this.treePos = new THREE.Vector3(t.x, ty, t.z);
    this.dynamic = this.dynamic.filter((c) => !c.tree);
    this.dynamic.push({ min: new THREE.Vector3(t.x - 0.4, ty, t.z - 0.4), max: new THREE.Vector3(t.x + 0.4, ty + 2.4, t.z + 0.4), cyl: { x: t.x, z: t.z, r: 0.4 }, occlude: false, tree: true });
    this.thanks = null;
    this.tracks?.clear();
    this.standOn = null; this.drift = new THREE.Vector3();
    for (const m of this.movers) m.reset?.(this);
    this.carry.visible = !this.exploring;
    if (this.underTree) { this.scene.remove(this.underTree); this.underTree = null; }
    if (this.exploring) this.layPresents();

    for (const g of this.squads) Object.assign(g, { alert: 0, goal: null, lastSeen: null, wait: 0, chatter: 10 + Math.random() * 20 });
    this.talk.reset();
    this.maul = 0; this.anyChasing = false;
    for (const b of this.bears) {
      const p0 = b.g.home;
      b.pos = new THREE.Vector3(p0.x, 0, p0.z);
      b.pos.y = this.bearY(b, p0.x, p0.z, b.floor);
      b.hp = JOLLY.bearHits;
      b.downT = 0; b.aimK = 0; b.flash = 0; b.returnTo = null; b.crumbs = [];
      b.mesh.visible = true;
      b.mesh.rotation.set(0, 0, 0); b.mesh.scale.setScalar(1);
      b.bar.visible = false;
      b.wp = 1 % b.path.length;
      b.state = 'patrol';
      Object.assign(b, { seen: false, notice: Math.random() * 0.3, aware: 0, stun: 0, burst: 0, fire: 0.7 + Math.random() * 0.8, voiceT: 0, hurtT: 0, talkT: 0, pstuck: 0 });
      b.strafe = Math.random() < 0.5 ? -1 : 1;
      b.pitch = 0.86 + (b.i * 7 % 10) * 0.032;
      b.wait = 0;
      b.yaw = 0;
      b.path2 = null;
      b.repath = 0;
      b.lastPos = b.pos.clone();
      if (b.path.length > 1) {
        const d = b.path[1].p.clone().sub(b.path[0].p);
        b.yaw = Math.atan2(d.x, d.z);
      }
      b.head = b.yaw;
      b.trail = [];
      b.leads = b.rank === 0;
      if (!b.leads) { // fall in behind the leader, if there is room
        const p = this.slotOf(b, b), way = b.floor === null && this.findPath(p, b.pos, 200);
        if (way && way.length < 8) b.pos.set(p.x, this.navHeight(p.x, p.z), p.z);
        b.lastPos.copy(b.pos);
      } else if (b.floor !== null && b.path.length > 1) {
        // in a corridor they start in single file along the route
        const q = b.path[1].p, d = Math.hypot(q.x - p0.x, q.z - p0.z);
        b.trail.push(b.pos.clone());
        b.pos.x += (q.x - p0.x) / d * 1.3; b.pos.z += (q.z - p0.z) / d * 1.3;
        b.lastPos.copy(b.pos);
      }
      b.behind = 0;
    }
  }

  // ------------------------------------------------------------ lights
  // Levels place lots of point lights (lamps, lava glow, fireplaces). Rendering them all is
  // slow, so a fixed pool of real lights follows the ones nearest to Fergs.
  initLightPool(n = 8) {
    this.scene.updateMatrixWorld(true);
    this.lightSpecs = [];
    const found = [];
    this.scene.traverse((o) => { if (o.isPointLight) found.push(o); });
    for (const l of found) {
      this.lightSpecs.push({ src: l, pos: l.getWorldPosition(new THREE.Vector3()) });
      l.parent.remove(l);
    }
    this.lightPool = [];
    for (let i = 0; i < n; i++) {
      const l = new THREE.PointLight('#ffffff', 0, 1, 1.5);
      this.scene.add(l);
      this.lightPool.push(l);
    }
    this.poolT = 0;
  }
  updateLightPool(dt) {
    this.poolT -= dt;
    if (this.poolT <= 0) {
      this.poolT = 0.25;
      const p = this.pos;
      // a level can add to a light's cost when walls or floors stand between it and Fergs (Infinity: not lit at all)
      for (const s of this.lightSpecs) s.cost = s.pos.distanceToSquared(p) - s.src.distance * s.src.distance * 0.3 + (this.def.lightCost?.(s.pos, p) || 0);
      this.lightSpecs.sort((a, b) => (a.cost === b.cost ? 0 : a.cost - b.cost));
    }
    // Each light of the pool stays with its lamp. One that is no longer among the nearest fades out before it is
    // handed to another, so nothing in the distance is seen switching on or off (unless Fergs has just been put down
    // somewhere else, or a wall now stands between them).
    const n = this.lightPool.length, want = this.lightSpecs.slice(0, n).filter((s) => s.cost !== Infinity);
    const jump = !this.poolAt || this.poolAt.distanceToSquared(this.pos) > 25; (this.poolAt ||= new THREE.Vector3()).copy(this.pos);
    const slots = (this.poolSlots ||= this.lightPool.map(() => ({ s: null, k: 0 })));
    for (const o of slots) {
      const stays = o.s && want.includes(o.s);
      o.k = stays ? Math.min(1, o.k + dt * 3) : jump || o.s?.cost === Infinity ? 0 : Math.max(0, o.k - dt * 4);
      if (!o.k && !stays) o.s = null;
    }
    const waiting = want.filter((s) => !slots.some((o) => o.s === s));
    for (const o of slots) if (!o.s && waiting.length) { o.s = waiting.shift(); o.k = jump ? 1 : 0; }
    this.lightPool.forEach((l, i) => {
      const { s, k } = slots[i];
      if (!s) { l.intensity = 0; return; }
      l.position.copy(s.pos);
      l.color.copy(s.src.color);
      l.intensity = s.src.intensity * k * k * (3 - 2 * k);
      l.distance = s.src.distance;
      l.decay = s.src.decay;
    });
  }

  // the soft shadows under everybody near the camera (shade.js)
  updateShade(dt) {
    const S = (this.shade ||= new Shade(this)), u = this.pipeline.repair.uniforms, f = this.fergs;
    if (f.visible) S.add(f, f.position, 0.23, P.height, Math.min(f.position.y + 0.02, this.supportAt(f.position.x, f.position.z, f.position.y, 0.05)));
    for (const b of this.bears) {
      const m = b.mesh; if (!m.visible || m.position.distanceToSquared(this.camera.position) > 45 * 45) continue;
      const down = b.hp <= 0;
      S.add(b, m.position, down ? 0.5 : 0.36, down ? 0.6 : BEAR.height, Math.min(m.position.y + 0.02, this.supportAt(m.position.x, m.position.z, m.position.y, 0.05)));
    }
    const r = this.resident;
    if (r?.mesh.visible) S.add(r, r.mesh.position, Math.min(0.75, r.height * 0.3), r.height, r.pos.y);
    S.update(dt, u);
  }

  // ------------------------------------------------------------ world queries
  // static colliders near a rectangle, plus every moving one
  near(minX, minZ, maxX, maxZ) {
    const res = this.grid.query(minX, minZ, maxX, maxZ, this._nearBuf || (this._nearBuf = []));
    for (const c of this.dynamic) res.push(c);
    return res;
  }

  // height Fergs (or a bear) would stand on at (x,z) given current feet height y
  supportAt(x, z, y, r = P.radius * 0.6) {
    let h = this.ground(x, z);
    this.supportC = null;
    for (const c of this.near(x - r, z - r, x + r, z + r)) {
      if (c.max.y <= h || c.off) continue;
      const t = topUnder(c, x, z, r, y + P.stepUp);
      if (t <= h) continue;
      h = t;
      this.supportC = c;
    }
    return h;
  }

  // How steeply the stairs under Fergs climb (+) or fall (-) along the unit direction (dx, dz), 0 away from
  // stairs. Measured a pace ahead and a pace behind, so it changes gently from one step to the next.
  stairSlope(dx, dz) {
    let steps = false;
    const probe = (s) => {
      let h = this.pos.y;
      for (const d of [0.3, 0.6]) {
        const q = this.supportAt(this.pos.x + dx * d * s, this.pos.z + dz * d * s, h, 0.1), c = this.supportC;
        if (c && (c.rock || c.dyn) || Math.abs(q - h) > P.stepUp) return 0; // a boulder, a lift or a ledge
        if (c) steps = true;
        h = q;
      }
      return (h - this.pos.y) * s;
    };
    const slope = (probe(1) + probe(-1)) / 1.2;
    return steps && Math.abs(slope) > 0.12 ? slope : 0;
  }

  // push a circle out of blocking shapes (those taller than a step); a few passes for corners.
  // Returns false if there wasn't room (wedged between two shapes).
  collide(pos, r, height, bear = false) {
    const list = this.near(pos.x - r - 0.5, pos.z - r - 0.5, pos.x + r + 0.5, pos.z + r + 0.5);
    let moved = false;
    for (let pass = 0; pass < 4; pass++) {
      moved = false;
      for (const c of list) {
        if (c.off && !(bear && c.gate) || c.max.y <= pos.y + P.stepUp || c.min.y >= pos.y + height) continue;
        if (pushOut(c, pos, r, pos.y + P.stepUp)) moved = true;
      }
      if (!moved) return true;
    }
    return !list.some((c) => c.rock && touches(c, pos.x, pos.z, r));
  }

  // the doorway a straight step from a to b would go through, if any
  gateBetween(a, b) {
    return this.B._gates?.find(({ gate: g }) => {
      if (a.y < g.y0 || a.y > g.y1) return false;
      const side = (p, x0, z0, x1, z1) => (x1 - x0) * (p.z - z0) - (z1 - z0) * (p.x - x0), A = { x: g.x0, z: g.z0 }, C = { x: g.x1, z: g.z1 };
      return side(a, g.x0, g.z0, g.x1, g.z1) * side(b, g.x0, g.z0, g.x1, g.z1) < 0 && side(A, a.x, a.z, b.x, b.z) * side(C, a.x, a.z, b.x, b.z) < 0;
    });
  }

  // is there a wall, a pane or a shut door between two bodies standing at a and b?
  walled(a, b) {
    const o = a.clone().setY(a.y + 0.9), d = b.clone().setY(b.y + 0.5).sub(o), len = d.length();
    return len > 0.01 && this.reachOf(o, d.divideScalar(len), len) < len && this.reachC?.max.y > a.y + 1.6;
  }

  // true if nothing blocks the segment a->b
  lineOfSight(a, b) {
    const d = tmp.subVectors(b, a);
    const len = d.length();
    const dir = d.clone().divideScalar(len);
    for (const c of this.near(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) {
      if (!c.occlude || c.off) continue;
      const t = rayCollider(a, dir, len, c);
      if (t !== null && t < len - 0.05) return false;
    }
    if (this.B.terrainFn) {
      for (let t = 0.1; t < 0.95; t += 0.08) {
        const x = a.x + dir.x * len * t, z = a.z + dir.z * len * t, y = a.y + dir.y * len * t;
        if (this.ground(x, z) > y) return false;
      }
    }
    return true;
  }

  hidden() {
    return this.sneaking && this.inBush();
  }
  inBush() {
    for (const h of this.B.hiding) {
      if (Math.hypot(this.pos.x - h.x, this.pos.z - h.z) < h.r && Math.abs(this.pos.y - h.y) < 1.2) return true;
    }
    return false;
  }

  hazard() {
    return this.def.hazard ? this.def.hazard(this.pos.x, this.pos.z, this.pos.y, this) : null;
  }

  // ------------------------------------------------------------ navigation grid
  buildNav() {
    const b = this.def.bounds; // [minX, minZ, maxX, maxZ]
    const cs = 0.5;
    const nx = Math.ceil((b[2] - b[0]) / cs), nz = Math.ceil((b[3] - b[1]) / cs);
    const H = new Float32Array(nx * nz);
    const ok = new Uint8Array(nx * nz).fill(1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = b[0] + (i + 0.5) * cs, z = b[1] + (j + 0.5) * cs;
      const g = this.ground(x, z);
      H[j * nx + i] = g;
      if (this.def.hazard && this.def.hazard(x, z, g, this, true)) ok[j * nx + i] = 0;
    }
    const r = BEAR.radius;
    for (const c of this.colliders) {
      if (c.ajar) continue;
      const i0 = Math.max(0, Math.floor((c.min.x - r - b[0]) / cs)), i1 = Math.min(nx - 1, Math.floor((c.max.x + r - b[0]) / cs));
      const j0 = Math.max(0, Math.floor((c.min.z - r - b[1]) / cs)), j1 = Math.min(nz - 1, Math.floor((c.max.z + r - b[1]) / cs));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        // the real footprint, not the bounding box: a rotated rail or a boulder only blocks what it covers
        if ((c.obb || c.cyl || c.rock) && !touches(c, b[0] + (i + 0.5) * cs, b[1] + (j + 0.5) * cs, r)) continue;
        const k = j * nx + i;
        const g = H[k];
        if (c.step) H[k] = Math.max(g, c.max.y); // part of a flight of stairs: findPath checks the rise between cells
        else if (c.max.y > g + P.stepUp && c.min.y < g + 1.8) ok[k] = c.gate?.route && ok[k] ? 2 : 0; // 2: a doorway, for Fergs only
        else if (c.max.y <= g + P.stepUp && c.max.y > g) H[k] = c.max.y; // low steps
      }
    }
    this.nav = { b, cs, nx, nz, H, ok };
  }
  navCell(x, z) {
    const n = this.nav;
    const i = Math.floor((x - n.b[0]) / n.cs), j = Math.floor((z - n.b[1]) / n.cs);
    if (i < 0 || j < 0 || i >= n.nx || j >= n.nz) return -1;
    return j * n.nx + i;
  }
  navHeight(x, z) {
    const k = this.navCell(x, z);
    return k < 0 ? this.ground(x, z) : this.nav.H[k];
  }
  // height a bear stands at: the nav grid outdoors, the real floor under it for upstairs guards
  bearY(b, x, z, y = b.pos.y) { return b.floor === null ? this.navHeight(x, z) : this.supportAt(x, z, y, 0.2); }
  // BFS path from a to b over walkable cells; returns array of Vector3 or null
  // (with `flood`, there is no goal: it is filled with every cell that can be reached)
  // `doors`: as Fergs could go, who can open them
  findPath(a, b, maxNodes = 30000, flood = null, doors = false) {
    const n = this.nav, ok = (k) => n.ok[k] === 1 || doors && n.ok[k] === 2;
    let s = this.navCell(a.x, a.z), g = flood ? -1 : this.navCell(b.x, b.z);
    if (s < 0 || (g < 0 && !flood)) return null;
    // if the goal is unwalkable (e.g. Fergs on a ledge), aim for the nearest walkable cell
    if (!flood && !ok(g)) {
      let best = -1, bd = 1e9;
      const gi = g % n.nx, gj = Math.floor(g / n.nx);
      for (let dj = -4; dj <= 4; dj++) for (let di = -4; di <= 4; di++) {
        const i = gi + di, j = gj + dj;
        if (i < 0 || j < 0 || i >= n.nx || j >= n.nz) continue;
        const k = j * n.nx + i;
        if (ok(k) && di * di + dj * dj < bd) { bd = di * di + dj * dj; best = k; }
      }
      if (best < 0) return null;
      g = best;
    }
    const prev = (n.prev ||= new Int32Array(n.nx * n.nz)).fill(-1);
    const q = (n.queue ||= new Int32Array(n.nx * n.nz));
    let qh = 0, qt = 0;
    q[qt++] = s; prev[s] = s;
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    let found = false, count = 0;
    while (qh < qt && count++ < maxNodes) {
      const c = q[qh++];
      flood?.push(c);
      if (c === g) { found = true; break; }
      const ci = c % n.nx, cj = (c - ci) / n.nx;
      for (const [di, dj] of dirs) {
        const i = ci + di, j = cj + dj;
        if (i < 0 || j < 0 || i >= n.nx || j >= n.nz) continue;
        const k = j * n.nx + i;
        if (prev[k] !== -1 || !ok(k)) continue;
        if (di && dj && (!ok(cj * n.nx + i) || !ok(j * n.nx + ci))) continue;
        if (Math.abs(n.H[k] - n.H[c]) > 0.4) continue;
        prev[k] = c;
        q[qt++] = k;
      }
    }
    if (!found) return null;
    const path = [];
    let c = g;
    while (c !== s) {
      const i = c % n.nx, j = (c - i) / n.nx;
      path.push(new THREE.Vector3(n.b[0] + (i + 0.5) * n.cs, n.H[c], n.b[1] + (j + 0.5) * n.cs));
      c = prev[c];
    }
    path.reverse();
    return path;
  }

  // ------------------------------------------------------------ establishing shot
  // A short crane/dolly move over the location before play starts, ending behind Fergs.
  startIntro() {
    this.startSound();
    this.state = 'intro';
    this.introT = 0;
    this.fergs.position.copy(this.pos);
    this.fergs.rotation.y = this.yaw;
    const V = (a) => new THREE.Vector3(...a);
    const e = this.def.establish;
    if (e) {
      this.intro = { from: V(e.from), via: V(e.via || e.from), to: V(e.to), look: V(e.look), lookTo: V(e.lookTo || e.look), dur: e.dur || 8 };
    } else {
      const b = this.def.bounds;
      const c = new THREE.Vector3((b[0] + b[2]) / 2, 0, (b[1] + b[3]) / 2);
      const r = Math.max(b[2] - b[0], b[3] - b[1]);
      this.intro = { from: c.clone().add(V([r * 0.6, r * 0.45, r * 0.6])), via: c.clone().add(V([0, r * 0.35, r * 0.8])), to: this.pos.clone().add(V([0, 3, 6])), look: c.clone(), lookTo: this.pos.clone(), dur: 8 };
    }
  }
  endIntro() {
    this.state = 'play';
    this.camCur = null;
  }
  updateIntro(dt) {
    const I = this.intro;
    this.introT += dt;
    const u = Math.min(1, this.introT / I.dur);
    const s = u * u * (3 - 2 * u);
    const p = I.from.clone().multiplyScalar((1 - s) * (1 - s)).addScaledVector(I.via, 2 * (1 - s) * s).addScaledVector(I.to, s * s);
    const l = I.look.clone().lerp(I.lookTo, s);
    const gy = this.ground(p.x, p.z) + 1.5;
    if (p.y < gy) p.y = gy;
    if (this.introT > I.dur) {
      // glide down into the normal chase camera behind Fergs
      const b = Math.min(1, (this.introT - I.dur) / 2.2);
      const e = b * b * (3 - 2 * b);
      this.updateCamera(dt);
      p.lerp(this.camera.position, e);
      l.lerp(this.pos.clone().add(new THREE.Vector3(0, 0.95, 0)), e);
    }
    this.camera.position.copy(p);
    this.camera.lookAt(l);
    // compose the subject in the right two-thirds, clear of the info card
    const settle = this.introT > I.dur ? Math.min(1, (this.introT - I.dur) / 2.2) : 0;
    const settled = settle * settle * (3 - 2 * settle);
    this.camera.rotateY(0.24 * (1 - settled));
    this.offsetView(settled);
    this.introFocus = l;
  }

  // ------------------------------------------------------------ lifecycle
  enter() {
    ui.showHUD(true);
    audio.loadVoices();
    audio.startMusic('sneak');
    this.startSound();
    this.time = 0;
  }
  exit() {
    this.golf?.dispose(); this.table?.dispose(); this.hoops?.dispose();
    if (this.thanks) { audio.hush(); ui.speech(null); ui.cinema(false); }
    this.pipeline?.destroy();
    this.pipeline = null;
    this.scene.environment?.dispose();
    audio.stopMusic();
    audio.stopScene();
    ui.setPrompt(null);
    ui.setAlert(0);
    ui.setCrosshair(null);
    if (document.pointerLockElement) document.exitPointerLock();
  }

  // ------------------------------------------------------------ sound
  startSound() {
    audio.scene({ key: this, fight: true, world: { walls: (p) => this.wallsTo(p) }, ...this.def.soundscape(this) });
  }
  // Fergs hears with his own ears, a little drawn towards the camera so left and right match the picture
  hear() {
    const ear = this.ear, cam = this.camera;
    if (this.state === 'intro') ear.copy(cam.position);
    else ear.copy(this.pos).setY(this.pos.y + 0.75).lerp(tmp.copy(cam.position).sub(this.pos).clampLength(0, 4).add(this.pos), 0.3);
    audio.listen(ear, cam.getWorldDirection(_dir));
  }
  // walls (and storeys) between the listener and a sound
  wallsTo(p) {
    const ear = this.ear, a = new THREE.Vector3(p.x, p.y, p.z), d = a.distanceTo(ear);
    if (d > 0.1) a.lerp(ear, Math.min(0.6 / d, 0.5)); // step out of the thing that makes the sound
    const storey = Math.abs(p.y - ear.y) > 2.7 && this.def.indoor?.(ear.x, ear.z, ear.y, this) > 0.5 ? 1 : 0;
    return Math.min(3, this.wallsBetween(a, ear, 3) + storey);
  }

  update(dt) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    // moving platforms first, so whatever stands on them moves in the same frame
    for (const m of this.movers) m.update(dt, this);
    if (this.state === 'play') {
      this.updatePlayer(dt);
      if (this.state === 'play') this.updateBears(dt);
    } else {
      if (this.state === 'burning') this.updateBurning(dt);
      if (this.state === 'fallen') this.updateFallen(dt);
      if (this.state === 'golf') this.golf.play(dt); else if (this.state === 'pool') this.table.play(dt); else if (this.state === 'hoops') this.hoops.play(dt);
      // idle anims during overlays
      for (const b of this.bears) if (b.hp > 0) this.animateBear(b, 0, dt); else this.animateDown(b, dt);
    }
    this.updateResident(dt);
    if (this.state === 'intro') this.updateIntro(dt);
    else if (this.state === 'golf') this.golf.view(this.camera); else if (this.state === 'pool') this.table.view(this.camera, dt); else if (this.state === 'hoops') this.hoops.view(this.camera, dt);
    else if (this.thanks?.cut) this.updateThanks(dt);
    else { this.updateCamera(dt); this.offsetView(1); }
    if (this.water) { this.water.body(this.pos, this.state === 'play' ? this.wet || 0 : 0); this.water.update(dt, this.camera.position); }
    this.golf?.update(dt, this); this.table?.update(dt); this.hoops?.update(dt, this);
    this.updateBolts(dt);
    this.coins.update(this.time, dt, this.state === 'play' ? this.pos.clone().setY(this.pos.y + 0.45) : null, () => this.game.collectCoin());
    this.potions.update(this.time, dt, this.state === 'play' ? this.pos.clone().setY(this.pos.y + 0.45) : null, () => this.collectPotion());
    if (this.state === 'play') this.aim = this.findAim();
    ui.setCrosshair(this.state === 'play' ? !!this.aim.bear : null);
    // debugging / screenshots: window.__cam = [px, py, pz, lx, ly, lz] pins the camera
    if (window.__cam) { this.camera.position.set(...window.__cam.slice(0, 3)); this.camera.lookAt(...window.__cam.slice(3, 6)); }
    this.fitNear();
    this.weather.update(dt, this.camera.position);
    this.tracks.update(this.pos, dt);
    for (const a of this.B.animated) a.userData.update?.(this.time, dt);
    // the tree twinkles
    if (this.tree) {
      this.tree.userData.star.rotation.y += dt * 1.5;
      this.tree.userData.light.intensity = 5 + Math.sin(this.time * 6) * 1.5;
    }
    this.updateLightPool(dt);
    this.updateShade(dt);
    // keep the shadow camera centred on Fergs, texel-snapped so shadows don't shimmer
    const snap = 68 / SHADOW;
    const fc = this.state === 'intro' && this.introFocus && this.introT < this.intro.dur ? this.introFocus : this.pos;
    // (snapped along the axes of the shadow map itself, which is tilted like the moonlight)
    const mz = this.moonDir, mx = _mx.set(mz.z, 0, -mz.x).normalize(), my = _my.crossVectors(mz, mx), at = this.moon.target.position;
    const a = Math.round(fc.dot(mx) / snap) * snap, b = Math.round(fc.dot(my) / snap) * snap, c = fc.dot(mz);
    at.set(0, 0, 0).addScaledVector(mx, a).addScaledVector(my, b).addScaledVector(mz, c);
    this.moon.position.copy(at).addScaledVector(mz, 90);
    this.sky.userData.update(this.time);
    this.def.sound?.(this, dt);
    this.hear();
    // the room the listener is in: its echo, its hum, and what its walls leave of the outdoors
    this.sndT = (this.sndT || 0) - dt;
    if (this.sndT <= 0) {
      this.sndT = 0.2;
      const p = this.state === 'intro' ? this.camera.position : this.pos;
      audio.room(this.def.room(p.x, p.z, p.y, this));
      const ind = this.state !== 'intro' && this.def.indoor ? this.def.indoor(this.pos.x, this.pos.z, this.pos.y, this) : 0;
      if (ind !== this.lastIndoor) {
        this.lastIndoor = ind;
        // no snow falling indoors
        if (this.weather.points) this.weather.points.visible = ind < 0.5;
      }
    }
    if (this.state === 'play') this.updateHUD();
  }

  updatePlayer(dt) {
    const k = input;
    if (k.justPressed('KeyQ')) { this.game.confirmLeave(); return; }
    // camera look
    const sens = 0.0035;
    this.camYaw -= k.mouseDX * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + k.mouseDY * sens, -0.5, 1.35);
    this.camDist = THREE.MathUtils.clamp(this.camDist + k.wheel * 0.5, 2, 9);

    // movement input relative to the camera
    const ix = k.right, iz = k.ahead;
    this.sneaking = k.down('ShiftLeft') || k.down('ShiftRight') || k.down('KeyC');
    const fwd = new THREE.Vector3(-Math.sin(this.camYaw), 0, -Math.cos(this.camYaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = fwd.multiplyScalar(iz).add(right.multiplyScalar(ix));
    if (want.lengthSq() > 1) want.normalize();
    want.multiplyScalar(this.sneaking ? P.sneak : P.walk);
    // stairs are climbed at an easier pace
    const going = Math.hypot(this.vel.x, this.vel.z);
    const slope = this.onGround && going > 0.2 ? this.stairSlope(this.vel.x / going, this.vel.z / going) : 0;
    this.slope += (slope - this.slope) * (1 - Math.exp(-14 * dt));
    want.multiplyScalar(1 / (1 + 1.3 * Math.abs(this.slope)));
    // and deep snow is heavy going, until there is a path through it
    want.multiplyScalar(1 / (1 + 2 * this.wading));

    // in the pool: how much of Fergs is under water, from 0 to 1
    const wasWet = this.wet || 0, surf = this.water ? this.water.level(this.pos) : -Infinity;
    const wet = this.wet = THREE.MathUtils.clamp((surf - this.pos.y) / P.height, 0, 1), swims = wet > 0.45 && !this.onGround;
    want.multiplyScalar(1 - 0.45 * wet);
    if (wet > 0.05 && wasWet <= 0.05 && this.velY < -1.5) this.water.splash(this.pos.x, this.pos.z, Math.min(1, -this.velY / 9));

    // ride along with a moving platform (lift cab) Fergs is standing on
    const st = this.standOn;
    if (st && this.onGround && st.dy !== undefined) {
      this.pos.x += st.dx || 0; this.pos.y += st.dy || 0; this.pos.z += st.dz || 0;
      if (dt > 0) this.drift.set((st.dx || 0) / dt, 0, (st.dz || 0) / dt);
    } else if (this.onGround) this.drift.set(0, 0, 0);
    else this.pos.addScaledVector(this.drift, dt); // a jump keeps the speed of what he jumped from

    const onIce = this.def.ice ? this.def.ice(this.pos.x, this.pos.z, this.pos.y) : false;
    const accel = onIce ? 1.6 : swims ? 3.5 : this.onGround ? 14 : 5;
    this.vel.x += (want.x - this.vel.x) * Math.min(1, accel * dt);
    this.vel.z += (want.z - this.vel.z) * Math.min(1, accel * dt);

    if (want.lengthSq() > 0.01) {
      const targetYaw = Math.atan2(want.x, want.z);
      let d = targetYaw - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * Math.min(1, dt * 12);
    }

    // horizontal move with terrain step limits (try each axis separately)
    const tryMove = (dx, dz) => {
      const nx = this.pos.x + dx, nz = this.pos.z + dz;
      const g = this.ground(nx, nz);
      if (g > this.pos.y + P.stepUp + 0.1) return false; // cliff
      if (g > this.pos.y + 0.02) {
        // walking uphill on terrain: refuse slopes steeper than ~55°
        const len = Math.hypot(dx, dz) || 1e-6;
        const ahead = this.ground(nx + (dx / len) * 0.4, nz + (dz / len) * 0.4);
        if ((ahead - g) / 0.4 > 1.4) return false;
      }
      this.pos.x = nx; this.pos.z = nz;
      return true;
    };
    // sub-stepped so fast moves can't skip through thin walls, rocks or stair edges
    const mx = this.vel.x * dt, mz = this.vel.z * dt;
    const nSub = Math.max(1, Math.ceil(Math.hypot(mx, mz) / 0.1));
    for (let i = 0; i < nSub; i++) {
      const sx = mx / nSub, sz = mz / nSub, px = this.pos.x, pz = this.pos.z;
      if (!tryMove(sx, sz)) {
        if (!tryMove(sx, 0)) this.vel.x *= 0.2;
        if (!tryMove(0, sz)) this.vel.z *= 0.2;
      }
      const fits = this.collide(this.pos, P.radius, P.height);
      // no room between two boulders: stay put rather than be squeezed into one
      if (!fits && this.fitted) { this.pos.x = px; this.pos.z = pz; this.vel.x *= 0.2; this.vel.z *= 0.2; } else this.fitted = fits;
    }
    const b = this.def.bounds;
    this.pos.x = THREE.MathUtils.clamp(this.pos.x, b[0] + 0.5, b[2] - 0.5);
    this.pos.z = THREE.MathUtils.clamp(this.pos.z, b[1] + 0.5, b[3] - 0.5);

    // vertical
    if ((k.justPressed('Space')) && (this.onGround || swims)) {
      this.velY = P.jump;
      this.onGround = false;
      audio.jump();
      if (wet > 0.2) this.water.splash(this.pos.x, this.pos.z, 0.35);
    }
    // water carries him, with his head out, unless he dives (sneaks); and it slows him down
    this.velY += P.gravity * ((this.sneaking ? 0.85 : 1.6) * wet - 1) * dt;
    this.velY *= Math.exp(-3.6 * wet * dt);
    const support = this.supportAt(this.pos.x, this.pos.z, this.pos.y);
    let ny = this.pos.y + this.velY * dt;
    const wasGround = this.onGround;
    if (ny <= support || (this.onGround && this.velY <= 0 && wet < 0.5 && this.pos.y - support <= P.stepUp)) { // stays on its feet going down steps
      ny = support;
      this.velY = 0;
      this.onGround = true;
      if (!wasGround && wet < 0.2) this.landedNow = true;
      if (!wasGround && this.fallFrom - ny > 7 && this.hurtTimer <= 0) this.pendingHurt = 'ouch';
    } else this.onGround = false;
    this.standOn = this.onGround ? this.supportC : null;
    if (this.onGround || wet > 0.2 || this.fallFrom === undefined) this.fallFrom = ny;
    else this.fallFrom = Math.max(this.fallFrom, ny);
    // bump head on ceilings
    if (this.velY > 0) {
      for (const c of this.near(this.pos.x, this.pos.z, this.pos.x, this.pos.z)) {
        if (c.off || !touches(c, this.pos.x, this.pos.z, 0.01)) continue;
        if (c.min.y > this.pos.y + P.height - 0.05 && c.min.y < ny + P.height) { ny = c.min.y - P.height; this.velY = 0; }
      }
    }
    // Fergs is drawn gliding along the line of the stairs, not jumping from step to step: `stepOff` is how far
    // his picture is from his feet. It takes up each step as it comes and is worn away between them.
    const built = (c) => c && !c.rock && !c.dyn;
    if (wasGround && this.onGround && (built(st) || built(this.standOn)) && !st?.dyn) this.stepOff += this.pos.y - ny;
    if (this.onGround) this.stepOff += this.slope * Math.hypot(this.vel.x, this.vel.z) * dt;
    this.stepOff = THREE.MathUtils.clamp(this.stepOff * Math.exp(-(this.onGround ? 8 : 14) * dt), -0.4, 0.4);
    this.pos.y = ny;

    // checkpoints
    for (const c of this.B.checkpoints) {
      if (Math.hypot(this.pos.x - c.x, this.pos.z - c.z) < c.r && this.onGround) {
        if (!this.respawn.equals(this.pos) && this.respawn.distanceTo(new THREE.Vector3(c.x, this.pos.y, c.z)) > 1) {
          this.respawn.set(c.x, this.supportAt(c.x, c.z, this.pos.y + 1), c.z);
          if (!c.reached) { c.reached = true; ui.toast('Checkpoint!', 1200); }
        }
      }
    }

    // automatic checkpoints (levels with a `safe` test)
    this.safeT = (this.safeT || 0) - dt;
    if (this.def.safe && this.onGround && this.hurtTimer <= 0 && this.safeT <= 0 && !this.pendingHurt) {
      this.safeT = 0.5;
      if (this.def.safe(this.pos.x, this.pos.z, this.pos.y, this)) this.respawn.copy(this.pos);
    }

    // hazards: lava is deadly, falls only hurt
    this.hurtTimer -= dt;
    const danger = this.hazard();
    if (danger === 'lava') { this.vaporize(); return; }
    const hz = this.pos.y < this.cfg.killY ? 'fall' : this.pendingHurt || danger;
    this.pendingHurt = null;
    if (hz && this.hurtTimer <= 0) {
      audio.hurt();
      ui.toast(hz === 'fall' ? 'Whoops!' : 'Ouch!', 2200);
      this.pos.copy(this.respawn);
      this.fallFrom = this.pos.y;
      this.vel.set(0, 0, 0);
      this.velY = 0; this.stepOff = 0; this.drift.set(0, 0, 0);
      this.hurtTimer = 1.2;
      this.camCur = null;
    }

    // model
    this.fergs.position.copy(this.pos);
    this.fergs.position.y += this.stepOff + this.sunk;
    this.fergs.rotation.y = this.yaw;
    const sp = Math.hypot(this.vel.x, this.vel.z);
    if (swims) animateFergs(this.fergs, this.time * 0.65, 0.35 + sp / P.walk);
    else animateFergs(this.fergs, this.time, sp / P.walk * (this.onGround ? 1 : 0.2));
    this.fergs.rotation.x += ((swims ? 0.2 + 0.7 * Math.min(1, sp / 1.6) : 0) - this.fergs.rotation.x) * Math.min(1, dt * 7); // he swims leaning forward
    if (wet > 0.05 && sp > 0.5) { this.strokeT = (this.strokeT || 0) - dt; if (this.strokeT <= 0) { this.strokeT = 0.55; this.water.splash(this.pos.x + this.vel.x * 0.12, this.pos.z + this.vel.z * 0.12, 0.06); } }
    const squash = this.sneaking && !swims ? 0.78 : 1;
    this.fergs.scale.set(1, THREE.MathUtils.lerp(this.fergs.scale.y, squash, dt * 10), 1);
    this.fergs.position.y += this.onGround ? Math.abs(Math.sin(this.time * 11)) * 0.05 * Math.min(1, sp / 2) : 0;
    this.fergs.visible = this.hurtTimer <= 0 || Math.floor(this.time * 15) % 2 === 0;

    this.updateGun(dt);

    this.updateWading(sp, dt);
    this.updateSteps(sp);

    // place the present
    const dTree = Math.hypot(this.pos.x - this.treePos.x, this.pos.z - this.treePos.z);
    if (!this.exploring && dTree < 2.3 && Math.abs(this.pos.y - this.treePos.y) < 1.5
      && !this.wallsBetween(this.pos.clone().setY(this.pos.y + 0.6), this.treePos.clone().setY(this.treePos.y + 0.8), 1)) { // not from the room next door
      ui.setPrompt('Press <kbd>E</kbd> to place the present under the tree!');
      if (k.justPressed('KeyE')) this.placePresent();
      return;
    }
    // things to use: lift buttons, doors…
    for (const it of this.interactables) {
      const msg = it.prompt(this);
      if (!msg) continue;
      ui.setPrompt(msg);
      if (k.justPressed('KeyE')) it.act(this);
      return;
    }
    ui.setPrompt(null);
  }

  // ------------------------------------------------------------ death by lava
  vaporize() {
    this.state = 'burning';
    // a fast fall can end below the surface in one step: burn on top of the lava, where it can be seen
    const top = this.def.lavaLevel?.(this.pos.x, this.pos.z) ?? this.pos.y;
    this.pos.y = Math.max(this.pos.y, top - 0.05);
    this.vel.set(0, 0, 0); this.velY = 0;
    this.standOn = null;
    this.fergs.position.copy(this.pos);
    this.fergs.rotation.y = this.yaw;
    this.fergs.scale.set(1, 1, 1);
    this.burn.start();
    this.poolT = 0; // the fire's light takes effect right away
    audio.stopMusic();
    audio.vaporize();
    ui.setPrompt(null);
    ui.setAlert(0.7);
  }
  updateBurning(dt) {
    this.fergs.position.y -= dt * 0.06; // sinking a little
    if (!this.burn.update(dt)) return;
    this.state = 'dead';
    if (document.pointerLockElement) document.exitPointerLock();
    this.game.died(this, 'lava');
  }

  // What Fergs is standing on, for footstep sounds and footprints.
  surfaceHere() { return this.surfaceAt(this.pos, this.standOn); }
  surfaceAt({ x, y, z }, st) {
    let found = null;
    for (const zn of this.zones) {
      if (x >= zn.minX && x <= zn.maxX && z >= zn.minZ && z <= zn.maxZ && y >= (zn.minY ?? -1e9) && y <= (zn.maxY ?? 1e9)) found = zn.surf;
    }
    if (found) return found;
    if (st) return st.surf || this.cfg.floorSurface || 'stone';
    return this.def.groundSurface?.(x, z, this) || this.cfg.ground || 'snow';
  }

  // Footsteps follow the waddle: one per half cycle of the leg swing.
  updateSteps(sp) {
    const surf = (this.onGround && !(this.wet > 0.05) && (sp > 0.6 || this.landedNow)) ? this.surfaceHere() : null;
    if (this.landedNow) {
      this.landedNow = false;
      if (surf) audio.land(surf);
      if (surf) for (const side of [-1, 1]) this.printAt(side, surf, 1.35);
    }
    const ph = Math.floor((this.time * 11) / Math.PI);
    if (ph === this.stepPhase) return;
    this.stepPhase = ph;
    if (!surf || sp <= 0.6) return;
    const side = ph % 2 ? 1 : -1;
    audio.footstep(surf, (this.sneaking ? 0.32 : 0.85) * Math.min(1, sp / 3) + 0.1, { rate: this.sneaking ? 1.02 : 1.1 }); // a small frog
    if (this.inBush()) audio.rustle(this.sneaking ? 0.45 : 1);
    this.printAt(side, surf);
  }

  // The surfaces themselves know where there is snow (or ash) to leave a print in, even on a half-cleared road
  outdoors(p) { return !this.def.indoor?.(p.x, p.z, p.y, this); }
  printAt(side, surf, k = 1) {
    if (!this.outdoors(this.pos)) return;
    const yaw = this.yaw, deep = this.def.deepSnow ? 1.35 : 1;
    // where the soles of his model are: 11 cm to either side, a little forward, toes turned out
    const x = this.pos.x + Math.cos(yaw) * side * 0.115 + Math.sin(yaw) * 0.037, z = this.pos.z - Math.sin(yaw) * side * 0.115 + Math.cos(yaw) * 0.037;
    const y = this.standOn ? this.pos.y : this.ground(x, z);
    this.tracks.add(FOOT.frog, x, y, z, yaw + side * 0.52, 0.04 * k * deep * (this.sneaking ? 0.8 : 1), { side });
    if (/snow/.test(surf) && !this.sneaking) this.tracks.crumbs.kick(k > 1 ? 9 : 3, x, y, z, k > 1 ? 0 : -this.vel.x * 0.25, k > 1 ? 0 : -this.vel.z * 0.25);
  }
  // Fergs ploughs through a snowbank up to his middle
  updateWading(sp, dt) {
    const all = this.onGround ? this.def.snowDepth?.(this.pos.x, this.pos.z) || 0 : 0, ease = 1 - Math.exp(-10 * dt);
    let d = 0;
    if (all > 0.12 && Math.abs(this.pos.y) < 0.4) {
      d = this.tracks.wade(this.pos.x, 0, this.pos.z, 0.3, all);
      if (sp > 0.5 && d) this.tracks.crumbs.kick(3, this.pos.x + this.vel.x * 0.05, all * 0.7, this.pos.z + this.vel.z * 0.05, this.vel.x * 0.5, this.vel.z * 0.5, 1.3, 0.2);
      const ahead = sp > 0.1 ? this.tracks.looseAt(this.pos.x + (this.vel.x / sp) * 0.25, this.pos.z + (this.vel.z / sp) * 0.25) : true;
      d = ahead ? all : 0;
    }
    this.wading += (d - this.wading) * ease;
    this.sunk += (packed(all, this.pos.y) - this.sunk) * ease;
  }

  placePresent() {
    this.state = 'won';
    ui.setPrompt(null);
    this.carry.visible = false;
    this.layPresents();
    audio.success();
    this.fergs.rotation.y = Math.atan2(this.treePos.x - this.pos.x, this.treePos.z - this.pos.z);
    if (document.pointerLockElement) document.exitPointerLock();
    this.thanks = { t: 0, cut: false, line: null };
  }
  layPresents() {
    const g = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const p = makePresent(0.3 + (i % 2) * 0.1, i + 1);
      const a = i * 1.6 + 0.4;
      p.position.set(Math.cos(a) * 0.75, 0, Math.sin(a) * 0.75);
      p.rotation.y = a;
      g.add(p);
    }
    g.position.copy(this.treePos);
    this.scene.add(g);
    this.underTree = g;
  }

  // ------------------------------------------------------------ whoever waits next to the tree
  placeResident(r) {
    if (!r || !plushReady(r.who)) return; // the model could not be loaded: the tree stands alone
    const y = r.y ?? this.ground(r.x, r.z), mesh = makePlush(r.who, RESIDENTS[r.who].height), { w, d, z, h } = mesh.userData.body;
    mesh.position.set(r.x, y, r.z);
    mesh.rotation.y = r.rot;
    this.scene.add(mesh);
    this.resident = { ...r, ...RESIDENTS[r.who], mesh, pos: mesh.position.clone() };
    this.colliders.push(Object.assign(obbCollider(r.x + Math.sin(r.rot) * z, r.z + Math.cos(r.rot) * z, w * 0.86, d * 0.86, r.rot, y, y + h, { occlude: false, surf: 'carpet' }), { resident: true }));
  }
  updateResident(dt) {
    const r = this.resident, T = this.thanks;
    if (r) {
      // only drawn close by, on the same storey: there is a lot of fur
      const d = this.camera.position.distanceTo(r.pos);
      r.mesh.visible = d < 45 && Math.abs(this.camera.position.y - r.pos.y) < 9;
      if (r.mesh.visible) {
        thinPlush(r.mesh, d);
        const to = Math.atan2(this.pos.x - r.pos.x, this.pos.z - r.pos.z) - r.rot, a = Math.atan2(Math.sin(to), Math.cos(to));
        const talking = T?.line && !T.line.quiet();
        r.talk = (r.talk || 0) + ((talking ? 1 : 0) - (r.talk || 0)) * Math.min(1, dt * 8);
        animateResident(r.mesh, this.time, dt, { look: d < 14 && Math.abs(a) < 2.2 ? a : 0, talk: r.talk, joy: T && T.t < 1.2 ? 1 : 0 });
      }
    }
    if (!T || T.over) return;
    T.t += dt;
    if (r && !T.cut && T.t > 0.9) this.cutToThanks();
    const said = T.line ? T.line.quiet() && T.t > T.from + T.secs + 0.9 : !r && T.t > 1.4;
    if (!said) return;
    T.over = true;
    ui.speech(null); ui.cinema(false);
    this.game.presentPlaced(this.def.id);
  }
  // A shot of the resident with the tree, over Fergs' shoulder if there is room, while they say thank you
  cutToThanks() {
    const T = this.thanks, r = this.resident, h = r.height, eye = r.pos.clone().setY(r.pos.y + h * 0.72);
    T.cut = true;
    this.yaw = this.fergs.rotation.y = Math.atan2(r.pos.x - this.pos.x, r.pos.z - this.pos.z);
    this.fergs.position.copy(this.pos); this.fergs.visible = true;
    const side = Math.sign(Math.sin(Math.atan2(this.treePos.x - r.pos.x, this.treePos.z - r.pos.z) - r.rot)) || 1; // where the tree is
    let best = null;
    for (const off of [0.25, 0, 0.5, -0.25, -0.5, 0.8, -0.8, 1.1, -1.1]) {
      const a = r.rot + off * side, dir = new THREE.Vector3(Math.sin(a), 0.16, Math.cos(a)).normalize(), want = 1.9 + h;
      const reach = Math.min(want, this.camReach(eye, dir, want)), p = eye.clone().addScaledVector(dir, reach);
      // Fergs should not stand between the camera and the face
      const f = this.pos.clone().sub(eye).setY(0), along = f.x * dir.x + f.z * dir.z, across = Math.abs(f.x * dir.z - f.z * dir.x);
      const score = reach - (along > 0 && along < reach + 0.3 && across < 0.55 ? 1.2 : 0) - Math.abs(off) * 0.5;
      if (!best || score > best.score) best = { score, p };
    }
    T.cam = best.p;
    T.look = eye.clone().lerp(new THREE.Vector3(this.treePos.x, eye.y, this.treePos.z), 0.22);
    T.from = T.t;
    T.secs = 3;
    ui.setPrompt(null);
    ui.showHUD(false);
    ui.cinema(true);
    ui.speech(r.name, r.line.text, r.who);
    const v = audio.speak(r.line.id, r.line.text, r);
    T.line = { quiet: () => v.done() && T.t > T.from + (v.silent ? 2.4 : 0) || T.t > T.from + 9 }; // some browsers never say that they finished
  }
  updateThanks(dt) {
    const T = this.thanks, k = Math.min(1, (T.t - T.from) / 6);
    this.camera.position.copy(T.cam).lerp(T.look, k * 0.1); // creeping closer
    this.camera.lookAt(T.look);
  }

  // ------------------------------------------------------------ bears
  // The bears' minds follow Gogo Tower's: a squad shares one alert and one place to go. They see all
  // round, come to look when they hear shooting, call in other squads and side-step up close.
  updateBears(dt) {
    const chest = this.pos.clone().setY(this.pos.y + (this.sneaking ? 0.35 : 0.55));
    const unseen = this.hidden() || this.hurtTimer > 0;
    for (const g of this.squads) {
      if (!this.members(g).length) continue;
      const was = g.alert > 0;
      g.alert = Math.max(0, g.alert - dt);
      if (was && !g.alert) { this.talk.lost(g); for (const b of this.members(g)) { b.state = 'return'; b.path2 = null; } g.goal = null; }
      g.wait -= dt;
      if (!g.goal || g.wait <= 0) this.chooseGoal(g);
      g.chatter -= dt;
      if (g.chatter <= 0) this.talk.chatter(g);
    }
    this.talk.update();
    for (const b of this.bears) {
      if (b.hp <= 0) { this.animateDown(b, dt); continue; }
      const g = b.g, dist = b.pos.distanceTo(this.pos);
      b.stun = Math.max(0, b.stun - dt); b.aware = Math.max(0, b.aware - dt); b.fire -= dt;
      b.notice -= dt;
      if (unseen) b.seen = false;
      else if (b.notice <= 0) {
        b.notice = 0.23 + Math.random() * 0.12;
        const was = b.seen, out = b.floor === null;
        const range = b.aware > 0 || g.alert > 0 ? BEAR.alertSight[+out] : BEAR.sight[+out] * (this.sneaking && this.firedT <= 0 ? 0.6 : 1);
        b.seen = dist < range && this.lineOfSight(b.pos.clone().setY(b.pos.y + BEAR.eye), chest);
        if (b.seen) this.spotted(b, was);
      }
      if (g.alert > 0 && b.state !== 'chase') { b.state = 'chase'; b.path2 = null; }

      let speed = 0;
      if (b.stun > 0) { /* reeling from a hit */ }
      else if (b.state !== 'chase') speed = this.patrolBear(b, dt);
      else {
        if (b.seen && dist < BEAR.standOff && Math.abs(b.pos.y - this.pos.y) < 1) speed = this.strafe(b, dt);
        else if (g.goal) {
          const side = b.rank % 2 ? 0.4 : -0.4, to = tmp2.set(g.goal.x + side, g.goal.y, g.goal.z + side * (b.rank - 1));
          if (Math.hypot(to.x - b.pos.x, to.z - b.pos.z) > 0.6) speed = this.chaseTo(b, to, BEAR.chase, dt);
          else if (!b.seen) b.yaw += Math.sin(this.time * 1.2 + b.phase) * dt * 2;
        }
        if (b.seen) { this.turnToward(b, this.pos, dt, 14); this.shootAt(b, chest, dt); }
      }
      if (dist < 1.3 && !this.walled(b.pos, this.pos)) { // too close: they maul him
        this.maul += dt * HEALTH.grinch;
        if (this.maul >= 1) { this.maul--; this.grinched(1); }
      }
      this.spread(b);
      if (b.pos.distanceToSquared(b.lastPos) < 4 && this.gateBetween(b.lastPos, b.pos)) { b.pos.x = b.lastPos.x; b.pos.z = b.lastPos.z; }
      if (b.leads) {
        const q = b.trail[b.trail.length - 1];
        if (!q || Math.hypot(q.x - b.pos.x, q.z - b.pos.z) > 0.45) { b.trail.push(b.pos.clone()); if (b.trail.length > 150) b.trail.shift(); }
      }
      b.lastPos.copy(b.pos);
      this.animateBear(b, speed, dt);
      if (this.state !== 'play') return;
    }
    const up = this.bears.filter((b) => b.hp > 0);
    this.anyChasing = up.some((b) => b.seen);
    this.anySearching = up.some((b) => b.g.alert > 0);
    this.alertLevel = this.anyChasing ? 1 : this.anySearching ? 0.6 : 0;
  }
  members(g) { return g.bears.filter((b) => b.hp > 0); }
  // a bear can see Fergs: its squad heads for him, and it calls out
  spotted(b, was) {
    const g = b.g, calm = g.alert <= 0;
    g.alert = 13;
    if (!g.goal || calm || g.wait < 1 || g.goal.distanceTo(this.pos) > 4) { g.goal = this.pos.clone(); g.wait = 3; }
    g.lastSeen = this.pos.clone();
    if (was || this.time < b.voiceT) return;
    b.voiceT = this.time + 7;
    if (!calm) { this.talk.line(b, 'contact'); return; }
    if (!this.anyChasing) { audio.alarm(b.pos.clone().setY(b.pos.y + 1.5)); }
    this.talk.contact(b);
  }
  // Calm squads roam round their beat, somewhere new every so often; alerted ones search where Fergs was last
  chooseGoal(g) {
    if (g.alert > 0 && g.lastSeen) g.goal = g.lastSeen.clone();
    else {
      const from = this.members(g)[0].pos, spots = g.roam.filter((p) => Math.hypot(p.x - from.x, p.z - from.z) > 6);
      g.goal = spots.length ? spots[Math.floor(Math.random() * spots.length)].clone() : g.roam[0].clone();
      for (const b of g.bears) b.path2 = null;
    }
    g.wait = 8 + Math.random() * 7;
  }
  // tell a squad to come to a place (bears upstairs stay on their own floor)
  sendSquad(g, at, alert, wait) {
    if (g.floor !== null && Math.abs(at.y - g.floor) > 2.5) return false;
    const calm = g.alert <= 0;
    g.alert = Math.max(g.alert, alert);
    g.lastSeen = at.clone();
    if (calm || !g.goal || g.goal.distanceTo(at) > 4) g.goal = at.clone();
    g.wait = Math.max(calm ? 0 : g.wait, wait);
    return calm;
  }
  // the nearest calm squad that can answer a call for help
  helpersFor(g) {
    const d = (o) => this.members(o)[0].pos.distanceTo(this.pos);
    return this.squads.filter((o) => o !== g && o.alert <= 0 && this.members(o).length && d(o) < BEAR.radio && (o.floor === null || Math.abs(this.pos.y - o.floor) < 2.5))
      .sort((a, b) => d(a) - d(b)).slice(0, 1);
  }
  // how many walls stand between two points
  wallsBetween(a, b, max = 4) {
    const dir = b.clone().sub(a), len = dir.length();
    let n = 0;
    if (len < 0.1) return 0;
    dir.divideScalar(len);
    for (const c of this.near(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))) {
      if (c.occlude && !c.off && rayCollider(a, dir, len, c) !== null && ++n >= max) break;
    }
    return n;
  }
  // Fergs fires: squads in earshot come to look (walls muffle it), and any bear the shot passes
  // close to knows exactly where it came from
  heardShot(from, dir) {
    for (const g of this.squads) {
      let best = Infinity, who = null;
      for (const b of this.members(g)) {
        const d = Math.hypot(b.pos.x - from.x, b.pos.z - from.z, (b.pos.y - from.y) * 2);
        if (d > BEAR.hearing) continue;
        const e = d * (1 + 0.35 * this.wallsBetween(b.pos.clone().setY(b.pos.y + BEAR.eye), from));
        if (e < best) { best = e; who = b; }
      }
      if (best < BEAR.hearing && this.sendSquad(g, this.pos, best < BEAR.hearing * 0.6 ? 14 : 10, 4) && !who.seen) this.talk.line(who, 'noise');
    }
    const len = this.reachOf(from, dir, 64), end = from.clone().addScaledVector(dir, len);
    for (const b of this.bears) {
      if (b.hp <= 0) continue;
      const c = b.pos.clone().setY(b.pos.y + 1.1), t = THREE.MathUtils.clamp(c.clone().sub(from).dot(dir), 0, len);
      if (from.clone().addScaledVector(dir, t).distanceTo(c) > 4.5 && c.distanceTo(end) > 6) continue;
      this.underFire(b);
    }
  }
  underFire(b) {
    const fresh = b.aware <= 0;
    b.aware = 9;
    this.sendSquad(b.g, this.pos, 14, 3);
    if (fresh && !b.seen && this.time > b.voiceT) { b.voiceT = this.time + 6; this.talk.line(b, 'underfire', true); }
  }
  // close in, a bear side-steps while it shoots
  strafe(b, dt) {
    const a = Math.atan2(this.pos.x - b.pos.x, this.pos.z - b.pos.z), k = b.strafe * BEAR.strafe * dt, x = b.pos.x, z = b.pos.z;
    this.stepTo(b, x + Math.cos(a) * k, z - Math.sin(a) * k, dt);
    if (Math.hypot(b.pos.x - x, b.pos.z - z) < BEAR.strafe * dt * 0.4) b.strafe *= -1; // against a wall: the other way
    b.path2 = null;
    return BEAR.strafe;
  }

  // ------------------------------------------------------------ squads
  // Bears patrol in groups: the leader walks the route and the others keep formation behind.
  mates(b) { return this.bears.filter((m) => m !== b && m.squad === b.squad && m.hp > 0); }
  leaderOf(b) {
    const all = [b, ...this.mates(b)];
    let l = all.find((m) => m.leads);
    if (!l) { // the leader is down: the next in rank takes over, from the nearest point of the route
      l = all.reduce((p, q) => (q.rank < p.rank ? q : p));
      l.leads = true; l.returnTo = null; l.path2 = null;
      if (l.state === 'patrol') l.state = 'return';
    }
    return l;
  }
  // a follower's place: either side of the leader and a step behind
  slotOf(b, l) {
    const side = b.rank % 2 ? 0.75 : -0.75, back = -1.3 * Math.ceil(b.rank / 2), s = Math.sin(l.head), c = Math.cos(l.head);
    return new THREE.Vector3(l.pos.x + s * back + c * side, l.pos.y, l.pos.z + c * back - s * side);
  }
  followLeader(b, l, dt) {
    let p = this.slotOf(b, l);
    const gap = Math.hypot(l.pos.x - b.pos.x, l.pos.z - b.pos.z);
    // hopelessly stuck somewhere out of Fergs' sight: rejoin the others
    b.behind = gap > 7 ? b.behind + dt : 0;
    if (b.behind > 4 && l.trail.length && b.pos.distanceTo(this.pos) > 22 && l.pos.distanceTo(this.pos) > 22) {
      b.pos.copy(l.trail[Math.max(0, l.trail.length - 1 - b.rank * 3)]);
      b.behind = 0; b.path2 = null;
      return 0;
    }
    if ((b.floor !== null || gap > 3) && l.trail.length) {
      // indoors, or left behind: walk in the leader's footsteps
      const T = l.trail, stop = T.length - 1 - b.rank * 3; // a footstep every 0.45 m
      let k = 0, best = Infinity;
      T.forEach((q, i) => { const e = q.distanceToSquared(b.pos); if (e <= best) { best = e; k = i; } });
      if (k >= stop) { b.path2 = null; b.yaw += Math.sin(this.time * 0.9 + b.phase) * dt * 0.6; return 0; }
      p = T[Math.min(k + 2, stop)];
    }
    const d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z);
    if (d < 0.25) {
      let a = l.head - b.yaw;
      a = Math.atan2(Math.sin(a), Math.cos(a));
      b.yaw += (a + (l.wait > 0 ? Math.sin(this.time * 0.9 + b.phase) * 0.7 : 0)) * Math.min(1, dt * 3); // looks about while they stop
      b.path2 = null;
      return 0;
    }
    const speed = Math.min(BEAR.search, BEAR.patrol * (0.6 + d)); // hurries when left behind
    return b.floor === null && gap > 3 ? this.chaseTo(b, p, Math.min(BEAR.search, BEAR.patrol * gap * 0.4), dt) : this.walkTo(b, p, speed, dt);
  }
  // bears don't stand inside each other
  spread(b) {
    for (const m of this.bears) {
      if (m === b || m.hp <= 0 || Math.abs(m.pos.y - b.pos.y) > 1.5) continue;
      const dx = b.pos.x - m.pos.x, dz = b.pos.z - m.pos.z, d = Math.hypot(dx, dz);
      if (d >= 0.95) continue;
      const a = d > 0.01 ? Math.atan2(dx, dz) : b.i * 2.4, push = (0.95 - d) * 0.2;
      const x = b.pos.x + Math.sin(a) * push, z = b.pos.z + Math.cos(a) * push, y = this.bearY(b, x, z);
      if (Math.abs(y - b.pos.y) > 0.6 || this.def.hazard?.(x, z, y, this, true)) continue;
      b.pos.x = x; b.pos.z = z;
      this.collide(b.pos, BEAR.radius, 1.7, true);
    }
  }

  patrolBear(b, dt) {
    if (b.floor !== null && b.state === 'return' && b.crumbs.length) {
      // upstairs there is no nav grid: retrace the steps of the chase
      const c = b.crumbs[b.crumbs.length - 1];
      if (Math.hypot(b.pos.x - c.x, b.pos.z - c.z) < 0.4) b.crumbs.pop();
      return this.walkTo(b, c, BEAR.patrol, dt);
    }
    const lead = this.leaderOf(b);
    if (lead !== b) {
      b.state = 'patrol';
      if (lead.state === 'patrol' || lead.state === 'return') return this.followLeader(b, lead, dt);
      return 0; // the leader is looking into something
    }
    if (b.floor === null) {
      // roam to wherever the squad is going, and look about on arrival
      b.state = 'patrol'; b.returnTo = null;
      const to = b.g.goal;
      if (Math.hypot(b.pos.x - to.x, b.pos.z - to.z) < 0.6) {
        b.wait = 1;
        b.yaw += Math.sin(this.time * 1.2 + b.phase) * dt * 1.2;
        return 0;
      }
      b.wait = 0; b.head = b.yaw;
      const sp = this.chaseTo(b, to, BEAR.patrol, dt);
      b.pstuck = Math.hypot(b.pos.x - b.lastPos.x, b.pos.z - b.lastPos.z) < 0.3 * dt ? (b.pstuck || 0) + dt : 0;
      if (b.pstuck > 1.2) { b.pstuck = 0; this.chooseGoal(b.g); }
      return sp;
    }
    if (b.path.length === 1) {
      // stationary guard: look around
      if (b.state === 'return') {
        const sp = this.chaseTo(b, b.path[0].p, BEAR.patrol, dt);
        if (Math.hypot(b.pos.x - b.path[0].p.x, b.pos.z - b.path[0].p.z) < 0.6) { b.state = 'patrol'; b.path2 = null; }
        return sp;
      }
      b.yaw = (b.path[0].wait || 0) + Math.sin(this.time * 0.5 + b.phase) * 1.4;
      return 0;
    }
    if (b.state === 'return') {
      // find the nearest waypoint and path back to it
      if (!b.returnTo) {
        let bi = 0, bd = 1e9;
        b.path.forEach((w, i) => { const d = w.p.distanceToSquared(b.pos); if (d < bd) { bd = d; bi = i; } });
        b.returnTo = bi;
      }
      const w = b.path[b.returnTo].p;
      const sp = this.chaseTo(b, w, BEAR.patrol, dt);
      if (Math.hypot(b.pos.x - w.x, b.pos.z - w.z) < 0.6) { b.state = 'patrol'; b.wp = b.returnTo; b.returnTo = null; b.path2 = null; }
      return sp;
    }
    if (b.wait > 0) {
      b.wait -= dt;
      b.yaw += Math.sin(this.time * 1.2 + b.phase) * dt * 1.2;
      return 0;
    }
    const w = b.path[b.wp];
    b.head = b.yaw;
    const sp = b.usePath ? this.chaseTo(b, w.p, BEAR.patrol, dt) : this.walkTo(b, w.p, BEAR.patrol, dt);
    // stuck on something? switch to path-finding, and eventually skip the waypoint
    if (Math.hypot(b.pos.x - b.lastPos.x, b.pos.z - b.lastPos.z) < 0.3 * dt) {
      b.pstuck = (b.pstuck || 0) + dt;
      if (b.pstuck > 1.2 && !b.usePath) { b.usePath = true; b.path2 = null; }
      if (b.pstuck > 8) { b.wp = (b.wp + 1) % b.path.length; b.pstuck = 0; b.usePath = false; }
    } else b.pstuck = Math.max(0, (b.pstuck || 0) - dt);
    if (Math.hypot(b.pos.x - w.p.x, b.pos.z - w.p.z) < 0.5) {
      b.wait = w.wait;
      b.wp = (b.wp + 1) % b.path.length;
      b.usePath = false; b.pstuck = 0; b.path2 = null;
    }
    return sp;
  }

  turnToward(b, target, dt, rate = 6) {
    const a = Math.atan2(target.x - b.pos.x, target.z - b.pos.z);
    let d = a - b.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    b.yaw += d * Math.min(1, dt * rate);
  }

  // straight-line walk with collision sliding
  walkTo(b, target, speed, dt) {
    const dx = target.x - b.pos.x, dz = target.z - b.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.05) return 0;
    if (!b.seen) this.turnToward(b, target, dt); // otherwise it keeps its eyes on Fergs
    const step = Math.min(d, speed * dt);
    return this.stepTo(b, b.pos.x + (dx / d) * step, b.pos.z + (dz / d) * step, dt) ? speed : 0;
  }
  stepTo(b, nx, nz, dt) {
    const ny = this.bearY(b, nx, nz);
    const k = this.navCell(nx, nz);
    if (k >= 0 && !this.nav.ok[k] && this.def.hazard && this.def.hazard(nx, nz, ny, this, true)) return false; // never walks into lava
    if (Math.abs(ny - b.pos.y) > 0.6) return false;
    b.pos.x = nx; b.pos.z = nz;
    this.collide(b.pos, BEAR.radius, 1.7, true);
    b.pos.y += (this.bearY(b, b.pos.x, b.pos.z) - b.pos.y) * Math.min(1, dt * 12);
    return true;
  }

  // path-finding pursuit
  chaseTo(b, target, speed, dt) {
    if (b.floor !== null) {
      const last = b.crumbs[b.crumbs.length - 1];
      if ((b.state === 'chase' || b.state === 'search') && (!last || Math.hypot(b.pos.x - last.x, b.pos.z - last.z) > 0.8)) b.crumbs.push(b.pos.clone());
      return this.walkTo(b, target, speed, dt);
    }
    b.repath -= dt;
    if (b.repath <= 0 || !b.path2) {
      b.repath = b.state !== 'chase' && b.leads ? 4 : 0.8 + Math.random() * 0.5; // finding a way across a big scene is slow
      b.path2 = this.findPath(b.pos, target) || [];
      b.pathI = 0;
    }
    if (!b.path2 || !b.path2.length) return this.walkTo(b, target, speed, dt);
    // skip ahead along the path while it's close
    while (b.pathI < b.path2.length - 1 && Math.hypot(b.path2[b.pathI].x - b.pos.x, b.path2[b.pathI].z - b.pos.z) < 0.45) b.pathI++;
    const wp = b.pathI >= b.path2.length - 1 ? target : b.path2[Math.min(b.pathI + 1, b.path2.length - 1)];
    return this.walkTo(b, wp, speed, dt);
  }

  animateBear(b, speed, dt) {
    const m = b.mesh;
    m.position.copy(b.pos);
    m.rotation.y = b.yaw;
    m.visible = this.state === 'intro' || b.pos.distanceToSquared(this.pos) < 120 * 120;
    const legs = m.userData.legs;
    const s = Math.sin(this.time * (speed > 2.5 ? 13 : 7) + b.phase) * Math.min(1, speed / 1.5) * 0.6;
    legs[0].rotation.x = s; legs[1].rotation.x = -s;
    // its boots come down as the legs swing past each other
    const ph = Math.floor((this.time * (speed > 2.5 ? 13 : 7) + b.phase) / Math.PI);
    if (ph !== b.stepPhase) {
      b.stepPhase = ph;
      if (speed > 0.4 && this.state === 'play' && b.pos.distanceToSquared(this.ear) < 26 * 26) {
        this.supportAt(b.pos.x, b.pos.z, b.pos.y, 0.2);
        audio.bearStep(this.surfaceAt(b.pos, this.supportC), b.pos.clone(), speed > 2.5);
      }
      if (speed > 0.4 && this.state === 'play' && b.pos.distanceToSquared(this.pos) < 60 * 60 && this.outdoors(b.pos)) {
        const side = ph % 2 ? 1 : -1, run = speed > 2.5;
        this.tracks.add(FOOT.bear, b.pos.x + Math.cos(b.yaw) * side * 0.17, b.pos.y, b.pos.z - Math.sin(b.yaw) * side * 0.17, b.yaw + side * 0.1, (run ? 0.075 : 0.065) * (this.def.deepSnow ? 1.2 : 1), { side });
      }
    }
    const bank = speed > 0.1 && Math.abs(b.pos.y) < 0.4 ? this.def.snowDepth?.(b.pos.x, b.pos.z) || 0 : 0;
    if (bank > 0.12) this.tracks.wade(b.pos.x, 0, b.pos.z, 0.38, bank);
    b.sunk = (b.sunk || 0) + (packed(bank, b.pos.y) - (b.sunk || 0)) * Math.min(1, dt * 10);
    m.position.y += b.sunk;
    m.userData.body.position.y = Math.abs(s) * 0.06;
    m.userData.body.rotation.z = b.stun > 0 ? Math.sin(this.time * 40) * 0.09 : s * 0.08;
    m.userData.head.rotation.y = speed === 0 ? Math.sin(this.time * 1.5 + b.phase) * 0.5 : 0;
    // swing the Grinch gun forward to aim, and light up when hit
    b.aimK += ((b.state === 'chase' ? 1 : 0) - b.aimK) * Math.min(1, dt * 8);
    m.userData.gun.rotation.y = THREE.MathUtils.lerp(-0.45, -Math.PI / 2, b.aimK);
    if (m.visible) this.keepClear(b, m, dt);
    b.flash = Math.max(0, b.flash - dt * 4);
    m.scale.set(1 + b.flash * 0.12, 1 - b.flash * 0.1, 1 + b.flash * 0.12);
  }

  // Nothing of a bear goes through a wall or a shut door. Its body circle is slimmer than the bear, so near
  // one the model stands back a little, and the long gun is tipped up as far as it takes to fit.
  keepClear(b, m, dt) {
    const gun = m.userData.gun, y = b.pos.y + 1, sy = Math.sin(b.yaw), cy = Math.cos(b.yaw);
    const free = (ox, oz, dx, dz, max) => this.reachOf(tmp.set(ox, y, oz), tmp3.set(dx, 0, dz), max);
    const f = 0.56 - free(b.pos.x, b.pos.z, sy, cy, 0.56), bk = 0.42 - free(b.pos.x, b.pos.z, -sy, -cy, 0.42);
    const l = 0.54 - free(b.pos.x, b.pos.z, cy, -sy, 0.54), r = 0.54 - free(b.pos.x, b.pos.z, -cy, sy, 0.54);
    const along = bk > 0 && f > 0 ? (bk - f) / 2 : bk - f, across = l > 0 && r > 0 ? (r - l) / 2 : r - l;
    m.position.x += sy * along + cy * across; m.position.z += cy * along - sy * across;
    // the gun turns about a point in front of its chest: how far is it clear to the muzzle, and to the butt?
    const hold = Math.max(0.05, Math.min(0.42, Math.min(free(b.pos.x, b.pos.z, sy, cy, 0.62), free(m.position.x, m.position.z, sy, cy, 0.62)) - 0.12)); // hugged to its chest in the tightest corners
    gun.position.z += (hold - gun.position.z) * (hold < gun.position.z ? 1 : Math.min(1, dt * 6));
    const a = b.yaw + gun.rotation.y + Math.PI / 2, gx = Math.sin(a), gz = Math.cos(a), z = gun.position.z, px = m.position.x + sy * z + cy * 0.02, pz = m.position.z + cy * z - sy * 0.02;
    let k = 1;
    for (const o of [-0.09, 0, 0.09]) { // along the middle and both sides
      const x0 = px + gz * o, z0 = pz - gx * o, end = (want, len) => { const d = free(x0, z0, gx * Math.sign(want), gz * Math.sign(want), Math.abs(want)); return d < Math.abs(want) - 1e-3 ? (Math.min(d, d > 0.3 ? d : 0.12) - 0.1) / len : 1; };
      k = Math.min(k, end(1.02, 0.92), end(-0.66, 0.56));
    }
    const up = Math.acos(THREE.MathUtils.clamp(k, 0, 1));
    b.gunUp = Math.max(up, (b.gunUp || 0) - dt * 4); // up at once, down again smoothly
    gun.rotation.z = b.gunUp;
  }

  // ------------------------------------------------------------ Grinch guns
  // Bursts of three, a little wide of the mark the further away they are
  shootAt(b, at) {
    if (b.fire > 0 || b.aimK < 0.8) return;
    const out = new THREE.Vector3(Math.sin(b.yaw), 0, Math.cos(b.yaw)), from = b.pos.clone().setY(b.pos.y + 1);
    if (this.reachOf(from, out, 0.5) < 0.5) return; // up against a wall or a shut door
    from.addScaledVector(out, 0.45);
    const dir = at.clone().sub(from), len = dir.length(), off = Math.atan2(dir.x, dir.z) - b.yaw;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > 0.4 && len > 1.5) return;
    if (!b.burst) b.burst = BEAR.burst;
    b.burst--;
    b.fire = b.burst ? 0.115 : BEAR.reload + Math.random() * 0.3;
    if (this.reachOf(from, dir.clone().divideScalar(len), len) < len - 0.35) return;
    const wide = 0.5 + len * 0.03;
    dir.x += (Math.random() - 0.5) * wide; dir.y += (Math.random() - 0.5) * (0.4 + len * 0.02); dir.z += (Math.random() - 0.5) * wide;
    this.bolts.fire('grinch', from, dir.normalize());
    audio.grinchShot(from);
  }

  grinched(cost = HEALTH.grinch) {
    this.game.health = Math.max(0, this.game.health - cost);
    audio.hurt();
    ui.grinched();
    if (this.game.health > 0) { this.drink(); return; }
    // out of health: Fergs keels over
    this.state = 'fallen';
    this.fallT = 0;
    this.bolts.clear();
    ui.setStats(this.game);
    ui.setPrompt(null);
    ui.setAlert(0.7);
    audio.stopMusic();
    audio.defeated();
  }
  // stored potions are drunk by themselves when health gets low
  drink() {
    const g = this.game;
    if (g.health >= HEALTH.drinkBelow || !g.potions) return;
    g.potions--;
    g.health = Math.min(HEALTH.max, g.health + HEALTH.potion);
    audio.drink();
    ui.toast(`Potion used: +${HEALTH.potion} health`, 1400);
    this.bolts.splash('potion', this.pos.clone().setY(this.pos.y + 0.6), 30, 2.2);
  }
  collectPotion() {
    this.game.potions++;
    audio.potion();
    if (this.game.health < HEALTH.drinkBelow) this.drink();
    else ui.toast('Health potion stored', 1200);
  }
  updateFallen(dt) {
    this.fallT += dt;
    const u = Math.min(1, this.fallT / 0.6);
    this.fergs.visible = true;
    this.fergs.scale.set(1, 1, 1);
    this.pos.y += (this.supportAt(this.pos.x, this.pos.z, this.pos.y) - this.pos.y) * Math.min(1, dt * 8); // shot in mid-jump
    this.fergs.position.copy(this.pos);
    this.fergs.position.y += u * 0.2;
    this.fergs.rotation.x = -u * u * Math.PI / 2;
    if (this.fallT < 1.7) return;
    this.state = 'dead';
    if (document.pointerLockElement) document.exitPointerLock();
    this.game.died(this, 'grinch');
  }
  // start the scene again in full health, with what Fergs had when he arrived (but never too little jollyness)
  restart() {
    this.game.jolly = Math.max(this.entryJolly, JOLLY.start);
    this.game.potions = this.entryPotions;
    this.reset();
  }

  // ------------------------------------------------------------ the Jolly Blaster
  // How far a bolt flies from `o` along `dir` before it meets a wall, a prop or the ground
  reachOf(o, dir, max) {
    if (!(max > 0)) return 0;
    let d = max;
    this.reachC = null; // what it was, if not the ground
    const ex = o.x + dir.x * max, ez = o.z + dir.z * max;
    for (const c of this.near(Math.min(o.x, ex), Math.min(o.z, ez), Math.max(o.x, ex), Math.max(o.z, ez))) {
      if (c.off) continue;
      const t = rayCollider(o, dir, d, c);
      if (t !== null && t < d) { d = t; this.reachC = c; }
    }
    for (let t = Math.min(0.3, d); ; t = Math.min(d, t + 0.3)) {
      if (this.ground(o.x + dir.x * t, o.z + dir.z * t) > o.y + dir.y * t) { this.reachC = null; return t; }
      if (t >= d) return d;
    }
  }
  // the view is turned a little so Fergs stands left of the aiming mark instead of behind it
  offsetView(k) {
    this.camera.rotateY(-0.13 * k);
    this.camera.rotateX(0.11 * k);
  }
  // What the aiming mark is on: the bear nearest to it (within a few degrees and in the clear), or a point in the world
  findAim() {
    this.camera.updateMatrixWorld();
    const o = this.camera.position, d = this.camera.getWorldDirection(new THREE.Vector3());
    const chest = this.pos.clone().setY(this.pos.y + 0.5);
    const yaw = Math.atan2(d.x, d.z), pitch = Math.asin(d.y);
    let bear = null, best = Infinity;
    for (const b of this.bears) {
      if (b.hp <= 0) continue;
      const c = b.pos.clone().setY(b.pos.y + 0.95), v = c.clone().sub(o), r = v.length(), v2 = c.clone().sub(chest), r2 = v2.length();
      if (r2 > 60) continue;
      const dy = Math.atan2(v.x, v.z) - yaw, off = Math.abs(Math.atan2(Math.sin(dy), Math.cos(dy)));
      if (off > Math.max(0.07, 0.6 / r) * (touch.on ? 1.8 : 1) || off > best || Math.abs(Math.asin(v.y / r) - pitch) > (touch.on ? 0.35 : 0.25)) continue;
      if (this.reachOf(chest, v2.divideScalar(r2), r2) < r2 - 0.4) continue;
      best = off; bear = b;
    }
    if (bear) return { bear, at: bear.pos.clone().setY(bear.pos.y + 0.95) };
    const t0 = o.distanceTo(chest) + 0.3, from = o.clone().addScaledVector(d, t0);
    return { bear: null, at: from.addScaledVector(d, Math.max(1, this.reachOf(from, d, 60))) };
  }
  updateGun(dt) {
    const k = input;
    this.reload -= dt; this.firedT -= dt; this.grinchT -= dt;
    if ((k.firing || (k.pointerLocked && k.clicks.length) || k.down('KeyF')) && this.reload <= 0 && this.aim) {
      this.reload = 0.24;
      if (this.game.jolly < 1) {
        this.reload = 0.6;
        audio.noJolly();
        ui.toast('Out of jollyness!', 1200);
      } else {
        this.game.jolly--;
        this.firedT = 0.45;
        const chest = this.pos.clone().setY(this.pos.y + 0.5), dir = this.aim.at.clone().sub(chest).normalize();
        this.yaw = Math.atan2(dir.x, dir.z);
        this.heardShot(chest.clone(), dir);
        this.bolts.fire('jolly', chest.addScaledVector(dir, 0.3), dir, this.aim.bear);
        audio.jollyShot();
      }
    }
    // hold the gun out (over the last frame of the walk)
    const arm = this.fergs.userData.limbs.armR;
    if (this.firedT > 0) { this.fergs.rotation.y = this.yaw; if (arm) arm.rotation.x = -1.2; }
    this.gun.rotation.x = this.firedT > 0.38 ? -0.35 : 0; // recoil
  }

  updateBolts(dt) {
    this.bolts.update(dt, (b, len) => {
      // jolly bolts bend towards the bear they were aimed at
      if (b.target?.hp > 0) b.dir.lerp(_dir.set(b.target.pos.x, b.target.pos.y + 0.95, b.target.pos.z).sub(b.pos).normalize(), Math.min(1, dt * 30)).normalize();
      this.water?.shot(b.pos, b.dir, len);
      const free = this.reachOf(b.pos, b.dir, len), hit = this.reachC;
      if (b.kind === 'grinch') {
        const at = this.state === 'play' && strike(b.pos, b.dir, free, this.pos, P.height * (this.sneaking ? 0.78 : 1), 0.36);
        if (at) { if (this.grinchT <= 0) { this.grinchT = 0.2; this.grinched(); } return at; } // a crowd can't empty him in a second
        if (!b.heard && b.pos.distanceTo(this.ear) < 2.2) { b.heard = true; audio.whiz(b.pos.clone()); } // that was close
      } else {
        for (const t of this.bears) {
          const at = t.hp > 0 && strike(b.pos, b.dir, free, t.pos, BEAR.height, BEAR.girth);
          if (at) { this.hitBear(t); return at; }
        }
      }
      if (free >= len) return null;
      const end = b.pos.clone().addScaledVector(b.dir, free);
      audio.impact(this.surfaceAt(end, hit), end);
      return end;
    });
  }
  hitBear(b) {
    b.hp--;
    b.flash = 1;
    b.bar.visible = true;
    b.bar.userData.set(b.hp / JOLLY.bearHits);
    if (b.hp <= 0) {
      b.seen = false;
      b.bar.visible = false;
      audio.bearDown(b.pos.clone().setY(b.pos.y + 1));
      if (this.bears.every((o) => o.hp <= 0)) ui.toast('All bears defeated!', 2500);
      this.bolts.splash('jolly', b.pos.clone().setY(b.pos.y + 1), 40, 4);
      this.dropCoins(b);
      this.talk.line(b, 'down', true);
      if (!this.members(b.g).length) this.potions.drop(b.pos.clone().setY(b.pos.y + 0.6)); // the last of its squad
      return;
    }
    audio.bearHit(b.pos.clone().setY(b.pos.y + 1.2));
    b.stun = 0.18;
    this.underFire(b);
    if (this.time > b.hurtT) { b.hurtT = this.time + 2.6; this.talk.line(b, 'hit'); }
  }
  // a ring of coins round a defeated bear, on ground Fergs can reach
  dropCoins(b) {
    for (let i = 0; i < JOLLY.bearCoins; i++) {
      const a = b.yaw + (i / JOLLY.bearCoins) * Math.PI * 2, p = b.pos.clone();
      p.x += Math.sin(a) * 0.8; p.z += Math.cos(a) * 0.8;
      this.collide(p, P.radius, P.height);
      const y = this.supportAt(p.x, p.z, b.pos.y);
      if (Math.abs(y - b.pos.y) > 0.6 || this.def.hazard?.(p.x, p.z, y, this, true)) p.copy(b.pos); else p.y = y;
      p.y += 0.5;
      this.coins.drop(p);
    }
  }
  // topples over, then vanishes in a puff of sparkles
  animateDown(b, dt) {
    if (!b.mesh.visible) return;
    b.downT += dt;
    const u = Math.min(1, b.downT / 0.55), out = THREE.MathUtils.clamp((b.downT - 2.2) / 0.4, 0, 1);
    if (u === 1 && !b.dent) { // it leaves its shape in the snow
      b.dent = true;
      if (this.outdoors(b.pos)) this.tracks.add(FOOT.body, b.pos.x - Math.sin(b.yaw) * 0.8, b.pos.y, b.pos.z - Math.cos(b.yaw) * 0.8, b.yaw, 0.08);
    }
    b.mesh.position.copy(b.pos);
    b.mesh.position.y += u * 0.3;
    b.mesh.rotation.x = -u * u * Math.PI / 2;
    b.mesh.scale.setScalar(Math.max(0.001, 1 - out));
    if (out >= 1) { b.mesh.visible = false; this.bolts.splash('jolly', b.pos.clone().setY(b.pos.y + 0.4), 24, 2); }
  }

  // ------------------------------------------------------------ Jolly coins
  // Where things can be placed: every cell that can be walked to (`cells`), and the way from the start
  // to the tree and to the places in the level's `coinRoute` (`route`)
  survey() {
    const n = this.nav, sp = this.def.spawn, start = new THREE.Vector3(sp[0], 0, sp[1]), cells = [], route = [];
    this.findPath(start, null, Infinity, cells, true);
    for (const e of [this.B.treeSpot, ...(this.def.coinRoute || []).map(([x, z]) => ({ x, z }))]) { const p = this.findPath(start, e, Infinity, null, true); if (p) route.push(...p); }
    const at = (c) => { const i = c % n.nx; return new THREE.Vector3(n.b[0] + (i + 0.5) * n.cs, n.H[c], n.b[1] + ((c - i) / n.nx + 0.5) * n.cs); };
    const marks = route.length ? route.filter((_, i) => i % 12 === 0) : [start];
    const some = Math.min(1, 60000 / cells.length); // plenty, even on the huge campus
    const near = shuffle(cells.filter(() => Math.random() < some)).map(at).filter((p) => marks.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 26));
    const floors = this.B.coinFloors.map((f) => ({ ...f, cells: shuffle(this.floorCells(f)) }));
    return { start, route, near, floors };
  }
  // Half the coins lead from the start along that route, the rest lie around that route;
  // B.coinFloor adds some on floors that can only be reached by lift or stairs.
  coinSpots({ route, near, floors }) {
    const out = [], N = this.def.coins ?? 14;
    const add = (p, gap) => { if (out.every((c) => Math.abs(c.y - p.y - 0.5) > 2 || Math.hypot(c.x - p.x, c.z - p.z) > gap)) out.push(new THREE.Vector3(p.x, p.y + 0.5, p.z)); };
    const step = Math.max(24, Math.floor(route.length / (N / 2)));
    for (let i = 14; i < route.length && out.length < N / 2; i += step) add(route[i], 8);
    for (const p of near) { if (out.length >= N) break; add(p, 10); }
    for (const f of floors) {
      let left = f.n;
      for (const p of f.cells) { if (!left) break; const k = out.length; add(p, 4); left -= out.length - k; }
    }
    return out;
  }
  // Health potions: a few near the way to the tree, well apart, and one on every indoor floor
  potionSpots({ start, near, floors }, coins) {
    const out = [];
    const add = (p, gap) => {
      if (coins.some((c) => c.distanceTo(p) < 2) || out.some((c) => c.distanceTo(p) < gap)) return false;
      out.push(new THREE.Vector3(p.x, p.y + 0.5, p.z));
      return true;
    };
    let left = this.def.potions ?? HEALTH.potions;
    for (const gap of [28, 12]) for (const p of near) if (left && p.distanceTo(start) > 15 && add(p, gap)) left--;
    for (const f of floors) f.cells.some((p) => add(p, 3));
    return out;
  }
  // More patrols, somewhere new each visit: beats of 8 to 16 m near the way to the tree, clear of
  // the landing place and of each other, and one more on every indoor floor.
  extraPatrols({ start, near, floors }) {
    const out = [], taken = this.B.patrols.map((p) => p[0].p), n = this.nav;
    const clear = (a, b) => { // can a bear walk straight from a to b?
      const L = Math.hypot(b.x - a.x, b.z - a.z);
      let y = null;
      for (let t = 0; t <= L; t += 0.4) {
        const k = this.navCell(a.x + (b.x - a.x) * t / L, a.z + (b.z - a.z) * t / L);
        if (k < 0 || n.ok[k] !== 1 || (y !== null && Math.abs(n.H[k] - y) > 0.4)) return false;
        y = n.H[k];
      }
      return true;
    };
    let want = this.def.extraPatrols ?? 5;
    for (const gap of [24, 17]) for (let i = 0; i < near.length && i < 3000 && want; i++) { // well apart if there is room
      const a = near[i];
      if (a.distanceTo(start) < 42 || taken.some((q) => Math.hypot(q.x - a.x, q.z - a.z) < gap)) continue;
      const b = near.slice(i + 1, i + 900).find((q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); return d > 8 && d < 16 && q.distanceTo(start) > 42 && clear(a, q); });
      if (!b) continue;
      out.push(Object.assign([{ p: a, wait: 1 }, { p: b, wait: 1 }], { y: null, size: this.B.squad }));
      taken.push(a, b); want--;
    }
    for (const f of floors) {
      const mine = this.B.patrols.filter((p) => p.y !== null && Math.abs(p.y - f.y) < 1);
      search: for (const a of f.cells.slice(0, 150)) {
        if (mine.some((p) => p.some((w) => Math.hypot(w.p.x - a.x, w.p.z - a.z) < 6))) continue;
        for (const b of f.cells) {
          const d = Math.hypot(b.x - a.x, b.z - a.z);
          if (d < 4 || d > 11 || Math.abs(a.y - b.y) > 0.1) continue;
          const dir = b.clone().sub(a).normalize(), side = new THREE.Vector3(-dir.z, 0, dir.x);
          if (![-0.45, 0, 0.45].every((o) => this.reachOf(a.clone().addScaledVector(side, o).setY(a.y + 0.5), dir, d) >= d)) continue;
          out.push(Object.assign([{ p: a, wait: 1.5 }, { p: b, wait: 1.5 }], { y: a.y, size: 2 }));
          break search;
        }
      }
    }
    return out;
  }
  // spots on an indoor floor that can be walked to from (x, z), without leaving its storey
  floorCells({ x, z, y, r }) {
    const CS = 0.6, seen = new Set(['0,0']), res = [], q = [[0, 0, this.supportAt(x, z, y + 0.1)]];
    while (q.length && seen.size < 6000) {
      const [i, j, h] = q.shift();
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di, b = j + dj, px = x + a * CS, pz = z + b * CS, key = `${a},${b}`;
        if (seen.has(key) || Math.hypot(a, b) * CS > r) continue;
        const ph = this.supportAt(px, pz, h, 0.15), moving = this.supportC?.dyn;
        if (moving || Math.abs(ph - h) > 0.5 || Math.abs(ph - y) > 0.6) continue;
        if (this.near(px - 0.3, pz - 0.3, px + 0.3, pz + 0.3).some((c) => !c.off && c.max.y > ph + P.stepUp && c.min.y < ph + P.height && touches(c, px, pz, 0.28))) continue;
        seen.add(key);
        q.push([a, b, ph]);
        res.push(new THREE.Vector3(px, ph, pz));
      }
    }
    return res;
  }

  // ------------------------------------------------------------ camera
  // How far the camera can sit from `target` along `dir` before a wall, a floor or the ground
  // (`walls`: colliders only, for looking around cheaply)
  camReach(target, dir, max, walls = false) {
    const CLEAR = 0.2; // height kept above floors, so the near plane never cuts into them
    let dist = max;
    const ex = target.x + dir.x * max, ez = target.z + dir.z * max;
    for (const c of this.near(Math.min(target.x, ex), Math.min(target.z, ez), Math.max(target.x, ex), Math.max(target.z, ez))) {
      if (c.off) continue;
      if (c.occlude) {
        const t = rayCollider(target, dir, dist, c);
        if (t !== null && t > 0) dist = Math.min(dist, Math.max(0.6, t - 0.25));
      }
      // walkable tops (floors, stairs, terraces, bridges) stop it too, even those that don't block sight
      if (dir.y < 0 && !c.tree && target.y > c.max.y) {
        const t = Math.max(0, (target.y - c.max.y - CLEAR) / -dir.y);
        if (t < dist && touches(c, target.x + dir.x * t, target.z + dir.z * t, CLEAR)) dist = t;
      }
    }
    if (walls) return dist;
    const under = (t) => { const x = target.x + dir.x * t, z = target.z + dir.z * t; return this.ground(x, z) + CLEAR > target.y + dir.y * t; };
    for (let t = 0.25; ; t += 0.25) {
      const u = Math.min(t, dist);
      if (under(u)) {
        let a = Math.max(0, u - 0.25), b = u;
        for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (under(m)) b = m; else a = m; }
        dist = a; break;
      }
      if (u >= dist) break;
    }
    return dist;
  }
  // How enclosed Fergs is: 0 in the open, 1 in a dorm room or corridor. Under a roof the camera is also
  // capped at about the average distance to the walls, so it has no reason to keep zooming in and out.
  // One compass direction is measured per frame (all of them when `all` is set).
  measureRoom(target, all) {
    const R = this.camRoom || (this.camRoom = { d: new Array(8).fill(9), i: 0, tight: 0, cap: 9, roof: false });
    for (let n = all ? 8 : 1; n > 0; n--) {
      const a = (R.i = (R.i + 1) % 8) * Math.PI / 4;
      R.d[R.i] = this.camReach(target, _dir.set(Math.sin(a), 0, Math.cos(a)), 6, true);
      if (R.i === 0 || all) R.roof = this.camReach(target, _dir.set(0, 1, 0), 9, true) < 8.9 || !!(this.def.indoor && this.def.indoor(this.pos.x, this.pos.z, this.pos.y, this) > 0.5);
    }
    const mean = R.d.reduce((p, q) => p + q, 0) / 8;
    const tight = R.roof ? THREE.MathUtils.clamp((4.6 - mean) / 1.6, 0, 1) : 0;
    return { tight, cap: tight ? THREE.MathUtils.lerp(9, Math.max(2, mean * 1.05), Math.min(1, tight * 1.6)) : 9 };
  }
  // The depth buffer can only tell far things apart if nothing is drawn right in front of the lens, so the near
  // plane is kept as far out as whatever is closest to the camera allows. Otherwise window frames, signs and
  // road markings in the distance flicker through what they are fixed to.
  fitNear() {
    const cam = this.camera, p = cam.position, most = this.state === 'intro' ? 4 : 0.7;
    let d = Math.min(most, p.y - this.ground(p.x, p.z), Math.max(0, p.distanceTo(this.pos) - 1.2));
    for (const c of this.near(p.x - d, p.z - d, p.x + d, p.z + d)) {
      const dy = Math.max(c.min.y - p.y, p.y - c.max.y, 0);
      if (dy >= d) continue;
      const q = closest(c, p.x, p.z, p.y);
      d = Math.min(d, Math.hypot(dy, q.inside ? 0 : Math.hypot(q.x - p.x, q.z - p.z)));
    }
    const near = THREE.MathUtils.clamp(d * 0.45, 0.05, 1.5);
    if (Math.abs(near / cam.near - 1) < 0.04) return;
    cam.near = near; cam.updateProjectionMatrix();
  }
  updateCamera(dt) {
    const snap = !this.camCur, ease = (rate) => (snap ? 1 : 1 - Math.exp(-rate * dt));
    if (snap) { this.camCur = new THREE.Vector3(); this.camSee = { yaw: this.camYaw, pitch: this.camPitch, dist: 0, y: this.pos.y, tight: 0, cap: 9 }; }
    const C = this.camSee, target = this.pos.clone();
    target.y += this.stepOff;
    // steps are taken one at a time; the camera glides up and down them
    C.y = THREE.MathUtils.clamp(C.y + (target.y - C.y) * ease(11), this.pos.y - 0.4, this.pos.y + 0.4);
    target.y = C.y + 0.95;
    const room = this.measureRoom(target, snap);
    C.tight += (room.tight - C.tight) * ease(3); C.cap += (room.cap - C.cap) * ease(3);
    // indoors the view tilts less, so it stays clear of the floor and the ceiling
    if (C.tight > 0.02) {
      const lo = THREE.MathUtils.lerp(-0.5, -0.05, C.tight), hi = THREE.MathUtils.lerp(1.35, 0.7, C.tight);
      this.camPitch += (THREE.MathUtils.clamp(this.camPitch, lo, hi) - this.camPitch) * ease(12);
    }
    C.yaw += (this.camYaw - C.yaw) * ease(THREE.MathUtils.lerp(30, 14, C.tight));
    C.pitch += (this.camPitch - C.pitch) * ease(THREE.MathUtils.lerp(30, 14, C.tight));
    const at = (yaw) => _dir.set(Math.sin(yaw) * Math.cos(C.pitch), Math.sin(C.pitch), Math.cos(yaw) * Math.cos(C.pitch));
    const max = Math.min(this.camDist, C.cap), hard = this.camReach(target, at(C.yaw), max);
    // Look to either side as well and start closing in before the view swings into a wall: the distance
    // may only change by `k` metres per radian turned, which turns sudden zooms into a steady glide
    const k = THREE.MathUtils.lerp(7, 1.7, C.tight);
    let want = hard;
    for (const o of FAN) {
      const give = Math.max(0, o - 0.15) * k; // the first few degrees count in full, so the easing below keeps ahead of the wall
      if (give < want) for (const side of [-1, 1]) want = Math.min(want, this.camReach(target, at(C.yaw + side * o), max, true) + give);
    }
    C.dist += (want - C.dist) * ease(want < C.dist ? 18 : THREE.MathUtils.lerp(8, 3, C.tight));
    if (C.dist > hard) C.dist = hard; // never through a wall
    this.camCur.copy(target).addScaledVector(at(C.yaw), C.dist);
    this.camera.position.copy(this.camCur);
    this.camera.lookAt(target);
  }

  // ------------------------------------------------------------ HUD
  // how close the tree is
  senseTree() {
    const d = Math.hypot(this.pos.x - this.treePos.x, this.pos.z - this.treePos.z);
    const heat = THREE.MathUtils.clamp(1 - d / 70, 0, 1);
    const sense = heat > 0.9 ? 'Burning hot!' : heat > 0.7 ? 'Hot' : heat > 0.45 ? 'Warm' : heat > 0.2 ? 'Cool' : 'Freezing cold';
    ui.setSense(sense, heat);
  }
  updateHUD() {
    ui.setPlace(this.def);
    if (this.exploring) ui.setSense(null);
    else this.senseTree();
    ui.setStats(this.game);
    ui.setControls(this.exploring ? EXPLORING : CONTROLS);
    ui.setAlert(this.anyChasing ? 0.55 + Math.sin(this.time * 10) * 0.15 : this.alertLevel * 0.3);
  }
}
