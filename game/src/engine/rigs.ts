// Generic articulated-rig renderer. Characters supply palettes + painter callbacks (see rigdefs.ts).
import { TAU, shade } from './util';
import type { Dims, PoseP, PropDef, Skel, V2 } from './pose';

export const INK = '#14101c';

/** Everything a painter needs to know about the fighter, without importing Fighter. */
export interface FView {
  sk: Skel; t: number; vx: number; vy: number; state: string; grounded: boolean;
  hurt: boolean; atk: boolean; blink: boolean; gauge: number; charge: number; buff: boolean;
  sway: number; speed: number; flash: number; counter: boolean;
  controlled?: boolean; // mind-controlled: pure-black eyes with a red pupil
}

export class Painter {
  halo = false; hc = '#fff';
  /** Cel-shading pass (top-light + core shadow). Toggled by the renderer per quality level. */
  static shade = true;
  constructor(public c: CanvasRenderingContext2D) {}
  get det() { return !this.halo; }
  paint(fill: string) {
    const c = this.c;
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.fillStyle = this.halo ? this.hc : fill; c.fill();
    c.lineWidth = this.halo ? 8 : 2.4; c.strokeStyle = this.halo ? this.hc : INK; c.stroke();
    // soft directional shading clipped to this shape — gives every fighter depth
    if (!this.halo && Painter.shade) {
      c.save(); c.clip();
      const g = c.createLinearGradient(0, -130, 0, 12);
      g.addColorStop(0, 'rgba(255,255,255,0.20)');
      g.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.addColorStop(0.82, 'rgba(0,0,0,0)');
      g.addColorStop(1, 'rgba(20,12,30,0.20)');
      c.fillStyle = g; c.fillRect(-110, -150, 220, 175);
      c.restore();
    }
  }
  circle(x: number, y: number, r: number, fill: string) { this.c.beginPath(); this.c.arc(x, y, r, 0, TAU); this.paint(fill); }
  ell(x: number, y: number, rx: number, ry: number, rot: number, fill: string) { this.c.beginPath(); this.c.ellipse(x, y, rx, ry, rot, 0, TAU); this.paint(fill); }
  poly(pts: number[], fill: string) {
    const c = this.c; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); this.paint(fill);
  }
  /** smooth closed blob through points */
  blob(pts: number[], fill: string) {
    const c = this.c, n = pts.length / 2;
    c.beginPath();
    const mx = (i: number) => (pts[(i % n) * 2] + pts[((i + 1) % n) * 2]) / 2, my = (i: number) => (pts[(i % n) * 2 + 1] + pts[((i + 1) % n) * 2 + 1]) / 2;
    c.moveTo(mx(n - 1), my(n - 1));
    for (let i = 0; i < n; i++) c.quadraticCurveTo(pts[i * 2], pts[i * 2 + 1], mx(i), my(i));
    c.closePath(); this.paint(fill);
  }
  rrect(x: number, y: number, w: number, h: number, r: number, fill: string) {
    const c = this.c; c.beginPath();
    c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h);
    this.paint(fill);
  }
  /** thick outlined polyline (limbs, tails, ribbons) */
  limb(pts: V2[], w: number, fill: string) {
    const c = this.c; c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < pts.length; i++) c.lineTo(pts[i].x, pts[i].y);
    if (this.halo) { c.strokeStyle = this.hc; c.lineWidth = w + 8; c.stroke(); return; }
    c.strokeStyle = INK; c.lineWidth = w + 4.8; c.stroke();
    c.strokeStyle = fill; c.lineWidth = w; c.stroke();
  }
  /** detail line — skipped on the halo pass */
  line(pts: number[], w: number, col: string, cap: CanvasLineCap = 'round') {
    if (this.halo) return;
    const c = this.c; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.strokeStyle = col; c.lineWidth = w; c.lineCap = cap; c.lineJoin = 'round'; c.stroke();
  }
  dot(x: number, y: number, r: number, col: string) {
    if (this.halo) return; const c = this.c; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = col; c.fill();
  }
  dpoly(pts: number[], col: string) {
    if (this.halo) return; const c = this.c; c.beginPath(); c.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
    c.closePath(); c.fillStyle = col; c.fill();
  }
  glow(x: number, y: number, r: number, col: string, a = 0.6) {
    if (this.halo) return; const c = this.c;
    const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.globalAlpha *= a; c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.globalAlpha /= a;
  }
  at(x: number, y: number, rot: number, fn: () => void) {
    const c = this.c; c.save(); c.translate(x, y); c.rotate(rot); fn(); c.restore();
  }
}

export interface Pal { skin: string; main: string; sub: string; accent: string; dark: string; glow: string }
export type RigPainter = (p: Painter, v: FView, r: RigDef) => void;

export interface RigDef {
  d: Dims; prop?: PropDef; idle: PoseP; pal: Pal;
  armSwing: number; // how much the front arm swings while running (weapon users hold steady)
  colors: { arm: string; leg: string; hand: string; foot: string; torso: string };
  foot: 'boot' | 'claw' | 'block' | 'shoe' | 'bare';
  hover?: number; // visual float offset (ghosts)
  back?: RigPainter; torso?: RigPainter; head: RigPainter; front?: RigPainter; weapon?: RigPainter; legs?: RigPainter; handFx?: RigPainter;
}

export function pdir(a: number) { return { x: Math.sin(a), y: Math.cos(a) }; }

export function eyes(p: Painter, v: FView, x: number, y: number, r: number, o: { col?: string; pupil?: string; gap?: number; two?: boolean } = {}) {
  if (p.halo) return;
  const c = p.c, gap = o.gap ?? r * 2.4;
  const pts = o.two === false ? [x] : [x, x - gap];
  for (const ex of pts) {
    if (v.controlled) { // possessed / doomed: pure-black eye with a glowing red pupil
      c.beginPath(); c.ellipse(ex, y, r, r * 1.25, 0, 0, TAU); c.fillStyle = '#000000'; c.fill();
      c.lineWidth = 1.2; c.strokeStyle = '#1a0000'; c.stroke();
      p.dot(ex + r * 0.2, y + r * 0.05, r * 0.5, '#ff1a1a');
      p.dot(ex + r * 0.2, y + r * 0.05, r * 0.22, '#ff6a6a');
      continue;
    }
    if (v.hurt) {
      c.strokeStyle = INK; c.lineWidth = 1.8; c.lineCap = 'round'; c.beginPath();
      c.moveTo(ex - r * 0.8, y - r * 0.9); c.lineTo(ex + r * 0.7, y); c.lineTo(ex - r * 0.8, y + r * 0.9); c.stroke();
    } else if (v.blink) {
      c.strokeStyle = INK; c.lineWidth = 1.8; c.beginPath(); c.moveTo(ex - r, y); c.lineTo(ex + r, y); c.stroke();
    } else {
      p.c.beginPath(); p.c.ellipse(ex, y, r, r * 1.25, 0, 0, TAU); p.c.fillStyle = o.col ?? '#fff'; p.c.fill();
      p.c.lineWidth = 1.2; p.c.strokeStyle = INK; p.c.stroke();
      p.dot(ex + r * 0.35, y + r * 0.1, r * 0.55, o.pupil ?? INK);
      p.dot(ex + r * 0.12, y - r * 0.3, r * 0.22, '#ffffff'); // catch-light glint
      if (v.atk) p.line([ex - r * 1.3, y - r * 1.9, ex + r * 1.1, y - r * 0.9], 2, INK);
    }
  }
}

function footShape(p: Painter, r: RigDef, k: Skel, which: 'F' | 'B', shadeAmt: number) {
  const f = which === 'F' ? k.fF : k.fB;
  const col = shade(r.colors.foot, shadeAmt);
  const L = r.d.footL;
  switch (r.foot) {
    case 'claw':
      p.ell(f.x + L * 0.3, f.y - 3, L * 0.55, 4.5, 0, col);
      p.line([f.x + L * 0.7, f.y - 2, f.x + L * 0.95, f.y + 1], 2, '#f5efe0');
      p.line([f.x + L * 0.5, f.y - 1, f.x + L * 0.75, f.y + 2], 2, '#f5efe0');
      break;
    case 'block': p.rrect(f.x - L * 0.25, f.y - 8, L * 1.0, 9, 3, col); break;
    case 'shoe':
      p.poly([f.x - 4, f.y - 7, f.x + 4, f.y - 7, f.x + L * 0.6, f.y - 4, f.x + L, f.y - 10, f.x + L * 0.85, f.y - 1, f.x - 5, f.y], col); break;
    case 'bare': p.ell(f.x + L * 0.25, f.y - 3, L * 0.5, 4, 0, col); break;
    default: p.ell(f.x + L * 0.3, f.y - 4, L * 0.58, 5.5, 0, col);
  }
}

/** Draw a full fighter in local space (origin = feet, facing right). */
export function drawRig(p: Painter, r: RigDef, v: FView) {
  const k = v.sk, d = r.d, c = p.c;
  r.back?.(p, v, r);
  // back arm
  p.limb([k.sB, k.eB, k.hB], d.armW, shade(r.colors.arm, -0.28));
  if (!r.prop?.two) p.circle(k.hB.x, k.hB.y, d.handR, shade(r.colors.hand, -0.25));
  // back leg
  if (r.legs) r.legs(p, v, r);
  else {
    p.limb([k.hipB, k.kB, k.fB], d.legW, shade(r.colors.leg, -0.3));
    footShape(p, r, k, 'B', -0.3);
  }
  // torso
  c.save(); c.translate(k.hip.x, k.hip.y); c.rotate(k.lean);
  if (r.torso) r.torso(p, v, r);
  else {
    p.blob([-d.torsoW * 0.36, 2, d.torsoW * 0.36, 2, d.torsoW * 0.5, -d.torsoH * 0.6, d.torsoW * 0.45, -d.torsoH, -d.torsoW * 0.45, -d.torsoH, -d.torsoW * 0.5, -d.torsoH * 0.6], r.colors.torso);
  }
  c.restore();
  // front leg
  if (!r.legs) {
    p.limb([k.hipF, k.kF, k.fF], d.legW, r.colors.leg);
    footShape(p, r, k, 'F', 0);
  }
  // head
  c.save(); c.translate(k.neck.x, k.neck.y); c.rotate(k.headA);
  c.translate(0, -d.headR * 0.85);
  r.head(p, v, r);
  c.restore();
  r.front?.(p, v, r);
  // front arm, weapon, hand
  p.limb([k.sF, k.eF, k.hF], d.armW, r.colors.arm);
  r.weapon?.(p, v, r);
  if (r.prop?.two) p.circle(k.hB.x, k.hB.y, d.handR, shade(r.colors.hand, -0.1));
  p.circle(k.hF.x, k.hF.y, d.handR, r.colors.hand);
  r.handFx?.(p, v, r);
}
