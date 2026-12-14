import { C } from "./spec";
import type { FigureSpec, Story } from "./types";
import { captionsFromWords } from "./Captions";
import words from "../public/voice-plank/words.json";
import ink from "../public/ink/ink.json";

// 30 s: "Your plank is wrong: 3 fixes". Narration public/voice-plank (Achird), art public/ink (Nano Banana 3).
// Every frame is looked up from words.json by word, so re-narrating keeps the edit in sync.
const FPS = 30;
const W = words.map((w) => ({ t: w.word.toLowerCase().replace(/[^a-z0-9']/g, ""), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) }));
const idx = (word: string, after = 0) => {
  const i = W.findIndex((x) => x.t === word && x.s >= after);
  if (i < 0) throw new Error(`word "${word}" not found after frame ${after}`);
  return i;
};
const at = (word: string, after = 0) => W[idx(word, after)].s;
const cutBefore = (word: string, after = 0) => { const i = idx(word, after); return Math.round((W[i - 1].e + W[i].s) / 2); };

type Ink = keyof typeof ink;
type Img = Extract<FigureSpec, { kind: "image" }>;
const img = (k: Ink, o: Partial<Img> = {}): Img => ({ kind: "image", src: ink[k].src, masks: ink[k].masks, aspect: ink[k].aspect, ...o });
const to = (k: Ink, frame: number) => ({ alt: { src: ink[k].src, masks: ink[k].masks }, swap: frame, once: true }); // crossfade to k at frame, stay

const COL = { f1: C.blue, f2: C.gold, f3: C.purple, abs: C.cyan, glutes: C.good, back: C.bad };
const c1 = cutBefore("here");
const c2 = cutBefore("fix");
const s1 = cutBefore("stop", c2);
const c3 = cutBefore("fix", s1);
const s2 = cutBefore("don't", c3);
const c4 = cutBefore("fix", s2);
const s3 = cutBefore("stop", c4);
const c5 = cutBefore("which", s3);
const END = W[W.length - 1].e + 40;
const P = { h: 0.42, y: 0.5 }; // plank art is wide (~2.9:1)

export const plankStory: Story = {
  audio: "voice-plank/voice.wav",
  captions: captionsFromWords(words, { until: c2, keywords: { nothing: C.bad, abs: COL.abs, three: C.gold } }),
  chapters: [
    { label: "Hips sag", color: COL.f1, from: c2 },
    { label: "Hips high", color: COL.f2, from: c3 },
    { label: "Long holds", color: COL.f3, from: c4 },
  ],
  hudFrom: c2,
  openLoop: true,
  shots: [
    {
      id: "hook", dur: c1,
      camera: { type: "push", from: 1, to: 1.12, frames: c1, ease: "inOutSine" },
      figures: [img("plank_good", { ...P, highlights: [{ muscle: "abs", at: at("abs"), color: COL.abs }] })],
      overlays: [{ type: "stamp", at: at("nothing"), mark: "?", x: 0.5, y: 0.22, size: 0.11 }],
    },
    {
      id: "three", dur: c2 - c1, in: "flash",
      camera: { type: "push", from: 1.35, to: 1.45, frames: c2 - c1, focusX: 0.45, focusY: 0.5, ease: "outQuad" },
      figures: [img("plank_good", { ...P, highlights: [{ muscle: "abs", at: 0, color: COL.abs }] })],
      overlays: [{ type: "counter", at: at("three", c1) - c1, frames: 10, from: 0, to: 3, label: "FIXES", x: 0.5, y: 0.2, color: C.gold }],
    },
    // ---- FIX 1: sagging hips
    {
      id: "title1", dur: s1 - c2, in: "whip",
      figures: [img("plank_sag", { ...P, highlights: [{ muscle: "lowerBack", at: 12, color: COL.back }] })],
      overlays: [{ type: "title", at: 2, out: s1 - c2 - 4, kicker: "FIX 1", text: "SAGGING HIPS", color: COL.f1, big: true }],
    },
    {
      id: "fix1", dur: c3 - s1, in: "whip",
      camera: { type: "push", to: 1.06, frames: c3 - s1, ease: "inOutSine" },
      figures: [img("plank_sag", { ...P, ...to("plank_good", at("squeeze", s1) - s1), highlights: [
        { muscle: "lowerBack", at: at("lower", s1) - s1, out: at("squeeze", s1) - s1, color: COL.back },
        { muscle: "glutes", at: at("glutes", s1) - s1, color: COL.glutes },
      ] })],
      overlays: [
        { type: "pill", at: at("sag", s1) - s1, out: at("squeeze", s1) - s1, text: "Hips sagging", tone: "bad", x: 0.5, y: 0.2, rot: -2 },
        { type: "label", at: at("lower", s1) - s1, out: at("squeeze", s1) - s1, text: "Lower back takes the load", x: 0.36, y: 0.8, color: COL.back },
        { type: "pill", at: at("squeeze", s1) - s1, text: "Squeeze glutes", tone: "good", x: 0.5, y: 0.2 },
        { type: "label", at: at("tuck", s1) - s1, text: "Tuck pelvis under", x: 0.4, y: 0.8, color: COL.glutes },
      ],
    },
    // ---- FIX 2: hips too high
    {
      id: "title2", dur: s2 - c3, in: "whip",
      figures: [img("plank_pike", { ...P })],
      overlays: [{ type: "title", at: 2, out: s2 - c3 - 4, kicker: "FIX 2", text: "HIPS TOO HIGH", color: COL.f2, big: true }],
    },
    {
      id: "fix2", dur: c4 - s2, in: "whip",
      camera: { type: "push", to: 1.06, frames: c4 - s2, ease: "inOutSine" },
      figures: [img("plank_pike", { ...P, ...to("plank_good", at("keep", s2) - s2), highlights: [
        { muscle: "abs", at: at("keep", s2) - s2, color: COL.abs },
      ] })],
      overlays: [
        { type: "pill", at: at("push", s2) - s2, out: at("keep", s2) - s2, text: "Hips too high", tone: "bad", x: 0.5, y: 0.17, rot: -2 },
        { type: "label", at: at("easier", s2) - s2, out: at("keep", s2) - s2, text: "Easier = less ab work", x: 0.38, y: 0.82, color: C.bad },
        { type: "lightbar", at: at("straight", s2) - s2, y: 0.43, color: COL.f2 },
        { type: "pill", at: at("straight", s2) - s2, text: "Straight line", tone: "good", x: 0.5, y: 0.2 },
      ],
    },
    // ---- FIX 3: long holds
    {
      id: "title3", dur: s3 - c4, in: "whip",
      figures: [img("plank_brace", { ...P, highlights: [{ muscle: "abs", at: 12, color: COL.abs }] })],
      overlays: [{ type: "title", at: 2, out: s3 - c4 - 4, kicker: "FIX 3", text: "BRACE HARDER", color: COL.f3, big: true }],
    },
    {
      id: "fix3", dur: c5 - s3, in: "whip",
      camera: { type: "push", to: 1.06, frames: c5 - s3, ease: "inOutSine" },
      figures: [img("plank_good", { ...P, ...to("plank_brace", at("pull", s3) - s3), highlights: [
        { muscle: "abs", at: at("brace", s3) - s3, color: COL.abs },
        { muscle: "glutes", at: at("brace", s3) - s3 + 4, color: COL.glutes },
      ] })],
      overlays: [
        { type: "pill", at: at("chasing", s3) - s3, out: at("pull", s3) - s3, text: "2-minute holds", tone: "bad", x: 0.5, y: 0.2, rot: -2 },
        { type: "label", at: at("elbows", s3) - s3, text: "Elbows pull to toes", x: 0.34, y: 0.8, color: COL.f3 },
        { type: "counter", at: at("twenty", s3) - s3, frames: 14, from: 0, to: 20, label: "SECONDS", x: 0.5, y: 0.2, color: COL.f3 },
        { type: "pill", at: at("beats", s3) - s3, text: "Max tension", tone: "good", x: 0.78, y: 0.8 },
      ],
    },
    // ---- END
    {
      id: "end", dur: END - c5, in: "whip",
      figures: [img("plank_good", { ...P, y: 0.62, highlights: [{ muscle: "abs", at: 4, color: COL.abs }, { muscle: "glutes", at: 8, color: COL.glutes }] })],
      overlays: [
        { type: "stamp", at: at("which", c5) - c5, out: at("comment", c5) - c5, mark: "?", x: 0.5, y: 0.22, size: 0.12 },
        { type: "title", at: at("comment", c5) - c5, out: END - c5, kicker: "WHICH FIX DO YOU NEED MOST?", text: "COMMENT BELOW", color: C.gold, y: 0.2 },
      ],
    },
  ],
};
