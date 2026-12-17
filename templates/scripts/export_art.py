#!/usr/bin/env python3
"""Export painted character stills (+ muscle masks) and backgrounds into the explainer template.

  export_art.py ART_DIR GROUP [GROUP ...] [--bg NAME ...] [--public templates/explainer/public]
  e.g. export_art.py art/ waist,waist_narrow ecu profile back three phone_log,phone_plan --bg meadow --bg barn

ART_DIR holds imagegen.py output: <still>_alpha.png (keyed with --key --color), masks/<still>_<muscle>.png
(from --mask ... --color) and bg_<name>.png backgrounds. A GROUP is comma-separated stills that are swapped or
looped in one shot: they get one shared crop box so they line up. Each still becomes public/meadow/m_<still>.png,
its masks public/meadow/masks/m_<still>_<muscle>.png, and an entry "m_<still>" in public/meadow/art.json (merged;
the template's art index). Overlapping deltoid heads painted by the model are made exclusive (front minus side, side
minus rear). Backgrounds go to public/meadow/bg/<name>.jpg at 1920x1080. Then run mask_anchors.py on art.json.
"""
import argparse, glob, json, os
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("art"); ap.add_argument("groups", nargs="*")
ap.add_argument("--bg", action="append", default=[])
ap.add_argument("--public", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../explainer/public"))
a = ap.parse_args()
OUT = os.path.join(a.public, "meadow"); IDX = os.path.join(a.public, "meadow/art.json")
os.makedirs(OUT + "/masks", exist_ok=True); os.makedirs(OUT + "/bg", exist_ok=True)
idx = json.load(open(IDX)) if os.path.exists(IDX) else {}
for g in a.groups:
    stills = g.split(",")
    ims = {s: Image.open(f"{a.art}/{s}_alpha.png").convert("RGBA") for s in stills}
    W, H = next(iter(ims.values())).size
    box = None
    for im in ims.values():
        b = Image.fromarray((np.asarray(im)[..., 3] > 10).astype(np.uint8) * 255).getbbox()
        box = b if box is None else (min(box[0], b[0]), min(box[1], b[1]), max(box[2], b[2]), max(box[3], b[3]))
    m = int(0.03 * H); box = (max(0, box[0] - m), max(0, box[1] - m), min(W, box[2] + m), min(H, box[3] + m))
    for s, im in ims.items():
        n = "m_" + s
        im.crop(box).save(f"{OUT}/{n}.png", optimize=True)
        raw = {}
        for mf in glob.glob(f"{a.art}/masks/{s}_*.png"):
            mus = mf[len(f"{a.art}/masks/{s}_"):-4]
            if mf.endswith("_painted.png") or "_" in mus:  # muscle names have no "_": skips back_full_* when s = back
                continue
            raw[mus] = np.asarray(Image.open(mf).convert("L").resize((W, H))).astype(np.float32)
        if "frontDelt" in raw and "sideDelt" in raw: raw["frontDelt"] = np.clip(raw["frontDelt"] - raw["sideDelt"], 0, 255)
        if "sideDelt" in raw and "rearDelt" in raw: raw["sideDelt"] = np.clip(raw["sideDelt"] - raw["rearDelt"], 0, 255)
        ms, al = {}, np.asarray(im)[..., 3]
        for mus, mk in raw.items():
            v = np.asarray(Image.fromarray((mk * (al > 40)).astype(np.uint8)).crop(box))
            Image.fromarray(np.dstack([np.full_like(v, 255)] * 3 + [v])).save(f"{OUT}/masks/{n}_{mus}.png", optimize=True)
            ms[mus] = f"meadow/masks/{n}_{mus}.png"
        aspect = round((box[2] - box[0]) / (box[3] - box[1]), 4)
        old = idx.get(n, {})
        new = {"src": f"meadow/{n}.png", "masks": ms, "aspect": aspect}
        # Re-exporting must not lose what later tools added to the entry: the plate (scene_plate.py /
        # plate_outpaint.py) and hand-made sub-masks such as "chestlow" whose PNG has no source in ART_DIR.
        # Both are only valid while the crop is unchanged, so keep them only when the aspect still matches.
        if old and old.get("aspect") == aspect:
            for mus, path in old.get("masks", {}).items():
                if mus not in ms and os.path.exists(os.path.join(a.public, path)): ms[mus] = path
            for k, v in old.items():
                if k not in new and k not in ("anchors",): new[k] = v
        elif old.get("plate"):
            print(f"  ! {n}: crop changed ({old.get('aspect')} -> {aspect}); its plate was dropped, re-run scene_plate.py")
        idx[n] = new
        print(n, sorted(ms))
for b in a.bg:
    Image.open(f"{a.art}/bg_{b}.png").convert("RGB").resize((1920, 1080), Image.LANCZOS).save(f"{OUT}/bg/{b}.jpg", quality=90)
    print("bg", b)
json.dump(idx, open(IDX, "w"), indent=1)
