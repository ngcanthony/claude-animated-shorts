// Measured look + timing constants for the dark anatomy-explainer style (see references/explainer/STYLE_BIBLE.md).
// Pixel values were measured at 1276x718; everything here is either a fraction of the frame or scaled by `u` (Look.tsx).

export const FPS = 30;

export const C = {
  bg: "#000001", // corners/edges of every reference frame
  glow: ["#18223a", "#0a1326", "#03060e"], // navy radial glow behind the subject, inner -> outer; black by r = 0.33 W
  ink: "#0a0a10",
  skin: "#e6e4e8",
  skinShade: "#c9c7ca",
  hatch: "#a6a5a9",
  white: "#fcfbfd",
  grey: "#c4c5c8",
  // semantic: the same meaning everywhere (fills, pills, labels, arrows, HUD)
  good: "#2fd07e",
  bad: "#f23a52",
  time: "#94dcf4",
  info: "#49a6fb",
  mystery: "#9b70ed",
  // chapter accents: chapter 1 is blue in all 6 multi-part references, then gold, then purple
  blue: "#4ca5f6",
  gold: "#f5c23f",
  purple: "#a47bf5",
  teal: "#54d2c6",
  orange: "#f08a3c",
  pink: "#df7fa6",
  cyan: "#56b1ca",
  indigo: "#8b8ad6",
  red: "#f94942",
  subscribe: "#e91a1c",
  // OUR character's identity colours (never copy the reference character's look)
  shorts: "#23262e",
  shortsBand: "#e2573b",
  hair: "#16161c",
};

// One colour per muscle for the whole video (reference consensus: delts front gold / side blue / rear purple,
// lats blue, forearms teal, abs pink). Fill colours are blended over the drawing with multiply so hatching shows.
export const MUSCLE: Record<string, string> = {
  frontDelt: C.gold,
  sideDelt: C.blue,
  rearDelt: C.purple,
  traps: C.teal,
  chest: "#f5534b",
  biceps: C.red, // alt gold #e4bb4a in some references
  triceps: C.gold,
  forearms: C.pink, // no consensus (teal in one reference)
  lats: "#4ba6f8",
  abs: C.cyan, // no consensus (pink in one reference)
  obliques: C.indigo,
  quads: C.indigo,
  calves: "#db5d75",
};

// ---- timing (frames @30 fps), consensus of the 10 breakdowns (references/explainer/spec.json) ----
export const T = {
  // caption word: frame 0 = 112 % / 50 % opacity / 2 px blur, frame 1 = final, on the syllable (0-frame lag).
  // The chunk exits in 2 frames (opacity 1 -> 0.4 -> 0).
  wordPop: [{ sx: 1.12, o: 0.5, blur: 2 }, { sx: 1, o: 1, blur: 0 }],
  lineOut: 2,
  // status pill (MISTAKE / CORRECT): pure scale-down, no bounce
  pillIn: [1.22, 1.02, 1.0],
  pillOut: 3,
  // label: leader line draws in 3 f, then the text grows scaleX 0.6 -> 1 in 4 f
  labelLeader: 3,
  labelGrow: [0.6, 0.88, 0.97, 1.0],
  // stamps
  xIn: [1.9, 1.45, 1.1, 1.0],
  xRot: [20, 8, 2, 0],
  checkIn: [0.5, 1.2, 1.0],
  stampIn: [1.8, 1.55, 1.12, 1.0],
  // title slam: standard 1.35 -> 1 in 5 f; "big" chapter slam 2.3 -> 1 with a horizontal smear
  titleIn: [1.35, 1.2, 1.08, 1.02, 1.0],
  titleInBig: [2.3, 1.6, 1.25, 1.05, 1.0],
  titleInBlur: [40, 30, 18, 6, 0], // px @1276w
  titleOutDx: [-5, -45, -219, -695], // px/frame @1276w
  titleDim: 0.5, // plate brightness (saturation 0.2) while a title is up
  // whip, 10 f: shot offset as a fraction of W per frame; 4 exit frames, hard cut, 6 entry frames
  whipExit: [-0.01, -0.04, -0.12, -0.28],
  whipEnter: [0.38, 0.23, 0.13, 0.06, 0.02, 0.0],
  whipBlurExit: [0.01, 0.03, 0.06, 0.09],
  whipBlurEnter: [0.09, 0.06, 0.035, 0.015, 0.005, 0.0],
  whipFlash: 1.15,
  // highlight fill: 0 -> 70 % opacity in 1 frame (fast bottom-up wipe), creeps to 85 % by frame 15, multiply blend
  fillWipe: [0, 0.75, 0.95, 1],
  fillOpacity: [0.7, 0.85, 15],
  fillFlash: 3,
  // light bar: head sweeps left -> right over 14 f (ease-out), then holds ~60 f
  lightBarHead: [0.29, 0.35, 0.44, 0.51, 0.57, 0.62, 0.68, 0.72, 0.76, 0.79, 0.81, 0.86, 0.9, 0.94],
  lightBarStart: 0.21,
  // HUD pill wipes open over 3 frames, 2 frames before the title slam
  hudWipe: [0.32, 0.63, 1],
  // pacing: a visual event every ~12 frames (never > 45 without one); median shot 97 f
  eventEvery: 12,
  eventMax: 45,
};

export const REF_W = 1276; // reference width the px/frame tables were measured at

export const ease = {
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
  outExpo: (t: number) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  linear: (t: number) => t,
};
export type EaseName = keyof typeof ease;

export const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
export const at = <X,>(arr: X[], i: number): X => arr[Math.max(0, Math.min(arr.length - 1, i))];
