import { C } from "./spec";
import type { Story } from "./types";

// 16.5 s demo that exercises every element. Frames are global for captions/chapters, shot-relative inside shots.
// Real videos: time everything to words.json (captionsFromWords) and put whips in the VO pauses.
export const demoStory: Story = {
  captions: [
    { words: [["YOUR", 0], ["SHOULDER", 7], ["HAS", 16], ["THREE", 22, C.gold], ["HEADS", 30]], out: 42 },
    { words: [["MOST", 46], ["PEOPLE", 52], ["TRAIN", 60], ["ONE", 68, C.bad]], out: 88 },
    { words: [["HERE'S", 94], ["HOW", 102], ["TO", 107], ["FIX", 112, C.good], ["IT", 118, C.good]], out: 140 },
  ],
  chapters: [
    { label: "Side delts", color: C.blue, from: 152 },
    { label: "Rear delts", color: C.purple, from: 332 },
    { label: "Front delts", color: C.gold, from: 9999 },
  ],
  hudFrom: 150,
  openLoop: true,
  shots: [
    {
      id: "hook", dur: 90,
      camera: { type: "push", to: 1.12, frames: 90, ease: "inOutSine" },
      figures: [{ kind: "rig", exercise: "idleFront", h: 0.95, highlights: [
        { muscle: "frontDelt", at: 24, color: C.gold },
        { muscle: "sideDelt", at: 28, color: C.blue },
        { muscle: "traps", at: 32, color: C.purple },
        { muscle: "frontDelt", at: 68, color: C.bad, opacity: 0.6 },
      ] }],
      overlays: [{ type: "stamp", at: 70, mark: "x", x: 0.75, y: 0.3, size: 0.12 }],
    },
    {
      id: "closeup", dur: 60, in: "flash",
      camera: { type: "push", from: 2.2, to: 2.45, frames: 60, focusX: 0.4, focusY: 0.28, ease: "outQuad" },
      figures: [{ kind: "rig", exercise: "idleFront", h: 0.95, highlights: [{ muscle: "frontDelt", at: 4, color: C.bad, side: "L" }] }],
      overlays: [
        { type: "label", at: 10, out: 56, text: "Front delt", x: 0.12, y: 0.42, color: C.bad, leader: [0.51, 0.22] },
        { type: "pill", at: 30, out: 56, text: "Overtrained", tone: "bad", x: 0.72, y: 0.22, rot: -3 },
      ],
    },
    {
      id: "title1", dur: 75, in: "whip",
      figures: [{ kind: "rig", exercise: "lateralRaiseFront", h: 0.95, highlights: [{ muscle: "sideDelt", at: 52, color: C.blue }] }],
      overlays: [{ type: "title", at: 2, out: 50, kicker: "PART 1", text: "SIDE DELTS", color: C.blue, big: true }],
    },
    {
      id: "exercise1", dur: 105, in: "whip",
      camera: { type: "push", to: 1.08, frames: 105, ease: "inOutSine" },
      figures: [{ kind: "rig", exercise: "lateralRaiseFront", x: 0.32, h: 0.95, highlights: [{ muscle: "sideDelt", at: 0, color: C.blue }] }],
      overlays: [
        { type: "card", at: 4, out: 60, n: 1, text: "Lateral raise", color: C.blue, x: 0.72, y: 0.45 },
        { type: "label", at: 20, out: 100, text: "Lead with elbows", x: 0.05, y: 0.2, color: C.good },
        { type: "counter", at: 62, frames: 36, from: 0, to: 12, label: "REPS", x: 0.72, y: 0.45, color: C.blue },
        { type: "pill", at: 98, text: "Slow down", tone: "time", x: 0.72, y: 0.7 },
      ],
    },
    {
      id: "lineup", dur: 75, in: "whip", glow: { y: 0.4, r: 0.55 },
      figures: [
        { kind: "rig", exercise: "overheadPressFront", x: 0.22, h: 0.8, y: 0.55, highlights: [{ muscle: "frontDelt", at: 14 }] },
        { kind: "rig", exercise: "lateralRaiseFront", x: 0.5, h: 0.8, y: 0.55, highlights: [{ muscle: "sideDelt", at: 18 }] },
        { kind: "rig", exercise: "facePull", x: 0.78, h: 0.8, y: 0.55, highlights: [{ muscle: "rearDelt", at: 22, color: C.purple }] },
      ],
      overlays: [
        { type: "lightbar", at: 6, out: 40, y: 0.3, color: C.purple },
        { type: "stamp", at: 50, mark: "check", x: 0.5, y: 0.14, size: 0.1 },
      ],
    },
    {
      id: "end", dur: 90, in: "whip",
      figures: [{ kind: "rig", exercise: "doubleBicepsFront", x: 0.5, h: 0.95, highlights: [
        { muscle: "frontDelt", at: 0, color: C.gold }, { muscle: "sideDelt", at: 0, color: C.blue },
        { muscle: "traps", at: 0, color: C.purple }, { muscle: "chest", at: 6 }, { muscle: "abs", at: 10 },
      ] }],
      overlays: [
        { type: "title", at: 4, out: 86, kicker: "WHICH HEAD IS YOUR WEAKEST?", text: "COMMENT BELOW", color: C.gold, y: 0.22 },
        { type: "pill", at: 30, text: "Follow for part 2", tone: "info", x: 0.5, y: 0.82 },
      ],
    },
  ],
};
