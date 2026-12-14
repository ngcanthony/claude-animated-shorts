import { C } from "./spec";
import type { Callout, FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import words2 from "../public/voice-shoulders2/words.json";
import wordsHookC from "../public/voice-hookC/words.json";
import ink from "../public/ink/ink.json";

// v2 of the shoulders long-form, rebuilt from the reference comparison (scratchpad/compare/*.md):
// - script: claim hook, rival in red, chunked promise, guessable open loop paid at ~60 %, mirror self-test < 30 s,
//   dose + at-home option per exercise, a spoken study, a reward line, a challenge CTA.
// - pictures: one new picture per sentence (~3 s), close framings (ecu/cu/waist), callouts on the muscle,
//   code-built props for every number and idea (bignum, week, stairs, repbar, graph, mystery cards, dumbbells).
// Every overlay is pinned to a spoken word (words.json), so re-narrating keeps sync.

const FPS = 30;
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
type Word = { word: string; start: number; end: number };
// the narration the beats are resolved against (set by build(); beats only read it through find())
let W: { t: string; s: number; e: number }[] = [];
const find = (phrase: string, from: number) => {
  const p = phrase.split(/\s+/).map(norm);
  const i = W.findIndex((x, k) => x.s >= from && p.every((q, j) => W[k + j]?.t === q));
  if (i < 0) throw new Error(`"${phrase}" not found after frame ${from}`);
  return i;
};

const COL = { front: "#f5c23f", side: C.blue, rear: C.purple, rule: C.good, bad: C.bad, gold: C.gold };
type Ink = keyof typeof ink;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Ink, o: Partial<Img> = {}): Img => ({ kind: "image", src: ink[k].src, masks: ink[k].masks, aspect: ink[k].aspect, ...o });
const swapTo = (k: Ink, at: number, once = true) => ({ alt: { src: ink[k].src, masks: ink[k].masks }, swap: at, once });
const loop = (a: Ink, b: Ink, half = 30, o: Partial<Img> = {}) => img(a, { alt: { src: ink[b].src, masks: ink[b].masks }, swap: half, swapFrom: 0, ...o });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const co = (mask: string, at: number, text: string, color?: string, o: Partial<Callout> = {}): Callout => ({ mask, at, text, color, ...o });

type Ctx = { at: (word: string) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };
const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });
const bare = (): FigureSpec[] => [];

// ================= HOOK (captions on) =================
beat("hook", "wide shoulders make", ({ at }) => ({
  // Veo 3.1 clip: narrow shoulders broaden into the V-taper (narrow drawing -> wide drawing), plays once and holds
  figures: [{ kind: "video", src: "veo/widen.webm", transparent: true, once: true, loopFrames: 104, h: 1.0, y: 0.5 }],
  overlays: [
    { type: "arrow", at: at("wide") + 4, from: [0.4, 0.3], to: [0.24, 0.3], color: COL.side },
    { type: "arrow", at: at("wide") + 4, from: [0.6, 0.3], to: [0.76, 0.3], color: COL.side },
    { type: "arrow", at: at("smaller"), from: [0.26, 0.86], to: [0.4, 0.86], color: C.good },
    { type: "arrow", at: at("smaller"), from: [0.74, 0.86], to: [0.6, 0.86], color: C.good },
  ],
}));
beat("press", "but if shoulder day", ({ at }) => ({
  in: "whip",
  // Veo 3.1 clip: two smooth overhead-press reps that start and end on the bottom drawing, so it loops
  figures: [{ kind: "video", src: "veo/ohp.webm", transparent: true, loopFrames: 180, h: 0.9, y: 0.55 }],
  overlays: [
    { type: "pill", at: at("pressing"), text: "Just pressing", tone: "bad", x: 0.2, y: 0.3, rot: -3 },
    { type: "pill", at: at("one"), text: "Already big enough", tone: "time", x: 0.83, y: 0.45 },
  ],
  autoSnap: false, punch: [at("pressing")],
}));
beat("heads", "your shoulder has three", ({ at }) => ({
  in: "flash",
  figures: [img("v2_ecu", { h: 1.0, highlights: [hl("frontDelt", at("three"), COL.front), hl("sideDelt", at("three") + 5, COL.side), hl("rearDelt", at("three") + 10, COL.rear)] })],
  overlays: [{ type: "bignum", at: at("three"), text: "3", caption: "HEADS", x: 0.18, y: 0.45, color: C.gold, h: 0.34 }],
}));
beat("side_is", "the side head is", ({ at }) => ({
  in: "cut",
  figures: [img("v2_ecu", { h: 1.0, zoom: 1.15, focus: "sideDelt", highlights: [hl("sideDelt", 0, COL.side, { pulse: 30 })], callouts: [co("sideDelt", at("width"), "Side = width", COL.side)] })],
}));
beat("rear_is", "the rear head is", ({ at }) => ({
  in: "whip",
  figures: [img("v2_profile", { frame: "cu", focus: "rearDelt", highlights: [hl("rearDelt", at("rear"), COL.rear, { pulse: 30 })], callouts: [co("rearDelt", at("round"), "Rear = round 3D look", COL.rear)] })],
}));
beat("barely", "and presses barely", ({ at }) => ({
  in: "whip",
  figures: [img("v2_back", { h: 1.0, y: 0.52, highlights: [hl("rearDelt", 0, COL.rear, { opacity: 0.45 })] })],
  overlays: [{ type: "pill", at: at("barely"), text: "Barely touched", tone: "bad", x: 0.8, y: 0.3, rot: -2 }],
}));
beat("plan", "so here's the plan", ({ at }) => ({
  in: "whip",
  // Veo 3.1 clip: he counts one, two, three on his fingers, ending on the three-fingers drawing (plays once, holds)
  figures: [{ kind: "video", src: "veo/three.webm", transparent: true, once: true, loopFrames: 111, h: 1.0, x: 0.27, y: 0.5 }],
  overlays: [
    { type: "mystery", at: at("two"), x: 0.53, y: 0.45, cards: [{ text: "2 exercises", color: COL.side }] },
    { type: "mystery", at: at("rule"), x: 0.7, y: 0.45, cards: [{ text: "The rule", color: C.good }] },
    { type: "mystery", at: at("delete"), x: 0.87, y: 0.45, cards: [{ q: true, color: C.gold }] },
    { type: "pill", at: at("probably"), text: "You did it this week", tone: "bad", x: 0.78, y: 0.82 },
  ],
  autoSnap: false, punch: [at("delete")],
}));

// ================= SELF-TEST =================
beat("check", "first a tensecond", ({ at }) => ({
  in: "zoom",
  figures: [img("v2_mirror", { h: 0.94, x: 0.6, y: 0.52 })],
  overlays: [{ type: "bignum", at: at("tensecond"), text: "10s", caption: "MIRROR CHECK", x: 0.2, y: 0.42, color: C.time, h: 0.28 }],
}));
beat("sideon", "stand sideon", ({ at }) => ({
  in: "cut",
  figures: [img("v2_mirror", { h: 0.94, x: 0.6, y: 0.52, zoom: 1.0, moves: [{ at: at("mirror"), zoom: 1.5, focus: [0.75, 0.3] }] })],
  overlays: [{ type: "label", at: at("sideon"), text: "Side-on", x: 0.12, y: 0.3, color: C.time }],
}));
beat("flat", "if the back", ({ at }) => ({
  in: "whip",
  figures: [img("v2_profile", { frame: "ecu", focus: "rearDelt", highlights: [hl("rearDelt", at("flat"), COL.bad, { pulse: 10 })], callouts: [co("rearDelt", at("missing"), "Flat = rear missing", COL.bad)] })],
}));
beat("face", "now face the", () => ({
  in: "whip",
  figures: [img("v2_waist_narrow", { h: 1.0, y: 0.52 })],
}));
beat("end", "if your shoulders end", ({ at }) => ({
  in: "cut",
  figures: [img("v2_waist_narrow", { frame: "cu", highlights: [hl("sideDelt", at("missing"), COL.bad, { pulse: 10 })], callouts: [co("sideDelt", at("missing"), "Side missing", COL.bad)] })],
  overlays: [
    { type: "arrow", at: at("chest"), from: [0.28, 0.62], to: [0.28, 0.4], color: C.bad, dot: false },
    { type: "arrow", at: at("chest"), from: [0.72, 0.62], to: [0.72, 0.4], color: C.bad, dot: false },
  ],
}));
beat("fail", "most guys fail", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "bignum", at: 2, text: "0/2", caption: "MOST GUYS PASS NEITHER", color: C.bad, h: 0.34 }, { type: "ring", at: at("both"), x: 0.5, y: 0.42, color: C.bad }],
}));

// ================= WHY =================
beat("why", "here's why", ({ at }) => ({
  in: "whip",
  figures: [loop("bench_top", "bench_bottom", 22, { h: 0.7, x: 0.42 })],
  overlays: [{ type: "pill", at: at("bench"), text: "Bench press", tone: "info", x: 0.8, y: 0.3 }],
}));
beat("pushups", "pushups", ({ at }) => ({
  in: "cut",
  figures: [img("v2_pushup", { h: 0.62, x: 0.45, y: 0.55 })],
  overlays: [{ type: "pill", at: at("pushups"), text: "Push-ups", tone: "info", x: 0.8, y: 0.3 }],
}));
beat("ohp", "overhead press every", ({ at }) => ({
  in: "cut",
  figures: [loop("v2_ohp_bottom", "v2_ohp_top", 20, { h: 1.0, x: 0.42, y: 0.52 })],
  overlays: [{ type: "pill", at: at("overhead"), text: "Overhead press", tone: "info", x: 0.82, y: 0.3 }],
}));
beat("job", "every one of them", ({ at }) => ({
  in: "whip",
  figures: [img("v2_ecu", { h: 1.0, highlights: [hl("frontDelt", at("front"), COL.front, { pulse: 30 })], callouts: [co("frontDelt", at("job"), "Front head's job", COL.front)] })],
  overlays: [
    { type: "arc", at: at("forward"), from: [0.6, 0.62], to: [0.76, 0.5], label: "Forward", color: COL.front, bend: -0.25 },
    { type: "arc", at: at("up"), from: [0.62, 0.5], to: [0.72, 0.14], label: "Up", color: COL.front, bend: 0.25 },
  ],
}));
beat("hammered", "so it gets", ({ at }) => ({
  in: "cut",
  figures: [img("v2_waist", { frame: "cu", highlights: [hl("frontDelt", at("hammered"), COL.front, { pulse: 10 })] })],
  overlays: [
    { type: "pill", at: at("hammered"), text: "Every session", tone: "time", x: 0.17, y: 0.3 },
    { type: "pill", at: at("nothing"), text: "Side + rear: nothing", tone: "bad", x: 0.8, y: 0.3 },
  ],
  autoSnap: false,
}));
beat("years", "you can bench", ({ at }) => ({
  in: "whip",
  figures: [img("v2_waist_narrow", { h: 1.0, x: 0.62, y: 0.52 })],
  overlays: [
    { type: "bignum", at: at("years"), text: "YEARS", caption: "OF BENCH", x: 0.24, y: 0.4, color: C.grey, h: 0.2 },
    { type: "pill", at: at("narrow"), text: "Still narrow", tone: "bad", x: 0.24, y: 0.72 },
  ],
}));

// ================= PART 1: SIDE DELTS =================
beat("t1", "part one", ({ dur }) => ({
  in: "whip",
  figures: [img("v2_waist", { h: 1.0, y: 0.52, highlights: [hl("sideDelt", 16, COL.side)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 1", text: "SIDE DELTS", color: COL.side, big: true }],
}));
beat("outside", "they sit on", ({ at }) => ({
  in: "whip",
  figures: [img("v2_waist", { frame: "cu", highlights: [hl("sideDelt", at("outside"), COL.side, { pulse: 30 })], callouts: [co("sideDelt", at("outside"), "Outside of your frame", COL.side)] })],
  overlays: [
    { type: "arrow", at: at("wider"), from: [0.3, 0.45], to: [0.08, 0.45], color: COL.side },
    { type: "arrow", at: at("wider"), from: [0.7, 0.45], to: [0.92, 0.45], color: COL.side },
  ],
}));
beat("build", "build them", ({ at }) => ({
  in: "cut",
  figures: [img("v2_waist_narrow", { h: 1.0, y: 0.52, ...swapTo("v2_waist", at("build") + 6), highlights: [hl("sideDelt", at("build") + 6, COL.side)] })],
  overlays: [
    { type: "arrow", at: at("smaller"), from: [0.25, 0.86], to: [0.4, 0.86], color: C.good },
    { type: "arrow", at: at("smaller"), from: [0.75, 0.86], to: [0.6, 0.86], color: C.good },
    { type: "pill", at: at("losing"), text: "Without losing a pound", tone: "good", x: 0.5, y: 0.1 },
  ],
}));
beat("lat_intro", "the move is the lateral", ({ at }) => ({
  in: "zoom",
  figures: [loop("v2_lat_bottom", "v2_lat_top", 26, { h: 0.98, x: 0.64, y: 0.52 })],
  overlays: [{ type: "bignum", at: at("lateral"), text: "#1", caption: "LATERAL RAISE", x: 0.2, y: 0.42, color: COL.side, h: 0.3 }],
}));
beat("light", "grab light", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "dumbbells", at: at("light"), mode: "pair", labels: ["What your ego wants", "What you need"], colors: [C.bad, COL.side], sizes: [1, 0.5], ghost: [false, false] },
    { type: "strike", at: at("ego") + 4, x: 0.33, y: 0.47, w: 0.26 }],
}));
beat("stand", "stand tall", ({ at }) => ({
  in: "cut",
  figures: [img("v2_lat_bottom", { h: 0.98, y: 0.52 })],
  overlays: [{ type: "label", at: at("tall"), text: "Stand tall", x: 0.12, y: 0.3, color: COL.side }],
}));
beat("raise", "raise them out", ({ at }) => ({
  in: "cut",
  figures: [loop("v2_lat_bottom", "v2_lat_top", 26, { h: 0.98, y: 0.52, highlights: [hl("sideDelt", at("raise"), COL.side, { pulse: 30 })], callouts: [co("sideDelt", at("level"), "Shoulder height", COL.side)] })],
  overlays: [{ type: "arc", at: at("elbows"), from: [0.4, 0.72], to: [0.27, 0.36], label: "Elbows lead", color: COL.side, bend: 0.3 }],
}));
beat("pause1", "pause for one", ({ at }) => ({
  in: "cut",
  figures: [img("v2_lat_top", { h: 0.98, x: 0.38, y: 0.52, highlights: [hl("sideDelt", 0, COL.side)] })],
  overlays: [{ type: "bignum", at: at("one"), text: "1s", caption: "PAUSE AT THE TOP", x: 0.8, y: 0.42, color: C.time, h: 0.3 }],
}));
beat("down", "then take two", ({ at }) => ({
  in: "cut",
  figures: [img("v2_lat_top", { h: 0.98, x: 0.38, y: 0.52, ...swapTo("v2_lat_bottom", at("down")) })],
  overlays: [{ type: "bignum", at: at("two"), text: "2s", caption: "ON THE WAY DOWN", x: 0.8, y: 0.42, color: C.time, h: 0.3 }],
}));
beat("drop", "don't let them", ({ at }) => ({
  in: "whip",
  figures: [img("v2_lat_drop", { h: 0.98, x: 0.4, y: 0.52 })],
  overlays: [
    { type: "stamp", at: at("drop"), mark: "x", x: 0.78, y: 0.3, size: 0.1 },
    { type: "pill", at: at("half"), text: "Half the work", tone: "good", x: 0.78, y: 0.6 },
  ],
}));
beat("cue", "one cue changes", ({ at }) => ({
  in: "whip",
  figures: [img("v2_lat_top", { frame: "waist", highlights: [hl("sideDelt", 0, COL.side)] })],
  overlays: [{ type: "pill", at: at("cue"), text: "One cue", tone: "info", x: 0.5, y: 0.1 }],
}));
beat("walls", "push the dumbbells", ({ at }) => ({
  in: "cut",
  figures: [img("v2_lat_top", { frame: "waist", highlights: [hl("sideDelt", 0, COL.side, { pulse: 30 })] })],
  overlays: [
    { type: "arrow", at: at("walls"), from: [0.2, 0.5], to: [0.03, 0.5], color: C.good, label: "Walls" },
    { type: "arrow", at: at("walls"), from: [0.8, 0.5], to: [0.97, 0.5], color: C.good },
    { type: "arrow", at: at("ceiling"), from: [0.5, 0.2], to: [0.5, 0.04], color: C.bad, label: "Ceiling" },
    { type: "strike", at: at("ceiling") + 6, x: 0.5, y: 0.1, w: 0.14 },
  ],
}));
beat("traps", "your traps will", ({ at }) => ({
  in: "whip",
  figures: [img("v2_lat_shrug", { frame: "waist", highlights: [hl("traps", at("traps"), COL.bad, { pulse: 10 })], callouts: [co("traps", at("steal"), "Traps stealing it", COL.bad)] })],
  autoSnap: false, punch: [at("steal")],
}));
beat("keepdown", "keep your shoulders", ({ at }) => ({
  in: "cut",
  figures: [img("v2_lat_shrug", { frame: "waist", ...swapTo("v2_lat_top", at("down")), highlights: [hl("sideDelt", at("down"), COL.side)] })],
  overlays: [{ type: "pill", at: at("down"), text: "Shoulders down", tone: "good", x: 0.5, y: 0.9 }],
}));
beat("dose1", "three sets of fifteen to", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "bignum", at: at("three"), text: "3×", then: "15-20", thenAt: at("fifteen"), caption: "SETS × REPS", color: COL.side }],
}));
beat("home", "no dumbbells at", ({ at }) => ({
  in: "whip",
  figures: [img("v2_bottles", { h: 0.98, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("water"), text: "Water bottles work", tone: "good", x: 0.5, y: 0.1 },
    { type: "label", at: at("hard"), text: "Last reps must be hard", x: 0.5, y: 0.9, color: C.time },
  ],
}));

// ================= PART 2: REAR DELTS =================
beat("t2", "part two", ({ dur }) => ({
  in: "whip",
  figures: [img("v2_back", { h: 1.0, y: 0.52, highlights: [hl("rearDelt", 16, COL.rear)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 2", text: "REAR DELTS", color: COL.rear, big: true }],
}));
beat("never", "most guys never", ({ at }) => ({
  in: "whip",
  figures: [img("v2_back", { frame: "cu", focus: "rearDelt", highlights: [hl("rearDelt", 0, COL.rear, { opacity: 0.5 })] })],
  overlays: [{ type: "pill", at: at("never"), text: "Never trained", tone: "bad", x: 0.5, y: 0.12, rot: -2 }],
}));
beat("round", "but they're the back", ({ at }) => ({
  in: "whip",
  figures: [img("v2_profile", { frame: "ecu", focus: "rearDelt", highlights: [hl("rearDelt", at("back"), COL.rear, { pulse: 30 })], callouts: [co("rearDelt", at("round"), "Round from the side", COL.rear)] })],
}));
beat("balance", "and they balance", ({ at }) => ({
  in: "cut",
  figures: [img("v2_profile", { h: 1.0, y: 0.52, highlights: [hl("rearDelt", 0, COL.rear)] })],
  overlays: [
    { type: "arrow", at: at("balance"), from: [0.42, 0.5], to: [0.2, 0.5], color: COL.front, label: "Push" },
    { type: "arrow", at: at("pressing"), from: [0.6, 0.5], to: [0.82, 0.5], color: COL.rear, label: "Pull" },
  ],
}));
beat("fp_intro", "the move is the face", ({ at }) => ({
  in: "zoom",
  figures: [loop("v2_fp_start", "v2_fp_end", 28, { h: 0.98, x: 0.62, y: 0.52 })],
  overlays: [{ type: "bignum", at: at("face"), text: "#2", caption: "FACE PULL", x: 0.18, y: 0.42, color: COL.rear, h: 0.3 }],
}));
beat("cable", "set a cable", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fp_start", { h: 0.98, x: 0.6, y: 0.52 })],
  overlays: [
    { type: "ring", at: at("head"), x: 0.97, y: 0.2, color: COL.rear, repeat: 30 },
    { type: "label", at: at("head"), text: "Head height", x: 0.08, y: 0.2, color: COL.rear },
    { type: "label", at: at("rope"), text: "Rope", x: 0.08, y: 0.32, color: COL.rear },
  ],
}));
beat("stepback", "step back until", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fp_start", { frame: "waist", focusAt: [0.4, 0.5] })],
  overlays: [{ type: "pill", at: at("straight"), text: "Arms straight", tone: "info", x: 0.15, y: 0.2 }],
}));
beat("pull", "pull the rope", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fp_start", { h: 0.98, x: 0.62, y: 0.52, ...swapTo("v2_fp_end", at("pull") + 4), highlights: [hl("rearDelt", at("pull") + 6, COL.rear, { pulse: 30 })] })],
  overlays: [
    { type: "label", at: at("forehead"), text: "To your forehead", x: 0.04, y: 0.25, color: COL.rear },
    { type: "label", at: at("spread"), text: "Spread your hands", x: 0.04, y: 0.37, color: COL.rear },
    { type: "label", at: at("ears"), text: "Finish by your ears", x: 0.04, y: 0.49, color: COL.rear },
  ],
}));
beat("squeeze", "squeeze for one", ({ at }) => ({
  in: "whip",
  figures: [img("v2_fp_end", { frame: "cu", focus: "rearDelt", highlights: [hl("rearDelt", 0, COL.rear, { pulse: 15 })] })],
  overlays: [{ type: "bignum", at: at("one"), text: "1s", caption: "SQUEEZE", x: 0.18, y: 0.42, color: C.time, h: 0.28 }],
}));
beat("slow", "then let it", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fp_end", { h: 0.98, x: 0.6, y: 0.52, ...swapTo("v2_fp_start", at("slowly")) })],
  overlays: [{ type: "pill", at: at("slowly"), text: "Slowly", tone: "time", x: 0.15, y: 0.25 }],
}));
beat("mistake", "here's the mistake", ({ at }) => ({
  in: "whip",
  figures: [img("v2_fp_lean", { h: 0.98, x: 0.62, y: 0.52 })],
  overlays: [{ type: "xcard", at: at("mistake"), title: "MISTAKE", text: "Rocking backward", x: 0.22, y: 0.4 }],
}));
beat("rocks", "if your whole body", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fp_lean", { h: 0.98, x: 0.55, y: 0.52, highlights: [hl("lowerBack", at("lower"), COL.bad, { pulse: 10 })], callouts: [co("lowerBack", at("lower"), "Lower back pulling", COL.bad, { side: "left" })] })],
  overlays: [{ type: "pill", at: at("heavy"), text: "Too heavy", tone: "bad", x: 0.15, y: 0.2, rot: -2 }],
  autoSnap: false,
}));
beat("fix", "drop the weight", ({ at }) => ({
  in: "whip",
  figures: [img("v2_fp_start", { h: 0.98, x: 0.5, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("drop"), text: "Drop the weight", tone: "good", x: 0.15, y: 0.25 },
    { type: "pill", at: at("still"), text: "Stand still", tone: "good", x: 0.15, y: 0.4 },
  ],
}));
beat("dose2", "three sets of fifteen", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "bignum", at: at("three"), text: "3×", then: "15", thenAt: at("fifteen"), caption: "SETS × REPS", color: COL.rear }],
}));
beat("nocable", "no cable", ({ at }) => ({
  in: "whip",
  figures: [img("v2_fly_bottom", { h: 0.9, x: 0.6, y: 0.53 })],
  overlays: [
    { type: "pill", at: at("cable"), text: "No cable?", tone: "info", x: 0.2, y: 0.25 },
    { type: "label", at: at("fly"), text: "Rear delt fly", x: 0.08, y: 0.42, color: COL.rear },
  ],
}));
beat("hinge", "hinge forward", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fly_bottom", { h: 0.9, x: 0.55, y: 0.53, zoom: 1.35, focus: [0.5, 0.35] })],
  overlays: [{ type: "pill", at: at("chest"), text: "Chest faces the floor", tone: "info", x: 0.5, y: 0.1 }],
}));
beat("doors", "raise the dumbbells", ({ at }) => ({
  in: "cut",
  figures: [loop("v2_fly_bottom", "v2_fly_top", 26, { h: 0.9, x: 0.55, y: 0.53, highlights: [hl("rearDelt", at("raise"), COL.rear, { pulse: 30 })] })],
  overlays: [{ type: "label", at: at("doors"), text: "Open two big doors", x: 0.08, y: 0.25, color: COL.rear }],
}));
beat("flytop", "pause at the top", ({ at }) => ({
  in: "cut",
  figures: [img("v2_fly_top", { h: 0.9, x: 0.55, y: 0.53, ...swapTo("v2_fly_bottom", at("lower")) })],
  overlays: [{ type: "pill", at: at("pause"), text: "Pause", tone: "time", x: 0.15, y: 0.25 }],
}));

// ================= PART 3: FRONT DELTS (the open loop pays off here, ~60 %) =================
beat("t3", "part three", ({ dur }) => ({
  in: "whip",
  figures: [img("v2_ecu", { h: 1.0, highlights: [hl("frontDelt", 16, COL.front)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 3", text: "FRONT DELTS", color: COL.front, big: true }],
}));
beat("reveal", "and remember the", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "mystery", at: 2, cardW: 420, color: C.gold, cards: [{ q: true, text: "Front raises", color: C.gold, flipAt: at("front") }] }],
}));
beat("presses", "every press you", ({ at }) => ({
  in: "whip",
  figures: [loop("v2_ohp_bottom", "v2_ohp_top", 20, { h: 1.0, x: 0.6, y: 0.52, highlights: [hl("frontDelt", at("front"), COL.front, { pulse: 30 })] })],
  overlays: [{ type: "pill", at: at("hard"), text: "Already trained hard", tone: "good", x: 0.2, y: 0.3 }],
}));
beat("same", "front raises just", ({ at }) => ({
  in: "cut",
  figures: [img("v2_front_raise", { h: 0.98, x: 0.6, y: 0.52, highlights: [hl("frontDelt", 0, COL.front)] })],
  overlays: [
    { type: "pill", at: at("same"), text: "More of the same", tone: "bad", x: 0.2, y: 0.3 },
    { type: "stamp", at: at("same") + 6, mark: "x", x: 0.2, y: 0.55, size: 0.1 },
  ],
  autoSnap: false,
}));
beat("delete", "delete them", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [
    { type: "mystery", at: 2, x: 0.25, y: 0.45, cards: [{ text: "Front raises", color: C.bad }] },
    { type: "strike", at: 8, x: 0.25, y: 0.45, w: 0.17 },
    { type: "arc", at: at("give"), from: [0.36, 0.45], to: [0.6, 0.45], color: C.good, bend: -0.3 },
    { type: "mystery", at: at("side"), x: 0.7, y: 0.45, cards: [{ text: "Side delts", color: COL.side }] },
    { type: "mystery", at: at("rear"), x: 0.87, y: 0.45, cards: [{ text: "Rear delts", color: COL.rear }] },
  ],
}));
beat("onepress", "if you want", ({ at }) => ({
  in: "whip",
  figures: [loop("v2_ohp_bottom", "v2_ohp_top", 22, { h: 1.0, x: 0.62, y: 0.52 })],
  overlays: [{ type: "pill", at: at("overhead"), text: "Overhead press = enough", tone: "good", x: 0.22, y: 0.35 }],
}));

// ================= THE RULE =================
beat("rule", "now the rule", ({ dur }) => ({
  in: "whip",
  figures: [img("v2_burn", { h: 1.0, y: 0.52 })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 4", text: "THE RULE", color: COL.rule, big: true }],
}));
beat("small", "shoulder muscles are", ({ at }) => ({
  in: "whip",
  figures: [img("v2_heavy", { h: 1.0, x: 0.6, y: 0.52, highlights: [hl("traps", at("heavy"), COL.bad, { pulse: 10 })] })],
  overlays: [
    { type: "label", at: at("heavy"), text: "Heavy weight", x: 0.08, y: 0.35, color: C.grey },
    { type: "strike", at: at("point"), x: 0.17, y: 0.38, w: 0.2 },
  ],
}));
beat("effort", "effort is", ({ at }) => ({
  in: "cut",
  figures: [img("v2_burn", { frame: "cu", highlights: [hl("sideDelt", 0, COL.rule, { pulse: 15 })] })],
  overlays: [{ type: "pill", at: at("effort"), text: "Effort", tone: "good", x: 0.5, y: 0.12 }],
}));
beat("study", "researchers compared", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [
    { type: "pill", at: at("researchers"), text: "Study", tone: "info", x: 0.5, y: 0.12 },
    { type: "dumbbells", at: at("light"), mode: "pair", labels: ["Heavy", "Light"], colors: [C.grey, COL.side], sizes: [1, 0.55] },
    { type: "pill", at: at("failure"), text: "Every set close to failure", tone: "time", x: 0.5, y: 0.86 },
  ],
}));
beat("same_growth", "the muscle growth", ({ at }) => ({
  in: "cut",
  figures: bare(),
  overlays: [
    { type: "graph", at: 2, a: [0.15, 0.43, 0.66, 0.84], b: [0.15, 0.37, 0.58, 0.76], aLabel: "Heavy", bLabel: "Light", aDashed: true, xLabel: "Weeks", yLabel: "Growth", aColor: C.grey, color: COL.side, draw: 40, x: 0.5 },
    { type: "pill", at: at("same"), text: "About the same", tone: "good", x: 0.78, y: 0.2 },
  ],
}));
beat("reps", "so pick a", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "bignum", at: at("twelve"), text: "12-20", caption: "REPS PER SET", color: COL.rule }],
}));
beat("failure", "then take every", ({ at }) => ({
  in: "cut",
  figures: bare(),
  overlays: [{ type: "repbar", at: 4, count: 12, every: 4, ghost: 2, ghostLabel: "1-2 more", wall: "failure", color: COL.rule, y: 0.45 },
    { type: "pill", at: at("clean"), text: "Clean reps only", tone: "info", x: 0.5, y: 0.82 }],
}));
beat("quit", "here's where most", ({ at }) => ({
  in: "whip",
  figures: [img("v2_putdown", { h: 0.92, x: 0.6, y: 0.53 })],
  overlays: [{ type: "pill", at: at("quit"), text: "Most guys quit here", tone: "bad", x: 0.2, y: 0.3, rot: -2 }],
  autoSnap: false,
}));
beat("burn", "the burn shows", ({ at }) => ({
  in: "cut",
  figures: bare(),
  overlays: [
    { type: "repbar", at: 2, count: 10, every: 4, burnAt: 8, wall: "failure", color: COL.rule, y: 0.42 },
    { type: "label", at: at("ten"), text: "Rep 10: the burn", x: 0.5, y: 0.72, color: "#ff9a3c" },
    { type: "pill", at: at("down"), text: "Dumbbells down", tone: "bad", x: 0.5, y: 0.86 },
  ],
  autoSnap: false,
}));
beat("after", "but the reps", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "graph", at: 2, a: [0.2, 0.26, 0.29, 0.3], b: [0.2, 0.42, 0.66, 0.9], aLabel: "Stop at the burn", bLabel: "Push past it", aDashed: true, xLabel: "Weeks", yLabel: "Growth", color: COL.rule, draw: 40, x: 0.5 }],
}));
beat("starts", "that's where the", ({ at }) => ({
  in: "whip",
  figures: [img("v2_burn", { frame: "cu", highlights: [hl("sideDelt", 0, COL.rule, { pulse: 10 })] })],
  overlays: [{ type: "pill", at: at("starts"), text: "The set starts here", tone: "good", x: 0.5, y: 0.12 }],
}));
beat("beat", "and every week", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "stairs", at: at("beat"), values: [15, 16, 17, 18], every: 8, label: "Reps", color: COL.rule }],
}));
beat("heavier", "one more rep", ({ at }) => ({
  in: "cut",
  figures: bare(),
  overlays: [{ type: "dumbbells", at: 2, mode: "step", sizes: [0.7, 0.95], labels: ["Last week", "This week"], colors: [COL.side, COL.rule], stepAt: at("heavier"), stepText: "+" }],
}));
beat("write", "write the number", ({ at }) => ({
  in: "whip",
  figures: [img("v2_notebook", { h: 1.0, x: 0.6, y: 0.52 })],
  overlays: [
    { type: "pill", at: at("write"), text: "Write it down", tone: "good", x: 0.2, y: 0.3 },
    { type: "pill", at: at("guessing"), text: "Or you're guessing", tone: "bad", x: 0.2, y: 0.48 },
  ],
  autoSnap: false,
}));

// ================= HOW OFTEN =================
beat("often", "so how often", ({ dur }) => ({
  in: "whip",
  figures: [img("v2_waist", { h: 1.0, y: 0.52 })],
  overlays: [{ type: "title", at: 2, out: dur - 2, kicker: "PART 5", text: "HOW OFTEN?", color: C.gold, big: true }],
}));
beat("twice", "twice a week", ({ at }) => ({
  in: "zoom",
  figures: bare(),
  overlays: [
    { type: "week", at: 2, on: [0, 3], color: COL.rule, caption: "TWICE A WEEK", y: 0.4 },
    { type: "pill", at: at("studies"), dur: 300, text: "Studies: 2× a week beats 1×", tone: "info", x: 0.5, y: 0.8 },
  ],
}));
beat("sets", "three or four", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "recap", at: at("lateral"), every: 20, rows: [{ text: "Lateral raises · 3-4 hard sets", color: COL.side }, { text: "Face pulls · 3-4 hard sets", color: COL.rear }] }],
}));
beat("fifteen", "that's about fifteen", ({ at }) => ({
  in: "cut",
  figures: bare(),
  overlays: [
    { type: "bignum", at: at("fifteen"), text: "15", caption: "MINUTES", color: C.time, h: 0.34 },
    { type: "pill", at: at("end"), text: "End of any workout", tone: "good", x: 0.5, y: 0.86 },
  ],
}));

// ================= REWARD =================
beat("expect", "here's what to", ({ at }) => ({
  in: "whip",
  figures: [img("v2_tshirt", { h: 1.0, y: 0.52 })],
  overlays: [
    { type: "arrow", at: at("tight"), from: [0.38, 0.3], to: [0.24, 0.3], color: C.good },
    { type: "arrow", at: at("tight"), from: [0.62, 0.3], to: [0.76, 0.3], color: C.good },
    { type: "pill", at: at("shoulders"), text: "Tight here", tone: "good", x: 0.86, y: 0.2 },
    { type: "pill", at: at("stomach"), text: "Not here", tone: "info", x: 0.86, y: 0.78 },
  ],
}));
beat("eight", "in eight weeks", ({ at }) => ({
  in: "whip",
  figures: [img("v2_mirror", { h: 0.94, x: 0.62, y: 0.52 })],
  overlays: [{ type: "bignum", at: at("eight"), text: "8", caption: "WEEKS · SAME PHOTO", x: 0.2, y: 0.42, color: C.good, h: 0.36 }],
}));

// ================= RECAP + CTA =================
beat("recap", "quick recap", ({ at }) => ({
  in: "whip",
  figures: bare(),
  overlays: [{ type: "recap", at: at("side"), every: 42, w: 1200, rows: [
    { text: "Side delts → lateral raises", color: COL.side },
    { text: "Rear delts → face pulls", color: COL.rear },
    { text: "Front delts → already done", color: COL.front },
    { text: "Light, close to failure, 2× a week", color: COL.rule },
  ] }],
}));
beat("back", "now go back", ({ at }) => ({
  in: "whip",
  figures: [img("v2_mirror", { h: 0.94, x: 0.6, y: 0.52 })],
  overlays: [{ type: "label", at: at("mirror"), text: "Mirror test", x: 0.12, y: 0.3, color: C.time }],
}));
beat("cta", "which head was", ({ at, dur }) => ({
  in: "cut",
  figures: [img("v2_point", { h: 1.0, x: 0.3, y: 0.52 })],
  overlays: [
    { type: "mystery", at: at("side"), x: 0.62, y: 0.4, cards: [{ text: "Side?", color: COL.side }] },
    { type: "mystery", at: at("rear"), x: 0.82, y: 0.4, cards: [{ text: "Rear?", color: COL.rear }] },
    { type: "pill", at: at("comments"), dur: dur, text: "Tell me in the comments", tone: "info", x: 0.72, y: 0.8 },
  ],
}));

// ---- resolve beats to shots. `until` stops after that beat (e.g. "plan" = the 30 s hook cut).
const PROPS = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "dumbbells"]);
const build = (words: Word[], audio: string, until?: string): Story => {
  W = words.map((w) => ({ t: norm(w.word), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) })).filter((w) => w.t);
  const use = until ? beats.slice(0, beats.findIndex((b) => b.id === until) + 1) : beats;
  const starts: number[] = [];
  let cursor = 0;
  for (const b of use) {
    const i = find(b.start, cursor);
    starts.push(i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2));
    cursor = W[i].s + 1;
  }
  const END = W[W.length - 1].e + 45;
  const shots: Shot[] = use.map((b, k) => {
    const t0 = starts[k];
    const dur = (k + 1 < use.length ? starts[k + 1] : END) - t0;
    const s = b.make({ dur, at: (word: string) => W[find(word, t0)].s - t0 });
    s.overlays = s.overlays?.map((o) => (PROPS.has(o.type) && !("until" in o) && !("dur" in o) ? ({ ...o, until: dur - 2 } as Overlay) : o));
    return { id: b.id, dur, ...s } as Shot;
  });
  const has = (id: string) => use.some((b) => b.id === id);
  const startOf = (id: string) => starts[use.findIndex((b) => b.id === id)];
  const endOf = (id: string) => { const k = use.findIndex((b) => b.id === id); return starts[k + 1] ?? END; };
  const top = (id: string, keywords: Record<string, string>) => (has(id) ? [{ from: startOf(id), to: endOf(id), pos: "top" as const, keywords }] : []);
  const chapters = ([["t1", "Side delts", COL.side], ["t2", "Rear delts", COL.rear], ["t3", "Front delts", COL.front], ["rule", "The rule", COL.rule], ["often", "How often", C.gold]] as const)
    .filter(([id]) => has(id)).map(([id, label, color]) => ({ label, color, from: startOf(id) }));
  return {
    audio,
    captions: captionsFromWords(words, {
      ranges: [[0, has("check") ? startOf("check") : END], ...top("reveal", { front: C.gold, raises: C.gold }), ...top("twice", { twice: C.good })],
      keywords: { wide: COL.side, smaller: C.good, pressing: C.bad, three: C.gold, side: COL.side, rear: COL.rear, delete: C.gold, rule: C.good },
    }),
    chapters,
    hudFrom: has("t1") ? startOf("t1") : undefined,
    openLoop: true,
    shots,
  };
};

export const shoulders2Story: Story = build(words2, "voice-shoulders2/voice.wav");
// first 30 s (the hook) narrated by Gemini-TTS take C (voice Achird, coach style prompt, key words marked)
export const shouldersHookCStory: Story = build(wordsHookC, "voice-hookC/voice.wav", "plan");

export type { Overlay };
