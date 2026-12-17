// Meadow versions of the code-built prop scenes (Props.tsx). Same shell timings (entrance -> idle tail -> 6 f exit),
// same design space (1 unit = 1 px at 1080p), same geometry and event frames; the floor reflection and bloom are
// replaced by soft painted drop shadows, particle bursts by leaves / sparkles / dandelion seeds.
import React from "react";
import { random } from "remotion";
import { at, clamp01, ease } from "../spec";
import { useLook } from "../Look";
import { M, SANS, SERIF, textWidth, useTheme } from "../Theme";
import type { PropOverlay, PropBase } from "../types";
import {
  Acorn, BrushX, Carved, FrameShape, Leaf, ParchShape, PlankShape, Seed, Sparkle, Sprig, SproutIcon, WatchIcon, brushD, dark, inked, light,
  lineN, mix, outlined, parchCss, polyD, rgba, sansCap, serifCap, shadowPx, wobble,
} from "./Paint";

type Look = ReturnType<typeof useLook>;
type Ctx = { k: number; f: number; p: number; col: string; uid: string; Wd: number; Hd: number; land: number };
type P = [number, number];
type O<K extends PropOverlay["type"]> = Extract<PropOverlay, { type: K }>;

const outBack = (t: number) => { const c1 = 1.70158, c3 = c1 + 1; return t >= 1 ? 1 : 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
const prog = (k: number, frames: number) => clamp01(k / Math.max(1, frames));
const POP3 = [0.3, 1.12, 1.0];
const SLAM = [1.6, 1.25, 1.05, 1.0];
const DEF_DUR = 120;
const EXIT = 6;
const propEnd = (o: { at: number; until?: number; dur?: number }, def = DEF_DUR) => o.until ?? o.at + (o.dur ?? def);

// ---------- burst: leaves, sparkles and dandelion seeds ----------
export const LeafBurst: React.FC<{ k: number; col: string; n?: number; r?: number; life?: number; seed?: string }> = ({ k, col, n = 16, r = 160, life = 18, seed = "b" }) => {
  const lifeL = Math.round(life * 1.5);
  if (k < 0 || k > lifeL) return null;
  return (
    <svg style={{ position: "absolute", left: "50%", top: "50%", overflow: "visible", pointerEvents: "none" }} width={1} height={1}>
      {Array.from({ length: n }, (_, i) => {
        const kind = i % 3; // 0 leaf, 1 sparkle, 2 seed
        const L = kind === 0 ? lifeL : life;
        const t = k / L;
        if (t > 1) return null;
        const a = (i / n) * Math.PI * 2 + random(`${seed}a${i}`) * 0.5;
        const d = r * (0.45 + 0.55 * random(`${seed}d${i}`)) * ease.outExpo(Math.min(1, t * 1.3));
        const fall = kind === 0 ? t * t * 90 : kind === 2 ? -t * 50 : 0;
        const x = Math.cos(a) * d + (kind === 0 ? Math.sin(t * 9 + i) * 10 : 0), y = Math.sin(a) * d + fall;
        const op = 1 - Math.pow(t, 2);
        const sz = 1 + random(`${seed}s${i}`);
        if (kind === 0) return <Leaf key={i} x={x} y={y} s={(18 + 10 * sz) * (1 - 0.3 * t)} rot={(a * 180) / Math.PI + t * 260 * (i % 2 ? 1 : -1)} fill={i % 2 ? M.green : light(col, 0.1)} op={op} />;
        if (kind === 1) return <Sparkle key={i} x={x} y={y} r={(6 + 6 * sz) * (1 - t * 0.6)} fill={i % 2 ? M.sun : M.cream} op={op} rot={t * 90} />;
        return <Seed key={i} x={x} y={y} s={20 + 10 * sz} rot={(a * 180) / Math.PI + 90} op={op} />;
      })}
    </svg>
  );
};

// ---------- shell ----------
const Shell: React.FC<{
  o: PropBase; f: number; L: Look; uid: string; def?: number; ground?: boolean; full?: boolean; noFloat?: boolean; landAt?: number;
  draw: (c: Ctx) => React.ReactNode;
}> = ({ o, f, L, uid, def, ground, full, noFloat, landAt = 8, draw }) => {
  const th = useTheme();
  const end = propEnd(o, def);
  if (f < o.at || f >= end + EXIT) return null;
  const k = f - o.at;
  const q = (Math.min(L.W, L.H) / 1080) * (o.scale ?? 1);
  const Wd = L.W / q, Hd = L.H / q;
  const col = th.c(o.color, M.sky);
  const ex = f >= end ? (f - end + 1) / EXIT : 0;
  const land = Math.max(0, k - landAt);
  const once = land < 12 ? Math.sin((land / 12) * Math.PI) : 0;
  const p = clamp01(0.35 + 0.35 * Math.sin((land / 45) * Math.PI * 2) + once * 0.9) * (k >= landAt ? 1 : 0);
  const fy = noFloat || full ? 0 : 1.5 * Math.sin(((k + o.at * 7) / 90) * Math.PI * 2);
  const c: Ctx = { k, f, p, col, uid, Wd, Hd, land };
  const exitT = ease.outQuad(ex);
  if (full) {
    return (
      <div style={{ position: "absolute", left: 0, top: 0, width: Wd, height: Hd, transform: `scale(${q})`, transformOrigin: "0 0", opacity: 1 - exitT }}>
        <div style={{ position: "absolute", inset: 0 }}>{draw(c)}</div>
      </div>
    );
  }
  const gr = o.reflect ?? ground ?? false; // reflect -> painted ground shadow in meadow
  return (
    <div style={{
      position: "absolute", left: (o.x ?? 0.5) * L.W, top: (o.y ?? 0.45) * L.H, opacity: 1 - exitT,
      transform: `translate(-50%,-50%) translateY(${fy - exitT * 24}px) scale(${q * (1 - 0.08 * exitT)})`,
      filter: exitT > 0 ? `blur(${exitT * 6}px)` : undefined,
    }}>
      <div style={{ position: "relative" }}>
        {gr && <div style={{ position: "absolute", left: "8%", right: "8%", bottom: -18, height: 46, borderRadius: "50%", background: rgba(M.ink, 0.28), filter: "blur(14px)" }} />}
        <div style={{ position: "relative", filter: (o.bloom ?? true) ? shadowPx(10) : undefined }}>{draw(c)}</div>
        {o.burst && <LeafBurst k={k - 2} col={col} seed={uid} r={260} n={22} life={22} />}
      </div>
    </div>
  );
};

// ---------- 1. carved-wood big number ----------
const numParts = (text: string) => text.split(/(×)/).map((s, i) => s === "×"
  ? <span key={i} style={{ fontSize: "0.5em", verticalAlign: "0.32em", margin: "0 0.08em" }}>×</span> : <span key={i}>{s}</span>);
const BigNum: React.FC<{ o: O<"bignum">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  // Fraunces numerals are wide: keep the row inside ~80 % W
  const cap0 = (o.h ?? 0.36) * 1080 * 0.7;
  const rowW = (c0: number) => textWidth(o.text + (o.then ?? ""), SERIF, serifCap(c0), 900) * 1.05 + (o.then ? c0 * 0.12 : 0);
  const cap = Math.min(cap0, cap0 * 1500 / rowW(cap0));
  const px = serifCap(cap);
  const s = at(POP3, c.k);
  const thenAt = (o.thenAt ?? o.at + 10) - o.at;
  const k2 = c.k - thenAt;
  const glint = prog(c.k - 30, 14);
  const tone = mix(c.col, M.wood, 0.55);
  const tcol = th.c(o.thenColor, c.col);
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", padding: 40 }}>
      <div style={{ display: "flex", alignItems: "flex-end", gap: cap * 0.12 }}>
        <div style={{ position: "relative", transform: `scale(${s})`, opacity: c.k === 0 ? 0.6 : 1 }}>
          <svg width={1} height={1} style={{ position: "absolute", left: 0, bottom: cap * 0.18, overflow: "visible" }}><Sprig x={-cap * 0.02} y={0} s={cap * 0.42} rot={-35} flip /></svg>
          <Carved text={numParts(o.text)} px={px} tone={tone} glint={glint} />
          {!o.then && <svg width={1} height={1} style={{ position: "absolute", right: 0, top: cap * 0.2, overflow: "visible" }}><Sprig x={0} y={0} s={cap * 0.36} rot={30} /><Sparkle x={cap * 0.2} y={-cap * 0.1} r={cap * 0.07 * (0.6 + 0.4 * c.p)} /></svg>}
        </div>
        {o.then && (
          <div style={{ position: "relative", transform: `scale(${k2 < 0 ? 1.6 : at(SLAM, k2)})`, opacity: k2 < 0 ? 0 : 1 }}>
            <Carved text={numParts(o.then)} px={px} tone={mix(tcol, M.wood, 0.55)} glint={glint} flash={k2 < 0 ? 0 : at([1, 0.55, 0.2, 0], k2)} />
            <svg width={1} height={1} style={{ position: "absolute", right: 0, top: cap * 0.2, overflow: "visible" }}><Sprig x={0} y={0} s={cap * 0.36} rot={30} /></svg>
            <LeafBurst k={k2} col={tcol} seed={c.uid + "t"} r={cap * 0.8} n={20} />
          </div>
        )}
      </div>
      {o.caption && (
        <div style={{ marginTop: 18, opacity: prog(c.k - 4, 5), transform: `translateY(${(1 - ease.outQuad(prog(c.k - 4, 6))) * 20}px)`, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <div style={{ ...outlined(sansCap(0.055 * 1080), M.cream, 0.17), letterSpacing: 6 }}>{o.caption}</div>
          <svg width={textWidth(o.caption.toUpperCase(), SANS, sansCap(0.055 * 1080), 800) + 40} height={18} style={{ overflow: "visible", marginTop: 4 }}>
            <path d={brushD(wobble(lineN([10, 9], [textWidth(o.caption.toUpperCase(), SANS, sansCap(0.055 * 1080), 800) + 34, 6], 20), 1.5, "bnu"), 12, { seed: "bnU", tin: 0.06, tout: 0.4 })}
              fill={c.col} stroke={M.ink} strokeWidth={2.5} filter="url(#m-brush)" />
          </svg>
        </div>
      )}
    </div>
  );
};

// ---------- 2. week: wooden day tags, lit days sprout + sunshine glow ----------
const Week: React.FC<{ o: O<"week">; c: Ctx }> = ({ o, c }) => {
  const labels = o.labels ?? ["M", "T", "W", "T", "F", "S", "S"];
  const stag = 3;
  const lit0 = (o.litAt ?? o.at + labels.length * stag + 8) - o.at;
  const litOrder = [...o.on].sort((a, b) => a - b);
  const W = 186, H = 250;
  return (
    <div style={{ padding: "20px 20px 10px" }}>
      {o.caption && <div style={{ ...outlined(sansCap(0.06 * 1080), M.cream, 0.17), textAlign: "center", marginBottom: 70, letterSpacing: 6, opacity: prog(c.k - lit0, 5),
        transform: `translateY(${(1 - ease.outQuad(prog(c.k - lit0, 6))) * 16}px)` }}>{o.caption}</div>}
      <div style={{ display: "flex", gap: 24, perspective: 1200 }}>
        {labels.map((d, i) => {
          const t = prog(c.k - i * stag, 7);
          const j = litOrder.indexOf(i);
          const lk = j < 0 ? -1 : c.k - (lit0 + j * 8);
          const lit = lk >= 0;
          const pop = lit ? at([1.18, 1.08, 1.02, 1], lk) : 1;
          const sprout = lit ? outBack(prog(lk, 8)) : 0;
          const sw = Math.sin(((c.k + i * 11) / 60) * Math.PI * 2) * 2; // tags sway on their string
          return (
            <div key={i} style={{ position: "relative", width: W, height: H, opacity: t > 0 ? 1 : 0,
              transform: `rotateX(${(1 - outBack(t)) * -95}deg) scale(${pop}) rotate(${sw}deg)`, transformOrigin: "50% 0%" }}>
              {lit && <div style={{ position: "absolute", inset: -50, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(M.sun, 0.8 + 0.2 * c.p)} 0%, ${rgba(M.sun, 0.35)} 45%, ${rgba(M.sun, 0)} 72%)` }} />}
              <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
                <path d={`M${W / 2},-34 L${W / 2},26`} stroke={M.inkSoft} strokeWidth={4} />
                <PlankShape x={6} y={18} w={W - 12} h={H - 22} base={lit ? mix(M.wood, M.sun, 0.35) : light(M.wood, 0.42)} nails={false} seed={`${c.uid}wk${i}`} sw={4} />
                <circle cx={W / 2} cy={44} r={10} fill={M.ink} opacity={0.75} />
                <circle cx={W / 2} cy={44} r={6} fill={light(M.wood, 0.2)} />
                {/* tick slot -> leaf tick */}
                <g transform={`translate(${W / 2} ${H - 46})`}>
                  {lit ? (
                    <g transform={`scale(${at([0.3, 1.3, 1], lk)})`}>
                      <circle r={30} fill={M.green} stroke={M.ink} strokeWidth={4} />
                      <path d="M-15,1 L-4,12 L16,-11" fill="none" stroke={M.cream} strokeWidth={7} strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                  ) : <circle r={28} fill="none" stroke={M.inkSoft} strokeWidth={3} strokeDasharray="7 6" opacity={0.7} />}
                </g>
                {lit && (
                  <g transform={`translate(${W - 36} 26) scale(${sprout})`}>
                    <path d="M0,0 C0,-18 -4,-30 2,-44" fill="none" stroke={M.ink} strokeWidth={9} strokeLinecap="round" />
                    <path d="M0,0 C0,-18 -4,-30 2,-44" fill="none" stroke={M.stem} strokeWidth={4.5} strokeLinecap="round" />
                    <Leaf x={1} y={-40} s={44} rot={-150} fill={M.green} />
                    <Leaf x={2} y={-44} s={50} rot={-30} fill={light(M.green, 0.15)} />
                  </g>
                )}
              </svg>
              <div style={{ position: "absolute", left: 0, right: 0, top: 70, textAlign: "center", ...outlined(sansCap(70), lit ? M.cream : light(M.parchShade, 0.4), lit ? 0.17 : 0.12),
                opacity: lit ? 1 : 0.85 }}>{d}</div>
              {lit && <LeafBurst k={lk} col={M.sun} seed={c.uid + i} r={130} n={14} life={16} />}
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ---------- 3. stairs: wooden steps with grass tufts ----------
const Tufts: React.FC<{ x: number; y: number; w: number; seed: string }> = ({ x, y, w, seed }) => {
  const n = Math.round(w / 26);
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const bx = x + (i + 0.3 + 0.4 * random(seed + i)) * (w / n);
        const h = 16 + 14 * random(seed + "h" + i);
        // a clump of three curved blades
        return (
          <g key={i}>
            {[-1, 0, 1].map((j) => {
              const lean = j * 9 + (random(seed + "l" + i + j) - 0.5) * 8, hh = h * (j === 0 ? 1 : 0.72);
              const x0 = bx + j * 5;
              return <path key={j} d={`M${x0 - 4},${y + 2} Q${x0 - 1 + lean * 0.2},${y - hh * 0.55} ${x0 + lean},${y - hh} Q${x0 + 2 + lean * 0.3},${y - hh * 0.45} ${x0 + 4},${y + 2} Z`}
                fill={(i + j) % 3 ? M.green : M.moss} stroke={M.ink} strokeWidth={2} strokeLinejoin="round" />;
            })}
          </g>
        );
      })}
    </g>
  );
};
const Stairs: React.FC<{ o: O<"stairs">; c: Ctx }> = ({ o, c }) => {
  const n = o.values.length;
  const every = o.every ?? 8;
  const sw = 230, rise = 92, h0 = 120, dx = 48, dy = -30;
  const top0 = 150;
  const floor = top0 + h0 + (n - 1) * rise;
  const VW = n * sw + dx + 20, VH = floor + 10;
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      {o.values.map((v, i) => {
        const kk = c.k - i * every;
        if (kk < 0) return null;
        const t = outBack(prog(kk, 7));
        const last = i === n - 1;
        const x = 10 + i * sw, hgt = h0 + i * rise, top = floor - hgt;
        const side = `${x + sw},${top} ${x + sw + dx},${top + dy} ${x + sw + dx},${floor + dy} ${x + sw},${floor}`;
        const lid = `${x},${top} ${x + sw},${top} ${x + sw + dx},${top + dy} ${x + dx},${top + dy}`;
        return (
          <g key={i} transform={`translate(0 ${(1 - t) * -140})`} opacity={Math.min(1, kk / 2 + 0.3)}>
            {last && kk > 7 && <ellipse cx={x + sw / 2 + dx / 2} cy={top - 10} rx={sw * 0.8} ry={90} fill={rgba(M.sun, 0.25 + 0.2 * c.p)} style={{ filter: "blur(18px)" }} />}
            <polygon points={side} fill={M.woodDark} stroke={M.ink} strokeWidth={4} strokeLinejoin="round" />
            <polygon points={lid} fill={light(M.wood, 0.25)} stroke={M.ink} strokeWidth={4} strokeLinejoin="round" />
            <PlankShape x={x} y={top} w={sw} h={hgt} base={mix(M.wood, c.col, 0.12)} nails seed={`${c.uid}st${i}`} sw={4} />
            {/* board seams */}
            {Array.from({ length: Math.floor(hgt / 92) }, (_, j) => <path key={j} d={`M${x + 6},${top + 92 * (j + 1)} L${x + sw - 6},${top + 92 * (j + 1) + 2}`} stroke={M.ink} strokeWidth={2.5} opacity={0.5} />)}
            <Tufts x={x + 4} y={top + 2} w={sw - 8} seed={`${c.uid}tf${i}`} />
            <text x={x + sw / 2} y={top + 100} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={104} fill={M.cream} stroke={M.ink} strokeWidth={12}
              style={{ paintOrder: "stroke" }} strokeLinejoin="round">{v}</text>
            {i > 0 && kk < 40 + n * every && (
              <g opacity={clamp01(kk / 3) * (kk > 30 ? clamp01(1 - (kk - 30) / 8) : 1)} transform={`translate(${x + sw / 2 + dx / 2} ${top + dy - 40 - Math.min(kk, 30) * 0.8})`}>
                <ellipse cx={0} cy={-5} rx={64} ry={40} fill={M.parchment} stroke={M.ink} strokeWidth={4} />
                <ellipse cx={0} cy={-5} rx={64} ry={40} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
                <Leaf x={40} y={-36} s={34} rot={-50} fill={M.green} />
                <text x={0} y={16} textAnchor="middle" fontFamily={SERIF} fontWeight={900} fontSize={58} fill={dark(c.col, 0.45)}>+1</text>
              </g>
            )}
          </g>
        );
      })}
      {o.label && <text x={10} y={floor - h0 - 60} fontFamily={SANS} fontWeight={800} fontSize={66} fill={M.cream} stroke={M.ink} strokeWidth={10} style={{ paintOrder: "stroke" }}
        strokeLinejoin="round" opacity={prog(c.k, 6)} letterSpacing={4}>{o.label.toUpperCase()}</text>}
    </svg>
  );
};
const stairsBurst = (o: O<"stairs">) => (o.values.length - 1) * (o.every ?? 8) + 4;

// ---------- 4. repbar: wooden coins rolling up to a "failure" post ----------
const RepBar: React.FC<{ o: O<"repbar">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const n = o.count, ghost = o.ghost ?? 0, every = o.every ?? 5;
  const pw = 80, gap = 16, wallW = 44, wallH = 340;
  const slots = n + ghost;
  const wallX = 20 + slots * (pw + gap) + 26;
  const VW = wallX + wallW + 40, VH = 470;
  const cy = 250, R = 46;
  const done = n * every;
  const hitK = c.k - done - (ghost ? 10 : 0);
  const wallFlash = hitK >= 0 ? Math.max(0, 1 - hitK / 10) : 0;
  const burnCol = th.c(o.burnColor, M.ember);
  const wallLabel = (o.wall ?? "failure").toUpperCase();
  const sl = textWidth(wallLabel, SANS, 58, 800) + 50;
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      {/* log rail */}
      <g opacity={prog(c.k, 6)}>
        <rect x={0} y={cy + R + 8} width={wallX + 10} height={18} rx={9} fill={M.wood} stroke={M.ink} strokeWidth={3.5} />
        <rect x={0} y={cy + R + 8} width={wallX + 10} height={18} rx={9} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
        <Tufts x={6} y={cy + R + 10} w={wallX * 0.25} seed={`${c.uid}rt`} />
      </g>
      {Array.from({ length: n }, (_, i) => {
        const x = 20 + i * (pw + gap) + pw / 2;
        const kk = c.k - i * every;
        const burn = o.burnAt !== undefined && i >= o.burnAt;
        if (kk < 0) return <circle key={i} cx={x} cy={cy} r={R - 4} fill="none" stroke={M.inkSoft} strokeWidth={3} strokeDasharray="8 7" opacity={0.6 * prog(c.k, 6)} />;
        const s = at([1.35, 1.1, 1.0], kk);
        const roll = (1 - prog(kk, 5)) * -90;
        const pc = burn ? burnCol : c.col;
        return (
          <g key={i} transform={`translate(${x} ${cy}) scale(${s}) rotate(${roll})`}>
            {burn && <circle r={R + 12 + 4 * c.p} fill={rgba(burnCol, 0.35)} style={{ filter: "blur(8px)" }} />}
            <circle r={R} fill={mix(M.wood, pc, 0.6)} />
            <circle r={R} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
            <circle r={R} fill="none" stroke={M.ink} strokeWidth={4} />
            <circle r={R * 0.74} fill="none" stroke={dark(mix(M.wood, pc, 0.6), 0.35)} strokeWidth={3} />
            <path d={`M${-R * 0.7},${-R * 0.35} A${R * 0.8},${R * 0.8} 0 0 1 ${R * 0.1},${-R * 0.78}`} fill="none" stroke="#fff2d2" strokeWidth={4} strokeLinecap="round" opacity={0.6} />
            {kk < 3 && <circle r={R} fill={M.cream} opacity={1 - kk / 3} />}
            <text x={0} y={19} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={54} fill={M.cream} stroke={M.ink} strokeWidth={9} style={{ paintOrder: "stroke" }} transform={`rotate(${-roll})`}>{i + 1}</text>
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
              <g key={j}>
                <circle cx={x0 + j * (pw + gap) + pw / 2} cy={cy} r={R} fill={rgba(c.col, 0.14 + 0.1 * c.p)} />
                <circle cx={x0 + j * (pw + gap) + pw / 2} cy={cy} r={R} fill="none" stroke={M.ink} strokeWidth={3.5} strokeDasharray="10 9" strokeDashoffset={-c.k * 0.8} />
              </g>
            ))}
            <text x={x0 + (ghost * (pw + gap) - gap) / 2} y={cy + R + 92} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={52} fill={light(c.col, 0.1)}
              stroke={M.ink} strokeWidth={9} style={{ paintOrder: "stroke" }}>{(o.ghostLabel ?? "1-2 more").toUpperCase()}</text>
          </g>
        );
      })()}
      {/* wooden post + painted sign */}
      <g opacity={prog(c.k, 5)}>
        <rect x={wallX} y={cy - wallH / 2 + 20} width={wallW} height={wallH} rx={10} fill={M.woodDark} />
        <rect x={wallX} y={cy - wallH / 2 + 20} width={wallW} height={wallH} rx={10} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
        <rect x={wallX} y={cy - wallH / 2 + 20} width={wallW} height={wallH} rx={10} fill="none" stroke={M.ink} strokeWidth={4} />
        <Tufts x={wallX - 24} y={cy + wallH / 2 + 22} w={wallW + 48} seed={`${c.uid}wt`} />
        <g transform={`translate(${wallX + wallW / 2} ${cy - wallH / 2 - 10}) rotate(${-3 + 4 * wallFlash * Math.sin(hitK * 1.5)}) scale(${1 + 0.18 * wallFlash})`}>
          {wallFlash > 0 && <ellipse cx={0} cy={0} rx={sl * 0.7} ry={70} fill={rgba(M.hearth, 0.5 * wallFlash)} style={{ filter: "blur(12px)" }} />}
          <PlankShape x={-sl / 2} y={-44} w={sl} h={88} base={mix(M.wood, M.hearth, 0.2)} seed={`${c.uid}fs`} sw={4} />
          <text x={0} y={20} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={58} fill={light(M.hearth, 0.15)} stroke={M.ink} strokeWidth={9} style={{ paintOrder: "stroke" }}>{wallLabel}</text>
        </g>
      </g>
    </svg>
  );
};

// ---------- 5. hand-drawn graph on parchment ----------
const smooth = (pts: P[]) => {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
    d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
  }
  return d;
};
const yAt = (pts: P[], x: number) => {
  for (let i = 0; i < pts.length - 1; i++) {
    if (x <= pts[i + 1][0]) { const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0] || 1); return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ease.inOutSine(clamp01(t)); }
  }
  return pts[pts.length - 1][1];
};
const svgOutlined = (size: number, fill: string = M.cream) => ({ fontFamily: SANS, fontWeight: 800, fontSize: size, fill, stroke: M.ink, strokeWidth: size * 0.17, style: { paintOrder: "stroke" } as React.CSSProperties, strokeLinejoin: "round" as const });
const Graph: React.FC<{ o: O<"graph">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const VW = 1000, VH = 580, x0 = 90, y0 = 500, pw = 720, ph = 420;
  const g = c.uid;
  const draw = o.draw ?? 40;
  const t = ease.inOutSine(prog(c.k - 6, draw));
  const toPts = (v: number[]) => v.map((y, i) => [x0 + (i / (v.length - 1)) * pw, y0 - clamp01(y) * ph] as P);
  const A = o.a ? toPts(o.a) : null, B = toPts(o.b);
  const hx = x0 + pw * t;
  const axis = prog(c.k, 6);
  const lbl = prog(c.k - 6 - draw, 6);
  const aCol = th.c(o.aColor, M.inkSoft);
  const xAx = brushD(wobble(lineN([x0 - 6, y0], [x0 + (pw + 16) * axis, y0 - 2], 24), 2, g + "xa"), 10, { seed: g + "X", tin: 0.03, tout: 0.08 });
  const yAx = brushD(wobble(lineN([x0, y0 + 6], [x0 + 2, y0 - (ph + 16) * axis], 24), 2, g + "ya"), 10, { seed: g + "Y", tin: 0.03, tout: 0.08 });
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <defs>
        <clipPath id={`${g}c`}><rect x={x0 - 20} y={0} width={pw * t + 20} height={VH} /></clipPath>
        <linearGradient id={`${g}a`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={c.col} stopOpacity={0.55} /><stop offset="1" stopColor={c.col} stopOpacity={0.08} /></linearGradient>
      </defs>
      <g opacity={axis}>
        <ParchShape x={x0 - 40} y={y0 - ph - 50} w={pw + 90} h={ph + 110} r={16} id={`${g}pp`} />
        {[0.25, 0.5, 0.75, 1].map((v) => <path key={v} d={polyD(wobble(lineN([x0 + 6, y0 - v * ph], [x0 + pw * axis, y0 - v * ph], 16), 1.2, `${g}gl${v}`))}
          stroke={M.inkSoft} strokeWidth={2} strokeDasharray="10 9" opacity={0.45} fill="none" />)}
      </g>
      <path d={xAx} fill={M.ink} />
      <path d={yAx} fill={M.ink} />
      <path d={`M${x0 + pw + 18},${y0 - 2} l-18,-11 l2,22 Z`} fill={M.ink} opacity={axis} />
      <path d={`M${x0 + 2},${y0 - ph - 18} l-11,18 l22,0 Z`} fill={M.ink} opacity={axis} />
      {o.xLabel && <text x={x0 + pw} y={y0 + 50} textAnchor="end" {...inkedSvg(36)} opacity={axis} letterSpacing={3}>{o.xLabel.toUpperCase()}</text>}
      {o.yLabel && <text transform={`translate(${x0 - 26} ${y0 - ph / 2}) rotate(-90)`} textAnchor="middle" {...inkedSvg(36)} opacity={axis} letterSpacing={3}>{o.yLabel.toUpperCase()}</text>}
      <g clipPath={`url(#${g}c)`}>
        <path d={`${smooth(B)} L${x0 + pw},${y0} L${x0},${y0} Z`} fill={`url(#${g}a)`} />
        <path d={`${smooth(B)} L${x0 + pw},${y0} L${x0},${y0} Z`} fill="url(#m-grain)" style={{ mixBlendMode: "multiply" }} opacity={0.8} />
        {A && <path d={smooth(A)} stroke={aCol} strokeWidth={7} fill="none" strokeLinecap="round" strokeDasharray={o.aDashed ? "3 16" : "22 12"} filter="url(#m-brush)" />}
        <path d={smooth(B)} stroke={M.ink} strokeWidth={17} fill="none" strokeLinecap="round" filter="url(#m-brush)" />
        <path d={smooth(B)} stroke={c.col} strokeWidth={11} fill="none" strokeLinecap="round" filter="url(#m-brush)" />
        <path d={smooth(B)} stroke={light(c.col, 0.6)} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.7} transform="translate(-1 -3)" />
      </g>
      {t > 0 && A && <circle cx={hx} cy={yAt(A, hx)} r={9} fill={aCol} stroke={M.ink} strokeWidth={3} />}
      {t > 0 && <g><circle cx={hx} cy={yAt(B, hx)} r={26 + 4 * c.p} fill={rgba(M.sun, 0.45)} style={{ filter: "blur(6px)" }} />
        <Sparkle x={hx} y={yAt(B, hx)} r={20 + 3 * c.p} fill={M.sun} rot={c.k * 3} /></g>}
      {A && o.aLabel && <text x={x0 + pw + 30} y={A[A.length - 1][1] + 14} {...svgOutlined(42, light(aCol, 0.6))} opacity={lbl}>{o.aLabel.toUpperCase()}</text>}
      {o.bLabel && <text x={x0 + pw + 30} y={B[B.length - 1][1] + 14} {...svgOutlined(46, c.col)} opacity={lbl}>{o.bLabel.toUpperCase()}</text>}
    </svg>
  );
};
const inkedSvg = (size: number) => ({ fontFamily: SANS, fontWeight: 800, fontSize: size, fill: M.ink });

// ---------- 6. gauge -> wooden pocket-watch dial ----------
const Gauge: React.FC<{ o: O<"gauge">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const VW = 760, VH = 600, cx = 380, cy = 380, R = 300, sw = 54;
  const sweep = o.sweep ?? 24;
  const t = prog(c.k - 4, sweep);
  const v = clamp01(o.value) * outBack(t) + (t >= 1 ? Math.sin(c.land * 0.6) * 0.004 * Math.max(0, 1 - c.land / 20) : 0);
  const segs = 24;
  const lo = th.c(o.low, M.hearth), mid = th.c(o.mid, M.sun), hi = th.c(o.high, M.green);
  const colAt = (u: number) => (u < 0.5 ? mix(lo, mid, u * 2) : mix(mid, hi, (u - 0.5) * 2));
  const pt = (u: number, r: number) => [cx - Math.cos(u * Math.PI) * r, cy - Math.sin(u * Math.PI) * r];
  const appear = prog(c.k, 6);
  const [nx, ny] = pt(v, R - 40);
  const RC = R + sw / 2 + 34;
  const g = c.uid;
  return (
    <svg width={VW} height={VH} viewBox={`0 0 ${VW} ${VH}`} style={{ overflow: "visible", display: "block" }}>
      <g opacity={appear}>
        {/* bow + crown */}
        <circle cx={cx} cy={cy - RC - 52} r={40} fill="none" stroke={M.ink} strokeWidth={22} />
        <circle cx={cx} cy={cy - RC - 52} r={40} fill="none" stroke={M.woodHi} strokeWidth={12} />
        <rect x={cx - 34} y={cy - RC - 30} width={68} height={42} rx={10} fill={M.wood} stroke={M.ink} strokeWidth={5} />
        <rect x={cx - 34} y={cy - RC - 30} width={68} height={42} rx={10} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
        {[-24, -12, 0, 12, 24].map((dx) => <line key={dx} x1={cx + dx} x2={cx + dx} y1={cy - RC - 26} y2={cy - RC + 8} stroke={M.ink} strokeWidth={2.5} opacity={0.6} />)}
        {/* wooden case */}
        <circle cx={cx} cy={cy} r={RC} fill={M.wood} />
        <circle cx={cx} cy={cy} r={RC} fill="url(#m-wood)" style={{ mixBlendMode: "multiply" }} />
        <circle cx={cx} cy={cy} r={RC} fill="none" stroke={M.ink} strokeWidth={7} />
        <path d={`M${cx - RC * 0.85},${cy - RC * 0.4} A${RC * 0.93},${RC * 0.93} 0 0 1 ${cx + RC * 0.2},${cy - RC * 0.91}`} fill="none" stroke="#fbe2b6" strokeWidth={7} strokeLinecap="round" opacity={0.55} />
        <circle cx={cx} cy={cy} r={RC - 26} fill={M.cream} stroke={M.ink} strokeWidth={5} />
        <circle cx={cx} cy={cy} r={RC - 26} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
        {/* vine creeping over the case */}
        <g transform={`translate(${cx - RC * 0.95} ${cy + RC * 0.25}) rotate(-70)`}><VineLite len={RC * 0.9} seed={g + "gv"} /></g>
      </g>
      {/* watercolour arc segments */}
      {Array.from({ length: segs }, (_, i) => {
        const u0 = i / segs, u1 = (i + 1) / segs - 0.004;
        const [ax, ay] = pt(u0, R), [bx, by] = pt(u1, R);
        const on = u0 < v;
        return <path key={i} d={`M${ax},${ay} A${R},${R} 0 0 1 ${bx},${by}`} stroke={on ? colAt(u0) : light(colAt(u0), 0.72)} strokeWidth={sw} fill="none" opacity={appear * (on ? 0.95 : 0.8)} />;
      })}
      <path d={`M${cx - R - sw / 2},${cy} A${R + sw / 2},${R + sw / 2} 0 0 1 ${cx + R + sw / 2},${cy}`} fill="none" stroke={M.ink} strokeWidth={3} opacity={appear * 0.7} />
      <path d={`M${cx - R + sw / 2},${cy} A${R - sw / 2},${R - sw / 2} 0 0 1 ${cx + R - sw / 2},${cy}`} fill="none" stroke={M.ink} strokeWidth={3} opacity={appear * 0.7} />
      {Array.from({ length: 11 }, (_, i) => { const [ax, ay] = pt(i / 10, R - sw / 2 - 12), [bx, by] = pt(i / 10, R - sw / 2 - (i % 5 ? 28 : 44)); return <line key={i} x1={ax} y1={ay} x2={bx} y2={by} stroke={M.ink} strokeWidth={i % 5 ? 4 : 7} strokeLinecap="round" opacity={appear} />; })}
      <g opacity={appear} style={{ filter: `drop-shadow(0 5px 4px ${rgba(M.ink, 0.4)})` }}>
        {(() => {
          const a = Math.atan2(ny - cy, nx - cx), l = Math.hypot(nx - cx, ny - cy);
          return (
            <g transform={`translate(${cx} ${cy}) rotate(${(a * 180) / Math.PI})`}>
              <path d={`M-30,0 C-20,-9 0,-12 ${l * 0.55},-7 L${l * 0.62},-16 L${l},0 L${l * 0.62},16 L${l * 0.55},7 C0,12 -20,9 -30,0 Z`} fill={M.woodDark} stroke={M.ink} strokeWidth={4} strokeLinejoin="round" />
              <circle cx={l * 0.6} cy={0} r={8} fill={colAt(v)} stroke={M.ink} strokeWidth={3} />
            </g>
          );
        })()}
        <circle cx={cx} cy={cy} r={28} fill={M.woodHi} stroke={M.ink} strokeWidth={5} />
        <circle cx={cx} cy={cy} r={11} fill={colAt(v)} stroke={M.ink} strokeWidth={3} />
      </g>
      {o.showValue !== false && <text x={cx} y={cy + 120} textAnchor="middle" fontFamily={SERIF} fontWeight={900} fontSize={96} fill={dark(colAt(v), 0.5)} opacity={appear}>{Math.round(v * 100)}%</text>}
      {o.label && <text x={cx} y={cy + (o.showValue !== false ? 185 : 110)} textAnchor="middle" fontFamily={SANS} fontWeight={800} fontSize={50} fill={M.inkSoft} opacity={appear} letterSpacing={4}>{o.label.toUpperCase()}</text>}
    </svg>
  );
};
const VineLite: React.FC<{ len: number; seed: string }> = ({ len, seed }) => (
  <g>
    <path d={`M0,0 C${len * 0.3},-14 ${len * 0.6},14 ${len},0`} fill="none" stroke={M.ink} strokeWidth={9} strokeLinecap="round" />
    <path d={`M0,0 C${len * 0.3},-14 ${len * 0.6},14 ${len},0`} fill="none" stroke={M.stem} strokeWidth={5} strokeLinecap="round" />
    {[0.2, 0.42, 0.64, 0.86].map((u, i) => <Leaf key={i} x={len * u} y={(i % 2 ? 4 : -4)} s={42 + 10 * random(seed + i)} rot={i % 2 ? 40 : -40} fill={i % 2 ? M.moss : M.green} />)}
  </g>
);

// ---------- 7. mystery cards: wooden-framed parchment; "?" = acorn-capped ----------
const AcornQ: React.FC<{ px: number; col: string; pulse: number }> = ({ px, col, pulse }) => (
  <div style={{ position: "relative", display: "flex", flexDirection: "column", alignItems: "center" }}>
    <div style={{ position: "absolute", inset: -px * 0.25, borderRadius: "50%", background: `radial-gradient(circle, ${rgba(light(col, 0.3), 0.5 + 0.3 * pulse)} 0%, ${rgba(col, 0)} 70%)` }} />
    <Carved text="?" px={px} tone={mix(col, M.wood, 0.4)} style={{ marginTop: px * 0.12 }} />
    {/* acorn cap sitting on the top of the "?" */}
    <svg width={px * 0.62} height={px * 0.34} viewBox="-42 -50 84 54" style={{ position: "absolute", top: px * 0.02, left: "50%", transform: `translateX(-46%) rotate(-8deg)`, overflow: "visible" }}>
      <path d="M-38,-6 C-38,-30 38,-30 38,-6 C26,0 -26,0 -38,-6 Z" fill="#7E5530" stroke={M.ink} strokeWidth={5} strokeLinejoin="round" />
      <path d="M-26,-14 L26,-14 M-30,-7 L30,-7 M-18,-21 L18,-21" stroke={M.ink} strokeWidth={2.5} opacity={0.5} />
      <path d="M0,-26 C2,-36 6,-42 12,-46" fill="none" stroke={M.ink} strokeWidth={6} strokeLinecap="round" />
    </svg>
  </div>
);
const Mystery: React.FC<{ o: O<"mystery">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const W = o.cardW ?? 280, H = W * 1.36;
  const fr = W * 0.06;
  return (
    <div style={{ display: "flex", gap: 34 + fr * 2, padding: 30 + fr, perspective: 1400 }}>
      {o.cards.map((cd, i) => {
        const col = th.c(cd.color, c.col);
        const ke = c.k - i * 4;
        const te = outBack(prog(ke, 8));
        const fk = cd.flipAt !== undefined ? c.f - cd.flipAt : -1;
        const flipT = clamp01(fk / 9);
        const showFront = cd.flipAt === undefined ? !cd.q : fk >= 5;
        const rot = cd.flipAt === undefined || fk < 0 ? 0 : flipT < 0.5 ? flipT * 180 : (flipT - 1) * 180;
        const flash = fk >= 3 && fk < 9 ? Math.max(0, 1 - Math.abs(fk - 5) / 3) : 0;
        const isQ = !showFront;
        const pulse = 0.5 + 0.5 * Math.sin(((c.k + i * 15) / 30) * Math.PI * 2);
        // fit the longest word inside the frame
        const sz0 = sansCap(cd.size ?? W * 0.17);
        const longest = Math.max(1, ...(cd.text ?? "").toUpperCase().split(/\s+/).map((wd) => textWidth(wd, SANS, sz0, 800)));
        const sz = Math.min(sz0, sz0 * (W - 2 * fr - 30) / longest);
        return (
          <div key={i} style={{ position: "relative", width: W, height: H, opacity: ke < 0 ? 0 : 1,
            transform: `translateY(${(1 - te) * 80}px) rotateY(${rot}deg) scale(${fk >= 9 && fk < 13 ? at([1.08, 1.05, 1.02, 1], fk - 9) : 1})` }}>
            <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
              <ParchShape x={0} y={0} w={W} h={H} r={3} id={`${c.uid}mc${i}`} rough={false} base={isQ ? light(col, 0.82) : M.parchment} />
              {!isQ && <rect x={0} y={H * 0.72} width={W} height={H * 0.28} fill={col} opacity={0.35} />}
              <FrameShape x={0} y={0} w={W} h={H} t={fr} id={`${c.uid}mf${i}`} tone={col} />
            </svg>
            <div style={{ position: "absolute", inset: fr, display: "flex", alignItems: "center", justifyContent: "center", padding: 12, overflow: "hidden" }}>
              {isQ
                ? <AcornQ px={W * 0.66} col={col} pulse={pulse} />
                : <div style={{ ...inked(sz), whiteSpace: "normal", textAlign: "center", lineHeight: 1.02 }}>
                    {cd.icon && <div style={{ fontSize: W * 0.34, lineHeight: 1.1, marginBottom: 8 }}>{cd.icon}</div>}
                    {cd.text}
                    <svg width={W * 0.5} height={30} style={{ display: "block", margin: "6px auto 0", overflow: "visible" }}><Leaf x={W * 0.25 - 26} y={14} s={52} rot={0} fill={col} /></svg>
                  </div>}
              {flash > 0 && <div style={{ position: "absolute", inset: 0, background: M.cream, opacity: flash }} />}
            </div>
            {fk >= 5 && <LeafBurst k={fk - 5} col={col} seed={c.uid + i} r={200} n={18} life={18} />}
          </div>
        );
      })}
    </div>
  );
};

// ---------- 8. xcard (parchment + red brush border) and recap (parchment scroll) ----------
const brushRect = (w: number, h: number, inset: number, sw: number, seed: string) => {
  const e = (a: P, b: P, s: string) => brushD(wobble(lineN(a, b, 22), 2.2, seed + s), sw, { seed: seed + s.toUpperCase(), tin: 0.05, tout: 0.08, wob: 0.3, min: 0.5 });
  const i = inset;
  return [e([i - 6, i + 2], [w - i + 8, i - 2], "t"), e([w - i - 1, i - 8], [w - i + 2, h - i + 8], "r"), e([w - i + 6, h - i], [i - 8, h - i + 3], "b"), e([i + 2, h - i + 6], [i - 1, i - 8], "l")];
};
const XCard: React.FC<{ o: O<"xcard">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const col = th.c(o.color, M.hearth);
  const s = at([1.55, 1.2, 0.96, 1.01, 1], c.k);
  const shake = c.k >= 2 && c.k < 6 ? [8, -6, 4, -2][c.k - 2] : 0;
  const warn = c.k > 8 ? 0.5 + 0.5 * Math.cos(((c.k - 8) / 10) * Math.PI * 2) : 1;
  const title = o.title ?? (o.n !== undefined ? `Mistake ${o.n}` : "Mistake");
  const w = o.w ?? 620;
  const px = sansCap(o.size ?? 54);
  // height estimate: header + wrapped body lines
  const lines = Math.max(1, Math.ceil(textWidth(o.text.toUpperCase(), SANS, px, 800) / (w - 70)));
  const h = 104 + 34 + lines * px * 1.1 + 34;
  return (
    <div style={{ padding: 40 }}>
      <div style={{ position: "relative", width: w, height: h, transform: `translateX(${shake}px) scale(${s}) rotate(${o.rot ?? -2}deg)`, opacity: c.k === 0 ? 0.6 : 1 }}>
        <div style={{ position: "absolute", inset: -30, borderRadius: 40, background: `radial-gradient(ellipse, ${rgba(col, 0.25 + 0.25 * warn)} 40%, ${rgba(col, 0)} 72%)` }} />
        <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <ParchShape x={0} y={0} w={w} h={h} r={20} id={`${c.uid}xc`} />
          <path d={`M14,98 Q${w / 2},90 ${w - 14},100`} stroke={M.inkSoft} strokeWidth={3} fill="none" strokeDasharray="12 8" opacity={0.6} />
          <g filter="url(#m-brush)">{brushRect(w, h, 14, 20, c.uid + "xb").map((d, i) => <path key={i} d={d} fill={col} stroke={dark(col, 0.4)} strokeWidth={2} />)}</g>
        </svg>
        <div style={{ position: "absolute", left: 34, top: 18, height: 72, display: "flex", alignItems: "center", gap: 18 }}>
          <BrushX size={64} col={col} draw={clamp01((c.k + 1) / 4)} seed={c.uid + "xx"} />
          <div style={{ ...inked(sansCap(48), dark(col, 0.45)), letterSpacing: 4 }}>{title}</div>
        </div>
        <div style={{ position: "absolute", left: 36, right: 34, top: 120, ...inked(px), whiteSpace: "normal", lineHeight: 1.1 }}>{o.text}</div>
      </div>
    </div>
  );
};

const Recap: React.FC<{ o: O<"recap">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const every = o.every ?? 12;
  const w = o.w ?? 1000;
  const roll = (top: boolean) => (
    <div style={{ position: "absolute", left: -30, right: -30, [top ? "top" : "bottom"]: -26, height: 52, borderRadius: 26, border: `4px solid ${M.ink}`, boxSizing: "border-box",
      background: `linear-gradient(180deg, ${light(M.parchShade, 0.6)} 0%, ${M.parchShade} 40%, ${dark(M.parchShade, 0.3)} 100%)` }}>
      <div style={{ position: "absolute", left: 30, right: 30, top: 10, height: 6, borderRadius: 3, background: "rgba(255,250,235,0.7)" }} />
      {[0, 1].map((j) => <div key={j} style={{ position: "absolute", [j ? "right" : "left"]: -22, top: 4, width: 26, height: 36, borderRadius: 9, border: `4px solid ${M.ink}`, ...woodCssLite }} />)}
    </div>
  ) as React.ReactNode;
  const open = ease.outQuad(prog(c.k, 6));
  return (
    <div style={{ padding: "60px 70px" }}>
      <div style={{ position: "relative", width: w, ...parchCss(), border: `4px solid ${M.ink}`, borderTop: "none", borderBottom: "none", clipPath: `inset(calc(${(1 - open) * 50}% - ${open * 40}px) -60px)` }}>
        {roll(true)}{roll(false)}
        <div style={{ display: "flex", flexDirection: "column", gap: 6, padding: "44px 36px 40px" }}>
          {o.rows.map((r, i) => {
            const col = th.c(r.color, c.col);
            const kk = c.k - i * every;
            const t = ease.outExpo(prog(kk, 8));
            const ck = kk - 5;
            return (
              <div key={i} style={{ position: "relative", display: "flex", alignItems: "center", gap: 26, padding: "14px 10px",
                opacity: kk < 0 ? 0 : Math.min(1, 0.4 + kk / 3), transform: `translateX(${(1 - t) * -140}px)`,
                borderBottom: i < o.rows.length - 1 ? `3px dashed ${rgba(M.inkSoft, 0.35)}` : undefined }}>
                <div style={{ position: "relative", width: 76, height: 76, flex: "none" }}>
                  <svg width={76} height={76} viewBox="0 0 76 76" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
                    <circle cx={38} cy={38} r={32} fill="none" stroke={M.inkSoft} strokeWidth={3.5} strokeDasharray="8 6" opacity={0.7} />
                    {ck >= 0 && (
                      <g transform={`translate(38 38) scale(${at([0.3, 1.3, 1.05, 1], ck)})`}>
                        <circle r={33} fill={col} stroke={M.ink} strokeWidth={4} />
                        <circle r={33} fill="url(#m-grain)" style={{ mixBlendMode: "multiply" }} />
                        <path d="M-16,1 L-4,13 L17,-12" fill="none" stroke={M.cream} strokeWidth={7.5} strokeLinecap="round" strokeLinejoin="round" />
                        <Leaf x={20} y={-26} s={30} rot={-50} fill={M.green} />
                      </g>
                    )}
                  </svg>
                  {ck >= 0 && <LeafBurst k={ck} col={col} seed={c.uid + i} r={110} n={12} life={14} />}
                </div>
                <div style={{ ...inked(sansCap(o.size ?? 58)), whiteSpace: "normal" }}>{r.text}</div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const woodCssLite: React.CSSProperties = { background: `linear-gradient(180deg, ${M.woodHi}, ${M.wood} 50%, ${M.woodDark})` };

// ---------- 9. arc / arrow (brush strokes + travelling sparkle), strike (red brush), ring (light ring + sparkles) ----------
const curve = (o: { from: P; to: P; bend?: number }, Wd: number, Hd: number, bendDef: number) => {
  const P0 = [o.from[0] * Wd, o.from[1] * Hd], P2 = [o.to[0] * Wd, o.to[1] * Hd];
  const dx = P2[0] - P0[0], dy = P2[1] - P0[1];
  const b = o.bend ?? bendDef;
  const P1 = [(P0[0] + P2[0]) / 2 + dy * b, (P0[1] + P2[1]) / 2 - dx * b];
  const pt = (t: number) => [0, 1].map((j) => (1 - t) * (1 - t) * P0[j] + 2 * (1 - t) * t * P1[j] + t * t * P2[j]) as P;
  const tan = (t: number) => [0, 1].map((j) => 2 * (1 - t) * (P1[j] - P0[j]) + 2 * t * (P2[j] - P1[j])) as P;
  return { pt, tan, P2 };
};
const ArcView: React.FC<{ o: O<"arc" | "arrow">; c: Ctx }> = ({ o, c }) => {
  const isArrow = o.type === "arrow";
  const cv = curve(o, c.Wd, c.Hd, isArrow ? 0 : 0.3);
  const draw = o.draw ?? (isArrow ? 6 : 14);
  const t = ease.outQuad(prog(c.k + 1, draw));
  const N = 48;
  const n = Math.max(2, Math.ceil(N * t));
  const full = wobble(Array.from({ length: N + 1 }, (_, i) => cv.pt(i / N)), 3, c.uid + "aw");
  const pts = full.slice(0, n + 1);
  const sw = (o.width ?? 8) * 1.7;
  const [hx, hy] = full[Math.min(N, n)];
  const [tx, ty] = cv.tan(Math.max(0.001, t));
  const ang = (Math.atan2(ty, tx) * 180) / Math.PI;
  const hs = sw * 2.2;
  const dotEvery = o.dotEvery ?? (isArrow ? 30 : 40);
  const showDot = (o.dot ?? isArrow) && c.k > draw + 4;
  const dt = showDot ? ((c.k - draw - 4) % dotEvery) / dotEvery : 0;
  const [dxp, dyp] = cv.pt(ease.inOutSine(dt));
  const lt = prog(c.k - draw + 2, 5);
  const [ex, ey] = cv.tan(1);
  const el = Math.hypot(ex, ey) || 1;
  const lx = cv.P2[0] + (ex / el) * (40 + hs) + (o.labelDx ?? 0) * c.Wd, ly = cv.P2[1] + (ey / el) * (40 + hs) + (o.labelDy ?? 0) * c.Hd;
  const strokes = o.dashed
    ? Array.from({ length: Math.ceil(n / 4) }, (_, j) => pts.slice(j * 4, j * 4 + 3)).filter((s) => s.length >= 2)
    : [pts];
  return (
    <svg width={c.Wd} height={c.Hd} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      <g style={{ filter: `drop-shadow(0 4px 4px ${rgba(M.ink, 0.3)})` }}>
        <g filter="url(#m-brush)">
          {strokes.map((s, j) => <path key={j} d={brushD(s, sw, { seed: `${c.uid}s${j}`, tin: o.dashed ? 0.3 : 0.18, tout: o.dashed ? 0.3 : 0.02, min: 0.25 })}
            fill={c.col} stroke={M.ink} strokeWidth={3} strokeLinejoin="round" />)}
        </g>
        {!o.dashed && <path d={polyD(pts.slice(Math.round(n * 0.15)))} fill="none" stroke={light(c.col, 0.6)} strokeWidth={sw * 0.18} strokeLinecap="round" opacity={0.7} transform={`translate(${-sw * 0.12} ${-sw * 0.12})`} />}
        {(o.head ?? true) && t > 0.05 && (
          <g transform={`translate(${hx} ${hy}) rotate(${ang})`}>
            <path d={`M${hs * 1.05},0 Q${hs * 0.2},${-hs * 0.3} ${-hs * 0.6},${-hs * 0.85} Q${-hs * 0.25},0 ${-hs * 0.6},${hs * 0.85} Q${hs * 0.2},${hs * 0.3} ${hs * 1.05},0 Z`}
              fill={c.col} stroke={M.ink} strokeWidth={3.5} strokeLinejoin="round" />
            <path d={`M${hs * 0.7},${-hs * 0.05} Q${0},${-hs * 0.25} ${-hs * 0.35},${-hs * 0.55}`} fill="none" stroke={light(c.col, 0.6)} strokeWidth={3} strokeLinecap="round" />
          </g>
        )}
      </g>
      {showDot && <g opacity={Math.sin(dt * Math.PI)}>
        <circle cx={dxp} cy={dyp} r={sw * 1.4} fill={rgba(M.sun, 0.5)} style={{ filter: "blur(5px)" }} />
        <Sparkle x={dxp} y={dyp} r={sw * 1.1} fill={M.cream} rot={c.k * 6} />
      </g>}
      {o.label && (
        <g opacity={lt} transform={`translate(${lx} ${ly + (1 - lt) * 12})`}>
          <text x={0} y={0} textAnchor={o.labelAnchor ?? (ex >= 0 ? "start" : "end")} dominantBaseline="middle" {...svgOutlined(sansCap(0.055 * 1080))}>{o.label.toUpperCase()}</text>
        </g>
      )}
    </svg>
  );
};

const Strike: React.FC<{ o: O<"strike">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const col = th.c(o.color, M.hearth);
  const w = o.w * c.Wd * 1.08, thk = (o.thick ?? 0.009) * 1080 * 2.1;
  const t = ease.outQuad(prog(c.k + 1, o.draw ?? 4));
  const cx = (o.x ?? 0.5) * c.Wd, cy = (o.y ?? 0.5) * c.Hd;
  const pts = wobble(lineN([0, thk], [w * Math.max(0.02, t), thk - 4], 24), 3, c.uid + "sk");
  return (
    <svg width={w + 40} height={thk * 2 + 20} style={{ position: "absolute", left: cx - w / 2, top: cy - thk, overflow: "visible", transform: `rotate(${o.rot ?? -4}deg)`, transformOrigin: `${w / 2}px ${thk}px` }}>
      <g filter="url(#m-brush)" style={{ filter: `drop-shadow(0 3px 3px ${rgba(M.ink, 0.35)})` }}>
        <path d={brushD(pts, thk, { seed: c.uid + "SK", tin: 0.04, tout: 0.18, wob: 0.35, min: 0.3 })} fill={col} stroke={dark(col, 0.45)} strokeWidth={2.5} />
        <path d={polyD(pts.slice(2, -3).map(([x, y]) => [x, y - thk * 0.18]))} fill="none" stroke={light(col, 0.5)} strokeWidth={thk * 0.14} strokeLinecap="round" opacity={0.6} />
      </g>
    </svg>
  );
};

const Ring: React.FC<{ o: O<"ring">; c: Ctx }> = ({ o, c }) => {
  const R = (o.r ?? 0.16) * 1080;
  const rings = o.rings ?? 3;
  const life = o.life ?? 16;
  const rep = o.repeat;
  const kk = rep ? c.k % rep : c.k;
  const cx = (o.x ?? 0.5) * c.Wd, cy = (o.y ?? 0.5) * c.Hd;
  const glowCol = light(c.col, 0.35);
  return (
    <svg width={c.Wd} height={c.Hd} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
      {kk < 6 && <circle cx={cx} cy={cy} r={R * 0.3 * (1 + kk * 0.3)} fill={rgba(M.sun, 0.55 * (1 - kk / 6))} style={{ filter: "blur(14px)" }} />}
      {Array.from({ length: rings }, (_, i) => {
        const t = prog(kk - i * 3, life);
        if (kk - i * 3 < 0 || t >= 1) return null;
        const e = ease.outExpo(t);
        const r = R * (0.15 + 0.85 * e) * (1 - i * 0.12);
        return (
          <g key={i} opacity={(1 - t) * (i === 0 ? 0.95 : 0.7)}>
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={i === 0 ? rgba(M.cream, 0.9) : rgba(glowCol, 0.9)} strokeWidth={(i === 0 ? 16 : 10) * (1 - t) + 2} style={{ filter: "blur(4px)" }} />
            <circle cx={cx} cy={cy} r={r} fill="none" stroke={i === 0 ? M.cream : glowCol} strokeWidth={(i === 0 ? 4 : 3) * (1 - t) + 1} />
            {i === 0 && Array.from({ length: 8 }, (_, j) => {
              const a = (j / 8) * Math.PI * 2 + random(`${c.uid}rg${j}`) * 0.6;
              return <Sparkle key={j} x={cx + Math.cos(a) * r} y={cy + Math.sin(a) * r} r={(10 + 8 * random(`${c.uid}rs${j}`)) * (1 - t * 0.7)} fill={j % 2 ? M.sun : M.cream} rot={t * 120} />;
            })}
          </g>
        );
      })}
    </svg>
  );
};

// ---------- 10. painted dumbbells (iron plates + wooden handle) ----------
const IRON = "#56606A";
const Dumbbell: React.FC<{ s: number; col: string; uid: string; p: number; ghost?: boolean }> = ({ s, col, uid, p, ghost }) => {
  const hl = 230, ht = 40, pw1 = 66, ph1 = 300, pw2 = 52, ph2 = 236, cap = 22;
  const W = hl + 2 * (pw1 + pw2 + cap) + 20;
  const H = ph1 + 20;
  const cx = W / 2, cy = H / 2;
  const plate = (x: number, w: number, h: number, key: string) => ghost
    ? <rect key={key} x={x} y={cy - h / 2} width={w} height={h} rx={16} fill={rgba(col, 0.12)} stroke={M.ink} strokeWidth={4} strokeDasharray="12 9" />
    : (
      <g key={key}>
        <rect x={x} y={cy - h / 2} width={w} height={h} rx={16} fill={IRON} stroke={M.ink} strokeWidth={5} />
        <rect x={x} y={cy - h / 2} width={w} height={h} rx={16} fill="url(#m-grain)" style={{ mixBlendMode: "multiply" }} />
        <rect x={x + 8} y={cy - h / 2 + 12} width={9} height={h - 24} rx={4.5} fill="#A9B3BA" opacity={0.75} />
        <rect x={x + w - 14} y={cy - h / 2 + 16} width={6} height={h - 32} rx={3} fill="#2E353C" opacity={0.6} />
        <rect x={x + 3} y={cy - 12} width={w - 6} height={24} fill={col} opacity={0.85 + 0.15 * p} stroke={M.ink} strokeWidth={2.5} />
      </g>
    );
  return (
    <svg width={W * s} height={H * s} viewBox={`0 0 ${W} ${H}`} style={{ overflow: "visible", display: "block" }}>
      {ghost
        ? <rect x={cx - hl / 2 - 10} y={cy - ht / 2} width={hl + 20} height={ht} rx={ht / 2} fill="none" stroke={M.ink} strokeWidth={4} strokeDasharray="12 9" />
        : <g>
            <rect x={cx - hl / 2 - 10} y={cy - ht / 2} width={hl + 20} height={ht} rx={ht / 2} fill={M.wood} stroke={M.ink} strokeWidth={5} />
            <rect x={cx - hl / 2 - 10} y={cy - ht / 2} width={hl + 20} height={ht} rx={ht / 2} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
            <rect x={cx - hl / 2} y={cy - ht / 2 + 6} width={hl} height={6} rx={3} fill="#f6d7a8" opacity={0.6} />
            {Array.from({ length: 6 }, (_, i) => <path key={i} d={`M${cx - 60 + i * 24},${cy - ht / 2 + 4} l-8,${ht - 8}`} stroke={M.woodDark} strokeWidth={3} opacity={0.6} />)}
          </g>}
      {plate(cx - hl / 2 - pw1, pw1, ph1, "l1")}
      {plate(cx - hl / 2 - pw1 - pw2, pw2, ph2, "l2")}
      {plate(cx + hl / 2, pw1, ph1, "r1")}
      {plate(cx + hl / 2 + pw1, pw2, ph2, "r2")}
      {!ghost && <rect x={cx - hl / 2 - pw1 - pw2 - cap} y={cy - 34} width={cap} height={68} rx={7} fill={IRON} stroke={M.ink} strokeWidth={4} />}
      {!ghost && <rect x={cx + hl / 2 + pw1 + pw2} y={cy - 34} width={cap} height={68} rx={7} fill={IRON} stroke={M.ink} strokeWidth={4} />}
    </svg>
  );
};
const Dumbbells: React.FC<{ o: O<"dumbbells">; c: Ctx }> = ({ o, c }) => {
  const th = useTheme();
  const sizes = o.sizes ?? [1, 0.55];
  const cols = (o.colors ?? [M.hearth, c.col]).map((x) => th.c(x)) as [string, string];
  const labels = o.labels ?? [];
  const lab = (text: string | undefined, op: number) => text
    ? <div style={{ ...outlined(sansCap(0.05 * 1080), M.cream, 0.17), textAlign: "center", marginBottom: 26, opacity: op, letterSpacing: 4 }}>{text}</div>
    : null;
  if (o.mode === "step") {
    const sk = (o.stepAt ?? o.at + 30) - o.at;
    const k2 = c.k - sk;
    const sz = k2 < 0 ? sizes[0] : sizes[0] + (sizes[1] - sizes[0]) * outBack(prog(k2, 7));
    const t = outBack(prog(c.k, 8));
    return (
      <div style={{ padding: 40, display: "flex", flexDirection: "column", alignItems: "center", width: 900 * Math.max(...sizes) }}>
        {lab(k2 >= 0 ? labels[1] ?? labels[0] : labels[0], prog(c.k - 4, 5))}
        <div style={{ position: "relative", transform: `translateY(${(1 - t) * -90}px)`, opacity: c.k === 0 ? 0.4 : 1 }}>
          <Dumbbell s={sz} col={k2 >= 0 ? cols[1] : cols[0]} uid={c.uid} p={c.p} />
          {k2 >= 0 && k2 < 3 && <div style={{ position: "absolute", inset: 0, background: rgba(M.cream, 0.7 * (1 - k2 / 3)), borderRadius: 30 }} />}
          <LeafBurst k={k2} col={cols[1]} seed={c.uid + "s"} r={300} n={22} />
          {k2 >= 0 && (
            <div style={{ position: "absolute", right: -120, top: -40, transform: `scale(${at([0.3, 1.3, 1], k2)})` }}>
              <Carved text={o.stepText ?? "+"} px={serifCap(66)} tone={mix(cols[1], M.wood, 0.5)} />
            </div>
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
            {lab(labels[i], prog(kk - 6, 5))}
            <div style={{ transform: `translateY(${(1 - t) * -110}px)` }}>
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
export const MeadowProp: React.FC<{ o: PropOverlay; f: number; uid: string }> = ({ o, f, uid }) => {
  const L = useLook();
  const full = FULL.has(o.type);
  const def = o.type === "ring" ? (o.repeat ? DEF_DUR : (o.life ?? 16) + 8) : o.type === "strike" ? 90 : DEF_DUR;
  const ground = ["week", "stairs", "recap", "dumbbells", "mystery"].includes(o.type);
  const landAt = o.type === "stairs" ? stairsBurst(o) + 4 : o.type === "week" ? 30 : 8;
  return (
    <Shell o={o} f={f} L={L} uid={uid} def={def} ground={ground} full={full} landAt={landAt} draw={(c) => {
      switch (o.type) {
        case "bignum": return <BigNum o={o} c={c} />;
        case "week": return <Week o={o} c={c} />;
        case "stairs": return (
          <div style={{ position: "relative", padding: 30 }}>
            <Stairs o={o} c={c} />
            <div style={{ position: "absolute", right: 120, top: 90 }}><LeafBurst k={c.k - stairsBurst(o)} col={c.col} seed={c.uid} r={220} n={20} /></div>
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
export { SproutIcon, WatchIcon, PlankShape, Acorn };
