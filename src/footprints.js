// Footprints pressed into the snow: a ring buffer of small decals, one instanced mesh.
import * as THREE from 'three';

function printTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  // a frog's webbed foot: a pad and three long toes with round tips, pressed into snow
  const blob = (x, y, rx, ry, rot, a) => {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(1, ry / rx);
    const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(0.7, `rgba(0,0,0,${a * 0.8})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.beginPath(); g.arc(0, 0, rx, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  blob(64, 92, 22, 26, 0, 0.85);                 // heel pad
  for (const [a, len] of [[-0.55, 46], [0, 54], [0.55, 46]]) {
    const ex = 64 + Math.sin(a) * len, ey = 86 - Math.cos(a) * len;
    for (let t = 0.25; t <= 1; t += 0.12) blob(64 + (ex - 64) * t, 86 + (ey - 86) * t, 7, 7, 0, 0.7);
    blob(ex, ey, 9, 9, 0, 0.9);                   // toe tip
  }
  // the web between the toes, shallower
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.beginPath(); g.moveTo(64, 86);
  g.quadraticCurveTo(40, 52, 40, 44); g.quadraticCurveTo(52, 44, 64, 34);
  g.quadraticCurveTo(76, 44, 88, 44); g.quadraticCurveTo(88, 52, 64, 86); g.fill();
  const t = new THREE.CanvasTexture(c);
  return t;
}

export class Footprints {
  constructor(scene, max = 700) {
    this.max = max;
    const geo = new THREE.PlaneGeometry(0.19, 0.24);
    geo.rotateX(-Math.PI / 2);
    // compressed snow: a little darker and bluer than fresh snow, in shadow at the bottom of the dent
    const m = new THREE.MeshStandardMaterial({
      color: '#53617e', roughness: 0.6, transparent: true, alphaMap: printTexture(), opacity: 0.6,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, m, max);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = 1;
    scene.add(this.mesh);
    this.i = 0;
    this.n = 0;
    this.q = new THREE.Quaternion();
    this.m4 = new THREE.Matrix4();
  }
  clear() { this.n = 0; this.i = 0; this.mesh.count = 0; }
  // (nx, nz): ground slope (dh/dx, dh/dz negated) so prints lie flat on hills
  add(x, y, z, yaw, side, nx = 0, nz = 0) {
    const up = new THREE.Vector3(nx, 1, nz).normalize();
    const qTilt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + Math.PI + side * 0.18);
    this.q.multiplyQuaternions(qTilt, qYaw);
    const s = 0.9 + Math.random() * 0.15;
    this.m4.compose(new THREE.Vector3(x, y + 0.025, z), this.q, new THREE.Vector3(side < 0 ? -s : s, 1, s));
    this.mesh.setMatrixAt(this.i, this.m4);
    this.i = (this.i + 1) % this.max;
    this.n = Math.min(this.max, this.n + 1);
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
