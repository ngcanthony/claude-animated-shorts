#!/usr/bin/env python3
"""Paint a background plate that matches a still's camera: same floor plane, same perspective, a contact shadow.

  scene_plate.py ART_DIR STILL[,STILL2...] "SCENE" [--aspect 9:16] [--public templates/explainer/public]

1. imagegen edit of ART_DIR/<first still>.png (the green-screen original): the green is replaced by SCENE, painted from
   the same camera, floor meeting the equipment and feet where they stand.
2. a second edit removes the man and all his equipment: the empty plate.
3. a soft contact shadow from the group's alpha (<still>_alpha.png) is multiplied in.
Writes public/meadow/plates/<first>.webp (feathered edges) and, for every still of the group, art.json "m_<still>".plate =
{src, box, aspect}: box is the exported crop in the plate's 0..1 coordinates (same crop rule as export_art.py), so the
story can draw the plate behind the still with identical framing (see platedImg in benchShortStory.ts).
"""
import argparse, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("art"); ap.add_argument("stills"); ap.add_argument("scene")
ap.add_argument("--aspect", default="9:16")
ap.add_argument("--public", default=os.path.join(HERE, "../explainer/public"))
ap.add_argument("--shadow", type=float, default=0.38)
a = ap.parse_args()
stills = a.stills.split(","); first = stills[0]
STYLE = ("in the same hand-painted Japanese animated-film style as the reference image: lush gouache and watercolour, "
         "clean warm-brown line work, warm afternoon light, soft atmospheric depth, the far background softly out of focus")
work = os.path.join(a.art, "plates"); os.makedirs(work, exist_ok=True)
scene_png, empty_png = f"{work}/{first}_scene.png", f"{work}/{first}_empty.png"
gen = lambda prompt, out, ref: os.path.exists(out) or subprocess.run(
    [sys.executable, "-E", f"{HERE}/imagegen.py", prompt, out, "--ref", ref, "--aspect", a.aspect, "--size", "2K"], check=True)
gen(f"Replace ONLY the flat green background with a painted setting: {a.scene}. Paint it from EXACTLY the same camera "
    f"position, height, angle and lens as this image, so the floor is the plane the bench legs, equipment and his feet "
    f"stand on, with soft contact shadows under them. Keep the man, the bench and the barbell exactly as they are, same "
    f"size and position. No other people, no text, no logo, {STYLE}.", scene_png, f"{a.art}/{first}.png")
gen(f"Remove the man, the bench, the barbell and any equipment he uses completely, and paint the empty floor and room "
    f"behind where they were. Keep EXACTLY the same camera, framing, perspective, light and everything else in the "
    f"room. No people, no text, {STYLE}.", empty_png, scene_png)

# alpha of the group (union) at the plate size
ims = {s: Image.open(f"{a.art}/{s}_alpha.png").convert("RGBA") for s in stills}
W, H = next(iter(ims.values())).size
plate = Image.open(empty_png).convert("RGB").resize((W, H), Image.LANCZOS)
al = np.max([np.asarray(im)[..., 3] for im in ims.values()], axis=0).astype(np.float32) / 255
# contact shadow: the lowest ~12 % of the subject, blurred and nudged down, multiplied in
ys = np.where(al.max(1) > 0.05)[0]
low = al.copy(); low[: int(ys.max() - 0.12 * (ys.max() - ys.min()))] = 0
sh = Image.fromarray((low * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.02 * H))
sh = np.roll(np.asarray(sh, np.float32) / 255, int(0.012 * H), axis=0)
amb = np.asarray(Image.fromarray((al * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.035 * H)), np.float32) / 255
k = 1 - a.shadow * np.clip(sh * 1.6 + amb * 0.35, 0, 1)
out = (np.asarray(plate, np.float32) * k[..., None]).clip(0, 255).astype(np.uint8)
dst = os.path.join(a.public, "meadow/plates"); os.makedirs(dst, exist_ok=True)
# feathered edges (alpha ramps to 0 over the outer 4 %): where a framing doesn't reach the screen edge, the plate fades
# into the shot background (the same plate, blurred) instead of showing a hard border
fx = np.minimum(np.arange(W), np.arange(W)[::-1]) / (0.04 * W); fy = np.minimum(np.arange(H), np.arange(H)[::-1]) / (0.04 * H)
fa = (np.clip(np.minimum(fy[:, None], fx[None, :]), 0, 1) * 255).astype(np.uint8)
Image.fromarray(np.dstack([out, fa])).save(f"{dst}/{first}.webp", quality=88)
# the export crop box (export_art.py rule), in 0..1 of the plate
box = None
for im in ims.values():
    b = Image.fromarray((np.asarray(im)[..., 3] > 10).astype(np.uint8) * 255).getbbox()
    box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
m = int(0.03 * H); box = (max(0, box[0] - m), max(0, box[1] - m), min(W, box[2] + m), min(H, box[3] + m))
IDX = os.path.join(a.public, "meadow/art.json"); idx = json.load(open(IDX))
for s in stills:
    idx["m_" + s]["plate"] = {"src": f"meadow/plates/{first}.webp", "box": [round(box[0] / W, 4), round(box[1] / H, 4), round(box[2] / W, 4), round(box[3] / H, 4)], "aspect": round(W / H, 4)}
json.dump(idx, open(IDX, "w"), indent=1)
print("plate", f"{dst}/{first}.webp", "for", ", ".join(stills))
