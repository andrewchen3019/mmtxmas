// The volcano's surroundings: fractured lava boulders, loose clinker, the smoke plume and fumaroles, the
// mountain's lower flanks running down into a sea of cloud, and snowy peaks on the horizon.
import * as THREE from 'three';
import { fbm, ridged } from '../noise.js';

// ---------------------------------------------------------------- tileable noise (r: billows, g: fine)
let noiseT = null;
export function noiseTexture() {
  if (noiseT) return noiseT;
  const N = 256, data = new Uint8Array(N * N * 4);
  const layer = (cells, seed) => {
    const v = Array.from({ length: cells * cells }, (_, i) => { const s = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); });
    return (x, y) => {
      const u = (x / N) * cells, w = (y / N) * cells, i = Math.floor(u), j = Math.floor(w), f = u - i, g = w - j;
      const a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g), at = (p, q) => v[(q % cells) * cells + (p % cells)];
      return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
    };
  };
  const big = [4, 8, 16, 32, 64].map((c, i) => layer(c, i + 1)), fine = [16, 32, 64, 128].map((c, i) => layer(c, i + 11));
  const sum = (ls, x, y) => { let a = 0.5, s = 0, n = 0; for (const l of ls) { s += l(x, y) * a; n += a; a *= 0.55; } return s / n; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = (y * N + x) * 4;
    data[k] = THREE.MathUtils.clamp((sum(big, x, y) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
    data[k + 1] = THREE.MathUtils.clamp((sum(fine, x, y) - 0.5) * 1.7 + 0.5, 0, 1) * 255;
    data[k + 3] = 255;
  }
  noiseT = new THREE.DataTexture(data, N, N);
  noiseT.wrapS = noiseT.wrapT = THREE.RepeatWrapping;
  noiseT.magFilter = THREE.LinearFilter; noiseT.minFilter = THREE.LinearMipmapLinearFilter;
  noiseT.generateMipmaps = true; noiseT.needsUpdate = true;
  return noiseT;
}

// ---------------------------------------------------------------- broken basalt
// A block split along random planes, like the rubble a lava flow leaves: flat faces, sharp edges, a rough skin.
const blocks = new Map();
export function brokenRock(variant = 0, detail = 7) {
  const key = variant + ':' + detail;
  if (blocks.has(key)) return blocks.get(key);
  let s = 7919 * (variant + 3);
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const planes = Array.from({ length: 15 }, () => {
    const u = r() * 2 - 1, a = r() * Math.PI * 2, q = Math.sqrt(1 - u * u);
    return { n: new THREE.Vector3(Math.cos(a) * q, u, Math.sin(a) * q), d: 0.68 + r() * 0.34 };
  });
  const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    let d = 1.16;
    for (const c of planes) { const k = v.dot(c.n); if (k > 0.05) d = Math.min(d, c.d / k); }
    d *= 1 + Math.sin(v.x * 9 + variant) * Math.sin(v.y * 11 + 1) * Math.sin(v.z * 10 + variant * 2) * 0.045 + Math.sin(v.x * 23) * Math.sin(v.y * 21 + variant) * Math.sin(v.z * 25) * 0.02;
    v.multiplyScalar(d);
    if (v.y < -0.35) v.y = -0.35 + (v.y + 0.35) * 0.3;
    p.setXYZ(i, v.x, v.y * 0.8, v.z);
  }
  g.computeVertexNormals();
  blocks.set(key, g);
  return g;
}

// Loose clinker over the slopes (too small to collide with). place(rng) -> [x, y, z, size] or null
export function clinker(B, material, count, place) {
  let s = 4242;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
  for (let v = 0; v < 3; v++) {
    const list = [];
    for (let i = 0; i < count * 3 && list.length < count / 3; i++) { const a = place(r); if (a) list.push(a); }
    const mesh = new THREE.InstancedMesh(brokenRock(v + 10, 1), material, list.length);
    list.forEach(([x, y, z, k], i) => {
      e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
      m.compose(P.set(x, y + k * 0.15, z), q, S.set(k * (0.8 + r() * 0.5), k * (0.6 + r() * 0.4), k * (0.8 + r() * 0.5)));
      mesh.setMatrixAt(i, m);
    });
    mesh.receiveShadow = true;
    B.scene.add(mesh);
    B.animated.push(mesh); // instanced: not merged
  }
}

// ---------------------------------------------------------------- smoke and steam
// Billowing puffs that rise, spread and bend with the wind. Each is shaded like a lumpy ball: moonlight
// from the side, the lava's glow from underneath, dying away with height. vents: [{x, y, z, n, rise, spread:
// [from, to], wind, speed, ash (0 steam .. 1 ash), glow}]
// `haze`: {color, density} uniforms of a world with distance fog, `place`: an object the smoke is to stay with
export function smoke(B, vents, moonDir, { haze = null, amb = 1 } = {}) {
  const n = vents.reduce((a, v) => a + v.n, 0), A = new Float32Array(n * 4), C = new Float32Array(n * 4), D = new Float32Array(n * 4), E = new Float32Array(n * 3);
  let i = 0;
  for (const v of vents) for (let k = 0; k < v.n; k++, i++) {
    A.set([v.x, v.y, v.z, (k + Math.random() * 0.6) / v.n], i * 4);
    C.set([v.rise, v.spread[0], v.spread[1], v.speed], i * 4);
    D.set([v.wind, v.ash, v.glow, v.opacity ?? 1], i * 4);
    E.set([Math.random(), Math.random(), Math.random()], i * 3);
  }
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.setAttribute('aVent', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aShape', new THREE.InstancedBufferAttribute(C, 4));
  g.setAttribute('aLook', new THREE.InstancedBufferAttribute(D, 4)); g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(E, 3));
  g.instanceCount = n;
  const u = { time: { value: 0 }, noiseT: { value: noiseTexture() }, moon: { value: moonDir }, hazeCol: haze?.color || { value: new THREE.Color(0) }, hazeK: haze?.density || { value: 0 }, amb: { value: amb } };
  const m = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 aVent; attribute vec4 aShape; attribute vec4 aLook; attribute vec3 aSeed;
      uniform float time; uniform vec3 moon;
      varying vec2 vQ; varying vec3 vSeed; varying vec4 vLook; varying float vK; varying vec3 vMoon; varying vec3 vUp; varying float vNear; varying float vRot; varying float vDist;
      void main() {
        float k = fract(aVent.w + time * aShape.w);
        float h = pow(k, 0.85) * aShape.x, a = aSeed.x * 6.283 + k * 2.0;
        float size = mix(aShape.y, aShape.z, pow(k, 0.8)) * (0.55 + 0.8 * aSeed.y * aSeed.y + 0.25 * aSeed.x);
        vec3 p = aVent.xyz + vec3(aLook.x * k * k + cos(a) * size * (0.15 + 0.6 * aSeed.z), h, aLook.x * 0.35 * k * k + sin(a) * size * (0.15 + 0.6 * aSeed.z));
        vec4 c = viewMatrix * modelMatrix * vec4(p, 1.0); vDist = length(c.xyz);
        vNear = smoothstep(size * 0.3, size * 1.4, -c.z);   // no wall of smoke when the camera is inside a puff
        c.xy += position.xy * size;
        vQ = position.xy; vSeed = aSeed; vLook = aLook; vK = k; vRot = (aSeed.z - 0.5) * 0.5 * time * aShape.w * 6.0;
        vMoon = (viewMatrix * vec4(moon, 0.0)).xyz; vUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
        gl_Position = projectionMatrix * c;
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D noiseT; uniform float time; uniform vec3 hazeCol; uniform float hazeK, amb; varying float vDist;
      varying vec2 vQ; varying vec3 vSeed; varying vec4 vLook; varying float vK; varying vec3 vMoon; varying vec3 vUp; varying float vNear; varying float vRot;
      float bill(vec2 p) { return texture2D(noiseT, p, 1.2).r * 0.86 + texture2D(noiseT, p * 2.3 + 0.3, 1.0).r * 0.14; }
      void main() {
        float s = sin(vRot + vSeed.x * 6.28), c = cos(vRot + vSeed.x * 6.28);
        vec2 q = mat2(c, s, -s, c) * vQ, uv = q * 0.115 + vSeed.xy * 7.0 + vec2(0.0, vK * 0.25);
        float n = bill(uv), r = length(vQ) + (0.5 - n) * 1.5 + (0.5 - texture2D(noiseT, uv * 5.3 + 0.6, 0.5).r) * 0.34 * length(vQ);
        float a = (1.0 - smoothstep(0.15, 0.92, r)) * 0.55;
        a *= 1.0 - smoothstep(0.55, 1.0, length(vQ));
        a *= smoothstep(0.0, 0.07, vK) * pow(1.0 - vK, 0.9) * vLook.w * vNear;
        if (a < 0.004) discard;
        // lumpy sphere normal
        vec2 e = vec2(0.012, 0.0);
        vec2 gr = vec2(bill(uv + e.xy) - n, bill(uv + e.yx) - n) * mat2(c, s, -s, c);
        vec3 N = normalize(vec3(vQ * 0.8 - gr * 4.5, 0.75));
        float lit = pow(clamp(dot(N, normalize(vMoon)) * 0.5 + 0.5, 0.0, 1.0), 1.7);
        float below = clamp(-dot(N, vUp) * 0.55 + 0.45, 0.0, 1.0);
        vec3 alb = mix(vec3(0.62, 0.64, 0.68), vec3(0.2, 0.185, 0.18), vLook.y) * (0.62 + 0.55 * n);
        vec3 col = alb * (vec3(0.10, 0.12, 0.17) + vec3(0.50, 0.56, 0.72) * lit) * amb;
        // lit from the crater: dull red smoke, deeper in the folds, and no moonlight reaches it there
        float hot = vLook.z * exp(-vK * 11.0) * (0.25 + 0.8 * below) * (0.25 + 1.1 * n);
        col = col * (1.0 - 0.75 * min(1.0, hot)) + (alb * 0.55 + 0.05) * mix(vec3(0.75, 0.10, 0.02), vec3(1.0, 0.34, 0.07), min(1.0, hot)) * hot;
        float fd = vDist * hazeK; col = mix(hazeCol, col, exp(-fd * fd));
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false; mesh.renderOrder = 4;
  mesh.userData.update = (t) => { u.time.value = t; };
  B.scene.add(mesh); B.animated.push(mesh);
  return mesh;
}

// ---------------------------------------------------------------- the lower flanks
// Carries the mountain on beyond the square the scene is played in (half-size `half`), in rings that turn
// from square to round, down into the clouds.
export function flanks(B, height, half, color, material) {
  const rings = 34, per = 4 * 56, pos = [], col = [], idx = [];
  for (let j = 0; j <= rings; j++) {
    const s = (half - 1) * Math.pow(1.055, j), round = Math.min(1, j / 9);
    for (let i = 0; i < per; i++) {
      const side = Math.floor(i / (per / 4)), t = (i % (per / 4)) / (per / 4) * 2 - 1;
      let [x, z] = [[t, -1], [1, t], [-t, 1], [-1, -t]][side];
      const l = Math.hypot(x, z), k = THREE.MathUtils.lerp(1, 1 / l, round);
      x *= s * k; z *= s * k;
      const y = height(x, z) - (j ? 0 : 0.35), c = color(x, z, y);
      pos.push(x, y, z); col.push(c.r, c.g, c.b);
      if (j < rings) { const a = j * per + i, b = j * per + (i + 1) % per; idx.push(a, b, a + per, b, b + per, a + per); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(per * 3) < 0) { g.setIndex(idx.reverse()); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, material);
  m.receiveShadow = true;
  B.scene.add(m);
}

// Moonlit cloud below the summit: a stack of thin sheets, each showing only where the cloud is tall enough
export function cloudSea(B, y, moonDir, haze) {
  const LAYERS = 9, geo = new THREE.CircleGeometry(840, 96).rotateX(-Math.PI / 2), u = { time: { value: 0 } };
  for (let i = 0; i < LAYERS; i++) {
    const k = i / (LAYERS - 1);
    const m = new THREE.ShaderMaterial({
      uniforms: { time: u.time, noiseT: { value: noiseTexture() }, moon: { value: moonDir }, haze: { value: new THREE.Color(haze) }, k: { value: k } },
      transparent: true, depthWrite: false,
      vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
      fragmentShader: /* glsl */`
        uniform sampler2D noiseT; uniform float time, k; uniform vec3 moon, haze; varying vec3 vP;
        float cl(vec2 p) { return texture2D(noiseT, p * 0.0021 + time * vec2(0.00022, 0.00008)).r * 0.6 + texture2D(noiseT, p * 0.0083 + time * vec2(0.0004, 0.0002)).r * 0.29 + texture2D(noiseT, p * 0.031 + time * 0.0006).g * 0.11; }
        void main() {
          float n = cl(vP.xz), th = mix(0.08, 0.72, k);
          float a = smoothstep(th, th + 0.13, n);
          if (a < 0.01) discard;
          float shade = clamp(0.5 + (n - cl(vP.xz + moon.xz * 16.0)) * 3.4, 0.0, 1.0);   // the side facing the moon is brighter
          vec3 col = mix(vec3(0.022, 0.028, 0.048), vec3(0.155, 0.185, 0.265), clamp(shade * 0.65 + k * 0.42, 0.0, 1.0));
          col += vec3(0.34, 0.085, 0.022) * exp(-length(vP.xz) / 70.0) * (0.5 + 0.5 * n);    // glow of the lava
          float d = distance(vP, cameraPosition);
          col = mix(col, haze, 1.0 - exp(-d * d * 0.0000042));
          gl_FragColor = vec4(col, a * (1.0 - smoothstep(760.0, 838.0, length(vP.xz))));
        }`,
    });
    const mesh = new THREE.Mesh(geo, m);
    mesh.position.y = y + k * 11; mesh.renderOrder = -6 + k;
    B.scene.add(mesh);
    if (!i) { mesh.userData.update = (t) => { u.time.value = t; }; B.animated.push(mesh); }
  }
}

// Snowy peaks standing out of the clouds, lit by the moon once and for all. [bearing, distance, radius, height]
export function peaks(B, base, moonDir, haze, list) {
  const rock = new THREE.Color('#1b1e27'), snow = new THREE.Color('#aebbd6'), hz = new THREE.Color(haze), c = new THREE.Color(), nrm = new THREE.Vector3();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  list.forEach(([deg, dist, R, H], n) => {
    const N = 110, g = new THREE.PlaneGeometry(R * 2, R * 2, N, N).rotateX(-Math.PI / 2), p = g.attributes.position;
    const cx = Math.sin(deg * Math.PI / 180) * dist, cz = -Math.cos(deg * Math.PI / 180) * dist;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / R, z = p.getZ(i) / R, wx = x + 0.16 * fbm(x * 2.5, z * 2.5, 3, n + 20), wz = z + 0.16 * fbm(x * 2.5, z * 2.5, 3, n + 40);
      const q = THREE.MathUtils.smoothstep(1 - (wx * (n % 2 ? 1 : 1.35)) ** 2 - wz * wz, 0, 1.1) * (1 - 0.35 * Math.hypot(x, z));
      p.setY(i, H * q * (0.24 + 1.0 * Math.pow(ridged(wx * 1.7 + n * 5.3 + 0.37, wz * 1.7 + 0.61, 6, n + 2), 1.25)) - 6);
    }
    g.computeVertexNormals();
    const col = new Float32Array(p.count * 3), fade = 1 - Math.exp(-dist * dist * 0.0000033);
    for (let i = 0; i < p.count; i++) {
      nrm.fromBufferAttribute(g.attributes.normal, i);
      const s = THREE.MathUtils.smoothstep(nrm.y + p.getY(i) / H * 0.35, 0.58, 0.86), l = 0.1 + 0.95 * Math.max(0, nrm.dot(moonDir));
      c.copy(rock).lerp(snow, s).multiplyScalar(l * 0.62).lerp(hz, fade).toArray(col, i * 3);
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(g, mat);
    m.position.set(cx, base, cz);
    B.scene.add(m);
  });
}
