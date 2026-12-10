"""Shared by proof.py and title.py: put every choreography group of store.blend at its own time, and set up renders.

The saved file has one scene timeline, but the deck drives each group on its own clock. tracks.json (written by
build_store.py) holds every animated object's transform per frame, so a group can sit at its rest time while another
plays. Animation data is removed from the tracked objects and their transforms are set directly.
"""
import json
import math

import bpy
from mathutils import Matrix, Quaternion, Vector

SHEEN = 0.125


class Groups:
    def __init__(self, tracks_path):
        with open(tracks_path, encoding="utf-8") as handle:
            data = json.load(handle)
        self.fps = data["fps"]
        self.frames = data["frames"]
        self.timeline = data["timeline"]
        self.tracks = data["tracks"]
        self.objects = {}
        for name in self.tracks:
            obj = bpy.data.objects.get(name)
            if obj is None:
                raise SystemExit(f"tracks.json names {name}, which store.blend does not have")
            obj.animation_data_clear()
            obj.rotation_mode = "QUATERNION"
            self.objects[name] = obj

    def rest(self, group):
        return self.timeline[group]["rest"]

    def set(self, times):
        """times: {group: seconds}; groups not named sit at their rest time."""
        for name, track in self.tracks.items():
            group = track["group"]
            t = times.get(group, self.rest(group))
            f = min(self.frames, max(0.0, t * self.fps))
            a = int(math.floor(f))
            b = min(self.frames, a + 1)
            u = f - a
            ra, rb = track["frames"][a], track["frames"][b]
            v = [ra[i] + (rb[i] - ra[i]) * u for i in range(10)]
            obj = self.objects[name]
            obj.location = Vector(v[0:3])
            qa, qb = Quaternion(ra[3:7]), Quaternion(rb[3:7])
            obj.rotation_quaternion = qa.slerp(qb, u)
            obj.scale = Vector(v[7:10])
        bpy.context.view_layer.update()


def look_at(camera, position_three, target_three, fov_deg):
    """three.js pose (y up) onto a Blender camera: vertical field of view, world up."""
    eye = Vector((position_three[0], -position_three[2], position_three[1]))
    aim = Vector((target_three[0], -target_three[2], target_three[1]))
    forward = (aim - eye).normalized()
    right = forward.cross(Vector((0.0, 0.0, 1.0))).normalized()
    up = right.cross(forward).normalized()
    camera.rotation_mode = "QUATERNION"
    camera.rotation_quaternion = Matrix((right, up, -forward)).transposed().to_quaternion()
    camera.location = eye
    camera.data.sensor_fit = "VERTICAL"
    camera.data.angle_y = math.radians(fov_deg)


def setup_render(width, height, samples, tmp=None):
    scene = bpy.context.scene
    if tmp:
        bpy.context.preferences.filepaths.temporary_directory = tmp
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = samples
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.film_transparent = False
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.view_settings.look = "None"
    # The page has no sky reflection, so its ink stays ink: the product's own target renders use a quarter sheen.
    for material in bpy.data.materials:
        if not material.node_tree:
            continue
        for node in material.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED" and "Specular IOR Level" in node.inputs:
                node.inputs["Specular IOR Level"].default_value = SHEEN
    return scene


def parse_args(argv, defaults):
    args = argv[argv.index("--") + 1:] if "--" in argv else []
    opts = dict(defaults)
    for i in range(0, len(args), 2):
        opts[args[i].lstrip("-").replace("-", "_")] = args[i + 1]
    return opts
