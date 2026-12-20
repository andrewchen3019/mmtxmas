// Scene 2: Lion University, a gothic stone campus (inspired by Duke University's West Campus).
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow, makeSantaHat } from '../models.js';
import { bench, wreath } from './common.js';

const STONE = '#c2b291';
const STONE_DARK = '#8b7b61';

function lancetShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0);
  s.lineTo(-w / 2, h - w * 0.8);
  s.quadraticCurveTo(-w / 2, h - w * 0.15, 0, h);
  s.quadraticCurveTo(w / 2, h - w * 0.15, w / 2, h - w * 0.8);
  s.lineTo(w / 2, 0);
  return new THREE.ShapeGeometry(s);
}

// A gothic hall: solid stone block, steep slate roof, pinnacles, buttresses, glowing lancet windows.
function gothicHall(B, x1, z1, x2, z2, h, { windows = true, glowColor = '#ffcf70' } = {}) {
  const w = x2 - x1, d = z2 - z1;
  const cx = (x1 + x2) / 2, cz = (z1 + z2) / 2;
  const stone = mat(STONE, { roughness: 0.95 });
  B.box(cx, 0, cz, w, h, d, stone);
  // roof prism along the long axis
  const alongX = w >= d;
  const span = alongX ? d : w, len = alongX ? w : d;
  const shape = new THREE.Shape();
  shape.moveTo(-span / 2 - 0.2, 0); shape.lineTo(0, span * 0.6); shape.lineTo(span / 2 + 0.2, 0); shape.lineTo(-span / 2 - 0.2, 0);
  const roofGeo = new THREE.ExtrudeGeometry(shape, { depth: len + 0.4, bevelEnabled: false });
  roofGeo.translate(0, 0, -(len + 0.4) / 2);
  const roof = new THREE.Mesh(roofGeo, mat('#3c4448', { roughness: 0.7 }));
  roof.position.set(cx, h, cz);
  if (alongX) roof.rotation.y = Math.PI / 2;
  roof.castShadow = true;
  B.scene.add(roof);
  // pinnacles at corners + along the eaves
  const pin = mat(STONE_DARK);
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
  const winMat = new THREE.MeshStandardMaterial({ color: glowColor, emissive: glowColor, emissiveIntensity: 1.1, side: THREE.DoubleSide });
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
  B.box(x, 0, z, 2.4, 1.4, 3.2, mat(STONE_DARK));
  const g = new THREE.Group();
  const bronze = mat('#b08d57', { metalness: 0.7, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.55, 1.3, 6, 12), bronze);
  body.rotation.x = Math.PI / 2; body.position.y = 0.7; g.add(body);
  const mane = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), mat('#8d6e3f', { metalness: 0.6, roughness: 0.4 }));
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
  build() {
    const B = new Builder();
    B.config = { vision: 11, fog: ['#1a2446', 30, 110], weather: 'rain', ambient: 1.15, moon: 1.2 };

    // ground: lawns + stone paths
    B.ground(400, 400, mat('#33502f', { roughness: 1 }));
    const path = mat('#9a8f7f', { roughness: 0.95 });
    const strip = (x, z, w, d) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), path); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); m.receiveShadow = true; B.scene.add(m); };
    strip(0, -4, 4, 70);   // main walk north-south
    strip(0, -33, 70, 4);  // cross walk
    strip(0, 26, 50, 4);
    strip(-29, -5, 4, 4); strip(29, -5, 4, 4);
    strip(-40, -5, 22, 3); strip(40, -5, 22, 3);

    // ---------------------------------------------- outer wall with the main gate
    const wallM = mat(STONE_DARK);
    B.wallX(30, -62, 62, 3.2, wallM, [[-4, 4], [-41, -38]], 0.8);
    // gate arch
    for (const sx of [-5, 5]) { B.box(sx, 0, 30, 2, 7, 2, mat(STONE)); const p = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.5, 4), mat(STONE_DARK)); p.position.set(sx, 8.2, 30); B.scene.add(p); }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(4, 0.45, 8, 24, Math.PI), mat(STONE));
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
      const a = new THREE.Mesh(new THREE.TorusGeometry(3, 0.5, 8, 20, Math.PI), mat(STONE));
      a.rotation.y = Math.PI / 2; a.position.set(sx, 4, -1); B.scene.add(a);
      B.box(sx, 5, -1, 12, 2, 6, mat(STONE));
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
    for (let z = -26; z <= 8; z += 6) { B.box(-36.5, 0, z, 0.8, 4, 0.8, mat(STONE)); }
    B.box(-36.5, 4, -9, 0.8, 0.6, 36, mat(STONE), { collide: false });
    for (const [x, z] of [[-44, -18], [-42, 0], [-46, -28], [-40, 10]]) B.bush(x, z, 1.1);
    B.lamp(-41, -10, 3.5, '#ffd27a');
    // ---------------------------------------------- east: library (x 40..56, z -18..8)
    gothicHall(B, 40, -18, 56, 8, 10);
    gothicHall(B, 38, -30, 46, -24, 5);
    for (const [x, z] of [[38, 12], [52, 18], [58, -22], [48, 20]]) B.bush(x, z, 1.1);
    B.lamp(37, -4, 4, '#ffd27a');
    B.lamp(50, 16.5, 4, '#ffd27a');

    // ---------------------------------------------- the chapel (x -7..7, z -64..-38)
    const chapelStone = mat(STONE, { roughness: 0.9 });
    const CH = 9;
    B.wallX(-38, -7, 7, CH, chapelStone, [[-1.8, 1.8]], 0.8);
    B.wallX(-64, -7, 7, CH, chapelStone, [], 0.8);
    B.wallZ(-7, -64, -38, CH, chapelStone, [[-48, -46.2]], 0.8); // small side door (west)
    B.wallZ(7, -64, -38, CH, chapelStone, [], 0.8);
    B.box(0, CH, -51, 15, 0.5, 27, mat('#3c4448')); // roof slab
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-8, 0); roofShape.lineTo(0, 6); roofShape.lineTo(8, 0); roofShape.lineTo(-8, 0);
    const rg = new THREE.ExtrudeGeometry(roofShape, { depth: 27, bevelEnabled: false });
    rg.translate(0, 0, -27 / 2);
    const chRoof = new THREE.Mesh(rg, mat('#3c4448'));
    chRoof.position.set(0, CH + 0.5, -51); B.scene.add(chRoof);
    // great tower above the entrance
    B.box(-3.2, 0, -37, 2.2, 3.5, 3, chapelStone);
    B.box(3.2, 0, -37, 2.2, 3.5, 3, chapelStone);
    B.box(0, 3.5, -37, 8.6, 22, 3.4, chapelStone);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const p = new THREE.Mesh(new THREE.ConeGeometry(0.6, 4, 6), mat(STONE_DARK));
      p.position.set(sx * 3.8, 27.5, -37 + sz * 1.4); B.scene.add(p);
    }
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.4, 8, 4), mat(STONE_DARK));
    spire.position.set(0, 29.5, -37); spire.rotation.y = Math.PI / 4; B.scene.add(spire);
    const bell = new THREE.Mesh(lancetShape(2, 5), glow('#ffcf70', 1.3));
    bell.position.set(0, 16, -35.25); B.scene.add(bell);
    const entranceArch = new THREE.Mesh(lancetShape(3.6, 4.4), mat('#2a2118'));
    entranceArch.position.set(0, 0, -35.2); B.scene.add(entranceArch);
    // stained glass
    const sg = ['#e53935', '#1e88e5', '#fdd835', '#43a047', '#8e24aa'];
    for (let i = 0; i < 5; i++) for (const sx of [-1, 1]) {
      const w = new THREE.Mesh(lancetShape(1.4, 4.5), new THREE.MeshStandardMaterial({ color: sg[i], emissive: sg[i], emissiveIntensity: 0.9, side: THREE.DoubleSide }));
      w.position.set(sx * 7.45, 2.5, -42 - i * 4.6); w.rotation.y = sx * Math.PI / 2;
      B.scene.add(w);
    }
    const rose = new THREE.Mesh(new THREE.CircleGeometry(2.2, 24), glow('#7e57c2', 1));
    rose.position.set(0, 6, -63.55); B.scene.add(rose);
    // inside: pews, altar, candles
    const nave = new THREE.Mesh(new THREE.PlaneGeometry(14, 26), mat('#6d1b1b', { roughness: 1 }));
    nave.rotation.x = -Math.PI / 2; nave.position.set(0, 0.02, -51); B.scene.add(nave);
    for (let z = -43; z >= -55; z -= 2.2) {
      B.box(-3.5, 0, z, 3.8, 0.9, 0.7, mat('#4e342e'), { occlude: false });
      B.box(3.5, 0, z, 3.8, 0.9, 0.7, mat('#4e342e'), { occlude: false });
    }
    B.box(0, 0, -60.5, 5, 0.6, 3, mat('#5d4037'));
    B.box(0, 0.6, -61.2, 3, 1, 0.9, mat('#eeeeee'));
    for (const [x, z] of [[-5, -58], [5, -58], [-5, -44], [5, -44], [0, -50]]) {
      const l = new THREE.PointLight('#ffb74d', 4, 12, 1.4);
      l.position.set(x, 3, z); B.scene.add(l);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.4, 6), mat('#fafafa'));
      c.position.set(x, 0.7, z + (z < -55 ? 0 : 0)); B.scene.add(c);
      const f = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), glow('#ffb300', 3));
      f.position.set(x, 1.45, z); B.scene.add(f);
    }
    B.bush(-5.6, -62.3, 0.7, 0, '#2e6b34', false);
    B.bush(5.6, -40, 0.7, 0, '#2e6b34', false);

    // ---------------------------------------------- gardens west of the chapel, with a frozen pond
    const pond = new THREE.Mesh(new THREE.CircleGeometry(4, 32), mat('#bfe6ff', { roughness: 0.1, metalness: 0.3 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(-20, 0.03, -44); B.scene.add(pond);
    B.pond = { x: -20, z: -44, r: 4 };
    // gazebo
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      B.box(-24 + Math.cos(a) * 3, 0, -56 + Math.sin(a) * 3, 0.3, 3, 0.3, mat('#eeeeee'), { occlude: false });
    }
    const gzRoof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 1.8, 6), mat('#2e7d32'));
    gzRoof.position.set(-24, 3.9, -56); B.scene.add(gzRoof);
    B.lights(new THREE.Vector3(-27, 3, -56), new THREE.Vector3(-21, 3, -56), 10, 0.3);
    for (const [x, z] of [[-14, -40], [-30, -46], [-14, -60], [-32, -62], [-12, -50]]) B.bush(x, z, 1.1);
    B.lamp(-18, -52, 3.5, '#ffd27a');
    // east: science hall
    gothicHall(B, 14, -66, 34, -52, 8, { glowColor: '#bfe3ff' });
    for (const [x, z] of [[14, -44], [26, -42], [36, -60], [20, -70]]) B.bush(x, z, 1.1);
    B.lamp(22, -46, 3.5, '#ffd27a');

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
