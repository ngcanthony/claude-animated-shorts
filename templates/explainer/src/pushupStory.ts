import { M } from "./Theme";
import { holdForReading, readyBy } from "./readTime";
import type { Callout, FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import { addGymDayPromo, GYM_DAY_PROMO_KEYWORDS } from "./gymDayPromo";
import words from "../public/voice-pushup-dark-horse/words.json";
import art from "../public/meadow/art.json";

// "The Dark Horse of Chest Exercises" (~1:45): hook (open loop: a study where it matched a light bench press) ->
// reveal (the push-up) -> 4 reasons: heavier than you think / the study (loop pays off) / shoulder blades /
// deeper stretch, with the Gym Day mid-roll after reason 2 -> how to -> comment question -> Gym Day end card.
// Narration: public/voice-pushup-dark-horse (Gemini voice C). Every shot starts on a spoken phrase and every overlay
// is pinned to a spoken word, so re-narrating keeps the edit in sync. Facts: see the voice folder's SCRIPT.txt.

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

// one colour per reason; the chest wash is ember everywhere; green = right, hearth red = wrong
const COL = { chest: M.ember, r1: M.sun, r2: M.sky, r3: M.wisteria, r4: M.ember, good: M.green, bad: M.hearth };
type Art = keyof typeof art;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Art, o: Partial<Img> = {}): Img => ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });
const swapTo = (k: Art, at: number) => ({ alt: { src: art[k].src, masks: art[k].masks }, swap: at, once: true });
const clip = (name: string, o: Partial<Extract<FigureSpec, { kind: "video" }>> = {}): FigureSpec =>
  ({ kind: "video", src: `meadow/veo/${name}.webm`, transparent: true, loopFrames: 180, h: 0.95, y: 0.52, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const co = (mask: string, at: number, text: string, color?: string, o: Partial<Callout> = {}): Callout => ({ mask, at, text, color, ...o });
const BG = { meadow: "meadow/bg/meadow.jpg", barn: "meadow/bg/barn.jpg", valley: "meadow/bg/sky.jpg" };
// a reason's title over the first shot of its chapter, held long enough to read, then the shot plays on
const reason = (n: number, text: string, color: string): Overlay => ({ type: "title", at: 2, out: 72, text, kicker: `Reason ${n}`, color });

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });

// ================= HOOK =================
beat("hook", "there's a chest", ({ at }) => ({
  bg: BG.barn,
  figures: [clip("bench", { h: 0.9, x: 0.4, y: 0.55 })],
  overlays: [{ type: "pill", at: at("light"), text: "= Bench press?", tone: "info", x: 0.82, y: 0.26, rot: -3 }],
  autoSnap: false, punch: [at("bench")],
}));
beat("nogear", "it needs no", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_think", { h: 1.0, x: 0.3, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("bench"), text: "No bench", tone: "bad", x: 0.74, y: 0.26 },
    { type: "pill", at: at("barbell"), text: "No barbell", tone: "bad", x: 0.74, y: 0.46, rot: 2 },
    { type: "pill", at: at("spotter"), text: "No spotter", tone: "bad", x: 0.74, y: 0.66, rot: -2 },
  ],
}));
beat("reveal", "and almost nobody", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.24, y: 0.52 })],
  overlays: [{ type: "mystery", at: at("nobody"), x: 0.66, y: 0.45, cardW: 300, cards: [{ q: true, text: "Push-up", color: COL.chest, flipAt: at("pushup") }] }],
  autoSnap: false, punch: [at("pushup")],
}));
beat("four", "here are four", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("pushup", { h: 0.62, x: 0.36, y: 0.6 })],
  overlays: [{ type: "bignum", at: at("four"), text: "4", caption: "REASONS", x: 0.8, y: 0.4, color: M.sun, h: 0.3 }],
  autoSnap: false, punch: [at("four")],
}));

// ================= 1. HEAVIER THAN YOU THINK =================
beat("r1", "a normal pushup", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("pushup", { h: 0.62, x: 0.4, y: 0.62 })],
  overlays: [reason(1, "Heavier than you think", COL.r1), { type: "pill", at: at("twothirds"), text: "≈ 64% bodyweight", tone: "info", x: 0.78, y: 0.2 }],
  autoSnap: false,
}));
beat("feet", "put your feet", ({ at }) => ({
  in: "cut", bg: BG.barn,
  figures: [clip("pushup_feet", { h: 0.62, x: 0.42, y: 0.62 })],
  overlays: [{ type: "pill", at: at("seventy"), text: "≈ 70%+", tone: "info", x: 0.8, y: 0.2 }],
  autoSnap: false,
}));
beat("pounds", "for a hundredseventyfivepound", ({ at }) => ({
  in: "whip", bg: BG.valley,
  figures: [img("m_pushup", { h: 0.5, x: 0.38, y: 0.62, highlights: [hl("chest", at("lifter"), COL.chest, { pulse: 30 })] })],
  autoSnap: false,
  overlays: [
    { type: "pill", at: at("lifter"), text: "175 lb lifter (79 kg)", tone: "info", x: 0.74, y: 0.2 },
    { type: "bignum", at: at("hundred"), text: "112 lb", caption: "EVERY REP · 51 KG", x: 0.74, y: 0.5, color: COL.r1, h: 0.22 },
  ],
}));

// ================= 2. THE STUDY (the open loop pays off) =================
beat("r2", "in an eightweek", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [
    img("m_bench_bottom", { h: 0.5, x: 0.26, y: 0.6, highlights: [hl("chest", at("bench"), COL.chest)] }),
    img("m_pushup", { h: 0.3, x: 0.68, y: 0.62, highlights: [hl("chest", at("pushups"), COL.chest)] }),
  ],
  overlays: [
    reason(2, "The study", COL.r2),
    { type: "pill", at: at("light"), text: "Light bench", tone: "info", x: 0.27, y: 0.86 },
    { type: "pill", at: at("adjusted"), text: "Push-ups, same weight", tone: "info", x: 0.73, y: 0.86 },
    { type: "pill", at: at("failure"), text: "Both to failure", tone: "time", x: 0.5, y: 0.3 },
  ],
  autoSnap: false,
}));
beat("same", "their chests grew", ({ at }) => ({
  in: "cut", bg: BG.meadow,
  figures: [
    img("m_bench_bottom", { h: 0.5, x: 0.26, y: 0.6, highlights: [hl("chest", 0, COL.chest, { pulse: 30 })] }),
    img("m_pushup", { h: 0.3, x: 0.68, y: 0.62, highlights: [hl("chest", 0, COL.chest, { pulse: 30 })] }),
  ],
  overlays: [
    { type: "pill", at: at("same"), text: "Same growth", tone: "good", x: 0.5, y: 0.24 },
    { type: "pill", at: at("load"), text: "Same load, same effort", tone: "info", x: 0.5, y: 0.86 },
  ],
  autoSnap: false,
}));

// ================= THE CATCH (bridge into the mid-roll) =================
beat("catch", "the catch pushups", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.22, y: 0.52 })],
  overlays: [
    { type: "stairs", at: at("harder"), values: [10, 11, 12, 13], label: "Reps", x: 0.66, y: 0.42, color: COL.good },
    { type: "pill", at: at("backpack"), text: "Backpack or band", tone: "good", x: 0.66, y: 0.84 },
  ],
}));

// ================= GYM DAY MID-ROLL (src/gymDayPromo.ts) =================
addGymDayPromo(beat, { endCard: false, appStart: "so i built" });

// ================= 3. SHOULDER BLADES =================
beat("r3", "on a bench", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_bench_bottom", { h: 0.72, x: 0.38, y: 0.58 })],
  overlays: [reason(3, "Shoulder blades", COL.r3), { type: "pill", at: at("pinned"), text: "Pinned back", tone: "info", x: 0.8, y: 0.74 }],
  autoSnap: false,
}));
beat("glide", "in a pushup", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_pushup_back", { h: 0.9, x: 0.4, y: 0.54,
    highlights: [hl("scap", at("glide"), COL.r3), hl("serratus", at("serratus"), COL.r3, { pulse: 30 })],
    callouts: [co("serratus", at("serratus"), "Serratus", COL.r3)] })],
  overlays: [{ type: "pill", at: at("glide"), text: "Free to glide", tone: "good", x: 0.82, y: 0.24 }],
  autoSnap: false,
}));

// ================= 4. DEEPER STRETCH =================
beat("r4", "put your hands", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("pushup_deficit", { h: 0.62, x: 0.4, y: 0.62 })],
  overlays: [reason(4, "Deeper stretch", COL.r4), { type: "pill", at: at("lower"), text: "Lower than the bar", tone: "good", x: 0.78, y: 0.2 }],
  autoSnap: false,
}));
beat("maybe", "a deeper stretch", ({ at }) => ({
  in: "cut", bg: BG.barn,
  figures: [clip("pushup_deficit", { h: 0.7, x: 0.5, y: 0.6 })],
  overlays: [
    { type: "pill", at: at("may"), text: "May help growth", tone: "info", x: 0.8, y: 0.2 },
    { type: "pill", at: at("depth"), text: "Add depth slowly", tone: "time", x: 0.8, y: 0.36 },
  ],
  autoSnap: false,
}));

// ================= HOW TO =================
beat("form", "hands just outside", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // bird's-eye push-up with form guides drawn on him (STYLE_BIBLE §6.9): shoulder-width lines -> hands just outside
  // (green, arrows out), then a protractor at the shoulder sweeps to ~45° and turns green on "forty-five"
  figures: [img("m_pushup_ov_tucked", { h: 1.0, x: 0.36, y: 0.52,
    // push in on his right shoulder for the protractor (guides follow the figure)
    moves: [{ at: at("elbows") - 6, focus: [0.8, 0.66], focusAt: [0.42, 0.52], zoom: 1.7, dur: 12 }],
    guides: [
      { type: "line", at: at("hands"), out: at("elbows") - 6, pts: [[0.3, 0.47], [0.3, 0.95]] },
      { type: "line", at: at("hands") + 3, out: at("elbows") - 6, pts: [[0.7, 0.47], [0.7, 0.95]] },
      { type: "line", at: at("outside"), out: at("elbows") - 6, pts: [[0.185, 0.7], [0.185, 0.97]], tone: "good" },
      { type: "line", at: at("outside") + 3, out: at("elbows") - 6, pts: [[0.815, 0.7], [0.815, 0.97]], tone: "good" },
      { type: "line", at: at("outside") + 6, out: at("elbows") - 6, pts: [[0.29, 0.76], [0.2, 0.76]], tone: "good", arrow: "end", draw: 6 },
      { type: "line", at: at("outside") + 6, out: at("elbows") - 6, pts: [[0.71, 0.76], [0.8, 0.76]], tone: "good", arrow: "end", draw: 6 },
      { type: "angle", at: at("elbows") + 4, joint: [0.72, 0.555], ref: [0.72, 0.75], arm: [0.86, 0.69], toneAt: at("fortyfive"),
        sweep: Math.max(10, at("fortyfive") - at("elbows") - 10), r: 0.2, label: "45°", labelAt: [0.95, 0.6] },
    ] })],
  overlays: [{ type: "pill", at: at("hands"), text: "Hands outside shoulders", tone: "info", x: 0.78, y: 0.22 }],
  camera: { type: "static" }, autoSnap: false, // keep his whole arms in frame so the guides read
}));
beat("line", "body in one", ({ at, dur }) => ({
  in: "cut", bg: BG.barn, camera: { type: "push", from: 1, to: 1.12, frames: dur, ease: "inOutSine", focusX: 0.5, focusY: 0.5 },
  // side view: a dashed guide from head to heels, then the same line turns into a green straight line along his back + ✓
  figures: [img("m_pushup", { h: 0.55, x: 0.45, y: 0.6, guides: [
    { type: "line", at: 2, pts: [[0.1, 0.016], [0.97, 0.665]], draw: 12 },
    { type: "line", at: at("straight") - 4, pts: [[0.1, 0.016], [0.97, 0.665]], tone: "good", draw: 10, mark: "check" },
  ] })],
  autoSnap: false, // no ribbon: the green line, the ✓ and the caption say it (a ribbon here would push the next cut late)
}));
beat("tempo", "lower for about", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("pushup", { h: 0.62, x: 0.4, y: 0.62 })],
  overlays: [
    { type: "pill", at: at("three"), text: "Lower ~3 s", tone: "time", x: 0.78, y: 0.2 },
    { type: "pill", at: at("stop"), text: "Stop 1-2 reps short", tone: "good", x: 0.78, y: 0.36 },
  ],
  autoSnap: false,
}));

// ================= ENDING =================
beat("cta", "so are pushups", ({ at, dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.24, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("pushups"), text: "Push-ups on chest day?", tone: "info", x: 0.68, y: 0.3, out: dur - 2 },
    { type: "appcard", at: at("day") + 30, icon: "gymday/app_icon.png", name: "Gym Day", sub: "Free on iOS & Android", x: 0.68, y: 0.66, size: 0.16 },
  ],
}));

// ---- resolve beats to shots (same pass as muscleGroupsStory.ts, including the reading-time hold)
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
  const END = W[W.length - 1].e + 146; // the end card holds ~4.9 s after the last word
  const spoken = [...starts];
  const make = (st: number[]) => beats.map((b, k) => {
    const t0 = st[k];
    const dur = (k + 1 < beats.length ? st[k + 1] : END) - t0;
    const s = b.make({ dur, at: (word: string) => W[find(word, spoken[k])].s - t0 });
    s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o))
      .map((o) => ("at" in o && (o as { at: number }).at < 4 && o.type !== "title" ? ({ ...o, at: 4 } as Overlay) : o))
      // a reason title never outlasts its shot
      .map((o) => (o.type === "title" ? ({ ...o, out: Math.min((o as { out: number }).out, dur - 2) } as Overlay) : o));
    return { id: b.id, dur, ...s } as Shot;
  });
  let cuts = [...starts];
  for (let pass = 0; pass < 4; pass++) {
    const cur = make(cuts);
    const next = holdForReading(spoken, END, (k) => readyBy(cuts[k], cur[k].overlays));
    if (next.every((v, i) => v === cuts[i])) break;
    cuts = next;
  }
  starts.splice(0, starts.length, ...cuts);
  const shots: Shot[] = make(starts);
  const startOf = (id: string) => starts[beats.findIndex((b) => b.id === id)];
  return {
    audio,
    captions: captionsFromWords(words, {
      ranges: [[0, startOf("r1")], [startOf("forget"), startOf("r3")]],
      keywords: { light: M.sky, nobody: COL.bad, pushup: COL.chest, four: M.sun, harder: COL.good, ...GYM_DAY_PROMO_KEYWORDS },
    }),
    chapters: [
      { label: "Heavier", color: COL.r1, from: startOf("r1") },
      { label: "The study", color: COL.r2, from: startOf("r2") },
      { label: "Shoulder blades", color: COL.r3, from: startOf("r3") },
      { label: "Deeper stretch", color: COL.r4, from: startOf("r4") },
    ],
    hudFrom: startOf("r1"),
    shots,
  };
};

export const pushupStory: Story = build(words, "voice-pushup-dark-horse/voice.wav");
