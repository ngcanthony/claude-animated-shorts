// MeadowDemo: every overlay and prop type in the painted look (Root.tsx). Shots are 110 f each:
// 0 title + kicker, 1 labels / pills / stamps, 2 counter / cards / lightbar, 3 image figure with watercolour fills + callouts,
// 4.. the PropsDemo shots (bignum, week, stairs, repbar, graph, gauge, mystery, xcard + ring, recap, arc/arrow/strike, dumbbells).
import art from "../public/meadow/art.json";
import { C, MUSCLE } from "./spec";
import { propsDemoStory } from "./Props";
import type { FigureSpec, Shot, Story } from "./types";

const img = (k: keyof typeof art, o: Partial<Extract<FigureSpec, { kind: "image" }>> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o });

const own: Shot[] = [
  { id: "m_title", dur: 110, overlays: [{ type: "title", at: 6, out: 100, text: "Side delts", kicker: "Part 1", color: C.blue, big: true }] },
  { id: "m_tags", dur: 110, autoSnap: false, beats: false, overlays: [
    { type: "label", at: 4, text: "Out to the side", x: 0.08, y: 0.2, color: C.blue, leader: [0.42, 0.42] },
    { type: "pill", at: 10, text: "Too heavy", tone: "bad", x: 0.72, y: 0.18, rot: -3 },
    { type: "pill", at: 16, text: "Slow and clean", tone: "good", x: 0.74, y: 0.36 },
    { type: "pill", at: 22, text: "3 second lower", tone: "time", x: 0.72, y: 0.54 },
    { type: "pill", at: 28, text: "Twice a week", tone: "info", x: 0.74, y: 0.72, rot: 2 },
    { type: "stamp", at: 36, mark: "x", x: 0.16, y: 0.62 },
    { type: "stamp", at: 44, mark: "check", x: 0.32, y: 0.62 },
    { type: "stamp", at: 52, mark: "?", x: 0.48, y: 0.62 },
  ] },
  { id: "m_cards", dur: 110, overlays: [
    { type: "counter", at: 4, frames: 50, from: 0, to: 12, label: "Reps", x: 0.5, y: 0.16, color: C.gold },
    { type: "card", at: 10, n: 1, text: "Lateral raise", x: 0.3, y: 0.5, color: C.blue },
    { type: "card", at: 18, n: 2, text: "Face pull", x: 0.5, y: 0.5, color: C.purple },
    { type: "card", at: 26, n: 3, text: "Overhead press", x: 0.7, y: 0.5, color: C.gold },
    { type: "lightbar", at: 40, y: 0.82 },
  ] },
  { id: "m_figure", dur: 110, figures: [img("m_ecu", { frame: "cu", focus: "sideDelt",
      highlights: [{ muscle: "frontDelt", at: 4 }, { muscle: "rearDelt", at: 8 }],
      callouts: [{ at: 12, mask: "sideDelt", text: "Side head" }, { at: 40, mask: "frontDelt", text: "Front head" }] })] },
];

export const meadowDemoStory: Story = {
  hudFrom: 0,
  openLoop: true,
  chapters: [{ label: "Side delts", color: MUSCLE.sideDelt, from: 0 }, { label: "Rear delts", color: MUSCLE.rearDelt, from: 220 }, { label: "Front delts", color: MUSCLE.frontDelt, from: 100000 }],
  captions: [
    { words: [["THIS", 120], ["IS", 126], ["YOUR", 130], ["SIDE", 136, MUSCLE.sideDelt], ["HEAD", 142, MUSCLE.sideDelt]], out: 200 },
    { words: [["A", 340], ["LITTLE", 344], ["MORE", 350, C.good], ["THAN", 356], ["LAST", 360], ["TIME", 366]], out: 435 },
  ],
  shots: [...own, ...propsDemoStory.shots.map((s) => ({ ...s, id: `m_${s.id}`, autoSnap: false }))],
};
