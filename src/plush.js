// The plush characters of the intro: Brown Bear and Gogo. Their bodies are .glb files and their fur is a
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
};

const files = {};
export function loadPlush() {
  const base = `${import.meta.env.BASE_URL}models/`;
  return Promise.all(Object.keys(CAST).map(async (name) => {
    const [gltf, fur] = await Promise.all([
      new GLTFLoader().loadAsync(`${base}${name}.glb`),
      fetch(`${base}${name}.fur`).then((r) => { if (!r.ok) throw new Error(`${name}.fur: ${r.status}`); return r.arrayBuffer(); }),
    ]);
    files[name] = { scene: gltf.scene, fur };
  }));
}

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
function buildCoats(buf, bald) {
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
  const cast = CAST[name], { scene, fur } = files[name];
  const g = new THREE.Group(), model = scene.clone(true);
  g.add(model);
  const part = (n) => { let f = null; model.traverse((o) => { if (!f && o.userData.name === n) f = o; }); if (!f) throw new Error(`${name} has no ${n}`); return f; };
  model.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  model.updateMatrixWorld(true);
  const s = height / new THREE.Box3().setFromObject(model).max.y;
  for (const { part: p, mesh } of buildCoats(fur, cast.bald)) {
    mesh.material.userData.fur.furWidth.value *= s; // widened in view space, so already in metres
    part(p).add(mesh);
  }
  const arms = cast.arms.map(([n, at]) => {
    const pivot = new THREE.Group();
    pivot.position.fromArray(at);
    model.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(part(n));
    return pivot;
  });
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
