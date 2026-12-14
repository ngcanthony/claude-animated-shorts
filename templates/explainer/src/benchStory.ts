import { C } from "./spec";
import type { Story } from "./types";
import { captionsFromWords } from "./Captions";
import words from "../public/voice-bench/words.json";

// 30 s sample: "The bench press uses three muscles". Narration: public/voice-bench (tts.py, Achird).
// Every timing is looked up from words.json by word, so re-narrating the script keeps the edit in sync.
const FPS = 30;
const W = words.map((w) => ({ t: w.word.toLowerCase().replace(/[^a-z0-9']/g, ""), s: Math.round(w.start * FPS), e: Math.round(w.end * FPS) }));
const idx = (word: string, after = 0) => {
  const i = W.findIndex((x) => x.t === word && x.s >= after);
  if (i < 0) throw new Error(`word "${word}" not found after frame ${after}`);
  return i;
};
const at = (word: string, after = 0) => W[idx(word, after)].s; // frame the word starts
const cutBefore = (word: string, after = 0) => { // middle of the pause before the word: where whips go
  const i = idx(word, after);
  return Math.round((W[i - 1].e + W[i].s) / 2);
};

const COL = { chest: "#f5534b", delt: C.gold, tri: C.purple }; // one colour per muscle for the whole video
const c1 = cutBefore("it's");
const c2 = cutBefore("and", c1);
const c3 = cutBefore("number");
const t1 = cutBefore("it", c3);
const c4 = cutBefore("number", c3 + 10);
const t2 = cutBefore("they", c4);
const c5 = cutBefore("number", c4 + 10);
const t3 = cutBefore("they", c5);
const c6 = cutBefore("so", c5);
const END = W[W.length - 1].e + 40;
const bench = { kind: "rig" as const, exercise: "benchPress", repFrames: 66 };

export const benchStory: Story = {
  audio: "voice-bench/voice.wav",
  captions: captionsFromWords(words, { until: c3, keywords: { three: C.gold, team: C.good, one: C.bad, chest: COL.chest } }),
  chapters: [
    { label: "Chest", color: COL.chest, from: c3 },
    { label: "Front delts", color: COL.delt, from: c4 },
    { label: "Triceps", color: COL.tri, from: c5 },
  ],
  hudFrom: c3,
  openLoop: true,
  shots: [
    {
      id: "hook", dur: c1,
      camera: { type: "push", from: 1, to: 1.14, frames: c1, ease: "inOutSine", focusY: 0.45 },
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [{ muscle: "chest", at: at("chest"), color: COL.chest }] }],
    },
    {
      id: "team", dur: c2 - c1, in: "flash",
      camera: { type: "push", from: 1.55, to: 1.7, frames: c2 - c1, focusX: 0.47, focusY: 0.42, ease: "outQuad" },
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [
        { muscle: "chest", at: at("three", c1) - c1, color: COL.chest },
        { muscle: "frontDelt", at: at("muscles", c1) - c1, color: COL.delt },
        { muscle: "triceps", at: at("working", c1) - c1, color: COL.tri },
      ] }],
    },
    {
      id: "onlyone", dur: c3 - c2, in: "whip",
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [{ muscle: "chest", at: 0, color: COL.chest }] }],
      overlays: [
        { type: "pill", at: at("one", c2) - c2, text: "Chest only", tone: "bad", x: 0.72, y: 0.3, rot: -3 },
        { type: "stamp", at: at("them", c2) - c2, mark: "x", x: 0.28, y: 0.3, size: 0.11 },
      ],
    },
    // ---- 1 CHEST
    {
      id: "title1", dur: t1 - c3, in: "whip",
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [{ muscle: "chest", at: 20, color: COL.chest }] }],
      overlays: [{ type: "title", at: 2, out: t1 - c3 - 4, kicker: "NUMBER 1", text: "CHEST", color: COL.chest, big: true }],
    },
    {
      id: "chest", dur: c4 - t1, in: "whip",
      camera: { type: "push", to: 1.08, frames: c4 - t1, ease: "inOutSine" },
      figures: [{ ...bench, x: 0.34, h: 0.8, y: 0.47, highlights: [{ muscle: "chest", at: 0, color: COL.chest }] }],
      overlays: [
        { type: "card", at: 4, out: at("pinch", t1) - t1 - 2, n: 1, text: "Drives the bar off your body", color: COL.chest, x: 0.72, y: 0.45 },
        { type: "label", at: at("pinch", t1) - t1, text: "Pinch shoulder blades", x: 0.6, y: 0.3, color: C.good },
        { type: "label", at: at("touch", t1) - t1, text: "Touch low on the chest", x: 0.6, y: 0.48, color: C.good },
        { type: "stamp", at: at("chest", at("touch", t1)) - t1, mark: "check", x: 0.86, y: 0.7, size: 0.09 },
      ],
    },
    // ---- 2 FRONT DELTS
    {
      id: "title2", dur: t2 - c4, in: "whip",
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [{ muscle: "frontDelt", at: 20, color: COL.delt }] }],
      overlays: [{ type: "title", at: 2, out: t2 - c4 - 4, kicker: "NUMBER 2", text: "FRONT DELTS", color: COL.delt, big: true }],
    },
    {
      id: "delts", dur: c5 - t2, in: "whip",
      camera: { type: "push", to: 1.08, frames: c5 - t2, ease: "inOutSine" },
      figures: [{ ...bench, x: 0.34, h: 0.8, y: 0.47, highlights: [{ muscle: "frontDelt", at: 0, color: COL.delt }] }],
      overlays: [
        { type: "card", at: 4, out: at("keep", t2) - t2 - 2, n: 2, text: "Starts the bar moving", color: COL.delt, x: 0.72, y: 0.45 },
        { type: "pill", at: at("tucked", t2) - t2, text: "Elbows tucked", tone: "good", x: 0.72, y: 0.32 },
        { type: "pill", at: at("flared", t2) - t2, text: "Flared out wide", tone: "bad", x: 0.72, y: 0.55, rot: -2 },
      ],
    },
    // ---- 3 TRICEPS
    {
      id: "title3", dur: t3 - c5, in: "whip",
      figures: [{ ...bench, h: 0.8, y: 0.47, highlights: [{ muscle: "triceps", at: 20, color: COL.tri }] }],
      overlays: [{ type: "title", at: 2, out: t3 - c5 - 4, kicker: "NUMBER 3", text: "TRICEPS", color: COL.tri, big: true }],
    },
    {
      id: "triceps", dur: c6 - t3, in: "whip",
      camera: { type: "push", to: 1.08, frames: c6 - t3, ease: "inOutSine" },
      figures: [{ ...bench, x: 0.34, h: 0.8, y: 0.47, highlights: [{ muscle: "triceps", at: 0, color: COL.tri }] }],
      overlays: [
        { type: "card", at: 4, out: at("weak", t3) - t3 - 2, n: 3, text: "Locks the weight out", color: COL.tri, x: 0.72, y: 0.45 },
        { type: "label", at: at("top", t3) - t3, text: "Lockout", x: 0.36, y: 0.14, color: COL.tri, leader: [0.26, 0.42] },
        { type: "pill", at: at("weak", t3) - t3, text: "Weak triceps?", tone: "time", x: 0.72, y: 0.32 },
        { type: "pill", at: at("stalls", t3) - t3, text: "Stalls halfway", tone: "bad", x: 0.72, y: 0.55, rot: -2 },
      ],
    },
    // ---- END
    {
      id: "end", dur: END - c6, in: "whip",
      figures: [{ kind: "rig", exercise: "doubleBicepsFront", x: 0.5, h: 0.9, y: 0.55, highlights: [
        { muscle: "chest", at: 4, color: COL.chest }, { muscle: "frontDelt", at: 8, color: COL.delt }, { muscle: "triceps", at: 12, color: COL.tri },
      ] }],
      overlays: [
        { type: "stamp", at: at("which", c6) - c6, out: at("comment", c6) - c6, mark: "?", x: 0.5, y: 0.2, size: 0.12 },
        { type: "title", at: at("comment", c6) - c6, out: END - c6, kicker: "WHICH ONE HOLDS BACK YOUR BENCH?", text: "COMMENT BELOW", color: C.gold, y: 0.2 },
      ],
    },
  ],
};
