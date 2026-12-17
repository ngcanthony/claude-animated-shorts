import { M } from "./Theme";
import type { CaptionLine, FigureSpec, Story } from "./types";
import art from "../public/meadow/art.json";

// Silent portrait (1080x1920) layout demo: every portrait device from references/explainer/PORTRAIT.md on its band.
// Render a still per shot (frames 20, 80, 140, 200, 260) to check a layout change. Not a video to publish.
type Art = keyof typeof art;
const img = (k: Art, o: Record<string, unknown> = {}): FigureSpec =>
  ({ kind: "image", src: art[k].src, masks: art[k].masks, aspect: art[k].aspect, ...o }) as FigureSpec;
const line = (text: string, from: number, every: number, out: number, keys: Record<string, string> = {}, ghost = false): CaptionLine => ({
  words: text.split(" ").map((w, i) => [w, from + i * every, keys[w]] as [string, number, string?]), out, ...(ghost ? { ghost } : {}),
});

export const portraitDemoStory: Story = {
  chapters: [
    { label: "Chest", color: M.ember, from: 60 },
    { label: "Back", color: M.sky, from: 180 },
    { label: "Legs", color: M.green, from: 999 },
  ],
  hudFrom: 50, hudUntil: 240, openLoop: "all",
  captions: [
    // hook: the whole promise ghosted at frame 0, lights word by word (6 f apart)
    line("THREE MUSCLES MAKE YOU LOOK BIGGER IN A SHIRT", 0, 6, 58, { BIGGER: M.sun }, true),
    line("NUMBER ONE IS YOUR CHEST", 62, 6, 100, { CHEST: M.ember }),
    line("KEEP YOUR BODY IN ONE STRAIGHT LINE", 122, 6, 178, { STRAIGHT: M.green }),
    line("NUMBER TWO IS YOUR BACK", 182, 6, 238, { BACK: M.sky }),
    line("LOG EVERY SET IN THE FREE APP I BUILT", 242, 5, 300, { FREE: M.green }),
  ],
  shots: [
    { id: "hook", dur: 60, bg: "meadow/bg/meadow.jpg",
      figures: [img("m_waist", { frame: "waist", highlights: [{ muscle: "chest", at: 20, color: M.ember }] })],
      camera: { type: "push", from: 1.25, to: 1, frames: 30, ease: "outQuad" } },
    { id: "title", dur: 60, in: "whip", bg: "meadow/bg/barn.jpg",
      // title shot: full body in the lower half (head ~40 % H), the title in the headline band above it
      figures: [img("m_front", { h: 0.95, x: 0.5, y: 0.71, highlights: [{ muscle: "chest", at: 4, color: M.ember }] })],
      overlays: [{ type: "title", at: 6, out: 40, text: "Chest", color: M.ember, y: 0.28 }] },
    { id: "guides", dur: 60, in: "whip", bg: "meadow/bg/barn.jpg",
      // a horizontal body in a tall frame: crop it (legs off the edge), never shrink it
      figures: [img("m_pushup", { h: 0.62, x: 0.62, y: 0.47, guides: [
        { type: "line", at: 4, pts: [[0.1, 0.016], [0.97, 0.665]], draw: 10 },
        { type: "line", at: 26, pts: [[0.1, 0.016], [0.97, 0.665]], tone: "good", draw: 10, mark: "check", markAt: [0.42, 0.0] },
      ] })], autoSnap: false },
    { id: "back", dur: 60, in: "whip", bg: "meadow/bg/meadow.jpg",
      // no luggage tag here: in portrait the coloured caption word is the label (a tag would sit under the caption)
      figures: [img("m_back", { frame: "waist", highlights: [{ muscle: "lats", at: 14, color: M.sky }] })] },
    { id: "app", dur: 60, in: "zoom", bg: "meadow/bg/meadow.jpg",
      overlays: [
        { type: "phone", at: 0, src: "gymday/screens/03_log_set_weight_reps.png", x: 0.5, y: 0.37, h: 0.38, rot: -2, from: [0.5, 0.7] },
        { type: "pill", at: 14, text: "FREE", tone: "good", x: 0.74, y: 0.18, rot: -6 },
      ] },
  ],
};
