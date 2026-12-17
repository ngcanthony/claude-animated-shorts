import { M } from "./Theme";
import { holdForReading, readyBy } from "./readTime";
import type { FigureSpec, Guide, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import { addGymDayOutro } from "./gymDayPromo";
import { withPlates } from "./plates";
import words from "../public/voice-bench-short/words.json";
import art from "../public/meadow/art.json";

// "Bench press stuck? Check these 3 things" (~45 s portrait short, references/explainer/PORTRAIT.md).
// 3-item list: ghost hook -> ? ? ? tracker -> elbows (flared red angle -> tucked green 45-70°) -> bar path (straight
// line crossed out -> green J-curve) -> legs (the surprise at ~65 %: arrows down and back, butt on the bench) ->
// payoff (all guides lit) -> "so I built" app ending. No ribbons: the coloured caption word is the label.
// Narration: public/voice-bench-short (Gemini voice C). Facts: SCRIPT.md in the same folder.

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

const COL = { chest: M.ember, elbows: M.sun, path: M.sky, legs: M.wisteria, good: M.green, bad: M.hearth };
type Art = keyof typeof art;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Art, o: Partial<Img> = {}): Img => ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });
const clip = (name: string, o: Partial<Extract<FigureSpec, { kind: "video" }>> = {}): FigureSpec =>
  ({ kind: "video", src: `meadow/veo/${name}.webm`, transparent: true, loopFrames: 180, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const BG = { meadow: "meadow/bg/meadow.jpg", barn: "meadow/bg/barn.jpg" };

// ---- guide geometry, read off a 5 % grid (templates/scripts/grid_overlay.py)
// m_bench_bottom (side view, head left): bar touches the lower chest at ~(0.45, 0.33); lockout over the shoulders ~(0.36, 0.0)
const STRAIGHT: [number, number][] = [[0.455, 0.34], [0.455, 0.0]];
const JCURVE: [number, number][] = [[0.455, 0.34], [0.45, 0.24], [0.43, 0.15], [0.4, 0.07], [0.365, 0.01]];
// feet ~(0.88, 0.93): drive down and back toward the head; glutes stay on the pad (0.6-0.76, 0.55)
const legGuides = (a: number, draw = 6): Guide[] => [
  { type: "line", at: a, pts: [[0.96, 0.74], [0.9, 0.9]], tone: "good", arrow: "end", draw },
  { type: "line", at: a + 3, pts: [[0.86, 0.74], [0.8, 0.9]], tone: "good", arrow: "end", draw },
];
const buttGuide = (a: number): Guide => ({ type: "line", at: a, pts: [[0.6, 0.56], [0.76, 0.56]], tone: "good", draw: 8, mark: "check", markAt: [0.68, 0.47] });
// m_bench_ov_* (top-down): his left shoulder (screen right) ~(0.6, 0.29); torso line straight down
const SH: [number, number] = [0.6, 0.29];

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });

// Portrait-native stills (9:16, PORTRAIT §7.1): m_bench_p_* from the foot end, camera high, the whole press in frame.
// Coordinates read off a 5 % grid. Every label / mark / arrow tip lands at <= 55 % H on screen (PORTRAIT §4.1).
// (re-read after the rack edit: the left arm, screen left, shows the elbow angle best from this camera)
// elbow arrows (both arms): flared = red arrows pointing OUT from the elbows; tucked = green arrows pointing IN
// elbows read off a zoomed 1 % grid: tucked (bottom) L (0.30, 0.417) R (0.755, 0.496); flared L (0.295, 0.373) R (0.80, 0.446)
const elbowsOut = (a: number): Guide[] => [
  { type: "line", at: a, pts: [[0.265, 0.372], [0.12, 0.36]], tone: "bad", arrow: "end", draw: 6 },
  { type: "line", at: a + 3, pts: [[0.83, 0.448], [0.97, 0.458]], tone: "bad", arrow: "end", draw: 6, mark: "x", markAt: [0.9, 0.37] },
];
const elbowsIn = (a: number, mark = true): Guide[] => [
  { type: "line", at: a, pts: [[0.13, 0.405], [0.27, 0.417]], tone: "good", arrow: "end", draw: 6 },
  { type: "line", at: a + 3, pts: [[0.93, 0.49], [0.79, 0.496]], tone: "good", arrow: "end", draw: 6, ...(mark ? { mark: "check" as const, markAt: [0.83, 0.405] as [number, number] } : {}) },
];
const PB = { sh: [0.41, 0.34] as [number, number], el: [0.31, 0.43] as [number, number], elFlared: [0.29, 0.38] as [number, number], barLow: [0.545, 0.31] as [number, number], barTop: [0.52, 0.13] as [number, number] };
const legsArrows = (a: number): Guide[] => [
  { type: "line", at: a, pts: [[0.9, 0.58], [0.86, 0.76]], tone: "good", arrow: "end", draw: 6 },
  { type: "line", at: a + 3, pts: [[0.82, 0.58], [0.77, 0.76]], tone: "good", arrow: "end", draw: 6 },
];
const hold = (dur: number, from = 1, to = 1.12) => ({ type: "push" as const, from, to, frames: dur, ease: "inOutSine" as const });

// ================= HOOK (ghost caption, 0-4 s) =================
beat("hook", "bench press stuck", ({ at, dur }) => ({
  bg: BG.barn,
  // the bar stalled halfway: opens mid pull-out
  figures: [img("m_bench_p_stuck", { focus: [0.5, 0.33], focusAt: [0.5, 0.4], h: 1.75 })],
  camera: { type: "push", from: 1.4, to: 1.05, frames: Math.min(dur, 24), ease: "outQuad" },
  autoSnap: false, punch: [at("stuck")],
}));
beat("chest", "before you add", ({ at, dur }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_p_bottom", { focus: [0.54, 0.38], focusAt: [0.5, 0.42], h: 3.2, highlights: [hl("chest", at("chest"), COL.chest)] })],
  camera: hold(dur), autoSnap: false,
}));
beat("three", "check these three", ({ at, dur }) => ({
  in: "zoom", bg: BG.meadow,
  // he holds up three fingers on "three": the three checks, said with the hand (no number card, so the caption stays)
  figures: [img("m_three_fingers", { focus: [0.42, 0.36], focusAt: [0.48, 0.5], h: 1.4 })],
  camera: hold(dur, 1, 1.1), autoSnap: false, punch: [at("three")],
}));

// ================= 1. ELBOWS =================
beat("one", "number one your", ({ dur }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_p_bottom", { focus: [0.55, 0.36], focusAt: [0.5, 0.42], h: 1.6 })],
  camera: hold(dur, 1, 1.18), autoSnap: false,
}));
beat("flared", "flared straight out", ({ at }) => ({
  in: "cut", bg: BG.barn,
  // wrong first, same camera: elbows out at bar height, a red ✕ beside the elbow
  figures: [img("m_bench_p_flared", { focus: [0.54, 0.4], focusAt: [0.5, 0.42], h: 1.5, guides: elbowsOut(3) })],
  camera: { type: "static" }, autoSnap: false,
}));
beat("load", "they load your", ({ at }) => ({
  in: "cut", bg: BG.barn,
  figures: [img("m_bench_ov_flared", { focus: [0.64, 0.33], focusAt: [0.42, 0.4], h: 1.9, guides: [
    { type: "angle", at: 1, joint: SH, ref: [0.6, 0.5], arm: [0.715, 0.33], tone: "bad", toneAt: at("harder"),
      sweep: 10, r: 0.12, label: "~90°", labelAt: [0.74, 0.37] },
  ] })],
  camera: { type: "static" }, autoSnap: false, punch: [at("harder")],
}));
// tucked + the 45–70° readout on ONE image (the foot-end view), so neither idea gets cut short:
// green arrows draw in on "tuck", then the left arrow gives way to a protractor at his left shoulder on "forty-five"
// tucked + the 45–70° readout on ONE image (the foot-end view), so neither idea gets cut short:
// green arrows draw in on "tuck", then the right arrow (and its ✓) gives way to a protractor at his right shoulder
// on "forty-five"; the label sits below the elbow, inside the frame
beat("tuck", "them to about", ({ at, dur }) => {
  const a = at("fortyfive") - 6;
  const [l, r] = elbowsIn(3);
  return {
    in: "cut", bg: BG.barn,
    figures: [img("m_bench_p_bottom", { focus: [0.5, 0.4], focusAt: [0.47, 0.42], h: 1.45, guides: [
      l,
      { ...r, out: a },
      { type: "angle", at: a, joint: [0.655, 0.385], ref: [0.635, 0.53], arm: [0.755, 0.496], toneAt: at("seventy"),
        sweep: 10, r: 0.1, label: "45–70°", labelAt: [0.7, 0.6] },
    ] })],
    camera: hold(dur, 1, 1.04), autoSnap: false,
  };
});

// ================= 2. BAR PATH =================
beat("two", "number two the", ({ at, dur }) => ({
  in: "whip", bg: BG.barn,
  // the lockout image, with a dashed "path" arrow from the lower chest up to the bar on "path" (routed between his
  // left arm and his face; points read off a 5 % grid of m_bench_p_top): points at
  // the topic without answering it (the straight-vs-curve answer comes in the next shots)
  figures: [img("m_bench_p_top", { focus: [0.52, 0.3], focusAt: [0.5, 0.4], h: 1.45, guides: [
    { type: "line", at: at("path") - 4, pts: [[0.5, 0.4], [0.465, 0.28], [0.45, 0.17]], tone: "guide", dashed: true, arrow: "end", draw: 12 },
  ] })],
  camera: hold(dur, 1, 1.12), autoSnap: false, punch: [at("path")],
}));
beat("straight", "for most lifters", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_bottom", { focus: [0.43, 0.2], focusAt: [0.5, 0.38], h: 1.45, guides: [
    { type: "line", at: at("straight"), pts: STRAIGHT, tone: "bad", toneAt: at("down"), draw: 10, mark: "x", markAt: [0.5, 0.12] },
  ] })],
  camera: { type: "static" }, autoSnap: false,
}));
beat("touch", "lower it to", ({ at, dur }) => ({
  in: "cut", bg: BG.barn,
  // the touch point: the lower chest lights where the bar lands
  figures: [img("m_bench_p_bottom", { focus: [0.54, 0.38], focusAt: [0.5, 0.4], h: 2.6, highlights: [hl("chestlow", at("lower") + 6, COL.good)] })],
  camera: hold(dur), autoSnap: false,
}));
// "then press it up and back over your shoulders": one side-view shot, no cut. A Veo clip (first frame = the
// lower-chest still, last = the lockout still, so it shares their camera and crop) presses the bar off the lower
// chest, up and back over the shoulders, at its natural speed: the press runs clip frames 22-52 (24 fps), which is
// almost exactly the spoken "press … shoulders". Frames are keyed + cropped to the m_press box
// (public/meadow/veo/press/f014-f072.webp) and played through the image figure's seq, so the plate and guides line
// up. The green trail follows the bar's centre as tracked in the clip; the ✓ lands on "shoulders".
const CLIP = Array.from({ length: 59 }, (_, i) => 14 + i);
const BAR_PATH: [number, number][] = [[0.434, 0.422], [0.428, 0.409], [0.421, 0.364], [0.415, 0.297], [0.407, 0.229], [0.4, 0.197], [0.392, 0.189]];
beat("jcurve", "then press it", ({ at }) => {
  const a = at("press") - 2; // clip frame 22 (lift-off) lands here
  const t = (k: number) => Math.round(a + ((k - 22) * 30) / 24);
  return {
    in: "whip", bg: BG.barn,
    figures: [img("m_press_0", { focus: [0.42, 0.3], focusAt: [0.5, 0.41], h: 1.05,
      seq: { srcs: CLIP.map((k) => `meadow/veo/press/f${String(k).padStart(3, "0")}.webp`), at: CLIP.map((k, i) => (i === 0 ? 0 : t(k))), xf: 1 },
      guides: [
        { type: "line", at: t(24), pts: BAR_PATH, tone: "good", draw: t(51) - t(24), arrow: "end", mark: "check", markAt: [0.3, 0.13] },
      ] })],
    camera: { type: "static" }, autoSnap: false,
  };
});

// ================= 3. LEGS (the surprise) =================
beat("upper", "number three isn't", ({ dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { frame: "waist" })],
  camera: hold(dur, 1, 1.1), autoSnap: false,
}));
beat("legs", "it's your legs", ({ at, dur }) => ({
  in: "zoom", bg: BG.barn,
  figures: [img("m_bench_p_legs", { focus: [0.74, 0.7], focusAt: [0.5, 0.44], h: 1.35 })],
  camera: hold(dur, 1.25, 1), autoSnap: false, punch: [at("legs")],
}));
// low front view from the foot end: he is lying on the bench (not standing), shoes planted wide in the foreground;
// on "drive" green arrows press down both shins into the floor
beat("feet", "plant your feet", ({ at, dur }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_p_feet_front", { focus: [0.5, 0.85], focusAt: [0.5, 0.49], h: 1.1, guides: [
    { type: "line", at: at("drive"), pts: [[0.235, 0.64], [0.235, 0.8]], tone: "good", arrow: "end", draw: 6 },
    { type: "line", at: at("drive") + 3, pts: [[0.765, 0.64], [0.765, 0.8]], tone: "good", arrow: "end", draw: 6 },
  ] })],
  camera: hold(dur, 1, 1.05), autoSnap: false,
}));
beat("butt", "butt on the", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // wrong (hips up, red ✕) -> right (glutes on the pad, green ✓) on "the"; the shot holds into "it gives your" so the
  // ✓ stays up ~1.6 s (it was 7 f when the swap waited for "bench" and the cut came on "it")
  figures: [img("m_bench_p_hips_up", { focus: [0.55, 0.5], focusAt: [0.5, 0.42], h: 1.5,
    alt: { src: art.m_bench_p_legs.src, masks: art.m_bench_p_legs.masks }, swap: at("the"), once: true,
    guides: [
      { type: "line", at: 2, out: at("the"), pts: [[0.42, 0.53], [0.62, 0.53]], tone: "bad", draw: 6, mark: "x", markAt: [0.52, 0.3] },
      { type: "line", at: at("the") + 2, pts: [[0.42, 0.53], [0.62, 0.53]], tone: "good", draw: 6, mark: "check", markAt: [0.52, 0.38] },
    ] })],
  camera: { type: "static" }, autoSnap: false,
}));
beat("base", "press a stable", ({ at, dur }) => ({
  in: "cut", bg: BG.barn,
  figures: [img("m_bench_p_legs", { focus: [0.72, 0.68], focusAt: [0.5, 0.46], h: 1.15, guides: legsArrows(at("stable")) })],
  camera: hold(dur), autoSnap: false,
}));

// ================= PAYOFF: every cue lit on one picture =================
beat("payoff", "elbows tucked bar", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_p_bottom", { focus: [0.5, 0.45], focusAt: [0.5, 0.42], h: 1.3, guides: [
    ...elbowsIn(2, false),
    { type: "line", at: at("bar"), pts: [PB.barLow, PB.barTop], tone: "good", arrow: "end", draw: 6 },
  ], highlights: [hl("chest", at("low"), COL.good)] })],
  camera: { type: "push", from: 1.08, to: 1.0, frames: 40, ease: "outQuad" },
  autoSnap: false,
}));

// ================= BRIDGE =================
beat("fix", "fix those and", ({ dur }) => ({
  in: "whip", bg: BG.barn,
  // the press moving again: a Veo clip of full-range reps from the foot-end camera (first = last frame = the bottom
  // still, 9:16): chest -> lockout -> chest -> lockout. The clip's 1.5 s lockout hold is cut and a second press spliced
  // on where the bar is back on the chest (splices at matching bar heights). Keyed and cropped to the still's box
  // (public/meadow/veo/reps/f000-f083.webp), played at 24 fps through the image figure's seq so the plate lines up
  figures: [img("m_bench_p_bottom", { focus: [0.52, 0.32], focusAt: [0.5, 0.45], h: 1.45,
    seq: { srcs: Array.from({ length: 84 }, (_, k) => `meadow/veo/reps/f${String(k).padStart(3, "0")}.webp`),
      at: Array.from({ length: 84 }, (_, k) => Math.round((k * 30) / 24)), xf: 1 } })],
  camera: hold(dur), autoSnap: false,
}));
beat("notebook", "the hard part", ({ at, dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_prop_notebook", { focus: [0.5, 0.5], focusAt: [0.5, 0.4], h: 0.75 })],
  overlays: [{ type: "pill", at: at("last"), text: "Last week: ?", tone: "time", x: 0.5, y: 0.24, rot: -3 }],
  camera: hold(dur), autoSnap: false,
}));

// ================= APP ENDING =================
addGymDayOutro(beat);

// ---- resolve beats to shots (same pass as pushupStory.ts, including the reading-time hold)
const PROPS = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "dumbbells"]);
const build = (words: Word[], audio: string): Story => {
  W = words.map((w) => ({ t: norm(w.word), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) })).filter((w) => w.t);
  const starts: number[] = [];
  let cursor = 0;
  for (const b of beats) {
    const i = find(b.start, cursor);
    starts.push(i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2));
    cursor = W[i].s + 1;
  }
  const END = W[W.length - 1].e + 20; // portrait: end <= 25 f after the last word, no end card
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
    const next = holdForReading(spoken, END, (k) => readyBy(cuts[k], cur[k].overlays), 60, 24); // portrait: shots may be 0.8 s
    if (next.every((v, i) => v === cuts[i])) break;
    cuts = next;
  }
  starts.splice(0, starts.length, ...cuts);
  const shots: Shot[] = make(starts);
  const startOf = (id: string) => starts[beats.findIndex((b) => b.id === id)];
  const wordAt = (phrase: string) => W[find(phrase, 0)].s;
  const END_F = END;
  return {
    audio,
    captions: captionsFromWords(words, {
      ranges: [{ from: 0, to: startOf("one"), ghost: true }, [startOf("one"), END_F]],
      maxWords: 5, hardMax: 6, minWords: 2,
      keywords: {
        stuck: COL.bad, chest: COL.chest, three: M.sun, elbows: COL.elbows, harder: COL.bad, "forty-five": COL.good,
        path: COL.path, lower: COL.good, legs: COL.legs, drive: COL.good, base: COL.good,
        driving: COL.legs, again: COL.good, numbers: M.sun, free: COL.good, beat: M.sun,
      },
    }),
    chapters: [
      { label: "Elbows", color: COL.elbows, from: startOf("one") },
      { label: "Bar path", color: COL.path, from: startOf("two") },
      { label: "Legs", color: COL.legs, from: wordAt("legs") },
    ],
    hudFrom: wordAt("three") - 4, hudUntil: startOf("app"), openLoop: "all",
    shots,
  };
};

export const benchShortStory: Story = build(words, "voice-bench-short/voice.wav");
