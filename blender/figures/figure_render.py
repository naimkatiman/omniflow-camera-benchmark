"""
Cycles renders of the figures for review: a turntable sheet (every variant
from the front, three-quarter, side and back) and a group shot from the
product's high three-quarter camera with walking and standing figures.

The look copies the product: pale floor, paper backdrop, one warm key from the
upper left front, a cool sky. Colours are the tokens from src/theme/tokens.ts.
"""
import math
import os
import random

import bpy
from mathutils import Vector

from figure_pose import pose

INK, INK_SOFT, STONE, MODEL = '#14171C', '#5B6472', '#C9CED6', '#FBFBFC'
MAROON, GOLD, SYSTEM, FLOOR, PAPER = '#8E1B2E', '#D9A441', '#2F5BEA', '#E9EBEE', '#F4F5F7'


def _rgb(hex_colour):
    h = hex_colour.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4))


def blend(a, b, t):
    ra, rb = _rgb(a), _rgb(b)
    return '#%02x%02x%02x' % tuple(round((ra[i] + (rb[i] - ra[i]) * t) * 255) for i in range(3))


def _linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


# The tones of src/scene/figures/palette.ts, in the same order. Change both together.
T_INK = blend(INK, INK_SOFT, 0.1)
T_INK_MID = blend(INK, INK_SOFT, 0.5)
T_SLATE = blend(INK_SOFT, STONE, 0.4)
T_STONE = blend(STONE, INK_SOFT, 0.26)
T_STONE_LIGHT = blend(STONE, INK_SOFT, 0.12)
T_MAROON = blend(blend(MAROON, INK, 0.4), INK_SOFT, 0.3)
T_GOLD = blend(blend(GOLD, INK, 0.42), INK_SOFT, 0.34)
# Skin, light to deep (SKIN_HEX in palette.ts). A figure takes one by its outfit number.
SKIN = ['#EBCDB4', '#DDB796', '#C99C78', '#AC7C59', '#845A40']
HAIR = [blend(INK, INK_SOFT, 0.05), blend(INK, INK_SOFT, 0.42)]
SHOE = blend(INK, INK_SOFT, 0.06)
BAG = blend(blend(STONE, GOLD, 0.18), MODEL, 0.2)
# (top, bottom, hair) per outfit.
OUTFITS = [
    (T_STONE, T_INK, HAIR[0]), (T_INK, INK_SOFT, HAIR[1]), (T_SLATE, T_INK, HAIR[0]), (T_STONE_LIGHT, T_INK_MID, HAIR[0]),
    (T_INK_MID, T_SLATE, HAIR[0]), (T_MAROON, T_INK, HAIR[0]), (INK_SOFT, T_INK, HAIR[1]), (T_STONE, INK_SOFT, HAIR[0]),
    (T_INK, T_STONE, HAIR[0]), (T_SLATE, T_INK_MID, HAIR[1]), (T_GOLD, T_INK, HAIR[0]), (T_STONE_LIGHT, T_INK, HAIR[1]),
]
SCARVES = [INK_SOFT, T_STONE_LIGHT, T_INK_MID, T_SLATE, T_MAROON, T_INK]
LIGHTNESS = {T_INK: 0, T_INK_MID: 1, INK_SOFT: 2, T_MAROON: 2, T_GOLD: 3, T_SLATE: 3, T_STONE: 4, T_STONE_LIGHT: 5}


def scarf_tone(pick, top):
    """The first scarf tone from pick on that is clearly lighter or darker than the top it lies on."""
    for k in range(len(SCARVES)):
        tone = SCARVES[(pick + k) % len(SCARVES)]
        if abs(LIGHTNESS[tone] - LIGHTNESS[top]) >= 2:
            return tone
    return SCARVES[pick % len(SCARVES)]
STAFF_OUTFIT = (SYSTEM, blend(SYSTEM, INK, 0.55), HAIR[0])

_materials = {}


def material(hex_colour, roughness=0.62):
    key = (hex_colour, roughness)
    if key in _materials:
        return _materials[key]
    mat = bpy.data.materials.new('tone_' + hex_colour)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    r, g, b = (_linear(c) for c in _rgb(hex_colour))
    bsdf.inputs['Base Color'].default_value = (r, g, b, 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    _materials[key] = mat
    return mat


def dress(obj, geo, spec, outfit_index, show_bag):
    """Assign one material per colour region, and drop the bag faces when it is not carried."""
    if spec['kind'] == 'staff':
        top, bottom, hair = STAFF_OUTFIT
    else:
        top, bottom, hair = OUTFITS[outfit_index % len(OUTFITS)]
        if spec['hair'] in ('hijab', 'hijab_long'):
            hair = scarf_tone(outfit_index, top)
        if spec['bottom'] == 'hidden':
            # A matching set: the skirt is cut from the cloth of the top.
            bottom = top
    tones = [SKIN[(outfit_index * 3 + 1) % len(SKIN)], hair, top, bottom, SHOE, BAG, MODEL]
    mesh = obj.data
    for tone in tones:
        mesh.materials.append(material(tone))
    for poly, face in zip(mesh.polygons, geo.f):
        poly.material_index = int(geo.rig[face[0]][3])
    if not show_bag:
        import bmesh
        bm = bmesh.new()
        bm.from_mesh(mesh)
        doomed = [f for f in bm.faces if f.material_index == 5]
        bmesh.ops.delete(bm, geom=doomed, context='FACES')
        bm.to_mesh(mesh)
        bm.free()
        mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))


def studio(scene, samples, cpu):
    # Each render starts from an emptied file, so materials cached for the previous one no longer exist.
    _materials.clear()
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    cycles.samples = samples
    cycles.use_denoising = True
    # Keep the whole frame in memory: tiled renders spill to the system temp folder, which may be full.
    cycles.use_auto_tile = False
    if not cpu:
        try:
            prefs = bpy.context.preferences.addons['cycles'].preferences
            prefs.compute_device_type = 'ONEAPI'
            prefs.get_devices()
            for device in prefs.devices:
                device.use = device.type != 'CPU'
            if any(d.use for d in prefs.devices):
                cycles.device = 'GPU'
        except Exception as error:  # noqa: BLE001 - any failure here just means a CPU render
            print('GPU not available, rendering on the CPU:', error)
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.render.film_transparent = False
    scene.render.image_settings.file_format = 'PNG'

    world = scene.world or bpy.data.worlds.new('studio')
    scene.world = world
    world.use_nodes = True
    background = world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (0.86, 0.9, 1.0, 1.0)
    background.inputs['Strength'].default_value = 0.95

    floor_mesh = bpy.data.meshes.new('floor')
    size = 400.0
    floor_mesh.from_pydata([(-size, -size, 0), (size, -size, 0), (size, size, 0), (-size, size, 0)], [], [(0, 1, 2, 3)])
    floor = bpy.data.objects.new('floor', floor_mesh)
    floor_mesh.materials.append(material(FLOOR, 0.85))
    scene.collection.objects.link(floor)

    sun_data = bpy.data.lights.new('key', 'SUN')
    sun_data.energy = 2.9
    sun_data.angle = math.radians(7.0)
    sun_data.color = (1.0, 0.975, 0.94)
    sun = bpy.data.objects.new('key', sun_data)
    # KEY_DIR from src/scene/lighting.ts, in Blender axes: the direction towards the light.
    towards = Vector((-0.44, -0.45, 0.78)).normalized()
    sun.rotation_euler = towards.to_track_quat('Z', 'Y').to_euler()
    scene.collection.objects.link(sun)


def place(scene, fig, make_mesh, x, y, turn, outfit, show_bag, verts=None, scale=1.0):
    mesh = make_mesh(fig['name'] + '_r', fig['geo'], verts)
    obj = bpy.data.objects.new(fig['name'] + '_r', mesh)
    obj.location = (x, y, 0.0)
    obj.rotation_euler = (0.0, 0.0, turn)
    obj.scale = (scale, scale, scale)
    scene.collection.objects.link(obj)
    dress(obj, fig['geo'], fig['spec'], outfit, show_bag)
    return obj


def render_sheet(figures, make_mesh, path, samples, cpu):
    scene = bpy.context.scene
    studio(scene, samples, cpu)
    pitch = math.radians(12.0)
    row_gap = 2.15
    depth = row_gap / math.sin(pitch)
    col_gap = 1.02
    turns = [0.0, 45.0, 90.0, 180.0]
    cols = len(figures)
    for row, turn in enumerate(turns):
        # The front view is the far row, so it lands at the top of the sheet.
        y = (len(turns) - 1 - row) * depth
        for col, fig in enumerate(figures):
            x = (col - (cols - 1) / 2) * col_gap
            place(scene, fig, make_mesh, x, y, math.radians(turn), col, show_bag=fig['spec'].get('bag') is not None and turn != 0.0)
    cam_data = bpy.data.cameras.new('sheet')
    cam_data.type = 'ORTHO'
    width = cols * col_gap + 0.5
    height = len(turns) * row_gap + 0.25
    cam_data.ortho_scale = width
    cam_data.clip_end = 500
    cam = bpy.data.objects.new('sheet', cam_data)
    forward = Vector((0.0, math.cos(pitch), -math.sin(pitch)))
    up = Vector((0.0, math.sin(pitch), math.cos(pitch)))
    mid_y = depth * (len(turns) - 1) / 2
    target = Vector((0.0, mid_y, 0.0)) + up * 0.92
    cam.location = target - forward * 120.0
    cam.rotation_euler = (-forward).to_track_quat('Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x = 3200
    scene.render.resolution_y = round(3200 * height / width)
    scene.render.resolution_percentage = 100
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path)


def render_group(figures, make_mesh, path, samples, cpu):
    scene = bpy.context.scene
    studio(scene, samples, cpu)
    rng = random.Random(7)
    shoppers = [f for f in figures if f['spec']['kind'] == 'shopper']
    staff = [f for f in figures if f['spec']['kind'] == 'staff']

    def put(fig, x, z, heading, walking, outfit, bag):
        """x, z and heading in product terms: z runs towards the camera, heading 0 faces +z."""
        scale = 1.0 + rng.uniform(-0.035, 0.035)
        # A stroll: the step the browser draws at about 1.1 m/s.
        verts = pose(fig['geo'].v, fig['geo'].rig, fig['pivots'], rng.random(), walk=1.0 if walking else 0.0, bag=1.0 if bag else 0.0, stride=0.8)
        place(scene, fig, make_mesh, x, -z, heading, outfit, bag, verts=verts, scale=scale)

    count = 0
    # A stream walking both ways along a walkway.
    for k in range(11):
        going = k % 2 == 0
        x = -6.2 + k * 1.22 + rng.uniform(-0.25, 0.25)
        z = (1.9 if going else 3.0) + rng.uniform(-0.3, 0.3)
        heading = math.radians(90 if going else -90) + rng.uniform(-0.12, 0.12)
        put(shoppers[count % len(shoppers)], x, z, heading, True, rng.randrange(12), bag=k % 3 == 0)
        count += 1
    # A queue of nine, close together, all facing the same way.
    for k in range(9):
        put(shoppers[(count + 3) % len(shoppers)], 3.6 - k * 0.78 + rng.uniform(-0.05, 0.05), -0.4 + rng.uniform(-0.06, 0.06),
            math.radians(90) + rng.uniform(-0.2, 0.2), False, rng.randrange(12), bag=False)
        count += 1
    # People browsing: loose, turned every way.
    for k in range(8):
        a = rng.uniform(0, 6.28)
        r = rng.uniform(0.5, 1.9)
        put(shoppers[count % len(shoppers)], -3.4 + math.cos(a) * r * 1.4, -2.9 + math.sin(a) * r * 0.7, rng.uniform(0, 6.28), k % 4 == 0, rng.randrange(12), bag=k % 5 == 0)
        count += 1
    put(staff[0], 4.9, -0.9, math.radians(-110), False, 0, False)
    put(staff[1], 1.2, -3.1, math.radians(20), True, 0, False)

    cam_data = bpy.data.cameras.new('group')
    cam_data.sensor_fit = 'VERTICAL'
    cam_data.angle = math.radians(26.0)
    cam_data.clip_end = 500
    cam = bpy.data.objects.new('group', cam_data)
    azimuth, elevation, distance = math.radians(22.0), math.radians(34.0), 21.0
    target = Vector((-0.6, -0.2, 0.75))
    # Product camera: azimuth east of due south, where south is +z, which is -y here.
    offset = Vector((math.sin(azimuth) * math.cos(elevation), -math.cos(azimuth) * math.cos(elevation), math.sin(elevation))) * distance
    cam.location = target + offset
    cam.rotation_euler = offset.to_track_quat('Z', 'Y').to_euler()
    scene.collection.objects.link(cam)
    scene.camera = cam
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('wrote', path)
