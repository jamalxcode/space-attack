"""Backdrops. blender -b -P art/space.py -- <n,n,n>   1 unit = 40 game pixels."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
ids = [int(x) for x in sys.argv[sys.argv.index('--') + 1].split(',')]; quick = 'quick' in sys.argv
# kind, x, y (game px), radius px, ring, asteroids, nebula colours, sun direction, planet colours
B = {0: ('ocean', 224, 640, 330, 0, 0, '#3a1a9c', '#0c5fb0', (-.6, .75, .35), ['#04173c', '#0b4a8a', '#2a6a35', '#8a7748']),
 1: ('ocean', 330, 500, 150, 0, 0, '#1c3fa8', '#5a1fa0', (-.8, .5, .35), ['#04173c', '#0b4a8a', '#2a6a35', '#8a7748']), 2: ('gas', 120, 420, 120, 0, 0, '#6a1fb0', '#b02a70', (.8, .5, .4), ['#5a7a2a', '#c8d890', '#2a5a35', '#e8e8c0']),
 3: ('gas', 300, 400, 95, 1, 0, '#a03a18', '#501880', (-.7, .5, .5), ['#a8784a', '#f0d8a8', '#80502a', '#e8b878']), 4: ('rock', 110, 460, 88, 0, 26, '#8a3a14', '#3a2a50', (.8, .5, .4), ['#3a2a22', '#8a6a50', '#5a4030', '#b09070']),
 5: ('city', 224, 610, 260, 0, 0, '#6a1050', '#201060', (-.75, .6, .15), ['#15161c', '#3a3d48', '#22242c', '#555']), 6: ('ocean', 340, 440, 105, 0, 0, '#0f7a3a', '#0a4a6a', (-.7, .6, .4), ['#0a2a18', '#1a6a3a', '#7ab030', '#c8d060']),
 7: ('eclipse', 224, 330, 120, 0, 0, '#1a0a30', '#300a18', (.35, .3, -.9), ['#0a0a10', '#15151c', '#101015', '#202028']), 8: ('ice', 105, 450, 100, 1, 0, '#1a4a8a', '#3a7aa0', (.7, .6, .4), ['#b8d8f0', '#ffffff', '#6aa0d0', '#e0f0ff']),
 9: ('gas', 224, 650, 270, 0, 0, '#c0208a', '#1080b0', (-.5, .8, .3), ['#8a1a80', '#ff70c8', '#3a1a90', '#40c8f0']), 10: ('ocean', 330, 440, 120, 0, 0, '#0a8a50', '#205a10', (-.8, .4, .4), ['#062818', '#0a5a40', '#4a8a20', '#a0a040']),
 11: ('rock', 90, 500, 70, 0, 14, '#b04a10', '#5a1090', (.8, .4, .3), ['#2a1a30', '#6a4a70', '#40284a', '#a080a0']), 12: ('gas', 345, 470, 110, 1, 0, '#103a90', '#10708a', (-.7, .6, .35), ['#1a4a8a', '#a0d0f0', '#103060', '#d0f0ff']),
 13: ('rock', 300, 420, 92, 0, 0, '#8a0f20', '#40105a', (-.7, .5, .3), ['#401010', '#a03a20', '#6a1c14', '#d07040']), 14: ('lava', 120, 470, 110, 0, 10, '#a02a08', '#5a0820', (.7, .6, .3), ['#120a08', '#2a1812', '#1a0e0a', '#3a2418']),
 15: ('city', 90, 560, 170, 1, 0, '#4a1090', '#8a1040', (.75, .6, .25), ['#15161c', '#3a3d48', '#22242c', '#555']), 16: ('ice', 330, 430, 90, 0, 0, '#7a20a0', '#2030a0', (-.7, .5, .4), ['#c0a0e0', '#ffffff', '#8060b0', '#f0e0ff']),
 17: ('rock', 110, 440, 80, 1, 30, '#7a5a10', '#401a40', (.8, .5, .3), ['#302818', '#907848', '#584828', '#c0a870']), 18: ('ocean', 224, 690, 290, 0, 0, '#a01a70', '#2a30b0', (-.4, .85, .3), ['#04173c', '#0b4a8a', '#2a6a35', '#8a7748']),
 19: ('lava', 340, 450, 105, 0, 0, '#0a5a6a', '#701018', (-.7, .5, .35), ['#120a08', '#2a1812', '#1a0e0a', '#3a2418']), 20: ('lava', 224, 650, 280, 0, 22, '#c01808', '#5a0a60', (.5, .8, .2), ['#120a08', '#2a1812', '#1a0e0a', '#3a2418'])}

def sky(i, a, b):
    """Nebula gas from domain-warped noise, with dust lanes and three layers of stars."""
    k = Nodes('sky'); v = k.n('ShaderNodeVectorMath', {'operation': 'ADD'}, i0=k.coord(), i1=(i * 13.7, i * 5.1, i * 3.3)).outputs[0]
    w = k.n('ShaderNodeTexNoise', Vector=v, Scale=.13, Detail=5); q = k.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'}, i0=w.outputs['Color'], i1=(9, 9, 9), i2=v).outputs[0]
    n1, n2, n3 = k.noise(q, .16, 12, .6), k.noise(q, .23, 10, .62, 0, 4.2), k.noise(q, .5, 14, .68, .3, 9.1); S = lambda n, lo, hi: k.ramp(n, [(lo, (0, 0, 0, 1)), (hi, (1, 1, 1, 1))], 'EASE')
    c = k.mix(1, k.mix(S(n1, .44, .74), (0, 0, 0, 1), lin(a)), k.mix(S(n2, .46, .76), (0, 0, 0, 1), lin(b)), 'ADD'); hot = k.math('MULTIPLY', S(n1, .56, .74), S(n3, .5, .72)); c = k.mix(k.math('MULTIPLY', hot, .55), c, (1, .72, .55, 1), 'ADD'); c = k.mix(k.math('MULTIPLY', S(n3, .5, .66), .8), c, (.001, .001, .003, 1)); c = k.mix(1, c, (.42, .42, .42, 1), 'MULTIPLY')
    for scale, rad, st in ((3.6, .05, .5), (1.7, .038, 1.6), (.55, .021, 7)):
        o = k.n('ShaderNodeTexVoronoi', Vector=v, Scale=scale); d = k.ramp(o.outputs['Distance'], [(0, (1, 1, 1, 1)), (rad, (0, 0, 0, 1))], 'EASE'); r = k.n('ShaderNodeSeparateColor', i0=o.outputs['Color']); tint = k.ramp(r.outputs[1], [(0, '#9ab8ff'), (.5, '#ffffff'), (1, '#ffc890')])
        c = k.mix(1, c, k.mix(1, tint, k.n('ShaderNodeCombineColor', i0=(m := k.math('MULTIPLY', d, k.math('MULTIPLY', k.math('POWER', r.outputs[0], 3), st))), i1=m, i2=m), 'MULTIPLY'), 'ADD')
    o = finish(mesh(lambda e: bmesh.ops.create_grid(e, x_segments=1, y_segments=1, size=20)), k.surf(k.n('ShaderNodeEmission', Color=c, Strength=1.0)), smooth=False); o.location.z = -60

def planet(i, kind, c, r, sun):
    k = Nodes('planet'); v = k.n('ShaderNodeVectorMath', {'operation': 'ADD'}, i0=k.coord(), i1=(i * 3.1, i * 1.7, 0)).outputs[0]; W = lambda q, s, d=12, f=.6, w=0: k.noise(q, s, d, f, w); g = [lin(x) for x in c] if kind != 'city' else None; em = None; rough = .85
    wp = k.n('ShaderNodeTexNoise', Vector=v, Scale=1.3, Detail=6); q = k.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'}, i0=wp.outputs['Color'], i1=(.5, .5, .5), i2=v).outputs[0]
    if kind == 'gas':
        z = k.n('ShaderNodeSeparateXYZ', i0=v).outputs[2]; e = k.math('ADD', z, k.math('MULTIPLY', W(k.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY'}, i0=v, i1=(1.2, 1.2, 5)).outputs[0], 1.6, 12, .62, 1.2), .30)); b = k.noise(k.n('ShaderNodeCombineXYZ', i2=e), 5, 5, .7); base = k.ramp(b, [(.3, g[0]), (.42, g[1]), (.5, g[2]), (.58, g[3]), (.7, g[0])]); h = k.math('MULTIPLY', b, .05)
    elif kind == 'ocean':
        n = W(q, 1.25, 15, .58); base = k.ramp(n, [(.40, g[0]), (.505, g[1]), (.515, g[2]), (.6, g[3]), (.7, (.75, .72, .68, 1))]); rough = k.ramp(n, [(.5, (.28,) * 3 + (1,)), (.52, (.9,) * 3 + (1,))]); h = k.math('MULTIPLY', k.math('MAXIMUM', n, .51), .5)
    elif kind == 'lava':
        e = k.n('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=q, Scale=2.6).outputs[0]; n = W(q, 3, 14, .68); x = k.math('ADD', e, k.math('MULTIPLY', k.math('SUBTRACT', n, .42), .55)); base = k.ramp(n, [(.3, g[0]), (.7, g[3])]); em = k.ramp(x, [(0, (1, .6, .16, 1)), (.012, (1, .2, .015, 1)), (.045, (.10, .006, 0, 1)), (.09, (0, 0, 0, 1))]); h = k.math('ADD', k.math('MULTIPLY', n, .3), k.math('MINIMUM', e, .2))
    elif kind == 'city':
        o = k.n('ShaderNodeTexVoronoi', {'distance': 'CHEBYCHEV'}, Vector=v, Scale=16); t = k.n('ShaderNodeSeparateColor', i0=o.outputs['Color']); o2 = k.n('ShaderNodeTexVoronoi', {'distance': 'CHEBYCHEV'}, Vector=v, Scale=5); t2 = k.n('ShaderNodeSeparateColor', i0=o2.outputs['Color']); base = k.mix(t2.outputs[1], (.05, .055, .07, 1), (.17, .18, .21, 1)); rough = .45; h = k.math('ADD', k.math('MULTIPLY', t.outputs[1], .05), k.math('MULTIPLY', t2.outputs[0], .09))
        o3 = k.n('ShaderNodeTexVoronoi', {'distance': 'CHEBYCHEV'}, Vector=v, Scale=120); t3 = k.n('ShaderNodeSeparateColor', i0=o3.outputs['Color']); lit = k.math('MULTIPLY', k.math('GREATER_THAN', t3.outputs[0], .80), k.math('LESS_THAN', o3.outputs['Distance'], .2)); lit = k.math('MULTIPLY', lit, k.math('GREATER_THAN', W(v, 1.6, 4), .49)); em = k.mix(lit, (0, 0, 0, 1), k.ramp(t3.outputs[1], [(0, '#ff8a20'), (.7, '#ffd090'), (1, '#50c0ff')]))
    else:
        n = W(q, 1.7, 15, .66); base = k.ramp(n, [(.3, g[0]), (.45, g[1]), (.55, g[2]), (.7, g[3])]); h = k.math('MULTIPLY', n, .45)
        if kind == 'ice': e = k.n('ShaderNodeTexVoronoi', {'feature': 'DISTANCE_TO_EDGE'}, Vector=q, Scale=3.2).outputs[0]; base = k.mix(k.ramp(e, [(0, (1, 1, 1, 1)), (.06, (0, 0, 0, 1))]), base, (.12, .3, .55, 1)); rough = .4
        else:
            for s, a in ((2.4, .5), (5.5, .25), (12, .1)): d = k.n('ShaderNodeTexVoronoi', {'feature': 'SMOOTH_F1'}, Vector=v, Scale=s).outputs[0]; h = k.math('ADD', h, k.math('MULTIPLY', k.ramp(d, [(0, (0, 0, 0, 1)), (.22, (.1,) * 3 + (1,)), (.3, (1, 1, 1, 1)), (.45, (.7,) * 3 + (1,))], 'EASE'), a * .28))
    bump = k.n('ShaderNodeBump', Strength=.9, Distance=.25 * r, Height=h); p = k.n('ShaderNodeBsdfPrincipled', Base_Color=base, Roughness=rough, Normal=bump); k.set(p, 'Specular IOR Level', .35)
    if em is not None: k.set(p, 'Emission Color', em); k.set(p, 'Emission Strength', 2.6 if kind == 'lava' else 3)
    o = ball((0, 0, 0), (r,) * 3, k.surf(p), (62, 12, 20 + i * 40)); objs = [o]; o.data.transform(Matrix.Identity(4))
    if kind in ('ocean',):
        k = Nodes('cloud'); v = k.coord(); w = k.n('ShaderNodeTexNoise', Vector=v, Scale=1.5, Detail=6); q = k.n('ShaderNodeVectorMath', {'operation': 'MULTIPLY_ADD'}, i0=w.outputs['Color'], i1=(1.1, 1.1, .5), i2=v).outputs[0]; n = k.noise(q, 2.1, 15, .63, .4, i); m = k.n('ShaderNodeMixShader', i0=k.ramp(n, [(.5, (0, 0, 0, 1)), (.68, (.95,) * 3 + (1,))])); k.t.links.new(k.n('ShaderNodeBsdfTransparent').outputs[0], m.inputs[1]); k.t.links.new(k.n('ShaderNodeBsdfDiffuse', Color=(.9, .92, .95, 1)).outputs[0], m.inputs[2]); objs.append(ball((0, 0, 0), (r * 1.008,) * 3, k.surf(m), (62, 12, 20)))
    if kind not in ('rock', 'city'):
        a = {'ocean': '#4aa0ff', 'gas': c[1], 'ice': '#a0d8ff', 'lava': '#ff5a18', 'eclipse': '#ffb070'}[kind]; k = Nodes('air'); L = k.n('ShaderNodeLayerWeight', Blend=.5).outputs['Facing']; d = k.n('ShaderNodeVectorMath', {'operation': 'DOT_PRODUCT'}, i0=k.coord(), i1=sun).outputs['Value']
        lit = k.math('ADD', k.math('MULTIPLY', d, 1.4), .05, True) if kind != 'eclipse' else 1.0; rim = k.ramp(L, [(.45, (0, 0, 0, 1)), (.80, (1, 1, 1, 1)), (.97, (0, 0, 0, 1))], 'EASE'); m = k.n('ShaderNodeMixShader', i0=k.math('MULTIPLY', k.math('MULTIPLY', rim, lit), .75)); k.t.links.new(k.n('ShaderNodeBsdfTransparent').outputs[0], m.inputs[1]); k.t.links.new(k.n('ShaderNodeEmission', Color=lin(a), Strength=5 if kind == 'eclipse' else 1.5).outputs[0], m.inputs[2]); objs.append(ball((0, 0, 0), (r * 1.035,) * 3, k.surf(m)))
    return objs
def rings(i, r, c):
    k = Nodes('ring'); L = k.n('ShaderNodeVectorMath', {'operation': 'LENGTH'}, i0=k.coord()).outputs['Value']; n = k.noise(k.n('ShaderNodeCombineXYZ', i0=L), 9 / r, 8, .75); lo, hi = 1.35 * r, 2.25 * r; e = k.math('MULTIPLY', k.math('MULTIPLY', k.math('SUBTRACT', L, lo), 8 / r, True), k.math('MULTIPLY', k.math('SUBTRACT', hi, L), 6 / r, True)); a = k.math('MULTIPLY', e, k.ramp(n, [(.36, (.08,) * 3 + (1,)), (.56, (.95,) * 3 + (1,))]))
    m = k.n('ShaderNodeMixShader', i0=a); k.t.links.new(k.n('ShaderNodeBsdfTransparent').outputs[0], m.inputs[1]); k.t.links.new(k.n('ShaderNodeEmission', Color=k.ramp(n, [(.35, c[2]), (.65, c[1])]), Strength=.75).outputs[0], m.inputs[2]); return place(finish(mesh(lambda b: bmesh.ops.create_circle(b, cap_ends=True, segments=128, radius=2.4 * r)), k.surf(m), smooth=False), (0, 0, 0), (68, 18, 0))
sc = setup(32 if quick else 80); sc.render.film_transparent = False; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
for i in ids:
    kind, x, y, r, ring, ast, a, b, sun, col = B[i]; clear(); sun = Vector(sun).normalized(); camera(14.4, 0); sc.camera.data.sensor_fit = 'VERTICAL'; sky(i, a, b); c = Vector(((x - 224) / 40, (288 - y) / 40, -15)); r /= 40
    w = sc.world; w.use_nodes = True; next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND').inputs[0].default_value = (.004, .005, .012, 1)
    objs = planet(i, kind, col, r, tuple(sun))
    if ring: objs.append(rings(i, r, col))
    for o in objs: o.location = c
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = 4.2; l.angle = R(.6); l.color = (1, .95, .88); o = bpy.data.objects.new('sun', l); sc.collection.objects.link(o); o.rotation_euler = sun.to_track_quat('Z', 'Y').to_euler()
    if ast:
        rn = random.Random(i); k = Nodes('ast'); v = k.coord(); n = k.noise(v, 2.4, 12, .7); m = k.surf(k.n('ShaderNodeBsdfPrincipled', Base_Color=k.ramp(n, [(.3, '#1c1714'), (.7, '#77604e')]), Roughness=.95, Normal=k.n('ShaderNodeBump', Strength=.8, Distance=.15, Height=n))); src = [rock(s + 1, m, 1, 5, .5) for s in range(4)]
        for q in range(ast): t = rn.random(); s = src[q % 4]; o = s.copy() if q >= 4 else s; q >= 4 and sc.collection.objects.link(o); px = rn.uniform(-6.2, 6.2); place(o, (px, -2.4 + px * .28 + rn.gauss(0, 1.5), rn.uniform(-12, -6)), [rn.uniform(0, 360) for _ in range(3)], .05 + .42 * rn.random() ** 4)
    shot(f'bg_{i:02d}', 336 if quick else 1008, 432 if quick else 1296)
