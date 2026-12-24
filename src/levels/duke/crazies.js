// The full house in Cameron: animals in Duke blue, one draw for the students by the court and one, simpler, for the
// stands. They bounce, sway and throw their arms up in the vertex shader, so thousands of them cost no work per frame.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const SHIRT = ['#0f38ac', '#0f38ac', '#0b2a86', '#1a4ad0', '#e8ebf2', '#e8ebf2', '#12151f', '#3a4458'], STANDS = [...SHIRT, '#0f38ac', '#1a4ad0', '#7d8796', '#23262e', '#8a8478', '#5b2430'], FUR = ['#8a5a34', '#c89058', '#6b4526', '#d8d2c6', '#5f6470', '#a8713c', '#3b2a20'];
// part: 0 shirt, 1 fur, 2 dark, 3 the hat, 4 its white fur. `up`: where the point goes with the arms in the air
function piece(g, part, lift) {
  const p = g.attributes.position, n = p.count, u = new Float32Array(n * 3); g.deleteAttribute('uv');
  for (let i = 0; i < n; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)]; if (lift) { const [sx, sy] = lift, dy = q[1] - sy, dx = q[0] - sx; q[0] = sx - dx * 0.6 + Math.sign(sx) * 0.03; q[1] = sy - dy * 1.05 + 0.04; q[2] += 0.05; } u.set(q, i * 3); }
  g.setAttribute('up', new THREE.BufferAttribute(u, 3)); g.setAttribute('part', new THREE.BufferAttribute(new Float32Array(n).fill(part), 1)); return g;
}
function body(fine) {
  const d = fine ? 14 : 7, e = fine ? 9 : 5, s = fine ? 8 : 5, ball = (r, x, y, z, sx = 1, sy = 1, sz = 1, a = d, b = e) => new THREE.SphereGeometry(r, a, b).scale(sx, sy, sz).translate(x, y, z), out = [];
  out.push(piece(ball(0.23, 0, 0.36, 0, 1, 1.35, 0.82), 0), piece(ball(0.19, 0, 0.83, 0, 1.03, 0.98, 0.98), 1), piece(ball(0.085, 0, 0.78, 0.155, 1.1, 0.8, 0.85, s, 4), 1));
  for (const q of [-1, 1]) {
    out.push(piece(ball(0.062, q * 0.145, 0.99, -0.01, 1, 1, 0.6, s, 4), 1), piece(ball(0.075, q * 0.25, 0.46, 0.05, 0.85, 2.1, 0.85, s, 4), 0, [q * 0.2, 0.6]), piece(ball(0.062, q * 0.27, 0.3, 0.08, 1, 1, 1, s, 4), 1, [q * 0.2, 0.6]));
    if (fine) out.push(piece(ball(0.022, q * 0.07, 0.865, 0.172, 1, 1.2, 0.7, 6, 5), 2), piece(ball(0.09, q * 0.1, 0.05, 0.03, 1, 0.6, 1.35, s, 4), 2));
  }
  if (fine) out.push(piece(ball(0.028, 0, 0.805, 0.222, 1.25, 0.8, 0.7, 6, 5), 2));
  out.push(piece(new THREE.ConeGeometry(0.15, 0.3, fine ? 12 : 6).rotateZ(-0.25).translate(0.03, 1.1, -0.02), 3), piece(new THREE.CylinderGeometry(0.165, 0.17, 0.06, fine ? 12 : 6).translate(0, 0.985, -0.02), 4), piece(ball(0.045, 0.072, 1.25, -0.02, 1, 1, 1, 6, 4), 4));
  return mergeGeometries(out.map((g) => g.toNonIndexed()));
}
// at: [x, y, z, turn, size, light 0..1]
function block(at, fine, U, rnd) {
  const n = at.length, g = body(fine), a = new Float32Array(n * 3), b = new Float32Array(n * 3), k = new Float32Array(n * 2), c = new THREE.Color(), list = fine ? SHIRT : STANDS;
  at.forEach(([, , , , , l], i) => { c.set(list[Math.floor(rnd() * list.length)]).multiplyScalar(l * (0.85 + rnd() * 0.3)).toArray(a, i * 3); c.set(FUR[Math.floor(rnd() * FUR.length)]).multiplyScalar(l * (0.8 + rnd() * 0.4)).toArray(b, i * 3); k[i * 2] = rnd() < 0.3 ? 1 : 0; k[i * 2 + 1] = l; });
  g.setAttribute('cA', new THREE.InstancedBufferAttribute(a, 3)); g.setAttribute('cB', new THREE.InstancedBufferAttribute(b, 3)); g.setAttribute('cK', new THREE.InstancedBufferAttribute(k, 2));
  const m = new THREE.MeshStandardMaterial({ roughness: 0.92 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 up, cA, cB; attribute float part; attribute vec2 cK; uniform float uT, uJoy; varying vec3 vC;')
      .replace('#include <begin_vertex>', `float f = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5) * 6.2831;
        float raise = smoothstep(0.0, 0.3, uJoy * 1.25 - f / 6.2831 * 0.8 + (f > 5.9 ? 0.25 : 0.0));
        vec3 transformed = mix(position, up, raise);
        if (part > 2.5) transformed = mix(vec3(0.0, 0.85, 0.0), transformed, cK.x);
        transformed.x += transformed.y * sin(uT * (1.6 + fract(f)) + f) * (0.03 + uJoy * 0.07);
        transformed.y += max(0.0, sin(uT * (6.5 + fract(f)) + f)) * (0.012 + uJoy * 0.3);
        vC = part < 0.5 ? cA : part < 1.5 ? cB : part < 2.5 ? vec3(0.012, 0.01, 0.01) : (part < 3.5 ? vec3(0.55, 0.02, 0.03) : vec3(0.85)) * cK.y;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vC;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * 0.16;');
  };
  const I = new THREE.InstancedMesh(g, m, n), o = new THREE.Object3D();
  at.forEach(([x, y, z, r, s], i) => { o.position.set(x, y, z); o.rotation.y = r; o.scale.setScalar(s); o.updateMatrix(); I.setMatrixAt(i, o.matrix); });
  I.computeBoundingSphere(); I.boundingSphere.radius += 2; return I;
}
export function crazies(S, near, far, rnd) {
  const U = { uT: { value: 0 }, uJoy: { value: 0 } }, crowd = new THREE.Group(); crowd.userData.keep = true;
  // in a few pieces, so that those behind the camera are not drawn
  const split = (at, fine) => { const m = new Map(); for (const p of at) { const k = p[6]; if (!m.has(k)) m.set(k, []); m.get(k).push(p); } for (const l of m.values()) crowd.add(block(l, fine, U, rnd)); };
  split(near, true); split(far, false); S.add(crowd);
  return { crowd, cheer: (t, joy) => { U.uT.value = t; U.uJoy.value = joy; } };
}
