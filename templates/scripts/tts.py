#!/usr/bin/env python3
"""Narrate a script with Google Cloud Text-to-Speech -> voice.wav + words.json (word timings for captions).

Usage:
  python3 templates/scripts/tts.py SCRIPT.md out_dir [--voice en-US-Neural2-J] [--rate 1.1] [--pitch 0] [--project ID]
  python3 templates/scripts/tts.py --voices [en-US]          # list voices (name, gender, type)
  python3 templates/scripts/tts.py --test "Hello there" out  # quick sample

Script format (plain text or Markdown):
  - Lines starting with '#' (headings) or '>' (notes) and <!-- comments --> are not spoken.
  - A blank line = paragraph pause (--para-pause, default 450 ms). [pause 600] inserts a 600 ms pause anywhere.
  - Markdown *emphasis* / **bold** markers are stripped (use [pause] and punctuation for delivery).

Output (out_dir): voice.wav (48 kHz mono 16-bit), words.json [{"word","start","end"}] in seconds (feeds
captionsFromWords() in the explainer template), voice.ssml (what was sent), tts.json (settings + timing source).

Word timings come from SSML <mark> timepoints (exact) for voices that support them (Standard, WaveNet, Neural2,
News, Polyglot). Voices without SSML marks (Chirp 3 HD, Journey, Studio) fall back to an estimate:
the generated audio is transcribed with Google Speech-to-Text (word time offsets) and aligned to the script words, so
timings are exact there too ("timing": "stt"; needs speech.googleapis.com enabled). --no-align falls back to an
estimate ("estimated").

Auth (first that works):
  1. GOOGLE_TTS_API_KEY env var (an API key restricted to the Text-to-Speech API), or
  2. Application Default Credentials (`gcloud auth application-default login`), else your gcloud CLI login,
     plus a project with the API enabled: --project, TTS_PROJECT env var, or `gcloud config set project ID`.
Spend ledger: with env SPEND_LEDGER set, each synthesis request ($0.02) and each Speech-to-Text request ($0.03 per
started minute) is charged first and refused (exit 3) past SPEND_CAP (spend.py).
Uses only the Python standard library.
"""
import argparse, base64, io, json, math, os, re, subprocess, sys, urllib.error, urllib.request, wave
from array import array
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from spend import charge  # no-op unless env SPEND_LEDGER is set

API = "https://texttospeech.googleapis.com/v1beta1"
NO_MARKS = ("Chirp", "Journey", "Studio")  # voice families without SSML <mark> support (Studio: SSML ok, no marks)
MAX_SSML_BYTES = 4800


# ---------------------------------------------------------------- auth / http
def _gcloud(*args):
    try:
        r = subprocess.run(["gcloud", *args], capture_output=True, text=True, timeout=60)
        return r.stdout.strip() if r.returncode == 0 else ""
    except (OSError, subprocess.TimeoutExpired):
        return ""


def headers_and_query(project):
    key = os.environ.get("GOOGLE_TTS_API_KEY")
    if key:
        return {"Content-Type": "application/json"}, f"?key={key}"
    token = _gcloud("auth", "application-default", "print-access-token") or _gcloud("auth", "print-access-token")
    if not token:
        sys.exit("No credentials. Either set GOOGLE_TTS_API_KEY, or run:\n  gcloud auth application-default login")
    project = project or os.environ.get("TTS_PROJECT") or _gcloud("config", "get-value", "project")
    h = {"Content-Type": "application/json", "Authorization": f"Bearer {token}"}
    if project:
        h["x-goog-user-project"] = project  # bill/quota the request to this project
    return h, ""


def call(method, path, project, body=None, base=API):
    h, q = headers_and_query(project)
    req = urllib.request.Request(base + path + q, method=method, headers=h, data=json.dumps(body).encode() if body else None)
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        msg = e.read().decode(errors="replace")
        hint = ""
        if "SERVICE_DISABLED" in msg or "has not been used" in msg:
            api = "speech" if "speech.googleapis" in msg else "texttospeech"
            hint = f"\nEnable the API: gcloud services enable {api}.googleapis.com --project <ID>"
        elif "BILLING" in msg.upper():
            hint = "\nThe project needs a billing account linked (Cloud Console > Billing)."
        sys.exit(f"Text-to-Speech API error {e.code}: {msg[:800]}{hint}")


# ---------------------------------------------------------------- script parsing
def parse_script(text, para_pause_ms):
    """-> list of paragraphs; each paragraph = list of tokens: ("w", word) or ("p", ms)."""
    text = re.sub(r"<!--.*?-->", "", text, flags=re.S)
    paras, cur = [], []
    for line in text.splitlines():
        s = line.strip()
        if s.startswith(("#", ">")):
            continue
        if not s:
            if cur:
                paras.append(cur)
                cur = []
            continue
        s = re.sub(r"(\*\*|__|\*|_|`)", "", s)
        for part in re.split(r"(\[pause\s*\d*\])", s, flags=re.I):
            m = re.match(r"\[pause\s*(\d*)\]", part, flags=re.I)
            if m:
                cur.append(("p", int(m.group(1) or 500)))
            else:
                cur += [("w", w) for w in part.split()]
    if cur:
        paras.append(cur)
    out = []
    for i, p in enumerate(paras):
        out.append(p + ([("p", para_pause_ms)] if i < len(paras) - 1 else []))
    return out


def esc(s):
    return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace('"', "&quot;")


def build_chunks(paras, marks):
    """Pack paragraphs (then sentences if needed) into SSML chunks under the byte limit.
    Returns [(ssml, [word, ...])] with marks named w<global index>."""
    chunks, body, words, n = [], [], [], 0

    def flush():
        nonlocal body, words
        if words:
            chunks.append(("<speak>" + " ".join(body) + "</speak>", words))
        body, words = [], []

    for para in paras:
        for tok in para:
            if tok[0] == "p":
                piece = f'<break time="{tok[1]}ms"/>'
            else:
                piece = (f'<mark name="w{n}"/>' if marks else "") + esc(tok[1])
            if len(("".join(body) + piece).encode()) > MAX_SSML_BYTES - 40 and (tok[0] == "w" and words and re.search(r"[.!?]$", words[-1])):
                flush()
            body.append(piece)
            if tok[0] == "w":
                words.append(tok[1])
                n += 1
        if len(" ".join(body).encode()) > MAX_SSML_BYTES * 0.6:
            flush()
    flush()
    return chunks


# ---------------------------------------------------------------- audio helpers
def wav_samples(b):
    with wave.open(io.BytesIO(b)) as w:
        rate, data = w.getframerate(), w.readframes(w.getnframes())
    a = array("h")
    a.frombytes(data)
    return rate, a


def rms_frames(a, rate, hop_s=0.01):
    hop = max(1, int(rate * hop_s))
    out = []
    for i in range(0, len(a), hop):
        seg = a[i:i + hop]
        out.append((sum(x * x for x in seg) / max(1, len(seg))) ** 0.5)
    return out, hop_s


def word_ends(starts, chunk_end, env, hop_s):
    """End of each word = last loud 10 ms frame before the next word starts."""
    if not env:
        return [min(s + 0.3, chunk_end) for s in starts]
    thr = max(300.0, max(env) * 0.06)
    ends = []
    for i, s in enumerate(starts):
        nxt = starts[i + 1] if i + 1 < len(starts) else chunk_end
        a, b = int(s / hop_s), max(int(s / hop_s) + 1, int(nxt / hop_s))
        loud = [k for k in range(a, min(b, len(env))) if env[k] > thr]
        ends.append(round(min(nxt, (loud[-1] + 1) * hop_s if loud else s + 0.15), 3))
    return ends


def estimate_starts(words, env, hop_s, thr_frac=0.06):
    """Fallback (no marks): spread words over speech regions proportional to their length."""
    thr = max(300.0, max(env) * thr_frac) if env else 0
    speech = [k for k, v in enumerate(env) if v > thr]
    if not speech:
        return [0.0] * len(words)
    weights = [len(re.sub(r"\W", "", w)) + 2 for w in words]
    total = sum(weights)
    acc, out = 0, []
    for wgt in weights:
        idx = speech[min(len(speech) - 1, int(acc / total * len(speech)))]
        out.append(round(idx * hop_s, 3))
        acc += wgt
    return out


# ---------------------------------------------------------------- Speech-to-Text alignment
STT = "https://speech.googleapis.com/v1p1beta1"


def norm(w):
    return re.sub(r"[^a-z0-9']", "", w.lower().replace("’", "'"))


def transcribe(samples, sr, lang, project, phrases, bounds, seg_s=50.0):
    """Speech-to-Text with word offsets over the whole track, sent in <= seg_s pieces cut at the given boundaries
    (sample indices of sentence gaps). -> [(norm_word, start_s, end_s)]."""
    cuts, prev = [0], 0
    for b in sorted(bounds) + [len(samples)]:
        if (b - cuts[-1]) / sr > seg_s and cuts[-1] != prev:
            cuts.append(prev)
        prev = b
    cuts.append(len(samples))
    rec = []
    for a, b in zip(cuts, cuts[1:]):
        if b <= a:
            continue
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(samples[a:b].tobytes())
        body = {
            "config": {"encoding": "LINEAR16", "sampleRateHertz": sr, "languageCode": lang, "enableWordTimeOffsets": True,
                       "model": "latest_long", "speechContexts": [{"phrases": phrases[:480], "boost": 8}]},
            "audio": {"content": base64.b64encode(buf.getvalue()).decode()},
        }
        charge(os.path.basename(sys.argv[0]) or "tts.py", f"speech-to-text {(b - a) / sr:.1f}s", 0.03 * max(1, math.ceil((b - a) / sr / 60)))
        res = call("POST", "/speech:recognize", project, body, base=STT)
        t = lambda x: float(x.rstrip("s")) if x else 0.0
        for r in res.get("results", []):
            for wi in r["alternatives"][0].get("words", []):
                rec.append((norm(wi["word"]), t(wi.get("startTime")) + a / sr, t(wi.get("endTime")) + a / sr))
    return rec


def align_span(words, rec, env, hop, t0, t1):
    """Word times for one sentence spoken in [t0, t1]. STT gives rough times (it drifts and folds pauses into words);
    the audio's own pauses are matched to gaps between words (ordered best fit, commas preferred), and words in
    each run of speech between pauses are spread by length, which is close to exact for clean TTS speech.
    -> (starts, ends, matched)"""
    import difflib
    sw = [norm(w) for w in words]
    sm = difflib.SequenceMatcher(a=sw, b=[r[0] for r in rec], autojunk=False)
    rough = [None] * len(words)
    for blk in sm.get_matching_blocks():
        for k in range(blk.size):
            rough[blk.a + k] = rec[blk.b + k][1]
    matched = sum(r is not None for r in rough)
    known = [(-1, t0)] + [(i, r) for i, r in enumerate(rough) if r is not None] + [(len(words), t1)]
    for (ia, ta), (ib, tb) in zip(known, known[1:]):
        for k in range(ia + 1, ib):
            rough[k] = ta + (tb - ta) * (k - ia) / (ib - ia)
    thr = max(300.0, max(env) * 0.06) if env else 0
    k0, k1 = int(t0 / hop), min(int(t1 / hop) + 1, len(env))
    loud = [k for k in range(k0, k1) if env[k] >= thr]
    if not loud:
        return [t0] * len(words), [t1] * len(words), matched
    s0, s1 = loud[0] * hop, (loud[-1] + 1) * hop
    pauses, q = [], None
    for k in range(loud[0], loud[-1] + 2):
        quiet = k <= loud[-1] and env[k] < thr
        if quiet and q is None:
            q = k
        elif not quiet and q is not None:
            if (k - q) * hop >= 0.09:
                pauses.append((q * hop, k * hop))
            q = None
    bonus = lambda w: 0.6 if re.search(r"[,;:.!?]$", w) else 0.0
    gt = [rough[g + 1] for g in range(len(words) - 1)]
    P, G, MISS, INF = len(pauses), len(gt), 0.5, float("inf")
    D = [[INF] * (G + 1) for _ in range(P + 1)]
    B = [[None] * (G + 1) for _ in range(P + 1)]
    for g in range(G + 1):
        D[0][g] = 0.0
    for p in range(1, P + 1):
        for g in range(G + 1):
            if g and D[p][g - 1] < D[p][g]:
                D[p][g], B[p][g] = D[p][g - 1], "gap"
            if D[p - 1][g] + MISS < D[p][g]:
                D[p][g], B[p][g] = D[p - 1][g] + MISS, "pause"
            if g:
                c = D[p - 1][g - 1] + abs(gt[g - 1] - pauses[p - 1][1]) - bonus(words[g - 1])
                if c < D[p][g]:
                    D[p][g], B[p][g] = c, "match"
    cut, p, g = {}, P, G
    while p > 0:
        b = B[p][g]
        if b == "match":
            cut[g - 1] = pauses[p - 1]; p -= 1; g -= 1
        elif b == "gap":
            g -= 1
        else:
            p -= 1
    starts, ends = [0.0] * len(words), [0.0] * len(words)
    seg_start, a = s0, 0
    for g in sorted(cut) + [len(words) - 1]:
        seg_end = cut[g][0] if g in cut else s1
        wts = [len(re.sub(r"\W", "", w)) + 1.5 for w in words[a:g + 1]]
        acc = seg_start
        for k, wt in zip(range(a, g + 1), wts):
            d = (seg_end - seg_start) * wt / sum(wts)
            starts[k], ends[k] = acc, acc + d
            acc += d
        if g in cut:
            seg_start = cut[g][1]
        a = g + 1
    return starts, ends, matched


def split_sentences(paras, para_pause_ms, sentence_gap_ms=250):
    """-> [(words, gap_after_ms)]: sentences end at . ! ? ; [pause N] and paragraph ends set the gap."""
    out, cur = [], []
    for para in paras:
        for kind, v in para:
            if kind == "w":
                cur.append(v)
                if re.search(r"[.!?][\"”')\]]*$", v):
                    out.append([cur, sentence_gap_ms]); cur = []
            else:
                if cur:
                    out.append([cur, v]); cur = []
                elif out:
                    out[-1][1] = max(out[-1][1], v)
        if cur:
            out.append([cur, para_pause_ms]); cur = []
    if out:
        out[-1][1] = 0
    return out


def synth_sentences(paras, out, voice, lang, rate, project, profile, para_pause_ms, align=True, sentence_gap_ms=250):
    """Voices without SSML marks (Chirp 3 HD, Journey, Studio): one request per sentence, trimmed and joined with
    exact silences, then Speech-to-Text aligns words inside each sentence's known span."""
    from concurrent.futures import ThreadPoolExecutor
    sents = split_sentences(paras, para_pause_ms, sentence_gap_ms)

    def one(sent):
        body = {"input": {"text": " ".join(sent[0])}, "voice": {"languageCode": lang, "name": voice},
                "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": 48000, "speakingRate": rate}}
        if profile:
            body["audioConfig"]["effectsProfileId"] = [profile]
        res = call("POST", "/text:synthesize", project, body)
        r, a = wav_samples(base64.b64decode(res["audioContent"]))
        env, hop = rms_frames(a, r)
        thr = max(300.0, max(env) * 0.06) if env else 0
        loud = [k for k, v in enumerate(env) if v >= thr] or [0, len(env) - 1]
        pad = int(0.03 * r)
        return r, a[max(0, int(loud[0] * hop * r) - pad):min(len(a), int((loud[-1] + 1) * hop * r) + pad)]

    for sent in sents:  # one synthesis request per sentence, charged here so a refusal comes before any request
        charge("tts.py", f"synthesize: {' '.join(sent[0])[:40]}", 0.02)
    with ThreadPoolExecutor(6) as ex:
        clips = list(ex.map(one, sents))
    sr = clips[0][0]
    track, spans, bounds = array("h"), [], []
    for (r, a), (words, gap) in zip(clips, sents):
        t0 = len(track) / sr
        track.extend(a)
        spans.append((t0, len(track) / sr))
        if gap:
            track.extend(array("h", [0]) * int(sr * gap / 1000))
            bounds.append(len(track))
    os.makedirs(out, exist_ok=True)
    with wave.open(os.path.join(out, "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(track.tobytes())
    env, hop = rms_frames(track, sr)
    allw = [w for ws, _ in sents for w in ws]
    rec = transcribe(track, sr, lang, project, sorted({norm(w) for w in allw if len(norm(w)) > 2}), bounds) if align else []
    words_json, matched = [], 0
    for (words, _), (t0, t1) in zip(sents, spans):
        inside = [x for x in rec if t0 - 0.15 <= x[1] < t1 + 0.05]
        st, en, m = align_span(words, inside, env, hop, t0, t1)
        matched += m
        words_json += [{"word": w, "start": round(a, 3), "end": round(b, 3)} for w, a, b in zip(words, st, en)]
    dur = len(track) / sr
    json.dump(words_json, open(os.path.join(out, "words.json"), "w"), indent=1)
    open(os.path.join(out, "voice.txt"), "w").write("\n".join(" ".join(ws) + f"  [gap {g} ms]" for ws, g in sents))
    meta = {"voice": voice, "language": lang, "rate": rate, "timing": "stt" if align else "estimated",
            "duration_s": round(dur, 2), "words": len(words_json), "words_per_s": round(len(words_json) / max(dur, 0.1), 2),
            "sentences": len(sents), **({"stt_matched": f"{matched}/{len(words_json)}"} if align else {})}
    json.dump(meta, open(os.path.join(out, "tts.json"), "w"), indent=1)
    print(json.dumps(meta))


# ---------------------------------------------------------------- main
def synth(paras, out, voice, lang, rate, pitch, project, profile, align=True, para_pause_ms=450, sentence_gap_ms=250):
    marks = not any(v in voice for v in NO_MARKS)
    if not marks:
        return synth_sentences(paras, out, voice, lang, rate, project, profile, para_pause_ms, align, sentence_gap_ms)
    chunks = build_chunks(paras, marks)
    os.makedirs(out, exist_ok=True)
    all_samples, words_json, ssml_log, offset, sr = array("h"), [], [], 0.0, 48000
    gi = 0
    for ssml, words in chunks:
        body = {
            "input": {"ssml": ssml},
            "voice": {"languageCode": lang, "name": voice},
            "audioConfig": {"audioEncoding": "LINEAR16", "sampleRateHertz": sr, "speakingRate": rate, "pitch": pitch,
                            **({"effectsProfileId": [profile]} if profile else {})},
            **({"enableTimePointing": ["SSML_MARK"]} if marks else {}),
        }
        if "Chirp" in voice or "Journey" in voice:  # these voices take plain text, not SSML
            plain = re.sub(r"<[^>]+>", " ", ssml).replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">")
            body["input"] = {"text": " ".join(plain.split())}
            body["audioConfig"].pop("pitch", None)
        charge("tts.py", f"synthesize: {' '.join(words)[:40]}", 0.02)
        res = call("POST", "/text:synthesize", project, body)
        r, a = wav_samples(base64.b64decode(res["audioContent"]))
        sr = r
        dur = len(a) / r
        env, hop = rms_frames(a, r)
        tps = {t["markName"]: t["timeSeconds"] for t in res.get("timepoints", [])}
        if marks and tps:
            starts = [round(tps.get(f"w{gi + i}", float("nan")), 3) for i in range(len(words))]
            for i, s in enumerate(starts):  # fill any missing mark from its neighbour
                if s != s:
                    starts[i] = starts[i - 1] if i else 0.0
            timing = "marks"
        else:
            starts = estimate_starts(words, env, hop)
            timing = "estimated"
        ends = word_ends(starts, dur, env, hop)
        for w, s, e in zip(words, starts, ends):
            words_json.append({"word": w, "start": round(s + offset, 3), "end": round(e + offset, 3)})
        all_samples.extend(a)
        offset += dur
        gi += len(words)
        ssml_log.append(ssml)
    with wave.open(os.path.join(out, "voice.wav"), "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(all_samples.tobytes())
    matched = None
    json.dump(words_json, open(os.path.join(out, "words.json"), "w"), indent=1)
    open(os.path.join(out, "voice.ssml"), "w").write("\n\n".join(ssml_log))
    meta = {"voice": voice, "language": lang, "rate": rate, "pitch": pitch, "timing": timing, "duration_s": round(offset, 2),
            "words": len(words_json), "words_per_s": round(len(words_json) / max(offset, 0.1), 2), "chunks": len(chunks),
            **({"stt_matched": f"{matched}/{len(words_json)}"} if matched is not None else {})}
    json.dump(meta, open(os.path.join(out, "tts.json"), "w"), indent=1)
    print(json.dumps(meta))
    if timing == "estimated":
        print("note: this voice has no SSML marks and --no-align was set, so word timings are estimated", file=sys.stderr)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script", nargs="?")
    ap.add_argument("out", nargs="?")
    ap.add_argument("--voice", default="en-US-Chirp3-HD-Achird", help="default: the channel voice (friendly young American male)")
    ap.add_argument("--lang", default=None, help="language code (default: from the voice name)")
    ap.add_argument("--rate", type=float, default=1.12, help="speaking rate (references run ~3.1 words/s; Achird lands at ~2.9-3.4 at 1.12)")
    ap.add_argument("--no-align", action="store_true", help="skip Speech-to-Text alignment for voices without SSML marks")
    ap.add_argument("--pitch", type=float, default=0.0)
    ap.add_argument("--para-pause", type=int, default=450)
    ap.add_argument("--sentence-gap", type=int, default=250, help="ms of silence between sentences (references: ~120)")
    ap.add_argument("--profile", default="headphone-class-device", help="audio effects profile ('' to disable)")
    ap.add_argument("--project", default=None)
    ap.add_argument("--voices", nargs="?", const="en-US", help="list voices for a language code")
    ap.add_argument("--test", help="speak this text instead of a script file")
    a = ap.parse_args()
    if a.voices:
        res = call("GET", f"/voices?languageCode={a.voices}", a.project)
        for v in sorted(res.get("voices", []), key=lambda v: v["name"]):
            kind = next((k for k in ("Chirp3-HD", "Chirp-HD", "Journey", "Studio", "Neural2", "Wavenet", "News", "Polyglot", "Standard") if k in v["name"]), "")
            print(f'{v["name"]:32} {v["ssmlGender"]:8} {kind:10} {"marks" if not any(x in v["name"] for x in NO_MARKS) else "no-marks"}')
        return
    if a.test:
        text, out = a.test, a.script or "tts_test"
    else:
        if not (a.script and a.out):
            ap.error("give SCRIPT and OUT_DIR (or --voices / --test)")
        text, out = open(a.script).read(), a.out
    lang = a.lang or "-".join(a.voice.split("-")[:2])
    synth(parse_script(text, a.para_pause), out, a.voice, lang, a.rate, a.pitch, a.project, a.profile or None, align=not a.no_align, para_pause_ms=a.para_pause, sentence_gap_ms=a.sentence_gap)


if __name__ == "__main__":
    main()
