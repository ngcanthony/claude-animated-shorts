import React from "react";
import { AbsoluteFill, Freeze, Img, OffthreadVideo, Loop, staticFile, useCurrentFrame } from "remotion";
import { T, at, clamp01, ease } from "./spec";
import { SAFE, useLook } from "./Look";
import type { Callout, FigureSpec, Focus, Framing, Highlight } from "./types";
import artIndex from "../public/meadow/art.json";
import { SANS, SANS_CAP, textWidth, useTheme } from "./Theme";
import { MeadowWash, MeadowCalloutBody } from "./meadow/MFigure";
import { MeadowGuides } from "./meadow/MGuides";

// fill wipe: a highlight fills its muscle over T.fillWipe frames and fades in 3 f after `out`
const fillAmount = (f: number, h: Highlight) => {
  if (f < h.at) return 0;
  let a = at(T.fillWipe, f - h.at);
  if (h.out !== undefined && f >= h.out) a *= Math.max(0, 1 - (f - h.out) / 3);
  return a;
};

// ---------------------------------------------------------------------------------------------------------------
// Image figures: painted character stills + per-muscle alpha masks, framing presets, watercolour fills and callouts.
// Anchors / boxes / bbox come from public/meadow/art.json (templates/scripts/mask_anchors.py), looked up by src.
// ---------------------------------------------------------------------------------------------------------------
type ArtEntry = { src: string; masks?: Record<string, string>; aspect?: number; bbox?: number[]; anchors?: Record<string, number[]>; boxes?: Record<string, number[]>; blobs?: Record<string, number[][]> };
const BY_SRC: Record<string, ArtEntry> = Object.fromEntries(
  Object.values(artIndex as unknown as Record<string, ArtEntry>).map((e) => [e.src, e]),
);
// art indexed elsewhere can register here so framing / callout anchors resolve by src
export const registerArt = (index: Record<string, ArtEntry>) => { for (const e of Object.values(index)) if (e?.src) BY_SRC[e.src] = e; };
export type { ArtEntry };
type ImgSpec = Extract<FigureSpec, { kind: "image" }>;

// wash opacity: 0.85 -> 0.95 over 15 f
const IMG_FILL: [number, number, number] = [0.85, 0.95, 15];
const imgFillOpacity = (f: number, h: Highlight) => h.opacity ?? IMG_FILL[0] + (IMG_FILL[1] - IMG_FILL[0]) * clamp01((f - h.at) / IMG_FILL[2]);
type LayerProps = { src: string; masks: Record<string, string>; highlights: Highlight[]; f: number; opacity?: number; blurPx: number };
// watercolour washes: feathered, granulated, bleeding past the edge, with a breathing glow
const ImageLayer: React.FC<LayerProps> = (props) => {
  const th = useTheme();
  const { src, masks, highlights, f, opacity = 1, blurPx } = props;
  return (
    <div style={{ position: "absolute", inset: 0, opacity }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "fill" }} />
      {/* masks are drawn as CSS masks, which Remotion does not wait for: load each through <Img> (holds the frame until
          decoded), or a worker's first frame can paint the wash before its mask exists and flood the whole figure */}
      {[...new Set(highlights.map((h) => masks[h.muscle]).filter(Boolean))].map((m) => (
        <Img key={m} src={staticFile(m)} style={{ position: "absolute", width: 1, height: 1, opacity: 0, pointerEvents: "none" }} />
      ))}
      {highlights.map((h, i) => {
        const a = fillAmount(f, h);
        if (a <= 0 || !masks[h.muscle]) return null;
        return <MeadowWash key={i} mask={`url(${staticFile(masks[h.muscle])})`} col={th.c(h.color ?? th.muscle(h.muscle))} a={a}
          op={Math.min(1, imgFillOpacity(f, h))} f={f} h={h} blurPx={blurPx} />;
      })}
    </div>
  );
};
// ---- framing ----
type FrameState = { frame: Framing; focus?: Focus; focusAt?: [number, number]; zoom?: number };
type Layout = { hs: number; left: number; top: number; aspect: number }; // image box height / position in screen px
type LookT = ReturnType<typeof useLook>;
const SHOULDERS = ["frontDelt", "sideDelt", "rearDelt", "traps"];

const focusPoint = (e: ArtEntry | undefined, focus: Focus | undefined, blob?: number): [number, number] | undefined => {
  if (Array.isArray(focus)) return focus;
  if (!focus || !e) return undefined;
  if (blob !== undefined && e.blobs?.[focus]?.[blob]) return e.blobs[focus][blob].slice(0, 2) as [number, number];
  const a = e.anchors?.[focus];
  return a ? [a[0], a[1]] : undefined;
};

const layoutFor = (spec: ImgSpec, e: ArtEntry | undefined, st: FrameState, L: LookT): Layout => {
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
      const ya = cu ? L.headTop.cu : L.headTop.waist;
      // landscape: the cut line (hips / mid-chest) is the bottom edge. Portrait: the figure is sized like landscape
      // and simply runs past the bottom edge (measured: cut at mid-thigh, shoulders ~95-100 % W)
      let hs = ((L.vertical ? 1 - ya * 0.35 : 1 - ya) * H) / ((cu ? 1.5 : 2.1) * d);
      // portrait: the drawing's width (shoulders / arms) fills at most ~100 % W (cu 115 %): wider means shrink
      if (L.vertical) hs = Math.min(hs, ((cu ? 1.15 : 1.0) * W) / Math.max(0.05, (bbox[2] - bbox[0]) * aspect));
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

const useLayout = (spec: ImgSpec, e: ArtEntry | undefined, f: number, L: LookT): Layout => {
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

// ---- callouts: ring (4.5 % H) + leader + tag (6.5 % H); geometry here, drawing in meadow/MFigure.tsx ----

export type CalloutGeom = { s: number; x0: number; y0: number; x1: number; y1: number; x2: number; y2: number; pillH: number };
const calloutGeom = (c: Callout, x: number, y: number, body: [number, number], L: LookT, avoid: CalloutGeom[]): CalloutGeom => {
  const bodyX = (body[0] + body[1]) / 2;
  const { W, H } = L;
  const R = 0.0225 * H, pillH = 0.065 * H, m = SAFE * Math.min(W, H);
  // the tag as meadow/MFigure.tsx draws it: Barlow Condensed 800 at cap 3 % H, plus its pointed end
  const pillW = textWidth(c.text.toUpperCase(), SANS, (0.03 * H) / SANS_CAP, 800) + pillH * 1.25 + 0.01 * W;
  const diag = 0.05 * H, run = 0.04 * W;
  const fits = (s: number) => { const ex = x + s * (R * 0.7 + diag + run); return s > 0 ? ex + pillW < W - m : ex - pillW > m; };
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
  if (need > r && need <= 0.3 * W && (s > 0 ? edge + pillW < W - m : edge - pillW > m)) r = need;
  // last resort: pull the tag back inside the safe area (the leader shortens, the tag never leaves the frame)
  let x2 = x1 + s * r;
  if (s > 0 && x2 + pillW > W - m) x2 = W - m - pillW;
  if (s < 0 && x2 - pillW < m) x2 = m + pillW;
  const y2 = Math.min(H - m - pillH / 2, Math.max(m + pillH / 2, y1));
  return { s, x0, y0, x1, y1: y2, x2, y2, pillH };
};

type CalloutProps = { c: Callout; f: number; end: number; x: number; y: number; g: CalloutGeom; L: LookT };
// soft glowing light ring + hand-drawn leader + small parchment tag
const CalloutView: React.FC<CalloutProps> = (props) => {
  const th = useTheme();
  const { c, f, end } = props;
  const k = f - c.at;
  if (k < 0 || f >= end + 4) return null;
  return <MeadowCalloutBody {...props} k={k} fade={f >= end ? 1 - (f - end) / 4 : 1} col={th.c(c.color ?? th.muscle(c.mask))} />;
};
// at most 2 callouts at once: the 3rd one ends the oldest
const calloutEnds = (cs: Callout[]) => {
  const sorted = [...cs].sort((a, b) => a.at - b.at);
  return sorted.map((c, i) => ({ c, end: Math.min(c.at + (c.dur ?? 90), sorted[i + 2]?.at ?? Infinity) }));
};

// ---- pose flipbook: the current pose, crossfading in over xf frames on top of the one before ----
const seqLayers = (spec: ImgSpec, f: number) => {
  const { srcs, at, xf = 4 } = spec.seq!;
  let k = 0;
  while (k + 1 < srcs.length && f >= at[k + 1]) k++;
  const t = k === 0 ? 1 : ease.inOutSine(clamp01((f - at[k]) / xf));
  return t < 1 ? [{ src: srcs[k - 1], o: 1 }, { src: srcs[k], o: t }] : [{ src: srcs[k], o: 1 }];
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
        {spec.seq ? seqLayers(spec, f).map(({ src, o }) => <ImageLayer key={src} src={src} masks={{}} highlights={[]} f={f} opacity={o} blurPx={blurPx} />) : <>
        {altO < 1 && <ImageLayer src={spec.src} masks={spec.masks} highlights={hl} f={f} opacity={1 - altO} blurPx={blurPx} />}
        {spec.alt && altO > 0 && <ImageLayer src={spec.alt.src} masks={spec.alt.masks} highlights={hl} f={f} opacity={altO} blurPx={blurPx} />}
        </>}
      </div>
      {spec.guides?.length ? <MeadowGuides guides={spec.guides} f={f} S={(p) => [...toScreen(p)] as [number, number]} L={L} /> : null}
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
