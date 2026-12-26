"""blender -b -P art/props.py -- <group>"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
g = sys.argv[sys.argv.index('--') + 1]; quick = 'quick' in sys.argv
sc = setup(24 if quick else 72); steel = lambda: paint('#9aa4b8', .9, .25, .2, .5, 2.2); black = lambda: paint('#14161f', .8, .35, .3, .4)
def new(size, tilt=0, light=1): clear(); studio(light); camera(size, tilt)
def lamp(loc, e, col, r=.5):
    l = bpy.data.lights.new('p', 'POINT'); l.energy = e; l.color = lin(col)[:3]; l.shadow_soft_size = r; o = bpy.data.objects.new('p', l); o.location = loc; sc.collection.objects.link(o)

def boom(seed, t):
    """Volumetric fireball: a noisy sphere of burning gas that expands, cools and breaks into smoke."""
    k = Nodes('fire'); v = k.coord(); L = k.n('ShaderNodeVectorMath', {'operation': 'LENGTH'}, i0=v).outputs['Value']
    warp = k.noise(v, 1.1, 5, .6, .3, seed + t * .9); n = k.noise(v, 2.3, 9, .62, .5, seed * 2 + t * 1.6)
    r = .28 + 1.35 * (1 - (1 - t) ** 3); amp = .7 + t * 1.5
    f = k.math('SUBTRACT', r, L); f = k.math('ADD', f, k.math('MULTIPLY', k.math('SUBTRACT', warp, .5), amp * 1.5)); f = k.math('ADD', f, k.math('MULTIPLY', k.math('SUBTRACT', n, .5 + t * .16), amp * 1.6))
    edge = k.math('MULTIPLY', k.math('SUBTRACT', 1.9, L), 4, True); d = k.math('MULTIPLY', k.math('MULTIPLY', f, 5, True), edge)
    heat = k.math('MULTIPLY', k.math('ADD', k.math('MULTIPLY', f, .75), k.math('SUBTRACT', 1.0 - t * 1.45, k.math('MULTIPLY', n, .5 * t))), 1, True)
    col = k.ramp(heat, [(0, (0, 0, 0, 1)), (.1, (.10, .008, .001, 1)), (.3, (.9, .12, .01, 1)), (.55, (1, .38, .05, 1)), (.8, (1, .75, .3, 1)), (1, (1, .95, .8, 1))])
    p = k.n('ShaderNodeVolumePrincipled', Color=(.09, .08, .085, 1), Emission_Color=col); k.set(p, 'Density', k.math('MULTIPLY', d, 9 * (1 - t) ** 1.1 + .15)); k.set(p, 'Emission Strength', k.math('MULTIPLY', d, k.math('MULTIPLY', heat, 9 * (1 - t) ** 1.1)))
    b = finish(mesh(lambda q: bmesh.ops.create_cube(q, size=3.9)), None); b.data.materials.append(k.vol(p))
if g.startswith('boom'):
    sc.cycles.volume_step_rate = .5; sc.cycles.samples = 24 if quick else 64; v = int(g[4]); N = 20
    for i in ([1, 5, 10, 15] if quick else range(N)): new(4); boom(v * 17 + 3, (i + .5) / N); shot(f'boom_{v}_{i}', 208)
if g == 'rock':
    def stone(seed):
        k = Nodes('rock'); v = k.coord(); n = k.noise(v, 2.2, 10, .7); x = k.noise(v, 9, 8, .7); base = k.ramp(n, [(.3, '#2a221e'), (.5, '#6d5546'), (.68, '#a58a70')]); bump = k.n('ShaderNodeBump', Strength=.7, Distance=.12, Height=k.math('ADD', n, k.math('MULTIPLY', x, .5))); return k.surf(k.n('ShaderNodeBsdfPrincipled', Base_Color=base, Roughness=.9, Normal=bump))
    for s in range(2):
        for f in ([0] if quick else range(12)): new(2.9, light=1.5); o = rock(s + 4, stone(s)); o.rotation_euler = (f / 12 * math.tau, .5, .3); lamp((0, 4, 1), 220, '#ff7a30'); shot(f'rock_{s}_{f}', 112)
if g == 'props':
    P = {'spread': ('S', '#1fc8ff'), 'rapid': ('R', '#ffc81f'), 'shield': ('O', '#3df04a'), 'slow': ('T', '#a550ff'), 'nova': ('N', '#ff3cb4')}
    font = bpy.data.fonts.load(os.environ['ART_FONT'])
    def letter(ch, m, size, z, off=.03, ext=.08):
        c = bpy.data.curves.new('t', 'FONT'); c.font = font; c.body = ch; c.size = size; c.extrude = ext; c.offset = off; c.bevel_depth = .025; c.bevel_resolution = 3; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.materials.append(m); o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); o.location = (0, 0, z); return o
    for n, (ch, col) in P.items():
        new(3.3, 8); torus((0, 0, 0), 1.22, .2, steel()); torus((0, 0, .1), 1.02, .07, glowm(col, 9)); ball((0, 0, -.1), (1.05, 1.05, .5), paint(col, .3, .2, 1, 0)); letter(ch, paint('#ffffff', .1, .2, 1, 0), 1.35, .55)
        for i in range(4): box((math.cos(i * math.pi / 2 + .785) * 1.28, math.sin(i * math.pi / 2 + .785) * 1.28, .1), (.42, .42, .42), black(), (0, 0, 45), .07)
        shot(f'pow_{n}', 128)
    for on in (0, 1):
        new(3.6, 15); ball((0, 0, 0), (1, 1, 1), paint('#4a5162', .9, .3, .3, 1, 1.2)); torus((0, 0, 0), 1.0, .1, steel(), (0, 0, 0)); torus((0, 0, .82), .45, .09, black()); ball((0, 0, .85), (.36, .36, .28), glowm('#ff1a2a', 14) if on else paint('#4a0810', .1, .2, 1, 0))
        for a in range(8): q = a / 8 * math.tau; cone((math.cos(q) * 1.2, math.sin(q) * 1.2, .05), .15, .05, .5, steel(), (0, 90, math.degrees(q))); ball((math.cos(q) * 1.47, math.sin(q) * 1.47, .05), (.08, .08, .08), glowm('#ff1a2a', 9) if on else black())
        if on: lamp((0, 0, 2), 120, '#ff2030')
        shot(f'mine_{on}', 112)
    for i in range(6):
        new(2.4); r = random.Random(i + 3); pts = sorted([(r.uniform(.4, 1) * math.cos(a), r.uniform(.4, 1) * math.sin(a)) for a in [r.uniform(0, .9) + k * 1.05 for k in range(6)]], key=lambda q: math.atan2(q[1], q[0])); o = plate(pts, .22, paint('#aeb6c6' if i % 2 else '#4a5060', .85, .3, .3, 1, 1.5), 0, .04, (r.uniform(-45, 45), r.uniform(-45, 45), 0)); tube([(-.3, 0, .2), (.4, .2, .5), (.8, -.3, .1)], .07, .05, black()); lamp((-1.5, -1.5, 1), 22, '#ff6a10'); shot(f'shard_{i}', 56)
    for n, col in (('blue', '#2ab4ff'), ('green', '#38ff50')):
        new(2.3); k = Nodes('bub'); lw = k.n('ShaderNodeLayerWeight', Blend=.32).outputs['Facing']; v = k.coord(); hexa = k.n('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=v, Scale=4.2).outputs[0]; cell = k.ramp(hexa, [(.0, (1, 1, 1, 1)), (.06, (0, 0, 0, 1))])
        a = k.math('ADD', k.math('MULTIPLY', k.math('POWER', lw, 1.6), .85), k.math('MULTIPLY', cell, .22), True); p = k.n('ShaderNodeBsdfPrincipled', Base_Color=lin(col), Roughness=.05, Emission_Color=lin(col)); k.set(p, 'Emission Strength', .8); k.set(p, 'Alpha', k.math('ADD', a, .05)); k.set(p, 'Coat Weight', 1); ball((0, 0, 0), (1, 1, 1), k.surf(p)); shot(f'bubble_{n}', 176)
if g == 'light':
    def plasma(col, core='#ffffff', st=1.15):
        """soft-edged capsule of light: hot centre, coloured falloff"""
        k = Nodes('pl'); lw = k.n('ShaderNodeLayerWeight', Blend=.5).outputs['Facing']; v = k.coord(); n = k.noise(v, 3, 4); q = k.math('ADD', lw, k.math('MULTIPLY', k.math('SUBTRACT', n, .5), .35)); c = k.ramp(q, [(.12, core), (.42, col), (.9, col)]); a = k.math('POWER', k.math('SUBTRACT', 1, lw, True), 1.1)
        m = k.n('ShaderNodeMixShader', i0=a); k.t.links.new(k.n('ShaderNodeBsdfTransparent').outputs[0], m.inputs[1]); k.t.links.new(k.n('ShaderNodeEmission', Color=c, Strength=st).outputs[0], m.inputs[2]); return k.surf(m)
    def res(w, h, size, n): camera(size); sc.camera.location = (0, 0, 60); sc.camera.rotation_euler = (0, 0, 0); shot(n, w, h)
    clear(); ball((0, 0, 0), (.42, 1.6, .42), plasma('#1a9cff')); ball((0, .5, .3), (.2, .9, .2), plasma('#8fe4ff')); res(48, 144, 3.6, 'bolt_player')
    clear(); ball((0, 0, 0), (.62, 1.05, .62), plasma('#ff2a50', '#fff0b0')); ball((0, -.25, .3), (.34, .5, .34), plasma('#ffb020')); res(64, 96, 2.4, 'bolt_enemy')
    def strip(n, w, h, fn):
        clear(); k = Nodes(n); k_uv = k.n('ShaderNodeSeparateXYZ', i0=k.coord('Generated')); x, y = k_uv.outputs[0], k_uv.outputs[1]; c, a, st = fn(k, x, y)
        m = k.n('ShaderNodeMixShader', i0=a); k.t.links.new(k.n('ShaderNodeBsdfTransparent').outputs[0], m.inputs[1]); k.t.links.new(k.n('ShaderNodeEmission', Color=c, Strength=st).outputs[0], m.inputs[2])
        o = finish(mesh(lambda b: bmesh.ops.create_grid(b, x_segments=1, y_segments=1, size=.5)), k.surf(m), smooth=False); o.scale = (w / 100, h / 100, 1); res(w, h, max(w, h) / 100, n)
    ab = lambda k, x: k.math('MULTIPLY', k.math('ABSOLUTE', k.math('SUBTRACT', x, .5)), 2)
    def laser(k, x, y):
        d = ab(k, x); v = k.n('ShaderNodeCombineXYZ', i0=k.math('MULTIPLY', x, 3), i1=k.math('MULTIPLY', y, 9)); q = k.math('ADD', d, k.math('MULTIPLY', k.math('SUBTRACT', k.noise(v, 2.5, 7), .5), .35)); return k.ramp(q, [(.12, '#ffffff'), (.32, '#ffb090'), (.55, '#ff2838'), (1, '#80000c')]), k.math('MULTIPLY', k.math('SUBTRACT', 1, d, True), 2.2, True), 1.1
    strip('laser', 128, 512, laser)
    def cone_(k, x, y): # narrow at the top, wide at the bottom, with rolling energy bands
        half = k.math('ADD', .16, k.math('MULTIPLY', k.math('SUBTRACT', 1, y), .8)); d = k.math('DIVIDE', ab(k, x), half); v = k.n('ShaderNodeCombineXYZ', i0=x, i1=k.math('MULTIPLY', y, 2)); n = k.noise(v, 5, 8, .6, .8)
        w = k.n('ShaderNodeTexWave', {'bands_direction': 'Y'}, Vector=k.n('ShaderNodeCombineXYZ', i0=k.math('MULTIPLY', k.math('POWER', d, 2), .02), i1=k.math('MULTIPLY', y, 2.4)), Scale=1.5, Distortion=1.2).outputs[1]
        side = k.math('MULTIPLY', k.math('SUBTRACT', 1, d, True), 3.5, True); a = k.math('MULTIPLY', side, k.math('ADD', k.math('MULTIPLY', k.math('MULTIPLY', w, n), 1.5), .30), True); return k.ramp(k.math('ADD', k.math('MULTIPLY', w, .5), k.math('MULTIPLY', n, .5)), [(.2, '#4a2aff'), (.5, '#22b8ff'), (.75, '#dff8ff')]), a, 1.25
    strip('tractor', 256, 512, cone_)
    def swirl(k, x, y): # accretion disc seen from above
        px, py = k.math('MULTIPLY', k.math('SUBTRACT', x, .5), 2), k.math('MULTIPLY', k.math('SUBTRACT', y, .5), 2); r = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', px, px), k.math('MULTIPLY', py, py))); an = k.math('ADD', k.math('ARCTAN2', py, px), k.math('MULTIPLY', k.math('LOGARITHM', k.math('MAXIMUM', r, .02), 2.718), 3.2))
        v = k.n('ShaderNodeCombineXYZ', i0=k.math('MULTIPLY', k.math('COSINE', an), 1.3), i1=k.math('MULTIPLY', k.math('SINE', an), 1.3), i2=k.math('MULTIPLY', r, 5)); n = k.noise(v, 1.8, 10, .62)
        fall = k.ramp(r, [(.2, (0, 0, 0, 1)), (.235, (1, 1, 1, 1)), (.34, (.75,) * 3 + (1,)), (.65, (.25,) * 3 + (1,)), (.98, (0, 0, 0, 1))]); hole = k.ramp(r, [(.2, (1, 1, 1, 1)), (.23, (0, 0, 0, 1))])
        dens = k.math('MULTIPLY', fall, k.math('MULTIPLY', k.math('SUBTRACT', n, .28), 3.4, True)); c = k.mix(hole, k.ramp(r, [(.22, '#fff6e0'), (.32, '#ffb040'), (.52, '#e0408a'), (.85, '#4a28d0')]), (0, 0, 0, 1)); return c, k.math('ADD', dens, hole, True), 1.25
    strip('hole', 384, 384, swirl)
    def shock(k, x, y):
        px, py = k.math('MULTIPLY', k.math('SUBTRACT', x, .5), 2), k.math('MULTIPLY', k.math('SUBTRACT', y, .5), 2); r = k.math('SQRT', k.math('ADD', k.math('MULTIPLY', px, px), k.math('MULTIPLY', py, py))); n = k.noise(k.n('ShaderNodeCombineXYZ', i0=px, i1=py), 3.5, 8, .65)
        rr = k.math('ADD', r, k.math('MULTIPLY', k.math('SUBTRACT', n, .5), .10)); a = k.ramp(rr, [(.45, (0, 0, 0, 1)), (.8, (.22,) * 3 + (1,)), (.89, (1, 1, 1, 1)), (.94, (0, 0, 0, 1))]); return (1, 1, 1, 1), k.math('MULTIPLY', a, k.math('ADD', n, .4), True), 1.6
    strip('shock', 320, 320, shock)
if g == 'tile':
    for i, c in enumerate(['#ff3cc0', '#20c8ff', '#ffc820', '#48f040']):
        new(4, 0, .7); box((0, 0, -.3), (3.9, 3.9, .5), black(), bevel=.12); n = Nodes('t'); v = n.coord(); q = n.noise(v, .8, 3); box((0, 0, 0), (3.5, 3.5, .2), n.surf(n.n('ShaderNodeBsdfPrincipled', Base_Color=lin(c, .5), Roughness=.12, Emission_Color=lin(c), Emission_Strength=n.math('MULTIPLY', q, .55))), bevel=.1); ball((0, 0, .1), (.5, .5, .1), glowm(c, 7)); shot(f'tile_{i}', 192)
if g == 'type':
    font = bpy.data.fonts.load(os.environ['ART_FONT']); sc.cycles.samples = 24 if quick else 48
    def word(body, m, size, off, ext, bev):
        c = bpy.data.curves.new('t', 'FONT'); c.font = font; c.body = body; c.size = size; c.extrude = ext; c.offset = off; c.bevel_depth = bev; c.bevel_resolution = 4; c.materials.append(m); o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); bpy.context.view_layer.update(); return o
    # glyphs: cell of 5x8 text units, cap height 7. White satin metal so the game can tint them.
    n = Nodes('ty'); face = n.surf(n.n('ShaderNodeBsdfPrincipled', Base_Color=(.95, .95, .95, 1), Metallic=.35, Roughness=.28))
    for code in ([65, 83, 48] if quick else range(33, 91)):
        new(8, 0, 1.0); o = word(chr(code), face, 9.4, 0, .1, .06 if chr(code) == 'G' else .17); xs = [v[0] for v in o.bound_box]; w = max(xs) - min(xs); k = min(1, 4.9 / w) if w else 1; o.scale = (k, 1, 1); o.location = (-(max(xs) + min(xs)) / 2 * k, -3, 0); shot(f'glyph_{code}', 60, 96)
    for wd in ('SPACE', 'ATTACK'):
        clear(); studio(1.1); camera(10.4, 12); f = paint('#c9d6ee', .95, .16, 1, .2, .6, .2); o = word(wd, f, 2.9, 0, .40, .09); bb = [Vector(v) for v in o.bound_box]; cx = (bb[0].x + bb[6].x) / 2; o.location = (-cx, -1.05, 0); o.data.materials.clear(); o.data.materials.append(f)
        b = word(wd, glowm('#2a6cff' if wd == 'SPACE' else '#c030ff', 8), 2.9, 0, .2, .17); b.location = (-cx, -1.05, -.45); lamp((-3, -3, 3), 500, '#ff50c0'); lamp((4, 3, 3), 400, '#40c0ff'); shot(f'logo_{wd.lower()}', 1040, 330)
