#!/usr/bin/env python3
"""Generate or edit images with Google's Gemini image models ("Nano Banana") for character stills.

  imagegen.py --list                                   # image models your key can use
  imagegen.py "PROMPT" out.png --ref char/sheet.jpg    # generate, keeping the character from reference images
  imagegen.py "PROMPT" out.png --ref a.png --ref b.png --aspect 16:9 --size 2K --n 3
  imagegen.py --key in.png out.png                     # green screen -> transparent PNG (no generation)
  imagegen.py --key --color in.png out.png             # same for full-colour art (colour un-mix + despill)
  imagegen.py --mask chest still.png masks/chest.png   # muscle mask: the model paints the muscle red on a copy of
                                                       # the still; red pixels -> white mask (same size as the still)

Transparent backgrounds: the models output opaque images, so ask for a "flat pure green #00FF00 background" and pass
--key --color (the painted character art): alpha comes from how much green exceeds red and blue, colour is un-mixed
from the green and despilled, so skin, hair and soft edges stay clean. Masks with --color are painted pure blue (skin
would read as red). The subject must contain no green. Needs numpy + Pillow.

Model: --model auto (default) picks the newest image model the key can use (prefers names with "pro").
Auth, in order: GEMINI_API_KEY env var; the file ~/.config/gemini/api_key; else an OAuth token from
`gcloud auth application-default print-access-token` with GEMINI_PROJECT (x-goog-user-project).
Each call is billed per image to the key's Google Cloud project. With env SPEND_LEDGER set, each image request is
charged $0.15 to that ledger first and refused (exit 3) past SPEND_CAP (spend.py). Stdlib only.
"""
import argparse, base64, json, mimetypes, os, re, subprocess, sys, time, urllib.error, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spend import charge  # no-op unless env SPEND_LEDGER is set

API = "https://generativelanguage.googleapis.com/v1beta"
KEY_FILE = os.path.expanduser("~/.config/gemini/api_key")


def auth():
    key = os.environ.get("GEMINI_API_KEY") or (open(KEY_FILE).read().strip() if os.path.exists(KEY_FILE) else "")
    if key:
        return {"x-goog-api-key": key}
    try:
        tok = subprocess.run(["gcloud", "auth", "application-default", "print-access-token"], capture_output=True, text=True, check=True).stdout.strip()
    except Exception:
        sys.exit(f"No Gemini credentials: put an AI Studio API key in {KEY_FILE} (chmod 600) or set GEMINI_API_KEY.")
    h = {"Authorization": f"Bearer {tok}"}
    if os.environ.get("GEMINI_PROJECT"):
        h["x-goog-user-project"] = os.environ["GEMINI_PROJECT"]
    return h


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, headers={**auth(), "Content-Type": "application/json"},
                                 data=json.dumps(body).encode() if body is not None else None)
    for attempt in range(3):  # retry timeouts and transient 429/5xx
        try:
            with urllib.request.urlopen(req, timeout=300) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code in (429, 500, 502, 503, 504) and attempt < 2:
                print(f"HTTP {e.code}, retrying...", file=sys.stderr); time.sleep(5 * (attempt + 1)); continue
            sys.exit(f"HTTP {e.code}: {e.read().decode()[:800]}")
        except (TimeoutError, OSError) as e:
            if attempt < 2:
                print(f"{type(e).__name__}, retrying...", file=sys.stderr); continue
            sys.exit(f"request failed: {e}")


def image_models():
    out, tok = [], ""
    while True:
        res = call("GET", f"/models?pageSize=200" + (f"&pageToken={tok}" if tok else ""))
        out += [m for m in res.get("models", []) if "generateContent" in m.get("supportedGenerationMethods", [])
                and re.search(r"image|banana", m["name"] + m.get("displayName", ""), re.I)]
        tok = res.get("nextPageToken")
        if not tok:
            return out


def pick_model():
    ms = image_models()
    if not ms:
        sys.exit("No Gemini image models available to this key.")
    def score(m):  # newest "Nano Banana N" first (Pro counts as 1.5), then full over lite, stable over preview
        n, d = m["name"].lower(), m.get("displayName", "").lower()
        nb = re.search(r"nano banana\s*(\d+(?:\.\d+)?)", d)
        ver = float(nb.group(1)) if nb else 1.5 if "pro" in d else 1.0
        return (ver, "lite" not in n, "preview" not in n, n)
    return max(ms, key=score)["name"].split("/", 1)[1]


def chroma_key(src, dst):
    """Green screen -> RGBA, for greyscale subjects: a pixel = a*grey + (1-a)*green, so red/blue carry a*grey and
    green-minus-max(red, blue) carries (1-a)*255."""
    import numpy as np
    from PIL import Image
    im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    rb = np.maximum(r, b)
    a = 1.0 - np.clip((g - rb - 12.0) / (243.0 - 12.0), 0.0, 1.0)  # small tolerance for compression noise
    grey = np.where(a > 0.02, np.clip(((r + b) / 2) / np.maximum(a, 1e-3), 0, 255), 0)
    out = np.dstack([grey, grey, grey, a * 255]).astype(np.uint8)
    Image.fromarray(out).save(dst)
    return float((a > 0.5).mean())


def chroma_key_color(src, dst):
    """Green screen -> RGBA for full-colour art (skin, hair, clothes): alpha from how much green exceeds red and blue,
    colour un-mixed from the green backdrop, then despilled (green never above max(red, blue)) so edges carry no green
    fringe. The subject must contain no green of its own."""
    import numpy as np
    from PIL import Image
    im = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    a = 1.0 - np.clip((g - np.maximum(r, b) - 24.0) / (200.0 - 24.0), 0.0, 1.0)
    am = np.maximum(a, 1e-3)[..., None]
    rgb = np.clip((im - (1.0 - a)[..., None] * np.array([0.0, 255.0, 0.0])) / am, 0, 255)
    rgb[..., 1] = np.minimum(rgb[..., 1], np.maximum(rgb[..., 0], rgb[..., 2]))  # despill
    rgb[a < 0.02] = 0
    Image.fromarray(np.dstack([rgb, a * 255]).astype(np.uint8)).save(dst)
    return float((a > 0.5).mean())


def red_mask(painted, dst, size, paint="red"):
    """Pixels painted flat red -> white-on-black mask, cleaned (small holes closed, specks dropped)."""
    import numpy as np
    from PIL import Image, ImageFilter
    im = np.asarray(Image.open(painted).convert("RGB").resize(size, Image.LANCZOS)).astype(np.float32)
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    hit = (b - np.maximum(r, g)) > 90 if paint == "blue" else (r - np.maximum(g, b)) > 90
    m = Image.fromarray(hit.astype(np.uint8) * 255)
    m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))  # close line-art gaps inside the muscle
    m = m.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    m.save(dst)
    return float((np.asarray(m) > 127).mean())


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("prompt", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--ref", action="append", default=[], help="reference image(s): character sheet, pose, previous still")
    ap.add_argument("--model", default="auto")
    ap.add_argument("--aspect", default="16:9", help="1:1, 3:4, 4:3, 9:16, 16:9, 21:9 ...")
    ap.add_argument("--size", default="2K", help="1K / 2K / 4K where the model supports it ('' to omit)")
    ap.add_argument("--n", type=int, default=1, help="number of variations (one request each)")
    ap.add_argument("--list", action="store_true")
    ap.add_argument("--mask", metavar="MUSCLE", help="make a mask of MUSCLE (e.g. 'chest', 'front deltoid') for the "
                    "still given as PROMPT, written to OUT")
    ap.add_argument("--key", action="store_true", help="key out a flat green background -> transparent PNG (with no "
                    "prompt: key IN -> OUT; with a prompt: also writes <out>_alpha.png for each image)")
    ap.add_argument("--color", action="store_true", help="the art is full colour (skin tones): --key un-mixes colour "
                    "and despills; --mask paints pure blue instead of red (skin would read as red)")
    a = ap.parse_args()
    key = chroma_key_color if a.color else chroma_key
    paint, hexc = ("blue", "#0000FF") if a.color else ("red", "#FF0000")
    if a.list:
        for m in image_models():
            print(f'{m["name"].split("/", 1)[1]:44} {m.get("displayName", "")}')
        print("auto ->", pick_model())
        return
    if a.mask:
        from PIL import Image
        still = a.prompt
        size = Image.open(still).size
        a.prompt = (f"Return this exact image unchanged (same pixels, same framing, same size, same linework) except: "
                    f"paint ONLY the {a.mask} muscle(s), on every side where it is visible, with flat opaque pure {paint} "
                    f"({hexc}) covering the whole muscle up to its anatomical borders. No other {paint} anywhere. Do not "
                    f"move, redraw or crop anything.")
        a.ref = [still]
        a.key = False
        painted = os.path.splitext(a.out)[0] + "_painted.png"
        out_mask, a.out = a.out, painted
        w, h = size
        a.aspect = min(["1:1", "3:4", "4:3", "9:16", "16:9", "21:9", "2:3", "3:2"],
                       key=lambda r: abs(int(r.split(":")[0]) / int(r.split(":")[1]) - w / h))
    if a.key and a.prompt and a.out and os.path.exists(a.prompt) and not a.ref:
        print(f"{a.out}: subject covers {key(a.prompt, a.out):.0%} of the frame")
        return
    if not (a.prompt and a.out):
        ap.error("give PROMPT and OUT (or --list)")
    if a.n > 0:  # first image: charged before any request, even the model lookup
        charge("imagegen.py", a.out if a.n == 1 else f"{a.out} #1", 0.15)
    model = pick_model() if a.model == "auto" else a.model
    parts = [{"text": a.prompt}]
    for r in a.ref:
        parts.append({"inline_data": {"mime_type": mimetypes.guess_type(r)[0] or "image/png",
                                      "data": base64.b64encode(open(r, "rb").read()).decode()}})
    img_cfg = {"aspectRatio": a.aspect, **({"imageSize": a.size} if a.size else {})}
    body = {"contents": [{"role": "user", "parts": parts}],
            "generationConfig": {"responseModalities": ["TEXT", "IMAGE"], "imageConfig": img_cfg}}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    stem, ext = os.path.splitext(a.out)
    for i in range(a.n):
        if i:
            charge("imagegen.py", f"{a.out} #{i + 1}", 0.15)
        res = call("POST", f"/models/{model}:generateContent", body)
        cand = (res.get("candidates") or [{}])[0]
        got = False
        for p in cand.get("content", {}).get("parts", []):
            d = p.get("inlineData") or p.get("inline_data")
            if d:
                path = a.out if a.n == 1 else f"{stem}_{i + 1}{ext}"
                open(path, "wb").write(base64.b64decode(d["data"]))
                print(f"{model} -> {path}")
                if a.key:
                    ap_ = os.path.splitext(path)[0] + "_alpha.png"
                    print(f"  keyed -> {ap_} (subject {key(path, ap_):.0%} of frame)")
                got = True
            elif p.get("text"):
                print("model note:", p["text"].strip()[:300], file=sys.stderr)
        if not got:
            print("no image returned:", cand.get("finishReason"), json.dumps(res.get("promptFeedback", {}))[:300], file=sys.stderr)
    if a.mask and os.path.exists(a.out):
        print(f"mask -> {out_mask} ({red_mask(a.out, out_mask, size, paint):.1%} of frame)")


if __name__ == "__main__":
    main()
