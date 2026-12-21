// Scene 2: Lion University, a gothic stone campus (inspired by Duke University's West Campus).
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow, makeSantaHat } from '../models.js';
import { bench, wreath, M } from './common.js';
import { surface } from '../materials.js';

// Duke-style multi-coloured ashlar stone, with a dusting of snow on every ledge
const stoneM = () => surface('ashlar', { snow: 0.9, sparkle: 0.6 });
const stoneDarkM = () => surface('ashlar', { color: '#a89c8c', snow: 0.9, sparkle: 0.6 });
const slateM = () => surface('slate', { snow: 0.75, sparkle: 0.8, physical: { clearcoat: 0.5, clearcoatRoughness: 0.2 } });
const STONE = stoneM;
const STONE_DARK = stoneDarkM;

// leaded "diamond quarry" glass, glowing from inside
const leadCache = new Map();
function leadedGlass(color, stained = false) {
  const key = color + stained;
  if (leadCache.has(key)) return leadCache.get(key);
  const c = document.createElement('canvas');
  c.width = 128; c.height = 256;
  const g = c.getContext('2d');
  const cols = ['#9a1c1c', '#1c3f8a', '#b8901c', '#2a6a34', '#5a1f72', '#a85a12', '#123a6a'];
  for (let y = -16; y < 272; y += 16) for (let x = -16; x < 144; x += 16) {
    const ox = ((y / 16) % 2) * 8;
    const base = new THREE.Color(stained ? cols[Math.floor(Math.random() * cols.length)] : color);
    base.offsetHSL(0, 0, (Math.random() - 0.5) * 0.12);
    g.fillStyle = base.getStyle();
    g.beginPath(); g.moveTo(x + ox, y - 9); g.lineTo(x + ox + 8, y); g.lineTo(x + ox, y + 9); g.lineTo(x + ox - 8, y); g.closePath(); g.fill();
  }
  g.strokeStyle = '#1a1410'; g.lineWidth = 1.6;
  for (let k = -300; k < 400; k += 11.3) {
    g.beginPath(); g.moveTo(k, 0); g.lineTo(k + 256 * 0.9, 256); g.stroke();
    g.beginPath(); g.moveTo(k, 256); g.lineTo(k + 256 * 0.9, 0); g.stroke();
  }
  g.lineWidth = 5; g.strokeRect(0, 0, 128, 256);
  g.fillStyle = '#1a1410'; g.fillRect(62, 0, 4, 256); g.fillRect(0, 150, 128, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ color: '#202020', emissive: '#ffffff', emissiveMap: t, emissiveIntensity: stained ? 0.9 : 1.1, roughness: 0.15, metalness: 0.2, side: THREE.DoubleSide });
  leadCache.set(key, m);
  return m;
}

function lancetShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w * 0.8);
  s.quadraticCurveTo(-w / 2, h - w * 0.15, 0, h);
  s.quadraticCurveTo(w / 2, h - w * 0.15, w / 2, h - w * 0.8);
  s.lineTo(w / 2, 0);
  const geo = new THREE.ShapeGeometry(s);
  // planar UVs so window textures map onto the pointed arch
  const p = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h);
  return geo;
}

// A gothic hall: solid stone block, steep slate roof, pinnacles, buttresses, glowing lancet windows.
function gothicHall(B, x1, z1, x2, z2, h, { windows = true, glowColor = '#ffcf70' } = {}) {
  const w = x2 - x1, d = z2 - z1;
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const stone = STONE();
  B.box(cx, 0, cz, w, h, d, stone);
  // moulded string course and plinth
  B.box(cx, h - 0.35, cz, w + 0.3, 0.35, d + 0.3, STONE_DARK(), { collide: false });
  B.box(cx, 0, cz, w + 0.2, 0.6, d + 0.2, STONE_DARK(), { collide: false, occlude: false });
  // roof prism along the long axis
  const alongX = w >= d;
  const span = alongX ? d : w, len = alongX ? w : d;
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2 - 0.2, 0); shape.lineTo(0, span * 0.6); shape.lineTo(span / 2 + 0.2, 0); shape.lineTo(-span / 2 - 0.2, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: len + 0.4, bevelEnabled: false });
  roofGeo.translate(0, 0, -(len + 0.4) / 2);
  const roof = new THREE.Mesh(roofGeo, slateM());
  roof.position.set(cx, h, cz);
  if (alongX) roof.rotation.y = Math.PI / 2;
  roof.castShadow = true;
  B.scene.add(roof);
  // pinnacles at corners + along the eaves
  const pin = STONE_DARK();
  const pinGeo = new THREE.ConeGeometry(0.22, 1.4, 6);
  const n = Math.max(2, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = -len / 2 + (i / n) * len;
    for (const sgn of [-1, 1]) {
      const p = new THREE.Mesh(pinGeo, pin);
      if (alongX) p.position.set(cx + t, h + 0.7, cz + sgn * d / 2);
      else p.position.set(cx + sgn * w / 2, h + 0.7, cz + t);
      B.scene.add(p);
    }
  }
  if (!windows) return;
  // lancet windows + buttresses on the long faces
  const winGeo = lancetShape(0.9, 2.4);
  const winMat = leadedGlass(glowColor);
  for (let i = 0; i < n; i++) {
    const t = -len / 2 + ((i + 0.5) / n) * len;
    for (const sgn of [-1, 1]) {
      for (const level of h > 7 ? [1.2, 4.6] : [1.2]) {
        const win = new THREE.Mesh(winGeo, winMat);
        if (alongX) { win.position.set(cx + t, level, cz + sgn * (d / 2 + 0.02)); win.rotation.y = sgn > 0 ? 0 : Math.PI; }
        else { win.position.set(cx + sgn * (w / 2 + 0.02), level, cz + t); win.rotation.y = sgn > 0 ? Math.PI / 2 : -Math.PI / 2; }
        B.scene.add(win);
      }
      // buttress (decor only, thin)
      const bt = new THREE.Mesh(new THREE.BoxGeometry(alongX ? 0.4 : 0.6, h * 0.8, alongX ? 0.6 : 0.4), pin);
      const tt = -len / 2 + (i / n) * len;
      if (alongX) bt.position.set(cx + tt, h * 0.4, cz + sgn * (d / 2 + 0.25));
      else bt.position.set(cx + sgn * (w / 2 + 0.25), h * 0.4, cz + tt);
      bt.castShadow = true;
      B.scene.add(bt);
    }
  }
}

function lionStatue(B, x, z) {
  B.box(x, 0, z, 2.4, 1.4, 3.2, STONE_DARK());
  const g = new THREE.Group();
  const bronze = surface('metal', { object: true, color: '#8a6a3e', metalness: 1, roughness: 0.9, scale: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.3, 6, 12), bronze);
  body.rotation.x = Math.PI / 2; body.position.y = 0.7; g.add(body);
  const mane = new THREE.Mesh(new THREE.SphereGeometry(0.75, 24, 16), surface('metal', { object: true, color: '#5e6e4e', metalness: 0.7, roughness: 1, scale: 0.4 }));
  mane.position.set(0, 1.3, 0.85); g.add(mane);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.48, 16, 12), bronze);
  head.position.set(0, 1.35, 1.25); g.add(head);
  for (const sx of [-0.35, 0.35]) for (const sz of [-0.6, 0.6]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.6, 8), bronze);
    leg.position.set(sx, 0.3, sz); g.add(leg);
  }
  const hat = makeSantaHat(0.55);
  hat.position.set(0, 1.75, 1.2); hat.rotation.x = -0.3; g.add(hat);
  g.traverse((o) => { o.castShadow = true; });
  g.position.set(x, 1.4, z);
  B.scene.add(g);
}

export default {
  id: 'uni',
  title: 'Lion University',
  objective: 'Find the Christmas tree somewhere on the gothic campus and leave a present.',
  briefing: `<p>Freezing rain patters on the stone towers of <b>Lion University</b>. Its grand gothic chapel glows in the dark.</p>
    <p>A Christmas tree is hidden somewhere on campus — maybe in the chapel, the gardens, the cloisters or behind the library.
    The campus security bears are on patrol, and one is guarding the main gate. Is there another way in?</p>`,
  success: 'The students of Lion University will find a present under their tree when they come back from winter break!',
  spawn: [0, 40, Math.PI],
  bounds: [-62, -72, 62, 44],
  info: { kicker: 'Delivery 2 · Lion University campus', facts: ['🕛 12:15 AM', '🌡️ 1 °C', '🌧️ Freezing rain', '⛪ Gothic chapel, est. 1838'] },
  establish: { from: [48, 48, 34], via: [26, 24, 52], to: [-6, 4.5, 50], look: [0, 14, -44], lookTo: [0, 6, -10], dur: 8.5 },
  build() {
    const B = new Builder();
    B.config = {
      vision: 11, fog: ['#1c2233', 30, 130], sky: '#04060d', weather: 'rain', ambient: 0.4, moon: 1.0,
      hemi: ['#5d6f99', '#2a2a22'], env: 1.3, exposure: 1.35,
      skyOpts: { glow: '#d08850', glowAmt: 0.18, milky: 0.4, stars: 0.6 },
    };

    // ground: frosty lawns with patches of old snow + rain-soaked stone paths that mirror the lamps
    B.ground(400, 400, surface('lawn', { snow: 0.55, sparkle: 0.5 }));
    const path = surface('pavers', { color: '#b8a890', scale: 3, physical: { clearcoat: 0.9, clearcoatRoughness: 0.12 } });
    const strip = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), path); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.receiveShadow = true; B.scene.add(m); };
    strip(0, -4, 4, 70);   // main walk north-south
    strip(0, -33, 70, 4);  // cross walk
    strip(0, 26, 50, 4);
    strip(-29, -5, 4, 4); strip(29, -5, 4, 4);
    strip(-40, -5, 22, 3); strip(40, -5, 22, 3);

    // ---------------------------------------------- outer wall with the main gate
    const wallM = STONE_DARK();
    B.wallX(30, -62, 62, 3.2, wallM, [[-4, 4], [-41, -38]], 0.8);
    // gate arch
    for (const sx of [-5, 5]) { B.box(sx, 0, 30, 2, 7, 2, STONE()); const p = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.5, 4), STONE_DARK()); p.position.set(sx, 8.2, 30); B.scene.add(p); }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(4, 0.45, 8, 24, Math.PI), STONE());
    archTop.position.set(0, 5.2, 30); B.scene.add(archTop);
    B.lights(new THREE.Vector3(-4, 6, 30.8), new THREE.Vector3(4, 6, 30.8), 14, 0.6);
    wreath(B, -5, 4.5, 31.05); wreath(B, 5, 4.5, 31.05);
    // perimeter
    B.block(-70, 0, -80, -62, 20, 50);
    B.block(62, 0, -80, 70, 20, 50);
    B.block(-70, 0, -80, 70, 20, -72);
    B.block(-70, 0, 44, 70, 20, 50);
    B.wallX(-72, -62, 62, 4, wallM, [], 0.8);
    B.wallZ(-62, -72, 30, 4, wallM, [], 0.8);
    B.wallZ(62, -72, 30, 4, wallM, [], 0.8);
    // outside the gate: hedges & lamps
    for (const x of [-14, -8, 8, 14]) B.lamp(x, 33, 4, '#ffe0a0');
    B.bush(-20, 34, 1.2); B.bush(20, 34, 1.2); B.bush(-34, 34, 1.1); B.bush(-46, 34, 1.1);

    // ---------------------------------------------- the quad (x -18..18, z -30..22)
    gothicHall(B, -34, 6, -22, 24, 7);
    gothicHall(B, -34, -30, -22, -8, 7);
    gothicHall(B, 22, 6, 34, 24, 7);
    gothicHall(B, 22, -30, 34, -8, 7);
    // arches over the side passages
    for (const sx of [-28, 28]) {
      const a = new THREE.Mesh(new THREE.TorusGeometry(3, 0.5, 8, 20, Math.PI), STONE());
      a.rotation.y = Math.PI / 2; a.position.set(sx, 4, -1); B.scene.add(a);
      B.box(sx, 5, -1, 12, 2, 6, STONE());
    }
    lionStatue(B, 0, -2);
    for (const [x, z] of [[-10, 14], [10, 14], [-10, -18], [10, -18]]) B.bush(x, z, 1.2);
    for (const [x, z] of [[-16, 0], [16, 0], [-16, -26], [16, 20]]) B.bush(x, z, 1.0);
    for (const z of [16, 4, -12, -24]) { B.lamp(-3, z, 4, '#ffe0a0', 0, 8); B.lamp(3, z, 4, '#ffe0a0', 0, 8); }
    bench(B, -6, 8, Math.PI / 2); bench(B, 6, 8, Math.PI / 2);
    B.snowman(12, 6);

    // ---------------------------------------------- west cloister (x -60..-36)
    gothicHall(B, -60, -30, -50, 24, 8);
    gothicHall(B, -48, 14, -36, 24, 6);
    for (let z = -26; z <= 8; z += 6) { B.box(-36.5, 0, z, 0.8, 4, 0.8, STONE()); }
    B.box(-36.5, 4, -9, 0.8, 0.6, 36, STONE(), { collide: false });
    for (const [x, z] of [[-44, -18], [-42, 0], [-46, -28], [-40, 10]]) B.bush(x, z, 1.1);
    B.lamp(-41, -10, 3.5, '#ffd27a');
    // ---------------------------------------------- east: library (x 40..56, z -18..8)
    gothicHall(B, 40, -18, 56, 8, 10);
    gothicHall(B, 38, -30, 46, -24, 5);
    for (const [x, z] of [[38, 12], [52, 18], [58, -22], [48, 20]]) B.bush(x, z, 1.1);
    B.lamp(37, -4, 4, '#ffd27a');
    B.lamp(50, 16.5, 4, '#ffd27a');

    // ---------------------------------------------- the chapel (x -7..7, z -64..-38)
    const chapelStone = STONE();
    const CH = 9;
    B.wallX(-38, -7, 7, CH, chapelStone, [[-1.8, 1.8]], 0.8);
    B.wallX(-64, -7, 7, CH, chapelStone, [], 0.8);
    B.wallZ(-7, -64, -38, CH, chapelStone, [[-48, -46.2]], 0.8); // small side door (west)
    B.wallZ(7, -64, -38, CH, chapelStone, [], 0.8);
    B.box(0, CH, -51, 15, 0.5, 27, M.plaster('#c9bda8')); // vaulted ceiling
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-8, 0); roofShape.lineTo(0, 6); roofShape.lineTo(8, 0); roofShape.lineTo(-8, 0);
    const rg = new THREE.ExtrudeGeometry(roofShape, { depth: 27, bevelEnabled: false });
    rg.translate(0, 0, -27 / 2);
    const chRoof = new THREE.Mesh(rg, slateM());
    chRoof.position.set(0, CH + 0.5, -51); B.scene.add(chRoof);
    // great tower above the entrance
    B.box(-3.2, 0, -37, 2.2, 3.5, 3, chapelStone);
    B.box(3.2, 0, -37, 2.2, 3.5, 3, chapelStone);
    B.box(0, 3.5, -37, 8.6, 22, 3.4, chapelStone);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4, 6), STONE_DARK());
      p.position.set(sx * 3.8, 27.5, -37 + sz * 1.4); B.scene.add(p);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 4), STONE_DARK());
    spire.position.set(0, 29.5, -37); spire.rotation.y = Math.PI / 4; B.scene.add(spire);
    const bell = new THREE.Mesh(lancetShape(2, 5), leadedGlass('#ffcf70'));
    bell.position.set(0, 16, -35.25); B.scene.add(bell);
    const entranceArch = new THREE.Mesh(lancetShape(3.6, 4.4), M.darkWood());
    entranceArch.position.set(0, 0, -35.2); B.scene.add(entranceArch);
    // stained glass
    const sg = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'];
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(lancetShape(1.4, 4.5), leadedGlass(sg[i], true));
      w.position.set(sx * 7.45, 2.5, -42 - i * 4.6); w.rotation.y = sx * Math.PI / 2;
      B.scene.add(w);
    }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.2, 32), leadedGlass('#7e57c2', true));
    rose.position.set(0, 6, -63.55); B.scene.add(rose);
    // inside: pews, altar, candles
    const floorStone = new THREE.Mesh(new THREE.PlaneGeometry(14, 26), surface('marble', { color: '#d8cfc0', scale: 2.4, physical: { clearcoat: 0.6, clearcoatRoughness: 0.2 } }));
    floorStone.rotation.x = -Math.PI / 2; floorStone.position.set(0, 0.015, -51); floorStone.receiveShadow = true; B.scene.add(floorStone);
    const nave = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 24), M.fabric('#5a1616'));
    nave.rotation.x = -Math.PI / 2; nave.position.set(0, 0.02, -51); B.scene.add(nave);
    for (let z = -43; z >= -55; z -= 2.2) {
      B.box(-3.5, 0, z, 3.8, 0.9, 0.7, M.darkWood(), { occlude: false });
      B.box(3.5, 0, z, 3.8, 0.9, 0.7, M.darkWood(), { occlude: false });
    }
    B.box(0, 0, -60.5, 5, 0.6, 3, STONE());
    B.box(0, 0.6, -61.2, 3, 1, 0.9, M.marble());
    B.box(0, 1.6, -61.2, 3.1, 0.02, 0.95, M.fabric('#efe6cf'), { collide: false });
    for (const [x, z] of [[-5, -58], [5, -58], [-5, -44], [5, -44], [0, -50]]) {
      const l = new THREE.PointLight('#ffb74d', 11, 14, 1.5);
      l.position.set(x, 3, z); B.scene.add(l);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 12), new THREE.MeshPhysicalMaterial({ color: '#f3ead8', roughness: 0.5, transmission: 0.15, thickness: 0.2 }));
      c.position.set(x, 0.7, z + (z < -55 ? 0 : 0)); B.scene.add(c);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), glow('#ffb347', 8));
      f.scale.set(1, 2, 1);
      f.position.set(x, 1.45, z); B.scene.add(f);
    }
    B.bush(-5.6, -62.3, 0.7, 0, '#2e6b34', false);
    B.bush(5.6, -40, 0.7, 0, '#2e6b34', false);

    // ---------------------------------------------- gardens west of the chapel, with a frozen pond
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 48), surface('ice', { color: '#9fc4d8', scale: 4, normal: 0.5, physical: { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03 } }));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(4.1, 0.25, 8, 48), STONE());
    rim.rotation.x = -Math.PI / 2; rim.position.set(-20, 0.05, -44); B.scene.add(rim);
    pond.rotation.x = -Math.PI / 2; pond.position.set(-20, 0.03, -44); B.scene.add(pond);
    B.pond = { x: -20, z: -44, r: 4 };
    // gazebo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.box(-24 + Math.cos(a) * 3, 0, -56 + Math.sin(a) * 3, 0.3, 3, 0.3, M.wood('#f4f1ea'), { occlude: false });
    }
    const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.8, 6), surface('metal', { color: '#4f8a72', metalness: 0.6, roughness: 0.7, snow: 0.8 }));
    gzRoof.position.set(-24, 3.9, -56); B.scene.add(gzRoof);
    B.lights(new THREE.Vector3(-27, 3, -56), new THREE.Vector3(-21, 3, -56), 10, 0.3);
    for (const [x, z] of [[-14, -40], [-30, -46], [-14, -60], [-32, -62], [-12, -50]]) B.bush(x, z, 1.1);
    B.lamp(-18, -52, 3.5, '#ffd27a');
    // east: science hall
    gothicHall(B, 14, -66, 34, -52, 8, { glowColor: '#bfe3ff' });
    for (const [x, z] of [[14, -44], [26, -42], [36, -60], [20, -70]]) B.bush(x, z, 1.1);
    B.lamp(22, -46, 3.5, '#ffd27a');

    // ---------------------------------------------- old firs around the campus (outside the walls)
    for (let i = 0; i < 46; i++) {
      const side = i % 3;
      const x = side === 0 ? -66 - Math.random() * 14 : side === 1 ? 66 + Math.random() * 14 : -60 + Math.random() * 120;
      const z = side === 2 ? -76 - Math.random() * 14 : -70 + Math.random() * 110;
      B.fir(x, z, 9 + Math.random() * 7);
    }

    // ---------------------------------------------- tree candidates
    B.tree(0, -58.5);       // in front of the chapel altar
    B.tree(5.8, -61);       // chapel, beside the altar
    B.tree(-24, -56);       // under the gazebo
    B.tree(-46, 20 - 9);    // cloister
    B.tree(-46, -26);       // cloister south corner
    B.tree(52, -26);        // behind the library
    B.tree(50, 22);         // library lawn
    B.tree(30, -46);        // science hall yard
    B.tree(-54, 34);        // outside the wall, west corner (sneaky!)

    // ---------------------------------------------- campus security bears
    B.patrol([[7, 26, -Math.PI / 2]]);                                  // gate guard (stationary)
    B.patrol([[-14, 18, 1], [14, 18, 1], [14, -26, 1], [-14, -26, 1]]);  // quad loop
    B.patrol([[0, 20, 2], [0, 3, 0], [-3, -2, 0], [0, -7, 0], [0, -30, 2], [0, -7, 0], [3, -2, 0], [0, 3, 0]]); // main walk
    B.patrol([[0, -41, 1.5], [0, -57, 2], [-6, -57, 0], [-6, -42, 1]]); // chapel interior
    B.patrol([[-28, -40, 1], [-14, -52, 1], [-14, -63, 1], [-30, -65, 1]]); // gardens
    B.patrol([[-44, -26, 1.5], [-44, 9, 1.5]]);                          // cloister
    B.patrol([[36, -26, 1], [36, 14, 1], [56, 14, 1], [36, 14, 0]]);    // library
    B.patrol([[12, -36, 1], [36, -36, 1], [36, -48, 1]]);                // science hall
    return B;
  },
  ice(x, z) { return Math.hypot(x + 20, z + 44) < 4; },
};
