# usage: python3 scripts/meadow_textures.py public/meadow/ui
# Procedural textures for the "meadow" theme (no downloads): parchment backdrop, tileable paper fibre,
# wood grain and watercolour granulation. Output: public/meadow/ui/
import sys, numpy as np
from PIL import Image, ImageFilter
out = sys.argv[1]
rng = np.random.default_rng(7)

def fnoise(h, w, beta, seed):
    """periodic (tileable) 1/f^beta noise via FFT, normalised to 0..1"""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    spec = (r.normal(size=(h, w)) + 1j * r.normal(size=(h, w))) / f ** beta
    spec[0, 0] = 0
    n = np.real(np.fft.ifft2(spec))
    n -= n.min(); n /= n.max()
    return n

def aniso(h, w, sx, sy, seed):
    """periodic noise stretched along x (wood / fibres): low-pass with different cutoffs per axis"""
    r = np.random.default_rng(seed)
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-((fx / sx) ** 2 + (fy / sy) ** 2))
    n = np.real(np.fft.ifft2(np.fft.fft2(r.normal(size=(h, w))) * g))
    n -= n.min(); n /= n.max()
    return n

def save(a, name, q=None):
    im = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))
    if name.endswith(".jpg"): im.save(f"{out}/{name}", quality=q or 90)
    else: im.save(f"{out}/{name}", optimize=True)

# 1. parchment backdrop 1920x1080: cream base, soft blotches, fibres, fine tooth
H, W = 1080, 1920
base = np.array([244, 236, 216], float)
blot = fnoise(H, W, 1.6, 1)
blot2 = fnoise(H, W, 1.1, 2)
fib = aniso(H, W, 0.02, 0.12, 3)
tooth = rng.normal(size=(H, W))
lum = (blot - 0.5) * 22 + (blot2 - 0.5) * 9 + (fib - 0.5) * 5 + tooth * 3.2
warm = (blot - 0.5)  # darker blotches drift warmer/yellower
img = np.stack([base[0] + lum + warm * 4, base[1] + lum * 1.0, base[2] + lum * 1.15 - warm * 8], -1)
save(img, "paper.jpg", 88)

# 2. tileable parchment fibre for cards / ribbons (multiply layer, mostly white) 512x512
T = 512
p = 255 - (np.clip(0.5 - fnoise(T, T, 1.4, 4), 0, 1) * 70 + np.clip(0.5 - aniso(T, T, 0.015, 0.3, 5), 0, 1) * 30 + np.abs(rng.normal(size=(T, T))) * 6)
pr = np.stack([p, p - (255 - p) * 0.12, p - (255 - p) * 0.35], -1)
save(pr, "paper_tile.png")

# 3. tileable wood grain 512x256 (multiply layer): rings along x with noise warp
h, w = 256, 512
warp = aniso(h, w, 0.004, 0.03, 6) * 26 + aniso(h, w, 0.01, 0.08, 7) * 5
yy = np.arange(h)[:, None] + warp
rings = 0.5 + 0.5 * np.sin(yy * 2 * np.pi / 9.0)  # 256/9 not integer -> fix tileability with period dividing h
rings = 0.5 + 0.5 * np.sin(yy * 2 * np.pi / (h / 28))
streak = aniso(h, w, 0.003, 0.35, 8)
knots = np.clip(fnoise(h, w, 2.0, 9) - 0.75, 0, 1) * 3
g = 255 - (rings ** 4 * 40 + (streak - 0.5) * 50 + knots * 40 + np.abs(rng.normal(size=(h, w))) * 5)
wood = np.stack([g, g - (255 - g) * 0.25, g - (255 - g) * 0.55], -1)
save(wood, "wood.png")

# 4. tileable watercolour granulation 512x512 (multiply): pigment settling in the paper tooth
gr = fnoise(T, T, 0.9, 10)
spk = np.clip(rng.normal(size=(T, T)), 0, None)
gimg = Image.fromarray((spk * 60).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
spk = np.asarray(gimg, float)
gv = 255 - (np.clip(gr - 0.45, 0, 1) * 90 + spk * 0.9)
save(np.stack([gv] * 3, -1), "grain.png")
print("ok")

# 5. tileable watercolour wash density 512x512 (alpha; Figure washes intersect it with the muscle mask): soft pigment blotches + bloom (backrun) rims + granulation
b = fnoise(T, T, 1.7, 11)
b2 = fnoise(T, T, 1.2, 12)
rim = np.exp(-((np.mod(b * 5.0, 1.0) - 0.5) ** 2) / 0.004)  # thin rims where the blotch field crosses levels
tooth = np.asarray(Image.fromarray((np.clip(rng.normal(size=(T, T)), 0, None) * 70).clip(0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), float)
dens = (b - 0.5) * 130 + (b2 - 0.5) * 50 + rim * 45 + tooth * 0.3
wv = np.clip(232 - dens, 120, 255)
# alpha version (pigment density in alpha) for CSS mask intersection
a = np.clip((255 - wv) * 2.2 + 40, 0, 255)
im = Image.fromarray(np.dstack([np.full((T, T, 3), 255, np.uint8), a.astype(np.uint8)]))
im.save(f"{out}/wash_a.png", optimize=True)
