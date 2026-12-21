"""바다 법선 지도(이음매 없음)와 거품 무늬를 만든다."""
import sys, numpy as np
from PIL import Image
out = sys.argv[1]; N = 1024; rng = np.random.default_rng(3)
k = np.fft.fftfreq(N) * N; kx, ky = np.meshgrid(k, k); K = np.hypot(kx, ky); K[0, 0] = 1
th = np.arctan2(ky, kx)
def field(seed, lo, p, d=.35):
    r = np.random.default_rng(seed); A = K ** -p * np.exp(-(lo / K) ** 4) * np.exp(-(K / 260) ** 2) * (d + (1 - d) * np.cos(th - .5) ** 2)
    f = np.fft.ifft2(A * np.exp(2j * np.pi * r.random((N, N)))).real; return f / f.std()
h = field(1, 5, 2.15); h = h + .22 * np.sign(h) * np.abs(h) ** 1.6 * (h > 0)
gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)); gy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)); s = 1 / np.sqrt((gx ** 2 + gy ** 2).mean()) * .42
n = np.stack([-gx * s, -gy * s, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
Image.fromarray(((n * .5 + .5) * 255).round().astype('uint8')).save(f'{out}/water_normal.jpg', quality=90, subsampling=0)
# 거품: 능선형 잡음 여러 겹 → 그물 무늬
def ridg(seed, lo, p): f = field(seed, lo, p, 1.); return np.exp(-np.abs(f) * 2.6)
a = ridg(11, 7, 2.2); b = ridg(12, 16, 2.0); c = field(13, 3, 1.9, 1.)
foam = np.clip(a * .75 + b * .6 - .25, 0, 1); cloud = np.clip(c * .22 + .5, 0, 1); fine = np.clip(field(14, 40, 1.4, 1.) * .2 + .5, 0, 1)
Image.fromarray((np.stack([foam, cloud, fine], -1) * 255).astype('uint8')).save(f'{out}/foam.jpg', quality=86, subsampling=0)
