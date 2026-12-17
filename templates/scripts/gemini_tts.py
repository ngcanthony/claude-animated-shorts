#!/usr/bin/env python3
"""Narrate a script with Gemini-TTS (voice Achird, coach delivery, emphasis marks) and write word timings.

  gemini_tts.py SCRIPT.txt OUT_DIR [--project oval-terrain-452716-u7] [--voice Achird] [--tries 3]

SCRIPT.txt is the marked text, one paragraph per line (each under 1 min of speech): CAPS = stressed words,
[short pause] = a beat (this is "voice C", picked by A/B test). Lines starting with # are notes. Each paragraph is
narrated and checked on its own, then joined with --gap seconds of silence (Speech-to-Text's sync mode takes <= 1 min).
Writes OUT_DIR/voice.wav (24 kHz mono) and OUT_DIR/words.json ([{word, start, end}] for the plain words, caps and marks
removed) using Speech-to-Text + tts.align_span. The model sometimes reads the delivery notes aloud instead of the
script; every take is transcribed and rejected (then retried) unless >= 70 % of the script is heard, the transcript
has at most 1.2x the script's words, no run of 3+ words outside the script, no instruction words ("script", "notes"
...) and a pace >= 2.2 words/s (extra speech = it read its prompt aloud). Takes are kept in OUT/takes/; a re-run
reuses them unless the paragraph text changed or it is listed in --redo (e.g. --redo 2).
Key: ~/.config/gemini/api_key (Gemini API). STT bills to --project. With env SPEND_LEDGER set, each take ($0.05)
and each Speech-to-Text request ($0.03 per started minute) is charged first and refused (exit 3) past SPEND_CAP.
"""
import argparse, base64, difflib, io, json, os, re, sys, urllib.request, wave
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import tts
from spend import charge  # no-op unless env SPEND_LEDGER is set

MODEL = "gemini-3.8-flash-tts"
STYLE = ("You are narrating a viral fitness explainer for young men on YouTube. Read the script like a confident, energetic "
         "coach talking to a friend: punchy and conversational, clear contrast between stressed and unstressed words, "
         "a slight smile in the voice, natural rhythm with short pauses between ideas. Words in CAPITALS get strong emphasis "
         "(louder and higher), without shouting. [short pause] means a brief dramatic pause.")


# words of the prompt that never belong in a narration (unless the script itself uses them)
LEAK = {"script", "instructions", "instruction", "delivery", "notes", "narrating", "narrate", "emphasis", "capitals",
        "capital", "brackets", "prompt", "aloud",
        "pause"}  # a spoken "[short pause]" tag is only 2 extra words, under the run-of-3 check


def say(text, voice, style=False):
    """style=False (default): send only the marked script. gemini-3.8-flash-tts speaks any instruction text it is
    given (inline prefixes too; systemInstruction is rejected), so delivery comes from the voice, CAPS and tags."""
    charge("gemini_tts.py", f"take: {text[:40]}", 0.05)
    key = open(os.path.expanduser("~/.config/gemini/api_key")).read().strip()
    prompt = text if not style else (f"Speak ONLY the script text below, nothing else. Do not read these instructions aloud.\n"
                                     f"Delivery notes (do not say them): {STYLE}\n\nScript to speak:\n{text}")
    body = {"contents": [{"parts": [{"text": prompt}]}],
            "generationConfig": {"responseModalities": ["AUDIO"], "speechConfig": {"voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice}}}}}
    req = urllib.request.Request(f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent",
                                 data=json.dumps(body).encode(), headers={"x-goog-api-key": key, "Content-Type": "application/json"})
    part = json.load(urllib.request.urlopen(req, timeout=300))["candidates"][0]["content"]["parts"][0]["inlineData"]
    data = base64.b64decode(part["data"])
    if data[:4] != b"RIFF":  # raw PCM: wrap it (some responses are already a WAV file)
        rate = int(re.search(r"rate=(\d+)", part["mimeType"]).group(1)) if "rate=" in part["mimeType"] else 24000
        buf = io.BytesIO()
        with wave.open(buf, "wb") as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(data)
        data = buf.getvalue()
    return data


def plain_words(marked):
    plain = re.sub(r"\[[^\]]*\]", "", marked)
    plain = re.sub(r"\b([A-Z]{2,}(?:'[A-Z]+)?)\b", lambda m: m.group(1).capitalize() if m.group(1) in ("GYM", "DAY") else m.group(1).lower(), plain)
    return plain.split()


def take(marked, a):
    """Narrate one paragraph (< 1 min), retrying until the transcript matches the script. -> (sr, samples, words, rec)"""
    words = plain_words(marked)
    want = [tts.norm(w) for w in words]
    for t in range(a.tries):
        data = say(marked, a.voice, a.style)
        sr, smp = tts.wav_samples(data)
        rec = tts.transcribe(smp, sr, "en-US", a.project, [w.strip(",.?!") for w in words], [])
        got = [r[0] for r in rec]
        sm = difflib.SequenceMatcher(a=want, b=got, autojunk=False)
        match = sum(b.size for b in sm.get_matching_blocks()) / max(1, len(want))
        extra = len(got) / max(1, len(want))
        rate = len(words) / (len(smp) / sr)  # words per second; the coach read is ~3 w/s
        # spoken words that are not in the script: any run of 3+ (e.g. "speak only the script text below") or any
        # word from the instructions means the model read its prompt aloud
        runs = [got[j1:j2] for op, i1, i2, j1, j2 in sm.get_opcodes() if op in ("insert", "replace") and j2 - j1 - (i2 - i1) >= 3]
        leak = sorted(set(got) & (LEAK - set(want)))
        if match >= 0.7 and extra <= 1.2 and rate >= 2.2 and not runs and not leak:
            return sr, smp, words, rec, match
        why = f"extra speech {' / '.join(' '.join(r) for r in runs)}" if runs else f"instruction words {leak}" if leak else \
            f"heard {match:.0%} of the script, {extra:.2f}x its words, {rate:.1f} words/s"
        print(f"take {t + 1}: {why} ({' '.join(got[:12])}...), retrying", file=sys.stderr)
    sys.exit(f"no take matched: {marked[:60]}...")


def tighten(samples, sr, words, max_pause, db=-40.0):
    """Shorten every silence longer than max_pause (s) to max_pause, inside and between paragraphs, and move the word
    timings with the cut audio. The model often adds slow dramatic pauses ("Group... one... the... CHEST")."""
    hop = int(sr * 0.01)
    n = len(samples) // hop
    quiet = [(sum(v * v for v in samples[i * hop:(i + 1) * hop]) / hop) ** 0.5 < 32768 * 10 ** (db / 20) for i in range(n)]
    cuts, i = [], 0
    while i < n:
        if not quiet[i]:
            i += 1; continue
        j = i
        while j < n and quiet[j]:
            j += 1
        if (j - i) * 0.01 > max_pause and i > 0 and j < n:
            cuts.append((i * 0.01 + max_pause / 2, (j - i) * 0.01 - max_pause))
        i = j
    from array import array
    out, pos = array("h"), 0
    for a0, r in cuts:
        out.extend(samples[pos:int(a0 * sr)]); pos = int((a0 + r) * sr)
    out.extend(samples[pos:])
    def remap(t):
        return t - sum(r if t >= a0 + r else max(0.0, t - a0) for a0, r in cuts)
    for w in words:
        w["start"], w["end"] = round(remap(w["start"]), 3), round(remap(w["end"]), 3)
    return out, len(cuts), sum(r for _, r in cuts)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("script"); ap.add_argument("out")
    ap.add_argument("--project", default="oval-terrain-452716-u7"); ap.add_argument("--voice", default="Achird")
    ap.add_argument("--tries", type=int, default=3)
    ap.add_argument("--gap", type=float, default=0.45, help="silence between paragraphs, seconds")
    ap.add_argument("--max-pause", type=float, default=0.5, help="shorten longer silences to this, seconds (0 = off)")
    ap.add_argument("--style", action="store_true", help="also send the coach delivery notes (the current model tends to read them aloud)")
    ap.add_argument("--redo", default="", help="paragraph numbers to narrate again (e.g. 2,5); others reuse OUT/takes/")
    a = ap.parse_args()
    paras = [l.strip() for l in open(a.script) if l.strip() and not l.lstrip().startswith(("#", ">"))]
    os.makedirs(a.out, exist_ok=True)
    from array import array
    allw, out, rate, t0 = [], array("h"), None, 0.0
    for k, marked in enumerate(paras):
        cache = f"{a.out}/takes/p{k + 1}"
        redo = str(k + 1) in a.redo.split(",")
        if not redo and os.path.exists(cache + ".json") and json.load(open(cache + ".json"))["text"] == marked:
            c = json.load(open(cache + ".json"))
            with open(cache + ".wav", "rb") as fh:
                sr, smp = tts.wav_samples(fh.read())
            words, rec, match = c["words"], [tuple(r) for r in c["rec"]], c["match"]
        else:
            sr, smp, words, rec, match = take(marked, a)
            os.makedirs(f"{a.out}/takes", exist_ok=True)
            with wave.open(cache + ".wav", "wb") as fh:
                fh.setnchannels(1); fh.setsampwidth(2); fh.setframerate(sr); fh.writeframes(smp.tobytes())
            json.dump({"text": marked, "words": words, "rec": rec, "match": match}, open(cache + ".json", "w"))
        if rate is None:
            rate = sr
        assert sr == rate, "sample rate changed between paragraphs"
        env, hop = tts.rms_frames(smp, sr)
        st, en, m = tts.align_span(words, rec, env, hop, 0.0, len(smp) / sr)
        allw += [{"word": w, "start": round(t0 + s, 3), "end": round(t0 + e, 3)} for w, s, e in zip(words, st, en)]
        print(f"paragraph {k + 1}/{len(paras)}: {len(smp) / sr:.1f}s, heard {match:.0%}, aligned {m}/{len(words)}")
        out.extend(smp)
        gap = int(a.gap * sr) if k + 1 < len(paras) else 0
        out.extend([0] * gap)
        t0 += (len(smp) + gap) / sr
    if a.max_pause > 0:
        out, nc, cut = tighten(out, rate, allw, a.max_pause)
        print(f"tightened {nc} pauses longer than {a.max_pause}s ({cut:.1f}s removed)")
    with wave.open(f"{a.out}/voice.wav", "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(out.tobytes())
    json.dump(allw, open(f"{a.out}/words.json", "w"), indent=0)
    print(f"{a.out}/voice.wav {len(out) / rate:.2f}s, {len(allw)} words, {len(paras)} paragraphs")


if __name__ == "__main__":
    main()
