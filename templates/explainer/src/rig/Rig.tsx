import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { solve, type Bone, type Solved } from "./skeleton";
import { PALETTES, SIDE_PARTS, type Part, type PartName } from "./parts";
import { Prop, type PropSpec } from "./props";
import { EXERCISES, type Frame } from "./exercises";
import { MUSCLE, T, at } from "../spec";
import type { Highlight } from "../types";
import { FrontRigSvg } from "./frontParts";
import { FRONT_EXERCISES } from "./frontExercises";

export type RigProps = {
  exercise: string; // key of EXERCISES (side view) or FRONT_EXERCISES (front view, ids ending in "Front")
  palette?: "color" | "mono";
  repFrames?: number; // override tempo
  phase?: number; // 0..1 offset into the rep
  freezeAt?: number; // hold a single phase (still pose)
  highlights?: Highlight[];
  showProps?: boolean;
  floor?: boolean;
};

const place = (b: Bone) => `translate(${b.from[0].toFixed(3)},${b.from[1].toFixed(3)}) rotate(${(b.angle - 90).toFixed(3)})`;

const PartView: React.FC<{ part: Part; bone: Bone; pal: Record<string, string>; dim?: boolean; hl: { muscle: string; color: string; o: number }[] }> = ({ part, bone, pal, dim, hl }) => (
  <g transform={place(bone)} style={dim ? { filter: "brightness(0.8)" } : undefined}>
    {part.layers.map((l, i) =>
      l.line ? (
        <path key={i} d={l.d} fill="none" stroke={pal.ink} strokeWidth={l.width ?? 0.3} strokeLinecap="round" opacity={l.opacity ?? 0.8} />
      ) : (
        <path key={i} d={l.d} fill={pal[l.fill ?? "skin"]} opacity={l.opacity} stroke={l.stroke ? pal.ink : "none"} strokeWidth={l.stroke ? (l.width ?? 0.45) : 0} strokeLinejoin="round" />
      ),
    )}
    {hl.map((h, i) =>
      part.regions?.[h.muscle] ? (
        <path key={`h${i}`} d={part.regions[h.muscle]} fill={h.color} opacity={h.o} style={{ mixBlendMode: "multiply" }} />
      ) : null,
    )}
  </g>
);

// Draw order for a side view: far limbs behind the torso, near limbs in front; the near arm last.
const drawList = (s: Solved): [PartName, Bone, boolean][] => [
  ["upperArm", s.armFar[0], true], ["forearm", s.armFar[1], true], ["hand", s.armFar[2], true],
  ["thigh", s.legFar[0], true], ["shin", s.legFar[1], true], ["foot", s.legFar[2], true],
  ["neck", s.neck, false], ["torso", s.torso, false], ["head", s.head, false],
  ["thigh", s.legNear[0], false], ["shin", s.legNear[1], false], ["foot", s.legNear[2], false],
  ["upperArm", s.armNear[0], false], ["forearm", s.armNear[1], false], ["hand", s.armNear[2], false],
];

export const sampleExercise = (id: string, f: number, o: { repFrames?: number; phase?: number; freezeAt?: number } = {}): Frame => {
  const ex = EXERCISES[id] ?? EXERCISES.stand;
  const n = o.repFrames ?? ex.repFrames;
  const p = o.freezeAt ?? (f / n + (o.phase ?? 0)) % 1;
  return ex.sample(p);
};

// The character as an SVG in world cm. viewBox = the exercise's camera box (aspect 0.75 wide by default).
export const RigSvg: React.FC<RigProps & { f: number; aspect?: number }> = ({ exercise, palette = "color", repFrames, phase, freezeAt, highlights = [], showProps = true, floor = false, f, aspect = 0.75 }) => {
  const hl = highlights
    .filter((h) => f >= h.at && (h.out === undefined || f < h.out + 3))
    .map((h) => {
      const k = f - h.at;
      const fade = h.out !== undefined && f >= h.out ? 1 - (f - h.out) / 3 : 1;
      const o = (h.opacity ?? T.fillOpacity[0] + (T.fillOpacity[1] - T.fillOpacity[0]) * Math.min(1, k / T.fillOpacity[2])) * at(T.fillWipe, k) * fade;
      return { muscle: h.muscle, color: h.color ?? MUSCLE[h.muscle] ?? "#4ca5f6", o, side: h.side };
    });
  if (FRONT_EXERCISES[exercise])
    return <FrontRigSvg exercise={exercise} palette={palette} repFrames={repFrames} phase={phase} freezeAt={freezeAt} hl={hl} showProps={showProps} floor={floor} f={f} aspect={aspect} />;
  const ex = EXERCISES[exercise] ?? EXERCISES.stand;
  const fr = sampleExercise(exercise, f, { repFrames, phase, freezeAt });
  const s = solve(fr.pose);
  const pal = PALETTES[palette];
  const { cx, cy, h } = ex.frame;
  const w = h * aspect;
  const props = showProps ? fr.props : [];
  const layer = (l: "back" | "front") => props.filter((p) => (("layer" in p && p.layer) || "back") === l);
  return (
    <svg viewBox={`${cx - w / 2} ${cy - h / 2} ${w} ${h}`} style={{ width: "100%", height: "100%", overflow: "visible" }}>
      {floor && <Prop p={{ kind: "floor" }} ink={pal.ink} />}
      {layer("back").map((p: PropSpec, i) => <Prop key={`b${i}`} p={p} ink={pal.ink} />)}
      {drawList(s).map(([name, b, dim], i) => (
        <PartView key={i} part={SIDE_PARTS[name]} bone={b} pal={pal} dim={dim} hl={hl} />
      ))}
      {layer("front").map((p: PropSpec, i) => <Prop key={`f${i}`} p={p} ink={pal.ink} />)}
    </svg>
  );
};

export const Rig: React.FC<RigProps> = (props) => {
  const f = useCurrentFrame();
  return <RigSvg {...props} f={f} />;
};

// QA composition: every exercise in a grid, looping, with joint names off. Use for stills of the rig.
// Front-view ids (FRONT_EXERCISES) work too: pass them in `ids`.
export const RigSheet: React.FC<{ palette?: "color" | "mono"; ids?: string[] }> = ({ palette = "mono", ids }) => {
  const f = useCurrentFrame();
  const list = ids ?? Object.keys(EXERCISES);
  const cols = Math.min(4, list.length);
  const rows = Math.ceil(list.length / cols);
  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 35%, #18223a, #000001 70%)", display: "grid", gridTemplateColumns: `repeat(${cols}, 1fr)`, gridTemplateRows: `repeat(${rows}, 1fr)` }}>
      {list.map((id) => (
        <div key={id} style={{ position: "relative", overflow: "hidden", border: "1px solid #ffffff14" }}>
          <div style={{ position: "absolute", inset: "4% 8% 10% 8%" }}>
            <RigSvg exercise={id} palette={palette} f={f} floor aspect={1.1} />
          </div>
          <div style={{ position: "absolute", bottom: 8, width: "100%", textAlign: "center", color: "#c4c5c8", font: "600 22px sans-serif" }}>{(EXERCISES[id] ?? FRONT_EXERCISES[id])?.name ?? id}</div>
        </div>
      ))}
    </AbsoluteFill>
  );
};
