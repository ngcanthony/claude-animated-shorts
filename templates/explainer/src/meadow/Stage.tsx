// Meadow stage: painted / parchment background, sunlight wash, ambient dandelion seeds + pollen, wooden-tab HUD,
// outlined captions. Timings and positions follow the measured tables in spec.ts and the layout in Look.tsx.
import React from "react";
import { AbsoluteFill, Img, random, staticFile, useCurrentFrame } from "remotion";
import { T, at, clamp01 } from "../spec";
import { useLook } from "../Look";
import { M, SANS, textWidth, useTheme } from "../Theme";
import type { CaptionLine, Chapter } from "../types";
import { AcornIcon, PlankShape, Seed, TEX, Leaf, dark, light, mix, outlined, rgba, sansCap } from "./Paint";

// Painted background (blurred for depth of field) or cream parchment, plus a warm vignette.
export const MeadowBackground: React.FC<{ bg?: string; x?: number; y?: number }> = ({ bg, x = 0.5, y = 0.4 }) => {
  const L = useLook();
  const blur = 0.0075 * L.H; // ~8 px at 1080p
  return (
    <AbsoluteFill style={{ background: M.paper, overflow: "hidden" }}>
      {bg ? (
        <Img src={staticFile(bg)} style={{ position: "absolute", inset: -blur * 3, width: L.W + blur * 6, height: L.H + blur * 6, objectFit: "cover",
          filter: `blur(${blur}px) saturate(1.05)` }} />
      ) : (
        <>
          <Img src={TEX.paper} style={{ position: "absolute", inset: 0, width: L.W, height: L.H, objectFit: "cover" }} />
          {/* faint warm light pooling where the subject stands */}
          <AbsoluteFill style={{ background: `radial-gradient(${0.5 * L.W}px ${0.45 * L.H}px at ${x * 100}% ${y * 100}%, rgba(255,250,232,0.75) 0%, rgba(255,250,232,0) 100%)` }} />
        </>
      )}
      <AbsoluteFill style={{ background: `radial-gradient(ellipse ${0.72 * L.W}px ${0.78 * L.H}px at 50% 46%, rgba(120,72,30,0) 55%, rgba(120,72,30,${bg ? 0.3 : 0.2}) 85%, rgba(90,52,22,${bg ? 0.5 : 0.36}) 110%)` }} />
    </AbsoluteFill>
  );
};

// Chapter wash -> soft sunlight: warm radial light tinted by the chapter colour, gentle breathing, low strength.
export const MeadowWash: React.FC<{ color: string; at: [number, number]; strength: number }> = ({ color, at: [x, y], strength }) => {
  const f = useCurrentFrame();
  const L = useLook();
  const th = useTheme();
  const r = 0.45 * Math.max(L.W, L.H) * (1 + 0.04 * Math.sin((2 * Math.PI * f) / 120));
  const s = strength * 0.9;
  const tint = mix(th.c(color), M.sun, 0.45);
  return (
    <AbsoluteFill style={{ mixBlendMode: "soft-light", background: `radial-gradient(${r}px ${r * 0.8}px at ${x * 100}% ${y * 100}%, ${rgba(tint, s * 1.6)} 0%, ${rgba(tint, s * 0.8)} 40%, ${rgba(tint, 0)} 100%)` }}>
      <AbsoluteFill style={{ mixBlendMode: "normal", background: `radial-gradient(${r * 0.7}px ${r * 0.55}px at ${x * 100}% ${(y - 0.08) * 100}%, rgba(255,246,214,${s * 0.9}) 0%, rgba(255,246,214,0) 100%)` }} />
    </AbsoluteFill>
  );
};

// Ambient layer: slowly drifting dandelion seeds + sunlit pollen motes (global frame, continuous across cuts).
export const Motes: React.FC<{ n?: number }> = ({ n = 16 }) => {
  const f = useCurrentFrame();
  const L = useLook();
  const q = L.H / 1080;
  return (
    <svg width={L.W} height={L.H} style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {Array.from({ length: n }, (_, i) => {
        const seed = random(`mote${i}`);
        const period = 600 + 500 * random(`mp${i}`); // frames to cross the frame
        const t = ((f + seed * period) % period) / period;
        const x0 = random(`mx${i}`) * 1.1 - 0.05;
        const x = (x0 + t * 0.35 + 0.03 * Math.sin((f / 90 + i) * 1.3)) % 1.1;
        const y = 1.05 - t * 1.15 + 0.02 * Math.sin(f / 70 + i * 2);
        const fade = Math.min(1, t * 6, (1 - t) * 6);
        const seedType = i % 3 === 0;
        if (seedType) return <Seed key={i} x={x * L.W} y={y * L.H} s={(26 + 18 * random(`ms${i}`)) * q} rot={20 * Math.sin(f / 50 + i)} op={0.75 * fade} />;
        const r = (2 + 3.5 * random(`mr${i}`)) * q;
        const tw = 0.55 + 0.45 * Math.sin(f / 18 + i * 1.7);
        return <circle key={i} cx={x * L.W} cy={y * L.H} r={r} fill="#fff6cf" opacity={0.7 * fade * tw} style={{ filter: `drop-shadow(0 0 ${4 * q}px rgba(255,230,150,0.9))` }} />;
      })}
    </svg>
  );
};

// ---------- captions: cream condensed caps, thick brown outline + soft shadow ----------
export const MeadowCaptions: React.FC<{ lines: CaptionLine[]; mute?: [number, number][] }> = ({ lines, mute = [] }) => {
  const f = useCurrentFrame();
  const L = useLook();
  const th = useTheme();
  if (mute.some(([a, b]) => f >= a && f < b)) return null;
  let line: CaptionLine | undefined;
  for (const l of lines) if (f >= l.words[0][1] - (l.ghost ? 0 : 0) && f < l.out + T.lineOut && (!line || l.words[0][1] >= line.words[0][1])) line = l;
  if (!line) return null;
  const fade = f >= line.out ? clamp01(1 - (f - line.out) / T.lineOut) : 1;
  const top = line.pos === "top";
  const gap = 0.24, ls = 0.03; // outlined strokes need a little tracking to stay apart
  const w100 = line.words.reduce((a, [w]) => a + textWidth(w.toUpperCase(), SANS, 100, 800) + w.length * ls * 100, 0) / 100 + (line.words.length - 1) * gap;
  // portrait: fixed size (a ghost hook 15 % bigger), wraps to 2 lines inside capMaxW; the bottom line sits on capBaseline
  // and a second line goes above it. Landscape: one line, shrunk to fit.
  const portrait = L.vertical && !top;
  const size = portrait
    ? Math.min(sansCap(L.capH) * (line.ghost ? 1.15 : 1), (2 * L.capMaxW * L.W) / (w100 * 1.08))
    : Math.min(sansCap(L.capH), ((top ? 1.4 : 0.75) * L.W) / (w100 * 1.04));
  const pos: React.CSSProperties = top
    ? { top: 0.1 * L.H, left: "15%", right: "15%", whiteSpace: "normal", lineHeight: 1.12 }
    : portrait
      ? { bottom: (1 - (line.y ?? L.capBaseline)) * L.H - size * 0.12, left: (L.capCx - L.capMaxW / 2) * L.W, width: L.capMaxW * L.W, whiteSpace: "normal", lineHeight: 1.18 }
      : { top: L.capBaseline * L.H - L.capH * 1.17, left: 0, right: 0, whiteSpace: "nowrap", lineHeight: 1 };
  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", ...pos, textAlign: "center", opacity: fade }}>
        {line.words.map(([w, wf, key], i) => {
          const k = f - wf;
          // a ghost line's words are already on screen, so they light up in place: a 4-frame colour fade, no squeeze or
          // blur (the pop's scaleX from the left edge read as the words jerking sideways; keeper short v7)
          const p = line!.ghost ? { sx: 1, o: 1, blur: 0 } : k < 0 ? { sx: 1, o: 0, blur: 0 } : at(T.wordPop, k);
          const ghost = line!.ghost && k < 0; // unlit ghost word: muted warm grey, solid (reads on skin and sky), no pop
          const lit = key ? th.c(key) : M.cream;
          const ghostCol = mix(M.parchShade, M.ink, 0.35);
          const col = ghost ? ghostCol : line!.ghost && k < 4 ? mix(ghostCol, lit, (k + 1) / 4) : lit;
          return (
            <span key={i} style={{
              ...outlined(size, col, 0.17), whiteSpace: "pre", display: "inline-block", letterSpacing: size * ls,
              marginRight: i < line!.words.length - 1 ? size * gap : 0, transform: `scaleX(${ghost ? 1 : p.sx})`, transformOrigin: "left",
              opacity: ghost ? 0.9 : p.o, filter: !ghost && p.blur ? `blur(${p.blur}px)` : undefined,
              textShadow: `0 ${size * 0.06}px 0 ${M.ink}, 0 ${size * 0.08}px ${size * 0.14}px ${rgba(M.ink, 0.55)}`,
            }}>{w}</span>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

// ---------- HUD: wooden tabs; done = leaf tick, active = plank with chapter leaf + name, open loop = acorn badge ----------
export const MeadowHud: React.FC<{ chapters: Chapter[]; from?: number; until?: number; openLoop?: boolean | "all" }> = ({ chapters, from = 0, until = Infinity, openLoop }) => {
  const f = useCurrentFrame();
  const L = useLook();
  const th = useTheme();
  if (f < from || f >= until || !chapters.length) return null;
  const h = (L.vertical ? 0.034 * L.H : 34 * L.u); // portrait: tracker tiles ~3.4 % H, row centred at the top
  const cap = h * 0.5;
  const px = sansCap(cap);
  const active = chapters.reduce((a, c, i) => (f >= c.from - 2 ? i : a), -1);
  return (
    <div style={{ position: "absolute", ...(L.vertical ? { left: 0, right: 0, justifyContent: "center", top: L.hudY * L.H } : { left: 15 * L.u, top: L.hudY * L.H + 14 * L.u * 0.3 }),
      display: "flex", gap: L.vertical ? h * 0.3 : 7 * L.u, alignItems: "center", opacity: clamp01((f - from) / 4) }}>
      {chapters.map((c, i) => {
        const col = th.c(c.color);
        const mystery = (openLoop === "all" && i > active) || (openLoop === true && i === chapters.length - 1 && i > active);
        if (mystery) return <div key={i} style={{ width: h * 1.15, height: h * 1.15, marginTop: -h * 0.1 }}><AcornIcon size={h * 1.15} /></div>;
        if (i === active) {
          const w = at(T.hudWipe, f - (c.from - 2));
          const label = `${i + 1}  ${c.label.toUpperCase()}`;
          const tw = textWidth(label, SANS, px, 800) + h * 1.5;
          return (
            <div key={i} style={{ position: "relative", width: tw, height: h, clipPath: `inset(-40% ${(1 - w) * 100}% -40% -10%)` }}>
              <svg width={tw} height={h} style={{ position: "absolute", inset: 0, overflow: "visible", filter: `drop-shadow(0 ${2 * L.u}px ${2 * L.u}px ${rgba(M.ink, 0.35)})` }}>
                <PlankShape x={0} y={0} w={tw} h={h} base={mix(M.wood, col, 0.12)} nails={false} seed={`hud${i}`} sw={2.5 * L.u} />
                <rect x={0} y={h - 5 * L.u} width={tw} height={4 * L.u} fill={col} opacity={0.9} />
                <Leaf x={h * 0.25} y={h * 0.5} s={h * 0.7} rot={-30} fill={col} />
              </svg>
              <div style={{ position: "absolute", left: h * 0.95, top: 0, height: h, display: "flex", alignItems: "center", whiteSpace: "pre", ...outlined(px, M.cream, 0.2) }}>{label}</div>
            </div>
          );
        }
        const done = i < active;
        return (
          <div key={i} style={{ position: "relative", width: h, height: h, opacity: done ? 1 : 0.78 }}>
            <svg width={h} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <PlankShape x={0} y={0} w={h} h={h} base={done ? M.wood : light(M.wood, 0.45)} nails={false} seed={`hudc${i}`} sw={2.5 * L.u} />
            </svg>
            <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...outlined(px, done ? M.cream : light(M.parchShade, 0.3), 0.2) }}>{i + 1}</div>
            {done && (
              <svg width={h * 0.62} height={h * 0.62} viewBox="0 0 100 100" style={{ position: "absolute", right: -h * 0.24, top: -h * 0.26, overflow: "visible" }}>
                <circle cx={50} cy={50} r={44} fill={M.green} stroke={M.ink} strokeWidth={8} />
                <path d="M28,52 L44,68 L74,34" fill="none" stroke={M.cream} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
                <Leaf x={70} y={12} s={40} rot={-50} fill={dark(M.green, 0.1)} />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
};
