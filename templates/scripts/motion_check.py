#!/usr/bin/env python3
"""Motion lint for a rendered explainer: find frozen stretches.

Decodes the video at 320x180 grey (ffmpeg), and calls a frame "moving" when more than 0.5 % of its pixels change by
more than 8 grey levels from the previous frame (above the compression-noise floor of the reference videos).
Warns on every static run longer than 15 frames, fails (exit 1) on any longer than 45 frames.
Targets from the reference analysis: <= 12 % static frames, median moving run >= 15 frames.

  python3 -E templates/scripts/motion_check.py out/video.mp4 [--warn 15] [--fail 45]
"""
import argparse
import subprocess
import sys

import numpy as np

W, H = 320, 180


def frames(path):
    p = subprocess.Popen(["ffmpeg", "-v", "error", "-i", path, "-vf", f"scale={W}:{H}", "-f", "rawvideo", "-pix_fmt", "gray", "-"],
                         stdout=subprocess.PIPE)
    n = W * H
    while True:
        b = p.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).astype(np.int16)
    p.wait()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("video")
    ap.add_argument("--warn", type=int, default=15)
    ap.add_argument("--fail", type=int, default=45)
    ap.add_argument("--fps", type=float, default=30.0)
    a = ap.parse_args()
    moving, prev = [], None
    for fr in frames(a.video):
        if prev is not None:
            moving.append(float((np.abs(fr - prev) > 8).mean()) > 0.005)
        prev = fr
    if not moving:
        sys.exit("no frames decoded")
    runs, mruns, start = [], [], 0
    for i in range(1, len(moving) + 1):
        if i == len(moving) or moving[i] != moving[start]:
            (mruns if moving[start] else runs).append((start + 1, i - start))
            start = i
    static = 1 - sum(moving) / len(moving)
    med = float(np.median([n for _, n in mruns])) if mruns else 0.0
    print(f"{len(moving) + 1} frames, static {static:.1%} (target <= 12 %), median moving run {med:.0f} f (target >= 15)")
    bad = 0
    for s, n in runs:
        if n > a.warn:
            lvl = "FAIL" if n > a.fail else "warn"
            bad += lvl == "FAIL"
            print(f"  {lvl}: frozen {n} f from frame {s} ({s / a.fps:.2f} s)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
