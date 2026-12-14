import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, T, at, clamp01 } from "./spec";
import { ANTON, ANTON_CAP, useLook } from "./Look";
import type { CaptionLine, CaptionWord, Chapter } from "./types";

// Kinetic caption. The line is laid out for the whole phrase up front (centred), and each word pops in place
// on its spoken frame: frame 0 = 112 % width / 50 % opacity / 2 px blur, frame 1 = final. Previous words never move.
// The reference videos caption the hook (first ~15-20 s) and a few payoff beats only; the rest is labels/callouts.
// pos "bottom" (default): one line at the bottom, shrunk to fit. pos "top": payoff caption at top-centre, up to 2 lines.
export const Captions: React.FC<{ lines: CaptionLine[] }> = ({ lines }) => {
  const f = useCurrentFrame();
  const L = useLook();
  // the latest line that has started wins (a new chunk replaces the previous one)
  let line: CaptionLine | undefined;
  for (const l of lines) if (f >= l.words[0][1] && f < l.out + T.lineOut && (!line || l.words[0][1] >= line.words[0][1])) line = l;
  if (!line) return null;
  const fade = f >= line.out ? clamp01(1 - (f - line.out) / T.lineOut) : 1;
  const top = line.pos === "top";
  // Anton caps average ~0.43 em per glyph + 0.27 em word gaps; bottom = one line in 75 % W (90 % vertical); top = 2 lines in 70 % W
  const chars = line.words.reduce((a, [w]) => a + w.length, 0);
  const em = chars * 0.43 + (line.words.length - 1) * 0.27;
  const size = Math.min(L.capH / ANTON_CAP, ((top ? 1.4 : L.vertical ? 0.9 : 0.75) * L.W) / em);
  const pos: React.CSSProperties = top
    ? { top: 0.1 * L.H, left: "15%", right: "15%", whiteSpace: "normal", lineHeight: 1.12 }
    : { top: L.capBaseline * L.H - L.capH * 1.17, left: 0, right: 0, whiteSpace: "nowrap", lineHeight: 1 };
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", ...pos, textAlign: "center", opacity: fade, fontFamily: ANTON, fontSize: size, textTransform: "uppercase" }}>
        {line.words.map(([w, wf, key], i) => {
          const k = f - wf;
          const p = k < 0 ? { sx: 1, o: 0, blur: 0 } : at(T.wordPop, k);
          return (
            <span key={i} style={{
              display: "inline-block", marginRight: i < line.words.length - 1 ? size * 0.27 : 0, transform: `scaleX(${p.sx})`, transformOrigin: "left",
              opacity: p.o, filter: p.blur ? `blur(${p.blur}px)` : undefined, color: key ?? C.white,
              textShadow: `0 ${2 * L.u}px ${3 * L.u}px #000, 0 0 ${2 * L.u}px #000, 0 0 ${1 * L.u}px #0a0a0c`,
            }}>{w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// Words that must not end a caption line (they lean on the next word).
const FUNCTION_WORDS = new Set(("a an the to of and or but in on at for from by with into onto your my our their his her its "
  + "is are was were be been am it's that this these those if so as than then how what when where which who you're you "
  + "we they i it can will would should could just very more most not don't no do does").split(/\s+/));

const STARTERS = new Set("the a an that which who and but or so because to for with when if then while".split(" "));

export type CaptionRange = [from: number, to: number] | { from: number; to: number; keywords?: Record<string, string>; pos?: "bottom" | "top" };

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
      out.push({ words: ws, out: o, ...("pos" in r && r.pos ? { pos: r.pos } : {}) });
    });
  }
  return out;
};

// Persistent progress HUD, top-left: done chapters collapse to a number chip with a green check, the active one is a
// coloured pill with its name (wipes open over 3 frames, 2 frames before the title slam), an open loop shows "?".
export const Hud: React.FC<{ chapters: Chapter[]; from?: number; openLoop?: boolean }> = ({ chapters, from = 0, openLoop }) => {
  const f = useCurrentFrame();
  const L = useLook();
  if (f < from || !chapters.length) return null;
  const h = 30 * L.u; // reference HUD row is 45 px tall at 718p including padding
  const cap = h * 0.5;
  const active = chapters.reduce((a, c, i) => (f >= c.from - 2 ? i : a), -1);
  return (
    <div style={{ position: "absolute", left: 15 * L.u, top: L.hudY * L.H + 14 * L.u * 0.3, display: "flex", gap: 6 * L.u, opacity: clamp01((f - from) / 4) }}>
      {chapters.map((c, i) => {
        const chip: React.CSSProperties = { height: h, minWidth: h, borderRadius: h * 0.25, display: "flex", alignItems: "center", justifyContent: "center",
          fontFamily: ANTON, fontSize: cap / ANTON_CAP, color: C.white, position: "relative" };
        if (i === active) {
          const w = at(T.hudWipe, f - (c.from - 2));
          return (
            <div key={i} style={{ ...chip, background: c.color, padding: `0 ${h * 0.35}px`, clipPath: `inset(0 ${(1 - w) * 100}% 0 0)`, boxShadow: `0 0 ${10 * L.u}px ${c.color}88`, whiteSpace: "nowrap" }}>
              {i + 1}&nbsp;&nbsp;{c.label.toUpperCase()}
            </div>
          );
        }
        if (i < active)
          return (
            <div key={i} style={{ ...chip, background: "#1a2233" }}>
              {i + 1}
              <div style={{ position: "absolute", right: -h * 0.18, top: -h * 0.18, width: h * 0.42, height: h * 0.42, borderRadius: "50%", background: C.good,
                fontSize: h * 0.32, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "sans-serif" }}>✓</div>
            </div>
          );
        const mystery = openLoop && i === chapters.length - 1;
        return (
          <div key={i} style={{ ...chip, background: "#0d1320", border: `${1.5 * L.u}px solid ${mystery ? C.purple : "#2a3346"}`, color: mystery ? C.purple : "#8890a0" }}>
            {mystery ? "?" : i + 1}
          </div>
        );
      })}
    </div>
  );
};
