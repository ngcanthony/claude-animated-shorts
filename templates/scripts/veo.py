#!/usr/bin/env python3
"""Veo 3.1 image-to-video on Vertex AI, for animating the character stills (rep loops, gestures).

  veo.py FIRST.png out.mp4 "what moves" [--last LAST.png] [--seconds 4|6|8] [--model fast|full] [--project P]
         [--ledger veo_ledger.json] [--cap 40] [--price 0.40]

- Starts from FIRST (and ends on LAST if given: matching first/last frames make a seamless loop).
- The prompt is wrapped in a fixed style block: same painted art and character, locked camera, flat chroma-green background
  (so the clip can be keyed like the stills), smooth natural motion, no text, no audio.
- Spend guard: every clip's seconds x --price (a deliberately high per-second estimate) is added to the ledger; a clip
  that would take the ledger total over --cap dollars is refused before anything is sent. With env SPEND_LEDGER set,
  the clip is charged to that shared ledger instead (spend.py; --ledger and --cap are ignored, the cap is SPEND_CAP) and
  a refusal exits with code 3.
- Auth: gcloud application-default (or user) token, billed to --project (default: the narration project).
"""
import argparse, base64, json, os, subprocess, sys, time, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spend import charge  # shared ledger, used only when env SPEND_LEDGER is set

MODELS = {"fast": "veo-3.1-fast-generate-001", "full": "veo-3.1-generate-001"}
STYLES = {
    "painted": "hand-painted Japanese animated-film art style: warm cel shading, soft painted shadows, clean brown line work, natural skin colours",
}
STYLE = ("Animate this exact illustration. Keep the identical {style}, "
         "character, face, proportions, clothing and framing in every frame. The camera is completely locked: no zoom, "
         "no pan, no cuts. The background stays a perfectly flat, uniform pure chroma green (#00FF00) with no shadows, "
         "floor or objects. Smooth, natural, anatomically correct human motion at a realistic controlled tempo. "
         "No text, no logos, no extra people, no new objects. Motion: ")


def token():
    for args in (["gcloud", "auth", "application-default", "print-access-token"], ["gcloud", "auth", "print-access-token"]):
        try:
            t = subprocess.run(args, capture_output=True, text=True, timeout=60).stdout.strip()
            if t:
                return t
        except Exception:
            pass
    sys.exit("no gcloud token: run `gcloud auth application-default login`")


def req(url, project, body=None):
    h = {"Authorization": f"Bearer {token()}", "x-goog-user-project": project, "Content-Type": "application/json"}
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None, headers=h, method="POST")
    try:
        return json.load(urllib.request.urlopen(r, timeout=300))
    except urllib.error.HTTPError as e:
        sys.exit(f"Vertex error {e.code}: {e.read().decode()[:800]}")


def img(path):
    mime = "image/png" if path.lower().endswith(".png") else "image/jpeg"
    return {"bytesBase64Encoded": base64.b64encode(open(path, "rb").read()).decode(), "mimeType": mime}


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("first"); ap.add_argument("out"); ap.add_argument("motion")
    ap.add_argument("--last"); ap.add_argument("--seconds", type=int, default=6, choices=[4, 6, 8])
    ap.add_argument("--model", default="fast", choices=list(MODELS)); ap.add_argument("--project", default="oval-terrain-452716-u7")
    ap.add_argument("--region", default="us-central1"); ap.add_argument("--resolution", default="1080p")
    ap.add_argument("--aspect", default="16:9", choices=["16:9", "9:16"], help="clip shape: 9:16 for portrait stills")
    ap.add_argument("--style", default="painted", choices=list(STYLES), help="art style the prompt tells Veo to keep")
    ap.add_argument("--ledger", default="veo_ledger.json"); ap.add_argument("--cap", type=float, default=40.0)
    ap.add_argument("--price", type=float, default=0.40, help="assumed $/s for the spend guard (high on purpose)")
    a = ap.parse_args()

    cost = a.seconds * a.price
    shared = bool(os.environ.get("SPEND_LEDGER"))
    if shared:  # charged up front, not refunded if the request fails
        charge("veo.py", f"{a.out} ({MODELS[a.model]}, {a.seconds}s)", cost)
    else:
        import fcntl
        lockf = open(a.ledger + ".lock", "w"); fcntl.flock(lockf, fcntl.LOCK_EX)  # parallel runs share one ledger
        led = json.load(open(a.ledger)) if os.path.exists(a.ledger) else {"total_usd_est": 0.0, "clips": []}
        led.setdefault("clips", [])  # a spend.py ledger keeps its entries under "items"
        if led["total_usd_est"] + cost > a.cap:
            sys.exit(f"refused: ledger ${led['total_usd_est']:.2f} + ${cost:.2f} would pass the ${a.cap:.2f} cap")

    model = MODELS[a.model]
    base = f"https://{a.region}-aiplatform.googleapis.com/v1/projects/{a.project}/locations/{a.region}/publishers/google/models/{model}"
    inst = {"prompt": STYLE.format(style=STYLES[a.style]) + a.motion, "image": img(a.first)}
    if a.last:
        inst["lastFrame"] = img(a.last)
    body = {"instances": [inst], "parameters": {"durationSeconds": a.seconds, "aspectRatio": a.aspect, "generateAudio": False,
                                                 "sampleCount": 1, "resolution": a.resolution, "personGeneration": "allow_adult"}}
    if shared:
        op = req(base + ":predictLongRunning", a.project, body)["name"]
        print(f"{a.out}: submitted ({model}, {a.seconds}s, est ${cost:.2f}; charged to {os.environ['SPEND_LEDGER']})", flush=True)
    else:
        try:
            op = req(base + ":predictLongRunning", a.project, body)["name"]
        except SystemExit:
            fcntl.flock(lockf, fcntl.LOCK_UN); raise
        led["total_usd_est"] = round(led["total_usd_est"] + cost, 2)
        led["clips"].append({"out": a.out, "model": model, "seconds": a.seconds, "usd_est": cost, "op": op})
        json.dump(led, open(a.ledger, "w"), indent=1)
        fcntl.flock(lockf, fcntl.LOCK_UN)
        print(f"{a.out}: submitted ({model}, {a.seconds}s, est ${cost:.2f}; ledger ${led['total_usd_est']:.2f})", flush=True)

    while True:
        time.sleep(10)
        r = req(base + ":fetchPredictOperation", a.project, {"operationName": op})
        if r.get("done"):
            break
    if "error" in r:
        sys.exit(f"{a.out}: failed: {json.dumps(r['error'])[:600]}")
    res = r.get("response", {})
    vids = res.get("videos") or []
    if not vids:
        sys.exit(f"{a.out}: no video returned (filtered?): {json.dumps(res)[:600]}")
    v = vids[0]
    if "bytesBase64Encoded" in v:
        open(a.out, "wb").write(base64.b64decode(v["bytesBase64Encoded"]))
    else:
        sys.exit(f"{a.out}: video stored at {v.get('gcsUri')} (no bytes inline)")
    print(f"{a.out}: done")


if __name__ == "__main__":
    main()
