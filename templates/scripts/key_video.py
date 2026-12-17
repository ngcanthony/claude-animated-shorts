#!/usr/bin/env python3
"""Key a flat-green-background clip (Veo animations of the painted character stills) to a transparent WebM (VP9 + alpha).

  key_video.py in.mp4 out.webm --color [--fps 30]

Alpha = 1 - clip((g - max(r, b) - 12) / 231); with --color (use it for the painted art) every channel is un-mixed from
the green and despilled (green never above max(red, blue)), so skin and hair edges carry no green fringe. Video
The subject must stay inside the clip for the whole movement: the keyer fails (exit 2) if it touches an edge
other than --allow-edges (default bottom). Compression adds fringes and noise, so the alpha is lightly cleaned (small values to 0, near-1 values to 1). Frames
are resampled to --fps (the template runs at 30).
"""
import argparse, subprocess, sys, numpy as np


def probe(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                          "-of", "csv=p=0", path], capture_output=True, text=True).stdout.strip()
    w, h = map(int, out.split(","))
    return w, h


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("inp"); ap.add_argument("out"); ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--color", action="store_true", help="full-colour art: un-mix colour from the green and despill")
    ap.add_argument("--allow-edges", default="bottom",
                    help="edges the subject may touch (comma list of top,bottom,left,right; default bottom, for clips "
                         "framed from the knees or waist down to the frame edge). Touching any other edge fails.")
    a = ap.parse_args()
    w, h = probe(a.inp)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", a.inp, "-vf", f"fps={a.fps}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", str(a.fps),
                            "-i", "-", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "6M", "-auto-alt-ref", "0",
                            "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", a.out], stdin=subprocess.PIPE)
    n, size = 0, w * h * 3
    touch = {"top": [], "bottom": [], "left": [], "right": []}  # frames where the subject reaches each edge
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        f = np.frombuffer(buf, np.uint8).reshape(h, w, 3).astype(np.float32)
        r, g, b = f[..., 0], f[..., 1], f[..., 2]
        alpha = 1 - np.clip((g - np.maximum(r, b) - 12) / 231, 0, 1)
        alpha = np.where(alpha < 0.06, 0, np.where(alpha > 0.94, 1, alpha))
        e = 3  # a few rows/columns, more than ~0.5 % of the edge covered = the subject runs out of the clip there
        for side, strip, length in (("top", alpha[:e], w), ("bottom", alpha[-e:], w), ("left", alpha[:, :e], h), ("right", alpha[:, -e:], h)):
            if (strip > 0.5).any(axis=0 if side in ("top", "bottom") else 1).sum() > 0.005 * length:
                touch[side].append(n)
        if a.color:  # full-colour art: un-mix every channel from the green, then despill
            rgb = np.clip((f - (1 - alpha)[..., None] * np.array([0.0, 255.0, 0.0])) / np.maximum(alpha, 1e-3)[..., None], 0, 255)
            rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))
            rgba = np.dstack([rgb, alpha * 255]).astype(np.uint8)
        else:
            grey = np.clip(((r + b) / 2) / np.maximum(alpha, 1e-3), 0, 255)
            rgba = np.dstack([grey, grey, grey, alpha * 255]).astype(np.uint8)
        enc.stdin.write(rgba.tobytes()); n += 1
    enc.stdin.close(); enc.wait(); dec.wait()
    print(f"{a.out}: {n} frames @ {a.fps} fps, {w}x{h}, VP9 + alpha")
    allowed = {x.strip() for x in a.allow_edges.split(",") if x.strip()}
    bad = [side for side, fr in touch.items() if fr and side not in allowed]
    for side, fr in touch.items():
        if fr:
            print(f"  {'FAIL' if side in bad else 'ok  '}: subject touches the {side.upper()} edge in {len(fr)}/{n} frames "
                  f"(first at frame {fr[0]}){'' if side not in bad else ': cut off. Regenerate from a start still with room for the whole movement (space above the head for an overhead press). If it is equipment meant to run off the frame (a pull-up bar), pass --allow-edges and place the clip so that edge sits on the video edge.'}")
    if bad:
        sys.exit(2)


if __name__ == "__main__":
    main()
