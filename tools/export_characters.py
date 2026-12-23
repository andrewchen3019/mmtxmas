"""Convert the intro's plush characters from Blender to files the game can load.

    pip install bpy numpy
    python tools/export_characters.py BrownBear.blend brownbear
    python tools/export_characters.py Gogo.blend gogo 110000   (his fur is shorter, so it takes more)

Writes public/models/<name>.glb (the bodies, each part a separate node) and <name>.fur. The fur in the .blend
is several hundred thousand hair curves, so an even sample of them is kept, each as four points. src/plush.js
draws them. The .fur layout: uint32 header length, JSON header padded to 4 bytes, then for every coat its
points (int16 x 12 a strand), then its roots' surface normals and a random number (int8 x 4 a strand).
"""
import json, os, struct, sys
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

src, name = sys.argv[1], sys.argv[2]
STRANDS = int(sys.argv[3]) if len(sys.argv) > 3 else 64000  # in the whole character
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'models')
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False, use_scripts=False)
rng = np.random.default_rng(5)
flip = lambda v: np.stack([v[..., 0], v[..., 2], -v[..., 1]], -1)  # Blender's Z up to glTF's Y up


def colours(mat):
    """Darkest and lightest colour of a coat (linear)."""
    for n in mat.node_tree.nodes:
        if n.type == 'VALTORGB':
            return [list(e.color)[:3] for e in n.color_ramp.elements]
    c = list(next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value)[:3]
    return [[v * 0.8 for v in c], c]


coats = [o for o in bpy.data.objects if o.type == 'CURVES']
area = {o: 0.0 for o in coats}
data = {}
for o in coats:
    d = o.data
    n, per = len(d.curves), len(d.points) // len(d.curves)
    if len(d.points) != n * per:  # a few strands may have another length: keep the usual ones
        starts = np.array([c.first_point_index for c in d.curves]); lens = np.array([c.points_length for c in d.curves])
        per = int(np.bincount(lens).argmax()); starts = starts[lens == per]
    else:
        starts = np.arange(n) * per
    p = np.empty(len(d.points) * 3, np.float32); d.attributes['position'].data.foreach_get('vector', p); p = p.reshape(-1, 3)
    r = np.empty(len(d.points), np.float32); d.attributes['radius'].data.foreach_get('value', r)
    data[o] = (p[starts[:, None] + np.arange(per)], float(r[starts].mean()))
total = sum(len(v[0]) for v in data.values())

header, blobs = [], []
for o in coats:
    pts, radius = data[o]
    keep = rng.permutation(len(pts))[:max(300, round(len(pts) * STRANDS / total))]  # shuffled: any first part is even too
    pts = pts[keep]
    at = np.linspace(0, pts.shape[1] - 1, 4)
    i = np.minimum(at.astype(int), pts.shape[1] - 2); f = (at - i)[None, :, None]
    p4 = pts[:, i] * (1 - f) + pts[:, i + 1] * f
    skin = BVHTree.FromPolygons([v.co for v in o.parent.data.vertices], [q.vertices for q in o.parent.data.polygons])
    nor = np.empty((len(p4), 3))
    for k, q in enumerate(p4[:, 0]):
        nor[k] = skin.find_nearest(Vector(q.tolist()))[1]
    p4, nor = flip(p4), flip(nor)
    lo, hi = p4.min((0, 1)), p4.max((0, 1))
    mid, half = (lo + hi) / 2, float((hi - lo).max() / 2)
    q = np.round((p4 - mid) / half * 32767).astype('<i2')
    e = np.concatenate([np.round(nor * 127), rng.integers(-127, 128, (len(p4), 1))], 1).astype('i1')
    header.append(dict(part=o.parent.name, count=len(p4), centre=mid.round(5).tolist(), half=round(half, 6),
                       # fewer strands must each be wider to cover the same skin
                       width=round(radius * (total / STRANDS) ** 0.6, 5), colours=colours(o.data.materials[0])))
    blobs += [q.tobytes(), e.tobytes()]
j = json.dumps(header).encode(); j += b' ' * (-len(j) % 4)
with open(os.path.join(out, name + '.fur'), 'wb') as fh:
    fh.write(struct.pack('<I', len(j)) + j + b''.join(blobs))

# the bodies: no studio or fur, seams as meshes, and fewer polygons where fur hides them
furry = {o.parent.name for o in coats}
for o in list(bpy.data.objects):
    if o.type in ('LIGHT', 'CAMERA', 'CURVES') or o.name == 'Studio floor':
        bpy.data.objects.remove(o)
for o in bpy.data.objects:
    if o.type == 'MESH' and len(o.data.vertices) > 3000:
        m = o.modifiers.new('fewer', 'DECIMATE'); m.ratio = 0.3 if o.name in furry else 0.12
bpy.ops.export_scene.gltf(filepath=os.path.join(out, name + '.glb'), export_format='GLB', export_apply=True,
                          export_yup=True, export_animations=False, export_texcoords=False, export_extras=False)
print(name, 'strands', sum(h['count'] for h in header), 'of', total)
for h in header: print(h['part'], h['count'], h['width'], h['half'], h['colours'])
