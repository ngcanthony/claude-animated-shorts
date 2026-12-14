// Character art for the side-view rig (the user's own character: short black hair with a side part swept up/forward
// and a faded undercut, lean muscular "aesthetic" build, black gym shorts, short white socks, white trainers). Units: cm.
//
// LOCAL COORDINATES of each part (the renderer places it with translate(joint) rotate(boneAngle - 90)):
// - Limb bones (upperArm, forearm, hand, thigh, shin): origin = proximal joint, the bone runs along +y to its length.
//   +x = ANTERIOR when the limb hangs in the anatomical pose (biceps / quads side), -x = posterior (triceps, hamstrings).
// - foot: origin = ankle, +y toward the toes, +x = up (top of the foot); the sole is at x = -DIM.ankleH (-8).
// - torso: origin = hip joint, +y toward the shoulder joint (0..50). -x = FRONT (chest, abs), +x = back.
// - neck / head: origin = base, +y toward the crown. -x = face side, +x = back of the head.
// Each part is a list of layers drawn in order, plus named muscle regions (for colour highlights, multiplied over).
//
// JOINTS: every limb ends in a circular cap centred on its distal joint, and the child limb starts with the SAME circle
// (elbow r 3.8, wrist r 2.45, knee r 5.2, ankle r 3.1). The child's fill covers the joint and its outline is an open
// path that skips the proximal cap, so the parent's cap outline is the only line there: the joint reads as one
// continuous shape at any bend. The deltoid cap covers the shoulder ball; the shorts' leg + glute contour cover the hip.

import { DIM } from "./skeleton";

export type PaletteKey =
  | "skin" | "skinShade" | "skinLight" | "hair" | "hairLight" | "shorts" | "shortsLight" | "sock" | "shoe" | "shoeShade"
  | "sole" | "eye" | "eyeWhite" | "lip";
export type Layer = { d: string; fill?: PaletteKey | "ink"; stroke?: boolean; line?: boolean; opacity?: number; width?: number };
export type Part = { layers: Layer[]; regions?: Record<string, string> };

// Colours sampled from the character sheet. `mono` matches the reference style (greyscale figure, colour only in overlays).
export const PALETTES: Record<"color" | "mono", Record<PaletteKey | "ink", string>> = {
  color: {
    ink: "#512919", skin: "#f1be99", skinShade: "#dda07e", skinLight: "#f8d3b6", hair: "#1c1c21", hairLight: "#3c3f4c",
    shorts: "#262628", shortsLight: "#3b3b3e", sock: "#efeeea", shoe: "#f6f6f4", shoeShade: "#cfd0d0", sole: "#e4e4e1",
    eye: "#3a2416", eyeWhite: "#fcf8f3", lip: "#d28f73",
  },
  mono: {
    ink: "#0a0a10", skin: "#e6e4e8", skinShade: "#bebcc2", skinLight: "#f6f5f8", hair: "#141418", hairLight: "#34343c",
    shorts: "#232328", shortsLight: "#38383f", sock: "#f0f0f2", shoe: "#f4f4f6", shoeShade: "#c6c6cb", sole: "#dcdce0",
    eye: "#141418", eyeWhite: "#fafafc", lip: "#b3b0b6",
  },
};

// ---- path helpers ----
type P = [number, number];
const f = (n: number) => +n.toFixed(2);
type Seg = [P, P, P, P]; // cubic Bézier p0 c1 c2 p3
// Catmull-Rom -> cubic segments through points (closed loop or clamped open curve).
const crSegs = (pts: P[], closed: boolean, tension = 0.5): Seg[] => {
  const n = pts.length;
  const get = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const k = tension / 3;
  const segs: Seg[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p0 = get(i - 1), p1 = get(i), p2 = get(i + 1), p3 = get(i + 2);
    segs.push([p1, [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k], [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k], p2]);
  }
  return segs;
};
const segStr = (s: Seg) => ` C${f(s[1][0])},${f(s[1][1])} ${f(s[2][0])},${f(s[2][1])} ${f(s[3][0])},${f(s[3][1])}`;
// Closed smooth path through points (Catmull-Rom -> cubic Bézier).
export const smooth = (pts: P[], closed = true, tension = 0.5): string => {
  const segs = crSegs(pts, closed, tension);
  return `M${f(pts[0][0])},${f(pts[0][1])}` + segs.map(segStr).join("") + (closed ? " Z" : "");
};
// Outline from samples [y, anteriorX, posteriorX] (anterior is +x for limbs).
export const outline = (s: [number, number, number][]): string =>
  smooth([...s.map(([y, a]) => [a, y] as P), ...[...s].reverse().map(([y, , p]) => [p, y] as P)]);
export const blob = (cx: number, cy: number, rx: number, ry: number, rot = 0): string => {
  const pts: P[] = [];
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * Math.PI * 2, c = Math.cos((rot * Math.PI) / 180), s = Math.sin((rot * Math.PI) / 180);
    const x = Math.cos(t) * rx, y = Math.sin(t) * ry;
    pts.push([cx + x * c - y * s, cy + x * s + y * c]);
  }
  return smooth(pts);
};
// A closed silhouette whose fill and outline are separate: `edge(i, j)` is the outline from point i to point j
// (walking forward, wrapping), sharing the exact curve of the fill. Unstroked spans hide joint seams.
export const shape = (pts: P[], tension = 0.5) => {
  const segs = crSegs(pts, true, tension);
  const n = pts.length;
  const fill = `M${f(pts[0][0])},${f(pts[0][1])}` + segs.map(segStr).join("") + " Z";
  const edge = (i: number, j: number) => {
    let d = `M${f(pts[i][0])},${f(pts[i][1])}`;
    for (let k = i; k !== j; k = (k + 1) % n) d += segStr(segs[k]);
    return d;
  };
  return { fill, edge, pts };
};
const bez = (s: Seg, t: number): P => {
  const u = 1 - t;
  const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
  return [a * s[0][0] + b * s[1][0] + c * s[2][0] + d * s[3][0], a * s[0][1] + b * s[1][1] + c * s[2][1] + d * s[3][1]];
};
// Tapered brush stroke (variable-width ink line) along a smooth open curve: thin at both ends, `w` at the belly.
export const brush = (pts: P[], w = 0.35, taper = 0.25): string => {
  const segs = crSegs(pts, false);
  const sm: P[] = [];
  segs.forEach((s, i) => { for (let j = i === 0 ? 0 : 1; j <= 8; j++) sm.push(bez(s, j / 8)); });
  const n = sm.length;
  const L: P[] = [], R: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = sm[Math.max(0, i - 1)], b = sm[Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy) || 1;
    const t = i / (n - 1);
    const hw = (w / 2) * (taper + (1 - taper) * Math.sin(Math.PI * t));
    L.push([sm[i][0] - (dy / len) * hw, sm[i][1] + (dx / len) * hw]);
    R.push([sm[i][0] + (dy / len) * hw, sm[i][1] - (dx / len) * hw]);
  }
  const all = [...L, ...R.reverse()];
  return "M" + all.map((p) => `${f(p[0])},${f(p[1])}`).join(" L") + " Z";
};
const line = (pts: P[]) => smooth(pts, false);
const arc = (cx: number, cy: number, r: number, a0: number, a1: number, steps: number): P[] => {
  const out: P[] = [];
  for (let i = 1; i < steps; i++) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return out;
};
// layer shorthands
const OUT = 0.5; // silhouette line width
const fillL = (d: string, fill: PaletteKey = "skin", opacity?: number): Layer => ({ d, fill, opacity });
const edgeL = (d: string, width = OUT): Layer => ({ d, line: true, width, opacity: 1 });
const ink = (pts: P[], w = 0.35, opacity = 0.85): Layer => ({ d: brush(pts, w), fill: "ink", opacity });
const shade = (pts: P[], opacity = 0.75): Layer => ({ d: smooth(pts), fill: "skinShade", opacity });
const light = (pts: P[], opacity = 0.85): Layer => ({ d: smooth(pts), fill: "skinLight", opacity });
const idx = (pts: P[], p: P) => pts.findIndex((q) => q[0] === p[0] && q[1] === p[1]);

// ---- upper arm (shoulder -> elbow, 30) : deltoid cap over the shoulder ball, biceps / triceps split ----
const UA_E = 3.8; // elbow radius
const uaPts: P[] = [
  // deltoid cap (rounded, overlaps the shoulder joint by ~6)
  [-4.8, -4.0], [-1.4, -6.3], [2.2, -6.0], [5.1, -3.7],
  // anterior: front delt -> insertion dip -> biceps peak -> elbow
  [6.5, 0.2], [6.8, 4.6], [5.8, 9.4], [5.0, 12.0], [5.6, 15.0], [5.9, 18.4], [5.3, 22.4], [4.4, 26.0], [UA_E, 29.2],
  ...arc(0, 30, UA_E, 0, 180, 4),
  // posterior: elbow -> triceps (lateral + long head) -> rear delt
  [-UA_E - 0.1, 29.2], [-4.4, 25.6], [-5.4, 21.4], [-6.1, 16.8], [-6.2, 12.6], [-6.0, 9.0], [-6.7, 4.6], [-6.5, 0.2],
];
const ua = shape(uaPts);
const upperArm: Part = {
  layers: [
    fillL(ua.fill),
    shade([[-6.1, 1], [-6.4, 5], [-5.8, 9.4], [-5.9, 13], [-5.8, 17], [-5.1, 21.6], [-4.1, 25.6], [-3.4, 28.6], [-2.6, 24], [-3.2, 17.4], [-2.4, 12.6], [-3.6, 7.6], [-3.2, 2.6]]), // triceps / rear shade
    shade([[5.0, 12.4], [5.5, 15], [3.6, 13.6], [1.4, 12.2], [2.6, 11.2]], 0.7), // under-delt shadow
    light([[1.4, -5.4], [4.4, -3.6], [5.6, 0.6], [4.2, 1.6], [2.6, -1.2]]), // delt cap sheen
    light([[4.6, 15.6], [5.0, 18.6], [4.4, 22], [3.6, 19.4]], 0.8), // biceps sheen
    ink([[6.2, 6.8], [4.2, 9.6], [2.4, 11.2], [0.2, 10.6], [-2.6, 9.6], [-5.8, 7.4]], 0.42), // deltoid insertion
    ink([[2.8, -4.6], [3.4, 0.6], [3.8, 5.6]], 0.22, 0.6), // front / side delt split
    ink([[-2.6, -5.0], [-3.0, 0.4], [-3.6, 5.6]], 0.22, 0.6), // side / rear delt split
    ink([[1.2, 13.2], [0.2, 18.6], [0.6, 24.6], [2.2, 28.2]], 0.32), // biceps / triceps split (brachialis edge)
    ink([[4.4, 22.6], [3.2, 25.8], [2.6, 28.6]], 0.3, 0.75), // biceps lower edge
    ink([[-2.2, 13.2], [-3.6, 17.4], [-2.6, 22.4]], 0.3, 0.75), // triceps horseshoe
    edgeL(ua.fill),
  ],
  regions: {
    frontDelt: smooth([[1.6, -5.8], [4.6, -4.0], [6.2, -0.1], [6.5, 4.6], [5.5, 9.2], [3.6, 7.4], [2.8, 2.0], [2.0, -2.6]]),
    sideDelt: smooth([[1.6, -5.8], [2.0, -2.6], [2.8, 2.0], [3.6, 7.4], [2.4, 10.6], [-0.6, 9.6], [-2.6, 5.0], [-2.4, -1.8], [-1.2, -6.0]]),
    rearDelt: smooth([[-1.2, -6.0], [-2.4, -1.8], [-2.6, 5.0], [-0.6, 9.6], [-5.6, 8.0], [-6.4, 4.4], [-6.2, 0.2], [-4.4, -3.8]]),
    biceps: smooth([[5.0, 12.4], [5.5, 15.2], [5.6, 18.4], [5.0, 22.4], [4.1, 26.0], [3.0, 28.4], [1.4, 24.0], [1.2, 18.0], [2.4, 12.6]]),
    brachialis: smooth([[2.2, 12.4], [1.0, 18.0], [1.2, 24.0], [2.8, 28.6], [0.4, 28.6], [-0.4, 22.0], [-0.2, 15.0], [0.8, 11.6]]),
    triceps: smooth([[-0.6, 11.2], [-0.4, 15.0], [-0.6, 22.0], [0.0, 28.6], [-3.6, 29.2], [-4.2, 25.6], [-5.2, 21.4], [-5.8, 16.8], [-5.9, 12.6], [-5.7, 9.2]]),
  },
};

// ---- forearm (elbow -> wrist, 27): brachioradialis bulge, olecranon point, taper to the wrist ----
const FA_W = 2.45;
const faPts: P[] = [
  [3.6, -1.3], [4.7, 2.6], [5.0, 6.4], [4.5, 10.6], [3.6, 15.4], [2.95, 20.0], [2.6, 24.0], [FA_W, 27],
  ...arc(0, 27, FA_W, 0, 180, 4),
  [-FA_W, 27], [-2.5, 23.4], [-2.9, 18.4], [-3.5, 12.6], [-3.95, 7.4], [-4.15, 3.0], [-4.2, -0.4], [-3.4, -2.6],
  [-1.6, -3.5], [1.4, -3.55],
];
const fa = shape(faPts);
const forearm: Part = {
  layers: [
    fillL(fa.fill),
    shade([[-3.9, 2.0], [-3.9, 7.4], [-3.4, 12.6], [-2.8, 18.4], [-2.3, 23.0], [-1.4, 20], [-1.6, 12.6], [-2.0, 6.4], [-2.6, 2.4]]),
    light([[4.2, 3.0], [4.5, 6.4], [3.9, 10.4], [3.2, 7.0]], 0.8),
    ink([[2.6, 1.4], [1.0, 6.6], [0.4, 12.4], [0.8, 18.0]], 0.3), // brachioradialis / flexor split
    ink([[-1.8, 3.4], [-1.2, 9.6], [-1.0, 14.6]], 0.24, 0.7), // extensor line
    ink([[1.2, 19.6], [1.0, 23.4], [1.2, 26.0]], 0.2, 0.55), // wrist tendon
    edgeL(fa.edge(0, idx(faPts, [-3.4, -2.6]))),
  ],
  regions: { forearms: smooth([[3.4, -1.0], [4.5, 2.6], [4.8, 6.4], [4.3, 10.6], [3.4, 15.4], [2.7, 20.0], [-2.7, 20.0], [-3.3, 12.6], [-3.8, 7.4], [-4.0, 3.0], [-3.6, -0.8]]) },
};

// ---- hand (wrist -> grip centre, 9): a gripping fist seen from the back of the hand, thumb wrapped in front ----
const hdPts: P[] = [
  [2.5, 0.3], [3.2, 2.4], [3.9, 4.6], [4.15, 7.0], [3.8, 9.6], [2.7, 11.4], [0.6, 12.1],
  [-1.6, 11.9], [-3.2, 10.7], [-3.95, 8.6], [-4.0, 6.4], [-3.6, 3.6], [-2.9, 1.4], [-FA_W, 0],
  [-1.73, -1.73], [0, -FA_W], [1.73, -1.73],
];
const hd = shape(hdPts);
const hand: Part = {
  layers: [
    fillL(hd.fill),
    shade([[-3.7, 3.6], [-3.9, 6.6], [-3.6, 9.6], [-2.4, 11.2], [-2.4, 8.6], [-2.6, 5.4]], 0.7),
    shade([[3.6, 9.6], [2.6, 11.2], [0.6, 11.8], [-1.4, 11.6], [-0.6, 10.6], [1.6, 10.4]], 0.6),
    ink([[2.9, 1.8], [1.4, 4.2], [1.4, 6.6], [3.8, 8.0]], 0.3), // thumb
    ink([[3.4, 8.4], [1.0, 8.4], [-1.6, 8.6], [-3.6, 8.0]], 0.3), // knuckle line
    ink([[1.2, 8.8], [1.0, 11.4]], 0.22, 0.7),
    ink([[-0.8, 9.0], [-1.0, 11.6]], 0.22, 0.7),
    ink([[-2.6, 8.8], [-2.8, 10.8]], 0.22, 0.7),
    edgeL(hd.edge(0, idx(hdPts, [-FA_W, 0]))),
  ],
};

// ---- thigh (hip -> knee, 44): quad sweep + teardrop, hamstring; shorts leg covers the hip + top ~45 % ----
const KN = 5.2;
const thPts: P[] = [
  [10.0, 0], [9.9, 8], [9.45, 15], [8.95, 21], [8.35, 27], [7.5, 33], [6.6, 37.0], [6.5, 39.6], [5.8, 42.0], [KN, 44],
  ...arc(0, 44, KN, 0, 180, 4),
  [-KN, 44], [-5.4, 41], [-5.9, 37], [-6.6, 32], [-7.4, 26], [-8.4, 19], [-9.3, 11], [-10, 4],
  [-9, -5], [-4.4, -9.6], [4.4, -9.6], [9, -5],
];
const th = shape(thPts);
const shPts: P[] = [
  [11.3, -1], [11.5, 4], [11.4, 11], [11.0, 17.4], [10.7, 20.2], [10.2, 20.7], [5.6, 21.1], [1.9, 21.3], [1.2, 19.4], [0.5, 21.4],
  [-4.8, 21.9], [-9.4, 22.5], [-9.9, 22.1], [-10.5, 16], [-11.0, 9], [-11.3, 3],
  [-11, -1], [-8.2, -8.2], [0, -11.6], [8.2, -8.2],
];
const sh = shape(shPts);
const thigh: Part = {
  layers: [
    fillL(th.fill),
    shade([[-8.6, 19], [-7.6, 26], [-6.8, 32], [-6.1, 37], [-5.4, 41.6], [-3.8, 41.0], [-3.2, 34.6], [-3.4, 27.4], [-4.6, 21]]), // hamstring shade
    shade([[6.0, 39.8], [5.4, 42.4], [3.4, 43.4], [2.6, 41.8], [4.4, 40.6]], 0.6), // teardrop underside
    light([[8.6, 22], [8.0, 28], [7.0, 33.6], [5.8, 30.4], [6.6, 25]], 0.8), // quad sweep sheen
    ink([[3.8, 22.4], [2.6, 29.6], [3.0, 35.6], [4.2, 39.2]], 0.32), // vastus lateralis / rectus femoris
    ink([[7.0, 33.6], [5.2, 37.4], [4.6, 40.6], [5.4, 43.0]], 0.36), // teardrop (VMO)
    ink([[-3.4, 23.0], [-2.4, 30.6], [-3.0, 37.8], [-3.6, 41.6]], 0.3), // biceps femoris edge
    ink([[-4.6, 39.4], [-4.9, 42.6]], 0.24, 0.7), // hamstring tendon
    edgeL(th.edge(idx(thPts, [9.45, 15]), idx(thPts, [-8.4, 19]))),
    // shorts leg (fabric over the hip; the cap is unstroked so it merges with the torso's shorts + glute)
    fillL(sh.fill, "shorts"),
    { d: smooth([[9.2, 0.6], [9.8, 6], [9.6, 12], [8.8, 17.6], [8.0, 15], [8.0, 8], [7.8, 3]]), fill: "shortsLight", opacity: 0.9 }, // fabric sheen
    { d: smooth([[-9.6, 13], [-9.0, 19.6], [-7.0, 21.2], [-7.6, 16]]), fill: "shortsLight", opacity: 0.6 },
    ink([[6.6, 4.0], [3.6, 10.0], [2.4, 16.6]], 0.26, 0.6), // fabric folds
    ink([[-2.6, 6.0], [-4.6, 12.6], [-4.0, 18.4]], 0.24, 0.55),
    ink([[1.2, 19.4], [1.0, 13.6]], 0.24, 0.8), // side slit
    ink([[10.4, 19.2], [5.0, 19.8], [-4.6, 20.6], [-9.6, 21.2]], 0.18, 0.45), // hem stitch
    edgeL(sh.edge(0, idx(shPts, [-11.0, 9]))),
  ],
  regions: {
    quads: smooth([[9.6, 8], [9.2, 15], [8.7, 21], [8.1, 27], [7.2, 33], [6.3, 37.2], [6.2, 39.6], [5.4, 42], [3.0, 42.4], [2.4, 36], [1.2, 28], [0.6, 18], [1.0, 8]]),
    hamstrings: smooth([[-9.0, 11], [-8.2, 19], [-7.2, 26], [-6.4, 32], [-5.7, 37], [-5.0, 41.4], [-3.6, 41.6], [-2.6, 34], [-2.2, 24], [-3.2, 14], [-5.0, 9.6]]),
    adductors: smooth([[1.0, 9], [0.6, 19], [1.4, 29], [0.2, 33], [-1.8, 26], [-2.4, 16], [-1.4, 8]]),
    glutes: smooth([[-10.4, -2], [-10.6, 6], [-9.4, 11], [-5.0, 9.6], [-4.0, 3], [-6.0, -4]]),
  },
};

// ---- shin (knee -> ankle, 44): patella + tibial line in front, calf diamond behind; short white sock ----
const AN = 3.1;
const snPts: P[] = [
  [4.4, -3.7], [5.5, -2.3], [5.75, -0.4], [5.35, 1.4], [5.1, 3.2], [5.0, 6], [4.75, 10], [4.35, 15], [3.9, 20], [3.5, 26], [3.2, 32], [3.0, 38], [3.0, 41.5], [AN, 44],
  ...arc(0, 44, AN, 0, 180, 4),
  [-AN, 44], [-3.3, 41], [-3.2, 37], [-3.5, 32], [-4.4, 27], [-5.9, 22], [-7.0, 17], [-7.45, 12.4], [-7.15, 8], [-6.3, 3.6], [-5.3, 0.2],
  [-3.68, -3.68], [0, -KN], [2.8, -4.4],
];
const sn = shape(snPts);
const sockPts: P[] = [[3.2, 37.2], [3.25, 42], [3.25, 45.4], [1.9, 47.3], [0, 47.7], [-2.0, 47.3], [-3.4, 45.4], [-3.45, 41], [-3.4, 37.2]];
const shin: Part = {
  layers: [
    fillL(sn.fill),
    shade([[-6.9, 6], [-7.25, 12.4], [-6.8, 17], [-5.6, 22], [-4.3, 27], [-3.4, 31.6], [-2.6, 27], [-3.4, 21.6], [-4.4, 15.4], [-4.8, 9.6]]), // calf shade
    shade([[5.2, 1.8], [4.9, 3.4], [3.4, 3.0], [3.6, 1.4]], 0.45), // under patella
    light([[4.9, -2.2], [5.3, -0.6], [4.6, 0.4], [4.2, -1.4]], 0.6), // patella sheen
    light([[4.5, 7], [4.2, 14], [3.4, 18], [3.6, 11]], 0.7), // tibialis sheen
    ink([[5.3, 1.6], [4.3, 1.0], [3.5, -0.4], [3.5, -2.0]], 0.24, 0.55), // patella edge
    ink([[2.6, 5.0], [2.2, 14], [2.0, 24], [2.0, 30]], 0.24, 0.55), // tibia / tibialis edge
    ink([[-6.6, 6.8], [-4.6, 13.0], [-3.4, 18.6], [-3.0, 22.4]], 0.32), // gastrocnemius head split
    ink([[-5.8, 21.4], [-4.0, 24.8], [-2.0, 27.6]], 0.3, 0.8), // calf diamond lower edge
    ink([[-2.2, 17.6], [-2.6, 26], [-2.2, 32]], 0.22, 0.55), // soleus
    edgeL(sn.edge(0, idx(snPts, [-5.3, 0.2]))),
    // sock
    fillL(smooth(sockPts), "sock"),
    { d: smooth([[-3.3, 38.4], [-3.35, 42], [-3.2, 45.4], [-2.0, 46.8], [-1.8, 43], [-2.2, 39]]), fill: "shoeShade", opacity: 0.55 },
    ink([[-3.3, 39.0], [0, 38.9], [3.15, 39.0]], 0.2, 0.6), // cuff rib
    edgeL(smooth(sockPts), 0.42),
  ],
  regions: {
    calves: smooth([[-5.2, 1.4], [-6.2, 3.8], [-7.0, 8], [-7.3, 12.4], [-6.9, 17], [-5.8, 22], [-4.3, 27], [-3.5, 32], [-2.4, 30], [-1.8, 20], [-2.0, 10], [-3.0, 3]]),
    tibialis: smooth([[4.9, 4], [4.6, 10], [4.2, 15], [3.8, 20], [3.3, 26], [2.0, 24], [1.6, 14], [2.4, 5]]),
  },
};

// ---- foot / trainer (origin ankle, +y toes, +x up, sole at x = -8) ----
const shoePts: P[] = [
  [3.7, -5.7], [3.5, -4.3], [1.9, -3.4], [0.6, -1.2], [1.6, 1.4], [3.6, 2.6], [4.25, 3.6], [3.5, 5.0], [2.1, 8.0], [0.3, 11.2],
  [-1.7, 14.4], [-3.5, 17.0], [-4.8, 18.9], [-5.8, 20.3], [-6.7, 20.6],
  [-7.6, 19.4], [-8.2, 15], [-8.3, 6], [-8.3, -3], [-8.1, -6.8], [-7.0, -7.8], [-4.4, -7.9], [-1.0, -7.4], [1.6, -6.6], [3.0, -6.3],
];
const solePts: P[] = [[-5.7, 20.4], [-6.2, 16], [-6.05, 8], [-6.05, 0], [-5.5, -5.4], [-4.6, -8.0], [-7.0, -7.95], [-8.15, -6.8], [-8.4, -3], [-8.4, 6], [-8.25, 15], [-7.6, 19.7], [-6.6, 20.8]];
const lace = (x: number, y: number): Layer => ink([[x - 1.5, y - 0.9], [x - 0.4, y - 0.1], [x + 0.6, y + 0.6]], 0.34, 0.85);
const foot: Part = {
  layers: [
    fillL(smooth(shoePts), "shoe"),
    { d: smooth([[-5.5, -6.6], [-5.4, 2], [-5.6, 12], [-5.2, 17.6], [-4.3, 16.2], [-4.4, 8], [-4.4, 0], [-3.5, -6.4]]), fill: "shoeShade", opacity: 0.55 }, // lower upper shade
    { d: smooth([[3.3, -4.4], [1.8, -3.6], [0.9, -1.3], [1.8, 0.6], [1.6, -1.6], [2.6, -3.4]]), fill: "shoeShade", opacity: 0.8 }, // collar padding
    ink([[0.9, 0.2], [-0.4, 4.6], [-2.2, 9.6], [-3.4, 14.0]], 0.28, 0.7), // eyestay edge
    ink([[-5.6, 13.6], [-3.8, 15.0], [-2.7, 16.6]], 0.28, 0.75), // toe cap
    ink([[-5.4, -4.4], [-2.4, -5.0], [0.6, -4.6], [2.0, -4.0]], 0.26, 0.65), // heel counter
    ink([[-5.0, 1.2], [-2.8, 4.0], [-1.6, 6.6]], 0.24, 0.55), // side panel
    ink([[3.5, -4.3], [2.9, -5.6]], 0.24, 0.7), // heel tab
    lace(2.6, 6.4), lace(1.1, 9.0), lace(-0.5, 11.6), lace(-2.0, 13.8),
    edgeL(smooth(shoePts), 0.46),
    fillL(smooth(solePts), "sole"),
    { d: smooth([[-7.4, -7.4], [-8.15, -6.6], [-8.4, -3], [-8.4, 6], [-8.25, 15], [-7.6, 19.4], [-7.45, 17.6], [-7.6, 10], [-7.6, 0], [-7.3, -6.2]]), fill: "shoeShade" }, // outsole
    ink([[-7.0, -6.0], [-7.05, 4], [-7.0, 16.6]], 0.16, 0.4), // midsole groove
    edgeL(smooth(solePts), 0.46),
  ],
};

// ---- torso (hip -> shoulder, 50; front = -x): pec shelf, six-pack, serratus, lat, scapula; shorts with glutes ----
const toPts: P[] = [
  [-10.6, 4], [-10.4, 11.5], [-10.75, 16.5], [-10.85, 19.0], [-11.05, 21.5], [-11.05, 24.0], [-11.25, 26.5], [-11.3, 29.0], [-11.55, 31],
  [-12.0, 33.6], [-13.7, 34.9], [-14.4, 37.6], [-14.1, 42.2], [-12.7, 46.2], [-10.1, 49.2], [-6.7, 51.4], [-4.6, 52.8],
  [0, 56.6], // across the neck base (unstroked)
  [4.8, 57.6], [7.4, 55.3], [9.8, 51.5], [11.1, 46.4], [11.3, 40.6], [10.5, 33.6], [9.1, 26.6], [8.1, 20.4], [8.6, 15.0], [10.2, 10.6],
  [12.4, 4], [12.4, -6], [6, -10], [-6, -10], [-10.4, -4],
];
const to = shape(toPts);
const shoPts: P[] = [
  [-10.9, 13.8], [-11.3, 9], [-11.65, 3], [-11.45, -2], [-10.7, -8], [-6.0, -12.6], [1.0, -13.7], [7.2, -13.3], [11.6, -10.3],
  [14.0, -5], [14.6, 0.5], [13.6, 6], [11.3, 10.6], [9.6, 13.8], [5, 14.0], [-5, 14.0],
];
const sho = shape(shoPts);
const torso: Part = {
  layers: [
    fillL(to.fill),
    // cel shade: back / lat side (light from the front), under the pec, obliques
    shade([[4.9, 57.0], [7.1, 55.0], [9.4, 51.4], [10.7, 46.4], [10.9, 40.6], [10.1, 33.6], [8.7, 26.6], [7.7, 20.4], [8.2, 15.0], [9.6, 11], [6.6, 11.4], [5.4, 16], [5.8, 22], [7.2, 28], [6.4, 33], [7.8, 38.6], [8.2, 44], [6.6, 50], [4.4, 54.6]]),
    shade([[-13.4, 34.9], [-11.0, 34.7], [-7.8, 36.2], [-5.8, 39.4], [-6.8, 35.4], [-9.4, 33.8], [-11.6, 33.6]], 0.8),
    shade([[-7.4, 32], [-6.6, 24], [-6.2, 16], [-3.4, 15.0], [-3.4, 22], [-4.4, 30]], 0.5),
    shade([[-3.0, 43.6], [-1.2, 38.0], [1.6, 31.0], [3.8, 25.0], [2.6, 31.6], [-0.4, 38.6]], 0.7),
    light([[-13.6, 40.0], [-13.4, 42.8], [-12.0, 45.2], [-10.4, 45.4], [-11.6, 42.6]], 0.85),
    light([[-10.6, 27.4], [-10.6, 29.6], [-9.6, 29.4], [-9.6, 27.6]], 0.8),
    light([[-10.4, 22.4], [-10.4, 24.8], [-9.4, 24.6], [-9.4, 22.6]], 0.8),
    light([[-10.1, 17.6], [-10.1, 19.9], [-9.2, 19.7], [-9.2, 17.8]], 0.7),
    ink([[-13.6, 35.0], [-11.0, 34.85], [-7.8, 36.4], [-5.4, 40.6]], 0.5), // pec shelf
    ink([[-10.4, 48.4], [-8.4, 47.0], [-6.8, 44.6]], 0.26, 0.6), // pec / delt groove
    ink([[-11.4, 30.4], [-9.8, 30.0], [-8.4, 30.5]], 0.36), // abs
    ink([[-11.1, 25.6], [-9.6, 25.3], [-8.2, 25.8]], 0.36),
    ink([[-10.9, 20.6], [-9.4, 20.4], [-8.1, 20.9]], 0.34),
    ink([[-10.6, 16.0], [-9.4, 15.9], [-8.4, 16.3]], 0.28, 0.65),
    ink([[-8.4, 33.0], [-7.5, 26], [-7.3, 19], [-8.3, 13.4]], 0.3), // linea semilunaris
    ink([[-5.4, 40.6], [-3.8, 39.0]], 0.3), // serratus fingers
    ink([[-5.9, 37.8], [-4.0, 36.0]], 0.3),
    ink([[-6.4, 35.0], [-4.4, 33.0]], 0.3),
    ink([[-6.8, 32.0], [-5.0, 30.2]], 0.26, 0.7),
    ink([[-3.2, 43.4], [-1.6, 37.2], [1.4, 30.2], [4.2, 23.4], [5.2, 18.6]], 0.34), // lat front edge
    ink([[6.2, 48.8], [8.4, 44.2], [7.9, 39.6], [6.2, 37.4]], 0.3, 0.75), // scapula
    ink([[8.0, 26.4], [6.7, 20.6], [6.9, 15.4]], 0.28, 0.7), // erector
    ink([[-3.4, 18.4], [-6.2, 15.8], [-8.8, 13.2]], 0.34, 0.8), // iliac "V" line
    edgeL(to.edge(1, idx(toPts, [-4.6, 52.8]))),
    edgeL(to.edge(idx(toPts, [4.8, 57.6]), idx(toPts, [10.2, 10.6]))),
    // shorts: elastic waistband at y 11..13.8, fabric over the hip and a rounded glute
    fillL(sho.fill, "shorts"),
    { d: smooth([[12.0, -6.4], [13.5, -1.4], [13.3, 4.0], [11.8, 7.8], [12.0, 2.4], [11.3, -2.6]]), fill: "shortsLight" }, // glute sheen
    { d: smooth([[-10.6, 8.0], [-10.9, 3.0], [-10.6, -2.0], [-9.6, 0], [-9.6, 5]]), fill: "shortsLight", opacity: 0.8 },
    ink([[0.6, 10.8], [0.9, 2.0], [1.4, -8.0], [1.2, -13.0]], 0.22, 0.6), // side seam
    ink([[-8.8, 9.6], [-7.0, 4.0]], 0.24, 0.55), // folds
    ink([[6.6, 9.8], [9.4, 5.2]], 0.24, 0.55),
    { d: smooth([[-10.9, 13.8], [-5, 14.0], [5, 14.0], [9.6, 13.8], [11.2, 10.9], [5, 11.0], [-5, 11.0], [-11.25, 10.9]]), fill: "shortsLight" }, // waistband
    ink([[-11.2, 10.95], [0, 10.85], [11.1, 10.95]], 0.3, 0.9),
    ...[-8.6, -5.6, -2.6, 0.4, 3.4, 6.4, 8.9].map((x) => ink([[x, 11.4], [x + 0.2, 13.4]], 0.18, 0.5)), // elastic ruching
    edgeL(sho.edge(idx(shoPts, [-6.0, -12.6]), idx(shoPts, [-11.45, -2]))),
  ],
  regions: {
    chest: smooth([[-13.6, 35.4], [-14.1, 38.0], [-13.8, 42.2], [-12.5, 45.6], [-9.8, 47.8], [-6.6, 45.4], [-5.4, 41], [-7.8, 36.8], [-11.0, 35.3]]),
    abs: smooth([[-10.4, 14], [-10.5, 20], [-10.8, 26], [-11.1, 31.2], [-8.4, 32.6], [-7.6, 26], [-7.4, 19], [-8.3, 13.8]]),
    obliques: smooth([[-8.0, 13.8], [-7.2, 19], [-7.3, 26], [-8.0, 32.2], [-5.6, 31], [-3.4, 24], [-1.4, 17.4], [-2.4, 14]]),
    serratus: smooth([[-7.0, 31.4], [-6.6, 35.6], [-5.8, 40.2], [-3.6, 42.2], [-2.0, 38], [-3.4, 33.0]]),
    lats: smooth([[-3.0, 43.2], [-1.2, 37], [1.8, 30], [4.6, 22], [7.8, 20.4], [8.9, 26.6], [10.2, 33.6], [10.8, 40.4], [9.6, 44.4], [5.0, 45.0]]),
    traps: smooth([[4.6, 57.0], [7.1, 55.0], [9.3, 51.6], [7.6, 50.4], [4.0, 52.4], [1.8, 55.4]]),
    lowerBack: smooth([[5.8, 12.6], [8.1, 15.2], [7.8, 20.4], [8.6, 25.4], [6.0, 25.0], [5.0, 19], [4.2, 13.4]]),
    glutes: smooth([[7.4, -12.8], [11.4, -9.9], [13.7, -5], [14.2, 0.5], [13.4, 5.8], [11.6, 9.6], [8.0, 8.0], [5.0, 2.0], [4.0, -6.0]]),
  },
};

// ---- neck (9; origin = shoulder line, +y up, -x throat) ----
const neck: Part = {
  layers: [
    fillL(smooth([[-4.8, -4], [-4.6, 2], [-4.45, 7], [-4.6, 12.4], [2.0, 12.8], [5.0, 11.2], [5.0, 4], [5.4, -4]])),
    shade([[1.6, 12.4], [4.8, 11.0], [4.9, 6.0], [3.4, 6.6], [2.2, 9.4]], 0.6),
    shade([[-4.4, 10.6], [-4.4, 8.4], [-2.6, 9.4], [-1.0, 11.4]], 0.6),
    ink([[1.2, 10.4], [-1.2, 6.2], [-3.6, 1.6]], 0.3, 0.7), // sternocleidomastoid
    ink([[-4.9, 6.6], [-4.4, 5.6]], 0.26, 0.6), // adam's apple
    edgeL(line([[-4.62, 0.5], [-4.48, 5], [-4.5, 11]])),
    edgeL(line([[5.05, 6.2], [5.0, 9], [4.95, 11]])),
  ],
  regions: { traps: smooth([[5.0, 0], [4.9, 6], [4.6, 10], [2.6, 9], [2.4, 3], [3.0, -1]]) },
};

// ---- head (24; origin = top of the neck, +y to the crown, face toward -x) ----
const hePts: P[] = [
  [5.0, -0.7], // fill only (overlaps the neck)
  [5.8, 3.0], [7.6, 6.4], [9.3, 10.6], [9.85, 15.0], [9.1, 19.2], [6.7, 22.4], [2.6, 24.3], [-2.4, 24.3], [-6.4, 22.5], [-8.8, 19.7],
  [-9.75, 16.6], [-10.05, 13.7], [-9.65, 12.3], [-10.3, 10.8], [-11.25, 8.9], [-11.6, 8.0], [-10.9, 7.35], [-10.1, 7.05], [-10.0, 6.3],
  [-10.2, 5.65], [-9.65, 5.0], [-9.9, 4.4], [-9.25, 3.5], [-9.6, 2.4], [-9.1, 1.0], [-7.4, 0.3], [-4.6, 1.0],
  [-2.0, 0.0], [1.5, -1.2], // fill only
];
const he = shape(hePts, 0.42);
const hairPts: P[] = [
  [-9.85, 16.3], [-11.2, 16.9], [-12.7, 17.3], [-11.9, 18.5], [-12.9, 19.7], [-11.7, 20.5], [-12.3, 22.1], [-10.7, 22.9], [-9.6, 24.7], [-7.0, 26.2],
  [-3.4, 27.0], [0.6, 27.0], [4.2, 26.0], [7.2, 24.2], [9.4, 21.8], [10.5, 19.6], [9.8, 19.2], [10.2, 17.8], [9.65, 17.3],
  [8.4, 16.8], [7.4, 17.5], [5.6, 16.4], [3.0, 17.4], [0.4, 17.4], [-1.6, 16.8], [-2.6, 17.6], [-4.4, 16.9], [-5.6, 15.0], [-7.6, 15.4], [-8.8, 15.8],
];
const head: Part = {
  layers: [
    fillL(he.fill),
    shade([[-4.6, 1.0], [-1.6, 2.6], [0.4, 4.6], [1.0, 7.6], [2.6, 6.0], [3.2, 2.0], [1.6, -0.9], [-2.2, -0.1]], 0.85), // jaw shadow on the neck
    shade([[5.9, 3.4], [7.5, 6.6], [9.0, 10.6], [9.45, 14.6], [8.0, 13.0], [6.8, 9.0], [4.8, 5.6]], 0.35), // back of the skull
    shade([[-9.3, 13.1], [-7.4, 13.4], [-6.0, 12.7], [-7.4, 12.5]], 0.55), // eye socket
    light([[-8.6, 9.4], [-7.2, 10.0], [-6.2, 9.6], [-7.4, 9.0]], 0.6), // cheek
    light([[-10.2, 10.2], [-10.9, 8.6], [-10.4, 8.4], [-9.8, 9.8]], 0.7), // nose bridge
    // undercut fade (dark at the top hair, fading to skin over the ear and down to the nape)
    { d: smooth([[-6.0, 18.0], [-5.6, 16.4], [-2.0, 16.2], [2.0, 16.4], [6.0, 16.0], [9.5, 15.6], [9.6, 17.6], [9.0, 19.2], [5.0, 19.0], [0, 19.2]]), fill: "hair", opacity: 0.7 },
    { d: smooth([[-5.6, 16.6], [-5.2, 14.4], [-2.0, 13.8], [0.4, 14.6], [4.6, 14.2], [8.0, 12.4], [9.55, 12.0], [9.75, 15.0], [9.5, 16.2], [6.0, 16.4], [2.0, 16.6], [-2.0, 16.4]]), fill: "hair", opacity: 0.45 },
    { d: smooth([[-5.2, 14.6], [-4.6, 12.2], [-1.6, 11.6], [1.0, 11.0], [4.4, 9.4], [6.8, 6.4], [7.4, 5.9], [8.6, 8.6], [9.3, 11.0], [9.65, 13.2], [8.0, 12.8], [4.6, 14.4], [0.4, 14.8], [-2.0, 14.0]]), fill: "hair", opacity: 0.22 },
    { d: smooth([[-0.7, 15.9], [0.4, 15.9], [0.2, 13.4], [-0.2, 12.2], [-0.6, 13.4]]), fill: "hair", opacity: 0.25 }, // sideburn
    // ear
    fillL(smooth([[0.8, 13.8], [2.4, 14.7], [4.0, 13.9], [4.45, 11.6], [3.6, 9.4], [2.4, 8.2], [1.2, 8.6], [0.9, 10.4]])),
    shade([[1.6, 12.8], [3.0, 13.2], [3.5, 11.4], [2.7, 9.6], [2.0, 10.6]], 0.7),
    ink([[1.5, 13.3], [3.1, 13.6], [3.7, 11.6], [2.9, 9.4]], 0.26, 0.8),
    ink([[1.9, 11.8], [2.5, 10.6], [2.0, 9.8]], 0.22, 0.7),
    edgeL(smooth([[0.8, 13.8], [2.4, 14.7], [4.0, 13.9], [4.45, 11.6], [3.6, 9.4], [2.4, 8.2], [1.2, 8.6], [0.9, 10.4]]), 0.4),
    // face
    { d: smooth([[-10.0, 13.5], [-9.5, 14.3], [-7.4, 14.75], [-5.5, 14.35], [-5.8, 13.85], [-7.6, 14.0], [-9.4, 13.3]]), fill: "hair" }, // brow
    { d: smooth([[-9.1, 11.8], [-7.1, 12.45], [-6.4, 11.55], [-7.3, 10.8], [-8.7, 10.9]]), fill: "eyeWhite" },
    { d: blob(-8.1, 11.55, 0.72, 0.92), fill: "eye" },
    { d: blob(-8.3, 11.95, 0.22, 0.22), fill: "eyeWhite" },
    ink([[-9.25, 11.8], [-7.5, 12.55], [-6.1, 11.9]], 0.62, 1), // upper lash line
    ink([[-8.6, 10.95], [-7.6, 10.9], [-6.8, 11.2]], 0.2, 0.6),
    ink([[-8.2, 12.95], [-7.0, 12.95], [-6.2, 12.4]], 0.18, 0.55), // eyelid fold
    ink([[-10.6, 8.5], [-9.8, 8.4], [-9.5, 7.8], [-9.9, 7.35]], 0.26, 0.75), // nostril
    { d: smooth([[-10.1, 4.85], [-9.95, 4.15], [-9.3, 4.05], [-9.0, 4.6]]), fill: "lip", opacity: 0.7 },
    ink([[-9.75, 5.0], [-8.9, 4.95], [-8.1, 5.35]], 0.3, 0.85), // mouth (slight smile)
    ink([[-9.05, 3.5], [-8.4, 3.55]], 0.18, 0.5),
    ink([[-4.6, 1.0], [-1.6, 2.6], [0.4, 4.6], [1.0, 7.6]], 0.42, 0.95), // jaw line
    edgeL(he.edge(1, idx(hePts, [-4.6, 1.0]))),
    // hair: side-parted top swept up + forward, short back
    fillL(smooth(hairPts, true, 0.34), "hair"),
    { d: smooth([[-9.0, 23.6], [-5.8, 25.2], [-1.6, 25.8], [2.2, 25.5], [-1.6, 24.9], [-5.6, 24.3]]), fill: "hairLight" },
    { d: smooth([[3.8, 22.8], [6.4, 22.4], [8.2, 20.8], [6.4, 21.4]]), fill: "hairLight", opacity: 0.9 },
    { d: smooth([[-11.0, 19.6], [-9.2, 20.6], [-7.0, 21.2], [-8.8, 20.0]]), fill: "hairLight", opacity: 0.8 },
    ink([[-12.7, 17.3], [-8.4, 20.4], [-4.6, 22.6], [0.6, 24.0]], 0.24, 0.7), // swept forelock
    ink([[-11.7, 20.5], [-7.6, 23.8], [-3.0, 25.6], [2.6, 25.4]], 0.22, 0.65),
    ink([[-8.6, 21.8], [-3.4, 23.4], [3.0, 23.6], [7.8, 21.9], [10.0, 19.8]], 0.28, 0.8), // side part
    ink([[-4.4, 16.9], [0.0, 19.4], [5.4, 20.2], [9.6, 19.0]], 0.22, 0.6),
    edgeL(smooth(hairPts, true, 0.34), 0.5),
  ],
};

export const SIDE_PARTS = { upperArm, forearm, hand, thigh, shin, foot, torso, neck, head };
export type PartName = keyof typeof SIDE_PARTS;
export const _dimCheck = DIM; // parts are drawn for these lengths
