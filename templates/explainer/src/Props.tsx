// Code-built prop scenes: carved big numbers, day-card row, +1 stairs, rep-plate bar, line graph, gauge, mystery cards,
// mistake / recap cards, arcs, arrows, strike-through, rings and dumbbells, drawn in the painted look by
// meadow/MProps.tsx (wooden frames, parchment, leaf bursts). Each prop enters, idles with a soft float and exits in 6 f.
import React from "react";
import { C } from "./spec";
import type { PropOverlay, Story } from "./types";
import { MeadowProp } from "./meadow/MProps";

export const PROP_TYPES = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "strike", "ring", "dumbbells"]);

export const Prop: React.FC<{ o: PropOverlay; f: number; uid: string }> = (props) => <MeadowProp {...props} />;

// ---------- demo story (the second half of MeadowDemo): one shot per prop, 110 f each ----------
const G = C.good, B = C.blue, GO = C.gold, PU = C.purple;
export const propsDemoStory: Story = {
  captions: [],
  shots: ([
    [{ type: "bignum", at: 4, text: "12-20", caption: "REPS", color: GO, y: 0.42 }],
    [{ type: "bignum", at: 4, text: "3×", then: "15", thenAt: 16, caption: "SETS × REPS", color: B, y: 0.42 }],
    [{ type: "week", at: 4, on: [0, 3], color: G, caption: "TWICE A WEEK", y: 0.4 }],
    [{ type: "stairs", at: 4, values: [15, 16, 17, 18], label: "Reps", color: G, y: 0.42 }],
    [{ type: "repbar", at: 4, count: 10, burnAt: 7, ghost: 2, color: G, y: 0.45 }],
    [{ type: "graph", at: 4, a: [0.3, 0.34, 0.35, 0.35, 0.36], b: [0.3, 0.4, 0.55, 0.72, 0.92], aLabel: "Stop at the burn", bLabel: "Push past it", xLabel: "Weeks", yLabel: "Growth", color: G, x: 0.45 }],
    [{ type: "gauge", at: 4, value: 0.85, label: "Recovery", y: 0.45 }],
    [{ type: "mystery", at: 4, color: PU, cards: [{ text: "Side delts", color: B }, { q: true, text: "Rear delts", flipAt: 40 }, { q: true }] }],
    [{ type: "xcard", at: 4, n: 1, text: "Going too heavy and swinging the weight", x: 0.5, y: 0.45 }, { type: "ring", at: 4, x: 0.5, y: 0.45, r: 0.3, color: C.bad }],
    [{ type: "recap", at: 4, rows: [{ text: "Train all three heads", color: B }, { text: "12-20 reps, close to failure", color: GO }, { text: "Beat last week by one rep", color: G }] }],
    [
      { type: "label", at: 2, text: "Out to the side", x: 0.08, y: 0.2, color: B },
      { type: "arc", at: 10, from: [0.3, 0.75], to: [0.62, 0.35], bend: 0.35, label: "Out to the walls", color: B },
      { type: "arrow", at: 20, from: [0.15, 0.85], to: [0.45, 0.85], color: GO },
      { type: "pill", at: 30, text: "Heavy weights", tone: "bad", x: 0.78, y: 0.7 },
      { type: "strike", at: 44, x: 0.78, y: 0.7, w: 0.2 },
      { type: "ring", at: 50, x: 0.62, y: 0.35, color: B },
    ],
    [{ type: "dumbbells", at: 4, labels: ["Too heavy", "Light + clean"], color: G }],
    [{ type: "dumbbells", at: 4, mode: "step", sizes: [0.7, 0.95], labels: ["Last week", "This week"], colors: [B, G], stepAt: 40, stepText: "+2.5" }],
  ] as Story["shots"][number]["overlays"][]).map((overlays, i) => ({ id: `prop${i}`, dur: 110, overlays })),
};
