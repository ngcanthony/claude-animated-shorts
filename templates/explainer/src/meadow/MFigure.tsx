// Meadow figure pieces: watercolour muscle wash + callout (light ring, hand-drawn leader, parchment tag).
import React from "react";
import { at, clamp01, ease } from "../spec";
import type { useLook } from "../Look";
import { M, SANS, textWidth } from "../Theme";
import type { Callout, Highlight } from "../types";
import type { CalloutGeom } from "../Figure";
import { Leaf, Sparkle, TEX, dark, inked, light, lineN, polyD, rgba, sansCap, wobble } from "./Paint";

const mask = (m: string): React.CSSProperties => ({
  position: "absolute", inset: 0, WebkitMaskImage: m, maskImage: m, WebkitMaskSize: "100% 100%", maskSize: "100% 100%",
  WebkitMaskRepeat: "no-repeat", maskRepeat: "no-repeat",
});

// Watercolour wash over one muscle mask (inside the image box). Layers, bottom-up:
// 1. bleed: the pigment spreads a little past the mask edge (wide blur, low opacity, multiply)
// 2. body: feathered wash (small blur) with paper granulation and uneven pigment (multiply)
// (2a: a 'color'-blend layer keeps the hue true on warm painted skin)
// 3. breath: a gentle sunlit glow that breathes on a slow sine (period = h.pulse, default 60 f)
export const MeadowWash: React.FC<{ mask: string; col: string; a: number; op: number; f: number; h: Highlight; blurPx: number }> = ({ mask: m, col, a, op, f, h, blurPx }) => {
  const clip = `inset(${(1 - a) * 100}% 0 0 0)`;
  const period = h.pulse ?? 60;
  const breathe = 0.5 - 0.5 * Math.cos(((f - h.at) / period) * Math.PI * 2);
  const glow = (h.glow ?? 0.6) * Math.min(1, a * 1.5);
  const grain = 0.35 * blurPx * 20; // texture tile size ~ 0.35 H
  return (
    <>
      {/* 1. bleed past the edge */}
      <div style={{ position: "absolute", inset: 0, filter: `blur(${blurPx * 0.6}px)`, mixBlendMode: "multiply", opacity: 0.32 * op, clipPath: clip }}>
        <div style={{ ...mask(m), background: col }} />
      </div>
      {/* 2a. hue: "color" blend keeps the painting's shading but makes the pigment read true over warm skin */}
      <div style={{ position: "absolute", inset: 0, filter: `blur(${Math.max(1, blurPx * 0.16)}px)`, mixBlendMode: "color", opacity: 0.55 * op, clipPath: clip }}>
        <div style={{ ...mask(m), background: col }} />
      </div>
      {/* 2. feathered body: a light flat wash + uneven pigment (mask = muscle ∩ wash-density alpha) + granulation */}
      <div style={{ position: "absolute", inset: 0, filter: `blur(${Math.max(1, blurPx * 0.16)}px)`, mixBlendMode: "multiply", opacity: 0.8 * op, clipPath: clip }}>
        <div style={{ ...mask(m), opacity: 0.3, backgroundColor: col, backgroundImage: `url(${TEX.grain})`, backgroundSize: `${grain * 0.5}px ${grain * 0.5}px`, backgroundBlendMode: "multiply" }} />
        <div style={{ ...mask(m), opacity: 0.9,
          WebkitMaskImage: `${m}, url(${TEX.wash})`, maskImage: `${m}, url(${TEX.wash})`,
          WebkitMaskSize: `100% 100%, ${grain * 1.4}px ${grain * 1.4}px`, maskSize: `100% 100%, ${grain * 1.4}px ${grain * 1.4}px`,
          WebkitMaskRepeat: "no-repeat, repeat", maskRepeat: "no-repeat, repeat",
          WebkitMaskComposite: "source-in", maskComposite: "intersect",
          background: `radial-gradient(circle at 35% 28%, ${light(col, 0.25)} 0%, ${col} 55%, ${dark(col, 0.18)} 100%)` } as React.CSSProperties} />
      </div>
      {/* 3. darker pigment pooled at the rim */}
      <div style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity: 0.85 * op, clipPath: clip }}>
        <div style={{ position: "absolute", inset: 0, filter: "url(#m-wcedge)" }}>
          <div style={{ ...mask(m), background: dark(col, 0.3) }} />
        </div>
      </div>
      {/* 4. breathing sunlit glow */}
      {glow > 0 && (
        <div style={{ position: "absolute", inset: 0, filter: `blur(${blurPx * 0.8}px)`, mixBlendMode: "soft-light", opacity: Math.min(1, glow * (0.45 + 0.55 * breathe)), clipPath: clip }}>
          <div style={{ ...mask(m), background: light(col, 0.5) }} />
        </div>
      )}
    </>
  );
};

const RING_POP = [0, 1.25, 1];
const PILL_GROW = [0.6, 0.88, 0.97, 1.0];
type LookT = ReturnType<typeof useLook>;

export const MeadowCalloutBody: React.FC<{ c: Callout; x: number; y: number; g: CalloutGeom; L: LookT; k: number; fade: number; col: string }> = ({ c, x, y, g, L, k, fade, col }) => {
  const { W, H } = L;
  const R = 0.0225 * H;
  const { s, x0, y0, x1, y1, x2, y2, pillH } = g;
  const lead = clamp01((k - 2) / 3);
  const seg1 = Math.min(1, lead * 2), seg2 = clamp01(lead * 2 - 1);
  const pulseK = k >= 30 ? (k - 30) % 30 : -1;
  const ringS = at(RING_POP, k);
  const grow = k >= 5 ? at(PILL_GROW, k - 5) : 0;
  const px = sansCap(0.03 * H);
  const tw = textWidth(c.text.toUpperCase(), SANS, px, 800);
  const tagW = tw + pillH * 1.25;
  const pts = [
    ...lineN([x0, y0], [x0 + (x1 - x0) * seg1, y0 + (y1 - y0) * seg1], 10),
    ...(seg2 > 0 ? lineN([x1, y1], [x1 + (x2 - x1) * seg2, y2], 12).slice(1) : []),
  ];
  const leader = polyD(wobble(pts, 0.0025 * H, `co${c.mask}${c.at}`));
  const breathe = 0.5 + 0.5 * Math.sin((k / 30) * Math.PI * 2);
  return (
    <div style={{ position: "absolute", inset: 0, opacity: fade, pointerEvents: "none" }}>
      <svg width={W} height={H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible" }}>
        <g transform={`translate(${x},${y}) scale(${ringS})`}>
          <circle r={R * 1.25} fill="none" stroke={rgba(light(col, 0.4), 0.75)} strokeWidth={R * 0.55} style={{ filter: `blur(${R * 0.25}px)` }} opacity={0.6 + 0.4 * breathe} />
          <circle r={R * 0.95} fill="none" stroke={M.cream} strokeWidth={0.0045 * H} />
          <circle r={R * 0.95} fill="none" stroke={M.ink} strokeWidth={0.0016 * H} strokeDasharray={`${R * 0.5} ${R * 0.25}`} opacity={0.7} />
          <circle r={0.005 * H} fill={col} stroke={M.ink} strokeWidth={0.0015 * H} />
        </g>
        {pulseK >= 0 && pulseK < 14 && (
          <g opacity={1 - pulseK / 14}>
            <circle cx={x} cy={y} r={R * (1 + 1.3 * ease.outQuad(pulseK / 14))} fill="none" stroke={rgba(M.cream, 0.9)} strokeWidth={0.004 * H} style={{ filter: `blur(${0.002 * H}px)` }} />
            {[0, 1, 2].map((j) => {
              const a = j * 2.1 + c.at;
              const rr = R * (1.1 + 1.4 * ease.outQuad(pulseK / 14));
              return <Sparkle key={j} x={x + Math.cos(a) * rr} y={y + Math.sin(a) * rr} r={0.008 * H} fill={j % 2 ? M.sun : M.cream} />;
            })}
          </g>
        )}
        {seg1 > 0 && (
          <g>
            <path d={leader} fill="none" stroke={M.cream} strokeWidth={0.0055 * H} strokeLinecap="round" strokeLinejoin="round" opacity={0.85} />
            <path d={leader} fill="none" stroke={M.ink} strokeWidth={0.0026 * H} strokeLinecap="round" strokeLinejoin="round" />
          </g>
        )}
      </svg>
      {grow > 0 && (
        <div style={{
          position: "absolute", top: y2 - pillH / 2, height: pillH, width: tagW, ...(s > 0 ? { left: x2 } : { left: x2 - tagW }),
          transform: `scaleX(${grow}) rotate(${s > 0 ? -1.2 : 1.2}deg)`, transformOrigin: s > 0 ? "left center" : "right center",
          filter: `drop-shadow(0 ${0.004 * H}px ${0.005 * H}px ${rgba(M.ink, 0.35)})`,
        }}>
          <svg width={tagW} height={pillH} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
            {(() => {
              const n = pillH * 0.32, r = pillH * 0.16;
              // luggage-tag: pointed end toward the leader
              const d = s > 0
                ? `M0,${pillH / 2} L${n},${0} L${tagW - r},0 Q${tagW},0 ${tagW},${r} L${tagW},${pillH - r} Q${tagW},${pillH} ${tagW - r},${pillH} L${n},${pillH} Z`
                : `M${tagW},${pillH / 2} L${tagW - n},0 L${r},0 Q0,0 0,${r} L0,${pillH - r} Q0,${pillH} ${r},${pillH} L${tagW - n},${pillH} Z`;
              const hx = s > 0 ? n * 0.95 : tagW - n * 0.95;
              return (
                <>
                  <path d={d} fill={M.parchment} />
                  <path d={d} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
                  <path d={d} fill="none" stroke={M.ink} strokeWidth={0.0028 * H} strokeLinejoin="round" />
                  <rect x={s > 0 ? n * 1.6 : tagW - n * 1.6 - pillH * 0.1} y={pillH * 0.18} width={pillH * 0.1} height={pillH * 0.64} rx={pillH * 0.05} fill={col} stroke={M.ink} strokeWidth={0.0012 * H} />
                  <circle cx={hx} cy={pillH / 2} r={pillH * 0.09} fill={M.cream} stroke={M.ink} strokeWidth={0.0018 * H} />
                  <Leaf x={s > 0 ? tagW - pillH * 0.1 : pillH * 0.1} y={pillH * 0.06} s={pillH * 0.5} rot={s > 0 ? -40 : -140} fill={col} />
                </>
              );
            })()}
          </svg>
          <div style={{ position: "absolute", top: 0, height: pillH, display: "flex", alignItems: "center", ...(s > 0 ? { left: pillH * 0.72 } : { left: pillH * 0.32 }),
            ...inked(px), paddingTop: pillH * 0.04 }}>{c.text}</div>
        </div>
      )}
    </div>
  );
};
