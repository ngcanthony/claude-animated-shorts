import React from "react";
import type { CaptionLine, CaptionWord, Chapter } from "./types";
import { MeadowCaptions, MeadowHud } from "./meadow/Stage";

// Kinetic caption. The line is laid out for the whole phrase up front (centred), and each word pops in place
// on its spoken frame: frame 0 = 112 % width / 50 % opacity / 2 px blur, frame 1 = final. Previous words never move.
// The reference videos caption the hook (first ~15-20 s) and a few payoff beats only; the rest is labels/callouts.
// pos "bottom" (default): one line at the bottom, shrunk to fit. pos "top": payoff caption at top-centre, up to 2 lines.
// mute: global frame windows [from, to) with no caption (portrait: a title / big number / card is saying the words)
export const Captions: React.FC<{ lines: CaptionLine[]; mute?: [number, number][] }> = (props) => <MeadowCaptions {...props} />;
// Words that must not end a caption line (they lean on the next word).
const FUNCTION_WORDS = new Set(("a an the to of and or but in on at for from by with into onto your my our their his her its "
  + "is are was were be been am it's that this these those if so as than then how what when where which who you're you "
  + "we they i it can will would should could just very more most not don't no do does").split(/\s+/));

const STARTERS = new Set("the a an that which who and but or so because to for with when if then while".split(" "));

export type CaptionRange = [from: number, to: number] | { from: number; to: number; keywords?: Record<string, string>; pos?: "bottom" | "top"; ghost?: boolean };

// Raise the caption lines that start inside [from, to) to baseline y (portrait): for a shot whose highlighted muscle sits
// in the caption band (59-70 % H), so the words never cover the thing they name (keeper short: the lit stomach).
export const liftCaptions = (lines: CaptionLine[], windows: { from: number; to: number; y: number }[]): CaptionLine[] =>
  lines.flatMap((l) => {
    const w = windows.find((x) => l.words[0][1] >= x.from - 2 && l.words[0][1] < x.to);
    if (!w) return [l];
    // a raised line belongs to its shot: it is gone by the cut (2-frame fade), never floating over the next picture.
    // Words spoken after the cut start their own (normal) line, so none of them is lost.
    const inside = l.words.filter((x) => x[1] < w.to - 2), after = l.words.filter((x) => x[1] >= w.to - 2);
    const raised: CaptionLine = { ...l, words: inside, y: w.y, out: Math.min(l.out, w.to - 2) };
    return after.length ? [raised, { ...l, words: after }] : [raised];
  });

// Build caption lines from word timings (words.json: [{word, start, end}] in seconds), clause by clause:
// break at punctuation or at pauses >= pauseFrames; 3-6 words a line (max 7); 1-2 word remainders merge into a
// neighbour; a line never ends on a function word; lines shorter than minFrames merge forward when they can.
// Words pop `lead` frames early. Only words inside `ranges` (global frames; default [0, until)) are captioned.
// keywords (word -> colour, lower case) colour at most 2 words per line; per-range keywords add to / override them.
export const captionsFromWords = (
  words: { word: string; start: number; end: number }[],
  opts: {
    fps?: number; pauseFrames?: number; until?: number; keywords?: Record<string, string>; lead?: number;
    minWords?: number; maxWords?: number; hardMax?: number; minFrames?: number; ranges?: CaptionRange[];
  } = {},
): CaptionLine[] => {
  const { fps = 30, pauseFrames = 6, until = Infinity, keywords = {}, lead = 1, minWords = 3, maxWords = 6, hardMax = 7, minFrames = 30 } = opts;
  const ranges = (opts.ranges ?? [[0, until] as CaptionRange]).map((r) => (Array.isArray(r) ? { from: r[0], to: r[1] } : r));
  type Tok = { raw: string; clean: string; s: number; e: number; punct: boolean };
  const out: CaptionLine[] = [];
  const isFn = (t: Tok) => FUNCTION_WORDS.has(t.clean.toLowerCase());
  for (const r of ranges) {
    const toks: Tok[] = words
      .map((w) => ({ raw: w.word, clean: w.word.replace(/[^\w'%+-]/g, ""), s: Math.round(w.start * fps) - lead, e: Math.round(w.end * fps), punct: /[.!?,;:\u2014\u2013-]["')]*$/.test(w.word) }))
      .filter((t) => t.clean && t.s + lead >= r.from && t.s + lead < r.to);
    if (!toks.length) continue;
    // 1. clauses
    const clauses: Tok[][] = [[]];
    toks.forEach((t, i) => {
      clauses[clauses.length - 1].push(t);
      const next = toks[i + 1];
      // a pause after a function word is mid-phrase (TTS breath), not a clause break
      if (next && (t.punct || (next.s - t.e >= pauseFrames && !isFn(t)))) clauses.push([]);
    });
    // 2. split long clauses into balanced pieces, not after a function word
    let lines: Tok[][] = [];
    for (const c of clauses) {
      let rest = c;
      while (rest.length > hardMax || (rest.length > maxWords && rest.length >= 2 * minWords + 2)) {
        const n = Math.ceil(rest.length / maxWords);
        const ideal = rest.length / n;
        // score every cut: balance, never after a function word, prefer cutting before a phrase starter
        let cut = Math.ceil(ideal), best = Infinity;
        for (let k = minWords; k <= Math.min(hardMax, rest.length - 1); k++) {
          const left = rest.length - k;
          const sc = Math.abs(k - ideal) + (isFn(rest[k - 1]) ? 4 : 0) - (STARTERS.has(rest[k].clean.toLowerCase()) ? 1.5 : 0)
            + (left < minWords ? 3 : 0) + (left > hardMax * (n - 1) ? 5 : 0);
          if (sc < best) { best = sc; cut = k; }
        }
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      lines.push(rest);
    }
    // 3. merge short lines (< minWords words, or < minFrames on screen) into a neighbour when the result fits
    const dur = (i: number) => (lines[i + 1] ? lines[i + 1][0].s : lines[i][lines[i].length - 1].e + 8) - lines[i][0].s;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < lines.length; i++) {
        const l = lines[i];
        if (l.length >= minWords && dur(i) >= minFrames) continue;
        const prev = lines[i - 1], next = lines[i + 1];
        const endsSentence = /[.!?]["')]*$/.test(l[l.length - 1].raw);
        const prevSentence = prev && /[.!?]["')]*$/.test(prev[prev.length - 1].raw);
        // a fragment after a sentence end at the end of a range belongs to the next (uncaptioned) sentence: drop it
        if (!next && prevSentence && l.length < minWords) { lines.splice(i, 1); i--; continue; }
        const canPrev = prev && !prevSentence && prev.length + l.length <= hardMax && l[0].s - prev[prev.length - 1].e < 30;
        const canNext = next && next.length + l.length <= hardMax && next[0].s - l[l.length - 1].e < 30 && !endsSentence;
        const lPunct = l[l.length - 1].punct, prevPunct = prev && prev[prev.length - 1].punct;
        const gapPrev = prev ? l[0].s - prev[prev.length - 1].e : Infinity, gapNext = next ? next[0].s - l[l.length - 1].e : Infinity;
        const preferNext = !lPunct && (prevPunct || gapNext < gapPrev);
        if (canNext && (!canPrev || preferNext)) { lines[i + 1] = [...l, ...next]; lines.splice(i, 1); i--; }
        else if (canPrev) { lines[i - 1] = [...prev, ...l]; lines.splice(i, 1); i--; }
      }
    }
    // 4. never end on a function word: hand it to the next line, or pull the next word back
    for (let i = 0; i < lines.length - 1; i++) {
      const l = lines[i], n = lines[i + 1];
      if (!isFn(l[l.length - 1])) continue;
      if (n.length < hardMax && l.length > 1) { lines[i + 1] = [l[l.length - 1], ...n]; lines[i] = l.slice(0, -1); }
      else if (l.length < hardMax && n.length > 1) { lines[i] = [...l, n[0]]; lines[i + 1] = n.slice(1); }
    }
    lines = lines.filter((l) => l.length);
    // 5. timing + colour
    const kw = { ...keywords, ...("keywords" in r ? r.keywords ?? {} : {}) };
    lines.forEach((l, i) => {
      const next = lines[i + 1];
      const lastE = l[l.length - 1].e;
      let o = next && next[0].s - lastE < 8 + 12 ? next[0].s : lastE + 8; // hold until replaced; no blank gap < 8 f
      o = Math.max(o, l[0].s + minFrames);
      if (next) o = Math.min(o, Math.max(next[0].s, lastE + 2));
      let coloured = 0;
      const ws: CaptionWord[] = l.map((t) => {
        const c = kw[t.clean.toLowerCase()];
        const key = c && coloured < 2 ? (coloured++, c) : undefined;
        return [t.clean.toUpperCase(), t.s, key];
      });
      out.push({ words: ws, out: o, ...("pos" in r && r.pos ? { pos: r.pos } : {}), ...("ghost" in r && r.ghost ? { ghost: true } : {}) });
    });
  }
  return out;
};

// Persistent progress HUD, top-left: done chapters collapse to a number chip with a green check, the active one is a
// coloured pill with its name (wipes open over 3 frames, 2 frames before the title slam), an open loop shows "?".
export const Hud: React.FC<{ chapters: Chapter[]; from?: number; until?: number; openLoop?: boolean | "all" }> = (props) => <MeadowHud {...props} />;
