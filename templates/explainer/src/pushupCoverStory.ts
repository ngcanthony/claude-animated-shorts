import { M } from "./Theme";
import type { FigureSpec, Story } from "./types";
import art from "../public/meadow/art.json";

// Instagram cover for "The Dark Horse of Chest Exercises" (layout: references/explainer/COVERS.md).
// Render: npx remotion still src/Root.tsx PushupCover cover.png --frame 30   (1080x1920)
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;

export const pushupCoverStory: Story = {
  captions: [],
  shots: [{
    id: "cover", dur: 60, bg: "meadow/bg/barn.jpg",
    figures: [img("m_pushup", { h: 0.44, x: 0.6, y: 0.6, highlights: [{ muscle: "chest", at: 0, color: M.ember }],
      callouts: [{ mask: "chest", at: 0, text: "Chest", color: M.ember }] })],
    overlays: [
      { type: "headline", at: 0, top: 0.14, scrim: 0.72, lines: [
        { text: "Chest day's", size: 0.067 },
        { text: "Dark horse", size: 0.1, color: M.sun, glow: true },
      ] },
      { type: "headline", at: 0, top: 0.8, lines: [{ text: "No bench needed", size: 0.048, color: M.green }] },
    ],
    camera: { type: "static" }, autoSnap: false,
  }],
};
