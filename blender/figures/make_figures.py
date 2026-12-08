"""
Generates the scale-model figures for OmniFlow.

Run headless from the project root (Git Bash; TEMP keeps Blender's scratch files inside the project):

  export TEMP=E:/Ai/ainxt-research/omniflow/.tmp TMP=E:/Ai/ainxt-research/omniflow/.tmp
  "C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup -P blender/figures/make_figures.py -- --export --sheet --group

  --export   write public/models/figures.glb and public/models/figures.json
  --sheet    render the turntable sheet to cook/stills/dev/figures-sheet.png
  --group    render the group shot to cook/stills/dev/figures-group.png
  --samples  Cycles samples for the renders (default 96)
  --cpu      render on the CPU instead of the GPU

With no flags it does all three. Nothing is downloaded and no add-on beyond
the glTF exporter that ships with Blender is used.

Output: one mesh per variant, named fig_<index>_<name>, origin on the floor
between the feet, facing +Z in glTF and three.js terms (-Y in Blender), so
rotation.y = heading matches the engine (heading 0 faces +z).

Every vertex carries a float vec4 attribute _FIG (three.js reads it as _fig):
  x  limb: 0 none, 1 left leg, 2 right leg, 3 left arm, 4 right arm
  y  upper weight: how much of the hip or shoulder swing the vertex takes; on the trunk (limb 0), how much of
     the head's turn and nod (1 on the head, hair and headwear, fading down the neck, long hair and a scarf)
  z  lower weight: how much of the knee or elbow bend it takes
  w  region: 0 skin, 1 hair or headwear, 2 top, 3 bottom, 4 shoes, 5 bag, 6 staff accent
"""
import json
import os
import struct
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))

# Blender's scratch files go where TEMP points (the project's .tmp folder), never to the system drive.
_TEMP = os.environ.get('TEMP') or os.environ.get('TMP')
if _TEMP and os.path.isdir(_TEMP):
    bpy.context.preferences.filepaths.temporary_directory = _TEMP

import figure_render  # noqa: E402
from figure_body import build_figure  # noqa: E402
from figure_pose import lowest_point  # noqa: E402
from figure_specs import VARIANTS  # noqa: E402

GLB_PATH = os.path.join(ROOT, 'public', 'models', 'figures.glb')
JSON_PATH = os.path.join(ROOT, 'public', 'models', 'figures.json')
STILLS = os.path.join(ROOT, 'cook', 'stills', 'dev')
MAX_TRIANGLES = 900
MAX_GLB_BYTES = 1_500_000


def to_blender(p):
    """Figure space (x left, y up, z forward) to Blender (z up, facing -y). A pure rotation, so winding survives."""
    return (p[0], -p[2], p[1])


def make_mesh(name, geo, verts=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([to_blender(p) for p in (verts or geo.v)], [], geo.f)
    mesh.update()
    attr = mesh.attributes.new('_FIG', 'FLOAT_COLOR', 'POINT')
    flat = [c for rig in geo.rig for c in rig]
    attr.data.foreach_set('color', flat)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    mesh.update()
    return mesh


def build_all():
    figures = []
    for index, sp in enumerate(VARIANTS):
        geo, piv = build_figure(sp)
        figures.append({'index': index, 'spec': sp, 'geo': geo, 'pivots': piv, 'name': 'fig_%02d_%s' % (index, sp['name'])})
    return figures


def clear_scene():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)


def read_glb(path):
    with open(path, 'rb') as fh:
        data = fh.read()
    length = struct.unpack_from('<I', data, 12)[0]
    return json.loads(data[20:20 + length].decode('utf8')), len(data)


def export(figures):
    clear_scene()
    scene = bpy.context.scene
    for fig in figures:
        obj = bpy.data.objects.new(fig['name'], make_mesh(fig['name'], fig['geo']))
        scene.collection.objects.link(obj)
    bpy.ops.object.select_all(action='SELECT')
    os.makedirs(os.path.dirname(GLB_PATH), exist_ok=True)
    wanted = {
        'filepath': GLB_PATH, 'export_format': 'GLB', 'use_selection': True, 'export_attributes': True,
        'export_materials': 'NONE', 'export_normals': True, 'export_texcoords': False, 'export_yup': True,
        'export_apply': False, 'export_animations': False, 'export_skins': False, 'export_morph': False,
        'export_cameras': False, 'export_lights': False, 'export_extras': False, 'export_vertex_color': 'NONE',
        'export_tangents': False,
    }
    known = {p.identifier for p in bpy.ops.export_scene.gltf.get_rna_type().properties}
    bpy.ops.export_scene.gltf(**{k: v for k, v in wanted.items() if k in known})

    gltf, size = read_glb(GLB_PATH)
    by_name = {m['name']: m for m in gltf['meshes']}
    variants = []
    for fig in figures:
        sp, geo, piv = fig['spec'], fig['geo'], fig['pivots']
        prims = by_name[fig['name']]['primitives']
        if len(prims) != 1:
            raise RuntimeError('%s exported as %d primitives' % (fig['name'], len(prims)))
        prim = prims[0]
        if '_FIG' not in prim['attributes']:
            raise RuntimeError('%s lost the _FIG attribute on export: %s' % (fig['name'], list(prim['attributes'])))
        fig_acc = gltf['accessors'][prim['attributes']['_FIG']]
        if fig_acc['type'] != 'VEC4' or fig_acc['componentType'] != 5126:
            raise RuntimeError('_FIG exported as %s / %s' % (fig_acc['type'], fig_acc['componentType']))
        triangles = gltf['accessors'][prim['indices']]['count'] // 3
        vertices = gltf['accessors'][prim['attributes']['POSITION']]['count']
        if triangles > MAX_TRIANGLES:
            raise RuntimeError('%s has %d triangles, over the %d budget' % (fig['name'], triangles, MAX_TRIANGLES))
        lo, hi = geo.bounds()
        low, at = lowest_point(geo.v, geo.rig, piv)
        bag_triangles = sum(len(f) - 2 for f in geo.f if int(geo.rig[f[0]][3]) == 5)
        variants.append({
            'index': fig['index'], 'mesh': fig['name'], 'name': sp['name'], 'kind': sp['kind'], 'note': sp['note'],
            'headwear': 'scarf' if sp['hair'] in ('hijab', 'hijab_long') else 'hat' if sp['hair'] in ('songkok', 'cap') else 'none',
            'matchingSet': sp['bottom'] == 'hidden',
            'height': round(hi[1], 4), 'triangles': triangles, 'vertices': vertices, 'bagTriangles': bag_triangles,
            'bounds': {'min': [round(v, 4) for v in lo], 'max': [round(v, 4) for v in hi]},
            'pivots': {k: [round(v[0], 4), round(v[1], 4)] for k, v in piv.items() if isinstance(v, list)},
            'gait': {
                'halfStep': round(piv['halfStep'], 4), 'kneeFlex': piv['kneeFlex'], 'armSwing': piv['armSwing'],
                'legLength': round(piv['legLength'], 4), 'bagSide': piv['bagSide'],
                'bagX': round(piv['bagX'], 4),
            },
            'shoulderWidth': round(piv['shoulderWidth'], 4),
            # Sideways position of the left shoulder and elbow joints, metres; how far the arm hangs out from the side, degrees.
            'arm': {'shoulderX': round(piv['shoulderX'], 4), 'elbowX': round(piv['elbowX'], 4), 'abductDeg': piv['abductDeg']},
            'lowestWalkPoint': round(low, 4),
        })
        print('  %-28s %4d tris %4d verts  height %.3f  lowest walking point %+.4f at u=%.2f' % (fig['name'], triangles, vertices, hi[1], low, at))
    manifest = {
        'generator': 'blender/figures/make_figures.py',
        'file': 'figures.glb',
        'units': 'metres',
        'facing': '+Z (glTF and three.js). Origin on the floor between the feet. rotation.y = heading.',
        'left': '+X is the figure\'s left',
        'attribute': {
            'gltf': '_FIG', 'three': '_fig', 'type': 'float vec4',
            'x': 'limb: 0 none, 1 left leg, 2 right leg, 3 left arm, 4 right arm',
            'y': 'upper weight: share of the hip or shoulder swing; with limb 0, share of the head turn and nod',
            'z': 'lower weight: share of the knee or elbow bend',
            'w': 'region: 0 skin, 1 hair or headwear, 2 top, 3 bottom, 4 shoes, 5 bag, 6 staff accent',
        },
        'pivotLayout': '[height, fore and aft] in metres, figure space',
        'shoppers': [v['index'] for v in variants if v['kind'] == 'shopper'],
        'staff': [v['index'] for v in variants if v['kind'] == 'staff'],
        'variants': variants,
        'glbBytes': size,
    }
    with open(JSON_PATH, 'w', encoding='utf8') as fh:
        json.dump(manifest, fh, indent=1)
    if size > MAX_GLB_BYTES:
        raise RuntimeError('figures.glb is %d bytes, over the 1.5 MB budget' % size)
    print('wrote %s (%d bytes) and %s' % (GLB_PATH, size, JSON_PATH))


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    flags = {a for a in argv if a.startswith('--')}
    samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 96
    do_all = not (flags & {'--export', '--sheet', '--group'})
    figures = build_all()
    for fig in figures:
        print('built %-28s %4d source triangles' % (fig['name'], fig['geo'].triangles()))
    if do_all or '--export' in flags:
        export(figures)
    if do_all or '--sheet' in flags:
        clear_scene()
        figure_render.render_sheet(figures, make_mesh, os.path.join(STILLS, 'figures-sheet.png'), samples, '--cpu' in flags)
    if do_all or '--group' in flags:
        clear_scene()
        figure_render.render_group(figures, make_mesh, os.path.join(STILLS, 'figures-group.png'), samples, '--cpu' in flags)


main()
