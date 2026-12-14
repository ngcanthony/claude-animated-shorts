// Front-view exercise library (camera faces the character). Same shape as exercises.ts: each exercise maps a rep
// phase p in [0, 1) to a FrontPose + front-view props. World cm, y down, floor y = 0, the character is centred on
// x = 0; z points toward the camera. Limbs are written for the SCREEN-RIGHT side (his left) and mirrored.
//
// Ids end in "Front" so they never collide with side-view ids in exercises.ts.

import { DIM } from "./skeleton";
import { FDIM, mirror, standPelvisY, ANKLE_Y, type FLimb, type FrontPose, type V3 } from "./frontSkeleton";
import type { FrontProp } from "./frontParts";
import { repDepth, repLift } from "./exercises";

export type FrontFrame = { pose: FrontPose; props: FrontProp[] };
export type FrontExercise = {
  id: string;
  name: string;
  muscles: string[];
  repFrames: number;
  frame: { cx: number; cy: number; h: number };
  sample: (p: number) => FrontFrame;
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerp3 = (a: V3, b: V3, t: number): V3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const smoothstep = (t: number) => {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
};
const TAU = Math.PI * 2;
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

const ARM = DIM.upperArm + DIM.forearm + DIM.hand * 0.5; // shoulder -> grip centre, arm straight
const STANCE = 13; // ankle x (half stance)
const PELVIS_Y = standPelvisY(STANCE);
const SHOULDER_Y = PELVIS_Y - DIM.torso;
const SH = FDIM.shoulderHalf;
const FRAME_STAND = { cx: 0, cy: -95, h: 205 };

const arms = (r: FLimb) => ({ armR: r, armL: mirror(r) });
const legs = (ax = STANCE, extra: Partial<FLimb> = {}, ay = ANKLE_Y, az = 0) => {
  const r: FLimb = { target: [ax, ay, az], ...extra };
  return { legR: r, legL: mirror(r) };
};
const dbs = (axis: V3): FrontProp[] => [
  { kind: "dumbbell3", hand: "R", axis, layer: "hands" },
  { kind: "dumbbell3", hand: "L", axis: [-axis[0], axis[1], axis[2]], layer: "hands" },
];
// hold-in-pose envelope for posing loops: 0 -> 1 over [0, a], hold, back to 0 over [b, 1]
const envelope = (p: number, a = 0.18, b = 0.86) => (p < a ? smoothstep(p / a) : p < b ? 1 : 1 - smoothstep((p - b) / (1 - b)));
const HANG: [number, number] = [84, 86]; // relaxed arm (screen-right side)

// ---------------------------------------------------------------------------------------------------------------
// IDLE: relaxed front stance with breathing and a slight head tilt (talking shots).
const idleFront: FrontExercise = {
  id: "idleFront",
  name: "Standing (front)",
  muscles: [],
  repFrames: 120,
  frame: FRAME_STAND,
  sample: (p) => {
    const b = Math.sin(p * TAU);
    const b2 = Math.sin(p * TAU + 1.3);
    return {
      pose: {
        pelvis: [0, PELVIS_Y + 0.2 * b],
        bend: 0.4 * b2,
        shrug: 0.35 * (b + 1),
        head: -90 + 1.6 * b2,
        neck: -90 + 0.6 * b2,
        ...arms({ angles: [HANG[0] + 0.7 * b, HANG[1] + 1.2 * b], hand: "relaxed" }),
        ...legs(),
      },
      props: [],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// DUMBBELL LATERAL RAISE: abduction to shoulder height with soft elbows, controlled lowering, no shrug.
const lateralRaiseFront: FrontExercise = {
  id: "lateralRaiseFront",
  name: "Dumbbell lateral raise",
  muscles: ["sideDelt"],
  repFrames: 75,
  frame: FRAME_STAND,
  sample: (p) => {
    const t = repLift(p, { up: 0.34, top: 0.08, down: 0.44 });
    const upper = lerp(80, -3, t);
    const fore = upper + lerp(5, 11, t);
    return {
      pose: {
        pelvis: [0, PELVIS_Y],
        face: t > 0.6 ? "effort" : "smile",
        ...arms({ angles: [upper, fore], scale: [1, lerp(1, 0.95, t)], end: fore + lerp(2, 8, t), hand: "fist" }),
        ...legs(),
      },
      props: dbs([lerp(0.05, 0.12, t), lerp(-0.1, 0.18, t), 1]),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// DUMBBELL FRONT RAISE: shoulder flexion to shoulder height, pronated grip, arms almost straight. The arm comes
// toward the camera, so it foreshortens (solved in 3D).
const frontRaiseFront: FrontExercise = {
  id: "frontRaiseFront",
  name: "Dumbbell front raise",
  muscles: ["frontDelt"],
  repFrames: 75,
  frame: FRAME_STAND,
  sample: (p) => {
    const t = repLift(p, { up: 0.34, top: 0.08, down: 0.44 });
    const th = rad(lerp(4, 88, t));
    const r = ARM - 1.5;
    const grip: V3 = [SH + 2 - 2.5 * Math.sin(th), SHOULDER_Y + r * Math.cos(th), 4 + r * Math.sin(th)];
    return {
      pose: {
        pelvis: [0, PELVIS_Y],
        face: t > 0.6 ? "effort" : "smile",
        ...arms({ target: grip, pole: [1, 0.4, -0.4], end: lerp(92, 100, t), endScale: lerp(1, 0.55, t), hand: "fist" }),
        ...legs(),
      },
      props: dbs([1, 0, 0.12]),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// BARBELL OVERHEAD PRESS: bar from the front rack (just under the chin) to lockout over the head, forearms
// vertical, elbows forward at the bottom; shoulders shrug up at lockout.
const overheadPressFront: FrontExercise = {
  id: "overheadPressFront",
  name: "Overhead press",
  muscles: ["frontDelt", "sideDelt", "triceps"],
  repFrames: 75,
  frame: { cx: 0, cy: -110, h: 235 },
  sample: (p) => {
    const t = repLift(p, { up: 0.32, top: 0.1, down: 0.42 });
    const e = smoothstep(t);
    const shrug = 2 * smoothstep((t - 0.6) / 0.4);
    const gx = 26;
    const topY = SHOULDER_Y - shrug - Math.sqrt(ARM * ARM - (gx - SH) ** 2) + 1;
    const barY = lerp(SHOULDER_Y - 3.5, topY, e);
    const z = lerp(9, 0, e);
    return {
      pose: {
        pelvis: [0, PELVIS_Y],
        shrug,
        face: t > 0.2 && t < 0.9 ? "effort" : "smile",
        ...arms({ target: [gx, barY, z], pole: [1, lerp(0.6, 0.1, e), lerp(1.2, 0.1, e)], end: -90, hand: "fist" }),
        ...legs(15),
      },
      props: [{ kind: "barbellFront", at: [0, barY], layer: "mid" }],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// SEATED/STANDING DUMBBELL SHOULDER PRESS (standing here): dumbbells at ear height, elbows out, pressed up and in.
const dbShoulderPressFront: FrontExercise = {
  id: "dbShoulderPressFront",
  name: "Dumbbell shoulder press",
  muscles: ["frontDelt", "sideDelt", "triceps"],
  repFrames: 75,
  frame: { cx: 0, cy: -110, h: 235 },
  sample: (p) => {
    const t = repLift(p, { up: 0.32, top: 0.08, down: 0.44 });
    const e = smoothstep(t);
    const shrug = 2 * smoothstep((t - 0.6) / 0.4);
    const bottom: V3 = [37, SHOULDER_Y - 13, 5];
    const top: V3 = [15.5, SHOULDER_Y - shrug - Math.sqrt(ARM * ARM - 4) + 1.5, 0];
    const g: V3 = [lerp(bottom[0], top[0], e), lerp(bottom[1], top[1], t), lerp(bottom[2], top[2], e)];
    return {
      pose: {
        pelvis: [0, PELVIS_Y],
        shrug,
        face: t > 0.2 && t < 0.9 ? "effort" : "smile",
        ...arms({ target: g, pole: [1, 0.5, 0.25], end: -90, hand: "fist" }),
        ...legs(15),
      },
      props: dbs([1, 0, 0.1]),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// LAT PULLDOWN (wide grip): seated, thighs under the pads (pointing at the camera), bar from arms-straight to the
// upper chest, slight lean back. Cable runs up to the pulley.
const SEAT_Y = -48;
const latPulldownFront: FrontExercise = {
  id: "latPulldownFront",
  name: "Lat pulldown",
  muscles: ["lats", "biceps"],
  repFrames: 80,
  frame: { cx: 0, cy: -100, h: 205 },
  sample: (p) => {
    const t = repLift(p, { up: 0.3, top: 0.08, down: 0.46 });
    const e = smoothstep(t);
    const lean = lerp(-6, -16, e);
    const pelvisY = SEAT_Y - 8;
    const shY = pelvisY - DIM.torso * Math.cos(rad(lean));
    const gx = 42;
    const topY = shY - Math.sqrt(ARM * ARM - (gx - SH) ** 2) + 1.5;
    const barY = lerp(topY, shY + 5, e);
    const barZ = lerp(4, -4, e);
    return {
      pose: {
        pelvis: [0, pelvisY],
        lean,
        shrug: lerp(2.5, -1, e),
        flare: 0.4 * e,
        face: t > 0.3 ? "effort" : "smile",
        ...arms({ target: [gx, barY, barZ], pole: [1, 0.9, -0.5], end: -90, hand: "fist" }),
        ...legs(16, { pole: [0.15, -1, 0.5] }, ANKLE_Y, 40),
        legsFront: true,
      },
      props: [
        { kind: "seat", at: [0, SEAT_Y], layer: "back" },
        { kind: "pulldownBar", at: [0, barY + 1], half: 62, layer: "mid", cable: false },
        { kind: "pulldownBar", at: [0, barY + 1], half: 62, layer: "back", cable: true },
        { kind: "thighPad", at: [0, pelvisY - 7], layer: "front" },
      ],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// PULL-UP (wide, pronated): dead hang with elevated shoulders -> chin over the bar, legs hanging, slight knee bend.
const BAR_Y = -232;
const pullupFront: FrontExercise = {
  id: "pullupFront",
  name: "Pull-up",
  muscles: ["lats", "biceps"],
  repFrames: 80,
  frame: { cx: 0, cy: -140, h: 250 },
  sample: (p) => {
    const t = repLift(p, { up: 0.32, top: 0.08, down: 0.46 });
    const e = smoothstep(t);
    const gx = 42;
    const shrug = lerp(3, -1, smoothstep(t * 1.6));
    const hangSh = BAR_Y + Math.sqrt(ARM * ARM - (gx - SH) ** 2) - 1;
    const pelvisBottom = hangSh + DIM.torso + 3;
    const pelvisTop = BAR_Y - 2 + (DIM.torso + FDIM.neckBase + DIM.neck - 5);
    const pelvisY = lerp(pelvisBottom, pelvisTop, e);
    const sw = Math.sin(p * TAU) * 1.5;
    return {
      pose: {
        pelvis: [0, pelvisY, -2],
        shrug,
        flare: 0.6 * e,
        face: t > 0.15 ? "effort" : "smile",
        ...arms({ target: [gx, BAR_Y, 0], pole: [1, 1, -0.3], end: -90, hand: "fist" }),
        legR: { target: [7, pelvisY + 84, 10 + sw], pole: [0.1, 0, 1] },
        legL: { target: [-7, pelvisY + 84, 10 + sw], pole: [-0.1, 0, 1] },
        legsFront: false,
      },
      props: [{ kind: "pullupBarFront", at: [0, BAR_Y], layer: "mid" }],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// CURLS: elbows pinned at the sides; the forearm flexes toward the camera, so its projected length is |cos(flexion)|.
const curlArm = (th: number, hand: "fist" = "fist"): FLimb => {
  const fx = 0.03 * Math.sin(th); // a hint of outward drift (keeps the flip through 90 degrees quick)
  const dy = Math.cos(th);
  const proj = Math.hypot(fx, dy);
  const angle = proj < 0.03 ? -90 : deg(Math.atan2(dy, fx));
  return { angles: [87, angle], scale: [1, Math.max(0.06, proj)], end: angle, endScale: Math.max(0.6, proj), hand };
};
const curlFront: FrontExercise = {
  id: "curlFront",
  name: "Dumbbell curl",
  muscles: ["biceps"],
  repFrames: 70,
  frame: FRAME_STAND,
  sample: (p) => {
    const t = repLift(p, { up: 0.32, top: 0.08, down: 0.44 });
    const th = rad(lerp(8, 142, smoothstep(t)));
    return {
      pose: { pelvis: [0, PELVIS_Y], flex: 0.7 * t, face: t > 0.5 ? "effort" : "smile", ...arms(curlArm(th)), ...legs() },
      props: dbs([1, 0, 0.08]),
    };
  },
};
const hammerCurlFront: FrontExercise = {
  id: "hammerCurlFront",
  name: "Hammer curl",
  muscles: ["forearms", "biceps"],
  repFrames: 70,
  frame: FRAME_STAND,
  sample: (p) => {
    const t = repLift(p, { up: 0.32, top: 0.08, down: 0.44 });
    const th = rad(lerp(8, 138, smoothstep(t)));
    // neutral grip: the handle stays perpendicular to the forearm in the sagittal plane
    const axis: V3 = [0.08, -Math.sin(th), Math.cos(th)];
    return {
      pose: { pelvis: [0, PELVIS_Y], flex: 0.5 * t, face: t > 0.5 ? "effort" : "smile", ...arms(curlArm(th)), ...legs() },
      props: dbs(axis),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// DUMBBELL SHRUG: straight arms, shoulders straight up ~6 cm, pause, lower slowly.
const shrugFront: FrontExercise = {
  id: "shrugFront",
  name: "Dumbbell shrug",
  muscles: ["traps"],
  repFrames: 60,
  frame: FRAME_STAND,
  sample: (p) => {
    const t = repLift(p, { up: 0.28, top: 0.14, down: 0.4 });
    return {
      pose: {
        pelvis: [0, PELVIS_Y],
        shrug: 6 * smoothstep(t),
        face: t > 0.5 ? "effort" : "smile",
        ...arms({ angles: [86, 88], end: 89, hand: "fist" }),
        ...legs(),
      },
      props: dbs([0.06, 0.12, 1]),
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// POSES (hit, hold with a squeeze pulse, release at the end of the loop; use freezeAt ~0.5 for a still).
const blendAngles = (a: [number, number], b: [number, number], k: number): [number, number] => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
const doubleBicepsFront: FrontExercise = {
  id: "doubleBicepsFront",
  name: "Front double biceps",
  muscles: ["biceps", "frontDelt"],
  repFrames: 120,
  frame: { cx: 0, cy: -105, h: 225 },
  sample: (p) => {
    const k = envelope(p);
    const pulse = 0.5 + 0.5 * Math.sin(p * TAU * 3);
    const ang = blendAngles(HANG, [-14, -104], k);
    return {
      pose: {
        pelvis: [0, standPelvisY(16) + 0.5 * k],
        flex: k * (0.8 + 0.2 * pulse),
        flare: 0.5 * k,
        shrug: 1 * k,
        face: k > 0.5 ? "effort" : "smile",
        ...arms({ angles: ang, end: ang[1] - 4 * k, hand: k > 0.3 ? "fist" : "relaxed" }),
        ...legs(16),
      },
      props: [],
    };
  },
};
const mostMuscularFront: FrontExercise = {
  id: "mostMuscularFront",
  name: "Most muscular",
  muscles: ["chest", "traps"],
  repFrames: 120,
  frame: FRAME_STAND,
  sample: (p) => {
    const k = envelope(p);
    const pulse = 0.5 + 0.5 * Math.sin(p * TAU * 3);
    const hang: V3 = [SH + 9, SHOULDER_Y + ARM - 2, -2];
    const crab: V3 = [5.5, SHOULDER_Y + 34, 16];
    return {
      pose: {
        pelvis: [0, standPelvisY(17) + 1.5 * k],
        lean: 8 * k,
        shrug: (3.5 + 0.8 * pulse) * k,
        flex: 0.7 * k,
        face: k > 0.5 ? "effort" : "smile",
        ...arms({ target: lerp3(hang, crab, k), pole: [1, lerp(0.2, -0.2, k), lerp(-0.6, 0.7, k)], end: lerp(88, 168, k), hand: "fist" }),
        ...legs(17),
      },
      props: [],
    };
  },
};
const latSpreadFront: FrontExercise = {
  id: "latSpreadFront",
  name: "Front lat spread",
  muscles: ["lats"],
  repFrames: 120,
  frame: FRAME_STAND,
  sample: (p) => {
    const k = envelope(p);
    const pulse = 0.5 + 0.5 * Math.sin(p * TAU * 3);
    const hang: V3 = [SH + 9, SHOULDER_Y + ARM - 2, -2];
    const waist: V3 = [13.5, PELVIS_Y - 10, 4];
    return {
      pose: {
        pelvis: [0, standPelvisY(16)],
        flare: k * (0.85 + 0.15 * pulse),
        shrug: -0.5 * k,
        face: k > 0.5 ? "effort" : "smile",
        ...arms({ target: lerp3(hang, waist, k), pole: [1, lerp(0.2, -0.45, k), lerp(-0.6, 0.35, k)], end: lerp(88, 112, k), hand: "fist" }),
        ...legs(16),
      },
      props: [],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// JUMPING JACK: one cycle per rep (1 s). Feet leave the floor mid-transition, soft knees on landing; arms sweep
// out to the side and meet overhead.
const jumpingJackFront: FrontExercise = {
  id: "jumpingJackFront",
  name: "Jumping jack",
  muscles: ["sideDelt", "calves"],
  repFrames: 30,
  frame: { cx: 0, cy: -108, h: 230 },
  sample: (p) => {
    const open = 0.5 - 0.5 * Math.cos(p * TAU);
    const s2 = Math.sin(p * TAU) ** 2;
    const hop = 7 * s2;
    const soft = 0.8 + 3 * (1 - s2) * (1 - s2);
    const ax = lerp(11, 40, open);
    const ay = ANKLE_Y - hop;
    const upper = lerp(82, -97, open);
    const fore = lerp(85, -108, open);
    return {
      pose: {
        pelvis: [0, standPelvisY(ax, soft, ay)],
        shrug: 2.5 * open,
        ...arms({ angles: [upper, fore], end: fore, hand: open > 0.55 ? "open" : "relaxed" }),
        ...legs(ax, {}, ay),
      },
      props: [],
    };
  },
};

// ---------------------------------------------------------------------------------------------------------------
// BARBELL BACK SQUAT, FRONT VIEW: hips back and down to just below parallel, chest leans toward the camera, knees
// track out over the toes (thighs and shins foreshorten), bar on the traps behind the neck.
const squatFront: FrontExercise = {
  id: "squatFront",
  name: "Squat (front view)",
  muscles: ["quads", "adductors"],
  repFrames: 75,
  frame: { cx: 0, cy: -100, h: 215 },
  sample: (p) => {
    const d = repDepth(p);
    const e = smoothstep(d);
    const ax = 21;
    const pelvisY = lerp(standPelvisY(ax, 0.8), -49, d);
    const pelvisZ = lerp(0, -24, e);
    const lean = lerp(0, 42, e);
    const up: V3 = [0, -Math.cos(rad(lean)), Math.sin(rad(lean))];
    const bar: V3 = [0, pelvisY + up[1] * (DIM.torso + 2.5), pelvisZ + up[2] * (DIM.torso + 2.5) - 5];
    return {
      pose: {
        pelvis: [0, pelvisY, pelvisZ],
        lean,
        shrug: 1.5,
        face: d > 0.4 ? "effort" : "smile",
        head: -90,
        neck: -90,
        ...arms({ target: [33, bar[1] - 0.5, bar[2]], pole: [0.4, 1, -1], end: -95, hand: "fist" }),
        ...legs(ax, { pole: [0.55, 0, 1] }),
      },
      props: [{ kind: "barbellFront", at: [0, bar[1]], layer: "back" }],
    };
  },
};

export const FRONT_EXERCISES: Record<string, FrontExercise> = {
  idleFront,
  lateralRaiseFront,
  frontRaiseFront,
  overheadPressFront,
  dbShoulderPressFront,
  latPulldownFront,
  pullupFront,
  curlFront,
  hammerCurlFront,
  shrugFront,
  doubleBicepsFront,
  mostMuscularFront,
  latSpreadFront,
  jumpingJackFront,
  squatFront,
};
export const isFrontExercise = (id: string) => id in FRONT_EXERCISES;
export const _frontHelpers = { PELVIS_Y, SHOULDER_Y, ARM, STANCE };
