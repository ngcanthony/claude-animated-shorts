#!/usr/bin/env python3
"""Audio post for the Remotion explainer: voice chain + dark ambient bed + story-driven SFX + master + QA.

    python3 -E templates/scripts/explainer_mix.py \
        --voice templates/explainer/public/voice-shoulders/voice.wav \
        --events events_shoulders.json \
        [--video out/shoulders.mp4] --out-dir work/shoulders_audio [--out-mp4 shoulders_mixed.mp4]

events.json comes from `node templates/explainer/scripts/dump_events.mjs <story> events.json`.
words.json (next to voice.wav by default) drives the bed ducking and the hook-end detection.

Targets (compare/audio.md): master -14 LUFS integrated / -1 dBTP; bed ~25 LU under the VO, low-passed 2.5 kHz,
ducked 2.5 dB under speech, hard-muted for 12 frames after the hook and 8 frames before each chapter title
(chord change on the title hit); SFX peaks relative to the VO peak (whoosh -11, title hit -4.5, X thud -6,
ding -14, pop -17, tick -20, flick -14); density <= 7 SFX per 10 s with priority title > stamp > whip > pill > label.

Needs numpy, scipy, ffmpeg; reuses the DSP kit in templates/audio (dsp.py, instruments.py, sfx_gen.py).
"""
import argparse
import json
import os
import subprocess
import sys

import numpy as np
from scipy import ndimage, signal

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "..", "audio"))
from dsp import (SR, TAU, ns, tt, dbg, rng, lp, hp, bp, colored, phase, fades, pan, st, make_ir,  # noqa: E402
                 convolve_st, integrated, lra, true_peak, read_wav, write_wav)
import instruments as I  # noqa: E402
import sfx_gen as G  # noqa: E402

# ------------------------------------------------------------------------------------------------ knobs
# event kind -> (sound, level dB re VO peak, priority). Priority: 5 title > 4 stamp > 3 whip/flash/zoom > 2 pill/
# card/... > 1 label/counter/tick. Unknown overlay types fall back to DEFAULT_MAP.
LEVELS = {
    "whoosh": -11.0, "flash": -10.0, "zoom": -12.0,
    "slam": -4.5, "slam_small": -8.0, "thud": -6.0, "ding": -14.0, "pop": -17.0, "tick": -20.0, "flick": -14.0,
    "thud_soft": -10.0, "swish_soft": -18.0, "shimmer": -18.0, "crack": -10.0,
}
DEFAULT_MAP = ("tick", 1)
OVERLAY_MAP = {
    # existing types
    "label": ("tick", 1), "counter": ("counter", 1), "card": ("flick", 2), "lightbar": ("shimmer", 1),
    # new types (another agent is adding these); adjust freely
    "bignum": ("thud_soft", 2), "week": ("tick", 1), "stairs": ("tick", 1), "repbar": ("tick", 1),
    "graph": ("swish_soft", 1), "gauge": ("tick", 1), "mystery": ("pop", 2), "mystery_flipAt": ("flick", 2),
    "xcard": ("thud", 4), "recap": ("pop", 2), "arc": ("swish_soft", 1), "strike": ("crack", 2),
    "dumbbells": ("pop", 2), "callout": ("pop", 2),
}
SHOT_MAP = {"whip": ("whoosh", 3), "flash": ("flash", 3), "zoom": ("zoom", 3)}  # cut/start: nothing
IGNORE = {"chapter", "caption"}

VOICE_CHAIN = ("highpass=f=80,equalizer=f=300:t=q:w=1:g=-2.5,equalizer=f=3200:t=q:w=1.2:g=3,"
               "highshelf=f=6000:g={shelf},deesser=i=0.4,acompressor=threshold=-20dB:ratio=3:attack=5:release=80:makeup=4")

# A-minor-ish dark chords (MIDI), one per section (intro, then one per chapter title), cycling.
CHORDS = [("Am", [45, 52, 57, 60]), ("F", [41, 48, 53, 57]), ("Dm", [38, 45, 50, 53]), ("Em", [40, 47, 52, 55]),
          ("C", [36, 43, 48, 52]), ("G", [43, 50, 55, 59]), ("Am", [45, 52, 57, 64]), ("E", [40, 47, 52, 56])]


def log(*a):
    print(*a, flush=True)


def ff(args, **kw):
    return subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-y", "-v", "error"] + args, check=True, **kw)


def decode(path, ch=1):
    p = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-i", path, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"],
                       check=True, stdout=subprocess.PIPE)
    x = np.frombuffer(p.stdout, np.float32).astype(np.float64)
    return x.reshape(-1, ch).T if ch > 1 else x


def m2f(m):
    return 440.0 * 2 ** ((m - 69) / 12.0)


def norm_peak(x):
    return x / (np.abs(x).max() + 1e-12)


# ------------------------------------------------------------------------------------------------ voice
def process_voice(path, n, shelf=7.0):
    v = decode(path, 1)
    L = integrated(v)
    pre = -18.0 - L  # put the compressor threshold at a consistent place in the speech
    p = subprocess.run(["ffmpeg", "-v", "error", "-nostdin", "-f", "f32le", "-ar", str(SR), "-ac", "1", "-i", "-",
                        "-af", VOICE_CHAIN.format(shelf=shelf), "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"],
                       input=(v * dbg(pre)).astype(np.float32).tobytes(), check=True, stdout=subprocess.PIPE)
    y = np.frombuffer(p.stdout, np.float32).astype(np.float64)
    out = np.zeros(n)
    out[: min(n, len(y))] = y[:n]
    raw = np.zeros(n)
    raw[: min(n, len(v))] = v[:n]
    return out, raw


def speech_spans(words, merge=0.3):
    sp = []
    for w in words:
        s, e = float(w["start"]), float(w["end"])
        if sp and s - sp[-1][1] < merge:
            sp[-1][1] = max(sp[-1][1], e)
        else:
            sp.append([s, e])
    return sp


def env_follow(target, att, rel, ctrl=1000):
    ka, kr = 1 - np.exp(-1 / (att * ctrl)), 1 - np.exp(-1 / (rel * ctrl))
    out = np.empty(len(target))
    e = 0.0
    for i, tg in enumerate(target):
        e += (tg - e) * (ka if tg > e else kr)
        out[i] = e
    return out


# ------------------------------------------------------------------------------------------------ bed
def synth_pad_section(notes, dur, r, sr_low=12000, att=0.25, rel=1.2):
    """dark pad at a low sample rate: 3 detuned band-limited saw voices per note + a sub sine on the root."""
    n = int((dur + rel) * sr_low)
    t = np.arange(n) / sr_low
    out = np.zeros((2, n))
    warm = 520.0
    for j, m in enumerate(notes):
        f = m2f(m)
        for dc, pn in [(-8.0, -0.7), (0.0, 0.0), (8.0, 0.7)]:
            cents = dc + 4 * np.sin(TAU * r.uniform(0.07, 0.25) * t + r.uniform(0, TAU))
            ph = TAU * np.cumsum(f * 2 ** (cents / 1200)) / sr_low
            K = max(1, int(min(24, 2400 / f)))
            y = np.zeros(n)
            for k in range(1, K + 1):
                y += (1 / k) / (1 + (k * f / warm) ** 2) * np.sin(k * ph + r.uniform(0, TAU))
            # slow per-voice swell so the pad breathes (+-2 dB, 8-20 s periods)
            y *= 1 + 0.12 * np.sin(TAU * r.uniform(0.05, 0.12) * t + r.uniform(0, TAU))
            th = (pn + 1) * np.pi / 4
            out[0] += y * np.cos(th)
            out[1] += y * np.sin(th)
    root = m2f(min(notes))
    while root > 60:
        root /= 2
    sub = 0.9 * np.sin(TAU * root * t) + 0.25 * np.sin(TAU * 2 * root * t + 1.0)
    out += sub[None, :] * 1.2
    air = colored(n, r, 1.0)
    air = signal.sosfilt(signal.butter(2, [250 / (sr_low / 2), 1400 / (sr_low / 2)], "band", output="sos"), air)
    out += 0.06 * np.stack([air, np.roll(air, 977)])
    env = np.ones(n)
    a = int(att * sr_low)
    env[:a] = np.linspace(0, 1, a) ** 1.5
    d = int(dur * sr_low)
    env[d:] *= np.linspace(1, 0, n - d) ** 2
    return out * env[None, :]


def render_bed(n, sections, seed):
    """sections: [(start_s, end_s, chord_index)] -> stereo bed (2, n) at 48 kHz, unscaled"""
    sr_low = 12000
    r = rng(seed)
    nl = int(n / SR * sr_low) + sr_low
    low = np.zeros((2, nl))
    for a, b, ci in sections:
        name, notes = CHORDS[ci % len(CHORDS)]
        y = synth_pad_section(notes, b - a, r, sr_low)
        i = int(a * sr_low)
        e = min(nl, i + y.shape[1])
        low[:, i:e] += y[:, : e - i]
    low = signal.sosfilt(signal.butter(4, 2500 / (sr_low / 2), output="sos"), low, axis=-1)
    up = signal.resample_poly(low, 4, 1, axis=-1)[:, :n]
    if up.shape[1] < n:
        up = np.pad(up, ((0, 0), (0, n - up.shape[1])))
    wet = convolve_st(up.mean(0), make_ir(2.6, seed + 1, hf=1.4))
    bed = up * 0.75 + wet * 0.5
    return lp(bed, 2500, 2)


def level_bed(bed, amount=0.8, win=0.5, max_db=8.0):
    """slow leveler: keep the bed flat (refs: pause level IQR only +-2-3 dB), so pauses never dip into near-silence"""
    ms = ndimage.uniform_filter1d((bed ** 2).mean(0), ns(win), mode="nearest")
    env = np.sqrt(ms) + 1e-9
    ref = np.median(env[env > 1e-6]) if np.any(env > 1e-6) else 1.0
    g = np.clip((ref / env) ** amount, dbg(-max_db), dbg(max_db))
    g = ndimage.uniform_filter1d(g, ns(0.2), mode="nearest")
    return bed * g[None, :]


def load_bed_file(path, n):
    x = decode(path, 2)
    if x.shape[1] == 0:
        raise SystemExit(f"empty bed file {path}")
    reps = int(np.ceil(n / x.shape[1]))
    if reps > 1:  # loop with a 1 s crossfade
        xf = min(ns(1.0), x.shape[1] // 4)
        seg = x.copy()
        out = seg
        for _ in range(reps):
            ramp_ = np.linspace(0, 1, xf)
            tail = out[:, -xf:] * (1 - ramp_) + seg[:, :xf] * ramp_
            out = np.concatenate([out[:, :-xf], tail, seg[:, xf:]], axis=1)
            if out.shape[1] >= n:
                break
        x = out
    return x[:, :n]


# ------------------------------------------------------------------------------------------------ SFX
def sfx_whoosh(r, peak_t=0.18, dur=0.30, f_lo=350, f_hi=2200, air=0.15):
    y = G.whoosh(dur, r, peak=peak_t, f_lo=f_lo, f_hi=f_hi, width=0.8, tail=0.07, air=air)
    nn = len(y)
    p = np.linspace(0.35, -0.35, nn)  # whip moves the picture to the left: sweep right -> left
    th = (p + 1) * np.pi / 4
    return np.stack([y * np.cos(th), y * np.sin(th)]) * np.sqrt(2), peak_t


def sfx_flash(r):
    rev = I.cymbal(0.8, r, dur=0.6, bright=0.6)[::-1][-ns(0.30):]
    rev *= np.linspace(0, 1, len(rev)) ** 2
    hit = lp(r.standard_normal(ns(0.15)), 900) * np.exp(-tt(0.15) / 0.03)
    y = np.concatenate([rev, hit * 0.6])
    return y, 0.30


def sfx_zoom(r):
    y, _ = sfx_whoosh(r, peak_t=0.28, dur=0.40, f_lo=150, f_hi=600, air=0.03)
    return y, 0.28


def sfx_riser(r, dur=0.7):
    t = tt(dur)
    u = t / dur
    nz = colored(len(t), r, 0.5)
    fc = lambda T: 300 + 3500 * np.interp(T, t, u) ** 2
    y = G.shape(nz, lambda T, F: np.exp(-0.5 * (np.log2(np.maximum(F[:, None], 20) / fc(T)[None, :]) / 0.6) ** 2), 1024, 256)
    y = y / (np.abs(y).max() + 1e-12)
    sweep = np.sin(phase(200 * (6.0 ** u))) * 0.5
    env = dbg(-6 * (1 - u)) * np.minimum(1, t / 0.15)   # -14 -> -8 dB re VO peak once scaled to -8
    return (y * 0.8 + sweep) * env


def sfx_slam(r, big=True):
    d = 0.6
    t = tt(d)
    f0 = 50.0 if big else 70.0
    sub = np.sin(phase(f0 * (1 + 0.6 * np.exp(-t / 0.04)))) * np.exp(-t / (0.22 if big else 0.12))
    body = lp(r.standard_normal(len(t)), 330, 2) * np.exp(-t / 0.05) * 0.8
    crack = bp(r.standard_normal(len(t)), 1500, 9000, 2) * np.exp(-t / 0.008) * 0.9
    crack[ns(0.03):] *= np.exp(-np.arange(len(t) - ns(0.03)) / ns(0.004))
    y = sub * (1.0 if big else 0.7) + body + crack
    return fades(y, 0.0005, 0.08), 0.0


def sfx_thud(r, soft=False):
    d = 0.25
    t = tt(d)
    th = np.sin(phase(100 * (1 + 0.5 * np.exp(-t / 0.015)))) * np.exp(-t / 0.05)
    th += lp(r.standard_normal(len(t)), 300) * np.exp(-t / 0.03) * 0.6
    crack = hp(r.standard_normal(len(t)), 2000) * np.exp(-t / 0.004) * (0.25 if soft else 0.5)
    return fades(th + crack, 0.0005, 0.04), 0.0


def sfx_crack(r):
    return G.wood_crack(r)[: ns(0.25)] * np.exp(-tt(0.25) / 0.08), 0.0


def sfx_ding(r):
    y = I.glock(m2f(88), 0.7, r, dur=0.6) + 0.5 * I.glock(m2f(95), 0.5, r, dur=0.6)  # E6 + B6 ~1.3/2.0 kHz
    return y, 0.0


def sfx_pop(r):
    d = 0.06
    t = tt(d)
    f = 1800 * (1 + 0.5 * np.exp(-t / 0.006))
    y = np.sin(phase(f)) * np.exp(-t / 0.012) + bp(r.standard_normal(len(t)), 1000, 3000, 1) * np.exp(-t / 0.003) * 0.4
    return fades(y, 0.0003, 0.01), 0.0


def sfx_tick(r, f=2600.0):
    d = 0.03
    t = tt(d)
    y = np.sin(TAU * f * t) * np.exp(-t / 0.005) + hp(r.standard_normal(len(t)), 3000) * np.exp(-t / 0.001) * 0.4
    return fades(y, 0.0002, 0.005), 0.0


def sfx_flick(r):
    y = I.brush(0.8, r, dur=0.16, swish=True)
    y += bp(r.standard_normal(len(y)), 2500, 7000, 1) * np.exp(-tt(0.16) / 0.01) * 0.3   # paper snap at the start
    return fades(y, 0.002, 0.03), 0.08


def sfx_swish_soft(r):
    y, _ = sfx_whoosh(r, peak_t=0.12, dur=0.25, f_lo=500, f_hi=1800, air=0.05)
    return y, 0.12


def sfx_shimmer(r):
    y = I.triangle(0.5, r, dur=0.5, f=2100.0) * np.linspace(1, 0.2, ns(0.5))
    return y, 0.0


SYNTH = {"whoosh": sfx_whoosh, "flash": sfx_flash, "zoom": sfx_zoom, "pop": sfx_pop, "tick": sfx_tick,
         "flick": sfx_flick, "ding": sfx_ding, "thud": sfx_thud, "thud_soft": lambda r: sfx_thud(r, True),
         "crack": sfx_crack, "swish_soft": sfx_swish_soft, "shimmer": sfx_shimmer}


def classify(ev, fps):
    """event -> list of (time_s, sound, priority, label) or [] ; frame semantics per Explainer/Overlays.tsx"""
    k, d, f = ev["kind"], ev.get("detail", {}), ev["frame"]
    t = f / fps
    if k in IGNORE:
        return []
    if k == "shot":
        m = SHOT_MAP.get(d.get("in"))
        return [(t, m[0], m[1], f"shot:{d.get('in')}")] if m else []
    if k == "title":
        land = t + 4 / fps  # titleIn has 5 frames; frame 4 is the landing
        return [(land, "slam" if d.get("big") else "slam_small", 5, "title")]
    if k == "stamp":
        mark = d.get("mark")
        land = t + (3 if mark == "x" else 2) / fps
        return [(land, {"x": "thud", "check": "ding"}.get(mark, "pop"), 4, f"stamp:{mark}")]
    if k == "pill":
        return [(t, "ding" if d.get("tone") == "good" else "pop", 2, f"pill:{d.get('tone')}")]
    m = OVERLAY_MAP.get(k, DEFAULT_MAP)
    return [(t, m[0], m[1], k)]


def counter_ticks(d, t0, fps):
    a, b, frames = d.get("from", 0), d.get("to", 0), max(1, d.get("frames", 1))
    out, last, lastf = [], None, -99
    for fr in range(0, frames + 1):
        v = round(a + (b - a) * min(1, fr / frames))
        if v != last and (fr - lastf >= 2 or fr == frames):
            out.append((t0 + fr / fps, v == round(b)))
            last, lastf = v, fr
    return out


def select_events(cands, max_per_10s, min_gap=0.15, label_clear=0.5):
    """collision (150 ms, keep higher priority), label suppression near pills/stamps/titles, 10 s density cap"""
    keep = []
    for c in sorted(cands, key=lambda c: (-c["prio"], c["t"])):
        if any(abs(c["t"] - k["t"]) < min_gap for k in keep):
            c["drop"] = "collision"
            continue
        if c["prio"] == 1 and any(abs(c["t"] - k["t"]) < label_clear and k["prio"] >= 2 for k in keep):
            c["drop"] = "near-bigger"
            continue
        ts = sorted(k["t"] for k in keep)
        starts = [c["t"] - 10] + [x for x in ts if c["t"] - 10 <= x <= c["t"]]
        if any(sum(1 for x in ts if s <= x <= s + 10) + 1 > max_per_10s for s in starts):
            c["drop"] = "density"
            continue
        keep.append(c)
    return sorted(keep, key=lambda c: c["t"])


def thin_to(keep, dur, target_per_10s):
    """drop lowest-priority events (most crowded first) until the average density reaches the target"""
    keep = list(keep)
    while keep and 10 * len(keep) / dur > target_per_10s:
        lo = min(c["prio"] for c in keep)
        if lo >= 3:
            break
        ts = np.array([c["t"] for c in keep])
        best, bi = None, None
        for i, c in enumerate(keep):
            if c["prio"] != lo:
                continue
            dmin = np.min(np.abs(np.delete(ts, i) - c["t"])) if len(ts) > 1 else 1e9
            if best is None or dmin < best:
                best, bi = dmin, i
        keep[bi]["drop"] = "thin"
        keep.pop(bi)
    return keep


# ------------------------------------------------------------------------------------------------ master
def limiter(x, ceil_db, look=0.003, rel=0.08):
    """4x-oversampled peak detect, look-ahead min, block-rate release, smoothing (vectorised; ~1 ms blocks)"""
    c = dbg(ceil_db)
    n = x.shape[1]
    up = np.abs(signal.resample_poly(x, 4, 1, axis=-1)).max(0)
    pk = np.pad(up, (0, max(0, 4 * n - len(up))))[: 4 * n].reshape(n, 4).max(1)
    gr = np.minimum(1.0, c / np.maximum(pk, 1e-12))
    La = max(1, ns(look))
    g1 = ndimage.minimum_filter1d(gr, 2 * La + 1, mode="nearest")
    B = 48
    nb = int(np.ceil(n / B))
    gb = np.pad(g1, (0, nb * B - n), constant_values=1.0).reshape(nb, B).min(1)
    kr = 1 - np.exp(-B / (rel * SR))
    out = np.empty(nb)
    g = 1.0
    for i in range(nb):
        g = min(gb[i], g + (1 - g) * kr)
        out[i] = g
    g2 = np.repeat(out, B)[:n]
    g3 = ndimage.uniform_filter1d(ndimage.minimum_filter1d(g2, 2 * B + 1), 2 * B + 1, mode="nearest")
    g3 = np.minimum(g3, g1)
    return x * g3[None, :], g3


def master(x, target, tp):
    g_db = target - integrated(x)
    y = x
    for _ in range(6):
        y, gr = limiter(x * dbg(g_db), tp - 0.3)
        err = target - integrated(y)
        if abs(err) < 0.05:
            break
        g_db += err
    return y, g_db, gr


# ------------------------------------------------------------------------------------------------ QA
def frame_db(x, fps):
    m = st(x).mean(0)
    hop = int(round(SR / fps))
    nfr = len(m) // hop
    f = m[: nfr * hop].reshape(nfr, hop)
    mabs = 20 * np.log10(np.abs(f).mean(1) + 1e-12)
    rms = 20 * np.log10(np.sqrt((f ** 2).mean(1)) + 1e-12)
    return mabs, rms


def band_share(x, lo, hi):
    f, P = signal.welch(x, SR, nperseg=4096)
    tot = P[(f >= 50) & (f <= 16000)].sum()
    return 10 * np.log10(P[(f >= lo) & (f <= hi)].sum() / tot)


def ebur(path):
    p = subprocess.run(["ffmpeg", "-hide_banner", "-nostdin", "-i", path, "-map", "0:a:0", "-af", "ebur128=peak=true",
                        "-f", "null", "-"], stderr=subprocess.PIPE, text=True)
    s = p.stderr[p.stderr.rfind("Summary:"):]
    get = lambda key: float(s.split(key)[1].split()[0])
    try:
        return {"I": get("I:"), "LRA": get("LRA:"), "TP": get("Peak:")}
    except Exception:
        return {}


def draw_png(path, mix, vo, bed, sfx, kept, fps, title_t, words_spans):
    from PIL import Image, ImageDraw
    W, H = 1800, 980
    img = Image.new("RGB", (W, H), (12, 12, 16))
    d = ImageDraw.Draw(img)
    n = mix.shape[1]
    dur = n / SR
    # 1) whole-file waveform (min/max per column) with stems' short-term levels
    m = mix.mean(0)
    cols = np.array_split(m, W)
    y0, h = 20, 180
    for i, c in enumerate(cols):
        a, b = c.min(), c.max()
        d.line([(i, y0 + h / 2 - b * h / 2), (i, y0 + h / 2 - a * h / 2)], fill=(150, 170, 200))
    for k in kept:
        xpx = int(k["t"] / dur * W)
        col = {5: (255, 80, 80), 4: (255, 170, 60), 3: (90, 200, 255), 2: (120, 230, 120), 1: (150, 150, 150)}[k["prio"]]
        d.line([(xpx, y0 + h + 2), (xpx, y0 + h + 12)], fill=col)
    d.text((5, 2), "mix waveform (whole file) + SFX markers (red title, orange stamp, blue whip, green pill/card, grey tick)", fill=(220, 220, 220))
    # 2) level lanes in dB (10 ms rms): mix white, voice yellow, bed blue, sfx red
    y1, h1 = 240, 220
    def lane(sig, color):
        s = st(sig).mean(0)
        hop = len(s) // W
        f = s[: hop * W].reshape(W, hop)
        db = 20 * np.log10(np.sqrt((f ** 2).mean(1)) + 1e-9)
        pts = [(i, y1 + (-db[i]) / 90 * h1) for i in range(W)]
        d.line(pts, fill=color)
    for g in (0, -14, -30, -45, -60, -90):
        yy = y1 + (-g) / 90 * h1
        d.line([(0, yy), (W, yy)], fill=(40, 40, 50))
        d.text((2, yy - 11), f"{g}", fill=(110, 110, 120))
    lane(bed, (80, 140, 255))
    lane(sfx, (255, 90, 90))
    lane(vo, (240, 210, 80))
    d.text((40, y1 - 16), "RMS per column dBFS: voice yellow / bed blue / sfx red (full length)", fill=(220, 220, 220))
    # 3) spectrogram of 14 s around the first chapter title, with markers
    a = max(0.0, title_t - 7)
    b = min(dur, a + 14)
    seg = m[ns(a): ns(b)]
    f, tq, S = signal.spectrogram(seg, SR, nperseg=2048, noverlap=2048 - 480)
    sel = f <= 12000
    Sdb = 10 * np.log10(S[sel] + 1e-14)
    Sdb = np.clip((Sdb - (Sdb.max() - 90)) / 90, 0, 1)
    im = (Sdb[::-1] * 255).astype(np.uint8)
    spec = Image.fromarray(im).resize((W, 440))
    cm = np.stack([np.clip(np.asarray(spec) * 1.0, 0, 255),
                   np.clip(np.asarray(spec) * 0.8, 0, 255), np.clip(255 - np.asarray(spec) * 0.6, 0, 255) * (np.asarray(spec) > 10)], -1)
    img.paste(Image.fromarray(cm.astype(np.uint8)), (0, 520))
    for k in kept:
        if a <= k["t"] <= b:
            xpx = int((k["t"] - a) / (b - a) * W)
            d.line([(xpx, 515), (xpx, 525)], fill=(255, 255, 255))
            d.text((xpx + 2, 500), k["sound"], fill=(255, 255, 255))
    for s0, s1 in words_spans:
        if s1 >= a and s0 <= b:
            d.line([(int((max(s0, a) - a) / (b - a) * W), 965), (int((min(s1, b) - a) / (b - a) * W), 965)], fill=(240, 210, 80), width=4)
    d.text((5, 470), f"spectrogram 0-12 kHz, {a:.1f}-{b:.1f} s (first chapter title at {title_t:.2f} s); yellow bar = speech", fill=(220, 220, 220))
    img.save(path)


# ------------------------------------------------------------------------------------------------ main
def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--voice", required=True)
    ap.add_argument("--events", required=True)
    ap.add_argument("--words", help="words.json (default: next to voice.wav)")
    ap.add_argument("--video", help="Remotion render to mux the new audio onto (video stream copied)")
    ap.add_argument("--out-dir", required=True)
    ap.add_argument("--out-mp4", help="muxed output (default <out-dir>/mixed.mp4 when --video is given)")
    ap.add_argument("--target-lufs", type=float, default=-14.0)
    ap.add_argument("--tp", type=float, default=-1.0, help="true-peak ceiling dBTP")
    ap.add_argument("--bed-file", help="use this music file as the bed (looped/trimmed) instead of the synth pad")
    ap.add_argument("--bed-db", type=float, default=-22.5,
                    help="bed loudness in VO pauses re voice loudness, LU (minus --duck-db under speech = ~-25.5)")
    ap.add_argument("--duck-db", type=float, default=-3.0, help="bed duck under speech")
    ap.add_argument("--hook-end", type=int, help="frame where the hook ends (default: auto from captions + words)")
    ap.add_argument("--hook-mute", type=int, default=12, help="frames of hard bed mute after the hook (6-20)")
    ap.add_argument("--title-mute", type=int, default=8, help="frames of bed mute before each chapter title hit (3-14)")
    ap.add_argument("--shelf-db", type=float, default=7.0, help="voice high shelf @6 kHz (air)")
    ap.add_argument("--sfx-db", type=float, default=0.0, help="global SFX trim")
    ap.add_argument("--max-per-10s", type=int, default=7, help="hard cap in any 10 s window")
    ap.add_argument("--target-per-10s", type=float, default=4.0, help="average density; ticks then pops are thinned")
    ap.add_argument("--no-sfx", action="store_true")
    ap.add_argument("--no-bed", action="store_true")
    ap.add_argument("--floor-db", type=float, default=-84.0, help="room-tone floor so no digital zeros remain")
    ap.add_argument("--seed", type=int, default=7)
    ap.add_argument("--stems", action="store_true", help="also write voice/bed/sfx stems")
    A = ap.parse_args()

    os.makedirs(A.out_dir, exist_ok=True)
    E = json.load(open(A.events))
    fps = E.get("fps", 30)
    dur = E["frames"] / fps
    n = ns(dur)
    words_path = A.words or os.path.join(os.path.dirname(os.path.abspath(A.voice)), "words.json")
    words = json.load(open(words_path)) if os.path.exists(words_path) else []
    spans = speech_spans(words)
    log(f"story {E.get('story')}: {E['frames']} frames @{fps} = {dur:.2f} s, {len(E['events'])} events, {len(words)} words")

    # ---------------- voice
    vo, vraw = process_voice(A.voice, n, A.shelf_db)
    L_vo = integrated(vo)
    log(f"voice: raw {integrated(vraw):.1f} LUFS -> chain {L_vo:.1f} LUFS")
    vo = st(vo)
    # VO reference peak: 99th pct of 30 ms block peaks inside speech
    blk = ns(0.03)
    bp_ = np.abs(vo[0][: (n // blk) * blk]).reshape(-1, blk).max(1)
    vo_ref = np.percentile(bp_[bp_ > dbg(-40) * bp_.max()], 99)

    # ---------------- structure: hook end, chapter title hits
    evs = E["events"]
    chap = [e for e in evs if e["kind"] == "chapter"]
    titles = [e for e in evs if e["kind"] == "title"]
    hits = []
    for c in chap:
        tl = [t for t in titles if c["frame"] - 2 <= t["frame"] <= c["frame"] + 30]
        hits.append((tl[0]["frame"] + 4) / fps if tl else c["frame"] / fps)
    if A.hook_end is not None:
        hook_t = A.hook_end / fps
    else:
        caps = [e for e in evs if e["kind"] == "caption"]
        end_f = None
        for i, cpt in enumerate(caps):
            out = cpt["detail"].get("out", cpt["frame"])
            nxt = caps[i + 1]["frame"] if i + 1 < len(caps) else 1e9
            if nxt - out > 2 * fps:
                end_f = out
                break
        # hook = first caption block, capped to the first 25 s; the mute starts in the next VO gap >= 0.2 s
        lim = min((end_f or 6 * fps) / fps, 25.0)
        hook_t = None
        for (s0, e0), (s1, _) in zip(spans, spans[1:]):
            if e0 >= min(lim, hits[0] - 1.0 if hits else lim) - 6 and s1 - e0 >= 0.2 and e0 <= lim + 3:
                hook_t = e0
                if e0 >= lim - 1.5:
                    break
        hook_t = hook_t if hook_t is not None else lim
    log(f"hook end {hook_t:.2f} s (frame {hook_t * fps:.0f}); chapter title hits: " + ", ".join(f"{h:.2f}" for h in hits))

    # ---------------- bed
    ctrl = 1000
    nc = int(dur * ctrl) + 2
    tc = np.arange(nc) / ctrl
    gain_db = np.zeros(nc)
    va = np.zeros(nc)
    for s, e in spans:
        va[max(0, int((s - 0.08) * ctrl)): int((e + 0.12) * ctrl)] = 1
    gain_db += A.duck_db * env_follow(va, 0.07, 0.45, ctrl)
    mute = np.zeros(nc, bool)
    mutes = [(h - A.title_mute / fps, h) for h in hits]
    if not any(-0.5 <= h - hook_t < 1.5 for h in hits):  # a chapter title right after the hook has its own drop
        mutes = [(hook_t, hook_t + A.hook_mute / fps)] + mutes
    for a, b in mutes:
        mute[int(a * ctrl): int(b * ctrl)] = True
    if A.bed_file:
        bed = load_bed_file(A.bed_file, n)
        bed = lp(bed, 6000, 2)
        bed_kind = f"file {os.path.basename(A.bed_file)}"
    else:
        bounds = [0.0] + hits + [dur]
        sections = [(bounds[i], bounds[i + 1], i) for i in range(len(bounds) - 1)]
        bed = render_bed(n, sections, A.seed)
        bed_kind = "synth pad " + " ".join(CHORDS[i % len(CHORDS)][0] for i in range(len(sections)))
    bed = level_bed(bed)
    L_bed = integrated(bed)
    bed *= dbg(L_vo + A.bed_db - L_bed)
    # X stamps: duck the bed -10 dB for 300 ms after
    stamps_x = [(e["frame"] + 3) / fps for e in evs if e["kind"] == "stamp" and e["detail"].get("mark") == "x"]
    for t0 in stamps_x:
        sel = (tc >= t0) & (tc < t0 + 0.3)
        gain_db[sel] = np.minimum(gain_db[sel], -10)
    g = dbg(gain_db)
    g[mute] = 0.0
    g = ndimage.uniform_filter1d(g, 12, mode="nearest")  # 12 ms ramps: no clicks on mutes
    g[mute] = np.minimum(g[mute], 0.0)
    g *= np.clip((dur - tc) / 1.5, 0, 1) * np.clip(tc / 0.05, 0, 1)  # 1.5 s fade at the end
    bed_gain = np.interp(np.arange(n) / SR, tc, g)
    if A.no_bed:
        bed_gain *= 0
    bed = bed * bed_gain[None, :]

    # ---------------- SFX
    cands = []
    for ev in evs:
        for t, snd, prio, lab in classify(ev, fps):
            c = {"t": t, "sound": snd, "prio": prio, "label": lab, "frame": ev["frame"]}
            if snd == "counter":
                c["ticks"] = counter_ticks(ev["detail"], t, fps)
            cands.append(c)
    kept = thin_to(select_events(cands, A.max_per_10s), dur, A.target_per_10s)
    sfx = np.zeros((2, n))
    r = rng(A.seed + 100)
    cache_tick = {}
    titles_t = []
    for c in kept:
        snd = c["sound"]
        if snd == "counter":
            for i, (tk, final) in enumerate(c["ticks"]):
                y, off = (sfx_ding(r) if final else sfx_tick(r, 2600 if i % 2 == 0 else 2150))
                y = norm_peak(st(y)) * dbg(LEVELS["tick"] + A.sfx_db) * vo_ref
                G_place(sfx, y, tk - off)
            continue
        if snd in ("slam", "slam_small"):
            big = snd == "slam"
            y, off = sfx_slam(r, big)
            y = norm_peak(y) * dbg(LEVELS[snd] + A.sfx_db) * vo_ref
            G_place(sfx, st(y), c["t"] - off)
            if big:
                rz = sfx_riser(r)
                rz = norm_peak(rz) * dbg(-8 + A.sfx_db) * vo_ref
                G_place(sfx, st(rz), c["t"] - len(rz) / SR)
            titles_t.append(c["t"])
            continue
        y, off = SYNTH[snd](r)
        y = norm_peak(st(y)) * dbg(LEVELS[snd] + A.sfx_db) * vo_ref
        G_place(sfx, y, c["t"] - off)
    if A.no_sfx:
        sfx *= 0

    # ---------------- mix + master
    floor = st(colored(n, rng(A.seed + 5), 1.0)) * dbg(A.floor_db)
    mix = vo + bed + sfx + floor
    out, g_db, gr = master(mix, A.target_lufs, A.tp)
    k = dbg(g_db)
    vo_m, bed_m, sfx_m = vo * k, bed * k, sfx * k
    wav = os.path.join(A.out_dir, "mix.wav")
    write_wav(wav, out, 24)
    if A.stems:
        for nm, x in (("voice", vo_m), ("bed", bed_m), ("sfx", sfx_m)):
            write_wav(os.path.join(A.out_dir, f"stem_{nm}.wav"), x, 24)
    json.dump([{k_: v for k_, v in c.items() if k_ != "ticks"} for c in kept], open(os.path.join(A.out_dir, "sfx_cues.json"), "w"), indent=1)

    mp4 = None
    if A.video:
        mp4 = A.out_mp4 or os.path.join(A.out_dir, "mixed.mp4")
        ff(["-i", A.video, "-i", wav, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
            "-ar", str(SR), "-t", f"{dur:.3f}", "-movflags", "+faststart", mp4])

    # ---------------- QA
    log("\n================ QA ================")
    log(f"bed: {bed_kind}; master gain {g_db:+.2f} dB; limiter max GR {-20 * np.log10(gr.min()):.2f} dB, "
        f"active on {100 * (gr < 0.999).mean():.2f} % of samples")
    I_ = integrated(out)
    tp_ = true_peak(out)
    log(f"integrated loudness  {I_:.2f} LUFS (target {A.target_lufs} +-0.5)   true peak {tp_:.2f} dBTP (<= {A.tp})   LRA {lra(out):.1f} LU")
    if mp4:
        eb = ebur(mp4)
        log(f"ffmpeg ebur128 on mp4  I {eb.get('I')} LUFS  TP {eb.get('TP')} dBFS  LRA {eb.get('LRA')} LU")
    mabs, rms = frame_db(out, fps)
    log(f"% frames > -30 dB    {100 * (mabs > -30).mean():.1f} %  (stats.json metric, mean|x| per frame; refs ~72 %, need >= 70)"
        f"   [rms metric {100 * (rms > -30).mean():.1f} %]")
    log(f"% frames < -45 dB    {100 * (mabs < -45).mean():.1f} %  (near silence; refs ~3 %, need <= 5)   [rms {100 * (rms < -45).mean():.1f} %]")
    log(f"% frames < -80 dB    {100 * (mabs < -80).mean():.2f} %  (digital silence; refs 0.1-0.6 %)   min sample-frame {mabs.min():.1f} dB")
    hop = ns(0.01)
    m10 = st(vo_m).mean(0)[: (n // hop) * hop].reshape(-1, hop)
    v10 = 20 * np.log10(np.sqrt((m10 ** 2).mean(1)) + 1e-12)
    speech = np.zeros(len(v10), bool)
    for s, e in spans:
        speech[int(s * 100): int(e * 100)] = True
    o10 = 20 * np.log10(np.sqrt((st(out).mean(0)[: len(v10) * hop].reshape(-1, hop) ** 2).mean(1)) + 1e-12)
    gaps = ~speech
    log(f"speech median (10 ms) {np.median(v10[speech]):.1f} dBFS (refs -20)   level in VO pauses (median) {np.median(o10[gaps]):.1f} dBFS (refs -45..-50)")
    b10 = 20 * np.log10(np.sqrt((st(bed_m).mean(0)[: len(v10) * hop].reshape(-1, hop) ** 2).mean(1)) + 1e-12)
    bed_on = b10 > -80
    log(f"bed RMS {20 * np.log10(np.sqrt((st(bed_m) ** 2).mean()) + 1e-12):.1f} dBFS overall (target ~-45), "
        f"median {np.median(b10[bed_on]):.1f} dBFS; bed {integrated(bed_m) - integrated(vo_m):+.1f} LU re voice after ducking (set {A.bed_db} in pauses, {A.bed_db + A.duck_db} under speech)")
    log(f"bed muted (< -80 dB): {100 * (~bed_on).mean():.2f} % of 10 ms blocks; mutes at " + ", ".join(f"{a:.2f}-{b:.2f}" for a, b in mutes))
    log(f"voice 4-12 kHz share: raw {band_share(vraw, 4000, 12000):.1f} dB -> processed {band_share(vo_m[0], 4000, 12000):.1f} dB (refs -11)")
    tk = np.array([c["t"] for c in kept])
    win = [((tk >= s) & (tk < s + 10)).sum() for s in np.arange(0, max(dur - 10, 0.1), 0.5)]
    by = {}
    for c in kept:
        by[c["sound"]] = by.get(c["sound"], 0) + 1
    drops = {}
    for c in cands:
        if "drop" in c:
            drops[c["drop"]] = drops.get(c["drop"], 0) + 1
    log(f"SFX: {len(kept)} placed of {len(cands)} candidates = {10 * len(kept) / dur:.2f} per 10 s (refs 3-8, target ~4); "
        f"max in any 10 s window {max(win) if win else 0} (cap {A.max_per_10s}); dropped {drops}")
    log(f"     by sound {by}")
    vpk = 20 * np.log10(vo_ref * k)
    log(f"VO reference peak {vpk:.1f} dBFS; SFX stem peak {20 * np.log10(np.abs(sfx_m).max() + 1e-12):.1f} dBFS "
        f"({20 * np.log10(np.abs(sfx_m).max() + 1e-12) - vpk:+.1f} dB re VO peak); mix sample peak {20 * np.log10(np.abs(out).max()):.2f} dBFS")
    ok = abs(I_ - A.target_lufs) <= 0.5 and tp_ <= A.tp + 0.05 and (mabs > -30).mean() >= 0.70 and (mabs < -45).mean() <= 0.05
    log("RESULT: " + ("PASS" if ok else "CHECK") + f"   wrote {wav}" + (f" and {mp4}" if mp4 else ""))

    png = os.path.join(A.out_dir, "mix_overview.png")
    draw_png(png, out, vo_m, bed_m, sfx_m, kept, fps, hits[0] if hits else dur / 2, spans)
    log(f"overview image {png}")
    # SFX catalogue for spectrum/duration checks
    cat = []
    rr = rng(1)
    for nm in ["whoosh", "flash", "zoom", "slam", "slam_small", "riser", "thud", "ding", "pop", "tick", "flick"]:
        if nm in ("slam", "slam_small"):
            y, _ = sfx_slam(rr, nm == "slam")
        elif nm == "riser":
            y = sfx_riser(rr)
        else:
            y, _ = SYNTH[nm](rr)
        y = norm_peak(st(y).mean(0))
        e = 20 * np.log10(np.abs(signal.hilbert(y)) + 1e-9)
        above = np.flatnonzero(e > -40)
        f, P = signal.welch(y, SR, nperseg=min(2048, len(y)))
        cent = (f * P).sum() / P.sum()
        low = P[f < 150].sum() / P.sum()
        cat.append(f"{nm:10s} dur(>-40dB) {1000 * (above[-1] - above[0]) / SR:5.0f} ms  centroid {cent:6.0f} Hz  <150 Hz {100 * low:4.0f} %")
    open(os.path.join(A.out_dir, "sfx_catalog.txt"), "w").write("\n".join(cat) + "\n")
    log("SFX catalogue:\n  " + "\n  ".join(cat))


def G_place(buf, x, t):
    x = st(x)
    i = ns(t)
    a, b = max(0, i), min(buf.shape[1], i + x.shape[1])
    if b > a:
        buf[:, a:b] += x[:, a - i: b - i]


if __name__ == "__main__":
    main()
