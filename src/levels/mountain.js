// Scene 4: a cosy lodge at the top of a snowy mountain. Climb icy cliffs, cross a crevasse,
// and sneak past the bears through a howling blizzard.
import * as THREE from 'three';
import { Builder } from '../builder.js';
import { mat, glow } from '../models.js';
import { rockGeometry } from '../materials.js';
const rockGeo = () => rockGeometry(2);
import { sofa, table, fireplace, counter, rug, ceilingLight, wreath, presentPile, bench, M } from './common.js';
import { surface, smokeTexture } from '../materials.js';
import { makeConifer } from '../flora.js';
import { lightBeam } from '../builder.js';

const rockM = () => surface('rock', { snow: 1.0, sparkle: 1 });
const iceM = () => surface('ice', { color: '#b6e2f5', scale: 3, normal: 0.7, physical: { roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.03 } });

const P1 = 9;    // first plateau height
const P2 = 20;   // summit height
const ICE = [];  // slippery boxes {minX,maxX,minZ,maxZ,top}

function base(x, z) {
  return Math.sin(x * 0.2) * Math.cos(z * 0.15) * 0.35 + Math.sin(x * 0.07 - z * 0.05) * 0.3;
}
function height(x, z) {
  let h;
  if (z >= 28) h = base(x, z);
  else if (z > 27) h = THREE.MathUtils.lerp(P1, 0, z - 27) + base(x, z) * (z - 27);
  else if (z >= 9) h = P1 + base(x, z) * 0.5;
  else if (z > 8) h = THREE.MathUtils.lerp(P2, P1, z - 8);
  else h = P2 + base(x, z) * 0.6;
  if (z < -9 && z > -27 && Math.abs(x) < 12) h = P2; // level ground for the lodge
  // the crevasse across the first plateau
  if (z > 14 && z < 18 && z < 27) h = -20;
  // mountain walls on both sides
  const ax = Math.abs(x);
  if (ax > 34) h += (ax - 34) * 4;
  return h;
}

function firTree(B, x, z, s = 1) {
  const y = height(x, z);
  const g = makeConifer(6.5 * s * (0.9 + ((x * 7 + z * 3) % 1 + 1) % 1 * 0.3), { snow: true, variant: Math.abs(Math.round(x + z)), width: 0.9 });
  g.position.set(x, y - 0.15, z);
  g.rotation.y = x * 1.3 + z;
  B.scene.add(g);
  B.block(x - 0.5 * s, y, z - 0.5 * s, x + 0.5 * s, y + 4 * s, z + 0.5 * s, true);
}

// a ledge (platform) whose top is at `top`
function ledge(B, x, z, w, d, top, icy = false, thick = 0.6) {
  const m = icy ? iceM() : rockM();
  B.box(x, top - thick, z, w, thick, d, m, { occlude: false });
  if (!icy) {
    // a soft pillow of snow on top of the rock
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2), surface('snow', { sparkle: 1 }));
    cap.scale.set(w * 0.56, 0.1, d * 0.56);
    cap.position.set(x, top - 0.02, z); cap.receiveShadow = true; B.scene.add(cap);
  }
  if (icy) ICE.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, top });
}

export default {
  id: 'mountain',
  title: 'Frostpaw Mountain Lodge',
  objective: 'Climb the mountain, find the Christmas tree near the lodge, and leave a present.',
  briefing: `<p>A howling blizzard sweeps across <b>Frostpaw Peaks</b>. The cosy <b>Frostpaw Lodge</b> sits on the summit, windows glowing.</p>
    <p>🧗 <b>Be careful climbing!</b> Jump up the rocky ledges with <kbd>Space</kbd>. Blue ice is slippery, the crevasse is bottomless,
    and a long fall hurts. The bear guards can't see far in this snow — but neither can you.</p>
    <p>There's a staircase up the second cliff… but it's guarded. The ledges on the east side are trickier, but quieter.</p>`,
  success: 'The skiers at Frostpaw Lodge will wake up to a present under their tree, right by the crackling fire.',
  spawn: [0, 58, Math.PI],
  bounds: [-38, -44, 38, 64],
  info: { kicker: 'Delivery 4 · Frostpaw Peaks', facts: ['🕛 1:40 AM', '🌡️ −19 °C', '🌬️ Blizzard, 80 km/h gusts', '🏔️ Summit lodge, 3,050 m'] },
  establish: { from: [30, 44, 60], via: [12, 28, 64], to: [-5, 4, 64], look: [0, 14, -18], lookTo: [0, 4, 40], dur: 8.5 },
  build() {
    ICE.length = 0;
    const B = new Builder();
    B.config = {
      vision: 8.5, sky: '#0c1224', fog: ['#46526c', 8, 70], weather: 'blizzard', ambient: 0.5, moon: 0.65, killY: -6,
      hemi: ['#8a9cc8', '#3a4050'], env: 1.0, exposure: 1.2,
      skyOpts: { milky: 0.2, stars: 0.35 },
    };

    const cSnow = new THREE.Color('#ffffff'), cShade = new THREE.Color('#dfe8f6');
    B.terrain(height, 110, 130, 0.75, (x, z, h, sl) => {
      if (h < -2) return new THREE.Color('#2a3d5a');
      return cSnow.clone().lerp(cShade, THREE.MathUtils.clamp(base(x, z) + 0.3, 0, 1) * 0.5);
    }, 0, 10, surface('snow', { vertexColors: true, sparkle: 1, slope: { name: 'rock', range: [0.5, 0.78], tint: '#d0d0d0' } }));
    // the crevasse glows icy blue deep down
    const deep = new THREE.Mesh(new THREE.PlaneGeometry(70, 4), glow('#4fc3f7', 0.5));
    deep.rotation.x = -Math.PI / 2; deep.position.set(0, -12, 16); B.scene.add(deep);

    // ------------------------------------------ valley (start)
    for (const [x, z, s] of [[-22, 50, 1.2], [-16, 40, 1], [-26, 34, 1.1], [18, 52, 1.1], [24, 42, 1.3], [12, 36, 0.9], [-8, 33, 0.9], [28, 31, 1], [-30, 44, 1]]) firTree(B, x, z, s);
    for (const [x, z] of [[-10, 46], [8, 44], [-20, 30.5], [2, 31], [22, 34]]) B.bush(x, z, 1.1, null, '#355e3b');
    B.snowman(5, 54);
    // ski signpost
    B.box(-4, height(-4, 54), 54, 0.2, 2.4, 0.2, M.darkWood());
    const sign = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.4, 0.08), surface('planks', { color: '#c0392b', scale: 1 }));
    sign.position.set(-3.4, height(-4, 54) + 2.1, 54); B.scene.add(sign);

    // ------------------------------------------ cliff A: ledges (east side)
    const climbA = [[6, 1.1], [8.4, 2.5], [10.8, 3.7, true], [13.2, 4.9], [15.6, 6.1], [18, 7.3, true], [20.4, 8.4]];
    for (const [x, top, icy] of climbA) ledge(B, x, 28.8, 1.9, 1.6, top, icy);
    ledge(B, 22.8, 27.8, 2, 3.4, P1 + 0.02); // landing onto the plateau
    // a frozen waterfall decoration on the cliff
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(5, 9, 10, 18), new THREE.MeshPhysicalMaterial({ color: '#a6dcf5', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.82, emissive: '#1a3a50', emissiveIntensity: 0.4 }));
    { const fp = fall.geometry.attributes.position; for (let i = 0; i < fp.count; i++) fp.setZ(i, Math.sin(fp.getX(i) * 2.1 + fp.getY(i) * 0.7) * 0.18 + Math.random() * 0.06); fall.geometry.computeVertexNormals(); }
    fall.position.set(-6, 4.5, 27.4); B.scene.add(fall);
    B.lamp(4, 31, 3, '#ffd27a', null, 8);

    // ------------------------------------------ plateau 1 + crevasse
    // icy bridge (west)
    ledge(B, -13, 16, 1.4, 5.4, P1 + 0.05, true, 0.5);
    // floating ice floes (east) — jump!
    ledge(B, 6, 17.1, 1.6, 0.9, P1 + 0.05, true, 0.8);
    ledge(B, 6, 15.1, 1.6, 0.9, P1 + 0.05, true, 0.8);
    B.lights(new THREE.Vector3(-13.6, P1 + 1.2, 18.6), new THREE.Vector3(-13.6, P1 + 1.2, 13.4), 10, 0.3);
    B.lights(new THREE.Vector3(-12.4, P1 + 1.2, 18.6), new THREE.Vector3(-12.4, P1 + 1.2, 13.4), 10, 0.3);
    for (const [x, z] of [[-14, 19], [-12, 19], [-14, 13], [-12, 13]]) B.box(x, height(x, z), z, 0.15, 1.3, 0.15, M.darkWood(), { occlude: false });
    for (const [x, z, s] of [[-26, 24, 1], [-20, 21, 0.9], [26, 22, 1], [30, 12, 1.1], [-30, 11, 1], [16, 11, 0.8]]) firTree(B, x, z, s);
    for (const [x, z] of [[-4, 23], [12, 21], [-22, 12], [2, 11.5], [24, 13]]) B.bush(x, z, 1.1, null, '#355e3b');
    B.lamp(-2, 19.5, 3, '#ffd27a', null, 8);

    // ------------------------------------------ cliff B: guarded staircase (west) and ledges (east)
    const stairWood = surface('planks', { color: '#b89a80', scale: 1.6, snow: 0.8, sparkle: 0.6 });
    for (let i = 0; i < 28; i++) {
      const top = P1 + 0.4 * (i + 1);
      const x = -30 + i * 0.8;
      B.box(x, P1 - 1, 10.2, 0.8, top - P1 + 1, 2, stairWood, { occlude: false });
    }
    B.box(-6.6, P2 - 1.5, 8.6, 3, 1.5, 5.2, stairWood, { occlude: false }); // landing at the top
    for (let i = 0; i < 28; i += 4) {
      const x = -30 + i * 0.8;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 8), M.darkWood());
      post.position.set(x, P1 + 0.4 * (i + 1) + 0.6, 11.15); B.scene.add(post);
    }
    B.lights(new THREE.Vector3(-30, P1 + 1.5, 11.2), new THREE.Vector3(-8, P2 + 1.4, 11.2), 30, 0.5);
    const climbB = [[7, 10.3], [9, 11.5], [11, 12.7, true], [13, 13.9], [15, 15.1], [17, 16.3, true], [19, 17.5], [21, 18.7], [23, 19.9]];
    for (const [x, top, icy] of climbB) ledge(B, x, 9.7, 1.7, 1.6, top, icy);
    ledge(B, 25.2, 8.6, 2.4, 3.8, P2 + 0.02);

    // ------------------------------------------ summit: Frostpaw Lodge (x -9..9, z -24..-12)
    const logs = surface('logs', { color: '#c8a888', scale: 2.4, snow: 0.6 });
    const y0 = P2 - 0.6;
    const LH = 4.6;
    B.wallX(-12, -9, 9, LH, logs, [[-1.3, 1.3]], 0.5, y0);
    B.wallX(-24, -9, 9, LH, logs, [[3, 4.6]], 0.5, y0);
    B.wallZ(-9, -24, -12, LH, logs, [], 0.5, y0);
    B.wallZ(9, -24, -12, LH, logs, [[-18.8, -17.2]], 0.5, y0);
    B.box(0, y0 + LH, -18, 18.6, 0.4, 12.6, surface('planks', { color: '#9a7a60', scale: 1.6 }));
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-7.2, 0); roofShape.lineTo(0, 4.2); roofShape.lineTo(7.2, 0); roofShape.lineTo(-7.2, 0);
    const rg = new THREE.ExtrudeGeometry(roofShape, { depth: 20, bevelEnabled: false });
    rg.translate(0, 0, -10);
    const roof = new THREE.Mesh(rg, surface('slate', { color: '#7a6a60', snow: 1.6, sparkle: 1 }));
    roof.rotation.y = Math.PI / 2; roof.position.set(0, y0 + LH + 0.4, -18); roof.castShadow = true;
    B.scene.add(roof);
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4, 1.2), surface('ashlar', { color: '#a8a8a8', snow: 1 }));
    chimney.position.set(-5, y0 + LH + 3, -20); chimney.castShadow = true; B.scene.add(chimney);
    // wood smoke curling out of the chimney
    const smoke = new THREE.Group();
    const puffs = [];
    for (let i = 0; i < 14; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTexture(), color: '#9aa0aa', transparent: true, depthWrite: false }));
      sp.userData.t = i / 14;
      smoke.add(sp); puffs.push(sp);
    }
    smoke.userData.update = (t) => {
      for (const sp of puffs) {
        const k = (sp.userData.t + t * 0.08) % 1;
        sp.position.set(-5 + k * 3.5 + Math.sin(t + k * 5) * 0.3, y0 + LH + 5 + k * 7, -20 + k * 1.5);
        const sz = 0.8 + k * 4;
        sp.scale.set(sz, sz, 1);
        sp.material.opacity = Math.sin(k * Math.PI) * 0.45;
      }
    };
    B.scene.add(smoke); B.animated.push(smoke);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), surface('planks', { color: '#d0b090', scale: 1.8, physical: { clearcoat: 0.5, clearcoatRoughness: 0.3 } }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, P2 + 0.02, -18); B.scene.add(floor);
    B.box(0, y0, -18, 18, 0.62, 12, surface('rock', { snow: 1 }), { occlude: false, shadow: false }); // level floor slab
    // windows glowing on the front
    for (const x of [-6, -3.2, 3.2, 6]) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshStandardMaterial({ color: '#1a1008', emissive: '#ffad55', emissiveIntensity: 2.2, roughness: 0.1 }));
      w.position.set(x, P2 + 1.8, -11.74); B.scene.add(w);
      // window frame and muntins
      const fw = M.darkWood();
      for (const [fx, fy, fwid, fh] of [[0, 0.64, 1.6, 0.1], [0, -0.64, 1.6, 0.14], [-0.74, 0, 0.1, 1.3], [0.74, 0, 0.1, 1.3], [0, 0, 0.05, 1.2], [0, 0, 1.4, 0.05]]) {
        const f = new THREE.Mesh(new THREE.BoxGeometry(fwid, fh, 0.08), fw);
        f.position.set(x + fx, P2 + 1.8 + fy, -11.7); B.scene.add(f);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 0.3), surface('snow', { sparkle: 1 }));
      sill.position.set(x, P2 + 1.12, -11.6); B.scene.add(sill);
      // warm light spilling out onto the snow
      const spill = lightBeam('#ffb060', 2.2, 1.6);
      spill.rotation.x = Math.PI / 2.6; spill.position.set(x, P2 + 1.2, -11.0);
      spill.material.uniforms.strength.value = 0.05;
      B.scene.add(spill);
    }
    wreath(B, 0, P2 + 3.2, -11.7);
    B.lights(new THREE.Vector3(-9, P2 + 4, -11.6), new THREE.Vector3(9, P2 + 4, -11.6), 30, 0.4);
    const signTex = (() => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 96;
      const g = c.getContext('2d'); g.fillStyle = '#3e2723'; g.fillRect(0, 0, 512, 96);
      g.font = 'bold 54px "Trebuchet MS"'; g.fillStyle = '#ffe082'; g.textAlign = 'center'; g.fillText('FROSTPAW LODGE', 256, 66);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    })();
    const lsign = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.95), new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.9, roughness: 0.6 }));
    lsign.position.set(0, P2 + 4.6, -11.7); B.scene.add(lsign);
    // interior (shift props up to the lodge floor)
    const inside = new Builder();
    fireplace(inside, -5, -23.4, 0);
    sofa(inside, -5, -19.5, Math.PI, '#7b1f2a');
    table(inside, -5, -17.4, 1.4, 0.8);
    counter(inside, 5, -21.5, 5);
    sofa(inside, 6, -14, Math.PI, '#33691e');
    rug(inside, -5, -18.5, 4, 3, '#1b5e20');
    bench(inside, 2.5, -21, Math.PI / 2);
    presentPile(inside, -7.4, -22.6, 2);
    for (const c of inside.scene.children.slice()) { c.position.y += P2; B.scene.add(c); }
    for (const c of inside.colliders) { c.min.y += P2; c.max.y += P2; B.colliders.push(c); }
    for (const a of inside.animated) B.animated.push(a);
    ceilingLight(B, -4, -18, y0 + LH, '#ffcc80', 5, 12);
    ceilingLight(B, 4, -18, y0 + LH, '#ffcc80', 5, 12);
    // deck + bonfire + ski lift
    B.box(0, P2 - 0.4, -9.5, 12, 0.6, 4.4, surface('planks', { color: '#b89a80', scale: 1.6, snow: 0.9, sparkle: 0.8 }), { occlude: false });
    // bonfire: crossed logs, ring of stones, flickering flames
    const fire = new THREE.Group();
    fire.position.set(12, P2, -6);
    const fireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff7a1a').multiplyScalar(5), transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const flames = [];
    for (let i = 0; i < 7; i++) {
      const f = new THREE.Mesh(new THREE.ConeGeometry(0.16 + Math.random() * 0.12, 0.9 + Math.random() * 0.5, 8), fireMat);
      f.position.set(Math.cos(i * 0.9) * 0.22, 0.5, Math.sin(i * 0.9) * 0.22);
      fire.add(f); flames.push(f);
    }
    for (let i = 0; i < 5; i++) {
      const lg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 1.1, 10), surface('bark', { object: true, scale: 0.3 }));
      lg.rotation.set(0.9, i * 1.26, 0); lg.position.set(Math.cos(i * 1.26) * 0.2, 0.3, Math.sin(i * 1.26) * 0.2);
      fire.add(lg);
    }
    for (let i = 0; i < 10; i++) {
      const st = new THREE.Mesh(rockGeo(), surface('rock', { object: true, scale: 0.6 }));
      st.scale.setScalar(0.18);
      st.position.set(Math.cos(i * 0.63) * 0.7, 0.08, Math.sin(i * 0.63) * 0.7);
      fire.add(st);
    }
    B.scene.add(fire);
    const fl = new THREE.PointLight('#ff8f00', 14, 16, 1.5); fl.position.set(12, P2 + 1.5, -6); B.scene.add(fl);
    fire.userData.update = (t) => {
      flames.forEach((f, i) => { f.scale.y = 1 + Math.sin(t * (10 + i * 2.3) + i) * 0.3; f.rotation.y = t * (0.5 + i * 0.1); });
      fl.intensity = 14 + Math.sin(t * 17) * 2.5 + Math.sin(t * 31) * 1.2;
    };
    B.animated.push(fire);
    for (const a of [0, 1.6, 3.2, 4.8]) B.box(12 + Math.cos(a) * 1.8, P2, -6 + Math.sin(a) * 1.8, 1.2, 0.45, 0.45, surface('bark', { scale: 0.5 }), { occlude: false, rotY: a });
    for (const [x, z] of [[26, 4], [28, -14], [30, -32]]) {
      B.box(x, height(x, z), z, 0.5, 7, 0.5, M.steel());
      const arm = new THREE.Mesh(new THREE.BoxGeometry(3, 0.2, 0.2), M.steel());
      arm.position.set(x, height(x, z) + 7, z); B.scene.add(arm);
    }
    // summit trees, bushes, lamps
    for (const [x, z, s] of [[-24, 0, 1.1], [-28, -10, 1.2], [-20, -28, 1], [-30, -36, 1.2], [20, -32, 1], [16, 0, 0.9], [-14, -36, 1], [6, -36, 1.1], [30, -4, 1]]) firTree(B, x, z, s);
    for (const [x, z] of [[-14, -6], [14, -14], [-18, -18], [18, -26], [-6, -30], [0, 2], [24, -20], [-26, -26]]) B.bush(x, z, 1.1, null, '#355e3b');
    for (const [x, z] of [[-4, -4], [4, -4], [-12, -12], [12, -12]]) B.lamp(x, z, 3.2, '#ffd27a', null, 8);
    B.snowman(-10, -2);

    // ------------------------------------------ tree candidates
    B.tree(-7.8, -13.4, 0, P2);   // lodge, front corner
    B.tree(7.8, -20, 0, P2);      // lodge, by the bar
    B.tree(0, -27.5);             // behind the lodge
    B.tree(-24, -18);             // west woods
    B.tree(24, -26);              // under the ski lift
    B.tree(8, -2);                // near the bonfire
    B.tree(-28, 20);              // hidden on the first plateau
    B.tree(-26, -40);             // far summit corner

    // ------------------------------------------ bears
    B.patrol([[-18, 44, 1], [18, 44, 1]]);                 // valley
    B.patrol([[-18, 22, 1.5], [18, 22, 1.5]]);             // plateau 1 (between cliff and crevasse)
    B.patrol([[-26, 12, 1], [-2, 12, 1], [12, 12, 1]]);    // plateau 1, by the stairs
    B.patrol([[-6.5, 6, 0.2]]);                            // stair-top guard (stationary)
    B.patrol([[-10, -8.5, 1.5], [10, -8.5, 1.5]]);         // lodge front
    B.patrol([[-1, -14, 1], [-1, -21.5, 1], [2.5, -16, 1]]); // inside the lodge
    B.patrol([[-12, -30, 1], [14, -30, 1], [20, -20, 1]]); // behind the lodge
    B.patrol([[16, 4, 1], [22, -10, 1]]);                  // ski lift
    return B;
  },
  ice(x, z, y) {
    for (const i of ICE) if (x > i.minX && x < i.maxX && z > i.minZ && z < i.maxZ && Math.abs(y - i.top) < 0.15) return true;
    return false;
  },
  safe(x, z, y, lvl) {
    return !lvl.iceNow && lvl.onGround && Math.abs(z - 16) > 3.2;
  },
};
