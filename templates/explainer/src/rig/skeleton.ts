// 2D skeleton for the side-view character rig. Units: cm. World coords are SVG coords: x right, y DOWN,
// floor at y = 0 (so standing height is y = -178). Angles are world directions in degrees, SVG convention:
// 0 = +x (forward, the character faces right), 90 = straight down, -90 = straight up.
//
// A pose gives the hip position, torso/neck/head directions and, for each limb, either an IK target (the limb solves
// itself to reach it: hands on the bar, feet on the floor) or explicit bone angles.

export type V = [number, number];

// Body proportions (cm) for a ~178 cm athlete. Change here to restyle the whole rig.
export const DIM = {
  torso: 50, // hip joint -> shoulder joint
  neck: 9,
  head: 24,
  upperArm: 30,
  forearm: 27,
  hand: 9, // wrist -> grip centre
  thigh: 44,
  shin: 44, // knee -> ankle
  ankleH: 8, // ankle height above the sole
  foot: 19, // ankle -> toes along the foot
  heel: 6,
  shoulderFwd: 1.5, // shoulder joint sits slightly in front of the torso line
  hipFwd: 0,
};

export type Limb = {
  target?: V; // IK end-effector target (wrist/grip for arms: grip centre; ankle for legs)
  bend?: 1 | -1; // which way the middle joint bends: +1 = rotates toward smaller angles (counter-clockwise)
  angles?: [number, number]; // explicit world angles [upper, lower] (used when no target)
  end?: number; // world angle of the hand / foot; default follows the forearm / flat foot
  scale?: [number, number]; // length scale per bone (fake foreshortening)
};

export type Pose = {
  hip: V;
  torso: number; // direction hip -> shoulder
  neck?: number; // direction of the neck (default = torso)
  head?: number; // direction of the head's up axis (default = neck)
  armNear: Limb;
  armFar: Limb;
  legNear: Limb;
  legFar: Limb;
};

export type Bone = { from: V; to: V; angle: number; len: number };
export type Solved = {
  hip: V;
  shoulder: V;
  torso: Bone;
  neck: Bone;
  head: Bone;
  armNear: [Bone, Bone, Bone]; // upper arm, forearm, hand
  armFar: [Bone, Bone, Bone];
  legNear: [Bone, Bone, Bone]; // thigh, shin, foot
  legFar: [Bone, Bone, Bone];
};

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
export const dir = (a: number): V => [Math.cos(rad(a)), Math.sin(rad(a))];
export const add = (p: V, q: V): V => [p[0] + q[0], p[1] + q[1]];
export const sub = (p: V, q: V): V => [p[0] - q[0], p[1] - q[1]];
export const mul = (p: V, k: number): V => [p[0] * k, p[1] * k];
export const along = (p: V, a: number, len: number): V => add(p, mul(dir(a), len));
export const angleTo = (p: V, q: V) => deg(Math.atan2(q[1] - p[1], q[0] - p[0]));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const lerpV = (a: V, b: V, t: number): V => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];

const bone = (from: V, angle: number, len: number): Bone => ({ from, to: along(from, angle, len), angle, len });

// Two-bone IK: root -> target with bone lengths a, b. Returns world angles [upper, lower].
// If the target is out of reach the limb points straight at it (fully extended).
export const ik2 = (root: V, target: V, a: number, b: number, bend: 1 | -1): [number, number] => {
  const d0 = Math.hypot(target[0] - root[0], target[1] - root[1]);
  const d = Math.max(Math.abs(a - b) + 1e-3, Math.min(a + b - 1e-3, d0));
  const phi = angleTo(root, target);
  const alpha = deg(Math.acos((a * a + d * d - b * b) / (2 * a * d)));
  const a1 = phi - bend * alpha;
  const j = along(root, a1, a);
  const reach = d0 > a + b ? along(root, phi, a + b) : target;
  return [a1, angleTo(j, reach)];
};

const limb = (root: V, l: Limb, a: number, b: number, c: number, defaultEnd: (lower: number) => number): [Bone, Bone, Bone] => {
  const [sa, sb] = l.scale ?? [1, 1];
  const [a1, a2] = l.target ? ik2(root, l.target, a * sa, b * sb, l.bend ?? 1) : (l.angles ?? [90, 90]);
  const b1 = bone(root, a1, a * sa);
  const b2 = bone(b1.to, a2, b * sb);
  const b3 = bone(b2.to, l.end ?? defaultEnd(a2), c);
  return [b1, b2, b3];
};

export const solve = (p: Pose): Solved => {
  const torso = bone(p.hip, p.torso, DIM.torso);
  const shoulder = along(torso.to, p.torso + 90, -DIM.shoulderFwd); // perpendicular, toward the front
  const neckA = p.neck ?? p.torso;
  const neck = bone(torso.to, neckA, DIM.neck);
  const head = bone(neck.to, p.head ?? neckA, DIM.head);
  // arms: the grip target is the grip centre, so solve the arm to (target - hand vector)
  const armFor = (l: Limb): [Bone, Bone, Bone] => {
    if (!l.target) return limb(shoulder, l, DIM.upperArm, DIM.forearm, DIM.hand, (x) => x);
    const handA = l.end;
    const wrist = handA === undefined ? l.target : along(l.target, handA, -DIM.hand);
    const solved = limb(shoulder, { ...l, target: wrist }, DIM.upperArm, DIM.forearm, DIM.hand, (x) => x);
    return solved;
  };
  // legs: the target is the ankle; the foot defaults to flat on the floor pointing forward
  const legFor = (l: Limb) => limb(p.hip, l, DIM.thigh, DIM.shin, DIM.foot, () => 0);
  return {
    hip: p.hip,
    shoulder,
    torso,
    neck,
    head,
    armNear: armFor(p.armNear),
    armFar: armFor(p.armFar),
    legNear: legFor(p.legNear),
    legFar: legFor(p.legFar),
  };
};

// Ankle position for a foot standing flat with its heel at x = heelX.
export const ankleAt = (heelX: number, floorY = 0): V => [heelX + DIM.heel, floorY - DIM.ankleH];

// Blend two poses (for keyframes). Angles are blended the short way round.
const lerpAng = (a: number, b: number, t: number) => a + ((((b - a) % 360) + 540) % 360 - 180) * t;
const lerpLimb = (a: Limb, b: Limb, t: number): Limb => ({
  ...b,
  target: a.target && b.target ? lerpV(a.target, b.target, t) : b.target,
  angles: a.angles && b.angles ? [lerpAng(a.angles[0], b.angles[0], t), lerpAng(a.angles[1], b.angles[1], t)] : b.angles,
  end: a.end !== undefined && b.end !== undefined ? lerpAng(a.end, b.end, t) : b.end,
});
export const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
  hip: lerpV(a.hip, b.hip, t),
  torso: lerpAng(a.torso, b.torso, t),
  neck: a.neck !== undefined && b.neck !== undefined ? lerpAng(a.neck, b.neck, t) : b.neck,
  head: a.head !== undefined && b.head !== undefined ? lerpAng(a.head, b.head, t) : b.head,
  armNear: lerpLimb(a.armNear, b.armNear, t),
  armFar: lerpLimb(a.armFar, b.armFar, t),
  legNear: lerpLimb(a.legNear, b.legNear, t),
  legFar: lerpLimb(a.legFar, b.legFar, t),
});
