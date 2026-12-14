#!/usr/bin/env python3
"""Key a flat-green-background clip (Veo animations of the ink stills) to a transparent WebM (VP9 + alpha).

  key_video.py in.mp4 out.webm [--fps 30] [--trim-end 0]

Same key as imagegen.py's chroma_key for greyscale ink art: alpha = 1 - clip((g - max(r, b) - 12) / 231), then the
grey is un-mixed from the green: grey = ((r + b) / 2) / alpha. Video compression adds green fringes and noise, so the
alpha is lightly cleaned (small values to 0, near-1 values to 1). Frames are resampled to --fps (the template runs at 30).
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
    a = ap.parse_args()
    w, h = probe(a.inp)
    dec = subprocess.Popen(["ffmpeg", "-v", "error", "-i", a.inp, "-vf", f"fps={a.fps}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"],
                           stdout=subprocess.PIPE)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgba", "-s", f"{w}x{h}", "-r", str(a.fps),
                            "-i", "-", "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "6M", "-auto-alt-ref", "0",
                            "-row-mt", "1", "-deadline", "good", "-cpu-used", "4", a.out], stdin=subprocess.PIPE)
    n, size = 0, w * h * 3
    while True:
        buf = dec.stdout.read(size)
        if len(buf) < size:
            break
        f = np.frombuffer(buf, np.uint8).reshape(h, w, 3).astype(np.float32)
        r, g, b = f[..., 0], f[..., 1], f[..., 2]
        alpha = 1 - np.clip((g - np.maximum(r, b) - 12) / 231, 0, 1)
        alpha = np.where(alpha < 0.06, 0, np.where(alpha > 0.94, 1, alpha))
        grey = np.clip(((r + b) / 2) / np.maximum(alpha, 1e-3), 0, 255)
        rgba = np.dstack([grey, grey, grey, alpha * 255]).astype(np.uint8)
        enc.stdin.write(rgba.tobytes()); n += 1
    enc.stdin.close(); enc.wait(); dec.wait()
    print(f"{a.out}: {n} frames @ {a.fps} fps, {w}x{h}, VP9 + alpha")


if __name__ == "__main__":
    main()
