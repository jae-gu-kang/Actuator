"""수직이착륙 무인기 모델. 단위 m, +X 기수, +Y 좌측, 윙스팬 5.0 m, 원점 = 스키드 바닥 중앙.
Blender -b -P uav.py -- <출력폴더> [preview]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; PREVIEW = 'preview' in args
reset()
P = dict(streak=.10, mottle=.05)
paint('body', (.185, .195, .205), .42, **P)
paint('wing', (.225, .235, .245), .42, **P)
paint('seam', (.04, .042, .045), .7)
paint('carbon', (.030, .032, .035), .38)
paint('black', (.014, .015, .017), .45)
paint('silver', (.42, .43, .44), .3)
paint('yellow', (.62, .36, .03), .5)
paint('gimbal', (.07, .074, .08), .4)
plain('gimbalp', (.07, .074, .08), .4); plain('blackp', (.014, .015, .017), .45)
plain('lens', (.01, .014, .03), .04, 0.)
plain('prop', (.02, .021, .023), .35)
plain('propy', (.70, .40, .03), .45)
plain('blur', (.05, .055, .06), .5, alpha=.16)
plain('navG', (.02, 1., .25), .3, emit=6); plain('navR', (1., .04, .03), .3, emit=6)
Z0 = 1.02            # 날개 높이
# ── 동체 ──
def ell(x, w, hu, hd, zc, n=32, p=2.25):
    S = []
    for i in range(n):
        a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a)
        S.append((x, w * math.copysign(abs(c) ** (2 / p), c), zc + (hu if s > 0 else hd) * math.copysign(abs(s) ** (2 / p), s)))
    return S
prof = [(1.205, .004, .004, .004, .735), (1.19, .05, .045, .045, .737), (1.14, .105, .088, .09, .745), (1.04, .155, .132, .13, .757), (.88, .20, .172, .165, .775), (.66, .232, .205, .19, .79), (.40, .248, .225, .20, .80),
        (.10, .25, .225, .20, .805), (-.25, .24, .215, .19, .815), (-.55, .21, .195, .165, .83), (-.82, .165, .16, .13, .85), (-1.0, .125, .125, .10, .865), (-1.06, .105, .105, .085, .87)]
loft([ell(*q) for q in prof], 'body', smooth=60)
loft([ell(-1.055, .085, .085, .07, .87), ell(-1.10, .075, .075, .062, .87)], 'black', smooth=60)
for x, k in ((.52, 1.003), (-.42, 1.003)):            # 점검창 이음선
    q = min(prof, key=lambda q: abs(q[0] - x)); f = lambda x: [prof[i][j] + (prof[i + 1][j] - prof[i][j]) * (x - prof[i][0]) / (prof[i + 1][0] - prof[i][0]) for i in range(len(prof) - 1) if prof[i][0] >= x >= prof[i + 1][0] for j in range(1, 5)][:4]
    a = f(x); s = lambda xx: ell(xx, a[0] * k, a[1] * k, a[2] * k, a[3]); loft([s(x + .003), s(x - .003)], 'seam', smooth=60, caps=False)
# ── 날개: 두께 12 % 에어포일 ──
def foil(chord, n=14, t=.125, camber=.025):
    y = lambda u: 5 * t * (.2969 * math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4)
    c = lambda u: camber * 4 * u * (1 - u)
    us = [(1 - math.cos(math.pi * i / n)) / 2 for i in range(n + 1)]
    return [(-u * chord, c(u) + y(u)) for u in reversed(us)] + [(-u * chord, c(u) - y(u)) for u in us[1:-1]]
def wsec(y, xle, ch, z, tw=0): return [(xle + a, y, z + b * ch) for a, b in foil(ch)]
XLE = .30
WY = [(-2.50, XLE - .165, .24, Z0 + .055), (-2.44, XLE - .13, .315, Z0 + .052), (-2.3, XLE - .105, .355, Z0 + .046), (-.95, XLE - .01, .49, Z0 + .008), (-.30, XLE, .52, Z0), (.30, XLE, .52, Z0), (.95, XLE - .01, .49, Z0 + .008), (2.3, XLE - .105, .355, Z0 + .046), (2.44, XLE - .13, .315, Z0 + .052), (2.50, XLE - .165, .24, Z0 + .055)]
loft([wsec(*w) for w in WY], 'wing', smooth=35)
def wat(y):
    for a, b in zip(WY, WY[1:]):
        if a[0] <= y <= b[0]: t = (y - a[0]) / (b[0] - a[0]); return [y] + [a[i] + (b[i] - a[i]) * t for i in (1, 2, 3)]
def surf(y, u, up=True):
    _, xle, ch, z = wat(y); t, cam = .125, .025
    yy = 5 * t * (.2969 * math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4); c = cam * 4 * u * (1 - u)
    return Vector((xle - u * ch, y, z + (c + (yy if up else -yy)) * ch))
for y in (-.30, .30, -.98, .98):                       # 날개 이음선
    S = []
    for yy in (y - .003, y + .003):
        w = wat(yy); S.append([(p[0], p[1], p[2] + math.copysign(.0012, p[2] - w[3] - .01)) for p in wsec(*w)])
    loft(S, 'seam', caps=False, smooth=40)
for s in (1, -1):                                      # 에일러론 틈
    ys = [s * (1.15 + i * .1) for i in range(11)]
    for up in (True, False):
        V = []; 
        for y in ys:
            for u in (.735, .748): p = surf(y, u, up); V.append(p + Vector((0, 0, .0015 if up else -.0015)))
        mesh(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(10)], 'seam')
    for y in (1.15, 2.15):
        V = [surf(s * yy, u) + Vector((0, 0, .0015)) for u in (.74, .85, .97) for yy in (y - .004, y + .004)]; mesh(V, [(0, 1, 3, 2), (2, 3, 5, 4)], 'seam')
    box(surf(s * 1.65, .74, False) + Vector((0, 0, -.012)), (.10, .02, .025), 'black', bevel=.004)
# 동체-날개 연결 받침, 앞쪽 안테나
loft([ell(.34, .10, .03, .1, .985, 20), ell(.18, .19, .03, .14, .985, 20), ell(-.12, .19, .03, .14, .985, 20), ell(-.36, .06, .02, .1, .985, 20)], 'body', smooth=60)
tube((.34, 0, 1.0), (.34, 0, 1.075), .022, 'silver'); revolve((.34, 0, 1.075), [(.03, 0), (.034, .02), (.02, .045), (0, .05)], 'black', n=16)
revolve((-.02, 0, 1.075), [(.075, 0), (.075, .012), (.05, .024), (0, .028)], 'black', n=20)
box((-.47, 0, 1.035), (.16, .13, .045), 'yellow', bevel=.012)
# ── 붐 · 모터 ──
BY = .92; BZ = Z0 - .045
HUBS = []
for s in (1, -1):
    y = s * BY
    path([(1.02, y, BZ - .07), (.75, y, BZ - .045), (.45, y, BZ - .012), (.2, y, BZ), (-.8, y, BZ + .005), (-1.72, y, BZ + .01)], .034, 'body', n=16)
    loft([ell(q, .045 * r, .05 * r, .05 * r, BZ - .0, 16) for q, r in ((.36, .85), (.28, 1.2), (-.22, 1.2), (-.34, .85))], 'body', smooth=60) if False else None
    for x in (.2, -.12): box((x, y, BZ + .012), (.09, .10, .09), 'carbon', bevel=.012)
    for x, zb, big in ((1.04, BZ - .135, 1), (-.86, BZ + .02, 0)):
        if big: revolve((x, y, zb), [(0, -.01), (.045, 0), (.064, .03), (.066, .10), (.058, .125)], 'body', n=24); z = zb + .125
        else: box((x, y, zb + .01), (.15, .09, .05), 'body', bevel=.014); z = zb + .03
        revolve((x, y, z), [(.052, 0), (.052, .05)], 'black', n=24)
        revolve((x, y, z + .05), [(.058, 0), (.062, .008), (.062, .075), (.056, .088), (.03, .09)], 'silver', n=24)
        for k in range(14): a = 2 * math.pi * k / 14; tube((x + .0615 * math.cos(a), y + .0615 * math.sin(a), z + .066), (x + .0615 * math.cos(a), y + .0615 * math.sin(a), z + .112), .0045, 'black', n=5)
        revolve((x, y, z + .138), [(.036, 0), (.036, .03)], 'black', n=20)
        HUBS.append((x, y, z + .168))
# ── 뒤집힌 U 꼬리날개 ──
TX = -1.72
def tsec(p, tang, ch, le):
    n = Vector((0, -tang[1], tang[0])).normalized(); S = []
    for a, b in foil(ch, 10, .11, 0): S.append(Vector((le + a, p[0], p[1])) + n * b * ch)
    return S
tp = [(-.92, BZ - .03), (-1.045, BZ + .245), (-.46, BZ + .865), (.46, BZ + .865), (1.045, BZ + .245), (.92, BZ - .03)]
le = [TX + .17, TX + .13, TX - .06, TX - .06, TX + .13, TX + .17]; chs = [.33, .325, .29, .29, .325, .33]
S = []
for i, p in enumerate(tp):
    a = Vector(tp[max(0, i - 1)]); b = Vector(tp[min(5, i + 1)]); d1 = (Vector(p) - a); d2 = (b - Vector(p))
    d = (d1.normalized() if d1.length else Vector((0, 0))) + (d2.normalized() if d2.length else Vector((0, 0))); d.normalize()
    k = 1 if i in (0, 5) else 1 / max(.5, d.dot((d1 if d1.length else d2).normalized())); sec = tsec(p, d, chs[i], le[i])
    c = Vector((0, p[0], p[1])); S.append([Vector((q.x, p[0] + (q.y - p[0]) * k, p[1] + (q.z - p[1]) * k)) for q in sec])
loft(S, 'wing', smooth=22)
for s in (1, -1): loft([ell(q, .05 * r, .055 * r, .055 * r, BZ + .008, 18) for q, r in ((TX + .26, .75), (TX + .18, 1.0), (TX - .12, 1.0), (TX - .22, .5))], 'body', smooth=60).location.y = s * BY
for u0, u1 in ((-.40, .40),):                           # 승강타 틈
    z = BZ + .865 + .0125; mesh([(TX - .27, u0, z - .003), (TX - .278, u0, z - .003), (TX - .278, u1, z - .003), (TX - .27, u1, z - .003)], [(0, 1, 2, 3)], 'seam')
# ── 스키드 ──
for s in (1, -1):
    for x in (.36, -.20): path([(x, s * .13, .665), (x + .01, s * .20, .60), (x + .015, s * .275, .47), (x + .01, s * .325, .30), (x, s * .35, .12), (x, s * .355, .03)], .020, 'carbon', n=12)
    path([(.66, s * .355, .055), (.60, s * .355, .024), (.5, s * .355, .018), (-.36, s * .355, .018), (-.42, s * .355, .022)], .018, 'carbon', n=12)
# ── EO/IR 짐벌 (지름 22 cm) ──
GX, GZ = .90, .505
revolve((GX, 0, .60), [(.095, .06), (.095, 0), (.088, -.02)], 'gimbal', n=30)
BALL = [revolve((GX, 0, GZ), [(0, -.11)] + [(.11 * math.cos(a), .11 * math.sin(a)) for a in [math.radians(d) for d in range(-80, 61, 10)]] + [(.05, .1)], 'gimbalp', n=36, smooth=50, bake=False)]
look = Vector((1, 0, 0)).normalized(); side = Vector((0, 1, 0)); up = look.cross(side)
for u, v, r in ((-.036, -.030, .034), (.040, -.026, .030), (.0, .040, .024), (-.045, .034, .012)):
    c = Vector((GX, 0, GZ)) + side * u + up * -v
    d = math.sqrt(max(0, .11 ** 2 - u * u - v * v)); p = c + look * (d - .012)
    BALL += [tube(p, p + look * .018, r * 1.2, 'blackp', n=22, bake=False), tube(p + look * .018, p + look * .0195, r, 'lens', n=22, bake=False)]
tube((1.12, .06, .70), (1.17, .06, .70), .008, 'silver'); 
# ── 항법등 ──
for s, m in ((-1, 'navG'), (1, 'navR')): loft([[(XLE - .16, s * 2.487, Z0 + .075), (XLE - .25, s * 2.487, Z0 + .08), (XLE - .25, s * 2.487, Z0 + .05), (XLE - .16, s * 2.487, Z0 + .05)], [(XLE - .18, s * 2.515, Z0 + .070), (XLE - .24, s * 2.515, Z0 + .072), (XLE - .24, s * 2.515, Z0 + .055), (XLE - .18, s * 2.515, Z0 + .055)]], m, bake=False, bevel=.006)

# ── 프로펠러: 허브를 원점으로 하는 별도 물체 ──
def blade(R, mat, tip=None, axis='z', ccw=1):
    obs = []
    for sgn in (1, -1):
        S = []; n = 14
        for i in range(n + 1):
            u = i / n; r = R * (.05 + .95 * u); ch = R * (.075 + .13 * math.sin(math.pi * min(1, u * 1.15 + .08)) ** .8) * (1 if u < .93 else .72); pit = math.radians(26 - 17 * u) * ccw
            S.append([(r * sgn, sgn * (q[0] + ch * .4) * math.cos(pit) - 0, q[1] * ch * .9 + (q[0] + ch * .4) * math.sin(pit)) for q in foil(ch, 6, .10, .04)])
        obs.append(loft(S, mat, smooth=50, bake=False))
        if tip: obs.append(loft([[(p[0], p[1], p[2] + (.0012 if j < 6 else -.0012)) for j, p in enumerate(s)] for s in S[-3:]], tip, smooth=50, bake=False))
    obs.append(revolve((0, 0, -.014), [(.03, 0), (.04, .004), (.04, .028), (.036, .04), (.022, .055), (0, .061)], 'prop', n=20, bake=False))
    return obs
props = []
for i, h in enumerate(HUBS):
    o = join(blade(.42, 'prop', ccw=1 if i in (0, 3) else -1), f'Prop{i}'); o.location = h; props.append(o)
o = join(blade(.40, 'prop', 'propy'), 'PropPush')
o.data.transform(Matrix.Rotation(math.radians(-90), 4, 'Y')); o.location = (-1.135, 0, .87); props.append(o)

setup_cycles()
def grab(ms, name): return join([o for o in bpy.data.objects if o.type == 'MESH' and o not in props and o.data.materials and o.data.materials[0] in [MATS[m] for m in ms]], name)
gim = join(BALL, 'Gimbal'); gim.data.transform(Matrix.Translation((-GX, 0, -GZ))); gim.location = (GX, 0, GZ); props.append(gim)
nav = grab(['navG', 'navR'], 'Nav')
bpy.context.view_layer.update()
uav = join(PARTS, 'Uav'); bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
d = uav.dimensions; print('기체 크기', tuple(round(v, 3) for v in d), '면 수', len(uav.data.polygons))
print('HUBS', HUBS, 'GIMBAL', (GX, 0, GZ))
if PREVIEW:
    me = bpy.data.meshes.new('fl'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); fl = bpy.data.objects.new('fl', me); bpy.context.scene.collection.objects.link(fl)
    plain('fl', (.14, .15, .16), .8); me.materials.append(MATS['fl'])
    for i, (c, t_, l) in enumerate((((5.2, -4.6, 2.9), (0, 0, .8), 42), ((-5.5, 3.6, 2.6), (-.2, 0, .9), 42), ((2.9, -1.3, .75), (.6, 0, .72), 50), ((0, -.01, 9), (0, 0, .8), 42))): preview(f'{OUT}/uav_{i}.png', c, t_, l)
else:
    im = bake(uav, 2048, OUT, ao_dist=.5, ao_size=1024, margin=.002); baked_material(uav, im, .42)
    bpy.ops.object.select_all(action='SELECT'); export(f'{OUT}/uav.glb', 88)
