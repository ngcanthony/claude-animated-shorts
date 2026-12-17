// Meadow theme drawing kit: textures, brush strokes, wood / parchment shapes, vines, leaves, acorns, sparkles,
// pocket watch, carved-wood and outlined text. Everything is procedural (SVG + CSS) apart from four small
// generated textures in public/meadow/ui/ (scripts/meadow_textures.py).
import React from "react";
import { Img, random, staticFile } from "remotion";
import { M, SANS, SANS_CAP, SERIF, SERIF_CAP } from "../Theme";

export const TEX = {
  paper: staticFile("meadow/ui/paper.jpg"),
  paperTile: staticFile("meadow/ui/paper_tile.png"),
  wood: staticFile("meadow/ui/wood.png"),
  grain: staticFile("meadow/ui/grain.png"),
  wash: staticFile("meadow/ui/wash_a.png"),
};

// ---------- colour helpers ----------
const hex = (h: string) => {
  if (h.startsWith("rgb")) return h.replace(/[^\d,]/g, "").split(",").slice(0, 3).map(Number);
  const s = h.replace("#", "");
  const n = parseInt(s.length === 3 ? s.split("").map((c) => c + c).join("") : s.slice(0, 6), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mix = (a: string, b: string, t: number) => {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
};
export const dark = (c: string, t: number) => mix(c, M.ink, t);
export const light = (c: string, t: number) => mix(c, M.cream, t);
export const rgba = (c: string, a: number) => `rgba(${hex(c).join(",")},${a})`;

// ---------- global defs (patterns + filters) and texture preload ----------
// Rendered once per Explainer in meadow; SVG fills below reference these ids.
export const MeadowDefs: React.FC = () => (
  <>
    {/* Remotion Img holds the frame until each texture is decoded, so CSS / SVG uses never pop in */}
    <div style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", opacity: 0, pointerEvents: "none" }}>
      {Object.values(TEX).map((s) => <Img key={s} src={s} style={{ width: 1, height: 1 }} />)}
    </div>
    <svg width={0} height={0} style={{ position: "absolute" }}>
      <defs>
        <pattern id="m-wood" patternUnits="userSpaceOnUse" width={512} height={256}><image href={TEX.wood} width={512} height={256} /></pattern>
        <pattern id="m-wood-s" patternUnits="userSpaceOnUse" width={256} height={128}><image href={TEX.wood} width={256} height={128} /></pattern>
        <pattern id="m-paper" patternUnits="userSpaceOnUse" width={512} height={512}><image href={TEX.paperTile} width={512} height={512} /></pattern>
        <pattern id="m-grain" patternUnits="userSpaceOnUse" width={512} height={512}><image href={TEX.grain} width={512} height={512} /></pattern>
        {/* rough hand-cut edge: small displacement of the outline */}
        <filter id="m-rough" x="-5%" y="-5%" width="110%" height="110%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="3" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* dry-brush edge for paint strokes */}
        <filter id="m-brush" x="-10%" y="-30%" width="120%" height="160%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035 0.12" numOctaves="2" seed="8" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="3.5" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* same for small icons drawn in a 100-unit viewBox */}
        <filter id="m-brush-s" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.06 0.18" numOctaves="2" seed="4" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="1.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
        {/* watercolour edge: pigment pools at the rim of a wash (alpha minus its eroded, blurred core) */}
        <filter id="m-wcedge" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feMorphology in="SourceAlpha" operator="erode" radius="5" result="er" />
          <feGaussianBlur in="er" stdDeviation="6" result="erb" />
          <feComposite in="SourceGraphic" in2="erb" operator="out" result="edge" />
          <feGaussianBlur in="edge" stdDeviation="1.6" />
        </filter>
        <filter id="m-shadow" x="-20%" y="-20%" width="140%" height="160%">
          <feGaussianBlur in="SourceAlpha" stdDeviation="6" />
          <feOffset dy="7" result="b" />
          <feFlood floodColor={M.ink} floodOpacity="0.32" />
          <feComposite in2="b" operator="in" />
          <feMerge><feMergeNode /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
    </svg>
  </>
);

// soft painted drop shadow
export const SHADOW = `drop-shadow(0 ${8}px ${9}px ${rgba(M.ink, 0.3)})`;
export const shadowPx = (s: number) => `drop-shadow(0 ${s * 0.6}px ${s * 0.8}px ${rgba(M.ink, 0.32)})`;

// ---------- CSS surfaces ----------
export const woodCss = (base = M.wood, scale = 1): React.CSSProperties => ({
  backgroundImage: `url(${TEX.wood}), linear-gradient(180deg, ${light(base, 0.28)} 0%, ${base} 45%, ${dark(base, 0.25)} 100%)`,
  backgroundSize: `${512 * scale}px ${256 * scale}px, 100% 100%`,
  backgroundBlendMode: "multiply",
});
export const parchCss = (base = M.parchment): React.CSSProperties => ({
  backgroundImage: `url(${TEX.paperTile}), radial-gradient(ellipse at 50% 45%, ${base} 40%, ${mix(base, M.parchShade, 0.7)} 100%)`,
  backgroundSize: "512px 512px, 100% 100%",
  backgroundBlendMode: "multiply",
});

// ---------- text ----------
// cream text with a thick dark-brown outline (stroke painted under the fill) + soft shadow: readable on anything
export const outlined = (px: number, fill: string = M.cream, stroke: number = 0.16, font = SANS, weight = 800): React.CSSProperties => ({
  fontFamily: font, fontWeight: weight, fontSize: px, lineHeight: 1, color: fill, textTransform: "uppercase", whiteSpace: "nowrap", letterSpacing: px * 0.025,
  WebkitTextStroke: `${px * stroke}px ${M.ink}`, paintOrder: "stroke fill",
  textShadow: `0 ${px * 0.05}px ${px * 0.09}px ${rgba(M.ink, 0.5)}`,
});
// plain brown text for parchment / ribbon surfaces
export const inked = (px: number, color: string = M.ink, font = SANS, weight = 800): React.CSSProperties => ({
  fontFamily: font, fontWeight: weight, fontSize: px, lineHeight: 1, color, textTransform: "uppercase", whiteSpace: "nowrap",
});
export const sansCap = (cap: number) => cap / SANS_CAP;
export const serifCap = (cap: number) => cap / SERIF_CAP;

// Carved-wood serif: wood-gradient + grain fill, dark outline, top inner highlight, soft painted shadow.
export const Carved: React.FC<{ text: React.ReactNode; px: number; tone?: string; upper?: boolean; style?: React.CSSProperties; flash?: number; glint?: number }> = ({
  text, px, tone, upper = false, style, flash = 0, glint = 0,
}) => {
  const base: React.CSSProperties = { fontFamily: SERIF, fontWeight: 900, fontSize: px, lineHeight: 1.05, whiteSpace: "nowrap", textTransform: upper ? "uppercase" : undefined, letterSpacing: px * 0.005 };
  // always warm wood; `tone` only tints it a little (chapter colour lives on ribbons / tails, not in the grain)
  const tt = (c: string, a: number) => (tone ? mix(c, tone, a) : c);
  const hi = tt("#F2C27E", 0.12), mid = tt("#C98140", 0.14), lo = tt("#8F4F22", 0.1);
  const clip = (bg: string, extra?: React.CSSProperties): React.CSSProperties => ({
    ...base, position: "absolute", inset: 0, backgroundImage: bg, WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", ...extra,
  });
  const gx = -40 + glint * 180;
  return (
    <div style={{ position: "relative", display: "inline-block", ...style }}>
      <div style={{ ...base, color: lo, WebkitTextStroke: `${px * 0.075}px ${M.ink}`, paintOrder: "stroke fill",
        textShadow: `0 ${px * 0.035}px 0 ${M.ink}, 0 ${px * 0.06}px ${px * 0.07}px ${rgba(M.ink, 0.45)}` }}>{text}</div>
      <div style={clip(`url(${TEX.wood}), linear-gradient(180deg, ${hi} 0%, ${hi} 12%, ${mid} 48%, ${lo} 100%)`,
        { backgroundSize: `${px * 2.2}px ${px * 1.1}px, 100% 100%`, backgroundBlendMode: "multiply" })}>{text}</div>
      {/* carved bevel: light top lip */}
      <div style={clip(`linear-gradient(180deg, rgba(255,240,205,0.7) 0%, rgba(255,240,205,0) 22%, rgba(0,0,0,0) 80%, rgba(74,52,35,0.35) 100%)`)}>{text}</div>
      {glint > 0 && glint < 1 && <div style={clip(`linear-gradient(105deg, transparent ${gx}%, rgba(255,246,200,0.85) ${gx + 7}%, transparent ${gx + 14}%)`)}>{text}</div>}
      {flash > 0 && <div style={{ ...base, position: "absolute", inset: 0, color: M.cream, opacity: flash, WebkitTextStroke: `${px * 0.075}px ${M.cream}`, paintOrder: "stroke fill" }}>{text}</div>}
    </div>
  );
};

// ---------- geometry ----------
type P = [number, number];
const noise1 = (seed: string, t: number, oct = 3) => {
  let v = 0;
  for (let i = 0; i < oct; i++) v += Math.sin(t * (2 + i * 3.1) * Math.PI + random(`${seed}${i}`) * 6.28) / (i + 1);
  return v / 1.8;
};
// hand-drawn wobble: offset points perpendicular to the path by smooth noise (amp px)
export const wobble = (pts: P[], amp: number, seed = "w"): P[] => pts.map((p, i) => {
  const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  const o = noise1(seed, i / Math.max(1, pts.length - 1)) * amp * Math.min(1, i / 3, (pts.length - 1 - i) / 3);
  return [p[0] - (dy / l) * o, p[1] + (dx / l) * o];
});
export const polyD = (pts: P[]) => pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
export const lineN = (a: P, b: P, n = 24): P[] => Array.from({ length: n + 1 }, (_, i) => [a[0] + (b[0] - a[0]) * (i / n), a[1] + (b[1] - a[1]) * (i / n)]);
// tapered brush stroke along a polyline -> closed path. w = max width; taper fractions at each end.
export const brushD = (pts: P[], w: number, o: { seed?: string; tin?: number; tout?: number; wob?: number; min?: number } = {}) => {
  const { seed = "b", tin = 0.12, tout = 0.25, wob = 0.18, min = 0.12 } = o;
  if (pts.length < 2) return "";
  const L: number[] = [0];
  for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const tot = L[L.length - 1] || 1;
  const left: P[] = [], right: P[] = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
    const t = L[i] / tot;
    const prof = Math.max(min, Math.min(1, Math.pow(Math.min(1, t / tin), 0.55), Math.pow(Math.min(1, (1 - t) / tout), 0.7)));
    const hw = (w / 2) * prof * (1 + wob * noise1(seed, t * 2.3));
    left.push([p[0] - (dy / l) * hw, p[1] + (dx / l) * hw]);
    right.push([p[0] + (dy / l) * hw, p[1] - (dx / l) * hw]);
  });
  return `${polyD(left)} ${polyD(right.reverse()).replace("M", "L")} Z`;
};

// ---------- small icons (viewBox 0 0 100 100) ----------
const LEAF = "M0,0 C22,-30 62,-30 100,0 C62,30 22,30 0,0 Z";
export const Leaf: React.FC<{ x: number; y: number; s: number; rot?: number; fill?: string; rib?: boolean; op?: number }> = ({ x, y, s, rot = 0, fill = M.green, rib = true, op = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s / 100})`} opacity={op}>
    <path d={LEAF} fill={fill} stroke={M.ink} strokeWidth={6} strokeLinejoin="round" />
    <path d="M0,0 C16,-12 46,-14 76,-6" fill="none" stroke={light(fill, 0.55)} strokeWidth={7} strokeLinecap="round" opacity={0.65} />
    {rib && <path d="M4,0 Q50,4 92,0" fill="none" stroke={dark(fill, 0.45)} strokeWidth={4} strokeLinecap="round" />}
  </g>
);

export const SproutIcon: React.FC<{ size: number; col?: string }> = ({ size, col = M.green }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
    <path d="M50,96 C50,80 48,66 50,50" fill="none" stroke={M.ink} strokeWidth={13} strokeLinecap="round" />
    <path d="M50,96 C50,80 48,66 50,50" fill="none" stroke={M.stem} strokeWidth={6} strokeLinecap="round" />
    <Leaf x={50} y={54} s={46} rot={-150} fill={col} />
    <Leaf x={50} y={50} s={54} rot={-35} fill={light(col, 0.12)} />
    <ellipse cx={50} cy={96} rx={22} ry={5} fill={M.woodDark} opacity={0.6} />
  </svg>
);
export const WiltIcon: React.FC<{ size: number; col?: string }> = ({ size, col = M.hearth }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
    <path d="M40,96 C38,70 46,46 66,40" fill="none" stroke={M.ink} strokeWidth={12} strokeLinecap="round" />
    <path d="M40,96 C38,70 46,46 66,40" fill="none" stroke={M.inkSoft} strokeWidth={5} strokeLinecap="round" />
    <Leaf x={66} y={40} s={52} rot={100} fill={mix(col, M.acorn, 0.35)} />
  </svg>
);
// red painted brush X
export const BrushX: React.FC<{ size: number; col?: string; draw?: number; seed?: string }> = ({ size, col = M.hearth, draw = 1, seed = "x" }) => {
  const a = lineN([18, 16], [84, 84], 16).slice(0, Math.max(2, Math.round(16 * Math.min(1, draw * 2)) + 1));
  const b = lineN([82, 14], [18, 86], 16).slice(0, Math.max(2, Math.round(16 * Math.max(0, draw * 2 - 1)) + 1));
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
      <g filter="url(#m-brush-s)">
        <path d={brushD(wobble(a, 2, seed + "a"), 22, { seed: seed + "A", tin: 0.15, tout: 0.3 })} fill={dark(col, 0.12)} stroke={M.ink} strokeWidth={3} />
        {draw > 0.5 && <path d={brushD(wobble(b, 2, seed + "b"), 22, { seed: seed + "B", tin: 0.15, tout: 0.3 })} fill={col} stroke={M.ink} strokeWidth={3} />}
      </g>
    </svg>
  );
};
export const BrushCheck: React.FC<{ size: number; col?: string; seed?: string }> = ({ size, col = M.green, seed = "c" }) => {
  const pts: P[] = [...lineN([14, 54], [40, 80], 8), ...lineN([40, 80], [88, 20], 16).slice(1)];
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
      <path d={brushD(wobble(pts, 1.5, seed), 22, { seed, tin: 0.1, tout: 0.3 })} fill={col} stroke={M.ink} strokeWidth={3} filter="url(#m-brush-s)" />
      <Leaf x={84} y={22} s={30} rot={-60} fill={light(col, 0.1)} />
    </svg>
  );
};
// Guide verdict marks: a round cream token with a bold ✓ / ✕ (reads at any size, over busy art; the brush marks above
// turned into squiggles when small over dark equipment)
export const CheckBadge: React.FC<{ size: number; col?: string; x?: boolean }> = ({ size, col, x = false }) => {
  const c = col ?? (x ? M.hearth : M.green);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
      <circle cx={50} cy={53} r={44} fill={M.ink} opacity={0.25} />
      <circle cx={50} cy={50} r={44} fill={M.cream} stroke={M.ink} strokeWidth={6} />
      <circle cx={50} cy={50} r={36} fill="none" stroke={c} strokeWidth={4} opacity={0.5} />
      {x ? (
        <g stroke={c} strokeWidth={15} strokeLinecap="round"><path d="M32,32 L68,68" /><path d="M68,32 L32,68" /></g>
      ) : (
        <path d="M27,52 L44,68 L74,33" fill="none" stroke={c} strokeWidth={15} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
};
export const WatchIcon: React.FC<{ size: number; col?: string; hand?: number }> = ({ size, col = M.sky, hand = 0 }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
    <rect x={43} y={2} width={14} height={14} rx={4} fill={M.woodHi} stroke={M.ink} strokeWidth={5} />
    <circle cx={50} cy={10} r={9} fill="none" stroke={M.ink} strokeWidth={5} />
    <circle cx={50} cy={58} r={38} fill={M.wood} stroke={M.ink} strokeWidth={6} />
    <circle cx={50} cy={58} r={29} fill={M.cream} stroke={M.woodDark} strokeWidth={3} />
    <path d="M50,58 L50,29 A29,29 0 0 1 75,72 Z" fill={col} opacity={0.55} />
    <path d={`M50,58 L${50 + 22 * Math.sin(hand)},${58 - 22 * Math.cos(hand)}`} stroke={M.ink} strokeWidth={6} strokeLinecap="round" />
    <path d="M50,58 L64,58" stroke={M.ink} strokeWidth={6} strokeLinecap="round" />
    <circle cx={50} cy={58} r={4.5} fill={M.ink} />
  </svg>
);
export const AcornIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: "visible", display: "block" }}>
    <Acorn x={50} y={52} s={86} />
  </svg>
);
// acorn centred at (x, y), s = height
export const Acorn: React.FC<{ x: number; y: number; s: number; rot?: number; nut?: string }> = ({ x, y, s, rot = 0, nut = "#C98A45" }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s / 100})`}>
    <path d="M-30,-6 C-32,26 -14,46 0,50 C14,46 32,26 30,-6 Z" fill={nut} stroke={M.ink} strokeWidth={6} strokeLinejoin="round" />
    <path d="M-18,4 C-18,24 -8,36 0,40" fill="none" stroke={light(nut, 0.5)} strokeWidth={6} strokeLinecap="round" opacity={0.8} />
    <path d="M-38,-6 C-38,-30 38,-30 38,-6 C26,0 -26,0 -38,-6 Z" fill="#7E5530" stroke={M.ink} strokeWidth={6} strokeLinejoin="round" />
    <path d="M-26,-14 L26,-14 M-30,-7 L30,-7 M-18,-21 L18,-21" stroke={M.ink} strokeWidth={2.5} opacity={0.5} />
    <path d="M0,-26 C2,-36 6,-42 12,-46" fill="none" stroke={M.ink} strokeWidth={7} strokeLinecap="round" />
  </g>
);
// four-point sparkle centred at (x, y)
export const Sparkle: React.FC<{ x: number; y: number; r: number; fill?: string; op?: number; rot?: number }> = ({ x, y, r, fill = M.sun, op = 1, rot = 0 }) => (
  <path transform={`translate(${x} ${y}) rotate(${rot})`} opacity={op}
    d={`M0,${-r} C${r * 0.12},${-r * 0.12} ${r * 0.12},${-r * 0.12} ${r},0 C${r * 0.12},${r * 0.12} ${r * 0.12},${r * 0.12} 0,${r} C${-r * 0.12},${r * 0.12} ${-r * 0.12},${r * 0.12} ${-r},0 C${-r * 0.12},${-r * 0.12} ${-r * 0.12},${-r * 0.12} 0,${-r} Z`}
    fill={fill} stroke={M.ink} strokeWidth={Math.max(1, r * 0.1)} strokeLinejoin="round" />
);
// dandelion seed (stalk + pappus), pointing up, height s
export const Seed: React.FC<{ x: number; y: number; s: number; rot?: number; op?: number; col?: string }> = ({ x, y, s, rot = 0, op = 1, col = M.cream }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${s / 100})`} opacity={op}>
    <path d="M0,40 L0,-20" stroke={col} strokeWidth={3} />
    <ellipse cx={0} cy={44} rx={3.5} ry={7} fill={M.inkSoft} />
    {Array.from({ length: 11 }, (_, i) => {
      const a = (-160 + i * 14) * (Math.PI / 180);
      return <path key={i} d={`M0,-20 L${Math.cos(a) * 34},${-20 + Math.sin(a) * 30}`} stroke={col} strokeWidth={2.2} strokeLinecap="round" />;
    })}
  </g>
);

// ---------- vine: wavy stem from (x0, y) to (x1, y) with alternating leaves ----------
export const Vine: React.FC<{ x0: number; x1: number; y: number; amp?: number; leaf?: number; seed?: string; grow?: number; flip?: boolean; sw?: number }> = ({
  x0, x1, y, amp = 8, leaf = 34, seed = "v", grow = 1, flip = false, sw = 5,
}) => {
  const len = Math.abs(x1 - x0), dir = Math.sign(x1 - x0) || 1;
  const n = Math.max(8, Math.round(len / 10));
  const wl = 90 + 40 * random(seed);
  const pts: P[] = Array.from({ length: n + 1 }, (_, i) => {
    const x = x0 + dir * len * (i / n) * grow;
    return [x, y + Math.sin(((x - x0) / wl) * Math.PI * 2 + random(seed + "p") * 6) * amp * (flip ? -1 : 1)];
  });
  const leaves = Math.floor((len * grow) / (leaf * 1.25));
  return (
    <g>
      <path d={polyD(pts)} fill="none" stroke={M.ink} strokeWidth={sw + 3.5} strokeLinecap="round" />
      <path d={polyD(pts)} fill="none" stroke={M.stem} strokeWidth={sw} strokeLinecap="round" />
      {Array.from({ length: leaves }, (_, i) => {
        const t = (i + 0.6) / (leaves + 0.2);
        const p = pts[Math.min(n, Math.round(t * n))];
        const up = i % 2 === 0 ? -1 : 1;
        const s = leaf * (0.75 + 0.4 * random(`${seed}l${i}`));
        return <Leaf key={i} x={p[0]} y={p[1]} s={s} rot={(dir > 0 ? 0 : 180) + up * (35 + 25 * random(`${seed}r${i}`)) * dir}
          fill={i % 3 === 1 ? M.moss : i % 3 === 2 ? light(M.green, 0.15) : M.green} />;
      })}
    </g>
  );
};
// small sprig (two or three leaves on a curl) for title / number accents
export const Sprig: React.FC<{ x: number; y: number; s: number; rot?: number; flip?: boolean }> = ({ x, y, s, rot = 0, flip }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot}) scale(${(flip ? -1 : 1) * s / 100} ${s / 100})`}>
    <path d="M0,0 C20,-10 40,-30 46,-62" fill="none" stroke={M.ink} strokeWidth={9} strokeLinecap="round" />
    <path d="M0,0 C20,-10 40,-30 46,-62" fill="none" stroke={M.stem} strokeWidth={4.5} strokeLinecap="round" />
    <Leaf x={22} y={-14} s={38} rot={-120} fill={M.moss} />
    <Leaf x={38} y={-34} s={40} rot={-20} fill={M.green} />
    <Leaf x={46} y={-60} s={34} rot={-95} fill={light(M.green, 0.15)} />
  </g>
);

// ---------- shapes in SVG user units ----------
// wooden plank: slightly irregular rounded board with grain, dark outline, top highlight, two nails
export const PlankShape: React.FC<{ x: number; y: number; w: number; h: number; base?: string; nails?: boolean; seed?: string; sw?: number }> = ({
  x, y, w, h, base = M.wood, nails = true, seed = "pk", sw = 4,
}) => {
  const j = (k: string) => (random(seed + k) - 0.5) * h * 0.08;
  const r = Math.min(h * 0.22, 14);
  const d = `M${x + r},${y + j("a")} L${x + w - r},${y + j("b")} Q${x + w},${y} ${x + w + j("c")},${y + r} L${x + w + j("d")},${y + h - r} Q${x + w},${y + h} ${x + w - r},${y + h + j("e")} L${x + r},${y + h + j("f")} Q${x},${y + h} ${x + j("g")},${y + h - r} L${x + j("h")},${y + r} Q${x},${y} ${x + r},${y + j("a")} Z`;
  return (
    <g>
      <path d={d} fill={base} />
      <path d={d} fill="url(#m-wood)" style={{ mixBlendMode: "multiply" }} />
      <path d={d} fill={`url(#${seed}g)`} />
      <defs>
        <linearGradient id={`${seed}g`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff3d6" stopOpacity={0.35} /><stop offset="0.35" stopColor="#fff" stopOpacity={0} />
          <stop offset="1" stopColor={M.ink} stopOpacity={0.3} />
        </linearGradient>
      </defs>
      <path d={d} fill="none" stroke={M.ink} strokeWidth={sw} strokeLinejoin="round" />
      {nails && (() => {
        const nr = Math.min(6, Math.max(2, h * 0.055)), ny = y + Math.min(h * 0.3, 18), inset = Math.min(h * 0.32, 22);
        return [x + inset, x + w - inset].map((nx, i) => (
          <g key={i}><circle cx={nx} cy={ny} r={nr} fill={M.woodDark} stroke={M.ink} strokeWidth={1.5} />
            <circle cx={nx - nr * 0.3} cy={ny - nr * 0.3} r={nr * 0.35} fill="#e9c9a0" /></g>
        ));
      })()}
    </g>
  );
};
// parchment sheet: rounded, slightly torn edge (rough filter), fibre texture, warm edge burn, brown outline
export const ParchShape: React.FC<{ x: number; y: number; w: number; h: number; r?: number; base?: string; sw?: number; id: string; rough?: boolean }> = ({
  x, y, w, h, r = 18, base = M.parchment, sw = 4, id, rough = true,
}) => (
  <g filter={rough ? "url(#m-rough)" : undefined}>
    <defs>
      <radialGradient id={`${id}pg`} cx="0.5" cy="0.45" r="0.75">
        <stop offset="0.55" stopColor={base} /><stop offset="1" stopColor={mix(base, M.parchShade, 0.85)} />
      </radialGradient>
    </defs>
    <rect x={x} y={y} width={w} height={h} rx={r} fill={`url(#${id}pg)`} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
    <rect x={x} y={y} width={w} height={h} rx={r} fill="none" stroke={M.ink} strokeWidth={sw} />
  </g>
);
// wooden picture frame around (x, y, w, h): wood border of thickness t + vines on two corners
export const FrameShape: React.FC<{ x: number; y: number; w: number; h: number; t?: number; id: string; vines?: boolean; tone?: string }> = ({
  x, y, w, h, t = 18, id, vines = true, tone,
}) => {
  const outer = `M${x - t},${y - t + 10} Q${x - t},${y - t} ${x - t + 10},${y - t} L${x + w + t - 10},${y - t} Q${x + w + t},${y - t} ${x + w + t},${y - t + 10} L${x + w + t},${y + h + t - 10} Q${x + w + t},${y + h + t} ${x + w + t - 10},${y + h + t} L${x - t + 10},${y + h + t} Q${x - t},${y + h + t} ${x - t},${y + h + t - 10} Z`;
  const inner = `M${x},${y} L${x},${y + h} L${x + w},${y + h} L${x + w},${y} Z`;
  return (
    <g>
      <path d={`${outer} ${inner}`} fillRule="evenodd" fill={tone ? mix(M.wood, tone, 0.18) : M.wood} />
      <path d={`${outer} ${inner}`} fillRule="evenodd" fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
      <path d={outer} fill="none" stroke={M.ink} strokeWidth={4.5} strokeLinejoin="round" />
      <path d={inner} fill="none" stroke={M.ink} strokeWidth={3.5} />
      <path d={`M${x - t + 8},${y - t + 5} L${x + w + t - 8},${y - t + 5}`} stroke="#f6d7a8" strokeWidth={2.5} opacity={0.55} strokeLinecap="round" />
      {vines && (
        <>
          <g transform={`translate(${x - t * 0.5} ${y - t * 0.5}) rotate(90)`}><Vine x0={0} x1={h * 0.45} y={0} amp={4} leaf={t * 1.5} seed={id + "v1"} sw={3.5} /></g>
          <Vine x0={x - t * 0.5} x1={x + w * 0.38} y={y - t * 0.5} amp={4} leaf={t * 1.5} seed={id + "v2"} sw={3.5} />
          <g transform={`translate(${x + w + t * 0.5} ${y + h + t * 0.5}) rotate(-90)`}><Vine x0={0} x1={h * 0.35} y={0} amp={4} leaf={t * 1.5} seed={id + "v3"} sw={3.5} /></g>
        </>
      )}
    </g>
  );
};

// parchment ribbon banner (band w x h at (x, y)) with folded tails in `tail` colour; tails hang behind the ends
export const RibbonShape: React.FC<{ x: number; y: number; w: number; h: number; tail?: string; id: string; curve?: number; band?: string; sw?: number }> = ({
  x, y, w, h, tail = M.parchShade, id, curve = 0.08, band = M.parchment, sw = 4,
}) => {
  const c = h * curve;
  const tw = h * 0.62, td = h * 0.24; // tail length past the band, drop
  const tailL = `M${x + h * 0.4},${y + td} L${x - tw},${y + td} L${x - tw + h * 0.26},${y + td + h * 0.5} L${x - tw},${y + td + h} L${x + h * 0.4},${y + td + h} Z`;
  const tailR = `M${x + w - h * 0.4},${y + td} L${x + w + tw},${y + td} L${x + w + tw - h * 0.26},${y + td + h * 0.5} L${x + w + tw},${y + td + h} L${x + w - h * 0.4},${y + td + h} Z`;
  const foldL = `M${x},${y + h - c * 0.3} L${x + h * 0.4},${y + td + h} L${x + h * 0.4},${y + h} Z`;
  const foldR = `M${x + w},${y + h - c * 0.3} L${x + w - h * 0.4},${y + td + h} L${x + w - h * 0.4},${y + h} Z`;
  const bandD = `M${x},${y + c} Q${x + w / 2},${y - c} ${x + w},${y + c} L${x + w},${y + h - c * 0.3} Q${x + w / 2},${y + h - 2 * c} ${x},${y + h - c * 0.3} Z`;
  return (
    <g>
      <defs>
        <linearGradient id={`${id}rb`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={light(band, 0.4)} /><stop offset="0.5" stopColor={band} /><stop offset="1" stopColor={mix(band, M.parchShade, 0.9)} />
        </linearGradient>
      </defs>
      {[tailL, tailR].map((d, i) => (
        <g key={i}>
          <path d={d} fill={tail} />
          <path d={d} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
          <path d={d} fill="none" stroke={M.ink} strokeWidth={sw} strokeLinejoin="round" />
        </g>
      ))}
      {[foldL, foldR].map((d, i) => <path key={i} d={d} fill={dark(tail, 0.35)} stroke={M.ink} strokeWidth={sw * 0.8} strokeLinejoin="round" />)}
      <path d={bandD} fill={`url(#${id}rb)`} />
      <path d={bandD} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
      <path d={bandD} fill="none" stroke={M.ink} strokeWidth={sw} strokeLinejoin="round" />
      <path d={`M${x + h * 0.3},${y + c + h * 0.14} Q${x + w / 2},${y - c + h * 0.14} ${x + w - h * 0.3},${y + c + h * 0.14}`} fill="none" stroke={M.inkSoft} strokeWidth={sw * 0.4} strokeDasharray={`${sw * 2} ${sw * 1.6}`} opacity={0.5} />
    </g>
  );
};

// round wooden badge (outer wood ring + parchment centre)
export const BadgeShape: React.FC<{ cx: number; cy: number; r: number; ring?: string; face?: string; id: string }> = ({ cx, cy, r, ring = M.wood, face = M.parchment, id }) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={ring} />
    <circle cx={cx} cy={cy} r={r} fill="url(#m-wood-s)" style={{ mixBlendMode: "multiply" }} />
    <circle cx={cx} cy={cy} r={r} fill="none" stroke={M.ink} strokeWidth={r * 0.06} />
    <circle cx={cx} cy={cy} r={r * 0.74} fill={face} stroke={M.ink} strokeWidth={r * 0.045} />
    <circle cx={cx} cy={cy} r={r * 0.74} fill="url(#m-paper)" style={{ mixBlendMode: "multiply" }} />
    <path d={`M${cx - r * 0.8},${cy - r * 0.45} A${r * 0.9},${r * 0.9} 0 0 1 ${cx + r * 0.2},${cy - r * 0.88}`} fill="none" stroke="#f6d7a8" strokeWidth={r * 0.05} strokeLinecap="round" opacity={0.6} />
    {Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2;
      return <circle key={i} cx={cx + Math.cos(a) * r * 0.87} cy={cy + Math.sin(a) * r * 0.87} r={r * 0.025} fill={M.woodDark} opacity={0.7} />;
    })}
  </g>
);

export const font = { SERIF, SANS };
