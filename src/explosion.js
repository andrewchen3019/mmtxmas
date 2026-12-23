// The sleigh hits something: a flash, a ball of fire that turns to smoke, burning sparks, and what is left of the
// sleigh and its presents tumbling away.
import * as THREE from 'three';
import { smokeTexture, sparkTexture } from './materials.js';
import { makePresent } from './models.js';

export const EXPLOSION_TIME = 3.4; // seconds until the death screen
const FIRE = 26, SMOKE = 26, SPARKS = 220;
const rnd = (a, b) => a + Math.random() * (b - a);
// a random direction in the upper half of the sphere
const upward = (v) => { do v.set(rnd(-1, 1), rnd(0, 1), rnd(-1, 1)); while (v.lengthSq() > 1 || v.lengthSq() < 0.01); return v.normalize(); };

export class Explosion {
  // `ground(x, z)`: the height debris comes to rest on
  constructor(scene, ground) {
    this.ground = ground;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);
    // (no depth test: a slope would cut the round puffs off in a straight line)
    const sprite = (map, additive, order) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false, depthTest: false, fog: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending }));
      s.renderOrder = order;
      this.group.add(s);
      return s;
    };
    this.smoke = Array.from({ length: SMOKE }, () => ({ s: sprite(smokeTexture(), false, 6), v: new THREE.Vector3() }));
    this.fire = Array.from({ length: FIRE }, () => ({ s: sprite(smokeTexture(), true, 7), v: new THREE.Vector3() }));
    this.flash = sprite(sparkTexture(), true, 8);

    this.sp = new Float32Array(SPARKS * 3); this.sc = new Float32Array(SPARKS * 3);
    this.sv = new Float32Array(SPARKS * 3); this.sl = new Float32Array(SPARKS);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.sp, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(this.sc, 3).setUsage(THREE.DynamicDrawUsage));
    this.sparks = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.55, map: sparkTexture(), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.sparks.frustumCulled = false;
    this.group.add(this.sparks);

    const red = new THREE.MeshStandardMaterial({ color: '#a3161a', roughness: 0.6 }), gold = new THREE.MeshStandardMaterial({ color: '#d9a21b', roughness: 0.35, metalness: 0.7 });
    this.debris = [];
    const piece = (o, r) => { this.group.add(o); this.debris.push({ o, r, v: new THREE.Vector3(), spin: new THREE.Vector3() }); };
    for (let i = 0; i < 12; i++) piece(new THREE.Mesh(new THREE.BoxGeometry(rnd(0.3, 1.3), 0.08, rnd(0.25, 0.8)), red), 0.1);
    for (let i = 0; i < 6; i++) piece(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, rnd(0.6, 1.8)), gold), 0.1);
    for (let i = 0; i < 5; i++) piece(makePresent(0.45, i), 0);
  }

  // `along`: the sleigh's velocity when it hit, part of which carries on
  start(at, along) {
    this.t = 0;
    this.at = at.clone();
    this.group.visible = true;
    const drift = along.clone().setY(0).clampLength(0, 14);
    this.flash.position.copy(at).y += 1.5;
    for (const p of this.fire) {
      upward(p.v).multiplyScalar(rnd(3, 17)).addScaledVector(drift, 0.35);
      p.s.position.copy(at); p.size = rnd(5, 10); p.life = rnd(0.8, 2.4); p.s.material.rotation = rnd(0, 6.28);
    }
    for (const p of this.smoke) {
      upward(p.v).multiplyScalar(rnd(4, 17)).addScaledVector(drift, 0.25);
      p.s.position.copy(at); p.size = rnd(5, 10); p.wait = rnd(0.1, 0.9); p.s.material.rotation = rnd(0, 6.28);
    }
    const v = new THREE.Vector3();
    for (let i = 0; i < SPARKS; i++) {
      upward(v).multiplyScalar(rnd(6, 34)).add(drift);
      this.sp.set([at.x, at.y + 0.5, at.z], i * 3); this.sv.set([v.x, v.y, v.z], i * 3);
      this.sl[i] = rnd(0.7, 2.6);
    }
    for (const d of this.debris) {
      d.o.position.copy(at).y += 0.8;
      upward(d.v).multiplyScalar(rnd(6, 20)).add(drift);
      d.spin.set(rnd(-9, 9), rnd(-9, 9), rnd(-9, 9));
    }
    this.update(0);
  }
  stop() { this.group.visible = false; }

  // how brightly the fire lights up its surroundings, 0 to 1
  get glow() { return this.t < 0.08 ? 1 : 0.75 * Math.exp(-this.t * 0.9) * (0.85 + 0.15 * Math.sin(this.t * 31)); }

  // returns true once it's all over
  update(dt) {
    const t = this.t += dt, drag = Math.exp(-dt * 1.9);
    const f = Math.max(0, 1 - t / 0.45);
    this.flash.scale.setScalar(13 + t * 40);
    this.flash.material.opacity = f * f;
    this.flash.material.color.setRGB(2, 1.3, 0.7);
    for (const p of this.fire) {
      const u = Math.min(1, t / p.life);
      p.s.position.addScaledVector(p.v.multiplyScalar(drag), dt);
      p.s.scale.setScalar(p.size * (0.35 + 1.1 * Math.sqrt(u)));
      p.s.material.opacity = 0.5 * (1 - u) ** 1.2;
      p.s.material.color.setRGB(1.5 * (1 - u * 0.4), 0.6 * (1 - u) ** 1.2 + 0.08, 0.14 * (1 - u) ** 3);
    }
    for (const p of this.smoke) {
      const u = Math.max(0, t - p.wait);
      p.v.multiplyScalar(drag); p.v.y += 6 * dt;
      p.s.position.addScaledVector(p.v, dt);
      p.s.scale.setScalar(p.size * (0.5 + 0.55 * u));
      p.s.material.opacity = Math.min(1, u * 2.5) * Math.exp(-u * 0.35) * 0.5;
      const lit = 0.75 * Math.exp(-u * 2.4);
      p.s.material.color.setRGB(0.055 + lit, 0.05 + lit * 0.36, 0.055 + lit * 0.08);
    }
    for (let i = 0; i < SPARKS; i++) {
      const k = i * 3, a = Math.max(0, Math.min(1, this.sl[i] - t));
      this.sv[k + 1] -= 11 * dt;
      for (let q = 0; q < 3; q++) this.sp[k + q] += this.sv[k + q] * dt;
      const floor = this.ground(this.sp[k], this.sp[k + 2]) + 0.1;
      if (this.sp[k + 1] < floor) { this.sp[k + 1] = floor; this.sv[k] *= 0.5; this.sv[k + 1] *= -0.3; this.sv[k + 2] *= 0.5; }
      this.sc[k] = 3 * a; this.sc[k + 1] = 1.5 * a * a; this.sc[k + 2] = 0.4 * a * a * a;
    }
    this.sparks.geometry.attributes.position.needsUpdate = this.sparks.geometry.attributes.color.needsUpdate = true;
    for (const d of this.debris) {
      d.v.y -= 11 * dt;
      const p = d.o.position.addScaledVector(d.v, dt), floor = this.ground(p.x, p.z) + d.r;
      if (p.y < floor) { p.y = floor; d.v.multiplyScalar(0.45); d.v.y = Math.abs(d.v.y) * 0.6; d.spin.multiplyScalar(0.5); }
      d.o.rotation.x += d.spin.x * dt; d.o.rotation.y += d.spin.y * dt; d.o.rotation.z += d.spin.z * dt;
    }
    return t >= EXPLOSION_TIME;
  }
}
