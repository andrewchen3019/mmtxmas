// Props shared between levels.
import * as THREE from 'three';
import { mat, glow, makePresent, makeSantaHat } from '../models.js';
import { surface, foliage } from '../materials.js';

// ---------------------------------------------------------------- materials used by props
export const M = {
  wood: (c = '#ffffff') => surface('planks', { color: c, scale: 1.4, roughness: 0.9 }),
  darkWood: () => surface('planks', { color: '#7a5a48', scale: 1.4, roughness: 0.8 }),
  fabric: (c) => surface('fabric', { color: c, scale: 0.35, physical: { sheen: 0.8, sheenColor: new THREE.Color(c).offsetHSL(0, -0.1, 0.25), sheenRoughness: 0.6 } }),
  iron: () => surface('metal', { color: '#1e2226', roughness: 0.65, metalness: 0.7 }),
  steel: () => surface('metal', { color: '#9aa3ab', roughness: 0.5, metalness: 0.9 }),
  plaster: (c = '#e9e4da') => surface('plaster', { color: c }),
  brick: (c = '#ffffff', snow = 0) => surface('brick', { color: c, snow }),
  marble: () => surface('marble', { physical: { clearcoat: 0.4, clearcoatRoughness: 0.15 } }),
  rubber: () => mat('#141414', { roughness: 0.9 }),
};

// ---------------------------------------------------------------- realistic office/apartment facade
// Colour + emissive + roughness canvases: aluminium mullions, reflective dark glass, and lit rooms
// with ceiling falloff, blinds, curtains, plants and the odd string of Christmas lights.
export function facadeTextures(cols = 6, rows = 12, lit = 0.5, style = 'office') {
  const CW = 48, CH = 56;
  const W = cols * CW, H = rows * CH;
  const mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; };
  const [cc, g] = mk();
  const [ec, e] = mk();
  const [rc, r] = mk();
  const R = Math.random;
  const frame = style === 'office' ? '#5d636b' : '#8a7f72';
  g.fillStyle = frame; g.fillRect(0, 0, W, H);
  e.fillStyle = '#000'; e.fillRect(0, 0, W, H);
  r.fillStyle = '#b0b0b0'; r.fillRect(0, 0, W, H); // frames: fairly rough
  const warm = ['#ffcf8a', '#ffd9a6', '#ffe6c0', '#ffbf7a'];
  const cool = ['#d6e8ff', '#e8f0ff', '#cfe0f5'];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const px = x * CW + 4, py = y * CH + 5, pw = CW - 8, ph = CH - 10;
      // glass (dark, glossy: reflections come from the environment map)
      const gl = g.createLinearGradient(px, py, px, py + ph);
      gl.addColorStop(0, '#1c2533'); gl.addColorStop(1, '#0d131c');
      g.fillStyle = gl; g.fillRect(px, py, pw, ph);
      r.fillStyle = '#141414'; r.fillRect(px, py, pw, ph);
      if (R() < lit) {
        const col = R() < 0.78 ? warm[Math.floor(R() * warm.length)] : cool[Math.floor(R() * cool.length)];
        const bright = 0.45 + R() * 0.55;
        // room glow: brighter near the ceiling, a floor line, depth falloff
        const rg = e.createLinearGradient(px, py, px, py + ph);
        rg.addColorStop(0, col); rg.addColorStop(0.65, col); rg.addColorStop(1, '#3a2a1a');
        e.globalAlpha = bright; e.fillStyle = rg; e.fillRect(px, py, pw, ph); e.globalAlpha = 1;
        g.globalAlpha = 0.6 * bright; g.fillStyle = col; g.fillRect(px, py, pw, ph); g.globalAlpha = 1;
        const kind = R();
        if (kind < 0.3) { // blinds
          e.fillStyle = 'rgba(0,0,0,0.45)';
          const down = R() * ph;
          for (let k = py; k < py + down; k += 3) e.fillRect(px, k, pw, 1.4);
        } else if (kind < 0.55) { // curtains on both sides
          e.fillStyle = 'rgba(40,10,10,0.7)';
          const cw = pw * (0.15 + R() * 0.2);
          e.fillRect(px, py, cw, ph); e.fillRect(px + pw - cw, py, cw, ph);
        } else if (kind < 0.7) { // furniture / plant silhouettes
          e.fillStyle = 'rgba(0,0,0,0.75)';
          e.fillRect(px + R() * pw * 0.5, py + ph * 0.7, pw * 0.4, ph * 0.3);
          e.beginPath(); e.arc(px + pw * (0.2 + R() * 0.6), py + ph * 0.62, 5 + R() * 4, 0, 7); e.fill();
        }
        if (R() < 0.22) { // Christmas lights in the window
          const lc = ['#ff3040', '#40ff70', '#ffd040', '#40b0ff'];
          for (let k = 0; k < 7; k++) {
            const lx = px + 3 + k * (pw - 6) / 6, ly = py + 4 + Math.sin(k * 0.9) * 2.5;
            e.fillStyle = lc[k % 4]; e.fillRect(lx - 1.5, ly - 1.5, 3, 3);
          }
        }
      } else if (R() < 0.3) {
        // dim TV / screen glow in a dark room
        e.fillStyle = R() < 0.5 ? 'rgba(60,90,200,0.35)' : 'rgba(30,40,70,0.3)';
        e.fillRect(px + pw * 0.3, py + ph * 0.4, pw * 0.4, ph * 0.3);
      }
    }
    // spandrel between floors
    g.fillStyle = style === 'office' ? '#3a4048' : '#6f665c';
    g.fillRect(0, y * CH + CH - 5, W, 5);
  }
  const tx = (c, srgb) => {
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  return { map: tx(cc, true), emissiveMap: tx(ec, true), roughnessMap: tx(rc, false) };
}

export function windowTexture(cols = 6, rows = 12, lit = 0.55) {
  return facadeTextures(cols, rows, lit).emissiveMap;
}

export function skyscraper(B, x, z, w, d, h, base = '#3e4658') {
  const T = facadeTextures(Math.max(2, Math.round(w / 1.6)), Math.max(3, Math.round(h / 3.2)), 0.45, Math.random() < 0.6 ? 'office' : 'resi');
  const m = new THREE.MeshPhysicalMaterial({
    color: '#ffffff', map: T.map, emissive: '#ffffff', emissiveMap: T.emissiveMap, emissiveIntensity: 1.3,
    roughnessMap: T.roughnessMap, roughness: 1, metalness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.08,
  });
  // roof and floor faces use a plain material so the facade texture isn't smeared over them
  const top = surface('pavers', { color: '#7c8088', snow: 1 });
  const geo = wallsRoofBox(w, h, d);
  const mesh = new THREE.Mesh(geo, [m, top]);
  mesh.position.set(x, h / 2, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  B.scene.add(mesh);
  B.colliders.push({ min: new THREE.Vector3(x - w / 2, 0, z - d / 2), max: new THREE.Vector3(x + w / 2, h, z + d / 2), occlude: true });
  // parapet + aircraft warning light
  const roofLight = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), glow('#ff1a1a', 8));
  roofLight.position.set(x + w * 0.3, h + 0.4, z + d * 0.3);
  B.scene.add(roofLight);
  if (Math.random() < 0.5) {
    // a tall lit Christmas tree of lights on the roof
    const tip = new THREE.Mesh(new THREE.ConeGeometry(Math.min(w, d) * 0.22, 4, 12, 1, true), new THREE.MeshBasicMaterial({ color: Math.random() < 0.5 ? '#ff3344' : '#33ff88', wireframe: true }));
    tip.position.set(x, h + 2, z);
    B.scene.add(tip);
  }
}

// ---------------------------------------------------------------- a parked car (extruded profile, clear-coated paint)
let carGeos = null;
function carGeometry() {
  if (carGeos) return carGeos;
  const s = new THREE.Shape();
  // side profile, x = length (front at +x), y = height
  const pts = [[-2.1, 0.32], [-2.15, 0.75], [-2.0, 0.95], [-1.15, 1.0], [-0.75, 1.45], [0.55, 1.47], [1.1, 1.02], [2.0, 0.92], [2.15, 0.7], [2.1, 0.32]];
  s.moveTo(...pts[0]);
  pts.slice(1).forEach((p) => s.lineTo(...p));
  // wheel arches
  s.lineTo(1.75, 0.32); s.absarc(1.35, 0.32, 0.42, 0, Math.PI, false);
  s.lineTo(-0.95, 0.32); s.absarc(-1.35, 0.32, 0.42, 0, Math.PI, false);
  s.lineTo(-2.1, 0.32);
  const body = new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 4, curveSegments: 10 });
  body.translate(0, 0, -0.85);
  const w = new THREE.Shape();
  w.moveTo(-1.05, 1.03); w.lineTo(-0.7, 1.4); w.lineTo(0.5, 1.42); w.lineTo(1.0, 1.04); w.lineTo(-1.05, 1.03);
  const win = new THREE.ExtrudeGeometry(w, { depth: 1.78, bevelEnabled: false });
  win.translate(0, 0, -0.89);
  carGeos = { body, win };
  return carGeos;
}
const paintCache = new Map();
function carPaint(color) {
  if (!paintCache.has(color)) {
    paintCache.set(color, new THREE.MeshPhysicalMaterial({ color, metalness: 0.6, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.04 }));
  }
  return paintCache.get(color);
}
export function car(B, x, z, rotY = 0, color = '#c62828') {
  const g = new THREE.Group();
  const G = carGeometry();
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2; // profile runs along x; the car faces +z
  g.add(inner);
  const body = new THREE.Mesh(G.body, carPaint(color));
  body.castShadow = true; body.receiveShadow = true;
  inner.add(body);
  const glass = new THREE.Mesh(G.win, new THREE.MeshPhysicalMaterial({ color: '#0a0e14', metalness: 0.2, roughness: 0.05, clearcoat: 1 }));
  inner.add(glass);
  // snow on the roof and bonnet
  const snowM = surface('snow', { sparkle: 1 });
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 1.55), snowM);
  roof.position.set(-0.1, 1.52, 0);
  roof.geometry = roundTop(roof.geometry);
  inner.add(roof);
  const hood = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.5), snowM);
  hood.position.set(1.55, 1.0, 0); hood.rotation.z = -0.06;
  inner.add(hood);
  const tyre = new THREE.CylinderGeometry(0.36, 0.36, 0.26, 20);
  const rim = new THREE.CylinderGeometry(0.22, 0.22, 0.27, 12);
  for (const [wx, wz] of [[1.35, 0.78], [1.35, -0.78], [-1.35, 0.78], [-1.35, -0.78]]) {
    const t = new THREE.Mesh(tyre, M.rubber());
    t.rotation.x = Math.PI / 2; t.position.set(wx, 0.36, wz);
    t.castShadow = true;
    inner.add(t);
    const rr = new THREE.Mesh(rim, M.steel());
    rr.rotation.x = Math.PI / 2; rr.position.set(wx, 0.36, wz);
    inner.add(rr);
  }
  for (const sz of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.32), new THREE.MeshPhysicalMaterial({ color: '#dfe6ee', roughness: 0.05, clearcoat: 1, metalness: 0.5 }));
    hl.position.set(2.2, 0.78, sz);
    inner.add(hl);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: '#5a0000', emissive: '#ff1010', emissiveIntensity: 0.6 }));
    tl.position.set(-2.2, 0.82, sz);
    inner.add(tl);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  B.scene.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const hw = (1.85 * c + 4.4 * s) / 2, hd = (1.85 * s + 4.4 * c) / 2;
  B.block(x - hw, 0, z - hd, x + hw, 1.5, z + hd, true);
}
function roundTop(geo) {
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) + 0.04);
  return geo;
}

export function bench(B, x, z, rotY = 0, y = 0) {
  const g = new THREE.Group();
  const along = rotY ? 'z' : 'x';
  const wood = M.wood('#b08a66');
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.05, 0.11), wood);
    slat.position.set(0, 0.46, -0.2 + i * 0.13);
    g.add(slat);
  }
  for (let i = 0; i < 2; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(2, 0.11, 0.05), wood);
    slat.position.set(0, 0.62 + i * 0.15, -0.3);
    slat.rotation.x = -0.15;
    g.add(slat);
  }
  for (const sx of [-0.85, 0.85]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.46, 0.5), M.iron());
    leg.position.set(sx, 0.23, -0.02);
    g.add(leg);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.45, 0.06), M.iron());
    back.position.set(sx, 0.68, -0.32);
    g.add(back);
  }
  const snow = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.05, 0.42), surface('snow', { sparkle: 1 }));
  snow.position.y = 0.51;
  g.add(snow);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, y, z);
  g.rotation.y = along === 'z' ? Math.PI / 2 : 0;
  B.scene.add(g);
  const w = rotY ? 0.6 : 2, d = rotY ? 2 : 0.6;
  B.block(x - w / 2, y, z - d / 2, x + w / 2, y + 0.5, z + d / 2, false);
}

// ---------------------------------------------------------------- furniture
export function sofa(B, x, z, rotY = 0, color = '#8e2430') {
  const g = new THREE.Group();
  const m = M.fabric(color);
  const rb = (w, h, d, px, py, pz) => { const o = new THREE.Mesh(roundedBox(w, h, d, 0.06), m); o.position.set(px, py, pz); g.add(o); return o; };
  rb(2.2, 0.25, 0.9, 0, 0.18, 0);
  rb(0.98, 0.18, 0.75, -0.52, 0.38, 0.06);
  rb(0.98, 0.18, 0.75, 0.52, 0.38, 0.06);
  rb(2.2, 0.6, 0.25, 0, 0.6, -0.33).rotation.x = -0.08;
  for (const sx of [-1.02, 1.02]) rb(0.22, 0.58, 0.9, sx, 0.33, 0);
  const pillow = new THREE.Mesh(roundedBox(0.45, 0.4, 0.14, 0.06), M.fabric('#2e6b34'));
  pillow.position.set(-0.6, 0.62, -0.13); pillow.rotation.z = 0.2;
  g.add(pillow);
  const pillow2 = new THREE.Mesh(roundedBox(0.42, 0.38, 0.14, 0.06), M.fabric('#e8dcc0'));
  pillow2.position.set(0.65, 0.62, -0.13); pillow2.rotation.z = -0.15;
  g.add(pillow2);
  for (const sx of [-0.95, 0.95]) for (const sz of [-0.35, 0.35]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.025, 0.06, 8), M.darkWood());
    f.position.set(sx, 0.03, sz); g.add(f);
  }
  place(B, g, x, z, rotY, 2.2, 0.9, 0.9);
}
export function table(B, x, z, w = 1.4, d = 0.9, color = '#6d4c41') {
  const g = new THREE.Group();
  const wood = M.wood('#c49a78');
  const top = new THREE.Mesh(roundedBox(w, 0.06, d, 0.02), wood); top.position.y = 0.75; g.add(top);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.025, 0.72, 10), wood); l.position.set(sx * (w / 2 - 0.1), 0.36, sz * (d / 2 - 0.1)); g.add(l);
  }
  const runner = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 0.005, 0.32), M.fabric('#8e1b20')); runner.position.y = 0.783; g.add(runner);
  const wax = new THREE.MeshPhysicalMaterial({ color: '#f4ead8', roughness: 0.5, transmission: 0.2, thickness: 0.1 });
  for (const ox of [-0.12, 0.12]) {
    const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), wax); candle.position.set(ox, 0.9, 0); g.add(candle);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffb347').multiplyScalar(6) }));
    flame.scale.set(1, 2.2, 1); flame.position.set(ox, 1.04, 0); g.add(flame);
  }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.position.set(x, 0, z);
  B.scene.add(g);
  B.block(x - w / 2, 0, z - d / 2, x + w / 2, 0.8, z + d / 2, false);
}
export function bed(B, x, z, rotY = 0, color = '#3949ab') {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.35, 2.2), M.darkWood()); frame.position.y = 0.18; g.add(frame);
  const mattress = new THREE.Mesh(roundedBox(1.5, 0.22, 2.05, 0.07), M.fabric('#ece6da')); mattress.position.set(0, 0.45, 0.02); g.add(mattress);
  const blanket = new THREE.Mesh(roundedBox(1.62, 0.1, 1.45, 0.05), M.fabric(color)); blanket.position.set(0, 0.58, 0.35); g.add(blanket);
  for (const sx of [-0.38, 0.38]) {
    const pil = new THREE.Mesh(roundedBox(0.62, 0.14, 0.4, 0.07), M.fabric('#f5f1ea')); pil.position.set(sx, 0.62, -0.78); g.add(pil);
  }
  const head = new THREE.Mesh(roundedBox(1.66, 1.0, 0.1, 0.03), M.darkWood()); head.position.set(0, 0.6, -1.12); g.add(head);
  const stocking = new THREE.Mesh(roundedBox(0.18, 0.35, 0.08, 0.03), M.fabric('#b71c1c')); stocking.position.set(0.5, 0.85, -1.2); g.add(stocking);
  place(B, g, x, z, rotY, 1.6, 2.2, 0.6);
}
// dorm furniture in light oak: a twin bed with a slatted headboard, a desk with its chair, a television on a low cabinet
const lightOak = () => surface('planks', { color: new THREE.Color(4.2, 3.6, 2.4), scale: 1.4, roughness: 0.8 });
const rail = (g, m, w, h, d, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); return o; };
export function twinBed(B, x, z, rotY = 0, color = '#24446e') {
  const g = new THREE.Group(), w = lightOak(), soft = (a, b, c, r, col, y, pz) => { const o = new THREE.Mesh(roundedBox(a, b, c, r), M.fabric(col)); o.position.set(0, y, pz); g.add(o); return o; };
  for (const s of [-1, 1]) { rail(g, w, 0.04, 0.16, 2.0, s * 0.49, 0.36, 0); rail(g, w, 0.07, 1.05, 0.07, s * 0.48, 0.525, -1.02); rail(g, w, 0.07, 0.55, 0.07, s * 0.48, 0.275, 1.02); }
  rail(g, w, 1.04, 0.07, 0.08, 0, 1.06, -1.02); rail(g, w, 0.9, 0.06, 0.05, 0, 0.62, -1.02); rail(g, w, 0.9, 0.16, 0.05, 0, 0.36, 1.02);
  for (let i = 0; i < 6; i++) rail(g, w, 0.05, 0.4, 0.03, -0.375 + i * 0.15, 0.84, -1.02);
  soft(0.94, 0.22, 1.96, 0.06, '#e6e2dc', 0.52, 0); soft(1.02, 0.12, 1.4, 0.05, color, 0.61, 0.3); soft(0.68, 0.15, 0.42, 0.07, color, 0.7, -0.72).rotation.x = 0.25;
  place(B, g, x, z, rotY, 1.04, 2.1, 0.66);
}
export function desk(B, x, z, rotY = 0) { // its back is towards -z
  const g = new THREE.Group(), w = lightOak(), dark = mat('#1b1d20', { roughness: 0.4 });
  rail(g, w, 1.2, 0.04, 0.6, 0, 0.75, 0); for (const s of [-1, 1]) for (const d of [-0.26, 0.26]) rail(g, w, 0.05, 0.73, 0.05, s * 0.56, 0.365, d);
  rail(g, w, 1.1, 0.1, 0.03, 0, 0.67, 0.26); rail(g, w, 1.1, 0.05, 0.03, 0, 0.15, -0.26);
  rail(g, dark, 0.36, 0.015, 0.25, 0.05, 0.778, 0.05); rail(g, dark, 0.36, 0.24, 0.015, 0.05, 0.89, -0.09).rotation.x = -0.25;                   // a laptop
  rail(g, mat('#c8ccd0', { roughness: 0.5 }), 0.03, 0.38, 0.03, -0.42, 0.96, -0.18); rail(g, glow('#ffe2b0', 1.6), 0.22, 0.05, 0.08, -0.34, 1.15, -0.14); // and a lamp
  rail(g, w, 0.42, 0.04, 0.42, 0.05, 0.46, 0.34); rail(g, w, 0.42, 0.42, 0.03, 0.05, 0.75, 0.55);
  for (const s of [-1, 1]) for (const d of [0.16, 0.53]) rail(g, w, 0.035, 0.46, 0.035, 0.05 + s * 0.18, 0.23, d);
  place(B, g, x, z, rotY, 1.2, 0.6, 0.78);
}
export function television(B, x, z, rotY = 0) { // faces +z
  const g = new THREE.Group(), dark = mat('#101214', { roughness: 0.25 }), c = document.createElement('canvas'); c.width = 256; c.height = 144;
  const k = c.getContext('2d'), sky = k.createLinearGradient(0, 0, 0, 144); sky.addColorStop(0, '#0e1c4a'); sky.addColorStop(1, '#4a6ab0'); k.fillStyle = sky; k.fillRect(0, 0, 256, 144); // a snowy Christmas film
  k.fillStyle = '#eef4ff'; k.beginPath(); k.ellipse(128, 160, 190, 52, 0, 0, 7); k.fill(); k.fillStyle = '#1e5a34'; for (const [px, s] of [[70, 1], [186, 1.3], [225, 0.8]]) for (let i = 0; i < 3; i++) { k.beginPath(); k.moveTo(px, 118 - (70 - i * 18) * s); k.lineTo(px - (12 + i * 6) * s, 118 - (38 - i * 18) * s); k.lineTo(px + (12 + i * 6) * s, 118 - (38 - i * 18) * s); k.fill(); }
  k.fillStyle = '#ffffff'; for (let i = 0; i < 50; i++) k.fillRect((i * 67) % 256, (i * 41) % 130, 2, 2);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace;
  rail(g, M.wood('#5a4636'), 1.7, 0.45, 0.4, 0, 0.225, 0); rail(g, dark, 0.5, 0.03, 0.24, 0, 0.465, 0); rail(g, dark, 0.1, 0.12, 0.06, 0, 0.53, 0); rail(g, dark, 1.46, 0.86, 0.05, 0, 1.0, 0);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.79), new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: 0.9, roughness: 0.3 })); scr.position.set(0, 1.0, 0.027); g.add(scr);
  place(B, g, x, z, rotY, 1.7, 0.4, 1.4);
}
export function shelf(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const wood = M.darkWood();
  const side = (px) => { const o = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.4), wood); o.position.set(px, 1.1, 0); g.add(o); };
  side(-0.78); side(0.78);
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.2, 0.03), wood); back.position.set(0, 1.1, -0.19); g.add(back);
  for (let r = 0; r <= 4; r++) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.04, 0.4), wood); b.position.set(0, 0.06 + r * 0.52, 0); g.add(b); }
  const cols = ['#7b1f1f', '#1f3b6b', '#2b5a2e', '#8a6d1f', '#4a2560', '#3c3c3c', '#9a8a70'];
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let r = 0; r < 4; r++) {
    let px = -0.72;
    while (px < 0.68) {
      const bw = 0.04 + rnd() * 0.05, bh = 0.28 + rnd() * 0.16;
      const b = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, 0.24 + rnd() * 0.06), M.fabric(cols[Math.floor(rnd() * cols.length)]));
      b.position.set(px + bw / 2, 0.08 + r * 0.52 + bh / 2, 0.02);
      if (rnd() < 0.1) b.rotation.z = 0.25;
      g.add(b);
      px += bw + 0.005;
    }
  }
  place(B, g, x, z, rotY, 1.6, 0.4, 2.2, true);
}
export function counter(B, x, z, w, rotY = 0) {
  const g = new THREE.Group();
  const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, 0.66), surface('planks', { color: '#e8e2d6', scale: 0.9 })); c.position.y = 0.45; g.add(c);
  const top = new THREE.Mesh(roundedBox(w + 0.05, 0.05, 0.72, 0.015), M.marble()); top.position.y = 0.93; g.add(top);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.025, 24), new THREE.MeshPhysicalMaterial({ color: '#f7f7f2', roughness: 0.15, clearcoat: 1 })); plate.position.set(0, 0.97, 0); g.add(plate);
  for (let i = 0; i < 5; i++) {
    const ck = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.015, 12), mat('#b9783e', { roughness: 0.9 }));
    ck.position.set(Math.cos(i * 1.3) * 0.1, 0.99 + (i % 2) * 0.012, Math.sin(i * 1.3) * 0.1);
    g.add(ck);
  }
  const milk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.15, 16), new THREE.MeshPhysicalMaterial({ color: '#fbfbf8', roughness: 0.2, transmission: 0.1, clearcoat: 1 })); milk.position.set(0.3, 1.03, 0); g.add(milk);
  place(B, g, x, z, rotY, w, 0.7, 1.0);
}
export function fireplace(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const brick = M.brick('#ffffff');
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.4, 0.6), brick); body.position.y = 0.7; g.add(body);
  const mantel = new THREE.Mesh(roundedBox(2.0, 0.1, 0.72, 0.02), M.darkWood()); mantel.position.set(0, 1.42, 0.03); g.add(mantel);
  const hole = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.7, 0.05), mat('#090807', { roughness: 1 })); hole.position.set(0, 0.45, 0.29); g.add(hole);
  for (let i = 0; i < 3; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 0.7, 10), surface('bark', { object: true, scale: 0.2 }));
    log.rotation.z = Math.PI / 2; log.rotation.y = (i - 1) * 0.25; log.position.set(0, 0.17 + (i === 2) * 0.1, 0.36);
    g.add(log);
  }
  const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a1a').multiplyScalar(4), transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false });
  const flames = [];
  for (let i = 0; i < 5; i++) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.08 + Math.random() * 0.05, 0.35, 8), fireMat);
    f.position.set(-0.24 + i * 0.12, 0.42, 0.37);
    g.add(f);
    flames.push(f);
  }
  for (let i = 0; i < 3; i++) {
    const st = new THREE.Mesh(roundedBox(0.2, 0.4, 0.08, 0.03), M.fabric(i % 2 ? '#2e6b34' : '#a31c22')); st.position.set(-0.5 + i * 0.5, 1.15, 0.34); g.add(st);
  }
  const l = new THREE.PointLight('#ff8a2a', 5, 8, 1.6); l.position.set(0, 0.6, 0.9); g.add(l);
  place(B, g, x, z, rotY, 1.8, 0.6, 1.4);
  g.userData.update = (t) => {
    flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (11 + i * 3) + i) * 0.25; f.scale.x = 1 + Math.sin(t * 7 + i * 2) * 0.12; });
    l.intensity = 5 + Math.sin(t * 17) * 0.8 + Math.sin(t * 29) * 0.5;
  };
  B.animated.push(g);
}
export function tv(B, x, z, rotY = 0) {
  const g = new THREE.Group();
  const stand = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.45), M.darkWood()); stand.position.y = 0.25; g.add(stand);
  const bezel = new THREE.Mesh(roundedBox(1.24, 0.74, 0.05, 0.01), mat('#0c0c0e', { roughness: 0.4 })); bezel.position.y = 0.92; g.add(bezel);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.68), new THREE.MeshPhysicalMaterial({ color: '#05070c', emissive: '#2f48c8', emissiveIntensity: 0.6, roughness: 0.05, clearcoat: 1 }));
  screen.position.set(0, 0.92, 0.027); g.add(screen);
  place(B, g, x, z, rotY, 1.4, 0.45, 1.25);
}
export function presentPile(B, x, z, n = 3, y = 0) {
  for (let i = 0; i < n; i++) {
    const p = makePresent(0.3 + Math.random() * 0.2, i + 2);
    p.position.set(x + (Math.random() - 0.5) * 0.8, y, z + (Math.random() - 0.5) * 0.8);
    p.rotation.y = Math.random() * 3;
    B.scene.add(p);
  }
}
export function rug(B, x, z, w, d, color = '#7a2020') {
  const r = new THREE.Mesh(new THREE.BoxGeometry(w, 0.02, d), M.fabric(new THREE.Color(color).multiplyScalar(0.75).getStyle()));
  r.position.set(x, 0.02, z); r.receiveShadow = true;
  B.scene.add(r);
}
export function ceilingLight(B, x, z, y, color = '#ffe0b2', intensity = 4, dist = 11) {
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.35, 0.22, 24, 1, true), new THREE.MeshStandardMaterial({ color: '#f4efe6', emissive: color, emissiveIntensity: 0.6, side: THREE.DoubleSide, roughness: 0.8 }));
  shade.position.set(x, y - 0.35, z);
  B.scene.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), glow(color, 8));
  bulb.position.set(x, y - 0.42, z);
  B.scene.add(bulb);
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.25, 4), mat('#222'));
  cord.position.set(x, y - 0.12, z);
  B.scene.add(cord);
  const l = new THREE.PointLight(color, intensity * 3.5, dist, 1.5);
  l.position.set(x, y - 0.55, z);
  B.scene.add(l);
}
export function wreath(B, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  const card = foliage('needles', '#bfd8b8');
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.26), card);
    p.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, (i % 2) * 0.04);
    p.rotation.z = a + Math.PI / 2;
    g.add(p);
  }
  const berryM = new THREE.MeshPhysicalMaterial({ color: '#b3121b', roughness: 0.2, clearcoat: 1 });
  for (let i = 0; i < 10; i++) {
    const a = i * 0.63 + 0.3;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), berryM);
    b.position.set(Math.cos(a) * 0.36, Math.sin(a) * 0.36, 0.08);
    g.add(b);
  }
  const bow = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 16), new THREE.MeshPhysicalMaterial({ color: '#a8101a', sheen: 1, sheenColor: new THREE.Color('#ff6060'), roughness: 0.5 }));
  bow.scale.set(1.6, 1, 0.6);
  bow.position.set(0, -0.38, 0.08);
  g.add(bow);
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  B.scene.add(g);
}

// A box whose four walls form one draw group (material 0) and top+bottom another (material 1),
// instead of BoxGeometry's six groups: a third of the draw calls for buildings.
export function wallsRoofBox(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const idx = geo.index.array;
  const face = (k) => Array.from(idx.slice(k * 6, k * 6 + 6));
  const order = [...face(0), ...face(1), ...face(4), ...face(5), ...face(2), ...face(3)];
  geo.setIndex(order);
  geo.clearGroups();
  geo.addGroup(0, 24, 0);
  geo.addGroup(24, 12, 1);
  return geo;
}

// Box with softly rounded edges
export function roundedBox(w, h, d, r) {
  const seg = 4;
  const geo = new THREE.BoxGeometry(w, h, d, seg, seg, seg);
  const p = geo.attributes.position;
  const v = new THREE.Vector3(), c = new THREE.Vector3();
  const hw = w / 2 - r, hh = h / 2 - r, hd = d / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -hw, hw), THREE.MathUtils.clamp(v.y, -hh, hh), THREE.MathUtils.clamp(v.z, -hd, hd));
    const dl = v.clone().sub(c);
    if (dl.lengthSq() > 1e-9) v.copy(c).add(dl.normalize().multiplyScalar(r));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}

// rotate a prop group and add an axis-aligned collider for its footprint
function place(B, g, x, z, rotY, w, d, h, occlude = false) {
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  B.scene.add(g);
  const c = Math.abs(Math.cos(rotY)), s = Math.abs(Math.sin(rotY));
  const hw = (w * c + d * s) / 2, hd = (w * s + d * c) / 2;
  B.block(x - hw, 0, z - hd, x + hw, h, z + hd, occlude);
}

export { makeSantaHat };

// Build furniture with the y = 0 helpers into a scratch builder, then move it all to (ox, oy, oz).
export function furnish(B, fn, ox = 0, oy = 0, oz = 0) {
  const F = new (B.constructor)();
  fn(F);
  for (const c of F.scene.children.slice()) { c.position.x += ox; c.position.y += oy; c.position.z += oz; B.scene.add(c); }
  for (const c of F.colliders) {
    c.min.x += ox; c.max.x += ox; c.min.y += oy; c.max.y += oy; c.min.z += oz; c.max.z += oz;
    if (c.obb) { c.obb.cx += ox; c.obb.cz += oz; }
    if (c.cyl) { c.cyl.x += ox; c.cyl.z += oz; }
    B.colliders.push(c);
  }
  for (const h of F.hiding) B.hiding.push({ ...h, x: h.x + ox, z: h.z + oz, y: (h.y ?? 0) + oy });
  for (const t of F.treeSpots) B.treeSpots.push({ ...t, x: t.x + ox, z: t.z + oz, y: (t.y ?? 0) + oy });
  for (const a of F.animated) B.animated.push(a);
}
