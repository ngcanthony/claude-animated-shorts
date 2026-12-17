import { M } from "./Theme";
import type { FigureSpec, Story } from "./types";
import { withPlates } from "./plates";
import art from "../public/meadow/art.json";

// Instagram cover for the "Bench press stuck? Check these 3 things" short (layout: references/explainer/COVERS.md).
// The strained bottom-of-rep still from the reel (foot-end view, rack behind him) on its camera-matched barn plate,
// head just under the headline, body running off the bottom; ember wash on the chest (the lift's muscle).
// Render: npx remotion still src/Root.tsx BenchCover cover.png --frame 30   (1080x1920)
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;

export const benchCoverStory: Story = {
  captions: [],
  shots: [withPlates({
    id: "cover", dur: 60, bg: "meadow/bg/barn.jpg",
    figures: [img("m_bench_p_stuck", { focus: [0.56, 0.3], focusAt: [0.53, 0.45], h: 1.4,
      highlights: [{ muscle: "chest", at: 0, color: M.ember }] })],
    overlays: [
      { type: "headline", at: 0, top: 0.14, scrim: 0.72, lines: [
        { text: "Bench press", size: 0.075 },
        { text: "stuck?", size: 0.11, color: M.sun, glow: true },
      ] },
    ],
    camera: { type: "static" }, autoSnap: false,
  } as never)],
};
