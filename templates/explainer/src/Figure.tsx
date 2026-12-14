import React from "react";
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Loop, staticFile, useCurrentFrame } from "remotion";
import { C, MUSCLE, T, at, clamp01, ease } from "./spec";
import { ANTON, ANTON_CAP, useLook } from "./Look";
import type { Callout, FigureSpec, Focus, Framing, Highlight } from "./types";
import inkIndex from "../public/ink/ink.json";
import { RigSvg } from "./rig/Rig";

// ---------------------------------------------------------------------------------------------------------------
// PLACEHOLDER character: a procedural front-view anatomy figure (viewBox 400x1000, soles at y 940) so the template
// renders out of the box. Replace it with YOUR OWN illustrated character (kind "image" + per-muscle masks, or kind
// "video" for looped rep animations). Never trace or copy the reference channel's character.
// ---------------------------------------------------------------------------------------------------------------
type Part = { d: string; muscle?: string; hatch?: boolean };
// left half of the body (viewer's left); mirrored for the right half
const HALF: Part[] = [
  { d: "M174,150 Q150,163 118,178 L176,180 Z", muscle: "traps" },
  { d: "M118,176 Q86,182 79,226 Q80,262 99,282 Q116,242 134,198 Z", muscle: "frontDelt", hatch: true },
  { d: "M90,190 Q76,205 79,226 Q80,262 99,282 Q92,240 90,190 Z", muscle: "sideDelt" },
  { d: "M200,184 L134,192 Q112,230 122,262 Q160,284 200,273 Z", muscle: "chest" },
  { d: "M122,262 Q117,302 141,342 L151,300 Q140,281 122,262 Z", muscle: "lats", hatch: true },
  { d: "M151,300 Q138,352 149,412 L171,406 L171,286 Q159,284 151,300 Z", muscle: "obliques", hatch: true },
  { d: "M100,284 Q83,320 89,362 Q104,374 118,362 Q125,320 121,286 Z", muscle: "biceps" },
  { d: "M98,286 Q78,300 76,334 Q76,356 86,366 Q82,320 100,284 Z", muscle: "triceps", hatch: true },
  { d: "M86,370 Q68,420 74,470 L97,474 Q111,420 119,366 Z", muscle: "forearms", hatch: true },
  { d: "M73,474 Q68,500 84,516 Q100,512 98,476 Z" },
  { d: "M134,560 Q116,642 135,732 L167,742 Q189,652 194,575 Z", muscle: "quads", hatch: true },
  { d: "M137,742 Q130,752 138,762 L168,762 Q172,750 167,742 Z" },
  { d: "M138,764 Q123,832 145,902 L169,902 Q178,832 168,764 Z", muscle: "calves", hatch: true },
  { d: "M145,902 L169,902 L176,938 L132,940 Z" },
];
const ABS: Part[] = [285, 325, 365].flatMap((y) => [
  { d: `M173,${y} h24 v34 q0,4 -4,4 h-16 q-4,0 -4,-4 Z`, muscle: "abs" },
  { d: `M203,${y} h24 v34 q0,4 -4,4 h-16 q-4,0 -4,-4 Z`, muscle: "abs" },
]);
const TORSO = "M174,168 L118,178 L120,262 L148,300 L142,422 L258,422 L252,300 L280,262 L282,178 L226,168 Z";
const SHORTS = "M142,418 L258,418 L274,562 L208,577 L200,522 L192,577 L126,562 Z";
// muscle -> y range in the viewBox, for the bottom-up wipe
const BOX: Record<string, [number, number]> = {
  traps: [150, 182], frontDelt: [176, 284], sideDelt: [188, 284], chest: [184, 284], lats: [260, 344], obliques: [282, 414],
  biceps: [282, 376], triceps: [282, 368], forearms: [364, 476], abs: [284, 404], quads: [558, 744], calves: [762, 904],
};

const [O0, O1, ON] = T.fillOpacity;
const fillOpacity = (f: number, h: Highlight) => h.opacity ?? O0 + (O1 - O0) * Math.min(1, Math.max(0, f - h.at) / ON);
const fillAmount = (f: number, h: Highlight) => {
  if (f < h.at) return 0;
  let a = at(T.fillWipe, f - h.at);
  if (h.out !== undefined && f >= h.out) a *= Math.max(0, 1 - (f - h.out) / 3);
  return a;
};

const parts = (m: string) => [...HALF, ...ABS].filter((p) => p.muscle === m);

const SvgFigure: React.FC<{ highlights: Highlight[]; f: number }> = ({ highlights, f }) => {
  const stroke = { stroke: C.ink, strokeWidth: 3, strokeLinejoin: "round" as const };
  const half = (
    <>
      {HALF.map((p, i) => (
        <path key={i} d={p.d} fill={C.skin} {...stroke} />
      ))}
      {HALF.filter((p) => p.hatch).map((p, i) => (
        <path key={`h${i}`} d={p.d} fill="url(#hatch)" opacity={0.55} />
      ))}
    </>
  );
  const mirror = (node: React.ReactNode, key: string) => (
    <g key={key} transform="translate(400,0) scale(-1,1)">{node}</g>
  );
  return (
    <svg viewBox="0 0 400 1000" style={{ height: "100%", overflow: "visible" }}>
      <defs>
        <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
          <line x1="0" y1="0" x2="0" y2="6" stroke={C.hatch} strokeWidth="1.2" />
        </pattern>
        <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      {/* neck, torso, head */}
      <path d="M178,128 L222,128 L228,172 L172,172 Z" fill={C.skinShade} {...stroke} />
      <path d={TORSO} fill={C.skin} {...stroke} />
      {half}
      {mirror(half, "m")}
      {ABS.map((p, i) => (
        <path key={`a${i}`} d={p.d} fill={C.skin} {...stroke} />
      ))}
      <path d="M173,406 L227,406 L214,452 L186,452 Z" fill={C.skin} {...stroke} />
      <path d={SHORTS} fill={C.shorts} {...stroke} />
      <path d="M142,418 L258,418 L260,436 L140,436 Z" fill={C.shortsBand} {...stroke} />
      <ellipse cx="200" cy="80" rx="44" ry="56" fill={C.skin} {...stroke} />
      <path d="M156,74 Q158,18 202,20 Q246,20 246,74 Q236,48 202,46 Q168,48 156,74 Z" fill={C.hair} {...stroke} />
      {/* highlights: translucent colour multiplied over the drawing so the hatching stays visible */}
      {highlights.map((h, i) => {
        const a = fillAmount(f, h);
        if (a <= 0) return null;
        const col = h.color ?? MUSCLE[h.muscle] ?? C.info;
        const [y0, y1] = BOX[h.muscle] ?? [0, 1000];
        const ps = parts(h.muscle);
        const sides = (node: React.ReactNode) =>
          h.side === "R" ? mirror(node, "r") : h.side === "L" ? node : (<>{node}{h.muscle !== "abs" && mirror(node, "r")}</>);
        if (h.mode === "trace") {
          const draw = Math.min(1, (f - h.at) / 10);
          return (
            <g key={i} filter="url(#glow)" opacity={a}>
              {sides(ps.map((p, j) => (
                <path key={j} d={p.d} fill="none" stroke={col} strokeWidth={5} pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
              )))}
            </g>
          );
        }
        const top = y1 - (y1 - y0) * a;
        const flash = f - h.at < T.fillFlash ? 1 - (f - h.at) / T.fillFlash : 0;
        return (
          <g key={i}>
            <clipPath id={`clip${i}`}>
              <rect x="0" y={top} width="400" height={y1 - top + 2} />
            </clipPath>
            <g clipPath={`url(#clip${i})`} style={{ mixBlendMode: "multiply" }} opacity={fillOpacity(f, h)}>
              {sides(ps.map((p, j) => <path key={j} d={p.d} fill={col} />))}
            </g>
            {flash > 0 && <circle cx={h.side === "R" ? 300 : 110} cy={y1} r={18} fill="#fff" opacity={flash} filter="url(#glow)" />}
          </g>
        );
      })}
    </svg>
  );
};

// ---------------------------------------------------------------------------------------------------------------
// Image figures: your own illustration + per-muscle alpha masks, framing presets, glow fills and callouts.
// Anchors / boxes / bbox come from ink.json (templates/scripts/mask_anchors.py), looked up by src.
// ---------------------------------------------------------------------------------------------------------------
type InkEntry = { src: string; aspect?: number; bbox?: number[]; anchors?: Record<string, number[]>; boxes?: Record<string, number[]>; blobs?: Record<string, number[][]> };
const BY_SRC: Record<string, InkEntry> = Object.fromEntries(
  Object.values(inkIndex as unknown as Record<string, InkEntry>).map((e) => [e.src, e]),
);
type ImgSpec = Extract<FigureSpec, { kind: "image" }>;

// image fills: denser than the svg placeholder (0.85 -> 0.95 multiply) plus a blurred screen-blend glow
const IMG_FILL: [number, number, number] = [0.85, 0.95, 15];
const imgFillOpacity = (f: number, h: Highlight) => h.opacity ?? IMG_FILL[0] + (IMG_FILL[1] - IMG_FILL[0]) * clamp01((f - h.at) / IMG_FILL[2]);
const pulseAmt = (f: number, h: Highlight) => {
  if (!h.pulse || f < h.at) return 0;
  const k = (f - h.at) % h.pulse;
  return k < 8 ? 1 - k / 8 : 0;
};

const maskStyle = (m: string): React.CSSProperties => ({
  position: "absolute", inset: 0, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: "100% 100%", maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
});

const ImageLayer: React.FC<{ src: string; masks: Record<string, string>; highlights: Highlight[]; f: number; opacity?: number; blurPx: number }> = ({ src, masks, highlights, f, opacity = 1, blurPx }) => (
  <div style={{ position: "absolute", inset: 0, opacity }}>
    <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "fill" }} />
    {highlights.map((h, i) => {
      const a = fillAmount(f, h);
      if (a <= 0 || !masks[h.muscle]) return null;
      const m = `url(${staticFile(masks[h.muscle])})`;
      const col = h.color ?? MUSCLE[h.muscle] ?? C.info;
      const clip = `inset(${(1 - a) * 100}% 0 0 0)`;
      const p = pulseAmt(f, h);
      const glow = (h.glow ?? 0.6) * (1 + 0.8 * p) * Math.min(1, a * 1.5);
      return (
        <React.Fragment key={i}>
          <div style={{ ...maskStyle(m), background: col, mixBlendMode: "multiply", opacity: Math.min(1, imgFillOpacity(f, h) + 0.05 * p), clipPath: clip }} />
          {glow > 0 && (
            <div style={{ position: "absolute", inset: 0, filter: `blur(${blurPx}px)`, mixBlendMode: "screen", opacity: Math.min(1, glow), clipPath: clip }}>
              <div style={{ ...maskStyle(m), background: col }} />
            </div>
          )}
        </React.Fragment>
      );
    })}
  </div>
);

// ---- framing ----
type FrameState = { frame: Framing; focus?: Focus; focusAt?: [number, number]; zoom?: number };
type Layout = { hs: number; left: number; top: number; aspect: number }; // image box height / position in screen px
type LookT = ReturnType<typeof useLook>;
const SHOULDERS = ["frontDelt", "sideDelt", "rearDelt", "traps"];

const focusPoint = (e: InkEntry | undefined, focus: Focus | undefined, blob?: number): [number, number] | undefined => {
  if (Array.isArray(focus)) return focus;
  if (!focus || !e) return undefined;
  if (blob !== undefined && e.blobs?.[focus]?.[blob]) return e.blobs[focus][blob].slice(0, 2) as [number, number];
  const a = e.anchors?.[focus];
  return a ? [a[0], a[1]] : undefined;
};

const layoutFor = (spec: ImgSpec, e: InkEntry | undefined, st: FrameState, L: LookT): Layout => {
  const { W, H } = L;
  const aspect = spec.aspect ?? e?.aspect ?? 16 / 9;
  const fullHs = (spec.h ?? 0.9) * L.figH * H;
  const bbox = e?.bbox ?? [0, 0, 1, 1];
  const defFocus = st.frame === "ecu" ? spec.highlights?.[0]?.muscle ?? spec.callouts?.[0]?.mask : undefined;
  const fp = focusPoint(e, st.focus ?? defFocus) ?? [(bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2];
  // place image point fp at screen point (sx, sy) with box height hs
  const put = (hs: number, sx: number, sy: number): Layout => ({ hs, aspect, left: sx - fp[0] * hs * aspect, top: sy - fp[1] * hs });
  let out: Layout;
  if (st.frame === "full") {
    const x = spec.x ?? 0.5, y = spec.y ?? (L.vertical ? 0.42 : 0.5);
    out = { hs: fullHs, aspect, left: x * W - (fullHs * aspect) / 2, top: y * H - fullHs / 2 };
    if (st.focusAt) out = put(fullHs, st.focusAt[0] * W, st.focusAt[1] * H);
  } else if (st.frame === "ecu") {
    const name = typeof (st.focus ?? defFocus) === "string" ? ((st.focus ?? defFocus) as string) : undefined;
    const b = name ? e?.boxes?.[name] : undefined;
    let hs = fullHs * 3.5;
    if (b) {
      hs = (0.4 * H) / Math.max(b[3] - b[1], 0.02);
      hs = Math.min(hs, (0.6 * W) / Math.max((b[2] - b[0]) * aspect, 0.01));
    }
    hs = Math.min(hs, 8 * H);
    const at = st.focusAt ?? [0.5, 0.5];
    out = put(hs, at[0] * W, at[1] * H);
  } else {
    // cu / waist from the head-top (drawing bbox top) to shoulder-line (delt anchors) distance d:
    // waist = head top at 5 % H, 2.1 d below it (hips) at the bottom edge; cu = head top at 4 % H, 1.5 d (mid-chest) at the bottom
    const ys = SHOULDERS.map((m) => e?.anchors?.[m]?.[1]).filter((v): v is number => v !== undefined);
    const vt = bbox[1];
    const d = ys.length ? ys.reduce((a, b) => a + b, 0) / ys.length - vt : 0;
    const cu = st.frame === "cu";
    if (d > 0.04) {
      const ya = cu ? 0.04 : 0.05;
      const hs = ((1 - ya) * H) / ((cu ? 1.5 : 2.1) * d);
      const sx = (st.focusAt?.[0] ?? 0.5) * W;
      out = st.focusAt ? put(hs, sx, st.focusAt[1] * H) : { hs, aspect, left: sx - fp[0] * hs * aspect, top: ya * H - vt * hs };
    } else {
      const at = st.focusAt ?? [0.5, 0.5];
      out = put(fullHs * (cu ? 2.4 : 1.6), at[0] * W, at[1] * H);
    }
  }
  const z = st.zoom ?? 1;
  if (z !== 1) {
    const px = out.left + fp[0] * out.hs * aspect, py = out.top + fp[1] * out.hs;
    out = { hs: out.hs * z, aspect, left: px - (px - out.left) * z, top: py - (py - out.top) * z };
  }
  return out;
};

const lerpL = (a: Layout, b: Layout, t: number): Layout => ({
  hs: a.hs + (b.hs - a.hs) * t, left: a.left + (b.left - a.left) * t, top: a.top + (b.top - a.top) * t, aspect: b.aspect,
});

const useLayout = (spec: ImgSpec, e: InkEntry | undefined, f: number, L: LookT): Layout => {
  let st: FrameState = { frame: spec.frame ?? "full", focus: spec.focus, focusAt: spec.focusAt, zoom: spec.zoom };
  const moves = spec.moves ?? (spec.frameTo || spec.focusTo
    ? [{ at: spec.frameAt ?? 0, frame: spec.frameTo, focus: spec.focusTo, dur: spec.frameDur }] : []);
  let cur = layoutFor(spec, e, st, L);
  for (const m of [...moves].sort((a, b) => a.at - b.at)) {
    if (f < m.at) break;
    const next: FrameState = {
      frame: m.frame ?? st.frame, focus: m.focus ?? st.focus, zoom: m.zoom ?? st.zoom,
      focusAt: m.focusAt ?? (m.frame && m.frame !== st.frame ? undefined : st.focusAt),
    };
    const to = layoutFor(spec, e, next, L);
    cur = lerpL(cur, to, ease.inOutSine(clamp01((f - m.at) / (m.dur ?? 16))));
    st = next;
  }
  return cur;
};

// ---- 2-pose swap: 10-12 f eased crossfade (hold each pose >= 8 f) with a +2 % scale bump ----
const swapState = (spec: ImgSpec, f: number) => {
  if (!spec.alt || !spec.swap) return { altO: 0, bump: 0 };
  let t: number; // 0..1 progress of the current crossfade, or -1 when holding
  let altO: number;
  if (spec.once) {
    const X = 10, s0 = spec.swap - 4;
    t = f < s0 || f > s0 + X ? -1 : (f - s0) / X;
    altO = ease.inOutSine(clamp01((f - s0) / X));
  } else {
    const X = Math.max(3, Math.min(12, spec.swap - 8));
    const k = Math.max(0, f - (spec.swapFrom ?? 0)) % (2 * spec.swap);
    if (k >= spec.swap - X && k < spec.swap) { t = (k - spec.swap + X) / X; altO = ease.inOutSine(t); }
    else if (k >= 2 * spec.swap - X) { t = (k - 2 * spec.swap + X) / X; altO = 1 - ease.inOutSine(t); }
    else { t = -1; altO = k < spec.swap ? 0 : 1; }
  }
  return { altO, bump: t < 0 ? 0 : Math.sin(Math.PI * t) };
};

// ---- callouts: ring (4.5 % H, pops in 3 f, pulses every 30 f) + leader (draws in 3 f) + pill (6.5 % H, grows 4 f) ----
const RING_POP = [0, 1.25, 1];
const PILL_GROW = [0.6, 0.88, 0.97, 1.0];

type CalloutGeom = { s: number; x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; pillH: number };
const calloutGeom = (c: Callout, x: number, y: number, body: [number, number], L: LookT, avoid: CalloutGeom[]): CalloutGeom => {
  const bodyX = (body[0] + body[1]) / 2;
  const { W, H } = L;
  const R = 0.0225 * H, pillH = 0.065 * H, font = (0.032 * H) / ANTON_CAP, pad = pillH * 0.38;
  const pillW = c.text.length * font * 0.5 + 2 * pad;
  const diag = 0.05 * H, run = 0.04 * W;
  const fits = (s: number) => { const ex = x + s * (R * 0.7 + diag + run); return s > 0 ? ex + pillW < 0.95 * W : ex - pillW > 0.05 * W; };
  let s = c.side === "left" ? -1 : c.side === "right" ? 1 : Math.abs(x - bodyX) < 0.02 * W ? (x < W / 2 ? 1 : -1) : x >= bodyX ? 1 : -1;
  if ((c.side ?? "auto") === "auto" && !fits(s) && fits(-s)) s = -s;
  const up = y - R * 0.7 - diag > 0.1 * H ? -1 : 1; // go down when too close to the top
  const x0 = x + s * R * 0.7, y0 = y + up * R * 0.7;
  let dy = diag;
  // keep clear of a visible pill on the same side: lengthen the diagonal until the pills are 1.25 pill heights apart
  for (const g of avoid) {
    if (g.s !== s) continue;
    const yy = y0 + up * dy;
    if (Math.abs(yy - g.y2) < 1.25 * pillH) {
      const target = up < 0 ? Math.min(yy, g.y2 - 1.25 * pillH) : Math.max(yy, g.y2 + 1.25 * pillH);
      const alt = up < 0 ? g.y2 + 1.25 * pillH : g.y2 - 1.25 * pillH; // or pass on the other side of it
      const pick = Math.abs(target - y0) <= Math.abs(alt - y0) * 1.5 ? target : alt;
      dy = Math.max(diag * 0.4, Math.abs(pick - y0));
      if ((pick - y0) * up < 0) dy = -dy;
    }
  }
  const x1 = x0 + s * Math.abs(dy), y1 = y0 + up * dy;
  // land the pill outside the drawing's silhouette box when that stays short (<= 30 % W) and in frame
  let r = run;
  const edge = s > 0 ? body[1] + 0.015 * W : body[0] - 0.015 * W;
  const need = (edge - x1) * s;
  if (need > r && need <= 0.3 * W && (s > 0 ? edge + pillW < 0.95 * W : edge - pillW > 0.05 * W)) r = need;
  return { s, x0, y0, x1, y1, x2: x1 + s * r, y2: y1, pillH };
};

const CalloutView: React.FC<{ c: Callout; f: number; end: number; x: number; y: number; g: CalloutGeom; L: LookT }> = ({ c, f, end, x, y, g, L }) => {
  const { W, H } = L;
  const k = f - c.at;
  if (k < 0 || f >= end + 4) return null;
  const fade = f >= end ? 1 - (f - end) / 4 : 1;
  const col = c.color ?? MUSCLE[c.mask] ?? C.info;
  const R = 0.0225 * H, sw = 0.005 * H;
  const { s, x0, y0, x1, y1, x2, y2, pillH } = g;
  const font = (0.032 * H) / ANTON_CAP, pad = pillH * 0.38;
  const lead = clamp01((k - 2) / 3); // leader draws over frames 2-5
  const seg1 = Math.min(1, lead * 2), seg2 = clamp01(lead * 2 - 1);
  const pulseK = k >= 30 ? (k - 30) % 30 : -1;
  const ringS = at(RING_POP, k);
  const glow = `drop-shadow(0 0 ${6 * L.u}px ${col})`;
  const grow = k >= 5 ? at(PILL_GROW, k - 5) : 0;
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade, pointerEvents: "none" }}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", filter: glow }}>
        <g transform={`translate(${x},${y}) scale(${ringS})`}>
          <circle r={R - sw / 2} fill="none" stroke={col} strokeWidth={sw} />
          <circle r={0.004 * H} fill="#0a0a10" stroke={col} strokeWidth={sw * 0.4} />
        </g>
        {pulseK >= 0 && pulseK < 12 && (
          <circle cx={x} cy={y} r={(R - sw / 2) * (1 + 1.2 * ease.outQuad(pulseK / 12))} fill="none" stroke={col} strokeWidth={sw * 0.6} opacity={0.8 * (1 - pulseK / 12)} />
        )}
        {seg1 > 0 && <line x1={x0} y1={y0} x2={x0 + (x1 - x0) * seg1} y2={y0 + (y1 - y0) * seg1} stroke={col} strokeWidth={0.003 * H} strokeLinecap="round" />}
        {seg2 > 0 && <line x1={x1} y1={y1} x2={x1 + (x2 - x1) * seg2} y2={y2} stroke={col} strokeWidth={0.003 * H} strokeLinecap="round" />}
      </svg>
      {grow > 0 && (
        <div style={{
          position: "absolute", top: y2 - pillH / 2, height: pillH, ...(s > 0 ? { left: x2 } : { right: W - x2 }),
          transform: `scaleX(${grow})`, transformOrigin: s > 0 ? "left center" : "right center",
          background: col, borderRadius: pillH / 2, border: `${2 * L.u}px solid #fff`, boxShadow: `0 0 ${12 * L.u}px ${col}`,
          padding: `0 ${pad}px`, display: "flex", alignItems: "center", whiteSpace: "nowrap",
          fontFamily: ANTON, fontSize: font, lineHeight: 1, color: "#000", textTransform: "uppercase",
        }}>{c.text}</div>
      )}
    </div>
  );
};

// at most 2 callouts at once: the 3rd one ends the oldest
const calloutEnds = (cs: Callout[]) => {
  const sorted = [...cs].sort((a, b) => a.at - b.at);
  return sorted.map((c, i) => ({ c, end: Math.min(c.at + (c.dur ?? 90), sorted[i + 2]?.at ?? Infinity) }));
};

const ImageFigure: React.FC<{ spec: ImgSpec; f: number }> = ({ spec, f }) => {
  const L = useLook();
  const e = BY_SRC[spec.src];
  const eAlt = spec.alt ? BY_SRC[spec.alt.src] : undefined;
  const callouts = spec.callouts ?? [];
  // a callout lights its muscle on the ring frame unless a highlight of that muscle already exists by then
  const hl = [...(spec.highlights ?? [])];
  for (const c of callouts)
    if (c.fill !== false && !hl.some((h) => h.muscle === c.mask && h.at <= c.at))
      hl.push({ muscle: c.mask, at: c.at, color: c.color, pulse: 30 });
  const { altO, bump } = swapState(spec, f);
  const lay = useLayout(spec, e, f, L);
  const bw = lay.hs * lay.aspect;
  const blurPx = 0.025 * L.H;
  if (spec.cover && !spec.frame) {
    return (
      <AbsoluteFill>
        {altO < 1 && <ImageLayer src={spec.src} masks={spec.masks} highlights={hl} f={f} opacity={1 - altO} blurPx={blurPx} />}
        {spec.alt && altO > 0 && <ImageLayer src={spec.alt.src} masks={spec.alt.masks} highlights={hl} f={f} opacity={altO} blurPx={blurPx} />}
      </AbsoluteFill>
    );
  }
  const toScreen = (p: [number, number]) => [lay.left + p[0] * bw, lay.top + p[1] * lay.hs] as const;
  const bb = e?.bbox ?? [0, 0, 1, 1];
  const body: [number, number] = [toScreen([bb[0], 0])[0], toScreen([bb[2], 0])[0]];
  const s = 1 + 0.02 * bump;
  const cx = lay.left + bw / 2, cy = lay.top + lay.hs / 2;
  return (
    <AbsoluteFill style={{ transform: s !== 1 ? `translate(${cx}px,${cy}px) scale(${s}) translate(${-cx}px,${-cy}px)` : undefined, transformOrigin: "0 0" }}>
      <div style={{ position: "absolute", left: lay.left, top: lay.top, width: bw, height: lay.hs }}>
        {altO < 1 && <ImageLayer src={spec.src} masks={spec.masks} highlights={hl} f={f} opacity={1 - altO} blurPx={blurPx} />}
        {spec.alt && altO > 0 && <ImageLayer src={spec.alt.src} masks={spec.alt.masks} highlights={hl} f={f} opacity={altO} blurPx={blurPx} />}
      </div>
      {(() => {
        const placed: { g: CalloutGeom; end: number; at: number }[] = [];
        return calloutEnds(callouts).map(({ c, end }, i) => {
          const p0 = focusPoint(e, c.mask, c.blob);
          if (!p0) return null;
          const p1 = focusPoint(eAlt, c.mask, c.blob) ?? p0;
          const [x, y] = toScreen([p0[0] + (p1[0] - p0[0]) * altO, p0[1] + (p1[1] - p0[1]) * altO]);
          // avoid pills that are still up when this one appears
          const g = calloutGeom(c, x, y, body, L, placed.filter((q) => q.at <= c.at && q.end + 4 > c.at).map((q) => q.g));
          placed.push({ g, end, at: c.at });
          return <CalloutView key={i} c={c} f={f} end={end} x={x} y={y} g={g} L={L} />;
        });
      })()}
    </AbsoluteFill>
  );
};

export const Figure: React.FC<{ spec: FigureSpec }> = ({ spec }) => {
  const f = useCurrentFrame();
  const L = useLook();
  if (spec.kind === "image") return <ImageFigure spec={spec} f={f} />;
  const h = (spec.h ?? 0.9) * L.figH * L.H;
  const x = spec.x ?? 0.5;
  const y = spec.y ?? (L.vertical ? 0.42 : 0.5);
  const box: React.CSSProperties = { position: "absolute", height: h, left: x * L.W, top: y * L.H - h / 2, transform: "translateX(-50%)",
    ...(spec.kind === "video" ? { aspectRatio: "16 / 9" } : {}) }; // video boxes need a width for the centring
  return (
    <AbsoluteFill>
      <div style={box}>
        {spec.kind === "svg" && <SvgFigure highlights={spec.highlights ?? []} f={f} />}
        {spec.kind === "rig" && (
          <div style={{ height: "100%", aspectRatio: "0.75", transform: spec.flip ? "scaleX(-1)" : undefined }}>
            <RigSvg exercise={spec.exercise} palette={spec.palette} repFrames={spec.repFrames} phase={spec.phase} freezeAt={spec.freezeAt}
              highlights={spec.highlights} showProps={spec.showProps} f={f} />
          </div>
        )}
        {spec.kind === "video" && (spec.once ? (
          // play once from `from`, hold the first frame before and the last frame after
          <Freeze frame={Math.max(0, Math.min(f - (spec.from ?? 0), (spec.loopFrames ?? 60) - 1))}>
            <OffthreadVideo src={staticFile(spec.src)} muted transparent={spec.transparent} style={{ height: "100%" }} />
          </Freeze>
        ) : (
          <Loop durationInFrames={spec.loopFrames ?? 60}>
            <OffthreadVideo src={staticFile(spec.src)} muted transparent={spec.transparent} style={{ height: "100%" }} />
          </Loop>
        ))}
      </div>
    </AbsoluteFill>
  );
};
