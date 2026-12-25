// The ending: every present is delivered, and everybody celebrates round a Christmas tree in the snow, even
// Gogo and his Bear Soldiers. The main loop runs it like any other mode of the game.
import * as THREE from 'three';
import { makeFergs, makeSleigh, makeSantaHat, makeBearGuard, makeChristmasTree, makePresent } from './models.js';
import { loadPlush, makePlush, plushReady, animatePlush, animateResident, thinPlush } from './plush.js';
import { RESIDENTS } from './residents.js';
import { box, garland, candyCane, snowfall, confetti, spot, lamp, roomLight } from './intro.js';
import { makeConifer } from './flora.js';
import { makeSky } from './sky.js';
import { surface } from './materials.js';
import { fbm } from './noise.js';
import { mergeStatic } from './merge.js';
import { Pipeline } from './render.js';
import { ui } from './ui.js';
import { audio } from './audio.js';

// whoever can't be loaded is missed, but the party goes on
export const loadEnding = () => Promise.allSettled(['brownbear', 'gogo', ...Object.keys(RESIDENTS)].map((n) => loadPlush([n])));

// where they stand: x, z. The camera looks from +z
const GUESTS = { mewmew: [-2.75, -0.35], dukebear: [-1.45, 0.45], pika: [1.35, 0.5], biglion: [2.75, -0.35] };
const HOSTS = {
  brownbear: { at: [-1.05, -1.25], height: 1.6, hat: [1.4, [0.02, 0.72, -0.02], [-0.12, 0, 0.06]] },
  gogo: { at: [1.1, -1.3], height: 1.85, hat: [1.5, [0, 0.62, -0.1], [-0.14, 0, -0.1], { velvet: '#1f8a35', trim: '#e9e2c8' }] },
};
const SOLDIERS = [[-4.3, -1.5], [-3.3, -2.3], [-5.2, -2.6], [4.3, -1.5], [3.3, -2.3], [5.2, -2.6]];

export class Ending {
  cutscene = true; // the main loop leaves the mouse free
  constructor(renderer) {
    this.t = 0;
    this.live = [];  // run every frame: f(t, dt)
    this.camera = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.05, 400);
    this.scene = new THREE.Scene();
    this.build(renderer);
    this.pipeline = new Pipeline(renderer, this.scene, this.camera, { exposure: 1.15, bloom: 0.4, aoRadius: 0.5 });
    this.place();
    audio.scene({ key: 'ending', rooms: ['open'], out: [['wind_low', 0.2, { gust: [0.4, 1], every: 4 }]], sounds: ['jingle'], events: [{ every: [3, 7], run: () => audio.play('jingle', { vol: 0.15, wet: 0.4 }) }] });
    audio.startMusic('sleigh');
    audio.success();
  }

  build(renderer) {
    const s = this.scene, still = new THREE.Group(), add = (...o) => still.add(...o);
    const moving = (o) => { s.add(o); if (o.userData.update) this.live.push(o.userData.update); return o; };
    s.add(still);
    const moonDir = new THREE.Vector3(-0.5, 0.42, -0.76).normalize();
    const sky = makeSky({ horizon: '#22335c', zenith: '#050a1c', moonDir, ground: '#22335c', milky: 0.8, stars: 1.4 });
    s.add(sky);
    this.live.push((t) => sky.userData.update(t));
    s.fog = new THREE.FogExp2('#22335c', 0.02);

    // the clearing in the forest
    const ring = new THREE.RingGeometry(0.01, 90, 160, 120).rotateX(-Math.PI / 2), p = ring.attributes.position;
    for (let i = 0; i < p.count; i++) {
      // even where the party is, humps and banks towards the trees; rings close together in the middle
      const r0 = Math.hypot(p.getX(i), p.getZ(i)), k = (r0 / 90) ** 1.5, x = p.getX(i) * k, z = p.getZ(i) * k, r = r0 * k, bank = THREE.MathUtils.smoothstep(r, 5.5, 12);
      p.setXYZ(i, x, 0.035 * fbm(x * 0.9 + 3, z * 0.9 + 8) * THREE.MathUtils.smoothstep(r, 0.6, 3) - 0.02 + bank * 0.55 * (fbm(x * 0.17 + 5, z * 0.17 + 2) + 0.12), z);
    }
    ring.computeVertexNormals();
    const ground = new THREE.Mesh(ring, surface('snow', { scale: 2.2, normal: 1.6, color: '#c3cede', sparkle: 1 }));
    ground.receiveShadow = true;
    s.add(ground);
    for (let i = 0; i < 46; i++) {
      const a = Math.PI + (i / 45) * Math.PI, r = 9.5 + ((i * 7) % 5) * 1.9, c = makeConifer(3.6 + ((i * 5) % 7) * 0.55, { variant: i });
      c.position.set(Math.cos(a) * r * 1.25, 0, Math.sin(a) * r);
      c.rotation.y = i * 2.1;
      s.add(c);
    }

    const tree = makeChristmasTree(4.3);
    tree.position.set(0, 0, -3.3);
    s.add(tree);
    this.live.push((t) => { tree.userData.star.rotation.y = t * 1.2; tree.userData.light.intensity = 14 + Math.sin(t * 5) * 2; });
    [[-1.5, -2.7, 0.5], [-0.75, -2.2, 0.36], [0.1, -2.1, 0.44], [1.6, -2.75, 0.55], [-2.1, -3.3, 0.6], [2.2, -3.3, 0.5], [-0.75, 0.95, 0.3], [0.72, 1.0, 0.26], [-3.6, 0.35, 0.4], [3.65, 0.3, 0.44]].forEach(([x, z, size], i) => {
      const p = makePresent(size, i);
      p.position.set(x, 0, z);
      p.rotation.y = i * 1.3;
      add(p);
    });
    for (const x of [-4.4, 4.4]) { const c = candyCane(1.7); c.position.set(x, 0, 0.1); c.rotation.y = x < 0 ? Math.PI : 0; add(c); }
    const post = surface('oakgrain', { color: '#6b4630', object: true, scale: 1 });
    for (const x of [-6, 6]) for (const z of [-3.6, 0.6]) add(box(0.12, 3.4, 0.12, post, x, 1.7, z));
    for (const x of [-6, 6]) moving(garland([[x, 3.35, 0.6], [x, 3.35, -3.6], [0, 4.0, -3.3]], { sag: 0.45, thick: 0.1 }));
    const sleigh = makeSleigh(3);
    sleigh.position.set(-5.6, 0, -4.6);
    sleigh.rotation.y = 0.9;
    s.add(sleigh);

    // the party. Everybody hops in their own time
    const face = (o, x, z) => { o.position.set(x, 0, z); o.rotation.y = Math.atan2(-x * 0.45, 7 - z); s.add(o); };
    const fergs = makeFergs(0.95), F = fergs.userData.limbs;
    face(fergs, 0, 0.55);
    this.live.push((t) => {
      const hop = Math.abs(Math.sin(t * 5));
      fergs.position.y = hop * 0.22;
      fergs.rotation.z = Math.sin(t * 5) * 0.07;
      if (F.armL) F.armL.rotation.z = 1.35 + Math.sin(t * 10) * 0.25;
      if (F.armR) F.armR.rotation.z = -1.35 - Math.sin(t * 10) * 0.25;
      if (F.legL) F.legL.rotation.x = -hop * 0.35;
      if (F.legR) F.legR.rotation.x = hop * 0.35;
    });
    Object.entries(GUESTS).forEach(([who, at], i) => {
      if (!plushReady(who)) return;
      const p = makePlush(who, RESIDENTS[who].height);
      face(p, ...at);
      thinPlush(p, 8);
      this.live.push((t, dt) => animateResident(p, t * 0.8 + i * 1.7, dt, { look: Math.sin(t * 0.7 + i * 2) * 0.35, talk: Math.max(0, Math.sin(t * 0.9 + i * 1.6)) * 0.7, joy: 0.55 + 0.45 * Math.sin(t * 0.6 + i * 2.4) }));
    });
    Object.entries(HOSTS).forEach(([who, h], i) => {
      if (!plushReady(who)) return;
      const p = makePlush(who, h.height), [size, at, turn, look] = h.hat, hat = makeSantaHat(size, look);
      hat.position.set(...at); hat.rotation.set(...turn);
      p.userData.head.add(hat);
      face(p, ...h.at);
      this.live.push((t) => {
        const u = t + i * 1.9;
        p.position.y = Math.abs(Math.sin(u * 3.4)) * 0.09;
        p.rotation.z = Math.sin(u * 3.4) * 0.04;
        animatePlush(p, u, 0.6, [1.9, 1.9]);
      });
    });
    // no more guns: each soldier brings a present
    SOLDIERS.forEach(([x, z], i) => {
      const b = makeBearGuard(), u = b.userData, gift = makePresent(0.34, i);
      u.gun.visible = false;
      gift.position.set(0, 0.84, 0.52);
      u.body.add(gift);
      face(b, x, z);
      this.live.push((t) => {
        const beat = t * 5 + i * 0.9;
        u.legs[0].rotation.x = Math.max(0, Math.sin(beat)) * -0.5; u.legs[1].rotation.x = Math.max(0, -Math.sin(beat)) * -0.5;
        u.body.position.y = Math.abs(Math.sin(beat)) * 0.07;
        u.body.rotation.z = Math.sin(beat) * 0.07;
        u.head.rotation.z = Math.sin(beat * 0.5) * 0.14;
      });
    });

    moving(snowfall(700, 0.06, [18, 8, 14], 0.45));
    moving(confetti(260, 9, 4, true));
    mergeStatic(still);

    s.environment = roomLight(renderer);
    s.environmentIntensity = 0.22;
    s.add(new THREE.HemisphereLight('#8fa6e8', '#5a4a5a', 0.6));
    const moon = new THREE.DirectionalLight('#a9c0ff', 0.9);
    moon.position.copy(moonDir).multiplyScalar(40);
    s.add(moon);
    spot(s, '#ffe2b8', 95, [5.4, 4.2, 6.2], [0, 0.9, -0.6], { angle: 0.72, shadow: true });
    spot(s, '#ffc890', 34, [-5.6, 3.2, 5.2], [-0.5, 1, -0.6], { angle: 0.75 });
    spot(s, '#ffd9a0', 90, [0, 4.2, 2.5], [0, 2.3, -3.3], { angle: 0.6 }); // on the tree
    for (const x of [-5.6, 5.6]) lamp(s, '#ffb060', 12, [x, 2.6, -1.4], 8);
  }

  place() {
    const c = this.camera, in_ = 1 - Math.exp(-this.t * 0.45), fov = Math.min(95, THREE.MathUtils.radToDeg(2 * Math.atan(0.364 * Math.max(1, 1.6 / c.aspect)))); // keep the width on tall screens
    if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); }
    c.position.set(Math.sin(this.t * 0.16) * 0.9, 2.5 - in_ * 0.3, 11 - in_ * 2.6);
    c.lookAt(0, 2.05, -0.8);
    audio.listen(c.position, c.getWorldDirection(new THREE.Vector3()));
  }
  update(dt) {
    this.t += dt;
    for (const f of this.live) f(this.t, dt);
    this.place();
  }
  exit() {
    ui.ending(null);
    audio.stopMusic(); audio.stopScene();
    this.pipeline.destroy();
    // free the graphics memory; anything the game still uses is simply uploaded again
    this.scene.traverse((o) => { o.geometry?.dispose(); o.shadow?.dispose?.(); });
  }
}
