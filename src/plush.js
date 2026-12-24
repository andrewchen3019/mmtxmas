// The plush characters: Brown Bear and Gogo of the intro, and the residents who wait by the trees. Their bodies are .glb files and their fur is a
// sample of the hair curves in the original .blend files (tools/export_characters.py). Every strand is
// drawn as one instance of a thin ribbon, bent along the strand and turned to face the camera.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { quality } from './render.js';

// Positions are in the models' own units (they are about 4 tall), Y up, facing +Z.
const CAST = {
  brownbear: {
    head: 'Head tilt', mouth: 'Snout',
    arms: [['Arm L', [-0.8, 1.85, 0.1]], ['Arm R', [0.8, 1.85, 0.1]]],
    bald: { Head: (x, y, z) => y > 0.72 && Math.hypot(x, z) < 0.62 }, // under the hat
  },
  gogo: {
    head: 'Gogo • head', mouth: 'Muzzle',
    arms: [['Left forepaw', [-0.72, 1.75, 0.35]], ['Right forepaw', [0.72, 1.75, 0.35]]],
    bald: { Crown: (x, y, z) => y > 0.72 && Math.hypot(x, z) < 0.6 },
  },
  // The residents. Their heads turn about `neck`; `jaw` opens about `hinge` and `muzzle` swells when they talk.
  // `body`: the box they fill on the floor [width, front, back], without the tail
  mewmew: { neck: [0, 2.95, -0.1], turns: ['Head • tilt'], body: [2.3, 2.5, 1.9] },
  dukebear: { neck: [0, 2.75, -0.05], turns: ['Face angle'], arms: [['Arm • paw L', [-1.25, 2.1, 0.1]], ['Arm • paw R', [1.25, 2.1, 0.1]]], body: [4.2, 1.9, 1.0] },
  biglion: { neck: [0, 1.6, 0.75], turns: ['Head pose'], jaw: 'Lower jaw • fitted chin', hinge: [0, 1.0, 1.3], body: [2.5, 2.6, 2.3] },
  pika: {
    neck: [0, 1.5, 0.7], body: [2.4, 2.4, 2.0],
    turns: ['Puff • cheeks and muzzle', 'Eye flange L', 'Eye flange R', 'Jet bead L', 'Jet bead R', 'Folded shell L', 'Folded shell R', 'Mouth hem', 'Mouth hem.001', 'Split seam', 'Meadow greens • folded felt'],
  },
};

const files = {}, loading = {};
export function loadPlush(names) {
  const base = `${import.meta.env.BASE_URL}models/`;
  const load = async (name) => {
    const [gltf, fur] = await Promise.all([
      new GLTFLoader().loadAsync(`${base}${name}.glb`),
      fetch(`${base}${name}.fur`).then((r) => { if (!r.ok) throw new Error(`${name}.fur: ${r.status}`); return r.arrayBuffer(); }),
    ]);
    files[name] = { scene: gltf.scene, fur };
  };
  return Promise.all(names.map((name) => (loading[name] ??= load(name).catch((e) => { delete loading[name]; throw e; }))));
}
export const plushReady = (name) => !!files[name];

const SEGMENTS = 3;
function ribbon() {
  const p = [], idx = [];
  for (let i = 0; i <= SEGMENTS; i++) p.push(-1, i, 0, 1, i, 0);
  for (let i = 0; i < SEGMENTS; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  return { position: new THREE.Float32BufferAttribute(p, 3), index: idx };
}

function coatMaterial(coat) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.78, metalness: 0 });
  const u = {
    furWidth: { value: coat.width }, // in model units: uFur scales it with the character
    furDark: { value: new THREE.Color().setRGB(...coat.colours[0]) },
    furLight: { value: new THREE.Color().setRGB(...coat.colours[1]) },
  };
  m.userData.fur = u;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 p0, p1, p2, p3;
        attribute vec4 root; // surface normal, random
        uniform float furWidth;
        uniform vec3 furDark, furLight;
        varying vec3 vFur;`)
      .replace('#include <beginnormal_vertex>', `
        float fi = position.y;
        vec3 fp = fi < 0.5 ? p0 : fi < 1.5 ? p1 : fi < 2.5 ? p2 : p3;
        vec3 ft = fi < 0.5 ? p1 - p0 : fi < 1.5 ? p2 - p0 : fi < 2.5 ? p3 - p1 : p3 - p2;
        // lit mostly like the skin below, so the coat shades as one soft shape
        vec3 objectNormal = normalize(root.xyz + 0.45 * normalize(ft + 1e-5));`)
      .replace('#include <begin_vertex>', `
        vec3 transformed = fp;
        float along = fi / ${SEGMENTS}.0;
        vFur = mix(furDark, furLight, clamp(along * 0.55 + root.w * 0.5 + 0.35, 0.0, 1.0)) * mix(0.42, 1.12, along);`)
      .replace('#include <project_vertex>', `
        vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
        vec3 side = cross(mvPosition.xyz, (modelViewMatrix * vec4(ft, 0.0)).xyz);
        mvPosition.xyz += normalize(side + 1e-6) * position.x * furWidth * (1.0 - 0.95 * along * along);
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFur;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vFur;');
  };
  m.customProgramCacheKey = () => 'plush-fur';
  return m;
}

// Every coat of a character: [{ part, mesh }]
function buildCoats(buf, bald = {}) {
  const n = new DataView(buf).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n)));
  const share = { high: 1, medium: 0.7, low: 0.4 }[quality.level]; // fewer, wider strands
  let at = 4 + n;
  return header.map((c) => {
    let pts = new Int16Array(buf, at, c.count * 12); at += c.count * 24;
    let roots = new Int8Array(buf, at, c.count * 4); at += c.count * 4;
    let count = c.count;
    const hide = bald[c.part];
    if (hide) {
      const keep = [], k = c.half / 32767;
      for (let i = 0; i < count; i++) if (!hide(...[0, 1, 2].map((a) => pts[i * 12 + a] * k + c.centre[a]))) keep.push(i);
      const p = new Int16Array(keep.length * 12), r = new Int8Array(keep.length * 4);
      keep.forEach((i, j) => { p.set(pts.subarray(i * 12, i * 12 + 12), j * 12); r.set(roots.subarray(i * 4, i * 4 + 4), j * 4); });
      pts = p; roots = r; count = keep.length;
    }
    const g = new THREE.InstancedBufferGeometry(), rib = ribbon();
    g.setAttribute('position', rib.position);
    g.setIndex(rib.index);
    const ib = new THREE.InstancedInterleavedBuffer(pts, 12);
    for (let k = 0; k < 4; k++) g.setAttribute(`p${k}`, new THREE.InterleavedBufferAttribute(ib, 3, k * 3, true));
    g.setAttribute('root', new THREE.InstancedBufferAttribute(roots, 4, true));
    g.instanceCount = Math.round(count * share);
    const mesh = new THREE.Mesh(g, coatMaterial({ ...c, width: c.width / Math.sqrt(share) }));
    mesh.position.fromArray(c.centre);
    mesh.scale.setScalar(c.half);
    mesh.frustumCulled = false; // the geometry is only one ribbon
    mesh.receiveShadow = true; // the body below casts the shadow
    return { part: c.part, mesh };
  });
}

// `height` in metres without a hat. userData: head, arms [their right, their left] and mouth, to animate.
export function makePlush(name, height) {
  const cast = CAST[name], { scene, fur } = files[name], coats = [];
  const g = new THREE.Group(), model = scene.clone(true);
  g.add(model);
  const part = (n) => { let f = null; model.traverse((o) => { if (!f && o.userData.name === n) f = o; }); if (!f) throw new Error(`${name} has no ${n}`); return f; };
  model.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  model.updateMatrixWorld(true);
  const s = height / new THREE.Box3().setFromObject(model).max.y;
  for (const { part: p, mesh } of buildCoats(fur, cast.bald)) {
    mesh.material.userData.fur.furWidth.value *= s; // widened in view space, so already in metres
    part(p).add(mesh);
    coats.push({ mesh, count: mesh.geometry.instanceCount, width: mesh.material.userData.fur.furWidth.value });
  }
  const pivotAt = (at, names) => {
    const pivot = new THREE.Group();
    pivot.position.fromArray(at);
    model.add(pivot);
    pivot.updateMatrixWorld(true);
    for (const n of names) pivot.attach(part(n));
    return pivot;
  };
  const arms = (cast.arms || []).map(([n, at]) => pivotAt(at, [n]));
  if (cast.neck) { // a resident
    const jaw = cast.jaw && pivotAt(cast.hinge, [cast.jaw]), neck = pivotAt(cast.neck, cast.turns);
    if (jaw) neck.attach(jaw);
    model.scale.setScalar(s);
    const [w, front, back] = cast.body;
    Object.assign(g.userData, { model, neck, jaw, arms, coats, scale: s, body: { w: w * s, d: (front + back) * s, z: (front - back) / 2 * s, h: height }, look: 0 });
    return g;
  }
  model.scale.setScalar(s);
  const head = part(cast.head), mouth = part(cast.mouth);
  Object.assign(g.userData, { head, mouth, arms, rest: head.rotation.clone(), headY: head.position.y, scale: s });
  return g;
}

// Breathe, look around and, while `talk` is above 0, nod and move the mouth. `arms`: how far each is raised.
export function animatePlush(p, t, talk, arms = [0, 0], swing = 1) {
  const { head, mouth, rest, headY } = p.userData;
  const syllable = Math.abs(Math.sin(t * 9.5)) * (0.6 + 0.4 * Math.sin(t * 3.7)) * talk;
  head.position.y = headY + Math.sin(t * 1.7) * 0.012 + syllable * 0.035;
  head.rotation.set(rest.x + Math.sin(t * 4.3) * 0.045 * talk + syllable * 0.03, rest.y + Math.sin(t * 0.9) * 0.07, rest.z + Math.sin(t * 1.3) * 0.03 + Math.sin(t * 3.1) * 0.04 * talk);
  mouth.scale.set(1 - syllable * 0.03, 1 + syllable * 0.13, 1 + syllable * 0.04);
  p.userData.arms.forEach((a, i) => {
    const side = i ? 1 : -1, up = arms[i] || 0;
    a.rotation.x = -up * swing + Math.sin(t * 5 + i * 2) * 0.09 * talk;
    a.rotation.z = side * (up * 0.35 + (up > 0.9 ? Math.sin(t * 9) * 0.22 : 0));
  });
}

// A resident breathes, turns its head by up to `look` radians towards Fergs, nods while it talks (`talk` 0 to 1)
// and hops when it is happy (`joy` 0 to 1).
export function animateResident(p, t, dt, { look = 0, talk = 0, joy = 0 } = {}) {
  const u = p.userData, { model, neck, jaw, arms, scale } = u;
  u.look += (THREE.MathUtils.clamp(look, -0.6, 0.6) - u.look) * (1 - Math.exp(-dt * 4));
  const syllable = Math.abs(Math.sin(t * 9.5)) * (0.6 + 0.4 * Math.sin(t * 3.7)) * talk, hop = Math.abs(Math.sin(t * 7)) * joy, breath = Math.sin(t * 1.7) * 0.008;
  model.position.y = hop * 0.14;
  model.scale.set(scale * (1 - breath * 0.5 - hop * 0.02), scale * (1 + breath + hop * 0.04), scale * (1 - breath * 0.5 - hop * 0.02));
  neck.rotation.set(Math.sin(t * 0.8) * 0.02 + syllable * 0.07, u.look + Math.sin(t * 0.6) * 0.04, Math.sin(t * 0.9) * 0.03 + Math.sin(t * 3.1) * 0.05 * talk);
  if (jaw) jaw.rotation.x = syllable * 0.2;
  arms.forEach((a, i) => { a.rotation.z = (i ? 1 : -1) * (Math.sin(t * 9) * 0.12 + 0.12) * Math.max(talk * 0.7, joy); });
}
// From far away fewer, wider strands do. `d`: metres to the camera
export function thinPlush(p, d) {
  const k = THREE.MathUtils.clamp(1.25 - d / 20, 0.3, 1);
  if (Math.abs(k - (p.userData.thin || 0)) < 0.04) return;
  p.userData.thin = k;
  for (const { mesh, count, width } of p.userData.coats) { mesh.geometry.instanceCount = Math.ceil(count * k); mesh.material.userData.fur.furWidth.value = width / Math.sqrt(k); }
}

// Duke Bear is sewn sitting down. For basketball he gets hips and shoulders: `stand(p, k)` raises him from the floor
// (k 0) onto his feet (1) with his legs swung by `step`; `aimArm` points an arm and stretches it, as plush will.
const UP_Y = new THREE.Vector3(0, 1, 0), RAISE = 1.12;
export function rigStanding(p) {
  const u = p.userData, { model } = u, find = (n) => { let f = null; model.traverse((o) => { if (!f && o.userData.name === n) f = o; }); return f; };
  for (const a of u.arms) { a.rotation.set(0, 0, 0); for (const c of [...a.children]) model.attach(c); model.remove(a); }
  u.arms = []; // animateResident leaves them alone from here on
  // outer: placed at the joint and turned; inner: lays the limb along +Y, so that the outer one can stretch it
  const joint = (at, dir, names) => {
    const outer = new THREE.Group(), inner = new THREE.Group(), hold = new THREE.Group(), rest = new THREE.Vector3(...dir).normalize();
    outer.position.set(...at); hold.position.set(-at[0], -at[1], -at[2]); inner.quaternion.setFromUnitVectors(rest, UP_Y); outer.quaternion.setFromUnitVectors(UP_Y, rest);
    model.add(outer); outer.add(inner); inner.add(hold); for (const n of names) { const o = find(n); if (o) hold.add(o); }
    return { outer, rest, dir: rest.clone(), long: 1 };
  };
  const side = (n, s) => ({
    arm: joint([s * 0.72, 2.02, 0.05], [s * 1.1, -0.12, 0.6], [`Arm • paw ${n}`, `Gathered sleeve ${n}`, `Cuff roll ${n}`, `Cuff seam ${n}`]),
    leg: joint([s * 0.5, 0.72, 0.1], [s * 1.2, 0.08, 1.5], [`Boot • leg ${n}`, `Boot • plush rim ${n}`, `Sole • biscuit ${n}`]),
  });
  const L = side('L', -1), R = side('R', 1);
  u.rig = { arms: [L.arm, R.arm], legs: [L.leg, R.leg] };
}
const dirV = new THREE.Vector3();
export function stand(p, k, step = 0, phase = 0) {
  const u = p.userData; u.model.position.y += k * RAISE * u.scale;
  u.rig.legs.forEach((l, i) => {
    const a = Math.sin(phase + i * Math.PI) * 0.6 * step; dirV.set((i ? 1 : -1) * 0.13, -Math.cos(a), Math.sin(a)).normalize();
    l.dir.copy(l.rest).lerp(dirV, k).normalize(); l.outer.quaternion.setFromUnitVectors(UP_Y, l.dir);
  });
}
// arm 1 is on his left. `dir` in his own space (+Z ahead); `ease` 0 to 1: how much of the way it goes in this frame
export function aimArm(p, i, dir, long, ease) {
  const a = p.userData.rig.arms[i]; a.dir.lerp(dirV.copy(dir).normalize(), ease); if (a.dir.lengthSq() < 0.01) a.dir.copy(a.rest); a.dir.normalize(); a.long += (long - a.long) * ease;
  a.outer.quaternion.setFromUnitVectors(UP_Y, a.dir); a.outer.scale.set(1, a.long, 1);
}
