import type { FigureSpec, Story } from "./types";
import { benchStory } from "./benchStory";
import ink from "../public/ink/ink.json";

// The bench sample with illustrated ink stills (Nano Banana 3, keyed to transparent) in place of the rig.
// Same script, voice, timing, captions and overlays as benchStory; only the figures change.
type Ink = keyof typeof ink;
const img = (k: Ink, o: Partial<Extract<FigureSpec, { kind: "image" }>> = {}): FigureSpec =>
  ({ kind: "image", src: ink[k].src, masks: ink[k].masks, aspect: ink[k].aspect, ...o });
const benchRep = (o: Partial<Extract<FigureSpec, { kind: "image" }>> = {}) =>
  img("bench_top", { alt: { src: ink.bench_bottom.src, masks: ink.bench_bottom.masks }, swap: 33, ...o }); // 2-pose rep

const delts = benchStory.shots.find((s) => s.id === "delts")!;
const flaredAt = (delts.overlays ?? []).find((o) => o.type === "pill" && o.tone === "bad")!.at; // "Flared out wide"

const tri = benchStory.shots.find((s) => s.id === "triceps")!;
const lockoutAt = (tri.overlays ?? []).find((o) => o.type === "label")!.at; // "Lockout" on the word "top"

const FIG: Record<string, FigureSpec> = {
  hook: benchRep({ h: 0.78 }),
  team: benchRep({ h: 0.78 }),
  onlyone: img("front", { h: 0.94 }),
  title1: img("front", { h: 0.94 }),
  chest: benchRep({ x: 0.34, h: 0.62 }),
  title2: img("front", { h: 0.94 }),
  // tucked first, crossfades to flared on the word "flared"
  delts: img("elbows_tucked", { x: 0.32, h: 0.86, alt: { src: ink.elbows_flared.src, masks: ink.elbows_flared.masks }, swap: flaredAt, once: true }),
  title3: img("front", { h: 0.94 }),
  triceps: benchRep({ x: 0.34, h: 0.62, swapFrom: lockoutAt - 26 }), // bar at the top when "Lockout" lands
  end: img("double_biceps", { h: 0.92, y: 0.56 }),
};

export const inkBenchStory: Story = {
  ...benchStory,
  shots: benchStory.shots.map((s) => {
    const f = FIG[s.id];
    if (!f) return s;
    const f0 = s.figures?.[0];
    const hl = f0 && "highlights" in f0 ? f0.highlights : undefined;
    // the rig's leader-line targets don't match the stills: keep labels, drop their leaders
    const overlays = s.overlays?.map((o) => (o.type === "label" && o.leader ? { ...o, leader: undefined } : o));
    return { ...s, overlays, figures: [{ ...f, highlights: hl } as FigureSpec] };
  }),
};
