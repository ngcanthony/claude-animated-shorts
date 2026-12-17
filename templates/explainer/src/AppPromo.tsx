// App promo pieces: a phone that flies in and shows real app screenshots (switch / zoom / tap), and an end-card
// style app icon + name, in the painted look (cream frame, brown outline, sunburst glow, carved serif name).
import React from "react";
import { Img, interpolate, spring, staticFile, useVideoConfig, Easing } from "remotion";
import type { Overlay } from "./types";
import { fitBox, useLook } from "./Look";
import { M, SANS, SERIF, textWidth } from "./Theme";

type PhoneO = Extract<Overlay, { type: "phone" }>;
type CardO = Extract<Overlay, { type: "appcard" }>;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
const ease = Easing.bezier(0.33, 0, 0.2, 1);

const exitK = (f: number, out?: number) => (out === undefined ? 1 : interpolate(f, [out - 8, out], [1, 0], clamp));

export const Phone: React.FC<{ o: PhoneO; f: number }> = ({ o, f }) => {
  const L = useLook();
  const { fps } = useVideoConfig();
  if (f < o.at || (o.out !== undefined && f > o.out)) return null;
  const k = f - o.at;
  const s = spring({ frame: k, fps, config: { damping: 13, stiffness: 120, mass: 0.8 } });
  const H = (o.h ?? 0.78) * L.H, W = H * (1320 / 2868) + 0.035 * H;
  const [fx, fy] = o.from ?? [o.x, o.y + 0.25];
  const x = interpolate(s, [0, 1], [fx, o.x]) * L.W, y = interpolate(s, [0, 1], [fy, o.y]) * L.H;
  const sc = interpolate(s, [0, 1], [0.25, 1]) * interpolate(exitK(f, o.out), [0, 1], [0.85, 1]);
  const rot = interpolate(s, [0, 1], [-18, o.rot ?? -4]) + Math.sin(k / 22) * 0.8;
  // current screen (with a quick cross-fade) and zoom
  const shots = [{ at: o.at, src: o.src }, ...(o.screens ?? [])];
  let cur = 0;
  shots.forEach((sh, i) => { if (f >= sh.at) cur = i; });
  const fadeIn = cur ? interpolate(f, [shots[cur].at, shots[cur].at + 6], [0, 1], clamp) : 1;
  let zs = 1, zf: [number, number] = [0.5, 0.5];
  for (const z of o.zooms ?? []) {
    const t = interpolate(f, [z.at, z.at + (z.frames ?? 14)], [0, 1], { ...clamp, easing: ease });
    if (t > 0) { zs = zs + (z.scale - zs) * t; zf = [zf[0] + (z.focus[0] - zf[0]) * t, zf[1] + (z.focus[1] - zf[1]) * t]; }
  }
  const bez = 0.0175 * H, rad = 0.075 * H;
  const screen = (src: string, op: number) => (
    <div style={{ position: "absolute", inset: 0, opacity: op, overflow: "hidden", borderRadius: rad - bez }}>
      <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover",
        transform: `scale(${zs})`, transformOrigin: `${zf[0] * 100}% ${zf[1] * 100}%` }} />
    </div>
  );
  return (
    <div style={{ position: "absolute", left: x, top: y, width: W, height: H, opacity: Math.min(1, s * 3) * exitK(f, o.out),
      transform: `translate(-50%,-50%) scale(${sc}) rotate(${rot}deg)`,
      filter: `drop-shadow(0 ${0.02 * H}px ${0.03 * H}px rgba(74,52,35,0.45))`}}>
      <div style={{ position: "absolute", inset: -0.022 * H, borderRadius: rad + 0.022 * H,
        background: `radial-gradient(circle at 30% 20%, ${M.cream}, ${M.parchShade})`, border: `${0.006 * H}px solid ${M.ink}` }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: rad, background: "#1d1a17", border: `${0.004 * H}px solid ${M.ink}`}}>
        <div style={{ position: "absolute", inset: bez }}>
          {cur > 0 && screen(shots[cur - 1].src, 1 - fadeIn)}
          {screen(shots[cur].src, fadeIn)}
          {/* soft glass sheen */}
          <div style={{ position: "absolute", inset: 0, borderRadius: rad - bez, pointerEvents: "none",
            background: "linear-gradient(115deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0) 35%)" }} />
          {(o.taps ?? []).map((t, i) => {
            const tk = f - t.at;
            if (tk < 0 || tk > 18) return null;
            const r = interpolate(tk, [0, 18], [0.02, 0.16]) * H, a = interpolate(tk, [0, 4, 18], [0, 0.9, 0], clamp);
            return <div key={i} style={{ position: "absolute", left: `${t.x * 100}%`, top: `${t.y * 100}%`, width: r * 2, height: r * 2,
              marginLeft: -r, marginTop: -r, borderRadius: "50%", opacity: a, background: `${M.sun}66`,
              border: `${0.004 * H}px solid ${M.cream}` }} />;
          })}
        </div>
      </div>
    </div>
  );
};

export const AppCard: React.FC<{ o: CardO; f: number }> = ({ o, f }) => {
  const L = useLook();
  const { fps } = useVideoConfig();
  if (f < o.at || (o.out !== undefined && f > o.out)) return null;
  const k = f - o.at;
  const S = (o.size ?? 0.26) * L.H;
  const pop = spring({ frame: k, fps, config: { damping: 9, stiffness: 160, mass: 0.7 } });
  const typed = Math.max(0, Math.min(o.name.length, Math.floor((k - 6) / 1.6)));
  // the subtitle comes in while the name types (fully on by frame 16), so it reads even when the card is up < 1 s
  const subA = interpolate(k, [10, 16], [0, 1], clamp);
  const shine = (k0: number) => interpolate(k, [k0, k0 + 10], [-60, 160], clamp);
  const glow = interpolate(k, [0, 8, 30], [0, 1, 0.55], clamp);
  const ex = exitK(f, o.out);
  // keep icon + name + subtitle inside the safe area
  const nameW = textWidth(o.name, SERIF, S * 0.42, 900), subW = o.sub ? textWidth(o.sub.toUpperCase(), SANS, S * 0.17, 800) + S * 0.24 : 0;
  const fb = fitBox(L, o.x * L.W, o.y * L.H, Math.max(S * 1.2, nameW, subW), S * 1.2 + 0.06 * L.H + S * 0.42 + (o.sub ? S * 0.25 : 0));
  return (
    <div style={{ position: "absolute", left: fb.cx, top: fb.cy, transform: `translate(-50%,-50%) scale(${fb.fit})`, opacity: ex,
      display: "flex", flexDirection: "column", alignItems: "center", gap: 0.03 * L.H }}>
      <div style={{ position: "relative", width: S, height: S }}>
        {/* sunburst glow */}
        <div style={{ position: "absolute", inset: -S * 0.7, borderRadius: "50%", opacity: glow,
          background: `radial-gradient(circle, ${M.sun}cc 0%, ${M.sun}00 62%)` }} />
        {Array.from({ length: 12 }, (_, i) => (
          <div key={i} style={{ position: "absolute", left: "50%", top: "50%", width: S * 0.05, height: S * 1.25 * pop, opacity: glow * 0.55,
            background: `linear-gradient(${M.sun}, ${M.sun}00)`, transformOrigin: "50% 0", borderRadius: S,
            transform: `rotate(${i * 30 + k * 0.6}deg)` }} />
        ))}
        <div style={{ position: "absolute", inset: 0, transform: `scale(${pop}) rotate(${interpolate(pop, [0, 1], [-12, 0])}deg)`,
          borderRadius: S * 0.225, overflow: "hidden",
          boxShadow: `0 ${S * 0.05}px ${S * 0.08}px rgba(74,52,35,0.45), 0 0 0 ${S * 0.025}px ${M.cream}, 0 0 0 ${S * 0.04}px ${M.ink}`}}>
          <Img src={staticFile(o.icon)} style={{ width: "100%", height: "100%" }} />
          {[12, 48].map((k0) => (
            <div key={k0} style={{ position: "absolute", top: "-20%", bottom: "-20%", width: "28%", left: `${shine(k0)}%`,
              background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75), rgba(255,255,255,0))", transform: "skewX(-20deg)" }} />
          ))}
        </div>
      </div>
      <div style={{ fontFamily: SERIF, fontWeight: 900, fontSize: S * 0.42, lineHeight: 1, color: M.cream,
        WebkitTextStroke: `${S * 0.03}px ${M.ink}`, paintOrder: "stroke fill",
        textShadow: `0 ${S * 0.03}px ${S * 0.04}px rgba(74,52,35,0.5)`, whiteSpace: "nowrap", minHeight: S * 0.42 }}>
        {o.name.slice(0, typed)}
      </div>
      {o.sub && <div style={{ opacity: subA, fontFamily: SANS, fontWeight: 800, fontSize: S * 0.17, letterSpacing: S * 0.006,
        color: M.ink, background: M.parchment, padding: `${S * 0.03}px ${S * 0.1}px`,
        borderRadius: S * 0.06, border: `${S * 0.012}px solid ${M.ink}`, textTransform: "uppercase", whiteSpace: "nowrap" }}>
        {o.sub}
      </div>}
    </div>
  );
};
