// Meadow versions of the screen-space overlays (Overlays.tsx). Same timings, anchors and sizes; only the look changes:
// label = hand-lettered caps + brushed underline + hand-drawn leader; pill = parchment ribbon with tone tails + icon;
// stamp = round wooden badge; title = carved-wood serif on a parchment ribbon with vines; counter = plank + acorns;
// card = wooden-framed parchment card; lightbar = a sunbeam with sparkles.
import React from "react";
import { random } from "remotion";
import { T, at, clamp01, ease } from "../spec";
import { fitBox, useLook } from "../Look";
import { M, SANS, SERIF, capCenterOffset, textWidth, useTheme } from "../Theme";
import type { Overlay } from "../types";
import {
  Acorn, BadgeShape, BrushCheck, BrushX, Carved, FrameShape, Leaf, ParchShape, PlankShape, RibbonShape, Sparkle, SproutIcon, Sprig, Vine,
  WatchIcon, brushD, dark, inked, light, lineN, mix, outlined, polyD, rgba, sansCap, serifCap, shadowPx, wobble,
} from "./Paint";

const life = (f: number, a: number, out: number | undefined, fade: number) =>
  f < a ? 0 : out === undefined || f < out ? 1 : clamp01(1 - (f - out) / fade);
const AUTO_OUT = 90;
const outOf = (o: { at: number; out?: number; dur?: number }) => o.out ?? o.at + (o.dur ?? AUTO_OUT);
const tail = (k: number, land: number, seed: number) => ({
  glow: 1 + 0.8 * Math.sin(Math.PI * clamp01((k - land) / 12)),
  fy: 1.5 * Math.sin(((k + seed * 37) / 90) * Math.PI * 2),
});
const warn = (k: number, land: number) => (k < land ? 0 : 0.5 - 0.5 * Math.cos(((k - land) / 10) * Math.PI * 2));

type O<K extends Overlay["type"]> = Extract<Overlay, { type: K }>;

// ---------- label ----------
const Label: React.FC<{ o: O<"label">; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const th = useTheme();
  const out = outOf(o);
  const op = life(f, o.at, out, 6);
  if (op <= 0) return null;
  const k = f - o.at;
  const kt = o.leader ? k - T.labelLeader : k;
  const grow = kt < 0 ? 0 : at(T.labelGrow, kt);
  const cap = (o.size ?? 0.055) * L.H * (L.vertical ? 0.6 : 1);
  const px = sansCap(cap);
  const col = th.c(o.color, M.sky);
  const tl = tail(k, (o.leader ? T.labelLeader : 0) + 4, i);
  const slide = f >= out ? -(1 - op) * 14 * L.u : 0;
  const tw = textWidth(o.text.toUpperCase(), SANS, px, 800);
  // keep the whole label (text + underline) inside the safe area
  const bw = tw + 20 * L.u, bh = cap + 18 * L.u;
  const fb = fitBox(L, o.x * L.W + bw / 2, o.y * L.H - cap + bh / 2, bw, bh);
  const X = fb.cx - bw / 2, Y = fb.cy - bh / 2 + cap + (tl.fy + slide) * L.u;
  const draw = clamp01((k + 1) / T.labelLeader);
  const sx = X + tw, sy = Y + 10 * L.u;
  const ul = brushD(wobble(lineN([0, 0], [tw + 12 * L.u, -3 * L.u], 20), 1.2 * L.u, `ul${i}`), 9 * L.u, { seed: `u${i}`, tin: 0.06, tout: 0.35 });
  let leader: React.ReactNode = null;
  if (o.leader) {
    const ex = o.leader[0] * L.W, ey = o.leader[1] * L.H;
    const pts = wobble(lineN([sx, sy], [sx + (ex - sx) * draw, sy + (ey - sy) * draw], 18), 2.5 * L.u, `ld${i}`);
    leader = (
      <svg style={{ position: "absolute", inset: 0, width: L.W, height: L.H, opacity: op, overflow: "visible" }}>
        <path d={polyD(pts)} fill="none" stroke={M.cream} strokeWidth={6 * L.u} strokeLinecap="round" opacity={0.85} />
        <path d={polyD(pts)} fill="none" stroke={M.ink} strokeWidth={3 * L.u} strokeLinecap="round" />
        {draw >= 1 && (
          <g>
            <circle cx={ex} cy={ey} r={12 * L.u * tl.glow} fill={rgba(M.sun, 0.35)} style={{ filter: `blur(${4 * L.u}px)` }} />
            <Sparkle x={ex} y={ey} r={9 * L.u} fill={light(col, 0.2)} rot={(k * 2) % 360} />
          </g>
        )}
      </svg>
    );
  }
  return (
    <>
      {leader}
      <div style={{ position: "absolute", left: X, top: Y - cap, opacity: op * (grow <= 0 ? 0 : kt === 0 ? 0.5 : 1), transform: `scaleX(${grow}) scale(${fb.fit})`, transformOrigin: "left" }}>
        <div style={{ ...outlined(px, M.cream, 0.18), letterSpacing: 0 }}>{o.text}</div>
        <svg width={tw + 20 * L.u} height={14 * L.u} style={{ display: "block", overflow: "visible", marginTop: 2 * L.u }}>
          <path d={ul} transform={`translate(${-4 * L.u} ${7 * L.u})`} fill={col} stroke={M.ink} strokeWidth={2 * L.u} filter="url(#m-brush)" />
        </svg>
      </div>
    </>
  );
};

// ---------- pill -> parchment ribbon banner ----------
// Each icon is drawn centred in a size x size box; ICON_DY moves its visual centre onto the box centre (fraction of
// size: the sprout's leaves sit high on a long stem, so its ink centre is below the box centre).
const ICON_DY = { good: -0.08, bad: 0, time: 0.01, info: 0.02 } as const;
export const ToneIcon: React.FC<{ tone: "bad" | "good" | "info" | "time"; size: number; k?: number }> = ({ tone, size, k = 0 }) => (
  <div style={{ width: size, height: size, display: "flex", alignItems: "center", justifyContent: "center", transform: `translateY(${ICON_DY[tone] * size}px)` }}>
    {tone === "good" ? <SproutIcon size={size} /> : tone === "bad" ? <BrushX size={size * 0.74} draw={clamp01((k + 1) / 4)} /> :
      tone === "time" ? <WatchIcon size={size} hand={k * 0.08} /> :
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}><Sparkle x={50} y={50} r={40} fill={M.sun} /><Sparkle x={86} y={14} r={14} fill={M.cream} /></svg>}
  </div>
);
const TONE = (tone: string) => (tone === "bad" ? M.hearth : tone === "good" ? M.green : tone === "time" ? M.sky : M.sun);

const Pill: React.FC<{ o: O<"pill">; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const out = outOf(o);
  const op = life(f, o.at, out, 6);
  if (op <= 0) return null;
  const col = TONE(o.tone);
  const k = f - o.at;
  const tl = tail(k, 3, i);
  const w = o.tone === "bad" ? warn(k, 14) : 0;
  const s = at(T.pillIn, k) * (1 + 0.03 * w);
  const slide = f >= out ? -(1 - op) * 14 : 0;
  const cap = 0.045 * L.H * (L.vertical ? 0.6 : 1);
  const px = sansCap(cap);
  const h = cap * 1.95, icon = h * 0.95;
  const tw = textWidth(o.text.toUpperCase(), SANS, px, 800);
  const bw = tw + icon + h * 0.9 - (o.tone === "bad" ? icon * 0.12 : 0);
  const tails = h * 0.66;
  const W = bw + 2 * tails, H = h * 1.3;
  const g = k - 10;
  // keep the whole ribbon inside the safe area at its largest (pop-in overshoot + rotation)
  const big = Math.max(...T.pillIn, 1) * 1.03, rr = (Math.abs(o.rot ?? 0) * Math.PI) / 180;
  const fb = fitBox(L, o.x * L.W, o.y * L.H, (W * Math.cos(rr) + H * Math.sin(rr)) * big, (H * Math.cos(rr) + W * Math.sin(rr)) * big);
  return (
    <div style={{ position: "absolute", left: fb.cx, top: fb.cy + (tl.fy + slide) * L.u, opacity: op, width: W, height: H,
      transform: `translate(-50%,-${(h / 2 / H) * 100}%) scale(${s * fb.fit}) rotate(${o.rot ?? 0}deg)`,
      filter: `${shadowPx(6 * L.u)}${w > 0 ? ` drop-shadow(0 0 ${10 * w * L.u}px ${rgba(M.hearth, 0.7 * w)})` : ""}` }}>
      <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <RibbonShape x={tails} y={0} w={bw} h={h} tail={col} id={`pl${i}`} sw={3 * L.u} />
        {g >= 0 && g < 6 && <Sparkle x={tails + bw * (0.15 + g * 0.15)} y={h * 0.08} r={h * 0.22 * Math.sin((g / 6) * Math.PI)} fill={M.cream} />}
        {o.tone === "good" && <Sparkle x={W - tails * 0.6} y={-h * 0.15} r={h * 0.16} fill={M.sun} />}
      </svg>
      <div style={{ position: "absolute", left: tails + h * 0.3, top: 0, height: h, display: "flex", alignItems: "center", gap: h * 0.18 }}>
        {/* the icon's centre goes on the centre of the capital letters (not of the text's line box) */}
        <div style={{ width: icon, height: icon, marginRight: o.tone === "bad" ? -icon * 0.12 : 0, transform: `translateY(${h * 0.02 + capCenterOffset(SANS, px)}px)` }}><ToneIcon tone={o.tone} size={icon} k={k} /></div>
        <div style={{ ...inked(px, o.tone === "bad" ? dark(M.hearth, 0.45) : M.ink), marginTop: h * 0.02 }}>{o.text}</div>
      </div>
    </div>
  );
};

// ---------- stamp -> round wooden badge ----------
const Stamp: React.FC<{ o: O<"stamp">; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const th = useTheme();
  const op = life(f, o.at, o.out, 3);
  if (op <= 0) return null;
  const k = f - o.at;
  const s = at(o.mark === "x" ? T.xIn : o.mark === "check" ? T.checkIn : T.stampIn, k);
  const rot = o.mark === "x" ? at(T.xRot, k) : o.mark === "?" ? -5 * (1 - Math.min(1, k / 4)) : 0;
  const col = th.c(o.color, o.mark === "x" ? M.hearth : o.mark === "check" ? M.green : M.wisteria);
  const size = (o.size ?? 0.16) * L.H;
  const tl = tail(k, 4, i);
  const glow = tl.glow + (o.mark === "x" ? 0.9 * warn(k, 12) : 0);
  return (
    <div style={{ position: "absolute", left: o.x * L.W - size / 2, top: o.y * L.H - size / 2 + tl.fy * L.u, width: size, height: size,
      opacity: op * (k === 0 && o.mark !== "check" ? 0.4 : 1), transform: `scale(${s}) rotate(${rot}deg)`, filter: shadowPx(size * 0.06) }}>
      <svg width={size} height={size} viewBox="0 0 100 100" style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <circle cx={50} cy={50} r={50 + 6 * (glow - 1)} fill={rgba(light(col, 0.3), 0.35)} style={{ filter: "blur(5px)" }} />
        <BadgeShape cx={50} cy={50} r={46} id={`st${i}`} ring={mix(M.wood, col, 0.15)} />
        <Leaf x={14} y={18} s={26} rot={-140} fill={M.green} />
        <Leaf x={20} y={10} s={22} rot={-80} fill={M.moss} />
      </svg>
      <div style={{ position: "absolute", inset: size * 0.2, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {o.mark === "x" && <BrushX size={size * 0.58} col={col} draw={clamp01((k + 1) / 3)} seed={`sx${i}`} />}
        {o.mark === "check" && <BrushCheck size={size * 0.58} col={col} seed={`sc${i}`} />}
        {o.mark === "?" && <Carved text="?" px={size * 0.6} tone={col} />}
      </div>
    </div>
  );
};

// ---------- title -> carved-wood serif on a parchment ribbon with vines ----------
const Title: React.FC<{ o: O<"title">; f: number }> = ({ o, f }) => {
  const L = useLook();
  const th = useTheme();
  if (f < o.at || f >= o.out + T.titleOutDx.length) return null;
  const k = f - o.at;
  const col = th.c(o.color, M.sun);
  const s = at(o.big ? T.titleInBig : T.titleIn, k);
  const blur = o.big ? at(T.titleInBlur, k) * L.pxW : 0;
  let dx = k * 0.5 * L.pxW;
  if (f >= o.out) dx += T.titleOutDx.slice(0, f - o.out + 1).reduce((a, b) => a + b, 0) * L.pxW;
  const outBlur = f >= o.out ? Math.abs(at(T.titleOutDx, f - o.out)) * 0.05 * L.pxW : 0;
  const cap = (L.vertical ? 0.09 : 0.16) * L.H * (L.vertical ? 0.55 : 1);
  // Fraunces is wide: fit the ribbon (band + tails) inside 84 % of the frame width
  const px0 = serifCap(cap) * 0.86;
  const fitW = (p: number) => textWidth(o.text, SERIF, p, 900) + p * 0.9 + 2 * p * 1.32 * 0.66;
  const px = Math.min(px0, px0 * (0.84 * L.W) / fitW(px0));
  const tw = textWidth(o.text, SERIF, px, 900);
  const h = px * 1.32;
  const bw = tw + px * 0.9;
  const tails = h * 0.66;
  const W = bw + 2 * tails, H = h * 1.35;
  const smear = blur + outBlur;
  const echoes = smear > 2 ? [0.35, 0.18] : [];
  const kpx = sansCap(cap * 0.22);
  const body = (dxe: number, alpha: number, key: string) => (
    <div key={key} style={{ position: "absolute", left: "50%", top: (o.y ?? 0.3) * L.H, opacity: alpha, width: W,
      transform: `translate(-50%,-50%) translateX(${dx + dxe}px) scale(${s})`, filter: smear > 0 ? `blur(${smear * 0.15}px)` : shadowPx(10 * L.u) }}>
      {o.kicker && (
        <div style={{ display: "flex", justifyContent: "center", marginBottom: h * 0.05 }}>
          <KickerPlank text={o.kicker} px={kpx} u={L.u} />
        </div>
      )}
      <div style={{ position: "relative", width: W, height: H }}>
        <svg width={W} height={H} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          <RibbonShape x={tails} y={0} w={bw} h={h} tail={mix(col, M.parchShade, 0.35)} id="ttl" curve={0.1} sw={5 * L.u} />
          <Vine x0={tails + h * 0.1} x1={tails + bw * 0.42} y={h * 0.02} amp={5 * L.u} leaf={h * 0.26} seed="tv1" sw={5 * L.u} />
          <Vine x0={tails + bw - h * 0.1} x1={tails + bw * 0.6} y={h * 0.02} amp={5 * L.u} leaf={h * 0.26} seed="tv2" sw={5 * L.u} flip />
          <Sprig x={tails * 0.35} y={h * 1.2} s={h * 0.7} rot={-20} />
          <Sprig x={W - tails * 0.35} y={h * 1.2} s={h * 0.7} rot={20} flip />
          {[0.12, 0.88].map((u, j) => <Sparkle key={j} x={W * u} y={-h * 0.25} r={h * 0.1 * (0.7 + 0.3 * Math.sin(k / 8 + j * 2))} fill={M.sun} />)}
        </svg>
        <div style={{ position: "absolute", left: 0, right: 0, top: h * 0.08, display: "flex", justifyContent: "center" }}>
          <Carved text={o.text} px={px} tone={col} />
        </div>
      </div>
    </div>
  );
  return <>{echoes.map((a, i) => body(-(i + 1) * smear * 1.5 * Math.sign(f >= o.out ? 1 : -1), a, `e${i}`))}{body(0, 1, "main")}</>;
};
export const KickerPlank: React.FC<{ text: string; px: number; u: number }> = ({ text, px, u }) => {
  const tw = textWidth(text.toUpperCase(), SANS, px, 800) + px * 0.25 * text.length * 0.12;
  const h = px * 1.55, w = tw + px * 1.6;
  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}><PlankShape x={0} y={0} w={w} h={h} seed="kick" sw={2.5 * u} /></svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", ...outlined(px, M.cream, 0.18), letterSpacing: px * 0.12 }}>{text}</div>
    </div>
  );
};

// ---------- lightbar -> sunbeam ----------
const LightBar: React.FC<{ o: O<"lightbar">; f: number }> = ({ o, f }) => {
  const L = useLook();
  const op = life(f, o.at, o.out, 6);
  if (op <= 0) return null;
  const k = f - o.at;
  const head = at(T.lightBarHead, k);
  const x0 = T.lightBarStart - 0.21;
  const th = 10 * L.u;
  const w = (head - x0) * L.W;
  return (
    <div style={{ position: "absolute", left: x0 * L.W, width: w, top: o.y * L.H - th * 3, height: th * 6, opacity: op }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: th * 1.5, height: th * 3, borderRadius: th * 3,
        background: `linear-gradient(90deg, rgba(255,240,190,0), rgba(255,240,190,0.85) 20%, rgba(255,248,220,0.95) 80%, rgba(255,240,190,0))`, filter: `blur(${4 * L.u}px)` }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: th * 2.6, height: th * 0.8, borderRadius: th, background: `linear-gradient(90deg, transparent, ${M.cream} 15%, ${M.cream} 85%, transparent)` }} />
      <svg width={w} height={th * 6} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {Array.from({ length: 7 }, (_, i) => {
          const x = w * ((i + 0.5) / 7) + 6 * Math.sin(k / 9 + i);
          const tw = 0.5 + 0.5 * Math.sin(k / 5 + i * 1.9);
          return <Sparkle key={i} x={x} y={th * 3 + (random(`lb${i}`) - 0.5) * th * 4} r={th * (0.5 + 0.6 * tw)} fill={i % 2 ? M.sun : M.cream} op={tw} />;
        })}
      </svg>
    </div>
  );
};

// ---------- counter -> plank sign + acorn pips ----------
const Counter: React.FC<{ o: O<"counter">; f: number }> = ({ o, f }) => {
  const L = useLook();
  const th = useTheme();
  if (f < o.at) return null;
  const p = clamp01((f - o.at) / o.frames);
  const n = Math.round(o.from + (o.to - o.from) * p);
  const col = th.c(o.color, M.sun);
  const cap = 0.06 * L.H * (L.vertical ? 0.6 : 1);
  const px = sansCap(cap);
  const pips = Math.min(12, Math.abs(o.to - o.from));
  const text = `${o.label ? `${o.label} ` : ""}${n}`;
  const tw = textWidth(text.toUpperCase(), SANS, px, 800) + textWidth("00", SANS, px, 800) * 0.3;
  const h = cap * 1.8, w = tw + h;
  const ps = 16 * L.u;
  return (
    <div style={{ position: "absolute", left: o.x * L.W, top: o.y * L.H, transform: "translate(-50%,-50%)", display: "flex", flexDirection: "column", alignItems: "center", filter: shadowPx(6 * L.u) }}>
      <div style={{ position: "relative", width: w, height: h }}>
        <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}><PlankShape x={0} y={0} w={w} h={h} seed="ctr" sw={3 * L.u} /></svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", whiteSpace: "pre", ...outlined(px, M.cream, 0.18) }}>
          {o.label ?? ""}<span style={{ color: col, marginLeft: o.label ? px * 0.22 : 0 }}>{n}</span>
        </div>
      </div>
      <svg width={pips * (ps + 5 * L.u)} height={ps * 1.4} style={{ marginTop: 8 * L.u, overflow: "visible" }}>
        {Array.from({ length: pips }, (_, i) => {
          const on = i / pips < p;
          const cx = i * (ps + 5 * L.u) + ps / 2, cy = ps * 0.7;
          return on ? <Acorn key={i} x={cx} y={cy} s={ps * 1.3} nut={p >= 1 ? M.green : "#C98A45"} /> :
            <circle key={i} cx={cx} cy={cy} r={ps * 0.38} fill="none" stroke={M.inkSoft} strokeWidth={2 * L.u} strokeDasharray={`${3 * L.u} ${3 * L.u}`} />;
        })}
      </svg>
    </div>
  );
};

// ---------- timer -> a wooden stopwatch that times a movement on screen ----------
const Timer: React.FC<{ o: O<"timer">; f: number }> = ({ o, f }) => {
  const L = useLook();
  const th = useTheme();
  if (f < o.at || (o.out !== undefined && f >= o.out + 6)) return null;
  const k = f - o.at;
  const p = clamp01(k / o.frames);
  const done = p >= 1;
  const col = done ? M.green : th.c(o.color, M.sun);
  const fade = o.out !== undefined ? clamp01(1 - (f - o.out) / 6) : 1;
  const pop = k < 6 ? 0.6 + 0.4 * ease.outQuad(clamp01(k / 6)) : done ? 1 + 0.12 * Math.sin(Math.PI * clamp01((k - o.frames) / 8)) : 1;
  const D = (o.size ?? 0.3) * L.W;
  const a = p * Math.PI * 2;
  const R = 31, cx = 50, cy = 58; // face radius / centre in the 100-unit box
  const wedge = p <= 0 ? "" : p >= 1 ? `M${cx},${cy - R} A${R},${R} 0 1 1 ${cx - 0.01},${cy - R} Z` :
    `M${cx},${cy} L${cx},${cy - R} A${R},${R} 0 ${p > 0.5 ? 1 : 0} 1 ${cx + R * Math.sin(a)},${cy - R * Math.cos(a)} Z`;
  const secs = (p * o.seconds).toFixed(1);
  return (
    <div style={{ position: "absolute", left: o.x * L.W, top: o.y * L.H, width: D, height: D, opacity: fade,
      transform: `translate(-50%,-50%) scale(${pop})`, filter: shadowPx(8 * L.u) }}>
      <svg width={D} height={D} viewBox="0 0 100 100" style={{ overflow: "visible" }}>
        <rect x={42} y={3} width={16} height={12} rx={4} fill={M.woodHi} stroke={M.ink} strokeWidth={3} />
        <rect x={46} y={13} width={8} height={7} fill={M.wood} stroke={M.ink} strokeWidth={2.5} />
        <circle cx={cx} cy={cy} r={40} fill={M.wood} stroke={M.ink} strokeWidth={4} />
        <circle cx={cx} cy={cy} r={R + 2} fill={M.cream} stroke={M.woodDark} strokeWidth={2} />
        {wedge && <path d={wedge} fill={col} opacity={0.6} />}
        {Array.from({ length: o.seconds }, (_, i) => {
          const t = ((i + 1) / o.seconds) * Math.PI * 2;
          return <path key={i} d={`M${cx + (R - 1) * Math.sin(t)},${cy - (R - 1) * Math.cos(t)} L${cx + (R - 8) * Math.sin(t)},${cy - (R - 8) * Math.cos(t)}`}
            stroke={M.ink} strokeWidth={3.5} strokeLinecap="round" />;
        })}
        <path d={`M${cx},${cy} L${cx + (R - 4) * Math.sin(a)},${cy - (R - 4) * Math.cos(a)}`} stroke={M.ink} strokeWidth={3.5} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={3.5} fill={M.ink} />
      </svg>
      <div style={{ position: "absolute", left: 0, right: 0, top: D * 0.6, display: "flex", justifyContent: "center",
        ...outlined(sansCap(D * 0.13), M.cream, 0.2) }}>
        {secs}<span style={{ fontSize: "0.6em", marginLeft: D * 0.01, alignSelf: "flex-end", marginBottom: D * 0.012 }}>s</span>
      </div>
    </div>
  );
};

// ---------- card -> wooden-framed parchment card ----------
const Card: React.FC<{ o: O<"card">; f: number; i: number }> = ({ o, f, i }) => {
  const L = useLook();
  const th = useTheme();
  const op = life(f, o.at, o.out, 4);
  if (op <= 0) return null;
  const t = clamp01((f - o.at) / 6);
  const col = th.c(o.color, M.sun);
  const w = 0.26 * L.H, h = w * 1.25;
  const tl = tail(f - o.at, 6, i);
  const fr = 14 * L.u;
  const fb = fitBox(L, o.x * L.W, o.y * L.H, w * 1.05, h * 1.05);
  return (
    <div style={{ position: "absolute", left: fb.cx, top: fb.cy + tl.fy * L.u, width: w, height: h, opacity: op,
      transform: `translate(-50%,-50%) perspective(${800 * L.u}px) rotateY(${(1 - ease.outQuad(t)) * 270}deg)`, filter: shadowPx(10 * L.u) }}>
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <ParchShape x={0} y={0} w={w} h={h} r={4} id={`cd${i}`} rough={false} />
        <FrameShape x={0} y={0} w={w} h={h} t={fr} id={`cdf${i}`} tone={col} />
        <rect x={fr * 0.6} y={h - fr * 1.6} width={w - fr * 1.2} height={fr * 0.5} fill={col} opacity={0.75} rx={fr * 0.25} />
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 6 * L.u }}>
        <Carved text={String(o.n)} px={serifCap(w * 0.3)} />
        <div style={{ ...inked(sansCap(0.035 * L.H * (L.vertical ? 0.6 : 1))), whiteSpace: "normal", textAlign: "center", lineHeight: 1.1, padding: `0 ${14 * L.u}px` }}>{o.text}</div>
      </div>
    </div>
  );
};

// ---------- headline -> cover title: stacked Barlow Condensed caps, cream or a palette colour, thick ink outline ----------
// Built for Instagram covers (COVERS.md): white hook line + one coloured payload line, top of block at ~14 % H.
const Headline: React.FC<{ o: O<"headline">; f: number }> = ({ o, f }) => {
  const L = useLook();
  if (f < o.at) return null;
  const maxW = (o.maxW ?? 0.88) * L.W;
  const top = (o.top ?? 0.14) * L.H;
  const gap = (o.gap ?? 0.012) * L.H;
  const rows = o.lines.map((ln) => {
    const cap = (ln.size ?? 0.067) * L.H;
    let px = sansCap(cap);
    const w = textWidth(ln.text.toUpperCase(), SANS, px, 800) + px * 0.025 * ln.text.length;
    if (w > maxW) px *= maxW / w; // shrink a long line to fit, never overflow
    return { ...ln, px, cap: px * 0.7 };
  });
  const blockH = rows.reduce((a, r) => a + r.cap, 0) + gap * (rows.length - 1);
  const scrim = o.scrim ?? 0;
  return (
    <>
      {scrim > 0 && (
        <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: top + blockH + 0.1 * L.H,
          background: `linear-gradient(180deg, ${rgba(M.ink, scrim)} 0%, ${rgba(M.ink, scrim * 0.85)} 55%, ${rgba(M.ink, 0)} 100%)` }} />
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top, display: "flex", flexDirection: "column", alignItems: "center", gap }}>
        {rows.map((r, j) => (
          <div key={j} style={{ position: "relative", height: r.cap, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {r.glow && r.color && (
              <div style={{ position: "absolute", inset: `${-r.cap * 0.5}px ${-r.cap * 0.3}px`, borderRadius: r.cap,
                background: `radial-gradient(closest-side, ${rgba(r.color, 0.45)}, ${rgba(r.color, 0)})`, filter: `blur(${r.cap * 0.25}px)` }} />
            )}
            <div style={{ ...outlined(r.px, r.color ?? M.cream, 0.14), position: "relative", lineHeight: 0.7, paddingTop: r.px * 0.02 }}>{r.text}</div>
          </div>
        ))}
      </div>
    </>
  );
};

export const MeadowOverlay: React.FC<{ o: Overlay; f: number; i: number }> = ({ o, f, i }) => {
  switch (o.type) {
    case "label": return <Label o={o} f={f} i={i} />;
    case "pill": return <Pill o={o} f={f} i={i} />;
    case "stamp": return <Stamp o={o} f={f} i={i} />;
    case "title": return <Title o={o} f={f} />;
    case "headline": return <Headline o={o} f={f} />;
    case "lightbar": return <LightBar o={o} f={f} />;
    case "counter": return <Counter o={o} f={f} />;
    case "timer": return <Timer o={o} f={f} />;
    case "card": return <Card o={o} f={f} i={i} />;
    default: return null;
  }
};
