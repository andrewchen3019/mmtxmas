// Helpers the level files use to lay out geometry + gameplay data.
import * as THREE from 'three';
import { mat, glow, makeChristmasTree, makeSantaHat } from './models.js';
import { surface } from './materials.js';
import { makeShrub, makeConifer } from './flora.js';
import { obbCollider, cylCollider, rockCollider } from './collide.js';

// Soft additive cone of light under a lamp: makes the light visible in the night haze.
const beamMat = new THREE.ShaderMaterial({
  uniforms: { color: { value: new THREE.Color('#ffd9a0') }, strength: { value: 0.12 } },
  vertexShader: /* glsl */`
    varying vec3 vN; varying vec3 vV; varying float vH;
    void main() {
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vH = uv.y;
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 color; uniform float strength;
    varying vec3 vN; varying vec3 vV; varying float vH;
    void main() {
      float edge = pow(abs(dot(normalize(vN), normalize(vV))), 1.6);
      float a = edge * pow(vH, 1.4) * strength;
      gl_FragColor = vec4(color * a, 1.0);
    }`,
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
});
export function lightBeam(color, h, r) {
  const m = beamMat.clone();
  m.uniforms.color.value = new THREE.Color(color);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, r, h, 24, 1, true), m);
  beam.renderOrder = 5;
  return beam;
}

// Height of the triangulated terrain mesh (same grid and diagonals as PlaneGeometry) at any point.
function meshHeights(fn, sizeX, sizeZ, res, cx, cz) {
  const nx = Math.round(sizeX / res), nz = Math.round(sizeZ / res), dx = sizeX / nx, dz = sizeZ / nz, x0 = cx - sizeX / 2, z0 = cz - sizeZ / 2;
  const H = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = fn(x0 + i * dx, z0 + j * dz);
  return (x, z) => {
    const u = (x - x0) / dx, v = (z - z0) / dz;
    if (!(u >= 0 && v >= 0 && u <= nx && v <= nz)) return fn(x, z);
    const i = Math.min(nx - 1, Math.floor(u)), j = Math.min(nz - 1, Math.floor(v)), fu = u - i, fv = v - j, k = j * (nx + 1) + i;
    const a = H[k], d = H[k + 1], b = H[k + nx + 1], c = H[k + nx + 2];
    return fu + fv <= 1 ? a + fu * (d - a) + fv * (b - a) : c + (1 - fu) * (b - c) + (1 - fv) * (d - c);
  };
}

export class Builder {
  constructor() {
    this.scene = new THREE.Scene();
    this.colliders = [];   // {min, max, occlude}
    this.hiding = [];      // {x, z, r}
    this.squad = 3;        // bears in an outdoor patrol
    this.patrols = [];     // [[Vector3...], ...]
    this.coinFloors = [];  // [{x, z, y, n, r}]
    this.treeSpot = null;  // {x, z, y?, rot?, h}
    this.resident = null;  // {who, x, z, y?, rot}
    this.checkpoints = []; // [{x, y, z, r}]
    this.lavas = [];       // hazard shapes
    this.ices = [];        // {minX,maxX,minZ,maxZ,y}
    this.animated = [];    // objects with userData.update(t, dt)
    this.movers = [];      // {update(dt, lvl), reset?(lvl)} run before the player (lifts)
    this.interactables = []; // {prompt(lvl) -> html|null, act(lvl)}
    this.zones = [];       // footstep surface zones {minX,maxX,minZ,maxZ,minY,maxY,surf}
    this.terrainFn = null;
  }

  // Axis aligned box. (x, z) = center, y = bottom.
  box(x, y, z, w, h, d, material, { collide = true, occlude = true, shadow = true, rotY = 0, surf } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), typeof material === 'string' ? mat(material) : material);
    m.position.set(x, y + h / 2, z);
    m.rotation.y = rotY;
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.scene.add(m);
    if (collide) {
      const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
      if (Math.min(c, s) < 0.01) {
        const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
        this.colliders.push({ min: new THREE.Vector3(x - hw, y, z - hd), max: new THREE.Vector3(x + hw, y + h, z + hd), occlude, surf });
      } else {
        this.colliders.push(obbCollider(x, z, w, d, rotY, y, y + h, { occlude, surf }));
      }
    }
    return m;
  }

  // invisible blocker
  block(minX, minY, minZ, maxX, maxY, maxZ, occlude = false, surf) {
    this.colliders.push({ min: new THREE.Vector3(minX, minY, minZ), max: new THREE.Vector3(maxX, maxY, maxZ), occlude, surf });
  }
  // invisible rotated box blocker
  oblock(cx, cz, w, d, a, y0, y1, occlude = false, surf) { this.colliders.push(obbCollider(cx, cz, w, d, a, y0, y1, { occlude, surf })); }
  // invisible upright cylinder blocker
  cyl(x, z, r, y0, y1, occlude = false, surf) { this.colliders.push(cylCollider(x, z, r, y0, y1, { occlude, surf })); }
  // a boulder: collides with its actual (placed, scaled and rotated) mesh. Returns the collider.
  // With `bed` it is first lowered until its downhill side sits in the ground too.
  rock(mesh, { occlude = true, surf = 'rock', bed = false } = {}) {
    if (bed) {
      const p = mesh.position, r = Math.max(mesh.scale.x, mesh.scale.z) * 0.85, lift = p.y - this.groundAt(p.x, p.z);
      let low = Infinity;
      for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; low = Math.min(low, this.groundAt(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r)); }
      // on steep ground not so deep that the boulder disappears
      p.y = Math.max(low + lift, p.y - mesh.scale.y * 0.5);
    }
    mesh.castShadow = mesh.receiveShadow = true;
    this.scene.add(mesh);
    const c = rockCollider(mesh, { occlude, surf });
    c.min.y -= 4; // nobody squeezes in underneath
    this.colliders.push(c);
    return c;
  }
  zone(minX, minZ, maxX, maxZ, surf, minY = -1e9, maxY = 1e9) { this.zones.push({ minX, minZ, maxX, maxZ, surf, minY, maxY }); }

  // Wall running along X at depth z, from x1 to x2, with door gaps [[a,b], ...]
  wallX(z, x1, x2, h, material, gaps = [], t = 0.3, y0 = 0) {
    let start = x1;
    const segs = [];
    for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
      if (a > start) segs.push([start, a]);
      start = b;
    }
    if (x2 > start) segs.push([start, x2]);
    for (const [a, b] of segs) this.box((a + b) / 2, y0, z, b - a, h, t, material);
    // lintels above doors
    for (const [a, b] of gaps) if (h > 2.6) this.box((a + b) / 2, y0 + 2.4, z, b - a, h - 2.4, t, material, { collide: true });
  }
  wallZ(x, z1, z2, h, material, gaps = [], t = 0.3, y0 = 0) {
    let start = z1;
    const segs = [];
    for (const [a, b] of [...gaps].sort((p, q) => p[0] - q[0])) {
      if (a > start) segs.push([start, a]);
      start = b;
    }
    if (z2 > start) segs.push([start, z2]);
    for (const [a, b] of segs) this.box(x, y0, (a + b) / 2, t, h, b - a, material);
    for (const [a, b] of gaps) if (h > 2.6) this.box(x, y0 + 2.4, (a + b) / 2, t, h - 2.4, b - a, material, { collide: true });
  }

  // A bush / hiding spot. Fergs is invisible while sneaking inside one.
  bush(x, z, r = 1.0, y = null, color = '#2e5e34', withLights = true, look = {}) {
    const yy = y ?? this.groundAt(x, z);
    const g = makeShrub(r, { variant: Math.abs(Math.round(x * 3 + z * 7)), snow: this.snowy !== false, ...look });
    if (withLights) {
      const cols = ['#ff3040', '#ffc030', '#40d0ff', '#80ff40'];
      const bulbs = new THREE.Group();
      for (let i = 0; i < 14; i++) {
        const a = i * 0.9;
        const h = 0.35 + (i % 4) * 0.17;
        const rr = r * 0.78 * Math.sqrt(1 - Math.pow((h - 0.5) / 0.6, 2));
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), glow(cols[i % 4], 5));
        b.position.set(Math.cos(a) * rr, r * h, Math.sin(a) * rr);
        bulbs.add(b);
      }
      g.add(bulbs);
    }
    g.position.set(x, yy, z);
    g.rotation.y = (x * 13 + z * 7) % 6.28;
    this.scene.add(g);
    // a solid woody core you bump into; sneak up close against it to hide in the leaves
    this.colliders.push(cylCollider(x, z, r * 0.72, yy, yy + r * 1.2, { occlude: false, surf: 'leaves' }));
    this.hiding.push({ x, z, r: r * 0.72 + 0.5, y: yy });
    return g;
  }

  // y: only for guards on an upper floor (they walk straight lines there, without path-finding)
  // size: how many bears walk it together
  patrol(points, y = null, size = y === null ? this.squad : 2) {
    this.patrols.push(Object.assign(points.map(([x, z, wait = 0]) => ({ p: new THREE.Vector3(x, y ?? 0, z), wait })), { y, size }));
  }
  // the Christmas tree, and who waits next to it (see residents.js), looking towards (tx, tz)
  tree(x, z, rot = 0, y = null, h = 2.6) { this.treeSpot = { x, z, y, rot, h }; }
  waiting(who, x, z, tx, tz, y = null) { this.resident = { who, x, z, y, rot: Math.atan2(tx - x, tz - z) }; }
  // n Jolly coins on an indoor floor at height y, anywhere that can be walked to from (x, z)
  coinFloor(x, z, y, n = 8, r = 16) { this.coinFloors.push({ x, z, y, n, r }); }
  checkpoint(x, z, r = 3, y = null) { this.checkpoints.push({ x, z, r, y }); }

  groundAt(x, z) { return this.terrainFn ? this.terrainFn(x, z) : 0; }

  // Heightfield terrain mesh. fn(x,z)->height, colorFn(x,z,h,slope)->THREE.Color
  terrain(fn, sizeX, sizeZ, res, colorFn, cx = 0, cz = 0, material = null) {
    // `res` finer than 1: the ground Fergs walks on is the triangulated mesh itself, so his feet meet what is drawn
    this.terrainFn = res < 1 ? meshHeights(fn, sizeX, sizeZ, res, cx, cz) : fn;
    this.terrainInfo = { sizeX, sizeZ, cx, cz, colorFn, material };
    const geo = new THREE.PlaneGeometry(sizeX, sizeZ, Math.round(sizeX / res), Math.round(sizeZ / res));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
      const h = this.terrainFn(x, z);
      pos.setXYZ(i, x, h, z);
      const sl = colorFn.length > 3 ? Math.hypot(this.terrainFn(x + 0.5, z) - h, this.terrainFn(x, z + 0.5) - h) / 0.5 : 0; // only for those who ask
      const c = colorFn(x, z, h, sl);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, material || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.receiveShadow = true;
    m.castShadow = !!material;
    this.scene.add(m);
    return m;
  }

  // Flat ground plane
  ground(sizeX, sizeZ, material, cx = 0, cz = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sizeX, sizeZ), typeof material === 'string' ? mat(material) : material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(cx, 0, cz);
    m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  // String of Christmas lights between two points
  lights(a, b, n = 12, sag = 0.4) {
    const cols = ['#ff1744', '#ffd600', '#00e5ff', '#76ff03', '#e040fb'];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const p = new THREE.Vector3().lerpVectors(a, b, t);
      p.y -= Math.sin(t * Math.PI) * sag;
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), glow(cols[i % cols.length], 6));
      bulb.position.copy(p);
      this.scene.add(bulb);
    }
  }

  lamp(x, z, h = 4, color = '#ffd27a', y = null, intensity = 10) {
    const yy = y ?? this.groundAt(x, z);
    const iron = surface('metal', { object: true, color: '#1c2024', roughness: 0.6, metalness: 0.7 });
    const add = (geo, m, px, py, pz) => { const o = new THREE.Mesh(geo, m); o.position.set(x + px, yy + py, z + pz); o.castShadow = true; this.scene.add(o); return o; };
    add(new THREE.CylinderGeometry(0.16, 0.22, 0.5, 12), iron, 0, 0.25, 0);
    add(new THREE.CylinderGeometry(0.06, 0.09, h - 0.5, 10), iron, 0, 0.5 + (h - 0.5) / 2, 0);
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 12), iron, 0, h - 0.05, 0);
    // lantern: glowing frosted glass under a little roof
    const glass = new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: color, emissiveIntensity: 5, roughness: 0.2 });
    add(new THREE.CylinderGeometry(0.17, 0.12, 0.42, 6), glass, 0, h + 0.2, 0);
    add(new THREE.ConeGeometry(0.27, 0.22, 6), iron, 0, h + 0.52, 0);
    add(new THREE.SphereGeometry(0.04, 8, 6), iron, 0, h + 0.66, 0);
    const wreath = add(new THREE.TorusGeometry(0.24, 0.08, 8, 18), surface('bark', { object: true, color: '#3f6b35', scale: 0.1 }), 0, h * 0.68, 0.1);
    wreath.castShadow = false;
    add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshPhysicalMaterial({ color: '#b71c1c', sheen: 1, sheenColor: new THREE.Color('#ff7070'), roughness: 0.6 }), 0, h * 0.68 + 0.24, 0.15);
    const beam = lightBeam(color, h, 2.4);
    beam.position.set(x, yy + h / 2, z);
    this.scene.add(beam);
    const l = new THREE.PointLight(color, intensity * 2.6, 18, 1.5);
    l.position.set(x, yy + h - 0.1, z);
    this.scene.add(l);
    this.colliders.push(cylCollider(x, z, 0.2, yy, yy + h, { occlude: false, surf: 'metal' }));
    return l;
  }

  // a snowy fir tree (forest / mountain decoration)
  fir(x, z, h = 6, y = null, opts = {}) {
    const t = makeConifer(h, { snow: this.snowy !== false, variant: Math.abs(Math.round(x * 5 + z * 3)), ...opts });
    t.position.set(x, y ?? this.groundAt(x, z) - 0.1, z);
    t.rotation.y = (x * 7 + z * 13) % 6.28;
    this.scene.add(t);
    this.colliders.push(cylCollider(x, z, Math.max(0.3, h * 0.06), t.position.y, t.position.y + h, { occlude: true }));
    return t;
  }

  // decorative Christmas tree that isn't the goal (used sparingly so it isn't confusing)
  decoTree(x, z, h = 2, y = null) {
    const t = makeChristmasTree(h, false);
    t.position.set(x, y ?? this.groundAt(x, z), z);
    this.scene.add(t);
    return t;
  }

  snowman(x, z, y = null) {
    const yy = y ?? this.groundAt(x, z);
    const g = new THREE.Group();
    const w = surface('snow', { object: true, scale: 1.2, normal: 1.6, sparkle: 1 });
    [[0.45, 0.4], [0.33, 1.05], [0.24, 1.55]].forEach(([r, h]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), w);
      s.position.y = h; s.castShadow = true;
      g.add(s);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.25, 10), mat('#e8641e', { roughness: 0.6 }));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.55, 0.3);
    g.add(nose);
    const coal = mat('#111111', { roughness: 0.9 });
    for (const [px, py, pz, r] of [[-0.08, 1.63, 0.21, 0.03], [0.08, 1.63, 0.21, 0.03], [0, 1.15, 0.32, 0.035], [0, 1.0, 0.33, 0.035], [0, 0.85, 0.32, 0.035]]) {
      const c = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 0), coal);
      c.position.set(px, py, pz);
      g.add(c);
    }
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.06, 8, 20), surface('fabric', { object: true, scale: 0.08, color: '#b71c1c', physical: { sheen: 1, sheenColor: new THREE.Color('#ff7070') } }));
    scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.32;
    g.add(scarf);
    const hat = makeSantaHat(0.35);
    hat.position.y = 1.72;
    g.add(hat);
    g.position.set(x, yy, z);
    this.scene.add(g);
    this.colliders.push(cylCollider(x, z, 0.45, yy, yy + 1.8, { occlude: false, surf: 'snow' }));
    return g;
  }
}
