// Code-built prop scenes for the explainer: chrome numerals, day-card row, +1 stairs, rep-plate bar, line graph, gauge,
// mystery cards, mistake / recap cards, arcs, arrows, strike-through, shockwave rings and dumbbells.
// Every prop shares one shell (PropShell): entrance -> idle tail (glow pulse + 1.5 px float on a 90 f sine) -> 6 f exit,
// plus an optional floor reflection, bloom (blurred screen-blended copy) and particle burst on reveal.
// Props are drawn in a 1080 p design space (1 unit = 1 px at 1920x1080) and scaled to the output.
import React from "react";
import { random } from "remotion";
import { C, at, clamp01, ease } from "./spec";
import { ANTON, ANTON_CAP, useLook } from "./Look";
import type { PropOverlay, PropBase, Story } from "./types";

type Look = ReturnType<typeof useLook>;
type Ctx = { k: number; f: number; p: number; col: string; uid: string; Wd: number; Hd: number; land: number };

// ---------- helpers ----------
const hex = (h: string) => {
  const s = h.replace("#", "");
  const n = parseInt(s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};
const shade = (c: string, t: number) => mix(c, "#000000", t);
const tint = (c: string, t: number) => mix(c, "#ffffff", t);
const alpha = (c: string, a: number) => `rgba(${hex(c).join(",")},${a})`;
const outBack = (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const prog = (k: number, frames: number) => clamp01(k / Math.max(1, frames));
const anton = (cap: number, color = C.white): React.CSSProperties => ({
  fontFamily: ANTON, fontSize: cap / ANTON_CAP, lineHeight: 1, color, textTransform: "uppercase", whiteSpace: "nowrap",
});
const POP3 = [0.3, 1.12, 1.0];
const SLAM = [1.6, 1.25, 1.05, 1.0];

const DEF_DUR = 120;
const EXIT = 6;
export const propEnd = (o: { at: number; until?: number; dur?: number }, def = DEF_DUR) =>
  o.until ?? o.at + (o.dur ?? def);

// ---------- particle burst ----------
export const Burst: React.FC<{ k: number; col: string; n?: number; r?: number; life?: number; seed?: string; embers?: boolean }> = ({
  k, col, n = 16, r = 160, life = 18, seed = "b", embers,
}) => {
  if (k < 0 || k > life) return null;
  const t = k / life;
  return (
    <svg style={{ position: "absolute", left: "50%", top: "50%", overflow: "visible", pointerEvents: "none" }} width={1} height={1}>
      {Array.from({ length: n }, (_, i) => {
        const a = (i / n) * Math.PI * 2 + random(`${seed}a${i}`) * 0.5;
        const d = r * (0.45 + 0.55 * random(`${seed}d${i}`)) * ease.outExpo(t);
        const up = embers ? -t * t * 120 : 0;
        const s = (3 + 5 * random(`${seed}s${i}`)) * (1 - t);
        const x = Math.cos(a) * d, y = Math.sin(a) * d + up;
        return i % 3 === 0
          ? <path key={i} d={`M${x - s * 1.6},${y} L${x + s * 1.6},${y} M${x},${y - s * 1.6} L${x},${y + s * 1.6}`} stroke="#fff" strokeWidth={1.6} opacity={1 - t} />
          : <circle key={i} cx={x} cy={y} r={s} fill={i % 2 ? "#fff" : col} opacity={1 - t * t} style={{ filter: `drop-shadow(0 0 6px ${col})` }} />;
      })}
    </svg>
  );
};

// ---------- shell ----------
const Shell: React.FC<{
  o: PropBase; f: number; L: Look; uid: string; def?: number; reflect?: boolean; full?: boolean; noFloat?: boolean; landAt?: number;
  draw: (c: Ctx) => React.ReactNode;
}> = ({ o, f, L, uid, def, reflect, full, noFloat, landAt = 8, draw }) => {
  const end = propEnd(o, def);
  if (f < o.at || f >= end + EXIT) return null;
  const k = f - o.at;
  const q = (Math.min(L.W, L.H) / 1080) * (o.scale ?? 1);
  const Wd = L.W / q, Hd = L.H / q;
  const col = o.color ?? C.info;
  const ex = f >= end ? (f - end + 1) / EXIT : 0;
  const land = Math.max(0, k - landAt);
  // tail: one strong glow pulse right after landing, then a slow 45 f breathe
  const once = land < 12 ? Math.sin((land / 12) * Math.PI) : 0;
  const p = clamp01(0.35 + 0.35 * Math.sin((land / 45) * Math.PI * 2) + once * 0.9) * (k >= landAt ? 1 : 0);
  const fy = noFloat || full ? 0 : 1.5 * Math.sin(((k + o.at * 7) / 90) * Math.PI * 2);
  const c: Ctx = { k, f, p, col, uid, Wd, Hd, land };
  const body = draw(c);
  const bloom = o.bloom ?? true;
  const refl = o.reflect ?? reflect ?? false;
  const exitT = ease.outQuad(ex);
  if (full) {
    return (
      <div style={{ position: "absolute", left: 0, top: 0, width: Wd, height: Hd, transform: `scale(${q})`, transformOrigin: "0 0", opacity: 1 - exitT }}>
        {bloom && <div style={{ position: "absolute", inset: 0, filter: "blur(10px) brightness(1.3)", mixBlendMode: "screen", opacity: 0.6 }}>{draw(c)}</div>}
        <div style={{ position: "absolute", inset: 0 }}>{body}</div>
      </div>
    );
  }
  return (
    <div style={{
      position: "absolute", left: (o.x ?? 0.5) * L.W, top: (o.y ?? 0.45) * L.H, opacity: 1 - exitT,
      transform: `translate(-50%,-50%) translateY(${fy - exitT * 24}px) scale(${q * (1 - 0.08 * exitT)})`,
      filter: exitT > 0 ? `blur(${exitT * 6}px)` : undefined,
    }}>
      <div style={{ position: "relative" }}>
        {bloom && <div style={{ position: "absolute", inset: 0, filter: `blur(${14 + 8 * p}px) brightness(1.4)`, mixBlendMode: "screen", opacity: 0.45 + 0.25 * p }}>{draw(c)}</div>}
        <div style={{ position: "relative" }}>{body}</div>
        {refl && (
          <div style={{
            position: "absolute", left: 0, top: "100%", width: "100%", transform: "scaleY(-1)", opacity: 0.3, pointerEvents: "none",
            WebkitMaskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0.45) 18%, transparent 42%)",
            maskImage: "linear-gradient(to top, #000 0%, rgba(0,0,0,0.45) 18%, transparent 42%)",
          }}>{draw(c)}</div>
        )}
        {o.burst && <Burst k={k - 2} col={col} seed={uid} r={260} n={22} life={22} />}
      </div>
    </div>
  );
};

// ---------- 1. chrome big number ----------
const Chrome: React.FC<{ text: string; cap: number; col: string; p: number; glint: number; flash?: number }> = ({ text, cap, col, p, glint, flash = 0 }) => {
  const depth = Math.round(cap * 0.045);
  const ext = Array.from({ length: depth }, (_, i) => `${(i + 1) * 0.55}px ${i + 1}px 0 ${shade(col, 0.45 + 0.4 * (i / depth))}`).join(",");
  const glow = `0 0 ${24 + 26 * p}px ${alpha(col, 0.9)}, 0 0 ${70 + 40 * p}px ${alpha(col, 0.45)}`;
  const parts = text.split(/(×)/);
  const inner = parts.map((s, i) => s === "×"
    ? <span key={i} style={{ fontSize: "0.5em", verticalAlign: "0.32em", margin: "0 0.08em" }}>×</span>
    : <span key={i}>{s}</span>);
  const base: React.CSSProperties = { ...anton(cap), letterSpacing: cap * 0.01 };
  const clip = (bg: string, extra?: React.CSSProperties): React.CSSProperties => ({
    ...base, position: "absolute", inset: 0, background: bg, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", ...extra,
  });
  const gx = -60 + glint * 220;
  return (
    <div style={{ position: "relative", display: "inline-block", padding: `0 ${cap * 0.04}px ${depth}px 0` }}>
      <div style={{ ...base, color: shade(col, 0.35), textShadow: `${ext}, ${glow}` }}>{inner}</div>
      <div style={clip("linear-gradient(180deg, #ffffff 0%, #eef0f3 18%, #b9bcc3 44%, #6a6d75 50%, #8e9198 58%, #dfe1e5 82%, #ffffff 100%)",
        { WebkitTextStroke: `${Math.max(1, cap * 0.004)}px rgba(255,255,255,0.55)` })}>{inner}</div>
      <div style={clip(`linear-gradient(180deg, transparent 0%, transparent 70%, ${alpha(col, 0.45)} 100%)`)}>{inner}</div>
      {glint > 0 && glint < 1 && <div style={clip(`linear-gradient(105deg, transparent ${gx}%, rgba(255,255,255,0.95) ${gx + 8}%, transparent ${gx + 16}%)`)}>{inner}</div>}
      {flash > 0 && <div style={{ ...base, position: "absolute", inset: 0, color: "#fff", opacity: flash, textShadow: `0 0 30px #fff` }}>{inner}</div>}
    </div>
  );
};

const BigNum: React.FC<{ o: Extract<PropOverlay, { type: "bignum" }>; c: Ctx }> = ({ o, c }) => {
  const cap = (o.h ?? 0.36) * 1080;
  const s = at(POP3, c.k);
  const thenAt = (o.thenAt ?? o.at + 10) - o.at;
  const k2 = c.k - thenAt;
  const glint = prog(c.k - 30, 14);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: 40 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: cap * 0.12 }}>
        <div style={{ transform: `scale(${s})`, opacity: c.k === 0 ? 0.6 : 1 }}>
          <Chrome text={o.text} cap={cap} col={c.col} p={c.p} glint={glint} />
        </div>
        {o.then && (
          <div style={{ position: "relative", transform: `scale(${k2 < 0 ? 1.6 : at(SLAM, k2)})`, opacity: k2 < 0 ? 0 : 1 }}>
            <Chrome text={o.then} cap={cap} col={o.thenColor ?? c.col} p={c.p} glint={glint} flash={k2 < 0 ? 0 : at([1, 0.55, 0.2, 0], k2)} />
            <Burst k={k2} col={o.thenColor ?? c.col} seed={c.uid + "t"} r={cap * 0.8} n={20} />
          </div>
        )}
      </div>
      {o.caption && (
        <div style={{ ...anton(0.055 * 1080), letterSpacing: 6, marginTop: 18, opacity: prog(c.k - 4, 5), transform: `translateY(${(1 - ease.outQuad(prog(c.k - 4, 6))) * 20}px)`,
          textShadow: `0 0 18px ${alpha(c.col, 0.8)}, 0 2px 0 #000` }}>{o.caption}</div>
      )}
    </div>
  );
};

// ---------- 2. week row ----------
const Week: React.FC<{ o: Extract<PropOverlay, { type: "week" }>; c: Ctx }> = ({ o, c }) => {
  const labels = o.labels ?? ["M", "T", "W", "T", "F", "S", "S"];
  const stag = 3;
  const lit0 = (o.litAt ?? o.at + labels.length * stag + 8) - o.at;
  const litOrder = [...o.on].sort((a, b) => a - b);
  const W = 186, H = 250;
  return (
    <div style={{ padding: "20px 20px 10px" }}>
      {o.caption && <div style={{ ...anton(0.06 * 1080), textAlign: "center", marginBottom: 34, letterSpacing: 6, opacity: prog(c.k - lit0, 5),
        transform: `translateY(${(1 - ease.outQuad(prog(c.k - lit0, 6))) * 16}px)`, textShadow: `0 0 18px ${alpha(c.col, 0.8)}, 0 3px 0 #000` }}>{o.caption}</div>}
      <div style={{ display: "flex", gap: 24, perspective: 1200 }}>
        {labels.map((d, i) => {
          const t = prog(c.k - i * stag, 7);
          const j = litOrder.indexOf(i);
          const lk = j < 0 ? -1 : c.k - (lit0 + j * 8);
          const lit = lk >= 0;
          const pop = lit ? at([1.18, 1.08, 1.02, 1], lk) : 1;
          return (
            <div key={i} style={{ position: "relative", width: W, height: H, opacity: t > 0 ? 1 : 0,
              transform: `rotateX(${(1 - outBack(t)) * -95}deg) scale(${pop})`, transformOrigin: "50% 100%" }}>
              <div style={{
                position: "absolute", inset: 0, borderRadius: 22,
                background: lit ? `linear-gradient(160deg, ${tint(c.col, 0.35)} 0%, ${c.col} 45%, ${shade(c.col, 0.45)} 100%)` : "linear-gradient(170deg, #1a2338 0%, #0d1324 60%, #080c18 100%)",
                border: `3px solid ${lit ? tint(c.col, 0.5) : "#2b3653"}`,
                boxShadow: lit ? `0 0 ${30 + 30 * c.p}px ${alpha(c.col, 0.75)}, inset 0 2px 0 rgba(255,255,255,0.5)` : "inset 0 2px 0 rgba(255,255,255,0.08), 0 10px 24px rgba(0,0,0,0.6)",
                display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", paddingTop: 34,
              }}>
                <div style={{ ...anton(92, lit ? "#fff" : "#6d7893"), textShadow: lit ? `0 3px 0 ${shade(c.col, 0.5)}` : undefined}}>{d}</div>
                <div style={{ position: "absolute", bottom: 24, width: 58, height: 58, borderRadius: 29,
                  background: lit ? "#fff" : "transparent", border: lit ? "none" : "3px solid #2b3653",
                  transform: `scale(${lit ? at([0.3, 1.3, 1], lk) : 1})`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {lit && <svg width={38} height={38} viewBox="0 0 30 30"><path d="M5,16 L12,23 L25,8" stroke={shade(c.col, 0.2)} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                </div>
                {/* glossy top */}
                <div style={{ position: "absolute", left: 3, right: 3, top: 3, height: "42%", borderRadius: "19px 19px 40px 40px", background: "linear-gradient(rgba(255,255,255,0.18), transparent)" }} />
              </div>
              {lit && <Burst k={lk} col={c.col} seed={c.uid + i} r={130} n={14} life={16} />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------- 3. +1 stairs ----------
const Stairs: React.FC<{ o: Extract<PropOverlay, { type: "stairs" }>; c: Ctx }> = ({ o, c }) => {
  const n = o.values.length;
  const every = o.every ?? 8;
  const sw = 230, rise = 92, h0 = 120, dx = 48, dy = -30;
  const top0 = 150;
  const floor = top0 + h0 + (n - 1) * rise;
  const VW = n * sw + dx + 20, VH = floor + 10;
  const g = c.uid;
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`${g}f`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={tint(c.col, 0.1)} /><stop offset="1" stopColor={shade(c.col, 0.55)} /></linearGradient>
        <linearGradient id={`${g}t`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={tint(c.col, 0.55)} /><stop offset="1" stopColor={tint(c.col, 0.3)} /></linearGradient>
      </defs>
      {o.values.map((v, i) => {
        const kk = c.k - i * every;
        if (kk < 0) return null;
        const t = outBack(prog(kk, 7));
        const last = i === n - 1;
        const x = 10 + i * sw, hgt = h0 + i * rise, top = floor - hgt;
        const glow = last && kk > 7 ? `drop-shadow(0 0 ${18 + 22 * c.p}px ${c.col})` : `drop-shadow(0 0 10px ${alpha(c.col, 0.5)})`;
        return (
          <g key={i} transform={`translate(0 ${(1 - t) * -140})`} opacity={Math.min(1, kk / 2 + 0.3)} style={{ filter: glow }}>
            <polygon points={`${x + sw},${top} ${x + sw + dx},${top + dy} ${x + sw + dx},${floor + dy} ${x + sw},${floor}`} fill={shade(c.col, 0.6)} />
            <polygon points={`${x},${top} ${x + sw},${top} ${x + sw + dx},${top + dy} ${x + dx},${top + dy}`} fill={`url(#${g}t)`} />
            <rect x={x} y={top} width={sw} height={hgt} fill={`url(#${g}f)`} />
            <rect x={x} y={top} width={sw} height={3} fill="rgba(255,255,255,0.75)" />
            <rect x={x} y={top} width={2} height={hgt} fill="rgba(0,0,0,0.35)" />
            <text x={x + sw / 2} y={top + 96} textAnchor="middle" fontFamily={ANTON} fontSize={100} fill="#fff" style={{ paintOrder: "stroke" }} stroke={shade(c.col, 0.55)} strokeWidth={4}>{v}</text>
            {i > 0 && kk < 40 + n * every && (
              <g opacity={clamp01(kk / 3) * (kk > 30 ? clamp01(1 - (kk - 30) / 8) : 1)} transform={`translate(${x + sw / 2 + dx / 2} ${top + dy - 40 - Math.min(kk, 30) * 0.8})`}>
                <rect x={-62} y={-42} width={124} height={74} rx={37} fill="#fff" style={{ filter: `drop-shadow(0 0 14px ${c.col})` }} />
                <text x={0} y={17} textAnchor="middle" fontFamily={ANTON} fontSize={58} fill={shade(c.col, 0.3)}>+1</text>
              </g>
            )}
          </g>
        );
      })}
      {o.label && <text x={10} y={floor - h0 - 50} fontFamily={ANTON} fontSize={60} fill="#fff" opacity={prog(c.k, 6)} letterSpacing={4}>{o.label.toUpperCase()}</text>}
    </svg>
  );
};
const stairsBurst = (o: Extract<PropOverlay, { type: "stairs" }>) => (o.values.length - 1) * (o.every ?? 8) + 4;

// ---------- 4. rep-plate bar to the FAILURE wall ----------
const RepBar: React.FC<{ o: Extract<PropOverlay, { type: "repbar" }>; c: Ctx }> = ({ o, c }) => {
  const n = o.count, ghost = o.ghost ?? 0, every = o.every ?? 5;
  const pw = 80, ph = 200, gap = 16, wallW = 44, wallH = 340;
  const slots = n + ghost;
  const wallX = 20 + slots * (pw + gap) + 26;
  const VW = wallX + wallW + 40, VH = 470;
  const cy = 250;
  const done = n * every;
  const hitK = c.k - done - (ghost ? 10 : 0);
  const wallFlash = hitK >= 0 ? Math.max(0, 1 - hitK / 10) : 0;
  const g = c.uid;
  const burnCol = o.burnColor ?? C.orange;
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`${g}p`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={tint(c.col, 0.35)} /><stop offset="0.5" stopColor={c.col} /><stop offset="1" stopColor={shade(c.col, 0.4)} /></linearGradient>
        <linearGradient id={`${g}b`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={tint(burnCol, 0.35)} /><stop offset="0.5" stopColor={burnCol} /><stop offset="1" stopColor={shade(burnCol, 0.4)} /></linearGradient>
        <linearGradient id={`${g}w`} x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor={tint(C.bad, 0.3)} /><stop offset="0.5" stopColor={C.bad} /><stop offset="1" stopColor={shade(C.bad, 0.5)} /></linearGradient>
      </defs>
      {/* track */}
      <rect x={6} y={cy + ph / 2 + 10} width={wallX - 6} height={6} rx={3} fill="#1d2741" opacity={prog(c.k, 6)} />
      {Array.from({ length: n }, (_, i) => {
        const x = 20 + i * (pw + gap);
        const kk = c.k - i * every;
        const burn = o.burnAt !== undefined && i >= o.burnAt;
        if (kk < 0) return <rect key={i} x={x} y={cy - ph / 2} width={pw} height={ph} rx={12} fill="none" stroke="#26314d" strokeWidth={3} opacity={prog(c.k, 6)} />;
        const s = at([1.35, 1.1, 1.0], kk);
        const pc = burn ? burnCol : c.col;
        return (
          <g key={i} transform={`translate(${x + pw / 2} ${cy}) scale(${s})`} style={{ filter: `drop-shadow(0 0 ${kk < 4 ? 22 : 8 + 8 * c.p}px ${alpha(pc, 0.8)})` }}>
            <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} rx={12} fill={`url(#${g}${burn ? "b" : "p"})`} />
            <rect x={-pw / 2 + 6} y={-ph / 2 + 5} width={pw - 12} height={10} rx={5} fill="rgba(255,255,255,0.45)" />
            {kk < 3 && <rect x={-pw / 2} y={-ph / 2} width={pw} height={ph} rx={12} fill="#fff" opacity={1 - kk / 3} />}
            <text x={0} y={22} textAnchor="middle" fontFamily={ANTON} fontSize={58} fill="#fff" stroke={shade(pc, 0.5)} strokeWidth={3} style={{ paintOrder: "stroke" }}>{i + 1}</text>
          </g>
        );
      })}
      {ghost > 0 && (() => {
        const kk = c.k - done;
        const op = prog(kk, 6);
        const x0 = 20 + n * (pw + gap);
        return (
          <g opacity={op}>
            {Array.from({ length: ghost }, (_, j) => (
              <rect key={j} x={x0 + j * (pw + gap)} y={cy - ph / 2} width={pw} height={ph} rx={12} fill={alpha(c.col, 0.08 + 0.08 * c.p)}
                stroke={tint(c.col, 0.3)} strokeWidth={4} strokeDasharray="10 9" strokeDashoffset={-c.k * 0.8} />
            ))}
            <text x={x0 + (ghost * (pw + gap) - gap) / 2} y={cy + ph / 2 + 74} textAnchor="middle" fontFamily={ANTON} fontSize={54} fill={tint(c.col, 0.4)}
              style={{ filter: `drop-shadow(0 0 10px ${c.col})` }}>{(o.ghostLabel ?? "1-2 more").toUpperCase()}</text>
          </g>
        );
      })()}
      <g opacity={prog(c.k, 5)} style={{ filter: `drop-shadow(0 0 ${14 + 30 * wallFlash + 8 * c.p}px ${C.bad})` }}>
        <rect x={wallX} y={cy - wallH / 2 + 20} width={wallW} height={wallH} rx={6} fill={`url(#${g}w)`} />
        {Array.from({ length: 7 }, (_, j) => <rect key={j} x={wallX} y={cy - wallH / 2 + 32 + j * 38} width={wallW} height={14} fill="rgba(0,0,0,0.28)" transform={`skewY(-28)`} style={{ transformOrigin: `${wallX}px ${cy - wallH / 2 + 32 + j * 38}px` }} />)}
        {wallFlash > 0 && <rect x={wallX} y={cy - wallH / 2 + 20} width={wallW} height={wallH} rx={6} fill="#fff" opacity={wallFlash} />}
        <text x={wallX + wallW / 2} y={cy - wallH / 2 - 4} textAnchor="middle" fontFamily={ANTON} fontSize={66} fill={tint(C.bad, 0.15)}
          transform={`translate(${wallX + wallW / 2} ${cy - wallH / 2 - 20}) scale(${1 + 0.25 * wallFlash}) translate(${-(wallX + wallW / 2)} ${-(cy - wallH / 2 - 20)})`}>{(o.wall ?? "failure").toUpperCase()}</text>
      </g>
    </svg>
  );
};

// ---------- 5. line graph ----------
const smooth = (pts: [number, number][]) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
};
const yAt = (pts: [number, number][], x: number) => {
  for (let i = 0; i < pts.length - 1; i++) {
    if (x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ease.inOutSine(clamp01(t)); }
  }
  return pts[pts.length - 1][1];
};
const Graph: React.FC<{ o: Extract<PropOverlay, { type: "graph" }>; c: Ctx }> = ({ o, c }) => {
  const VW = 1000, VH = 580, x0 = 90, y0 = 500, pw = 720, ph = 420;
  const g = c.uid;
  const draw = o.draw ?? 40;
  const t = ease.inOutSine(prog(c.k - 6, draw));
  const toPts = (v: number[]) => v.map((y, i) => [x0 + (i / (v.length - 1)) * pw, y0 - clamp01(y) * ph] as [number, number]);
  const A = o.a ? toPts(o.a) : null, B = toPts(o.b);
  const hx = x0 + pw * t;
  const axis = prog(c.k, 6);
  const lbl = prog(c.k - 6 - draw, 6);
  const aCol = o.aColor ?? "#7d8597";
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <clipPath id={`${g}c`}><rect x={x0 - 20} y={0} width={pw * t + 20} height={VH} /></clipPath>
        <linearGradient id={`${g}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.col} stopOpacity={0.45} /><stop offset="1" stopColor={c.col} stopOpacity={0} /></linearGradient>
      </defs>
      <rect x={x0 - 30} y={y0 - ph - 40} width={pw + 70} height={ph + 80} rx={24} fill="rgba(10,16,32,0.55)" stroke="#1f2a45" strokeWidth={2} opacity={axis} />
      {[0.25, 0.5, 0.75, 1].map((v) => <line key={v} x1={x0} x2={x0 + pw * axis} y1={y0 - v * ph} y2={y0 - v * ph} stroke="#1c2640" strokeWidth={2} strokeDasharray="6 8" />)}
      <line x1={x0} y1={y0} x2={x0 + pw * axis + 10} y2={y0} stroke="#8a93a8" strokeWidth={4} strokeLinecap="round" />
      <line x1={x0} y1={y0} x2={x0} y2={y0 - (ph + 10) * axis} stroke="#8a93a8" strokeWidth={4} strokeLinecap="round" />
      {o.xLabel && <text x={x0 + pw} y={y0 + 54} textAnchor="end" fontFamily={ANTON} fontSize={38} fill="#aab2c5" opacity={axis} letterSpacing={3}>{o.xLabel.toUpperCase()}</text>}
      {o.yLabel && <text transform={`translate(${x0 - 34} ${y0 - ph / 2}) rotate(-90)`} textAnchor="middle" fontFamily={ANTON} fontSize={38} fill="#aab2c5" opacity={axis} letterSpacing={3}>{o.yLabel.toUpperCase()}</text>}
      <g clipPath={`url(#${g}c)`}>
        <path d={`${smooth(B)} L${x0 + pw},${y0} L${x0},${y0} Z`} fill={`url(#${g}a)`} />
        {A && <path d={smooth(A)} stroke={aCol} strokeWidth={9} fill="none" strokeLinecap="round" strokeDasharray={o.aDashed ? "4 18" : undefined} />}
        <path d={smooth(B)} stroke={c.col} strokeWidth={11} fill="none" strokeLinecap="round" style={{ filter: `drop-shadow(0 0 ${10 + 10 * c.p}px ${c.col})` }} />
        <path d={smooth(B)} stroke="#fff" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} />
      </g>
      {t > 0 && A && <circle cx={hx} cy={yAt(A, hx)} r={11} fill={aCol} />}
      {t > 0 && <circle cx={hx} cy={yAt(B, hx)} r={14 + 3 * c.p} fill="#fff" stroke={c.col} strokeWidth={6} style={{ filter: `drop-shadow(0 0 14px ${c.col})` }} />}
      {A && o.aLabel && <text x={x0 + pw + 30} y={A[A.length - 1][1] + 14} fontFamily={ANTON} fontSize={42} fill={aCol} opacity={lbl}>{o.aLabel.toUpperCase()}</text>}
      {o.bLabel && <text x={x0 + pw + 30} y={B[B.length - 1][1] + 14} fontFamily={ANTON} fontSize={46} fill={tint(c.col, 0.2)} opacity={lbl} style={{ filter: `drop-shadow(0 0 10px ${c.col})` }}>{o.bLabel.toUpperCase()}</text>}
    </svg>
  );
};

// ---------- 6. gauge ----------
const Gauge: React.FC<{ o: Extract<PropOverlay, { type: "gauge" }>; c: Ctx }> = ({ o, c }) => {
  const VW = 760, VH = 600, cx = 380, cy = 380, R = 300, sw = 54;
  const sweep = o.sweep ?? 24;
  const t = prog(c.k - 4, sweep);
  const v = clamp01(o.value) * outBack(t) + (t >= 1 ? Math.sin(c.land * 0.6) * 0.004 * Math.max(0, 1 - c.land / 20) : 0);
  const segs = 48;
  const lo = o.low ?? C.bad, mid = o.mid ?? C.gold, hi = o.high ?? C.good;
  const colAt = (u: number) => (u < 0.5 ? mix(lo, mid, u * 2) : mix(mid, hi, (u - 0.5) * 2));
  const pt = (u: number, r: number) => [cx - Math.cos(u * Math.PI) * r, cy - Math.sin(u * Math.PI) * r];
  const appear = prog(c.k, 6);
  const [nx, ny] = pt(v, R - 30);
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <path d={`M${cx - R - sw / 2 - 14},${cy} A${R + sw / 2 + 14},${R + sw / 2 + 14} 0 0 1 ${cx + R + sw / 2 + 14},${cy}`} fill="rgba(10,16,32,0.7)" stroke="#27324f" strokeWidth={3} opacity={appear} />
      {Array.from({ length: segs }, (_, i) => {
        const u0 = i / segs, u1 = (i + 1) / segs - 0.004;
        const [ax, ay] = pt(u0, R), [bx, by] = pt(u1, R);
        const on = u0 < v;
        return <path key={i} d={`M${ax},${ay} A${R},${R} 0 0 1 ${bx},${by}`} stroke={on ? colAt(u0) : shade(colAt(u0), 0.75)} strokeWidth={sw} fill="none" opacity={appear}
          style={on ? { filter: `drop-shadow(0 0 ${6 + 6 * c.p}px ${colAt(u0)})` } : undefined} />;
      })}
      {Array.from({ length: 11 }, (_, i) => { const [ax, ay] = pt(i / 10, R - sw / 2 - 10), [bx, by] = pt(i / 10, R - sw / 2 - (i % 5 ? 24 : 38)); return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke="#9aa3b8" strokeWidth={i % 5 ? 3 : 5} opacity={appear} />; })}
      <g style={{ filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.8))" }} opacity={appear}>
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke="#fff" strokeWidth={12} strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={nx} y2={ny} stroke={colAt(v)} strokeWidth={5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={30} fill="#d9dce2" stroke="#fff" strokeWidth={3} />
        <circle cx={cx} cy={cy} r={14} fill={colAt(v)} />
      </g>
      {o.showValue !== false && <text x={cx} y={cy + 130} textAnchor="middle" fontFamily={ANTON} fontSize={96} fill="#fff" opacity={appear} style={{ filter: `drop-shadow(0 0 12px ${colAt(v)})` }}>{Math.round(v * 100)}%</text>}
      {o.label && <text x={cx} y={cy + (o.showValue !== false ? 200 : 110)} textAnchor="middle" fontFamily={ANTON} fontSize={54} fill="#aab2c5" opacity={appear} letterSpacing={4}>{o.label.toUpperCase()}</text>}
    </svg>
  );
};

// ---------- 7. mystery cards ----------
const Mystery: React.FC<{ o: Extract<PropOverlay, { type: "mystery" }>; c: Ctx }> = ({ o, c }) => {
  const W = o.cardW ?? 280, H = W * 1.36;
  return (
    <div style={{ display: "flex", gap: 34, padding: 30, perspective: 1400 }}>
      {o.cards.map((cd, i) => {
        const col = cd.color ?? c.col;
        const ke = c.k - i * 4;
        const te = outBack(prog(ke, 8));
        const fk = cd.flipAt !== undefined ? c.f - cd.flipAt : -1;
        const flipT = clamp01(fk / 9);
        const showFront = cd.flipAt === undefined ? !cd.q : fk >= 5;
        const rot = cd.flipAt === undefined || fk < 0 ? 0 : flipT < 0.5 ? flipT * 180 : (flipT - 1) * 180;
        const flash = fk >= 3 && fk < 9 ? Math.max(0, 1 - Math.abs(fk - 5) / 3) : 0;
        const isQ = !showFront;
        const pulse = 0.5 + 0.5 * Math.sin(((c.k + i * 15) / 30) * Math.PI * 2);
        return (
          <div key={i} style={{ position: "relative", width: W, height: H, opacity: ke < 0 ? 0 : 1,
            transform: `translateY(${(1 - te) * 80}px) rotateY(${rot}deg) scale(${fk >= 9 && fk < 13 ? at([1.08, 1.05, 1.02, 1], fk - 9) : 1})` }}>
            <div style={{
              position: "absolute", inset: 0, borderRadius: 24,
              background: isQ ? `radial-gradient(circle at 50% 40%, ${alpha(col, 0.35)} 0%, #0c1222 70%)` : `linear-gradient(165deg, ${tint(col, 0.15)} 0%, ${shade(col, 0.35)} 100%)`,
              border: `4px solid ${isQ ? col : tint(col, 0.45)}`,
              boxShadow: `0 0 ${(isQ ? 20 + 26 * pulse : 26 + 20 * c.p)}px ${alpha(col, 0.7)}, inset 0 2px 0 rgba(255,255,255,0.25)`,
              display: "flex", alignItems: "center", justifyContent: "center", padding: 18, overflow: "hidden",
            }}>
              {isQ
                ? <div style={{ ...anton(W * 0.62, tint(col, 0.15)), textShadow: `0 0 ${18 + 16 * pulse}px ${col}, 0 6px 0 ${shade(col, 0.55)}` }}>?</div>
                : <div style={{ ...anton(cd.size ?? W * 0.17), whiteSpace: "normal", textAlign: "center", textShadow: `0 3px 0 ${shade(col, 0.6)}` }}>
                    {cd.icon && <div style={{ fontSize: W * 0.34, lineHeight: 1.1, marginBottom: 8 }}>{cd.icon}</div>}
                    {cd.text}
                  </div>}
              <div style={{ position: "absolute", left: 4, right: 4, top: 4, height: "38%", borderRadius: "20px 20px 50% 50%", background: "linear-gradient(rgba(255,255,255,0.14), transparent)" }} />
              {flash > 0 && <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: flash }} />}
            </div>
            {fk >= 5 && <Burst k={fk - 5} col={col} seed={c.uid + i} r={200} n={18} life={18} />}
          </div>
        );
      })}
    </div>
  );
};

// ---------- 8. mistake card + recap ----------
const XCard: React.FC<{ o: Extract<PropOverlay, { type: "xcard" }>; c: Ctx }> = ({ o, c }) => {
  const col = o.color ?? C.bad;
  const s = at([1.55, 1.2, 0.96, 1.01, 1], c.k);
  const shake = c.k >= 2 && c.k < 6 ? [8, -6, 4, -2][c.k - 2] : 0;
  const warn = c.k > 8 ? 0.5 + 0.5 * Math.cos(((c.k - 8) / 10) * Math.PI * 2) : 1; // warning pulse every 10 f
  const title = o.title ?? (o.n !== undefined ? `Mistake ${o.n}` : "Mistake");
  return (
    <div style={{ padding: 40 }}>
      <div style={{ width: o.w ?? 620, transform: `translateX(${shake}px) scale(${s}) rotate(${o.rot ?? -2}deg)`, opacity: c.k === 0 ? 0.6 : 1,
        borderRadius: 26, overflow: "hidden", border: `4px solid ${tint(col, 0.25)}`,
        boxShadow: `0 0 ${24 + 30 * warn}px ${alpha(col, 0.55 + 0.3 * warn)}, 0 20px 40px rgba(0,0,0,0.7)` }}>
        <div style={{ background: `linear-gradient(180deg, ${tint(col, 0.2)} 0%, ${col} 50%, ${shade(col, 0.25)} 100%)`, padding: "18px 28px", display: "flex", alignItems: "center", gap: 20 }}>
          <svg width={56} height={56} viewBox="0 0 56 56"><circle cx={28} cy={28} r={26} fill="#fff" /><path d="M18,18 L38,38 M38,18 L18,38" stroke={col} strokeWidth={7} strokeLinecap="round" /></svg>
          <div style={{ ...anton(52), letterSpacing: 4, textShadow: `0 3px 0 ${shade(col, 0.5)}` }}>{title}</div>
        </div>
        <div style={{ background: `linear-gradient(180deg, ${shade(col, 0.72)} 0%, #0b0d16 100%)`, padding: "28px 30px 32px" }}>
          <div style={{ ...anton(o.size ?? 54), whiteSpace: "normal", lineHeight: 1.12 }}>{o.text}</div>
        </div>
      </div>
    </div>
  );
};

const Recap: React.FC<{ o: Extract<PropOverlay, { type: "recap" }>; c: Ctx }> = ({ o, c }) => {
  const every = o.every ?? 12;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 20, padding: 30, width: o.w ?? 1000 }}>
      {o.rows.map((r, i) => {
        const col = r.color ?? c.col;
        const kk = c.k - i * every;
        const t = ease.outExpo(prog(kk, 8));
        const ck = kk - 5;
        return (
          <div key={i} style={{ position: "relative", display: "flex", alignItems: "center", gap: 26, padding: "18px 26px", borderRadius: 22,
            opacity: kk < 0 ? 0 : Math.min(1, 0.4 + kk / 3), transform: `translateX(${(1 - t) * -140}px)`,
            background: "linear-gradient(90deg, rgba(22,32,56,0.95) 0%, rgba(10,15,30,0.9) 100%)",
            border: `3px solid ${ck >= 0 ? alpha(col, 0.8) : "#25304b"}`, boxShadow: ck >= 0 ? `0 0 ${16 + 14 * c.p}px ${alpha(col, 0.45)}` : "none" }}>
            <div style={{ position: "relative", width: 70, height: 70, flex: "none" }}>
              <div style={{ position: "absolute", inset: 0, borderRadius: 35, border: `4px solid ${alpha(col, 0.5)}` }} />
              {ck >= 0 && (
                <div style={{ position: "absolute", inset: 0, borderRadius: 35, background: `radial-gradient(circle at 35% 30%, ${tint(col, 0.4)}, ${col} 60%, ${shade(col, 0.3)})`,
                  transform: `scale(${at([0.3, 1.3, 1.05, 1], ck)})`, boxShadow: `0 0 20px ${col}`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <svg width={44} height={44} viewBox="0 0 30 30"><path d="M5,16 L12,23 L25,8" stroke="#fff" strokeWidth={4.5} fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </div>
              )}
              {ck >= 0 && <Burst k={ck} col={col} seed={c.uid + i} r={110} n={12} life={14} />}
            </div>
            <div style={{ ...anton(o.size ?? 58), whiteSpace: "normal" }}>{r.text}</div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- 9. arc / arrow / strike / ring (frame-space) ----------
const curve = (o: { from: [number, number]; to: [number, number]; bend?: number }, Wd: number, Hd: number, bendDef: number) => {
  const P0 = [o.from[0] * Wd, o.from[1] * Hd], P2 = [o.to[0] * Wd, o.to[1] * Hd];
  const dx = P2[0] - P0[0], dy = P2[1] - P0[1];
  const b = o.bend ?? bendDef;
  const P1 = [(P0[0] + P2[0]) / 2 + dy * b, (P0[1] + P2[1]) / 2 - dx * b];
  const pt = (t: number) => [0, 1].map((j) => (1 - t) * (1 - t) * P0[j] + 2 * (1 - t) * t * P1[j] + t * t * P2[j]) as [number, number];
  const tan = (t: number) => [0, 1].map((j) => 2 * (1 - t) * (P1[j] - P0[j]) + 2 * t * (P2[j] - P1[j])) as [number, number];
  return { pt, tan, P2 };
};
const ArcView: React.FC<{ o: Extract<PropOverlay, { type: "arc" | "arrow" }>; c: Ctx }> = ({ o, c }) => {
  const isArrow = o.type === "arrow";
  const cv = curve(o, c.Wd, c.Hd, isArrow ? 0 : 0.3);
  const draw = o.draw ?? (isArrow ? 6 : 14);
  const t = ease.outQuad(prog(c.k + 1, draw));
  const N = 64;
  const pts = Array.from({ length: Math.max(2, Math.ceil(N * t) + 1) }, (_, i) => cv.pt(Math.min(t, i / N)));
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
  const [hx, hy] = cv.pt(t);
  const [tx, ty] = cv.tan(Math.max(0.001, t));
  const ang = (Math.atan2(ty, tx) * 180) / Math.PI;
  const sw = o.width ?? 8;
  const hs = sw * 3.2;
  const dotEvery = o.dotEvery ?? (isArrow ? 30 : 40);
  const showDot = (o.dot ?? isArrow) && c.k > draw + 4;
  const dt = showDot ? ((c.k - draw - 4) % dotEvery) / dotEvery : 0;
  const [dxp, dyp] = cv.pt(ease.inOutSine(dt));
  const lt = prog(c.k - draw + 2, 5);
  const [ex, ey] = cv.tan(1);
  const el = Math.hypot(ex, ey) || 1;
  const lx = cv.P2[0] + (ex / el) * (40 + hs) + (o.labelDx ?? 0) * c.Wd, ly = cv.P2[1] + (ey / el) * (40 + hs) + (o.labelDy ?? 0) * c.Hd;
  return (
    <svg width={c.Wd} height={c.Hd} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <path d={d} stroke={alpha(c.col, 0.35)} strokeWidth={sw * 3} fill="none" strokeLinecap="round" style={{ filter: "blur(6px)" }} />
      <path d={d} stroke={c.col} strokeWidth={sw} fill="none" strokeLinecap="round" strokeDasharray={o.dashed ? `${sw * 1.6} ${sw * 1.8}` : undefined}
        style={{ filter: `drop-shadow(0 0 ${8 + 8 * c.p}px ${c.col})` }} />
      {!o.dashed && <path d={d} stroke="#fff" strokeWidth={sw * 0.35} fill="none" strokeLinecap="round" opacity={0.85} />}
      {(o.head ?? true) && t > 0.05 && (
        <g transform={`translate(${hx} ${hy}) rotate(${ang})`} style={{ filter: `drop-shadow(0 0 10px ${c.col})` }}>
          <path d={`M${hs * 0.9},0 L${-hs * 0.6},${-hs * 0.75} L${-hs * 0.25},0 L${-hs * 0.6},${hs * 0.75} Z`} fill={c.col} stroke="#fff" strokeWidth={2} strokeLinejoin="round" />
        </g>
      )}
      {showDot && <circle cx={dxp} cy={dyp} r={sw * 1.3} fill="#fff" opacity={Math.sin(dt * Math.PI)} style={{ filter: `drop-shadow(0 0 12px ${c.col}) drop-shadow(0 0 4px #fff)` }} />}
      {o.label && (
        <g opacity={lt} transform={`translate(${lx} ${ly + (1 - lt) * 12})`}>
          <text x={0} y={0} textAnchor={o.labelAnchor ?? (ex >= 0 ? "start" : "end")} dominantBaseline="middle" fontFamily={ANTON} fontSize={0.055 * 1080 / ANTON_CAP}
            fill="#fff" stroke="#000" strokeWidth={5} style={{ paintOrder: "stroke", filter: `drop-shadow(0 0 10px ${alpha(c.col, 0.9)})` }}>{o.label.toUpperCase()}</text>
        </g>
      )}
    </svg>
  );
};

const Strike: React.FC<{ o: Extract<PropOverlay, { type: "strike" }>; c: Ctx }> = ({ o, c }) => {
  const col = o.color ?? C.bad;
  const w = o.w * c.Wd * 1.08, th = (o.thick ?? 0.009) * 1080;
  const t = ease.outQuad(prog(c.k + 1, o.draw ?? 4));
  const cx = (o.x ?? 0.5) * c.Wd, cy = (o.y ?? 0.5) * c.Hd;
  return (
    <div style={{ position: "absolute", left: cx - w / 2, top: cy - th / 2, width: w, height: th, transform: `rotate(${o.rot ?? -4}deg)` }}>
      <div style={{ width: `${t * 100}%`, height: "100%", borderRadius: th, background: `linear-gradient(180deg, ${tint(col, 0.35)}, ${col} 50%, ${shade(col, 0.3)})`,
        boxShadow: `0 0 ${14 + 10 * c.p}px ${col}, 0 3px 0 rgba(0,0,0,0.5)` }} />
    </div>
  );
};

const Ring: React.FC<{ o: Extract<PropOverlay, { type: "ring" }>; c: Ctx }> = ({ o, c }) => {
  const R = (o.r ?? 0.16) * 1080;
  const rings = o.rings ?? 3;
  const life = o.life ?? 16;
  const rep = o.repeat;
  const kk = rep ? c.k % rep : c.k;
  const cx = (o.x ?? 0.5) * c.Wd, cy = (o.y ?? 0.5) * c.Hd;
  return (
    <svg width={c.Wd} height={c.Hd} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      {kk < 4 && <circle cx={cx} cy={cy} r={R * 0.25 * (1 + kk * 0.3)} fill={tint(c.col, 0.5)} opacity={0.7 * (1 - kk / 4)} style={{ filter: "blur(8px)" }} />}
      {Array.from({ length: rings }, (_, i) => {
        const t = prog(kk - i * 3, life);
        if (kk - i * 3 < 0 || t >= 1) return null;
        const e = ease.outExpo(t);
        return <circle key={i} cx={cx} cy={cy} r={R * (0.15 + 0.85 * e) * (1 - i * 0.12)} fill="none" stroke={i === 0 ? "#fff" : c.col}
          strokeWidth={(i === 0 ? 10 : 7) * (1 - t) + 1} opacity={(1 - t) * (i === 0 ? 0.9 : 0.75)} style={{ filter: `drop-shadow(0 0 10px ${c.col})` }} />;
      })}
    </svg>
  );
};

// ---------- 10. dumbbells ----------
const Dumbbell: React.FC<{ s: number; col: string; uid: string; p: number; ghost?: boolean }> = ({ s, col, uid, p, ghost }) => {
  const hl = 230, ht = 40, pw1 = 66, ph1 = 300, pw2 = 52, ph2 = 236, cap = 22;
  const W = hl + 2 * (pw1 + pw2 + cap) + 20;
  const H = ph1 + 20;
  const cx = W / 2, cy = H / 2;
  const g = `${uid}db`;
  const plate = (x: number, w: number, h: number, key: string) => ghost
    ? <rect key={key} x={x} y={cy - h / 2} width={w} height={h} rx={10} fill="none" stroke={tint(col, 0.3)} strokeWidth={4} strokeDasharray="9 8" />
    : (
      <g key={key}>
        <rect x={x} y={cy - h / 2} width={w} height={h} rx={10} fill={`url(#${g}p)`} stroke={alpha(col, 0.6 + 0.4 * p)} strokeWidth={3} />
        <rect x={x + 5} y={cy - h / 2 + 8} width={6} height={h - 16} rx={3} fill="rgba(255,255,255,0.35)" />
      </g>
    );
  return (
    <svg width={W * s} height={H * s} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <linearGradient id={`${g}h`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f4f5f7" /><stop offset="0.45" stopColor="#9da1a9" /><stop offset="0.55" stopColor="#5a5e66" /><stop offset="1" stopColor="#c9ccd2" /></linearGradient>
        <linearGradient id={`${g}p`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#5a606d" /><stop offset="0.35" stopColor="#2b2f39" /><stop offset="1" stopColor="#11141a" /></linearGradient>
      </defs>
      {ghost
        ? <rect x={cx - hl / 2 - 10} y={cy - ht / 2} width={hl + 20} height={ht} rx={ht / 2} fill="none" stroke={tint(col, 0.3)} strokeWidth={4} strokeDasharray="9 8" />
        : <rect x={cx - hl / 2 - 10} y={cy - ht / 2} width={hl + 20} height={ht} rx={ht / 2} fill={`url(#${g}h)`} />}
      {!ghost && Array.from({ length: 9 }, (_, i) => <line key={i} x1={cx - 70 + i * 17} x2={cx - 78 + i * 17} y1={cy - ht / 2 + 3} y2={cy + ht / 2 - 3} stroke="rgba(0,0,0,0.25)" strokeWidth={2} />)}
      {plate(cx - hl / 2 - pw1, pw1, ph1, "l1")}
      {plate(cx - hl / 2 - pw1 - pw2, pw2, ph2, "l2")}
      {plate(cx + hl / 2, pw1, ph1, "r1")}
      {plate(cx + hl / 2 + pw1, pw2, ph2, "r2")}
      {!ghost && <rect x={cx - hl / 2 - pw1 - pw2 - cap} y={cy - 34} width={cap} height={68} rx={5} fill={`url(#${g}h)`} />}
      {!ghost && <rect x={cx + hl / 2 + pw1 + pw2} y={cy - 34} width={cap} height={68} rx={5} fill={`url(#${g}h)`} />}
    </svg>
  );
};

const Dumbbells: React.FC<{ o: Extract<PropOverlay, { type: "dumbbells" }>; c: Ctx }> = ({ o, c }) => {
  const sizes = o.sizes ?? [1, 0.55];
  const cols = o.colors ?? [C.bad, c.col];
  const labels = o.labels ?? [];
  const lab = (text: string | undefined, col: string, op: number) => text
    ? <div style={{ ...anton(0.05 * 1080), textAlign: "center", marginBottom: 26, opacity: op, letterSpacing: 4, textShadow: `0 0 16px ${alpha(col, 0.9)}, 0 3px 0 #000` }}>{text}</div>
    : null;
  if (o.mode === "step") {
    const sk = (o.stepAt ?? o.at + 30) - o.at;
    const k2 = c.k - sk;
    const sz = k2 < 0 ? sizes[0] : sizes[0] + (sizes[1] - sizes[0]) * outBack(prog(k2, 7));
    const t = outBack(prog(c.k, 8));
    return (
      <div style={{ padding: 40, display: "flex", flexDirection: "column", alignItems: "center", width: 900 * Math.max(...sizes) }}>
        {lab(k2 >= 0 ? labels[1] ?? labels[0] : labels[0], k2 >= 0 ? cols[1] : cols[0], prog(c.k - 4, 5))}
        <div style={{ position: "relative", transform: `translateY(${(1 - t) * -90}px)`, opacity: c.k === 0 ? 0.4 : 1, filter: `drop-shadow(0 0 ${12 + 18 * c.p}px ${alpha(k2 >= 0 ? cols[1] : cols[0], 0.7)})` }}>
          <Dumbbell s={sz} col={k2 >= 0 ? cols[1] : cols[0]} uid={c.uid} p={c.p} />
          {k2 >= 0 && k2 < 3 && <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: 0.6 * (1 - k2 / 3), borderRadius: 30, mixBlendMode: "screen" }} />}
          <Burst k={k2} col={cols[1]} seed={c.uid + "s"} r={300} n={22} />
          {k2 >= 0 && (
            <div style={{ position: "absolute", right: -110, top: -70, ...anton(80, "#fff"), transform: `scale(${at([0.3, 1.3, 1], k2)})`, textShadow: `0 0 18px ${cols[1]}` }}>{o.stepText ?? "+"}</div>
          )}
        </div>
      </div>
    );
  }
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 90, padding: 40 }}>
      {[0, 1].map((i) => {
        const kk = c.k - i * 6;
        const t = outBack(prog(kk, 8));
        return (
          <div key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", opacity: kk < 0 ? 0 : 1 }}>
            {lab(labels[i], cols[i], prog(kk - 6, 5))}
            <div style={{ transform: `translateY(${(1 - t) * -110}px)`, filter: `drop-shadow(0 0 ${12 + 16 * c.p}px ${alpha(cols[i], 0.65)})` }}>
              <Dumbbell s={sizes[i]} col={cols[i]} uid={c.uid + i} p={c.p} ghost={o.ghost?.[i]} />
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------- dispatcher ----------
const FULL = new Set(["arc", "arrow", "strike", "ring"]);
export const PROP_TYPES = new Set(["bignum", "week", "stairs", "repbar", "graph", "gauge", "mystery", "xcard", "recap", "arc", "arrow", "strike", "ring", "dumbbells"]);

export const Prop: React.FC<{ o: PropOverlay; f: number; uid: string }> = ({ o, f, uid }) => {
  const L = useLook();
  const full = FULL.has(o.type);
  const def = o.type === "ring" ? (o.repeat ? DEF_DUR : (o.life ?? 16) + 8) : o.type === "strike" ? 90 : DEF_DUR;
  const reflect = ["week", "stairs", "recap", "dumbbells", "mystery"].includes(o.type);
  const landAt = o.type === "stairs" ? stairsBurst(o) + 4 : o.type === "week" ? 30 : 8;
  return (
    <Shell o={o} f={f} L={L} uid={uid} def={def} reflect={reflect} full={full} landAt={landAt} draw={(c) => {
      switch (o.type) {
        case "bignum": return <BigNum o={o} c={c} />;
        case "week": return <Week o={o} c={c} />;
        case "stairs": return (
          <div style={{ position: "relative", padding: 30 }}>
            <Stairs o={o} c={c} />
            <div style={{ position: "absolute", right: 120, top: 90 }}><Burst k={c.k - stairsBurst(o)} col={c.col} seed={c.uid} r={220} n={20} /></div>
          </div>
        );
        case "repbar": return <div style={{ padding: 30 }}><RepBar o={o} c={c} /></div>;
        case "graph": return <div style={{ padding: 30 }}><Graph o={o} c={c} /></div>;
        case "gauge": return <div style={{ padding: 30 }}><Gauge o={o} c={c} /></div>;
        case "mystery": return <Mystery o={o} c={c} />;
        case "xcard": return <XCard o={o} c={c} />;
        case "recap": return <Recap o={o} c={c} />;
        case "arc": case "arrow": return <ArcView o={o} c={c} />;
        case "strike": return <Strike o={o} c={c} />;
        case "ring": return <Ring o={o} c={c} />;
        case "dumbbells": return <Dumbbells o={o} c={c} />;
      }
    }} />
  );
};

// ---------- demo story (Root.tsx "PropsDemo"): one shot per prop, 110 f each ----------
const G = C.good, B = C.blue, GO = C.gold, PU = C.purple;
export const propsDemoStory: Story = {
  captions: [],
  shots: ([
    [{ type: "bignum", at: 4, text: "12-20", caption: "REPS", color: GO, y: 0.42 }],
    [{ type: "bignum", at: 4, text: "3×", then: "15", thenAt: 16, caption: "SETS × REPS", color: B, y: 0.42 }],
    [{ type: "week", at: 4, on: [0, 3], color: G, caption: "TWICE A WEEK", y: 0.4 }],
    [{ type: "stairs", at: 4, values: [15, 16, 17, 18], label: "Reps", color: G, y: 0.42 }],
    [{ type: "repbar", at: 4, count: 10, burnAt: 7, ghost: 2, color: G, y: 0.45 }],
    [{ type: "graph", at: 4, a: [0.3, 0.34, 0.35, 0.35, 0.36], b: [0.3, 0.4, 0.55, 0.72, 0.92], aLabel: "Stop at the burn", bLabel: "Push past it", xLabel: "Weeks", yLabel: "Growth", color: G, x: 0.45 }],
    [{ type: "gauge", at: 4, value: 0.85, label: "Recovery", y: 0.45 }],
    [{ type: "mystery", at: 4, color: PU, cards: [{ text: "Side delts", color: B }, { q: true, text: "Rear delts", flipAt: 40 }, { q: true }] }],
    [{ type: "xcard", at: 4, n: 1, text: "Going too heavy and swinging the weight", x: 0.5, y: 0.45 }, { type: "ring", at: 4, x: 0.5, y: 0.45, r: 0.3, color: C.bad }],
    [{ type: "recap", at: 4, rows: [{ text: "Train all three heads", color: B }, { text: "12-20 reps, close to failure", color: GO }, { text: "Beat last week by one rep", color: G }] }],
    [
      { type: "label", at: 2, text: "Out to the side", x: 0.08, y: 0.2, color: B },
      { type: "arc", at: 10, from: [0.3, 0.75], to: [0.62, 0.35], bend: 0.35, label: "Out to the walls", color: B },
      { type: "arrow", at: 20, from: [0.15, 0.85], to: [0.45, 0.85], color: GO },
      { type: "pill", at: 30, text: "Heavy weights", tone: "bad", x: 0.78, y: 0.7 },
      { type: "strike", at: 44, x: 0.78, y: 0.7, w: 0.2 },
      { type: "ring", at: 50, x: 0.62, y: 0.35, color: B },
    ],
    [{ type: "dumbbells", at: 4, labels: ["Too heavy", "Light + clean"], color: G }],
    [{ type: "dumbbells", at: 4, mode: "step", sizes: [0.7, 0.95], labels: ["Last week", "This week"], colors: [B, G], stepAt: 40, stepText: "+2.5" }],
  ] as Story["shots"][number]["overlays"][]).map((overlays, i) => ({ id: `prop${i}`, dur: 110, overlays })),
};
