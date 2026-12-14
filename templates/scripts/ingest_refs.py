# Turn a folder of reference reels into frame-by-frame study material for the analysis agents.
# Per reel: every frame decoded at 30 fps (540 px wide), hard cuts (luma-histogram jumps + motion spikes), shot lengths,
# per-frame luma / saturation / motion, the burned-in caption band, a 6-colour palette, and 2 s contact sheets
# (60 frames each, frame numbers burned in). Writes INDEX.md ranked by views when views.csv is given.
# Also: per-frame audio loudness (dBFS) and audio hits (onsets: whooshes, impacts, music drops).
# Usage: python3 -E scripts/ingest_refs.py <reels_dir> <out_dir> [views.csv] [--per 120] [--tw 150] [--only NN]
#   --per: frames per contact sheet (default 60 = 2 s), --tw: thumbnail width (default 180)
#   views.csv: file,views[,caption]   (file = name of the .mp4 inside reels_dir)
# Output: <out_dir>/NN_<stem>/{stats.json, sheets/sNN.jpg, keys/fNNNN.jpg}, <out_dir>/INDEX.md
import csv, json, os, subprocess, sys
import numpy as np
from PIL import Image, ImageDraw

argv = sys.argv[1:]
opt = {}
for key in ("--per", "--tw", "--only"):
    if key in argv:
        i = argv.index(key); opt[key] = argv[i + 1]; del argv[i:i + 2]
PER, TW = int(opt.get("--per", 60)), int(opt.get("--tw", 180))
COLS = 10 if PER <= 60 else 12
src, out = argv[0], argv[1]
views = {}
if len(argv) > 2:
    for r in csv.reader(open(argv[2])):
        if r and r[0] != "file":
            views[r[0]] = (int(r[1]), r[2] if len(r) > 2 else "")
files = sorted(f for f in os.listdir(src) if f.lower().endswith((".mp4", ".mov", ".webm")))
files.sort(key=lambda f: -views.get(f, (0, ""))[0])
W, FPS = 540, 30


def probe(p):
    r = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
                        "stream=width,height,r_frame_rate:format=duration", "-of", "json", p],
                       capture_output=True, text=True)
    j = json.loads(r.stdout)
    s = j["streams"][0]
    return s["width"], s["height"], s["r_frame_rate"], float(j["format"]["duration"])


def frames(p, h):
    cmd = ["ffmpeg", "-v", "error", "-i", p, "-vf", f"fps={FPS},scale={W}:{h}", "-f", "rawvideo", "-pix_fmt", "rgb24", "-"]
    pr = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    n = W * h * 3
    while True:
        b = pr.stdout.read(n)
        if len(b) < n:
            break
        yield np.frombuffer(b, np.uint8).reshape(h, W, 3)


def palette(px, k=6, it=12):
    px = px.reshape(-1, 3).astype(np.float32)[::37]
    c = px[np.linspace(0, len(px) - 1, k).astype(int)]
    for _ in range(it):
        lab = ((px[:, None] - c[None]) ** 2).sum(-1).argmin(1)
        c = np.array([px[lab == i].mean(0) if (lab == i).any() else c[i] for i in range(k)])
    share = np.bincount(lab, minlength=k) / len(lab)
    o = share.argsort()[::-1]
    return [("#%02x%02x%02x" % tuple(int(v) for v in c[i]), round(float(share[i]), 3)) for i in o]


def audio(p, n):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", p, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True)
    a = np.frombuffer(r.stdout, np.int16).astype(np.float32) / 32768
    if a.size == 0:
        return [], []
    hop = 16000 // FPS
    m = min(n, a.size // hop)
    rms = np.sqrt((a[:m * hop].reshape(m, hop) ** 2).mean(1) + 1e-10)
    db = 20 * np.log10(rms)
    hits = [i for i in range(6, m) if db[i] - db[i - 6:i].mean() > 6 and db[i] > -40 and db[i] >= db[i - 1]]
    hits = [h for j, h in enumerate(hits) if j == 0 or h - hits[j - 1] > 3]
    return [round(float(v), 1) for v in db], hits


def sheet(imgs, nums, path):
    tw = TW
    th = round(imgs[0].shape[0] * tw / W)
    rows = -(-PER // COLS)
    S = Image.new("RGB", (tw * COLS, th * rows), "black")
    d = ImageDraw.Draw(S)
    for i, (im, n) in enumerate(zip(imgs, nums)):
        x, y = (i % COLS) * tw, (i // COLS) * th
        S.paste(Image.fromarray(im).resize((tw, th)), (x, y))
        d.text((x + 3, y + 2), str(n), fill="yellow")
    S.save(path, quality=85)


os.makedirs(out, exist_ok=True)
index = []
for k, f in enumerate(files, 1):
    if "--only" in opt and k != int(opt["--only"]):
        continue
    p = os.path.join(src, f)
    w0, h0, rate, dur = probe(p)
    h = round(h0 * W / w0 / 2) * 2
    d = os.path.join(out, f"{k:02d}_{os.path.splitext(f)[0]}")
    os.makedirs(os.path.join(d, "sheets"), exist_ok=True)
    os.makedirs(os.path.join(d, "keys"), exist_ok=True)
    luma, sat, motion, hist_d, white_band = [], [], [], [], np.zeros(h)
    prev = prev_hist = None
    batch, nums, cuts, pal_px = [], [], [0], []
    for i, fr in enumerate(frames(p, h)):
        g = fr.astype(np.float32)
        y = 0.299 * g[..., 0] + 0.587 * g[..., 1] + 0.114 * g[..., 2]
        mx, mn = g.max(2), g.min(2)
        luma.append(float(y.mean()))
        sat.append(float(((mx - mn) / np.maximum(mx, 1)).mean()))
        hist = np.histogram(y, 32, (0, 256))[0] / y.size
        if prev is not None:
            motion.append(float(np.abs(y - prev).mean()))
            hd = float(np.abs(hist - prev_hist).sum())
            hist_d.append(hd)
            if hd > 0.5 and i - cuts[-1] >= 4:
                cuts.append(i)
                Image.fromarray(fr).save(os.path.join(d, "keys", f"f{i:04d}.jpg"), quality=90)
        else:
            Image.fromarray(fr).save(os.path.join(d, "keys", "f0000.jpg"), quality=90)
        # caption heuristic: rows with many near-white pixels next to near-black ones
        white = (mn > 225)
        dark = (mx < 40)
        white_band += (white & np.roll(dark, 3, 1)).mean(1)
        if i % 15 == 0:
            pal_px.append(fr[::8, ::8])
        prev, prev_hist = y, hist
        batch.append(fr); nums.append(i)
        if len(batch) == PER:
            sheet(batch, nums, os.path.join(d, "sheets", f"s{len(os.listdir(os.path.join(d, 'sheets'))) + 1:02d}.jpg"))
            batch, nums = [], []
    if batch:
        sheet(batch + [np.zeros_like(batch[0])] * (PER - len(batch)), nums + [""] * (PER - len(nums)),
              os.path.join(d, "sheets", f"s{len(os.listdir(os.path.join(d, 'sheets'))) + 1:02d}.jpg"))
    n = len(luma)
    adb, hits = audio(p, n)
    # second cut detector: motion spikes (histogram cuts under-detect on dark frames; this one finds whips/cuts but
    # can include fast graphic pops, so confirm on the sheets)
    mo = np.array(motion)
    cuts_m = [0]
    for i in range(len(mo)):
        nb = np.concatenate([mo[max(0, i - 8):i], mo[i + 1:i + 9]])
        if mo[i] > 6 and mo[i] > 3 * np.median(nb) + 1 and mo[i] == mo[max(0, i - 2):i + 3].max() and i + 1 - cuts_m[-1] >= 3:
            cuts_m.append(i + 1)
    shots = np.diff(cuts + [n]).tolist()
    band = white_band / max(n, 1)
    rows = np.where(band > band.max() * 0.4)[0] if band.max() > 0.002 else []
    st = {
        "file": f, "rank": k, "views": views.get(f, (None, ""))[0], "caption": views.get(f, (None, ""))[1],
        "source": f"{w0}x{h0} @ {rate}", "duration_s": round(dur, 2), "frames": n,
        "cuts": cuts, "shot_len_frames": shots, "cuts_motion": cuts_m,
        "shots_motion_mean_s": round(n / FPS / len(cuts_m), 2),
        "mean_shot_s": round(float(np.mean(shots)) / FPS, 2), "cuts_per_10s": round(len(cuts) / max(dur, 0.1) * 10, 2),
        "first_cut_s": round(cuts[1] / FPS, 2) if len(cuts) > 1 else None,
        "luma_mean": round(float(np.mean(luma)), 1), "sat_mean": round(float(np.mean(sat)), 3),
        "motion_mean": round(float(np.mean(motion)), 2) if motion else 0,
        "motion_first2s": round(float(np.mean(motion[:60])), 2) if motion else 0,
        "caption_band_pct": [round(rows[0] / h * 100), round(rows[-1] / h * 100)] if len(rows) else None,
        "audio_hits": hits, "sec_per_sheet": PER / FPS,
        "palette": palette(np.concatenate(pal_px)) if pal_px else [],
        "per_frame": {"luma": [round(v, 1) for v in luma], "sat": [round(v, 3) for v in sat],
                      "motion": [round(v, 2) for v in motion], "audio_db": adb},
    }
    json.dump(st, open(os.path.join(d, "stats.json"), "w"))
    index.append(st)
    print(f"{k:02d} {f}: {dur:.1f}s, {len(cuts)} shots, mean {st['mean_shot_s']}s, caption {st['caption_band_pct']}")

with open(os.path.join(out, "INDEX.md"), "w") as o:
    o.write("| # | file | views | dur s | shots | mean shot s | first cut s | motion 0-2s | luma | sat | caption band % | top colours |\n")
    o.write("|---|---|---|---|---|---|---|---|---|---|---|---|\n")
    for s in index:
        o.write(f"| {s['rank']:02d} | {s['file']} | {s['views'] or ''} | {s['duration_s']} | {len(s['cuts'])} | {s['mean_shot_s']} | "
                f"{s['first_cut_s']} | {s['motion_first2s']} | {s['luma_mean']} | {s['sat_mean']} | {s['caption_band_pct']} | "
                f"{' '.join(c for c, _ in s['palette'][:4])} |\n")
print(os.path.join(out, "INDEX.md"))
