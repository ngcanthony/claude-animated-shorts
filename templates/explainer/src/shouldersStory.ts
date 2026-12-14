import { C } from "./spec";
import type { FigureSpec, Highlight, Overlay, Shot, Story } from "./types";
import { captionsFromWords } from "./Captions";
import words from "../public/voice-shoulders/words.json";
import ink from "../public/ink/ink.json";

// ~4 min long-form explainer: "Wide shoulders: the two heads your presses miss".
// Beat grammar of reference 10 (hook on three heads, colour per head, HUD checklist, parts, rule, mistakes,
// frequency payoff, comment bait). Script, exercises, rule and mistakes are our own.
// Shots start on sentences and every overlay is pinned to a spoken word (words.json), so re-narrating keeps sync.

const FPS = 30;
const W = words.map((w) => ({ t: w.word.toLowerCase().replace(/[^a-z0-9']/g, ""), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) }));
const norm = (w: string) => w.toLowerCase().replace(/[^a-z0-9']/g, "");
// index of the first word of `phrase` (one or more words, matched consecutively) at or after frame `from`
const find = (phrase: string, from: number) => {
  const p = phrase.split(/\s+/).map(norm);
  const i = W.findIndex((x, k) => x.s >= from && p.every((q, j) => W[k + j]?.t === q));
  if (i < 0) throw new Error(`"${phrase}" not found after frame ${from}`);
  return i;
};

const COL = { front: "#f5c23f", side: C.blue, rear: C.purple, rule: C.good, bad: C.bad, traps: C.bad };
type Ink = keyof typeof ink;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Ink, o: Partial<Img> = {}): Img => ({ kind: "image", src: ink[k].src, masks: ink[k].masks, aspect: ink[k].aspect, ...o });
const swapTo = (k: Ink, at: number, once = true) => ({ alt: { src: ink[k].src, masks: ink[k].masks }, swap: at, once });
const loop = (a: Ink, b: Ink, half = 30, from = 0) => img(a, { alt: { src: ink[b].src, masks: ink[b].masks }, swap: half, swapFrom: from });

// ---- beat builder: each beat starts on the first word of a sentence (found after the previous beat's start).
type Ctx = { at: (word: string, nth?: number) => number; dur: number };
type Beat = { id: string; start: string; make: (c: Ctx) => Partial<Shot> };

const beats: Beat[] = [];
const beat = (id: string, start: string, make: Beat["make"]) => beats.push({ id, start, make });
const hl = (muscle: string, at: number, color?: string, o: Partial<Highlight> = {}): Highlight => ({ muscle, at, color, ...o });
const push = (dur: number, to = 1.06): Shot["camera"] => ({ type: "push", to, frames: dur, ease: "inOutSine" });

// ================= HOOK + AGENDA (captions on) =================
beat("hook", "your shoulders decide", ({ at, dur }) => ({
  camera: { type: "push", from: 1, to: 1.15, frames: dur, ease: "inOutSine" },
  figures: [img("shoulder_34", { h: 0.98, highlights: [hl("sideDelt", at("wide"), COL.side)] })],
}));
beat("press", "but if", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("db_press_bottom", "db_press_top", 22, 0), h: 0.9, highlights: [hl("frontDelt", at("press"), COL.front)] }],
  overlays: [{ type: "pill", at: at("third"), text: "Only 1 of 3", tone: "bad", x: 0.78, y: 0.3, rot: -3 }],
}));
beat("heads", "your shoulder isn't", ({ at, dur }) => ({
  in: "flash", camera: { type: "push", from: 1.05, to: 1.18, frames: dur, ease: "outQuad" },
  figures: [img("shoulder_34", { h: 0.98, highlights: [
    hl("frontDelt", at("three"), COL.front), hl("sideDelt", at("three") + 6, COL.side), hl("rearDelt", at("three") + 12, COL.rear),
  ] })],
  overlays: [{ type: "stamp", at: at("different"), mark: "?", x: 0.8, y: 0.25, size: 0.1 }],
}));
beat("agenda", "in this video", ({ at }) => ({
  in: "whip",
  figures: [img("front", { h: 0.9 })],
  overlays: [
    { type: "card", at: at("exercise"), n: 1, text: "One exercise per head", color: COL.side, x: 0.17, y: 0.45 },
    { type: "card", at: at("rule"), n: 2, text: "The one rule", color: COL.rule, x: 0.83, y: 0.3 },
    { type: "card", at: at("often"), n: 3, text: "How often?", color: C.gold, x: 0.83, y: 0.66 },
    { type: "pill", at: at("wrong"), text: "Most get this wrong", tone: "bad", x: 0.5, y: 0.12 },
  ],
}));

// ================= ANATOMY =================
beat("anat_front", "let's start", ({ at, dur }) => ({
  in: "whip", camera: push(dur, 1.1),
  figures: [img("shoulder_34", { h: 0.98, highlights: [hl("frontDelt", at("front"), COL.front)] })],
  overlays: [
    { type: "label", at: at("front"), text: "Front head", x: 0.12, y: 0.3, color: COL.front },
    { type: "label", at: at("forward"), text: "Lifts forward", x: 0.12, y: 0.45, color: COL.front },
  ],
}));
beat("anat_side", "the side head sits", ({ at, dur }) => ({
  in: "cut", camera: push(dur, 1.1),
  figures: [img("shoulder_34", { h: 0.98, highlights: [hl("sideDelt", at("side"), COL.side)] })],
  overlays: [
    { type: "label", at: at("side"), text: "Side head", x: 0.12, y: 0.3, color: COL.side },
    { type: "label", at: at("out"), text: "Out to the side", x: 0.12, y: 0.45, color: COL.side },
  ],
}));
beat("anat_rear", "and the rear head", ({ at, dur }) => ({
  in: "cut", camera: push(dur, 1.1),
  figures: [img("shoulder_34", { h: 0.98, highlights: [hl("rearDelt", at("rear"), COL.rear)] })],
  overlays: [
    { type: "label", at: at("rear"), text: "Rear head", x: 0.12, y: 0.3, color: COL.rear },
    { type: "label", at: at("backward"), text: "Pulls back", x: 0.12, y: 0.45, color: COL.rear },
  ],
}));
beat("gym", "now think", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("bench_top", "bench_bottom", 24, 0), h: 0.66, x: 0.4 }],
  overlays: [
    { type: "pill", at: at("bench"), text: "Bench press", tone: "info", x: 0.8, y: 0.25 },
    { type: "pill", at: at("pushups"), text: "Push-ups", tone: "info", x: 0.8, y: 0.42 },
    { type: "pill", at: at("overhead"), text: "Overhead press", tone: "info", x: 0.8, y: 0.59 },
  ],
}));
beat("forward", "every one of those", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("front", { h: 0.9, highlights: [hl("frontDelt", at("front"), COL.front)] })],
  overlays: [
    { type: "label", at: at("forward"), text: "Forward + up", x: 0.62, y: 0.3, color: COL.front },
    { type: "pill", at: at("over"), text: "Worked again and again", tone: "time", x: 0.72, y: 0.5 },
  ],
}));
beat("missed", "the side and rear", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("back", { h: 0.9, highlights: [hl("sideDelt", at("side"), COL.side, { opacity: 0.45 }), hl("rearDelt", at("rear"), COL.rear, { opacity: 0.45 })] })],
  overlays: [{ type: "pill", at: at("barely"), text: "Barely touched", tone: "bad", x: 0.75, y: 0.35, rot: -2 }],
}));
beat("narrow", "that's why", ({ at, dur }) => ({
  in: "cut", camera: push(dur),
  figures: [img("front", { h: 0.9, highlights: [hl("frontDelt", 0, COL.front)] })],
  overlays: [
    { type: "label", at: at("strong"), text: "Strong presses", x: 0.62, y: 0.3, color: C.good },
    { type: "label", at: at("narrowlooking"), text: "Narrow shoulders", x: 0.62, y: 0.46, color: COL.bad },
    { type: "stamp", at: at("narrowlooking") + 8, mark: "x", x: 0.86, y: 0.46, size: 0.08 },
  ],
}));

// ================= PART 1: SIDE DELTS =================
beat("t1", "part one", ({ dur }) => ({
  in: "whip",
  figures: [img("front", { h: 0.9, highlights: [hl("sideDelt", 18, COL.side)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 1", text: "SIDE DELTS", color: COL.side, big: true }],
}));
beat("shape", "these matter", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("front", { h: 0.9, highlights: [hl("sideDelt", 0, COL.side)] })],
  overlays: [
    { type: "label", at: at("outside"), text: "Outside of your frame", x: 0.6, y: 0.24, color: COL.side },
    { type: "lightbar", at: at("wider"), y: 0.27, color: COL.side },
    { type: "label", at: at("smaller"), text: "Waist looks smaller", x: 0.6, y: 0.58, color: C.good },
    { type: "pill", at: at("v"), text: "V shape", tone: "good", x: 0.2, y: 0.4 },
  ],
}));
beat("lat_intro", "the best exercise", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_top", { h: 0.85, x: 0.4, highlights: [hl("sideDelt", 4, COL.side)] })],
  overlays: [{ type: "card", at: at("lateral"), n: 1, text: "Lateral raise", color: COL.side, x: 0.84, y: 0.45 }],
}));
beat("lat_setup", "grab", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_bottom", { h: 0.88, x: 0.4 })],
  overlays: [
    { type: "label", at: at("light"), text: "Light dumbbells", x: 0.66, y: 0.3, color: COL.side },
    { type: "label", at: at("tall"), text: "Stand tall", x: 0.66, y: 0.46, color: COL.side },
  ],
}));
beat("lat_up", "raise them", ({ at, dur }) => ({
  in: "cut", camera: push(dur),
  figures: [img("lat_bottom", { h: 0.88, x: 0.4, ...swapTo("lat_top", at("elbows")), highlights: [hl("sideDelt", at("elbows"), COL.side)] })],
  overlays: [
    { type: "label", at: at("elbows"), text: "Lead with elbows", x: 0.66, y: 0.62, color: COL.side },
    { type: "pill", at: at("shoulder"), text: "Shoulder height", tone: "good", x: 0.5, y: 0.1 },
  ],
}));
beat("lat_tempo", "pause for", ({ at, dur }) => ({
  in: "cut", camera: push(dur),
  figures: [img("lat_top", { h: 0.88, x: 0.4, ...swapTo("lat_bottom", at("lower") + 30), highlights: [hl("sideDelt", 0, COL.side)] })],
  overlays: [
    { type: "pill", at: at("pause"), text: "Pause 1 second", tone: "time", x: 0.78, y: 0.3 },
    { type: "counter", at: at("two"), frames: 30, from: 0, to: 2, label: "SECONDS DOWN", x: 0.78, y: 0.6, color: COL.side },
  ],
}));
beat("lat_cue", "think about", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_top", { h: 0.88, x: 0.5, highlights: [hl("sideDelt", at("tension"), COL.side), hl("traps", at("traps"), COL.bad, { opacity: 0.5 })] })],
  overlays: [
    { type: "pill", at: at("walls"), text: "Out to the walls", tone: "good", x: 0.5, y: 0.1 },
    { type: "pill", at: at("ceiling"), text: "Not up to the ceiling", tone: "bad", x: 0.5, y: 0.88, rot: -2 },
  ],
}));

// ================= PART 2: REAR DELTS =================
beat("t2", "part two", ({ dur }) => ({
  in: "whip",
  figures: [img("back", { h: 0.9, highlights: [hl("rearDelt", 18, COL.rear)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 2", text: "REAR DELTS", color: COL.rear, big: true }],
}));
beat("rear_why", "most people never", ({ at, dur }) => ({
  in: "whip", camera: push(dur, 1.1),
  figures: [img("shoulder_34", { h: 0.98, highlights: [hl("rearDelt", at("full") , COL.rear)] })],
  overlays: [
    { type: "pill", at: at("never"), text: "Never trained", tone: "bad", x: 0.2, y: 0.25, rot: -2 },
    { type: "label", at: at("full"), text: "Full, round look", x: 0.1, y: 0.5, color: COL.rear },
  ],
}));
beat("rear_balance", "and because", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("back", { h: 0.9, highlights: [hl("rearDelt", 0, COL.rear)] })],
  overlays: [
    { type: "label", at: at("pull"), text: "Pulls your arms back", x: 0.6, y: 0.3, color: COL.rear },
    { type: "pill", at: at("balance"), text: "Balances your pressing", tone: "good", x: 0.75, y: 0.5 },
  ],
}));
beat("fp_intro", "the exercise here", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("facepull_start", { h: 0.9, x: 0.5 })],
  overlays: [
    { type: "card", at: at("face"), n: 2, text: "Face pull", color: COL.rear, x: 0.1, y: 0.3 },
    { type: "label", at: at("head"), text: "Cable at head height", x: 0.03, y: 0.62, color: COL.rear },
    { type: "label", at: at("straight"), text: "Arms straight", x: 0.03, y: 0.74, color: COL.rear },
  ],
}));
beat("fp_pull", "now pull", ({ at, dur }) => ({
  in: "cut", camera: push(dur),
  figures: [img("facepull_start", { h: 0.9, x: 0.5, ...swapTo("facepull_end", at("pull")), highlights: [hl("rearDelt", at("pull"), COL.rear)] })],
  overlays: [
    { type: "label", at: at("forehead"), text: "To your forehead", x: 0.03, y: 0.3, color: COL.rear },
    { type: "label", at: at("spread"), text: "Spread your hands", x: 0.03, y: 0.42, color: COL.rear },
    { type: "pill", at: at("squeeze"), text: "Squeeze 1 second", tone: "time", x: 0.13, y: 0.6 },
  ],
}));

// ================= PART 3: FRONT DELTS =================
beat("t3", "part three", ({ dur }) => ({
  in: "whip",
  figures: [img("db_press_top", { h: 0.9, highlights: [hl("frontDelt", 18, COL.front)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "PART 3", text: "FRONT DELTS", color: COL.front, big: true }],
}));
beat("front_good", "here's the good", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("bench_top", "bench_bottom", 24, 0), h: 0.66, highlights: [hl("frontDelt", at("press"), COL.front)] }],
  overlays: [
    { type: "pill", at: at("good"), text: "Good news", tone: "good", x: 0.5, y: 0.12 },
    { type: "label", at: at("press"), text: "Already trained by pressing", x: 0.3, y: 0.86, color: COL.front },
    { type: "stamp", at: at("hard"), mark: "check", x: 0.86, y: 0.3, size: 0.09 },
  ],
}));
beat("front_ohp", "if you want", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("db_press_bottom", "db_press_top", 22, 0), h: 0.9, x: 0.38, highlights: [hl("frontDelt", 0, COL.front)] }],
  overlays: [
    { type: "card", at: at("overhead"), n: 3, text: "Overhead press", color: COL.front, x: 0.8, y: 0.4 },
    { type: "pill", at: at("skip"), text: "Skip front raises", tone: "bad", x: 0.78, y: 0.75, rot: -2 },
  ],
}));

// ================= THE RULE =================
beat("rule", "now the rule", ({ dur }) => ({
  in: "whip",
  figures: [img("lat_top", { h: 0.85, highlights: [hl("sideDelt", 18, COL.side)] })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "THE RULE", text: "EFFORT", color: COL.rule, big: true }],
}));
beat("rule_small", "shoulder muscles", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_bottom", { h: 0.88, x: 0.4 })],
  overlays: [
    { type: "label", at: at("small"), text: "Small muscles", x: 0.66, y: 0.28, color: COL.side },
    { type: "pill", at: at("heavy"), text: "Heavy weights", tone: "bad", x: 0.75, y: 0.45 },
    { type: "pill", at: at("effort"), text: "Effort", tone: "good", x: 0.75, y: 0.62 },
  ],
}));
beat("rule_reps", "pick a weight", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("lat_bottom", "lat_top", 20, 0), h: 0.88, x: 0.4, highlights: [hl("sideDelt", 0, COL.side)] }],
  overlays: [
    { type: "counter", at: at("twelve"), frames: 24, from: 12, to: 20, label: "REPS", x: 0.8, y: 0.3, color: COL.rule },
    { type: "pill", at: at("failure"), text: "Close to failure", tone: "good", x: 0.8, y: 0.6 },
  ],
}));
beat("rule_rir", "that means", ({ at, dur }) => ({
  in: "cut", camera: push(dur),
  figures: [{ ...loop("lat_bottom", "lat_top", 20, 0), h: 0.88, x: 0.4, highlights: [hl("sideDelt", 0, COL.side)] }],
  overlays: [{ type: "label", at: at("one"), text: "1-2 clean reps left", x: 0.64, y: 0.4, color: COL.rule }],
}));
beat("rule_early", "most people stop", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [{ ...loop("lat_bottom", "lat_top", 20, 0), h: 0.88, x: 0.4 }],
  overlays: [
    { type: "pill", at: at("early"), text: "Stop too early", tone: "bad", x: 0.78, y: 0.25, rot: -2 },
    { type: "counter", at: at("burn"), frames: 20, from: 0, to: 10, label: "REPS", x: 0.78, y: 0.5, color: COL.bad },
    { type: "stamp", at: at("down"), mark: "x", x: 0.92, y: 0.5, size: 0.07 },
  ],
}));
beat("rule_after", "but the reps", ({ at, dur }) => ({
  in: "cut", camera: push(dur, 1.1),
  figures: [{ ...loop("lat_bottom", "lat_top", 20, 0), h: 0.88, x: 0.4, highlights: [hl("sideDelt", at("after"), COL.side)] }],
  overlays: [
    { type: "counter", at: at("after"), frames: 24, from: 10, to: 16, label: "REPS", x: 0.78, y: 0.35, color: COL.rule },
    { type: "pill", at: at("grow"), text: "These reps grow you", tone: "good", x: 0.78, y: 0.62 },
  ],
}));
beat("rule_beat", "and every week", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_top", { h: 0.85, x: 0.4, highlights: [hl("sideDelt", 0, COL.side)] })],
  overlays: [
    { type: "pill", at: at("beat"), text: "Beat last week", tone: "good", x: 0.78, y: 0.22 },
    { type: "label", at: at("rep"), text: "+1 rep", x: 0.7, y: 0.4, color: COL.rule },
    { type: "label", at: at("heavier"), text: "or a heavier dumbbell", x: 0.7, y: 0.52, color: COL.rule },
    { type: "card", at: at("write"), n: 1, text: "Write it down", color: COL.rule, x: 0.84, y: 0.75 },
  ],
}));

// ================= 3 MISTAKES =================
beat("mistakes", "before you start", ({ dur }) => ({
  in: "whip",
  figures: [img("lat_shrug", { h: 0.85 })],
  overlays: [{ type: "title", at: 2, out: dur - 4, kicker: "AVOID THESE", text: "3 MISTAKES", color: COL.bad, big: true }],
}));
beat("m1", "mistake one", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_shrug", { h: 0.88, x: 0.4, ...swapTo("lat_top", at("keep")), highlights: [
    hl("traps", at("traps"), COL.traps, { out: at("keep") }), hl("sideDelt", at("keep"), COL.side),
  ] })],
  overlays: [
    { type: "title", at: 2, out: at("if") - 2, kicker: "MISTAKE 1", text: "SHRUGGING", color: COL.bad, y: 0.2 },
    { type: "label", at: at("traps"), out: at("keep"), text: "Traps take over", x: 0.66, y: 0.3, color: COL.bad },
    { type: "pill", at: at("keep"), text: "Shoulders down", tone: "good", x: 0.78, y: 0.5 },
  ],
}));
beat("m2", "mistake two", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("lat_top", { h: 0.88, x: 0.4, ...swapTo("lat_bottom", at("letting") + 6), highlights: [hl("sideDelt", at("control"), COL.side)] })],
  overlays: [
    { type: "title", at: 2, out: at("letting") - 2, kicker: "MISTAKE 2", text: "DROPPING IT", color: COL.bad, y: 0.2 },
    { type: "pill", at: at("half"), text: "Skips half the work", tone: "bad", x: 0.78, y: 0.3, rot: -2 },
    { type: "pill", at: at("control"), text: "Control the way down", tone: "good", x: 0.78, y: 0.5 },
    { type: "label", at: at("twice"), text: "2x slower down", x: 0.68, y: 0.68, color: COL.rule },
  ],
}));
beat("m3", "mistake three", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("facepull_lean", { h: 0.9, x: 0.5, ...swapTo("facepull_end", at("stand")), highlights: [hl("rearDelt", at("rear"), COL.rear)] })],
  overlays: [
    { type: "title", at: 2, out: at("if") - 2, kicker: "MISTAKE 3", text: "LEANING BACK", color: COL.bad, y: 0.15 },
    { type: "pill", at: at("heavy"), text: "Too heavy", tone: "bad", x: 0.13, y: 0.35, rot: -2 },
    { type: "label", at: at("lower"), text: "Lower back helping", x: 0.03, y: 0.5, color: COL.bad },
    { type: "pill", at: at("stand"), text: "Stand still", tone: "good", x: 0.13, y: 0.66 },
  ],
}));

// ================= FREQUENCY (the open loop) =================
beat("often", "so how often", ({ at, dur }) => ({
  in: "whip",
  figures: [img("front", { h: 0.9, highlights: [hl("sideDelt", at("twice"), COL.side)] })],
  overlays: [{ type: "title", at: at("twice"), out: dur - 4, kicker: "HOW OFTEN?", text: "2x A WEEK", color: COL.rule, big: true }],
}));
beat("sets", "do three", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("back", { h: 0.9, highlights: [hl("sideDelt", at("lateral"), COL.side), hl("rearDelt", at("face"), COL.rear)] })],
  overlays: [
    { type: "counter", at: at("three"), frames: 12, from: 0, to: 4, label: "HARD SETS", x: 0.2, y: 0.3, color: COL.rule },
    { type: "card", at: at("lateral"), n: 1, text: "Lateral raise", color: COL.side, x: 0.8, y: 0.3 },
    { type: "card", at: at("face"), n: 2, text: "Face pull", color: COL.rear, x: 0.8, y: 0.68 },
    { type: "pill", at: at("grow"), text: "Grow", tone: "good", x: 0.2, y: 0.6 },
    { type: "pill", at: at("recover"), text: "Recover", tone: "info", x: 0.2, y: 0.74 },
  ],
}));
beat("recap", "train the heads", ({ at, dur }) => ({
  in: "whip", camera: push(dur),
  figures: [img("back", { h: 0.9, highlights: [hl("sideDelt", 0, COL.side), hl("rearDelt", 0, COL.rear)] })],
  overlays: [
    { type: "pill", at: at("heads"), text: "Side + rear delts", tone: "good", x: 0.8, y: 0.25 },
    { type: "pill", at: at("failure"), text: "Close to failure", tone: "good", x: 0.8, y: 0.42 },
    { type: "pill", at: at("beat"), text: "Beat your numbers", tone: "good", x: 0.8, y: 0.59 },
    { type: "label", at: at("months"), text: "A few months", x: 0.08, y: 0.4, color: C.gold },
  ],
}));

// ================= END =================
beat("end", "which head", ({ at, dur }) => ({
  in: "whip",
  figures: [img("double_biceps", { h: 0.9, y: 0.56, highlights: [hl("frontDelt", 4, COL.front), hl("sideDelt", 8, COL.side)] })],
  overlays: [
    { type: "stamp", at: at("which"), out: at("let"), mark: "?", x: 0.5, y: 0.2, size: 0.12 },
    { type: "title", at: at("let"), out: dur, kicker: "WHICH HEAD IS YOUR WEAKEST?", text: "COMMENT BELOW", color: C.gold, y: 0.2 },
    { type: "pill", at: at("follow"), text: "Follow for more", tone: "info", x: 0.5, y: 0.88 },
  ],
}));

// ---- resolve beats to shots
const starts: number[] = [];
let cursor = 0;
for (const b of beats) {
  const i = find(b.start, cursor);
  const cut = i === 0 ? 0 : Math.round((W[i - 1].e + W[i].s) / 2);
  starts.push(cut);
  cursor = W[i].s + 1;
}
const END = W[W.length - 1].e + 45;
const shots: Shot[] = beats.map((b, k) => {
  const t0 = starts[k];
  const dur = (k + 1 < beats.length ? starts[k + 1] : END) - t0;
  const ctx: Ctx = {
    dur,
    at: (word: string) => W[find(word, t0)].s - t0,
  };
  const s = b.make(ctx);
  return { id: b.id, dur, ...s } as Shot;
});
const startOf = (id: string) => starts[beats.findIndex((b) => b.id === id)];

// captions: the hook/agenda only, plus the frequency question (reference grammar)
const capWords = words.filter((w) => {
  const f = w.start * FPS;
  return f < startOf("anat_front") || (f >= startOf("often") && f < startOf("often") + 75);
});

export const shouldersStory: Story = {
  audio: "voice-shoulders/voice.wav",
  captions: captionsFromWords(capWords, { keywords: { three: C.gold, wide: COL.side, press: COL.front, third: C.bad, rule: COL.rule, often: COL.rule, wrong: C.bad, twice: COL.rule } }),
  chapters: [
    { label: "Side delts", color: COL.side, from: startOf("t1") },
    { label: "Rear delts", color: COL.rear, from: startOf("t2") },
    { label: "Front delts", color: COL.front, from: startOf("t3") },
    { label: "The rule", color: COL.rule, from: startOf("rule") },
    { label: "Mistakes", color: COL.bad, from: startOf("mistakes") },
    { label: "How often", color: C.gold, from: startOf("often") },
  ],
  hudFrom: startOf("t1"),
  openLoop: true,
  shots,
};

export type { Overlay };
