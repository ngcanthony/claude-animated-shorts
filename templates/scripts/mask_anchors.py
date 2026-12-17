#!/usr/bin/env python3
"""Add mask anchors and bounding boxes to art.json (the explainer template art index).

For every entry {src, masks: {name: path}, aspect} in art.json this adds:
  anchors: {mask: [cx, cy, area]}   centroid and total covered area of the mask, normalized to the image (0..1).
                                    For a two-sided mask (both delts) the centroid is that of the BIGGEST blob
                                    (ties within 15 %: the blob on the viewer's right), so a ring lands on muscle.
  blobs:   {mask: [[cx, cy, area], ...]} every blob >= 10 % of the biggest, sorted left -> right
  boxes:   {mask: [x0, y0, x1, y1]} bounding box of the anchor blob (alpha > 20 %), normalized
  bbox:    [x0, y0, x1, y1]         bounding box of the drawing itself (base image alpha > 20 %), normalized

Figure.tsx uses these for framing presets (focus on a muscle), callouts (ring on the muscle) and the
head/shoulder heuristics of the "cu" / "waist" presets. Re-run after adding art or masks:

  python3 -E templates/scripts/mask_anchors.py templates/explainer/public/meadow/art.json
"""
import json
import os
import sys

import numpy as np
from scipy import ndimage
from PIL import Image


def alpha(path):
    im = Image.open(path)
    if im.mode != "RGBA":
        im = im.convert("RGBA")
    return np.asarray(im, dtype=np.float32)[:, :, 3] / 255.0


def box(a, thr=0.2):
    ys, xs = np.nonzero(a > thr)
    if len(xs) == 0:
        return None
    h, w = a.shape
    return [round(float(xs.min()) / w, 4), round(float(ys.min()) / h, 4), round(float(xs.max() + 1) / w, 4), round(float(ys.max() + 1) / h, 4)]


def main(index):
    root = os.path.dirname(os.path.dirname(os.path.abspath(index)))  # public/
    data = json.load(open(index))
    for key, e in data.items():
        base = alpha(os.path.join(root, e["src"]))
        h, w = base.shape
        e["bbox"] = box(base)
        anchors, blobs, boxes = {}, {}, {}
        for name, mp in e.get("masks", {}).items():
            a = alpha(os.path.join(root, mp))
            if a.shape != base.shape:
                a = np.asarray(Image.fromarray((a * 255).astype(np.uint8)).resize((w, h)), dtype=np.float32) / 255.0
            tot = a.sum()
            if tot <= 0:
                continue
            lab, n = ndimage.label(ndimage.binary_dilation(a > 0.2, iterations=6))
            idx = list(range(1, n + 1))
            mass = ndimage.sum(a, lab, idx)
            cen = ndimage.center_of_mass(a, lab, idx)
            bl = [[round(float(c[1]) / w, 4), round(float(c[0]) / h, 4), round(float(m) / (w * h), 5), i + 1] for i, (c, m) in enumerate(zip(cen, mass))]
            big = max(b[2] for b in bl)
            bl = sorted([b for b in bl if b[2] >= 0.1 * big], key=lambda b: b[0])
            near = [b for b in bl if b[2] >= 0.85 * big]
            prim = max(near, key=lambda b: b[0])
            anchors[name] = [prim[0], prim[1], round(float(tot / (w * h)), 5)]
            blobs[name] = [b[:3] for b in bl]
            boxes[name] = box(np.where(lab == prim[3], a, 0))
        e["anchors"] = anchors
        e["blobs"] = blobs
        e["boxes"] = boxes
        print(f"{key:16s} bbox={e['bbox']} " + " ".join(f"{n}={v}" for n, v in anchors.items()))
    with open(index, "w") as fh:
        json.dump(data, fh, indent=1)
        fh.write("\n")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "templates/explainer/public/meadow/art.json")
