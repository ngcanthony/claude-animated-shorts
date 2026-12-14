import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { C, T, at, clamp01, ease } from "./spec";
import { ANTON, ANTON_CAP, useLook } from "./Look";
import type { Overlay, PropOverlay } from "./types";
import { Prop, PROP_TYPES } from "./Props";

const TONE = { bad: C.bad, good: C.good, info: C.info, time: C.time } as const;
const GLYPH = { bad: "✕ ", good: "✓ ", info: "", time: "◷ " } as const;

const life = (f: number, a: number, out: number | undefined, fade: number) =>
  f < a ? 0 : out === undefined || f < out ? 1 : clamp01(1 - (f - out) / fade);

// Labels / pills without `out` leave after AUTO_OUT frames (or `dur`): density cap, one idea at a time.
const AUTO_OUT = 90;
const outOf = (o: { at: number; out?: number; dur?: number }) => o.out ?? o.at + (o.dur ?? AUTO_OUT);
// Tail after landing: one glow pulse (x1 -> 1.8 -> 1 over 12 f), then an idle float of +-1.5 px on a 90 f sine
// (phase-offset per item). Warnings ("bad" pills, X stamps) pulse every 10 f.
const tail = (k: number, land: number, seed: number) => ({
  glow: 1 + 0.8 * Math.sin(Math.PI * clamp01((k - land) / 12)),
  fy: 1.5 * Math.sin(((k + seed * 37) / 90) * Math.PI * 2),
});
const warn = (k: number, land: number) => (k < land ? 0 : 0.5 - 0.5 * Math.cos(((k - land) / 10) * Math.PI * 2));

const txt = (capPx: number, color = C.white): React.CSSProperties => ({
  fontFamily: ANTON, fontSize: capPx / ANTON_CAP, lineHeight: 1, color, textTransform: "uppercase", whiteSpace: "nowrap",
});

// Callout: white caps + coloured underline, optional leader line + dot to the body part. Pops like a caption word.
const Label: React.FC<{ o: Extract<Overlay, { type: "label" }>; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const out = outOf(o);
  const op = life(f, o.at, out, 6);
  if (op <= 0) return null;
  const k = f - o.at;
  const kt = o.leader ? k - T.labelLeader : k; // text grows after the leader line has drawn
  const grow = kt < 0 ? 0 : at(T.labelGrow, kt);
  const cap = (o.size ?? 0.055) * L.H * (L.vertical ? 0.6 : 1);
  const col = o.color ?? C.info;
  const tl = tail(k, (o.leader ? T.labelLeader : 0) + 4, i);
  const slide = f >= out ? -(1 - op) * 14 * L.u : 0;
  const X = o.x * L.W, Y = o.y * L.H + (tl.fy + slide) * L.u;
  const draw = clamp01((k + 1) / T.labelLeader);
  const sx = X + o.text.length * cap / ANTON_CAP * 0.43, sy = Y + 7 * L.u; // leader starts at the end of the underline
  return (
    <>
      {o.leader && (
        <svg style={{ position: "absolute", inset: 0, width: L.W, height: L.H, opacity: op }}>
          <line x1={sx} y1={sy} x2={sx + (o.leader[0] * L.W - sx) * draw} y2={sy + (o.leader[1] * L.H - sy) * draw}
            stroke={col} strokeWidth={2.5 * L.u} />
          {draw >= 1 && <circle cx={o.leader[0] * L.W} cy={o.leader[1] * L.H} r={5 * L.u} fill={col} style={{ filter: `drop-shadow(0 0 ${8 * L.u}px ${col})` }} />}
        </svg>
      )}
      <div style={{ position: "absolute", left: X, top: Y - cap, opacity: op * (grow <= 0 ? 0 : kt === 0 ? 0.5 : 1), transform: `scaleX(${grow})`, transformOrigin: "left" }}>
        <div style={{ ...txt(cap), textShadow: `0 0 ${3 * L.u}px #000` }}>{o.text}</div>
        <div style={{ height: 3 * L.u, marginTop: 4 * L.u, background: col, boxShadow: `0 0 ${10 * tl.glow * L.u}px ${col}` }} />
      </div>
    </>
  );
};

// Status pill: 1.2 -> 1.02 -> 1.0 in 2 frames, no bounce, soft bloom in its colour.
const Pill: React.FC<{ o: Extract<Overlay, { type: "pill" }>; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const out = outOf(o);
  const op = life(f, o.at, out, 6);
  if (op <= 0) return null;
  const col = TONE[o.tone];
  const k = f - o.at;
  const tl = tail(k, 3, i);
  const w = o.tone === "bad" ? warn(k, 14) : 0;
  const s = at(T.pillIn, k) * (1 + 0.03 * w);
  const slide = f >= out ? -(1 - op) * 14 : 0;
  const cap = 0.045 * L.H * (L.vertical ? 0.6 : 1);
  const g = k - 10; // 3-frame light glint 10 f after landing
  return (
    <div style={{
      position: "absolute", left: o.x * L.W, top: o.y * L.H + (tl.fy + slide) * L.u, opacity: op,
      transform: `translate(-50%,-50%) scale(${s}) rotate(${o.rot ?? 0}deg)`, overflow: "hidden",
      background: col, borderRadius: 10 * L.u, padding: `${cap * 0.38}px ${cap * 0.55}px`,
      boxShadow: `0 0 ${18 * (tl.glow + 0.8 * w) * L.u}px ${col}aa`,
    }}>
      <div style={txt(cap)}>{GLYPH[o.tone]}{o.text}</div>
      {g >= 0 && g < 4 && <div style={{ position: "absolute", inset: 0, background: `linear-gradient(105deg, transparent ${g * 35 - 30}%, rgba(255,255,255,0.7) ${g * 35 - 15}%, transparent ${g * 35}%)` }} />}
    </div>
  );
};

// Big X / check / ? mark: 1.4 -> 1.0 in 3 frames with a glow.
const Stamp: React.FC<{ o: Extract<Overlay, { type: "stamp" }>; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const op = life(f, o.at, o.out, 3);
  if (op <= 0) return null;
  const k = f - o.at;
  const s = at(o.mark === "x" ? T.xIn : o.mark === "check" ? T.checkIn : T.stampIn, k);
  const rot = o.mark === "x" ? at(T.xRot, k) : o.mark === "?" ? -5 * (1 - Math.min(1, k / 4)) : 0;
  const col = o.color ?? (o.mark === "x" ? C.bad : o.mark === "check" ? C.good : C.gold);
  const size = (o.size ?? 0.16) * L.H;
  const sw = size * 0.14;
  const tl = tail(k, 4, i);
  const glow = tl.glow + (o.mark === "x" ? 0.9 * warn(k, 12) : 0);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{
      position: "absolute", left: o.x * L.W - size / 2, top: o.y * L.H - size / 2 + tl.fy * L.u, opacity: op * (k === 0 && o.mark !== "check" ? 0.4 : 1), transform: `scale(${s}) rotate(${rot}deg)`,
      filter: `drop-shadow(0 0 ${12 * glow * L.u}px ${col})`, overflow: "visible",
    }}>
      {o.mark === "x" && <path d="M18,18 L82,82 M82,18 L18,82" stroke={col} strokeWidth={sw} strokeLinecap="round" />}
      {o.mark === "check" && <path d="M14,54 L40,78 L88,22" stroke={col} strokeWidth={sw} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
      {o.mark === "?" && (
        <>
          <rect x="8" y="8" width="84" height="84" rx="14" fill="#0b0f18" stroke={col} strokeWidth="5" />
          <text x="50" y="72" textAnchor="middle" fontFamily={ANTON} fontSize="58" fill={col}>?</text>
        </>
      )}
    </svg>
  );
};

// Chapter title slam: 3D-extruded caps land 2.3x -> 1x in 4 frames with a horizontal smear, hold with a slow drift,
// exit as an accelerating smear to the left. The shot underneath is dimmed by Explainer while a title is up.
const Title: React.FC<{ o: Extract<Overlay, { type: "title" }>; f: number }> = ({ o, f }) => {
  const L = useLook();
  if (f < o.at || f >= o.out + T.titleOutDx.length) return null;
  const k = f - o.at;
  const col = o.color ?? C.info;
  const s = at(o.big ? T.titleInBig : T.titleIn, k);
  const blur = o.big ? at(T.titleInBlur, k) * L.pxW : 0;
  let dx = k * 0.5 * L.pxW; // hold drift +0.5 px/f
  if (f >= o.out) {
    const j = f - o.out;
    dx += T.titleOutDx.slice(0, j + 1).reduce((a, b) => a + b, 0) * L.pxW;
  }
  const outBlur = f >= o.out ? Math.abs(at(T.titleOutDx, f - o.out)) * 0.05 * L.pxW : 0;
  const cap = (L.vertical ? 0.09 : 0.16) * L.H * (L.vertical ? 0.55 : 1);
  const depth = Math.round(8 * L.u);
  const extrude = Array.from({ length: depth }, (_, i) => `${i + 1}px ${i + 1}px 0 #0d2240`).join(",");
  const style: React.CSSProperties = { ...txt(cap), textAlign: "center" };
  const smear = blur + outBlur;
  const echoes = smear > 2 ? [0.35, 0.18] : [];
  const body = (dxe: number, alpha: number, key: string) => (
    <div key={key} style={{ position: "absolute", left: "50%", top: (o.y ?? 0.3) * L.H, opacity: alpha,
      transform: `translate(-50%,-50%) translateX(${dx + dxe}px) scale(${s})`, filter: smear > 0 ? `blur(${smear * 0.15}px)` : undefined }}>
      {o.kicker && <div style={{ ...txt(cap * 0.22, C.grey), letterSpacing: cap * 0.03, textAlign: "center", marginBottom: cap * 0.12 }}>{o.kicker}</div>}
      <div style={{ position: "relative" }}>
        <div style={{ ...style, color: col, textShadow: `${extrude}, 0 0 ${30 * L.u}px ${col}` }}>{o.text}</div>
        <div style={{ ...style, position: "absolute", inset: 0, background: `linear-gradient(#ffffff 0%, ${col} 45%, ${col} 100%)`, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>{o.text}</div>
      </div>
      <div style={{ height: 3 * L.u, background: col, marginTop: cap * 0.1, boxShadow: `0 0 ${10 * L.u}px ${col}` }} />
    </div>
  );
  return <>{echoes.map((a, i) => body(-(i + 1) * smear * 1.5 * Math.sign(f >= o.out ? 1 : -1), a, `e${i}`))}{body(0, 1, "main")}</>;
};

// Horizontal light bar that sweeps open across a figure lineup, then fades.
const LightBar: React.FC<{ o: Extract<Overlay, { type: "lightbar" }>; f: number }> = ({ o, f }) => {
  const L = useLook();
  const op = life(f, o.at, o.out, 6);
  if (op <= 0) return null;
  const head = at(T.lightBarHead, f - o.at);
  const x0 = T.lightBarStart - 0.21; // bar spans the lineup; tail stays near the left edge
  const col = o.color ?? "#9cc8ff";
  const th = 6 * L.u;
  return (
    <div style={{ position: "absolute", left: x0 * L.W, width: (head - x0) * L.W, top: o.y * L.H - th / 2, height: th, opacity: op,
      background: `linear-gradient(90deg, transparent, #fff 20%, #fff 80%, transparent)`, borderRadius: th,
      boxShadow: `0 0 ${20 * L.u}px ${8 * L.u}px ${col}, 0 0 ${80 * L.u}px ${30 * L.u}px ${col}66` }} />
  );
};

// Counter: number ticks up in real time over `frames`, with a progress bar of pips.
const Counter: React.FC<{ o: Extract<Overlay, { type: "counter" }>; f: number }> = ({ o, f }) => {
  const L = useLook();
  if (f < o.at) return null;
  const p = clamp01((f - o.at) / o.frames);
  const n = Math.round(o.from + (o.to - o.from) * p);
  const col = o.color ?? C.info;
  const cap = 0.06 * L.H * (L.vertical ? 0.6 : 1);
  const pips = Math.min(12, Math.abs(o.to - o.from));
  return (
    <div style={{ position: "absolute", left: o.x * L.W, top: o.y * L.H, transform: "translate(-50%,-50%)", textAlign: "center" }}>
      <div style={txt(cap)}>{o.label ? `${o.label} ` : ""}<span style={{ color: col }}>{n}</span></div>
      <div style={{ display: "flex", gap: 4 * L.u, marginTop: 8 * L.u, justifyContent: "center" }}>
        {Array.from({ length: pips }, (_, i) => (
          <div key={i} style={{ width: 12 * L.u, height: 12 * L.u, borderRadius: 2 * L.u, background: i / pips < p ? (p >= 1 ? C.good : col) : "#ffffff22" }} />
        ))}
      </div>
    </div>
  );
};

// Numbered exercise card: Y-axis spin-in over 6 frames.
const Card: React.FC<{ o: Extract<Overlay, { type: "card" }>; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const op = life(f, o.at, o.out, 4);
  if (op <= 0) return null;
  const t = clamp01((f - o.at) / 6);
  const col = o.color ?? C.info;
  const w = 0.26 * L.H;
  const tl = tail(f - o.at, 6, i);
  return (
    <div style={{ position: "absolute", left: o.x * L.W, top: o.y * L.H + tl.fy * L.u, width: w, height: w * 1.25, opacity: op,
      transform: `translate(-50%,-50%) perspective(${800 * L.u}px) rotateY(${(1 - ease.outQuad(t)) * 270}deg)`,
      border: `${4 * L.u}px solid ${col}`, borderRadius: 16 * L.u, background: "#070b14", boxShadow: `0 0 ${24 * tl.glow * L.u}px ${col}88`,
      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 * L.u }}>
      <div style={txt(w * 0.36, col)}>{o.n}</div>
      <div style={{ ...txt(0.035 * L.H * (L.vertical ? 0.6 : 1)), whiteSpace: "normal", textAlign: "center", lineHeight: 1.1, padding: `0 ${10 * L.u}px` }}>{o.text}</div>
    </div>
  );
};

const isProp = (o: Overlay): o is PropOverlay => PROP_TYPES.has(o.type);

export const Overlays: React.FC<{ items: Overlay[] }> = ({ items }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      {items.map((o, i) => {
        if (isProp(o)) return <Prop key={i} o={o} f={f} uid={`pr${i}`} />;
        switch (o.type) {
          case "label": return <Label key={i} o={o} f={f} i={i} />;
          case "pill": return <Pill key={i} o={o} f={f} i={i} />;
          case "stamp": return <Stamp key={i} o={o} f={f} i={i} />;
          case "title": return <Title key={i} o={o} f={f} />;
          case "lightbar": return <LightBar key={i} o={o} f={f} />;
          case "counter": return <Counter key={i} o={o} f={f} />;
          case "card": return <Card key={i} o={o} f={f} i={i} />;
        }
      })}
    </AbsoluteFill>
  );
};

// true while a title is on screen (Explainer dims the plate)
export const titleUp = (items: Overlay[] | undefined, f: number) =>
  (items ?? []).some((o) => o.type === "title" && f >= o.at && f < o.out);
