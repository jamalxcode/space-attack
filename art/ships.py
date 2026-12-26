"""blender -b -P art/ships.py -- <group>"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
PAL = [('#ffc21f', '#2458e8', '#5fe8ff'), ('#ff2f55', '#e8ecf5', '#3d5bff'), ('#16c96d', '#ffd21f', '#ff6a2a'), ('#a94dff', '#25d8f5', '#ff3cc4'),
       ('#ff8a0a', '#cc1228', '#ffe690'), ('#5cf04a', '#0f7a48', '#c9ffbf'), ('#ff4f8f', '#5a1cf0', '#ffc84f'), ('#74c4ff', '#3348f0', '#ffffff')]
g = sys.argv[sys.argv.index('--') + 1]; quick = 'quick' in sys.argv
sc = setup(24 if quick else 72); steel = lambda: paint('#9aa4b8', .9, .25, .2, 1, 2.2); black = lambda: paint('#14161f', .8, .35, .3, .5)

def fighter(red):
    W = paint('#c21a30' if red else '#e6ebf4', .35, .26, .8, 1, 1.9); A = paint('#f1f1f1' if red else '#e01835', .4, .25, .9, .4); B = paint('#30060d' if red else '#1f4fd8', .5, .25, .8, .6); D = black(); S = steel(); E = glowm('#ff2a4a' if red else '#36b8ff', 14)
    ball((0, .1, .1), (.34, 1.35, .3), W); cone((0, 1.38, .1), .2, .015, .75, A, (-90, 0, 0)); ball((0, .42, .3), (.17, .46, .2), glass('#ff8090' if red else '#2aa8ff', .02, .45))
    ball((0, -.55, .3), (.2, .6, .17), B)
    def side():
        plate([(.2, .55), (.55, .1), (1.5, -.75), (1.58, -1.12), (1.0, -1.0), (.3, -1.05)], .13, W, .02, .04); plate([(.62, -.05), (.86, -.27), (.86, -.98), (.62, -.98)], .05, A, .1, .015); plate([(1.05, -.5), (1.42, -.8), (1.46, -1.0), (1.05, -.93)], .05, B, .1, .015)
        cone((.42, -.72, .1), .19, .17, .95, S, (90, 0, 0), bevel=.03); cone((.42, -1.23, .1), .17, .13, .12, D, (90, 0, 0)); cone((.42, -1.28, .1), .11, .11, .07, E, (90, 0, 0)); torus((.42, -.35, .1), .185, .025, D, (90, 0, 0))
        cone((1.53, -.55, .03), .055, .045, 1.0, S, (90, 0, 0)); cone((1.53, 0, .03), .03, .03, .25, D, (90, 0, 0)); ball((1.53, -1.1, .05), (.06, .06, .06), E); box((.3, .75, .1), (.12, .3, .1), D, (0, 0, 12), .03)
        plate([(.16, -.5), (.3, -.95), (.3, -1.3), (.2, -1.25)], .05, A, .42, .015, (0, 25, 0))
    both(side)
def drone(A, B, C, f):
    ma, mb, S, D = paint(A, .5, .22, 1, .12), paint(B, .5, .22, 1, .12), steel(), black(); ey = glowm('#ffffff' if f % 2 else C, 7); w = film(C, .32, .9)
    for i, (y, r) in enumerate([(.5, .56), (.22, .66), (-.0 + .6, .5)][:0] + [(.42, .52), (.62, .5), (.84, .42), (1.05, .3), (1.22, .16)]): ball((0, y, .05), (r, .17, r * .85), [ma, mb][i % 2])
    ball((0, .05, .1), (.6, .5, .5), mb); cone((0, 1.42, .05), .09, .0, .36, S, (-90, 0, 0)); torus((0, .28, .06), .52, .045, S, (90, 0, 0), (1, .85, 1)); ball((0, -.55, .12), (.45, .4, .4), ma); box((0, .02, .58), (.34, .5, .1), D, bevel=.04); ball((0, .02, .63), (.09, .16, .06), glowm(C, 6))
    def side():
        ball((.27, -.74, .28), (.2, .24, .2), ey); torus((.27, -.74, .26), .21, .035, D, (25, 15, 0)); tube([(.12, -.85, .35), (.3, -1.2, .6), (.52, -1.38, .5)], .035, .02, S); ball((.52, -1.38, .5), (.06, .06, .06), ey)
        tube([(.15, -.9, .05), (.22, -1.1, 0), (.08, -1.2, 0)], .05, .02, D)
        for k, yy in enumerate((-.1, .25)): tube([(.45, yy, -.1), (.85, yy - .1 + k * .2, -.05), (.95, yy - .3 + k * .65, -.35)], .05, .025, D)
    both(side); a = [22, 4, -18, 4][f]
    def wing():
        for pts, ang in [([(0, .05), (.5, -.42), (1.25, -.48), (1.5, -.2), (1.2, .12), (.4, .2)], 4), ([(0, 0), (.6, -.02), (1.15, .22), (1.1, .55), (.7, .58), (.2, .25)], -4)]: place(plate(pts, .025, w, 0, .008), (.36, -.02, .48), (0, -a * (1 if ang > 0 else -.7), ang))
        ball((.4, 0, .45), (.12, .2, .1), S)
    both(wing)
def moth(A, B, C, f):
    ma, mb, mc, S, D = paint(A, .55, .22, 1, .3), paint(B, .55, .25, 1, .3), paint(C, .4, .2, 1, .4), steel(), black(); gl = glowm(C, 7)
    ball((0, .3, .15), (.3, .85, .3), mc); ball((0, -.35, .2), (.36, .45, .36), ma); ball((0, -.82, .15), (.27, .26, .24), mb); box((0, .1, .45), (.16, .7, .1), D, bevel=.04)
    for i in range(3): ball((0, .3 + i * .27, .46 - i * .05), (.065, .07, .04), gl)
    a = [16, 2, -14, 2][f]
    def side():
        ball((.14, -.98, .24), (.1, .1, .1), glowm('#ffffff', 6)); tube([(.08, -1, .25), (.2, -1.3, .4), (.42, -1.45, .4)], .035, .015, S); cone((.2, 1.1, .1), .1, .13, .25, D, (100, 0, 0)); cone((.2, 1.24, .1), .09, .09, .04, gl, (100, 0, 0))
    both(side)
    def wing():
        o = [plate([(.0, -.35), (.55, -.78), (1.25, -1.05), (1.4, -.7), (1.2, -.1), (.6, .15), (0, .12)], .1, ma, .02, .035), plate([(.05, .14), (.6, .22), (1.15, .5), (1.2, .95), (.85, 1.15), (.3, .7)], .08, ma, -.05, .03), plate([(.45, -.55), (1.1, -.84), (1.18, -.6), (1.0, -.22), (.5, -.05)], .05, mb, .08, .015), plate([(.45, .36), (.95, .58), (.98, .85), (.6, .72)], .05, mb, .02, .015), ball((.9, -.5, .12), (.13, .13, .05), gl), ball((.76, .6, .06), (.09, .09, .04), gl), tube([(0, -.15, .08), (.5, -.35, .12), (1.3, -.92, .09)], .045, .02, S), tube([(1.3, -.98, 0), (1.42, -1.2, 0), (1.32, -1.38, 0)], .05, .01, S)]
        e = group(o); e.location = (.22, 0, .12); e.rotation_euler = (0, R(-a), 0)
    both(wing)
    for o in [o for o in bpy.data.objects if o.type == 'EMPTY']: pass
def warden(A, B, C, f):
    ma, mb, mc, S, D = paint(A, .6, .22, 1, .3), paint(B, .5, .2, 1, .3), paint(C, .5, .25, 1, .6), steel(), black(); gl = glowm(C, 7); ey = glowm('#fff2c0', 9)
    ball((0, .0, .1), (.78, .95, .42), mb); ball((0, .2, .38), (.44, .5, .3), glass(B, .02, .5)); ball((0, .2, .42), (.17, .2, .14), gl); torus((0, .2, .36), .5, .06, S, (0, 0, 0), (1, 1.12, 1)); torus((0, 0, .08), .83, .07, ma, (0, 0, 0), (1, 1.2, 1)); cone((0, -.92, .12), .2, .28, .22, D, (75, 0, 0)); cone((0, -1.0, .1), .15, .2, .1, gl, (75, 0, 0))
    j = [0, 5, 10, 5][f]
    def side():
        ball((.36, -.52, .42), (.15, .19, .13), D); ball((.36, -.57, .47), (.1, .13, .09), ey)
        plate([(.55, .75), (1.0, .55), (1.2, .1), (1.12, -.25), (.75, -.1), (.6, .3)], .2, ma, .18, .06, (0, 12, 0)); ball((.98, .15, .32), (.09, .16, .06), gl)
        o = [tube([(.7, -.35, .1), (1.3, -.55, .15), (1.42, -1.05, .1), (1.02, -1.5, .05)], .17, .02, ma), tube([(.72, .5, .05), (1.35, .75, .1), (1.45, 1.2, .1), (1.15, 1.55, .1)], .13, .02, S)]; o[0].rotation_euler = (0, 0, R(-j)); o[1].rotation_euler = (0, 0, R(j * .6))
        for k in range(3): cone((.3 + k * .2, .95 - k * .1, .1), .09, .07, .3, D, (95, 0, -14 * k)); cone((.3 + k * .24, 1.1 - k * .1, .1), .06, .06, .06, gl, (95, 0, -14 * k))
    both(side)
def mini(A, B, C, f):
    ma, mb, S = paint(A, .5, .22, 1, .5), paint(B, .5, .22, 1, .5), steel(); ball((0, 0, .1), (.32, .5, .28), ma); ball((0, -.3, .26), (.16, .2, .14), glowm(C, 9)); torus((0, .1, .1), .3, .05, mb, (90, 0, 0), (1, .9, 1)); a = [14, -12][f]
    both(lambda: (plate([(.2, -.1), (.55, -.4), (.8, -.6), (.75, -.1), (.55, .35), (.2, .3)], .07, mb, .08, .02, (0, -a, 0)), tube([(.12, .4, .1), (.22, .65, .1), (.12, .8, .1)], .06, .01, S)))
def ufo(f):
    G, S, D = paint('#ffb414', .95, .16, 1, 1, 1.4, .3), steel(), black(); ball((0, 0, 0), (1.75, 1.75, .3), G); ball((0, 0, .15), (1.15, 1.15, .32), S); torus((0, 0, .02), 1.62, .08, D); ball((0, 0, .4), (.68, .68, .6), glass('#a8f4ff', .01, .85)); ball((0, 0, .5), (.24, .24, .34), paint('#4cd964', .1, .3, 1, 0)); torus((0, 0, .38), .72, .06, G)
    for i in range(12): a = (i + f / 3) / 12 * math.tau; ball((math.cos(a) * 1.4, math.sin(a) * 1.4, .19), (.11, .11, .07), glowm(['#ff3bc0', '#fff0a0', '#36e0ff'][i % 3], 9))
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.parent is None: o.location.z -= .1
def mother(A, B, C, rage):
    ma, mb, S, D = paint(A, .6, .25, .8, 1, .9), paint(B, .6, .28, .8, 1, .7), paint('#8c96aa', .9, .3, .2, 1, 1.4), black(); gl = glowm('#ff3020' if rage else C, 8); en = glowm('#ff9a30', 12); rn = random.Random(5)
    plate([(0, 3.4), (1.6, 3.0), (3.2, 1.6), (5.2, 1.2), (6.9, 2.9), (7.6, 2.4), (7.3, .3), (6.4, -1.5), (4.6, -2.3), (2.6, -2.5), (1.6, -3.9), (0, -4.2), (-1.6, -3.9), (-2.6, -2.5), (-4.6, -2.3), (-6.4, -1.5), (-7.3, .3), (-7.6, 2.4), (-6.9, 2.9), (-5.2, 1.2), (-3.2, 1.6), (-1.6, 3.0)], .9, mb, 0, .2)
    ball((0, .5, .5), (3.3, 2.7, 1.2), ma); torus((0, .5, .55), 3.0, .16, S, sc=(1, .82, 1)); torus((0, .3, 1.35), 1.55, .22, D); ball((0, .3, 1.0), (1.45, 1.45, 1.1), paint('#e9edf5', .1, .12, 1, 0, 1, .1)); ball((0, .1, 1.75), (.82, .82, .42), gl); ball((0, .02, 2.05), (.4, .42, .2), D); ball((0, .3, 1.15), (1.5, 1.5, 1.12), glass('#ffffff', .01, 1))
    for i in range(24): a = i / 24 * math.tau; ball((math.cos(a) * 2.75, .5 + math.sin(a) * 2.25, 1.0), (.09, .09, .07), gl)
    def side():
        plate([(3.2, 1.3), (5.2, .95), (6.8, 2.3), (6.9, .3), (6.1, -1.2), (4.4, -1.9), (3.0, -1.6)], .4, ma, .55, .12)
        plate([(3.8, .5), (5.6, .3), (5.9, -.8), (4.3, -1.4), (3.7, -.9)], .3, S, .85, .08)
        for k in range(26): w, h = rn.uniform(.12, .5), rn.uniform(.1, .4); box((rn.uniform(3.7, 5.8), rn.uniform(-1.2, .3), 1.02), (w, h, rn.uniform(.1, .35)), [S, D, mb][k % 3], bevel=.02)
        for k in range(9): ball((3.4 + k * .4, 1.0 - .02 * k * k, .82), (.07, .07, .05), gl)
        cone((4.85, -2.2, .3), .5, .42, 1.3, S, (90, 0, 0), bevel=.06); cone((4.85, -2.95, .3), .32, .32, .3, D, (90, 0, 0)); ball((4.85, -3.05, .3), (.25, .12, .25), gl); torus((4.85, -1.9, .3), .5, .07, D, (90, 0, 0))
        for k in range(2): cone((2.3 + k * .0 + k * 4.4, 2.3 + k * .9 - k * .3, 0), .34, .42, .7, D, (95, 0, 0)); ball((2.3 + k * 4.4, 2.62 + k * .6, 0), (.3, .12, .3), en)
        tube([(1.2, -3.2, .3), (1.7, -4.0, .5), (1.2, -4.7, .4)], .22, .04, S)
        for k in range(14): box((rn.uniform(.3, 1.5), rn.uniform(-3.7, -2.4), .55), (rn.uniform(.1, .4), rn.uniform(.1, .4), rn.uniform(.1, .3)), [S, D, ma][k % 3], bevel=.02)
    both(side)
def serp(kind):
    A = paint('#1fae66', .6, .2, 1, .6, 1.3); B = paint('#0c5a3a', .7, .25, 1, 1, 1.3); S, D = steel(), black(); Y = glowm('#ffd21f', 9)
    if kind == 'head':
        ball((0, .1, .2), (2.0, 2.2, 1.1), A); torus((0, .3, .4), 1.75, .16, S); plate([(-1.2, -1.1), (1.2, -1.1), (.8, -2.6), (0, -2.9), (-.8, -2.6)], .7, B, .2, .2); box((0, .7, 1.2), (.5, 1.9, .3), D, bevel=.1)
        for k in range(4): ball((0, 1.3 - k * .4, 1.37), (.13, .12, .08), Y)
        def side():
            ball((.95, -.95, .95), (.52, .62, .42), D); ball((.97, -1.08, 1.1), (.36, .44, .32), glowm('#ff1c30', 10)); tube([(.9, -2.2, .1), (1.3, -3.0, .1), (.7, -3.5, 0)], .2, .02, S); tube([(1.3, .8, .6), (2.3, 1.4, .9), (2.6, 2.6, .8)], .3, .02, S); plate([(1.5, 1.2), (2.5, .5), (2.6, -.5), (1.8, -.8)], .3, B, .5, .1, (0, 15, 0))
        both(side)
    else:
        ball((0, 0, 0), (1.35, 1.35, 1.0), A if kind == 'segA' else B); torus((0, 0, .3), 1.3, .13, S); torus((0, 0, .85), .55, .12, D); ball((0, 0, .8), (.45, .45, .35), Y)
        for i in range(8): a = i / 8 * math.tau; cone((math.cos(a) * 1.45, math.sin(a) * 1.45, .1), .2, .01, .5, S, (0, 90, math.degrees(a))); ball((math.cos(a + .39) * .98, math.sin(a + .39) * .98, .7), (.09, .09, .07), Y)
def corepart(k):
    S, D = steel(), black()
    if k == 'turret':
        P = paint('#7a35d8', .6, .2, 1, 1, 1.6); ball((0, 0, 0), (1.25, 1.25, .8), P); torus((0, 0, .3), 1.2, .14, S); torus((0, 0, .7), .62, .13, D); ball((0, 0, .7), (.5, .5, .4), glowm('#ff3cc4', 10))
        for i in range(6): a = i / 6 * math.tau; box((math.cos(a) * 1.3, math.sin(a) * 1.3, .1), (.5, .34, .4), D, (0, 0, math.degrees(a)), .06)
    elif k.startswith('ring'):
        i = int(k[-1]); r = [4.5, 3.4, 2.3][i]; M = [paint('#aab3c6', .95, .22, .3, 1, .9), paint('#c0862a', .95, .2, .5, 1, 1), paint('#59627a', .95, .22, .3, 1, 1.2)][i]
        for q in range(4):
            torus((0, 0, 0), r, .36, M, (0, 0, q * 90), (1, 1, .7), .19)
            for t in (.03, .095, .16): a = (q / 4 + t) * math.tau; box((math.cos(a) * r, math.sin(a) * r, .28), (.5, .3, .2), D, (0, 0, math.degrees(a)), .05); ball((math.cos(a) * r, math.sin(a) * r, .4), (.12, .12, .08), glowm('#ffffff', 5))
    else:
        c = ['#36c8ff', '#ffa020', '#ff2038'][int(k[-1]) - 1]; n = Nodes('plasma'); v = n.coord(); x = n.noise(v, 1.5, 8, .65, 1.2); h = lin(c)
        col = n.ramp(x, [(.32, tuple(q * .15 for q in h[:3]) + (1,)), (.5, h), (.68, (1, 1, .95, 1))]); ball((0, 0, 0), (1.55, 1.55, 1.5), n.surf(n.n('ShaderNodeEmission', Color=col, Strength=1.1))); ball((0, 0, 0), (1.72, 1.72, 1.7), glass('#ffffff', .0, 1))
        for i in range(3): torus((0, 0, .2), 1.75, .1, S, (60, 0, i * 60))
def turn(e, y=0, x=0, z=0): e.rotation_euler = (R(x), R(y), R(z))
def go(name, fn, args, size, px, py=None, tilt=22, rot=None):
    clear(); studio(); camera(size, tilt); e = built(fn, *args)
    if rot: turn(e, *rot)
    shot(name, px, py)
al = {'drone': drone, 'moth': moth, 'warden': warden}; pals = range(8); fr = range(4)
if quick: pals, fr = [0], [0]
if g in al:
    for p in pals:
        for f in fr: go(f'{g}_{p}_{f}', al[g], (*PAL[p], f), 3.6, 144)
if g == 'misc':
    for i, a in enumerate([0] if quick else [-34, -17, 0, 17, 34]): go(f'ship_0_{i}', fighter, (False,), 3.8, 176, tilt=14, rot=(a,))
    go('captive_0_0', fighter, (True,), 3.8, 176, tilt=14)
    for p in pals:
        for f in range(1 if quick else 2): go(f'mini_{p}_{f}', mini, (*PAL[p], f), 2, 80)
    for f in range(1 if quick else 3): go(f'ufo_0_{f}', ufo, (f,), 4.2, 160, tilt=48)
if g == 'boss':
    for p in ([3] if quick else [3, 4, 5, 6]):
        for r in ([0] if quick else [0, 1]): go(f'mother_{p}_{r}', mother, (*PAL[p], r), 17, 576, 384, 28)
    for k in ['head', 'segA', 'segB']: go(f'serp{k}_0_0', serp, (k,), 7.6 if k == 'head' else 4, 256 if k == 'head' else 128)
    for k in ['turret', 'ring0', 'ring1', 'ring2', 'orb1', 'orb2', 'orb3']: go(f'core{k}_0_0', corepart, (k,), 4 if k in ('turret', 'orb1', 'orb2', 'orb3') else 10.4, 128 if k == 'turret' else 160 if 'orb' in k else 352, tilt=8)
