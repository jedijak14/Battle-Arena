// Twenty-five hand-built articulated rigs (24 public + the secret God). Each has its own proportions, palette, props and painter callbacks.
import { eyes, INK, type FView, type Painter, type RigDef } from './rigs';
import { clamp, shade, TAU } from './util';
import type { V2 } from './pose';

/** Run fn in a frame whose +y axis follows the prop direction and +x is the "forward" side of the blade. */
const along = (p: Painter, pt: V2, a: number, fn: () => void) => p.at(pt.x, pt.y, -a, () => { p.c.scale(-1, 1); fn(); });
const wave = (v: FView, i: number, amp: number, spd = 0.12) => Math.sin(v.t * spd + i) * amp;
const trail = (v: FView) => -clamp(v.sway, -9, 9) * 2.4;

// ---------------------------------------------------------------- BRANNOC (armoured knight, hammer)
export const brannoc: RigDef = {
  d: { torsoH: 34, torsoW: 34, headR: 11, uArm: 20, fArm: 19, armW: 13, thigh: 20, shin: 20, legW: 14, handR: 8, footL: 18 },
  prop: { len: 58, ang: 0, grip: 10, two: true },
  idle: { aF: [0.75, 1.9], aB: [0.5, 2.2], lean: 0.05 },
  pal: { skin: '#e0b090', main: '#8b95a8', sub: '#b02a3a', accent: '#e6b84a', dark: '#2c3342', glow: '#ffd27a' },
  armSwing: 0.2, foot: 'block',
  colors: { arm: '#7a8498', leg: '#5d6678', hand: '#a3adc0', foot: '#3d4558', torso: '#8b95a8' },
  back(p, v) {
    const k = v.sk, o = trail(v) + wave(v, 0, 2, 0.07);
    p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 9 + o * 0.3, k.neck.y + 22, k.neck.x - 15 + o, k.hip.y + 30, k.neck.x - 2 + o * 0.8, k.hip.y + 34, k.neck.x + 6, k.neck.y + 22], '#a3202f');
    p.line([k.neck.x - 6, k.neck.y + 8, k.neck.x - 10 + o * 0.7, k.hip.y + 28], 1.5, '#6e1520');
  },
  torso(p) {
    p.poly([-10, 0, 10, 0, 12, 18, -12, 18], '#b02a3a');
    p.blob([-15, 2, 15, 2, 18, -19, 15, -34, -15, -34, -18, -19], '#8b95a8');
    p.dpoly([-8, -30, 6, -30, 10, -18, -4, -16], 'rgba(255,255,255,0.28)');
    p.rrect(-17, -5, 34, 8, 2, '#4a3a2a'); p.rrect(-4, -6, 8, 10, 1.5, '#e6b84a');
    p.dpoly([8, -27, 13, -21, 8, -15, 3, -21], '#c02838');
    p.line([-14, -12, 14, -12], 1.5, '#4d5668');
  },
  head(p, v) {
    const R = 11, o = trail(v) * 0.5;
    p.blob([-3, -R + 3, -10 + o * 0.4, -R - 10, -22 + o, -R - 8, -26 + o, -R + 4, -14 + o * 0.5, -R + 6], '#c02838');
    p.circle(0, 0, R, '#9aa5b8');
    p.rrect(1, -4, R, 6, 2, '#1b2030');
    p.line([4, -1, R - 1, -1], 1.6, v.hurt ? '#ff7a7a' : '#ffd27a');
    p.line([-R * 0.2, -R, R * 0.5, -R * 0.2], 2, '#c9d2e2');
    p.dpoly([-R, 2, 2, 4, 0, R, -R * 0.6, R * 0.8], 'rgba(0,0,0,0.18)');
  },
  front(p, v) {
    const k = v.sk;
    for (const s of [k.sB, k.sF]) { p.circle(s.x, s.y - 1, 11, '#aab3c5'); p.dot(s.x, s.y - 1, 6, '#e6b84a'); }
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 5, '#6b4a2b');
    along(p, k.propTip, k.propAng, () => {
      p.rrect(-16, -8, 32, 26, 4, '#9aa3b6'); p.rrect(-16, -8, 32, 6, 2, '#c4cbda');
      p.rrect(-5, 18, 10, 6, 2, '#e6b84a');
      p.line([-10, 0, -10, 12], 1.5, '#5b6478'); p.line([10, 0, 10, 12], 1.5, '#5b6478');
      if (v.buff) p.glow(0, 5, 34, '#ffd27a', 0.5);
    });
  },
};

// ---------------------------------------------------------------- ZEPHYRA (wind ninja, scarf, twin blades)
export const zephyra: RigDef = {
  d: { torsoH: 26, torsoW: 16, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 23, shin: 23, legW: 8, handR: 4.5, footL: 12 },
  prop: { len: 24, ang: 0, grip: 3 },
  idle: { aF: [0.75, 1.9], aB: [0.4, 2.0], lean: 0.12, lF: [0.35, 0.5], lB: [-0.3, 0.5] },
  pal: { skin: '#f0cfa8', main: '#1f2b46', sub: '#2bc4b4', accent: '#f5fbff', dark: '#0e1424', glow: '#7affea' },
  armSwing: 0.4, foot: 'bare',
  colors: { arm: '#1f2b46', leg: '#26345a', hand: '#f0cfa8', foot: '#f5fbff', torso: '#1f2b46' },
  back(p, v) {
    const k = v.sk;
    const pts: V2[] = [];
    for (let i = 0; i < 11; i++) pts.push({ x: k.neck.x - 2 - i * 5.2 + trail(v) * i * 0.05, y: k.neck.y + 2 + i * 0.9 + wave(v, i * 0.8, 1.5 + i * 0.55, 0.16) - v.vy * i * 0.25 });
    p.limb(pts, 7, '#2bc4b4');
    p.line(pts.flatMap((q) => [q.x, q.y - 1]), 1.6, '#e8fffb');
    // second blade in the rear hand
    const a = k.fBa, bx = k.hB.x + Math.sin(a) * 22, by = k.hB.y + Math.cos(a) * 22;
    p.limb([k.hB, { x: bx, y: by }], 3.6, '#cfe4f2');
  },
  torso(p) {
    p.blob([-6, 2, 6, 2, 8, -13, 7, -26, -7, -26, -8, -13], '#1f2b46');
    p.dpoly([-7, -25, -2, -25, 8, -4, 3, -4], '#f5fbff');
    p.rrect(-8, -5, 16, 5, 1, '#2bc4b4');
    p.line([-7, -25, 7, -25], 2, '#2bc4b4');
  },
  head(p, v) {
    const R = 10;
    // ponytail + headband tails
    const tx = -R - 4 + trail(v) * 0.4;
    p.limb([{ x: -R * 0.6, y: -R * 0.5 }, { x: tx, y: -R * 0.9 + wave(v, 1, 2) }, { x: tx - 12, y: R * 0.2 + wave(v, 3, 4) }], 5, '#5b3a8c');
    p.limb([{ x: -R * 0.8, y: -R * 0.1 }, { x: -R - 8 + trail(v) * 0.3, y: -R * 0.1 + wave(v, 5, 3, 0.2) }, { x: -R - 17, y: R * 0.5 + wave(v, 2, 4, 0.2) }], 3, '#2bc4b4');
    p.circle(0, 0, R, '#f0cfa8');
    p.blob([-R, 0, -R * 0.6, -R * 0.95, R * 0.4, -R * 1.05, R * 0.95, -R * 0.35, R * 0.4, -R * 0.55, -R * 0.2, -R * 0.2], '#5b3a8c');
    p.rrect(-R * 0.9, -R * 0.45, R * 2, R * 0.38, 2, '#2bc4b4');
    eyes(p, v, R * 0.42, R * 0.28, 2.2, { col: '#d9fffb', pupil: '#0c7a70', gap: 6 });
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 3.8, '#d8ebf7');
    p.dot(k.propTip.x, k.propTip.y, 1.2, '#fff');
    p.limb([k.propBase, { x: k.propBase.x - Math.sin(k.propAng) * 4, y: k.propBase.y - Math.cos(k.propAng) * 4 }], 5.5, '#2bc4b4');
  },
};

// ---------------------------------------------------------------- ORIN (arcane wizard, staff, orbs)
export const orin: RigDef = {
  d: { torsoH: 28, torsoW: 22, headR: 10, uArm: 17, fArm: 16, armW: 9, thigh: 21, shin: 21, legW: 9, handR: 5, footL: 13 },
  prop: { len: 78, ang: 0, grip: 24 },
  idle: { aF: [0.45, 2.45], aB: [-0.2, 0.5], lean: 0.02 },
  pal: { skin: '#f2d2b6', main: '#3b3f9e', sub: '#5c63d8', accent: '#f4c84a', dark: '#171a4a', glow: '#7ef0ff' },
  armSwing: 0.3, foot: 'shoe',
  colors: { arm: '#3b3f9e', leg: '#2a2d75', hand: '#f2d2b6', foot: '#5a3b24', torso: '#3b3f9e' },
  back(p, v) {
    if (p.halo) return;
    for (let i = 0; i < 3; i++) {
      const a = v.t * 0.05 + i * (TAU / 3), x = v.sk.hip.x + Math.cos(a) * 30, y = v.sk.hip.y - 22 + Math.sin(a) * 9;
      p.glow(x, y, 15, '#7ef0ff', 0.8); p.dot(x, y, 3.4, '#e8ffff');
    }
  },
  torso(p) {
    p.blob([-9, 2, 9, 2, 11, -12, 9, -28, -9, -28, -11, -12], '#3b3f9e');
    p.rrect(-11, -6, 22, 5, 2, '#f4c84a');
    p.dpoly([-2, -26, 3, -26, 6, -8, 1, -8], '#f4c84a');
    p.dot(4, -17, 1.8, '#fff6c4'); p.dot(-4, -12, 1.3, '#fff6c4');
  },
  front(p, v) {
    const k = v.sk, by = Math.max(k.fF.y, k.fB.y) - 4, cx = (k.fF.x + k.fB.x) / 2 * 0.5, off = trail(v) * 0.25;
    p.blob([k.hip.x - 12, k.hip.y - 6, k.hip.x + 12, k.hip.y - 6, cx + 22 + off, by, cx - 20 + off, by + 1], '#3b3f9e');
    p.line([cx - 19 + off, by - 1, cx + 21 + off, by - 1], 2.5, '#f4c84a');
    p.line([k.hip.x, k.hip.y, cx + off, by - 2], 1.5, '#262a78');
  },
  head(p, v) {
    const R = 10, o = trail(v) * 0.3;
    p.circle(0, 1, R, '#f2d2b6');
    p.poly([R * 0.5, R * 0.1, -R * 0.2, R * 0.3, 0, R * 1.9, R * 0.8, R * 0.8], '#f4f4fa');
    eyes(p, v, R * 0.42, R * 0.05, 2.1, { col: '#fff', pupil: '#243a8c', gap: 6 });
    p.poly([-R * 0.3, -R * 0.6, R * 0.2, R * 0.0, R * 0.8, -R * 0.35, R * 0.2, -R * 0.55], '#f4f4fa'); // brow/moustache tuft
    p.ell(0, -R * 0.55, R * 1.6, 3.8, 0, '#2a2d75');
    p.blob([-R * 0.9, -R * 0.6, R * 0.8, -R * 0.65, -R * 0.2 + o * 0.1, -R * 2.2, -R * 1.5 + o * 0.7, -R * 3.1, -R * 2.3 + o, -R * 2.6, -R * 1.2 + o * 0.6, -R * 1.5], '#3b3f9e');
    p.rrect(-R * 0.9, -R * 0.95, R * 1.7, 3.6, 1.5, '#f4c84a');
    p.dot(-R * 0.5, -R * 1.9, 1.5, '#fff6c4');
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 4.5, '#7a4b2a');
    p.line([k.propBase.x, k.propBase.y, k.propTip.x, k.propTip.y], 1, '#a8703f');
    const g = v.charge > 0 ? 1.3 : 1;
    p.circle(k.propTip.x, k.propTip.y, 6.5 * g, '#4fd8f0');
    p.glow(k.propTip.x, k.propTip.y, 26 * g, '#7ef0ff', 0.8 + v.charge * 0.2);
    p.dot(k.propTip.x - 1.5, k.propTip.y - 1.5, 2.2, '#f0ffff');
    along(p, k.propTip, k.propAng, () => { p.limb([{ x: -6, y: 4 }, { x: 0, y: 9 }, { x: 6, y: 4 }], 2.2, '#f4c84a'); });
  },
};

// ---------------------------------------------------------------- GORRUM (stone golem grappler)
export const gorrum: RigDef = {
  d: { torsoH: 36, torsoW: 48, headR: 12, uArm: 24, fArm: 22, armW: 18, thigh: 16, shin: 15, legW: 20, handR: 13, footL: 22 },
  idle: { aF: [0.3, 0.6], aB: [-0.3, 0.6], lean: 0.12, lF: [0.2, 0.3], lB: [-0.2, 0.3] },
  pal: { skin: '#8b857b', main: '#7d776f', sub: '#5d8a4a', accent: '#ff8a2a', dark: '#2b2824', glow: '#ff9a3a' },
  armSwing: 1, foot: 'block',
  colors: { arm: '#7d776f', leg: '#6a645c', hand: '#8f897f', foot: '#57524b', torso: '#7d776f' },
  back(p, v) {
    const k = v.sk;
    for (let i = 0; i < 3; i++) {
      const x = k.neck.x - 30 - i * 3, y = k.neck.y + 6 + i * 13 + wave(v, i * 2, 3, 0.07);
      p.poly([x, y - 6, x + 7, y - 2, x + 5, y + 7, x - 5, y + 6, x - 7, y - 1], '#6a645c');
    }
  },
  torso(p, v) {
    p.blob([-20, 4, 18, 4, 25, -14, 21, -36, -21, -36, -26, -14], '#7d776f');
    p.dpoly([-16, -34, 8, -34, 14, -26, -18, -24], '#5d8a4a');
    p.dpoly([-8, -3, 12, -3, 16, 3, -12, 3], '#5d8a4a');
    const pulse = 0.6 + Math.sin(v.t * 0.09) * 0.2 + (v.buff ? 0.4 : 0);
    p.glow(4, -18, 26, '#ff8a2a', pulse);
    p.circle(4, -18, 7, '#ffb347'); p.dot(3, -19, 3, '#fff2c8');
    p.line([-14, -30, -8, -22, -12, -12, -6, -4], 1.8, '#ff8a2a');
    p.line([18, -26, 14, -18, 19, -8], 1.8, '#ff8a2a');
  },
  head(p, v) {
    const R = 12;
    p.poly([-R, 2, -R * 0.8, -R * 0.8, 0, -R, R * 0.9, -R * 0.6, R, R * 0.2, R * 0.6, R, -R * 0.5, R * 0.9], '#8f897f');
    p.dpoly([-R * 0.6, -R * 0.9, R * 0.2, -R * 0.95, R * 0.1, -R * 0.55, -R * 0.7, -R * 0.5], '#5d8a4a');
    p.poly([-1, -4, R * 1.05, -6, R * 1.05, -1, 0, 0], '#4b463f');
    p.dpoly([R * 0.3, -2.5, R * 0.9, -3, R * 0.9, 0, R * 0.3, 0], v.hurt ? '#ff5a5a' : '#ffb347');
    p.dpoly([-2, -2.5, 2, -2.5, 2, 0, -2, 0], v.hurt ? '#ff5a5a' : '#ffb347');
    p.line([R * 0.2, R * 0.55, R * 0.9, R * 0.45], 2, '#2b2824');
  },
  front(p, v) {
    const k = v.sk;
    for (const [s, sc] of [[k.sB, 0.85], [k.sF, 1]] as [V2, number][]) {
      p.blob([s.x - 12 * sc, s.y + 2, s.x - 8 * sc, s.y - 10 * sc, s.x + 6 * sc, s.y - 13 * sc, s.x + 13 * sc, s.y - 2, s.x + 5 * sc, s.y + 8], '#8f897f');
      p.dpoly([s.x - 8 * sc, s.y - 6, s.x + 2, s.y - 11, s.x + 8, s.y - 4, s.x - 2, s.y - 4], '#5d8a4a');
    }
  },
  handFx(p, v) {
    const k = v.sk;
    p.line([k.hF.x - 5, k.hF.y - 7, k.hF.x + 3, k.hF.y - 8], 1.6, '#4b463f');
    p.dot(k.hF.x + 3, k.hF.y + 2, 2, '#ff8a2a');
    p.line([k.eF.x - 4, k.eF.y - 3, k.eF.x + 4, k.eF.y + 3], 1.6, '#ff8a2a');
  },
};

// ---------------------------------------------------------------- THISTLE (child druid, flower hat, leaf cape)
export const thistle: RigDef = {
  d: { torsoH: 20, torsoW: 16, headR: 15, uArm: 13, fArm: 12, armW: 7, thigh: 15, shin: 14, legW: 8, handR: 4.5, footL: 11 },
  prop: { len: 40, ang: 0, grip: 8 },
  idle: { aF: [0.55, 2.2], aB: [-0.25, 0.5], lF: [0.2, 0.3], lB: [-0.2, 0.3] },
  pal: { skin: '#f6d8bd', main: '#4f9a4a', sub: '#f58fb4', accent: '#ffd84a', dark: '#1e3a1e', glow: '#b8ff7a' },
  armSwing: 0.35, foot: 'bare',
  colors: { arm: '#f6d8bd', leg: '#f6d8bd', hand: '#f6d8bd', foot: '#a8d86a', torso: '#4f9a4a' },
  back(p, v) {
    const k = v.sk;
    for (let i = 0; i < 4; i++) {
      const a = 2.4 + i * 0.25 + trail(v) * 0.01 + wave(v, i, 0.07, 0.09);
      p.at(k.neck.x - 2, k.neck.y + 2, 0, () => {
        p.ell(Math.cos(a) * 11, Math.sin(a) * 11 + 4, 11 - i, 4.4, a + 0.1, i % 2 ? '#3d8a3a' : '#5db358');
      });
    }
  },
  torso(p) {
    p.blob([-6, 2, 6, 2, 8, -8, 7, -20, -7, -20, -8, -8], '#4f9a4a');
    p.rrect(-8, -6, 16, 3.5, 1, '#8a5a2e');
    p.circle(5, -3, 2.4, '#c48a3a');
    p.poly([-7, -20, 7, -20, 3, -16, 0, -19, -3, -16], '#fff2d8');
  },
  head(p, v) {
    const R = 15;
    p.circle(0, 2, R, '#f6d8bd');
    p.blob([-R, 1, -R * 0.7, -R * 0.7, 0, -R * 0.95, R * 0.8, -R * 0.55, R * 0.2, -R * 0.1, -R * 0.4, -R * 0.15], '#7a4a2a');
    p.ell(-R * 0.9, 2, 4.5, 3, -0.3, '#a8d86a'); // leaf ear
    eyes(p, v, R * 0.45, R * 0.15, 3.1, { col: '#fff', pupil: '#2a5a2a', gap: 8.5 });
    p.dot(R * 0.5, R * 0.1 - 1.2, 1, '#fff');
    p.c.beginPath(); p.c.arc(R * 0.25, R * 0.6, 2.4, 0.2, Math.PI - 0.2); p.c.strokeStyle = INK; p.c.lineWidth = 1.5; if (p.det) p.c.stroke();
    p.dot(R * 0.62, R * 0.45, 2.4, 'rgba(255,120,140,0.5)');
    // flower hat
    const rot = v.t * 0.012;
    p.at(-2, -R * 0.85, rot, () => {
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU; p.at(Math.cos(a) * 8, Math.sin(a) * 6, a, () => p.ell(0, 0, 7, 4.4, 0, i % 2 ? '#f58fb4' : '#ff9fc2'));
      }
      p.circle(0, 0, 5, '#ffd84a'); p.dot(-1, -1, 1.5, '#fff3a8');
    });
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 4, '#7a5a2e');
    p.line([k.propBase.x, k.propBase.y, k.propTip.x, k.propTip.y], 1, '#4f9a4a');
    p.circle(k.propTip.x, k.propTip.y, 5, '#8ee06a');
    p.glow(k.propTip.x, k.propTip.y, 18, '#b8ff7a', 0.7);
  },
};

// ---------------------------------------------------------------- JINX (jester trickster)
export const jinx: RigDef = {
  d: { torsoH: 26, torsoW: 18, headR: 11, uArm: 21, fArm: 20, armW: 7, thigh: 25, shin: 25, legW: 8, handR: 5, footL: 17 },
  prop: { len: 20, ang: 0.3, grip: 4 },
  idle: { aF: [0.7, 2.0], aB: [-0.3, 0.7], lean: 0.08, lF: [0.3, 0.5], lB: [-0.25, 0.4] },
  pal: { skin: '#fbeee0', main: '#d6298f', sub: '#ffd23a', accent: '#ffffff', dark: '#1a0f26', glow: '#ff7ad1' },
  armSwing: 0.45, foot: 'shoe',
  colors: { arm: '#ffd23a', leg: '#d6298f', hand: '#ffffff', foot: '#7a1a8a', torso: '#d6298f' },
  back(p, v) {
    const k = v.sk;
    const pts: V2[] = [];
    for (let i = 0; i < 6; i++) pts.push({ x: k.hip.x - 4 - i * 5, y: k.hip.y + 2 + wave(v, i, 2 + i, 0.14) - v.vy * i * 0.3 });
    p.limb(pts, 5, '#7a1a8a');
    p.circle(pts[5].x - 3, pts[5].y, 3.4, '#ffd23a');
  },
  torso(p) {
    p.blob([-7, 2, 7, 2, 9, -12, 8, -26, -8, -26, -9, -12], '#d6298f');
    p.dpoly([0, -22, 6, -14, 0, -6, -6, -14], '#ffd23a');
    p.dpoly([0, -18, 3, -14, 0, -10, -3, -14], '#1a0f26');
    p.dpoly([-9, -26, -4, -20, -9, -14], '#1a0f26');
    // ruff
    for (let i = -2; i <= 2; i++) p.circle(i * 3.4, -26, 3.4, i % 2 ? '#ffffff' : '#ffd23a');
    p.rrect(-9, -4, 18, 4, 1, '#1a0f26');
  },
  head(p, v) {
    const R = 11, f = clamp(-v.vy * 0.8, -6, 6);
    const hornA = [{ x: -R * 0.5, y: -R * 0.7 }, { x: -R * 1.5 + f * 0.3, y: -R * 1.6 + trail(v) * 0.15 }, { x: -R * 2.4 + trail(v) * 0.3, y: -R * 0.6 + wave(v, 2, 3, 0.15) + f }];
    const hornB = [{ x: R * 0.1, y: -R * 0.9 }, { x: R * 0.2 + f * 0.3, y: -R * 2.2 }, { x: -R * 0.5 + trail(v) * 0.2, y: -R * 2.4 + wave(v, 4, 3, 0.14) - f }];
    p.limb(hornA, 6, '#ffd23a'); p.limb(hornB, 6, '#d6298f');
    p.circle(hornA[2].x, hornA[2].y + 2, 3.3, '#fff0a0'); p.circle(hornB[2].x, hornB[2].y, 3.3, '#fff0a0');
    p.circle(0, 0, R, '#fbeee0');
    p.blob([-R, -1, -R * 0.4, -R * 0.9, R * 0.5, -R * 1.0, R * 0.1, -R * 0.2], '#d6298f');
    if (p.det) { p.c.save(); p.c.beginPath(); p.c.arc(0, 0, R - 0.5, 0, TAU); p.c.clip(); p.dpoly([R * 0.5, -R, R, -R, R, R, R * 0.5, R], '#1a0f26'); p.c.restore(); }
    eyes(p, v, R * 0.45, -R * 0.1, 2.2, { col: '#fff', pupil: '#d6298f', gap: 5 });
    p.c.beginPath(); p.c.arc(R * 0.2, R * 0.2, R * 0.55, 0.1, Math.PI - 0.1); p.c.strokeStyle = '#c00060'; p.c.lineWidth = 2; if (p.det) p.c.stroke();
    p.dot(R * 0.25, R * 0.55, 1.2, '#ff7ad1');
    p.dot(R * 0.15, -R * 1.0, 1.4, '#fff');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-7, 0, 14, 22, 2.5, '#ffffff');
      p.dpoly([-3, 5, 0, 10, -3, 15, -6, 10], '#d6298f');
      p.dot(-4, 3, 1.4, '#d6298f');
    });
    if (v.charge > 0 || v.atk) p.glow(k.propTip.x, k.propTip.y, 22, '#ff7ad1', 0.6);
  },
};

// ---------------------------------------------------------------- SOL (sun knight, longsword, halo)
export const sol: RigDef = {
  d: { torsoH: 30, torsoW: 22, headR: 10.5, uArm: 20, fArm: 19, armW: 9, thigh: 22, shin: 22, legW: 10, handR: 5.5, footL: 15 },
  prop: { len: 66, ang: 0, grip: 9 },
  idle: { aF: [0.7, 2.0], aB: [-0.3, 0.6], lean: 0.06 },
  pal: { skin: '#f0c9a0', main: '#f2f2ee', sub: '#ff7a2a', accent: '#f6c445', dark: '#4a2a1a', glow: '#ffd25a' },
  armSwing: 0.3, foot: 'boot',
  colors: { arm: '#f2f2ee', leg: '#ece6dc', hand: '#f6c445', foot: '#d9a62e', torso: '#f2f2ee' },
  back(p, v) {
    const k = v.sk;
    // sun halo behind the head
    p.at(k.head.x - 2, k.head.y - 1, v.t * 0.01, () => {
      for (let i = 0; i < 10; i++) p.at(0, 0, (i / 10) * TAU, () => p.poly([-3.4, -16, 3.4, -16, 0, -27], '#f6c445'));
      p.circle(0, 0, 16, '#ffb02e');
    });
    const o = trail(v) + wave(v, 0, 2, 0.08);
    p.blob([k.neck.x - 1, k.neck.y + 1, k.neck.x - 6 + o * 0.3, k.neck.y + 18, k.neck.x - 12 + o, k.hip.y + 22, k.neck.x + 2 + o * 0.6, k.hip.y + 26, k.neck.x + 5, k.neck.y + 16], '#ff7a2a');
    p.line([k.neck.x - 4, k.neck.y + 6, k.neck.x - 8 + o * 0.7, k.hip.y + 20], 1.5, '#c8501a');
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -30, -9, -30, -10, -14], '#f2f2ee');
    p.blob([-9, -10, 9, -10, 11, -17, 10, -30, -10, -30, -11, -17], '#f6c445');
    p.circle(3, -20, 4, '#ff7a2a'); p.dot(3, -20, 1.8, '#fff2a0');
    p.rrect(-10, -5, 20, 5, 1.5, '#ff7a2a');
    p.dpoly([-8, -2, 8, -2, 11, 13, -11, 13], 'rgba(255,122,42,0.0)');
  },
  head(p, v) {
    const R = 10.5;
    p.limb([{ x: -R * 0.6, y: -R * 0.3 }, { x: -R * 1.5 + trail(v) * 0.3, y: -R * 0.2 + wave(v, 1, 2) }, { x: -R * 2.3 + trail(v) * 0.5, y: R * 0.9 + wave(v, 3, 3) }], 6, '#f6c445');
    p.circle(0, 0, R, '#f0c9a0');
    p.blob([-R, 1, -R * 0.8, -R * 0.9, 0, -R * 1.2, R * 0.9, -R * 0.5, R * 0.3, -R * 0.4, -R * 0.2, -R * 0.1], '#f6c445');
    p.rrect(-R * 0.95, -R * 0.55, R * 1.95, 3.2, 1.5, '#ff7a2a');
    eyes(p, v, R * 0.42, R * 0.12, 2, { col: '#fff', pupil: '#b03a0a', gap: 5.5 });
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2.2, -4, 4.4, 13, 1.5, '#7a3a1a');
      p.rrect(-9, 8, 18, 4, 2, '#f6c445');
      p.poly([-3.4, 12, 3.4, 12, 3.4, 12 + k.propTip.x * 0 + 50, 0, 12 + 58, -3.4, 12 + 50], '#eef4ff');
      p.dpoly([-0.4, 14, 1.2, 14, 1.2, 60, -0.4, 66], 'rgba(255,200,120,0.9)');
      p.circle(0, -5, 3, '#f6c445');
      if (v.atk || v.buff) p.glow(0, 40, 36, '#ffb02e', 0.55);
    });
  },
};

// ---------------------------------------------------------------- DYNAMO (battery robot, charge gauge)
export const dynamo: RigDef = {
  d: { torsoH: 30, torsoW: 30, headR: 10, uArm: 19, fArm: 18, armW: 10, thigh: 20, shin: 20, legW: 11, handR: 7, footL: 17 },
  idle: { aF: [0.35, 0.8], aB: [-0.3, 0.8], lean: 0.04 },
  pal: { skin: '#b8c4d0', main: '#a9b6c4', sub: '#ffd23a', accent: '#5ef2ff', dark: '#26303c', glow: '#5ef2ff' },
  armSwing: 1, foot: 'block',
  colors: { arm: '#8d9bab', leg: '#7a8898', hand: '#ffd23a', foot: '#4a5666', torso: '#a9b6c4' },
  back(p, v) {
    const k = v.sk;
    p.at(k.hip.x, k.hip.y, k.lean, () => {
      p.rrect(-26, -32, 13, 26, 3, '#4a5666');
      p.dpoly([-24, -28, -15, -28, -15, -22, -24, -22], '#ffd23a');
      p.dpoly([-24, -16, -15, -16, -15, -10, -24, -10], '#ffd23a');
    });
    const ax = k.hip.x - 18, ay = k.hip.y - 38;
    p.limb([{ x: ax + 3, y: ay + 6 }, { x: ax - 3, y: ay - 6 }, { x: ax + 2, y: ay - 14 }], 2, '#6a7686');
    p.circle(ax + 2, ay - 16, 3.2, Math.sin(v.t * 0.15) > 0 ? '#ff5a4a' : '#ffd23a');
    if (v.gauge >= 2 && p.det) {
      p.c.strokeStyle = 'rgba(94,242,255,0.9)'; p.c.lineWidth = 1.6; p.c.beginPath();
      for (let i = 0; i < 2; i++) { let x = ax + 2, y = ay - 16; p.c.moveTo(x, y); for (let j = 0; j < 4; j++) { x += (Math.random() - 0.5) * 12; y -= 4 + Math.random() * 4; p.c.lineTo(x, y); } }
      p.c.stroke();
    }
  },
  torso(p, v) {
    p.rrect(-15, -30, 30, 33, 6, '#a9b6c4');
    p.rrect(-15, -9, 30, 8, 2, '#ffd23a');
    p.dpoly([-15, -9, -9, -9, -13, -1, -15, -1], '#26303c'); p.dpoly([-3, -9, 3, -9, -1, -1, -7, -1], '#26303c'); p.dpoly([9, -9, 15, -9, 15, -1, 5, -1], '#26303c');
    p.rrect(-12, -27, 24, 15, 3, '#26303c');
    for (let i = 0; i < 3; i++) {
      const on = i < v.gauge;
      p.dpoly([-10 + i * 8, -25, -4 + i * 8, -25, -4 + i * 8, -14, -10 + i * 8, -14], on ? (v.gauge >= 3 ? '#fff25a' : '#5ef2ff') : '#3a4a5a');
      if (on) p.glow(-7 + i * 8, -19.5, 12, '#5ef2ff', 0.7);
    }
    p.line([-13, -29, 13, -29], 1.5, 'rgba(255,255,255,0.5)');
  },
  head(p, v) {
    const R = 10;
    p.rrect(-R, -R * 0.95, R * 2, R * 1.9, 4, '#a9b6c4');
    p.rrect(-R * 0.15, -R * 0.55, R * 1.25, R * 0.9, 2, '#0a1a24');
    if (p.det) {
      p.c.fillStyle = v.hurt ? '#ff5a5a' : '#5ef2ff';
      if (v.hurt) { p.c.strokeStyle = '#ff5a5a'; p.c.lineWidth = 1.6; p.c.beginPath(); p.c.moveTo(1, -4); p.c.lineTo(5, 0); p.c.moveTo(5, -4); p.c.lineTo(1, 0); p.c.moveTo(7, -4); p.c.lineTo(10, 0); p.c.moveTo(10, -4); p.c.lineTo(7, 0); p.c.stroke(); }
      else if (v.blink) p.c.fillRect(1, -2, 9, 1.6);
      else { p.c.fillRect(1.5, -4, 3.4, 5); p.c.fillRect(6.6, -4, 3.4, 5); }
    }
    p.circle(-R, 0, 3.4, '#ffd23a');
    p.line([-R * 0.6, -R * 0.95, -R * 0.4, -R * 1.5], 1.8, '#6a7686');
    p.dot(-R * 0.4, -R * 1.55, 2, Math.sin(v.t * 0.2) > 0 ? '#5ef2ff' : '#2a6a7a');
    p.line([R * 0.2, R * 0.55, R * 0.9, R * 0.55], 1.4, '#26303c');
  },
  handFx(p, v) {
    const k = v.sk;
    p.dot(k.eF.x, k.eF.y, 3, '#26303c'); p.dot(k.kF.x, k.kF.y, 3.4, '#26303c'); p.dot(k.kB.x, k.kB.y, 3, '#26303c');
    p.line([k.hF.x + 4, k.hF.y - 3, k.hF.x + 8, k.hF.y - 1], 2.2, '#ffd23a');
    if (v.gauge >= 3 && p.det) p.glow(k.hF.x, k.hF.y, 20, '#5ef2ff', 0.7);
  },
};

// ---------------------------------------------------------------- MORROW (reaper ghost, scythe, tattered cloak)
export const morrow: RigDef = {
  d: { torsoH: 30, torsoW: 20, headR: 10, uArm: 21, fArm: 20, armW: 7, thigh: 22, shin: 22, legW: 8, handR: 4.5, footL: 10 },
  prop: { len: 80, ang: 0, grip: 26, two: true },
  idle: { aF: [0.55, 2.4], aB: [0.2, 2.5], lean: 0.1, lF: [0.1, 0.1], lB: [-0.1, 0.1] },
  pal: { skin: '#e9e6dc', main: '#1d1830', sub: '#6a3aa8', accent: '#5ef0d0', dark: '#0a0814', glow: '#5ef0d0' },
  armSwing: 0.2, foot: 'bare', hover: 9,
  colors: { arm: '#1d1830', leg: '#1d1830', hand: '#e9e6dc', foot: '#1d1830', torso: '#1d1830' },
  back(p, v) {
    if (p.halo) return;
    for (let i = 0; i < 3; i++) {
      const x = v.sk.hip.x - 14 - i * 9, y = v.sk.hip.y + 6 + wave(v, i * 2, 6, 0.1);
      p.glow(x, y, 12 - i * 2, '#5ef0d0', 0.45);
    }
  },
  legs(p, v) {
    const k = v.sk;
    const l = Math.min(k.fF.x, k.fB.x) - 8, rgt = Math.max(k.fF.x, k.fB.x) + 8, by = Math.max(k.fF.y, k.fB.y) + 3;
    const o = trail(v) * 0.5;
    const pts: number[] = [k.hip.x - 11, k.hip.y - 4, k.hip.x + 11, k.hip.y - 4, rgt + 6 + o, by - 8];
    for (let i = 5; i >= 0; i--) pts.push(l + (rgt - l) * (i / 5) + o + wave(v, i, 3, 0.1), by + (i % 2 ? 9 : 0) + wave(v, i * 2, 3, 0.13) + (v.grounded ? 0 : 3));
    pts.push(l - 6 + o, by - 8);
    p.poly(pts, '#1d1830');
    p.line([k.hip.x - 6, k.hip.y + 4, (l + rgt) / 2 + o, by + 2], 1.4, '#6a3aa8');
    p.line([k.hip.x + 6, k.hip.y + 4, (l + rgt) / 2 + 8 + o, by + 2], 1.2, '#2c2448');
  },
  torso(p, v) {
    p.blob([-10, 2, 10, 2, 12, -14, 10, -30, -10, -30, -12, -14], '#1d1830');
    p.line([-9, -24, 9, -24], 1.3, '#e9e6dc'); p.line([-8, -19, 8, -19], 1.3, '#e9e6dc'); p.line([-7, -14, 7, -14], 1.3, '#e9e6dc');
    p.line([0, -28, 0, -10], 1.3, '#e9e6dc');
    p.rrect(-11, -6, 22, 4, 1.5, '#6a3aa8');
    if (v.buff) p.glow(0, -16, 26, '#5ef0d0', 0.5);
  },
  head(p, v) {
    const R = 10;
    p.blob([-R * 1.6, R * 0.2, -R * 0.9, -R * 1.2, R * 0.2, -R * 1.5, R * 1.1, -R * 0.5, R * 1.0, R * 0.7, -R * 0.1, R * 1.3, -R * 1.0, R * 1.1], '#1d1830');
    p.poly([-R * 0.4, -R * 1.3, -R * 1.5 + trail(v) * 0.2, -R * 2.0, -R * 1.9 + trail(v) * 0.4, -R * 0.4], '#1d1830');
    p.circle(R * 0.25, R * 0.1, R * 0.72, '#e9e6dc');
    if (p.det) {
      p.dot(R * 0.45, -R * 0.05, 2.4, v.hurt ? '#ff5a7a' : '#5ef0d0'); p.dot(-R * 0.1, -R * 0.05, 2.4, v.hurt ? '#ff5a7a' : '#5ef0d0');
      p.glow(R * 0.2, -R * 0.05, 14, '#5ef0d0', 0.5);
      p.line([R * 0.15, R * 0.5, R * 0.75, R * 0.5], 1.4, '#1d1830');
      for (let i = 0; i < 4; i++) p.line([R * 0.2 + i * 2.2, R * 0.38, R * 0.2 + i * 2.2, R * 0.62], 1, '#1d1830');
      p.dpoly([R * 0.7, R * 0.15, R * 0.95, R * 0.3, R * 0.65, R * 0.35], '#1d1830');
    }
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 4.2, '#3a2a4a');
    along(p, k.propTip, k.propAng, () => {
      p.blob([0, -4, 12, -10, 28, -6, 42, 10, 30, 6, 14, 3, 0, 8], '#cfd6e6');
      p.dpoly([4, -3, 14, -7, 28, -3, 40, 9, 28, 3, 14, 0], '#8fa0c0');
      p.circle(0, 0, 3.4, '#6a3aa8');
      p.glow(24, 4, 30, '#5ef0d0', v.atk ? 0.7 : 0.35);
    });
  },
};

// ---------------------------------------------------------------- CINDER (dragon-kin, wings, flame tail)
export const cinder: RigDef = {
  d: { torsoH: 26, torsoW: 24, headR: 12, uArm: 15, fArm: 14, armW: 8, thigh: 19, shin: 19, legW: 10, handR: 5, footL: 17 },
  idle: { aF: [0.4, 0.7], aB: [-0.2, 0.7], lean: 0.2, lF: [0.35, 0.6], lB: [-0.25, 0.5] },
  pal: { skin: '#f08a2a', main: '#e5601f', sub: '#ffe9b8', accent: '#ffd23a', dark: '#5a1a0a', glow: '#ff9a3a' },
  armSwing: 0.8, foot: 'claw',
  colors: { arm: '#e5601f', leg: '#d2521a', hand: '#f08a2a', foot: '#f08a2a', torso: '#e5601f' },
  back(p, v) {
    const k = v.sk;
    // wings
    const flap = Math.sin(v.t * (v.grounded ? 0.07 : 0.32)) * 0.35 + (v.grounded ? 0 : -0.25) + (v.state === 'attack' ? -0.2 : 0);
    const rx = k.neck.x - 5, ry = k.neck.y + 8;
    const tips: V2[] = [];
    for (let i = 0; i < 3; i++) { const a = 0.55 + flap + i * 0.55; tips.push({ x: rx - Math.cos(a) * (34 - i * 5), y: ry - Math.sin(a) * (40 - i * 8) + i * 7 }); }
    p.poly([rx, ry, tips[0].x, tips[0].y, (tips[0].x + tips[1].x) / 2 + 3, (tips[0].y + tips[1].y) / 2 + 7, tips[1].x, tips[1].y, (tips[1].x + tips[2].x) / 2 + 3, (tips[1].y + tips[2].y) / 2 + 6, tips[2].x, tips[2].y], '#b8321f');
    for (const t of tips) p.line([rx, ry, t.x, t.y], 2, '#7a1f10');
    // tail
    const pts: V2[] = [];
    for (let i = 0; i < 8; i++) pts.push({ x: k.hip.x - 4 - i * 6.5 + trail(v) * i * 0.04, y: k.hip.y + 5 + i * 1.3 + wave(v, i * 0.6, 1 + i * 0.7, 0.1) - v.vy * i * 0.2 });
    for (let i = 0; i < 8; i++) p.circle(pts[i].x, pts[i].y, 7 - i * 0.65, i % 2 ? '#d2521a' : '#e5601f');
    const tp = pts[7];
    if (p.det) {
      p.glow(tp.x - 4, tp.y - 2, 22, '#ff9a3a', 0.8);
      p.dpoly([tp.x - 2, tp.y + 3, tp.x - 8, tp.y - 2 + wave(v, 1, 2, 0.4), tp.x - 3, tp.y - 12 + wave(v, 2, 3, 0.5), tp.x + 3, tp.y - 2], '#ffd23a');
    }
  },
  torso(p) {
    p.blob([-9, 2, 9, 2, 12, -12, 10, -26, -10, -26, -12, -12], '#e5601f');
    p.blob([0, 0, 8, 0, 10, -12, 8, -25, 1, -25], '#ffe9b8');
    for (let i = 0; i < 5; i++) p.line([0, -3 - i * 4.6, 9, -3 - i * 4.6], 1.2, '#d9a86a');
    for (let i = 0; i < 4; i++) p.poly([-10 + i * 0.3, -4 - i * 6, -17, -8 - i * 6, -10 + i * 0.3, -10 - i * 6], '#8a2a14');
  },
  head(p, v) {
    const R = 12;
    p.poly([-R * 0.4, -R * 0.8, -R * 1.1, -R * 1.9, -R * 1.9, -R * 1.7, -R * 0.9, -R * 0.2], '#fff0c0');
    p.poly([R * 0.1, -R * 0.9, -R * 0.4, -R * 2.0, -R * 1.2, -R * 2.1, -R * 0.5, -R * 0.6], '#fff0c0');
    p.circle(0, 0, R, '#f08a2a');
    p.ell(R * 0.85, R * 0.3, R * 0.85, R * 0.5, 0, '#f6993a');
    p.dot(R * 1.35, R * 0.15, 1.4, '#5a1a0a');
    if (v.atk) { p.dpoly([R * 0.5, R * 0.45, R * 1.65, R * 0.6, R * 1.4, R * 0.95, R * 0.5, R * 0.9], '#5a1a0a'); p.glow(R * 1.6, R * 0.7, 18, '#ffb347', 0.9); }
    else p.line([R * 0.4, R * 0.7, R * 1.6, R * 0.55], 1.6, '#5a1a0a');
    p.dpoly([R * 1.0, R * 0.55, R * 1.15, R * 0.8, R * 1.3, R * 0.55], '#fff');
    eyes(p, v, R * 0.5, -R * 0.15, 2.7, { col: '#ffe14a', pupil: '#5a1a0a', two: false });
    p.dpoly([-R * 0.2, -R * 0.95, R * 0.2, -R * 0.95, 0, -R * 1.4], '#fff0c0');
  },
};

// ---------------------------------------------------------------- FROST (ice skater, crystal blade)
export const frost: RigDef = {
  d: { torsoH: 28, torsoW: 18, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 22, shin: 22, legW: 8, handR: 4.5, footL: 14 },
  prop: { len: 48, ang: 0, grip: 8 },
  idle: { aF: [0.7, 1.9], aB: [-0.2, 0.5], lean: 0.08 },
  pal: { skin: '#e8f0f8', main: '#bfe4ff', sub: '#3a7ca8', accent: '#ffffff', dark: '#1a3a5a', glow: '#9fdcff' },
  armSwing: 0.35, foot: 'shoe',
  colors: { arm: '#bfe4ff', leg: '#8fc4e8', hand: '#e8f0f8', foot: '#3a7ca8', torso: '#bfe4ff' },
  back(p, v) {
    const k = v.sk;
    for (let i = 0; i < 3; i++) {
      const a = v.t * 0.03 + i * 2.1, x = k.neck.x - 14 + Math.cos(a) * 12, y = k.neck.y + 6 + Math.sin(a) * 16;
      p.poly([x, y - 7, x + 4, y, x, y + 7, x - 4, y], '#9fdcff');
    }
    const o = trail(v) + wave(v, 0, 2, 0.1);
    p.blob([k.neck.x - 1, k.neck.y + 2, k.neck.x - 7 + o * 0.3, k.neck.y + 18, k.neck.x - 13 + o, k.hip.y + 24, k.neck.x + 1 + o * 0.6, k.hip.y + 26, k.neck.x + 5, k.neck.y + 16], '#3a7ca8');
  },
  torso(p) {
    p.blob([-7, 2, 7, 2, 9, -13, 8, -28, -8, -28, -9, -13], '#bfe4ff');
    p.rrect(-9, -28, 18, 5, 2, '#ffffff');
    p.rrect(-8, -6, 16, 5, 1.5, '#3a7ca8');
    p.line([0, -24, 0, -8], 1.6, '#3a7ca8');
    p.dot(0, -18, 2.4, '#9fdcff');
  },
  head(p, v) {
    const R = 10;
    p.blob([-R, 2, -R * 1.1, -R * 0.8, 0, -R * 1.5, R * 1.1, -R * 0.8, R, 2, R * 0.4, -R * 0.2, -R * 0.4, -R * 0.2], '#3a7ca8');
    p.circle(0, 0, R * 0.82, '#e8f0f8');
    eyes(p, v, R * 0.35, R * 0.05, 1.9, { col: '#fff', pupil: '#2a6a9a', gap: 5 });
    p.line([-R * 0.5, R * 0.5, R * 0.5, R * 0.5], 1.4, '#8fc4e8');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2, -3, 4, 11, 1.5, '#3a7ca8');
      p.poly([-6, 8, 6, 8, 4, 12, -4, 12], '#9fdcff');
      p.poly([-3.2, 12, 3.2, 12, 2.4, 48, 0, 56, -2.4, 48], '#dff2ff');
      p.dpoly([-0.6, 14, 1, 14, 0.8, 50, -0.6, 50], 'rgba(120,200,255,0.9)');
      if (v.atk || v.buff) p.glow(0, 36, 30, '#9fdcff', 0.6);
    });
  },
};

// ---------------------------------------------------------------- VEX (hex witch, orb staff)
export const vex: RigDef = {
  d: { torsoH: 26, torsoW: 17, headR: 10, uArm: 17, fArm: 16, armW: 6.5, thigh: 20, shin: 20, legW: 7.5, handR: 4.5, footL: 12 },
  prop: { len: 56, ang: 0, grip: 8, two: true },
  idle: { aF: [0.6, 1.8], aB: [0.4, 2.0], lean: 0.05 },
  pal: { skin: '#e8d8c0', main: '#3a2a5a', sub: '#8f5fe8', accent: '#7bc950', dark: '#1a1030', glow: '#b8ff7a' },
  armSwing: 0.2, foot: 'bare',
  colors: { arm: '#3a2a5a', leg: '#2a1c46', hand: '#e8d8c0', foot: '#e8d8c0', torso: '#3a2a5a' },
  back(p, v) {
    const k = v.sk;
    const a = v.t * 0.05, x = k.neck.x - 18 + Math.cos(a) * 6, y = k.neck.y - 4 + Math.sin(a) * 8;
    p.circle(x, y, 5, '#7bc950'); p.glow(x, y, 16, '#b8ff7a', 0.7);
    const o = trail(v) + wave(v, 0, 3, 0.09);
    p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 10 + o * 0.4, k.neck.y + 20, k.neck.x - 16 + o, k.hip.y + 30, k.neck.x - 4 + o * 0.7, k.hip.y + 32, k.neck.x + 4, k.neck.y + 18], '#2a1c46');
  },
  torso(p) {
    p.blob([-7, 2, 7, 2, 9, -12, 8, -26, -8, -26, -9, -12], '#3a2a5a');
    p.poly([-8, -2, 8, -2, 12, 16, -12, 16], '#2a1c46');
    p.rrect(-8, -8, 16, 4, 1.5, '#7bc950');
    p.dot(0, -16, 2.6, '#8f5fe8');
  },
  head(p, v) {
    const R = 10;
    p.circle(0, 0, R * 0.85, '#e8d8c0');
    eyes(p, v, R * 0.35, R * 0.05, 1.9, { col: '#d8ffb0', pupil: '#2a5a1a', gap: 5 });
    // witch hat
    p.poly([-R * 1.7, -R * 0.5, R * 1.7, -R * 0.5, R * 0.9, -R * 0.9, -R * 0.9, -R * 0.9], '#2a1c46');
    p.poly([-R * 0.9, -R * 0.8, R * 0.9, -R * 0.8, R * 0.2, -R * 2.6, -R * 0.5, -R * 2.2], '#3a2a5a');
    p.rrect(-R * 0.9, -R * 1.0, R * 1.8, 3, 1, '#7bc950');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2, -4, 4, 52, 1.5, '#5a3a2a');
      p.circle(0, 56, 7, '#8f5fe8'); p.glow(0, 56, 20, '#b8ff7a', v.atk ? 0.9 : 0.5);
      p.dot(0, 56, 3, '#d8ffb0');
    });
  },
};

// ---------------------------------------------------------------- PIPER (bard, lute)
export const piper: RigDef = {
  d: { torsoH: 27, torsoW: 19, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 21, shin: 21, legW: 8, handR: 5, footL: 14 },
  prop: { len: 40, ang: 0.5, grip: 8, two: true },
  idle: { aF: [0.8, 1.6], aB: [0.5, 1.9], lean: 0.06 },
  pal: { skin: '#f0c9a0', main: '#2a6a4a', sub: '#ffde59', accent: '#e86b5a', dark: '#1a3a2a', glow: '#ffe89a' },
  armSwing: 0.3, foot: 'shoe',
  colors: { arm: '#2a6a4a', leg: '#3a5a3a', hand: '#f0c9a0', foot: '#5a3a2a', torso: '#2a6a4a' },
  back(p, v) {
    const k = v.sk, o = trail(v) + wave(v, 0, 2, 0.1);
    p.blob([k.neck.x - 1, k.neck.y + 2, k.neck.x - 8 + o * 0.3, k.neck.y + 18, k.neck.x - 14 + o, k.hip.y + 24, k.neck.x + o * 0.6, k.hip.y + 26, k.neck.x + 5, k.neck.y + 16], '#e86b5a');
    if (v.atk) for (let i = 0; i < 3; i++) { const x = k.neck.x + 14 + i * 8, y = k.neck.y - 10 - i * 9 + wave(v, i, 3, 0.2); p.dot(x, y, 2.4, '#ffde59'); p.line([x + 2, y, x + 2, y - 8], 1.6, '#ffde59'); }
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -13, 9, -27, -9, -27, -10, -13], '#2a6a4a');
    p.rrect(-9, -7, 18, 5, 1.5, '#5a3a2a'); p.rrect(-2, -8, 4, 7, 1, '#ffde59');
    p.line([-6, -24, 6, -12], 1.6, '#ffde59');
  },
  head(p, v) {
    const R = 10;
    p.circle(0, 0, R, '#f0c9a0');
    p.blob([-R, -R * 0.2, -R * 0.8, -R * 1.1, R * 0.6, -R * 1.2, R * 1.1, -R * 0.4, R * 0.4, -R * 0.5, -R * 0.3, -R * 0.4], '#2a6a4a');
    p.poly([R * 0.2, -R * 1.1, R * 1.4, -R * 2.0, R * 0.9, -R * 0.9], '#e86b5a');
    eyes(p, v, R * 0.4, R * 0.15, 2, { col: '#fff', pupil: '#3a5a2a', gap: 5.5 });
    p.line([R * 0.1, R * 0.6, R * 0.7, R * 0.55], 1.4, '#b0785a');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2.4, -2, 4.8, 26, 1.5, '#5a3a2a');
      p.ell(0, 34, 12, 15, 0, '#b8743a');
      p.ell(0, 34, 8, 11, 0, '#d9a86a');
      p.dot(0, 34, 3.4, '#3a2410');
      for (let i = -1; i <= 1; i++) p.line([i * 2.4, 2, i * 2.4, 44], 0.8, '#ffe89a');
      if (v.atk) p.glow(0, 34, 26, '#ffe89a', 0.6);
    });
  },
};

// ---------------------------------------------------------------- TALON (hawk knight, spear)
export const talon: RigDef = {
  d: { torsoH: 30, torsoW: 22, headR: 11, uArm: 19, fArm: 18, armW: 9, thigh: 21, shin: 21, legW: 10, handR: 5.5, footL: 16 },
  prop: { len: 62, ang: 0, grip: 9 },
  idle: { aF: [0.7, 1.9], aB: [-0.3, 0.6], lean: 0.07 },
  pal: { skin: '#d9b088', main: '#8a5a2a', sub: '#b8743a', accent: '#f0e0c0', dark: '#3a2410', glow: '#ffd27a' },
  armSwing: 0.25, foot: 'claw',
  colors: { arm: '#8a5a2a', leg: '#6a4a2a', hand: '#d9b088', foot: '#c89a5a', torso: '#8a5a2a' },
  back(p, v) {
    const k = v.sk, flap = wave(v, 0, 4, 0.12) + (v.grounded ? 0 : 6);
    for (const s of [-1, 1]) {
      p.blob([k.neck.x - 2, k.neck.y + 4, k.neck.x - 16 + s * 2, k.neck.y - 6 - flap, k.neck.x - 30 + s * 4, k.neck.y + 2 - flap * 0.5, k.neck.x - 20, k.neck.y + 18, k.neck.x - 6, k.neck.y + 16], s < 0 ? '#6a4a2a' : '#b8743a');
      p.line([k.neck.x - 8, k.neck.y + 6, k.neck.x - 24 + s * 3, k.neck.y + 2 - flap * 0.5], 1.4, '#3a2410');
    }
  },
  torso(p) {
    p.blob([-9, 2, 9, 2, 11, -14, 10, -30, -10, -30, -11, -14], '#8a5a2a');
    p.blob([-10, -12, 10, -12, 12, -20, 10, -30, -10, -30, -12, -20], '#b8743a');
    p.poly([-4, -26, 4, -26, 6, -16, 0, -12, -6, -16], '#f0e0c0');
    p.rrect(-10, -5, 20, 5, 1.5, '#3a2410');
  },
  head(p, v) {
    const R = 11;
    p.circle(0, 0, R, '#b8743a');
    p.poly([R * 0.5, -R * 0.1, R * 1.9, R * 0.25, R * 0.5, R * 0.6], '#f0c040');
    p.poly([-R * 0.2, -R * 0.9, R * 0.7, -R * 1.5, R * 0.9, -R * 0.5], '#f0e0c0');
    eyes(p, v, R * 0.3, -R * 0.1, 2.2, { col: '#ffe14a', pupil: '#3a2410', two: false });
    p.line([-R * 0.6, -R * 0.5, R * 0.2, -R * 0.7], 1.6, '#3a2410');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2, -4, 4, 50, 1.5, '#5a3a2a');
      p.poly([-5, 48, 5, 48, 0, 66], '#e8e2d0');
      p.rrect(-6, 44, 12, 5, 1.5, '#f0c040');
      if (v.atk || v.buff) p.glow(0, 56, 26, '#ffd27a', 0.55);
    });
  },
};

// ---------------------------------------------------------------- TALOS (bronze automaton, piston fists)
export const talos: RigDef = {
  d: { torsoH: 38, torsoW: 40, headR: 9, uArm: 22, fArm: 20, armW: 16, thigh: 20, shin: 18, legW: 17, handR: 11, footL: 20 },
  idle: { aF: [0.5, 1.6], aB: [0.4, 1.7], lean: 0.04 },
  pal: { skin: '#c89850', main: '#b08040', sub: '#7a5a28', accent: '#ffd24a', dark: '#3a2a14', glow: '#ff9a3a' },
  armSwing: 0.15, foot: 'block',
  colors: { arm: '#a07838', leg: '#7a5a28', hand: '#c89850', foot: '#4a3618', torso: '#b08040' },
  back(p, v) {
    const k = v.sk;
    for (const s of [-1, 1]) { p.rrect(k.neck.x - 6 + s * 12, k.neck.y + 2, 7, 20, 2, '#5a4020'); p.dot(k.neck.x - 2 + s * 12, k.neck.y + 2, 2.5, v.buff ? '#ff9a3a' : '#7a5a28'); }
    if (v.buff) p.glow(k.hip.x, k.hip.y - 20, 40, '#ff9a3a', 0.4);
  },
  torso(p, v) {
    p.blob([-18, 2, 18, 2, 22, -20, 18, -38, -18, -38, -22, -20], '#b08040');
    p.dpoly([-14, -34, 8, -34, 14, -22, -8, -20], 'rgba(255,255,255,0.22)');
    p.rrect(-20, -8, 40, 9, 2, '#7a5a28');
    p.circle(0, -22, 8, '#3a2a14'); p.circle(0, -22, 5, v.buff || v.atk ? '#ffd24a' : '#ff9a3a');
    if (v.atk || v.buff) p.glow(0, -22, 22, '#ff9a3a', 0.6);
    for (const s of [-1, 1]) { p.dot(s * 14, -30, 2, '#5a4020'); p.dot(s * 15, -12, 2, '#5a4020'); }
    p.line([-16, -16, 16, -16], 1.5, '#7a5a28');
  },
  head(p, v) {
    const R = 9;
    p.rrect(-R, -R, R * 2, R * 2, 3, '#a07838');
    p.rrect(-R * 0.7, -2, R * 1.5, 4, 1.5, '#1b1408');
    p.line([-R * 0.5, 0, R * 0.6, 0], 2, v.hurt ? '#ff7a7a' : '#ffd24a');
    p.rrect(-R * 0.3, -R - 4, R * 0.6, 5, 1, '#7a5a28');
    p.dpoly([-R, R * 0.4, R * 0.3, R * 0.6, 0, R, -R * 0.6, R], 'rgba(0,0,0,0.2)');
  },
  front(p, v) {
    const k = v.sk;
    for (const s of [k.sB, k.sF]) { p.circle(s.x, s.y - 1, 13, '#c89850'); p.dot(s.x, s.y - 1, 6, '#7a5a28'); p.dot(s.x, s.y - 1, 3, '#ffd24a'); }
  },
  handFx(p, v) { if (v.atk || v.buff) p.glow(v.sk.hF.x, v.sk.hF.y, 20, '#ff9a3a', 0.6); },
};

// ---------------------------------------------------------------- SERAPH (light angel, wings + spear)
export const seraph: RigDef = {
  d: { torsoH: 28, torsoW: 18, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 22, shin: 22, legW: 8, handR: 4.5, footL: 13 },
  prop: { len: 60, ang: 0, grip: 8 },
  idle: { aF: [0.6, 1.9], aB: [-0.2, 0.5], lean: 0.05 },
  pal: { skin: '#f6e2c8', main: '#f4f0ff', sub: '#ffd86a', accent: '#ffffff', dark: '#8a7ab0', glow: '#ffe9a0' },
  armSwing: 0.3, foot: 'bare',
  colors: { arm: '#f4f0ff', leg: '#e8e0f4', hand: '#f6e2c8', foot: '#ffd86a', torso: '#f4f0ff' },
  back(p, v) {
    const k = v.sk, flap = wave(v, 0, 5, 0.14) + (v.grounded ? 0 : 8);
    for (const s of [-1, 1]) {
      p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 14 + s * 3, k.neck.y - 10 - flap, k.neck.x - 34 + s * 6, k.neck.y - 2 - flap, k.neck.x - 26, k.neck.y + 16, k.neck.x - 8, k.neck.y + 16], s < 0 ? '#e8e0f4' : '#ffffff');
      p.line([k.neck.x - 8, k.neck.y + 4, k.neck.x - 28 + s * 4, k.neck.y - flap * 0.5], 1.4, '#ffd86a');
    }
  },
  torso(p) {
    p.blob([-7, 2, 7, 2, 9, -13, 8, -28, -8, -28, -9, -13], '#f4f0ff');
    p.rrect(-9, -28, 18, 5, 2, '#ffd86a');
    p.rrect(-8, -6, 16, 5, 1.5, '#ffd86a');
    p.poly([-3, -24, 3, -24, 4, -10, 0, -6, -4, -10], '#ffe9a0');
    p.dot(0, -18, 2, '#fff');
  },
  head(p, v) {
    const R = 10;
    p.circle(0, 0, R, '#f6e2c8');
    p.blob([-R, -2, -R * 0.8, -R, R * 0.5, -R * 1.1, R, -R * 0.3, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.3], '#ffd86a');
    eyes(p, v, R * 0.38, R * 0.1, 2, { col: '#fff', pupil: '#c89a3a', gap: 6 });
    if (p.det) { p.c.save(); p.c.strokeStyle = '#ffe9a0'; p.c.lineWidth = 2.4; p.c.beginPath(); p.c.ellipse(0, -R - 7, R * 0.8, R * 0.28, 0, 0, TAU); p.c.stroke(); p.c.restore(); }
    p.glow(0, -R - 7, 14, '#ffe9a0', 0.5);
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-1.6, -4, 3.2, 50, 1.2, '#ffd86a');
      p.poly([-5, 48, 5, 48, 0, 64], '#fffbe0');
      p.poly([-2.4, 50, 2.4, 50, 0, 60], '#ffe9a0');
      if (v.atk || v.buff) p.glow(0, 56, 26, '#ffe9a0', 0.6);
    });
  },
};

// ---------------------------------------------------------------- SKAR (mantis assassin, blade arms)
export const skar: RigDef = {
  d: { torsoH: 26, torsoW: 16, headR: 9, uArm: 18, fArm: 18, armW: 6, thigh: 24, shin: 24, legW: 7, handR: 4, footL: 13 },
  prop: { len: 30, ang: 0, grip: 2 },
  idle: { aF: [0.9, 2.0], aB: [0.5, 2.1], lean: 0.18, lF: [0.4, 0.6], lB: [-0.3, 0.6] },
  pal: { skin: '#c8ff6a', main: '#3a8a4a', sub: '#1f4a28', accent: '#c8ff6a', dark: '#0e2414', glow: '#a0ff5a' },
  armSwing: 0.45, foot: 'claw',
  colors: { arm: '#3a8a4a', leg: '#2a6a38', hand: '#c8ff6a', foot: '#1f4a28', torso: '#3a8a4a' },
  back(p, v) {
    const k = v.sk;
    p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 10, k.neck.y + 16, k.neck.x - 6 + trail(v) * 0.3, k.hip.y + 22, k.neck.x + 2, k.hip.y + 8, k.neck.x + 3, k.neck.y + 8], '#1f4a28');
    p.line([k.neck.x - 4, k.neck.y + 6, k.neck.x - 6, k.hip.y + 16], 1.3, '#0e2414');
    const a = k.fBa, bx = k.hB.x + Math.sin(a) * 24, by = k.hB.y + Math.cos(a) * 24;
    p.limb([k.hB, { x: bx, y: by }], 3, '#c8ff6a');
  },
  torso(p) {
    p.blob([-6, 2, 6, 2, 8, -12, 7, -26, -7, -26, -8, -12], '#3a8a4a');
    p.dpoly([-6, -24, 0, -24, 4, -8, -2, -8], '#c8ff6a');
    p.line([-7, -18, 7, -18], 1.4, '#1f4a28'); p.line([-7, -12, 7, -12], 1.4, '#1f4a28');
    p.rrect(-8, -5, 16, 4, 1, '#1f4a28');
  },
  head(p, v) {
    const R = 9;
    p.limb([{ x: -R * 0.2, y: -R * 0.8 }, { x: -R * 0.6 + trail(v) * 0.2, y: -R * 1.8 + wave(v, 1, 2) }, { x: -R * 1.1, y: -R * 2.2 + wave(v, 2, 3) }], 1.6, '#c8ff6a');
    p.poly([-R * 0.7, -R * 0.4, R * 0.9, -R * 0.6, R * 0.6, R * 0.7, -R * 0.5, R * 0.6], '#3a8a4a');
    eyes(p, v, R * 0.3, -R * 0.05, 2.6, { col: '#e8ffb0', pupil: '#0e2414', gap: 6 });
    p.line([R * 0.2, R * 0.5, R * 0.7, R * 0.3], 1.4, '#0e2414');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.poly([-2, 0, 2, 0, 3, 18, 0, 32, -3, 18], '#e8ffd0');
      p.line([0, 2, 0, 28], 1.2, '#a0ff5a');
      for (let i = 0; i < 4; i++) p.line([2, 6 + i * 6, 5, 8 + i * 6], 1, '#c8ff6a');
      if (v.atk) p.glow(0, 24, 20, '#a0ff5a', 0.5);
    });
  },
};

// ---------------------------------------------------------------- RUNA (rune trapper, hooded mystic)
export const runa: RigDef = {
  d: { torsoH: 28, torsoW: 20, headR: 10, uArm: 17, fArm: 16, armW: 8, thigh: 21, shin: 21, legW: 9, handR: 5, footL: 13 },
  prop: { len: 70, ang: 0, grip: 22 },
  idle: { aF: [0.45, 2.4], aB: [-0.2, 0.5], lean: 0.03 },
  pal: { skin: '#e8c8d8', main: '#5a3a8a', sub: '#2a1a4a', accent: '#ff6ad0', dark: '#160a2a', glow: '#ff8ae0' },
  armSwing: 0.3, foot: 'shoe',
  colors: { arm: '#5a3a8a', leg: '#3a2464', hand: '#e8c8d8', foot: '#2a1a4a', torso: '#5a3a8a' },
  back(p, v) {
    if (p.halo) return;
    const k = v.sk;
    for (let i = 0; i < 4; i++) {
      const a = v.t * 0.04 + i * (TAU / 4), x = k.hip.x + Math.cos(a) * 30, y = k.hip.y - 24 + Math.sin(a) * 10;
      p.glow(x, y, 12, '#ff8ae0', 0.7);
      p.c.save(); p.c.translate(x, y); p.c.rotate(a); p.c.strokeStyle = '#ffd0f0'; p.c.lineWidth = 1.6; p.c.strokeRect(-3, -3, 6, 6); p.c.restore();
    }
  },
  torso(p) {
    p.blob([-9, 2, 9, 2, 11, -12, 9, -28, -9, -28, -11, -12], '#5a3a8a');
    p.rrect(-11, -6, 22, 5, 2, '#ff6ad0');
    p.poly([-3, -26, 3, -26, 5, -10, 0, -6, -5, -10], '#2a1a4a');
    p.dot(0, -18, 2, '#ff8ae0'); p.dot(-4, -12, 1.4, '#ffd0f0'); p.dot(4, -14, 1.4, '#ffd0f0');
  },
  front(p, v) {
    const k = v.sk, by = Math.max(k.fF.y, k.fB.y) - 3, cx = (k.fF.x + k.fB.x) / 2 * 0.5, off = trail(v) * 0.25;
    p.blob([k.hip.x - 12, k.hip.y - 6, k.hip.x + 12, k.hip.y - 6, cx + 20 + off, by, cx - 18 + off, by + 1], '#3a2464');
    p.line([cx - 17 + off, by - 1, cx + 19 + off, by - 1], 2, '#ff6ad0');
  },
  head(p, v) {
    const R = 10;
    p.blob([-R * 1.1, R * 0.4, -R * 1.2, -R * 0.6, 0, -R * 1.6, R * 1.2, -R * 0.6, R * 1.1, R * 0.4, R * 0.4, R * 0.2, -R * 0.4, R * 0.2], '#2a1a4a');
    p.circle(0, R * 0.1, R * 0.7, '#160a2a');
    eyes(p, v, R * 0.3, R * 0.1, 1.9, { col: '#ff8ae0', pupil: '#ffd0f0', gap: 5 });
    p.dot(0, -R * 1.2, 2, '#ff6ad0');
  },
  weapon(p, v) {
    const k = v.sk;
    p.limb([k.propBase, k.propTip], 4, '#3a2464');
    along(p, k.propTip, k.propAng, () => {
      p.circle(0, 0, 7, '#2a1a4a'); p.circle(0, 0, 4.5, v.atk || v.buff ? '#ff8ae0' : '#ff6ad0');
      if (p.det) { p.c.save(); p.c.strokeStyle = '#ffd0f0'; p.c.lineWidth = 1.4; p.c.beginPath(); p.c.arc(0, 0, 9, 0, TAU); p.c.stroke(); p.c.restore(); }
      if (v.atk || v.buff) p.glow(0, 0, 24, '#ff8ae0', 0.6);
    });
  },
};

// ---------------------------------------------------------------- NERIDA (tidecaller, trident duelist)
export const nerida: RigDef = {
  d: { torsoH: 27, torsoW: 17, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 23, shin: 23, legW: 8, handR: 4.5, footL: 12 },
  prop: { len: 64, ang: 0, grip: 8 },
  idle: { aF: [0.6, 1.9], aB: [-0.2, 0.5], lean: 0.06 },
  pal: { skin: '#e8c8a8', main: '#1f7a8a', sub: '#2bc4d4', accent: '#bff4ff', dark: '#0e3a4a', glow: '#7af0ff' },
  armSwing: 0.3, foot: 'bare',
  colors: { arm: '#1f7a8a', leg: '#17606e', hand: '#e8c8a8', foot: '#bff4ff', torso: '#1f7a8a' },
  back(p, v) {
    const k = v.sk, o = trail(v) + wave(v, 0, 2, 0.09);
    // flowing sea-green hair
    p.limb([{ x: k.neck.x - 2, y: k.neck.y - 6 }, { x: k.neck.x - 10 + o * 0.4, y: k.neck.y + 10 }, { x: k.neck.x - 16 + o, y: k.hip.y + 18 + wave(v, 2, 3) }], 7, '#2bc4d4');
    p.line([k.neck.x - 4, k.neck.y - 2, k.neck.x - 12 + o * 0.7, k.hip.y + 12], 1.6, '#bff4ff');
    // water ribbon trailing the rear hand
    const a = k.fBa, bx = k.hB.x + Math.sin(a) * 16, by = k.hB.y + Math.cos(a) * 16;
    p.limb([k.hB, { x: bx, y: by }, { x: bx - 6 + wave(v, 3, 4), y: by + 10 }], 3, '#7af0ff');
  },
  torso(p) {
    p.blob([-7, 2, 7, 2, 9, -13, 8, -27, -8, -27, -9, -13], '#1f7a8a');
    p.dpoly([-7, -25, -1, -25, 7, -6, 2, -6], '#bff4ff');
    p.rrect(-9, -5, 18, 5, 1.5, '#2bc4d4');
    p.poly([-9, -4, 9, -4, 13, 12, -13, 12], '#17606e');
    p.line([-12, 10, 12, 10], 1.6, '#7af0ff');
  },
  head(p, v) {
    const R = 10;
    p.circle(0, 0, R, '#e8c8a8');
    p.blob([-R, 0, -R * 0.9, -R * 0.9, 0, -R * 1.25, R * 0.95, -R * 0.5, R * 0.3, -R * 0.35, -R * 0.2, -R * 0.1], '#2bc4d4');
    p.rrect(-R * 0.9, -R * 0.62, R * 1.9, 3, 1.5, '#bff4ff');
    p.dot(R * 0.1, -R * 0.62, 1.8, '#7af0ff');
    eyes(p, v, R * 0.4, R * 0.12, 2, { col: '#fff', pupil: '#0e3a4a', gap: 5.4 });
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.limb([{ x: 0, y: -4 }, { x: 0, y: 40 }], 4, '#17606e');
      p.rrect(-9, 38, 18, 4, 2, '#2bc4d4');
      for (const dx of [-7, 0, 7]) p.poly([dx - 2, 40, dx + 2, 40, dx + 1, 58, dx - 1, 58], '#bff4ff');
      p.dot(0, 36, 2.4, '#7af0ff');
      if (v.atk || v.buff) p.glow(0, 50, 26, '#7af0ff', 0.55);
    });
  },
};

// ---------------------------------------------------------------- KAIRO (iron monk, palm brawler)
export const kairo: RigDef = {
  d: { torsoH: 30, torsoW: 24, headR: 11, uArm: 20, fArm: 18, armW: 11, thigh: 21, shin: 21, legW: 11, handR: 7, footL: 15 },
  idle: { aF: [0.7, 1.8], aB: [0.5, 2.0], lean: 0.05 },
  pal: { skin: '#d9a878', main: '#e0801f', sub: '#b05a10', accent: '#ffd24a', dark: '#5a3008', glow: '#ffb347' },
  armSwing: 0.35, foot: 'bare',
  colors: { arm: '#d9a878', leg: '#b05a10', hand: '#d9a878', foot: '#d9a878', torso: '#e0801f' },
  back(p, v) {
    const k = v.sk, o = trail(v) * 0.4;
    p.blob([k.neck.x - 3, k.neck.y + 2, k.neck.x - 10 + o, k.neck.y + 20, k.neck.x - 6 + o, k.hip.y + 24, k.neck.x + 3, k.hip.y + 10, k.neck.x + 4, k.neck.y + 8], '#b05a10');
  },
  torso(p) {
    p.blob([-11, 2, 11, 2, 13, -14, 11, -30, -11, -30, -13, -14], '#e0801f');
    p.dpoly([-11, -28, -3, -28, 9, -4, 3, -4], '#ffd24a');
    p.rrect(-12, -6, 24, 6, 2, '#b05a10');
    p.line([-11, -16, 11, -16], 1.6, '#b05a10');
  },
  front(p, v) {
    const k = v.sk;
    // prayer-bead necklace
    for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.3; p.dot(k.neck.x + Math.sin(a) * 12, k.neck.y + 6 + Math.cos(a) * 9, 2.2, i % 2 ? '#5a3008' : '#ffd24a'); }
    void v;
  },
  head(p, v) {
    const R = 11;
    p.circle(0, 0, R, '#d9a878');
    p.dpoly([-R * 0.7, -R * 0.9, R * 0.7, -R * 0.9, R * 0.4, -R * 0.4, -R * 0.4, -R * 0.4], 'rgba(255,255,255,0.18)');
    p.dot(0, -R * 0.35, 1.8, '#b05a10');
    eyes(p, v, R * 0.4, R * 0.1, 2.1, { col: '#fff', pupil: '#5a3008', gap: 6 });
    p.line([-R * 0.2, R * 0.6, R * 0.5, R * 0.55], 1.5, '#5a3008');
  },
  handFx(p, v) {
    if (v.atk || v.buff) { const k = v.sk; p.glow(k.hF.x, k.hF.y, 20, '#ffb347', 0.6); }
  },
};

// ---------------------------------------------------------------- BOONE (bombardier, brass cannon)
export const boone: RigDef = {
  d: { torsoH: 30, torsoW: 32, headR: 12, uArm: 18, fArm: 16, armW: 13, thigh: 17, shin: 16, legW: 14, handR: 8, footL: 18 },
  prop: { len: 46, ang: 0, grip: 6, two: true },
  idle: { aF: [0.6, 1.7], aB: [0.5, 1.8], lean: 0.04 },
  pal: { skin: '#e0b088', main: '#8a6a3a', sub: '#5a4020', accent: '#d09040', dark: '#3a2a14', glow: '#ff9a3a' },
  armSwing: 0.15, foot: 'block',
  colors: { arm: '#8a6a3a', leg: '#5a4020', hand: '#e0b088', foot: '#3a2a14', torso: '#8a6a3a' },
  back(p, v) {
    const k = v.sk;
    p.rrect(k.neck.x - 16, k.neck.y + 2, 14, 22, 3, '#5a4020');
    for (let i = 0; i < 3; i++) p.circle(k.neck.x - 12 + i * 4, k.neck.y + 8, 3, '#3a2a14');
    void v;
  },
  torso(p) {
    p.blob([-14, 2, 14, 2, 16, -14, 14, -30, -14, -30, -16, -14], '#8a6a3a');
    p.poly([-10, -28, 10, -28, 12, -2, -12, -2], '#5a4020');
    p.rrect(-15, -6, 30, 7, 2, '#3a2a14'); p.rrect(-4, -7, 8, 9, 1.5, '#d09040');
    p.line([-12, -20, 12, -20], 1.6, '#d09040');
  },
  head(p, v) {
    const R = 12;
    p.circle(0, 0, R, '#e0b088');
    p.blob([-R, -R * 0.2, -R * 0.9, -R * 1.1, R * 0.9, -R * 1.1, R, -R * 0.2, R * 0.6, -R * 0.5, -R * 0.6, -R * 0.5], '#5a4020');
    // goggles
    p.rrect(-R * 0.8, -R * 0.35, R * 1.7, 5, 2, '#3a2a14');
    p.circle(R * 0.35, -R * 0.1, 3.4, '#d09040'); p.circle(-R * 0.35, -R * 0.1, 3.4, '#d09040');
    p.dot(R * 0.35, -R * 0.1, 1.6, '#ff9a3a'); p.dot(-R * 0.35, -R * 0.1, 1.6, '#ff9a3a');
    // beard
    p.blob([-R * 0.7, R * 0.3, R * 0.7, R * 0.3, R * 0.5, R * 1.1, 0, R * 1.3, -R * 0.5, R * 1.1], '#c8c0b0');
    eyes(p, v, R * 0.35, -R * 0.1, 1.6, { col: '#fff', pupil: '#3a2a14', gap: 8.4 });
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-6, -2, 12, 30, 4, '#5a4020');
      p.rrect(-7, 26, 14, 8, 3, '#3a2a14');
      p.rrect(-5, 2, 10, 4, 1, '#d09040');
      p.circle(0, 32, 5, '#1e1408');
      if (v.atk) { p.glow(0, 36, 26, '#ff9a3a', 0.7); p.dot(0, 34, 3, '#ffd24a'); }
    });
  },
};

// ---------------------------------------------------------------- VARGR (dread wolf, claw bruiser)
export const vargr: RigDef = {
  d: { torsoH: 32, torsoW: 26, headR: 12, uArm: 21, fArm: 19, armW: 11, thigh: 22, shin: 22, legW: 11, handR: 7, footL: 16 },
  idle: { aF: [0.8, 1.9], aB: [0.5, 2.1], lean: 0.14, lF: [0.35, 0.5], lB: [-0.3, 0.5] },
  pal: { skin: '#8a8a92', main: '#5a5a64', sub: '#3a3a44', accent: '#c0c0c8', dark: '#1e1e26', glow: '#ff5a5a' },
  armSwing: 0.45, foot: 'claw',
  colors: { arm: '#5a5a64', leg: '#44444e', hand: '#8a8a92', foot: '#3a3a44', torso: '#5a5a64' },
  back(p, v) {
    const k = v.sk, o = trail(v) * 0.5;
    // tail
    const pts: V2[] = [];
    for (let i = 0; i < 7; i++) pts.push({ x: k.hip.x - 6 - i * 5 + o * i * 0.1, y: k.hip.y + 4 + i * 1.5 + wave(v, i * 0.7, 2 + i * 0.4, 0.14) });
    p.limb(pts, 8, '#44444e');
    p.limb([pts[5], pts[6]], 6, '#c0c0c8');
  },
  torso(p) {
    p.blob([-12, 2, 12, 2, 14, -14, 12, -32, -12, -32, -14, -14], '#5a5a64');
    p.blob([-8, -6, 8, -6, 9, -22, 0, -28, -9, -22], '#c0c0c8');
    p.line([-10, -14, 10, -14], 1.5, '#3a3a44');
    p.rrect(-13, -5, 26, 5, 2, '#3a3a44');
  },
  head(p, v) {
    const R = 12;
    // ears
    p.poly([-R * 0.8, -R * 0.4, -R * 1.1, -R * 1.6, -R * 0.2, -R * 0.8], '#44444e');
    p.poly([R * 0.2, -R * 0.8, R * 0.9, -R * 1.5, R * 0.9, -R * 0.3], '#44444e');
    p.circle(0, 0, R, '#5a5a64');
    // snout
    p.blob([R * 0.2, R * 0.1, R * 1.3, R * 0.2, R * 1.4, R * 0.7, R * 0.4, R * 0.9], '#8a8a92');
    p.dot(R * 1.25, R * 0.35, 2.2, '#1e1e26');
    p.line([R * 0.5, R * 0.75, R * 1.1, R * 0.6], 1.4, '#1e1e26');
    eyes(p, v, R * 0.3, -R * 0.15, 2.4, { col: '#ff5a5a', pupil: '#1e1e26', gap: 6.5 });
    p.line([R * 0.1, -R * 0.5, R * 0.7, -R * 0.35], 1.6, '#1e1e26');
  },
  handFx(p, v) {
    const k = v.sk;
    for (const h of [k.hF, k.hB]) for (let i = 0; i < 3; i++) p.line([h.x + 2, h.y - 2 + i * 3, h.x + 9, h.y - 4 + i * 3], 1.6, '#f5efe0');
    if (v.atk) p.glow(k.hF.x, k.hF.y, 18, '#ff5a5a', 0.4);
  },
};

// ---------------------------------------------------------------- PIX (glimmer sprite, triple-jump fairy)
export const pix: RigDef = {
  d: { torsoH: 18, torsoW: 12, headR: 12, uArm: 12, fArm: 11, armW: 5, thigh: 14, shin: 14, legW: 5, handR: 3.5, footL: 8 },
  prop: { len: 22, ang: 0, grip: 2 },
  idle: { aF: [0.8, 2.0], aB: [0.4, 2.0], lean: 0.1 },
  pal: { skin: '#ffe8d0', main: '#ff8ad0', sub: '#ffd86a', accent: '#ffffff', dark: '#a04a80', glow: '#ffe9a0' },
  armSwing: 0.4, foot: 'bare', hover: 6,
  colors: { arm: '#ff8ad0', leg: '#ffd86a', hand: '#ffe8d0', foot: '#ffd86a', torso: '#ff8ad0' },
  back(p, v) {
    const k = v.sk, fl = Math.sin(v.t * 0.3) * 0.5;
    // two pairs of glowing wings
    for (const s of [1, -1]) {
      p.at(k.neck.x - 2, k.neck.y + 4, s * (0.5 + fl), () => {
        p.blob([0, 0, -14, -10, -22, -2, -14, 8], 'rgba(255,233,160,0.85)');
        p.blob([0, 2, -10, 8, -16, 14, -8, 14], 'rgba(255,138,208,0.7)');
      });
    }
    if (p.det) p.glow(k.neck.x - 6, k.neck.y + 2, 22, '#ffe9a0', 0.5);
  },
  torso(p) {
    p.blob([-5, 2, 5, 2, 6, -9, 5, -18, -5, -18, -6, -9], '#ff8ad0');
    p.poly([-6, -2, 6, -2, 8, 8, -8, 8], '#ffd86a');
    p.dot(0, -12, 1.6, '#ffffff');
  },
  head(p, v) {
    const R = 12;
    p.circle(0, 0, R, '#ffe8d0');
    p.blob([-R, -R * 0.1, -R * 0.8, -R * 1.1, R * 0.8, -R * 1.1, R, -R * 0.1, R * 0.4, -R * 0.5, -R * 0.4, -R * 0.5], '#ffd86a');
    // antennae
    p.limb([{ x: -R * 0.3, y: -R * 0.9 }, { x: -R * 0.5, y: -R * 1.6 + wave(v, 1, 1.5) }], 1.4, '#ffd86a');
    p.limb([{ x: R * 0.3, y: -R * 0.9 }, { x: R * 0.5, y: -R * 1.6 + wave(v, 2, 1.5) }], 1.4, '#ffd86a');
    p.dot(-R * 0.5, -R * 1.6, 2, '#ff8ad0'); p.dot(R * 0.5, -R * 1.6, 2, '#ff8ad0');
    eyes(p, v, R * 0.38, R * 0.1, 3, { col: '#fff', pupil: '#a04a80', gap: 7 });
    p.dot(R * 0.1, R * 0.6, 1.4, '#ff8ad0');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.limb([{ x: 0, y: 0 }, { x: 0, y: 16 }], 2.5, '#ffd86a');
      p.at(0, 20, v.t * 0.05, () => { for (let i = 0; i < 5; i++) p.at(0, 0, (i / 5) * TAU, () => p.poly([-2, -3, 2, -3, 0, -8], '#ffe9a0')); });
      p.circle(0, 20, 3, '#ffffff');
      if (v.atk || v.buff) p.glow(0, 20, 18, '#ffe9a0', 0.7);
    });
  },
};

// ---------------------------------------------------------------- SHIRO (pale blade, iai samurai)
export const shiro: RigDef = {
  d: { torsoH: 29, torsoW: 19, headR: 10, uArm: 19, fArm: 18, armW: 8, thigh: 22, shin: 22, legW: 9, handR: 5, footL: 14 },
  prop: { len: 62, ang: 0, grip: 10 },
  idle: { aF: [0.5, 2.2], aB: [-0.3, 0.4], lean: 0.04 },
  pal: { skin: '#f0d8c0', main: '#e8e8f0', sub: '#3a3a6a', accent: '#ffffff', dark: '#2a2a4a', glow: '#b0c8ff' },
  armSwing: 0.25, foot: 'shoe',
  colors: { arm: '#e8e8f0', leg: '#3a3a6a', hand: '#f0d8c0', foot: '#2a2a4a', torso: '#e8e8f0' },
  back(p, v) {
    const k = v.sk, o = trail(v) * 0.5;
    // white ponytail
    p.limb([{ x: k.neck.x - 2, y: k.neck.y - 6 }, { x: k.neck.x - 8 + o * 0.4, y: k.neck.y + 8 }, { x: k.neck.x - 12 + o, y: k.hip.y + 14 + wave(v, 2, 2) }], 6, '#ffffff');
    // sheath at the hip
    p.limb([{ x: k.hip.x - 4, y: k.hip.y - 4 }, { x: k.hip.x - 20, y: k.hip.y + 16 }], 4, '#2a2a4a');
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -13, 9, -29, -9, -29, -10, -13], '#e8e8f0');
    p.dpoly([-9, -27, -2, -27, 8, -6, 3, -6], '#3a3a6a');
    p.rrect(-10, -6, 20, 6, 2, '#3a3a6a');
    p.line([-9, -18, 9, -18], 1.5, '#b0c8ff');
  },
  head(p, v) {
    const R = 10;
    p.circle(0, 0, R, '#f0d8c0');
    p.blob([-R, -R * 0.1, -R * 0.9, -R * 1.15, R * 0.9, -R * 1.15, R, -R * 0.1, R * 0.3, -R * 0.45, -R * 0.3, -R * 0.45], '#ffffff');
    p.circle(-R * 0.1, -R * 1.2, 3, '#ffffff'); // topknot
    p.rrect(-R * 0.9, -R * 0.5, R * 1.9, 2.6, 1.3, '#3a3a6a');
    eyes(p, v, R * 0.4, R * 0.12, 1.9, { col: '#fff', pupil: '#2a2a4a', gap: 5.4 });
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propBase, k.propAng, () => {
      p.rrect(-2, -4, 4, 12, 1.5, '#2a2a4a');
      p.rrect(-6, 7, 12, 3, 1.5, '#b0c8ff');
      p.poly([-2.6, 10, 2.6, 10, 3.2, 52, 0, 62, -2.6, 52], '#eef2ff');
      p.dpoly([-0.4, 12, 1, 12, 1.4, 56, -0.4, 60], 'rgba(176,200,255,0.9)');
      if (v.atk || v.buff) p.glow(0, 42, 30, '#b0c8ff', 0.55);
    });
  },
};

// ---------------------------------------------------------------- GOD (secret almighty, floating light)
export const god: RigDef = {
  d: { torsoH: 30, torsoW: 20, headR: 11, uArm: 19, fArm: 18, armW: 8, thigh: 23, shin: 23, legW: 9, handR: 5, footL: 14 },
  idle: { aF: [0.5, 1.6], aB: [-0.3, 1.4], lean: 0.03, lF: [0.2, 0.3], lB: [-0.2, 0.3] },
  pal: { skin: '#f8ecd8', main: '#fffdf4', sub: '#ffd86a', accent: '#ffffff', dark: '#b09a5a', glow: '#fff3b0' },
  armSwing: 0.25, foot: 'bare', hover: 10,
  colors: { arm: '#fffdf4', leg: '#f4ecd8', hand: '#f8ecd8', foot: '#ffd86a', torso: '#fffdf4' },
  back(p, v) {
    const k = v.sk, flap = wave(v, 0, 6, 0.12) + (v.grounded ? 0 : 9);
    for (const s of [-1, 1]) { // three pairs of light-wings
      for (let i = 0; i < 3; i++) {
        const sp = i * 7, fl = flap + i * 3;
        p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 16 + s * sp * 0.4, k.neck.y - 14 - fl + i * 8, k.neck.x - 40 + s * sp, k.neck.y - 4 - fl + i * 10, k.neck.x - 30 + s * sp * 0.6, k.neck.y + 18, k.neck.x - 8, k.neck.y + 16], i === 1 ? '#ffffff' : '#fff3b0');
      }
      p.line([k.neck.x - 8, k.neck.y + 4, k.neck.x - 34 + s * 4, k.neck.y - flap * 0.5], 1.4, '#ffd86a');
    }
    p.glow(k.neck.x - 10, k.neck.y, 46, '#fff3b0', 0.35);
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -30, -9, -30, -10, -14], '#fffdf4');
    p.rrect(-10, -30, 20, 5, 2, '#ffd86a');
    p.rrect(-9, -6, 18, 5, 1.5, '#ffd86a');
    p.poly([-3, -26, 3, -26, 4, -10, 0, -6, -4, -10], '#fff3b0');
    p.dot(0, -19, 2.4, '#fff');
    p.glow(0, -19, 12, '#fff3b0', 0.5);
  },
  head(p, v) {
    const R = 11;
    p.circle(0, 0, R, '#f8ecd8');
    p.blob([-R, -2, -R * 0.8, -R, R * 0.5, -R * 1.1, R, -R * 0.3, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.3], '#ffd86a');
    eyes(p, v, R * 0.36, R * 0.1, 2, { col: '#fff', pupil: '#c89a3a', gap: 6 });
    if (p.det) { p.c.save(); p.c.strokeStyle = '#fff3b0'; p.c.lineWidth = 3; p.c.beginPath(); p.c.ellipse(0, -R - 9, R * 1.05, R * 0.34, 0, 0, TAU); p.c.stroke(); p.c.restore(); }
    p.glow(0, -R - 9, 22, '#fff3b0', 0.7);
    p.glow(0, 0, R * 1.6, '#fffdf4', 0.25);
  },
  front(p, v) {
    const k = v.sk;
    for (const s of [k.sB, k.sF]) p.dot(s.x, s.y - 1, 4, '#ffd86a');
    if (v.atk || v.buff) { p.glow(k.hF.x, k.hF.y, 20, '#fff3b0', 0.7); p.glow(k.hB.x, k.hB.y, 16, '#fff3b0', 0.5); }
  },
  handFx(p, v) {
    if (!v.atk) return;
    const k = v.sk;
    p.glow(k.hF.x, k.hF.y, 26, '#ffffff', 0.6);
    p.dot(k.hF.x, k.hF.y, 4, '#fff');
  },
};

// ---------------------------------------------------------------- NORRIDO (the Puppeteer, DLC)
export const norrido: RigDef = {
  d: { torsoH: 30, torsoW: 18, headR: 10, uArm: 19, fArm: 18, armW: 7, thigh: 23, shin: 23, legW: 8, handR: 4.5, footL: 13 },
  idle: { aF: [0.6, 1.7], aB: [-0.2, 1.2], lean: 0.04 },
  pal: { skin: '#e8d8c8', main: '#3a2a5a', sub: '#7a4aff', accent: '#b58aff', dark: '#1a1030', glow: '#b58aff' },
  armSwing: 0.3, foot: 'shoe',
  colors: { arm: '#3a2a5a', leg: '#2a1f44', hand: '#e8d8c8', foot: '#1a1030', torso: '#3a2a5a' },
  back(p, v) {
    const k = v.sk, o = trail(v) + wave(v, 0, 3, 0.08);
    p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 10 + o * 0.3, k.neck.y + 22, k.neck.x - 16 + o, k.hip.y + 30, k.neck.x + 2 + o * 0.7, k.hip.y + 32, k.neck.x + 6, k.neck.y + 18], '#2a1f44');
    p.line([k.neck.x - 5, k.neck.y + 8, k.neck.x - 11 + o * 0.7, k.hip.y + 26], 1.4, '#7a4aff');
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -30, -9, -30, -10, -14], '#3a2a5a');
    p.poly([-3, -28, 3, -28, 4, -6, 0, -2, -4, -6], '#1a1030');
    p.rrect(-9, -30, 18, 4, 1.5, '#7a4aff'); p.dot(0, -18, 2.2, '#b58aff');
    p.line([-7, -24, -7, -8], 1.2, '#7a4aff'); p.line([7, -24, 7, -8], 1.2, '#7a4aff');
  },
  head(p, v) {
    const R = 10;
    p.blob([-R, -1, -R * 0.9, -R * 1.1, R * 0.6, -R * 1.2, R * 1.05, -R * 0.2, R * 0.4, -R * 0.5, -R * 0.3, -R * 0.4], '#2a1f44'); // hood
    p.circle(0, 0, R, '#e8d8c8');
    p.dpoly([-R * 0.9, -R * 0.5, R * 0.9, -R * 0.5, R * 0.7, -R * 0.1, -R * 0.7, -R * 0.1], 'rgba(26,16,48,0.35)');
    eyes(p, v, R * 0.4, R * 0.12, 2, { col: '#fff', pupil: '#7a4aff', gap: 5.5 });
    p.line([-R * 0.3, R * 0.55, R * 0.4, R * 0.55], 1.2, '#9a7a8a');
  },
  front(p, v) {
    const k = v.sk;
    // marionette control strings dangling from the front hand
    if (p.det) for (let i = -1; i <= 1; i++) p.line([k.hF.x + i * 3, k.hF.y, k.hF.x + i * 5 + wave(v, i, 2, 0.2), k.hF.y + 26], 0.8, 'rgba(181,138,255,0.7)');
    p.dot(k.hF.x, k.hF.y, 3, '#b58aff');
  },
  handFx(p, v) { if (v.atk) { const k = v.sk; p.glow(k.hF.x, k.hF.y, 22, '#b58aff', 0.6); } },
};

// ---------------------------------------------------------------- DEVIL (the Tempter, DLC)
export const devil: RigDef = {
  d: { torsoH: 32, torsoW: 22, headR: 11, uArm: 20, fArm: 19, armW: 9, thigh: 22, shin: 22, legW: 10, handR: 5.5, footL: 15 },
  idle: { aF: [0.6, 1.8], aB: [-0.3, 1.0], lean: 0.07 },
  pal: { skin: '#c0392b', main: '#2a1414', sub: '#ff3a2a', accent: '#ff8a3a', dark: '#1a0a0a', glow: '#ff5a3a' },
  armSwing: 0.3, foot: 'claw',
  colors: { arm: '#a02a1e', leg: '#7a1e16', hand: '#c0392b', foot: '#2a1414', torso: '#2a1414' },
  back(p, v) {
    const k = v.sk, flap = wave(v, 0, 7, 0.1) + (v.grounded ? 0 : 8);
    for (const s of [-1, 1]) { // bat wings
      p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 18 + s * 6, k.neck.y - 16 - flap, k.neck.x - 40 + s * 12, k.neck.y - 6 - flap, k.neck.x - 30 + s * 8, k.neck.y + 6, k.neck.x - 22 + s * 4, k.neck.y + 16, k.neck.x - 8, k.neck.y + 14], '#1a0a0a');
      p.line([k.neck.x - 8, k.neck.y + 2, k.neck.x - 34 + s * 8, k.neck.y - flap * 0.5], 1.2, '#5a1a1a');
    }
    const o = trail(v);
    p.limb([{ x: k.hip.x - 4, y: k.hip.y + 6 }, { x: k.hip.x - 16 + o, y: k.hip.y + 20 }, { x: k.hip.x - 26 + o * 1.4, y: k.hip.y + 8 + wave(v, 2, 4, 0.14) }], 4, '#a02a1e');
    p.poly([k.hip.x - 30 + o * 1.4, k.hip.y + 4, k.hip.x - 22 + o * 1.4, k.hip.y + 8, k.hip.x - 28 + o * 1.4, k.hip.y + 12], '#ff3a2a'); // tail spade
  },
  torso(p) {
    p.blob([-9, 2, 9, 2, 11, -14, 10, -32, -10, -32, -11, -14], '#2a1414');
    p.poly([-6, -26, 6, -26, 8, -10, 0, -4, -8, -10], '#5a1a1a');
    p.dot(0, -18, 3, '#ff5a3a'); p.glow(0, -18, 12, '#ff3a2a', 0.5);
    p.rrect(-10, -6, 20, 5, 1.5, '#ff3a2a');
  },
  head(p, v) {
    const R = 11;
    for (const s of [-1, 1]) p.poly([s * R * 0.5, -R * 0.7, s * R * 0.95, -R * 1.5, s * R * 0.35, -R * 0.95], '#1a0a0a'); // horns
    p.circle(0, 0, R, '#c0392b');
    p.dpoly([-R, 2, R * 0.2, 4, 0, R, -R * 0.6, R * 0.8], 'rgba(0,0,0,0.2)');
    eyes(p, v, R * 0.4, R * 0.05, 2.2, { col: '#ffd23a', pupil: '#7a1a0a', gap: 6 });
    p.line([-R * 0.3, R * 0.6, R * 0.5, R * 0.5], 1.4, '#1a0a0a'); // smirk
    p.dot(R * 0.5, R * 0.55, 1, '#fff');
  },
  front(p, v) { const k = v.sk; for (const s of [k.sB, k.sF]) p.dot(s.x, s.y - 1, 3.4, '#ff3a2a'); if (v.atk) p.glow(k.hF.x, k.hF.y, 20, '#ff5a3a', 0.6); },
};

// ---------------------------------------------------------------- WATER (Nature Pack, DLC)
export const water: RigDef = {
  d: { torsoH: 28, torsoW: 18, headR: 10, uArm: 18, fArm: 17, armW: 8, thigh: 22, shin: 22, legW: 9, handR: 5, footL: 13 },
  idle: { aF: [0.6, 1.7], aB: [-0.2, 1.1], lean: 0.05 },
  pal: { skin: '#bfeaff', main: '#2a7ad0', sub: '#5ad0ff', accent: '#eaffff', dark: '#144a8a', glow: '#7ae0ff' },
  armSwing: 0.35, foot: 'bare', hover: 3,
  colors: { arm: '#3a8ad8', leg: '#2a7ad0', hand: '#bfeaff', foot: '#5ad0ff', torso: '#2a7ad0' },
  back(p, v) {
    const k = v.sk, o = trail(v);
    for (let i = 0; i < 3; i++) p.limb([{ x: k.neck.x - 2, y: k.neck.y + 4 + i * 6 }, { x: k.neck.x - 14 + o + i * 2, y: k.neck.y + 10 + i * 8 + wave(v, i, 4, 0.16) }, { x: k.neck.x - 24 + o * 1.3, y: k.neck.y + 18 + i * 9 + wave(v, i + 2, 5, 0.16) }], 5 - i, i === 1 ? '#5ad0ff' : '#3a8ad8');
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -28, -9, -28, -10, -14], '#2a7ad0');
    p.dpoly([-6, -24, 6, -24, 7, -8, 0, -3, -7, -8], 'rgba(234,255,255,0.4)');
    p.circle(0, -16, 4, '#eaffff'); p.dot(0, -16, 2, '#5ad0ff');
    p.glow(0, -16, 12, '#7ae0ff', 0.4);
  },
  head(p, v) {
    const R = 10;
    p.blob([-R, -1, -R * 0.8, -R * 1.2, R * 0.4, -R * 1.3, R, -R * 0.3, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.3], '#5ad0ff'); // wave hair
    p.circle(0, 0, R, '#bfeaff');
    eyes(p, v, R * 0.4, R * 0.1, 2, { col: '#fff', pupil: '#144a8a', gap: 5.5 });
    p.dot(-R * 0.5, -R * 0.6, 1.6, '#eaffff');
  },
  handFx(p, v) { if (v.atk) { const k = v.sk; p.glow(k.hF.x, k.hF.y, 22, '#7ae0ff', 0.6); p.dot(k.hF.x, k.hF.y + 6, 2, '#bfeaff'); } },
};

// ---------------------------------------------------------------- WIND (Nature Pack, DLC)
export const wind: RigDef = {
  d: { torsoH: 28, torsoW: 17, headR: 10, uArm: 18, fArm: 17, armW: 7, thigh: 23, shin: 23, legW: 8, handR: 4.5, footL: 12 },
  idle: { aF: [0.6, 1.7], aB: [-0.2, 1.1], lean: 0.06 },
  pal: { skin: '#eafff6', main: '#7ad0b0', sub: '#bffff0', accent: '#ffffff', dark: '#3a8a7a', glow: '#bffff0' },
  armSwing: 0.4, foot: 'bare', hover: 6,
  colors: { arm: '#9ae0c8', leg: '#7ad0b0', hand: '#eafff6', foot: '#bffff0', torso: '#7ad0b0' },
  back(p, v) {
    const k = v.sk, o = trail(v);
    for (let i = 0; i < 4; i++) { const yy = k.neck.y + 2 + i * 7; p.limb([{ x: k.neck.x - 2, y: yy }, { x: k.neck.x - 16 + o + wave(v, i, 5, 0.2), y: yy + 3 }, { x: k.neck.x - 30 + o * 1.4 + wave(v, i + 1, 7, 0.2), y: yy - 2 }], 3.5 - i * 0.5, i % 2 ? '#bffff0' : '#9ae0c8'); }
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 9, -14, 8, -28, -8, -28, -9, -14], '#7ad0b0');
    p.dpoly([-5, -24, 5, -24, 6, -8, 0, -3, -6, -8], 'rgba(255,255,255,0.45)');
    if (p.det) { p.c.save(); p.c.strokeStyle = '#eaffff'; p.c.lineWidth = 1.6; p.c.beginPath(); p.c.arc(0, -16, 5, 0.4, 5); p.c.stroke(); p.c.restore(); }
  },
  head(p, v) {
    const R = 10;
    p.blob([-R, -2, -R * 0.7, -R * 1.3, R * 0.5, -R * 1.2, R * 1.1, -R * 0.2, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.4], '#bffff0'); // cloud hair
    p.circle(0, 0, R, '#eafff6');
    eyes(p, v, R * 0.4, R * 0.1, 2, { col: '#fff', pupil: '#3a8a7a', gap: 5.5 });
  },
  handFx(p, v) { if (v.atk) { const k = v.sk; p.glow(k.hF.x, k.hF.y, 22, '#bffff0', 0.55); if (p.det) { p.c.save(); p.c.strokeStyle = '#eaffff'; p.c.lineWidth = 1.4; p.c.beginPath(); p.c.arc(k.hF.x, k.hF.y, 9, v.t * 0.3, v.t * 0.3 + 4); p.c.stroke(); p.c.restore(); } } },
};

// ---------------------------------------------------------------- FIRE (Nature Pack, DLC)
export const fire: RigDef = {
  d: { torsoH: 28, torsoW: 18, headR: 10, uArm: 18, fArm: 17, armW: 8, thigh: 22, shin: 22, legW: 9, handR: 5, footL: 13 },
  idle: { aF: [0.6, 1.7], aB: [-0.2, 1.1], lean: 0.05 },
  pal: { skin: '#ffd8a0', main: '#ff6a1a', sub: '#ffd23a', accent: '#fff0a0', dark: '#a02a0a', glow: '#ff9a3a' },
  armSwing: 0.35, foot: 'bare',
  colors: { arm: '#ff7a2a', leg: '#ff6a1a', hand: '#ffd8a0', foot: '#ffd23a', torso: '#ff6a1a' },
  back(p, v) {
    const k = v.sk, o = trail(v);
    for (let i = 0; i < 3; i++) p.blob([k.neck.x - 2, k.neck.y + 4 + i * 5, k.neck.x - 12 + o, k.neck.y + 2 + i * 7 - wave(v, i, 5, 0.24), k.neck.x - 22 + o * 1.3, k.neck.y + 12 + i * 8, k.neck.x - 8, k.neck.y + 14 + i * 5], i === 1 ? '#ffd23a' : '#ff6a1a');
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -28, -9, -28, -10, -14], '#ff6a1a');
    p.poly([-5, -24, 5, -24, 7, -8, 0, -3, -7, -8], '#ffd23a');
    p.circle(0, -16, 3.4, '#fff0a0'); p.glow(0, -16, 13, '#ff9a3a', 0.55);
  },
  head(p, v) {
    const R = 10;
    p.blob([-R, -1, -R * 0.7, -R * 1.4 - wave(v, 0, 2, 0.3), R * 0.3, -R * 1.5 - wave(v, 2, 2, 0.3), R, -R * 0.3, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.3], '#ffd23a'); // flame hair
    p.circle(0, 0, R, '#ffd8a0');
    eyes(p, v, R * 0.4, R * 0.1, 2, { col: '#fff', pupil: '#a02a0a', gap: 5.5 });
    p.glow(0, -R * 0.8, 14, '#ff9a3a', 0.4);
  },
  handFx(p, v) { if (v.atk) { const k = v.sk; p.glow(k.hF.x, k.hF.y, 24, '#ff9a3a', 0.65); p.dot(k.hF.x, k.hF.y, 3, '#fff0a0'); } },
};

// ---------------------------------------------------------------- ROCK (Nature Pack, DLC)
export const rock: RigDef = {
  d: { torsoH: 34, torsoW: 30, headR: 12, uArm: 20, fArm: 18, armW: 13, thigh: 18, shin: 18, legW: 14, handR: 8, footL: 18 },
  idle: { aF: [0.5, 1.9], aB: [0.3, 2.1], lean: 0.04 },
  pal: { skin: '#9a8a7a', main: '#7a6a5a', sub: '#a09080', accent: '#c0b0a0', dark: '#3a3028', glow: '#d0c0a0' },
  armSwing: 0.15, foot: 'block',
  colors: { arm: '#8a7a6a', leg: '#6a5a4a', hand: '#a09080', foot: '#4a4038', torso: '#7a6a5a' },
  torso(p) {
    p.blob([-13, 2, 13, 2, 16, -16, 13, -34, -13, -34, -16, -16], '#7a6a5a');
    p.dpoly([-10, -30, -2, -28, -6, -16, -12, -18], 'rgba(255,255,255,0.18)');
    p.dpoly([4, -32, 12, -26, 8, -18, 2, -22], 'rgba(0,0,0,0.2)');
    p.line([-12, -12, 12, -12], 1.6, '#4a4038'); p.line([-4, -32, -2, -10], 1.4, '#4a4038');
    p.dot(6, -20, 2.4, '#d0c0a0'); p.dot(-7, -8, 2, '#d0c0a0');
  },
  head(p, v) {
    const R = 12;
    p.blob([-R, -2, -R * 0.9, -R, -R * 0.2, -R * 1.15, R * 0.8, -R * 0.9, R, 0, R * 0.6, R * 0.8, -R * 0.5, R * 0.9], '#8a7a6a');
    p.dpoly([-R * 0.7, -R * 0.6, 0, -R * 0.5, -R * 0.2, 0, -R * 0.8, -R * 0.1], 'rgba(255,255,255,0.16)');
    eyes(p, v, R * 0.4, R * 0.05, 2.2, { col: '#fff3b0', pupil: '#5a4a3a', gap: 6 });
    p.line([-R * 0.4, R * 0.55, R * 0.5, R * 0.5], 1.6, '#3a3028');
  },
  front(p, v) { const k = v.sk; for (const s of [k.sB, k.sF]) { p.circle(s.x, s.y - 1, 9, '#a09080'); p.dot(s.x - 2, s.y - 3, 2, '#c0b0a0'); } },
};

// ---------------------------------------------------------------- AGENT 47 (Hitman guest, ALL only)
export const agent47: RigDef = {
  d: { torsoH: 30, torsoW: 20, headR: 10.5, uArm: 19, fArm: 18, armW: 8, thigh: 23, shin: 23, legW: 9, handR: 5, footL: 15 },
  prop: { len: 22, ang: 0, grip: 4 },
  idle: { aF: [0.5, 1.6], aB: [-0.2, 0.9], lean: 0.03 },
  pal: { skin: '#e8c8a8', main: '#1a1a22', sub: '#c0392b', accent: '#ffffff', dark: '#0a0a10', glow: '#ff4a5a' },
  armSwing: 0.25, foot: 'shoe',
  colors: { arm: '#1a1a22', leg: '#14141a', hand: '#e8c8a8', foot: '#0a0a10', torso: '#1a1a22' },
  torso(p) {
    p.blob([-9, 2, 9, 2, 11, -14, 10, -30, -10, -30, -11, -14], '#1a1a22'); // suit jacket
    p.poly([-4, -28, 4, -28, 5, -8, 0, -4, -5, -8], '#f2f2ee'); // white shirt
    p.poly([-1.6, -26, 1.6, -26, 2.4, -10, 0, -6, -2.4, -10], '#c0392b'); // red tie
    p.line([-9, -28, -4, -10], 1.4, '#0a0a10'); p.line([9, -28, 4, -10], 1.4, '#0a0a10'); // lapels
    p.dot(0, -14, 1, '#0a0a10');
  },
  head(p, v) {
    const R = 10.5;
    p.circle(0, 0, R, '#e8c8a8'); // bald
    p.dpoly([-R * 0.9, -R * 0.7, R * 0.5, -R * 0.8, R * 0.7, -R * 0.3, -R * 0.6, -R * 0.2], 'rgba(255,255,255,0.18)');
    if (p.det) for (let i = 0; i < 5; i++) p.line([-R * 0.7 + i * 1.6, -R * 0.55, -R * 0.7 + i * 1.6, -R * 0.2], 0.7, '#2a2a30'); // barcode
    eyes(p, v, R * 0.42, R * 0.08, 1.9, { col: '#fff', pupil: '#3a4a5a', gap: 5.5 });
    p.line([-R * 0.3, R * 0.6, R * 0.45, R * 0.6], 1.2, '#9a7a6a');
  },
  weapon(p, v) {
    const k = v.sk;
    along(p, k.propTip, k.propAng, () => {
      p.rrect(-3, -2, 16, 5, 1, '#3a3a44'); p.rrect(11, -1, 5, 3, 0.5, '#6a6a74'); // silver pistol
      p.rrect(-2, 2, 5, 8, 1, '#2a2a30');
      if (v.atk) { p.glow(16, 0, 12, '#ffd23a', 0.7); p.dot(17, 0, 2, '#fff0a0'); }
    });
  },
};

// ---------------------------------------------------------------- ANGEL (redeemed Devil, hidden)
export const angel: RigDef = {
  d: { torsoH: 30, torsoW: 20, headR: 11, uArm: 19, fArm: 18, armW: 8, thigh: 23, shin: 23, legW: 9, handR: 5, footL: 14 },
  idle: { aF: [0.5, 1.6], aB: [-0.3, 1.2], lean: 0.03 },
  pal: { skin: '#f8ecd8', main: '#ffffff', sub: '#9fdcff', accent: '#fff3b0', dark: '#b0c0d0', glow: '#cfeaff' },
  armSwing: 0.25, foot: 'bare', hover: 8,
  colors: { arm: '#ffffff', leg: '#f0f4fa', hand: '#f8ecd8', foot: '#9fdcff', torso: '#ffffff' },
  back(p, v) {
    const k = v.sk, flap = wave(v, 0, 6, 0.12) + (v.grounded ? 0 : 8);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      const sp = i * 7, fl = flap + i * 3;
      p.blob([k.neck.x - 2, k.neck.y + 2, k.neck.x - 16 + s * sp * 0.4, k.neck.y - 14 - fl + i * 8, k.neck.x - 40 + s * sp, k.neck.y - 4 - fl + i * 10, k.neck.x - 30 + s * sp * 0.6, k.neck.y + 18, k.neck.x - 8, k.neck.y + 16], i === 1 ? '#ffffff' : '#cfeaff');
    }
    p.glow(k.neck.x - 10, k.neck.y, 44, '#cfeaff', 0.35);
  },
  torso(p) {
    p.blob([-8, 2, 8, 2, 10, -14, 9, -30, -9, -30, -10, -14], '#ffffff');
    p.rrect(-10, -30, 20, 4, 1.5, '#9fdcff'); p.rrect(-9, -6, 18, 5, 1.5, '#9fdcff');
    p.poly([-3, -26, 3, -26, 4, -10, 0, -6, -4, -10], '#cfeaff'); p.dot(0, -18, 2.2, '#fff');
  },
  head(p, v) {
    const R = 11;
    p.circle(0, 0, R, '#f8ecd8');
    p.blob([-R, -2, -R * 0.8, -R, R * 0.5, -R * 1.1, R, -R * 0.3, R * 0.3, -R * 0.5, -R * 0.3, -R * 0.3], '#fff3b0');
    eyes(p, v, R * 0.36, R * 0.1, 2, { col: '#fff', pupil: '#3a7ab0', gap: 6 });
    if (p.det) { p.c.save(); p.c.strokeStyle = '#fff3b0'; p.c.lineWidth = 3; p.c.beginPath(); p.c.ellipse(0, -R - 9, R * 1.05, R * 0.34, 0, 0, TAU); p.c.stroke(); p.c.restore(); }
    p.glow(0, -R - 9, 22, '#fff3b0', 0.7);
  },
  front(p, v) { const k = v.sk; for (const s of [k.sB, k.sF]) p.dot(s.x, s.y - 1, 3.4, '#9fdcff'); if (v.atk || v.buff) p.glow(k.hF.x, k.hF.y, 18, '#cfeaff', 0.6); },
};

export const RIGS = { brannoc, zephyra, orin, gorrum, thistle, jinx, sol, dynamo, morrow, cinder, frost, vex, piper, talon, talos, seraph, skar, runa, nerida, kairo, boone, vargr, pix, shiro, god, norrido, devil, water, wind, fire, rock, agent47, angel };
export { shade };
