// Form guides on the character (types.ts Guide): guide lines and protractors in the painted look. Lines are an ink
// outline around a coloured core with a soft glow; cream dashed = reference, Meadow Green = right, Warm Hearth = wrong.
// Timing from the reference grammar (STYLE_BIBLE §6.9): lines draw on in ~10 f, a 1-frame flash when they turn to their
// verdict colour, protractor sweeps in ~14 f with the readout counting up, a ✓ / ✕ pops at the end.
import React from "react";
import { clamp01, ease } from "../spec";
import { M, SANS, textWidth } from "../Theme";
import type { Guide } from "../types";
import { CheckBadge, Sparkle, light, outlined, rgba, sansCap } from "./Paint";

type Pt = [number, number];
type LookT = { W: number; H: number };
const TONE = { guide: M.cream, good: M.green, bad: M.hearth } as const;
const OUT_FADE = 6;

const fadeOf = (f: number, at: number, out?: number) => (f < at ? 0 : out === undefined || f < out ? 1 : clamp01(1 - (f - out) / OUT_FADE));
// colour at frame f: cream until toneAt, then the tone (with a 1-frame light flash on the switch frame)
const colourAt = (f: number, tone: string, toneAt: number | undefined) => {
  if (toneAt === undefined) return tone;
  if (f < toneAt) return M.cream;
  return f < toneAt + 1 ? light(tone, 0.55) : tone;
};
const polyLen = (p: Pt[]) => p.slice(1).reduce((a, q, i) => a + Math.hypot(q[0] - p[i][0], q[1] - p[i][1]), 0);
// the first fraction t (by length) of a polyline
const partial = (p: Pt[], t: number): Pt[] => {
  if (t >= 1) return p;
  const total = polyLen(p) * t;
  const out: Pt[] = [p[0]];
  let acc = 0;
  for (let i = 1; i < p.length; i++) {
    const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    if (acc + l >= total) { const k = l ? (total - acc) / l : 0; out.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k]); break; }
    out.push(p[i]); acc += l;
  }
  return out;
};
const dense = (p: Pt[], n = 40): Pt[] => p.slice(1).flatMap((q, i) => Array.from({ length: n }, (_, j) => {
  const k = (j + (i === p.length - 2 ? 0 : 0)) / n; return [p[i][0] + (q[0] - p[i][0]) * k, p[i][1] + (q[1] - p[i][1]) * k] as Pt;
})).concat([p[p.length - 1]]);
const d = (p: Pt[]) => p.map((q, i) => `${i ? "L" : "M"}${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(" ");

// one stroke in the guide style: glow + ink outline + coloured core (dashed for references)
const Stroke: React.FC<{ pts: Pt[]; col: string; w: number; dashed?: boolean; glow?: boolean }> = ({ pts, col, w, dashed, glow = true }) => {
  const path = d(pts);
  const dash = dashed ? `${w * 3.2} ${w * 2.2}` : undefined;
  return (
    <g>
      {glow && <path d={path} fill="none" stroke={rgba(light(col, 0.2), 0.55)} strokeWidth={w * 4} strokeLinecap="round" strokeLinejoin="round" style={{ filter: `blur(${w * 1.6}px)` }} />}
      <path d={path} fill="none" stroke={M.ink} strokeWidth={w * 1.9} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
      <path d={path} fill="none" stroke={col} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
    </g>
  );
};
const Head: React.FC<{ tip: Pt; from: Pt; col: string; w: number }> = ({ tip, from, col, w }) => {
  const a = Math.atan2(tip[1] - from[1], tip[0] - from[0]), s = w * 4.2;
  const p = (da: number, r: number): Pt => [tip[0] - Math.cos(a + da) * r, tip[1] - Math.sin(a + da) * r];
  const tri = [tip, p(0.5, s), p(-0.5, s)];
  return <path d={`${d(tri)} Z`} fill={col} stroke={M.ink} strokeWidth={w * 0.6} strokeLinejoin="round" />;
};
const POP = (k: number) => (k < 0 ? 0 : k < 3 ? (k / 3) * 1.25 : k < 6 ? 1.25 - ((k - 3) / 3) * 0.25 : 1);

const LineGuide: React.FC<{ g: Extract<Guide, { type: "line" }>; f: number; S: (p: Pt) => Pt; L: LookT; i: number }> = ({ g, f, S, L, i }) => {
  const op = fadeOf(f, g.at, g.out);
  if (op <= 0) return null;
  const tone = g.tone ?? "guide";
  const col = colourAt(f, TONE[tone], g.toneAt);
  const w = (g.width ?? 0.0065) * L.H;
  const draw = g.draw ?? 10;
  const t = ease.outQuad(clamp01((f - g.at) / draw));
  let pts = dense(g.pts.map(S));
  if (g.wavy) {
    const A = g.wavy * L.H, a = pts[0], b = pts[pts.length - 1], len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const nx = -(b[1] - a[1]) / len, ny = (b[0] - a[0]) / len;
    pts = pts.map((p, j) => { const u = j / (pts.length - 1); const o = A * Math.sin(u * Math.PI) * (1 + 0.25 * Math.sin(u * Math.PI * 3)); return [p[0] + nx * o, p[1] + ny * o] as Pt; });
  }
  const shown = partial(pts, t);
  const end = shown[shown.length - 1], pre = shown[Math.max(0, shown.length - 3)];
  const done = f - (g.at + draw);
  const markP = g.mark ? (g.markAt ? S(g.markAt) : ([end[0], end[1] - 0.09 * L.H] as Pt)) : undefined;
  const ms = 0.085 * L.H * POP(done);
  return (
    <g opacity={op}>
      <Stroke pts={shown} col={col} w={w} dashed={g.dashed ?? tone === "guide"} glow={tone !== "guide" || g.toneAt !== undefined} />
      {g.arrow && t > 0.3 && <Head tip={end} from={pre} col={col} w={w} />}
      {g.arrow === "both" && t > 0.3 && <Head tip={shown[0]} from={shown[2] ?? shown[1]} col={col} w={w} />}
      {g.toneAt !== undefined && f >= g.toneAt && f < g.toneAt + 8 && [0, 1, 2].map((j) => {
        const p = pts[Math.round(((j + 0.5) / 3) * (pts.length - 1))];
        return <Sparkle key={j} x={p[0]} y={p[1] - 0.02 * L.H} r={0.012 * L.H * (1 - (f - g.toneAt!) / 8)} fill={j % 2 ? M.sun : M.cream} />;
      })}
      {markP && ms > 0 && (
        <foreignObject x={markP[0] - ms / 2} y={markP[1] - ms / 2} width={ms} height={ms} style={{ overflow: "visible" }}>
          <CheckBadge size={ms} x={g.mark !== "check"} />
        </foreignObject>
      )}
    </g>
  );
};

const AngleGuide: React.FC<{ g: Extract<Guide, { type: "angle" }>; f: number; S: (p: Pt) => Pt; L: LookT }> = ({ g, f, S, L }) => {
  const op = fadeOf(f, g.at, g.out);
  if (op <= 0) return null;
  const J = S(g.joint), R = S(g.ref), A = S(g.arm);
  const a0 = Math.atan2(R[1] - J[1], R[0] - J[0]);
  let da = Math.atan2(A[1] - J[1], A[0] - J[0]) - a0;
  while (da > Math.PI) da -= 2 * Math.PI;
  while (da <= -Math.PI) da += 2 * Math.PI;
  const k = f - g.at, sweep = g.sweep ?? 14;
  const refT = ease.outQuad(clamp01(k / 5));
  const s = ease.inOutSine(clamp01((k - 4) / sweep));
  const toneAt = g.toneAt ?? g.at + 4 + sweep;
  const tone = TONE[g.tone ?? "good"];
  const col = colourAt(f, tone, toneAt);
  const w = 0.0065 * L.H, r = (g.r ?? 0.11) * L.H;
  const refLen = Math.max(Math.hypot(R[0] - J[0], R[1] - J[1]), r * 1.3) * refT;
  const armLen = Math.hypot(A[0] - J[0], A[1] - J[1]);
  const ac = a0 + da * s;
  const ray = (a: number, l: number): Pt => [J[0] + Math.cos(a) * l, J[1] + Math.sin(a) * l];
  const arcPts = Array.from({ length: 25 }, (_, j) => ray(a0 + (da * s * j) / 24, r));
  const wedge = `M${J[0]},${J[1]} ${arcPts.map((p) => `L${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ")} Z`;
  const deg = Math.abs((da * 180) / Math.PI);
  const txt = s >= 1 ? g.label ?? `${Math.round(deg / 5) * 5}°` : `${Math.round(deg * s)}°`;
  const nTicks = Math.floor((deg * s) / 10);
  const bis = a0 + (da * Math.max(s, 0.5)) / 2;
  const LP = g.labelAt ? S(g.labelAt) : ray(bis, r * 1.75);
  const cap = 0.06 * L.H, px = sansCap(cap);
  const tw = textWidth(txt, SANS, px, 800);
  const pk = f - toneAt;
  const bump = pk >= 0 && pk < 6 ? 1 + 0.18 * Math.sin((pk / 6) * Math.PI) : 1;
  return (
    <g opacity={op}>
      {/* wedge: translucent fill, ink arc, 10° ticks */}
      {s > 0 && (
        <g>
          <path d={wedge} fill={rgba(col, 0.38)} />
          <path d={d(arcPts)} fill="none" stroke={M.ink} strokeWidth={w * 0.7} />
          {Array.from({ length: nTicks + 1 }, (_, j) => {
            const a = a0 + Math.sign(da) * ((j * 10 * Math.PI) / 180);
            const p1 = ray(a, r), p2 = ray(a, r * (j % 3 === 0 ? 0.84 : 0.9));
            return <line key={j} x1={p1[0]} y1={p1[1]} x2={p2[0]} y2={p2[1]} stroke={M.ink} strokeWidth={w * 0.45} />;
          })}
        </g>
      )}
      <Stroke pts={[J, ray(a0, refLen)]} col={M.cream} w={w * 0.85} dashed glow={false} />
      {s > 0 && <Stroke pts={[J, ray(ac, armLen)]} col={col} w={w} />}
      <circle cx={J[0]} cy={J[1]} r={w * 1.6} fill={M.cream} stroke={M.ink} strokeWidth={w * 0.5} />
      {pk >= 0 && pk < 10 && (
        <circle cx={J[0]} cy={J[1]} r={r * (0.4 + 0.9 * ease.outQuad(pk / 10))} fill="none" stroke={rgba(light(tone, 0.4), 1 - pk / 10)} strokeWidth={w * 0.8} />
      )}
      {s > 0 && (
        <foreignObject x={LP[0] - tw} y={LP[1] - cap * 1.5} width={tw * 2} height={cap * 3} style={{ overflow: "visible" }}>
          <div style={{ width: tw * 2, height: cap * 3, display: "flex", alignItems: "center", justifyContent: "center", transform: `scale(${bump})` }}>
            <div style={{ ...outlined(px, f >= toneAt ? tone : M.cream, 0.14), lineHeight: 0.7, paddingTop: px * 0.02 }}>{txt}</div>
          </div>
        </foreignObject>
      )}
    </g>
  );
};

export const MeadowGuides: React.FC<{ guides: Guide[]; f: number; S: (p: Pt) => Pt; L: LookT }> = ({ guides, f, S, L }) => (
  <svg width={L.W} height={L.H} style={{ position: "absolute", left: 0, top: 0, overflow: "visible", pointerEvents: "none" }}>
    {guides.map((g, i) => g.type === "line"
      ? <LineGuide key={i} g={g} f={f} S={S} L={L} i={i} />
      : <AngleGuide key={i} g={g} f={f} S={S} L={L} />)}
  </svg>
);
