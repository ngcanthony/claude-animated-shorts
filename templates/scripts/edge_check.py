#!/usr/bin/env python3
"""Fail any shot where a picture is visibly cut off by its own edge.

  node scripts/figure_rects.mjs <story> out/rects.json        (from templates/explainer)
  python3 -E templates/scripts/edge_check.py out/rects.json [--public templates/explainer/public]

A still is keyed (alpha) or opaque (a plate). Wherever its subject touches the picture's border (the rack post, a torso
cut at the image edge, a plate's painted floor), that border must lie OUTSIDE the screen, or viewers see the subject
end in a hard line mid-frame (keeper short v1: the rack post ending in mid-air, a torso sliced at the top, the chalk
post stopping short). And a subject's FREE edges (not touching a border) must stay on screen in every frame: the
camera's drift, beats and punch-ins zoom in, and a picture framed with no margin loses a shoulder or a bar end mid-shot
(keeper short v1: the plate shot). Every frame of every shot is tested with the real camera (figure_rects.mjs), for
every source a figure can show (src, alt, every seq frame). Plates are opaque, so all four of their borders must stay
off screen. --allow SHOT:SIDE[,..] accepts a free edge that is meant to run off (a pillar running off the top).
"""
import argparse, json, os, sys
import numpy as np
from PIL import Image

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("rects")
ap.add_argument("--public", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "../explainer/public"))
ap.add_argument("--touch", type=float, default=0.004, help="fraction of a border that must be opaque to count as touching")
ap.add_argument("--tol", type=float, default=2.0, help="pixels of slack at the screen edge")
ap.add_argument("--fit", action="store_true", help="for every failing figure, search the nearest h / focusAt that passes")
ap.add_argument("--min-top", type=float, default=0.0, help="--fit: keep the subject's top at or below this fraction of H at scale 1 (e.g. 0.2 = under the tracker)")
ap.add_argument("--border", default="", help="subject ends that must stay off screen like a border, e.g. write:top (a post painted ending abruptly)")
ap.add_argument("--allow", default="", help="free edges meant to run off the screen, e.g. write:top,lighter:bottom")
a = ap.parse_args()

cache = {}
def borders(src):
    """-> which picture borders the subject touches, and the subject's bbox in 0..1."""
    if src in cache: return cache[src]
    im = Image.open(os.path.join(a.public, src))
    al = np.asarray(im.convert("RGBA"))[..., 3] > 128 if im.mode in ("RGBA", "LA", "P") else np.ones(im.size[::-1], bool)
    h, w = al.shape
    t = {"left": al[:, :2].any(1).mean(), "right": al[:, -2:].any(1).mean(), "top": al[:2].any(0).mean(), "bottom": al[-2:].any(0).mean()}
    ys, xs = np.where(al)
    bb = (xs.min() / w, ys.min() / h, (xs.max() + 1) / w, (ys.max() + 1) / h) if len(xs) else (0, 0, 1, 1)
    cache[src] = ({k for k, v in t.items() if v > a.touch}, bb)
    return cache[src]

def touches(r, src):
    t, bb = borders(src)
    return t | extra.get(r["shot"], set()), bb

def violations(r, rect, shot_allow):
    """-> (border frames on screen, free frames off screen) over all sources and frames for this rect."""
    L, T, bw, bh = rect; W, H = r["W"], r["H"]; n = 0
    for src in r["srcs"]:
        touch, bb = touches(r, src)
        for f, s, bx, by in r.get("cam") or [[0, 1, 0, 0]]:
            l, t, rr, b = s * L + bx, s * T + by, s * (L + bw) + bx, s * (T + bh) + by
            on = {"left": l > a.tol, "right": rr < W - a.tol, "top": t > a.tol, "bottom": b < H - a.tol}
            n += sum(on[side] for side in touch)
            sl, st, sr, sb = l + bb[0] * (rr - l), t + bb[1] * (b - t), l + bb[2] * (rr - l), t + bb[3] * (b - t)
            off = {"left": sl < -a.tol, "right": sr > W + a.tol, "top": st < -a.tol, "bottom": sb > H + a.tol}
            n += sum(v for side, v in off.items() if side not in touch and (r["shot"], side) not in shot_allow)
    return n

def fit(r, shot_allow):
    g = r["fit"]; W, H = r["W"], r["H"]; best = None
    src0 = r["srcs"][0]; _, bb0 = borders(src0)
    for k in [1 + i * 0.01 for i in range(-35, 36)]:
        h = g["h"] * k; hs = h * g["figH"] * H; bw = hs * g["aspect"]
        for dx in [i * 0.01 for i in range(-20, 21)]:
            for dy in [i * 0.01 for i in range(-15, 16)]:
                fa = (g["focusAt"][0] + dx, g["focusAt"][1] + dy)
                rect = (fa[0] * W - g["focus"][0] * bw, fa[1] * H - g["focus"][1] * hs, bw, hs)
                if a.min_top and "plates/" not in src0 and rect[1] + bb0[1] * hs < a.min_top * H and "top" not in borders(src0)[0]: continue
                cost = abs(k - 1) * 2 + abs(dx) + abs(dy)
                if best and cost >= best[0]: continue
                if violations(r, rect, shot_allow) == 0: best = (cost, round(h, 3), [round(fa[0], 3), round(fa[1], 3)])
    return best

rows = json.load(open(a.rects)); fails = 0
allow = {tuple(x.split(":")) for x in a.allow.split(",") if x}
extra = {}
for x in a.border.split(","):
    if x: sh, side = x.split(":"); extra.setdefault(sh, set()).add(side)
for r in rows:
    if "skip" in r: print(f"  skip {r['shot']}: {r['skip']}"); continue
    L, T, bw, bh = r["rect"]; W, H = r["W"], r["H"]
    cam = r.get("cam") or [[0, 1, 0, 0]]
    border_on, free_off = {}, {}
    for src in r["srcs"]:
        touch, bb = touches(r, src)
        for f, s, bx, by in cam:
            l, t, rr, b = s * L + bx, s * T + by, s * (L + bw) + bx, s * (T + bh) + by
            on = {"left": l > a.tol, "right": rr < W - a.tol, "top": t > a.tol, "bottom": b < H - a.tol}
            for side in touch:
                if on[side]: border_on.setdefault(side, set()).add(f)
            sl, st, sr, sb = l + bb[0] * (rr - l), t + bb[1] * (b - t), l + bb[2] * (rr - l), t + bb[3] * (b - t)
            off = {"left": sl < -a.tol, "right": sr > W + a.tol, "top": st < -a.tol, "bottom": sb > H + a.tol}
            for side, v in off.items():
                if v and side not in touch and (r["shot"], side) not in allow: free_off.setdefault(side, set()).add(f)
    tag = f"{r['shot']:<10} f{r['from']:<5} {os.path.basename(r['srcs'][0]):<24}"
    span = lambda fs: f"frames {min(fs)}-{max(fs)} of {r['dur']}"
    msgs = [f"its {s} edge shows ({span(v)})" for s, v in border_on.items()] + \
           [f"subject cut by the screen's {s} edge ({span(v)})" for s, v in free_off.items()]
    if msgs:
        fails += 1; print(f"FAIL {tag} " + "; ".join(msgs))
        if a.fit and "fit" in r:
            b = fit(r, allow)
            print(f"     fit: h {b[1]}, focusAt {b[2]} (was h {r['fit']['h']}, focusAt {r['fit']['focusAt']})" if b else "     fit: none in range; reduce the camera move for this shot")
    else: print(f"ok   {tag}")
print(f"{fails} figure(s) cut off" if fails else "ok: no picture is cut off in any frame")
sys.exit(1 if fails else 0)
