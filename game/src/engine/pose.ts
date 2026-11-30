// Pose data, attack animation templates and the skeleton solver.
import { clamp, dir, easeInOut, easeOut, ik, lerp, TAU } from './util';

export interface V2 { x: number; y: number }
export type Pair = [number, number];

/**
 * Angles use rig convention (0 = down, +PI/2 = forward, PI = up).
 * Arms: [shoulder, elbowBend] (forearm = shoulder + elbow)
 * Legs: [hip, kneeBend]       (shin = hip - knee)
 */
export interface Pose {
  hipY: number; lean: number; head: number;
  aF: Pair; aB: Pair; lF: Pair; lB: Pair;
  rot: number; free: boolean;
}
export type PoseP = Partial<Pose>;

export const basePose = (): Pose => ({
  hipY: 0, lean: 0, head: 0, aF: [0.25, 0.5], aB: [-0.2, 0.4], lF: [0.15, 0.25], lB: [-0.15, 0.25], rot: 0, free: false,
});

export function fullPose(base: Pose, p: PoseP): Pose {
  return {
    hipY: p.hipY ?? base.hipY, lean: p.lean ?? base.lean, head: p.head ?? base.head,
    aF: p.aF ?? base.aF, aB: p.aB ?? base.aB, lF: p.lF ?? base.lF, lB: p.lB ?? base.lB,
    rot: p.rot ?? base.rot, free: p.free ?? base.free,
  };
}
const lp = (a: Pair, b: Pair, t: number): Pair => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
export function mixPose(a: Pose, b: Pose, t: number): Pose {
  return {
    hipY: lerp(a.hipY, b.hipY, t), lean: lerp(a.lean, b.lean, t), head: lerp(a.head, b.head, t),
    aF: lp(a.aF, b.aF, t), aB: lp(a.aB, b.aB, t), lF: lp(a.lF, b.lF, t), lB: lp(a.lB, b.lB, t),
    rot: lerp(a.rot, b.rot, t), free: t > 0.5 ? b.free : a.free,
  };
}
export function approachPose(dst: Pose, src: Pose, k: number) {
  const m = mixPose(dst, src, k);
  Object.assign(dst, m);
}

export type TrailBone = 'tip' | 'hand' | 'foot' | 'foot2' | 'none';
export interface PoseTemplate { wind: PoseP; strike: PoseP; spin?: number; trail?: TrailBone; hold?: boolean }

/** Per-fighter motion dynamics layered on top of a pose template. Two fighters can share a
 * template yet move completely differently: a colossus coils deep and swings slow, a samurai
 * holds still then snaps, a sprite hops, a gunner kicks back. This is what makes the roster
 * read as 25 distinct fighters instead of one shared moveset. */
export interface AnimDyn {
  amp?: number;    // strike exaggeration (>1 overshoots the strike pose)
  wind?: number;   // windup exaggeration (>1 coils deeper)
  snap?: number;   // 0..1 — high = hold the windup then snap instantly; low = slow smooth build
  recoil?: number; // rock-back after the strike
  hop?: number;    // pixels of body lift during the active window (grounded only)
}

const T = (wind: PoseP, strike: PoseP, extra: Partial<PoseTemplate> = {}): PoseTemplate => ({ wind, strike, ...extra });

export const TEMPLATES: Record<string, PoseTemplate> = {
  punch: T({ aF: [-0.8, 1.9], aB: [0.7, 1.1], lean: -0.1, lF: [0.5, 0.5], lB: [-0.5, 0.4] },
    { aF: [1.5, 0.02], aB: [-0.5, 1.5], lean: 0.25, lF: [0.8, 0.4], lB: [-0.8, 0.2] }, { trail: 'hand' }),
  punch2: T({ aB: [-0.8, 1.9], aF: [0.7, 1.1], lean: -0.1 }, { aF: [-0.5, 1.5], aB: [1.5, 0.02], lean: 0.25 }, { trail: 'hand' }),
  swingLow: T({ aF: [-1.1, 0.3], aB: [0.6, 0.9], lean: -0.25, lF: [0.5, 0.5], lB: [-0.6, 0.4] },
    { aF: [1.55, 0.0], aB: [-0.5, 1.2], lean: 0.3, lF: [0.9, 0.5], lB: [-0.9, 0.2] }, { trail: 'tip' }),
  swingHigh: T({ aF: [3.5, 0.4], aB: [2.4, 1.0], lean: -0.35, lF: [0.3, 0.4], lB: [-0.4, 0.4] },
    { aF: [1.15, 0.0], aB: [-0.3, 1.4], lean: 0.45, lF: [0.8, 0.5], lB: [-0.8, 0.3] }, { trail: 'tip' }),
  upSwing: T({ aF: [-0.7, 0.3], aB: [0.2, 1.0], lean: -0.3, lF: [0.6, 0.7], lB: [-0.6, 0.5] },
    { aF: [3.15, 0.0], aB: [2.2, 0.9], lean: -0.2, lF: [0.5, 0.4], lB: [-0.5, 0.3] }, { trail: 'tip' }),
  sweep: T({ aF: [-0.9, 0.3], aB: [0.2, 1.2], lean: 0.2, lF: [1.0, 2.0], lB: [-0.7, 1.8], hipY: 8 },
    { aF: [1.75, 0.05], aB: [-0.6, 1.3], lean: 0.45, lF: [1.1, 2.1], lB: [-1.0, 1.9], hipY: 8 }, { trail: 'tip' }),
  rush: T({ aF: [-1.0, 0.6], aB: [0.9, 1.0], lean: 0.25, lF: [0.8, 0.6], lB: [-0.8, 0.5] },
    { aF: [1.65, 0.1], aB: [-1.3, 0.5], lean: 0.75, lF: [1.3, 1.0], lB: [-1.1, 0.6] }, { trail: 'tip' }),
  kickF: T({ lF: [1.1, 2.2], aF: [0.9, 0.9], aB: [-0.9, 0.9], lean: -0.15 },
    { lF: [1.55, 0.0], lB: [-0.3, 0.2], aF: [0.6, 0.9], aB: [-1.1, 0.7], lean: -0.3 }, { trail: 'foot' }),
  kickB: T({ lB: [-1.1, 2.0], aF: [1.0, 0.9], aB: [-0.5, 0.9], lean: 0.1 },
    { lB: [-1.55, 0.0], lF: [0.3, 0.2], aF: [1.5, 0.3], aB: [-0.8, 0.5], lean: 0.35 }, { trail: 'foot2' }),
  kickU: T({ lF: [0.9, 2.2], aF: [1.0, 0.9], aB: [-1.0, 0.9], lean: -0.1 },
    { lF: [3.0, 0.0], lB: [-0.2, 0.2], aF: [1.4, 0.5], aB: [-1.4, 0.5], lean: -0.45 }, { trail: 'foot' }),
  stomp: T({ lF: [1.0, 2.2], lB: [0.5, 2.2], aF: [2.4, 0.6], aB: [2.0, 0.6], lean: 0.1 },
    { lF: [0.15, 0.0], lB: [-0.25, 0.1], aF: [2.6, 0.4], aB: [2.3, 0.4], lean: -0.1 }, { trail: 'foot' }),
  spin: T({ lF: [0.6, 1.0], lB: [-0.6, 1.0], aF: [0.8, 0.6], aB: [-0.8, 0.6], lean: -0.1 },
    { lF: [1.45, 0.1], lB: [-1.45, 0.1], aF: [1.5, 0.0], aB: [-1.5, 0.0], lean: 0 }, { spin: 1, trail: 'tip' }),
  cast: T({ aF: [0.3, 1.7], aB: [0.2, 1.7], lean: -0.15, lF: [0.4, 0.5], lB: [-0.4, 0.4] },
    { aF: [1.55, 0.0], aB: [1.35, 0.25], lean: 0.12, lF: [0.6, 0.4], lB: [-0.7, 0.3] }, { trail: 'none' }),
  castUp: T({ aF: [0.5, 1.7], aB: [0.4, 1.7], lean: 0.05 },
    { aF: [3.1, 0.0], aB: [2.85, 0.1], lean: -0.25, lF: [0.4, 0.4], lB: [-0.4, 0.3] }, { trail: 'none' }),
  slam: T({ aF: [3.4, 0.2], aB: [3.2, 0.3], lean: -0.4, lF: [0.2, 0.5], lB: [-0.3, 0.5] },
    { aF: [1.25, 0.0], aB: [1.1, 0.15], lean: 0.65, lF: [0.9, 0.5], lB: [-0.7, 0.3] }, { trail: 'tip' }),
  spinLow: T({ aF: [-1.0, 0.3], aB: [0.8, 0.3], lean: 0.3, lF: [1.0, 2.0], lB: [-0.8, 1.8], hipY: 6 },
    { aF: [1.57, 0.0], aB: [-1.57, 0.0], lean: 0.2, lF: [1.2, 2.0], lB: [-1.1, 1.9], hipY: 8 }, { spin: 1, trail: 'tip' }),
  rise: T({ aF: [0.9, 1.0], aB: [0.6, 1.0], lF: [0.5, 1.2], lB: [-0.3, 1.2], lean: 0.1 },
    { aF: [3.05, 0.1], aB: [2.9, 0.1], lF: [0.3, 1.1], lB: [-0.2, 1.2], lean: -0.1 }, { trail: 'tip' }),
  dive: T({ aF: [2.0, 0.5], aB: [1.8, 0.5], lean: 0.4, lF: [0.6, 1.0], lB: [-0.6, 1.0] },
    { aF: [2.8, 0.1], aB: [2.7, 0.1], lean: 1.05, lF: [-0.9, 0.2], lB: [-1.2, 0.2] }, { trail: 'tip' }),
  flip: T({ aF: [1.0, 1.0], aB: [-1.0, 1.0], lF: [0.8, 1.6], lB: [-0.4, 1.6], lean: 0.2 },
    { aF: [2.4, 0.3], aB: [-2.2, 0.3], lF: [1.2, 0.2], lB: [-1.0, 0.2], lean: 0 }, { spin: 2, trail: 'foot' }),
  twirl: T({ aF: [1.2, 0.4], aB: [-1.2, 0.4], lF: [0.5, 1.0], lB: [-0.5, 1.0], lean: 0 },
    { aF: [2.6, 0.2], aB: [-2.4, 0.2], lF: [0.5, 0.6], lB: [-0.5, 0.6], lean: 0 }, { spin: 3, trail: 'tip' }),
  grab: T({ aF: [0.9, 1.4], aB: [0.7, 1.4], lean: 0.0 }, { aF: [1.6, 0.05], aB: [1.5, 0.1], lean: 0.25, lF: [0.7, 0.4], lB: [-0.7, 0.3] }, { trail: 'none' }),
  guard: T({ aF: [1.0, 2.3], aB: [0.8, 2.4], lean: 0.15, lF: [0.8, 1.6], lB: [-0.6, 1.5] },
    { aF: [1.2, 2.4], aB: [1.0, 2.5], lean: 0.15, lF: [0.8, 1.6], lB: [-0.6, 1.5], hipY: 6 }, { trail: 'none', hold: true }),
  flex: T({ aF: [0.5, 2.6], aB: [-0.5, 2.6], lean: -0.1, lF: [0.5, 0.8], lB: [-0.5, 0.8] },
    { aF: [2.2, 1.6], aB: [-2.2, 1.6], lean: -0.15, lF: [0.6, 0.6], lB: [-0.6, 0.6] }, { trail: 'none' }),
  throwF: T({ aF: [1.0, 1.0], aB: [0.9, 1.0] }, { aF: [1.7, 0.1], aB: [1.5, 0.1], lean: 0.35 }, { trail: 'none' }),
  pummel: T({ aF: [0.6, 1.8], aB: [0.2, 1.8], lean: 0 }, { aF: [1.45, 0.4], aB: [0.9, 1.0], lean: 0.2 }, { trail: 'none' }),
  // ---- expanded library: distinct body mechanics so fighters don't all animate alike
  hook: T({ aF: [-1.3, 1.2], aB: [0.5, 1.0], lean: -0.2, lF: [0.5, 0.5], lB: [-0.6, 0.4] },
    { aF: [1.2, 0.5], aB: [-0.6, 1.3], lean: 0.4, lF: [0.9, 0.4], lB: [-0.9, 0.2] }, { trail: 'hand' }),
  uppercut: T({ aF: [-0.9, 1.6], aB: [0.4, 1.0], lean: 0.3, hipY: 8, lF: [0.7, 1.2], lB: [-0.6, 1.0] },
    { aF: [3.0, 0.1], aB: [-0.4, 1.2], lean: -0.35, hipY: -4, lF: [0.4, 0.5], lB: [-0.4, 0.4] }, { trail: 'hand' }),
  overhead: T({ aF: [3.3, 0.3], aB: [3.1, 0.4], lean: -0.4, lF: [0.3, 0.5], lB: [-0.4, 0.5] },
    { aF: [1.0, 0.05], aB: [0.9, 0.1], lean: 0.7, lF: [1.0, 0.6], lB: [-0.8, 0.4] }, { trail: 'tip' }),
  thrust: T({ aF: [0.6, 1.9], aB: [0.3, 1.5], lean: -0.15, lF: [0.4, 0.6], lB: [-0.7, 0.5] },
    { aF: [1.57, 0.0], aB: [1.2, 0.3], lean: 0.5, lF: [1.2, 0.7], lB: [-1.0, 0.3] }, { trail: 'tip' }),
  lunge: T({ aF: [0.9, 1.5], aB: [-0.5, 1.0], lean: 0.1, lF: [0.5, 0.8], lB: [-0.5, 0.6] },
    { aF: [1.6, 0.0], aB: [-1.2, 0.4], lean: 0.7, lF: [1.5, 0.5], lB: [-1.3, 0.2], hipY: 6 }, { trail: 'tip' }),
  backhand: T({ aF: [2.2, 0.8], aB: [0.4, 1.0], lean: -0.2 },
    { aF: [0.4, 0.3], aB: [-0.5, 1.2], lean: 0.3, lF: [0.7, 0.4], lB: [-0.8, 0.3] }, { trail: 'tip' }),
  roundhouse: T({ lF: [0.8, 2.0], aF: [0.9, 0.9], aB: [-0.9, 0.9], lean: -0.2 },
    { lF: [2.4, 0.2], lB: [-0.4, 0.3], aF: [1.3, 0.6], aB: [-1.3, 0.6], lean: -0.35 }, { trail: 'foot' }),
  axeKick: T({ lF: [2.8, 0.4], aF: [1.0, 0.9], aB: [-1.0, 0.9], lean: -0.3 },
    { lF: [0.3, 0.1], lB: [-0.3, 0.2], aF: [1.4, 0.5], aB: [-1.4, 0.5], lean: 0.3 }, { trail: 'foot' }),
  sweepKick: T({ aF: [-0.8, 0.5], aB: [0.5, 0.8], lean: 0.3, lF: [0.9, 2.0], lB: [-0.7, 1.8], hipY: 10 },
    { aF: [1.4, 0.3], aB: [-0.8, 0.8], lean: 0.5, lF: [1.5, 0.3], lB: [-1.0, 1.9], hipY: 12 }, { trail: 'foot' }),
  doublePalm: T({ aF: [0.4, 1.8], aB: [0.2, 1.8], lean: -0.2, lF: [0.4, 0.6], lB: [-0.5, 0.5] },
    { aF: [1.5, 0.1], aB: [1.4, 0.15], lean: 0.35, lF: [0.9, 0.5], lB: [-0.9, 0.3] }, { trail: 'hand' }),
  claw: T({ aF: [2.6, 0.9], aB: [0.3, 1.0], lean: -0.25, lF: [0.4, 0.5], lB: [-0.5, 0.4] },
    { aF: [0.7, 0.2], aB: [-0.5, 1.2], lean: 0.4, lF: [0.9, 0.5], lB: [-0.9, 0.3] }, { trail: 'hand' }),
  wing: T({ aF: [2.4, 0.5], aB: [-2.4, 0.5], lean: -0.15, lF: [0.3, 0.5], lB: [-0.3, 0.5] },
    { aF: [1.2, 0.2], aB: [-1.0, 0.3], lean: 0.3, lF: [0.7, 0.4], lB: [-0.7, 0.3] }, { trail: 'hand' }),
  elbow: T({ aF: [0.9, 2.2], aB: [0.3, 1.2], lean: -0.1 },
    { aF: [1.4, 2.6], aB: [-0.5, 1.3], lean: 0.35, lF: [0.8, 0.4], lB: [-0.8, 0.3] }, { trail: 'hand' }),
  knee: T({ lF: [0.7, 2.2], aF: [0.9, 1.2], aB: [-0.7, 1.0], lean: 0.1 },
    { lF: [2.2, 2.4], lB: [-0.3, 0.3], aF: [1.2, 1.0], aB: [-1.0, 0.8], lean: -0.2 }, { trail: 'foot' }),
  diveKick: T({ lF: [0.8, 1.6], aF: [1.2, 0.8], aB: [-1.0, 0.8], lean: 0.3 },
    { lF: [1.9, 0.1], lB: [-0.8, 0.6], aF: [1.6, 0.5], aB: [-1.4, 0.5], lean: 0.9 }, { trail: 'foot' }),
  spinSlash: T({ aF: [1.4, 0.3], aB: [-1.4, 0.3], lean: 0.1, lF: [0.5, 0.8], lB: [-0.5, 0.8] },
    { aF: [1.7, 0.0], aB: [-1.7, 0.0], lean: 0.05, lF: [1.0, 0.4], lB: [-1.0, 0.4] }, { spin: 1, trail: 'tip' }),
  pound: T({ aF: [3.2, 0.4], aB: [3.0, 0.5], lean: -0.35, lF: [0.3, 0.6], lB: [-0.4, 0.6] },
    { aF: [1.1, 0.1], aB: [1.0, 0.15], lean: 0.6, lF: [0.9, 0.7], lB: [-0.8, 0.5], hipY: 6 }, { trail: 'hand' }),
  castWave: T({ aF: [0.8, 1.4], aB: [0.6, 1.4], lean: -0.1 },
    { aF: [1.9, 0.2], aB: [1.7, 0.3], lean: 0.15, lF: [0.5, 0.4], lB: [-0.6, 0.3] }, { trail: 'none' }),
  headbutt: T({ aF: [0.6, 1.2], aB: [-0.4, 1.0], lean: -0.3, head: -0.3 },
    { aF: [1.0, 0.8], aB: [-0.8, 0.8], lean: 0.7, head: 0.4, lF: [0.9, 0.5], lB: [-0.9, 0.3] }, { trail: 'none' }),
  // ---- signature mechanics: big, readable body actions so no two fighters swing alike
  haymaker: T({ aF: [-1.6, 1.4], aB: [0.8, 1.0], lean: -0.45, head: -0.2, lF: [0.3, 0.5], lB: [-0.8, 0.6], hipY: 4 },
    { aF: [1.35, 0.15], aB: [-0.7, 1.2], lean: 0.6, head: 0.2, lF: [1.1, 0.5], lB: [-1.0, 0.3], hipY: 2 }, { trail: 'hand' }),
  whip: T({ aF: [-1.2, 2.2], aB: [0.5, 1.2], lean: -0.3, lF: [0.4, 0.6], lB: [-0.6, 0.5] },
    { aF: [2.1, 0.05], aB: [-0.6, 1.1], lean: 0.35, lF: [0.9, 0.4], lB: [-0.9, 0.3] }, { trail: 'tip' }),
  shoulder: T({ aF: [-0.9, 1.0], aB: [-1.1, 0.9], lean: -0.2, lF: [0.6, 0.8], lB: [-0.7, 0.6] },
    { aF: [-0.5, 0.8], aB: [-1.4, 0.6], lean: 0.85, head: 0.3, lF: [1.4, 0.6], lB: [-1.2, 0.3], hipY: 4 }, { trail: 'none' }),
  helicopter: T({ aF: [0.9, 0.4], aB: [-0.9, 0.4], lF: [0.5, 0.8], lB: [-0.5, 0.8], lean: 0 },
    { aF: [1.57, 0.0], aB: [-1.57, 0.0], lF: [0.9, 0.3], lB: [-0.9, 0.3], lean: 0 }, { spin: 2, trail: 'hand' }),
  scissor: T({ lF: [0.9, 2.2], lB: [0.4, 2.0], aF: [0.9, 1.0], aB: [-0.9, 1.0], lean: -0.15 },
    { lF: [2.5, 0.1], lB: [-0.6, 1.6], aF: [1.2, 0.7], aB: [-1.2, 0.7], lean: -0.3 }, { trail: 'foot' }),
  fingerGun: T({ aF: [0.5, 1.9], aB: [-0.4, 1.6], lean: -0.1 },
    { aF: [1.57, 0.0], aB: [-0.7, 2.2], lean: 0.15, lF: [0.5, 0.4], lB: [-0.6, 0.3] }, { trail: 'none' }),
  crescent: T({ aF: [3.2, 0.5], aB: [2.6, 0.9], lean: -0.4, lF: [0.3, 0.5], lB: [-0.5, 0.5] },
    { aF: [0.9, 0.05], aB: [0.4, 0.9], lean: 0.55, lF: [1.0, 0.6], lB: [-0.9, 0.4] }, { trail: 'tip' }),
  talons: T({ aF: [2.5, 1.0], aB: [2.3, 1.0], lean: -0.3, lF: [0.4, 0.6], lB: [-0.5, 0.5] },
    { aF: [0.8, 0.25], aB: [0.6, 0.3], lean: 0.5, lF: [1.0, 0.5], lB: [-0.9, 0.3] }, { trail: 'hand' }),
  // ---- God: commanding, unhurried divine gestures
  smite: T({ aF: [3.1, 0.1], aB: [0.4, 1.4], lean: -0.3, head: -0.3, lF: [0.3, 0.4], lB: [-0.3, 0.4] },
    { aF: [1.2, 0.0], aB: [-0.3, 1.2], lean: 0.5, head: 0.2, lF: [0.9, 0.5], lB: [-0.8, 0.3] }, { trail: 'hand' }),
  decree: T({ aF: [0.4, 1.8], aB: [-0.3, 1.5], lean: -0.1 },
    { aF: [1.57, 0.0], aB: [-0.6, 1.8], lean: 0.2, lF: [0.6, 0.4], lB: [-0.6, 0.3] }, { trail: 'none' }),
  judgment: T({ aF: [0.6, 1.2], aB: [-0.6, 1.2], lean: 0.1, lF: [0.5, 0.8], lB: [-0.5, 0.8] },
    { aF: [2.7, 0.1], aB: [-2.7, 0.1], lean: -0.25, head: -0.2, lF: [0.4, 0.4], lB: [-0.4, 0.4] }, { trail: 'hand' }),
  dismiss: T({ aF: [1.8, 1.2], aB: [0.3, 1.2], lean: -0.1 },
    { aF: [0.3, 0.4], aB: [-0.5, 1.3], lean: 0.2, lF: [0.7, 0.4], lB: [-0.7, 0.3] }, { trail: 'none' }),
};

export interface Dims {
  torsoH: number; torsoW: number; headR: number; uArm: number; fArm: number; armW: number;
  thigh: number; shin: number; legW: number; handR: number; footL: number;
}
export interface PropDef { len: number; ang: number; grip: number; two?: boolean }

export interface Skel {
  hip: V2; neck: V2; head: V2; sF: V2; eF: V2; hF: V2; sB: V2; eB: V2; hB: V2;
  kF: V2; fF: V2; kB: V2; fB: V2; hipF: V2; hipB: V2;
  propBase: V2; propTip: V2; propMid: V2; propAng: number;
  lean: number; headA: number; top: number;
  fFa: number; fBa: number; // forearm absolute angles
}

export function solveSkel(d: Dims, P: Pose, grounded: boolean, prop?: PropDef): Skel {
  const rot = P.rot;
  const hipy = P.free ? P.hipY : -(d.thigh + d.shin) * 0.96 + P.hipY;
  const hip = { x: 0, y: hipy };
  const lean = P.lean + rot;
  const up = { x: Math.sin(lean), y: -Math.cos(lean) };
  const neck = { x: hip.x + up.x * d.torsoH, y: hip.y + up.y * d.torsoH };
  const sh = { x: hip.x + up.x * d.torsoH * 0.86, y: hip.y + up.y * d.torsoH * 0.86 };
  const headA = lean + P.head;
  const hu = { x: Math.sin(headA), y: -Math.cos(headA) };
  const head = { x: neck.x + hu.x * d.headR * 0.85, y: neck.y + hu.y * d.headR * 0.85 };
  const arm = (s: V2, a: Pair, ox: number) => {
    const sa = a[0] - rot;
    const s2 = { x: s.x + ox, y: s.y };
    const e = { x: s2.x + Math.sin(sa) * d.uArm, y: s2.y + Math.cos(sa) * d.uArm };
    const fa = sa + a[1];
    const h = { x: e.x + Math.sin(fa) * d.fArm, y: e.y + Math.cos(fa) * d.fArm };
    return { s: s2, e, h, fa };
  };
  const leg = (l: Pair, ox: number) => {
    const ha = l[0] - rot;
    const hj = { x: hip.x + ox, y: hip.y };
    const k = { x: hj.x + Math.sin(ha) * d.thigh, y: hj.y + Math.cos(ha) * d.thigh };
    const sa = ha - l[1];
    const f = { x: k.x + Math.sin(sa) * d.shin, y: k.y + Math.cos(sa) * d.shin };
    return { hj, k, f };
  };
  const aF = arm(sh, P.aF, 1), aB = arm(sh, P.aB, -1);
  const lF = leg(P.lF, 2), lB = leg(P.lB, -2);

  let propAng = aF.fa, base = aF.h, tip = aF.h, mid = aF.h;
  let hB = aB.h, eB = aB.e, fBa = aB.fa;
  if (prop) {
    propAng = aF.fa + prop.ang;
    const pd = dir(propAng);
    base = { x: aF.h.x - pd.x * prop.grip, y: aF.h.y - pd.y * prop.grip };
    tip = { x: base.x + pd.x * prop.len, y: base.y + pd.y * prop.len };
    mid = { x: base.x + pd.x * prop.len * 0.72, y: base.y + pd.y * prop.len * 0.72 };
    if (prop.two) {
      const tx = aF.h.x - pd.x * 13, ty = aF.h.y - pd.y * 13;
      const [ua, el] = ik(aB.s.x, aB.s.y, tx, ty, d.uArm, d.fArm, 1);
      eB = { x: aB.s.x + Math.sin(ua) * d.uArm, y: aB.s.y + Math.cos(ua) * d.uArm };
      hB = { x: tx, y: ty }; fBa = ua + el;
      aB.e = eB; aB.h = hB; aB.fa = fBa;
    }
  }
  const sk: Skel = {
    hip, neck, head, sF: aF.s, eF: aF.e, hF: aF.h, sB: aB.s, eB: aB.e, hB: aB.h,
    kF: lF.k, fF: lF.f, kB: lB.k, fB: lB.f, hipF: lF.hj, hipB: lB.hj,
    propBase: base, propTip: tip, propMid: mid, propAng, lean, headA, top: 0, fFa: aF.fa, fBa: aB.fa,
  };
  if (grounded && !P.free && rot === 0) {
    const shift = -Math.max(lF.f.y, lB.f.y);
    for (const k of Object.keys(sk) as (keyof Skel)[]) {
      const v = sk[k] as unknown;
      if (v && typeof v === 'object') (v as V2).y += shift;
    }
  }
  sk.top = Math.min(sk.head.y - d.headR, sk.hF.y);
  return sk;
}

export function attackPose(base: Pose, tpl: PoseTemplate, startup: number, active: number, recovery: number, mf: number, dyn?: AnimDyn): Pose {
  // Extrapolate the wind/strike away from the rest pose so each fighter coils and extends
  // by its own amount (a colossus winds 1.5x deep, a fencer barely loads at all).
  const wind = mixPose(base, fullPose(base, tpl.wind), dyn?.wind ?? 1);
  const strike = mixPose(base, fullPose(base, tpl.strike), dyn?.amp ?? 1);
  const snap = clamp(dyn?.snap ?? 0.5, 0, 1);
  const hold = 0.45 + 0.2 * snap;   // fraction of startup spent coiling (default 0.55)
  const exp = 3.2 - 2.4 * snap;     // strike ramp exponent (default 2 = quadratic)
  let out: Pose;
  let spinRot = 0;
  if (mf < startup) {
    const p = mf / Math.max(1, startup);
    if (p < hold) out = mixPose(base, wind, easeOut(p / hold));
    else { const e = (p - hold) / (1 - hold); out = mixPose(wind, strike, 0.75 * Math.pow(e, exp)); }
  } else if (mf < startup + active) {
    const q = (mf - startup) / Math.max(1, active);
    out = mixPose(wind, strike, 0.75 + 0.25 * easeOut(Math.min(1, q * (1 + 2 * snap))));
    if (tpl.spin) spinRot = tpl.spin * TAU * clamp((mf - startup + 1) / active, 0, 1);
  } else {
    const r = clamp((mf - startup - active) / Math.max(1, recovery), 0, 1);
    out = mixPose(strike, base, easeInOut(clamp((r - 0.2) / 0.8, 0, 1)));
    if (dyn?.recoil) out.lean -= dyn.recoil * 0.14 * Math.sin(Math.PI * clamp(r * 1.5, 0, 1));
  }
  out.rot = spinRot;
  return out;
}
