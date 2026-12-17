import { M } from "./Theme";
import type { FigureSpec, Story } from "./types";
import art from "../public/meadow/art.json";

// Instagram cover for "4 muscle groups explained" (layout: references/explainer/COVERS.md).
// Pattern "[N] THINGS / 1 RULE": the script's four groups and its one rule ("beat last week").
// Front and back stills side by side so all four groups show, washed in the video's chapter colours
// (chest ember, back sky, shoulders sun, legs wisteria). No tags: two figures leave no room for them.
// Render: npx remotion still src/Root.tsx MuscleGroupsCover cover.png --frame 30   (1080x1920)
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;
const COL = { chest: M.ember, back: M.sky, shoulders: M.sun, legs: M.wisteria };

export const muscleGroupsCoverStory: Story = {
  captions: [],
  motes: false,
  shots: [{
    id: "cover", dur: 60, bg: "meadow/bg/barn.jpg",
    figures: [
      img("m_front", { h: 1.06, x: 0.27, y: 0.655,
        highlights: [
          { muscle: "chest", at: 0, color: COL.chest },
          { muscle: "sideDelt", at: 0, color: COL.shoulders },
          { muscle: "quads", at: 0, color: COL.legs },
        ], }),
      img("m_back_full", { h: 1.06, x: 0.73, y: 0.655,
        highlights: [
          { muscle: "lats", at: 0, color: COL.back },
          { muscle: "glutes", at: 0, color: COL.legs },
          { muscle: "hamstrings", at: 0, color: COL.legs },
        ], }),
    ],
    overlays: [
      { type: "headline", at: 0, top: 0.14, scrim: 0.72, lines: [
        { text: "4 muscle groups", size: 0.067 },
        { text: "1 rule", size: 0.11, color: M.sun, glow: true },
      ] },
    ],
    camera: { type: "static" }, autoSnap: false,
  }],
};
