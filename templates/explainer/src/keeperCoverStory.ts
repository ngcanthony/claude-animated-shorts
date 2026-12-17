import { M } from "./Theme";
import type { FigureSpec, Story } from "./types";
import { withPlates } from "./plates";
import art from "../public/meadow/art.json";

// Instagram cover for the "Squat stuck? The old gym that fixed my squat" short (layout: references/explainer/COVERS.md).
// The strained squat from the reel's hook on its bathhouse plate, head just under the headline, feet on the floor;
// ember wash on the thighs (the lift's muscle, as in the reel's "it still burned" shot).
// Render: npx remotion still src/Root.tsx KeeperCover cover.png --frame 30   (1080x1920)
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;

export const keeperCoverStory: Story = {
  captions: [],
  shots: [withPlates({
    id: "cover", dur: 60, bg: "meadow/bg/bathhouse.jpg",
    figures: [img("m_sq_stuck", { focus: [0.5, 0.3], focusAt: [0.5, 0.5], h: 1.2,
      highlights: [{ muscle: "quads", at: 0, color: M.ember }] })],
    overlays: [
      { type: "headline", at: 0, top: 0.14, scrim: 0.72, lines: [
        { text: "Squat", size: 0.09 },
        { text: "stuck?", size: 0.11, color: M.sun, glow: true },
      ] },
    ],
    camera: { type: "static" }, autoSnap: false,
  } as never)],
};

// Alternative cover "Squat school": the arrival shot (him from behind, stepping into the lantern-lit bathhouse gym at
// dusk), like a first day of school. Render: npx remotion still src/Root.tsx KeeperCoverSchool cover.png --frame 30
export const keeperCoverSchoolStory: Story = {
  captions: [],
  motes: false,
  shots: [withPlates({
    id: "cover", dur: 60, bg: "meadow/bg/bathhouse.jpg",
    figures: [img("m_k_enter", { focus: [0.5, 0.45], focusAt: [0.49, 0.6], h: 1.08 })],
    overlays: [
      { type: "headline", at: 0, top: 0.12, scrim: 0.72, lines: [
        { text: "Squat", size: 0.11 },
        { text: "school", size: 0.11, color: M.sun, glow: true },
      ] },
    ],
    camera: { type: "static" }, autoSnap: false,
  } as never)],
};
