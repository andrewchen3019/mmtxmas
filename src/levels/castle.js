// Pika's Castle: Balintore Castle, Angus (William Burn, 1860), rebuilt at full size from its measured survey.
// The parts live in ./balintore: kit (geometry), exterior, interior, furniture and art (glass, rugs, pictures).
import * as THREE from 'three';
import { Kit, X, Z, PF, F1, EH } from './balintore/kit.js';
import { buildExterior } from './balintore/exterior.js';
import { buildInterior } from './balintore/interior.js';
import { PAINTINGS } from './balintore/furniture.js';

export { PF, F1, EH };
// plan rectangles (survey px) that are under a roof
const ROOFED = [[780, 366, 1326, 826], [757, 588, 860, 706], [766, 700, 902, 876], [884, 781, 1050, 850], [706, 457, 790, 590], [1040, 780, 1158, 886], [1126, 328, 1232, 366], [1326, 548, 1360, 650]]
  .map(([a, b, c, d]) => [X(a), Z(b), X(c), Z(d)]);

export function buildCastle(B, ox, oy, oz) {
  const K = new Kit(B, ox, oy, oz);
  PAINTINGS.length = 0;
  buildExterior(K);
  buildInterior(K);
  K.flush();
  const at = (x, z, y) => ({ x: ox + X(x), z: oz + Z(z), y: oy + y });
  return {
    at,
    trees: [at(1105, 735, PF), at(1322, 601, PF), at(1180, 352, PF), at(822, 406, PF), at(1290, 670, F1), at(1290, 520, F1), at(650, 720, 0), at(1420, 740, -1.55)],
    paintings: PAINTINGS, // for tools/gen_paintings.mjs
    fires: K.fires,
    clocks: [[1034, 815, PF], [834, 590, F1]].map(([x, z, y]) => new THREE.Vector3(ox + X(x), oy + y + 1.8, oz + Z(z))), // the longcase clocks
    // how a room sounds: the stone hall and stairs, the tall Great Hall, or a furnished chamber
    room(x, z, y) {
      const u = x - ox, v = z - oz, h = y - oy, inR = (a, b, c, d) => u > X(a) && u < X(c) && v > Z(b) && v < Z(d);
      return inR(869, 558, 1129, 761) && h > EH + 1 ? 'greathall' : inR(884, 781, 1050, 850) || inR(766, 700, 902, 876) || inR(757, 574, 860, 706) || inR(1126, 328, 1232, 366) ? 'stonehall' : 'chamber';
    },
    // the furnished rooms are only drawn once Fergs is up at the castle
    near(x, z) { const v = Math.hypot(x - ox, z - oz) < 46; if (v !== this._near) { this._near = v; for (const m of K.inside) m.visible = v; } },
    // the pooled lights cast no shadows, so keep room light from passing through the outer walls and between storeys
    lightCost(l, p) {
      const a = this.indoor(l.x, l.z, l.y), b = this.indoor(p.x, p.z, p.y), hall = (q) => q.x < ox + X(1050) && q.z > oz + Z(748);
      if (a !== b) return hall(a ? l : p) ? 0 : Infinity;
      return a && (l.y > oy + F1 - 0.2) !== (p.y > oy + F1 - 0.6) ? 60 : 0;
    },
    indoor(x, z, y) { const u = x - ox, v = z - oz, h = y - oy; return h > EH - 0.3 && h < 10.4 && ROOFED.some(([a, b, c, d]) => u > a && u < c && v > b && v < d) ? 1 : 0; },
  };
}
