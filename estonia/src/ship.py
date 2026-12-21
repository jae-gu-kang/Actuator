"""HDC-2000 참고 이미지를 보고 만든 함정 모델. 단위 m, +X 함수, +Y 좌현, 수선 z=0.
Blender -b -P ship.py -- <출력폴더> <갑판텍스처.png> [preview]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
args = sys.argv[sys.argv.index('--') + 1:]; OUT, DECK = args[:2]; PREVIEW = 'preview' in args
reset()
paint('hull', (.150, .165, .178), .55, panel=.16, streak=.13, pitch=(3.2, 3.2, 2.1))
paint('sup', (.285, .305, .320), .55, panel=.15, streak=.08)
paint('lite', (.335, .355, .368), .5, streak=.05)
paint('deck', (.085, .092, .098), .85, mottle=.16)
paint('red', (.115, .028, .022), .7, streak=.3)
paint('boot', (.018, .019, .021), .6)
paint('dark', (.020, .022, .025), .7)
paint('steel', (.17, .18, .185), .45, metal=0)
paint('dome', (.60, .62, .62), .42, mottle=.03)
paint('rubber', (.05, .053, .057), .8)
paint('orange', (.55, .12, .02), .6)
paint('brass', (.30, .20, .07), .5)
plain('glass', (.012, .018, .024), .06, 0.)
plain('lamp', (1., .74, .38), .4, emit=5)
plain('rail', (.42, .44, .45), .5)
plain('net', (.30, .32, .33), .7, alpha=.30)

L0, LOA = -47.5, 95.
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(min(1, max(0, (x - a) / (b - a))))
T = lambda x: min(1, max(0, (x - L0) / LOA))
def fk(t): return (.945 + .055 * sm(0, .3, t)) if t < .52 else max(0, 1 - ((t - .52) / .48) ** 2.35)
def fw(t): return (.93 + .07 * sm(0, .35, t)) if t < .45 else max(0, 1 - ((t - .45) / .55) ** 1.75)
KB = 6.65
K = lambda x: KB * fk(T(x))
def ZK(x): return 4.2 if x < -25 else 4.2 + .75 * sm(-25, 27, x) + 1.45 * max(0, (x - 24) / 23.5) ** 1.3
SL = .20
W = lambda x, z: K(x) - max(0, z - ZK(x)) * SL

# ── 선체 ─────────────────────────────────────────
NS = 72
def stem(z): return 47.5 - (6.4 - z) * .92 if z > 0 else 41.6 + z * .55
def stern(z): return -47.5 + max(0, 4.2 - z) * .22
def level(kind, t):
    if kind == 'k':
        x = L0 + LOA * t; return (x, K(x), ZK(x))
    z = {'keel': -3.6 + 2.9 * (1 - sm(0, .32, t)), 'bilge': -2.5 + 2.3 * (1 - sm(0, .3, t)), 'boot0': .02, 'wl': .55, 'mid': 2.4}[kind]
    if kind == 'mid': z = .55 + (ZK(L0 + LOA * t) - .55) * .5
    x = stern(z) + (stem(z) - stern(z)) * t
    b = {'keel': .35, 'bilge': 4.6, 'boot0': 5.95, 'wl': 6.08}.get(kind)
    if kind == 'mid': y = (6.08 * fw(t) + KB * fk(t)) / 2 * (1 - .05 * math.sin(math.pi * t))
    else: y = b * fw(t) * (1 if kind != 'bilge' else (1 - .5 * t))
    return (x, y, z)
ts = [1 - (1 - i / NS) ** 1.25 for i in range(NS + 1)]
def strake(a, b, mat):
    for s in (1, -1):
        V = []; F = []
        for t in ts:
            for k in (a, b): x, y, z = level(k, t); V.append((x, s * y, z))
        for i in range(NS): F.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) if s > 0 else (2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
        me = mesh(V, F, mat, name=f'hull_{a}{s}', smooth=40)
        # 열린 면이라 법선을 바깥으로 직접 맞춘다
        bm = bmesh.new(); bm.from_mesh(me.data)
        for f in bm.faces:
            if f.normal.y * s < 0 and abs(f.normal.y) > 1e-3 or (abs(f.normal.y) <= 1e-3 and f.normal.z > 0): f.normal_flip()
        bm.to_mesh(me.data); bm.free()
for a, b, m in (('keel', 'bilge', 'red'), ('bilge', 'boot0', 'red'), ('boot0', 'wl', 'boot'), ('wl', 'mid', 'hull'), ('mid', 'k', 'hull')): strake(a, b, m)
tr = [level(k, 0) for k in ('keel', 'bilge', 'boot0', 'wl', 'mid', 'k')]
mesh([(x, y, z) for x, y, z in tr] + [(x, -y, z) for x, y, z in tr], [(i, i + 1, i + 7, i + 6) for i in range(5)], 'hull', bevel=0)
bo = [level('keel', t) for t in ts]
mesh([(x, y, z) for x, y, z in bo] + [(x, -y, z) for x, y, z in bo], [(i, i + 1, i + 2 + NS, i + 1 + NS) for i in range(NS)], 'red')

# ── 현측과 이어지는 상부 구조 ──────────────────────
def flush(x0b, x0t, x1b, x1t, z0, z1, mat='sup', top='deck', seg=2., hw=None):
    n = max(1, int((x1b - x0b) / seg)); S = []
    for i in range(n + 1):
        t = i / n; xb = x0b + (x1b - x0b) * t; xt = x0t + (x1t - x0t) * t
        zb = ZK(xb) if z0 is None else z0
        yb, yt = W(xb, zb), W(xt, z1)
        S.append([(xb, -yb, zb), (xb, yb, zb), (xt, yt, z1), (xt, -yt, z1)])
    loft(S, mat, smooth=25)
    V = [(p[2][0] + (.02 if i == 0 else (-.02 if i == n else 0)), s * (p[2][1] - .02), z1 + .012) for i, p in enumerate(S) for s in (1, -1)]
    if top: mesh(V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)], top)
rx = lambda z: -25 + (z - 4.2) / 6.2 * 1.15          # 격납고 뒷벽 경사
flush(rx(4.2), rx(6.3), 27.6, 27.1, None, 6.3)
flush(rx(6.3), rx(10.4), -13., -13., 6.3, 10.4)
flush(-13.6, -13.6, -13., -12.4, 6.3, 9.0, top=None)
flush(-5.4, -5.0, 7.6, 7.6, 6.3, 9.7)
flush(7.6, 7.6, 27.1, 26.4, 6.3, 8.0)
# 보트 격납 구역 안쪽 벽
frustum((-13, -5.2, 2.7, 6.3), (-13, -5.2, 2.6, 9.7), 'sup'); box((-9.1, 0, 9.72), (7.8, 5.1, .05), 'deck')
for x in (-12.2, -6.1):
    for s in (1, -1): box((x, s * 3.4, 7.9), (.12, 1.4, 3.1), 'sup')

# 함수 갑판과 불워크
fx = [27.1 + (46.6 - 27.1) * i / 30 for i in range(31)]
ZD = lambda x: 5.75 + .75 * sm(27, 46, x)
mesh([(x, s * max(.02, K(x) - .12), ZD(x)) for x in fx for s in (1, -1)], [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(30)], 'deck')
bx = [27.1 + (47.5 - 27.1) * (1 - (1 - i / 44) ** 1.4) for i in range(45)]
def bul(x, s, inn):
    zt = 7.15 + .75 * sm(27, 47, x); r = max(0, (x - 30) / 17.5) ** 2
    y0, y1 = K(x), max(0, K(x) - .25 + .5 * r)
    if x > 47.4: y1 = 0
    a = (x, s * y0, ZK(x)); b = (x + .9 * r, s * y1, zt)
    if not inn: return [a, b]
    e = .13
    return [a, b, (x + .9 * r - e * r * 1.4, s * max(0, y1 - e), zt), (x - e * r * 1.4, s * max(0, y0 - e), ZK(x))]
for s in (1, -1): loft([bul(x, s, True) for x in bx], 'sup', smooth=30)
for x in [29 + i * 1.15 for i in range(15)]:
    for s in (1, -1):
        y = K(x) - .28
        if y > .5: box((x, s * y, ZD(x) + .55), (.05, .26, 1.1), 'sup', bevel=0)

# ── 격납고 뒷벽 ───────────────────────────────────
tilt = Quaternion((0, 1, 0), math.atan2(1.15, 6.2))
def onwall(y, z, off=0): return (rx(z) - off, y, z)
DY = .55                                              # 셔터는 좌현 쪽으로 조금 치우쳐 있다
box(onwall(DY, 6.75, -.02), (.10, 6.5, 5.1), 'steel', rot=tilt, bevel=.03)
for i in range(30): box(onwall(DY, 4.38 + i * .155, .05), (.06, 6.1, .148), 'lite', rot=tilt, bevel=.022)
for s in (1, -1): box(onwall(DY + s * 3.2, 6.7, .06), (.16, .22, 5.0), 'sup', rot=tilt)
box(onwall(DY, 9.12, .08), (.22, 6.6, .28), 'sup', rot=tilt)
for yc in (4.72, -4.35):                              # 수밀문
    w_, h_ = 1.35, 2.7; zc = 6.0
    box(onwall(yc, zc, .03), (.08, w_, h_), 'sup', rot=tilt, bevel=.03)
    p = []
    for k in range(33):
        a = 2 * math.pi * k / 32; c, s_ = math.cos(a), math.sin(a)
        y = (w_ / 2 + .06) * math.copysign(abs(c) ** .35, c); z = (h_ / 2 + .06) * math.copysign(abs(s_) ** .35, s_)
        p.append(onwall(yc + y, zc + z, .09))
    path(p, .035, 'steel', n=6)
    for sy in (1, -1):
        for z in (-.95, 0, .95): box(onwall(yc + sy * .62, zc + z, .12), (.09, .30, .11), 'lite', rot=tilt)
    tube(onwall(yc + .1, zc - .3, .12), onwall(yc + .1, zc + .3, .12), .03, 'steel')
for y in (4.55, -3.5):                                # 투광등
    box(onwall(y, 9.72, .16), (.26, .56, .36), 'steel'); box(onwall(y, 9.70, .30), (.03, .46, .27), 'lamp', bake=False)
tube(onwall(1.6, 10.0, .0), onwall(1.6, 10.0, .22), .07, 'lite')

# 격납고 지붕: 가운데 블록 · 모자형 레이더 · 레이돔 · 근접방어 포탑
frustum((-23.7, -14.6, 3.05, 10.4), (-22.1, -15.2, 2.1, 13.0), 'sup', bevel=.05); box((-18.65, 0, 13.02), (6.7, 4.0, .03), 'deck')
tube((-23.0, .3, 11.75), (-23.35, .3, 11.75), .09, 'lite'); revolve((-23.45, .3, 11.65), [(.0, -.2), (.17, -.12), (.2, .05), (.12, .2), (0, .24)], 'lite', n=16)
tube((-23.62, .3, 11.63), (-23.68, .3, 11.63), .08, 'dark')
def octo(cx, cy, z, lx, ly, ch=.3): return [(cx + a * lx, cy + b * ly, z) for a, b in ((1, 1 - ch), (1 - ch, 1), (-1 + ch, 1), (-1, 1 - ch), (-1, -1 + ch), (-1 + ch, -1), (1 - ch, -1), (1, -1 + ch))]
loft([octo(-19.6, 0, 13.0, 1.0, 1.0), octo(-19.6, 0, 13.35, .85, .85)], 'steel', bevel=.03)
loft([octo(-19.6, 0, 13.35, 1.15, 1.25), octo(-19.6, 0, 14.15, 1.25, 1.35)], 'steel', bevel=.05)
loft([octo(-19.6, 0, 14.2, 1.75, 1.9), octo(-19.6, 0, 14.45, 1.7, 1.85), octo(-19.6, 0, 14.95, 1.15, 1.3)], 'lite', bevel=.04)
for y, h in ((1.2, 2.9), (-1.3, 4.3)): tube((-17.3, y, 13), (-17.3, y, 13 + h), .05, 'dark', r1=.018, n=8)
dome((-17.8, -3.9, 10.4), 1.05, 2.0, 'dome', ped=1.2, pedr=.55, pmat='sup')
revolve((-17.8, -3.9, 11.55), [(1.06, 0), (1.13, .04), (1.13, .16), (1.06, .2)], 'dome')
dome((-15.2, 3.9, 10.4), .42, .95, 'dome', ped=.9, pedr=.4, pmat='sup')
dome((-21.6, 4.35, 10.4), .24, .5, 'dome', ped=1.0, pedr=.4, pmat='lite')
revolve((-21.9, -4.0, 10.4), [(1.0, 0), (1.0, .28), (.85, .32), (.85, .4)], 'steel')
def slab(yc, w0, w1, prof, mat, cx, cz, bevel=.05):
    S = [[(cx + x, y, cz + z) for x, z in prof] for y in (yc - w0, yc + w1)]
    return loft(S, mat, bevel=bevel)
gp = [(-1.05, 0), (-1.2, .55), (-.75, 1.45), (.55, 1.55), (1.1, .85), (1.05, 0)]
slab(-4.0, .95, -.22, gp, 'sup', -21.9, 10.8); slab(-4.0, -.22, .95, gp, 'sup', -21.9, 10.8); slab(-4.0, .24, .24, [(x * .86, z * .93) for x, z in gp], 'steel', -21.9, 10.8)
tube((-22.7, -4.0, 11.75), (-24.4, -4.0, 11.95), .07, 'dark'); tube((-22.7, -4.0, 11.75), (-23.4, -4.0, 11.83), .12, 'steel')

# ── 연돌 ─────────────────────────────────────────
frustum((-13.0, -7.6, 2.6, 9.7), (-12.4, -7.6, 2.2, 11.9), 'sup'); box((-10, 0, 11.92), (4.7, 4.3, .03), 'deck')
frustum((-8.2, 1.0, 3.1, 9.7), (-7.1, .2, 2.35, 13.5), 'sup', bevel=.06)
for (x0, x1, hw, a) in ((-7.1, .2, 2.35, 0),):
    for y in (hw - .06, -hw + .06): box(((x0 + x1) / 2, y, 13.62), (x1 - x0, .12, .3), 'sup')
    for x in (x0 + .06, x1 - .06): box((x, 0, 13.62), (.12, 2 * hw, .3), 'sup')
    box(((x0 + x1) / 2, 0, 13.53), (x1 - x0 - .2, 2 * hw - .2, .02), 'dark', bevel=0)
for i in range(3):
    for s in (1, -1): revolve((-5.8 + i * 2.25, s * 1.05, 13.5), [(.62, 0), (.62, .42), (.54, .42), (.54, .05), (0, .05)], 'dark')
for i in range(11): box((-6.9 + i * .68, 0, 13.80), (.05, 4.5, .05), 'steel', bevel=0)
def louvre(x, z, w_, h_, side, n=9, y=None, sl=SL):
    for i in range(n):
        zz = z - h_ / 2 + (i + .5) * h_ / n; yy = (W(x, zz) if y is None else y(zz)) + .02
        box((x, side * yy, zz), (w_, .06, h_ / n * .55), 'steel', rot=Quaternion((1, 0, 0), side * -.7), bevel=0)
    yy = (W(x, z) if y is None else y(z)) + .004
    box((x, side * yy, z), (w_ + .1, .02, h_ + .1), 'dark', rot=Quaternion((1, 0, 0), side * math.atan(sl)), bevel=0)
for s in (1, -1):
    fy = lambda z: 3.1 - (z - 9.7) / 3.8 * .75
    louvre(-4.6, 11.8, 1.5, 1.7, s, y=fy); louvre(-2.7, 11.8, 1.5, 1.7, s, y=fy)
    louvre(-22.2, 8.6, 1.5, 1.0, s, 7); louvre(-18.4, 9.6, 2.0, .8, s, 6); louvre(-3.6, 7.6, 1.5, 1.7, s, 10)
    for x, z in ((-16.2, 5.9), (-1.0, 5.7), (12.0, 6.6), (22.5, 6.7)):     # 측면 출입문 자리
        yy = W(x, z) + .006; q = Quaternion((0, 0, 1), s * math.atan(W(x + .5, z) - W(x - .5, z))) @ Quaternion((1, 0, 0), s * math.atan(SL))
        box((x, s * yy, z), (1.15, .05, 2.0), 'sup', rot=q, bevel=.02)

# ── 보트와 대빗 ───────────────────────────────────
for s in (1, -1):
    cy = 4.15 * s; cz = 7.75
    S = []
    for i in range(15):
        u = i / 14; x = -12.1 + 6.2 * u; w_ = .95 * (1 - max(0, (u - .62) / .38) ** 2.2 * .97); lift = .55 * max(0, (u - .55) / .45) ** 2
        S.append([(x, cy + w_ * c, cz + lift + z) for c, z in ((0, -.62), (.55, -.42), (.93, -.02), (.80, .12), (-.80, .12), (-.93, -.02), (-.55, -.42))])
    loft(S, 'steel', smooth=35)
    col = [(-12.1 + 6.25 * u, cy + sg * .92 * (1 - max(0, (u - .62) / .38) ** 2.2 * .97), cz + .1 + .55 * max(0, (u - .55) / .45) ** 2) for sg, rng_ in ((1, range(15)), (-1, range(14, -1, -1))) for u in [i / 14 for i in rng_]]
    path(col, .24, 'rubber', n=10)
    box((-9.6, cy, cz + .55), (.95, .8, .95), 'lite'); box((-9.25, cy, cz + 1.15), (.06, .76, .4), 'dark', rot=Quaternion((0, 1, 0), -.3)); box((-10.7, cy, cz + .35), (.7, .7, .4), 'dark')
    tube((-12.2, cy, cz + .1), (-12.2, cy, cz + .85), .2, 'dark')
    for x in (-11.2, -7.2):
        box((x, cy, 6.75), (.25, 1.9, .9), 'steel')
        path([(x, s * 2.9, 6.4), (x, s * 3.0, 9.6), (x, s * 3.5, 10.4), (x, s * 4.7, 10.55)], .13, 'lite'); tube((x, s * 4.6, 10.5), (x, s * 4.6, 8.7), .02, 'dark', n=6)

# ── 중앙부: 발사관 · 구명뗏목 ─────────────────────
for i, s in enumerate((1, -1)):
    d = Vector((0, s * .93, .36)); c = Vector((3.4 + 1.9 * i, 0, 10.55))
    for a in (-.42, .42):
        for b in (-.42, .42):
            o = c + Vector((a, 0, 0)) + Vector((0, -s * .36, .93)) * b
            tube(o - d * 2.0, o + d * 2.0, .33, 'lite', n=18); tube(o + d * 2.0, o + d * 2.08, .37, 'sup', n=18); tube(o - d * 2.08, o - d * 2.0, .37, 'sup', n=18)
    box((3.4 + 1.9 * i, 0, 9.95), (1.7, 2.6, .5), 'steel')
for s in (1, -1):
    for x in (.6, 6.3):
        for k in (0, 1):
            tube((x - .75 + 1.55 * k * (1 if x < 2 else 0), s * 4.55, 10.15), (x + .65 + 1.55 * k * (1 if x < 2 else 0), s * 4.55, 10.15), .34, 'dome', n=18)
        box((x + .4, s * 4.55, 9.8), (2.6, .4, .2), 'steel')

# ── 함교 ─────────────────────────────────────────
def plan(xr, yr, xs, ys, xf, yf, z): return [(xr, -yr, z), (xs, -ys, z), (xf, -yf, z), (xf, yf, z), (xs, ys, z), (xr, yr, z)]
loft([plan(7.6, W(7.6, 8), 17.6, W(17.6, 8), 22.6, 2.9, 8.0), plan(8.4, 4.95, 16.8, 4.85, 20.3, 2.55, 11.25)], 'sup', bevel=.05)
loft([plan(9.4, 4.95, 16.8, 4.85, 20.3, 2.55, 11.25), plan(9.6, 5.75, 17.4, 5.6, 21.4, 2.95, 11.95), plan(9.6, 5.75, 17.4, 5.6, 21.4, 2.95, 12.1)], 'sup', bevel=.03)
a_ = plan(9.7, 5.6, 17.3, 5.45, 21.2, 2.85, 12.1); b_ = plan(9.7, 5.66, 17.36, 5.52, 21.32, 2.9, 13.15)
loft([a_, b_], 'dark', caps=False)
def pane(p0, p1, q0, q1, n):
    p0, p1, q0, q1 = map(Vector, (p0, p1, q0, q1)); nn = (p1 - p0).cross(q0 - p0).normalized()
    if nn.x * ((p0 + p1) / 2).x + nn.y * ((p0 + p1) / 2).y < 0 and abs(nn.y) > .5 or (abs(nn.y) <= .5 and nn.x < 0): nn = -nn
    for i in range(n):
        u0, u1 = (i + .06) / n, (i + .94) / n
        f = lambda u, v: (p0.lerp(p1, u)).lerp(q0.lerp(q1, u), v) + nn * .035
        mesh([f(u0, .06), f(u1, .06), f(u1, .94), f(u0, .94)], [(0, 1, 2, 3)], 'glass', bake=False)
        f2 = p0.lerp(p1, i / n) + nn * .03; g2 = q0.lerp(q1, i / n) + nn * .03; tube(f2, g2, .055, 'sup', n=6)
mid = lambda u, v, t: tuple(Vector(u).lerp(Vector(v), t))
pane(mid(a_[0], a_[1], .3), a_[1], mid(b_[0], b_[1], .3), b_[1], 5); pane(a_[1], a_[2], b_[1], b_[2], 3); pane(a_[2], a_[3], b_[2], b_[3], 4)
pane(a_[3], a_[4], b_[3], b_[4], 3); pane(a_[4], mid(a_[4], a_[5], .7), b_[4], mid(b_[4], b_[5], .7), 5)
loft([plan(9.5, 5.85, 17.5, 5.72, 21.6, 3.05, 13.15), plan(9.5, 5.85, 17.5, 5.72, 21.6, 3.05, 13.4), plan(9.6, 5.45, 17.2, 5.3, 20.9, 2.8, 13.95)], 'lite', bevel=.03)
loft([plan(9.7, 5.35, 17.1, 5.2, 20.8, 2.7, 13.95), plan(9.7, 5.35, 17.1, 5.2, 20.8, 2.7, 13.965)], 'deck')
frustum((9.62, 10.6, 5.5, 12.1), (9.62, 10.6, 5.5, 13.15), 'sup')
for y in (-5.2, 5.2): tube((21.0, y * .5, 13.4), (21.0, y * .5, 13.4001), .01, 'dark', n=3)

# ── 마스트 ───────────────────────────────────────
frustum((9.6, 17.6, 2.3, 13.95), (9.8, 15.6, 1.75, 15.9), 'sup', bevel=.05)
def rect(x0, x1, hw, z, c=.0): return [(x0, -hw, z), (x1, -hw * .72, z), (x1, hw * .72, z), (x0, hw, z)]
loft([rect(9.8, 14.4, 1.65, 15.9), rect(10.2, 12.9, 1.02, 20.2), rect(10.4, 12.5, .85, 22.3)], 'sup', bevel=.05)
loft([octo(11.4, 0, 22.3, 1.15, .95), octo(11.4, 0, 22.75, 1.75, 1.4), octo(11.4, 0, 22.95, 1.75, 1.4)], 'lite', bevel=.03)
frustum((10.8, 12.1, .62, 22.95), (10.95, 11.95, .5, 24.1), 'sup'); tube((11.45, 0, 24.1), (11.45, 0, 24.55), .3, 'steel')
rr = Quaternion((0, 0, 1), .5) @ Quaternion((0, 1, 0), -.28)
box((11.45, 0, 25.3), (.85, 2.9, 1.35), 'lite', rot=rr, bevel=.09); box(Vector((11.45, 0, 25.3)) + rr @ Vector((.44, 0, 0)), (.04, 2.7, 1.15), 'dome', rot=rr)
for z, l, w_ in ((19.6, 2.5, 1.0), (17.9, 2.7, 1.15)):
    x0 = 13.0 + (19.6 - z) * .25
    loft([[(x0 - .3, -w_ * .6, z - .45), (x0 - .3, w_ * .6, z - .45), (x0 - .3, w_ * .6, z), (x0 - .3, -w_ * .6, z)], [(x0 + l, -w_ * .4, z - .12), (x0 + l, w_ * .4, z - .12), (x0 + l, w_ * .4, z), (x0 + l, -w_ * .4, z)]], 'lite', bevel=.02)
    tube((x0 + l - .5, 0, z), (x0 + l - .5, 0, z + .45), .19, 'steel'); box((x0 + l - .5, 0, z + .56), (.22, 2.5, .2), 'dome', rot=Quaternion((0, 0, 1), .8 if l < 2.6 else -.4), bevel=.06)
for s in (1, -1):
    loft([[(11.0, s * .8, 20.3), (12.3, s * .8, 20.3), (12.3, s * .8, 20.75), (11.0, s * .8, 20.75)], [(11.4, s * 4.1, 20.72), (11.9, s * 4.1, 20.72), (11.9, s * 4.1, 20.85), (11.4, s * 4.1, 20.85)]], 'lite', bevel=.02)
    for y, h in ((2.1, .7), (3.0, .95), (3.9, 1.5)): tube((11.65, s * y, 20.8), (11.65, s * y, 20.8 + h), .07, 'lite', r1=.03, n=8)
    revolve((11.65, s * 3.45, 20.85), [(.0, 0), (.16, .02), (.18, .25), (0, .42)], 'dome', n=14)
    box((11.6, s * 1.35, 18.3), (.7, .9, .55), 'lite', rot=Quaternion((1, 0, 0), s * -.15), bevel=.05)
    dome((16.4, s * 3.7, 13.95), .52, 1.15, 'dome', ped=.75, pedr=.45, pmat='sup'); dome((19.0, s * 1.75, 13.95), .36, .8, 'dome', ped=.8, pedr=.4, pmat='lite'); dome((12.2, s * 4.2, 13.95), .42, .85, 'dome', ped=.35, pedr=.6, pmat='sup')
    tube((8.2, s * 4.2, 11.25), (8.0, s * 4.4, 18.6), .05, 'lite', r1=.018, n=8); tube((-1.2, s * 4.4, 9.7), (-1.5, s * 4.6, 17.6), .05, 'lite', r1=.018, n=8)
tube((19.9, 0, 13.95), (19.9, 0, 14.7), .16, 'lite'); revolve((19.9, 0, 14.7), [(0, 0), (.3, .02), (.36, .3), (.24, .56), (0, .62)], 'lite', n=18); tube((20.15, 0, 15.0), (20.3, 0, 15.0), .15, 'dark')
box((9.7, 0, 14.9), (1.2, 3.6, 1.9), 'sup', bevel=.05)

# ── VLS · 함포 · 함수 장구 ─────────────────────────
box((24.9, 0, 8.05), (2.9, 4.2, .12), 'lite')
for i in range(2):
    for j in range(4):
        c = (24.25 + 1.3 * i, -1.5 + j * 1.0, 8.15); box(c, (1.05, .8, .1), 'sup', bevel=.03); box((c[0] - .3, c[1], 8.22), (.12, .5, .06), 'dark', bevel=0)
loft([octo(31.6, 0, 5.7, 2.3, 2.15), octo(31.6, 0, 7.15, 1.75, 1.75)], 'sup', bevel=.05)
revolve((31.5, 0, 7.15), [(1.5, 0), (1.5, .2)], 'dark')
def tur(z, xr, xf, hw, hf): return [(xr, -hw, z), (xf - .9, -hw, z), (xf, -hf, z), (xf, hf, z), (xf - .9, hw, z), (xr, hw, z)]
loft([tur(7.35, 29.75, 33.6, 1.55, .85), tur(7.9, 29.6, 33.7, 1.62, .9), tur(9.75, 30.3, 32.0, 1.05, .6), tur(9.85, 30.5, 31.8, .95, .5)], 'lite', bevel=.05)
box((32.75, 0, 8.55), (1.5, .5, 1.6), 'dark', rot=Quaternion((0, 1, 0), .72), bevel=.02)
tube((32.0, 0, 8.55), (37.2, 0, 9.0), .13, 'steel', r1=.085, n=18); tube((32.2, 0, 8.56), (34.2, 0, 8.74), .2, 'steel', r1=.15, n=18); tube((37.05, 0, 8.985), (37.35, 0, 9.01), .12, 'steel')
for s in (1, -1):
    revolve((38.6, s * 1.15, ZD(38.6)), [(.5, 0), (.5, .12), (.3, .2), (.26, .5), (.42, .62), (.42, .78), (0, .8)], 'steel', n=22)
    for x in (36.2, 41.6, 43.2):
        for dx in (0, .55): revolve((x + dx, s * (K(x) - .95), ZD(x)), [(.17, 0), (.15, .42), (.21, .46), (.21, .55), (0, .57)], 'steel', n=14)
    path([(38.6, s * 1.15, ZD(38.6) + .2), (40.5, s * 1.0, ZD(40.5) + .08), (43.2, s * .75, ZD(43) + .08)], .06, 'dark')
    ax, az = 41.2, 4.75; t_ = T(ax); y = K(ax) * .90
    box((ax, s * (y - .1), az), (1.2, .7, .9), 'hull', rot=Quaternion((0, 0, 1), -s * .42) @ Quaternion((1, 0, 0), s * -.35), bevel=.08)
    box((ax - .02, s * (y + .26), az - .25), (.75, .16, .35), 'dark', rot=Quaternion((0, 0, 1), -s * .42)); tube((ax, s * (y + .25), az - .2), (ax - .05, s * (y + .3), az - 1.05), .09, 'dark')
    for x in (29.2, 33.0, 36.6, 40.2): box((x, s * (K(x) - .05), 6.35 + (x - 29) * .035), (.75, .16, .2), 'dark', rot=Quaternion((0, 0, 1), -s * (.10 + (x - 27) * .022)))
for y in (-.7, .7): box((35.4, y * 1.3, ZD(35.4) + .4), (.8, .8, .8), 'lite', bevel=.06)
tube((46.2, 0, 6.6), (46.0, 0, 10.2), .05, 'lite', r1=.03, n=8)
revolve((23.0, 4.0, 8.0), [(.3, 0), (.3, .25), (.42, .3), (.42, .42), (0, .5)], 'lite', n=16)

# ── 갑판 비컨 · 비행갑판 장구 ───────────────────────
BEACONS = [(-26.35, 5.25), (-26.35, -5.25), (-46.0, 5.25), (-46.0, -5.25)]
for x, y in BEACONS:
    revolve((x, y, 4.25), [(.40, 0), (.40, .07), (.31, .12), (.29, .24), (.33, .25), (.33, .30), (.2, .31)], 'steel', n=22)
    for k in range(6): a = k * math.pi / 3; tube((x + .35 * math.cos(a), y + .35 * math.sin(a), 4.3), (x + .35 * math.cos(a), y + .35 * math.sin(a), 4.36), .03, 'lite', n=6)
for s in (1, -1):
    for x in (-46.7, -44.6, -29.0): 
        for dx in (0, .6): revolve((x + dx, s * 5.75, 4.24), [(.13, 0), (.12, .3), (.17, .33), (.17, .41), (0, .43)], 'steel', n=14)
    revolve((-46.9, s * 4.4, 4.75), [(.34, -.07), (.40, -.02), (.40, .02), (.34, .07), (.27, .02), (.27, -.02), (.34, -.07)], 'orange', axis=(1, 0, 0), caps=False)
    box((-47.35, s * 2.2, 2.9), (.12, 1.0, .5), 'dark'); box((-28.4, s * 5.95, 4.55), (1.5, .4, .6), 'sup')
# 갑판 바깥 테두리
def edge(x): return K(x)
ex = [-47.4 + i * 1.12 for i in range(21)]
for s in (1, -1): loft([[(x, s * (edge(x) - .42), 4.1), (x, s * (edge(x) + .02), 4.1), (x, s * (edge(x) + .02), 4.3), (x, s * (edge(x) - .42), 4.3)] for x in ex], 'steel', smooth=20)
box((-47.3, 0, 4.2), (.36, 12.5, .2), 'steel')

# ── 난간 ─────────────────────────────────────────
RAIL = []; NET = []
def rail(pts, h=1.05, n=3, step=1.5, net=False, lean=0.):
    for (p, q) in zip(pts, pts[1:]):
        p, q = Vector(p), Vector(q); L = (q - p).length; k = max(1, round(L / step)); out = Vector((0, math.copysign(lean, p.y) if abs(q.y - p.y) < 2 else 0, h))
        if lean and abs(q.y - p.y) >= 2: out = Vector((-lean, 0, h))
        for i in range(k + 1): a = p.lerp(q, i / k); RAIL.append(tube(a, a + out, .035 if net else .024, 'rail', n=6, bake=False))
        for j in range(n): u = out * ((j + 1) / n); RAIL.append(tube(p + u, q + u, .03 if j == n - 1 else .014, 'rail', n=6, bake=False))
        if net:
            NET.append(mesh([p + out * .06, q + out * .06, q + out * .96, p + out * .96], [(0, 1, 2, 3)], 'net', bake=False))
            m = int(L / .30); cr = int(h / .16)
            for i in range(m):
                a, b = p.lerp(q, i / m), p.lerp(q, (i + 1) / m)
                RAIL.append(tube(a + out * .06, a + out * .96, .006, 'rail', n=3, caps=False, bake=False))
            for j in range(1, cr): u = out * (j / cr); RAIL.append(tube(p + u, q + u, .006, 'rail', n=3, caps=False, bake=False))
for s in (1, -1):
    rail([(x, s * (edge(x) - .12), 4.3) for x in (-47.2, -41.8, -36.4, -31.0, -25.6)], h=1.15, n=2, step=1.35, net=True, lean=.10)
    rail([(rx(10.4) + .15, s * (W(-23.8, 10.4) - .12), 10.42), (-13.3, s * (W(-13.3, 10.4) - .12), 10.42)])
    rail([(-5.0, s * (W(-5, 9.7) - .12), 9.72), (7.4, s * (W(7.4, 9.7) - .12), 9.72)])
    rail([(9.9, s * 5.25, 13.97), (17.0, s * 5.1, 13.97), (20.6, s * 2.65, 13.97)]); rail([(-22.0, s * 2.0, 13.03), (-15.4, s * 2.0, 13.03)], h=.9)
    rail([(8.2, s * (W(8.2, 8) - .1), 8.02), (8.2, s * (W(8.2, 8) - .1), 8.03)][:1])
rail([(20.6, -2.65, 13.97), (20.6, 2.65, 13.97)]); rail([(-47.25, -5.9, 4.3), (-47.25, 0, 4.3), (-47.25, 5.9, 4.3)], h=1.15, n=2, step=1.35, net=True, lean=.10)
rail([(rx(10.4) + .15, 5.2, 10.42), (rx(10.4) + .15, 3.1, 10.42)]); rail([(rx(10.4) + .15, -5.2, 10.42), (rx(10.4) + .15, -3.1, 10.42)])

# ── 비행갑판 면(전용 텍스처) ─────────────────────────
dk = [(-47.3, 1), (-25.0, 1)]
gx = [-47.35 + 22.4 * i / 24 for i in range(25)]
Vd = [(x, s * min(6.2, K(x) - .1), 4.255) for x in gx for s in (1, -1)]
fd = mesh(Vd, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(24)], 'deck', name='FlightDeck', bake=False)
uv = fd.data.uv_layers.new(name='UV')
for l in fd.data.loops: v = fd.data.vertices[l.vertex_index].co; uv.data[l.index].uv = ((v.x + 47.35) / 22.4, (v.y + 6.2) / 12.4)
for p in fd.data.polygons:
    if p.normal.z < 0: p.flip()

setup_cycles()
glass = join([o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == MATS['glass']], 'Glass')
lamps = join([o for o in bpy.data.objects if o.type == 'MESH' and o.data.materials and o.data.materials[0] == MATS['lamp']], 'Lamps')
ship = join(PARTS, 'Ship'); rails = join(RAIL, 'Rails'); nets = join(NET, 'Nets')
import json
from mathutils.bvhtree import BVHTree
bv = BVHTree.FromObject(ship, bpy.context.evaluated_depsgraph_get()); H = []
for i in range(97):                                   # 무인기 충돌 회피용 높이 지도 (1 m 격자, x -48…48, y -8…8)
    H.append([round((lambda h: h[0].z if h[0] else 0)(bv.ray_cast(Vector((i - 48, j - 8, 60)), Vector((0, 0, -1)))), 1) for j in range(17)])
json.dump(H, open(f'{OUT}/ship_heights.json', 'w'), separators=(',', ':'))
print('면 수', len(ship.data.polygons), len(rails.data.polygons))
if PREVIEW:
    t = bpy.data.materials.new('fdp'); t.use_nodes = True; n = t.node_tree.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(DECK)
    t.node_tree.links.new(n.outputs[0], next(b for b in t.node_tree.nodes if b.type == 'BSDF_PRINCIPLED').inputs['Base Color']); fd.data.materials[0] = t
    me = bpy.data.meshes.new('sea'); me.from_pydata([(-600, -600, 0), (600, -600, 0), (600, 600, 0), (-600, 600, 0)], [], [(0, 1, 2, 3)]); sea = bpy.data.objects.new('sea', me); bpy.context.scene.collection.objects.link(sea)
    plain('sea', (.01, .035, .06), .25); me.materials.append(MATS['sea'])
    for i, (c, t_, l) in enumerate((((85, -95, 38), (3, 0, 7), 50), ((-68, 22, 19), (-26, 0, 7), 40), ((-49, 2.5, 9.5), (-28, -.5, 6.2), 24), ((62, -22, 15), (28, 0, 8), 45))): preview(f'{OUT}/ship_{i}.png', c, t_, l)
else:
    bake_img = bake(ship, 4096, OUT); baked_material(ship, bake_img, .55)
    im = bake(fd, 1024, OUT, uv=False, color=False, ao_size=1024); im['color'] = bpy.data.images.load(DECK); baked_material(fd, im, .88)
    bpy.ops.object.select_all(action='SELECT'); export(f'{OUT}/ship.glb', 86)
