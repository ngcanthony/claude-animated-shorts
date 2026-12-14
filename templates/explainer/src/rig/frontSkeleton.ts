// Front-view skeleton (camera faces the character). Same world conventions as skeleton.ts: cm, x right, y DOWN,
// floor y = 0, screen angles in degrees (0 = +x, 90 = down, -90 = up). Adds a depth axis z (TOWARD the camera) so
// limbs can be solved in 3D and projected orthographically: a bone pointing at the camera gets a short projected
// length (`scale` < 1) and the renderer squashes its art -> foreshortening for curls, front raises, squats, seated legs.
//
// SIDES are SCREEN sides: "L" = screen left (the character's right side), "R" = screen right (his left side).
// Write a limb for the R side and mirror it with `mirror()` for L.

import { DIM, type V } from "./skeleton";

export type V3 = [number, number, number];

// Frontal-plane proportions (cm). Lengths along the limbs come from DIM (shared with the side rig).
export const FDIM = {
  shoulderHalf: 17.5, // centre line -> shoulder joint
  hipHalf: 9, // centre line -> hip joint
  neckBase: 2, // neck base above the shoulder line
};

export type HandStyle = "relaxed" | "fist" | "open";

export type FLimb = {
  target?: V | V3; // arms: GRIP centre (wrist + half a hand along `end`); legs: ankle. z defaults to 0.
  pole?: V3; // direction the elbow / knee points (3D). Arms default: out + back; legs: forward + slightly out.
  angles?: [number, number]; // explicit SCREEN angles [upper, lower] (used when no target)
  scale?: [number, number]; // projected length scale per bone for explicit angles (foreshortening)
  end?: number; // screen angle of the hand / foot. Hands default: along the forearm (or root->target).
  endScale?: number; // projected length scale of the hand
  hand?: HandStyle;
};

export type FrontPose = {
  pelvis: V | V3; // centre between the hip joints
  bend?: number; // side bend of the torso, degrees, + = top moves to screen right
  lean?: number; // forward lean of the torso toward the camera, degrees (foreshortens the torso)
  neck?: number; // screen angle of the neck (default: torso up)
  head?: number; // screen angle of the head's up axis (default: neck)
  shrug?: number | [number, number]; // shoulder elevation in cm ([L, R])
  flare?: number; // lat flare 0..1 (lat spread)
  flex?: number; // biceps flex 0..1 (peaks on the upper arms)
  face?: "smile" | "effort";
  legsFront?: boolean; // draw legs over the torso (auto when the knees come toward the camera)
  armL: FLimb;
  armR: FLimb;
  legL: FLimb;
  legR: FLimb;
};

export type FBone = { from: V; to: V; angle: number; len: number; scale: number; z: number };
export type FArm = { bones: [FBone, FBone, FBone]; grip: V; hand: HandStyle };
export type FrontSolved = {
  pelvis: V;
  bend: number;
  torsoScale: number;
  shrug: [number, number];
  flare: number;
  flex: number;
  face: "smile" | "effort";
  shoulderL: V3;
  shoulderR: V3;
  neckBase: V;
  neck: FBone;
  head: FBone;
  armL: FArm;
  armR: FArm;
  legL: [FBone, FBone, FBone];
  legR: [FBone, FBone, FBone];
  legsFront: boolean;
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const v3 = (p: V | V3): V3 => [p[0], p[1], p.length > 2 ? (p as V3)[2] : 0];
const a3 = (p: V3, q: V3): V3 => [p[0] + q[0], p[1] + q[1], p[2] + q[2]];
const s3 = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]];
const m3 = (p: V3, k: number): V3 => [p[0] * k, p[1] * k, p[2] * k];
const dot = (p: V3, q: V3) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];
const len3 = (p: V3) => Math.hypot(p[0], p[1], p[2]);
const norm = (p: V3): V3 => m3(p, 1 / (len3(p) || 1));

// 3D two-bone IK: joint placed on the side of `pole`. Returns [joint, end].
export const ik3 = (root: V3, target: V3, a: number, b: number, pole: V3): [V3, V3] => {
  const t = s3(target, root);
  const d0 = len3(t);
  const d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, d0));
  const u = norm(t);
  let w = s3(pole, m3(u, dot(pole, u)));
  if (len3(w) < 1e-4) w = Math.abs(u[2]) < 0.9 ? s3([0, 0, 1], m3(u, u[2])) : s3([1, 0, 0], m3(u, u[0]));
  w = norm(w);
  const cosA = (a * a + d * d - b * b) / (2 * a * d);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  const joint = a3(root, a3(m3(u, a * cosA), m3(w, a * sinA)));
  const end = d0 > a + b ? a3(root, m3(u, a + b)) : target;
  return [joint, end];
};

// Project a 3D bone to the screen. Very short projections keep a stable angle (`fallback`).
const proj = (from: V3, to: V3, len: number, fallback: number): FBone => {
  const dx = to[0] - from[0], dy = to[1] - from[1];
  const pl = Math.hypot(dx, dy);
  const angle = pl < 0.4 ? fallback : deg(Math.atan2(dy, dx));
  return { from: [from[0], from[1]], to: [to[0], to[1]], angle, len, scale: Math.max(0.04, pl / len), z: (from[2] + to[2]) / 2 };
};
const bone2 = (from: V, angle: number, len: number, scale = 1, z = 0): FBone => {
  const to: V = [from[0] + Math.cos(rad(angle)) * len * scale, from[1] + Math.sin(rad(angle)) * len * scale];
  return { from, to, angle, len, scale, z };
};

export const mirror = (l: FLimb): FLimb => ({
  ...l,
  target: l.target ? (l.target.length > 2 ? [-l.target[0], l.target[1], (l.target as V3)[2]] : [-l.target[0], l.target[1]]) : undefined,
  pole: l.pole ? [-l.pole[0], l.pole[1], l.pole[2]] : undefined,
  angles: l.angles ? [180 - l.angles[0], 180 - l.angles[1]] : undefined,
  end: l.end === undefined ? undefined : 180 - l.end,
});
export const mirrorX = <T extends V | V3>(p: T): T => (p.length > 2 ? [-p[0], p[1], (p as V3)[2]] : [-p[0], p[1]]) as T;

// Solve a limb from `root`. side = +1 (screen right) / -1 (screen left).
const solveLimb = (root: V3, l: FLimb, a: number, b: number, c: number, side: number, isArm: boolean): [FBone, FBone, FBone, V] => {
  let up: FBone, lo: FBone;
  if (l.target) {
    const tgt = v3(l.target);
    // arms: the target is the grip centre -> back off half a hand along the hand direction
    let wrist = tgt;
    if (isArm) {
      const endA = l.end ?? deg(Math.atan2(tgt[1] - root[1], tgt[0] - root[0]));
      const hs = (l.endScale ?? 1) * c * 0.5;
      wrist = [tgt[0] - Math.cos(rad(endA)) * hs, tgt[1] - Math.sin(rad(endA)) * hs, tgt[2]];
    }
    const pole = l.pole ?? (isArm ? [side * 1, 0.2, -0.6] : [side * 0.25, 0, 1]);
    const [j, e] = ik3(root, wrist, a, b, pole as V3);
    up = proj(root, j, a, 90);
    lo = proj(j, e, b, 90);
  } else {
    const [a1, a2] = l.angles ?? [90, 90];
    const [sa, sb] = l.scale ?? [1, 1];
    up = bone2([root[0], root[1]], a1, a, sa, root[2]);
    lo = bone2(up.to, a2, b, sb, root[2]);
  }
  const endA = l.end ?? (isArm ? lo.angle : 90);
  const hand = bone2(lo.to, endA, c, l.endScale ?? 1, lo.z);
  const grip: V = [lo.to[0] + Math.cos(rad(endA)) * c * 0.5 * (l.endScale ?? 1), lo.to[1] + Math.sin(rad(endA)) * c * 0.5 * (l.endScale ?? 1)];
  return [up, lo, hand, grip];
};

export const solveFront = (p: FrontPose): FrontSolved => {
  const P = v3(p.pelvis);
  const bend = p.bend ?? 0, lean = p.lean ?? 0;
  const cb = Math.cos(rad(bend)), sb = Math.sin(rad(bend)), cl = Math.cos(rad(lean)), sl = Math.sin(rad(lean));
  const up: V3 = [sb * cl, -cb * cl, sl]; // torso up axis (unit)
  const right: V3 = [cb, sb, 0];
  const shrug: [number, number] = typeof p.shrug === "number" ? [p.shrug, p.shrug] : (p.shrug ?? [0, 0]);
  const shoulderAt = (side: number, elev: number) => a3(a3(P, m3(up, DIM.torso + elev)), m3(right, side * FDIM.shoulderHalf));
  const shoulderL = shoulderAt(-1, shrug[0]);
  const shoulderR = shoulderAt(1, shrug[1]);
  const nb = a3(P, m3(up, DIM.torso + FDIM.neckBase));
  const neckBase: V = [nb[0], nb[1]];
  const neckA = p.neck ?? bend - 90;
  const neck = bone2(neckBase, neckA, DIM.neck, 1, nb[2]);
  const head = bone2(neck.to, p.head ?? neckA, DIM.head, 1, nb[2]);
  const arm = (root: V3, l: FLimb, side: number): FArm => {
    const [u, f, h, grip] = solveLimb(root, l, DIM.upperArm, DIM.forearm, DIM.hand, side, true);
    return { bones: [u, f, h], grip, hand: l.hand ?? "relaxed" };
  };
  const hipAt = (side: number) => a3(P, m3(right, side * FDIM.hipHalf));
  const leg = (l: FLimb, side: number): [FBone, FBone, FBone] => {
    const [t, s, foot] = solveLimb(hipAt(side), l, DIM.thigh, DIM.shin, DIM.ankleH, side, false);
    return [t, s, foot];
  };
  const legL = leg(p.legL, -1), legR = leg(p.legR, 1);
  const kneeZ = Math.max(legL[0].z, legR[0].z) - P[2];
  return {
    pelvis: [P[0], P[1]],
    bend,
    torsoScale: cl,
    shrug,
    flare: p.flare ?? 0,
    flex: p.flex ?? 0,
    face: p.face ?? "smile",
    shoulderL,
    shoulderR,
    neckBase,
    neck,
    head,
    armL: arm(shoulderL, p.armL, -1),
    armR: arm(shoulderR, p.armR, 1),
    legL,
    legR,
    legsFront: p.legsFront ?? kneeZ > 6,
  };
};

// Ankle height for a planted foot.
export const ANKLE_Y = -DIM.ankleH;
// Pelvis height that leaves the legs almost straight for ankles at +-ax (soft knees: `soft` cm lower).
export const standPelvisY = (ax: number, soft = 0.6, ankleY = ANKLE_Y) => {
  const dx = ax - FDIM.hipHalf;
  return ankleY - Math.sqrt(Math.max(0, (DIM.thigh + DIM.shin) ** 2 - dx * dx)) + soft;
};
