"""Put a real app screenshot onto the phone screen of a character still.

  phone_screen.py STILL.png STILL_alpha.png SCREENSHOT.png OUT_STEM   -> OUT_STEM.png + OUT_STEM_alpha.png

Generate the still with the phone SCREEN facing the viewer and filled with flat pure magenta (#FF00FF), on chroma
green, keyed with `imagegen.py --key --color` (prompt in references/explainer/APP_PROMO.md). The magenta area is fitted
with a rotated rectangle (PCA), the screenshot is scaled to cover it and drawn into it with the magenta mask, so the
fingers stay in front and the screenshot keeps its real pixels (sharp, correct text). Needs numpy + Pillow.
"""
import sys, numpy as np
from PIL import Image, ImageFilter
src_green, src_alpha, shot, out_stem = sys.argv[1:5]
g = np.asarray(Image.open(src_green).convert("RGB")).astype(np.float32)
r, gg, b = g[..., 0], g[..., 1], g[..., 2]
mag = np.clip((np.minimum(r, b) - gg - 60) / 120, 0, 1)            # how magenta each pixel is
m = Image.fromarray((mag * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(0.8))
a = np.asarray(m).astype(np.float32) / 255
ys, xs = np.nonzero(mag > 0.5)
c = np.array([xs.mean(), ys.mean()])
cov = np.cov(np.stack([xs - c[0], ys - c[1]]))
ev, evec = np.linalg.eigh(cov)
v = evec[:, 1]; v = v if v[1] > 0 else -v                            # long axis (down the phone)
u = np.array([v[1], -v[0]]); u = u if u[0] > 0 else -u               # short axis (across)
pu, pv = (xs - c[0]) * u[0] + (ys - c[1]) * u[1], (xs - c[0]) * v[0] + (ys - c[1]) * v[1]
u0, u1, v0, v1 = np.percentile(pu, 0.2) - 4, np.percentile(pu, 99.8) + 4, np.percentile(pv, 0.2) - 4, np.percentile(pv, 99.8) + 4
W, H = u1 - u0, v1 - v0
S = Image.open(shot).convert("RGB")
sc = max(W / S.width, H / S.height)                                   # cover the screen
S = S.resize((max(1, round(S.width * sc)), max(1, round(S.height * sc))), Image.LANCZOS)
sa = np.asarray(S).astype(np.float32)
ox, oy = (S.width - W) / 2, (S.height - H) / 2
yy, xx = np.mgrid[0:g.shape[0], 0:g.shape[1]]
lu = (xx - c[0]) * u[0] + (yy - c[1]) * u[1] - u0 + ox
lv = (xx - c[0]) * v[0] + (yy - c[1]) * v[1] - v0 + oy
ix, iy = np.clip(lu.round().astype(int), 0, S.width - 1), np.clip(lv.round().astype(int), 0, S.height - 1)
scr = sa[iy, ix]
k = a[..., None]
for path, keyed in ((src_green, False), (src_alpha, True)):
    im = np.asarray(Image.open(path).convert("RGBA")).astype(np.float32)
    im[..., :3] = im[..., :3] * (1 - k) + scr * k
    if keyed: im[..., 3] = np.maximum(im[..., 3], a * 255)
    Image.fromarray(im.astype(np.uint8)).save(f"{out_stem}{'_alpha' if keyed else ''}.png")
print(out_stem, "screen", round(W), "x", round(H), "tilt", round(float(np.degrees(np.arctan2(v[0], v[1]))), 1), "deg")
