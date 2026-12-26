"""Small modelling and rendering kit on top of bpy. 1 Blender unit = 10 game pixels for sprites."""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix
R = math.radians
OUT = os.environ.get('ART_OUT', '/tmp/art')

def lin(h, k=1):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) * k for i in (0, 2, 4)) + (1,)

def setup(samples=64):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; c = s.cycles
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = d.type == 'METAL'
    c.device = 'GPU'; c.samples = samples; c.use_denoising = True; c.denoiser = 'OPENIMAGEDENOISE'; c.max_bounces = 8
    c.transparent_max_bounces = 16; s.render.use_persistent_data = True; s.render.film_transparent = True
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    s.view_settings.view_transform = 'Standard'  # keeps lights and lasers saturated
    s.world = bpy.data.worlds.new('w'); cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); s.collection.objects.link(cam)
    s.camera = cam; cam.data.type = 'ORTHO'; cam.data.clip_end = 500
    return s

def camera(size, tilt=22):
    cam = bpy.context.scene.camera; cam.data.ortho_scale = size; a = R(tilt)
    cam.location = (0, -math.sin(a) * 60, math.cos(a) * 60); cam.rotation_euler = (a, 0, 0)

def studio(k=1):
    k *= .8
    """Softboxes for shaped reflections on metal, over a dim space-blue world."""
    w = bpy.context.scene.world; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs[0].default_value = (.035, .05, .11, 1); bg.inputs[1].default_value = 1
    for loc, size, e, col in [((-9, 9, 12), 7, 2600, (1, .93, .82)), ((10, -5, 6), 5, 1500, (.45, .65, 1)), ((3, 12, 5), (9, 1.2), 1000, (1, 1, 1)), ((-11, -7, 5), (2, 8), 600, (1, .5, .75)), ((0, -3, 22), 9, 900, (1, 1, 1))]:
        l = bpy.data.lights.new('a', 'AREA'); l.energy = e * k; l.color = col; l.shape = 'RECTANGLE'
        l.size, l.size_y = size if isinstance(size, tuple) else (size, size)
        o = bpy.data.objects.new('light', l); bpy.context.scene.collection.objects.link(o); o.location = loc
        o.rotation_euler = (-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()

def clear():
    for o in list(bpy.data.objects):
        if o.type != 'CAMERA': bpy.data.objects.remove(o)

# ---------- materials ----------
class Nodes:
    def __init__(s, name):
        s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.out = s.n('ShaderNodeOutputMaterial')
    def n(s, kind, props=None, **inp):
        x = s.t.nodes.new(kind)
        for k, v in (props or {}).items(): setattr(x, k, v)
        for k, v in inp.items(): s.set(x, k.replace('_', ' '), v)
        return x
    def set(s, x, k, v):
        i = x.inputs[int(k[1:])] if k[0] == 'i' and k[1:].isdigit() else x.inputs[k]
        if isinstance(v, bpy.types.Node): v = v.outputs[0]
        if isinstance(v, bpy.types.NodeSocket): s.t.links.new(v, i)
        else: i.default_value = v
    def math(s, op, a, b=0, clamp=False): return s.n('ShaderNodeMath', {'operation': op, 'use_clamp': clamp}, i0=a, i1=b).outputs[0]
    def ramp(s, fac, stops, mode='LINEAR'):
        x = s.n('ShaderNodeValToRGB', i0=fac); e = x.color_ramp.elements; x.color_ramp.interpolation = mode
        while len(e) > 1: e.remove(e[-1])
        for i, (p, c) in enumerate(stops):
            q = e[0] if i == 0 else e.new(p); q.position = p; q.color = lin(c) if isinstance(c, str) else c
        return x.outputs[0]
    def mix(s, f, a, b, blend='MIX'):
        x = s.n('ShaderNodeMix', {'data_type': 'RGBA', 'blend_type': blend}); x.inputs[0].default_value = 0
        s.set(x, 'i0', f); s.set(x, 'i6', a); s.set(x, 'i7', b); return x.outputs[2]
    def coord(s, kind='Object'): return s.n('ShaderNodeTexCoord').outputs[kind]
    def noise(s, vec, scale, detail=6, rough=.55, dist=0, w=None):
        x = s.n('ShaderNodeTexNoise', {'noise_dimensions': '4D' if w is not None else '3D'}, Vector=vec, Scale=scale, Detail=detail, Roughness=rough, Distortion=dist)
        if w is not None: s.set(x, 'W', w)
        return x.outputs[0]
    def surf(s, sh): s.t.links.new(sh.outputs[0], s.out.inputs['Surface']); return s.m
    def vol(s, sh): s.t.links.new(sh.outputs[0], s.out.inputs['Volume']); return s.m

def paint(col, metal=.55, rough=.28, coat=.7, panels=1.0, scale=1.6, grime=.45):
    """Worn, panelled spacecraft paint."""
    k = Nodes('paint'); c = lin(col) if isinstance(col, str) else col; v = k.coord()
    g = k.noise(v, 2.6, 8, .65); fine = k.noise(v, 22, 4)
    dark = tuple(x * .28 for x in c[:3]) + (1,)
    base = k.mix(k.math('MULTIPLY', k.ramp(g, [(.42, (0, 0, 0, 1)), (.68, (1, 1, 1, 1))]), grime), c, dark)
    # irregular hull panels: two offset grids of hair-thin seams, each panel slightly different in tone
    seam = None
    for sc_, off in ((scale * .62, .31), (scale * 1.35, .63)):
        br = k.n('ShaderNodeTexBrick', {'offset': off, 'squash': 1.7, 'squash_frequency': 3}, Vector=v, Scale=sc_, Color1=(1, 1, 1, 1), Color2=(.72, .74, .8, 1))
        br.inputs['Mortar Size'].default_value = .0045 * sc_ / scale; br.inputs['Mortar Smooth'].default_value = .3
        base = k.mix(.55 * min(1, panels), base, br.outputs['Color'], 'MULTIPLY'); seam = br.outputs['Fac'] if seam is None else k.math('MAXIMUM', seam, br.outputs['Fac'])
    h = k.math('ADD', k.math('MULTIPLY', seam, -.6 * panels), k.math('MULTIPLY', fine, .10))
    bump = k.n('ShaderNodeBump', Strength=.45, Distance=.05, Height=h)
    p = k.n('ShaderNodeBsdfPrincipled', Base_Color=base, Metallic=metal, Normal=bump); k.set(p, 'Roughness', k.math('ADD', rough, k.math('MULTIPLY', g, .22)))
    k.set(p, 'Coat Weight', coat); k.set(p, 'Coat Roughness', .08); return k.surf(p)
def glowm(col, st=8):
    k = Nodes('glow'); lw = k.n('ShaderNodeLayerWeight', Blend=.35); c = lin(col); st = .8 + st * .05; hot = tuple(min(1, x * .75 + .25) for x in c[:3]) + (1,)
    return k.surf(k.n('ShaderNodeEmission', Color=k.mix(lw.outputs['Facing'], hot, c), Strength=st))
def glass(col, rough=.03, trans=.9):
    k = Nodes('glass'); p = k.n('ShaderNodeBsdfPrincipled', Base_Color=lin(col), Roughness=rough, IOR=1.45); k.set(p, 'Transmission Weight', trans); k.set(p, 'Coat Weight', 1); return k.surf(p)
def film(col, a=.3, em=.6):
    """Iridescent insect-wing membrane with glowing veins."""
    k = Nodes('film'); v = k.coord(); e = k.n('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=v, Scale=1.7).outputs[0]; vein = k.ramp(e, [(.02, (1, 1, 1, 1)), (.07, (0, 0, 0, 1))])
    p = k.n('ShaderNodeBsdfPrincipled', Base_Color=lin(col), Roughness=.12, Metallic=.2, Emission_Color=lin(col)); k.set(p, 'Emission Strength', k.math('ADD', k.math('MULTIPLY', vein, em * 2.5), em * .18)); k.set(p, 'Alpha', k.math('ADD', a, k.math('MULTIPLY', vein, .6), True)); k.set(p, 'Coat Weight', 1); return k.surf(p)

# ---------- geometry ----------
def finish(o, m, bevel=0, sub=0, smooth=True):
    if m: o.data.materials.clear(); o.data.materials.append(m)
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 3; b.limit_method = 'ANGLE'
    if sub: o.modifiers.new('s', 'SUBSURF').render_levels = sub
    if smooth:
        for p in o.data.polygons: p.use_smooth = True
        if bevel: o.modifiers.new('w', 'WEIGHTED_NORMAL')
    return o
def mesh(fn, name='m'):
    me = bpy.data.meshes.new(name); b = bmesh.new(); fn(b); b.to_mesh(me); b.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o
def place(o, loc, rot=(0, 0, 0), sc=(1, 1, 1)): o.location = loc; o.rotation_euler = [R(a) for a in rot]; o.scale = sc if isinstance(sc, (tuple, list)) else (sc,) * 3; return o
def ball(loc, sc, m, rot=(0, 0, 0)): return place(finish(mesh(lambda b: bmesh.ops.create_uvsphere(b, u_segments=48, v_segments=28, radius=1)), m), loc, rot, sc)
def cone(loc, r1, r2, h, m, rot=(0, 0, 0), sc=(1, 1, 1), bevel=.02, seg=40): return place(finish(mesh(lambda b: bmesh.ops.create_cone(b, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)), m, bevel), loc, rot, sc)
def box(loc, sc, m, rot=(0, 0, 0), bevel=.05):
    o = finish(mesh(lambda b: bmesh.ops.create_cube(b, size=1)), m, bevel); o.data.transform(Matrix.Diagonal((*sc, 1))); return place(o, loc, rot)
def torus(loc, R0, r, m, rot=(0, 0, 0), sc=(1, 1, 1), arc=1, seg=96):
    def f(b):
        n = int(seg * arc); rows = []
        for i in range(n + (arc < 1)):
            a = i / seg * math.tau; rows.append([b.verts.new(((R0 + r * math.cos(t)) * math.cos(a), (R0 + r * math.cos(t)) * math.sin(a), r * math.sin(t))) for t in [j / 16 * math.tau for j in range(16)]])
        for i in range(len(rows) - (arc < 1)):
            A, B = rows[i], rows[(i + 1) % len(rows)]
            for j in range(16): b.faces.new((A[j], B[j], B[(j + 1) % 16], A[(j + 1) % 16]))
        if arc < 1: b.faces.new(rows[0]); b.faces.new(rows[-1][::-1])
    return place(finish(mesh(f), m), loc, rot, sc)
def plate(pts, h, m, z=0, bevel=.05, rot=(0, 0, 0), loc=(0, 0), dome=0):
    """Outline (seen from above) extruded to a bevelled plate."""
    def f(b):
        vs = [b.verts.new((x, y, -h / 2)) for x, y in pts]; fc = b.faces.new(vs); r = bmesh.ops.extrude_face_region(b, geom=[fc])
        top = [v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)]
        for v in top: v.co.z += h
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
    return place(finish(mesh(f), m, bevel), (*loc, z), rot)
def both(fn):
    """Build a part on the right side and mirror it to the left."""
    before = set(bpy.data.objects); fn(); new = [o for o in bpy.data.objects if o not in before]; bpy.context.view_layer.update(); out = list(new)
    for o in new:
        c = o.copy(); bpy.context.scene.collection.objects.link(c); c.matrix_world = Matrix.Scale(-1, 4, (1, 0, 0)) @ o.matrix_world; out.append(c)
    return out
def tube(pts, r0, r1, m):
    cu = bpy.data.curves.new('c', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 5; cu.use_fill_caps = True; sp = cu.splines.new('NURBS'); sp.points.add(len(pts) - 1); sp.use_endpoint_u = True; sp.order_u = 3
    for i, p in enumerate(pts): sp.points[i].co = (*p, 1); sp.points[i].radius = r0 + (r1 - r0) * i / (len(pts) - 1)
    cu.materials.append(m); o = bpy.data.objects.new('tube', cu); bpy.context.scene.collection.objects.link(o); return o
def group(objs):
    e = bpy.data.objects.new('grp', None); bpy.context.scene.collection.objects.link(e); bpy.context.view_layer.update()
    for o in objs:
        if o.parent is None: mw = o.matrix_world.copy(); o.parent = e; o.matrix_world = mw
    return e
def built(fn, *a):
    before = set(bpy.data.objects); fn(*a); return group([o for o in bpy.data.objects if o not in before])
def rock(seed, m, r=1, det=5, rough=.45):
    from mathutils import noise as N
    def f(b):
        bmesh.ops.create_icosphere(b, subdivisions=det, radius=1); o = Vector((seed * 7.3, seed * 3.1, seed * 5.7)); sc = [random.Random(seed).uniform(.75, 1.1) for _ in range(3)]
        for v in b.verts:
            d = v.co.normalized(); h = N.fractal(d * 1.1 + o, 1, 2, 3) * rough + N.fractal(d * 5 + o, .8, 2, 4) * .06
            c = N.voronoi(d * 1.7 + o)[0][0]; h -= max(0, .42 - c) * .55 * rough * 2
            v.co = Vector([d[i] * (1 + h) * r * sc[i] for i in range(3)])
    return finish(mesh(f), m)
def shot(name, w, h=None):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h or w; s.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
