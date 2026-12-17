// The painted look: cream parchment, brown linework, wooden planks / frames with vines, parchment ribbons, acorns,
// sprouting leaves, watercolour muscle washes, carved-wood serif titles.
// Stories name colours with the semantic constants in spec.ts (C.good, C.bad, C.blue, MUSCLE.sideDelt ...) or with M
// directly; theme.c() maps every colour onto the palette below, so nothing off-palette reaches the screen.
import { loadFont as loadSerif } from "@remotion/google-fonts/Fraunces";
import { loadFont as loadSans } from "@remotion/google-fonts/BarlowCondensed";
import { C, MUSCLE } from "./spec";

// ---- meadow palette (references/ghibli/ui_system.jpg) ----
export const M = {
  moss: "#4A7C59", // Sunlit Moss
  acorn: "#A0522D", // Acorn Wood
  green: "#88B04B", // Meadow Green
  sun: "#F6D55C", // Sunshine
  hearth: "#E26D5C", // Warm Hearth
  sky: "#85C1E9", // Sky Breeze
  // extensions (the 6-colour palette has no violet / orange): kept soft and warm to sit with the rest
  wisteria: "#A88BD0", // rear delt + the open loop / mystery
  ember: "#EE9A4D", // "burn" / effort
  // paper + ink + wood
  paper: "#F4ECD8",
  parchment: "#FBF4E2",
  parchShade: "#E6D3AA",
  ink: "#4A3423", // dark brown linework / text outline
  inkSoft: "#7A5A3C",
  cream: "#FFF8E8",
  woodHi: "#E2AE70",
  wood: "#B8773F",
  woodDark: "#7B4824",
  stem: "#5F7F35",
};

// Muscle -> watercolour wash. Front / side / rear delts are three clearly different hues (sun / sky / wisteria).
export const MEADOW_MUSCLE: Record<string, string> = {
  frontDelt: M.sun,
  sideDelt: M.sky,
  rearDelt: M.wisteria,
  traps: M.moss,
  chest: M.hearth,
  biceps: M.ember,
  triceps: M.sun,
  forearms: "#E79A8A",
  lats: M.sky,
  abs: "#9FD0C8",
  obliques: "#9AA6D8",
  quads: "#9AA6D8",
  calves: M.hearth,
};

// exact semantic colour (spec.ts) -> palette colour (semantic: good / bad / time / info / mystery + chapter accents + muscles)
const MAP: Record<string, string> = {};
const put = (from: string, to: string) => { MAP[from.toLowerCase()] = to; };
for (const [k, v] of Object.entries(MUSCLE)) put(v, MEADOW_MUSCLE[k] ?? v);
put(C.good, M.green); put(C.bad, M.hearth); put(C.time, M.sky); put(C.info, M.sky); put(C.mystery, M.wisteria);
put(C.blue, M.sky); put(C.gold, M.sun); put(C.purple, M.wisteria); put(C.teal, M.moss); put(C.orange, M.ember);
put(C.pink, "#E79A8A"); put(C.cyan, "#9FD0C8"); put(C.indigo, "#9AA6D8"); put(C.red, M.hearth); put(C.subscribe, M.hearth);
put("#f5c23f", M.sun); put("#9cc8ff", M.sun);
put(C.white, M.cream); put("#ffffff", M.cream); put("#fff", M.cream); put(C.grey, M.parchShade);

const rgb = (h: string) => {
  const s = h.replace("#", "");
  const n = parseInt(s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hsl = (h: string) => {
  const [r, g, b] = rgb(h).map((v) => v / 255);
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = d / (1 - Math.abs(2 * l - 1));
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(hh * 60 + 360) % 360, s, l];
};
const HUES = [M.sun, M.sky, M.wisteria, M.green, M.hearth, M.ember, M.moss].map((c) => ({ c, h: hsl(c)[0] }));
// any other colour: nearest meadow hue (greys -> parchment / ink)
export const meadowColor = (col?: string, fallback: string = M.sky): string => {
  if (!col) return fallback;
  if (!col.startsWith("#")) return col;
  const hit = MAP[col.toLowerCase()];
  if (hit) return hit;
  if (Object.values(M).some((v) => v.toLowerCase() === col.toLowerCase())) return col;
  const [h, s, l] = hsl(col);
  if (s < 0.18) return l > 0.6 ? M.cream : l > 0.3 ? M.parchShade : M.ink;
  let best = HUES[0], bd = 999;
  for (const x of HUES) { const d = Math.min(Math.abs(x.h - h), 360 - Math.abs(x.h - h)); if (d < bd) { bd = d; best = x; } }
  return best.c;
};

// ---- fonts ----
// Titles / big numbers: Fraunces Black (soft, chunky old-style serif -> carved wood). Labels / pills / captions:
// Barlow Condensed (clean, very legible condensed sans).
export const { fontFamily: SERIF } = loadSerif("normal", { weights: ["700", "900"], subsets: ["latin"] });
export const { fontFamily: SANS } = loadSans("normal", { weights: ["600", "700", "800"], subsets: ["latin"] });
export const SERIF_CAP = 0.7; // Fraunces cap height / em
export const SANS_CAP = 0.7; // Barlow Condensed cap height / em

// canvas text measurement (fonts are loaded before any frame renders: loadFont holds the render)
let ctx2d: CanvasRenderingContext2D | null = null;
export const textWidth = (text: string, font: string, px: number, weight = 700, letterSpacing = 0) => {
  if (typeof document === "undefined") return text.length * px * 0.5;
  ctx2d = ctx2d ?? document.createElement("canvas").getContext("2d");
  if (!ctx2d) return text.length * px * 0.5;
  ctx2d.font = `${weight} ${px}px ${font}`;
  return ctx2d.measureText(text).width + letterSpacing * text.length;
};

// How far the centre of the capital letters sits below the centre of a lineHeight-1 text box, in px (negative =
// above). Icons next to uppercase text shift by this so they line up with the letters, not the line box.
export const capCenterOffset = (font: string, px: number, weight = 800) => {
  if (typeof document === "undefined") return 0;
  ctx2d = ctx2d ?? document.createElement("canvas").getContext("2d");
  if (!ctx2d) return 0;
  ctx2d.font = `${weight} ${px}px ${font}`;
  const m = ctx2d.measureText("HXE");
  const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
  if (!asc && !desc) return 0;
  const baseline = (px - (asc + desc)) / 2 + asc; // from the top of the line box
  return baseline - m.actualBoundingBoxAscent / 2 - px / 2;
};

// ---- theme ----
export type Theme = {
  c: (col?: string, fallback?: string) => string; // any colour -> its palette colour
  muscle: (m: string) => string | undefined;
};
const THEME: Theme = { c: (col, fb) => meadowColor(col, fb ?? M.sky), muscle: (m) => MEADOW_MUSCLE[m] };
export const useTheme = (): Theme => THEME;
