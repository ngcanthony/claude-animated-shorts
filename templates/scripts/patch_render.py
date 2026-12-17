#!/usr/bin/env python3
"""Re-render only the shots that changed and splice them into the last full render (minutes -> seconds).

  # by shot id (ranges come from the events file, padded to cover the whip/flash transitions at each cut)
  patch_render.py MuscleGroups --base out/mg_silent.mp4 --events out/mg_events.json --shots s_press,s_lat
  # or by frame range (inclusive), several allowed
  patch_render.py MuscleGroups --base out/mg_silent.mp4 --frames 2420-2547 --frames 3100-3180

Run it from the Remotion project folder (the one with src/Root.tsx), after `node scripts/dump_events.mjs` so the
events file matches the edited story. Writes --out (default: <base> with "_patched") and checks that it has the same
frame count as the base. Then re-run explainer_mix.py on the patched video: the mix takes seconds and the new cut
gets its own whoosh.

ONLY when timing is unchanged. If the edit moves any shot boundary (new narration, a longer or shorter shot, beats
added or reordered), every later frame shifts: render the whole video. The script refuses when a shot in the
events file starts on a different frame than the base render's events (pass --base-events to check), or when the
total frame count changed.
"""
import argparse, json, os, shutil, subprocess, sys, tempfile


def run(cmd, **kw):
    r = subprocess.run(cmd, capture_output=True, text=True, **kw)
    if r.returncode:
        sys.exit(f"failed: {' '.join(cmd)}\n{r.stdout[-2000:]}\n{r.stderr[-2000:]}")
    return r.stdout


def probe(path):
    out = run(["ffprobe", "-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
               "stream=nb_read_packets,r_frame_rate,width,height", "-of", "json", path])
    s = json.loads(out)["streams"][0]
    num, den = map(int, s["r_frame_rate"].split("/"))
    return int(s["nb_read_packets"]), num / den, s["width"], s["height"]


def shot_table(events):
    shots = [(x["frame"], x["detail"]["id"]) for x in events["events"] if x["kind"] == "shot"]
    shots.sort()
    total = events["frames"]
    return {sid: (f, (shots[i + 1][0] if i + 1 < len(shots) else total) - 1) for i, (f, sid) in enumerate(shots)}, total


def merge(ranges):
    out = []
    for a, b in sorted(ranges):
        if out and a <= out[-1][1] + 1:
            out[-1][1] = max(out[-1][1], b)
        else:
            out.append([a, b])
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("comp", help="composition id, e.g. MuscleGroups")
    ap.add_argument("--base", required=True, help="the last full (silent) render")
    ap.add_argument("--out", help="patched video (default: <base>_patched.mp4)")
    ap.add_argument("--entry", default="src/Root.tsx")
    ap.add_argument("--events", help="events JSON of the EDITED story (from dump_events.mjs); needed for --shots")
    ap.add_argument("--base-events", help="events JSON the base was rendered from: refuse if any shot moved")
    ap.add_argument("--shots", default="", help="comma-separated shot ids to re-render")
    ap.add_argument("--frames", action="append", default=[], help="inclusive frame range a-b (repeatable)")
    ap.add_argument("--pad", type=int, default=10, help="frames added on each side of a shot (covers transitions)")
    ap.add_argument("--concurrency", default="6")
    ap.add_argument("--crf", default="16", help="x264 quality of the spliced output (lower = better)")
    a = ap.parse_args()

    n_base, fps, w, h = probe(a.base)
    ranges = []
    if a.shots:
        if not a.events:
            sys.exit("--shots needs --events")
        ev = json.load(open(a.events))
        table, total = shot_table(ev)
        if total != n_base:
            sys.exit(f"timing changed: the story is {total} frames, the base render {n_base}. Render the whole video.")
        if a.base_events:
            old, _ = shot_table(json.load(open(a.base_events)))
            moved = [s for s in table if s in old and old[s][0] != table[s][0]]
            if moved:
                sys.exit(f"timing changed (shots moved: {', '.join(moved[:6])}). Render the whole video.")
        for sid in [s.strip() for s in a.shots.split(",") if s.strip()]:
            if sid not in table:
                sys.exit(f"no shot '{sid}' in {a.events}; shots: {', '.join(table)}")
            s, e = table[sid]
            ranges.append((max(0, s - a.pad), min(n_base - 1, e + a.pad)))
    for fr in a.frames:
        s, e = map(int, fr.split("-"))
        ranges.append((max(0, s), min(n_base - 1, e)))
    if not ranges:
        sys.exit("nothing to patch: give --shots or --frames")
    ranges = merge(ranges)
    print("re-rendering " + ", ".join(f"{s}-{e}" for s, e in ranges) +
          f" ({sum(e - s + 1 for s, e in ranges)} of {n_base} frames)")

    out = a.out or os.path.splitext(a.base)[0] + "_patched.mp4"
    tmp = tempfile.mkdtemp(prefix="patch_render_")
    try:
        segs = []
        for i, (s, e) in enumerate(ranges):
            seg = os.path.join(tmp, f"seg{i}.mp4")
            run(["npx", "remotion", "render", a.entry, a.comp, seg, f"--frames={s}-{e}", "--concurrency", a.concurrency,
                 "--timeout", "120000", "--log", "error"])
            n, _, sw, sh = probe(seg)
            if n != e - s + 1 or (sw, sh) != (w, h):
                sys.exit(f"segment {s}-{e}: got {n} frames {sw}x{sh}, expected {e - s + 1} at {w}x{h}")
            segs.append(seg)

        # base [0, s0) + seg0 + base (e0, s1) + seg1 + ... + base (eN, end], re-encoded once
        inputs, parts, k = ["-i", a.base], [], 0
        for i, seg in enumerate(segs):
            inputs += ["-i", seg]
        cur = 0
        for i, (s, e) in enumerate(ranges):
            if s > cur:
                parts.append(f"[0:v]trim=start_frame={cur}:end_frame={s},setpts=PTS-STARTPTS[b{k}]"); k += 1
            parts.append(f"[{i + 1}:v]setpts=PTS-STARTPTS[b{k}]"); k += 1
            cur = e + 1
        if cur < n_base:
            parts.append(f"[0:v]trim=start_frame={cur},setpts=PTS-STARTPTS[b{k}]"); k += 1
        graph = ";".join(parts) + ";" + "".join(f"[b{j}]" for j in range(k)) + f"concat=n={k}:v=1:a=0,fps={fps}[v]"
        run(["ffmpeg", "-y", "-loglevel", "error", *inputs, "-filter_complex", graph, "-map", "[v]",
             "-c:v", "libx264", "-crf", a.crf, "-preset", "fast", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out])
        n_out, _, _, _ = probe(out)
        if n_out != n_base:
            sys.exit(f"spliced video has {n_out} frames, base {n_base}")
        print(f"{out}: {n_out} frames ({n_out / fps:.2f}s). Now re-run explainer_mix.py on it.")
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
