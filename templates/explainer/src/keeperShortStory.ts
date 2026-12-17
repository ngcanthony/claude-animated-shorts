import { M } from "./Theme";
import { holdForReading, readyBy } from "./readTime";
import type { FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords, liftCaptions } from "./Captions";
import { addGymDayOutro } from "./gymDayPromo";
import { withPlates } from "./plates";
import words from "../public/voice-keeper-short/words.json";
import art from "../public/meadow/art.json";

// "The old gym that fixed my squat" (~46 s portrait short, first-person story with 3 lessons; PORTRAIT §2.2, §13).
// Built from the benchShortStory.ts template. Setting: an old wooden bathhouse gym at dusk. Original characters only
// (our man + an original old keeper). Narration: public/voice-keeper-short (Gemini voice C). Facts: SCRIPT.md there.
// ghost hook (doorway -> stuck squat -> keeper watches -> three fingers) -> 1 slow down (3 s lowering clip + counter)
// -> 2 breathe (steam in, belly, keeper tests the brace, stand up, steam out) -> 3 write it down (the surprise: chalk
// tallies grow) -> payoff (a full smooth rep) -> chalk wiped -> app ending.

const FPS = 30;
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
type Word = { word: string; start: number; end: number };
let W: { t: string; s: number; e: number }[] = [];
const find = (phrase: string, from: number) => {
  const p = phrase.split(/\s+/).map(norm);
  const i = W.findIndex((x, k) => x.s >= from && p.every((q, j) => W[k + j]?.t === q));
  if (i < 0) throw new Error(`"${phrase}" not found after frame ${from}`);
  return i;
};

const COL = { slow: M.sun, breath: M.sky, write: M.wisteria, burn: M.ember, good: M.green, bad: M.hearth };
type Art = keyof typeof art;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Art, o: Partial<Img> = {}): Img => ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const BG = "meadow/bg/bathhouse.jpg";
const hold = (dur: number, from = 1, to = 1.12) => ({ type: "push" as const, from, to, frames: dur, ease: "inOutSine" as const });

// The squat clip: Veo, first frame = m_sq_side_top, last = m_sq_side_bottom (so it has to reach full depth), keyed and
// cropped to that group's box (public/meadow/veo/squat/f014-f044.webp = one clean, even descent; checked against the
// bottom still: head drop 0.429 vs 0.421 of frame height). Played slow for "three full seconds", reversed to stand up.
const SQ = (k: number) => `meadow/veo/squat/f${String(k).padStart(3, "0")}.webp`;
const DOWN = Array.from({ length: 31 }, (_, i) => 14 + i);
const UP = [...DOWN].reverse();
// The slow descent ("three full seconds"): 31 clip frames stretched to 90 held each picture 3 frames (10 fps, choppy).
// meadow/veo/squat_slow/s000-s089.webp = the same clip motion-interpolated to 85.26 fps (ffmpeg minterpolate mci, on
// the green-screen clip before keying; head drop checked smooth and monotonic, full depth kept), standing-still frames
// cut, so exactly 90 pictures fill the 90-frame timer: one new picture every frame.
const SLOW = Array.from({ length: 90 }, (_, i) => `meadow/veo/squat_slow/s${String(i).padStart(3, "0")}.webp`);
// frames of a clip-frame list spread over n video frames, starting at a
const spread = (ks: number[], a: number, n: number) => ks.map((_, i) => (i === 0 ? 0 : Math.round(a + (i * n) / (ks.length - 1))));
// Framing rule (PORTRAIT §13.5, edge_check.py): wherever a subject touches its picture's border, that border sits off
// screen; every free edge stays inside. Squat pictures: the rack foot touches the left border -> left border just off
// the screen's left edge, head top ~21 % H (under the tracker), shoes ~91 % H, the right side free for the timer.
const sqImg = (o: Partial<Img>) => img("m_sq_side_top", { focus: [0.55, 0.4], focusAt: [0.36, 0.483], h: 1.2, ...o });
// keeper pictures end at his waist (bottom border): h 1.3 puts that border below the screen, head under the tracker
const keeperImg = (k: Art, o: Partial<Img> = {}) => img(k, { focus: [0.5, 0.3], focusAt: [0.5, 0.44], h: 1.3, ...o });

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });

// ================= HOOK (ghost caption, 0-9 s) =================
beat("enter", "the first time", ({ dur }) => ({
  bg: BG,
  // from behind, stepping through the bathhouse doorway at dusk
  figures: [img("m_k_enter", { focus: [0.5, 0.45], focusAt: [0.49, 0.5], h: 1.16 })],
  camera: { type: "push", from: 1.0, to: 1.22, frames: dur, ease: "inOutSine" }, autoSnap: false,
}));
beat("stuck", "i couldn't even", ({ at, dur }) => ({
  in: "whip", bg: BG,
  figures: [img("m_sq_stuck", { focus: [0.5, 0.36], focusAt: [0.5, 0.44], h: 1.2 })],
  camera: { type: "push", from: 1.35, to: 1.05, frames: Math.min(dur, 24), ease: "outQuad" }, autoSnap: false, punch: [at("squat")],
}));
beat("keeper", "the old keeper", ({ dur }) => ({
  in: "whip", bg: BG,
  figures: [keeperImg("m_keeper_watch")],
  camera: hold(dur, 1, 1.1), autoSnap: false,
}));
beat("three", "three things", ({ at, dur }) => ({
  in: "zoom", bg: BG,
  // the count is a gesture (PORTRAIT §13.1): three fingers up, the "?" slots appear
  figures: [keeperImg("m_keeper_three", { h: 1.14, focusAt: [0.5, 0.49] })],
  camera: hold(dur, 1, 1.1), autoSnap: false, punch: [at("three")],
}));

// ================= 1. SLOW DOWN =================
beat("one", "number one slow", ({ dur }) => ({
  in: "whip", bg: BG,
  figures: [sqImg({})],
  camera: hold(dur, 1, 1.08), autoSnap: false,
}));
beat("lower", "he made me", ({ at }) => {
  const a = at("he") + 2; // the descent takes exactly 90 frames = three seconds, timed on screen; "3.0s" holds to the cut
  return {
    in: "cut", bg: BG,
    figures: [sqImg({ seq: { srcs: SLOW, at: SLOW.map((_, i) => (i === 0 ? 0 : a + i - 1)), xf: 1 } })],
    // a stopwatch beside him (in the free right side, never over his face) times the descent: 0.0 -> 3.0 s
    overlays: [{ type: "timer", at: a, frames: 90, seconds: 3, x: 0.79, y: 0.37, size: 0.3, color: COL.slow }],
    camera: { type: "static" }, autoSnap: false,
  };
});
beat("drop", "i had to", ({ at, dur }) => ({
  in: "whip", bg: BG,
  figures: [img("m_k_plate_off2", { focus: [0.5, 0.5], focusAt: [0.5, 0.55], h: 0.92 })],
  camera: hold(dur, 1, 1.12), autoSnap: false, punch: [at("drop")],
}));
beat("burn", "and it still", ({ at, dur }) => ({
  in: "cut", bg: BG,
  figures: [img("m_sq_stuck", { focus: [0.5, 0.36], focusAt: [0.5, 0.45], h: 1.25, highlights: [hl("quads", at("burned") - 4, COL.burn)] })],
  camera: { type: "static" }, autoSnap: false,
}));

// ================= 2. BREATHE =================
beat("two", "number two breathe", ({ dur }) => ({
  in: "whip", bg: BG,
  // steam drawn in through his nose
  figures: [img("m_k_breath_in", { focus: [0.5, 0.3], focusAt: [0.5, 0.45], h: 1.3 })],
  camera: hold(dur, 1, 1.12), autoSnap: false,
}));
beat("belly", "a big breath", ({ at, dur }) => ({
  in: "cut", bg: BG,
  figures: [img("m_k_breath_in", { focus: [0.5, 0.45], focusAt: [0.5, 0.52], h: 1.45, highlights: [hl("abs", at("belly") - 4, COL.breath)] })],
  camera: hold(dur, 1, 1.06), autoSnap: false,
}));
beat("punch", "brace like you're", ({ at, dur }) => ({
  in: "whip", bg: BG,
  // the keeper tests the brace with his fist: the belly stays lit
  figures: [img("m_k_punch", { focus: [0.5, 0.42], focusAt: [0.5, 0.53], h: 1.6 })],
  camera: hold(dur, 1, 1.04), autoSnap: false, punch: [at("punched")],
}));
beat("standup", "squat down slowly", ({ at, dur }) => {
  // a whole rep, spoken and shown: he lowers on "squat down slowly" and reaches the bottom as "stand" starts, then
  // drives up on "stand up" (rising faster than lowering is the lesson). Both directions sample the smooth 90-picture
  // descent, so every frame is a new picture.
  const bottom = at("stand") + 2, n1 = bottom + 1, n2 = dur - 2 - (bottom + 2);
  const down = Array.from({ length: n1 }, (_, i) => SLOW[Math.round((i * 89) / (n1 - 1))]);
  const up = Array.from({ length: n2 }, (_, i) => SLOW[Math.round(89 - (i * 89) / (n2 - 1))]);
  return {
    in: "cut", bg: BG,
    figures: [sqImg({ seq: { srcs: [...down, ...up], at: [...down.map((_, i) => (i === 0 ? 0 : i - 1)), ...up.map((_, i) => bottom + 2 + i - 1)], xf: 1 } })],
    camera: { type: "static" }, autoSnap: false,
  };
});
beat("out", "breathe out", ({ dur }) => ({
  in: "cut", bg: BG,
  // a puff of steam out at the top
  figures: [img("m_k_breath_out", { focus: [0.5, 0.3], focusAt: [0.5, 0.45], h: 1.3 })],
  camera: hold(dur, 1, 1.1), autoSnap: false,
}));

// ================= 3. WRITE IT DOWN (the surprise) =================
beat("notlift", "number three wasn't", ({ dur }) => ({
  in: "whip", bg: BG,
  figures: [keeperImg("m_keeper_three", { h: 1.26, focusAt: [0.49, 0.44] })],
  camera: hold(dur, 1, 1.1), autoSnap: false,
}));
beat("write", "write it down", ({ at, dur }) => ({
  in: "zoom", bg: BG,
  figures: [img("m_k_chalk_write", { focus: [0.5, 0.42], focusAt: [0.645, 0.4], h: 1.9 })],
  camera: { type: "static" }, autoSnap: false,
}));
beat("tally", "every set every", ({ at, dur }) => ({
  in: "cut", bg: BG,
  // the tallies grow on every / every / every
  figures: [img("m_prop_tally_1", { focus: [0.5, 0.4], focusAt: [0.5, 0.42], h: 2.0,
    seq: { srcs: [art.m_prop_tally_1.src, art.m_prop_tally_2.src, art.m_prop_tally_3.src], at: [0, at("rep") - 2, at("week") - 2], xf: 4 } })],
  camera: hold(dur, 1, 1.08), autoSnap: false,
}));
beat("quote", "you can't beat", ({ dur }) => ({
  in: "whip", bg: BG,
  figures: [keeperImg("m_keeper_wise", { h: 1.21, focusAt: [0.48, 0.48] })],
  camera: hold(dur, 1, 1.1), autoSnap: false,
}));

// ================= PAYOFF: one smooth, full rep =================
beat("lighter", "week by week", ({ at }) => {
  const n = Math.round((DOWN.length * 30) / 24);
  const ks = [...DOWN, ...UP.slice(1)];
  const ts = [...spread(DOWN, 4, n), ...spread(UP, 4 + n, n).slice(1)];
  return {
    in: "whip", bg: BG,
    figures: [sqImg({ seq: { srcs: ks.map(SQ), at: ts, xf: 1 } })],
    camera: { type: "push", from: 1.06, to: 1.0, frames: 40, ease: "outQuad" }, autoSnap: false, punch: [at("lighter")],
  };
});
beat("wiped", "but chalk wipes", ({ at }) => ({
  in: "whip", bg: BG,
  figures: [img("m_prop_tally_full", { focus: [0.5, 0.4], focusAt: [0.5, 0.42], h: 2.0,
    // the full and wiped posts are one edit pair (same post, same crop), so only the chalk changes. The towel wipe plays over "chalk wipes" (12 f), then the wiped post holds >= 1 s through "off. So" (the app
    // ending starts on "I built", so the wiped post is never cut short)
    seq: { srcs: [art.m_prop_tally_full.src, art.m_prop_tally_wiped.src], at: [0, at("chalk")], xf: 12 } })],
  camera: { type: "static" }, autoSnap: false,
}));

// ================= APP ENDING =================
addGymDayOutro(beat, { bg: BG, appStart: "i built" });

// ---- resolve beats to shots (the benchShortStory.ts pass, including the reading-time hold)
// per-beat start offsets (frames), e.g. { standup: -9 } to cut a few frames before the beat's first word
const SHIFT: Record<string, number> = {};
const PROPS = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "dumbbells"]);
const build = (words: Word[], audio: string): Story => {
  W = words.map((w) => ({ t: norm(w.word), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) })).filter((w) => w.t);
  const starts: number[] = [];
  let cursor = 0;
  for (const b of beats) {
    const i = find(b.start, cursor);
    starts.push(i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2) + (SHIFT[b.id] ?? 0));
    cursor = W[i].s + 1;
  }
  const END = W[W.length - 1].e + 20;
  const spoken = [...starts];
  const make = (st: number[]) => beats.map((b, k) => {
    const t0 = st[k];
    const dur = (k + 1 < beats.length ? st[k + 1] : END) - t0;
    const s = b.make({ dur, at: (word: string) => W[find(word, spoken[k])].s - t0 });
    s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o))
      .map((o) => ("at" in o && (o as { at: number }).at < 4 && o.type !== "title" && o.type !== "phone" ? ({ ...o, at: 4 } as Overlay) : o));
    return withPlates({ id: b.id, dur, ...s } as Shot);
  });
  let cuts = [...starts];
  for (let pass = 0; pass < 4; pass++) {
    const cur = make(cuts);
    const next = holdForReading(spoken, END, (k) => readyBy(cuts[k], cur[k].overlays), 60, 24);
    if (next.every((v, i) => v === cuts[i])) break;
    cuts = next;
  }
  starts.splice(0, starts.length, ...cuts);
  const shots: Shot[] = make(starts);
  const startOf = (id: string) => starts[beats.findIndex((b) => b.id === id)];
  const wordAt = (phrase: string) => W[find(phrase, 0)].s;
  return {
    audio,
    // the lit stomach (belly) and thighs (burn) sit in the caption band: their lines go above them, over the chest
    captions: liftCaptions(captionsFromWords(words, {
      ranges: [{ from: 0, to: startOf("one"), ghost: true }, [startOf("one"), END]],
      maxWords: 5, hardMax: 6, minWords: 2,
      keywords: {
        squat: COL.bad, one: M.sun, three: M.sun, slow: COL.slow, seconds: COL.slow, burned: COL.burn,
        breathe: COL.breath, belly: COL.breath, punched: COL.bad, write: COL.write, wrote: COL.write,
        lighter: COL.good, chalk: COL.write, free: COL.good, beat: M.sun,
      },
    }), [
      { from: startOf("belly"), to: startOf("punch"), y: 0.49 }, // abs at 51-70 % H
      { from: startOf("punch"), to: startOf("standup"), y: 0.49 }, // abs + the keeper's fist at 47-75 % H: over the chest
      { from: startOf("burn"), to: startOf("two"), y: 0.58 }, // thighs at 62-70 % H
    ]),
    chapters: [
      { label: "Slow down", color: COL.slow, from: startOf("one") },
      { label: "Breathe", color: COL.breath, from: startOf("two") },
      { label: "Write it", color: COL.write, from: wordAt("write") },
    ],
    hudFrom: wordAt("three") - 4, hudUntil: startOf("app"), openLoop: "all",
    shots,
  };
};

export const keeperShortStory: Story = build(words, "voice-keeper-short/voice.wav");
