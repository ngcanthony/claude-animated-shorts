#!/usr/bin/env python3
"""Check a story's events (from dump_events.mjs) for on-screen text that viewers can't read in time.

  node scripts/dump_events.mjs muscleGroups out/events.json && python3 -E templates/scripts/story_check.py out/events.json

For every ribbon (pill), label and card it works out how long the text is actually on screen: from its cue to the
earliest of its own exit (`out`, or `dur`, or the 90-frame default for pills and labels) and the shot's cut. That
must be at least the reading time: max(40, 20 + 2.5 x characters) frames, the same rule as src/readTime.ts
(about 1.3 s for a short ribbon, 2 s for "Up to shoulder height"). Also flags text cued at or after its shot's cut
(never seen at all). Exit code 1 if anything fails, so it can gate a render.

Fix a failure by holding the cut (the story's build() runs holdForReading from src/readTime.ts), cueing the text on
an earlier word, giving it a longer `dur`, or shortening the text.
"""
import json, sys

AUTO_OUT = 90  # src/meadow/MOverlays.tsx: pills and labels leave after this many frames unless out/dur is set
TEXT = {"pill", "label", "card"}


def read_frames(text):
    return max(40, round(20 + 2.5 * len(text)))


def main():
    if len(sys.argv) != 2 or sys.argv[1] in ("-h", "--help"):
        sys.exit(__doc__)
    ev = json.load(open(sys.argv[1]))
    fps = ev.get("fps", 30)
    shots = {x["detail"]["id"]: (x["frame"], x["detail"]["dur"]) for x in ev["events"] if x["kind"] == "shot"}
    bad = []
    n = 0
    for x in ev["events"]:
        d = x["detail"]
        if x["kind"] not in TEXT or "shot" not in d or d["shot"] not in shots:
            continue
        n += 1
        start, dur = shots[d["shot"]]
        at, text = d["at"], d.get("text", "")
        if "out" in d:
            end = d["out"]
        elif "dur" in d:
            end = at + d["dur"]
        else:
            end = dur if x["kind"] == "card" else at + AUTO_OUT
        shown, need = min(end, dur) - at, read_frames(text)
        if shown < need:
            why = "never shown (cued after the cut)" if at >= dur else \
                  f"on screen {shown} f, needs {need} f ({'cut' if dur <= end else 'own exit'} comes first)"
            bad.append(f"  {(start + at) / fps:6.2f}s  {d['shot']:<10} {x['kind']:<5} \"{text}\": {why}")
    if bad:
        print(f"FAIL: {len(bad)} of {n} text overlays can't be read in time:")
        print("\n".join(bad))
        sys.exit(1)
    print(f"ok: all {n} text overlays are on screen long enough to read")


if __name__ == "__main__":
    main()
