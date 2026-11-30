// CPU opponents. Produces the same Controls a human would, so all game rules apply equally.
import type { Game } from './game';
import type { Fighter } from './fighter';
import { emptyControls, type Controls, type Item } from './types';
import { clamp, rnd, sign } from './util';

interface Plan { frames: number; x: number; y: number; cx: number; cy: number; attack?: boolean; special?: boolean; jump?: boolean; shield?: boolean; grab?: boolean }
export const LEVEL_NAMES = ['Dummy', 'Easy', 'Normal', 'Hard', 'Expert'];

export class AI {
  level: number;
  p: { react: number; aggr: number; shield: number; recov: number; smash: number; err: number };
  plan: Plan | null = null;
  cool = 20; thinkT = 0; jumpT = 0; wanderDir = 1; dmode = 0; dummyT = 0;

  constructor(level: number) {
    this.level = level;
    const T = [
      { react: 30, aggr: 0.1, shield: 0, recov: 0.4, smash: 0.05, err: 0.5 },
      { react: 26, aggr: 0.35, shield: 0.05, recov: 0.6, smash: 0.1, err: 0.35 },
      { react: 16, aggr: 0.6, shield: 0.25, recov: 0.85, smash: 0.2, err: 0.18 },
      { react: 9, aggr: 0.8, shield: 0.45, recov: 0.95, smash: 0.3, err: 0.08 },
      { react: 4, aggr: 1.0, shield: 0.65, recov: 1, smash: 0.4, err: 0.02 },
    ];
    this.p = T[clamp(level, 0, 4)];
  }

  private pl(frames: number, o: Partial<Plan>) { this.plan = { frames, x: 0, y: 0, cx: 0, cy: 0, ...o }; }

  dummy(f: Fighter, g: Game, mode: string): Controls {
    const c = emptyControls(); c.digital = false; this.dummyT++;
    if (mode === 'shield') { c.shield = true; }
    else if (mode === 'jump') { if (this.dummyT % 70 === 0) c.jump = true; }
    else if (mode === 'attack') { if (this.dummyT % 60 === 0) c.attack = true; }
    else if (mode === 'cpu') return this.think(f, g);
    if (f.state === 'hitstun' && f.hitstun < 4 && mode !== 'stand') c.shield = true;
    return c;
  }

  think(f: Fighter, g: Game): Controls {
    const c = emptyControls(); c.digital = false;
    const st = g.stage, P = this.p, main = st.solids[0];
    const foes = g.fighters.filter((o) => o !== f && o.alive && o.state !== 'dead' && o.state !== 'respawn');
    let t: Fighter | null = null, bd = 1e9;
    for (const o of foes) { const d = Math.hypot(o.x - f.x, o.y - f.y); if (d < bd) { bd = d; t = o; } }
    const cx = main.x + main.w / 2;
    const L = main.x, R = main.x + main.w;

    // ---- hit reactions: DI toward stage + tech
    if (f.state === 'hitstun') {
      c.x = sign(cx - f.x) * 0.9; this.plan = null;
      if (!f.grounded && f.y > -80 && f.y < 60 && Math.random() < 0.25 * P.recov) c.shield = true;
      return c;
    }
    if (f.state === 'grabbed') { c.attack = f.t % 4 < 2; c.x = f.t % 6 < 3 ? 1 : -1; return c; }
    if (f.state === 'hold') { c.attack = f.sf % 12 === 0 && f.sf < 50; if (f.sf > 40 + this.p.react) { const d = Math.random(); if (d < 0.5) c.x = f.facing; else c.cx = f.facing; } return c; }
    if (f.state === 'down') { c.x = t ? sign(t.x - f.x) * (Math.random() < 0.3 ? 1 : 0) : 0; c.attack = f.sf > 20; return c; }
    if (f.state === 'ledge') { if (f.sf > 20 + P.react) { c.y = -1; if (Math.random() < 0.4) c.jump = true; } return c; }
    if (f.state === 'respawn') { if (f.sf > 70) c.jump = true; return c; }
    if (f.state === 'stun') return c;

    // ---- recovery
    const offX = f.x < L - 8 || f.x > R + 8, below = f.y > main.y + 10;
    const offstage = !f.grounded && (offX || (below && f.x > L - 60 && f.x < R + 60));
    if (offstage) {
      this.plan = null;
      const lx = f.x < cx ? L : R;
      c.x = sign(lx - f.x);
      const skill = Math.random() < P.recov;
      const lowY = f.y > main.y + 10;
      if (f.helpless) return c;
      if (f.state === 'attack') { c.x = sign(lx - f.x); c.y = -0.2; return c; }
      if (f.jumpsLeft > 0 && f.vy > 1 && (lowY || f.y > -60) && skill && f.t % 3 === 0) c.jump = true;
      else if (f.jumpsLeft <= 0 && !f.upUsed && (lowY || f.y > -20 || Math.abs(f.x - lx) > 160) && skill) {
        if (f.char.ai.recovery === 'teleport') { c.x = sign(lx - f.x) * 0.7; c.y = lowY ? -0.7 : -0.1; if (Math.abs(f.x - lx) > 100) c.y = -0.3; }
        else c.x = Math.abs(f.x - lx) > 60 ? sign(lx - f.x) * 0.5 : 0;
        if (f.char.ai.recovery !== 'teleport') c.y = -1;
        c.special = f.t % 4 < 2;
      } else if (f.jumpsLeft <= 0 && f.airdodgeUsed === false && f.vy > 6 && Math.random() < 0.01) { c.shield = true; }
      return c;
    }

    if (!t) { c.x = sign(cx - f.x) * (Math.abs(cx - f.x) > 40 ? 1 : 0); return c; }

    // ---- item pickup: grab a nearby useful pickup while grounded and neutral
    if (f.grounded && g.items.length && (f.state === 'idle' || f.state === 'walk' || f.state === 'run') && Math.random() < 0.35) {
      let best: Item | null = null, bd2 = 1e9;
      for (const it of g.items) {
        const useful = it.kind === 'heart' ? f.percent > 35 : it.kind === 'surge' ? f.surge < 100 : true;
        if (!useful) continue;
        const d = Math.abs(it.x - f.x) + Math.abs(it.y - f.y) * 0.5;
        if (d < bd2 && Math.abs(it.x - f.x) < 230) { bd2 = d; best = it; }
      }
      if (best) {
        c.x = Math.abs(best.x - f.x) > 24 ? sign(best.x - f.x) : 0;
        if (best.y < f.y - 60 && Math.abs(best.x - f.x) < 60 && this.jumpT-- <= 0) { c.jump = true; this.jumpT = 25; }
        this.plan = null; return c;
      }
    }

    // ---- Skyforge Surge: unleash the super when charged and a foe is in range
    if (f.surge >= 100 && this.level >= 2 && f.grounded && f.state !== 'attack' && Math.hypot(t.x - f.x, t.y - f.y) < 240 && Math.random() < 0.04) {
      c.shield = true; c.special = true; this.plan = null; return c;
    }

    // ---- defensive reaction
    const dx = t.x - f.x, dy = t.y - f.y, dist = Math.hypot(dx, dy), ad = Math.abs(dx);
    const threat = t.state === 'attack' && t.move && dist < 120 + (t.move.hits.length ? 40 : 0);
    if (this.plan && this.plan.frames > 0) {
      const pl = this.plan; pl.frames--;
      c.x = pl.x; c.y = pl.y; c.cx = pl.cx; c.cy = pl.cy; c.attack = !!pl.attack; c.special = !!pl.special; c.jump = !!pl.jump; c.shield = !!pl.shield; c.grab = !!pl.grab;
      if (pl.frames <= 0) this.plan = null;
      if (!(threat && Math.random() < 0.02)) return c;
    }
    this.cool--;
    if (threat && f.grounded && f.state !== 'attack' && Math.random() < P.shield * 0.12) {
      const r = Math.random();
      if (r < 0.7) this.pl(14 + Math.floor(rnd(0, 10)), { shield: true }); else this.pl(2, { shield: true, x: -sign(dx), y: 0 });
      return c;
    }
    if (f.state === 'attack' && f.move && f.move.chargeAt !== undefined) { c.attack = f.mf < 40; return c; }

    // ---- aerial handling
    if (!f.grounded) {
      if (f.state === 'attack') { c.x = sign(dx) * 0.3; return c; }
      c.x = ad > 30 ? sign(dx) : 0;
      if (this.cool <= 0 && dist < 85 && Math.random() < P.aggr * 0.35) {
        this.cool = 14 + P.react;
        if (dy < -40) this.pl(2, { y: -1, attack: true }); else if (dy > 40 && dist < 70) this.pl(2, { y: 1, attack: true }); else if (dx * f.facing < -10) this.pl(2, { x: -f.facing, attack: true }); else this.pl(2, { x: f.facing * 0.8, attack: true });
        return c;
      }
      if (f.jumpsLeft > 0 && f.vy > 2 && dy < -60 && Math.random() < 0.06) c.jump = true;
      return c;
    }

    // ---- grounded offence
    const chr = f.char.ai;
    const myP = main.y;
    // movement toward / away from target
    let want = 0;
    const range = chr.range;
    if (chr.zoner && ad < range * 0.6) want = -sign(dx);
    else if (ad > range) want = sign(dx);
    const edgeNear = (f.x < L + 30 && want < 0) || (f.x > R - 30 && want > 0);
    const ontop = f.ground?.solid;
    if (edgeNear && ontop) want = 0;
    if (Math.abs(want) > 0) c.x = want * (ad > range + 120 ? 1 : 0.55);
    if (Math.abs(dy) < 30) f.facing = f.facing; // no-op: facing is handled by movement/attacks

    // platform navigation
    if (dy < -90 && ad < 130 && this.jumpT-- <= 0 && Math.random() < 0.15 + P.aggr * 0.1) { c.jump = true; this.jumpT = 25; }
    if (dy > 90 && ad < 60 && f.ground?.plat && Math.random() < 0.05) c.y = 1;
    if (ad > 330 && Math.random() < 0.01) c.jump = true;
    void myP;

    if (this.cool > 0) return c;
    this.cool = P.react + Math.floor(rnd(2, 12) * (1.4 - P.aggr));
    if (Math.random() > 0.35 + P.aggr * 0.6) return c;
    const dir = sign(dx);
    // zoner / projectile
    if (chr.zoner && ad > 110 && ad < 420 && Math.abs(dy) < 120) { this.pl(Math.random() < 0.4 ? 30 : 3, { x: dir * 0.2, special: true }); f.facing = dir as 1 | -1; return c; }
    if (!chr.zoner && chr.projSpecial && ad > 220 && ad < 450 && Math.random() < 0.4) { this.pl(3, { x: chr.projSpecial === 'sspec' ? dir : 0, special: true }); return c; }
    const reach = chr.range + 30;
    if (ad < reach && Math.abs(dy) < 70) {
      const r = Math.random();
      if (t.state === 'shield' && Math.random() < 0.6 + chr.grabby) { this.pl(2, { grab: true, x: dir * 0.3 }); return c; }
      if (Math.random() < chr.grabby * 0.4) { this.pl(2, { grab: true, x: dir * 0.3 }); return c; }
      if (t.percent > 90 && Math.random() < P.smash * 2.2) { this.pl(2, { cx: dir }); return c; }
      if (r < P.smash) this.pl(2, { cx: dir }); else if (r < 0.28) this.pl(2, { x: dir * 0.5, attack: true });
      else if (r < 0.42) this.pl(2, { y: 0.8, attack: true }); else if (r < 0.52 && t.percent > 60) this.pl(2, { special: true, x: dir * 0.8 });
      else if (r < 0.6 && P.aggr > 0.5) this.pl(2, { special: true });
      else this.pl(10, { attack: true, x: 0 });
      return c;
    }
    if (dy < -50 && ad < 70) { this.pl(2, { y: -0.8, attack: true }); return c; }
    if (ad < reach + 80 && Math.random() < 0.3) this.pl(2, { x: dir, attack: true });
    return c;
  }
}
