// Game: owns the match simulation (fighters, projectiles, hazards, effects, camera, rules).
import { Fighter } from './fighter';
import { ROSTER } from './characters';
import { STAGE_DEFS, type Stage } from './stages';
import { AI } from './ai';
import { audio } from './audio';
import { getSettings } from './settings';
import { emptyControls, type Controls, type FighterResult, type FxKind, type Item, type ItemKind, type MatchConfig, type Projectile } from './types';
import { clamp, lerp, rnd, sign, TAU } from './util';
import type { Skel } from './pose';

export type SpawnOpts = Partial<Projectile> & { dx?: number; dy?: number };
export interface Particle {
  k: 'spark' | 'dot' | 'dust' | 'ring' | 'star' | 'bolt' | 'ghost' | 'comet';
  x: number; y: number; vx: number; vy: number; life: number; max: number; size: number; col: string; grav: number; rot: number;
  pts?: number[]; snap?: { f: Fighter; sk: Skel; facing: number; pose: string };
}
export interface HitSpec {
  dmg: number; bkb: number; ks: number; ang: number; stop?: number; fx: FxKind; heal?: number; pull?: number;
  dir: 1 | -1; x: number; y: number; shieldDmg?: number; kind: 'move' | 'proj' | 'hazard' | 'throw'; rehit?: boolean; force?: boolean;
}
export const PLAYER_COLORS = ['#ff4a5a', '#4aa8ff', '#ffd23a', '#4aff8a'];
const FX_COL: Record<FxKind, string[]> = {
  slash: ['#ffffff', '#cfeaff'], blunt: ['#fff0c0', '#ffd27a'], fire: ['#ffd23a', '#ff6a1a'], elec: ['#ffffff', '#5ef2ff'],
  nature: ['#d8ff9a', '#6ad04a'], shadow: ['#e8d8ff', '#7a4fd0'], wind: ['#e8fffb', '#7affea'], magic: ['#ffffff', '#c09aff'],
};
export const ITEM_COL: Record<ItemKind, string> = { heart: '#ff5a7a', surge: '#ffd23a', speed: '#4aff8a', star: '#fff0a0' };
export const ITEM_LABEL: Record<ItemKind, string> = { heart: 'HEAL', surge: 'SURGE +50', speed: 'SPEED', star: 'STAR POWER' };

export class Game {
  stage: Stage; cfg: MatchConfig;
  fighters: Fighter[] = []; projs: Projectile[] = []; particles: Particle[] = [];
  items: Item[] = []; itemT = 0; iid = 0;
  ais: (AI | null)[] = []; controllers: (() => Controls)[] = [];
  time = 0; freezeMax = 0; slowT = 0; slowTog = false; shakeAmt = 0; flashCol = '#fff'; flashA = 0; zoomPunch = 0;
  countdown = 0; over = false; endT = 0; winner = -1; paused = false; suddenDeath = false;
  announce = { text: '', t: 0 };
  cam = { x: 0, y: -120, zoom: 0.8 };
  q = 2; pid = 0; hzHit: Record<string, number> = {};
  timeLimit = 0; onEnd: ((r: FighterResult[]) => void) | null = null; ended = false;
  netSoundTap: ((n: string, v: number) => void) | null = null;
  training = { showBoxes: false, dummy: 'stand' as 'stand' | 'shield' | 'jump' | 'cpu' | 'attack', infiniteShield: false, lastDmg: 0, lastKb: 0, lastMove: '', frameData: true };

  constructor(cfg: MatchConfig, controllers: (() => Controls)[]) {
    this.cfg = cfg; this.stage = STAGE_DEFS[cfg.stage].create();
    const q = getSettings().quality; this.q = q === 'high' ? 2 : q === 'medium' ? 1 : 0;
    const active = cfg.slots.map((s, i) => ({ s, i })).filter((o) => o.s.kind !== 'off');
    active.forEach((o, n) => {
      const f = new Fighter(n, ROSTER[o.s.char], o.s.name);
      f.color = PLAYER_COLORS[o.i]; f.stocks = cfg.mode === 'time' || cfg.mode === 'training' ? 99 : cfg.stocks; f.cpu = o.s.kind === 'cpu'; f.level = o.s.level; f.costume = o.s.costume ?? 0;
      const sp = this.stage.spawns[n % this.stage.spawns.length];
      const side = active.length === 2 ? (n === 0 ? -1 : 1) : (n % 2 === 0 ? -1 : 1);
      f.reset(Math.abs(sp.x) * side * (active.length <= 2 ? 1 : 1) + (active.length > 2 ? (n < 2 ? 0 : side * -40) : 0), sp.y, (-side) as 1 | -1);
      f.state = 'idle'; f.grounded = true; f.ground = { solid: this.stage.solids[0] }; f.invuln = 0;
      this.fighters.push(f);
      this.ais.push(f.cpu ? new AI(f.level) : null);
      this.controllers.push(controllers[o.i] ?? (() => emptyControls()));
    });
    this.timeLimit = cfg.mode === 'time' ? cfg.minutes * 3600 : 0;
    this.countdown = cfg.mode === 'training' ? 0 : 150;
    if (cfg.mode === 'training') for (const f of this.fighters) { if (f.cpu) this.ais[f.idx] = new AI(0); f.surge = 100; }
    this.say(cfg.mode === 'training' ? 'TRAINING' : 'READY', 70);
    this.cam.x = 0; this.cam.y = -120;
  }

  // ------------------------------------------------------------------ helpers used by moves
  snd(n: string, v = 1) { audio.sfx(n, v); this.netSoundTap?.(n, v); }
  say(text: string, t = 60) { this.announce = { text, t }; }
  shake(a: number) { if (getSettings().screenShake && !getSettings().reduceMotion) this.shakeAmt = Math.max(this.shakeAmt, a); }
  flash(col: string, a: number) { this.flashCol = col; this.flashA = Math.max(this.flashA, a); }
  private add(p: Partial<Particle> & Pick<Particle, 'k' | 'x' | 'y'>) {
    if (this.particles.length > (this.q === 2 ? 700 : this.q === 1 ? 350 : 150)) return;
    this.particles.push({ vx: 0, vy: 0, life: 20, max: 20, size: 4, col: '#fff', grav: 0, rot: 0, ...p } as Particle);
  }
  burst(x: number, y: number, col: string, n: number, spd = 4, size = 4, life = 22, up = false) {
    const cnt = Math.ceil(n * (this.q === 2 ? 1 : this.q === 1 ? 0.6 : 0.3));
    for (let i = 0; i < cnt; i++) {
      const a = rnd(0, TAU), s = rnd(0.3, 1) * spd;
      this.add({ k: 'dot', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - (up ? 1 : 0), life: life * rnd(0.6, 1.1), max: life, size: size * rnd(0.6, 1.1), col, grav: up ? -0.02 : 0.08 });
    }
  }
  ring(x: number, y: number, col: string, r = 50, life = 16) { this.add({ k: 'ring', x, y, life, max: life, size: r, col }); }
  dust(x: number, y: number, dir: number, small = 0) {
    const n = small ? 1 : 3;
    for (let i = 0; i < n; i++) this.add({ k: 'dust', x: x + rnd(-8, 8), y: y - 2, vx: dir * rnd(0.5, 2.5), vy: rnd(-1, -0.2), life: 22, max: 22, size: small ? rnd(4, 7) : rnd(6, 11), col: 'rgba(230,225,215,0.7)' });
  }
  spark(x: number, y: number, col: string, ang?: number, n = 6, spd = 7) {
    for (let i = 0; i < n; i++) { const a = (ang ?? rnd(0, TAU)) + rnd(-0.7, 0.7), s = rnd(0.4, 1) * spd; this.add({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rnd(8, 16), max: 16, size: rnd(6, 14), col, rot: a }); }
  }
  star(x: number, y: number, col: string, size: number) { this.add({ k: 'star', x, y, life: 10, max: 10, size, col, rot: rnd(0, 1) }); }
  bolt(x: number, y: number, r: number, col: string) {
    const a = rnd(0, TAU), pts: number[] = [x, y]; let cx = x, cy = y; const n = 5;
    for (let i = 1; i <= n; i++) { const rr = (r * i) / n; cx = x + Math.cos(a + rnd(-0.5, 0.5)) * rr; cy = y + Math.sin(a + rnd(-0.5, 0.5)) * rr; pts.push(cx, cy); }
    this.add({ k: 'bolt', x, y, pts, life: 4, max: 4, size: 2, col });
  }
  pullFx(x: number, y: number, r: number, col: string) { const a = rnd(0, TAU); this.add({ k: 'dot', x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: -Math.cos(a) * 4, vy: -Math.sin(a) * 4, life: 16, max: 16, size: 4, col }); }
  afterimage(f: Fighter, col: string) { this.add({ k: 'ghost', x: f.x, y: f.y, life: 12, max: 12, size: 1, col, snap: { f, sk: JSON.parse(JSON.stringify(f.skel)), facing: f.facing, pose: '' } }); }
  comet(f: Fighter) { this.add({ k: 'comet', x: f.x, y: f.y - f.h * 0.5, life: 18, max: 18, size: 11, col: f.color }); }
  confetti(x: number, y: number, n: number) {
    const cols = ['#ffc93a', '#ff4a5a', '#4aa8ff', '#4aff8a', '#ffffff', '#ff7ad1'];
    const cnt = Math.ceil(n * (this.q === 2 ? 1 : this.q === 1 ? 0.6 : 0.35));
    for (let i = 0; i < cnt; i++) {
      this.add({ k: 'dot', x: x + rnd(-100, 100), y: y + rnd(-30, 30), vx: rnd(-2.6, 2.6), vy: rnd(-5.5, -1.5), life: rnd(40, 75), max: 75, size: rnd(2.5, 5.5), col: cols[Math.floor(rnd(0, cols.length))], grav: 0.07 });
    }
  }

  spawnRaw(owner: number, o: Partial<Projectile>): Projectile {
    const p: Projectile = {
      id: ++this.pid, kind: 'orb', owner, x: 0, y: 0, vx: 0, vy: 0, r: 10, life: 60, age: 0, dmg: 5, bkb: 4, ks: 0.4, ang: 40, grav: 0, hp: 0, fx: 'magic',
      col: '#fff', col2: '#fff', pierce: false, rehit: 0, hitMap: {}, stop: 0, follow: false, face: 1, solidDie: true, reflectable: true, armed: true, heal: 0, pull: 0, scale: 1,
      data: {}, ...o,
    };
    p.data = { ...(o.data ?? {}) };
    this.projs.push(p); return p;
  }
  spawn(f: Fighter, o: SpawnOpts): Projectile {
    const { dx = 0, dy = 0, ...rest } = o;
    return this.spawnRaw(f.idx, { ...rest, x: f.x + dx * f.facing, y: f.y + dy, vx: (rest.vx ?? 0) * f.facing, face: f.facing, fx: rest.fx ?? f.char.fx, col: rest.col ?? f.char.rig.pal.glow, dmg: (rest.dmg ?? 5) * f.dmgOut });
  }

  // ------------------------------------------------------------------ main step
  step() {
    if (this.paused) return;
    if (this.slowT > 0) { this.slowT--; this.slowTog = !this.slowTog; if (this.slowTog) { this.updateFx(); return; } }
    this.time++;
    if (this.countdown > 0) {
      this.countdown--;
      const n = Math.ceil(this.countdown / 50);
      if (this.countdown % 50 === 0 && this.countdown > 0) { this.say(String(n), 45); this.snd('count'); }
      if (this.countdown === 0) { this.say('GO!', 50); this.snd('go'); }
    }
    this.stage.update(this, this.time);
    if (!this.cfg.hazards) { this.stage.hazards = []; this.stage.warn = []; this.stage.wind = null; }
    const live = this.countdown <= 0 && !this.over;
    for (const f of this.fighters) {
      const ctl = live ? this.controlsFor(f) : emptyControls();
      f.update(this, ctl);
    }
    if (live) this.resolveHits(); // no new hits once the match is over
    this.updateProjectiles();
    this.hazards();
    if (live) this.updateItems();
    this.checkKOs();
    this.updateFx();
    this.matchFlow();
  }

  private controlsFor(f: Fighter): Controls {
    // Devil's Black Fog: the doomed fighter is forced to walk off the stage and jump.
    if (f.doomT > 0 && f.alive) return this.doomControls(f);
    // Norrido's possession: the victim's body is driven by the possessor's inputs.
    if (f.possessedBy >= 0 && f.alive) {
      const p = this.fighters[f.possessedBy];
      if (p && p.alive) return this.rawControls(p);
      f.possessedBy = -1; f.possessT = 0;
    }
    // A fighter who is possessing someone else channels (stands transfixed).
    if (this.fighters.some((o) => o.alive && o.possessedBy === f.idx)) return emptyControls();
    return this.rawControls(f);
  }
  private rawControls(f: Fighter): Controls {
    const ai = this.ais[f.idx];
    if (ai) {
      if (this.cfg.mode === 'training') return ai.dummy(f, this, this.training.dummy);
      return ai.think(f, this);
    }
    return this.controllers[f.idx]();
  }
  /** Forced self-KO input: march toward the nearer side blast zone and hop off the edge. */
  private doomControls(f: Fighter): Controls {
    const c = emptyControls();
    const b = this.stage.blast, mid = (b.l + b.r) / 2;
    c.x = f.x >= mid ? 1 : -1;
    c.jump = f.grounded && this.time % 24 < 3; // hop over lips / off the ledge
    c.digital = false;
    return c;
  }

  /** Devil tried to Black-Fog God: God turns the fog to light and redeems Devil into an
   * Angel (already morphed by the move), then God forfeits — letting the Devil player win.
   * Called after a short beat so the transformation reads before the match ends. */
  redeemDevil(devil: Fighter) {
    const god = this.fighters.find((o) => o.isGod && o.alive);
    if (!god || this.over) return;
    this.say('REDEEMED!', 90); this.flash('#fffbe0', 0.4); this.shake(8);
    this.ring(devil.x, devil.y - 44, '#ffffff', 150, 26);
    this.burst(devil.x, devil.y - 44, '#fff3b0', 30, 9, 6, 34);
    this.burst(god.x, god.y - 44, '#fffbe0', 24, 8, 6, 30);
    this.forfeit(god, devil); // God yields; the redeemed Angel takes the game
  }
  /** End the match immediately with `winner` victorious; `loser` gives up (keeps rendering). */
  forfeit(loser: Fighter, winner: Fighter) {
    if (this.over) return;
    loser.stocks = 0; loser.possessedBy = -1; loser.doomT = 0;
    this.over = true; this.endT = 0; this.winner = winner.idx;
    this.say('GAME!', 120); this.snd('win'); this.slowT = 40;
    for (const f of this.fighters) f.releaseGrabs();
  }

  // ------------------------------------------------------------------ hits
  private overlapRect(x: number, y: number, r: number, rc: { x1: number; x2: number; y1: number; y2: number }) {
    const cx = clamp(x, rc.x1, rc.x2), cy = clamp(y, rc.y1, rc.y2);
    return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r;
  }
  private hitsFighter(x: number, y: number, r: number, v: Fighter) {
    if (v.state === 'shield') { const sr = 26 + v.shield * 0.16; return Math.hypot(x - v.x, y - (v.y - v.h * 0.45)) <= r + sr; }
    return this.overlapRect(x, y, r, v.hurtRect());
  }

  private resolveHits() {
    for (const a of this.fighters) {
      if (!a.alive || a.state !== 'attack' || !a.move || a.hitstop > 0) continue;
      const hbs = a.activeHits(); if (!hbs.length) continue;
      for (const w of hbs) {
        for (const p of this.projs) {
          if (p.hp > 0 && p.owner !== a.idx && !p.dead && Math.hypot(p.x - w.x, p.y - w.y) < p.r + w.r && a.hitSet[-p.id] === undefined) {
            a.hitSet[-p.id] = a.mf; p.hp -= w.hb.dmg * a.hitMul(); this.spark(p.x, p.y, '#fff'); this.snd('hit1', 0.6); a.hitstop = 3;
            if (p.hp <= 0) { p.dead = true; this.burst(p.x, p.y, p.col, 16, 5); this.snd('explode', 0.3); }
          }
        }
        for (const v of this.fighters) {
          if (v === a || !v.alive) continue;
          const last = a.hitSet[v.idx];
          if (last !== undefined && !(w.hb.rehit && a.mf - last >= w.hb.rehit)) continue;
          if (!this.hitsFighter(w.x, w.y, w.r, v)) continue;
          if (w.hb.grab) {
            if (v.hittable() && !v.heldBy && !v.holding && !['hitstun', 'ledge', 'climb', 'hold', 'grabbed', 'throw', 'respawn'].includes(v.state)) {
              a.hitSet[v.idx] = a.mf; a.grabVictim(this, v, a.move.autoThrow ?? null); a.hitstop = 0;
            }
            continue;
          }
          a.hitSet[v.idx] = a.mf;
          const m = a.hitMul(), hb = w.hb;
          const ok = this.hit(a, v, {
            dmg: hb.dmg * m, bkb: hb.bkb, ks: hb.ks, ang: hb.ang, stop: hb.stop, fx: hb.fx ?? a.char.fx, heal: hb.heal, pull: hb.pull,
            dir: a.facing, x: w.x, y: w.y, kind: 'move', shieldDmg: hb.shieldDmg, rehit: !!hb.rehit,
          });
          if (ok && hb.pull === undefined) { /* normal */ }
        }
      }
    }
  }

  /** Apply a hit. Returns true if it connected. */
  hit(att: Fighter | null, v: Fighter, s: HitSpec): boolean {
    if (this.over) return false; // freeze all damage after GAME! so stats / the winner can't change
    // God smites through shields, counters, armor and invulnerability — every hit is a one-shot KO.
    const god = !!att && att.isGod && att !== v && v.alive && v.state !== 'dead' && v.state !== 'respawn' && v.state !== 'win';
    const force = s.force || god;
    if (god) s = { ...s, bkb: Math.max(s.bkb, 13), ks: Math.max(s.ks, 1.5), stop: 6 };
    if (!force && !v.hittable()) return false;
    if (v.isCountering() && !force) {
      v.triggerCounter(this, att); v.hitstop = 10; if (att) att.hitstop = 14;
      this.ring(s.x, s.y, '#ffffff', 70, 14); this.star(s.x, s.y, '#fff', 40); this.snd('parry'); this.shake(3); return true;
    }
    if (v.state === 'shield' && !force) {
      if (v.parryT > 0) {
        v.hitstop = 10; if (att) att.hitstop = 28; v.invuln = 8; this.ring(v.x, v.y - v.h * 0.45, '#ffffff', 80, 18); this.star(v.x, v.y - v.h * 0.45, '#9fe8ff', 56);
        this.snd('parry'); this.say('PARRY!', 24); this.flash('#9fe8ff', 0.15); return true;
      }
      v.shield -= s.dmg * (s.shieldDmg ?? 1) * 1.15 + 2;
      v.vx = s.dir * clamp(1.5 + s.dmg * 0.22, 1.5, 6);
      const hs = s.rehit ? 2 : clamp(Math.floor(s.dmg / 3) + 3, 3, 12);
      v.hitstop = hs; if (att) att.hitstop = hs; this.spark(s.x, s.y, '#9fe8ff', s.dir > 0 ? 0 : Math.PI, 4, 5); this.snd('shieldHit', 0.7);
      if (v.shield <= 0) { v.shield = 0; }
      return true;
    }
    const armor = v.armorThreshold();
    const raw = god ? 999 : s.dmg;
    v.percent += raw; v.flash = 4; v.lastHitBy = att ? att.idx : -1; v.lastHitT = this.time;
    v.surge = Math.min(100, v.surge + raw * 0.45); // taking damage builds the super (comeback)
    if (att) { att.dmgDealt += raw; att.surge = Math.min(100, att.surge + raw * 0.9); if (s.heal) att.percent = Math.max(0, att.percent - raw * s.heal); }
    if (s.heal && att && att.alive) this.burst(att.x, att.y - 40, '#8aff9a', 2, 2, 3, 18, true);
    v.comboHits++; v.comboDmg += raw; v.comboT = 80;
    if (this.cfg.mode === 'training' && v.cpu) { this.training.lastDmg = raw; this.training.lastMove = att?.lastMoveName ?? 'Hazard'; }
    const cols = FX_COL[s.fx] ?? FX_COL.slash;
    if (armor >= raw) {
      v.hitstop = 6; if (att) att.hitstop = 6; this.spark(s.x, s.y, cols[0], undefined, 6); this.snd('hit2', 0.7); this.shake(2); v.sx = 1.1; v.sy = 0.9; return true;
    }
    const wf = Math.pow(100 / v.stats.weight, 0.6);
    let speed: number, ang = s.ang * Math.PI / 180; if (s.dir < 0) ang = Math.PI - ang;
    let stun: number;
    if (s.pull && att) {
      const dx = att.x - v.x, dy = (att.y - 42) - (v.y - 42);
      ang = Math.atan2(-dy, dx); speed = s.bkb + s.pull * 2; stun = 9;
    } else {
      speed = (s.bkb + s.ks * 12 * ((v.percent + 2 * raw) / 100)) * wf;
      stun = Math.floor(speed * 1.55) + 3;
      if (speed > 6) { // directional influence
        const ax = Math.cos(ang), ay = -Math.sin(ang), sx = v.ctl.x, sy = v.ctl.y;
        const cross = ax * sy - ay * sx; ang -= clamp(cross, -1, 1) * 0.22;
      }
    }
    if (v.grounded && Math.sin(ang) < 0.1 && speed > 4) speed *= 1.05;
    v.launch(ang, speed, stun);
    if (god) { // divine judgment — white flash, golden shockwave, "SMITTEN!"
      this.flash('#fffbe0', 0.28); this.ring(v.x, v.y - 40, '#fff3b0', 140, 22); this.star(v.x, v.y - 40, '#ffffff', 64);
      this.burst(v.x, v.y - 40, '#fff3b0', 24, 9, 6, 30); this.say('SMITTEN!', 36); this.shake(11); this.zoomPunch = 0.09;
    }
    // juice
    const heavy = speed > 15, mid = speed > 9;
    const base = s.rehit ? 2 : clamp(Math.floor(raw / 3) + 4, 4, 18) + (s.stop ?? 0);
    const hs = Math.round(base * getSettings().hitstopScale * (heavy ? 1.3 : 1));
    v.hitstop = hs + 1; if (att) att.hitstop = hs;
    const a = Math.atan2(-Math.sin(ang), Math.cos(ang));
    this.spark(s.x, s.y, cols[0], a, 4 + Math.min(14, Math.floor(raw)), 5 + speed * 0.4);
    this.spark(s.x, s.y, cols[1], a, 3 + Math.min(8, Math.floor(raw / 2)), 4 + speed * 0.3);
    this.star(s.x, s.y, cols[0], 22 + Math.min(40, raw * 2.2));
    if (mid) this.ring(s.x, s.y, cols[1], 30 + speed * 2, 14);
    this.snd(heavy ? 'hit3' : mid ? 'hit2' : 'hit1', clamp(0.6 + raw / 20, 0.6, 1.2));
    if (heavy) { this.shake(clamp(speed * 0.35, 4, 13)); this.zoomPunch = 0.05; this.flash('#ffffff', 0.12); }
    else if (mid) this.shake(2.5);
    if (s.fx === 'fire' || s.fx === 'elec') this.burst(s.x, s.y, cols[1], 6, 4, 4, 18);
    this.training.lastKb = speed;
    return true;
  }

  /** Direct damage + launch used by throws/pummel (bypasses shield / hit-detect). */
  hurtDirect(att: Fighter, v: Fighter, dmg: number, bkb: number, ks: number, ang: number, snd: string, launch = false) {
    if (!launch) {
      v.percent += dmg; att.dmgDealt += dmg; v.flash = 4; v.lastHitBy = att.idx; v.lastHitT = this.time;
      v.surge = Math.min(100, v.surge + dmg * 0.45); att.surge = Math.min(100, att.surge + dmg * 0.9);
      this.spark(v.x, v.y - 40, '#fff', undefined, 4, 4); this.snd(snd, 0.6); v.sx = 1.12; v.sy = 0.9; this.training.lastDmg = dmg; this.training.lastMove = 'Pummel'; return;
    }
    this.hit(att, v, { dmg, bkb, ks, ang, stop: 4, fx: att.char.fx, dir: att.facing, x: v.x, y: v.y - 40, kind: 'throw', force: true });
  }

  private hazards() {
    for (const hz of this.stage.hazards) {
      for (const v of this.fighters) {
        if (!v.alive || !v.hittable()) continue;
        if (!this.overlapRect(v.x, v.y - v.h / 2, 4, { x1: hz.x, x2: hz.x + hz.w, y1: hz.y, y2: hz.y + hz.h }) && !(v.x > hz.x - v.w / 2 && v.x < hz.x + hz.w + v.w / 2 && v.y > hz.y && v.y - v.h < hz.y + hz.h)) continue;
        const key = `${v.idx}:${hz.id}`;
        if (this.hzHit[key] !== undefined && this.time - this.hzHit[key] < 40) continue;
        this.hzHit[key] = this.time;
        this.hit(null, v, { dmg: hz.dmg, bkb: hz.bkb, ks: hz.ks, ang: hz.ang, fx: 'fire', dir: sign(v.x - (hz.x + hz.w / 2)) as 1 | -1, x: v.x, y: v.y - 40, kind: 'hazard' });
      }
    }
  }

  // ------------------------------------------------------------------ projectiles
  private updateProjectiles() {
    const st = this.stage;
    for (const p of this.projs) {
      if (p.dead) continue;
      p.age++;
      p.tick?.(p, this);
      if (p.dead) continue;
      if (!p.follow) { p.vy += p.grav; p.x += p.vx; p.y += p.vy; }
      if (p.age >= p.life) { p.dead = true; continue; }
      if (p.x < st.blast.l - 100 || p.x > st.blast.r + 100 || p.y < st.blast.t - 100 || p.y > st.blast.b + 100) { p.dead = true; continue; }
      const bounces = p.data.bounces;
      if (p.solidDie || bounces !== undefined) {
        for (const s of st.solids) {
          if (p.x > s.x && p.x < s.x + s.w && p.y + p.r * 0.6 > s.y && p.y < s.y + s.h) {
            if (bounces !== undefined && p.data.bounces > 0) { p.data.bounces--; p.y = s.y - p.r * 0.6; p.vy = -Math.abs(p.vy) * 0.62; this.dust(p.x, s.y, 1); this.shake(2); this.snd('land', 0.6); p.hitMap = {}; }
            else if (p.solidDie) { p.dead = true; this.burst(p.x, p.y, p.col, 8, 3); }
          }
        }
      }
      if (p.dead || p.data.passive) continue;
      const owner = this.fighters[p.owner];
      for (const v of this.fighters) {
        if (v.idx === p.owner || !v.alive) continue;
        const last = p.hitMap[v.idx];
        if (last !== undefined && !(p.rehit && p.age - last >= p.rehit)) continue;
        if (!this.hitsFighter(p.x, p.y, p.r, v)) continue;
        if (v.reflectT > 0 && p.reflectable) {
          p.owner = v.idx; p.vx = -p.vx * 1.25; p.vy *= 1.25; p.dmg *= 1.4; p.face = (-p.face) as 1 | -1; p.follow = false; p.hitMap = {}; p.age = Math.min(p.age, p.life - 40);
          this.ring(p.x, p.y, '#c0f0ff', 50, 14); this.star(p.x, p.y, '#fff', 40); this.snd('parry'); this.say('REFLECT!', 24); break;
        }
        if (!v.hittable() && v.state !== 'shield') continue;
        p.hitMap[v.idx] = p.age;
        const dir = (Math.abs(p.vx) > 0.4 ? sign(p.vx) : p.kind === 'whip' ? p.face : sign(v.x - p.x)) as 1 | -1;
        this.hit(owner ?? null, v, { dmg: p.dmg, bkb: p.bkb, ks: p.ks, ang: p.ang, stop: p.stop, fx: p.fx, heal: p.heal || undefined, pull: p.pull || undefined, dir, x: p.x, y: p.y, kind: 'proj', rehit: !!p.rehit });
        if (!p.pierce) { p.dead = true; break; }
      }
    }
    for (const p of this.projs) if (p.dead && p.onDie) { p.onDie(p, this); p.onDie = undefined; }
    this.projs = this.projs.filter((p) => !p.dead);
  }

  // ------------------------------------------------------------------ items (battlefield pickups)
  get itemsEnabled() { return (this.cfg.items ?? true) && this.cfg.mode !== 'training' && !this.suddenDeath; }

  private spawnItem() {
    const main = this.stage.solids[0];
    const roll = Math.random();
    const kind: ItemKind = roll < 0.32 ? 'heart' : roll < 0.62 ? 'surge' : roll < 0.88 ? 'speed' : 'star';
    const x = rnd(main.x + 50, main.x + main.w - 50);
    const it: Item = { id: ++this.iid, kind, x, y: main.y - 300, vx: rnd(-0.4, 0.4), vy: 0, age: 0, life: 900, grounded: false, r: 15 };
    this.items.push(it);
    this.ring(x, it.y, ITEM_COL[kind], 30, 20); this.snd('warp', 0.4);
  }

  private updateItems() {
    if (!this.itemsEnabled) { if (this.items.length) this.items = []; return; }
    this.itemT++;
    if (this.itemT >= 420 && this.items.length < 3) { this.itemT = 0; this.spawnItem(); }
    const st = this.stage;
    for (const it of this.items) {
      it.age++;
      if (!it.grounded) {
        it.vy = Math.min(it.vy + 0.35, 7); it.x += it.vx; it.y += it.vy;
        for (const s of st.solids) if (it.x > s.x && it.x < s.x + s.w && it.y + it.r >= s.y && it.y < s.y + s.h) { it.y = s.y - it.r; it.vy = 0; it.vx = 0; it.grounded = true; this.dust(it.x, s.y, 1, 1); break; }
        if (!it.grounded) for (const p of st.plats) if (p.active && Math.abs(it.x - p.x) <= p.w / 2 && it.vy >= 0 && it.y + it.r >= p.y && it.y < p.y + 10) { it.y = p.y - it.r; it.vy = 0; it.vx = 0; it.grounded = true; break; }
        if (it.y > st.blast.b + 60) it.age = it.life; // fell past the blast zone
      }
      if (it.age >= it.life) continue;
      for (const f of this.fighters) {
        if (!f.alive || f.state === 'dead' || f.state === 'respawn') continue;
        if (Math.abs(f.x - it.x) < f.w * 0.5 + it.r && Math.abs((f.y - f.h * 0.5) - it.y) < f.h * 0.5 + it.r) { this.pickup(f, it); it.age = it.life; break; }
      }
    }
    this.items = this.items.filter((it) => it.age < it.life);
  }

  private pickup(f: Fighter, it: Item) {
    const col = ITEM_COL[it.kind];
    switch (it.kind) {
      case 'heart': f.percent = Math.max(0, f.percent - 30); this.snd('heal'); break;
      case 'surge': f.surge = Math.min(100, f.surge + 50); this.snd('charge'); break;
      case 'speed': f.speedT = 360; this.snd('warp'); break;
      case 'star': f.starT = 300; this.snd('magic'); this.say('STAR POWER!', 50); break;
    }
    this.burst(it.x, it.y, col, 18, 5, 4, 24, true); this.ring(it.x, it.y, col, 46, 16); this.star(it.x, it.y, '#ffffff', 30);
    this.training.lastMove = ITEM_LABEL[it.kind];
  }

  // ------------------------------------------------------------------ KO / respawn / flow
  private checkKOs() {
    const b = this.stage.blast;
    for (const f of this.fighters) {
      if (this.over && f.idx === this.winner) continue; // the winner can't be KO'd during the victory sequence
      if (f.alive && f.state !== 'dead' && (f.x < b.l || f.x > b.r || f.y < b.t || f.y > b.b)) this.ko(f);
      if (!f.alive && f.state === 'dead' && f.respT <= 0 && !this.over) {
        if ((this.cfg.mode !== 'stock' && !this.suddenDeath) || f.stocks > 0) f.startRespawn(this);
      }
    }
  }
  ko(f: Fighter) {
    const b = this.stage.blast;
    const ex = clamp(f.x, b.l, b.r), ey = clamp(f.y, b.t, b.b);
    f.alive = false; f.state = 'dead'; f.respT = 80; f.falls++; f.releaseGrabs(); f.releaseLedge(); f.move = null;
    if (this.cfg.mode === 'stock' || this.suddenDeath) f.stocks--;
    const credited = f.lastHitBy >= 0 && this.time - f.lastHitT < 360 ? this.fighters[f.lastHitBy] : null;
    if (credited && credited !== f) credited.kos++;
    const angle = Math.atan2(f.y - ey + 0.001, f.x - ex + 0.001);
    this.burst(ex, ey, f.color, 50, 14, 8, 40);
    for (let i = 0; i < 6; i++) this.star(ex + rnd(-30, 30), ey + rnd(-30, 30), '#fff', rnd(40, 90));
    // directional comet streak along the exit trajectory so the KO reads which way they flew
    for (let i = 0; i < 4; i++) this.star(ex + Math.cos(angle) * (24 + i * 20), ey + Math.sin(angle) * (24 + i * 20), '#fff', rnd(50, 90) - i * 10);
    this.add({ k: 'ring', x: ex, y: ey, life: 30, max: 30, size: 220, col: f.color });
    this.add({ k: 'ring', x: ex, y: ey, life: 22, max: 22, size: 140, col: '#fff' });
    this.snd('ko'); this.shake(14); this.flash('#ffffff', 0.35); this.zoomPunch = 0.08;
    const lastStock = this.cfg.mode === 'stock' && f.stocks <= 0;
    if (lastStock || this.fighters.filter((o) => o.alive).length <= 1) this.slowT = 50; else this.slowT = 16;
    f.data.koX = ex; f.data.koY = ey;
  }

  private matchFlow() {
    const cfg = this.cfg;
    if (cfg.mode === 'training') return;
    if (!this.over) {
      let end = false;
      if (cfg.mode === 'stock' || this.suddenDeath) end = this.fighters.filter((f) => f.stocks > 0).length <= 1;
      else if (this.time - 150 >= this.timeLimit) end = true;
      if (end) {
        const w = this.computeWinner();
        if (w === -1 && !this.suddenDeath) { this.enterSuddenDeath(); return; } // tie → sudden death, not a draw
        this.over = true; this.endT = 0; this.winner = w;
        this.say(cfg.mode === 'time' && !this.suddenDeath && this.time - 150 >= this.timeLimit ? 'TIME!' : 'GAME!', 120); this.snd('win'); this.slowT = 40;
        for (const f of this.fighters) f.releaseGrabs();
      }
    } else {
      this.endT++;
      if (this.endT === 60 && this.winner >= 0) {
        const w = this.fighters[this.winner];
        if (w.alive) {
          w.enter('win'); w.invuln = 999;
          this.confetti(w.x, w.y - w.h, 64);
          this.ring(w.x, w.y - w.h * 0.5, w.color, 130, 30);
          this.star(w.x, w.y - w.h * 0.6, '#ffffff', 70);
          this.snd('win');
        }
      }
      if (this.endT > 60 && this.endT < 285 && this.endT % 5 === 0 && this.winner >= 0) {
        const w = this.fighters[this.winner];
        if (w.alive) this.confetti(w.x, w.y - w.h - 50, 4);
      }
      if (this.endT > 300 && !this.ended) { this.ended = true; this.onEnd?.(this.results()); }
    }
  }
  private enterSuddenDeath() {
    this.suddenDeath = true; this.over = false; this.endT = 0; this.winner = -1;
    this.projs = []; this.particles = []; this.items = []; this.itemT = 0; this.hzHit = {};
    const sp = this.stage.spawns;
    this.fighters.forEach((f, i) => {
      const s = sp[i % sp.length];
      f.reset(Math.abs(s.x) * (i % 2 ? 1 : -1), s.y, (i % 2 ? -1 : 1) as 1 | -1);
      f.state = 'idle'; f.grounded = true; f.ground = { solid: this.stage.solids[0] };
      f.stocks = 1; f.percent = 300; f.surge = 0; f.invuln = 90;
    });
    this.say('SUDDEN DEATH', 130); this.snd('thunder'); this.snd('ko', 0.7); this.flash('#ff3a3a', 0.4); this.shake(10);
  }
  private computeWinner() {
    const fs = this.fighters; let best = -1, bs = -1e9, tie = false;
    for (const f of fs) {
      const score = (this.cfg.mode === 'stock' || this.suddenDeath) ? f.stocks * 1000 - f.percent : (f.kos - f.falls) * 1000 - f.percent;
      if (score > bs + 0.001) { bs = score; best = f.idx; tie = false; } else if (Math.abs(score - bs) < 0.001) tie = true;
    }
    return tie ? -1 : best;
  }
  results(): FighterResult[] {
    return this.fighters.map((f) => ({ idx: f.idx, name: f.name, char: ROSTER.indexOf(f.char), kos: f.kos, falls: f.falls, dmgDealt: Math.round(f.dmgDealt), stocks: f.stocks, winner: f.idx === this.winner, cpu: f.cpu }));
  }
  get timeLeft() { return this.timeLimit ? Math.max(0, this.timeLimit - Math.max(0, this.time - 150)) : 0; }

  // training helpers
  resetTraining() {
    const sp = this.stage.spawns;
    this.fighters.forEach((f, i) => {
      const s = sp[i % sp.length], side = i % 2 === 0 ? -1 : 1;
      f.reset(Math.abs(s.x) * side, s.y, (-side) as 1 | -1);
      f.state = 'idle'; f.grounded = true; f.ground = { solid: this.stage.solids[0] }; f.comboHits = 0; f.gauge = 0; f.surge = 100;
    });
    this.projs = []; this.items = []; this.training.lastDmg = 0;
  }
  setPercent(p: number) { for (const f of this.fighters) f.percent = p; }

  // ------------------------------------------------------------------ fx update + camera
  private updateFx() {
    for (const p of this.particles) {
      p.life--;
      if (p.k === 'bolt' || p.k === 'ring' || p.k === 'star' || p.k === 'ghost') continue;
      p.vy += p.grav; p.x += p.vx; p.y += p.vy;
      if (p.k === 'dust') { p.vx *= 0.92; p.size += 0.35; }
      if (p.k === 'spark') { p.vx *= 0.9; p.vy *= 0.9; }
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    this.shakeAmt *= 0.84; if (this.shakeAmt < 0.2) this.shakeAmt = 0;
    this.flashA *= 0.86; if (this.flashA < 0.01) this.flashA = 0;
    this.zoomPunch *= 0.88;
    if (this.announce.t > 0) this.announce.t--;
  }

  updateCamera(W: number, H: number) {
    const st = this.stage;
    // victory: push in on the winner for the end-of-match spotlight
    if (this.over && this.winner >= 0 && this.endT > 25) {
      const wf = this.fighters[this.winner];
      if (wf.state !== 'dead') {
        const bw = 400, bh = wf.h + 240;
        const zoom = clamp(Math.min(W / bw, H / bh), 0.7, 1.35);
        this.cam.x = lerp(this.cam.x, wf.x, 0.06);
        this.cam.y = lerp(this.cam.y, wf.y - wf.h * 0.5 - 20, 0.06);
        this.cam.zoom = lerp(this.cam.zoom, zoom, 0.05);
        return;
      }
    }
    let minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, n = 0;
    for (const f of this.fighters) {
      if (f.state === 'dead') continue;
      n++; minX = Math.min(minX, f.x - 80); maxX = Math.max(maxX, f.x + 80); minY = Math.min(minY, f.y - f.h - 80); maxY = Math.max(maxY, f.y + 50);
    }
    if (!n) { minX = -300; maxX = 300; minY = -250; maxY = 60; }
    minX = Math.min(minX, -260); maxX = Math.max(maxX, 260); minY = Math.min(minY, -300); maxY = Math.max(maxY, 100);
    const bw = maxX - minX + 140, bh = maxY - minY + 120;
    let zoom = Math.min(W / bw, H / bh); zoom = clamp(zoom, 0.38, 1.1);
    const tx = clamp((minX + maxX) / 2, st.cam.l, st.cam.r), ty = clamp((minY + maxY) / 2, st.cam.t, st.cam.b);
    this.cam.x = lerp(this.cam.x, tx, 0.08); this.cam.y = lerp(this.cam.y, ty, 0.08); this.cam.zoom = lerp(this.cam.zoom, zoom, 0.07);
  }
}
