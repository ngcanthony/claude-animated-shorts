// Front-view character art (camera facing the character) + front-view equipment geometry. Units: cm.
// Same look as parts.ts (anime cel shading, brown ink, PALETTES) and the same muscle region names.
//
// LOCAL COORDINATES (FrontRigSvg at the bottom places each part; Rig.tsx delegates front ids to it):
// - Limb bones (upperArm, forearm, hand, thigh, shin): origin = proximal joint, +y along the bone,
//   +x = LATERAL (away from the body's midline), drawn for the SCREEN-RIGHT side and mirrored for the left.
//   `sy` = projected length scale (foreshortening): the shaft is squashed along y, the proximal cap is kept round.
// - foot: origin = ankle, screen frame (x lateral, y down), sole at y = +8 (DIM.ankleH).
// - torso: origin = pelvis centre, x right, y DOWN (shoulder joints at (+-17.5, -50)); `sy` = forward-lean squash.
// - neck / head: origin = base, x right, y DOWN (up = -y). Head base = top of the neck; chin at y = +5.

import type { V } from "./skeleton";
import React from "react";
import { PALETTES, smooth, type Layer, type Part } from "./parts";
import { Prop, PROP_COLORS } from "./props";
import { solveFront, type FBone, type FrontSolved, type HandStyle, type V3 } from "./frontSkeleton";
import { FRONT_EXERCISES, type FrontFrame } from "./frontExercises";

type P = [number, number];
export type FrontPart = Part;

// ---- helpers ----
const line = (pts: P[]) => smooth(pts, false);
// squash rule for limbs: y > 0 (along the bone) scales by sy, the proximal cap (y < 0) stays round
const sq = (sy: number) => (pts: P[]): P[] => pts.map(([x, y]) => [x, y > 0 ? y * sy : y] as P);
const ellipse = (cx: number, cy: number, rx: number, ry: number): string =>
  `M${cx - rx},${cy} a${rx},${ry} 0 1,0 ${2 * rx},0 a${rx},${ry} 0 1,0 ${-2 * rx},0 Z`;
const blobS = (cx: number, cy: number, rx: number, ry: number, k: (p: P[]) => P[]): string => {
  const pts: P[] = [];
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2;
    pts.push([cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]);
  }
  return smooth(k(pts));
};
const mirrorPts = (pts: P[]): P[] => pts.map(([x, y]) => [-x, y] as P);
const both = (fn: (s: number) => string) => `${fn(1)} ${fn(-1)}`;

const cache = new Map<string, Part>();
const memo = (key: string, make: () => Part): Part => {
  let v = cache.get(key);
  if (!v) {
    v = make();
    cache.set(key, v);
  }
  return v;
};
const q = (n: number) => Math.round(n * 50) / 50;

// ---------------------------------------------------------------------------------------------------------------
// ARMS / LEGS. Limb parts carry `contour` (outline pass, drawn thick under all fills of the chain so joints are
// seamless but the silhouette stays inked) and `edges` (side contours re-inked over the fills, without the proximal
// cap, so a forearm crossing in front of the upper arm still reads).
export type LimbPart = Part & { contour?: string; edges?: string };
const limbPart = (pts: P[], contour: [number, number] | "all", edges: [number, number] | null, rest: Layer[], regions: Record<string, string>): LimbPart => {
  const sub = (a: number, b: number) => (a <= b ? pts.slice(a, b + 1) : [...pts.slice(a), ...pts.slice(0, b + 1)]);
  return {
    layers: [{ d: smooth(pts), fill: "skin", stroke: true }, ...rest],
    contour: contour === "all" ? smooth(pts) : smooth(sub(contour[0], contour[1]), false),
    edges: edges ? smooth(sub(edges[0], edges[1]), false) : undefined,
    regions,
  };
};

export const upperArmF = (sy0: number, flex0 = 0, over0 = 0): LimbPart => {
  const sy = q(sy0), flex = q(flex0), ov = q(over0);
  return memo(`ua${sy},${flex},${ov}`, () => {
    const c = 1 - 0.3 * ov; // overhead: the delt bulge (now facing the head) flattens
    const k = sq(sy);
    const pts = k([
      [1.4, -5.6], [5.3 * c, -4.6], [7.7 * c, -1.4], [8.3 * c, 2.6], [7.8 * c, 6.8], [6.4 * c + 1 * flex, 10.5], [5.7 + 3.6 * flex, 14], [5.5 + 5 * flex, 18.5],
      [5 + 3 * flex, 23.5], [4.3, 29], [3.5, 32.4], [0, 33.6], [-3.5, 32.4], [-4.3, 28], [-5.2, 22], [-5.6, 16], [-5.7, 10], [-5.9, 4],
      [-5.3, -1], [-3, -4.8],
    ]);
    const rest: Layer[] = [
      { d: blobS(-3.9, 18, 1.3, 8.5, k), fill: "skinShade", opacity: 0.55 },
      { d: smooth(k([[7.6, 4], [6.6, 9.4], [4.8, 8.6], [5.4, 4.6], [7, 1]])), fill: "skinShade", opacity: 0.35 },
      { d: line(k([[6.4, 10.5], [3.6, 8.4], [0.4, 5.2], [-3, 1.6], [-5.1, -1]])), line: true, width: 0.32 }, // delt edge
      { d: line(k([[-1.2, 12], [-0.4, 18], [-1, 25], [-2.2, 29.5]])), line: true, width: 0.26 }, // biceps
      { d: line(k([[5.6 + 1.6 * flex, 15], [4.5 + 1.8 * flex, 21], [4.3, 26.5]])), line: true, width: 0.24, opacity: 0.7 }, // brachialis
    ];
    if (flex > 0.02) rest.push({ d: line(k([[6.6, 12.5], [6 + 2 * flex, 17], [5.8 + 1.2 * flex, 22]])), line: true, width: 0.22, opacity: 0.45 * flex });
    return limbPart(pts, [0, 16], null, rest, {
      frontDelt: blobS(-1.6, 1.4, 4.4, 5.4, k),
      sideDelt: blobS(4.8, 1.6, 3.8, 6.4, k),
      biceps: blobS(-1.2 + 2.6 * flex, 18, 4.2 + 1.6 * flex, 8.4, k),
      triceps: blobS(5, 19.5, 1.8, 8, k),
    });
  }) as LimbPart;
};

export const forearmF = (sy0: number): LimbPart => {
  const sy = q(sy0);
  return memo(`fa${sy}`, () => {
    const k = sq(sy);
    const pts = k([
      [0, -4.8], [4.3, -3.4], [5.5, 1], [5.4, 5.5], [4.6, 11], [3.4, 18], [2.9, 24], [2.9, 27.6], [0, 28.8],
      [-2.7, 27.6], [-2.7, 24], [-3.3, 17], [-4.4, 9], [-4.9, 3], [-4.3, -2.6],
    ]);
    return limbPart(pts, "all", [2, 13], [
      { d: blobS(-3.2, 12, 1.2, 7, k), fill: "skinShade", opacity: 0.5 },
      { d: line(k([[4.6, 1], [2.6, 6], [1.2, 12.5]])), line: true, width: 0.26 },
    ], { forearms: blobS(0.8, 9, 4.4, 9.5, k) });
  }) as LimbPart;
};

export const handF = (style: HandStyle, sy0 = 1): Part => {
  const sy = q(Math.max(0.35, sy0));
  return memo(`h${style}${sy}`, () => {
    const k = (pts: P[]) => pts.map(([x, y]) => [x, y * sy] as P);
    if (style === "fist")
      return {
        layers: [
          { d: smooth(k([[-3.9, -0.8], [3.9, -0.8], [4.7, 2.5], [4.9, 6.5], [3.9, 9.3], [0, 10], [-3.9, 9.3], [-4.9, 6.5], [-4.7, 2.5]])), fill: "skin", stroke: true },
          { d: smooth(k([[-4.6, 3.6], [-1.2, 3.4], [1.4, 4.6], [-0.4, 5.8], [-4.4, 6]])), fill: "skinShade", opacity: 0.5 },
          { d: line(k([[-4.7, 4], [-1.4, 3.6], [1.2, 4.8]])), line: true, width: 0.28 }, // thumb
          { d: line(k([[-2.4, 6.6], [-2.2, 9.4]])), line: true, width: 0.24 },
          { d: line(k([[0, 6.4], [0.1, 9.8]])), line: true, width: 0.24 },
          { d: line(k([[2.4, 6.4], [2.4, 9.4]])), line: true, width: 0.24 },
        ],
      };
    if (style === "open")
      return {
        layers: [
          { d: smooth(k([[-3.3, -0.8], [3.3, -0.8], [3.9, 4], [4, 9.5], [3.1, 12.8], [0.6, 13.6], [-1.9, 13.1], [-3.3, 11], [-3.7, 7]])), fill: "skin", stroke: true },
          { d: smooth(k([[-3.4, 1.4], [-5.6, 3.8], [-6.6, 6.4], [-5.6, 7.2], [-3.4, 6]])), fill: "skin", stroke: true },
          { d: line(k([[1.8, 7.6], [1.9, 13.2]])), line: true, width: 0.22 },
          { d: line(k([[-0.4, 7.8], [-0.4, 13.4]])), line: true, width: 0.22 },
          { d: line(k([[-2.4, 8], [-2.6, 12.4]])), line: true, width: 0.22 },
        ],
      };
    // relaxed: hanging at the side, seen from the thumb side, fingers softly curled
    return {
      layers: [
        { d: smooth(k([[-2.6, -1], [2.4, -1], [2.9, 3], [2.9, 7], [2.3, 10.2], [0.6, 11.6], [-1.2, 11], [-2.2, 9], [-2.9, 5.6], [-3.1, 2]])), fill: "skin", stroke: true },
        { d: smooth(k([[-2.9, 1.6], [-1.6, 2.6], [-1.2, 5.4], [-2, 6.6], [-3, 5.4]])), fill: "skinShade", opacity: 0.45 },
        { d: line(k([[-2.7, 1.4], [-1.4, 2.8], [-1.1, 5.4], [-1.9, 6.6]])), line: true, width: 0.26 }, // thumb
        { d: line(k([[2.7, 7.2], [1, 8], [0.2, 9.2]])), line: true, width: 0.22, opacity: 0.7 },
        { d: line(k([[2.3, 9.4], [1, 10.4]])), line: true, width: 0.22, opacity: 0.7 },
      ],
    };
  });
};

// ---------------------------------------------------------------------------------------------------------------
// LEGS
export const thighF = (sy0: number): LimbPart => {
  const sy = q(sy0);
  return memo(`th${sy}`, () => {
    const k = sq(sy);
    const pts = k([
      [0, -6], [8, -5], [10.4, 0], [10.6, 8], [10, 16], [9, 24], [7.6, 31], [6.3, 38], [5.5, 43], [3.2, 46.6], [0, 47.3],
      [-3.4, 46.5], [-5.5, 43], [-6.3, 38], [-7.3, 32], [-8.5, 25], [-9.2, 17], [-9.4, 8], [-8.6, 0], [-6, -5],
    ]);
    return limbPart(pts, "all", null, [
      { d: blobS(-6.2, 33, 1.3, 7, k), fill: "skinShade", opacity: 0.5 },
      { d: blobS(6.2, 34, 1, 5, k), fill: "skinShade", opacity: 0.3 },
      { d: line(k([[-5.4, 33.5], [-3.2, 39.6], [-3.6, 43.6]])), line: true, width: 0.28 }, // VMO teardrop
      { d: line(k([[8, 29], [5.4, 34.5], [4.6, 40]])), line: true, width: 0.26 }, // vastus lateralis
      { d: line(k([[-2.6, 43.4], [-2.2, 45.8], [0, 46.6], [2.3, 45.8], [2.5, 43.4]])), line: true, width: 0.2, opacity: 0.45 }, // kneecap
      // shorts leg (A-line, hem ~29 cm down the thigh)
      { d: smooth(k([[11.6, -7], [12.4, 8], [12.8, 18], [13, 28.4], [1, 29.8], [-10.4, 28.6], [-9.8, 18], [-9.8, 6], [-10.2, -7]])), fill: "shorts", stroke: true },
      { d: line(k([[12.8, 26], [0.8, 27.3], [-10.2, 26.2]])), line: true, width: 0.24, opacity: 0.6 },
      { d: line(k([[6.5, 6], [5.4, 15], [6.6, 25]])), line: true, width: 0.22, opacity: 0.45 },
    ], { quads: blobS(1.2, 36, 6.4, 10, k), adductors: blobS(-6.4, 31, 2.6, 7, k) });
  }) as LimbPart;
};

export const shinF = (sy0: number): LimbPart => {
  const sy = q(sy0);
  return memo(`sh${sy}`, () => {
    const k = sq(sy);
    const pts = k([
      [0, -4.4], [4.7, -2.6], [5.7, 3], [6.1, 9], [5.5, 16], [4.3, 24], [3.5, 32], [3.2, 40], [3.3, 46],
      [-3.3, 46], [-3.2, 40], [-3.7, 32], [-4.9, 24], [-6.3, 15], [-6.5, 8], [-5.7, 2], [-4.7, -2.6],
    ]);
    return limbPart(pts, "all", [2, 15], [
      { d: blobS(-5, 11, 1.2, 6, k), fill: "skinShade", opacity: 0.5 },
      { d: line(k([[0.6, 4], [1.5, 16], [0.9, 30]])), line: true, width: 0.24, opacity: 0.6 }, // tibia
      { d: line(k([[-5.6, 6], [-4.2, 12], [-4.6, 19]])), line: true, width: 0.24 }, // medial calf
      { d: smooth(k([[3.35, 37.6], [3.7, 46.8], [-3.7, 46.8], [-3.35, 37.6]])), fill: "sock", stroke: true },
      { d: line(k([[3.4, 39.2], [0, 39.6], [-3.4, 39.2]])), line: true, width: 0.2, opacity: 0.5 },
    ], { calves: blobS(-4.4, 12, 2.6, 8, k) + " " + blobS(4.2, 10, 1.6, 6, k) });
  }) as LimbPart;
};

export const footF: Part = {
  layers: [
    { d: smooth([[-3.7, -2.2], [3.5, -2.4], [5.1, 1], [6.7, 4.6], [6.9, 7], [4.7, 8.2], [-3.7, 8.2], [-5.5, 7], [-5.3, 3], [-4.5, 0.4]]), fill: "shoe", stroke: true },
    { d: smooth([[-5.3, 4.6], [-4.4, 7], [-2, 7.6], [-3.6, 4]]), fill: "shoeShade", opacity: 0.6 },
    { d: smooth([[-5.7, 6.6], [7.1, 6.6], [7.3, 8.6], [4.9, 9.4], [-4.1, 9.4], [-5.9, 8.6]]), fill: "sole", stroke: true },
    { d: line([[-3, -1.6], [0, -0.6], [3, -1.8]]), line: true, width: 0.24 },
    { d: line([[-1.6, 0.6], [1.9, 0.8]]), line: true, width: 0.24 },
    { d: line([[-1.4, 2.2], [2.3, 2.4]]), line: true, width: 0.24 },
    { d: line([[-3.4, 5.6], [1, 6], [5.6, 5.3]]), line: true, width: 0.22, opacity: 0.6 },
  ],
};

// ---------------------------------------------------------------------------------------------------------------
// TORSO (dynamic: shoulder elevation per side, lat flare, forward-lean squash)
export const torsoF = (shL0: number, shR0: number, flare0: number, sy0: number): Part => {
  const shL = q(shL0), shR = q(shR0), flare = q(flare0), sy = q(sy0);
  return memo(`to${shL},${shR},${flare},${sy}`, () => {
    // right half, top centre -> bottom; w = how much the point follows the shoulder elevation
    const half: [number, number, number][] = [
      [0, -57, 0], [5, -60.5, 0], [8, -58, 0.4], [11.8, -55.4, 0.75], [15.6, -53.6, 1], [19.2, -51.4, 1], [20.8, -46.6, 0.9],
      [20.3, -41, 0.5], [18.5, -36, 0.2], [18.1 + 1.6 * flare, -31, 0], [17.1 + 1.4 * flare, -25, 0], [15.3 + 0.4 * flare, -18, 0],
      [14.2, -12, 0], [14.6, -7, 0], [15.4, -1, 0], [14, 5, 0], [0, 6, 0],
    ];
    const elevOf = (s: number) => (s > 0 ? shR : shL);
    const pt = (x: number, y: number, w: number, s: number): P => [s * x, (y - w * elevOf(s)) * sy];
    const right = half.map(([x, y, w]) => pt(x, y, w, 1));
    const left = [...half].reverse().map(([x, y, w]) => pt(x, y, w, -1));
    const outlinePts = [...right, ...left.slice(1, -1)];
    const K = (s: number, pts: [number, number, number?][]) => pts.map(([x, y, w]) => pt(x, y, w ?? 0, s));
    const bothLines = (pts: [number, number, number?][], width: number, opacity?: number): Layer[] =>
      [1, -1].map((s) => ({ d: line(K(s, pts)), line: true, width, opacity }));
    const kk = (p: P[]) => p.map(([x, y]) => [x, y * sy] as P);
    const layers: Layer[] = [
      { d: smooth(outlinePts), fill: "skin", stroke: true },
      // shading: outer lats / ribs, under the pecs, sternum
      ...[1, -1].map((s): Layer => ({ d: smooth(K(s, [[18.2 + 1.6 * flare, -33], [17.6 + 1.4 * flare, -24], [15.4, -16], [14, -16], [15.4 + flare, -25], [16.4 + flare, -33]])), fill: "skinShade", opacity: 0.55 })),
      ...[1, -1].map((s): Layer => ({ d: smooth(K(s, [[1, -30.8], [6, -29.6], [11.6, -30.4], [15.4, -33.6], [16.6, -37], [15.4, -34.8], [12.4, -32.4], [8.6, -31.6], [3, -32]])), fill: "skinShade", opacity: 0.75 })),
      ...[1, -1].map((s): Layer => ({ d: smooth(K(s, [[15.2, -52.6, 1], [19, -50.4, 1], [20.4, -46, 0.9], [18.6, -44.6, 0.6], [15.6, -48, 0.6], [14, -51, 0.8]])), fill: "skinShade", opacity: 0.35 })),
      ...bothLines([[1.6, -52.8, 0.2], [7.5, -52.2, 0.6], [13.4, -51.4, 0.9]], 0.3, 0.7), // clavicles
      ...bothLines([[5.4, -57.8, 0.3], [9.6, -55.4, 0.6], [12.6, -54, 0.8]], 0.26, 0.5), // trap edge
      ...bothLines([[0.4, -30.8], [6, -29.4], [11.6, -30.2], [15.2, -33.2], [17, -37.6, 0.1]], 0.42), // pec lower edge
      ...bothLines([[13.8, -50.4, 0.9], [14.8, -45.4, 0.6], [15.6, -40.6, 0.3]], 0.26, 0.55), // deltopectoral groove
      ...bothLines([[6.6, -28.6], [6.8, -22], [6, -15], [4.2, -10.4]], 0.28), // outer ab edge
      ...bothLines([[0.9, -25.2], [3.4, -25.8], [6.2, -25.6]], 0.26),
      ...bothLines([[0.9, -20.3], [3.4, -20.8], [6.4, -20.6]], 0.26),
      ...bothLines([[0.9, -15.6], [3.2, -15.9], [5.9, -15.6]], 0.24),
      ...bothLines([[13.8, -33.4], [11.4, -31.8]], 0.24, 0.7), // serratus
      ...bothLines([[14, -30], [11.6, -28.6]], 0.24, 0.7),
      ...bothLines([[13.8, -26.8], [11.8, -25.6]], 0.24, 0.7),
      ...bothLines([[14.4, -18.4], [11.4, -14.4], [8.4, -10.6]], 0.26), // oblique / V line
      { d: line(kk([[0, -49], [0, -42], [0, -31.5]])), line: true, width: 0.26, opacity: 0.55 }, // sternum
      { d: line(kk([[0, -29.6], [0.1, -21], [0, -13.2]])), line: true, width: 0.3 }, // linea alba
      { d: line(kk([[-0.8, -12.6], [0, -11.8], [0.8, -12.6]])), line: true, width: 0.3 }, // navel
      // shorts: body + waistband
      {
        d: smooth(kk([
          [-15.6, -10.6], [-16.6, -4], [-18.8, 2], [-20.2, 7.6], [-10, 9.6], [0, 8.4], [10, 9.6], [20.2, 7.6], [18.8, 2], [16.6, -4], [15.6, -10.6], [0, -10.8],
        ])),
        fill: "shorts",
      },
      { d: line(kk([[-19.6, 5], [-18.8, 2], [-16.6, -4], [-15.6, -10.6]])), line: true, width: 0.45, opacity: 1 },
      { d: line(kk([[19.6, 5], [18.8, 2], [16.6, -4], [15.6, -10.6]])), line: true, width: 0.45, opacity: 1 },
      { d: smooth(kk([[-15.7, -10.8], [0, -11], [15.7, -10.8], [15.9, -7.2], [0, -7], [-15.9, -7.2]])), fill: "shortsLight", stroke: true },
      { d: line(kk([[-14.6, -9], [-7, -8.9], [0, -8.85], [7, -8.9], [14.6, -9]])), line: true, width: 0.18, opacity: 0.6 },
      { d: line(kk([[0, -7], [0.3, 0], [0, 7.4]])), line: true, width: 0.22, opacity: 0.5 },
      { d: line(kk([[-1, -6.6], [-0.8, -3]])), line: true, width: 0.2, opacity: 0.5 },
    ];
    const r = (s: number, cx: number, cy: number, rx: number, ry: number, w = 0) => blobS(s * cx, (cy - w * elevOf(s)), rx, ry, kk);
    return {
      layers,
      regions: {
        chest: both((s) => r(s, 8.4, -38.4, 7.6, 6.6, 0.3)),
        abs: blobS(0, -20, 6.2, 10, kk),
        obliques: both((s) => r(s, 12.4, -19, 3.4, 7.4)),
        lats: both((s) => r(s, 17 + flare, -30, 2.4 + flare, 7.6)),
        serratus: both((s) => r(s, 12.8, -29.6, 2, 4.2)),
        traps: both((s) => r(s, 10.4, -55, 6.8, 3.6, 0.7)),
      },
    };
  });
};

export const neckF: Part = {
  layers: [
    { d: smooth([[-6.2, -4], [-5.6, -8], [-5.4, -12], [5.4, -12], [5.6, -8], [6.2, -4], [3, 1.4], [-3, 1.4]]), fill: "skin" },
    { d: smooth([[-4.4, -4.6], [0, -3.2], [4.4, -4.6], [4.6, -7.6], [0, -6.6], [-4.6, -7.6]]), fill: "skinShade", opacity: 0.7 }, // under the chin
    { d: line([[-5.5, -12], [-5.6, -8], [-6.1, -5.2]]), line: true, width: 0.4 },
    { d: line([[5.5, -12], [5.6, -8], [6.1, -5.2]]), line: true, width: 0.4 },
    { d: line([[-3.6, -7.6], [-1.6, -3], [-0.8, -0.6]]), line: true, width: 0.24, opacity: 0.6 }, // SCM
    { d: line([[3.6, -7.6], [1.6, -3], [0.8, -0.6]]), line: true, width: 0.24, opacity: 0.6 },
  ],
  regions: { neck: smooth([[-5, -11], [5, -11], [5.4, -4], [-5.4, -4]]) },
};

// HEAD: his face. Hair with a side part on the screen-left, fringe swept up and to the screen-right, faded sides.
export const headF = (face: "smile" | "effort" = "smile"): Part =>
  memo(`hd${face}`, () => {
    const eff = face === "effort";
    const eye = (s: number): Layer[] => {
      const X = (pts: P[]) => (s > 0 ? pts : mirrorPts(pts));
      return [
        { d: smooth(X([[1.7, -10.1], [3.6, -11.1], [5.7, -10.4], [3.8, -9.3]])), fill: "sock" },
        { d: ellipse(s * 3.65, -10.2, 0.85, 0.98), fill: "eye" },
        { d: ellipse(s * 3.65, -10.2, 0.4, 0.5), fill: "hair", opacity: 0.8 },
        { d: ellipse(s * 3.95, -10.55, 0.24, 0.24), fill: "sock" },
        { d: line(X([[1.5, -10.15], [2.6, -10.95], [3.7, -11.25], [5, -10.95], [6, -10.25]])), line: true, width: 0.5, opacity: 1 }, // upper lid
        { d: line(X([[2.4, -9.35], [3.8, -9.15], [5.1, -9.5]])), line: true, width: 0.18, opacity: 0.5 },
        { d: line(X([[1.9, -11.9], [3.6, -12.2], [5.2, -11.8]])), line: true, width: 0.14, opacity: 0.4 }, // crease
        {
          d: smooth(X(eff ? [[1.3, -12.6], [4, -13.5], [6.6, -13.4], [6.6, -12.95], [4, -12.95], [1.3, -12.1]] : [[1.3, -12.9], [4, -13.7], [6.7, -13.3], [6.6, -12.85], [4, -13.1], [1.3, -12.4]])),
          fill: "hair",
        },
      ];
    };
    return {
      layers: [
        // ears (behind the face outline)
        { d: smooth([[7.4, -12.6], [9.3, -13.4], [10.2, -11], [9.8, -7.6], [8.6, -4.6], [7.3, -4.9]]), fill: "skin", stroke: true },
        { d: line([[8.4, -11.6], [9.2, -9.6], [8.6, -7]]), line: true, width: 0.22, opacity: 0.6 },
        { d: smooth([[-7.4, -12.6], [-9.3, -13.4], [-10.2, -11], [-9.8, -7.6], [-8.6, -4.6], [-7.3, -4.9]]), fill: "skin", stroke: true },
        { d: line([[-8.4, -11.6], [-9.2, -9.6], [-8.6, -7]]), line: true, width: 0.22, opacity: 0.6 },
        // face + skull
        {
          d: smooth([
            [0, 5], [2.7, 4.5], [5, 2.3], [6.6, -1.6], [7.6, -6.4], [8.1, -11.5], [8.4, -16.5], [7.6, -21.4], [4.6, -24.4], [0, -25.3],
            [-4.6, -24.4], [-7.6, -21.4], [-8.4, -16.5], [-8.1, -11.5], [-7.6, -6.4], [-6.6, -1.6], [-5, 2.3], [-2.7, 4.5],
          ]),
          fill: "skin", stroke: true,
        },
        { d: smooth([[-7.6, -6.4], [-6.6, -1.6], [-5, 2.3], [-2.7, 4.5], [-4, 1.4], [-5.8, -2.4], [-6.6, -7]]), fill: "skinShade", opacity: 0.45 }, // jaw shade
        { d: smooth([[-8.4, -15], [-8.2, -11], [-7.4, -11.6], [-7.2, -15]]), fill: "skinShade", opacity: 0.4 },
        // undercut fade on the temples
        { d: smooth([[8.5, -16.5], [8.7, -13.4], [8.1, -10.6], [7.5, -12.6], [7.6, -16]]), fill: "hair", opacity: 0.38 },
        { d: smooth([[-8.5, -16.5], [-8.7, -13.4], [-8.1, -10.6], [-7.5, -12.6], [-7.6, -16]]), fill: "hair", opacity: 0.38 },
        ...eye(1),
        ...eye(-1),
        // nose
        { d: line([[-0.5, -9.2], [-0.9, -6.6], [-1.2, -5.4]]), line: true, width: 0.2, opacity: 0.45 },
        { d: smooth([[-1.5, -4.9], [-0.4, -4.3], [0.8, -4.4], [1.5, -5], [0.4, -5.1]]), fill: "skinShade", opacity: 0.7 },
        { d: line([[-1.6, -4.95], [-0.6, -4.45], [0.6, -4.45], [1.6, -4.95]]), line: true, width: 0.24, opacity: 0.7 },
        // mouth
        eff
          ? { d: line([[-2.4, -1.4], [0, -1.55], [2.4, -1.4]]), line: true, width: 0.36, opacity: 0.9 }
          : { d: line([[-2.6, -1.85], [-1.1, -1.3], [1.1, -1.3], [2.6, -1.85]]), line: true, width: 0.36, opacity: 0.9 },
        { d: line([[-0.9, -0.2], [0, -0.05], [0.9, -0.2]]), fill: "lip", line: true, width: 0.22, opacity: 0.4 },
        // hair mass: tall swept-up top, side part on the screen-left, fringe point falling at the part
        {
          d: smooth([
            [-8.6, -13.8], [-9.4, -17], [-9.7, -20.6], [-8.8, -23.6], [-7, -26], [-4.4, -27.9], [-1.8, -29], [0.6, -29.6], [2.2, -28.8],
            [3.8, -29.4], [6.1, -28.2], [7.9, -26.5], [9.3, -24.4], [10.1, -21.8], [10, -19], [9.3, -16.2], [8.7, -13.9],
            [8.1, -15.6], [7.3, -17.5], [5.6, -18.7], [3.2, -19.3], [0.6, -19.6], [-1.8, -19.8], [-3.2, -19.5], [-3.9, -17.6],
            [-4.7, -16.4], [-5.8, -17.6], [-7.2, -16.6], [-8, -14.6],
          ]),
          fill: "hair", stroke: true,
        },
        // shine streaks + strands
        { d: smooth([[-1.4, -27.2], [2.2, -27.9], [6.4, -26.4], [7.6, -25.2], [5.6, -25.6], [2, -26.6]]), fill: "shortsLight", opacity: 0.95 },
        { d: smooth([[-7.6, -22.2], [-6.4, -24.8], [-4.8, -26.2], [-5.4, -25], [-6.8, -22.6]]), fill: "shortsLight", opacity: 0.95 },
        { d: line([[-3.2, -19.5], [-2.9, -23], [-2, -27.6]]), line: true, width: 0.26, opacity: 0.9 }, // part
        { d: line([[-2.2, -21.4], [1.4, -25.2], [6.6, -26.4], [9.2, -24.6]]), line: true, width: 0.22, opacity: 0.8 },
        { d: line([[-0.8, -19.9], [3.2, -22.6], [8, -22.8], [9.9, -21]]), line: true, width: 0.22, opacity: 0.8 },
        { d: line([[2, -19.5], [6, -20.4], [9.4, -18.4]]), line: true, width: 0.22, opacity: 0.8 },
        { d: line([[-4.4, -19.8], [-6.8, -22.4], [-6.6, -26.2]]), line: true, width: 0.22, opacity: 0.8 },
        { d: line([[-3.4, -18.6], [-3.9, -17.6], [-4.5, -16.7]]), line: true, width: 0.24, opacity: 0.85 },
      ],
    };
  });

// ---------------------------------------------------------------------------------------------------------------
// FRONT-VIEW EQUIPMENT as plain shape lists (Rig.tsx renders them).
export type FrontProp =
  | { kind: "dumbbell3"; at?: V; hand?: "L" | "R"; axis: V3; layer?: FrontLayer } // at = grip, or attach to a hand; 3D handle axis (z toward the camera)
  | { kind: "barbellFront"; at: V; half?: number; layer?: FrontLayer }
  | { kind: "pulldownBar"; at: V; half?: number; pulley?: number; cable?: boolean; layer?: FrontLayer } // cable: true = only the cable, false = only the bar
  | { kind: "pullupBarFront"; at: V; half?: number; layer?: FrontLayer }
  | { kind: "seat"; at: V; half?: number; layer?: FrontLayer } // at = top centre of the pad
  | { kind: "thighPad"; at: V; half?: number; layer?: FrontLayer };
// back = behind the body, mid = in front of torso/head but behind the arms, hands = just behind the hands, front = over all
export type FrontLayer = "back" | "mid" | "hands" | "front";
export type Shape = { d: string; fill: string; stroke?: boolean; sw?: number; opacity?: number; transform?: string };

const C = PROP_COLORS;
const rect = (x: number, y: number, w: number, h: number, r = 0) =>
  r > 0
    ? `M${x + r},${y} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - 2 * r)} a${r},${r} 0 0 1 ${-r},${-r} v${-(h - 2 * r)} a${r},${r} 0 0 1 ${r},${-r} Z`
    : `M${x},${y} h${w} v${h} h${-w} Z`;

const dumbbell3 = (at: V, axis: V3): Shape[] => {
  const n = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const a: V3 = [axis[0] / n, axis[1] / n, axis[2] / n];
  const ql = Math.hypot(a[0], a[1]);
  const ang = ql < 1e-3 ? 0 : (Math.atan2(a[1], a[0]) * 180) / Math.PI;
  const R = 7.4, T = 5.4, SEP = 9.6; // plate radius, thickness, centre -> plate centre
  const rx = Math.max(0.6, R * Math.abs(a[2]));
  const tf = `translate(${at[0].toFixed(2)},${at[1].toFixed(2)}) rotate(${ang.toFixed(2)})`;
  const plate = (c: number): Shape[] => {
    const x0 = (c - T / 2) * ql, x1 = (c + T / 2) * ql;
    const nearFace = a[2] >= 0 ? x1 : x0;
    const body = `M${x0},${-R} L${x1},${-R} A${rx},${R} 0 0 1 ${x1},${R} L${x0},${R} A${rx},${R} 0 0 1 ${x0},${-R} Z`;
    return [
      { d: body, fill: C.plate, stroke: true, transform: tf },
      { d: ellipse(nearFace, 0, rx, R), fill: C.plate, stroke: true, transform: tf },
      { d: ellipse(nearFace, 0, rx * 0.72, R * 0.72), fill: "none", stroke: false, sw: 0.5, transform: tf },
      { d: ellipse(nearFace, 0, Math.max(0.3, rx * 0.22), R * 0.22), fill: C.metalLight, stroke: true, transform: tf },
    ];
  };
  const far = a[2] >= 0 ? -SEP : SEP;
  const handle: Shape = { d: rect(-SEP * ql, -1.5, 2 * SEP * ql, 3, 0.8), fill: C.metal, stroke: true, transform: tf };
  return [...plate(far), handle, ...plate(-far)];
};

const barbellFront = (at: V, half = 100): Shape[] => {
  const [x, y] = at;
  const out: Shape[] = [{ d: rect(x - half * 0.66, y - 1.4, half * 1.32, 2.8, 1), fill: C.metalLight, stroke: true }];
  for (const s of [-1, 1]) {
    const X = (u: number) => x + s * u;
    const span = (u0: number, u1: number) => [Math.min(X(u0), X(u1)), Math.abs(u1 - u0)] as const;
    const [sx, sw] = span(half * 0.8, half);
    out.push({ d: rect(sx, y - 2.6, sw, 5.2, 1.2), fill: C.metalLight, stroke: true }); // sleeve
    const [cx, cw] = span(half * 0.63, half * 0.67);
    out.push({ d: rect(cx, y - 3.6, cw, 7.2, 0.8), fill: C.metal, stroke: true }); // inner collar
    const [p1x, p1w] = span(half * 0.67, half * 0.735);
    out.push({ d: rect(p1x, y - 22.5, p1w, 45, 1.6), fill: C.plate, stroke: true });
    const [p2x, p2w] = span(half * 0.735, half * 0.795);
    out.push({ d: rect(p2x, y - 22.5, p2w, 45, 1.6), fill: C.plate, stroke: true });
    const [rx, rw] = span(half * 0.795, half * 0.82);
    out.push({ d: rect(rx, y - 4, rw, 8, 0.8), fill: C.metal, stroke: true }); // collar
  }
  return out;
};

const pulldownBar = (at: V, half = 62, pulley = -270): Shape[] => {
  const [x, y] = at;
  const shapes: Shape[] = [
    { d: `M${x - 0.35},${pulley} L${x + 0.35},${pulley} L${x + 0.35},${y - 3} L${x - 0.35},${y - 3} Z`, fill: C.metalLight, stroke: false },
    { d: rect(x - 2, y - 6, 4, 5, 1), fill: C.metal, stroke: true },
  ];
  for (const s of [-1, 1]) {
    const bendX = x + s * half * 0.72, endX = x + s * half, endY = y + 9;
    const d = `M${x},${y - 1.4} L${bendX},${y - 1.4} L${endX},${endY - 1.4} L${endX + 0.4 * s},${endY + 1.4} L${bendX},${y + 1.4} L${x},${y + 1.4} Z`;
    shapes.push({ d, fill: C.metalLight, stroke: true });
    // rubber grip along the angled part
    const g0 = half * 0.6, g1 = half * 0.96;
    const yAt = (u: number) => (u <= half * 0.72 ? y : y + ((u - half * 0.72) / (half * 0.28)) * 9);
    const p = (u: number, o: number): P => [x + s * u, yAt(u) + o];
    shapes.push({ d: smooth([p(g0, -2.2), p(half * 0.72, -2.2), p(g1, -2.2), p(g1, 2.2), p(half * 0.72, 2.2), p(g0, 2.2)], true, 0), fill: C.pad, stroke: true });
  }
  return shapes;
};

const pullupBarFront = (at: V, half = 80): Shape[] => {
  const [x, y] = at;
  return [
    { d: rect(x - half - 4, y - 24, 5, -y + 24, 1), fill: C.metal, stroke: true },
    { d: rect(x + half - 1, y - 24, 5, -y + 24, 1), fill: C.metal, stroke: true },
    { d: rect(x - half - 2, y - 1.6, 2 * half + 4, 3.2, 1.2), fill: C.metalLight, stroke: true },
  ];
};

const seat = (at: V, half = 24): Shape[] => {
  const [x, y] = at;
  return [
    { d: rect(x - 3, y + 6, 6, -y - 6), fill: C.metal, stroke: true },
    { d: rect(x - 24, -3, 48, 3, 1), fill: C.metal, stroke: true },
    { d: rect(x - half, y, 2 * half, 8, 3), fill: C.pad, stroke: true },
    { d: rect(x - half + 2, y + 1, 2 * half - 4, 1.6, 0.8), fill: C.padLight, stroke: false },
  ];
};

const thighPad = (at: V, half = 30): Shape[] => {
  const [x, y] = at;
  return [
    { d: rect(x - 2.4, y, 4.8, 22), fill: C.metal, stroke: true },
    { d: rect(x - half, y - 5, 2 * half, 10, 5), fill: C.pad, stroke: true },
    { d: rect(x - half + 3, y - 3.6, 2 * half - 6, 1.8, 0.9), fill: C.padLight, stroke: false },
  ];
};

export const frontPropShapes = (p: FrontProp): Shape[] => {
  switch (p.kind) {
    case "dumbbell3": return dumbbell3(p.at ?? [0, 0], p.axis);
    case "barbellFront": return barbellFront(p.at, p.half);
    case "pulldownBar": {
      const all = pulldownBar(p.at, p.half, p.pulley);
      return p.cable === undefined ? all : p.cable ? all.slice(0, 1) : all.slice(1);
    }
    case "pullupBarFront": return pullupBarFront(p.at, p.half);
    case "seat": return seat(p.at, p.half);
    case "thighPad": return thighPad(p.at, p.half);
  }
};

export const FRONT_PARTS = { upperArmF, forearmF, handF, thighF, shinF, footF, torsoF, neckF, headF };

// ---------------------------------------------------------------------------------------------------------------
// RENDERER (plain createElement so this stays a .ts file). Rig.tsx delegates front-view ids here.

export type FrontHl = { muscle: string; color: string; o: number; side?: "both" | "L" | "R" };
const h = React.createElement;
const f3 = (n: number) => n.toFixed(3);

// mode "full": normal; "body": fills + details, the silhouette stroke is left to the chain's outline pass;
// "contour": only the thick outline pass; "edges": re-ink the side contours over the fills.
type Mode = "full" | "body" | "contour" | "edges";
const OUTLINE_W = 0.45;
const PartG = (key: string, part: LimbPart, transform: string, pal: Record<string, string>, hl: FrontHl[], clipId: string, side: "L" | "R" | "C", mode: Mode = "full") => {
  if (mode === "contour")
    return h("g", { key, transform }, h("path", { d: part.contour ?? part.layers[0].d, fill: "none", stroke: pal.ink, strokeWidth: OUTLINE_W * 2, strokeLinejoin: "round", strokeLinecap: "round" }));
  if (mode === "edges")
    return part.edges ? h("g", { key, transform }, h("path", { d: part.edges, fill: "none", stroke: pal.ink, strokeWidth: OUTLINE_W, strokeLinecap: "round" })) : null;
  const kids: React.ReactNode[] = part.layers.map((l, i) =>
    l.line
      ? h("path", { key: i, d: l.d, fill: "none", stroke: pal.ink, strokeWidth: l.width ?? 0.3, strokeLinecap: "round", opacity: l.opacity ?? 0.8 })
      : h("path", { key: i, d: l.d, fill: pal[l.fill ?? "skin"], opacity: l.opacity, stroke: l.stroke && !(i === 0 && mode === "body") ? pal.ink : "none", strokeWidth: l.stroke ? (l.width ?? OUTLINE_W) : 0, strokeLinejoin: "round" }),
  );
  // character's side: the screen-left limbs are his RIGHT ("R"), the screen-right limbs his LEFT ("L")
  const charSide = side === "L" ? "R" : side === "R" ? "L" : null;
  const active = hl.filter((x) => part.regions?.[x.muscle] && (!x.side || x.side === "both" || !charSide || x.side === charSide));
  if (active.length) {
    kids.push(h("clipPath", { key: "clip", id: clipId }, h("path", { d: part.layers[0].d })));
    active.forEach((x, i) =>
      kids.push(h("path", { key: `h${i}`, d: part.regions![x.muscle], fill: x.color, opacity: x.o, clipPath: `url(#${clipId})`, style: { mixBlendMode: "multiply" } })),
    );
  }
  return h("g", { key, transform }, ...kids);
};

// 0 while the upper arm is below horizontal, -> 1 when it points straight up (abduction 90 -> 170 degrees)
const overhead = (b: FBone, sd: "L" | "R") => {
  const a = sd === "R" ? b.angle : 180 - b.angle;
  const n = ((a % 360) + 540) % 360 - 180; // (-180, 180]
  const abd = 90 - n;
  return Math.max(0, Math.min(1, (abd - 90) / 80)) * Math.min(1, b.scale * 1.5);
};
const limbT = (b: FBone, mirrorX: boolean) => `translate(${f3(b.from[0])},${f3(b.from[1])}) rotate(${f3(b.angle - 90)})${mirrorX ? " scale(-1,1)" : ""}`;
const uprightT = (at: V, angle: number) => `translate(${f3(at[0])},${f3(at[1])}) rotate(${f3(angle + 90)})`;

export const sampleFront = (id: string, f: number, o: { repFrames?: number; phase?: number; freezeAt?: number } = {}): FrontFrame => {
  const ex = FRONT_EXERCISES[id] ?? FRONT_EXERCISES.idleFront;
  const n = o.repFrames ?? ex.repFrames;
  const p = o.freezeAt ?? (((f / n + (o.phase ?? 0)) % 1) + 1) % 1;
  return ex.sample(p);
};

export const FrontRigSvg: React.FC<{
  exercise: string; palette?: "color" | "mono"; repFrames?: number; phase?: number; freezeAt?: number; hl?: FrontHl[];
  showProps?: boolean; floor?: boolean; f: number; aspect?: number;
}> = ({ exercise, palette = "color", repFrames, phase, freezeAt, hl = [], showProps = true, floor = false, f, aspect = 0.75 }) => {
  const uid = React.useId().replace(/:/g, "");
  const ex = FRONT_EXERCISES[exercise] ?? FRONT_EXERCISES.idleFront;
  const fr = sampleFront(exercise, f, { repFrames, phase, freezeAt });
  const s: FrontSolved = solveFront(fr.pose);
  const pal = PALETTES[palette];
  const { cx, cy, h: H } = ex.frame;
  const W = H * aspect;
  let n = 0;
  const part = (p: LimbPart, t: string, side: "L" | "R" | "C", mode: Mode = "full") => PartG(`p${n}`, p, t, pal, hl, `${uid}c${n++}`, side, mode);
  const props = (showProps ? fr.props : []).map((p) => (p.kind === "dumbbell3" && p.hand ? { ...p, at: (p.hand === "L" ? s.armL : s.armR).grip } : p));
  const propLayer = (layer: FrontLayer) =>
    props
      .filter((p) => (p.layer ?? "back") === layer)
      .flatMap((p, i) =>
        frontPropShapes(p).map((sh, j) =>
          h("path", { key: `${layer}${i}_${j}`, d: sh.d, transform: sh.transform, fill: sh.fill, opacity: sh.opacity, stroke: sh.stroke || sh.sw ? (sh.stroke ? pal.ink : PROP_COLORS.plateRim) : "none", strokeWidth: sh.sw ?? 0.45, strokeLinejoin: "round" }),
        ),
      );
  // a chain of limb segments: outline pass, fills, edge re-ink (joints stay seamless, silhouettes stay inked)
  type Seg = [LimbPart, string, "L" | "R"];
  const chain = (segs: Seg[]) => [
    ...segs.map(([p, t, sd]) => part(p, t, sd, "contour")),
    ...segs.map(([p, t, sd]) => part(p, t, sd, "body")),
    ...segs.map(([p, t, sd]) => part(p, t, sd, "edges")),
  ];
  const sides = ["L", "R"] as const;
  const legBones = (sd: "L" | "R") => (sd === "L" ? s.legL : s.legR);
  const legsNodes = () => [
    ...chain(sides.flatMap((sd): Seg[] => {
      const b = legBones(sd);
      return [[thighF(b[0].scale), limbT(b[0], sd === "L"), sd], [shinF(b[1].scale), limbT(b[1], sd === "L"), sd]];
    })),
    ...sides.map((sd) => {
      const b = legBones(sd);
      return part(footF, `translate(${f3(b[1].to[0])},${f3(b[1].to[1])})${sd === "L" ? " scale(-1,1)" : ""}`, sd);
    }),
  ];
  const body = [
    part(torsoF(s.shrug[0], s.shrug[1], s.flare, s.torsoScale), `translate(${f3(s.pelvis[0])},${f3(s.pelvis[1])}) rotate(${f3(s.bend)})`, "C"),
    part(neckF, uprightT(s.neck.from, s.neck.angle), "C"),
    part(headF(s.face), uprightT(s.head.from, s.head.angle), "C"),
  ];
  const arm = (side: "L" | "R") => (side === "L" ? s.armL : s.armR);
  const children: React.ReactNode[] = [
    floor ? h(Prop, { key: "floor", p: { kind: "floor" }, ink: pal.ink }) : null,
    ...propLayer("back"),
    ...(s.legsFront ? [] : legsNodes()),
    ...body,
    ...(s.legsFront ? legsNodes() : []),
    ...propLayer("mid"),
    ...chain([
      ...sides.map((sd): Seg => [upperArmF(arm(sd).bones[0].scale, s.flex, overhead(arm(sd).bones[0], sd)), limbT(arm(sd).bones[0], sd === "L"), sd]),
      ...sides.map((sd): Seg => [forearmF(arm(sd).bones[1].scale), limbT(arm(sd).bones[1], sd === "L"), sd]),
    ]),
    ...propLayer("hands"),
    ...sides.map((sd) => part(handF(arm(sd).hand, arm(sd).bones[2].scale), limbT(arm(sd).bones[2], sd === "L"), sd)),
    ...propLayer("front"),
  ];
  return h("svg", { viewBox: `${cx - W / 2} ${cy - H / 2} ${W} ${H}`, style: { width: "100%", height: "100%", overflow: "visible" } }, ...children);
};
