// Helpers the level files use to lay out geometry + gameplay data.
import * as THREE from 'three';
import { mat, glow, makeChristmasTree, makeSantaHat } from './models.js';

export class Builder {
  constructor() {
    this.scene = new THREE.Scene();
    this.colliders = [];   // {min, max, occlude}
    this.hiding = [];      // {x, z, r}
    this.patrols = [];     // [[Vector3...], ...]
    this.treeSpots = [];   // [{x, z, y?, rot?}]
    this.checkpoints = []; // [{x, y, z, r}]
    this.lavas = [];       // hazard shapes
    this.ices = [];        // {minX,maxX,minZ,maxZ,y}
    this.animated = [];    // objects with userData.update(t, dt)
    this.terrainFn = null;
  }

  // Axis aligned box. (x, z) = center, y = bottom.
  box(x, y, z, w, h, d, material, { collide = true, occlude = true, shadow = true, rotY = 0 } = {}) {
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
        this.colliders.push({ min: new THREE.Vector3(x - hw, y, z - hd), max: new THREE.Vector3(x + hw, y + h, z + hd), occlude });
      } else {
        // rotated box: approximate with a row of small axis-aligned boxes along its length
        const long = Math.max(w, d), short = Math.min(w, d);
        const k = Math.max(1, Math.ceil(long / Math.max(short, 0.4)));
        const ax = w >= d ? new THREE.Vector3(Math.cos(rotY), 0, -Math.sin(rotY)) : new THREE.Vector3(Math.sin(rotY), 0, Math.cos(rotY));
        const seg = long / k;
        const half = (Math.max(seg, short) * (c + s)) / 2 * 0.75;
        for (let i = 0; i < k; i++) {
          const t = -long / 2 + (i + 0.5) * seg;
          const px = x + ax.x * t, pz = z + ax.z * t;
          this.colliders.push({ min: new THREE.Vector3(px - half, y, pz - half), max: new THREE.Vector3(px + half, y + h, pz + half), occlude });
        }
      }
    }
    return m;
  }

  // invisible blocker
  block(minX, minY, minZ, maxX, maxY, maxZ, occlude = false) {
    this.colliders.push({ min: new THREE.Vector3(minX, minY, minZ), max: new THREE.Vector3(maxX, maxY, maxZ), occlude });
  }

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
  bush(x, z, r = 1.0, y = null, color = '#2e5e34', withLights = true) {
    const yy = y ?? this.groundAt(x, z);
    const g = new THREE.Group();
    const m = mat(color, { roughness: 1 });
    const n = 4;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const s = new THREE.Mesh(new THREE.IcosahedronGeometry(r * (0.55 + (i % 2) * 0.15), 1), m);
      s.position.set(Math.cos(a) * r * 0.4, r * 0.55, Math.sin(a) * r * 0.4);
      s.castShadow = true;
      g.add(s);
    }
    const top = new THREE.Mesh(new THREE.IcosahedronGeometry(r * 0.6, 1), m);
    top.position.y = r * 0.9;
    g.add(top);
    const snow = new THREE.Mesh(new THREE.SphereGeometry(r * 0.45, 10, 6, 0, Math.PI * 2, 0, 1.1), mat('#f4f8ff'));
    snow.position.y = r * 1.2;
    g.add(snow);
    if (withLights) {
      const cols = ['#ff1744', '#ffd600', '#00e5ff', '#76ff03'];
      for (let i = 0; i < 6; i++) {
        const a = i * 1.1;
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), glow(cols[i % 4], 2));
        b.position.set(Math.cos(a) * r * 0.75, r * (0.6 + (i % 3) * 0.2), Math.sin(a) * r * 0.75);
        g.add(b);
      }
    }
    g.position.set(x, yy, z);
    this.scene.add(g);
    this.hiding.push({ x, z, r: r * 0.95, y: yy });
    return g;
  }

  patrol(points) {
    this.patrols.push(points.map(([x, z, wait = 0]) => ({ p: new THREE.Vector3(x, 0, z), wait })));
  }
  tree(x, z, rot = 0, y = null) { this.treeSpots.push({ x, z, y, rot }); }
  checkpoint(x, z, r = 3, y = null) { this.checkpoints.push({ x, z, r, y }); }

  groundAt(x, z) { return this.terrainFn ? this.terrainFn(x, z) : 0; }

  // Heightfield terrain mesh. fn(x,z)->height, colorFn(x,z,h,slope)->THREE.Color
  terrain(fn, sizeX, sizeZ, res, colorFn, cx = 0, cz = 0) {
    this.terrainFn = fn;
    const geo = new THREE.PlaneGeometry(sizeX, sizeZ, Math.round(sizeX / res), Math.round(sizeZ / res));
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const colors = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i) + cx, z = pos.getZ(i) + cz;
      const h = fn(x, z);
      pos.setXYZ(i, x, h, z);
      const sl = Math.hypot(fn(x + 0.5, z) - h, fn(x, z + 0.5) - h) / 0.5;
      const c = colorFn(x, z, h, sl);
      colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }));
    m.receiveShadow = true;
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
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), glow(cols[i % cols.length], 2.2));
      bulb.position.copy(p);
      this.scene.add(bulb);
    }
  }

  lamp(x, z, h = 4, color = '#ffd27a', y = null, intensity = 10) {
    const yy = y ?? this.groundAt(x, z);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, h, 8), mat('#263238', { metalness: 0.6 }));
    pole.position.set(x, yy + h / 2, z);
    pole.castShadow = true;
    this.scene.add(pole);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), glow(color, 2));
    bulb.position.set(x, yy + h + 0.1, z);
    this.scene.add(bulb);
    const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.08, 6, 14), mat('#1b5e20'));
    wreath.position.set(x, yy + h * 0.7, z + 0.1);
    this.scene.add(wreath);
    const bow = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), glow('#e53935', 1));
    bow.position.set(x, yy + h * 0.7 + 0.25, z + 0.15);
    this.scene.add(bow);
    const l = new THREE.PointLight(color, intensity, 14, 1.5);
    l.position.set(x, yy + h - 0.3, z);
    this.scene.add(l);
    this.colliders.push({ min: new THREE.Vector3(x - 0.12, yy, z - 0.12), max: new THREE.Vector3(x + 0.12, yy + h, z + 0.12), occlude: false });
    return l;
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
    const w = mat('#f5f8ff');
    [[0.45, 0.4], [0.33, 1.05], [0.24, 1.55]].forEach(([r, h]) => {
      const s = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), w);
      s.position.y = h; s.castShadow = true;
      g.add(s);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.25, 6), mat('#ff7043'));
    nose.rotation.x = Math.PI / 2; nose.position.set(0, 1.55, 0.3);
    g.add(nose);
    const hat = makeSantaHat(0.35);
    hat.position.y = 1.72;
    g.add(hat);
    g.position.set(x, yy, z);
    this.scene.add(g);
    this.colliders.push({ min: new THREE.Vector3(x - 0.4, yy, z - 0.4), max: new THREE.Vector3(x + 0.4, yy + 1.8, z + 0.4), occlude: false });
    return g;
  }
}
