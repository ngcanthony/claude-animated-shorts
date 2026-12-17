import { M } from "./Theme";
import { holdForReading, readyBy } from "./readTime";
import type { Callout, FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import { addGymDayPromo, GYM_DAY_PROMO_KEYWORDS } from "./gymDayPromo";
import words from "../public/voice-muscle-groups/words.json";
import art from "../public/meadow/art.json";

// "4 muscle groups explained" (~2:25): hook -> chest -> back -> the rule -> Gym Day mid-roll -> shoulders -> legs
// (open-loop payoff: the glutes are the biggest muscle) -> recap -> comment question -> Gym Day end card.
// Topic and structure follow the best-performing reference; the script, character and shots are our own.
// Narration: public/voice-muscle-groups (Gemini voice C, templates/scripts/gemini_tts.py). Every shot starts on a spoken
// phrase and every overlay is pinned to a spoken word, so re-narrating keeps the edit in sync.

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

// one colour per group for the whole video; green = right, hearth red = wrong (never used for a muscle)
const COL = { chest: M.ember, back: M.sky, shoulders: M.sun, legs: M.wisteria, good: M.green, bad: M.hearth, info: M.sky };
type Art = keyof typeof art;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Art, o: Partial<Img> = {}): Img => ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });
const swapTo = (k: Art, at: number) => ({ alt: { src: art[k].src, masks: art[k].masks }, swap: at, once: true });
const clip = (name: string, o: Partial<Extract<FigureSpec, { kind: "video" }>> = {}): FigureSpec =>
  ({ kind: "video", src: `meadow/veo/${name}.webm`, transparent: true, loopFrames: 180, h: 0.95, y: 0.52, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const co = (mask: string, at: number, text: string, color?: string, o: Partial<Callout> = {}): Callout => ({ mask, at, text, color, ...o });
const BG = { meadow: "meadow/bg/meadow.jpg", barn: "meadow/bg/barn.jpg", valley: "meadow/bg/sky.jpg" };
const dose = (at: (w: string) => number, color: string, reps = "8-12"): Overlay[] => [
  { type: "bignum", at: at("three"), text: "3×", then: reps, thenAt: at(reps === "8-12" ? "eight" : "twelve"), caption: "SETS × REPS", x: 0.5, y: 0.45, color, h: 0.3 },
];

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });

// ================= HOOK =================
beat("hook", "a great body", ({ at }) => ({
  bg: BG.meadow,
  figures: [img("m_front", { h: 0.98, x: 0.55, highlights: [hl("chest", at("four"), COL.chest), hl("sideDelt", at("four") + 5, COL.shoulders), hl("quads", at("four") + 10, COL.legs)] })],
  overlays: [
    { type: "pill", at: at("one"), text: "Not one muscle", tone: "bad", x: 0.84, y: 0.3, rot: -3, dur: 60 },
    { type: "bignum", at: at("four"), text: "4", caption: "GROUPS", x: 0.2, y: 0.45, color: M.sun, h: 0.34 },
  ],
  punch: [at("four")],
}));
beat("mirror", "train only the", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_unbalanced", { h: 0.98, x: 0.5 })],
  overlays: [
    { type: "pill", at: at("big"), text: "Big chest", tone: "info", x: 0.8, y: 0.25 },
    { type: "pill", at: at("flat"), text: "Flat back", tone: "bad", x: 0.8, y: 0.45, rot: 2 },
    { type: "pill", at: at("skinny"), text: "Skinny legs", tone: "bad", x: 0.8, y: 0.65, rot: -2 },
  ],
  punch: [at("skinny")],
}));
beat("plan", "so here are", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.2, y: 0.52 })],
  overlays: [
    { type: "mystery", at: at("four"), x: 0.64, y: 0.42, cardW: 210, cards: [
      { text: "Chest", color: COL.chest }, { text: "Back", color: COL.back }, { text: "Shoulders", color: COL.shoulders }, { q: true, text: "Legs", color: COL.legs, flipAt: 100000 }] },
    { type: "stamp", at: at("biggest"), mark: "?", x: 0.89, y: 0.7 },
  ],
  autoSnap: false, punch: [at("biggest"), at("skip")],
}));

// ================= 1. CHEST =================
beat("t1", "group one the", ({ at, dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, highlights: [hl("chest", at("chest"), COL.chest)] })],
  overlays: [{ type: "title", at: 2, out: dur - 2, text: "Chest", kicker: "Group 1", color: COL.chest, big: true }],
}));
beat("c_what", "your chest pushes", ({ at }) => ({
  in: "cut", bg: BG.meadow,
  figures: [img("m_waist", { frame: "cu", focus: "chest", highlights: [hl("chest", 0, COL.chest, { pulse: 30 })], callouts: [co("chest", at("pushes"), "Pushes arms forward", COL.chest)] })],
  overlays: [{ type: "pill", at: at("tshirt"), text: "Fills a t-shirt", tone: "good", x: 0.8, y: 0.75 }],
}));
beat("c_bench", "the best builder", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // the clip runs through "lower the bar to your lower chest", so the cue is demonstrated, not just named
  figures: [clip("bench", { h: 0.9, x: 0.42, y: 0.55 })],
  overlays: [
    { type: "card", at: at("bench"), n: 1, text: "Bench press", x: 0.85, y: 0.3, color: COL.chest },
    { type: "pill", at: at("lower"), text: "Bar to lower chest", tone: "good", x: 0.5, y: 0.86 },
  ],
  autoSnap: false,
}));
beat("c_elbows", "with your elbows", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // bird's-eye bench press so the elbow angle shows: tucked (arrow shape), then on "not" the same shot
  // crossfades to flared (T shape), so the elbows visibly swing out
  figures: [img("m_bench_ov_tucked", { h: 1.0, x: 0.38, y: 0.52, ...swapTo("m_bench_ov_flared", at("not")),
    highlights: [hl("chest", 0, COL.chest)] })],
  overlays: [
    { type: "pill", at: at("tucked"), out: at("not"), text: "Elbows ~45°", tone: "good", x: 0.8, y: 0.3 },
    { type: "stamp", at: at("degrees"), out: at("not"), mark: "check", x: 0.8, y: 0.58 },
    { type: "pill", at: at("not"), text: "Not flared out", tone: "bad", x: 0.8, y: 0.5, rot: -2 },
    { type: "stamp", at: at("sides"), mark: "x", x: 0.8, y: 0.74 },
  ],
  camera: { type: "static" }, autoSnap: false, // keep his whole arms in frame so the elbow change reads
}));
beat("c_push", "no bench", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_pushup", { h: 0.8, x: 0.45, y: 0.55, highlights: [hl("chest", at("same"), COL.chest, { pulse: 30 })] })],
  overlays: [{ type: "card", at: at("pushups"), n: 2, text: "Push-ups", x: 0.84, y: 0.28, color: COL.chest }],
}));
beat("c_dose", "three sets of", ({ at }) => ({
  in: "whip", bg: BG.valley,
  overlays: [...dose(at, COL.chest), { type: "pill", at: at("twice"), text: "Twice a week", tone: "time", x: 0.5, y: 0.82 }],
}));

// ================= 2. BACK =================
beat("t2", "group two the", ({ at, dur }) => ({
  in: "whip", bg: BG.valley,
  figures: [img("m_back", { h: 1.0, highlights: [hl("lats", at("back"), COL.back)] })],
  overlays: [{ type: "title", at: 2, out: dur - 2, text: "Back", kicker: "Group 2", color: COL.back, big: true }],
}));
beat("b_what", "your lats pull", ({ at }) => ({
  in: "cut", bg: BG.valley,
  figures: [img("m_back", { frame: "waist", highlights: [hl("lats", 0, COL.back, { pulse: 30 })], callouts: [co("lats", at("lats"), "Lats", COL.back)] })],
  overlays: [
    { type: "arrow", at: at("wider"), from: [0.42, 0.55], to: [0.22, 0.55], color: COL.back },
    { type: "arrow", at: at("wider"), from: [0.58, 0.55], to: [0.78, 0.55], color: COL.back },
    { type: "pill", at: at("smaller"), text: "Waist looks smaller", tone: "good", x: 0.5, y: 0.86 },
  ],
}));
beat("b_pull", "start with pullups", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("pullup", { h: 1.0, x: 0.45, y: 0.5 })],
  overlays: [
    { type: "card", at: at("pullups"), n: 1, text: "Pull-ups", x: 0.85, y: 0.3, color: COL.back },
    { type: "pill", at: at("pulldown"), text: "Or lat pulldown", tone: "info", x: 0.85, y: 0.62 },
  ],
  autoSnap: false,
}));
beat("b_elbows", "pull your elbows", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_pullup_top", { h: 1.0, x: 0.45, highlights: [hl("lats", 0, COL.back, { pulse: 30 })] })],
  overlays: [
    { type: "pill", at: at("ribs"), text: "Elbows to ribs", tone: "good", x: 0.82, y: 0.3 },
    { type: "pill", at: at("yank"), text: "Don't yank with arms", tone: "bad", x: 0.8, y: 0.6, rot: 2 },
  ],
}));
beat("b_row", "then add a", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_row", { h: 0.85, x: 0.42, y: 0.52, highlights: [hl("lats", at("row"), COL.back, { pulse: 30 })] })],
  overlays: [
    { type: "card", at: at("row"), n: 2, text: "Row", x: 0.85, y: 0.28, color: COL.back },
    { type: "pill", at: at("squeeze"), text: "Squeeze", tone: "good", x: 0.84, y: 0.62 },
  ],
}));
beat("b_dose", "three sets of", ({ at }) => ({ in: "whip", bg: BG.valley, overlays: dose(at, COL.back) }));

// ================= THE RULE (bridge into the mid-roll) =================
beat("rule", "whichever group you", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.22, y: 0.52 })],
  overlays: [
    { type: "stairs", at: at("rule"), values: [8, 9, 10, 11], label: "Reps", x: 0.66, y: 0.45, color: COL.good },
    { type: "pill", at: at("last"), text: "Beat last week", tone: "good", x: 0.66, y: 0.84 },
  ],
}));

// ================= GYM DAY MID-ROLL (~13 s, src/gymDayPromo.ts) =================
addGymDayPromo(beat, { endCard: false });

// ================= 3. SHOULDERS =================
beat("t3", "group three the", ({ at, dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, highlights: [hl("sideDelt", at("shoulders"), COL.shoulders)] })],
  overlays: [{ type: "title", at: 2, out: dur - 2, text: "Shoulders", kicker: "Group 3", color: COL.shoulders, big: true }],
}));
beat("s_what", "they lift your", ({ at }) => ({
  in: "cut", bg: BG.valley,
  figures: [img("m_ecu", { h: 1.0, highlights: [hl("frontDelt", 0, COL.shoulders, { opacity: 0.45 }), hl("sideDelt", at("side"), COL.shoulders, { pulse: 30 }), hl("rearDelt", 0, COL.shoulders, { opacity: 0.45 })],
    callouts: [co("sideDelt", at("side"), "Side head", COL.shoulders)] })],
  overlays: [{ type: "pill", at: at("wide"), text: "Looks wide", tone: "good", x: 0.2, y: 0.8 }],
}));
beat("s_press", "pressing hits the", ({ at }) => ({
  in: "whip", bg: BG.barn,
  // show the press while the line is about pressing
  figures: [clip("ohp_full", { h: 1.1, x: 0.42, y: 0.45 })], // knees-up clip with headroom, bottom edge on the frame edge
  overlays: [{ type: "pill", at: at("front"), text: "Presses = front", tone: "info", x: 0.8, y: 0.3 }],
  autoSnap: false,
}));
beat("s_lat", "so add lateral", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [img("m_lat_top", { h: 0.98, x: 0.45, highlights: [hl("sideDelt", 0, COL.shoulders, { pulse: 30 })] })],
  overlays: [{ type: "card", at: at("lateral"), n: 1, text: "Lateral raise", x: 0.84, y: 0.3, color: COL.shoulders }],
}));
beat("s_raise", "raise the dumbbells", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("lateral", { h: 0.98, x: 0.33, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("height"), text: "Up to shoulder height", tone: "good", x: 0.8, y: 0.66 },
    { type: "pill", at: at("slowly"), text: "Lower slowly", tone: "time", x: 0.8, y: 0.82 },
  ],
  autoSnap: false,
}));
beat("s_dose", "light weight", ({ at }) => ({
  in: "whip", bg: BG.valley,
  overlays: [
    { type: "dumbbells", at: at("light"), labels: ["Heavy", "Light"], color: COL.shoulders, y: 0.4 },
    { type: "bignum", at: at("twelve"), text: "12-20", caption: "REPS", x: 0.5, y: 0.78, color: COL.shoulders, h: 0.2 },
  ],
}));

// ================= 4. LEGS (the open loop pays off) =================
beat("t4", "group four the", ({ at, dur }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_front", { h: 0.98, highlights: [hl("quads", at("legs"), COL.legs)] })],
  overlays: [{ type: "title", at: 2, out: dur - 2, text: "Legs", kicker: "Group 4", color: COL.legs, big: true }],
}));
beat("l_promise", "and here's the", ({ at }) => ({
  in: "flash", bg: BG.meadow,
  figures: [img("m_back_full", { h: 0.98, x: 0.55, highlights: [hl("glutes", at("glutes"), COL.legs, { pulse: 30 })], callouts: [co("glutes", at("glutes"), "Glutes", COL.legs)] })],
  overlays: [{ type: "bignum", at: at("biggest"), text: "#1", caption: "BIGGEST MUSCLE", x: 0.2, y: 0.42, color: M.sun, h: 0.3 }],
  punch: [at("biggest")],
}));
beat("l_quads", "and your quads", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_front", { h: 0.98, x: 0.55, highlights: [hl("quads", at("quads"), COL.legs, { pulse: 30 })], callouts: [co("quads", at("quads"), "Quads", COL.legs)] })],
}));
beat("l_squat", "train them with", ({ at }) => ({
  in: "whip", bg: BG.barn,
  figures: [clip("squat", { h: 0.98, x: 0.45, y: 0.52 })],
  overlays: [{ type: "card", at: at("squats"), n: 1, text: "Squat", x: 0.84, y: 0.3, color: COL.legs }],
  autoSnap: false,
}));
beat("l_cues", "feet shoulderwidth apart", ({ at }) => ({
  in: "cut", bg: BG.barn,
  figures: [img("m_squat_top", { h: 0.98, x: 0.34, ...swapTo("m_squat_bottom", at("sit")), highlights: [hl("quads", at("level"), COL.legs), hl("glutes", at("level") + 4, COL.legs)] })],
  overlays: [
    { type: "pill", at: at("feet"), text: "Feet shoulder-width", tone: "info", x: 0.8, y: 0.22 },
    { type: "pill", at: at("level"), text: "Thighs level", tone: "good", x: 0.8, y: 0.44 },
    { type: "pill", at: at("knees"), text: "Knees over toes", tone: "good", x: 0.8, y: 0.66 },
  ],
}));
beat("l_dose", "three sets of", ({ at }) => ({ in: "whip", bg: BG.valley, overlays: dose(at, COL.legs) }));

// ================= ENDING =================
beat("recap", "so chest back", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  overlays: [{ type: "recap", at: at("chest") - 4, every: 12, rows: [
    { text: "Chest", color: COL.chest }, { text: "Back", color: COL.back }, { text: "Shoulders", color: COL.shoulders }, { text: "Legs", color: COL.legs }] }],
}));
beat("balanced", "train all four", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_front", { h: 0.98, x: 0.38, highlights: [hl("chest", at("four"), COL.chest), hl("sideDelt", at("four") + 4, COL.shoulders), hl("quads", at("four") + 8, COL.legs)] })],
  overlays: [
    { type: "pill", at: at("twice"), text: "Twice a week", tone: "time", x: 0.76, y: 0.3 },
    { type: "pill", at: at("balanced"), text: "Balanced from every side", tone: "good", x: 0.74, y: 0.55 },
  ],
}));
beat("cta", "which one have", ({ at }) => ({
  in: "whip", bg: BG.meadow,
  figures: [img("m_waist", { h: 1.0, x: 0.24, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("which") + 3, text: "Which one do you skip?", tone: "info", x: 0.68, y: 0.26 },
    { type: "pill", at: at("comments"), text: "Tell me in the comments", tone: "good", x: 0.68, y: 0.42 },
    { type: "appcard", at: at("comments") + 40, icon: "gymday/app_icon.png", name: "Gym Day", sub: "Free on iOS & Android", x: 0.68, y: 0.72, size: 0.16 },
  ],
}));

// ---- resolve beats to shots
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
    // cue words are looked up from the beat's spoken start, even when its cut was held later for reading
    const s = b.make({ dur, at: (word: string) => W[find(word, spoken[k])].s - t0 });
    s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o))
      // a cut held for reading can start a shot after its first cue word: show that overlay just after the cut
      .map((o) => ("at" in o && (o as { at: number }).at < 4 && o.type !== "title" ? ({ ...o, at: 4 } as Overlay) : o));
    return { id: b.id, dur, ...s } as Shot;
  });
  // hold each cut until the ribbons/cards of the shot before it have been on screen long enough to read
  // holding one cut can push the next shot's cues to just after its cut, so settle it in a few passes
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
  const endOf = (id: string) => { const k = beats.findIndex((b) => b.id === id); return starts[k + 1] ?? END; };
  return {
    audio,
    captions: captionsFromWords(words, {
      ranges: [[0, startOf("t1")], [startOf("forget"), startOf("t3")], { from: startOf("l_promise"), to: endOf("l_promise"), pos: "top", keywords: { glutes: COL.legs, biggest: M.sun } }],
      keywords: { four: M.sun, flat: COL.bad, skinny: COL.bad, biggest: M.sun, skip: COL.bad, ...GYM_DAY_PROMO_KEYWORDS },
    }),
    chapters: [
      { label: "Chest", color: COL.chest, from: startOf("t1") },
      { label: "Back", color: COL.back, from: startOf("t2") },
      { label: "Shoulders", color: COL.shoulders, from: startOf("t3") },
      { label: "Legs", color: COL.legs, from: startOf("t4") },
    ],
    hudFrom: startOf("t1"),
    openLoop: true,
    shots,
  };
};

export const muscleGroupsStory: Story = build(words, "voice-muscle-groups/voice.wav");
