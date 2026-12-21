"""비행갑판 텍스처(22.4 m × 12.4 m). 그림 위쪽 = 좌현, 오른쪽 = 함수(격납고) 방향."""
import sys, math, numpy as np
from PIL import Image, ImageDraw, ImageFilter
W, H = 22.4, 12.4; P = 160; w, h = int(W * P), int(H * P)
rng = np.random.default_rng(7)

def noise(n, seed):
    g = np.random.default_rng(seed).random((max(2, int(H * n)), max(2, int(W * n))))
    return np.asarray(Image.fromarray((g * 255).astype('uint8')).resize((w, h), Image.BICUBIC), float) / 255 - .5

base = np.ones((h, w)) * 66
base += noise(.4, 1) * 14 + noise(2, 2) * 10 + noise(9, 3) * 7 + rng.normal(0, 5, (h, w))
yy, xx = np.mgrid[0:h, 0:w] / P
tile = rng.normal(0, 2.6, (int(H / .62) + 2, int(W / 1.24) + 2)); base += tile[(yy / .62).astype(int), (xx / 1.24).astype(int)]
base[(yy % .62) < .010] -= 9; base[(xx % 1.24) < .010] -= 9
img = np.stack([base * .985, base, base * 1.03], -1)

m = Image.new('L', (w, h)); y_ = Image.new('L', (w, h)); d = ImageDraw.Draw(m); dy = ImageDraw.Draw(y_)
X = lambda v: v * P
cx, cy = 11.3, 6.2
R, t = 4.55, .30
d.ellipse([X(cx - R), X(cy - R), X(cx + R), X(cy + R)], fill=255); d.ellipse([X(cx - R + t), X(cy - R + t), X(cx + R - t), X(cy + R - t)], fill=0)
def rect(dr, x0, y0, x1, y1): dr.rectangle([X(x0), X(y0), X(x1), X(y1)], fill=255)
b = .16
rect(d, cx - b, cy - R - 1.05, cx + b, cy - R + .75); rect(d, cx - b, cy + R - .75, cx + b, cy + R + 1.05)
rect(d, .9, cy - b, cx - R + .1, cy + b); rect(d, cx + R - .1, cy - b, 21.2, cy + b)
# H (무인기가 함수를 보고 내려앉는 방향)
for s in (-1, 1): rect(d, cx - 1.25, cy + s * .8 - .21, cx + 1.25, cy + s * .8 + .21)
rect(d, cx - .2, cy - .8, cx + .2, cy + .8)
for y0 in (.42, H - .54): rect(d, .35, y0, 21.7, y0 + .12)
rect(d, .35, .42, .47, H - .42)
for k in range(17):
    rect(dy, 21.35, .7 + k * .66, 21.47, 1.13 + k * .66)
rect(dy, 21.75, .4, 21.83, H - .4)
for x in (3.2, 6.6, 15.2, 18.6):
    for s in (0, 1): rect(dy, x, .95 if not s else H - 1.07, x + 1.1, 1.07 if not s else H - .95)
for s in (0, 1):
    Y = 1.7 if not s else H - 1.7
    rect(dy, 19.3, Y - .06, 20.6, Y + .06); rect(dy, 19.3, min(Y, Y + (.9 if not s else -.9)), 19.42, max(Y, Y + (.9 if not s else -.9)))
wear = np.clip(.93 + noise(5, 5) * .5 + noise(22, 6) * .55 + rng.normal(0, .05, (h, w)), .35, 1)
for mask, col in ((m, (212, 211, 205)), (y_, (214, 158, 52))):
    a = (np.asarray(mask.filter(ImageFilter.GaussianBlur(1.1)), float) / 255 * wear)[..., None]
    img = img * (1 - a) + np.array(col) * a
# 결박 고리
im = Image.fromarray(np.clip(img, 0, 255).astype('uint8')); d = ImageDraw.Draw(im)
for i in range(9):
    for j in range(5):
        x, y = 1.7 + i * 2.35, 1.5 + j * 2.35
        for r, c in ((.13, (138, 141, 142)), (.095, (45, 47, 49)), (.05, (150, 152, 152))): d.ellipse([X(x - r), X(y - r), X(x + r), X(y + r)], fill=c)
a = np.asarray(im, float) * (1 + (noise(.7, 9) * .16))[..., None]
im = Image.fromarray(np.clip(a, 0, 255).astype('uint8')); im = im.filter(ImageFilter.GaussianBlur(.6)); im.save(sys.argv[1])
