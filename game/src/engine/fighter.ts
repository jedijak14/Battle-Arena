// Fighter: input buffering, state machine, movement/physics, move execution and procedural animation.
import type { CharDef, CharStats, Controls, Move, Hitbox, Throw } from './types';
import { emptyControls } from './types';
import { attackPose, basePose, fullPose, mixPose, solveSkel, TEMPLATES, approachPose, type Pose, type Skel } from './pose';
import type { Game } from './game';
import type { Ledge, Plat, Solid } from './stages';
import { clamp, easeOut, lerp, sign } from './util';
import { getSettings } from './settings';
import type { FView } from './rigs';

export const BUF = 6;
export type FState =
  | 'idle' | 'walk' | 'run' | 'crouch' | 'jumpsquat' | 'air' | 'land' | 'attack' | 'hitstun' | 'down' | 'getup'
  | 'shield' | 'dodge' | 'roll' | 'airdodge' | 'hold' | 'grabbed' | 'throw' | 'ledge' | 'climb' | 'respawn' | 'dead' | 'stun' | 'win';

interface TrailPt { bx: number; by: number; tx: number; ty: number; age: number }
export interface WorldHit { x: number; y: number; r: number; hb: Hitbox; i: number }

export class Fighter {
  idx: number; char: CharDef; stats: CharStats; name: string;
  cpu = false; level = 2; color = '#fff';
  // God's Smash morph: char swaps to a random fighter for a while; baseChar remembers the
  // true form so the one-shot passive and the revert survive the transformation.
  baseChar: CharDef | null = null; morphT = 0;
  // Mind control: Norrido possesses a foe (possessedBy = controller idx, routes their input);
  // Devil's Black Fog dooms a foe to walk off the stage (doomT). Both black out the eyes.
  possessedBy = -1; possessT = 0; doomT = 0; doomBy = -1; redeemT = 0;
  boulderT = 0; // Rock's Boulder Form: renders as a huge rolling boulder while > 0
  x = 0; y = 0; vx = 0; vy = 0; facing: 1 | -1 = 1; grounded = false;
  ground: { solid?: Solid; plat?: Plat } | null = null;
  percent = 0; stocks = 3; kos = 0; falls = 0; dmgDealt = 0; alive = true; respT = 0;
  state: FState = 'air'; sf = 0;
  ctl: Controls = emptyControls(); prev: Controls = emptyControls(); prevX2 = 0; prevY2 = 0;
  buf = { attack: 99, special: 99, jump: 99, shield: 99, grab: 99, cs: 99, down: 99 };
  fl = { l: 99, r: 99, u: 99, d: 99 };
  csDir: 'u' | 'd' | 'f' | 'b' = 'f';
  // moves
  move: Move | null = null; moveKey = ''; mf = 0; charge = 0; hitSet: Record<number, number> = {}; counterTrig = false;
  data: Record<string, number> = {};
  // status
  jumpsLeft: number; fastFall = false; dropT = 0; invuln = 0; armorT = 0; buffT = 0; dmgMul = 1; reflectT = 0; hideT = 0;
  gauge = 0; gaugeT = 0; upUsed = false; airdodgeUsed = false; helpless = false; ledgeCd = 0; lag = 0;
  surge = 0; costume = 0; // Skyforge Surge super meter (0..100) + alternate palette index
  speedT = 0; starT = 0; // item buffs: Speed Boot (frames) / Starman invincibility (frames)
  shield = 100; parryT = 0; parryCd = 0; shieldBreakT = 0;
  hitstun = 0; hitstop = 0; kdx = 0; kdy = 0; kmag = 0; gvy = 0; tumble = false; bounced = false; spin = 0; lastHitBy = -1; lastHitT = 0;
  holding: Fighter | null = null; heldBy: Fighter | null = null; holdT = 0; pummelT = 0; autoThrow: Move['autoThrow'] | null = null;
  throwSpec: Throw | null = null; rollDir = 1; dodgeFace = 1;
  ledge: Ledge | null = null; climbFrom = { x: 0, y: 0 }; climbTo = { x: 0, y: 0 };
  // visuals
  pose: Pose; skel!: Skel; phase = 0; sx = 1; sy = 1; flash = 0; trail: TrailPt[] = []; t = 0; blinkT = 120;
  comboHits = 0; comboDmg = 0; comboT = 0; lastMoveName = ''; frameInfo = '';
  respawnPlat = 0; trailCol = '#ffffff';

  constructor(idx: number, char: CharDef, name: string) {
    this.idx = idx; this.char = char; this.stats = char.stats; this.name = name; this.jumpsLeft = char.stats.jumps;
    this.pose = fullPose(basePose(), char.rig.idle);
    this.solve();
  }

  get w() { return this.stats.w; }
  get h() { return this.stats.h; }
  get idlePose(): Pose { return fullPose(basePose(), this.char.rig.idle); }
  get onGround() { return this.grounded; }
  /** True for God even while morphed into another fighter — the almighty always one-shots. */
  get isGod() { return (this.baseChar ?? this.char).id === 'god'; }
  /** The 3-button kit of the true form (persists through God's morph). */
  get kit3() { return (this.baseChar ?? this.char).kit3; }

  /** God's Smash: become a random fighter for a while, then revert to the divine form. */
  morphTo(g: Game, char: CharDef) {
    if (!this.baseChar) this.baseChar = this.char;
    this.char = char; this.morphT = 420;
    this.pose = fullPose(basePose(), char.rig.idle);
    g.flash('#ffffff', 0.28); g.shake(6); g.zoomPunch = 0.06;
    g.ring(this.x, this.y - 44, '#fff3b0', 100, 20);
    g.burst(this.x, this.y - 44, char.rig.pal.glow, 26, 8, 6, 30);
    g.afterimage(this, '#fff3b0'); g.snd('warp'); g.say(char.name.toUpperCase() + '!', 42);
  }

  reset(x: number, y: number, face: 1 | -1) {
    this.x = x; this.y = y; this.vx = this.vy = 0; this.facing = face; this.grounded = false; this.ground = null;
    this.percent = 0; this.alive = true; this.move = null; this.state = 'air'; this.sf = 0; this.charge = 0; this.jumpsLeft = this.stats.jumps;
    this.armorT = this.buffT = this.reflectT = this.hideT = 0; this.dmgMul = 1; this.helpless = false; this.upUsed = false; this.airdodgeUsed = false;
    this.holding = this.heldBy = null; this.ledge = null; this.hitstop = 0; this.shield = 100; this.invuln = 0; this.trail = []; this.surge = 0;
    this.speedT = this.starT = 0; this.lastHitBy = -1; this.lastHitT = 0; this.comboHits = this.comboDmg = this.comboT = 0;
    if (this.baseChar) { this.char = this.baseChar; this.baseChar = null; } this.morphT = 0;
    this.possessedBy = -1; this.possessT = 0; this.doomT = 0; this.doomBy = -1; this.redeemT = 0; this.boulderT = 0;
  }

  // ------------------------------------------------------------------ input
  private readInput(c: Controls) {
    // 3-button fighters (Norrido / God / Devil) only Jump, Attack and their signature
    // button: strip shield / grab / smash / c-stick so they truly have three controls.
    if (this.kit3) c = { ...c, shield: false, grab: false, smash: false, cx: 0, cy: 0 };
    const p = this.ctl; this.prevX2 = p.x; this.prevY2 = p.y; this.prev = p; this.ctl = c;
    const edge = (now: boolean, was: boolean, k: keyof Fighter['buf']) => { if (now && !was) this.buf[k] = 0; else this.buf[k] = Math.min(99, this.buf[k] + 1); };
    edge(c.attack || c.smash, p.attack || p.smash, 'attack');
    edge(c.special, p.special, 'special');
    edge(c.jump, p.jump, 'jump');
    edge(c.shield, p.shield, 'shield');
    edge(c.grab, p.grab, 'grab');
    const cm = Math.hypot(c.cx, c.cy), pm = Math.hypot(p.cx, p.cy);
    if (cm > 0.55 && pm <= 0.4) {
      this.buf.cs = 0;
      if (Math.abs(c.cx) > Math.abs(c.cy)) this.csDir = c.cx * this.facing > 0 ? 'f' : 'b'; else this.csDir = c.cy < 0 ? 'u' : 'd';
    } else this.buf.cs = Math.min(99, this.buf.cs + 1);
    const fx = (now: boolean, was2: boolean, k: 'l' | 'r' | 'u' | 'd') => { if (now && !was2) this.fl[k] = 0; else this.fl[k] = Math.min(99, this.fl[k] + 1); };
    const lowX = Math.max(Math.abs(p.x), Math.abs(this.prevX2)), lowY = Math.max(Math.abs(p.y), Math.abs(this.prevY2));
    fx(c.x > 0.72 && lowX < 0.55, false, 'r'); fx(c.x < -0.72 && lowX < 0.55, false, 'l');
    fx(c.y < -0.72 && lowY < 0.55, false, 'u'); fx(c.y > 0.72 && lowY < 0.55, false, 'd');
    if (c.digital) { // digital pads flick the instant the key goes down
      if (c.x > 0.5 && p.x <= 0.5) this.fl.r = 0; if (c.x < -0.5 && p.x >= -0.5) this.fl.l = 0;
      if (c.y < -0.5 && p.y >= -0.5) this.fl.u = 0; if (c.y > 0.5 && p.y <= 0.5) this.fl.d = 0;
    }
    if (getSettings().tapJump && !c.digital && this.fl.u === 0) this.buf.jump = 0;
    if (c.y > 0.6 && p.y <= 0.6) this.buf.down = 0; else this.buf.down = Math.min(99, this.buf.down + 1);
  }
  private want(k: keyof Fighter['buf']) { return this.buf[k] <= BUF; }
  private eat(k: keyof Fighter['buf']) { this.buf[k] = 99; }
  anyPress() { return this.buf.attack < 2 || this.buf.special < 2 || this.buf.jump < 2 || this.buf.shield < 2 || this.buf.grab < 2 || Math.abs(this.ctl.x) > 0.7 || Math.abs(this.ctl.y) > 0.7; }

  // ------------------------------------------------------------------ main update
  update(g: Game, ctl: Controls) {
    this.readInput(ctl);
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.hitstop > 0) { this.hitstop--; this.solve(); return; }
    if (!this.alive) { this.respT--; return; }
    this.timers(g);
    this.sf++;
    const actionable = ['idle', 'walk', 'run', 'crouch', 'air', 'shield', 'land'].includes(this.state);
    // 3-button signature: the Special button runs Control / Morph / Dark Burst directly,
    // so it works even while God is morphed into another fighter.
    if (this.kit3 && this.want('special') && actionable) {
      this.eat('special'); this.kit3.act(this, g);
    }
    // Skyforge Surge: Shield + Special with a full meter unleashes a super (any actionable state)
    else if (!this.kit3 && this.surge >= 100 && this.ctl.shield && this.want('special') && this.char.moves.surge
      && actionable) {
      this.eat('special'); this.surge = 0; this.startMove('surge', g);
    }
    switch (this.state) {
      case 'idle': case 'walk': case 'run': case 'crouch': this.groundUpdate(g); break;
      case 'jumpsquat': this.jumpsquat(g); break;
      case 'air': this.airUpdate(g); break;
      case 'land': this.lag--; this.friction(1.3); this.integrate(g); if (this.lag <= 0 || this.sf > 40) this.enter(this.grounded ? 'idle' : 'air'); break;
      case 'attack': this.attackUpdate(g); break;
      case 'hitstun': this.hitstunUpdate(g); break;
      case 'down': this.downUpdate(g); break;
      case 'getup': this.friction(1); this.integrate(g); if (this.sf > 22) this.enter('idle'); break;
      case 'shield': this.shieldUpdate(g); break;
      case 'dodge': this.friction(1); this.integrate(g); if (this.sf > 26) this.enter(this.grounded ? 'idle' : 'air'); break;
      case 'roll': this.vx = this.rollDir * (this.sf < 22 ? 5.6 : 0); this.integrate(g); if (this.sf > 30) { this.vx = 0; this.enter('idle'); } break;
      case 'airdodge': this.airdodgeUpdate(g); break;
      case 'hold': this.holdUpdate(g); break;
      case 'grabbed': this.grabbedUpdate(g); break;
      case 'throw': this.throwUpdate(g); break;
      case 'ledge': this.ledgeUpdate(g); break;
      case 'climb': this.climbUpdate(g); break;
      case 'respawn': this.respawnUpdate(g); break;
      case 'stun': this.friction(1); this.integrate(g); if (this.sf > 140) { this.shield = 40; this.enter('idle'); } break;
      case 'win': this.friction(1); this.integrate(g); break;
      default: break;
    }
    this.updateTrail(g);
    this.updatePose(g);
  }

  private timers(g: Game) {
    if (this.invuln > 0) this.invuln--;
    if (this.armorT > 0) this.armorT--;
    if (this.buffT > 0) { this.buffT--; if (this.buffT === 0) this.dmgMul = 1; }
    if (this.reflectT > 0) this.reflectT--;
    if (this.speedT > 0) this.speedT--;
    if (this.starT > 0) this.starT--;
    if (this.morphT > 0) {
      this.morphT--;
      if (this.morphT === 0 && this.baseChar) {
        this.char = this.baseChar; this.baseChar = null;
        this.pose = fullPose(basePose(), this.char.rig.idle);
        g.flash('#ffffff', 0.22); g.ring(this.x, this.y - 44, '#fff3b0', 90, 18);
        g.burst(this.x, this.y - 44, '#fff3b0', 22, 7, 5, 26); g.snd('warp'); g.say('GOD!', 40);
      }
    }
    if (this.hideT > 0) this.hideT--;
    if (this.possessT > 0) { this.possessT--; if (this.possessT === 0) this.possessedBy = -1; }
    if (this.doomT > 0) this.doomT--;
    if (this.boulderT > 0) this.boulderT--;
    if (this.redeemT > 0) { this.redeemT--; if (this.redeemT === 0) g.redeemDevil(this); }
    if (this.ledgeCd > 0) this.ledgeCd--;
    if (this.parryT > 0) this.parryT--;
    if (this.parryCd > 0) this.parryCd--;
    if (this.gaugeT > 0) { this.gaugeT--; if (this.gaugeT === 0 && this.gauge > 0) { this.gauge--; this.gaugeT = 420; } }
    if (this.dropT > 0) this.dropT--;
    if (this.state !== 'shield' && this.shield < 100) this.shield = Math.min(100, this.shield + 0.12);
    if (this.comboT > 0) { this.comboT--; if (this.comboT === 0) { this.comboHits = 0; this.comboDmg = 0; } }
    if (this.sx !== 1 || this.sy !== 1) { this.sx = lerp(this.sx, 1, 0.2); this.sy = lerp(this.sy, 1, 0.2); if (Math.abs(this.sx - 1) < 0.01) { this.sx = this.sy = 1; } }
    if (this.blinkT-- <= 0) this.blinkT = 100 + Math.random() * 160;
    void g;
  }

  enter(s: FState) { this.state = s; this.sf = 0; }
  setMf(n: number) { this.mf = n; }
  get dmgOut() { return this.dmgMul * (1 + 0.12 * this.gauge); }

  // ------------------------------------------------------------------ ground
  private groundUpdate(g: Game) {
    const c = this.ctl, st = this.stats;
    if (!this.grounded) { this.enter('air'); return; }
    this.jumpsLeft = st.jumps; this.fastFall = false; this.upUsed = false; this.airdodgeUsed = false; this.helpless = false;
    if (this.tryGroundActions(g)) return;
    const ax = Math.abs(c.x);
    if (c.y > 0.62 && this.fl.d < 6 && this.ground?.plat && this.ground.plat.active) { this.dropT = 14; this.grounded = false; this.ground = null; this.y += 2; this.enter('air'); return; }
    if (c.y > 0.55 && ax < 0.35) { if (this.state !== 'crouch') this.enter('crouch'); this.friction(1.3); this.integrate(g); return; }
    if (ax > 0.2) {
      const d = sign(c.x) as 1 | -1;
      const flicked = d > 0 ? this.fl.r < 5 : this.fl.l < 5;
      if (this.state === 'run') {
        if (d !== this.facing) { this.facing = d; this.vx *= 0.3; this.sf = 0; g.dust(this.x, this.y, -d); }
        this.vx += d * 0.95 * this.spdMul; this.vx = clamp(this.vx, -st.run * this.spdMul, st.run * this.spdMul);
        if (Math.floor(this.sf) % 7 === 0) g.dust(this.x, this.y, -d, 1);
      } else if (flicked && ax > 0.6) {
        this.enter('run'); this.facing = d; this.vx = d * st.run * 0.65; g.dust(this.x, this.y, -d);
      } else if (!c.digital && ax > 0.88 && this.state === 'walk' && this.sf > 8) {
        this.enter('run'); this.facing = d;
      } else {
        if (this.state !== 'walk') this.enter('walk');
        this.facing = d;
        const target = d * st.walk * this.spdMul * Math.min(1, ax / 0.75);
        this.vx += clamp(target - this.vx, -0.55, 0.55);
      }
    } else {
      if (this.state === 'run' || this.state === 'walk') this.enter('idle');
      this.friction(1);
    }
    this.integrate(g);
  }

  friction(mul: number) {
    const t = this.stats.traction * mul;
    this.vx = Math.abs(this.vx) <= t ? 0 : this.vx - sign(this.vx) * t;
  }

  private tryGroundActions(g: Game): boolean {
    const c = this.ctl;
    const key = this.pickAttack(g);
    if (key) return this.startMove(key, g);
    if (this.want('grab')) { this.eat('grab'); return this.startMove('grab', g); }
    if (this.want('jump')) { this.eat('jump'); this.enter('jumpsquat'); return true; }
    if (this.want('shield') || (c.shield && this.parryCd <= 0 && this.state !== 'shield')) {
      if (c.shield) { this.eat('shield'); this.enter('shield'); this.parryT = this.parryCd <= 0 ? 5 : 0; this.parryCd = 22; g.snd('shield', 0.5); return true; }
    }
    return false;
  }

  private pickAttack(g: Game): string | null {
    const c = this.ctl, grounded = this.grounded;
    const cs = this.buf.cs <= BUF && !this.kit3;
    const fl = this.fl;
    if (cs) {
      this.eat('cs'); this.eat('attack');
      if (grounded) {
        if (this.csDir === 'u') return 'usmash'; if (this.csDir === 'd') return 'dsmash';
        if (this.csDir === 'b') this.facing = (-this.facing) as 1 | -1; return 'fsmash';
      }
      return this.csDir === 'u' ? 'uair' : this.csDir === 'd' ? 'dair' : this.csDir === 'f' ? 'fair' : 'bair';
    }
    if (this.want('attack')) {
      this.eat('attack');
      if (grounded) {
        const flick = !c.digital && (fl.l < 5 || fl.r < 5 || fl.u < 5 || fl.d < 5);
        const smash = !this.kit3 && (c.smash || flick); // 3-button fighters never smash
        const up = c.y < -0.55, down = c.y > 0.55, side = Math.abs(c.x) > 0.3;
        if (this.state === 'run' && this.sf > 8 && !smash) return 'dashAtk';
        if (smash) {
          if (up) return 'usmash'; if (down) return 'dsmash';
          if (side) this.facing = sign(c.x) as 1 | -1;
          return 'fsmash';
        }
        if (up) return 'utilt'; if (down) return 'dtilt';
        if (side) { this.facing = sign(c.x) as 1 | -1; return 'ftilt'; }
        return 'jab1';
      }
      if (c.y < -0.55) return 'uair'; if (c.y > 0.55) return 'dair';
      if (c.x * this.facing > 0.45) return 'fair'; if (c.x * this.facing < -0.45) return 'bair';
      return 'nair';
    }
    if (this.want('special')) {
      this.eat('special');
      if (this.kit3) return null; // signature already handled in update()
      const up = c.y < -0.55, down = c.y > 0.55, side = Math.abs(c.x) > 0.45;
      if (up) { if (!grounded && this.upUsed) return null; return 'uspec'; }
      if (down) return 'dspec';
      if (side) { this.facing = sign(c.x) as 1 | -1; return 'sspec'; }
      void g; return 'nspec';
    }
    return null;
  }

  startMove(key: string, g: Game): boolean {
    const m = this.char.moves[key];
    if (!m) return false;
    if (m.ground && !this.grounded) return false;
    this.move = m; this.moveKey = key; this.mf = 0; this.charge = 0; this.hitSet = {}; this.counterTrig = false; this.data = {};
    this.enter('attack'); this.trail = []; this.lastMoveName = m.name;
    if (key === 'uspec' && !this.grounded) this.upUsed = true;
    this.eat('attack'); this.eat('special'); this.eat('cs');
    if (this.grounded && !m.aerial) this.vx *= 0.5;
    void g; return true;
  }

  // ------------------------------------------------------------------ jumping & air
  private jumpsquat(g: Game) {
    this.friction(1); this.integrate(g);
    if (!this.grounded) { this.enter('air'); return; }
    if (this.sf >= 4) {
      const full = this.ctl.jump || this.buf.jump < 2 || this.fl.u < 6;
      this.vy = -(full ? this.stats.jump : this.stats.jump * 0.62);
      this.grounded = false; this.ground = null; this.sy = 1.25; this.sx = 0.8; g.snd('jump'); g.dust(this.x, this.y, 1, 1); g.dust(this.x, this.y, -1, 1);
      this.enter('air');
    }
  }

  private airUpdate(g: Game) {
    const c = this.ctl, st = this.stats;
    if (this.grounded) { this.land(g, 3); return; }
    if (!this.helpless) {
      const key = this.pickAttack(g);
      if (key && this.startMove(key, g)) return;
      if (this.want('jump') && this.jumpsLeft > 0) {
        this.eat('jump'); this.jumpsLeft--; this.vy = -st.djump; this.fastFall = false;
        this.vx = c.x * st.airSpeed * 0.6 + this.vx * 0.3; if (Math.abs(c.x) > 0.3) this.facing = sign(c.x) as 1 | -1;
        this.sy = 1.3; this.sx = 0.8; g.snd('djump'); g.ring(this.x, this.y - 8, this.char.color, 34, 14); g.burst(this.x, this.y - 4, '#fff', 8, 3, 3, 14);
      } else if ((this.want('shield') || this.want('grab')) && !this.airdodgeUsed && (c.shield || c.grab)) {
        this.eat('shield'); this.eat('grab'); this.startAirdodge(g); return;
      }
    }
    // horizontal drift
    const ax = c.x * (this.helpless ? 0.5 : 1);
    if (Math.abs(ax) > 0.15) {
      if (Math.abs(this.vx) < st.airSpeed * this.spdMul * Math.abs(ax) || sign(ax) !== sign(this.vx)) this.vx += ax * st.airAccel * 2.2 * this.spdMul;
      if (!this.helpless && this.sf < 2) this.facing = sign(ax) as 1 | -1;
    } else this.vx *= 0.985;
    this.vx *= 0.998;
    // gravity + fastfall
    this.vy = Math.min(this.vy + st.gravity, st.fall);
    if (!this.helpless && this.vy >= 0 && c.y > 0.7 && (this.fl.d < 8 || (c.digital && this.buf.down < 40)) && !this.fastFall) { this.fastFall = true; g.snd('tech', 0.5); }
    if (this.fastFall && this.vy > 0) this.vy = st.fastFall;
    this.windForce(g);
    this.integrate(g);
    this.tryLedge(g);
  }

  windForce(g: Game) {
    const w = g.stage.wind;
    if (w && w.on) this.vx += w.dir * w.str * (this.stats.weight > 120 ? 0.7 : 1);
  }

  private land(g: Game, lag: number) {
    this.fastFall = false; this.helpless = false;
    if (lag >= 4) { this.enter('land'); this.lag = lag; } else this.enter('idle');
    this.sx = 1.25; this.sy = 0.75;
    g.dust(this.x, this.y, 1, 1); g.dust(this.x, this.y, -1, 1); g.snd('land', 0.5);
  }

  private startAirdodge(g: Game) {
    this.airdodgeUsed = true; this.enter('airdodge');
    const c = this.ctl; const m = Math.hypot(c.x, c.y);
    if (m > 0.3) { this.vx = (c.x / m) * 8.5; this.vy = (c.y / m) * 8.5; } else { this.vx *= 0.3; this.vy = 0; }
    this.invuln = Math.max(this.invuln, 20);
    g.snd('warp', 0.4); g.afterimage(this, '#ffffff');
  }
  private airdodgeUpdate(g: Game) {
    if (this.sf > 12) { this.vx *= 0.86; this.vy *= 0.86; }
    this.integrate(g);
    if (this.grounded) { this.land(g, 8); return; }
    if (this.sf > 28) this.enter('air');
  }

  // ------------------------------------------------------------------ attacks
  private moveInvuln() { const m = this.move; return !!(m?.invuln && this.mf >= m.invuln[0] && this.mf < m.invuln[1]); }
  isCountering() { const m = this.move; return !!(this.state === 'attack' && m?.counter && !this.counterTrig && this.mf >= m.counter.from && this.mf < m.counter.to); }
  armorThreshold() {
    if (this.armorT > 0) return 999;
    const m = this.move;
    if (this.state === 'attack' && m?.armor && m.armorFrames && this.mf >= m.armorFrames[0] && this.mf < m.armorFrames[1]) return m.armor;
    return 0;
  }
  triggerCounter(g: Game, att: Fighter | null) {
    const m = this.move; if (!m?.counter) return;
    this.counterTrig = true; this.mf = m.counter.strike; this.invuln = Math.max(this.invuln, 10);
    m.counter.onTrigger?.(this, g, att);
  }

  private attackUpdate(g: Game) {
    const m = this.move!, c = this.ctl;
    const total = m.startup + m.active + m.recovery;
    if (m.chargeAt !== undefined && this.mf === m.chargeAt) {
      const held = m.chargeBtn === 'special' ? c.special : (c.attack || c.smash || Math.hypot(c.cx, c.cy) > 0.5);
      if (held && this.charge < (m.maxCharge ?? 60)) {
        this.charge++;
        if (this.charge % 8 === 0) g.snd('charge', 0.6);
        g.burst(this.x + this.facing * 10, this.y - 50, this.char.rig.pal.glow, 1, 3, 3, 12);
        m.tick?.(this, g, this.mf);
        this.attackPhysics(g, m);
        return;
      }
    }
    if (m.counter && this.mf === m.counter.to && !this.counterTrig) this.mf = m.counter.whiff;
    if (m.ev) for (const e of m.ev) if (e.at === this.mf) e.fn(this, g);
    if (this.state !== 'attack' || this.move !== m) return;
    m.tick?.(this, g, this.mf);
    if (this.mf === Math.max(0, m.startup - 2) && m.hits.length && m.sfx !== 'none') g.snd(m.sfx ?? 'swing', 0.8);
    if (m.chain && this.mf >= m.chain.from && this.mf <= m.chain.until && this.want('attack')) {
      this.eat('attack'); if (Math.abs(c.x) > 0.5) this.facing = sign(c.x) as 1 | -1;
      this.startMove(m.chain.to, g); return;
    }
    this.attackPhysics(g, m);
    if (this.state !== 'attack' || this.move !== m) return;
    this.mf++;
    if (this.mf >= total) this.endMove(g);
  }

  private attackPhysics(g: Game, m: Move) {
    const st = this.stats, c = this.ctl;
    if (this.grounded) this.friction(m.frictionMul ?? 1.1);
    else {
      this.vy = Math.min(this.vy + st.gravity * (m.gravMul ?? 1), st.fall * (m.gravMul === 0 ? 3 : 1.1));
      const ac = m.airCtrl ?? (m.aerial ? 0.9 : 0.35);
      if (Math.abs(c.x) > 0.15) { const lim = st.airSpeed * 1.25; if (Math.abs(this.vx) < lim || sign(c.x) !== sign(this.vx)) this.vx += c.x * st.airAccel * 2.2 * ac; }
      this.vx *= 0.998;
      this.windForce(g);
    }
    this.integrate(g);
    if (this.state === 'attack' && !this.grounded && m.aerial) this.tryLedge(g);
  }

  endMove(g: Game) {
    const m = this.move; this.move = null; this.charge = 0;
    if (m?.onEnd) m.onEnd(this, g);
    if (m?.helpless && !this.grounded) { this.helpless = true; this.enter('air'); }
    else this.enter(this.grounded ? 'idle' : 'air');
  }

  private onLandMove(g: Game) {
    const m = this.move!;
    if (m.onLand) { m.onLand(this, g); return; }
    let lag = 10;
    if (m.aerial) lag = this.mf >= (m.autoCancel ?? 999) ? 3 : (m.landLag ?? 10);
    else if (m.helpless) lag = 16;
    else if (m.landLag !== undefined) lag = m.landLag;
    this.move = null; this.charge = 0; this.helpless = false; this.land(g, lag);
  }

  activeHits(): WorldHit[] {
    const m = this.move; const out: WorldHit[] = [];
    if (this.state !== 'attack' || !m) return out;
    const k = this.skel;
    for (let i = 0; i < m.hits.length; i++) {
      const hb = m.hits[i];
      if (this.mf < hb.from || this.mf >= hb.to) continue;
      let p = { x: 0, y: 0 };
      switch (hb.bone) {
        case 'hand': p = k.hF; break; case 'handB': p = k.hB; break; case 'tip': p = k.propTip; break; case 'mid': p = k.propMid; break;
        case 'foot': p = k.fF; break; case 'foot2': p = k.fB; break; case 'head': p = k.head; break; default: p = { x: 0, y: 0 };
      }
      out.push({ x: this.x + this.facing * (p.x + hb.ox), y: this.y + p.y + hb.oy, r: hb.r, hb, i });
    }
    return out;
  }
  hitMul(): number {
    const m = this.move;
    const ch = m?.smash ? 1 + 0.35 * (this.charge / (m.maxCharge ?? 60)) : 1;
    return this.dmgOut * ch;
  }

  // ------------------------------------------------------------------ hit reactions
  hittable() { return this.alive && this.invuln <= 0 && this.starT <= 0 && !this.moveInvuln() && this.state !== 'dead' && this.state !== 'respawn' && this.state !== 'win'; }
  /** Speed Boot item multiplier. */
  get spdMul() { return this.speedT > 0 ? 1.45 : 1; }
  hurtRect() {
    const hw = this.w * 0.5, h = this.state === 'down' ? 26 : this.state === 'crouch' ? this.h * 0.68 : this.h;
    return { x1: this.x - hw, x2: this.x + hw, y1: this.y - h, y2: this.y };
  }
  releaseGrabs() {
    if (this.holding) { this.holding.heldBy = null; if (this.holding.state === 'grabbed') this.holding.enter('air'); this.holding = null; }
    if (this.heldBy) { this.heldBy.holding = null; if (this.heldBy.state === 'hold') this.heldBy.enter('idle'); this.heldBy = null; }
  }
  releaseLedge() { if (this.ledge) { this.ledge.taken = -1; this.ledge = null; } }

  launch(ang: number, speed: number, stun: number) {
    this.releaseGrabs(); this.releaseLedge();
    this.move = null; this.charge = 0; this.helpless = false; this.fastFall = false;
    this.enter('hitstun');
    this.hitstun = stun; this.kmag = speed; this.kdx = Math.cos(ang); this.kdy = -Math.sin(ang); this.gvy = 0; this.bounced = false;
    this.tumble = speed >= 9 || this.kdy < -0.5;
    if (this.grounded && this.kdy < -0.15) { this.grounded = false; this.ground = null; this.y -= 2; }
    this.vx = this.kdx * speed; this.vy = this.kdy * speed;
    this.spin = 0; this.sx = 0.82; this.sy = 1.18;
  }

  private hitstunUpdate(g: Game) {
    const st = this.stats, c = this.ctl;
    this.hitstun--;
    if (this.kmag > 0) this.kmag = Math.max(0, this.kmag - (this.grounded ? 0.9 : 0.34));
    if (this.grounded) { this.vx = this.kdx * this.kmag; this.vy = 0; this.gvy = 0; }
    else {
      this.gvy = Math.min(this.gvy + st.gravity * 0.75, st.fall * 1.1);
      this.vx = this.kdx * this.kmag + c.x * 0.9 * (this.tumble ? 1 : 0.5);
      this.vy = this.kdy * this.kmag + this.gvy;
      this.windForce(g);
      this.spin += this.kmag * 0.035 + 0.05;
    }
    if (this.kmag > 8 && g.q > 0 && this.t % 2 === 0) g.comet(this);
    this.integrate(g);
    if (this.hitstun <= 0) { this.tumble = false; this.enter(this.grounded ? 'idle' : 'air'); if (!this.grounded) this.vx *= 0.6; }
  }

  private downUpdate(g: Game) {
    this.friction(1); this.integrate(g);
    if (this.sf > 14 && (this.anyPress() || this.sf > 54)) {
      this.invuln = Math.max(this.invuln, 24);
      const c = this.ctl;
      if (Math.abs(c.x) > 0.6) { this.rollDir = sign(c.x); this.facing = this.rollDir as 1 | -1; this.enter('roll'); }
      else this.enter('getup');
    }
    void g;
  }

  // ------------------------------------------------------------------ shield / dodge
  private shieldUpdate(g: Game) {
    const c = this.ctl;
    this.shield -= 0.26;
    this.friction(1.4); this.integrate(g);
    if (!this.grounded) { this.enter('air'); return; }
    if (this.shield <= 0) { this.shield = 0; this.enter('stun'); this.vy = -9; this.grounded = false; this.vx = 0; g.snd('ko', 0.5); g.burst(this.x, this.y - 50, '#fff', 20, 6); return; }
    if (this.want('jump')) { this.eat('jump'); this.enter('jumpsquat'); return; }
    if (this.want('grab') || this.want('attack')) {
      this.eat('grab'); this.eat('attack'); this.startMove('grab', g); return;
    }
    if (this.fl.d < 6 && c.y > 0.6) { this.invuln = 18; this.enter('dodge'); g.snd('warp', 0.3); return; }
    if ((this.fl.l < 6 && c.x < -0.6) || (this.fl.r < 6 && c.x > 0.6)) { this.rollDir = sign(c.x); this.invuln = 20; this.enter('roll'); g.snd('warp', 0.3); return; }
    if (!c.shield) { this.enter('land'); this.lag = 5; }
  }

  // ------------------------------------------------------------------ grab / hold / throw
  grabVictim(g: Game, v: Fighter, auto: Move['autoThrow'] | null) {
    this.move = null; this.enter('hold'); this.holding = v; v.heldBy = this; this.holdT = 90 + Math.min(100, v.percent * 0.7);
    this.autoThrow = auto ?? null; this.pummelT = 0; v.enter('grabbed'); v.move = null; v.releaseLedge();
    v.vx = v.vy = 0; g.snd('grab'); g.burst(v.x, v.y - 40, '#fff', 8, 3);
  }
  private holdUpdate(g: Game) {
    const v = this.holding, c = this.ctl;
    if (!v || v.heldBy !== this) { this.holding = null; this.enter('idle'); return; }
    this.vx = 0; this.integrate(g);
    this.holdT--;
    v.x = this.x + this.facing * 34; v.y = this.y; v.vx = v.vy = 0; v.facing = (-this.facing) as 1 | -1; v.grounded = this.grounded;
    if (this.pummelT > 0) this.pummelT--;
    if (this.autoThrow && this.sf >= this.autoThrow.after) { this.doThrow(g, this.autoThrow, 'f'); this.autoThrow = null; return; }
    if (this.want('attack') && this.pummelT <= 0 && !this.autoThrow) {
      this.eat('attack'); this.pummelT = 14; g.hurtDirect(this, v, 2.2 * this.dmgOut, 0.0, 0.0, 0, 'hit1');
    }
    const fwd = c.x * this.facing > 0.65 || (this.buf.cs < 4 && this.csDir === 'f');
    const back = c.x * this.facing < -0.65 || (this.buf.cs < 4 && this.csDir === 'b');
    const up = c.y < -0.65 || (this.buf.cs < 4 && this.csDir === 'u'), down = c.y > 0.65 || (this.buf.cs < 4 && this.csDir === 'd');
    const T = this.char.throws;
    if (!this.autoThrow) {
      if (up) this.doThrow(g, T.u, 'u'); else if (down) this.doThrow(g, T.d, 'd'); else if (fwd) this.doThrow(g, T.f, 'f'); else if (back) this.doThrow(g, T.b, 'b');
    }
    if (this.holdT <= 0) { g.snd('tech'); v.heldBy = null; v.invuln = 20; v.enter('idle'); v.vx = this.facing * 3; this.holding = null; this.lag = 14; this.enter('land'); this.vx = -this.facing * 2; }
  }
  private doThrow(g: Game, spec: Throw, _d: string) {
    this.throwSpec = spec; this.enter('throw'); void g;
  }
  private throwUpdate(g: Game) {
    this.integrate(g); this.friction(1);
    if (this.sf === 8) {
      const v = this.holding;
      if (v && this.throwSpec) {
        v.heldBy = null; this.holding = null; const s = this.throwSpec;
        g.hurtDirect(this, v, s.dmg * this.dmgOut, s.bkb, s.ks, s.ang, 'hit3', true); g.shake(4);
      }
    }
    if (this.sf > 22) this.enter(this.grounded ? 'idle' : 'air');
  }
  private grabbedUpdate(g: Game) {
    const h = this.heldBy;
    if (!h || h.holding !== this) { this.heldBy = null; this.enter('idle'); return; }
    if (this.anyPress() && this.sf % 2 === 0) h.holdT -= 7;
    void g;
  }

  // ------------------------------------------------------------------ ledge
  private tryLedge(g: Game) {
    if (this.ledgeCd > 0 || this.vy < -3 || this.ctl.y > 0.7) return;
    if (this.state === 'attack' && !this.move?.aerial && !this.move?.helpless) return;
    const hy = this.y - this.h * 0.85;
    for (const l of g.stage.ledges) {
      if (l.taken !== -1) continue;
      const outside = (l.x - this.x) * -l.side;
      if (outside > -10 && outside < 40 && hy > l.y - 34 && hy < l.y + 46) {
        this.releaseLedge(); this.ledge = l; l.taken = this.idx; this.move = null; this.charge = 0;
        this.enter('ledge'); this.facing = (-l.side) as 1 | -1;
        this.x = l.x + l.side * (this.w * 0.5 + 6); this.y = l.y + this.h * 0.85; this.vx = this.vy = 0;
        this.invuln = Math.max(this.invuln, 55); this.jumpsLeft = this.stats.jumps; this.upUsed = false; this.airdodgeUsed = false; this.helpless = false; this.fastFall = false;
        g.snd('tech', 0.7); g.burst(l.x, l.y, '#fff', 6, 2);
        return;
      }
    }
  }
  private ledgeUpdate(g: Game) {
    const l = this.ledge, c = this.ctl;
    if (!l || l.taken !== this.idx) { this.ledge = null; this.enter('air'); return; }
    this.vx = this.vy = 0;
    if (this.sf > 14) {
      const toward = c.x * -l.side > 0.6;
      if (this.want('jump')) {
        this.eat('jump'); this.releaseLedge(); this.vy = -this.stats.jump * 0.92; this.vx = -l.side * 2.5; this.enter('air'); this.ledgeCd = 24; g.snd('jump'); return;
      }
      if (c.y < -0.6 || toward || this.want('attack') || this.want('shield')) {
        this.eat('attack'); this.eat('shield');
        this.climbFrom = { x: this.x, y: this.y }; this.climbTo = { x: l.x - l.side * (this.w * 0.5 + 14), y: l.y };
        this.invuln = Math.max(this.invuln, 26); this.enter('climb'); return;
      }
      if (c.y > 0.6 || c.x * l.side > 0.6 || this.sf > 330) { this.releaseLedge(); this.enter('air'); this.ledgeCd = 36; this.vy = 1; return; }
    }
  }
  private climbUpdate(g: Game) {
    const p = clamp(this.sf / 22, 0, 1);
    this.x = lerp(this.climbFrom.x, this.climbTo.x, p * p);
    this.y = lerp(this.climbFrom.y, this.climbTo.y, easeOut(Math.min(1, p * 1.4)));
    if (this.sf >= 22) { this.releaseLedge(); this.x = this.climbTo.x; this.y = this.climbTo.y; this.grounded = true; this.vx = 0; this.vy = 0; this.enter('idle'); this.integrate(g); }
  }

  // ------------------------------------------------------------------ respawn
  respawnUpdate(g: Game) {
    this.vx = this.vy = 0; this.invuln = Math.max(this.invuln, 30);
    const r = g.stage.respawn; this.x = r.x; this.y = r.y + Math.sin(this.sf * 0.05) * 3;
    if ((this.sf > 40 && this.anyPress()) || this.sf > 220) { this.enter('air'); this.invuln = 70; }
  }
  startRespawn(g: Game) {
    this.alive = true; this.percent = 0; this.move = null; this.shield = 100; this.helpless = false; this.upUsed = false; this.jumpsLeft = this.stats.jumps;
    this.armorT = this.buffT = 0; this.dmgMul = 1; this.gauge = 0; this.surge = 0; this.hitstun = 0; this.releaseGrabs(); this.releaseLedge();
    this.speedT = this.starT = 0; this.lastHitBy = -1; this.lastHitT = 0; this.comboHits = this.comboDmg = this.comboT = 0;
    this.enter('respawn'); this.x = g.stage.respawn.x; this.y = g.stage.respawn.y; this.grounded = false; this.invuln = 200; this.facing = this.x <= 0 ? 1 : -1; this.trail = [];
  }
  deadUpdate() { /* handled by game */ }

  // ------------------------------------------------------------------ physics
  integrate(g: Game) {
    const st = g.stage, w = this.w, h = this.h;
    if (this.grounded && this.ground?.plat) { this.x += this.ground.plat.dx; this.y += this.ground.plat.dy; }
    // verify ground support
    if (this.grounded) {
      let ok = false;
      for (const s of st.solids) if (this.x >= s.x - 2 && this.x <= s.x + s.w + 2 && Math.abs(this.y - s.y) < 3) { ok = true; this.ground = { solid: s }; this.y = s.y; }
      if (!ok) for (const p of st.plats) if (p.active && Math.abs(this.x - p.x) <= p.w / 2 + 2 && Math.abs(this.y - p.y) < 4) { ok = true; this.ground = { plat: p }; this.y = p.y; p.occ = true; }
      if (!ok) { this.grounded = false; this.ground = null; }
    }
    const pvx = this.vx;
    this.x += this.vx;
    // walls
    for (const s of st.solids) {
      if (this.y > s.y + 6 && this.y - h * 0.5 < s.y + s.h && this.x + w * 0.45 > s.x && this.x - w * 0.45 < s.x + s.w) {
        if (this.x < s.x + s.w / 2) this.x = s.x - w * 0.45; else this.x = s.x + s.w + w * 0.45;
        if (this.state === 'hitstun' && this.kmag > 7) { this.kdx = -this.kdx * 0.75; this.kmag *= 0.8; g.spark(this.x, this.y - 40, '#fff'); g.snd('hit1', 0.6); g.shake(2); }
        this.vx = 0;
      }
    }
    const oldY = this.y;
    this.y += this.vy;
    let landed: { solid?: Solid; plat?: Plat } | null = null;
    if (this.vy >= 0) {
      for (const s of st.solids) if (this.x > s.x - w * 0.3 && this.x < s.x + s.w + w * 0.3 && oldY <= s.y + 0.5 && this.y >= s.y) { landed = { solid: s }; this.y = s.y; break; }
      if (!landed && this.dropT <= 0 && this.state !== 'hitstun') {
        for (const p of st.plats) {
          if (!p.active) continue;
          if (Math.abs(this.x - p.x) <= p.w / 2 + w * 0.2 && oldY <= p.y + Math.max(2, Math.abs(p.dy) + 1) && this.y >= p.y - Math.min(0, p.dy)) { landed = { plat: p }; this.y = p.y; p.occ = true; break; }
        }
      }
      if (!landed && this.state === 'hitstun' && this.dropT <= 0) {
        for (const p of st.plats) { if (p.active && Math.abs(this.x - p.x) <= p.w / 2 + 6 && oldY <= p.y + 2 && this.y >= p.y && this.kdy * this.kmag + this.gvy > 0) { landed = { plat: p }; this.y = p.y; p.occ = true; break; } }
      }
    } else {
      for (const s of st.solids) {
        if (this.x > s.x - w * 0.3 && this.x < s.x + s.w + w * 0.3 && this.y - h < s.y + s.h && oldY - h >= s.y + s.h - 1) {
          this.y = s.y + s.h + h;
          if (this.state === 'hitstun' && this.kmag > 5) { this.kdy = Math.abs(this.kdy) * 0.6; this.gvy = Math.abs(this.gvy) * 0.3; g.spark(this.x, this.y - h, '#fff'); g.snd('hit1', 0.6); g.shake(2); }
          this.vy = 0; if (this.state !== 'hitstun') this.vy = 0.5;
        }
      }
    }
    if (landed) {
      const wasAir = !this.grounded;
      if (this.state === 'hitstun') {
        const down = this.kdy * this.kmag + this.gvy;
        if (this.want('shield') && wasAir) { // tech
          this.grounded = true; this.ground = landed; this.vx = 0; this.vy = 0; this.invuln = Math.max(this.invuln, 18); this.hitstun = 0; this.kmag = 0; this.tumble = false;
          this.enter('land'); this.lag = 6; this.eat('shield'); g.snd('tech'); g.ring(this.x, this.y, '#fff', 40, 12); g.dust(this.x, this.y, 1); g.dust(this.x, this.y, -1);
          if (Math.abs(this.ctl.x) > 0.6) { this.rollDir = sign(this.ctl.x); this.enter('roll'); }
        } else if (wasAir && down > 6 && !this.bounced) {
          this.bounced = true; this.kdy = -Math.abs(this.kdy) * 0.5; this.kmag *= 0.6; this.gvy = -Math.abs(down) * 0.45; this.y -= 2;
          g.dust(this.x, this.y, 1); g.dust(this.x, this.y, -1); g.snd('land'); g.shake(3); this.sy = 0.7; this.sx = 1.3;
        } else {
          this.grounded = true; this.ground = landed; this.vy = 0; this.gvy = 0;
          if (wasAir && this.hitstun > 4 && this.tumble) { this.hitstun = 0; this.tumble = false; this.vx = 0; this.kmag = 0; this.enter('down'); g.dust(this.x, this.y, 1); g.dust(this.x, this.y, -1); }
        }
      } else {
        this.grounded = true; this.ground = landed; this.vy = 0;
        if (wasAir) {
          if (this.state === 'attack' && this.move) this.onLandMove(g);
          else if (this.state === 'air' || this.state === 'airdodge' || this.state === 'jumpsquat') { /* handled by caller */ }
          else if (this.state === 'ledge' || this.state === 'climb') { /* ignore */ }
        }
      }
    }
    void pvx;
  }

  // ------------------------------------------------------------------ trail
  private updateTrail(g: Game) {
    for (const t of this.trail) t.age++;
    while (this.trail.length && this.trail[0].age > 9) this.trail.shift();
    const m = this.move;
    if (this.state !== 'attack' || !m) return;
    const tpl = TEMPLATES[this.mf >= m.startup && m.pose2 ? m.pose2 : m.pose]; if (!tpl || tpl.trail === 'none' || !tpl.trail) return;
    if (this.mf < Math.floor(m.startup * 0.65) || this.mf > m.startup + m.active + 2) return;
    const k = this.skel; let b = k.eF, t = k.hF;
    if (tpl.trail === 'tip') { b = k.propBase; t = k.propTip; } else if (tpl.trail === 'foot') { b = k.kF; t = k.fF; } else if (tpl.trail === 'foot2') { b = k.kB; t = k.fB; }
    this.trailCol = m.trailCol ?? this.char.rig.pal.glow;
    this.trail.push({ bx: this.x + this.facing * b.x, by: this.y + b.y, tx: this.x + this.facing * t.x, ty: this.y + t.y, age: 0 });
    void g;
  }

  // ------------------------------------------------------------------ animation
  private solve() {
    this.skel = solveSkel(this.char.rig.d, this.pose, this.grounded && this.state !== 'ledge', this.char.rig.prop);
  }

  private updatePose(g: Game) {
    const r = this.char.rig, base = this.idlePose, t = this.t;
    let target: Pose = base;
    let k = 0.35;
    const speed = Math.abs(this.vx);
    const breathe = Math.sin(t * 0.07);
    switch (this.state) {
      case 'idle': case 'respawn': case 'win': {
        target = { ...base, aF: [base.aF[0] + breathe * 0.04, base.aF[1]], aB: [base.aB[0] - breathe * 0.04, base.aB[1]], lF: [base.lF[0], base.lF[1] + breathe * 0.03], lB: [base.lB[0], base.lB[1] + breathe * 0.03], lean: base.lean + breathe * 0.012, head: breathe * 0.02 };
        if (this.state === 'win') target = { ...target, aF: [3.0 + Math.sin(t * 0.2) * 0.3, 0.2], aB: [-0.4, 0.5], lean: -0.1 };
        if (this.state === 'respawn') target = { ...target, lean: -0.05 };
        break;
      }
      case 'walk': case 'run': {
        const run = this.state === 'run';
        this.phase += speed * (run ? 0.085 : 0.12);
        const ph = this.phase, A = run ? 1.0 : 0.65, s = Math.sin(ph), cph = Math.cos(ph);
        const sw = r.armSwing * (run ? 1.1 : 0.7);
        target = {
          ...base, lean: base.lean + (run ? 0.3 : 0.08),
          lF: [s * A + 0.1, 0.3 + Math.max(0, -cph) * (run ? 1.5 : 0.9)], lB: [-s * A - 0.1, 0.3 + Math.max(0, cph) * (run ? 1.5 : 0.9)],
          aF: [base.aF[0] - s * 0.9 * sw - (run ? 0.3 * (1 - r.armSwing) : 0), base.aF[1] + (run ? 0.5 * r.armSwing : 0)], aB: [base.aB[0] + s * 0.9 * sw - (run ? 0.4 * r.armSwing : 0), base.aB[1] + (run ? 0.6 : 0)],
          head: -0.04,
        };
        break;
      }
      case 'crouch': case 'jumpsquat': case 'land': case 'getup':
        target = { ...base, lean: 0.35, lF: [1.0, 1.9], lB: [-0.7, 1.7], aF: [0.7, 1.4], aB: [0.3, 1.4] }; k = 0.5;
        if (this.state === 'getup') target = { ...target, lean: 0.2, aF: [1.4, 0.4] };
        break;
      case 'air': {
        const rising = this.vy < -1;
        if (this.helpless) target = { ...base, aF: [2.7 + Math.sin(t * 0.4) * 0.3, 0.3], aB: [2.4 - Math.sin(t * 0.4) * 0.3, 0.3], lF: [0.5 + Math.sin(t * 0.5) * 0.3, 0.8], lB: [-0.4, 0.8], lean: -0.1, hipY: 0 };
        else if (rising) target = { ...base, aF: [1.6, 0.6], aB: [-1.3, 0.5], lF: [0.7, 1.4], lB: [-0.1, 1.0], lean: 0.1, hipY: 0 };
        else target = { ...base, aF: [1.9, 0.3], aB: [-1.5, 0.3], lF: [0.35, 0.3], lB: [-0.4, 0.4], lean: 0.0, hipY: 0 };
        break;
      }
      case 'attack': {
        const m = this.move!;
        const useP2 = m.pose2 && this.mf >= m.startup;
        const tpl = TEMPLATES[useP2 ? m.pose2! : m.pose] ?? TEMPLATES.punch;
        const stt = useP2 ? 0 : m.startup, mf = useP2 ? this.mf - m.startup : this.mf;
        const holdFrame = m.chargeAt !== undefined && this.mf === m.chargeAt;
        let pose = attackPose(base, tpl, stt, m.active, m.recovery, holdFrame ? Math.floor(m.startup * 0.55) : mf, m.dyn);
        if (m.counter && this.isCountering()) pose = attackPose(base, TEMPLATES[m.pose], m.startup, m.active, m.recovery, Math.floor(m.startup * 0.6), m.dyn);
        // Hop: lift the body off the ground through the active window (sprites, raptors, seraph…).
        if (m.dyn?.hop && this.grounded && !useP2) {
          const hp = Math.sin(Math.PI * clamp((this.mf - m.startup + 3) / (m.active + 8), 0, 1));
          if (hp > 0.03) { pose.free = true; pose.hipY = -(r.d.thigh + r.d.shin) * 0.96 + pose.hipY - m.dyn.hop * hp; }
        }
        target = pose; k = 1;
        if (holdFrame) { target = { ...target, lean: target.lean + Math.sin(t * 1.4) * 0.03 }; }
        break;
      }
      case 'hitstun': case 'grabbed': case 'stun': {
        const flail = Math.sin(t * 0.6) * 0.3;
        target = { ...base, lean: -0.35, head: -0.5, aF: [-1.0 + flail, 0.4], aB: [-1.6 - flail, 0.3], lF: [0.9, 0.2], lB: [-0.5, 0.6], hipY: 0, free: false };
        if (this.state === 'hitstun' && this.tumble && !this.grounded) { target = { ...target, rot: this.spin * (this.kdx * this.facing >= 0 ? 1 : -1), free: true, hipY: -(r.d.thigh + r.d.shin) * 0.9 }; }
        if (this.state === 'stun') target = { ...target, aF: [2.5, 0.3], aB: [2.3, 0.3], lean: -0.2 };
        k = 0.5; break;
      }
      case 'down': target = { ...base, free: true, hipY: -11, rot: -1.5, lean: 0, aF: [0.4, 0.3], aB: [-0.2, 0.3], lF: [0.2, 0.2], lB: [-0.1, 0.2] }; k = 0.5; break;
      case 'shield': target = { ...base, lean: 0.2, lF: [0.8, 1.5], lB: [-0.6, 1.3], aF: [1.1, 2.3], aB: [0.9, 2.4] }; k = 0.5; break;
      case 'dodge': target = { ...base, lean: 0.5, lF: [1.0, 1.9], lB: [-0.7, 1.7], aF: [0.5, 1.6], aB: [0.2, 1.8] }; k = 0.5; break;
      case 'roll': target = { ...base, free: true, hipY: -(r.d.thigh + r.d.shin) * 0.55, rot: this.sf * 0.5 * this.rollDir * this.facing, lF: [1.2, 2.2], lB: [-0.9, 2.2], aF: [0.8, 2.0], aB: [0.4, 2.0] }; k = 1; break;
      case 'airdodge': target = { ...base, lean: 0.4, free: true, hipY: -(r.d.thigh + r.d.shin) * 0.8, rot: this.sf * 0.35 * this.facing, lF: [1.0, 1.8], lB: [-0.9, 1.6], aF: [1.2, 1.8], aB: [0.9, 2.0] }; k = 1; break;
      case 'hold': target = fullPose(base, TEMPLATES.grab.strike); if (this.pummelT > 0) target = fullPose(base, TEMPLATES.pummel.wind); if (this.pummelT > 8) target = fullPose(base, TEMPLATES.pummel.strike); k = 0.7; break;
      case 'throw': { const p2 = clamp(this.sf / 8, 0, 1); target = mixPose(fullPose(base, TEMPLATES.grab.strike), fullPose(base, TEMPLATES.throwF.strike), easeOut(p2)); k = 0.8; break; }
      case 'ledge': target = { ...base, free: true, hipY: -(r.d.thigh + r.d.shin) * 0.25 - 4, lean: -0.1, aF: [3.1, 0.0], aB: [2.9, 0.0], lF: [0.15, 0.4], lB: [-0.2, 0.5] }; k = 0.5; break;
      case 'climb': { const p = this.sf / 22; target = { ...base, free: true, hipY: -(r.d.thigh + r.d.shin) * (0.3 + p * 0.5), lean: 0.3 * p, aF: [3.0 - p * 2, 0.2], aB: [2.8 - p * 2, 0.2], lF: [0.8 * p, 1.4 * (1 - p)], lB: [-0.3, 1.2 * (1 - p)] }; k = 0.7; break; }
      default: break;
    }
    approachPose(this.pose, target, k);
    this.pose.free = target.free;
    this.pose.rot = k >= 1 ? target.rot : lerp(this.pose.rot, target.rot, Math.max(k, 0.6));
    this.solve();
    void g;
  }

  /** UI preview: pose the fighter without a Game (idle / run / attack:<key> / win). */
  posePreview(anim: string, t: number, key = 'jab1') {
    const base = this.idlePose, r = this.char.rig;
    this.grounded = true; this.t = t; this.vx = 0; this.vy = 0; this.move = null; this.state = 'idle'; this.blinkT = t % 200 < 6 ? 0 : 50;
    const breathe = Math.sin(t * 0.07);
    let pose: Pose = { ...base, aF: [base.aF[0] + breathe * 0.04, base.aF[1]], aB: [base.aB[0] - breathe * 0.04, base.aB[1]], lean: base.lean + breathe * 0.012 };
    if (anim === 'win') pose = { ...pose, aF: [3.0 + Math.sin(t * 0.2) * 0.3, 0.2], lean: -0.1 };
    if (anim === 'run') {
      this.state = 'run'; this.vx = 5; this.phase = t * 0.2;
      const s = Math.sin(this.phase), cph = Math.cos(this.phase), sw = r.armSwing * 1.1;
      pose = { ...base, lean: base.lean + 0.3, lF: [s + 0.1, 0.3 + Math.max(0, -cph) * 1.5], lB: [-s - 0.1, 0.3 + Math.max(0, cph) * 1.5], aF: [base.aF[0] - s * 0.9 * sw, base.aF[1]], aB: [base.aB[0] + s * 0.9 * sw, base.aB[1] + 0.6] };
    }
    if (anim === 'attack') {
      const m = this.char.moves[key]; if (m) {
        const total = m.startup + m.active + m.recovery + 22, mf = Math.floor(t * 0.7) % total, use2 = m.pose2 && mf >= m.startup;
        const tpl = TEMPLATES[use2 ? m.pose2! : m.pose] ?? TEMPLATES.punch;
        this.move = m; this.mf = Math.min(mf, m.startup + m.active + m.recovery - 1); this.state = 'attack';
        pose = attackPose(base, tpl, use2 ? 0 : m.startup, m.active, m.recovery, use2 ? mf - m.startup : Math.min(mf, m.startup + m.active + m.recovery), m.dyn);
      }
    }
    this.pose = pose; this.solve();
  }

  /** compact view for the painters */
  view(t: number): FView {
    const m = this.move;
    return {
      sk: this.skel, t, vx: this.vx * this.facing, vy: this.vy, state: this.state, grounded: this.grounded,
      hurt: this.state === 'hitstun' || this.state === 'stun' || this.state === 'grabbed',
      atk: this.state === 'attack' && !!m && this.mf >= m.startup - 2 && this.mf < m.startup + m.active + 4,
      blink: this.blinkT < 6, gauge: this.gauge, charge: this.charge > 0 ? Math.min(1, this.charge / 50) : 0,
      buff: this.buffT > 0 || this.armorT > 0, sway: this.vx * this.facing, speed: Math.abs(this.vx), flash: this.flash,
      counter: this.isCountering(),
      controlled: this.possessedBy >= 0 || this.doomT > 0,
    };
  }
}
