// Pika's sled run: once the present is under the tree, Fergs has to ride a sled down the mountain to where the Mew Mew
// sleigh is parked. A mode of the game of its own, run by the main loop. The slope and the sliding are in course.js.
import * as THREE from 'three';
import { Builder } from '../../builder.js';
import { makeFergs, makeSleigh, glow, mat } from '../../models.js';
import { surface, rockGeometry, sparkTexture, trackUniforms } from '../../materials.js';
import { makeConifer } from '../../flora.js';
import { makeSky, skyEnvironment } from '../../sky.js';
import { fbm } from '../../noise.js';
import { mergeStatic } from '../../merge.js';
import { Weather } from '../../weather.js';
import { Pipeline } from '../../render.js';
import { Coins, HEALTH, JOLLY } from '../../jolly.js';
import { input as k } from '../../input.js';
import { ui, COMMON_CONTROLS } from '../../ui.js';
import { audio } from '../../audio.js';
import { Kit } from '../balintore/kit.js';
import { buildExterior } from '../balintore/exterior.js';
import { makeSled, makeArch, makeRamp } from './model.js';
import { Sled, height, surfaceAt, middle, bearing, THINGS, RAMPS, COINS, RAMP, LOG, HALF, TOP, PLAT, START, FINISH, REST } from './course.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const CONTROLS = [['A D', 'Steer (or the arrow keys)'], ['W', 'Lean forward: faster'], ['S', 'Brake'], ['Space', 'Hop, over a log'], ['Q', 'Back to the sleigh'], ...COMMON_CONTROLS];
const PLACE = {
  title: 'Down the mountain', briefing: 'Ride the sled down the mountain to the Mew Mew sleigh.',
  details: '<p>Keep between the lanterns. Steer past the <b>trees</b> and <b>rocks</b>, and hop over the <b>logs</b> with <kbd>Space</kbd>: every crash costs health. The <b>ramps</b> are fun, and the snowmen don\'t mind.</p>',
};
const clock = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
const SPRAY = 420, TRAIL = 220;

export class SledRide {
  sledding = true; // for the main loop
  constructor(renderer, game) {
    this.renderer = renderer; this.game = game; this.time = 0;
    this.entryJolly = game.jolly;
    trackUniforms.trkOn.value = 0; // no footprints left over from the castle
    this.camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.1, 1400);
    this.scene = new THREE.Scene();
    this.sled = new Sled();
    this.build();
    this.pipeline = new Pipeline(renderer, this.scene, this.camera, { exposure: 1.25 });
    this.state = 'intro';
    this.reset();
    this.sound();
    audio.startMusic('sleigh');
  }

  // ------------------------------------------------------------ the scene
  build() {
    const s = this.scene, moonDir = this.moonDir = V(0.62, 0.62, -0.35).normalize();
    this.sky = makeSky({ horizon: '#3e4c68', zenith: '#0a1226', ground: '#3e4c68', moonDir, milky: 0.5, stars: 0.8 });
    s.add(this.sky);
    s.environment = skyEnvironment(this.renderer, this.sky, '#0b0d14');
    s.fog = new THREE.FogExp2('#3e4c68', 1 / 330);
    s.add(new THREE.HemisphereLight('#94a8d4', '#3a4252', 0.65));
    const moon = this.moon = new THREE.DirectionalLight('#a9c0ff', 1.8), c = moon.shadow.camera;
    moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
    c.left = c.bottom = -42; c.right = c.top = 42; c.near = 1; c.far = 220;
    moon.shadow.bias = -0.0005; moon.shadow.normalBias = 0.04; moon.shadow.radius = 3;
    s.add(moon, moon.target);
    this.weather = new Weather(s, 36); this.weather.set('snow', 1);

    this.snow();
    this.castle();
    this.along();
    this.forest();
    this.riders();
  }

  // the slope, in stretches so that what is out of sight is not drawn
  snow() {
    const M = surface('snow', { vertexColors: true, sparkle: 0, scale: 7, normal: 0.5, slope: { name: 'rock', range: [0.36, 0.46], tint: '#b0b0b8', scale: 6 } });
    const side = [16, 19, 23, 28, 34, 41, 50, 61, 75, 92, 114, 140, 172, 212, 260, 320, 390, 480], U = [...side.map((a) => -a).reverse(), ...Array.from({ length: 29 }, (_, i) => i - 14), ...side], rows = [];
    for (let z = -200; z < -80; z += 6) rows.push(z);
    for (let z = -80; z < 1520; z += 1.5) rows.push(z);
    for (let z = 1520; z <= 2000; z += 10) rows.push(z);
    const nu = U.length, white = new THREE.Color('#ffffff'), blue = new THREE.Color('#d6e2f4'), run = new THREE.Color('#b9c9e2'), col = new THREE.Color();
    // one row further on either side, for normals without seams
    const all = rows.map((z) => U.map((u) => { const x = middle(z) + u; return [x, height(x, z), z]; }));
    for (let a = 0; a < rows.length - 1; a += 70) {
      const n = Math.min(71, rows.length - a), pos = new Float32Array(n * nu * 3), nor = new Float32Array(n * nu * 3), cols = new Float32Array(n * nu * 3), idx = [], e1 = V(), e2 = V();
      for (let j = 0; j < n; j++) for (let i = 0; i < nu; i++) {
        const r = a + j, q = (j * nu + i) * 3, p = all[r][i], l = all[r][Math.max(0, i - 1)], o = all[r][Math.min(nu - 1, i + 1)], b = all[Math.max(0, r - 1)][i], f = all[Math.min(rows.length - 1, r + 1)][i];
        pos.set(p, q);
        e1.set(f[0] - b[0], f[1] - b[1], f[2] - b[2]).cross(e2.set(o[0] - l[0], o[1] - l[1], o[2] - l[2])).normalize().toArray(nor, q);
        // the run is groomed: a little darker than the drifts, with a ragged edge
        const on = 1 - THREE.MathUtils.smoothstep(Math.abs(U[i]) + fbm(p[0] * 0.4, p[2] * 0.4, 2, 4) * 2, HALF - 1.5, HALF + 1);
        col.copy(white).lerp(blue, THREE.MathUtils.clamp(fbm(p[0] * 0.03, p[2] * 0.03, 3, 2) * 0.8 + 0.4, 0, 1) * 0.6);
        if (p[2] > 25) col.lerp(run, on * 0.8);
        col.toArray(cols, q);
        if (j < n - 1 && i < nu - 1) { const v = j * nu + i; idx.push(v, v + nu, v + 1, v + 1, v + nu, v + nu + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.setIndex(idx);
      const m = new THREE.Mesh(g, M); m.receiveShadow = true; this.scene.add(m);
    }
  }

  // Pika's Castle at the top, from the outside, with the gate Fergs comes out of
  castle() {
    const s = new THREE.Group(), B = new Builder();
    B.scene = s; B.terrainFn = height;
    try { const K = new Kit(B, 8, TOP, -32); buildExterior(K); K.flush(); } catch (e) { console.error('The castle could not be built:', e); }
    const lights = []; s.traverse((o) => { if (o.isLight) lights.push(o); });
    for (const l of lights) l.parent.remove(l); // too many for a slope they don't light
    const stone = surface('balintore', { snow: 1.0, sparkle: 0.5 }), cope = surface('sandstone', { snow: 1.1, sparkle: 0.5 });
    const box = (x, y, z, w, h, d, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, TOP + y + h / 2, z); o.castShadow = o.receiveShadow = true; s.add(o); };
    for (const [x, w] of [[-15, 24], [9.4, 4.8]]) { box(x, 0, -10, w, 1, 0.55, stone); box(x, 1, -10, w + 0.14, 0.14, 0.7, cope); }
    for (const x of [-3, 7]) { box(x, 0, -10, 0.95, 2.5, 0.95, stone); box(x, 2.5, -10, 1.2, 0.2, 1.2, cope); }
    this.scene.add(s);
  }

  // lanterns, ramps, whatever is in the way, the arch and the Mew Mew sleigh at the end
  along() {
    const still = new THREE.Group(), S = this.scene, at = (o, x, z, y = height(x, z), turn = 0) => { o.position.set(x, y, z); o.rotation.y = turn; still.add(o); return o; };
    S.add(still);
    // orange-and-black poles with a lantern on top, both sides of the run
    const n = Math.floor((FINISH - 30) / 14) * 2, pole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 6).translate(0, 0.75, 0), mat('#ff7a1a', { roughness: 0.7 }), n), cap = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 10, 8).translate(0, 1.58, 0), glow('#ffd28a', 6), n), M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) { const z = 34 + (i >> 1) * 14, x = middle(z) + (i % 2 ? 1 : -1) * (HALF + 0.8); M.makeTranslation(x, height(x, z) - 0.1, z); pole.setMatrixAt(i, M); cap.setMatrixAt(i, M); }
    pole.frustumCulled = cap.frustumCulled = false; pole.castShadow = true; S.add(pole, cap);

    const rockM = surface('rock', { snow: 1.1, sparkle: 1, scale: 3 }), bark = surface('bark', { scale: 0.5 }), powder = surface('snow', { object: true, scale: 1.2, sparkle: 1 });
    this.men = new Map();
    THINGS.forEach((t, i) => {
      if (t.kind === 'tree') at(makeConifer(t.size, { variant: i, width: 0.85 }), t.x, t.z, t.y - 0.2, t.turn);
      else if (t.kind === 'rock') { const r = new THREE.Mesh(rockGeometry(i % 6), rockM); r.scale.set(t.size, t.size * 0.9, t.size); r.castShadow = r.receiveShadow = true; at(r, t.x, t.z, t.y + 0.1, t.turn); }
      else if (t.kind === 'log') {
        const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(LOG.r, LOG.r * 0.9, LOG.half * 2, 14).rotateZ(Math.PI / 2), bark), b = new THREE.Mesh(new THREE.CylinderGeometry(LOG.r * 0.7, LOG.r * 0.6, LOG.half * 1.85, 10).rotateZ(Math.PI / 2), powder);
        a.position.y = LOG.r * 0.8; b.position.y = LOG.r * 1.25; a.castShadow = a.receiveShadow = b.receiveShadow = true; g.add(a, b); at(g, t.x, t.z, t.y, t.turn);
      } else { // a snowman, which can burst
        const B = { scene: S, colliders: [] }, m = Builder.prototype.snowman.call(B, t.x, t.z, t.y); m.rotation.y = bearing(t.z) + Math.PI; this.men.set(t, m);
      }
    });
    for (const R of RAMPS) { const g = makeRamp(RAMP.len, RAMP.half, RAMP.h), z = R.z + RAMP.len / 2, L = RAMP.len / 2, s = Math.sin(R.turn), c = Math.cos(R.turn), y0 = height(R.x - s * L, z - c * L), y1 = height(R.x + s * L, z + c * L); at(g, R.x - s * L, z - c * L, y0, R.turn); g.rotation.order = 'YXZ'; g.rotation.x = -Math.atan2(y1 - y0, RAMP.len); }
    at(makeArch(HALF * 2 + 3), middle(FINISH), FINISH);
    const big = makeSleigh(4); at(big, middle(REST) + 5, REST + 5, undefined, -0.7);
    // two lamps to see it by
    for (const x of [-HALF - 2, HALF + 2]) { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 3.4, 8), mat('#1c2024', { roughness: 0.6 })), l = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), glow('#ffd28a', 6)); p.position.y = 1.7; l.position.y = 3.5; g.add(p, l); at(g, middle(REST) + x, REST + 2); }
    const l = new THREE.PointLight('#ffcf80', 60, 40, 1.4); l.position.set(middle(REST) + 1, height(middle(REST), REST) + 4.5, REST + 1); S.add(l);
    mergeStatic(still);

    this.coins = new Coins(S, COINS.length, { radius: 0.32, halo: 1.6, reach: 1.7, reachY: 1.8 });
    this.coins.set(COINS);
  }

  // firs on both flanks, as instances
  forest() {
    let q = 77; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, sets = new Map(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = V(0, 1, 0);
    for (let i = 0; i < 2600; i++) {
      const z = 70 + rnd() * 1560, past = z > FINISH + 15, u = (rnd() < 0.5 ? -1 : 1) * (HALF + 4 + 105 * rnd() ** 1.7), x = middle(z) + (past && z < REST + 25 ? u * 1.6 : u), y = height(x, z);
      if (rnd() > THREE.MathUtils.smoothstep(z, 40, 420) * 0.75 + 0.12) continue; // thin at the top
      if (Math.hypot(height(x + 1, z) - y, height(x, z + 1) - y) > 0.95 || past && z < REST + 25 && Math.abs(u) < 14) continue;
      const h = 5 + rnd() * 6, key = `${i % 4},${Math.floor(z / 130)}`;
      if (!sets.has(key)) sets.set(key, []);
      sets.get(key).push(M.compose(V(x, y - 0.25, z), Q.setFromAxisAngle(up, rnd() * 6.28), V(h * 0.85, h, h * 0.85)).clone());
    }
    for (const [key, list] of sets) {
      for (const part of makeConifer(1, { variant: +key[0] }).children) {
        const m = new THREE.InstancedMesh(part.geometry, part.material, list.length); list.forEach((a, i) => m.setMatrixAt(i, a));
        m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); this.scene.add(m);
      }
    }
  }

  riders() {
    const s = this.scene;
    this.rig = new THREE.Group(); this.rig.rotation.order = 'YXZ'; s.add(this.rig);
    this.rig.add(makeSled());
    const f = this.fergs = makeFergs(0.9), L = f.userData.limbs;
    f.position.set(0, 0.05, -0.16); f.rotation.x = -0.2; // sitting, his feet against the bar
    for (const l of ['legL', 'legR']) if (L[l]) L[l].rotation.x = -1.3;
    for (const [a, side] of [['armL', 1], ['armR', -1]]) if (L[a]) L[a].rotation.set(-1.0, -side * 0.5, 0);
    this.rig.add(f);
    this.lamp = new THREE.PointLight('#ffcf80', 16, 16, 1.4); this.lamp.position.set(0, 1.3, 1.6); this.rig.add(this.lamp);

    // powder thrown up by the runners
    const pt = new THREE.BufferGeometry(); this.dust = { p: new Float32Array(SPRAY * 3).fill(-1e5), v: new Float32Array(SPRAY * 3), life: new Float32Array(SPRAY), i: 0 };
    pt.setAttribute('position', new THREE.BufferAttribute(this.dust.p, 3).setUsage(THREE.DynamicDrawUsage));
    this.spray = new THREE.Points(pt, new THREE.PointsMaterial({ color: '#dfe9ff', size: 0.2, map: sparkTexture(), transparent: true, opacity: 0.45, depthWrite: false })); this.spray.frustumCulled = false; s.add(this.spray);
    // the two lines it leaves in the snow
    const tr = new THREE.BufferGeometry(), idx = []; this.line = { p: new Float32Array(TRAIL * 8 * 3), pts: [] };
    for (let i = 0; i < TRAIL - 1; i++) for (const o of [0, 2]) { const a = i * 4 + o, b = a + 4; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    tr.setAttribute('position', new THREE.BufferAttribute(this.line.p.subarray(0, TRAIL * 12), 3).setUsage(THREE.DynamicDrawUsage)); tr.setIndex(idx); tr.setDrawRange(0, 0);
    this.trail = new THREE.Mesh(tr, new THREE.MeshBasicMaterial({ color: '#4d6288', transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); this.trail.frustumCulled = false; s.add(this.trail);
  }

  // ------------------------------------------------------------ the ride
  reset() {
    this.sled.reset();
    this.game.health = HEALTH.max;
    this.coins.reset(); this.got = 0;
    this.lean = this.shake = this.pitch = this.squash = this.endT = 0; this.cam = null;
    for (const m of this.men.values()) m.visible = true;
    this.dust.life.fill(0); this.dust.p.fill(-1e5); this.line.pts.length = 0; this.trail.geometry.setDrawRange(0, 0);
    this.pose(0);
  }
  restart() {
    this.game.jolly = Math.max(this.entryJolly, JOLLY.start);
    this.reset(); this.go();
  }
  go() {
    this.state = 'ride';
    ui.showHUD(true); ui.setSense(null); ui.setPlace(PLACE); ui.setControls(CONTROLS); ui.setPrompt(null);
    if (!this.el) { this.el = document.createElement('div'); this.el.id = 'sled'; this.el.innerHTML = '<div class="row"><span><b></b> km/h</span><span></span></div><div class="way"><u></u></div>'; document.getElementById('hud').append(this.el); }
    this.hud();
    audio.play('jingle', { vol: 0.4 });
    ui.toast('Off you go!', 1500);
  }
  hud() {
    const S = this.sled, [kmh, time] = [this.el.querySelector('b'), this.el.querySelectorAll('span')[1]];
    kmh.textContent = Math.round(S.v * 3.6); time.textContent = clock(S.time);
    this.el.querySelector('u').style.width = `${THREE.MathUtils.clamp((S.z - START.z) / (FINISH - START.z), 0, 1) * 100}%`;
    ui.setStats(this.game);
  }

  sound() {
    this.bells = V(0, 0, 0);
    audio.scene({
      key: this, rooms: ['glen'],
      out: [['wind_mid', 0.6, { gust: [0.8, 1.1], every: 2 }], ['wind_low', 0.45, { gust: [0.6, 1.1], every: 3 }], ['wind_trees', 0.2, { gust: [0.4, 1], every: 4 }]],
      emitters: [{ name: 'sleighbells', at: this.bells, vol: 0.3, ref: 4, wet: 0.4, level: () => (this.sled.grounded ? Math.min(1, this.sled.v / 18) : 0.15) }],
      sounds: ['bodyfall', 'punch', 'rustle', 'jingle', 'croak', 'creak', 'step_snow', 'splatter'],
    });
  }

  update(dt) {
    dt = Math.min(dt, 0.05); this.time += dt;
    const S = this.sled;
    if (this.state === 'ride') {
      const steer = (k.down('KeyA') || k.down('ArrowLeft') ? 1 : 0) - (k.down('KeyD') || k.down('ArrowRight') ? 1 : 0), tuck = k.down('KeyW') || k.down('ArrowUp'), brake = k.down('KeyS') || k.down('ArrowDown');
      this.steer = S.done ? 0 : steer; this.tuck = tuck && !S.done; this.brake = brake && !S.done;
      for (const e of S.step(dt, { steer, tuck, brake, hop: k.justPressed('Space') })) this.happen(e);
      this.hud();
      if (k.justPressed('KeyQ') && !S.done) { this.game.confirmLeave(); return; }
      if (S.stopped && (this.endT += dt) > 1.3) { this.state = 'over'; this.game.rideDone(this.game.finished ? null : 'mountain', `<p>Down in <b>${clock(S.time)}</b>, with ${this.got} of ${COINS.length} coins.</p>`); }
      if (this.game.health <= 0) { this.state = 'over'; audio.defeated(); this.game.died(this, 'sled'); }
    }
    this.pose(dt);
    this.powder(dt);
    this.coins.update(this.time, dt, this.state === 'ride' ? this.rig.position.clone().setY(this.rig.position.y + 0.6) : null, () => { this.got++; this.game.collectCoin(); });
    this.look(dt);
    if (window.__cam) { this.camera.position.set(...window.__cam.slice(0, 3)); this.camera.lookAt(...window.__cam.slice(3, 6)); }
    this.weather.update(dt, this.camera.position);
    this.sky.userData.update(this.time);
    // the moon's shadows follow the sled, in whole texels
    const f = V(this.rig.position.x, this.rig.position.y, this.rig.position.z + 22), snap = 84 / 2048 * 8;
    f.set(Math.round(f.x / snap) * snap, Math.round(f.y / snap) * snap, Math.round(f.z / snap) * snap);
    this.moon.target.position.copy(f); this.moon.position.copy(f).addScaledVector(this.moonDir, 100);
    this.bells.copy(this.rig.position);
    audio.listen(this.camera.position, this.camera.getWorldDirection(V()));
    if ((this.sndT = (this.sndT || 0) - dt) <= 0) { this.sndT = 0.2; const v = S.v / 25; audio.bed('wind_mid', { vol: 0.3 + v, rate: 0.8 + v * 0.4, cut: 1400 + v * 7000 }); }
  }

  happen(e) {
    const S = this.sled, at = this.rig.position;
    if (e.what === 'hop') audio.jump();
    else if (e.what === 'land') {
      this.squash = Math.min(1, e.air); this.puff(at, 10 + Math.min(40, e.hard * 4), 2 + e.hard * 0.2); audio.land('snow', Math.min(1.6, 0.6 + e.hard * 0.08));
      if (e.air > 1.2) ui.toast(e.air > 1.8 ? 'Wheeeee!' : 'Nice jump!', 1200);
    } else if (e.what === 'burst') { this.men.get(e.t).visible = false; this.puff(V(e.t.x, e.t.y + 0.9, e.t.z), 90, 5); audio.play('bodyfall', { vol: 0.5, rate: 1.3 }); audio.play('splatter', { vol: 0.3, rate: 1.3, cut: 2500 }); ui.toast('Poof!', 900); }
    else if (e.what === 'hit') {
      this.game.health = Math.max(0, this.game.health - e.cost); this.shake = 1; this.puff(at, 60, 4);
      audio.hurt(); audio.play(e.t.kind === 'tree' ? 'rustle' : 'bodyfall', { vol: 0.7 }); ui.toast('Ouch!', 1000);
    } else if (e.what === 'finish') { audio.success(); ui.toast(`Finish! ${clock(S.time)}`, 2600); }
  }

  // the sled on the snow, and Fergs leaning on it
  pose(dt) {
    const S = this.sled, r = this.rig, e = (n) => 1 - Math.exp(-dt * n), sx = Math.sin(S.yaw), sz = Math.cos(S.yaw);
    r.position.set(S.x, S.y, S.z); r.rotation.y = S.yaw;
    const nose = Math.atan2(surfaceAt(S.x + sx * 0.6, S.z + sz * 0.6) - surfaceAt(S.x - sx * 0.6, S.z - sz * 0.6), 1.2), tilt = Math.atan2(surfaceAt(S.x + sz * 0.3, S.z - sx * 0.3) - surfaceAt(S.x - sz * 0.3, S.z + sx * 0.3), 0.6);
    const pitch = S.grounded ? nose : THREE.MathUtils.clamp(Math.atan2(S.vy, S.v) * 0.7 + 0.08, -0.6, 0.5);
    this.pitch = dt ? this.pitch + (pitch - this.pitch) * e(S.grounded ? 16 : 5) : nose;
    this.lean += ((S.turn || 0) - this.lean) * e(8);
    this.shake = Math.max(0, this.shake - dt * 1.4); this.squash *= Math.exp(-dt * 6);
    r.rotation.x = -this.pitch; r.rotation.z = (S.grounded ? tilt : 0) - this.lean * 0.16 + Math.sin(this.time * 40) * this.shake * 0.12;
    const f = this.fergs, L = f.userData.limbs;
    f.rotation.x += ((this.tuck ? 0.32 : this.brake ? -0.45 : -0.2) - f.rotation.x) * e(8);
    f.rotation.z = -this.lean * 0.28; f.scale.y = 1 - this.squash * 0.22;
    const wave = S.stopped ? 1 : !S.grounded && S.air > 0.45 ? 1 : 0; // arms up!
    this.up = (this.up || 0) + (wave - (this.up || 0)) * e(9);
    for (const [a, side] of [['armL', 1], ['armR', -1]]) if (L[a]) L[a].rotation.set(-1.0 * (1 - this.up), -side * 0.5 * (1 - this.up), side * (1.7 + Math.sin(this.time * 12) * 0.25) * this.up);
    r.visible = !(S.safe && this.state === 'ride' && Math.sin(this.time * 38) > 0.55);
  }

  puff(at, n, power) {
    const d = this.dust;
    for (let j = 0; j < n; j++) {
      const i = d.i = (d.i + 1) % SPRAY, a = Math.random() * 6.28, q = Math.random() * power;
      d.p.set([at.x + Math.cos(a) * 0.3, at.y + 0.1 + Math.random() * 0.2, at.z + Math.sin(a) * 0.3], i * 3);
      d.v.set([Math.cos(a) * q + Math.sin(this.sled.yaw) * this.sled.v * 0.4, 1 + Math.random() * power * 0.8, Math.sin(a) * q + Math.cos(this.sled.yaw) * this.sled.v * 0.4], i * 3); d.life[i] = 0.5 + Math.random() * 0.6;
    }
  }
  powder(dt) {
    const S = this.sled, d = this.dust, sx = Math.sin(S.yaw), sz = Math.cos(S.yaw), riding = this.state === 'ride' && S.grounded && !S.stopped;
    if (riding) {
      const deep = Math.max(0, Math.abs(S.x - middle(S.z)) - HALF), rate = S.v * (1 + Math.abs(this.lean) * 3.2 + (this.brake ? 5 : 0) + deep * 1.5);
      for (let n = Math.min(14, Math.floor(rate * dt + Math.random())); n > 0; n--) {
        const i = d.i = (d.i + 1) % SPRAY, s = Math.random() < 0.5 ? -1 : 1, out = -Math.sign(this.lean) * Math.abs(this.lean) * 2.5 + (Math.random() - 0.5) * 1.5;
        d.p.set([S.x + sz * s * 0.27 - sx * 0.5, S.y + 0.05, S.z - sx * s * 0.27 - sz * 0.5], i * 3);
        d.v.set([sx * S.v * 0.45 + sz * out, 0.8 + Math.random() * 1.6, sz * S.v * 0.45 - sx * out], i * 3); d.life[i] = 0.35 + Math.random() * 0.5;
      }
    }
    const eye = this.camera.position;
    for (let i = 0; i < SPRAY; i++) {
      if (d.life[i] <= 0) continue;
      d.life[i] -= dt; const q = i * 3;
      // gone when it has settled, or before it fills the picture
      if (d.life[i] <= 0 || Math.hypot(d.p[q] - eye.x, d.p[q + 1] - eye.y, d.p[q + 2] - eye.z) < 1.8) { d.life[i] = 0; d.p[q + 1] = -1e5; continue; }
      d.v[q + 1] -= 5 * dt; for (let c = 0; c < 3; c++) d.p[q + c] += d.v[q + c] * dt;
    }
    this.spray.geometry.attributes.position.needsUpdate = true;
    // tracks: a pair of narrow bands, broken where it flew
    const T = this.line.pts, last = T[T.length - 1];
    if (this.state !== 'ride' || !(!last || Math.hypot(S.x - last.x, S.z - last.z) > 0.6)) return;
    T.push({ x: S.x, z: S.z, sx, sz, on: S.grounded }); if (T.length > TRAIL) T.shift();
    const P = this.line.p;
    T.forEach((p, i) => [-0.31, -0.23, 0.23, 0.31].forEach((o, j) => { const x = p.x + p.sz * o, z = p.z - p.sx * o; P[(i * 4 + j) * 3] = x; P[(i * 4 + j) * 3 + 1] = p.on ? (p[j] ??= surfaceAt(x, z) + 0.03) : -500; P[(i * 4 + j) * 3 + 2] = z; }));
    // a piece that would reach down to a point in the air is folded away
    for (let i = 0; i < T.length; i++) if (!T[i].on) { const o = T[i - 1]?.on ? i - 1 : T[i + 1]?.on ? i + 1 : -1; if (o >= 0) P.copyWithin(i * 12, o * 12, o * 12 + 12); }
    const g = this.trail.geometry; g.attributes.position.needsUpdate = true; g.setDrawRange(0, Math.max(0, T.length - 1) * 12);
  }

  // behind the sled, further back and wider as it gets faster
  look(dt) {
    const c = this.camera, S = this.sled, p = this.rig.position;
    let fov = 62;
    if (this.state === 'intro') { // Fergs ready to go, with the castle behind him
      const t = Math.min(1, this.time / 9), s = t * t * (3 - 2 * t), a = 0.75 - s * 0.5, d = 7.5 - s * 2.5;
      c.position.set(p.x + Math.sin(a) * d, p.y + 1.5 - s * 0.3, p.z + Math.cos(a) * d); c.lookAt(p.x, p.y + 2.6 - s * 0.9, p.z); c.rotateY(0.18);
    } else {
      const v = S.v / 25, yaw = S.yaw * 0.6 + bearing(S.z + 8) * 0.4, C = (this.cam ||= { yaw, y: p.y, v: 0 }), e = (n) => 1 - Math.exp(-dt * n);
      C.yaw += (yaw - C.yaw) * e(5); C.y += (p.y - C.y) * e(S.grounded ? 14 : 7); C.v += (v - C.v) * e(2);
      const back = 4.3 + C.v * 1.5, at = V(p.x - Math.sin(C.yaw) * back, 0, p.z - Math.cos(C.yaw) * back);
      at.y = Math.max(C.y + 2.5, height(at.x, at.z) + 0.8);
      if (this.shake) at.add(V(Math.random() - 0.5, Math.random() - 0.5, 0).multiplyScalar(this.shake * 0.25));
      c.position.copy(at); fov = 62 + C.v * 16;
      c.lookAt(p.x + Math.sin(C.yaw) * 6, C.y - 0.7, p.z + Math.cos(C.yaw) * 6); c.rotateZ(this.lean * 0.035);
    }
    fov = Math.min(100, fov * Math.max(1, 1 + (1.2 - c.aspect) * 0.4)); // tall screens
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
  }

  exit() {
    this.el?.remove();
    audio.stopMusic(); audio.stopScene();
    ui.setPrompt(null); ui.setPlace(null); ui.setStats(null);
    this.pipeline.destroy();
    // free the graphics memory; anything the game still uses is simply uploaded again
    this.scene.environment?.dispose();
    this.scene.traverse((o) => { o.geometry?.dispose(); o.shadow?.dispose?.(); if (o.isInstancedMesh) o.dispose(); });
  }
}
