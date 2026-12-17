#!/usr/bin/env python3
"""Re-time words.json from the audio's own pauses (when the aligner drifted).

  python3 -E templates/scripts/realign_words.py VOICE_DIR [--write] [--min-gap 0.25] [--db -42]

Why: keeper short v2 cut to the app while "chalk wipes off" was still being spoken. words.json had the three words
squeezed into 4 frames, 0.8 s early, and other words off by 0.3-0.8 s both ways (raw Speech-to-Text is no better: it
drifts and folds pauses into words). The pauses in the audio are exact, so:
1. Measure the voiced stretches (loudness above --db, split at silences >= --min-gap s).
2. Match them, in order, to the script's phrase breaks (after , . : ; ? ! and closing quotes), by dynamic programming
   on phrase length: each stretch holds one or more whole phrases, and a stretch's duration should be proportional to
   its letters. Not every comma pauses; every pause is at a break.
3. Inside a stretch, spread the words by letter count, then move each inner word boundary to the quietest 10 ms within
   +-0.12 s (the gap between words).
Prints the old and new start of every word that moved more than 0.15 s. --write saves words.json (the old one is kept
as words_aligner.json). Run it after narration and re-run dump_events / story_check: shot cuts follow the words.
"""
import argparse, json, os, re, shutil, sys, wave
import numpy as np

ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
ap.add_argument("voice_dir"); ap.add_argument("--write", action="store_true")
ap.add_argument("--min-gap", type=float, default=0.25); ap.add_argument("--db", type=float, default=-42.0)
a = ap.parse_args()

wpath = os.path.join(a.voice_dir, "words.json")
words = json.load(open(wpath))
w = wave.open(os.path.join(a.voice_dir, "voice.wav")); sr = w.getframerate()
x = np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(float)
hop = sr // 100
env = np.array([np.sqrt((x[i:i + hop] ** 2).mean()) for i in range(0, len(x) - hop, hop)])
db = 20 * np.log10(env + 1e-9) - 90.3
voiced = db > a.db

# voiced stretches split at silences >= min_gap
segs, i, n = [], 0, len(voiced)
start = None
gap = int(a.min_gap * 100)
while i < n:
    if voiced[i]:
        if start is None: start = i
        i += 1; continue
    j = i
    while j < n and not voiced[j]: j += 1
    if start is not None and (j - i >= gap or j == n):
        segs.append((start, i)); start = None
    i = j
if start is not None: segs.append((start, n))

# phrases: break after punctuation
letters = [max(1, len(re.sub(r"[^A-Za-z0-9]", "", w_["word"]))) for w_ in words]
brk = [i for i, w_ in enumerate(words) if re.search(r"[,.:;?!\"”]$", w_["word"])]
if not brk or brk[-1] != len(words) - 1: brk.append(len(words) - 1)
phr_end = brk                       # phrase k = words (phr_end[k-1]+1 .. phr_end[k])
P, S = len(phr_end), len(segs)
if S > P: sys.exit(f"{S} voiced stretches but only {P} phrase breaks: raise --min-gap or lower --db")
cum = np.cumsum([0] + letters)
plet = lambda p0, p1: cum[phr_end[p1] + 1] - cum[(phr_end[p0 - 1] + 1) if p0 else 0]   # letters in phrases p0..p1
rate = sum(e - s for s, e in segs) / cum[-1]   # centiseconds per letter
INF = float("inf")
cost = np.full((S + 1, P + 1), INF); back = np.zeros((S + 1, P + 1), int); cost[0, 0] = 0
for s in range(1, S + 1):
    d = segs[s - 1][1] - segs[s - 1][0]
    for p in range(s, P - (S - s) + 1):
        for q in range(s - 1, p):          # stretch s holds phrases q..p-1
            if cost[s - 1, q] == INF: continue
            c = cost[s - 1, q] + np.log(d / (plet(q, p - 1) * rate)) ** 2
            if c < cost[s, p]: cost[s, p], back[s, p] = c, q
if cost[S, P] == INF: sys.exit("could not match stretches to phrases")
spans, p = [], P
for s in range(S, 0, -1):
    q = back[s, p]; spans.append((s - 1, q, p - 1)); p = q
spans.reverse()

new = [dict(w_) for w_ in words]
for s, q, p in spans:
    t0, t1 = segs[s]
    w0 = (phr_end[q - 1] + 1) if q else 0; w1 = phr_end[p]
    L = cum[w1 + 1] - cum[w0]
    b = [t0 + (t1 - t0) * (cum[k] - cum[w0]) / L for k in range(w0, w1 + 2)]
    for k in range(1, len(b) - 1):          # snap inner boundaries to the quietest 10 ms nearby
        lo, hi = int(max(t0 + 1, b[k] - 12)), int(min(t1 - 1, b[k] + 12))
        if hi > lo: b[k] = lo + int(np.argmin(db[lo:hi]))
    for k, wi in enumerate(range(w0, w1 + 1)):
        new[wi]["start"], new[wi]["end"] = round(b[k] / 100, 3), round(b[k + 1] / 100, 3)

moved = [(o["word"], o["start"], m["start"]) for o, m in zip(words, new) if abs(o["start"] - m["start"]) > 0.15]
for wd, o, m in moved: print(f"{wd:<12} {o:6.2f} -> {m:6.2f} ({m - o:+.2f})")
print(f"{len(segs)} voiced stretches matched to {P} phrases; {len(moved)} of {len(words)} words moved > 0.15 s")
if a.write:
    shutil.copy(wpath, os.path.join(a.voice_dir, "words_aligner.json"))
    json.dump(new, open(wpath, "w"), indent=1)
    print("wrote", wpath)
