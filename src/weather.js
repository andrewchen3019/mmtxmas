// Particle weather that follows the camera: snow, blizzard, rain, embers, ash, sparkles.
import * as THREE from 'three';

function dotTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.4, 'rgba(255,255,255,0.7)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  return t;
}
let dot = null;

export const WEATHER = {
  clear:    { count: 0 },
  snow:     { count: 1500, color: '#ffffff', size: 0.16, fall: 1.4, drift: 0.6, label: 'Gentle snowfall' },
  blizzard: { count: 4000, color: '#e8f2ff', size: 0.14, fall: 3.5, drift: 7, label: 'Howling blizzard' },
  rain:     { count: 3000, color: '#9ec9ff', size: 0.07, fall: 16, drift: 0.4, label: 'Freezing rain' },
  embers:   { count: 1200, color: '#ff7a1a', size: 0.18, fall: -1.6, drift: 1.2, label: 'Ash & glowing embers', additive: true },
  sparkle:  { count: 600, color: '#fff3b0', size: 0.12, fall: 0.15, drift: 0.3, label: 'Clear sky, sparkling frost', additive: true },
  sand:     { count: 1400, color: '#e0c08a', size: 0.1, fall: 0.3, drift: 6, label: 'Chilly desert wind' },
};

export class Weather {
  constructor(scene, size = 40) {
    this.scene = scene;
    this.size = size;
    this.points = null;
    this.type = 'clear';
    this.t = 0;
  }
  set(type, scale = 1) {
    if (type === this.type && this.points) return;
    this.type = type;
    if (this.points) {
      this.scene.remove(this.points);
      this.points.geometry.dispose();
      this.points.material.dispose();
      this.points = null;
    }
    const w = WEATHER[type];
    if (!w || !w.count) return;
    dot ??= dotTexture();
    const n = w.count;
    const pos = new Float32Array(n * 3);
    this.seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() - 0.5) * this.size;
      pos[i * 3 + 1] = (Math.random() - 0.5) * this.size;
      pos[i * 3 + 2] = (Math.random() - 0.5) * this.size;
      this.seed[i] = Math.random() * 100;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const m = new THREE.PointsMaterial({
      color: w.color, size: w.size * scale, map: dot, transparent: true, depthWrite: false,
      blending: w.additive ? THREE.AdditiveBlending : THREE.NormalBlending, opacity: 0.9,
    });
    this.points = new THREE.Points(geo, m);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    this.scene.add(this.points);
    this.scale = scale;
  }
  // Particles live in world space and wrap around `center` (usually the camera).
  update(dt, center) {
    if (!this.points) return;
    this.t += dt;
    const w = WEATHER[this.type];
    const p = this.points.geometry.attributes.position.array;
    const half = this.size / 2;
    const s = this.scale;
    for (let i = 0; i < p.length; i += 3) {
      const sd = this.seed[i / 3];
      p[i + 1] -= w.fall * dt * s * (0.7 + (sd % 1) * 0.6);
      p[i] += (Math.sin(this.t * 0.8 + sd) * w.drift * 0.3 + w.drift * 0.25) * dt * s;
      p[i + 2] += Math.cos(this.t * 0.6 + sd) * w.drift * 0.3 * dt * s;
      for (let k = 0; k < 3; k++) {
        const lo = center.getComponent(k) - half;
        const v = p[i + k] - lo;
        if (v < 0 || v > this.size) p[i + k] = lo + (((v % this.size) + this.size) % this.size);
      }
    }
    this.points.geometry.attributes.position.needsUpdate = true;
  }
  dispose() { this.set('clear'); }
}
