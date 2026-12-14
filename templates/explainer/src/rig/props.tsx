import React from "react";
import type { V } from "./skeleton";

// Gym equipment, side view, world cm (y down, floor y = 0). Drawn in the same ink style as the character.
// `layer: "back"` = behind the character, `"front"` = in front (e.g. the near plate).
//
// Every implement the character holds (barbell, dumbbell, kettlebell, handle) is positioned at the hand's grip
// target by the exercise, so the hand and the prop always agree.

type L = { layer?: "back" | "front" };
export type PropSpec =
  | ({ kind: "barbell"; at: V; plate?: number; plates?: number } & L) // at = bar centre (end view); plate = diameter (45 = 20 kg bumper)
  // dumbbell: at = handle centre. angle = handle direction in the picture plane. roll 0 = handle lies in the picture
  // plane (neutral grip seen from the side), 1 = handle points at the camera (pronated/supinated grip: end view).
  | ({ kind: "dumbbell"; at: V; angle?: number; roll?: number } & L)
  | ({ kind: "kettlebell"; at: V; angle?: number } & L) // at = handle (grip); the bell hangs from it along `angle` (default 90 = down)
  // bench: flat pad from x0..x1 (pad surface at top - 8). With `incline` (deg) x0 is the hinge: the seat runs x0..x1 and a
  // back pad of length `back` rises toward -x at `incline` degrees. uprights/hookH add a rack behind the head.
  | ({ kind: "bench"; x0: number; x1: number; top?: number; uprights?: number; hookH?: number; incline?: number; back?: number } & L)
  | ({ kind: "rack"; x: number; hookH: number; height?: number } & L)
  | ({ kind: "box"; x0: number; x1: number; top: number } & L) // plyo box / step / seat (upholstered)
  | ({ kind: "pullupBar"; at: V } & L)
  | ({ kind: "cable"; from: V; to: V } & L) // cable from a pulley wheel (drawn at `from`) to a handle
  // weight-stack tower centred at x; pulleys are wheels mounted on arms from the tower; lift = stack travel (cm)
  | ({ kind: "cableStack"; x: number; pulleys?: V[]; lift?: number; height?: number } & L)
  | ({ kind: "handle"; at: V; type: "bar" | "rope" | "d" | "v"; angle?: number } & L) // cable attachments (at = grip)
  | ({ kind: "dipBars"; x0: number; x1: number; y: number } & L) // parallel bars seen from the side (y = bar centre)
  | ({ kind: "pad"; from: V; to: V; w?: number } & L) // upholstered pad along the segment from..to (centre line), thickness w
  | ({ kind: "roller"; at: V; r?: number } & L) // foam roller pad (machine ankle/knee pads)
  | ({ kind: "lever"; from: V; to: V } & L) // machine lever arm (pivot -> pad)
  | ({ kind: "post"; x: number; y0: number; y1: number } & L) // vertical machine frame member
  | ({ kind: "floor"; y?: number } & L);

export const PROP_COLORS = { metal: "#5d6168", metalLight: "#9aa0a8", plate: "#1d1f24", plateRim: "#3a3d44", pad: "#24262c", padLight: "#3a3d46", ink: "#0a0a10", cable: "#c9ccd2" };

const S = { stroke: PROP_COLORS.ink, strokeWidth: 0.45, strokeLinejoin: "round" as const };
const deg = (r: number) => (r * 180) / Math.PI;
const ang = (a: V, b: V) => deg(Math.atan2(b[1] - a[1], b[0] - a[0]));
const len = (a: V, b: V) => Math.hypot(b[0] - a[0], b[1] - a[1]);

// Rough world-space bounds [x0, y0, x1, y1] of a prop's functional part (used to fit the camera). Tall scenery (rack
// uprights, cable towers, pull-up bar posts) only contributes the bit the athlete touches, so it may run off-frame.
export const propBounds = (p: PropSpec): [number, number, number, number] | null => {
  const box = (x: number, y: number, r: number): [number, number, number, number] => [x - r, y - r, x + r, y + r];
  switch (p.kind) {
    case "barbell":
      return box(p.at[0], p.at[1], (p.plate ?? 45) / 2);
    case "dumbbell":
      return box(p.at[0], p.at[1], 12);
    case "kettlebell": {
      const a = ((p.angle ?? 90) * Math.PI) / 180;
      return box(p.at[0] + Math.cos(a) * 10, p.at[1] + Math.sin(a) * 10, 13);
    }
    case "bench": {
      const top = p.top ?? -43;
      if (!p.incline) return [p.x0, top - 8, p.x1, 0];
      const a = (p.incline * Math.PI) / 180, b = p.back ?? 80;
      return [Math.min(p.x0 - Math.cos(a) * b, p.x0), top - 8 - Math.sin(a) * b - 6, p.x1, 0];
    }
    case "rack":
      return [p.x - 3, -p.hookH - 8, p.x + 12, 0];
    case "box":
      return [p.x0, p.top, p.x1, 0];
    case "pullupBar":
      return box(p.at[0], p.at[1], 4);
    case "cable":
      return [Math.min(p.from[0], p.to[0]) - 4, Math.min(p.from[1], p.to[1]) - 4, Math.max(p.from[0], p.to[0]) + 4, Math.max(p.from[1], p.to[1]) + 4];
    case "cableStack":
      return null;
    case "handle":
      return box(p.at[0], p.at[1], p.type === "rope" ? 10 : 6);
    case "dipBars":
      return [p.x0, p.y - 3, p.x1, p.y + 3];
    case "pad":
      return [Math.min(p.from[0], p.to[0]) - 6, Math.min(p.from[1], p.to[1]) - 6, Math.max(p.from[0], p.to[0]) + 6, Math.max(p.from[1], p.to[1]) + 6];
    case "roller":
      return box(p.at[0], p.at[1], p.r ?? 5);
    case "lever":
      return null;
    case "post":
      return null;
    case "floor":
      return null;
  }
};

const Pad: React.FC<{ from: V; to: V; w: number; st: object }> = ({ from, to, w, st }) => {
  const L = len(from, to);
  return (
    <g transform={`translate(${from[0]},${from[1]}) rotate(${ang(from, to)})`}>
      <rect x={-1} y={-w / 2} width={L + 2} height={w} rx={Math.min(3, w / 2)} fill={PROP_COLORS.pad} {...st} />
      <rect x={1} y={-w / 2 + 0.8} width={Math.max(0, L - 2)} height={Math.min(2, w / 4)} rx={1} fill={PROP_COLORS.padLight} />
    </g>
  );
};

export const Prop: React.FC<{ p: PropSpec; ink: string }> = ({ p, ink }) => {
  const st = { ...S, stroke: ink };
  switch (p.kind) {
    case "barbell": {
      const r = (p.plate ?? 45) / 2; // 20 kg bumper plate = 45 cm
      const [x, y] = p.at;
      return (
        <g>
          <circle cx={x} cy={y} r={r} fill={PROP_COLORS.plate} {...st} />
          <circle cx={x} cy={y} r={r * 0.82} fill="none" stroke={PROP_COLORS.plateRim} strokeWidth={0.8} />
          <circle cx={x} cy={y} r={r * 0.3} fill={PROP_COLORS.plateRim} {...st} />
          <circle cx={x} cy={y} r={2.5} fill={PROP_COLORS.metalLight} {...st} />
        </g>
      );
    }
    case "dumbbell": {
      const [x, y] = p.at;
      const a = p.angle ?? 0;
      const roll = Math.max(0, Math.min(1, p.roll ?? 0));
      const c = Math.cos((roll * Math.PI) / 2); // handle foreshortening
      const pw = 5.5 + (14 - 5.5) * roll; // plate seen edge-on (5.5 wide) .. face-on (a 14 cm disc)
      const off = 9.25 * c;
      return (
        <g transform={`translate(${x},${y}) rotate(${a})`}>
          {c > 0.05 && <rect x={-7 * c} y={-1.4} width={14 * c} height={2.8} rx={1} fill={PROP_COLORS.metal} {...st} />}
          <rect x={-off - pw / 2} y={-7} width={pw} height={14} rx={1.6 + 5.4 * roll} fill={PROP_COLORS.plate} {...st} />
          <rect x={off - pw / 2} y={-7} width={pw} height={14} rx={1.6 + 5.4 * roll} fill={PROP_COLORS.plate} {...st} />
          {roll > 0.6 && <circle cx={0} cy={0} r={2} fill={PROP_COLORS.metalLight} {...st} />}
        </g>
      );
    }
    case "kettlebell": {
      // local frame: handle grip at origin, bell centre along +x
      const [x, y] = p.at;
      return (
        <g transform={`translate(${x},${y}) rotate(${(p.angle ?? 90)})`}>
          <path d="M-1.5,-5.5 C4,-7 8,-5.5 9,-3 M-1.5,5.5 C4,7 8,5.5 9,3" fill="none" stroke={ink} strokeWidth={2.6} strokeLinecap="round" />
          <path d="M-1.5,-5.5 C4,-7 8,-5.5 9,-3 M-1.5,5.5 C4,7 8,5.5 9,3" fill="none" stroke={PROP_COLORS.metal} strokeWidth={1.6} strokeLinecap="round" />
          <rect x={-2.6} y={-6.4} width={2.6} height={12.8} rx={1.3} fill={PROP_COLORS.metal} {...st} />
          <circle cx={16} cy={0} r={9.5} fill={PROP_COLORS.plate} {...st} />
          <path d="M23.5,-5 Q26.5,0 23.5,5" fill="none" stroke={PROP_COLORS.plateRim} strokeWidth={0.8} />
        </g>
      );
    }
    case "bench": {
      const top = p.top ?? -43;
      const inc = p.incline ?? 0;
      const legW = 4;
      const uprights = p.uprights !== undefined && (
        <g>
          <rect x={p.uprights - 2.5} y={-(p.hookH ?? 110) - 8} width={5} height={(p.hookH ?? 110) + 8} fill={PROP_COLORS.metal} {...st} />
          <path d={`M${p.uprights + 2.5},${-(p.hookH ?? 110)} h6 v-5 h-2 v3 h-4 Z`} fill={PROP_COLORS.metalLight} {...st} />
        </g>
      );
      if (!inc) {
        return (
          <g>
            {uprights}
            <rect x={p.x0 + 6} y={top} width={legW} height={-top} fill={PROP_COLORS.metal} {...st} />
            <rect x={p.x1 - 6 - legW} y={top} width={legW} height={-top} fill={PROP_COLORS.metal} {...st} />
            <rect x={p.x0} y={-4} width={p.x1 - p.x0} height={4} rx={1} fill={PROP_COLORS.metal} {...st} />
            <rect x={p.x0} y={top - 8} width={p.x1 - p.x0} height={8} rx={3} fill={PROP_COLORS.pad} {...st} />
            <rect x={p.x0 + 2} y={top - 7.2} width={p.x1 - p.x0 - 4} height={2} rx={1} fill={PROP_COLORS.padLight} />
          </g>
        );
      }
      // adjustable bench: seat x0..x1, back pad hinged at x0 rising toward -x
      const b = p.back ?? 80;
      const a = (inc * Math.PI) / 180;
      const mid: V = [p.x0 - Math.cos(a) * b * 0.55, top - Math.sin(a) * b * 0.55];
      const footX = Math.min(p.x0 - 40, mid[0]);
      return (
        <g>
          {uprights}
          <rect x={footX} y={-4} width={p.x1 - footX} height={4} rx={1} fill={PROP_COLORS.metal} {...st} />
          <rect x={p.x1 - 6 - legW} y={top} width={legW} height={-top} fill={PROP_COLORS.metal} {...st} />
          <path d={`M${footX + 4},-3 L${mid[0]},${mid[1]} L${mid[0] + 4},${mid[1] + 1} L${footX + 9},-3 Z`} fill={PROP_COLORS.metal} {...st} />
          <path d={`M${p.x0 - 4},-3 L${p.x0},${top} L${p.x0 + 4},${top} L${p.x0 + 2},-3 Z`} fill={PROP_COLORS.metal} {...st} />
          <rect x={p.x0} y={top - 8} width={p.x1 - p.x0} height={8} rx={3} fill={PROP_COLORS.pad} {...st} />
          <rect x={p.x0 + 2} y={top - 7.2} width={p.x1 - p.x0 - 4} height={2} rx={1} fill={PROP_COLORS.padLight} />
          <g transform={`rotate(${inc} ${p.x0} ${top})`}>
            <rect x={p.x0 - b} y={top - 8} width={b} height={8} rx={3} fill={PROP_COLORS.pad} {...st} />
            <rect x={p.x0 - b + 2} y={top - 7.2} width={b - 4} height={2} rx={1} fill={PROP_COLORS.padLight} />
          </g>
        </g>
      );
    }
    case "rack": {
      const h = p.height ?? 220;
      return (
        <g>
          <rect x={p.x - 3} y={-h} width={6} height={h} fill={PROP_COLORS.metal} {...st} />
          <path d={`M${p.x + 3},${-p.hookH} h7 v-6 h-2.4 v3.6 h-4.6 Z`} fill={PROP_COLORS.metalLight} {...st} />
          <rect x={p.x - 12} y={-3} width={24} height={3} fill={PROP_COLORS.metal} {...st} />
        </g>
      );
    }
    case "box":
      return <rect x={p.x0} y={p.top} width={p.x1 - p.x0} height={-p.top} rx={2} fill={PROP_COLORS.pad} {...st} />;
    case "pullupBar": {
      const [x, y] = p.at;
      return (
        <g>
          <rect x={x - 1.6} y={y - 60} width={3.2} height={58} fill={PROP_COLORS.metal} {...st} />
          <circle cx={x} cy={y} r={2.2} fill={PROP_COLORS.metalLight} {...st} />
        </g>
      );
    }
    case "cable":
      return (
        <g>
          <line x1={p.from[0]} y1={p.from[1]} x2={p.to[0]} y2={p.to[1]} stroke={PROP_COLORS.cable} strokeWidth={0.6} />
          <circle cx={p.from[0]} cy={p.from[1]} r={3.2} fill={PROP_COLORS.metal} {...st} />
          <circle cx={p.from[0]} cy={p.from[1]} r={1} fill={PROP_COLORS.metalLight} />
        </g>
      );
    case "cableStack": {
      const h = p.height ?? 225;
      const x = p.x;
      const lift = p.lift ?? 0;
      return (
        <g>
          <rect x={x - 14} y={-3} width={28} height={3} fill={PROP_COLORS.metal} {...st} />
          <rect x={x - 12} y={-h} width={3.5} height={h} fill={PROP_COLORS.metal} {...st} />
          <rect x={x + 8.5} y={-h} width={3.5} height={h} fill={PROP_COLORS.metal} {...st} />
          <rect x={x - 13} y={-h - 3} width={26} height={4} rx={1} fill={PROP_COLORS.metal} {...st} />
          <line x1={x} y1={-h} x2={x} y2={-30 - lift} stroke={PROP_COLORS.metalLight} strokeWidth={0.6} />
          {/* selected plates ride up with the pin; the rest of the stack stays down */}
          {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
            const up = i >= 5 ? lift : 0;
            return <rect key={i} x={x - 8} y={-8 - i * 4.4 - up} width={16} height={4} rx={0.6} fill={PROP_COLORS.plate} {...st} />;
          })}
          {(p.pulleys ?? []).map((q, i) => {
            const armX = q[0] > x ? x + 12 : x - 12;
            return (
              <g key={i}>
                {Math.abs(q[0] - x) > 14 && <rect x={Math.min(armX, q[0])} y={q[1] - 6} width={Math.abs(q[0] - armX)} height={3.5} fill={PROP_COLORS.metal} {...st} />}
                <circle cx={q[0]} cy={q[1]} r={3.2} fill={PROP_COLORS.metal} {...st} />
                <circle cx={q[0]} cy={q[1]} r={1} fill={PROP_COLORS.metalLight} />
              </g>
            );
          })}
        </g>
      );
    }
    case "handle": {
      const [x, y] = p.at;
      const a = p.angle ?? 0;
      if (p.type === "bar")
        return (
          <g>
            <circle cx={x} cy={y} r={2} fill={PROP_COLORS.metalLight} {...st} />
          </g>
        );
      if (p.type === "rope")
        return (
          <g transform={`translate(${x},${y}) rotate(${a})`}>
            {/* rope from the cable clip (at +x) to the knotted ends in the hands (origin) */}
            <path d="M12,0 C8,0 4,-1 0,-1.2" fill="none" stroke={ink} strokeWidth={3} strokeLinecap="round" />
            <path d="M12,0 C8,0 4,-1 0,-1.2" fill="none" stroke="#6b5a45" strokeWidth={2} strokeLinecap="round" />
            <circle cx={-1.5} cy={-1} r={2} fill="#3d342a" {...st} />
            <circle cx={12.5} cy={0} r={1.4} fill={PROP_COLORS.metalLight} {...st} />
          </g>
        );
      // D / V handle: grip bar at origin, frame toward the cable at +x
      return (
        <g transform={`translate(${x},${y}) rotate(${a})`}>
          <path d={p.type === "v" ? "M0,-3 L9,0 L0,3" : "M0,-4 C6,-4 9,-2 10,0 C9,2 6,4 0,4"} fill="none" stroke={ink} strokeWidth={2} strokeLinejoin="round" />
          <path d={p.type === "v" ? "M0,-3 L9,0 L0,3" : "M0,-4 C6,-4 9,-2 10,0 C9,2 6,4 0,4"} fill="none" stroke={PROP_COLORS.metal} strokeWidth={1.2} strokeLinejoin="round" />
          <circle cx={0} cy={0} r={2.2} fill={PROP_COLORS.plate} {...st} />
        </g>
      );
    }
    case "dipBars": {
      const { x0, x1, y } = p;
      return (
        <g>
          <rect x={x0 + 4} y={y} width={4} height={-y} fill={PROP_COLORS.metal} {...st} />
          <rect x={x1 - 8} y={y} width={4} height={-y} fill={PROP_COLORS.metal} {...st} />
          <rect x={x0 - 4} y={-4} width={x1 - x0 + 8} height={4} rx={1} fill={PROP_COLORS.metal} {...st} />
          <rect x={x0} y={y - 2.2} width={x1 - x0} height={4.4} rx={2.2} fill={PROP_COLORS.metalLight} {...st} />
        </g>
      );
    }
    case "pad":
      return <Pad from={p.from} to={p.to} w={p.w ?? 8} st={st} />;
    case "roller":
      return (
        <g>
          <circle cx={p.at[0]} cy={p.at[1]} r={p.r ?? 5} fill={PROP_COLORS.pad} {...st} />
          <circle cx={p.at[0]} cy={p.at[1]} r={(p.r ?? 5) * 0.35} fill={PROP_COLORS.metal} {...st} />
        </g>
      );
    case "lever": {
      const L = len(p.from, p.to);
      return (
        <g transform={`translate(${p.from[0]},${p.from[1]}) rotate(${ang(p.from, p.to)})`}>
          <rect x={-2} y={-1.8} width={L + 2} height={3.6} rx={1.8} fill={PROP_COLORS.metal} {...st} />
          <circle cx={0} cy={0} r={3} fill={PROP_COLORS.metalLight} {...st} />
        </g>
      );
    }
    case "post":
      return <rect x={p.x - 2.5} y={Math.min(p.y0, p.y1)} width={5} height={Math.abs(p.y1 - p.y0)} fill={PROP_COLORS.metal} {...st} />;
    case "floor":
      return <line x1={-400} x2={400} y1={p.y ?? 0} y2={p.y ?? 0} stroke="#ffffff" strokeOpacity={0.12} strokeWidth={0.4} />;
  }
};
