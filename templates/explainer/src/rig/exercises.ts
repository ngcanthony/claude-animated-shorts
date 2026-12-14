// Exercise library for the side-view rig. Each exercise maps a rep phase p in [0, 1) to a pose + props.
// Write biomechanics, not frames: a bar path, a hip/torso schedule and constraints (bar over mid-foot, feet planted,
// hands on the bar); the limbs solve themselves with IK. World cm, y down, floor y = 0, the character faces +x.
//
// Conventions
// - The near and far limbs overlap in a pure side view (same targets) unless the movement splits them (lunges, rows).
// - Mid-foot is ~4 cm in front of the ankle; the ball of the foot ~14 cm.
// - Bend direction: legs use bend +1 (knee flexes toward the shin's posterior side), arms use bend -1 (elbow flexes
//   toward the forearm's anterior side). This holds in every orientation (standing, supine head-left, prone head-right)
//   because the rig is always seen from the same side. Supine bodies lie head toward -x, prone bodies head toward +x.
// - Arms that are abducted/rotated out of the picture plane (back squat, presses, pull-ups, face pulls) are drawn
//   foreshortened: either IK with a `scale` < 1 or `armVia` with an explicit elbow point (lengths never exceed 1).
// - The hand's grip target IS the implement position: every held prop is drawn at the grip target.
// - `frame` is fitted automatically (fitFrame) from the solved poses + props over a full rep, with ~8 % margin, for the
//   0.75-aspect figure box. Pass an explicit frame to override.

import { DIM, ankleAt, along, angleTo, dir, lerp, lerpV, sub, add, mul, solve, type Limb, type Pose, type V } from "./skeleton";
import { propBounds, type PropSpec } from "./props";

export type Frame = { pose: Pose; props: PropSpec[] };
export type Exercise = {
  id: string;
  name: string;
  muscles: string[]; // primary muscles (region names from parts.ts) for auto highlights
  repFrames: number; // default rep length at 30 fps
  frame: { cx: number; cy: number; h: number }; // camera box in world cm: centre + height that should fill the figure box
  sample: (p: number) => Frame;
};

// ---- tempo helpers ----
const smoothstep = (t: number) => t * t * (3 - 2 * t);
// Rep cycle -> depth 0 (start/top) .. 1 (bottom). Phases are fractions of the rep.
export const repDepth = (p: number, ph = { down: 0.42, bottom: 0.06, up: 0.34 }) => {
  const q = ((p % 1) + 1) % 1;
  if (q < ph.down) return smoothstep(q / ph.down);
  if (q < ph.down + ph.bottom) return 1;
  if (q < ph.down + ph.bottom + ph.up) return 1 - smoothstep((q - ph.down - ph.bottom) / ph.up);
  return 0;
};
// For lifts that START at the bottom (deadlift, row from the floor): 0 = bottom, 1 = top.
export const repLift = (p: number, ph = { up: 0.36, top: 0.1, down: 0.4 }) => {
  const q = ((p % 1) + 1) % 1;
  if (q < ph.up) return smoothstep(q / ph.up);
  if (q < ph.up + ph.top) return 1;
  if (q < ph.up + ph.top + ph.down) return 1 - smoothstep((q - ph.up - ph.top) / ph.down);
  return 0;
};

// ---- geometry helpers ----
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a)); // remap t from [a, b] to [0, 1]
const bump = (t: number, a: number, b: number) => Math.sin(Math.PI * seg(t, a, b)); // 0 at a and b, 1 in between
const dist = (a: V, b: V) => Math.hypot(a[0] - b[0], a[1] - b[1]);

const ARM = DIM.upperArm + DIM.forearm + DIM.hand; // shoulder -> grip centre, arm straight
const LEG = DIM.thigh + DIM.shin;
const ANKLE = ankleAt(-DIM.heel); // ankle at x = 0, heel at x = -6
const MIDFOOT = 4;
const HIP_Y = -(LEG + DIM.ankleH) + 0.6; // standing hip height (knees not quite locked)
const standLegs = (ankle: V = ANKLE) => ({ legNear: { target: ankle, bend: 1 as const }, legFar: { target: ankle, bend: 1 as const } });

// Shoulder position for a hip + torso angle (mirrors solve()).
const shoulderOf = (hip: V, torso: number): V => along(along(hip, torso, DIM.torso), torso + 90, -DIM.shoulderFwd);
// Inverse: hip position that puts the shoulder at `sh`.
const hipFromShoulder = (sh: V, torso: number): V => along(along(sh, torso + 90, DIM.shoulderFwd), torso, -DIM.torso);
// A point in the torso's frame: `up` along the spine (hip -> shoulder direction), `fwd` toward the chest.
const bodyPt = (o: V, torso: number, up: number, fwd: number): V => add(along(o, torso, up), mul(dir(torso + 90), fwd));
// Grip position with the arm hanging straight, the hand `dx` cm in front of the shoulder.
const hang = (sh: V, dx = 0, reach = ARM - 0.4): V => [sh[0] + dx, sh[1] + Math.sqrt(reach * reach - dx * dx)];

const arm = (target: V, end: number, scale?: [number, number], bend: 1 | -1 = -1): Limb => ({ target, end, bend, scale });
// Arm through an explicit elbow point (projected/foreshortened arms). Exact: the grip lands on `grip`.
const armVia = (sh: V, elbow: V, grip: V, end: number): Limb => {
  const wrist = along(grip, end, -DIM.hand);
  return {
    angles: [angleTo(sh, elbow), angleTo(elbow, wrist)],
    scale: [Math.min(1, dist(sh, elbow) / DIM.upperArm), Math.min(1, dist(elbow, wrist) / DIM.forearm)],
    end,
  };
};
// Forward kinematics for an explicit arm: grip centre.
const fkArm = (sh: V, ua: number, fa: number, end: number, sc: [number, number] = [1, 1]): V =>
  along(along(along(sh, ua, DIM.upperArm * sc[0]), fa, DIM.forearm * sc[1]), end, DIM.hand);
// Pressing arm with the forearm VERTICAL under the bar (wrist stacked over elbow); the upper arm's projection absorbs
// the elbow flare. Hand points up into the bar.
const pressArm = (sh: V, bar: V): Limb => {
  const wrist: V = [bar[0], bar[1] + DIM.hand];
  // elbows may drop a little below the torso line at the bottom (they are beside the body), not through the bench
  let elbow: V = [wrist[0], Math.min(wrist[1] + DIM.forearm, sh[1] + 11)];
  const r = dist(sh, elbow);
  if (r > DIM.upperArm) elbow = along(sh, angleTo(sh, elbow), DIM.upperArm); // near lockout: straight-ish arm
  return armVia(sh, elbow, bar, -90);
};
const leg = (ankle: V, end?: number): Limb => ({ target: ankle, bend: 1, end });
// Ankle position for a foot at angle `a` (0 = flat, + = toes down) whose ball rests on `ball`.
const ankleOnBall = (ball: V, a: number, ballLen = 14): V => sub(sub(ball, mul(dir(a), ballLen)), mul(dir(a + 90), DIM.ankleH));
// Hip + torso for someone sitting back against an adjustable bench (see props "bench" with incline).
const benchBack = (x0: number, top: number, incline: number, hipDrop = 17): { hip: V; torso: number } => {
  const t = (incline * Math.PI) / 180;
  const n: V = [Math.sin(t), -Math.cos(t)];
  const u: V = [-Math.cos(t), -Math.sin(t)];
  const l0: V = [x0 + 8 * Math.sin(t) + 11 * n[0], top - 8 * Math.cos(t) + 11 * n[1]];
  const s = (top - hipDrop - l0[1]) / u[1];
  return { hip: [l0[0] + s * u[0], top - hipDrop], torso: 180 + incline };
};

// Squat family: choose hip height + torso lean for the depth, then slide the hip so the load sits over mid-foot.
const squatSolve = (d: number, o: { bottomY: number; torsoTop: number; torsoBottom: number; load: (sh: V, torso: number) => V; loadX?: number }) => {
  const hipY = lerp(HIP_Y, o.bottomY, d);
  const torso = lerp(o.torsoTop, o.torsoBottom, smoothstep(d));
  const load0 = o.load(shoulderOf([0, hipY], torso), torso);
  const hip: V = [(o.loadX ?? MIDFOOT) - load0[0], hipY];
  const sh = shoulderOf(hip, torso);
  return { hip, torso, sh, load: o.load(sh, torso) };
};
// Back-bar arms (high bar on the traps): hands just outside the shoulders, elbows DOWN and BACK under the bar. The upper
// arm is abducted out of the picture plane so its side-view projection is short.
const backBarArm = (sh: V, torso: number, bar: V): Limb => armVia(sh, bodyPt(sh, torso, -19, -10), bar, torso - 15);

// Auto camera box: bounds of the solved figure + props over a rep, ~8 % margin, for a figure box of aspect `aspect`.
export const fitFrame = (sample: (p: number) => Frame, aspect = 0.75, margin = 0.08): Exercise["frame"] => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const grow = (p: V, r: number) => {
    x0 = Math.min(x0, p[0] - r); y0 = Math.min(y0, p[1] - r); x1 = Math.max(x1, p[0] + r); y1 = Math.max(y1, p[1] + r);
  };
  for (let i = 0; i < 24; i++) {
    const fr = sample(i / 24);
    const s = solve(fr.pose);
    for (const b of [s.torso, s.neck, ...s.armNear, ...s.armFar, s.legNear[0], s.legNear[1], s.legFar[0], s.legFar[1]]) {
      grow(b.from, 7);
      grow(b.to, 7);
    }
    grow(along(s.head.from, s.head.angle, 12), 14);
    for (const f of [s.legNear[2], s.legFar[2]]) {
      grow(along(f.from, f.angle + 90, DIM.ankleH), 2);
      grow(along(f.to, f.angle + 90, DIM.ankleH), 2);
      grow(along(f.from, f.angle, -DIM.heel), 3);
    }
    for (const p of fr.props) {
      const b = propBounds(p);
      if (b) { grow([b[0], b[1]], 0); grow([b[2], b[3]], 0); }
    }
  }
  const w = x1 - x0, h = y1 - y0;
  const H = Math.max(h, w / aspect) * (1 + 2 * margin);
  return { cx: Math.round((x0 + x1) / 2), cy: Math.round((y0 + y1) / 2), h: Math.round(H) };
};
type Def = Omit<Exercise, "frame"> & { frame?: Exercise["frame"] };
const mk = (e: Def): Exercise => ({ ...e, frame: e.frame ?? fitFrame(e.sample) });

// Common props
const DB = (at: V, angle = 0, roll = 0, layer: "back" | "front" = "back"): PropSpec => ({ kind: "dumbbell", at, angle, roll, layer });
const BENCH_TOP = -43 - 8; // floor -> top of a flat bench pad
const flatBenchHip: V = [8, BENCH_TOP - 10];
const cableLift = (pulley: V, handle: V, rest: V) => Math.max(0, dist(pulley, handle) - dist(pulley, rest));

// ===============================================================================================================
// STANDING (idle): relaxed stance with a slight breathing sway, for talking/explaining shots.
const stand = mk({
  id: "stand",
  name: "Standing",
  muscles: [],
  repFrames: 90,
  sample: (p) => {
    const b = Math.sin(p * Math.PI * 2);
    const hip: V = [0, HIP_Y - 0.2];
    const torso = -90 + b * 0.6;
    return {
      pose: {
        hip, torso, neck: -90, head: -90,
        armNear: { angles: [92 + b * 0.8, 88 + b], end: 88 },
        armFar: { angles: [94 + b * 0.8, 90 + b], end: 90 },
        ...standLegs(),
      },
      props: [],
    };
  },
});

// ===============================================================================================================
// SQUAT FAMILY

// BARBELL BACK SQUAT (high bar). Bar on the upper traps, hands just outside the shoulders, elbows down and back.
// Bar stays over mid-foot (hip slides back as the torso leans), knees track forward over the toes, depth just below
// parallel, neutral head. 2-1-1 tempo: slow descent, brief pause, drive up.
const squat = mk({
  id: "squat",
  name: "Barbell back squat",
  muscles: ["quads", "glutes"],
  repFrames: 75,
  sample: (p) => {
    const d = repDepth(p, { down: 0.44, bottom: 0.06, up: 0.32 });
    const { hip, torso, sh, load: bar } = squatSolve(d, { bottomY: -48, torsoTop: -88, torsoBottom: -50, load: (s, t) => bodyPt(s, t, 4, -5.5), loadX: MIDFOOT - 1 });
    const a = backBarArm(sh, torso, bar);
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 6, armNear: a, armFar: a, ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }, { kind: "rack", x: 70, hookH: 135 }],
    };
  },
});

// BARBELL FRONT SQUAT. Bar racked on the front delts, elbows HIGH (upper arms ~parallel to the floor), fingertips
// under the bar. Torso stays much more upright than the back squat; bar over mid-foot; knees travel well forward.
const frontSquat = mk({
  id: "frontSquat",
  name: "Barbell front squat",
  muscles: ["quads", "glutes", "abs"],
  repFrames: 75,
  sample: (p) => {
    const d = repDepth(p, { down: 0.44, bottom: 0.06, up: 0.32 });
    const { hip, torso, sh, load: bar } = squatSolve(d, { bottomY: -46, torsoTop: -88, torsoBottom: -68, load: (s, t) => bodyPt(s, t, 3, 12.5), loadX: MIDFOOT });
    const a = armVia(sh, bodyPt(sh, torso, 1, 26), bar, torso - 10);
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 4, armNear: a, armFar: a, ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// GOBLET SQUAT. Dumbbell held vertically against the chest, hands cupping the top bell, elbows down (they finish
// inside the knees). Very upright torso, deep squat, heels down, load over mid-foot.
const gobletSquat = mk({
  id: "gobletSquat",
  name: "Goblet squat",
  muscles: ["quads", "glutes"],
  repFrames: 72,
  sample: (p) => {
    const d = repDepth(p, { down: 0.44, bottom: 0.06, up: 0.32 });
    const { hip, torso, sh, load: db } = squatSolve(d, { bottomY: -42, torsoTop: -88, torsoBottom: -66, load: (s, t) => bodyPt(s, t, -13, 20), loadX: MIDFOOT + 3 });
    const grip = along(db, torso, 7);
    const a = armVia(sh, bodyPt(sh, torso, -25, 11), grip, torso);
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 4, armNear: a, armFar: a, ...standLegs() },
      props: [DB(db, torso)],
    };
  },
});

// STATIC LUNGE (split squat). Long split stance: near (front) foot flat ~30 cm ahead, far (rear) foot on the ball,
// heel up. The hips drop straight down until the rear knee nearly touches the floor and the front thigh is parallel;
// front knee stays over the mid-foot/toes; torso tall. Dumbbells hang at the sides (neutral grip).
const LUNGE_FRONT: V = [30, -DIM.ankleH];
const LUNGE_REAR = ankleOnBall([-40, 0], 40, 18);
const lunge = mk({
  id: "lunge",
  name: "Dumbbell lunge (static)",
  muscles: ["quads", "glutes"],
  repFrames: 72,
  sample: (p) => {
    const d = repDepth(p, { down: 0.42, bottom: 0.06, up: 0.32 });
    const hip: V = [lerp(-6, -6, d), lerp(-83.5, -54, d)];
    const torso = lerp(-88, -85, d);
    const sh = shoulderOf(hip, torso);
    const g = hang(sh, 2);
    return {
      pose: {
        hip, torso, neck: torso, head: torso - 3,
        armNear: arm(g, 90), armFar: arm(g, 90),
        legNear: leg(LUNGE_FRONT, 0), legFar: leg(LUNGE_REAR, 40),
      },
      props: [DB(g, 0, 0, "front")],
    };
  },
});

// BULGARIAN SPLIT SQUAT. Rear foot laces-down on a bench behind, front foot ~70 cm ahead. Drop the hips down (slight
// forward torso lean) until the front thigh is parallel and the rear knee is just above the floor; drive through the
// front heel. Dumbbells at the sides.
const BSS_FRONT: V = [24, -DIM.ankleH];
const BSS_REAR: V = [-50, -48];
const bulgarianSplitSquat = mk({
  id: "bulgarianSplitSquat",
  name: "Bulgarian split squat",
  muscles: ["quads", "glutes"],
  repFrames: 75,
  sample: (p) => {
    const d = repDepth(p, { down: 0.44, bottom: 0.06, up: 0.32 });
    const hip: V = [lerp(-13, -15, d), lerp(-84, -55, d)];
    const torso = lerp(-84, -76, d);
    const sh = shoulderOf(hip, torso);
    const g = hang(sh, 2);
    return {
      pose: {
        hip, torso, neck: torso - 2, head: torso - 6,
        armNear: arm(g, 90), armFar: arm(g, 90),
        legNear: leg(BSS_FRONT, 0), legFar: leg(BSS_REAR, 168),
      },
      props: [{ kind: "bench", x0: -95, x1: -45, top: -37 }, DB(g, 0, 0, "front")],
    };
  },
});

// ===============================================================================================================
// HINGE FAMILY

// CONVENTIONAL DEADLIFT. Bar travels in a vertical line over mid-foot, from the floor (plate radius) to lockout.
// Arms hang vertical from the shoulders (shoulders slightly ahead of the bar at the start); knees extend first, hips
// finish (torso angle eased late); neutral spine, eyes a few metres ahead.
const deadlift = mk({
  id: "deadlift",
  name: "Conventional deadlift",
  muscles: ["hamstrings", "glutes", "lowerBack"],
  repFrames: 90,
  sample: (p) => {
    const t = repLift(p);
    const barX = MIDFOOT - 1;
    const barBottom = -22.5;
    const barTop = -(LEG + DIM.ankleH + DIM.torso) + ARM - 0.5; // standing tall, arms straight
    const barY = lerp(barBottom, barTop, smoothstep(t));
    const torso = lerp(-32, -90, Math.pow(t, 1.5));
    const shoulderLead = lerp(5, 0, t); // shoulders slightly in front of the bar at the start
    const shoulder: V = [barX + shoulderLead, barY - ARM + 0.5];
    const hip = hipFromShoulder(shoulder, torso);
    const grip: V = [barX, barY];
    return {
      pose: {
        hip, torso, neck: torso + lerp(-8, 0, t), head: torso + lerp(-12, 0, t),
        armNear: arm(grip, 90), armFar: arm(grip, 90),
        ...standLegs(),
      },
      props: [{ kind: "barbell", at: [barX, barY], layer: "back" }],
    };
  },
});

// ROMANIAN DEADLIFT. Start standing with the bar at the thighs. Push the hips BACK with soft (slightly bent, then
// fixed) knees, shins near vertical, bar sliding down the thighs to just below the knees; flat back, neutral neck.
// Slow 3 s lowering, drive the hips forward to stand.
const romanianDeadlift = mk({
  id: "romanianDeadlift",
  name: "Romanian deadlift",
  muscles: ["hamstrings", "glutes", "lowerBack"],
  repFrames: 84,
  sample: (p) => {
    const d = repDepth(p, { down: 0.46, bottom: 0.05, up: 0.31 });
    const hip: V = [lerp(0, -35, d), lerp(HIP_Y, -81, Math.pow(d, 1.4))];
    const torso = lerp(-88, -30, d);
    const sh = shoulderOf(hip, torso);
    const bar = hang(sh, lerp(10, 0, d));
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 5, armNear: arm(bar, 90), armFar: arm(bar, 90), ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// GOOD MORNING. Bar on the upper back (as the back squat), soft knees, hinge at the hips until the torso is ~25 deg
// above parallel; hips travel back to keep the bar over the mid-foot; flat back; slow lowering.
const goodMorning = mk({
  id: "goodMorning",
  name: "Barbell good morning",
  muscles: ["hamstrings", "glutes", "lowerBack"],
  repFrames: 84,
  sample: (p) => {
    const d = repDepth(p, { down: 0.46, bottom: 0.05, up: 0.31 });
    const torso = lerp(-88, -26, d);
    const hipY = lerp(HIP_Y, -81, Math.pow(d, 1.3));
    const load = (s: V, t: number) => bodyPt(s, t, 4, -5.5);
    const bar0 = load(shoulderOf([0, hipY], torso), torso);
    const hip: V = [lerp(MIDFOOT - 1, MIDFOOT + 3, d) - bar0[0], hipY];
    const sh = shoulderOf(hip, torso);
    const bar = load(sh, torso);
    const a = backBarArm(sh, torso, bar);
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 6, armNear: a, armFar: a, ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// KETTLEBELL SWING (Russian, to chest height). Hip hinge, not a squat: hike the bell back high between the thighs, snap
// the hips forward to stand tall (no lean back), arms straight and passive so the bell floats to chest height. On the
// way down the arms "attack" first and the hips hinge late; on the way up the hips lead and the arms follow.
const kettlebellSwing = mk({
  id: "kettlebellSwing",
  name: "Kettlebell swing",
  muscles: ["glutes", "hamstrings", "lowerBack"],
  repFrames: 54,
  sample: (p) => {
    const s = (1 - Math.cos(2 * Math.PI * p)) / 2; // 0 = top (bell floating), 1 = bottom of the hike
    const st = Math.pow(s, 1.6); // hips/torso stay tall longer
    const sa = Math.pow(s, 0.7); // arms lead the drop
    const torso = lerp(-90, -38, st);
    const hip: V = [lerp(0, -30, st), lerp(HIP_Y, -80, st)];
    const sh = shoulderOf(hip, torso);
    const phi = lerp(-4, 122, sa);
    const grip = along(sh, phi, ARM);
    const a: Limb = { angles: [phi, phi], end: phi };
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - lerp(4, 10, st), armNear: a, armFar: a, ...standLegs() },
      props: [{ kind: "kettlebell", at: grip, angle: phi, layer: "back" }],
    };
  },
});

// ===============================================================================================================
// HORIZONTAL / INCLINE PRESS

// BARBELL BENCH PRESS. Lying on a flat bench, head to the left (-x), feet planted. J-curve bar path: lockout over the
// shoulders, touch at the lower chest. Elbows tucked ~45-60 deg (foreshortened upper arm), forearms vertical under
// the bar, wrists stacked.
const benchPress = mk({
  id: "benchPress",
  name: "Barbell bench press",
  muscles: ["chest", "triceps", "frontDelt"],
  repFrames: 75,
  sample: (p) => {
    const d = repDepth(p, { down: 0.4, bottom: 0.04, up: 0.36 });
    const torso = 182; // lying, hip -> shoulder points left, slight arch
    const hip = flatBenchHip;
    const sh = shoulderOf(hip, torso);
    const top: V = [sh[0] + 1, sh[1] - ARM + 1];
    const touch: V = [sh[0] + 9, sh[1] - 16];
    // J-curve: horizontal travel happens mostly near the bottom
    const bar: V = [lerp(top[0], touch[0], Math.pow(d, 2)), lerp(top[1], touch[1], d)];
    const ankle: V = [hip[0] + 38, -DIM.ankleH];
    const a = pressArm(sh, bar);
    return {
      pose: {
        hip, torso, neck: 180, head: 178,
        armNear: a, armFar: a,
        legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]),
      },
      props: [
        { kind: "bench", x0: sh[0] - 32, x1: hip[0] + 14, top: -43, uprights: sh[0] - 22, hookH: -top[1] + 4 },
        { kind: "barbell", at: bar, layer: "back" },
      ],
    };
  },
});

// INCLINE BENCH PRESS (~35 deg). Back flat on the inclined pad, feet planted. Bar touches the upper chest (below the
// collarbones) and locks out directly over the shoulders; slight J path; forearms vertical under the bar.
const INC = { x0: 0, top: -37, incline: 35 };
const inclineBenchPress = mk({
  id: "inclineBenchPress",
  name: "Incline bench press",
  muscles: ["chest", "frontDelt", "triceps"],
  repFrames: 75,
  sample: (p) => {
    const d = repDepth(p, { down: 0.4, bottom: 0.04, up: 0.36 });
    const { hip, torso } = benchBack(INC.x0, INC.top, INC.incline);
    const sh = shoulderOf(hip, torso);
    const top: V = [sh[0] + 1, sh[1] - ARM + 1];
    const touch = bodyPt(sh, torso, -8, 13);
    const bar: V = [lerp(top[0], touch[0], Math.pow(d, 1.6)), lerp(top[1], touch[1], d)];
    const ankle: V = [hip[0] + 52, -DIM.ankleH];
    const a = pressArm(sh, bar);
    return {
      pose: {
        hip, torso, neck: torso + 4, head: torso + 6,
        armNear: a, armFar: a,
        legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]),
      },
      props: [
        { kind: "bench", x0: INC.x0, x1: INC.x0 + 44, top: INC.top, incline: INC.incline, back: 86, uprights: sh[0] - 24, hookH: -top[1] + 4 },
        { kind: "barbell", at: bar, layer: "back" },
      ],
    };
  },
});

// PUSH-UP. Rigid plank from heels to head (body pivots about the toes), hands under the shoulders, elbows ~45 deg
// from the torso. Lower until the chest is a fist above the floor, press back to straight arms. Neutral neck.
const PU_SH_X = 42;
const PU_ANK: V = (() => {
  const a = ankleOnBall([0, 0], 72, 18);
  return [a[0] + PU_SH_X - 131.5, a[1]];
})();
const PU_WRIST: V = [PU_SH_X + 1, -4];
const pushUp = mk({
  id: "pushUp",
  name: "Push-up",
  muscles: ["chest", "triceps", "frontDelt"],
  repFrames: 66,
  sample: (p) => {
    const d = repDepth(p, { down: 0.42, bottom: 0.04, up: 0.34 });
    const body = DIM.torso + LEG - 0.5;
    const yTop = -4 - (DIM.upperArm + DIM.forearm) + 1.2, yBot = -20;
    const th = lerp(Math.asin((yTop - PU_ANK[1]) / body), Math.asin((yBot - PU_ANK[1]) / body), d) * (180 / Math.PI);
    const hip = along(PU_ANK, th, LEG - 0.5);
    const grip: V = [PU_WRIST[0] + DIM.hand, PU_WRIST[1]];
    const sc: [number, number] = [lerp(1, 0.8, d), 1];
    return {
      pose: {
        hip, torso: th, neck: th, head: th - 6,
        armNear: arm(grip, 0, sc), armFar: arm(grip, 0, sc),
        legNear: leg(PU_ANK, 72), legFar: leg(PU_ANK, 72),
      },
      props: [],
    };
  },
});

// PARALLEL-BAR DIP. Neutral grip on parallel bars, lock out at the top with the shoulders over the hands. Lower with a
// slight forward lean until the upper arms are ~parallel to the floor (elbows travel back, not flared), press up.
// Knees bent, feet crossed behind, clear of the floor.
const DIP_G: V = [4, -118];
const dip = mk({
  id: "dip",
  name: "Parallel-bar dip",
  muscles: ["chest", "triceps", "frontDelt"],
  repFrames: 66,
  sample: (p) => {
    const d = repDepth(p, { down: 0.42, bottom: 0.05, up: 0.33 });
    const wrist: V = [DIP_G[0], DIP_G[1] - DIM.hand];
    const sh: V = [wrist[0] + lerp(1.5, 8, d), wrist[1] - lerp(DIM.upperArm + DIM.forearm - 0.8, 27, d)];
    const torso = lerp(-84, -70, d);
    const hip = hipFromShoulder(sh, torso);
    const thigh = lerp(96, 100, d), shin = thigh + 78;
    const l: Limb = { angles: [thigh, shin], end: shin - 90 + 30 };
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 6, armNear: arm(DIP_G, 90), armFar: arm(DIP_G, 90), legNear: l, legFar: { ...l, angles: [thigh - 3, shin + 4] } },
      props: [{ kind: "dipBars", x0: DIP_G[0] - 30, x1: DIP_G[0] + 26, y: DIP_G[1] }],
    };
  },
});

// ===============================================================================================================
// VERTICAL PRESS

// Shared bar path for the standing barbell press: front rack -> straight up past the face (head moves BACK) -> once the
// bar clears the forehead the head comes "through" and the bar finishes over the shoulders / mid-foot.
const pressBar = (sh: V, torso: number, h: number) => {
  const rack = bodyPt(sh, torso, 3, 14);
  const top: V = [sh[0] + 1.5, sh[1] - (ARM - 1.5)];
  return { bar: [lerp(rack[0], top[0], smoothstep(seg(h, 0.45, 0.95))), lerp(rack[1], top[1], h)] as V, headBack: bump(h, 0.0, 0.62) };
};

// STANDING BARBELL OVERHEAD PRESS (strict). Bar from the front rack (on the front delts, elbows slightly in front of
// the bar), glutes squeezed, slight lean back. Press straight up, head back to clear the chin, then through under the
// bar; lockout with the bar over the shoulders and mid-foot. Slow lowering back to the rack.
const overheadPress = mk({
  id: "overheadPress",
  name: "Overhead press",
  muscles: ["frontDelt", "sideDelt", "triceps"],
  repFrames: 75,
  sample: (p) => {
    const h = repLift(p, { up: 0.3, top: 0.1, down: 0.42 });
    const torso = lerp(-94, -89.5, smoothstep(seg(h, 0.3, 0.9)));
    const hip: V = [lerp(3, 1.5, h), HIP_Y];
    const sh = shoulderOf(hip, torso);
    const { bar, headBack } = pressBar(sh, torso, h);
    const neck = torso - 18 * headBack + 3 * seg(h, 0.7, 1);
    const sc: [number, number] = [1, lerp(0.8, 1, h)];
    const end = lerp(-74, -90, h);
    return {
      pose: { hip, torso, neck, head: neck - 4 * headBack, armNear: arm(bar, end, sc), armFar: arm(bar, end, sc), ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// PUSH PRESS. Same rack and lockout as the press, but a short vertical dip (knees forward, torso upright) and an
// explosive leg drive launch the bar; the arms finish the press. Lower under control to the rack.
const pushPress = mk({
  id: "pushPress",
  name: "Push press",
  muscles: ["frontDelt", "triceps", "quads"],
  repFrames: 66,
  sample: (p) => {
    const q = ((p % 1) + 1) % 1;
    const dip = smoothstep(seg(q, 0, 0.14)) * (1 - smoothstep(seg(q, 0.14, 0.22)));
    const h = q < 0.44 ? 0.3 * smoothstep(seg(q, 0.15, 0.24)) + 0.7 * smoothstep(seg(q, 0.22, 0.34)) : 1 - smoothstep(seg(q, 0.46, 0.84));
    const torso = lerp(-92, -89.5, smoothstep(seg(h, 0.3, 0.9)));
    const hip: V = [lerp(2, 1.5, h) - 2.5 * dip, HIP_Y + 10 * dip];
    const sh = shoulderOf(hip, torso);
    const { bar, headBack } = pressBar(sh, torso, h);
    const neck = torso - 18 * headBack + 3 * seg(h, 0.7, 1);
    const sc: [number, number] = [1, lerp(0.8, 1, h)];
    const end = lerp(-74, -90, h);
    return {
      pose: { hip, torso, neck, head: neck - 4 * headBack, armNear: arm(bar, end, sc), armFar: arm(bar, end, sc), ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// SEATED DUMBBELL SHOULDER PRESS. Back against a near-upright bench, feet planted. Dumbbells start at ear level
// (elbows under the wrists, out to the sides: the upper arm points at the camera so it is short in side view), press
// to lockout over the shoulders without clanking, lower slowly.
const SDP = { x0: -18, top: -42, incline: 85 };
const seatedDumbbellPress = mk({
  id: "seatedDumbbellPress",
  name: "Seated dumbbell press",
  muscles: ["frontDelt", "sideDelt", "triceps"],
  repFrames: 72,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.08, down: 0.42 });
    const { hip, torso } = benchBack(SDP.x0, SDP.top, SDP.incline);
    const sh = shoulderOf(hip, torso);
    const grip = lerpV(add(sh, [5, -20]), add(sh, [2, -(ARM - 2)]), t);
    const elbow = lerpV(add(sh, [4, 13]), add(sh, [1, -(DIM.upperArm - 0.5)]), t);
    const a = armVia(sh, elbow, grip, -90);
    const ankle: V = [hip[0] + 48, -DIM.ankleH];
    return {
      pose: { hip, torso, neck: torso + 3, head: torso + 3, armNear: a, armFar: a, legNear: leg(ankle), legFar: leg([ankle[0] - 3, ankle[1]]) },
      props: [{ kind: "bench", x0: SDP.x0, x1: SDP.x0 + 46, top: SDP.top, incline: SDP.incline, back: 72 }, DB(grip, 0, 1)],
    };
  },
});

// DUMBBELL LATERAL RAISE (side view; a front view reads better). Arms rise in the scapular plane (~30 deg in front of
// the frontal plane) to shoulder height with a soft elbow, so in side view the arm swings forward and foreshortens.
// Torso still, slight forward lean, no shrugging; slow lowering.
const lateralRaise = mk({
  id: "lateralRaise",
  name: "Dumbbell lateral raise",
  muscles: ["sideDelt"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.08, down: 0.42 });
    const e = (lerp(8, 86, t) * Math.PI) / 180; // elevation in 3D
    const fwd = 0.5 * Math.sin(e), down = Math.cos(e);
    const ua = (Math.atan2(down, fwd) * 180) / Math.PI;
    const k = Math.hypot(fwd, down);
    const torso = -87;
    const hip: V = [-1, HIP_Y];
    const sh = shoulderOf(hip, torso);
    const fa = ua - 12;
    const sc: [number, number] = [k, k];
    const grip = fkArm(sh, ua, fa, fa, sc);
    const a: Limb = { angles: [ua, fa], end: fa, scale: sc };
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 4, armNear: a, armFar: a, ...standLegs() },
      props: [DB(grip, 0, 0)],
    };
  },
});

// ===============================================================================================================
// PULLS

// BENT-OVER BARBELL ROW. Hinge to ~30 deg above parallel with soft knees, flat back, bar hanging under the shoulders.
// Row the bar to the lower ribs, elbows driving back past the torso; torso angle stays (no heave); lower under control.
const bentOverRow = mk({
  id: "bentOverRow",
  name: "Bent-over barbell row",
  muscles: ["lats", "rearDelt", "biceps", "traps"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.1, down: 0.4 });
    const torso = lerp(-28, -30, t);
    const hip: V = [-33, -82];
    const sh = shoulderOf(hip, torso);
    const start = hang(sh, 2);
    const touch = bodyPt(sh, torso, -22, 15.5);
    const bar: V = [lerp(start[0], touch[0], smoothstep(t)), lerp(start[1], touch[1], t)];
    return {
      pose: { hip, torso, neck: torso - 2, head: torso - 6, armNear: arm(bar, 90), armFar: arm(bar, 90), ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// ONE-ARM DUMBBELL ROW. Far knee and far hand on a flat bench, near foot planted on the floor, flat back roughly
// parallel to the floor. Row the dumbbell from a straight-arm hang toward the hip ("saw" path), elbow close to the
// body and past the torso; no torso rotation; lower slowly.
const DBR_K: V = [-40, -51];
const DBR_HIP: V = add(DBR_K, mul(dir(100), -DIM.thigh));
const dumbbellRow = mk({
  id: "dumbbellRow",
  name: "One-arm dumbbell row",
  muscles: ["lats", "rearDelt", "biceps"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.1, down: 0.4 });
    const torso = -7;
    const hip = DBR_HIP;
    const sh = shoulderOf(hip, torso);
    const bottom = hang(sh, 1);
    const topG: V = [hip[0] + 22, sh[1] + 9];
    const g: V = [lerp(bottom[0], topG[0], smoothstep(t)), lerp(bottom[1], topG[1], Math.pow(t, 0.8))];
    const farHand: V = [sh[0] + 4, -49];
    return {
      pose: {
        hip, torso, neck: torso + 2, head: torso + 6,
        armNear: arm(g, 90), armFar: arm(farHand, 0),
        legNear: leg([hip[0] + 13, -DIM.ankleH]), legFar: { angles: [100, 178], end: 172 },
      },
      props: [{ kind: "bench", x0: -95, x1: sh[0] + 18, top: -38 }, DB(g, 0, 0, "front")],
    };
  },
});

// PULL-UP (pronated, slightly wider than shoulders). Dead hang -> pull the elbows down and back until the chin clears
// the bar, chest up, slight hollow/lean back; wide grip means the elbows flare (foreshortened in side view). Lower to a
// full hang under control. Knees slightly bent, legs still.
const PU_BAR: V = [6, -226];
const pullFamily = (o: { topSh: V; topScale: [number, number]; lean: number }) => (p: number): Frame => {
  const t = repLift(p, { up: 0.32, top: 0.08, down: 0.42 });
  const wrist: V = [PU_BAR[0], PU_BAR[1] + DIM.hand];
  const hangSh: V = [wrist[0] - 2, wrist[1] + DIM.upperArm + DIM.forearm - 0.3];
  const sh = lerpV(hangSh, add(PU_BAR, o.topSh), t);
  const torso = lerp(-92, o.lean, t);
  const hip = hipFromShoulder(sh, torso);
  const thigh = torso + 180 - lerp(8, 14, t), shin = thigh + 28;
  const l: Limb = { angles: [thigh, shin], end: shin - 90 + 40 };
  const sc: [number, number] = [lerp(1, o.topScale[0], t), lerp(1, o.topScale[1], t)];
  const neck = torso - 10 * t;
  return {
    pose: { hip, torso, neck, head: neck - 4 * t, armNear: arm(PU_BAR, -90, sc), armFar: arm(PU_BAR, -90, sc), legNear: l, legFar: { ...l, angles: [thigh - 2, shin + 3] } },
    props: [{ kind: "pullupBar", at: PU_BAR }],
  };
};
const pullUp = mk({
  id: "pullUp",
  name: "Pull-up",
  muscles: ["lats", "biceps", "rearDelt"],
  repFrames: 72,
  sample: pullFamily({ topSh: [-10, 17], topScale: [0.62, 0.92], lean: -102 }),
});

// CHIN-UP (supinated, shoulder width). As the pull-up but the arms stay closer to the picture plane (elbows forward and
// down, less flare), more biceps, a little less lean back.
const chinUp = mk({
  id: "chinUp",
  name: "Chin-up",
  muscles: ["lats", "biceps"],
  repFrames: 72,
  sample: pullFamily({ topSh: [-10, 16], topScale: [0.85, 1], lean: -98 }),
});

// LAT PULLDOWN. Seated, thighs locked under the pads, slight lean back (~15 deg) held still. Pull the bar from straight
// arms to the upper chest, driving the elbows down to the sides (wide grip -> foreshortened upper arm). Bar travels in
// a vertical line under the pulley. Slow return to a full stretch.
const LPD_HIP: V = [0, -55];
const lpdGeom = (t: number) => {
  const torso = lerp(-102, -106, t);
  const sh = shoulderOf(LPD_HIP, torso);
  return { torso, sh };
};
const LPD_BX = (() => {
  const { sh, torso } = lpdGeom(1);
  return bodyPt(sh, torso, -3, 15)[0];
})();
const latPulldown = mk({
  id: "latPulldown",
  name: "Lat pulldown",
  muscles: ["lats", "biceps", "rearDelt"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.1, down: 0.42 });
    const { torso, sh } = lpdGeom(t);
    const sh0 = lpdGeom(0).sh;
    const reach = DIM.upperArm + DIM.forearm - 0.5;
    const yTop = sh0[1] - Math.sqrt(reach * reach - (LPD_BX - sh0[0]) ** 2) - DIM.hand;
    const { sh: sh1, torso: t1 } = lpdGeom(1);
    const yBot = bodyPt(sh1, t1, -3, 15)[1];
    const bar: V = [LPD_BX, lerp(yTop, yBot, t)];
    const pulley: V = [LPD_BX, -238];
    const sc: [number, number] = [lerp(1, 0.72, t), lerp(1, 0.95, t)];
    const ankle: V = [LPD_HIP[0] + 46, -DIM.ankleH];
    return {
      pose: { hip: LPD_HIP, torso, neck: torso + 2, head: torso + 2, armNear: arm(bar, -90, sc), armFar: arm(bar, -90, sc), legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]) },
      props: [
        { kind: "cableStack", x: 92, pulleys: [pulley], lift: cableLift(pulley, bar, [LPD_BX, yTop]) },
        { kind: "box", x0: -24, x1: 20, top: -47 },
        { kind: "post", x: 38, y0: -47, y1: -64 },
        { kind: "roller", at: [38, -69], r: 5.5 },
        { kind: "cable", from: pulley, to: bar },
        { kind: "handle", at: bar, type: "bar" },
      ],
    };
  },
});

// SEATED CABLE ROW. Feet on the platform, knees soft, tall chest. Start with the arms long and a slight forward lean,
// row the V-handle to the navel while the torso comes to vertical (no rocking past it), elbows close and driving back,
// shoulder blades squeezed; return slowly to a stretch.
const SCR_HIP: V = [0, -48];
const SCR_PULLEY: V = [96, -30];
const SCR_ANK: V = [72, -18];
const scrGeom = (t: number) => {
  const torso = lerp(-76, -91, t);
  const sh = shoulderOf(SCR_HIP, torso);
  return { torso, sh };
};
const seatedCableRow = mk({
  id: "seatedCableRow",
  name: "Seated cable row",
  muscles: ["lats", "rearDelt", "biceps", "traps"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.1, down: 0.4 });
    const { torso, sh } = scrGeom(t);
    const { torso: t1, sh: sh1 } = scrGeom(1);
    const finish = bodyPt(sh1, t1, -27, 17);
    const sh0 = scrGeom(0).sh;
    const dy = finish[1] - sh0[1];
    const start: V = [sh0[0] + Math.sqrt((ARM - 0.6) ** 2 - dy * dy), finish[1]];
    const g = lerpV(start, finish, smoothstep(t));
    return {
      pose: { hip: SCR_HIP, torso, neck: torso - 2, head: torso - 4, armNear: arm(g, 0), armFar: arm(g, 0), legNear: leg(SCR_ANK, -72), legFar: leg([SCR_ANK[0] - 1, SCR_ANK[1] + 1], -72) },
      props: [
        { kind: "cableStack", x: 112, lift: cableLift(SCR_PULLEY, g, start) },
        { kind: "box", x0: -26, x1: 34, top: -40 },
        { kind: "pad", from: [82, -4], to: [80, -44], w: 4 },
        { kind: "cable", from: SCR_PULLEY, to: g },
        { kind: "handle", at: g, type: "v", angle: angleTo(g, SCR_PULLEY) },
      ],
    };
  },
});

// FACE PULL. Rope on a pulley at upper-chest/face height, standing tall with a slight lean back. Pull the rope toward
// the forehead, elbows HIGH and wide, finishing with the hands beside the ears (external rotation, knuckles back).
// Elbows flare out of the picture plane, so the upper arm foreshortens as it pulls. Slow return.
const FP_PULLEY: V = [94, -158];
const facePull = mk({
  id: "facePull",
  name: "Face pull",
  muscles: ["rearDelt", "traps", "sideDelt"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.12, down: 0.38 });
    const torso = -93;
    const hip: V = [-2, HIP_Y];
    const sh = shoulderOf(hip, torso);
    const phi = angleTo(sh, FP_PULLEY);
    const g0 = along(sh, phi, ARM - 0.6);
    const e0 = along(sh, phi, DIM.upperArm - 0.3);
    const g = lerpV(g0, add(sh, [5, -24]), smoothstep(t));
    const e = lerpV(e0, add(sh, [-9, -4]), smoothstep(t));
    const end = lerp(phi, -100, smoothstep(t));
    const a = armVia(sh, e, g, end);
    const rope = angleTo(g, FP_PULLEY);
    const clip = along(g, rope, 12);
    return {
      pose: { hip, torso, neck: torso, head: torso, armNear: a, armFar: a, ...standLegs() },
      props: [
        { kind: "cableStack", x: 108, pulleys: [FP_PULLEY], lift: cableLift(FP_PULLEY, clip, along(g0, rope, 12)) },
        { kind: "cable", from: FP_PULLEY, to: clip },
        { kind: "handle", at: g, type: "rope", angle: rope },
      ],
    };
  },
});

// BARBELL SHRUG. Stand tall, bar at the thighs, arms straight. Elevate the shoulders straight up toward the ears,
// pause, lower slowly; no rolling, no elbow bend. (The rig has no scapular joint, so elevation is shown by shortening
// the projected upper arm: the bar rises ~6 cm.)
const shrug = mk({
  id: "shrug",
  name: "Barbell shrug",
  muscles: ["traps"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.25, top: 0.15, down: 0.38 });
    const torso = -89;
    const hip: V = [-1, HIP_Y];
    const sh = shoulderOf(hip, torso);
    const s0 = (DIM.upperArm - 6.5 * t) / DIM.upperArm;
    const reach = DIM.upperArm * s0 + DIM.forearm + DIM.hand - 0.4;
    const bar = hang(sh, 11, reach);
    return {
      pose: { hip, torso, neck: torso + 2 * t, head: torso, armNear: arm(bar, 90, [s0, 1]), armFar: arm(bar, 90, [s0, 1]), ...standLegs() },
      props: [{ kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// FARMER'S CARRY (marching in place). Heavy dumbbells at the sides, tall posture, shoulders packed. Alternate steps:
// each foot lifts a few centimetres and returns to the same spot (no sliding); slight hip bob.
const farmersCarry = mk({
  id: "farmersCarry",
  name: "Farmer's carry (march)",
  muscles: ["forearms", "traps", "abs", "obliques"],
  repFrames: 40,
  sample: (p) => {
    const q = ((p % 1) + 1) % 1;
    const ln = bump(q, 0, 0.5), lf = bump(q, 0.5, 1);
    const hip: V = [0, HIP_Y - 0.4 + 0.8 * Math.abs(Math.sin(2 * Math.PI * q))];
    const torso = -90;
    const sh = shoulderOf(hip, torso);
    const g = hang(sh, 1);
    const footUp = (l: number): V => [ANKLE[0] + 3 * l, ANKLE[1] - 13 * l];
    return {
      pose: {
        hip, torso, neck: torso, head: torso,
        armNear: arm(g, 90), armFar: arm(g, 90),
        legNear: leg(footUp(ln), 18 * ln), legFar: leg(footUp(lf), 18 * lf),
      },
      props: [DB(g, 0, 0, "front")],
    };
  },
});

// ===============================================================================================================
// ARMS

const curlBody = { hip: [-1, HIP_Y] as V, torso: -90 };
// BARBELL CURL. Stand tall, underhand grip at shoulder width, bar resting on the thighs. Curl to the shoulders with the
// elbows pinned at the sides (only a little forward drift at the top), no hip swing; squeeze, lower slowly to full
// extension.
const barbellCurl = mk({
  id: "barbellCurl",
  name: "Barbell curl",
  muscles: ["biceps", "forearms"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.08, down: 0.42 });
    const { hip, torso } = curlBody;
    const sh = shoulderOf(hip, torso);
    const ua = lerp(85, 80, t * t), fa = lerp(75, -58, t);
    const grip = fkArm(sh, ua, fa, fa);
    const a: Limb = { angles: [ua, fa], end: fa };
    return {
      pose: { hip, torso, neck: torso, head: torso, armNear: a, armFar: a, ...standLegs() },
      props: [{ kind: "barbell", at: grip, plate: 34, layer: "back" }],
    };
  },
});

// DUMBBELL CURL. Dumbbells at the sides with a neutral grip, supinating (palms turn up) as they curl; elbows stay at the
// sides, no swing; slow lowering.
const dbCurl = (roll: (t: number) => number) => (p: number): Frame => {
  const t = repLift(p, { up: 0.3, top: 0.08, down: 0.42 });
  const { hip, torso } = curlBody;
  const sh = shoulderOf(hip, torso);
  const ua = lerp(91, 84, t * t), fa = lerp(88, -56, t);
  const grip = fkArm(sh, ua, fa, fa);
  const a: Limb = { angles: [ua, fa], end: fa };
  return {
    pose: { hip, torso, neck: torso, head: torso, armNear: a, armFar: a, ...standLegs() },
    props: [DB(grip, fa - 90, roll(t))],
  };
};
const dumbbellCurl = mk({
  id: "dumbbellCurl",
  name: "Dumbbell curl",
  muscles: ["biceps", "forearms"],
  repFrames: 66,
  sample: dbCurl((t) => smoothstep(seg(t, 0, 0.55))),
});

// HAMMER CURL. As the dumbbell curl but the grip stays neutral (thumbs up): the handle stays in the picture plane,
// perpendicular to the forearm. Works the brachialis/brachioradialis.
const hammerCurl = mk({
  id: "hammerCurl",
  name: "Hammer curl",
  muscles: ["biceps", "forearms"],
  repFrames: 66,
  sample: dbCurl(() => 0),
});

// SKULL CRUSHER (lying triceps extension). On a flat bench, upper arms angled slightly back toward the head and FIXED;
// only the elbows bend, lowering the EZ bar to just behind the head; extend back to straight arms. Feet planted.
const skullCrusher = mk({
  id: "skullCrusher",
  name: "Skull crusher",
  muscles: ["triceps"],
  repFrames: 66,
  sample: (p) => {
    const d = repDepth(p, { down: 0.42, bottom: 0.05, up: 0.33 });
    const hip = flatBenchHip, torso = 182;
    const sh = shoulderOf(hip, torso);
    const ua = -102, fa = lerp(-104, -196, d);
    const grip = fkArm(sh, ua, fa, fa);
    const a: Limb = { angles: [ua, fa], end: fa };
    const ankle: V = [hip[0] + 38, -DIM.ankleH];
    return {
      pose: { hip, torso, neck: 180, head: 178, armNear: a, armFar: a, legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]) },
      props: [{ kind: "bench", x0: sh[0] - 32, x1: hip[0] + 14, top: -43 }, { kind: "barbell", at: grip, plate: 26, layer: "back" }],
    };
  },
});

// CABLE TRICEPS PUSHDOWN. Facing a high pulley, slight forward lean, upper arms pinned at the sides. Extend the elbows
// from ~90 deg to full lockout pushing the bar to the thighs; only the forearms move; slow return.
const TPD_PULLEY: V = [62, -206];
const tricepsPushdown = mk({
  id: "tricepsPushdown",
  name: "Cable triceps pushdown",
  muscles: ["triceps"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.1, down: 0.42 });
    const torso = -83;
    const hip: V = [-3, HIP_Y];
    const sh = shoulderOf(hip, torso);
    const ua = 88, fa = lerp(-6, 84, t);
    const grip = fkArm(sh, ua, fa, fa);
    const g0 = fkArm(sh, ua, -6, -6);
    const a: Limb = { angles: [ua, fa], end: fa };
    return {
      pose: { hip, torso, neck: torso - 3, head: torso - 8, armNear: a, armFar: a, ...standLegs() },
      props: [
        { kind: "cableStack", x: 86, pulleys: [TPD_PULLEY], lift: cableLift(TPD_PULLEY, grip, g0) },
        { kind: "cable", from: TPD_PULLEY, to: grip },
        { kind: "handle", at: grip, type: "bar" },
      ],
    };
  },
});

// ===============================================================================================================
// LEGS (machines) + CALVES

// LEG EXTENSION. Seated, back against the pad, knee joint aligned with the machine pivot, roller on the front of the
// lower shin. Extend to straight knees, squeeze the quads for a beat, lower slowly to ~90 deg. Thigh and hips stay down.
const LE_HIP: V = [0, -58];
const LE_THIGH = 3;
const LE_KNEE = along(LE_HIP, LE_THIGH, DIM.thigh);
const legExtension = mk({
  id: "legExtension",
  name: "Leg extension",
  muscles: ["quads"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.12, down: 0.4 });
    const torso = -100;
    const shin = lerp(96, LE_THIGH + 3, t);
    const ankle = along(LE_KNEE, shin, DIM.shin);
    const roller = add(along(ankle, shin, -5), mul(dir(shin - 90), 7.5));
    const l: Limb = { angles: [LE_THIGH, shin], end: shin - 100 };
    const sh = shoulderOf(LE_HIP, torso);
    const grip: V = [LE_HIP[0] + 8, -52];
    const back0 = bodyPt(LE_HIP, torso, 4, -16), back1 = bodyPt(LE_HIP, torso, 52, -16);
    return {
      pose: { hip: LE_HIP, torso, neck: torso + 4, head: torso + 6, armNear: arm(grip, 90), armFar: arm(grip, 90), legNear: l, legFar: l },
      props: [
        { kind: "post", x: -6, y0: -50, y1: 0 },
        { kind: "box", x0: -22, x1: 38, top: -50 },
        { kind: "pad", from: back0, to: back1, w: 8 },
        { kind: "post", x: LE_KNEE[0] + 2, y0: LE_KNEE[1], y1: 0 },
        { kind: "lever", from: LE_KNEE, to: roller, layer: "front" },
        { kind: "roller", at: roller, r: 5, layer: "front" },
        { kind: "handle", at: grip, type: "bar" },
      ],
    };
  },
});

// LYING LEG CURL. Prone on the machine, knees just off the end of the pad, roller on the back of the ankles, hips
// pressed down. Curl the heels toward the glutes (~120 deg of knee flexion), feet dorsiflexed, lower slowly.
const LC_HIP: V = [0, -77];
const LC_TORSO = -2;
const LC_KNEE = along(LC_HIP, 182, DIM.thigh);
const lyingLegCurl = mk({
  id: "lyingLegCurl",
  name: "Lying leg curl",
  muscles: ["hamstrings"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.1, down: 0.42 });
    const shin = 182 + lerp(6, 118, t);
    const ankle = along(LC_KNEE, shin, DIM.shin);
    const roller = add(along(ankle, shin, -4), mul(dir(shin + 90), 7));
    const l: Limb = { angles: [182, shin], end: shin - 95 };
    const sh = shoulderOf(LC_HIP, LC_TORSO);
    const grip: V = [sh[0] + 12, -60];
    return {
      pose: { hip: LC_HIP, torso: LC_TORSO, neck: LC_TORSO - 10, head: LC_TORSO - 18, armNear: arm(grip, 90), armFar: arm(grip, 90), legNear: l, legFar: l },
      props: [
        { kind: "bench", x0: -40, x1: sh[0] + 22, top: -58 },
        { kind: "post", x: LC_KNEE[0] - 4, y0: LC_KNEE[1], y1: 0 },
        { kind: "lever", from: LC_KNEE, to: roller, layer: "front" },
        { kind: "roller", at: roller, r: 5, layer: "front" },
        { kind: "handle", at: grip, type: "bar" },
      ],
    };
  },
});

// STANDING CALF RAISE. Dumbbells at the sides, knees straight (not locked). Rise onto the balls of the feet as high
// as possible, pause at the top, lower slowly to flat heels; the ball of the foot stays planted, the body rises
// vertically with a slight forward shift over the toes.
const calfRaise = mk({
  id: "calfRaise",
  name: "Standing calf raise",
  muscles: ["calves"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.25, top: 0.15, down: 0.4 });
    const a = lerp(0, 28, t);
    const ankle = ankleOnBall([17.5, 0], a, 17.5);
    const hip: V = [ankle[0] + 0.5, ankle[1] - LEG + 0.6];
    const torso = -90;
    const sh = shoulderOf(hip, torso);
    const g = hang(sh, 1);
    return {
      pose: { hip, torso, neck: torso, head: torso, armNear: arm(g, 90), armFar: arm(g, 90), legNear: leg(ankle, a), legFar: leg(ankle, a) },
      props: [DB(g, 0, 0, "front")],
    };
  },
});

// ===============================================================================================================
// GLUTES (floor / bench)

// BARBELL HIP THRUST. Upper back on the bench edge, feet flat, bar over the hip crease (hands steady it). Drive the
// hips up until shoulders-hips-knees are in line with the shins vertical; chin tucked (eyes forward), ribs down,
// squeeze at the top, lower until the plates nearly touch the floor. Shoulders pivot on the bench, feet stay put.
const HT_SH: V = [-12, -55];
const hipThrust = mk({
  id: "hipThrust",
  name: "Barbell hip thrust",
  muscles: ["glutes", "hamstrings"],
  repFrames: 66,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.12, down: 0.4 });
    const torso = lerp(218, 180, t);
    const hip = hipFromShoulder(HT_SH, torso);
    const bar = add(add(hip, mul(dir(torso + 90), 13)), mul(dir(torso + 180), 3));
    const ankle: V = [HT_SH[0] + 92, -DIM.ankleH];
    return {
      pose: {
        hip, torso, neck: torso + 22, head: torso + 30,
        armNear: arm(bar, 70), armFar: arm(bar, 70),
        legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]),
      },
      props: [{ kind: "bench", x0: -62, x1: -6, top: -36 }, { kind: "barbell", at: bar, layer: "back" }],
    };
  },
});

// GLUTE BRIDGE. Lying on the floor, knees bent, feet flat, arms on the floor by the sides. Squeeze the glutes to lift
// the hips until shoulders-hips-knees line up; pause; lower slowly. Shoulders and feet stay planted.
const GB_SH: V = [-38, -11];
const gluteBridge = mk({
  id: "gluteBridge",
  name: "Glute bridge",
  muscles: ["glutes", "hamstrings"],
  repFrames: 60,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.14, down: 0.38 });
    const torso = lerp(179, 154, t);
    const hip = hipFromShoulder(GB_SH, torso);
    const ankle: V = [GB_SH[0] + 90, -DIM.ankleH];
    const sh = GB_SH;
    const elbow: V = [sh[0] + 29, -4.6];
    const a: Limb = { angles: [angleTo(sh, elbow), 0], end: 0, scale: [Math.min(1, dist(sh, elbow) / DIM.upperArm), 1] };
    return {
      pose: { hip, torso, neck: 180, head: 180, armNear: a, armFar: a, legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]) },
      props: [],
    };
  },
});

// ===============================================================================================================
// CORE

// FOREARM PLANK. Elbows under the shoulders, forearms flat, body in one straight line from heels to head (glutes and
// abs braced, no sag or pike), neutral neck. Held; only a slow breath moves it.
const PL_ELBOW: V = [40, -4];
const plank = mk({
  id: "plank",
  name: "Plank",
  muscles: ["abs", "obliques"],
  repFrames: 90,
  sample: (p) => {
    const b = Math.sin(p * Math.PI * 2);
    const sh: V = [PL_ELBOW[0], PL_ELBOW[1] - DIM.upperArm + 0.3 + 0.25 * b];
    const ball: V = [sh[0] - 136, 0];
    const ankle = ankleOnBall(ball, 72, 18);
    const th = angleTo(ankle, sh) + 0.4 * b;
    const hip = along(ankle, th, LEG - 0.5);
    const torso = angleTo(hip, sh);
    const grip: V = [PL_ELBOW[0] + DIM.forearm + DIM.hand - 1, PL_ELBOW[1]];
    const a = armVia(shoulderOf(hip, torso), PL_ELBOW, grip, 0);
    return {
      pose: { hip, torso, neck: torso, head: torso - 6, armNear: a, armFar: a, legNear: leg(ankle, 72), legFar: leg(ankle, 72) },
      props: [],
    };
  },
});

// CRUNCH. Lying on the floor, knees bent, feet flat, arms crossed on the chest. Curl the shoulders off the floor
// (~20 deg) by flexing the trunk, chin slightly tucked, exhale at the top, lower slowly; feet stay down.
const CR_HIP: V = [0, -11];
const crunch = mk({
  id: "crunch",
  name: "Crunch",
  muscles: ["abs"],
  repFrames: 54,
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.1, down: 0.4 });
    const torso = lerp(180, 202, t);
    const sh = shoulderOf(CR_HIP, torso);
    const hand = bodyPt(sh, torso, -8, 13);
    const ankle: V = [CR_HIP[0] + 46, -DIM.ankleH];
    return {
      pose: {
        hip: CR_HIP, torso, neck: torso + lerp(0, 12, t), head: torso + lerp(0, 18, t),
        armNear: arm(hand, torso + 160, [0.9, 1]), armFar: arm(hand, torso + 160, [0.9, 1]),
        legNear: leg(ankle), legFar: leg([ankle[0] - 2, ankle[1]]),
      },
      props: [],
    };
  },
});

// ===============================================================================================================
export const EXERCISES: Record<string, Exercise> = {
  stand,
  // squat family
  squat, frontSquat, gobletSquat, lunge, bulgarianSplitSquat,
  // hinge
  deadlift, romanianDeadlift, goodMorning, kettlebellSwing, hipThrust, gluteBridge,
  // push
  benchPress, inclineBenchPress, pushUp, dip, overheadPress, pushPress, seatedDumbbellPress, lateralRaise,
  // pull
  pullUp, chinUp, latPulldown, seatedCableRow, bentOverRow, dumbbellRow, facePull, shrug,
  // arms
  barbellCurl, dumbbellCurl, hammerCurl, skullCrusher, tricepsPushdown,
  // legs / carries / core
  legExtension, lyingLegCurl, calfRaise, farmersCarry, plank, crunch,
};
export const _helpers = { lerpV, sub, ARM, LEG, ANKLE, MIDFOOT, HIP_Y, shoulderOf, hipFromShoulder, bodyPt, BENCH_TOP };
