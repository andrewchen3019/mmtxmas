// Scene 1: an apartment building in Mew Mew City, a big modern city full of skyscrapers.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow } from '../models.js';
import { skyscraper, car, bench, sofa, table, bed, shelf, counter, fireplace, tv, rug, ceilingLight, wreath, presentPile, windowTexture } from './common.js';

export default {
  id: 'city',
  title: 'Mew Mew City Apartments',
  objective: 'Find the Christmas tree hidden in one of the apartments and leave a present.',
  briefing: `<p>The sleigh lands on a snowy street in <b>Mew Mew City</b>. Skyscrapers glitter all around.</p>
    <p>Somewhere inside the <b>Catnip Towers apartment building</b> is a Christmas tree waiting for a present —
    but bear security guards patrol the street, the lobby and the hallways. There's a front door, and maybe a side door or two…</p>`,
  success: 'A present is waiting under the tree in Catnip Towers. Someone in Mew Mew City is going to have a very happy morning!',
  spawn: [0, 24, Math.PI],
  bounds: [-32, -34, 32, 32],
  build() {
    const B = new Builder();
    B.config = { vision: 10, fog: ['#141c3a', 30, 110], weather: 'snow', ambient: 0.75, moon: 0.9 };

    // ------------------------------------------------ ground, roads, sidewalks
    B.ground(300, 300, mat('#2b2f38', { roughness: 0.9 }));
    const snowy = mat('#dfe7f2');
    // road along z=10 and lane markings
    for (let x = -30; x <= 30; x += 4) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.2), mat('#f9d64a'));
      m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, 10);
      B.scene.add(m);
    }
    // sidewalks (low steps)
    B.box(0, 0, 0, 64, 0.15, 6, snowy, { occlude: false, shadow: false });
    B.box(0, 0, 21, 64, 0.15, 6, snowy, { occlude: false, shadow: false });
    // plaza with a fountain-turned-ice-rink at the south
    B.box(0, 0, 28, 30, 0.12, 8, mat('#c5cfdc'), { occlude: false, shadow: false });

    // ------------------------------------------------ skyline (decorative, around the edges)
    const rows = [];
    for (let x = -60; x <= 60; x += 9) rows.push([x, 44], [x, -56]);
    for (let z = -46; z <= 36; z += 9) rows.push([-46, z], [46, z]);
    for (const [x, z] of rows) {
      if (Math.abs(x) < 18 && z < -40) continue;
      skyscraper(B, x + (Math.random() - 0.5) * 2, z, 6 + Math.random() * 3, 6 + Math.random() * 3, 18 + Math.random() * 45);
    }
    // invisible city limits
    B.block(-40, 0, -40, -32, 20, 40);
    B.block(32, 0, -40, 40, 20, 40);
    B.block(-40, 0, 32, 40, 20, 40);

    // ------------------------------------------------ the apartment building (x -15..15, z -30..-6)
    const brick = mat('#7a4536', { roughness: 0.95 });
    const inner = mat('#e8dccb', { roughness: 0.95 });
    const H = 4;
    // outer walls: front door (x -1.6..1.6), side doors on west (into A) and east (into E)
    B.wallX(-6, -15, 15, H, brick, [[-1.6, 1.6]]);
    B.wallX(-30, -15, 15, H, brick);
    B.wallZ(-15, -30, -6, H, brick, [[-10.5, -8.9]]);
    B.wallZ(15, -30, -6, H, brick, [[-22.4, -20.8]]);
    // interior walls
    B.wallZ(-5, -14, -6, H, inner);
    B.wallZ(5, -14, -6, H, inner);
    B.wallX(-14, -15, 15, H, inner, [[-11, -9], [-2, 2], [9, 11]]);
    B.wallX(-18, -15, 15, H, inner, [[-11, -9], [-1, 1], [9, 11]]);
    B.wallZ(-5, -30, -18, H, inner);
    B.wallZ(5, -30, -18, H, inner);
    // bedroom partitions in the back apartments
    B.wallX(-24, -15, -5, H, inner, [[-8.5, -6.8]]);
    B.wallX(-24, 5, 15, H, inner, [[11.5, 13.2]]);
    B.wallZ(-1.5, -30, -24.5, H, inner, [[-28, -26.5]]);
    // ceiling slab + the tall tower above (blocks camera & moonlight)
    B.box(0, H, -18, 30.6, 0.4, 24.6, mat('#5d4037'));
    const towerTex = windowTexture(16, 40, 0.5);
    towerTex.repeat.set(1, 1);
    const tower = new THREE.MeshStandardMaterial({ color: '#6e4234', map: towerTex, emissive: '#ffffff', emissiveMap: towerTex, emissiveIntensity: 0.8 });
    B.box(0, H + 0.4, -18, 30.6, 40, 24.6, tower);
    // sign + decorations on the facade
    const sign = new THREE.Mesh(new THREE.BoxGeometry(8, 1, 0.2), glow('#ff4081', 1.2));
    sign.position.set(0, 4.8, -5.7);
    B.scene.add(sign);
    const signText = makeSignTexture('CATNIP TOWERS');
    const st = new THREE.Mesh(new THREE.PlaneGeometry(7.6, 0.9), new THREE.MeshBasicMaterial({ map: signText, transparent: true }));
    st.position.set(0, 4.8, -5.58);
    B.scene.add(st);
    B.lights(new THREE.Vector3(-15, 3.9, -5.8), new THREE.Vector3(-1.8, 3.9, -5.8), 22, 0.5);
    B.lights(new THREE.Vector3(1.8, 3.9, -5.8), new THREE.Vector3(15, 3.9, -5.8), 22, 0.5);
    wreath(B, 0, 3.0, -5.7);
    // floor inside
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 24), mat('#9c7a54', { roughness: 0.8 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.01, -18); floor.receiveShadow = true;
    B.scene.add(floor);
    const hall = new THREE.Mesh(new THREE.PlaneGeometry(30, 4), mat('#7b1f2a', { roughness: 1 }));
    hall.rotation.x = -Math.PI / 2; hall.position.set(0, 0.02, -16); B.scene.add(hall);

    // lights inside
    ceilingLight(B, 0, -10, H);
    ceilingLight(B, -9, -16, H, '#ffe0b2', 3);
    ceilingLight(B, 9, -16, H, '#ffe0b2', 3);
    ceilingLight(B, -10, -10, H, '#ffcc80', 3);
    ceilingLight(B, 10, -10, H, '#ffcc80', 3);
    ceilingLight(B, -10, -24, H, '#ffcc80', 3, 13);
    ceilingLight(B, 0, -24, H, '#ffcc80', 3, 13);
    ceilingLight(B, 10, -24, H, '#ffcc80', 3, 13);

    // lobby: elevator, mailboxes, plants, reception desk
    B.box(0, 0, -13.6, 2.4, 3, 0.5, mat('#b0bec5', { metalness: 0.7, roughness: 0.3 }));
    B.box(-4.6, 0, -9, 0.6, 1.6, 2.4, mat('#8d6e63'));
    B.box(3.9, 0, -11.2, 1.2, 1.1, 2, mat('#4e342e'));
    B.bush(-4, -7, 0.7, 0, '#2e6b34');
    B.bush(4, -7, 0.7, 0, '#2e6b34');
    rug(B, 0, -9.5, 4, 3, '#1b5e20');
    // corridor plants
    B.bush(-14, -16, 0.65, 0, '#2e6b34', false);
    B.bush(14.2, -15.2, 0.65, 0, '#2e6b34', false);
    B.bush(4, -17.2, 0.55, 0, '#2e6b34', false);

    // Apartment A (x -15..-5, z -14..-6)
    sofa(B, -10, -7.2, Math.PI, '#8e2430');
    table(B, -10, -9.5);
    tv(B, -7.5, -13.3);
    shelf(B, -14.6, -12, Math.PI / 2);
    rug(B, -10, -10, 4, 3);
    // Apartment B (x 5..15, z -14..-6)
    bed(B, 13.5, -9, -Math.PI / 2, '#00897b');
    counter(B, 7.5, -13.3, 3);
    table(B, 10, -9.5, 1.2, 1.2);
    shelf(B, 5.6, -8, -Math.PI / 2);
    // Apartment C (x -15..-5, z -30..-18)
    fireplace(B, -14.6, -21, Math.PI / 2);
    sofa(B, -10, -22.5, 0, '#283593');
    bed(B, -12, -28.5, 0, '#c62828');
    shelf(B, -6, -29.5, 0);
    // Apartment D (x -5..5, z -30..-18)
    counter(B, 3.8, -22, 4, Math.PI / 2);
    table(B, 2, -19.6, 1.4, 0.9);
    bed(B, -3.6, -27.6, Math.PI / 2, '#6a1b9a');
    tv(B, 3.5, -29.4);
    presentPile(B, -4, -19, 2);
    // Apartment E (x 5..15, z -30..-18)
    sofa(B, 8.5, -21.5, 0, '#4e342e');
    fireplace(B, 14.6, -19.5, -Math.PI / 2);
    bed(B, 8, -28.5, 0, '#2e7d32');
    shelf(B, 14.6, -27, -Math.PI / 2);
    B.bush(12.5, -26, 0.6, 0, '#2e6b34', false);
    B.bush(-13.6, -25.5, 0.6, 0, '#2e6b34', false);

    // tree candidate spots (one is chosen at random)
    B.tree(-13.4, -7.6);
    B.tree(-6.5, -12.4);
    B.tree(13.4, -12.6);
    B.tree(6.5, -6.8);
    B.tree(-13.4, -19.6);
    B.tree(-6.6, -28.2);
    B.tree(-3.4, -19.6);
    B.tree(3.4, -27.8);
    B.tree(6.6, -19.8);
    B.tree(13.4, -28.6);

    // ------------------------------------------------ street furniture
    for (const x of [-24, -12, 12, 24]) B.lamp(x, 2.6, 4.5, '#ffd27a', 0.15, 14);
    car(B, -18, 7.5, Math.PI / 2, '#c62828');
    car(B, 6, 12.5, -Math.PI / 2, '#1565c0');
    car(B, 22, 7.5, Math.PI / 2, '#2e7d32');
    bench(B, -7, 22.5, 0, 0.15);
    bench(B, 7, 22.5, 0, 0.15);
    B.snowman(-12, 27);
    B.snowman(16, 26);
    // hedge row in front of the building
    for (const x of [-12, -7, 7, 12]) B.bush(x, -3.4, 1.0, 0.15);
    B.bush(-24, 18, 1.1, 0.15);
    B.bush(24, 18, 1.1, 0.15);
    B.bush(-22, -10, 1.1);
    B.bush(22, -16, 1.1);
    B.bush(-22, -24, 1.0);
    // a big municipal Christmas star arch over the plaza
    const arch = new THREE.Mesh(new THREE.TorusGeometry(6, 0.15, 8, 40, Math.PI), glow('#ffd600', 1.5));
    arch.position.set(0, 0, 31);
    B.scene.add(arch);

    // ------------------------------------------------ bear security guards
    B.patrol([[-26, 2, 1.5], [26, 2, 1.5]]);
    B.patrol([[-16, 17, 1], [16, 17, 1], [16, 13.5, 0], [-16, 13.5, 0]]);
    B.patrol([[-2.5, -8, 1.5], [2.2, -8, 0], [2.2, -11.5, 1.5], [-2.5, -11.5, 0]]);
    B.patrol([[-13, -16, 2], [13, -16, 2]]);
    B.patrol([[0, -16.2, 0], [0, -21, 0], [-3, -23, 1.5], [3, -25, 1], [0, -21, 0]]);
    B.patrol([[7, -8, 1], [11.5, -8, 0], [11.5, -12, 1], [7, -12, 0]]);
    B.patrol([[-20, -28, 1], [-20, -4, 1]]);
    return B;
  },
};

function makeSignTexture(text) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 64;
  const g = c.getContext('2d');
  g.font = 'bold 48px "Trebuchet MS", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#ffffff';
  g.shadowColor = '#ff80ab'; g.shadowBlur = 12;
  g.fillText(text, 256, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
