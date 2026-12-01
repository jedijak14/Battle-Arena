// The roster: twenty-four original fighters plus a secret almighty (God, unlocked by typing
// the code GOD). Each has unique stats, rig, normals-kit and four bespoke specials.
import type { CharDef, Move } from './types';
import { buildNormals, defaultThrows, H } from './moves';
import { RIGS } from './rigdefs';
import { clamp, rnd, TAU } from './util';
import type { Fighter } from './fighter';
import type { Game, SpawnOpts } from './game';

const stickDir = (f: Fighter, defY = -1): [number, number] => {
  let x = f.ctl.x, y = f.ctl.y;
  const m = Math.hypot(x, y);
  if (m < 0.35) { x = 0; y = defY; } else { x /= m; y /= m; }
  return [x, y];
};
const foes = (f: Fighter, g: Game) => g.fighters.filter((o) => o !== f && o.alive);
const nearestFoe = (p: { x: number; y: number }, owner: number, g: Game) => {
  let best: Fighter | null = null, bd = 1e9;
  for (const o of g.fighters) if (o.idx !== owner && o.alive) { const d = Math.hypot(o.x - p.x, o.y - (p.y + 40)); if (d < bd) { bd = d; best = o; } }
  return best;
};
const air = (f: Fighter) => !f.grounded;

// ============================================================ BRANNOC
function quake(f: Fighter, g: Game) {
  g.shake(7); g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); g.ring(f.x, f.y - 4, '#ffd27a', 60); g.snd('explode', 0.7);
  for (const s of [1, -1]) g.spawn(f, { kind: 'wave', dx: 24 * s * f.facing * f.facing, dy: -6, vx: 6.5 * s, r: 14, life: 22, dmg: 6, bkb: 5, ks: 0.5, ang: 62, pierce: true, solidDie: false, col: '#ffd27a', col2: '#8b95a8' });
}
const BRANNOC: CharDef = {
  id: 'brannoc', name: 'Brannoc', title: 'The Iron Bulwark', role: 'Heavy Bruiser', color: '#c0394a',
  blurb: 'A veteran knight in battered plate with a rocket-assisted warhammer. Slow, armoured and devastating.',
  stats: { weight: 128, walk: 2.2, run: 4.4, airSpeed: 2.9, airAccel: 0.16, traction: 0.55, gravity: 0.58, fall: 9.8, fastFall: 14, jump: 12.2, djump: 11, jumps: 1, w: 40, h: 98 },
  rig: RIGS.brannoc, fx: 'blunt', maxCharge: 60,
  throws: defaultThrows(1.2),
  specials: { n: ['Bulwark Stance', 'Plants his feet: super armor and +25% damage for 6s.'], s: ['Rampart Rush', 'Armoured shoulder charge that bulldozes weak hits.'], u: ['Rocket Hammer', 'Hammer jets skyward, multi-hit rising spin.'], d: ['Quake Slam', 'Slams the ground and sends shockwaves both ways.'] },
  signature: 'Super armor + damage buff stance',
  ai: { range: 70, zoner: false, grabby: 0.2, recovery: 'up' },
  ratings: { power: 9, speed: 2, range: 6, weight: 9, air: 2 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.3, kbm: 1.1, sp: 1.35, rg: 1.35, fx: 'blunt', anim: 'brawler', trailCol: '#ffd27a' }),
    nspec: { name: 'Bulwark Stance', startup: 10, active: 24, recovery: 14, pose: 'flex', hits: [], sfx: 'shield', ev: [{ at: 8, fn: (f, g) => { f.armorT = 90; f.buffT = 360; f.dmgMul = 1.25; g.ring(f.x, f.y - 45, '#ffd27a', 80); g.burst(f.x, f.y - 45, '#ffd27a', 18, 5); g.snd('parry'); } }] },
    sspec: {
      name: 'Rampart Rush', startup: 10, active: 20, recovery: 22, pose: 'rush', armor: 14, armorFrames: [4, 30], gravMul: 0.35,
      hits: [H({ bone: 'body', ox: 22, oy: -44, r: 32, from: 10, to: 30, dmg: 11, bkb: 7, ks: 0.9, ang: 40, fx: 'blunt', stop: 3 })],
      ev: [{ at: 8, fn: (f, g) => { f.vx = 10 * f.facing; g.dust(f.x, f.y, -f.facing); g.snd('heavySwing'); } }],
      tick: (f, g, mf) => { if (mf >= 8 && mf < 30) { f.vx = 9.6 * f.facing; if (mf % 3 === 0) g.dust(f.x, f.y, -f.facing); } else if (mf >= 30) f.vx *= 0.8; },
    },
    uspec: {
      name: 'Rocket Hammer', startup: 8, active: 26, recovery: 22, pose: 'rise', helpless: true, gravMul: 0.3, airCtrl: 0.6,
      hits: [H({ bone: 'tip', r: 26, from: 8, to: 31, rehit: 5, dmg: 2.2, bkb: 3, ks: 0, ang: 82, fx: 'fire' }), H({ bone: 'mid', r: 22, from: 8, to: 31, rehit: 5, dmg: 2.2, bkb: 3, ks: 0, ang: 82, fx: 'fire' }), H({ bone: 'tip', r: 30, from: 31, to: 35, dmg: 7, bkb: 7, ks: 0.9, ang: 82, fx: 'fire' })],
      ev: [{ at: 8, fn: (f, g) => { f.vy = -14; f.grounded = false; g.snd('fire'); g.dust(f.x, f.y, 1); } }],
      tick: (f, g, mf) => { if (mf > 8 && mf < 30) { f.vy = Math.min(f.vy, -11 + (mf - 8) * 0.18); g.burst(f.x, f.y + 4, '#ff9a3a', 1, 3, 4, 90); } },
    },
    dspec: {
      name: 'Quake Slam', startup: 20, active: 6, recovery: 26, pose: 'slam', gravMul: 1.6,
      hits: [H({ bone: 'tip', r: 32, from: 20, to: 26, dmg: 13, bkb: 7, ks: 1, ang: 75, fx: 'blunt', stop: 4 })],
      ev: [{ at: 20, fn: (f, g) => { if (f.grounded) quake(f, g); } }],
      tick: (f, _g, mf) => { if (air(f) && mf >= 8) f.vy = Math.max(f.vy, 13); },
      onLand: (f, g) => { quake(f, g); f.setMf(27); },
    },
  },
};

// ============================================================ ZEPHYRA
const ZEPHYRA: CharDef = {
  id: 'zephyra', name: 'Zephyra', title: 'Gale Dancer', role: 'Rushdown Assassin', color: '#2bc4b4',
  blurb: 'A scarf-trailing ninja who lives on the wind. Blistering speed, three jumps, paper-thin defence.',
  stats: { weight: 82, walk: 3.2, run: 7.2, airSpeed: 4.2, airAccel: 0.28, traction: 0.6, gravity: 0.52, fall: 9.6, fastFall: 15, jump: 13.2, djump: 12, jumps: 2, w: 28, h: 92 },
  rig: RIGS.zephyra, fx: 'slash', maxCharge: 60, throws: defaultThrows(0.85),
  specials: { n: ['Gale Kunai', 'Fan of three wind-spun kunai.'], s: ['Crosswind Dash', 'Invulnerable dash-through slash.'], u: ['Cyclone Ascent', 'Spinning multi-hit rise with steering.'], d: ['Mirage Step', 'Counter: vanishes, reappears behind the attacker and slashes.'] },
  signature: 'Triple jump + invulnerable dashes + teleport counter',
  ai: { range: 55, zoner: false, grabby: 0.1, recovery: 'up' },
  ratings: { power: 4, speed: 10, range: 4, weight: 3, air: 9 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.8, kbm: 0.85, sp: 0.72, rg: 0.85, fx: 'slash', anim: 'ninja', trailCol: '#7affea' }),
    nspec: {
      name: 'Gale Kunai', startup: 9, active: 2, recovery: 14, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 9, fn: (f, g) => { for (const a of [-0.14, 0, 0.14]) g.spawn(f, { kind: 'kunai', dx: 28, dy: -48, vx: 13 * Math.cos(a), vy: 13 * Math.sin(a) + (air(f) ? 1.5 : 0), r: 8, life: 55, dmg: 3, bkb: 3, ks: 0.15, ang: 28, grav: 0.04, fx: 'slash', col: '#7affea', col2: '#ffffff' }); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Crosswind Dash', startup: 6, active: 14, recovery: 16, pose: 'rush', invuln: [3, 12], gravMul: 0.1,
      hits: [H({ bone: 'body', ox: 12, oy: -42, r: 26, from: 8, to: 20, dmg: 7, bkb: 5, ks: 0.6, ang: 45, fx: 'wind' })],
      ev: [{ at: 5, fn: (f, g) => { f.vx = 19 * f.facing; f.vy *= 0.2; g.snd('warp'); } }],
      tick: (f, g, mf) => { if (mf >= 5 && mf < 14) { f.vx = 19 * f.facing; f.vy = Math.min(f.vy, 0.5); g.afterimage(f, '#7affea'); } else if (mf >= 14) f.vx *= 0.72; },
    },
    uspec: {
      name: 'Cyclone Ascent', startup: 5, active: 30, recovery: 14, pose: 'twirl', airCtrl: 1.5, gravMul: 0.2,
      hits: [H({ bone: 'body', oy: -46, r: 34, from: 5, to: 34, rehit: 5, dmg: 1.8, bkb: 2, ks: 0, ang: 82, fx: 'wind' }), H({ bone: 'body', oy: -46, r: 36, from: 34, to: 37, dmg: 4, bkb: 7, ks: 0.7, ang: 82, fx: 'wind' })],
      ev: [{ at: 5, fn: (f, g) => { f.vy = -12.5; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 10, '#7affea', 50); } }],
      tick: (f, g, mf) => { if (mf > 5 && mf < 26) f.vy = Math.min(f.vy, -11.4 + (mf - 5) * 0.12); if (mf % 4 === 0) g.burst(f.x, f.y - 20, '#bffff6', 2, 3, 3, 14); },
    },
    dspec: {
      name: 'Mirage Step', startup: 19, active: 6, recovery: 14, pose: 'guard', pose2: 'swingLow',
      counter: {
        from: 3, to: 18, strike: 19, whiff: 31,
        onTrigger: (f, g, att) => { g.burst(f.x, f.y - 40, '#7affea', 22, 6); g.snd('warp'); if (att) { f.x = att.x - att.facing * 52; f.y = att.y; f.facing = att.facing; f.vx = 0; f.vy = 0; } g.burst(f.x, f.y - 40, '#7affea', 22, 6); g.afterimage(f, '#7affea'); },
      },
      hits: [H({ bone: 'tip', r: 30, from: 19, to: 25, dmg: 9, bkb: 6, ks: 0.8, ang: 48, fx: 'slash', stop: 4 }), H({ bone: 'mid', r: 26, from: 19, to: 25, dmg: 9, bkb: 6, ks: 0.8, ang: 48, fx: 'slash', stop: 4 })],
    },
  },
};

// ============================================================ ORIN
const ORIN: CharDef = {
  id: 'orin', name: 'Orin', title: 'Archmage of Embers', role: 'Zoner / Mage', color: '#5c63d8',
  blurb: 'A floaty wizard whose staff hurls chargeable arcane bolts, drifting orbs and rune traps.',
  stats: { weight: 78, walk: 2.4, run: 4.6, airSpeed: 3.6, airAccel: 0.24, traction: 0.5, gravity: 0.38, fall: 6.6, fastFall: 11, jump: 11.8, djump: 10.8, jumps: 2, w: 30, h: 100 },
  rig: RIGS.orin, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.8),
  specials: { n: ['Arcane Bolt', 'Hold special to charge a growing bolt.'], s: ['Orb Wave', 'Slow piercing orb that shreds shields.'], u: ['Blink', 'Teleport in any direction, invulnerable.'], d: ['Rune Mine', 'Lay up to two proximity runes.'] },
  signature: 'Chargeable projectile + trap runes + teleport',
  ai: { range: 260, zoner: true, grabby: 0, projSpecial: 'nspec', recovery: 'teleport' },
  ratings: { power: 5, speed: 4, range: 10, weight: 2, air: 7 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.85, kbm: 0.9, sp: 1.1, rg: 1.1, fx: 'magic', anim: 'mage', trailCol: '#7ef0ff' }),
    nspec: {
      name: 'Arcane Bolt', startup: 14, active: 2, recovery: 16, pose: 'cast', hits: [], chargeAt: 8, chargeBtn: 'special', maxCharge: 50, sfx: 'magic',
      ev: [{ at: 14, fn: (f, g) => { const c = f.charge / 50; g.spawn(f, { kind: 'orb', dx: 40, dy: -62, vx: 8 + c * 4, vy: 0, r: 10 + c * 10, scale: 1 + c * 1.1, life: 90, dmg: 5 + c * 9, bkb: 4 + c * 3, ks: 0.3 + c * 0.6, ang: 30, fx: 'magic', col: '#7ef0ff', col2: '#ffffff' }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Orb Wave', startup: 16, active: 2, recovery: 20, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 16, fn: (f, g) => { g.spawn(f, { kind: 'orb2', dx: 44, dy: -58, vx: 2.6, r: 28, scale: 1.8, life: 90, pierce: true, rehit: 7, dmg: 1.6, bkb: 2.5, ks: 0, ang: 60, fx: 'magic', col: '#9a8cff', col2: '#e8e2ff' }); g.snd('magic'); } }],
    },
    uspec: {
      name: 'Blink', startup: 10, active: 2, recovery: 20, pose: 'castUp', helpless: true, invuln: [2, 18], hits: [], sfx: 'warp',
      ev: [{ at: 8, fn: (f, g) => { const [dx, dy] = stickDir(f); g.burst(f.x, f.y - 45, '#7ef0ff', 20, 6); g.ring(f.x, f.y - 45, '#7ef0ff', 50); f.x = clamp(f.x + dx * 175, g.stage.blast.l + 60, g.stage.blast.r - 60); f.y = clamp(f.y + dy * 175, g.stage.blast.t + 80, g.stage.blast.b - 60); if (dx !== 0) f.facing = dx > 0 ? 1 : -1; f.vx = dx * 2; f.vy = dy < 0 ? -2 : 0; f.grounded = false; f.hideT = 4; g.burst(f.x, f.y - 45, '#7ef0ff', 20, 6); g.ring(f.x, f.y - 45, '#7ef0ff', 50); g.snd('warp'); } }],
    },
    dspec: {
      name: 'Rune Mine', startup: 16, active: 2, recovery: 18, pose: 'cast', hits: [],
      ev: [{ at: 16, fn: (f, g) => {
        const mine = g.projs.filter((p) => p.kind === 'rune' && p.owner === f.idx);
        if (mine.length >= 2) mine[0].dead = true;
        g.spawn(f, { kind: 'rune', dx: 46, dy: -4, vx: 0, r: 20, life: 800, armed: false, dmg: 11, bkb: 6, ks: 0.9, ang: 80, fx: 'magic', col: '#9a8cff', col2: '#7ef0ff', solidDie: false, reflectable: false, hp: 0, data: { passive: 1 },
          tick: (p, gg) => {
            if (p.armed) return;
            if (p.age < 24) return;
            const t = nearestFoe(p, p.owner, gg);
            if (t && Math.abs(t.x - p.x) < 52 && Math.abs(t.y - p.y) < 70) { p.armed = true; p.r = 54; p.life = Math.min(p.life, 5); p.data.passive = 0; p.hitMap = {}; gg.burst(p.x, p.y, '#9a8cff', 28, 8); gg.ring(p.x, p.y, '#9a8cff', 80); gg.shake(5); gg.snd('explode', 0.6); }
          },
        }); g.snd('magic');
      } }],
    },
  },
};

// ============================================================ GORRUM
const GORRUM: CharDef = {
  id: 'gorrum', name: 'Gorrum', title: 'Mountain Awakened', role: 'Grappler / Super-heavy', color: '#d9772a',
  blurb: 'A living slab of stone with a molten core. Ponderous, huge, and impossible to stop once he gets his hands on you.',
  stats: { weight: 150, walk: 2.0, run: 3.8, airSpeed: 2.4, airAccel: 0.12, traction: 0.7, gravity: 0.62, fall: 10.5, fastFall: 14.5, jump: 11.5, djump: 10, jumps: 1, w: 56, h: 90 },
  rig: RIGS.gorrum, fx: 'blunt', maxCharge: 60, throws: defaultThrows(1.35),
  specials: { n: ['Boulder Chuck', 'Rips up a bouncing boulder and hurls it.'], s: ['Seismic Grip', 'Unblockable command grab and ground-slam.'], u: ['Rock Rocket', 'Curls into a stone drill and rockets upward.'], d: ['Granite Guard', 'Counter: stone eruption retaliates.'] },
  signature: 'Command grab + counter + extreme weight',
  ai: { range: 55, zoner: false, grabby: 0.6, recovery: 'up' },
  ratings: { power: 10, speed: 1, range: 4, weight: 10, air: 1 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.35, kbm: 1.15, sp: 1.4, rg: 1.3, fx: 'blunt', anim: 'golem', trailCol: '#ffb347' }),
    nspec: {
      name: 'Boulder Chuck', startup: 26, active: 2, recovery: 20, pose: 'swingHigh', hits: [], sfx: 'heavySwing',
      ev: [{ at: 26, fn: (f, g) => { g.spawn(f, { kind: 'boulder', dx: 38, dy: -78, vx: 6.5, vy: -4, grav: 0.3, r: 22, scale: 1.2, life: 140, dmg: 12, bkb: 6, ks: 0.9, ang: 40, fx: 'blunt', solidDie: false, data: { bounces: 2 }, col: '#8f897f', col2: '#5d8a4a' }); g.shake(3); g.snd('heavySwing'); } }],
    },
    sspec: {
      name: 'Seismic Grip', ground: true, startup: 12, active: 4, recovery: 26, pose: 'grab',
      hits: [H({ bone: 'hand', r: 24, from: 12, to: 16, grab: true, dmg: 0 }), H({ bone: 'body', ox: 36, oy: -44, r: 24, from: 12, to: 16, grab: true, dmg: 0 })],
      autoThrow: { after: 24, dmg: 14, bkb: 7, ks: 1.0, ang: 52 },
    },
    uspec: {
      name: 'Rock Rocket', startup: 10, active: 28, recovery: 20, pose: 'twirl', helpless: true, gravMul: 0.3, airCtrl: 0.6,
      hits: [H({ bone: 'body', oy: -40, r: 38, from: 10, to: 37, rehit: 6, dmg: 2.5, bkb: 3, ks: 0, ang: 84, fx: 'blunt' }), H({ bone: 'body', oy: -40, r: 40, from: 37, to: 39, dmg: 8, bkb: 7, ks: 1, ang: 80, fx: 'blunt' })],
      ev: [{ at: 10, fn: (f, g) => { f.vy = -11.5; f.grounded = false; g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); g.snd('explode', 0.5); } }],
      tick: (f, g, mf) => { if (mf > 10 && mf < 36) { f.vy = Math.min(f.vy, -10 + (mf - 10) * 0.16); if (mf % 3 === 0) g.burst(f.x, f.y, '#8f897f', 2, 3, 5, 24); } },
    },
    dspec: {
      name: 'Granite Guard', startup: 29, active: 7, recovery: 24, pose: 'guard', pose2: 'slam', armor: 6, armorFrames: [0, 28],
      counter: {
        from: 4, to: 28, strike: 29, whiff: 47,
        onTrigger: (f, g) => { g.shake(8); g.ring(f.x, f.y - 40, '#ff8a2a', 90); g.burst(f.x, f.y - 20, '#8f897f', 26, 7, 6, 30); g.snd('explode', 0.8); },
      },
      hits: [H({ bone: 'body', ox: 40, oy: -34, r: 52, from: 29, to: 36, dmg: 15, bkb: 8, ks: 1.1, ang: 62, fx: 'blunt', stop: 6 })],
    },
  },
};

// ============================================================ THISTLE
const THISTLE: CharDef = {
  id: 'thistle', name: 'Thistle', title: 'Sprout of the Grove', role: 'Summoner / Trapper', color: '#e86b9a',
  blurb: 'A tiny druid in a flower hat who fights through sentries, vines and drifting spores. Light as a petal.',
  stats: { weight: 70, walk: 2.5, run: 5.0, airSpeed: 3.5, airAccel: 0.25, traction: 0.55, gravity: 0.36, fall: 6.0, fastFall: 10.5, jump: 11.5, djump: 10.5, jumps: 2, w: 28, h: 80 },
  rig: RIGS.thistle, fx: 'nature', maxCharge: 60, throws: defaultThrows(0.75),
  specials: { n: ['Sprout Sentry', 'Plants a turret that fires seeds at foes (destructible).'], s: ['Briar Whip', 'Long-reach thorny vine.'], u: ['Petal Parasol', 'Floating glide with a hit-box canopy.'], d: ['Spore Cloud', 'Lingering healing cloud that chips enemies.'] },
  signature: 'Autonomous summons + traps + glide recovery',
  ai: { range: 150, zoner: true, grabby: 0, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 3, speed: 5, range: 8, weight: 1, air: 8 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.8, kbm: 0.85, sp: 0.9, rg: 0.95, fx: 'nature', anim: 'wild', trailCol: '#b8ff7a' }),
    nspec: {
      name: 'Sprout Sentry', startup: 20, active: 2, recovery: 18, pose: 'sweep', hits: [],
      ev: [{ at: 20, fn: (f, g) => {
        const old = g.projs.filter((p) => p.kind === 'sentry' && p.owner === f.idx); if (old.length >= 1) old[0].dead = true;
        g.dust(f.x + f.facing * 50, f.y, 1);
        g.spawn(f, { kind: 'sentry', dx: 52, dy: -2, vx: 0, r: 20, life: 640, hp: 16, dmg: 0, bkb: 0, ks: 0, ang: 0, col: '#8ee06a', col2: '#f58fb4', solidDie: false, reflectable: false, data: { passive: 1, cd: 40 },
          tick: (p, gg) => {
            p.data.cd--; if (p.data.cd > 0) return;
            const t = nearestFoe(p, p.owner, gg);
            if (t && Math.hypot(t.x - p.x, t.y - 40 - p.y) < 380) {
              const dx = t.x - p.x, dy = (t.y - 45) - (p.y - 30), m = Math.hypot(dx, dy) || 1;
              gg.spawnRaw(p.owner, { kind: 'seed', x: p.x + (dx > 0 ? 12 : -12), y: p.y - 30, vx: (dx / m) * 8.5, vy: (dy / m) * 8.5 - 0.5, r: 7, life: 60, grav: 0.1, dmg: 4, bkb: 3.5, ks: 0.25, ang: 40, fx: 'nature', col: '#c8ff7a', col2: '#4f9a4a', face: dx > 0 ? 1 : -1 });
              gg.snd('proj', 0.5); p.data.cd = 70; p.data.fire = 8;
            }
          } });
        g.snd('magic');
      } }],
    },
    sspec: {
      name: 'Briar Whip', startup: 12, active: 8, recovery: 20, pose: 'swingLow', hits: [],
      ev: [{ at: 12, fn: (f, g) => {
        g.spawn(f, { kind: 'whip', dx: 20, dy: -34, vx: 0, r: 17, life: 9, follow: true, pierce: true, dmg: 8, bkb: 5, ks: 0.65, ang: 36, fx: 'nature', col: '#4f9a4a', col2: '#b8ff7a', solidDie: false, reflectable: false, data: { passive: 0 },
          tick: (p, gg) => { const o = gg.fighters[p.owner]; const len = 40 + Math.min(1, p.age / 4) * 95; p.x = o.x + o.facing * len; p.y = o.y - 34 + Math.sin(p.age * 0.9) * 2; p.face = o.facing; p.data.len = len; } });
        g.snd('swing');
      } }],
    },
    uspec: {
      name: 'Petal Parasol', startup: 8, active: 52, recovery: 14, pose: 'castUp', airCtrl: 1.4, gravMul: 0.2,
      hits: [H({ bone: 'head', oy: -14, r: 28, from: 8, to: 34, rehit: 8, dmg: 2, bkb: 3, ks: 0.1, ang: 82, fx: 'nature' })],
      ev: [{ at: 8, fn: (f, g) => { f.vy = -10.5; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 20, '#f58fb4', 50); } }],
      tick: (f, g, mf) => { if (mf > 22 && mf < 58) f.vy = Math.min(f.vy, 1.3); if (mf > 8 && mf % 3 === 0) g.burst(f.x, f.y - 70, '#f58fb4', 1, 2, 4, 40, true); },
    },
    dspec: {
      name: 'Spore Cloud', startup: 14, active: 2, recovery: 20, pose: 'sweep', hits: [],
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'cloud', dx: 40, dy: -30, vx: 0.35, r: 50, scale: 1.4, life: 210, pierce: true, rehit: 18, dmg: 2.4, bkb: 2, ks: 0, ang: 80, fx: 'nature', col: '#b8ff7a', col2: '#f58fb4', heal: 0.35, solidDie: false, reflectable: false }); g.snd('magic'); } }],
    },
  },
};

// ============================================================ JINX
const JINX: CharDef = {
  id: 'jinx', name: 'Jinx', title: 'Harlequin of Chance', role: 'Trickster', color: '#d6298f',
  blurb: 'A cackling jester whose every move is a gamble: random cards, rolling flips and a mirror trick that turns projectiles around.',
  stats: { weight: 88, walk: 3.0, run: 6.2, airSpeed: 3.8, airAccel: 0.26, traction: 0.55, gravity: 0.5, fall: 9.0, fastFall: 14.5, jump: 13.0, djump: 11.8, jumps: 1, w: 28, h: 102 },
  rig: RIGS.jinx, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Wild Card', 'Throws a random card: Spade (fast), Heart (steals HP), Diamond (boomerang), Club (heavy).'], s: ['Harlequin Roll', 'Rolling cartwheel with multiple hits.'], u: ['Jack Spring', 'Spring-loaded kick: big vertical launch.'], d: ['Mirror Trick', 'Reflects projectiles back at the sender.'] },
  signature: 'Random card suits + projectile reflection',
  ai: { range: 110, zoner: true, grabby: 0.1, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 5, speed: 7, range: 6, weight: 4, air: 6 },
  moves: {
    ...buildNormals({ style: 'kick', pw: 0.88, kbm: 0.9, sp: 0.82, rg: 1.0, fx: 'magic', anim: 'feral', trailCol: '#ff7ad1' }),
    nspec: {
      name: 'Wild Card', startup: 11, active: 2, recovery: 14, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 11, fn: (f, g) => {
        const suit = Math.floor(rnd(0, 4));
        const base: SpawnOpts = { kind: 'card', dx: 30, dy: -56, r: 10, life: 70, fx: 'magic', data: { suit }, col: ['#222', '#ff4a6a', '#ffb02e', '#3ad07a'][suit], col2: '#ffffff' };
        if (suit === 0) g.spawn(f, { ...base, vx: 15, dmg: 5, bkb: 4, ks: 0.4, ang: 28, life: 55 });
        else if (suit === 1) g.spawn(f, { ...base, vx: 10, dmg: 4, bkb: 3.5, ks: 0.3, ang: 40, heal: 0.8 });
        else if (suit === 2) g.spawn(f, { ...base, vx: 11, life: 100, dmg: 5, bkb: 4, ks: 0.35, ang: 40, pierce: true, tick: (p) => { if (p.age === 22) { p.vx = -p.vx; p.hitMap = {}; } } });
        else g.spawn(f, { ...base, vx: 6, r: 17, scale: 1.7, dmg: 11, bkb: 6.5, ks: 0.9, ang: 38 });
        g.snd('proj');
      } }],
    },
    sspec: {
      name: 'Harlequin Roll', startup: 8, active: 24, recovery: 18, pose: 'flip', gravMul: 0.4,
      hits: [H({ bone: 'body', oy: -38, r: 27, from: 8, to: 30, rehit: 8, dmg: 3.5, bkb: 3, ks: 0.3, ang: 50, fx: 'magic' }), H({ bone: 'body', ox: 8, oy: -38, r: 28, from: 30, to: 33, dmg: 5, bkb: 6, ks: 0.8, ang: 45, fx: 'magic' })],
      ev: [{ at: 6, fn: (f, g) => { f.vx = 8.5 * f.facing; g.snd('djump'); g.dust(f.x, f.y, -f.facing); } }],
      tick: (f, _g, mf) => { if (mf >= 6 && mf < 32) f.vx = 8.2 * f.facing; else if (mf >= 32) f.vx *= 0.8; },
    },
    uspec: {
      name: 'Jack Spring', startup: 12, active: 14, recovery: 24, pose: 'kickU', helpless: false, airCtrl: 0.8,
      hits: [H({ bone: 'foot', r: 22, from: 12, to: 26, dmg: 9, bkb: 6, ks: 0.8, ang: 86, fx: 'magic', stop: 3 })],
      ev: [{ at: 12, fn: (f, g) => { f.vy = -16; f.grounded = false; g.snd('bounce'); g.ring(f.x, f.y, '#ffd23a', 50); g.burst(f.x, f.y, '#ffd23a', 14, 5); } }],
      tick: (f, g, mf) => { if (mf > 12 && mf < 26) { f.vy = Math.min(f.vy, -10); if (mf % 3 === 0) g.burst(f.x, f.y, '#ff7ad1', 1, 2, 3, 14); } },
    },
    dspec: {
      name: 'Mirror Trick', startup: 4, active: 22, recovery: 14, pose: 'guard',
      hits: [H({ bone: 'body', oy: -42, r: 46, from: 4, to: 9, dmg: 3, bkb: 4, ks: 0.2, ang: 60, fx: 'magic' })],
      ev: [{ at: 4, fn: (f, g) => { f.reflectT = 28; g.ring(f.x, f.y - 45, '#c0f0ff', 62); g.snd('parry'); } }],
    },
  },
};

// ============================================================ SOL
const SOL: CharDef = {
  id: 'sol', name: 'Sol', title: 'Dawnblade Knight', role: 'Balanced Swordfighter', color: '#f2a33a',
  blurb: 'A radiant knight with a sun-forged longsword. Fundamentally sound: great range, a beam, a counter and a phoenix recovery.',
  stats: { weight: 100, walk: 2.8, run: 5.4, airSpeed: 3.4, airAccel: 0.22, traction: 0.55, gravity: 0.52, fall: 9.0, fastFall: 14, jump: 12.6, djump: 11.5, jumps: 1, w: 32, h: 96 },
  rig: RIGS.sol, fx: 'fire', maxCharge: 60, throws: defaultThrows(1),
  specials: { n: ['Sunbeam', 'Fires a crescent of solar fire.'], s: ['Flare Thrust', 'Lunging flame thrust.'], u: ['Phoenix Rise', 'Flaming multi-hit rising slash.'], d: ['Riposte', 'Counter: parries and slashes back hard.'] },
  signature: 'Well-rounded kit with sword range',
  ai: { range: 85, zoner: false, grabby: 0.15, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 6, speed: 5, range: 8, weight: 5, air: 5 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.0, kbm: 1.0, sp: 1.0, rg: 1.15, fx: 'fire', anim: 'knight', trailCol: '#ffd25a' }),
    nspec: {
      name: 'Sunbeam', startup: 14, active: 2, recovery: 16, pose: 'swingLow', hits: [], sfx: 'fire',
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'sunwave', dx: 52, dy: -42, vx: 9.5, r: 24, scale: 1.3, life: 30, dmg: 7, bkb: 4.5, ks: 0.5, ang: 40, fx: 'fire', col: '#ffb02e', col2: '#fff2a0' }); g.snd('fire'); } }],
    },
    sspec: {
      name: 'Flare Thrust', startup: 11, active: 6, recovery: 24, pose: 'punch', gravMul: 0.5,
      hits: [H({ bone: 'tip', r: 18, from: 11, to: 17, dmg: 9, bkb: 5.5, ks: 0.7, ang: 40, fx: 'fire', stop: 3 }), H({ bone: 'mid', r: 16, from: 11, to: 17, dmg: 9, bkb: 5.5, ks: 0.7, ang: 40, fx: 'fire', stop: 3 })],
      ev: [{ at: 9, fn: (f, g) => { f.vx = 10 * f.facing; g.snd('fire'); g.dust(f.x, f.y, -f.facing); } }],
      tick: (f, _g, mf) => { if (mf >= 9 && mf < 17) f.vx = 8 * f.facing; else if (mf >= 17) f.vx *= 0.8; },
    },
    uspec: {
      name: 'Phoenix Rise', startup: 6, active: 26, recovery: 18, pose: 'rise', helpless: true, gravMul: 0.25, airCtrl: 0.7,
      hits: [H({ bone: 'tip', r: 28, from: 6, to: 30, rehit: 7, dmg: 2.5, bkb: 3, ks: 0.05, ang: 82, fx: 'fire' }), H({ bone: 'body', oy: -44, r: 26, from: 6, to: 30, rehit: 7, dmg: 2.5, bkb: 3, ks: 0.05, ang: 82, fx: 'fire' }), H({ bone: 'tip', r: 30, from: 30, to: 33, dmg: 6, bkb: 7, ks: 0.85, ang: 82, fx: 'fire' })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -13.5; f.vx = 2 * f.facing; f.grounded = false; g.snd('fire'); g.ring(f.x, f.y - 20, '#ffb02e', 60); } }],
      tick: (f, g, mf) => { if (mf > 6 && mf < 30) { f.vy = Math.min(f.vy, -11.5 + (mf - 6) * 0.2); g.burst(f.x, f.y - 10, '#ffb02e', 2, 3, 5, 22); } },
    },
    dspec: {
      name: 'Riposte', startup: 22, active: 6, recovery: 18, pose: 'guard', pose2: 'swingHigh',
      counter: { from: 3, to: 21, strike: 22, whiff: 36, onTrigger: (f, g) => { g.ring(f.x, f.y - 45, '#ffd25a', 80); g.burst(f.x, f.y - 45, '#ffd25a', 24, 7); g.snd('parry'); } },
      hits: [H({ bone: 'tip', r: 32, from: 22, to: 28, dmg: 14, bkb: 7.5, ks: 1.0, ang: 42, fx: 'fire', stop: 5 }), H({ bone: 'mid', r: 28, from: 22, to: 28, dmg: 14, bkb: 7.5, ks: 1.0, ang: 42, fx: 'fire', stop: 5 })],
    },
  },
};

// ============================================================ DYNAMO
const DYNAMO: CharDef = {
  id: 'dynamo', name: 'Dynamo', title: 'Unit 7 Powercell', role: 'Gauge Character', color: '#3bd0e0',
  blurb: 'A battery-powered robot. Charge his gauge with Overcharge to boost every attack, then fire rocket fists and thruster dives.',
  stats: { weight: 112, walk: 2.4, run: 4.8, airSpeed: 3.0, airAccel: 0.18, traction: 0.6, gravity: 0.55, fall: 9.4, fastFall: 14, jump: 12.0, djump: 10.8, jumps: 1, w: 38, h: 96 },
  rig: RIGS.dynamo, fx: 'elec', maxCharge: 60, throws: defaultThrows(1.1),
  specials: { n: ['Overcharge', 'Hold special to fill the 3-cell gauge: +12% damage per cell, decays slowly.'], s: ['Rocket Fist', 'Fires a boomerang fist that returns.'], u: ['Thruster Boost', 'Jet-powered ascent with steering.'], d: ['Static Field', 'Crackling electric dome that shreds nearby foes.'] },
  signature: 'Charge gauge buffs all attacks',
  ai: { range: 90, zoner: false, grabby: 0.2, projSpecial: 'sspec', recovery: 'up' },
  ratings: { power: 7, speed: 3, range: 5, weight: 7, air: 4 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.1, kbm: 1.05, sp: 1.15, rg: 1.0, fx: 'elec', anim: 'mech', trailCol: '#5ef2ff' }),
    nspec: {
      name: 'Overcharge', startup: 12, active: 3, recovery: 18, pose: 'flex', chargeAt: 6, chargeBtn: 'special', maxCharge: 90, sfx: 'zap',
      hits: [H({ bone: 'body', oy: -42, r: 46, from: 12, to: 15, dmg: 3, bkb: 4, ks: 0.2, ang: 70, fx: 'elec' })],
      tick: (f, g, mf) => { if (mf === 6 && f.charge > 0 && f.charge % 10 === 0) g.snd('charge'); },
      ev: [{ at: 12, fn: (f, g) => { const add = Math.floor(f.charge / 28); if (add > 0) { f.gauge = Math.min(3, f.gauge + add); f.gaugeT = 600; g.ring(f.x, f.y - 45, '#5ef2ff', 70); g.burst(f.x, f.y - 45, '#5ef2ff', 20, 7); g.snd('zap'); g.shake(3); } } }],
    },
    sspec: {
      name: 'Rocket Fist', startup: 14, active: 2, recovery: 24, pose: 'punch', hits: [], sfx: 'proj',
      ev: [{ at: 14, fn: (f, g) => {
        g.spawn(f, { kind: 'fist', dx: 26, dy: -42, vx: 11, r: 15, scale: 1.1, life: 90, pierce: true, dmg: 7 + f.gauge, bkb: 5, ks: 0.7, ang: 35, fx: 'elec', col: '#ffd23a', col2: '#5ef2ff', solidDie: false,
          tick: (p, gg) => {
            const o = gg.fighters[p.owner];
            if (p.age === 24) { p.data.back = 1; p.hitMap = {}; }
            if (p.data.back) { const dx = o.x - p.x, dy = o.y - 42 - p.y, m = Math.hypot(dx, dy) || 1; p.vx = (dx / m) * 12; p.vy = (dy / m) * 12; p.face = dx > 0 ? 1 : -1; if (m < 24) p.dead = true; }
            if (p.age % 3 === 0) gg.burst(p.x, p.y, '#5ef2ff', 1, 2, 3, 12);
          } });
        g.snd('proj');
      } }],
    },
    uspec: {
      name: 'Thruster Boost', startup: 10, active: 36, recovery: 14, pose: 'rise', helpless: false, airCtrl: 1.3, gravMul: 0.2,
      hits: [H({ bone: 'foot', oy: 6, r: 22, from: 10, to: 46, rehit: 6, dmg: 1.8, bkb: 2.5, ks: 0, ang: -80, fx: 'fire' })],
      ev: [{ at: 10, fn: (f, g) => { f.vy = -8; f.grounded = false; g.snd('fire'); } }],
      tick: (f, g, mf) => { if (mf >= 10 && mf < 46) { f.vy = Math.max(-10.5, f.vy - 0.9); g.burst(f.x, f.y + 2, '#ffb347', 2, 4, 6, 18); g.burst(f.x, f.y + 2, '#5ef2ff', 1, 3, 4, 14); } },
    },
    dspec: {
      name: 'Static Field', startup: 8, active: 38, recovery: 18, pose: 'flex',
      hits: [H({ bone: 'body', oy: -42, r: 74, from: 8, to: 44, rehit: 9, dmg: 2, bkb: 3, ks: 0.1, ang: 76, fx: 'elec', pull: 0.3 }), H({ bone: 'body', oy: -42, r: 78, from: 44, to: 46, dmg: 6, bkb: 6, ks: 0.8, ang: 70, fx: 'elec' })],
      ev: [{ at: 8, fn: (f, g) => { g.ring(f.x, f.y - 42, '#5ef2ff', 74, 30); g.snd('thunder'); } }],
      tick: (f, g, mf) => { if (mf >= 8 && mf < 46) { if (mf % 9 === 0) { g.snd('zap'); g.ring(f.x, f.y - 42, '#5ef2ff', 74, 12); } g.bolt(f.x, f.y - 42, 74 + (mf % 2) * 4, '#5ef2ff'); } },
    },
  },
};

// ============================================================ MORROW
const MORROW: CharDef = {
  id: 'morrow', name: 'Morrow', title: 'Reaper of Lanterns', role: 'Phantom / Disruptor', color: '#7a4fd0',
  blurb: 'A weightless ghost with a colossal scythe. Three air jumps, homing skulls and a life-draining vortex.',
  stats: { weight: 74, walk: 2.6, run: 5.0, airSpeed: 3.8, airAccel: 0.27, traction: 0.45, gravity: 0.34, fall: 6.0, fastFall: 10, jump: 11.5, djump: 10.5, jumps: 3, w: 30, h: 98 },
  rig: RIGS.morrow, fx: 'shadow', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Soul Seeker', 'A skull that flies out, then hunts the nearest foe.'], s: ['Reaping Sweep', 'A full 360 scythe sweep.'], u: ['Spectral Ascent', 'Dissolve into a wisp and fly in any direction.'], d: ['Soul Siphon', 'Vortex drags foes in and heals Morrow.'] },
  signature: 'Triple air jump, homing skull, life-steal vortex',
  ai: { range: 120, zoner: false, grabby: 0.1, projSpecial: 'nspec', recovery: 'teleport' },
  ratings: { power: 5, speed: 6, range: 9, weight: 2, air: 10 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.0, kbm: 0.95, sp: 1.1, rg: 1.35, fx: 'shadow', anim: 'hex', trailCol: '#5ef0d0' }),
    nspec: {
      name: 'Soul Seeker', startup: 16, active: 2, recovery: 20, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 16, fn: (f, g) => { g.spawn(f, { kind: 'skull', dx: 34, dy: -52, vx: 7.5, r: 15, life: 140, pierce: true, dmg: 6, bkb: 4, ks: 0.5, ang: 40, fx: 'shadow', col: '#5ef0d0', col2: '#ffffff', solidDie: false,
        tick: (p, gg) => { if (p.age > 22) { const t = nearestFoe(p, p.owner, gg); if (t) { const dx = t.x - p.x, dy = t.y - 45 - p.y, m = Math.hypot(dx, dy) || 1; p.vx += (dx / m * 7.2 - p.vx) * 0.12; p.vy += (dy / m * 7.2 - p.vy) * 0.12; p.face = p.vx >= 0 ? 1 : -1; } } if (p.age % 4 === 0) gg.burst(p.x, p.y, '#5ef0d0', 1, 1.5, 4, 18); } }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Reaping Sweep', startup: 16, active: 8, recovery: 24, pose: 'spin', gravMul: 0.5,
      hits: [H({ bone: 'tip', r: 26, from: 16, to: 24, dmg: 11, bkb: 6, ks: 0.9, ang: 40, fx: 'shadow', stop: 3 }), H({ bone: 'mid', r: 24, from: 16, to: 24, dmg: 11, bkb: 6, ks: 0.9, ang: 40, fx: 'shadow', stop: 3 })],
      ev: [{ at: 16, fn: (f, g) => { f.vx += 3 * f.facing; g.snd('heavySwing'); } }],
    },
    uspec: {
      name: 'Spectral Ascent', startup: 8, active: 22, recovery: 16, pose: 'rise', helpless: true, invuln: [8, 28], gravMul: 0, ghost: true,
      hits: [H({ bone: 'body', oy: -42, r: 32, from: 24, to: 30, dmg: 6, bkb: 6, ks: 0.7, ang: 80, fx: 'shadow' })],
      ev: [{ at: 8, fn: (f, g) => { const [dx, dy] = stickDir(f); f.data.dx = dx; f.data.dy = dy; g.burst(f.x, f.y - 40, '#5ef0d0', 18, 6); g.snd('warp'); } }],
      tick: (f, g, mf) => { if (mf >= 8 && mf < 28) { f.vx = (f.data.dx ?? 0) * 11.5; f.vy = (f.data.dy ?? -1) * 11.5; if (f.data.dx) f.facing = f.data.dx > 0 ? 1 : -1; g.afterimage(f, '#5ef0d0'); } else if (mf >= 28) { f.vx *= 0.4; f.vy *= 0.4; } },
    } as Move,
    dspec: {
      name: 'Soul Siphon', startup: 10, active: 40, recovery: 20, pose: 'flex', gravMul: 0.4,
      hits: [H({ bone: 'body', oy: -42, r: 80, from: 10, to: 50, rehit: 10, dmg: 1.8, bkb: 1, ks: 0, ang: 90, fx: 'shadow', heal: 0.7, pull: 1.5 }), H({ bone: 'body', oy: -42, r: 82, from: 50, to: 52, dmg: 5, bkb: 6, ks: 0.6, ang: 50, fx: 'shadow' })],
      ev: [{ at: 10, fn: (f, g) => { g.ring(f.x, f.y - 42, '#7a4fd0', 80, 36); g.snd('magic'); } }],
      tick: (f, g, mf) => { if (mf >= 10 && mf < 50 && mf % 3 === 0) { const a = Math.random() * 6.28; g.burst(f.x + Math.cos(a) * 80, f.y - 42 + Math.sin(a) * 80, '#5ef0d0', 1, 0, 4, 14); g.pullFx(f.x, f.y - 42, 80, '#7a4fd0'); } },
    },
  },
};

// ============================================================ CINDER
function meteorBoom(f: Fighter, g: Game) {
  g.spawn(f, { kind: 'blast', dx: 0, dy: -10, vx: 0, r: 56, scale: 1.6, life: 7, pierce: true, dmg: 10, bkb: 6, ks: 0.9, ang: 72, fx: 'fire', col: '#ffb02e', col2: '#ff5a1a', solidDie: false, reflectable: false });
  g.shake(8); g.ring(f.x, f.y - 6, '#ffb02e', 90); g.burst(f.x, f.y - 6, '#ff9a3a', 30, 9, 6, 34); g.snd('explode');
}
const CINDER: CharDef = {
  id: 'cinder', name: 'Cinder', title: 'Ashwing Drake', role: 'Aerial Brawler', color: '#f2602a',
  blurb: 'A young drake with ember-tipped tail and wings that grant three flaps. Breathes fire, spins, and crashes down like a meteor.',
  stats: { weight: 106, walk: 2.6, run: 5.0, airSpeed: 3.4, airAccel: 0.2, traction: 0.55, gravity: 0.46, fall: 8.2, fastFall: 12.5, jump: 12.0, djump: 11.2, jumps: 3, w: 36, h: 88 },
  rig: RIGS.cinder, fx: 'fire', maxCharge: 60, throws: defaultThrows(1.05),
  specials: { n: ['Ember Breath', 'Sustained cone of flame.'], s: ['Tail Spin', 'Spinning tail sweeps both sides.'], u: ['Wing Burst', 'Two powerful flaps skyward.'], d: ['Meteor Dive', 'Hops, then dives diagonally with a fiery crash.'] },
  signature: 'Triple flap + fire stream + meteor dive',
  ai: { range: 80, zoner: false, grabby: 0.15, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 7, speed: 5, range: 5, weight: 6, air: 8 },
  moves: {
    ...buildNormals({ style: 'kick', pw: 1.05, kbm: 1.0, sp: 0.95, rg: 1.05, fx: 'fire', anim: 'striker', trailCol: '#ffb347' }),
    nspec: {
      name: 'Ember Breath', startup: 12, active: 26, recovery: 18, pose: 'cast', hits: [], sfx: 'fire',
      tick: (f, g, mf) => { if (mf >= 12 && mf < 38) { if (mf % 3 === 0) g.spawn(f, { kind: 'flame', dx: 34, dy: -48, vx: 6.5 + rnd(0, 1.5), vy: rnd(-0.7, 0.7) + (air(f) ? 0.4 : 0), grav: -0.01, r: 12, scale: 1, life: 22, dmg: 1.6, bkb: 2.6, ks: 0.08, ang: 28, fx: 'fire', col: '#ffb02e', col2: '#ff5a1a', solidDie: true });
        if (mf % 9 === 0) g.snd('fire'); } },
    },
    sspec: {
      name: 'Tail Spin', startup: 10, active: 22, recovery: 20, pose: 'spinLow', gravMul: 0.5,
      hits: [H({ bone: 'body', ox: 46, oy: -24, r: 24, from: 10, to: 30, rehit: 7, dmg: 3, bkb: 4, ks: 0.3, ang: 40, fx: 'fire' }), H({ bone: 'body', ox: -46, oy: -24, r: 24, from: 10, to: 30, rehit: 7, dmg: 3, bkb: 4, ks: 0.3, ang: 140, fx: 'fire' }), H({ bone: 'body', ox: 50, oy: -24, r: 26, from: 30, to: 32, dmg: 5, bkb: 6, ks: 0.8, ang: 40, fx: 'fire' }), H({ bone: 'body', ox: -50, oy: -24, r: 26, from: 30, to: 32, dmg: 5, bkb: 6, ks: 0.8, ang: 140, fx: 'fire' })],
      ev: [{ at: 10, fn: (f, g) => { g.snd('heavySwing'); g.ring(f.x, f.y - 24, '#ffb347', 60, 14); } }],
    },
    uspec: {
      name: 'Wing Burst', startup: 6, active: 40, recovery: 16, pose: 'rise', helpless: false, airCtrl: 1.2, gravMul: 0.25,
      hits: [H({ bone: 'body', ox: -10, oy: -42, r: 38, from: 6, to: 46, rehit: 8, dmg: 2.2, bkb: 3, ks: 0.1, ang: 82, fx: 'fire' })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -11.5; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 30, '#ffb347', 60); } }, { at: 26, fn: (f, g) => { f.vy = -11; g.snd('djump'); g.ring(f.x, f.y - 30, '#ffb347', 60); g.burst(f.x, f.y - 30, '#ff9a3a', 10, 5); } }],
      tick: (f, g, mf) => { if (mf > 6 && mf < 20) f.vy = Math.min(f.vy, -9.5 + (mf - 6) * 0.4); if (mf > 26 && mf < 40) f.vy = Math.min(f.vy, -9.4 + (mf - 26) * 0.4); if (mf % 4 === 0) g.burst(f.x - 8, f.y - 40, '#ffb347', 1, 2, 4, 16); },
    },
    dspec: {
      name: 'Meteor Dive', startup: 18, active: 40, recovery: 18, pose: 'dive', gravMul: 0,
      hits: [H({ bone: 'body', oy: -34, r: 36, from: 18, to: 58, dmg: 12, bkb: 6.5, ks: 0.9, ang: -42, fx: 'fire', stop: 4 })],
      ev: [{ at: 4, fn: (f, g) => { if (f.grounded) { f.vy = -9; f.grounded = false; g.dust(f.x, f.y, 1); } g.snd('fire'); } }, { at: 18, fn: (f, g) => { f.vx = 7.5 * f.facing; f.vy = 14; g.snd('heavySwing'); } }],
      tick: (f, g, mf) => { if (mf >= 18 && mf < 58 && !f.grounded) { f.vx = 7.5 * f.facing; f.vy = 14; g.burst(f.x, f.y - 30, '#ff9a3a', 2, 2, 7, 20); } else if (mf < 18) { f.vy = Math.min(f.vy + 0.2, 2); f.vx *= 0.9; } },
      onLand: (f, g) => { meteorBoom(f, g); f.setMf(58); },
    },
  },
};

// ============================================================ FROST
const FROST: CharDef = {
  id: 'frost', name: 'Frost', title: 'Glacier Dancer', role: 'Ice Zoner', color: '#6fc3ff',
  blurb: 'A skater carved from living ice. Glides across the arena, fans out crystal shards, and freezes the ground beneath her foes.',
  stats: { weight: 86, walk: 2.8, run: 5.6, airSpeed: 3.6, airAccel: 0.24, traction: 0.4, gravity: 0.48, fall: 8.5, fastFall: 13, jump: 12.4, djump: 11.2, jumps: 2, w: 28, h: 94 },
  rig: RIGS.frost, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Ice Shard', 'Fan of three crystal shards.'], s: ['Glacier Slide', 'Low sliding dash that leaves a trail of ice.'], u: ['Ice Pillar', 'Rides a growing crystal spire skyward.'], d: ['Frost Nova', 'Lingering cold cloud that drags foes in and chips them.'] },
  signature: 'Slippery traction + zoning shards + pull cloud',
  ai: { range: 200, zoner: true, grabby: 0.05, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 5, speed: 6, range: 8, weight: 3, air: 6 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.9, kbm: 0.9, sp: 0.85, rg: 1.0, fx: 'magic', anim: 'lancer', trailCol: '#9fdcff' }),
    nspec: {
      name: 'Ice Shard', startup: 10, active: 2, recovery: 15, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 10, fn: (f, g) => { for (const a of [-0.18, 0, 0.18]) g.spawn(f, { kind: 'kunai', dx: 28, dy: -48, vx: 12 * Math.cos(a), vy: 12 * Math.sin(a) + (air(f) ? 1.2 : 0), r: 8, life: 55, dmg: 3.4, bkb: 3.2, ks: 0.2, ang: 30, grav: 0.05, fx: 'magic', col: '#9fdcff', col2: '#ffffff' }); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Glacier Slide', startup: 7, active: 20, recovery: 18, pose: 'rush', gravMul: 0.3,
      hits: [H({ bone: 'body', ox: 10, oy: -20, r: 26, from: 7, to: 26, rehit: 7, dmg: 2.6, bkb: 3, ks: 0.2, ang: 30, fx: 'magic' }), H({ bone: 'body', ox: 14, oy: -22, r: 28, from: 26, to: 29, dmg: 5, bkb: 6, ks: 0.7, ang: 38, fx: 'magic' })],
      ev: [{ at: 6, fn: (f, g) => { f.vx = 12 * f.facing; g.snd('warp'); g.dust(f.x, f.y, -f.facing); } }],
      tick: (f, g, mf) => { if (mf >= 6 && mf < 27) { f.vx = 11.5 * f.facing; if (mf % 3 === 0) g.burst(f.x - f.facing * 14, f.y, '#9fdcff', 1, 1, 3, 12); } else if (mf >= 27) f.vx *= 0.7; },
    },
    uspec: {
      name: 'Ice Pillar', startup: 8, active: 26, recovery: 20, pose: 'rise', helpless: true, gravMul: 0.3, airCtrl: 0.6,
      hits: [H({ bone: 'tip', r: 26, from: 8, to: 31, rehit: 5, dmg: 2.2, bkb: 3, ks: 0, ang: 82, fx: 'magic' }), H({ bone: 'mid', r: 22, from: 8, to: 31, rehit: 5, dmg: 2.2, bkb: 3, ks: 0, ang: 82, fx: 'magic' }), H({ bone: 'tip', r: 30, from: 31, to: 35, dmg: 7, bkb: 7, ks: 0.9, ang: 82, fx: 'magic' })],
      ev: [{ at: 8, fn: (f, g) => { f.vy = -13.5; f.grounded = false; g.snd('magic'); g.ring(f.x, f.y, '#9fdcff', 55); } }],
      tick: (f, g, mf) => { if (mf > 8 && mf < 30) { f.vy = Math.min(f.vy, -11 + (mf - 8) * 0.18); g.burst(f.x, f.y + 4, '#dff2ff', 1, 3, 4, 90); } },
    },
    dspec: {
      name: 'Frost Nova', startup: 14, active: 2, recovery: 20, pose: 'sweep', hits: [],
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'cloud', dx: 36, dy: -26, vx: 0.3, r: 52, scale: 1.5, life: 200, pierce: true, rehit: 16, dmg: 2.2, bkb: 2, ks: 0, ang: 80, fx: 'magic', col: '#9fdcff', col2: '#ffffff', pull: 0.5, solidDie: false, reflectable: false }); g.snd('magic'); } }],
    },
  },
};

// ============================================================ VEX
const VEX: CharDef = {
  id: 'vex', name: 'Vex', title: 'Hexweaver', role: 'Witch / Disruptor', color: '#9d5cff',
  blurb: 'A cackling hex witch who curses foes with homing bolts, warps behind their backs, and sows cursed runes across the field.',
  stats: { weight: 80, walk: 2.6, run: 5.0, airSpeed: 3.7, airAccel: 0.25, traction: 0.5, gravity: 0.4, fall: 7.0, fastFall: 11, jump: 11.8, djump: 10.8, jumps: 2, w: 28, h: 96 },
  rig: RIGS.vex, fx: 'shadow', maxCharge: 60, throws: defaultThrows(0.85),
  specials: { n: ['Hex Bolt', 'A cackling skull that hunts the nearest foe.'], s: ['Warp Hex', 'Teleports behind the nearest foe and strikes.'], u: ['Broom Flight', 'Rides her broom in a floating glide.'], d: ['Cursed Rune', 'Lay up to two proximity hex runes.'] },
  signature: 'Homing curse + back-teleport + trap runes',
  ai: { range: 180, zoner: true, grabby: 0.05, projSpecial: 'nspec', recovery: 'teleport' },
  ratings: { power: 5, speed: 5, range: 9, weight: 2, air: 7 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.85, kbm: 0.9, sp: 1.0, rg: 1.1, fx: 'shadow', anim: 'witch', trailCol: '#b8ff7a' }),
    nspec: {
      name: 'Hex Bolt', startup: 15, active: 2, recovery: 18, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 15, fn: (f, g) => { g.spawn(f, { kind: 'skull', dx: 32, dy: -52, vx: 6.5, r: 14, life: 130, pierce: true, dmg: 6, bkb: 4, ks: 0.5, ang: 40, fx: 'shadow', col: '#b8ff7a', col2: '#e8ffd0', solidDie: false,
        tick: (p, gg) => { if (p.age > 18) { const t = nearestFoe(p, p.owner, gg); if (t) { const dx = t.x - p.x, dy = t.y - 45 - p.y, m = Math.hypot(dx, dy) || 1; p.vx += (dx / m * 6.4 - p.vx) * 0.1; p.vy += (dy / m * 6.4 - p.vy) * 0.1; p.face = p.vx >= 0 ? 1 : -1; } } if (p.age % 4 === 0) gg.burst(p.x, p.y, '#b8ff7a', 1, 1.5, 4, 16); } }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Warp Hex', startup: 10, active: 8, recovery: 20, pose: 'cast', invuln: [4, 12], gravMul: 0.2,
      hits: [H({ bone: 'tip', r: 28, from: 12, to: 18, dmg: 9, bkb: 6, ks: 0.8, ang: 45, fx: 'shadow', stop: 3 }), H({ bone: 'mid', r: 24, from: 12, to: 18, dmg: 9, bkb: 6, ks: 0.8, ang: 45, fx: 'shadow', stop: 3 })],
      ev: [{ at: 8, fn: (f, g) => { const t = nearestFoe(f, f.idx, g); g.burst(f.x, f.y - 40, '#b8ff7a', 18, 6); g.snd('warp'); if (t) { f.x = t.x - t.facing * 50; f.y = t.y; f.facing = t.facing; f.vx = 0; f.vy = 0; } f.hideT = 3; g.burst(f.x, f.y - 40, '#b8ff7a', 18, 6); g.afterimage(f, '#b8ff7a'); } }],
    },
    uspec: {
      name: 'Broom Flight', startup: 8, active: 50, recovery: 14, pose: 'castUp', airCtrl: 1.4, gravMul: 0.2,
      hits: [H({ bone: 'head', oy: -14, r: 28, from: 8, to: 34, rehit: 8, dmg: 2, bkb: 3, ks: 0.1, ang: 82, fx: 'shadow' })],
      ev: [{ at: 8, fn: (f, g) => { f.vy = -10.5; f.grounded = false; g.snd('warp'); g.ring(f.x, f.y - 20, '#b8ff7a', 50); } }],
      tick: (f, g, mf) => { if (mf > 22 && mf < 56) f.vy = Math.min(f.vy, 1.2); if (mf > 8 && mf % 3 === 0) g.burst(f.x, f.y - 60, '#b8ff7a', 1, 2, 4, 40, true); },
    },
    dspec: {
      name: 'Cursed Rune', startup: 16, active: 2, recovery: 18, pose: 'cast', hits: [],
      ev: [{ at: 16, fn: (f, g) => {
        const mine = g.projs.filter((p) => p.kind === 'rune' && p.owner === f.idx);
        if (mine.length >= 2) mine[0].dead = true;
        g.spawn(f, { kind: 'rune', dx: 46, dy: -4, vx: 0, r: 20, life: 800, armed: false, dmg: 11, bkb: 6, ks: 0.9, ang: 80, fx: 'shadow', col: '#8f5fe8', col2: '#b8ff7a', solidDie: false, reflectable: false, hp: 0, data: { passive: 1 },
          tick: (p, gg) => {
            if (p.armed || p.age < 24) return;
            const t = nearestFoe(p, p.owner, gg);
            if (t && Math.abs(t.x - p.x) < 52 && Math.abs(t.y - p.y) < 70) { p.armed = true; p.r = 54; p.life = Math.min(p.life, 5); p.data.passive = 0; p.hitMap = {}; gg.burst(p.x, p.y, '#b8ff7a', 28, 8); gg.ring(p.x, p.y, '#8f5fe8', 80); gg.shake(5); gg.snd('explode', 0.6); }
          },
        }); g.snd('magic');
      } }],
    },
  },
};

// ============================================================ PIPER
const PIPER: CharDef = {
  id: 'piper', name: 'Piper', title: 'Wandering Bard', role: 'Support / Zoner', color: '#ffde59',
  blurb: 'A merry bard whose lute weaponizes sound. Piercing sound rings, a crescendo rush, and a lullaby that lulls foes into a dragging haze.',
  stats: { weight: 84, walk: 2.9, run: 5.4, airSpeed: 3.5, airAccel: 0.24, traction: 0.55, gravity: 0.46, fall: 8.5, fastFall: 13, jump: 12.2, djump: 11.0, jumps: 2, w: 28, h: 92 },
  rig: RIGS.piper, fx: 'wind', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Sound Wave', 'A piercing ring of sound that shreds shields.'], s: ['Crescendo', 'Rolling rush that builds into a finishing note.'], u: ['High Note', 'Spinning ascent on a column of song.'], d: ['Lullaby', 'A haze that drags foes in, chips them, and mends Piper.'] },
  signature: 'Piercing rings + sustain cloud + self-heal',
  ai: { range: 140, zoner: true, grabby: 0.05, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 4, speed: 6, range: 7, weight: 3, air: 7 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.9, kbm: 0.9, sp: 0.9, rg: 1.0, fx: 'wind', anim: 'bard', trailCol: '#ffe89a' }),
    nspec: {
      name: 'Sound Wave', startup: 14, active: 2, recovery: 18, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'orb2', dx: 40, dy: -52, vx: 3.2, r: 26, scale: 1.7, life: 85, pierce: true, rehit: 7, dmg: 1.8, bkb: 2.5, ks: 0, ang: 60, fx: 'wind', col: '#ffde59', col2: '#fff6d0' }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Crescendo', startup: 8, active: 24, recovery: 18, pose: 'flip', gravMul: 0.4,
      hits: [H({ bone: 'body', oy: -38, r: 27, from: 8, to: 30, rehit: 8, dmg: 3.2, bkb: 3, ks: 0.3, ang: 50, fx: 'wind' }), H({ bone: 'body', ox: 8, oy: -38, r: 28, from: 30, to: 33, dmg: 6, bkb: 6, ks: 0.8, ang: 45, fx: 'wind' })],
      ev: [{ at: 6, fn: (f, g) => { f.vx = 8.5 * f.facing; g.snd('djump'); g.dust(f.x, f.y, -f.facing); } }],
      tick: (f, g, mf) => { if (mf >= 6 && mf < 32) { f.vx = 8.2 * f.facing; if (mf % 6 === 0) g.ring(f.x, f.y - 38, '#ffe89a', 40, 10); } else if (mf >= 32) f.vx *= 0.8; },
    },
    uspec: {
      name: 'High Note', startup: 5, active: 30, recovery: 14, pose: 'twirl', airCtrl: 1.5, gravMul: 0.2,
      hits: [H({ bone: 'body', oy: -46, r: 34, from: 5, to: 34, rehit: 5, dmg: 1.8, bkb: 2, ks: 0, ang: 82, fx: 'wind' }), H({ bone: 'body', oy: -46, r: 36, from: 34, to: 37, dmg: 4, bkb: 7, ks: 0.7, ang: 82, fx: 'wind' })],
      ev: [{ at: 5, fn: (f, g) => { f.vy = -12.5; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 10, '#ffe89a', 50); } }],
      tick: (f, g, mf) => { if (mf > 5 && mf < 26) f.vy = Math.min(f.vy, -11.4 + (mf - 5) * 0.12); if (mf % 4 === 0) g.burst(f.x, f.y - 20, '#fff6d0', 2, 3, 3, 14); },
    },
    dspec: {
      name: 'Lullaby', startup: 14, active: 2, recovery: 20, pose: 'sweep', hits: [],
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'cloud', dx: 38, dy: -30, vx: 0.3, r: 50, scale: 1.4, life: 210, pierce: true, rehit: 18, dmg: 2.2, bkb: 2, ks: 0, ang: 80, fx: 'wind', col: '#ffe89a', col2: '#ffde59', heal: 0.3, pull: 0.7, solidDie: false, reflectable: false }); g.snd('magic'); } }],
    },
  },
};

// ============================================================ TALON
const TALON: CharDef = {
  id: 'talon', name: 'Talon', title: 'Sky Hunter', role: 'Aerial Rushdown', color: '#b8743a',
  blurb: 'A hawk knight with three flaps and a bronze spear. Fans razor feathers, dives from the sky, and snatches foes in his talons.',
  stats: { weight: 98, walk: 2.7, run: 5.8, airSpeed: 4.0, airAccel: 0.26, traction: 0.55, gravity: 0.44, fall: 8.0, fastFall: 12.5, jump: 12.8, djump: 11.6, jumps: 3, w: 32, h: 94 },
  rig: RIGS.talon, fx: 'slash', maxCharge: 60, throws: defaultThrows(1.05),
  specials: { n: ['Feather Fan', 'Fan of three razor feathers.'], s: ['Talon Dive', 'Diagonal diving kick with a crashing landing.'], u: ['Gust Wings', 'Two powerful wing flaps skyward.'], d: ['Sky Snatch', 'Unblockable command grab that slams foes down.'] },
  signature: 'Triple flap + dive kick + command grab',
  ai: { range: 75, zoner: false, grabby: 0.4, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 7, speed: 7, range: 6, weight: 5, air: 9 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.0, kbm: 1.0, sp: 0.9, rg: 1.15, fx: 'slash', anim: 'raptor', trailCol: '#ffd27a' }),
    nspec: {
      name: 'Feather Fan', startup: 9, active: 2, recovery: 14, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 9, fn: (f, g) => { for (const a of [-0.16, 0, 0.16]) g.spawn(f, { kind: 'kunai', dx: 28, dy: -48, vx: 13 * Math.cos(a), vy: 13 * Math.sin(a) + (air(f) ? 1.4 : 0), r: 8, life: 52, dmg: 3, bkb: 3, ks: 0.15, ang: 28, grav: 0.03, fx: 'slash', col: '#f0e0c0', col2: '#ffd27a' }); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Talon Dive', startup: 14, active: 34, recovery: 16, pose: 'dive', gravMul: 0,
      hits: [H({ bone: 'foot', oy: 4, r: 30, from: 14, to: 48, dmg: 11, bkb: 6, ks: 0.85, ang: -40, fx: 'slash', stop: 3 })],
      ev: [{ at: 4, fn: (f, g) => { if (f.grounded) { f.vy = -8; f.grounded = false; g.dust(f.x, f.y, 1); } g.snd('heavySwing'); } }, { at: 14, fn: (f, g) => { f.vx = 8 * f.facing; f.vy = 12; g.snd('heavySwing'); } }],
      tick: (f, g, mf) => { if (mf >= 14 && mf < 48 && !f.grounded) { f.vx = 8 * f.facing; f.vy = 12; g.burst(f.x, f.y - 20, '#ffd27a', 1, 2, 5, 16); } else if (mf < 14) { f.vy = Math.min(f.vy + 0.2, 2); f.vx *= 0.9; } },
      onLand: (f, g) => { g.shake(5); g.ring(f.x, f.y - 4, '#ffd27a', 60); g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); g.snd('explode', 0.5); f.setMf(48); },
    },
    uspec: {
      name: 'Gust Wings', startup: 6, active: 40, recovery: 16, pose: 'rise', helpless: false, airCtrl: 1.2, gravMul: 0.25,
      hits: [H({ bone: 'body', ox: -10, oy: -42, r: 38, from: 6, to: 46, rehit: 8, dmg: 2.2, bkb: 3, ks: 0.1, ang: 82, fx: 'wind' })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -11.5; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 30, '#ffd27a', 60); } }, { at: 26, fn: (f, g) => { f.vy = -11; g.snd('djump'); g.ring(f.x, f.y - 30, '#ffd27a', 60); g.burst(f.x, f.y - 30, '#f0e0c0', 10, 5); } }],
      tick: (f, g, mf) => { if (mf > 6 && mf < 20) f.vy = Math.min(f.vy, -9.5 + (mf - 6) * 0.4); if (mf > 26 && mf < 40) f.vy = Math.min(f.vy, -9.4 + (mf - 26) * 0.4); if (mf % 4 === 0) g.burst(f.x - 8, f.y - 40, '#ffd27a', 1, 2, 4, 16); },
    },
    dspec: {
      name: 'Sky Snatch', ground: true, startup: 12, active: 4, recovery: 26, pose: 'grab',
      hits: [H({ bone: 'hand', r: 24, from: 12, to: 16, grab: true, dmg: 0 }), H({ bone: 'body', ox: 36, oy: -44, r: 24, from: 12, to: 16, grab: true, dmg: 0 })],
      autoThrow: { after: 24, dmg: 13, bkb: 7, ks: 1.0, ang: 60 },
    },
  },
};

// ============================================================ TALOS (bronze automaton tank)
const TALOS: CharDef = {
  id: 'talos', name: 'Talos', title: 'The Bronze Colossus', role: 'Armoured Tank', color: '#d09040',
  blurb: 'A forge-born automaton of living bronze. Slow and immense, it shrugs off blows behind super armour and answers with piston fists and seismic slams.',
  stats: { weight: 132, walk: 1.8, run: 3.6, airSpeed: 2.4, airAccel: 0.14, traction: 0.5, gravity: 0.62, fall: 10, fastFall: 15, jump: 10.5, djump: 9, jumps: 2, w: 40, h: 100 },
  rig: RIGS.talos, fx: 'blunt', maxCharge: 60, throws: defaultThrows(1.2),
  specials: { n: ['Piston Fist', 'Rocket-propelled punch that flies forward.'], s: ['Bulldoze', 'Armoured shoulder charge that plows through hits.'], u: ['Rocket Lift', 'Armoured rising uppercut.'], d: ['Seismic Slam', 'Slams the ground, sending shockwaves both ways.'] },
  signature: 'Super armour + piston fists + seismic shockwaves',
  ai: { range: 90, zoner: false, grabby: 0.3, recovery: 'up' },
  ratings: { power: 9, speed: 2, range: 4, weight: 10, air: 3 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.25, kbm: 1.2, sp: 1.25, rg: 1.2, fx: 'blunt', anim: 'colossus', trailCol: '#ff9a3a' }),
    nspec: {
      name: 'Piston Fist', startup: 12, active: 2, recovery: 18, pose: 'punch', hits: [], sfx: 'proj',
      ev: [{ at: 12, fn: (f, g) => { g.spawn(f, { kind: 'fist', dx: 28, dy: -46, vx: 10, r: 16, scale: 1.2, life: 40, pierce: true, dmg: 9, bkb: 6, ks: 0.8, ang: 38, fx: 'blunt', col: '#ffd24a', col2: '#ff9a3a', solidDie: false, reflectable: false }); g.snd('proj'); g.shake(2); } }],
    },
    sspec: {
      name: 'Bulldoze', startup: 10, active: 22, recovery: 22, pose: 'rush', armor: 8, armorFrames: [4, 28], gravMul: 0.4,
      hits: [H({ bone: 'body', ox: 16, oy: -30, r: 30, from: 10, to: 30, rehit: 8, dmg: 3, bkb: 4, ks: 0.3, ang: 35, fx: 'blunt' }), H({ bone: 'body', ox: 20, oy: -32, r: 32, from: 30, to: 33, dmg: 8, bkb: 8, ks: 1.0, ang: 40, fx: 'blunt', stop: 3 })],
      ev: [{ at: 8, fn: (f, g) => { f.vx = 9 * f.facing; g.snd('warp'); g.dust(f.x, f.y, -f.facing); } }],
      tick: (f, g, mf) => { if (mf >= 8 && mf < 30) { f.vx = 8.5 * f.facing; if (mf % 4 === 0) g.dust(f.x - f.facing * 16, f.y, -f.facing, 1); } else if (mf >= 30) f.vx *= 0.7; },
    },
    uspec: {
      name: 'Rocket Lift', startup: 10, active: 26, recovery: 24, pose: 'rise', helpless: true, armor: 6, armorFrames: [4, 24], gravMul: 0.3,
      hits: [H({ bone: 'hand', r: 28, from: 10, to: 32, rehit: 6, dmg: 2.4, bkb: 4, ks: 0.1, ang: 84, fx: 'blunt' }), H({ bone: 'hand', r: 32, from: 32, to: 36, dmg: 8, bkb: 8, ks: 1.0, ang: 84, fx: 'blunt', stop: 3 })],
      ev: [{ at: 9, fn: (f, g) => { f.vy = -13; f.grounded = false; g.snd('jump'); g.ring(f.x, f.y, '#ff9a3a', 55); g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); } }],
      tick: (f, g, mf) => { if (mf > 9 && mf < 30) { f.vy = Math.min(f.vy, -10 + (mf - 9) * 0.2); if (mf % 3 === 0) g.burst(f.x, f.y + 4, '#ff9a3a', 1, 3, 4, 60); } },
    },
    dspec: {
      name: 'Seismic Slam', ground: true, startup: 18, active: 4, recovery: 30, pose: 'slam', armor: 8, armorFrames: [0, 18],
      hits: [H({ bone: 'body', ox: 0, oy: -6, r: 40, from: 18, to: 22, dmg: 12, bkb: 8, ks: 1.0, ang: 70, fx: 'blunt', stop: 4 })],
      ev: [{ at: 18, fn: (f, g) => { g.shake(9); g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); g.ring(f.x, f.y - 4, '#ff9a3a', 70); g.snd('explode', 0.8); for (const s of [1, -1]) g.spawn(f, { kind: 'wave', dx: 24 * s, dy: -6, vx: 6.5 * s, r: 14, life: 24, dmg: 7, bkb: 6, ks: 0.6, ang: 64, pierce: true, solidDie: false, col: '#ff9a3a', col2: '#c89850' }); } }],
    },
  },
};

// ============================================================ SERAPH (light seraph, wings + spear)
const SERAPH: CharDef = {
  id: 'seraph', name: 'Seraph', title: 'Dawnwing Seraph', role: 'Light Zoner', color: '#ffd86a',
  blurb: 'A radiant messenger with feathered wings and a spear of dawn. Floats on three jumps, rains light spears, and mends her wounds in a sanctuary of glow.',
  stats: { weight: 78, walk: 2.6, run: 4.8, airSpeed: 3.8, airAccel: 0.3, traction: 0.35, gravity: 0.4, fall: 7, fastFall: 11, jump: 12, djump: 11.5, jumps: 3, w: 28, h: 94 },
  rig: RIGS.seraph, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.85),
  specials: { n: ['Light Spear', 'Hurls a spear of dawn light.'], s: ['Radiant Dash', 'Quick gliding dash that strikes.'], u: ['Ascension', 'Wings carry her skyward in a multi-hit rise.'], d: ['Sanctuary', 'A glowing field that heals her and chips foes.'] },
  signature: 'Triple jump + light spears + self-heal',
  ai: { range: 210, zoner: true, grabby: 0.05, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 4, speed: 6, range: 8, weight: 2, air: 9 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.85, kbm: 0.85, sp: 0.85, rg: 1.1, fx: 'magic', anim: 'seraph', trailCol: '#ffe9a0' }),
    nspec: {
      name: 'Light Spear', startup: 11, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 11, fn: (f, g) => { g.spawn(f, { kind: 'kunai', dx: 30, dy: -50, vx: 13, r: 9, life: 60, dmg: 5, bkb: 4, ks: 0.4, ang: 32, fx: 'magic', col: '#fffbe0', col2: '#ffd86a', grav: 0.02 }); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Radiant Dash', startup: 7, active: 16, recovery: 16, pose: 'rush', gravMul: 0.2,
      hits: [H({ bone: 'tip', r: 26, from: 7, to: 22, dmg: 7, bkb: 6, ks: 0.7, ang: 38, fx: 'magic', stop: 2 }), H({ bone: 'mid', r: 22, from: 7, to: 22, dmg: 7, bkb: 6, ks: 0.7, ang: 38, fx: 'magic' })],
      ev: [{ at: 6, fn: (f, g) => { f.vx = 12 * f.facing; f.vy = -1; g.snd('warp'); g.afterimage(f, '#ffe9a0'); } }],
      tick: (f, g, mf) => { if (mf >= 6 && mf < 22) { f.vx = 11 * f.facing; if (mf % 3 === 0) g.burst(f.x - f.facing * 14, f.y - 40, '#ffe9a0', 1, 2, 4, 16); } else if (mf >= 22) f.vx *= 0.7; },
    },
    uspec: {
      name: 'Ascension', startup: 7, active: 40, recovery: 16, pose: 'rise', helpless: false, airCtrl: 1.2, gravMul: 0.25,
      hits: [H({ bone: 'tip', r: 30, from: 7, to: 44, rehit: 7, dmg: 2, bkb: 3, ks: 0.1, ang: 82, fx: 'magic' })],
      ev: [{ at: 7, fn: (f, g) => { f.vy = -12; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 20, '#ffe9a0', 55); } }],
      tick: (f, g, mf) => { if (mf > 7 && mf < 40) f.vy = Math.min(f.vy, -9 + (mf - 7) * 0.16); if (mf % 4 === 0) g.burst(f.x, f.y - 30, '#fffbe0', 1, 2, 4, 30, true); },
    },
    dspec: {
      name: 'Sanctuary', startup: 14, active: 2, recovery: 20, pose: 'cast', hits: [],
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'cloud', dx: 0, dy: -30, vx: 0, r: 56, scale: 1.5, life: 200, pierce: true, rehit: 16, dmg: 2, bkb: 2, ks: 0, ang: 80, fx: 'magic', col: '#ffe9a0', col2: '#ffffff', heal: 0.5, solidDie: false, reflectable: false }); g.snd('heal'); g.ring(f.x, f.y - 30, '#ffe9a0', 70); } }],
    },
  },
};

// ============================================================ SKAR (mantis rushdown)
const SKAR: CharDef = {
  id: 'skar', name: 'Skar', title: 'The Blade Mantis', role: 'Rushdown', color: '#7ad04a',
  blurb: 'A predatory mantis of chitin and serrated blades. The fastest fighter alive — closes distance in a blink, flurries foes apart, and punishes mistakes with a teleport counter.',
  stats: { weight: 80, walk: 3.4, run: 7.2, airSpeed: 4.4, airAccel: 0.34, traction: 0.45, gravity: 0.55, fall: 9.5, fastFall: 14, jump: 12.8, djump: 11.8, jumps: 2, w: 26, h: 90 },
  rig: RIGS.skar, fx: 'slash', maxCharge: 60, throws: defaultThrows(0.95),
  specials: { n: ['Blade Flurry', 'A rapid burst of slashing strikes.'], s: ['Phantom Slash', 'Teleports forward through the foe with a cutting dash.'], u: ['Rising Fang', 'Leaping upward slash.'], d: ['Ambush', 'A counter — vanish and strike back from behind.'] },
  signature: 'Fastest rushdown + teleport slash + counter',
  ai: { range: 70, zoner: false, grabby: 0.2, recovery: 'up' },
  ratings: { power: 6, speed: 10, range: 5, weight: 3, air: 7 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.95, kbm: 0.9, sp: 0.7, rg: 1.0, fx: 'slash', anim: 'mantis', trailCol: '#a0ff5a' }),
    nspec: {
      name: 'Blade Flurry', startup: 8, active: 16, recovery: 16, pose: 'spin',
      hits: [H({ bone: 'tip', r: 24, from: 8, to: 24, rehit: 4, dmg: 1.8, bkb: 2, ks: 0.1, ang: 50, fx: 'slash' }), H({ bone: 'mid', r: 20, from: 8, to: 24, rehit: 4, dmg: 1.8, bkb: 2, ks: 0.1, ang: 50, fx: 'slash' }), H({ bone: 'tip', r: 26, from: 24, to: 27, dmg: 5, bkb: 6, ks: 0.8, ang: 40, fx: 'slash', stop: 2 })],
      tick: (f, g, mf) => { if (mf >= 8 && mf < 24 && mf % 4 === 0) { g.spark(f.x + f.facing * 24, f.y - 44, '#a0ff5a', undefined, 3, 6); g.snd('swing', 0.4); } },
    },
    sspec: {
      name: 'Phantom Slash', startup: 9, active: 10, recovery: 18, pose: 'rush', invuln: [5, 13], gravMul: 0.3,
      hits: [H({ bone: 'tip', r: 28, from: 11, to: 17, dmg: 8, bkb: 6, ks: 0.8, ang: 42, fx: 'slash', stop: 3 }), H({ bone: 'mid', r: 24, from: 11, to: 17, dmg: 8, bkb: 6, ks: 0.8, ang: 42, fx: 'slash' })],
      ev: [{ at: 7, fn: (f, g) => { g.burst(f.x, f.y - 40, '#a0ff5a', 16, 6); g.afterimage(f, '#a0ff5a'); f.x += f.facing * 120; f.vx = 6 * f.facing; f.hideT = 3; g.snd('warp'); g.burst(f.x, f.y - 40, '#a0ff5a', 16, 6); } }],
    },
    uspec: {
      name: 'Rising Fang', startup: 7, active: 24, recovery: 20, pose: 'rise', helpless: true, gravMul: 0.3,
      hits: [H({ bone: 'tip', r: 26, from: 7, to: 28, rehit: 6, dmg: 2, bkb: 3, ks: 0.1, ang: 84, fx: 'slash' }), H({ bone: 'tip', r: 30, from: 28, to: 32, dmg: 7, bkb: 7, ks: 0.9, ang: 84, fx: 'slash', stop: 2 })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -13; f.grounded = false; g.snd('djump'); g.ring(f.x, f.y - 20, '#a0ff5a', 50); } }],
      tick: (f, _g, mf) => { if (mf > 6 && mf < 28) f.vy = Math.min(f.vy, -10 + (mf - 6) * 0.2); },
    },
    dspec: {
      name: 'Ambush', startup: 6, active: 6, recovery: 22, pose: 'guard', pose2: 'rush',
      counter: { from: 4, to: 24, strike: 26, whiff: 40, onTrigger: (f, g, att) => { g.burst(f.x, f.y - 40, '#a0ff5a', 20, 7); g.snd('warp'); if (att) { f.x = att.x - att.facing * 46; f.y = att.y; f.facing = att.facing; } f.hideT = 3; g.afterimage(f, '#a0ff5a'); g.shake(4); } },
      hits: [H({ bone: 'tip', r: 30, from: 26, to: 32, dmg: 12, bkb: 8, ks: 1.0, ang: 45, fx: 'slash', stop: 4 })],
    },
  },
};

// ============================================================ RUNA (rune trapper)
const RUNA: CharDef = {
  id: 'runa', name: 'Runa', title: 'The Sigil Weaver', role: 'Trap Zoner', color: '#ff6ad0',
  blurb: 'A hooded keeper of forbidden glyphs. Sows explosive sigils across the stage, looses homing rune bolts, and blinks through danger to reset the trap.',
  stats: { weight: 88, walk: 2.4, run: 4.6, airSpeed: 3.2, airAccel: 0.22, traction: 0.4, gravity: 0.5, fall: 8.5, fastFall: 13, jump: 11.5, djump: 10.5, jumps: 2, w: 30, h: 94 },
  rig: RIGS.runa, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Rune Bolt', 'A homing bolt of glyph-light.'], s: ['Sigil Trap', 'Plants an armed rune that detonates on approach.'], u: ['Blink', 'Short-range teleport in any direction.'], d: ['Hex Ward', 'A counter that bursts a curse outward.'] },
  signature: 'Rune traps + homing bolts + blink teleport',
  ai: { range: 190, zoner: true, grabby: 0.1, projSpecial: 'nspec', recovery: 'teleport' },
  ratings: { power: 5, speed: 5, range: 8, weight: 4, air: 5 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.9, kbm: 0.9, sp: 0.95, rg: 1.05, fx: 'magic', anim: 'runes', trailCol: '#ff8ae0' }),
    nspec: {
      name: 'Rune Bolt', startup: 14, active: 2, recovery: 17, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 30, dy: -50, vx: 7, r: 12, life: 120, pierce: true, dmg: 6, bkb: 4, ks: 0.5, ang: 40, fx: 'magic', col: '#ff8ae0', col2: '#ffd0f0', solidDie: false,
        tick: (p, gg) => { if (p.age > 16) { const t = nearestFoe(p, p.owner, gg); if (t) { const dx = t.x - p.x, dy = t.y - 45 - p.y, m = Math.hypot(dx, dy) || 1; p.vx += (dx / m * 6.6 - p.vx) * 0.09; p.vy += (dy / m * 6.6 - p.vy) * 0.09; p.face = p.vx >= 0 ? 1 : -1; } } if (p.age % 4 === 0) gg.burst(p.x, p.y, '#ff8ae0', 1, 1.5, 4, 16); } }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Sigil Trap', startup: 16, active: 2, recovery: 20, pose: 'sweep', hits: [],
      ev: [{ at: 16, fn: (f, g) => {
        const mine = g.projs.filter((p) => p.kind === 'rune' && p.owner === f.idx);
        if (mine.length >= 2) mine[0].dead = true;
        g.spawn(f, { kind: 'rune', dx: 46, dy: -4, vx: 0, r: 20, life: 800, armed: false, dmg: 11, bkb: 6, ks: 0.9, ang: 80, fx: 'magic', col: '#ff8ae0', col2: '#ffd0f0', solidDie: false, reflectable: false, hp: 0, data: { passive: 1 },
          tick: (p, gg) => { if (p.armed || p.age < 24) return; const t = nearestFoe(p, p.owner, gg); if (t && Math.abs(t.x - p.x) < 52 && Math.abs(t.y - p.y) < 70) { p.armed = true; p.r = 54; p.life = Math.min(p.life, 5); p.data.passive = 0; p.hitMap = {}; gg.burst(p.x, p.y, '#ff8ae0', 28, 8); gg.ring(p.x, p.y, '#ff8ae0', 80); gg.shake(5); gg.snd('explode', 0.6); } },
        }); g.snd('magic');
      } }],
    },
    uspec: {
      name: 'Blink', startup: 10, active: 2, recovery: 20, pose: 'castUp', helpless: true, invuln: [2, 18], hits: [], sfx: 'warp',
      ev: [{ at: 8, fn: (f, g) => { const [dx, dy] = stickDir(f); g.burst(f.x, f.y - 45, '#ff8ae0', 20, 6); g.ring(f.x, f.y - 45, '#ff8ae0', 50); f.x = clamp(f.x + dx * 175, g.stage.blast.l + 60, g.stage.blast.r - 60); f.y = clamp(f.y + dy * 175, g.stage.blast.t + 80, g.stage.blast.b - 60); if (dx !== 0) f.facing = dx > 0 ? 1 : -1; f.vx = dx * 2; f.vy = dy < 0 ? -2 : 0; f.grounded = false; f.hideT = 4; g.burst(f.x, f.y - 45, '#ff8ae0', 20, 6); g.ring(f.x, f.y - 45, '#ff8ae0', 50); g.snd('warp'); } }],
    },
    dspec: {
      name: 'Hex Ward', startup: 6, active: 6, recovery: 24, pose: 'guard', pose2: 'cast',
      counter: { from: 4, to: 24, strike: 26, whiff: 42, onTrigger: (f, g) => { g.shake(6); g.ring(f.x, f.y - 40, '#ff8ae0', 90); g.burst(f.x, f.y - 40, '#ffd0f0', 26, 7, 6, 30); g.snd('explode', 0.7); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; g.spawn(f, { kind: 'orb', dx: 0, dy: -40, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, r: 9, life: 30, dmg: 4, bkb: 4, ks: 0.4, ang: 40, pierce: true, reflectable: false, solidDie: false, col: '#ff8ae0', col2: '#ffd0f0' }); } } },
      hits: [H({ bone: 'body', oy: -40, r: 50, from: 26, to: 32, dmg: 10, bkb: 7, ks: 0.9, ang: 50, fx: 'magic', stop: 3 })],
    },
  },
};

// ============================================================ NERIDA (tidecaller, trident duelist)
const NERIDA: CharDef = {
  id: 'nerida', name: 'Nerida', title: 'The Tidecaller', role: 'Spacing Duelist', color: '#2bc4d4',
  blurb: 'A warden of the drowned court who fights with a coral trident. Keeps foes at the tip of the tide, drags them in with the undertow, and rides a geyser back to the stage.',
  stats: { weight: 92, walk: 2.8, run: 5.6, airSpeed: 3.6, airAccel: 0.26, traction: 0.42, gravity: 0.52, fall: 8.8, fastFall: 13, jump: 12, djump: 11, jumps: 2, w: 28, h: 96 },
  rig: RIGS.nerida, fx: 'slash', maxCharge: 60, throws: defaultThrows(0.95),
  specials: { n: ['Tide Lance', 'A piercing lance of pressurized seawater.'], s: ['Undertow', 'A dragging wave that pulls foes toward you.'], u: ['Geyser Rise', 'Ride a erupting geyser back to the stage.'], d: ['Riptide', 'A counter that bursts the tide outward.'] },
  signature: 'Long trident pokes + pulling undertow + geyser recovery',
  ai: { range: 150, zoner: true, grabby: 0.15, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 6, speed: 6, range: 9, weight: 4, air: 5 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.95, kbm: 0.95, sp: 0.9, rg: 1.25, fx: 'slash', anim: 'duelist', trailCol: '#7af0ff' }),
    nspec: {
      name: 'Tide Lance', startup: 13, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 13, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 30, dy: -48, vx: 8.5, r: 12, life: 90, pierce: true, dmg: 7, bkb: 5, ks: 0.55, ang: 38, fx: 'slash', col: '#7af0ff', col2: '#bff4ff', solidDie: false, tick: (p, gg) => { if (p.age % 3 === 0) gg.burst(p.x, p.y, '#7af0ff', 1, 1.5, 3, 14); } }); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Undertow', startup: 15, active: 2, recovery: 20, pose: 'sweep', hits: [], sfx: 'magic',
      ev: [{ at: 15, fn: (f, g) => { g.spawn(f, { kind: 'wave', dx: 22, dy: -30, vx: 4.5, r: 28, life: 46, dmg: 5, bkb: 2, ks: 0.2, ang: 60, pull: 7, pierce: true, rehit: 8, fx: 'slash', col: '#7af0ff', col2: '#bff4ff', solidDie: false, reflectable: false, tick: (p, gg) => { if (p.age % 4 === 0) gg.pullFx(p.x, p.y, 30, '#7af0ff'); } }); g.ring(f.x + f.facing * 24, f.y - 30, '#7af0ff', 40); g.snd('magic'); } }],
    },
    uspec: {
      name: 'Geyser Rise', startup: 8, active: 26, recovery: 18, pose: 'rise', helpless: true, gravMul: 0.3,
      hits: [H({ bone: 'tip', r: 26, from: 8, to: 30, rehit: 6, dmg: 2, bkb: 3, ks: 0.1, ang: 84, fx: 'slash' }), H({ bone: 'tip', r: 30, from: 30, to: 34, dmg: 7, bkb: 7, ks: 0.9, ang: 84, fx: 'slash', stop: 2 })],
      ev: [{ at: 7, fn: (f, g) => { f.vy = -13.5; f.grounded = false; g.burst(f.x, f.y, '#7af0ff', 20, 6, 4, 24, true); g.ring(f.x, f.y - 10, '#bff4ff', 50); g.snd('djump'); } }],
      tick: (f, g, mf) => { if (mf > 7 && mf < 30) { f.vy = Math.min(f.vy, -10.5 + (mf - 7) * 0.2); if (mf % 3 === 0) g.burst(f.x + rnd(-8, 8), f.y + 6, '#7af0ff', 2, 2, 3, 16, true); } },
    },
    dspec: {
      name: 'Riptide', startup: 6, active: 6, recovery: 22, pose: 'guard', pose2: 'sweep',
      counter: { from: 4, to: 24, strike: 26, whiff: 40, onTrigger: (f, g) => { g.shake(5); g.ring(f.x, f.y - 40, '#7af0ff', 90); g.burst(f.x, f.y - 40, '#bff4ff', 24, 7, 5, 28); g.snd('explode', 0.6); for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; g.spawn(f, { kind: 'orb', dx: 0, dy: -40, vx: Math.cos(a) * 5.5, vy: Math.sin(a) * 5.5, r: 9, life: 26, dmg: 3, bkb: 4, ks: 0.4, ang: 40, pierce: true, reflectable: false, solidDie: false, col: '#7af0ff', col2: '#bff4ff' }); } } },
      hits: [H({ bone: 'tip', r: 32, from: 26, to: 32, dmg: 11, bkb: 7.5, ks: 0.95, ang: 44, fx: 'slash', stop: 3 })],
    },
  },
};

// ============================================================ KAIRO (iron monk, palm brawler)
const KAIRO: CharDef = {
  id: 'kairo', name: 'Kairo', title: 'The Iron Monk', role: 'Combo Brawler', color: '#e0801f',
  blurb: 'A wandering monk who tempered his body like steel. Flows between palm strikes, elbows and knees, steps through attacks with iron armor, and answers aggression with still-water counters.',
  stats: { weight: 100, walk: 3.0, run: 6.2, airSpeed: 3.8, airAccel: 0.3, traction: 0.45, gravity: 0.55, fall: 9.5, fastFall: 14, jump: 12.5, djump: 11.5, jumps: 2, w: 30, h: 92 },
  rig: RIGS.kairo, fx: 'blunt', maxCharge: 60, throws: defaultThrows(1.0),
  specials: { n: ['Palm Burst', 'A short burst of focused palm energy.'], s: ['Flowing Step', 'An armored stepping palm that shrugs off hits.'], u: ['Ascending Knee', 'A rising knee that carries you upward.'], d: ['Still Water', 'A counter — yield, then strike like a flood.'] },
  signature: 'Palm combos + armored step + still-water counter',
  ai: { range: 60, zoner: false, grabby: 0.35, recovery: 'up' },
  ratings: { power: 7, speed: 7, range: 3, weight: 5, air: 6 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.1, kbm: 1.0, sp: 0.85, rg: 1.0, fx: 'blunt', anim: 'monk', trailCol: '#ffb347' }),
    nspec: {
      name: 'Palm Burst', startup: 12, active: 2, recovery: 15, pose: 'cast', hits: [], sfx: 'proj',
      ev: [{ at: 12, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 26, dy: -46, vx: 6.5, r: 13, life: 34, dmg: 6, bkb: 5, ks: 0.5, ang: 40, fx: 'blunt', col: '#ffb347', col2: '#ffd24a', solidDie: true }); g.burst(f.x + f.facing * 26, f.y - 46, '#ffb347', 8, 4); g.snd('proj'); } }],
    },
    sspec: {
      name: 'Flowing Step', startup: 8, active: 12, recovery: 18, pose: 'rush', armor: 12, armorFrames: [4, 18], gravMul: 0.6,
      hits: [H({ bone: 'hand', r: 24, from: 10, to: 18, dmg: 9, bkb: 6, ks: 0.8, ang: 42, fx: 'blunt', stop: 3 })],
      ev: [{ at: 8, fn: (f, g) => { f.vx = 7 * f.facing; g.afterimage(f, '#ffb347'); g.snd('swing'); } }],
      tick: (f, _g, mf) => { if (mf >= 8 && mf < 18) f.vx = 6.5 * f.facing; },
    },
    uspec: {
      name: 'Ascending Knee', startup: 6, active: 22, recovery: 18, pose: 'rise', helpless: true, gravMul: 0.3,
      hits: [H({ bone: 'foot', r: 24, from: 6, to: 26, rehit: 5, dmg: 2.2, bkb: 3, ks: 0.1, ang: 86, fx: 'blunt' }), H({ bone: 'foot', r: 28, from: 26, to: 30, dmg: 7, bkb: 7, ks: 0.9, ang: 86, fx: 'blunt', stop: 2 })],
      ev: [{ at: 5, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y - 20, '#ffb347', 46); g.snd('djump'); } }],
      tick: (f, _g, mf) => { if (mf > 5 && mf < 26) f.vy = Math.min(f.vy, -10 + (mf - 5) * 0.2); },
    },
    dspec: {
      name: 'Still Water', startup: 5, active: 6, recovery: 20, pose: 'guard', pose2: 'doublePalm',
      counter: { from: 3, to: 22, strike: 24, whiff: 38, onTrigger: (f, g) => { g.shake(6); g.ring(f.x, f.y - 40, '#ffd24a', 80); g.burst(f.x + f.facing * 20, f.y - 44, '#ffb347', 22, 7, 5, 26); g.snd('explode', 0.7); } },
      hits: [H({ bone: 'hand', r: 30, from: 24, to: 30, dmg: 13, bkb: 8, ks: 1.0, ang: 45, fx: 'blunt', stop: 4 })],
    },
  },
};

// ============================================================ BOONE (bombardier, heavy gunner)
const BOONE: CharDef = {
  id: 'boone', name: 'Boone', title: 'The Bombardier', role: 'Heavy Zoner', color: '#d09040',
  blurb: 'A grizzled dwarven cannoneer with a brass field gun. Lobs arcing cannonballs, sprays buckshot, and seeds the stage with powder kegs. Slow on his feet, devastating at range.',
  stats: { weight: 118, walk: 2.0, run: 4.0, airSpeed: 2.8, airAccel: 0.18, traction: 0.4, gravity: 0.6, fall: 10, fastFall: 15, jump: 10.5, djump: 9.5, jumps: 2, w: 36, h: 88 },
  rig: RIGS.boone, fx: 'fire', maxCharge: 60, throws: defaultThrows(1.1),
  specials: { n: ['Cannonball', 'A heavy arcing shot that explodes on impact.'], s: ['Buckshot', 'A close-range fan of hot pellets.'], u: ['Blast Jump', 'Recoil-launch yourself skyward.'], d: ['Powder Keg', 'Plant a keg that detonates on approach.'] },
  signature: 'Arcing cannonballs + buckshot fan + powder kegs',
  ai: { range: 220, zoner: true, grabby: 0.1, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 8, speed: 3, range: 8, weight: 7, air: 3 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.2, kbm: 1.1, sp: 1.25, rg: 1.1, fx: 'fire', anim: 'gunner', trailCol: '#ff9a3a' }),
    nspec: {
      name: 'Cannonball', startup: 18, active: 2, recovery: 24, pose: 'cast', hits: [], sfx: 'heavySwing',
      ev: [{ at: 18, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 26, dy: -50, vx: 7, vy: -3.5, grav: 0.16, r: 13, life: 150, dmg: 12, bkb: 7, ks: 0.85, ang: 42, fx: 'fire', col: '#3a2a14', col2: '#ff9a3a', solidDie: true, onDie: (p, gg) => { gg.burst(p.x, p.y, '#ff9a3a', 20, 6, 5, 24); gg.ring(p.x, p.y, '#ffd24a', 50); gg.shake(4); gg.snd('explode', 0.5); } }); g.burst(f.x + f.facing * 28, f.y - 50, '#ff9a3a', 10, 5); g.shake(2); g.snd('explode', 0.4); } }],
    },
    sspec: {
      name: 'Buckshot', startup: 15, active: 2, recovery: 20, pose: 'thrust', hits: [], sfx: 'proj',
      ev: [{ at: 15, fn: (f, g) => { for (let i = -2; i <= 2; i++) g.spawn(f, { kind: 'orb', dx: 24, dy: -48, vx: 8, vy: i * 1.5, r: 6, life: 26, dmg: 3, bkb: 3, ks: 0.3, ang: 36, fx: 'fire', col: '#ffd24a', col2: '#ff9a3a', solidDie: true }); g.burst(f.x + f.facing * 26, f.y - 48, '#ffd24a', 12, 5); g.shake(3); g.snd('proj'); } }],
    },
    uspec: {
      name: 'Blast Jump', startup: 10, active: 20, recovery: 20, pose: 'rise', helpless: true, gravMul: 0.35,
      hits: [H({ bone: 'body', oy: 10, r: 34, from: 10, to: 20, dmg: 8, bkb: 6, ks: 0.7, ang: 80, fx: 'fire' })],
      ev: [{ at: 9, fn: (f, g) => { f.vy = -14; f.grounded = false; g.burst(f.x, f.y + 6, '#ff9a3a', 24, 7, 5, 26); g.ring(f.x, f.y + 4, '#ffd24a', 56); g.shake(5); g.snd('explode', 0.7); } }],
      tick: (f, _g, mf) => { if (mf > 9 && mf < 24) f.vy = Math.min(f.vy, -11 + (mf - 9) * 0.25); },
    },
    dspec: {
      name: 'Powder Keg', startup: 16, active: 2, recovery: 22, pose: 'sweep', hits: [],
      ev: [{ at: 16, fn: (f, g) => {
        const mine = g.projs.filter((p) => p.kind === 'keg' && p.owner === f.idx);
        if (mine.length >= 2) mine[0].dead = true;
        g.spawn(f, { kind: 'keg', dx: 44, dy: -6, vx: 0, r: 18, life: 700, armed: false, dmg: 13, bkb: 7, ks: 0.95, ang: 78, fx: 'fire', col: '#5a4020', col2: '#ff9a3a', solidDie: false, reflectable: false, hp: 0, data: { passive: 1 },
          tick: (p, gg) => { if (p.armed || p.age < 24) return; const t = nearestFoe(p, p.owner, gg); if (t && Math.abs(t.x - p.x) < 50 && Math.abs(t.y - p.y) < 66) { p.armed = true; p.r = 56; p.life = Math.min(p.life, 5); p.data.passive = 0; p.hitMap = {}; gg.burst(p.x, p.y, '#ff9a3a', 30, 8, 6, 28); gg.ring(p.x, p.y, '#ffd24a', 84); gg.shake(6); gg.snd('explode', 0.8); } },
        }); g.snd('charge');
      } }],
    },
  },
};

// ============================================================ VARGR (dread wolf, claw bruiser)
const VARGR: CharDef = {
  id: 'vargr', name: 'Vargr', title: 'The Dread Wolf', role: 'Claw Bruiser', color: '#8a8a92',
  blurb: 'A cursed hunter half-swallowed by the beast within. Lunges with rending claws, pounces across the stage, and works himself into a blood frenzy that trades defense for raw power.',
  stats: { weight: 108, walk: 3.2, run: 6.8, airSpeed: 3.9, airAccel: 0.3, traction: 0.44, gravity: 0.56, fall: 9.8, fastFall: 14.5, jump: 12.2, djump: 11.2, jumps: 2, w: 32, h: 94 },
  rig: RIGS.vargr, fx: 'slash', maxCharge: 60, throws: defaultThrows(1.05),
  specials: { n: ['Rending Claw', 'A lunging multi-hit claw swipe.'], s: ['Pounce', 'Leap forward and crash down on prey.'], u: ['Howling Leap', 'A rising howl and clawing leap.'], d: ['Blood Frenzy', 'Roar to gain armor and boosted damage.'] },
  signature: 'Lunging claws + pounce + blood-frenzy buff',
  ai: { range: 70, zoner: false, grabby: 0.4, recovery: 'up' },
  ratings: { power: 8, speed: 7, range: 4, weight: 6, air: 5 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.15, kbm: 1.05, sp: 0.9, rg: 1.05, fx: 'slash', anim: 'wolf', trailCol: '#ff5a5a' }),
    nspec: {
      name: 'Rending Claw', startup: 10, active: 10, recovery: 18, pose: 'lunge',
      hits: [H({ bone: 'hand', r: 24, from: 10, to: 20, rehit: 4, dmg: 2.4, bkb: 2, ks: 0.1, ang: 48, fx: 'slash' }), H({ bone: 'hand', r: 26, from: 20, to: 23, dmg: 6, bkb: 6, ks: 0.8, ang: 42, fx: 'slash', stop: 2 })],
      ev: [{ at: 9, fn: (f, g) => { f.vx = 6.5 * f.facing; g.afterimage(f, '#ff5a5a'); g.snd('swing'); } }],
      tick: (f, g, mf) => { if (mf >= 10 && mf < 20 && mf % 4 === 0) { g.spark(f.x + f.facing * 26, f.y - 44, '#ff5a5a', undefined, 3, 6); } if (mf >= 9 && mf < 20) f.vx = 6 * f.facing; },
    },
    sspec: {
      name: 'Pounce', startup: 12, active: 16, recovery: 20, pose: 'dive', gravMul: 0.9,
      hits: [H({ bone: 'hand', r: 28, from: 16, to: 28, dmg: 11, bkb: 7, ks: 0.9, ang: 48, fx: 'slash', stop: 3 })],
      ev: [{ at: 11, fn: (f, g) => { f.vx = 8 * f.facing; f.vy = -8; f.grounded = false; g.burst(f.x, f.y, '#8a8a92', 12, 4); g.snd('djump'); } }],
      tick: (f, _g, mf) => { if (mf >= 12 && mf < 16) f.vy = Math.min(f.vy + 0.6, 4); },
    },
    uspec: {
      name: 'Howling Leap', startup: 7, active: 22, recovery: 18, pose: 'rise', helpless: true, gravMul: 0.3,
      hits: [H({ bone: 'hand', r: 26, from: 7, to: 27, rehit: 6, dmg: 2, bkb: 3, ks: 0.1, ang: 84, fx: 'slash' }), H({ bone: 'hand', r: 30, from: 27, to: 31, dmg: 7, bkb: 7, ks: 0.9, ang: 84, fx: 'slash', stop: 2 })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y - 30, '#ff5a5a', 60); g.snd('djump'); } }],
      tick: (f, _g, mf) => { if (mf > 6 && mf < 27) f.vy = Math.min(f.vy, -10 + (mf - 6) * 0.2); },
    },
    dspec: {
      name: 'Blood Frenzy', startup: 14, active: 4, recovery: 20, pose: 'flex', hits: [],
      ev: [{ at: 14, fn: (f, g) => { f.armorT = 120; f.buffT = 420; f.dmgMul = 1.3; g.ring(f.x, f.y - 45, '#ff5a5a', 80); g.burst(f.x, f.y - 45, '#ff5a5a', 18, 5); g.shake(4); g.snd('charge'); } }],
    },
  },
};

// ============================================================ PIX (glimmer sprite, triple-jump fairy)
const PIX: CharDef = {
  id: 'pix', name: 'Pix', title: 'The Glimmer Sprite', role: 'Aerial Zoner', color: '#ff8ad0',
  blurb: 'A thumb-sized fae of pure glimmerlight. Triple-jumps through the air, peppers foes with homing sparkles, and twinkles out of danger. Featherweight — one clean hit sends her flying.',
  stats: { weight: 62, walk: 3.0, run: 5.8, airSpeed: 4.6, airAccel: 0.4, traction: 0.4, gravity: 0.38, fall: 6.5, fastFall: 10, jump: 11, djump: 10.5, jumps: 3, w: 22, h: 70 },
  rig: RIGS.pix, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.7),
  specials: { n: ['Glimmer Bolt', 'A fast homing sparkle.'], s: ['Sparkle Mine', 'A glittering mine that pops on approach.'], u: ['Pixie Lift', 'A floaty lift that refreshes your jumps.'], d: ['Twinkle', 'A counter — vanish and reappear behind the foe.'] },
  signature: 'Triple jump + homing glimmers + twinkle teleport',
  ai: { range: 160, zoner: true, grabby: 0.05, projSpecial: 'nspec', recovery: 'teleport' },
  ratings: { power: 3, speed: 8, range: 6, weight: 1, air: 10 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 0.7, kbm: 0.75, sp: 0.75, rg: 0.85, fx: 'magic', anim: 'sprite', trailCol: '#ffe9a0' }),
    nspec: {
      name: 'Glimmer Bolt', startup: 10, active: 2, recovery: 12, pose: 'cast', hits: [], sfx: 'magic',
      ev: [{ at: 10, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 22, dy: -40, vx: 8, r: 8, life: 100, pierce: true, dmg: 4.5, bkb: 3, ks: 0.35, ang: 40, fx: 'magic', col: '#ffe9a0', col2: '#ffffff', solidDie: false,
        tick: (p, gg) => { if (p.age > 10) { const t = nearestFoe(p, p.owner, gg); if (t) { const dx = t.x - p.x, dy = t.y - 40 - p.y, m = Math.hypot(dx, dy) || 1; p.vx += (dx / m * 7.5 - p.vx) * 0.1; p.vy += (dy / m * 7.5 - p.vy) * 0.1; p.face = p.vx >= 0 ? 1 : -1; } } if (p.age % 3 === 0) gg.burst(p.x, p.y, '#ffe9a0', 1, 1, 3, 12); } }); g.snd('magic'); } }],
    },
    sspec: {
      name: 'Sparkle Mine', startup: 12, active: 2, recovery: 16, pose: 'sweep', hits: [],
      ev: [{ at: 12, fn: (f, g) => {
        const mine = g.projs.filter((p) => p.kind === 'spark' && p.owner === f.idx);
        if (mine.length >= 3) mine[0].dead = true;
        g.spawn(f, { kind: 'spark', dx: 40, dy: -8, vx: 0, r: 14, life: 600, armed: false, dmg: 7, bkb: 5, ks: 0.7, ang: 76, fx: 'magic', col: '#ffe9a0', col2: '#ff8ad0', solidDie: false, reflectable: false, hp: 0, data: { passive: 1 },
          tick: (p, gg) => { if (p.armed || p.age < 18) return; const t = nearestFoe(p, p.owner, gg); if (t && Math.abs(t.x - p.x) < 44 && Math.abs(t.y - p.y) < 60) { p.armed = true; p.r = 44; p.life = Math.min(p.life, 5); p.data.passive = 0; p.hitMap = {}; gg.burst(p.x, p.y, '#ffe9a0', 22, 7, 4, 24); gg.ring(p.x, p.y, '#ff8ad0', 66); gg.snd('magic', 0.7); } },
        }); g.snd('magic');
      } }],
    },
    uspec: {
      name: 'Pixie Lift', startup: 6, active: 24, recovery: 14, pose: 'castUp', helpless: true, invuln: [2, 14], gravMul: 0.15,
      hits: [H({ bone: 'tip', r: 22, from: 6, to: 28, rehit: 7, dmg: 1.6, bkb: 2, ks: 0.1, ang: 84, fx: 'magic' })],
      ev: [{ at: 5, fn: (f, g) => { f.vy = -11; f.grounded = false; f.jumpsLeft = f.stats.jumps; g.burst(f.x, f.y, '#ffe9a0', 16, 4, 3, 22, true); g.ring(f.x, f.y - 10, '#ff8ad0', 40); g.snd('djump'); } }],
      tick: (f, g, mf) => { if (mf > 5 && mf < 28) { f.vy = Math.min(f.vy, -8 + (mf - 5) * 0.15); if (mf % 3 === 0) g.burst(f.x + rnd(-10, 10), f.y + 4, '#ffe9a0', 1, 1.5, 3, 14, true); } },
    },
    dspec: {
      name: 'Twinkle', startup: 5, active: 6, recovery: 18, pose: 'guard', pose2: 'cast',
      counter: { from: 3, to: 22, strike: 24, whiff: 36, onTrigger: (f, g, att) => { g.burst(f.x, f.y - 36, '#ffe9a0', 18, 6); g.snd('warp'); if (att) { f.x = att.x - att.facing * 42; f.y = att.y; f.facing = att.facing; } f.hideT = 3; g.afterimage(f, '#ffe9a0'); } },
      hits: [H({ bone: 'tip', r: 26, from: 24, to: 30, dmg: 8, bkb: 6, ks: 0.8, ang: 45, fx: 'magic', stop: 3 })],
    },
  },
};

// ============================================================ SHIRO (pale blade, iai samurai)
const SHIRO: CharDef = {
  id: 'shiro', name: 'Shiro', title: 'The Pale Blade', role: 'Iai Duelist', color: '#b0c8ff',
  blurb: 'A white-haired sword saint who practices the art of the instant draw. Waits in perfect stillness, then blinks forward with a cutting iai slash, and punishes every mistake with an empty-mind counter.',
  stats: { weight: 96, walk: 2.9, run: 6.0, airSpeed: 3.7, airAccel: 0.28, traction: 0.46, gravity: 0.54, fall: 9.2, fastFall: 13.5, jump: 12.3, djump: 11.3, jumps: 2, w: 28, h: 95 },
  rig: RIGS.shiro, fx: 'slash', maxCharge: 60, throws: defaultThrows(1.0),
  specials: { n: ['Iai Slash', 'A blinding quick-draw dash slash.'], s: ['Crescent Moon', 'A wide rising arc that guards the sky.'], u: ['Rising Moon', 'A leaping upward cut.'], d: ['Empty Mind', 'A counter — sheathe, then draw in a flash.'] },
  signature: 'Iai quick-draw + crescent arc + empty-mind counter',
  ai: { range: 90, zoner: false, grabby: 0.2, recovery: 'up' },
  ratings: { power: 7, speed: 8, range: 6, weight: 4, air: 6 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.05, kbm: 1.0, sp: 0.85, rg: 1.15, fx: 'slash', anim: 'samurai', trailCol: '#b0c8ff' }),
    nspec: {
      name: 'Iai Slash', startup: 8, active: 8, recovery: 18, pose: 'rush', invuln: [4, 12], gravMul: 0.4,
      hits: [H({ bone: 'tip', r: 30, from: 10, to: 16, dmg: 10, bkb: 7, ks: 0.9, ang: 40, fx: 'slash', stop: 3 }), H({ bone: 'mid', r: 26, from: 10, to: 16, dmg: 10, bkb: 7, ks: 0.9, ang: 40, fx: 'slash' })],
      ev: [{ at: 7, fn: (f, g) => { g.burst(f.x, f.y - 40, '#b0c8ff', 14, 5); g.afterimage(f, '#b0c8ff'); f.x += f.facing * 110; f.vx = 5 * f.facing; f.hideT = 2; g.snd('warp'); g.burst(f.x, f.y - 40, '#b0c8ff', 14, 5); } }],
    },
    sspec: {
      name: 'Crescent Moon', startup: 12, active: 10, recovery: 20, pose: 'spinSlash',
      hits: [H({ bone: 'tip', r: 34, from: 12, to: 22, dmg: 11, bkb: 7, ks: 0.9, ang: 60, fx: 'slash', stop: 2 }), H({ bone: 'mid', r: 28, from: 12, to: 22, dmg: 11, bkb: 7, ks: 0.9, ang: 60, fx: 'slash' })],
      ev: [{ at: 11, fn: (f, g) => { g.ring(f.x, f.y - 44, '#b0c8ff', 60); g.snd('heavySwing'); } }],
      tick: (f, g, mf) => { if (mf >= 12 && mf < 22 && mf % 3 === 0) g.spark(f.x + f.facing * 20, f.y - 50, '#b0c8ff', undefined, 3, 7); },
    },
    uspec: {
      name: 'Rising Moon', startup: 7, active: 24, recovery: 18, pose: 'rise', helpless: true, gravMul: 0.3,
      hits: [H({ bone: 'tip', r: 26, from: 7, to: 28, rehit: 6, dmg: 2, bkb: 3, ks: 0.1, ang: 84, fx: 'slash' }), H({ bone: 'tip', r: 30, from: 28, to: 32, dmg: 7, bkb: 7, ks: 0.9, ang: 84, fx: 'slash', stop: 2 })],
      ev: [{ at: 6, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y - 20, '#b0c8ff', 50); g.snd('djump'); } }],
      tick: (f, _g, mf) => { if (mf > 6 && mf < 28) f.vy = Math.min(f.vy, -10 + (mf - 6) * 0.2); },
    },
    dspec: {
      name: 'Empty Mind', startup: 4, active: 8, recovery: 24, pose: 'guard', pose2: 'swingHigh',
      counter: { from: 3, to: 24, strike: 26, whiff: 42, onTrigger: (f, g, att) => { g.burst(f.x, f.y - 40, '#b0c8ff', 20, 7); g.snd('warp'); if (att) { f.x = att.x - att.facing * 48; f.y = att.y; f.facing = att.facing; } f.hideT = 3; g.afterimage(f, '#b0c8ff'); g.shake(4); } },
      hits: [H({ bone: 'tip', r: 32, from: 26, to: 32, dmg: 14, bkb: 8.5, ks: 1.05, ang: 45, fx: 'slash', stop: 4 })],
    },
  },
};

// ============================================================ SKYFORGE SURGE (universal super)
// A Final-Smash-style nova themed by each fighter's element. Triggered with Shield+Special
// when the surge meter is full; the meter builds from damage dealt and taken.
function surgeNova(f: Fighter, g: Game) {
  const col = f.char.rig.pal.glow, col2 = f.char.color;
  g.flash('#ffffff', 0.5); g.shake(16); g.zoomPunch = 0.12;
  g.say('SURGE!', 70);
  g.snd('explode', 1); g.snd('thunder', 0.7);
  g.ring(f.x, f.y - 40, '#ffffff', 180, 22);
  g.ring(f.x, f.y - 40, col, 280, 30);
  g.ring(f.x, f.y - 40, col2, 360, 38);
  g.burst(f.x, f.y - 40, col, 46, 12, 7, 40);
  g.burst(f.x, f.y - 40, '#ffffff', 22, 9, 5, 30);
  const R = 260;
  for (const v of g.fighters) {
    if (v === f || !v.alive) continue;
    if (Math.hypot(v.x - f.x, (v.y - 40) - (f.y - 40)) > R) continue;
    const dir = (v.x >= f.x ? 1 : -1) as 1 | -1;
    g.hit(f, v, { dmg: 26, bkb: 11, ks: 1.05, ang: 45, stop: 8, fx: f.char.fx, dir, x: v.x, y: v.y - 40, kind: 'move', force: true });
  }
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * TAU;
    g.spawn(f, { kind: 'orb', dx: 0, dy: -40, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, r: 13, life: 46, dmg: 7, bkb: 5, ks: 0.6, ang: 40, pierce: true, reflectable: false, solidDie: false, col, col2 });
  }
}
function makeSurge(c: CharDef): Move {
  return {
    name: 'Skyforge Surge', startup: 18, active: 30, recovery: 26, pose: 'castUp', hits: [],
    invuln: [0, 50], armor: 999, armorFrames: [0, 50], gravMul: 0.3, airCtrl: 0.4, sfx: 'charge', trailCol: c.rig.pal.glow,
    ev: [{ at: 18, fn: (f, g) => surgeNova(f, g) }],
    tick: (f, g, mf) => {
      if (mf < 18) { if (mf % 2 === 0) { g.burst(f.x + rnd(-20, 20), f.y - rnd(0, 70), c.rig.pal.glow, 2, 3, 4, 16, true); g.pullFx(f.x, f.y - 40, 60, c.rig.pal.glow); } }
      else if (mf < 48 && mf % 3 === 0) g.spark(f.x, f.y - 40, c.rig.pal.glow, undefined, 4, 8);
    },
  };
}

// ============================================================ GOD (secret almighty)
// Unlocked by typing the code GOD on a menu. Every hit is a one-shot KO (see Game.hit).
// Three controls only — Morph (become a random fighter), Attack (one-shot), Jump.
function morphRandom(f: Fighter, g: Game) {
  const ci = Math.floor(rnd(0, 24)); // any of the 24 public fighters
  f.morphTo(g, ROSTER[ci]);
}
const GOD: CharDef = {
  id: 'god', name: 'God', title: 'The Almighty', role: 'Secret · Almighty', color: '#fff3b0',
  blurb: 'The Almighty, awakened by a spoken name. Every strike is a one-shot judgment. He summons the elements at will, and his Smash reshapes him into a random fighter.',
  stats: { weight: 100, walk: 3.0, run: 5.5, airSpeed: 4.0, airAccel: 0.3, traction: 0.4, gravity: 0.35, fall: 6.5, fastFall: 10, jump: 12.5, djump: 11.5, jumps: 3, w: 30, h: 96 },
  rig: RIGS.god, fx: 'magic', maxCharge: 60, throws: defaultThrows(1.5),
  specials: { n: ['Summon Power', 'Calls a random element: holy, fire, lightning, nature, shadow or ice.'], s: ['Summon Storm', 'Conjures a storm cloud that rains lightning bolts.'], u: ['Ascension', 'Rides a pillar of light skyward.'], d: ['Summon Guardian', 'Places a sentinel that zaps nearby foes.'] },
  signature: 'One-shots every foe · three controls (Morph / Attack / Jump)',
  ai: { range: 120, zoner: false, grabby: 0.15, recovery: 'up', projSpecial: 'nspec' },
  ratings: { power: 10, speed: 8, range: 8, weight: 5, air: 9 },
  controls: [['Morph', 'Reshape into a random fighter for a while — every strike still one-shots.'], ['Attack', 'Every strike is a one-shot judgment.'], ['Jump', 'Leap (triple jump).']],
  kit3: { kind: 'morph', act: (f, g) => morphRandom(f, g) },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.0, kbm: 1.2, sp: 0.8, rg: 1.2, fx: 'magic', anim: 'god', trailCol: '#fff3b0' }),
    nspec: { name: 'Morph', startup: 12, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'warp', ev: [{ at: 12, fn: (f, g) => morphRandom(f, g) }] },
    sspec: {
      name: 'Summon Storm', startup: 14, active: 2, recovery: 20, pose: 'castUp', hits: [], sfx: 'thunder',
      ev: [{ at: 14, fn: (f, g) => {
        g.spawn(f, { kind: 'cloud', dx: 90, dy: -150, vx: 1.5, r: 46, scale: 1.4, life: 150, pierce: true, rehit: 20, dmg: 4, bkb: 4, ks: 0.4, ang: 70, fx: 'elec', col: '#9fe8ff', col2: '#5ef2ff', solidDie: false, reflectable: false,
          tick: (p, gg) => { if (p.age % 22 === 0) { gg.spawnRaw(p.owner, { kind: 'kunai', x: p.x + rnd(-30, 30), y: p.y + 20, vx: 0, vy: 12, r: 7, life: 40, dmg: 6, bkb: 5, ks: 0.6, ang: 80, fx: 'elec', col: '#9fe8ff', col2: '#ffffff', grav: 0.1 }); gg.snd('thunder', 0.4); } if (p.age % 4 === 0) gg.burst(p.x + rnd(-30, 30), p.y, '#9fe8ff', 1, 1, 3, 14); } });
        g.say('STORM!', 40); g.snd('thunder');
      } }],
    },
    uspec: {
      name: 'Ascension', startup: 8, active: 26, recovery: 18, pose: 'rise', helpless: false, airCtrl: 1.2, gravMul: 0.2,
      hits: [H({ bone: 'body', ox: 0, oy: -40, r: 30, from: 8, to: 32, rehit: 6, dmg: 3, bkb: 4, ks: 0.2, ang: 84, fx: 'magic' })],
      ev: [{ at: 8, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y - 20, '#fff3b0', 60); g.burst(f.x, f.y, '#fff3b0', 18, 6); g.snd('djump'); } }],
      tick: (f, g, mf) => { if (mf > 8 && mf < 30) { f.vy = Math.min(f.vy, -10 + (mf - 8) * 0.18); if (mf % 3 === 0) g.burst(f.x, f.y + 4, '#fff3b0', 1, 2, 4, 26, true); } },
    },
    dspec: {
      name: 'Summon Guardian', startup: 14, active: 2, recovery: 18, pose: 'decree', hits: [], sfx: 'magic',
      ev: [{ at: 14, fn: (f, g) => {
        g.spawn(f, { kind: 'orb', dx: 40, dy: -60, vx: 0, r: 16, life: 240, dmg: 7, bkb: 6, ks: 0.7, ang: 45, fx: 'magic', col: '#fff3b0', col2: '#ffffff', pierce: true, rehit: 30, solidDie: false, reflectable: false,
          tick: (p, gg) => { const t = nearestFoe(p, p.owner, gg); if (t && p.age % 30 === 0) { const dx = t.x - p.x, dy = t.y - 40 - p.y, m = Math.hypot(dx, dy) || 1; gg.spawnRaw(p.owner, { kind: 'kunai', x: p.x, y: p.y, vx: dx / m * 11, vy: dy / m * 11, r: 7, life: 50, dmg: 6, bkb: 5, ks: 0.6, ang: 40, fx: 'magic', col: '#fff3b0', col2: '#ffd86a' }); gg.snd('proj', 0.5); } if (p.age % 5 === 0) gg.burst(p.x, p.y, '#fff3b0', 1, 1, 3, 14); } });
        g.say('GUARDIAN!', 40); g.ring(f.x + f.facing * 40, f.y - 60, '#fff3b0', 50);
      } }],
    },
  },
};

// ============================================================ ANGEL (hidden — redeemed Devil)
const ANGEL: CharDef = {
  id: 'angel', name: 'Angel', title: 'The Redeemed', role: 'Hidden · Serene', color: '#cfeaff', hidden: true,
  blurb: 'What Devil becomes when God turns his Black Fog to Light. A serene winged fighter who forfeits evil and accepts the win.',
  stats: { weight: 92, walk: 3.0, run: 5.4, airSpeed: 4.0, airAccel: 0.3, traction: 0.45, gravity: 0.36, fall: 6.6, fastFall: 10, jump: 12.4, djump: 11.4, jumps: 3, w: 30, h: 96 },
  rig: RIGS.angel, fx: 'magic', maxCharge: 60, throws: defaultThrows(1.1),
  specials: { n: ['Holy Light', 'A radiant bolt of light.'], s: ['Radiant Dash', 'A gliding dash of light.'], u: ['Ascension', 'Rise on a pillar of light.'], d: ['Sanctuary', 'A healing aura that mends wounds.'] },
  signature: 'Redeemed form of Devil · serene light',
  ai: { range: 130, zoner: false, grabby: 0.1, recovery: 'up', projSpecial: 'nspec' },
  ratings: { power: 7, speed: 7, range: 7, weight: 4, air: 9 },
  moves: {
    ...buildNormals({ style: 'weapon', pw: 1.0, kbm: 1.0, sp: 0.9, rg: 1.1, fx: 'magic', anim: 'angel', trailCol: '#cfeaff' }),
    nspec: { name: 'Holy Light', startup: 12, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'magic', ev: [{ at: 12, fn: (f, g) => { g.spawn(f, { kind: 'kunai', dx: 28, dy: -48, vx: 12, r: 9, life: 60, dmg: 8, bkb: 6, ks: 0.7, ang: 38, fx: 'magic', col: '#fffbe0', col2: '#9fdcff', pierce: true, solidDie: false }); g.snd('magic'); } }] },
    sspec: { name: 'Radiant Dash', startup: 7, active: 14, recovery: 16, pose: 'rush', invuln: [3, 12], gravMul: 0.1, hits: [H({ bone: 'body', ox: 12, oy: -42, r: 26, from: 8, to: 20, dmg: 8, bkb: 6, ks: 0.7, ang: 45, fx: 'magic' })], ev: [{ at: 6, fn: (f, g) => { f.vx = 17 * f.facing; g.snd('warp'); } }], tick: (f, g, mf) => { if (mf >= 6 && mf < 14) { f.vx = 17 * f.facing; g.afterimage(f, '#cfeaff'); } else if (mf >= 14) f.vx *= 0.72; } },
    uspec: { name: 'Ascension', startup: 8, active: 26, recovery: 18, pose: 'rise', airCtrl: 1.2, gravMul: 0.2, hits: [H({ bone: 'body', oy: -40, r: 30, from: 8, to: 32, rehit: 6, dmg: 3, bkb: 4, ks: 0.2, ang: 84, fx: 'magic' })], ev: [{ at: 8, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y - 20, '#cfeaff', 60); g.snd('djump'); } }], tick: (f, _g, mf) => { if (mf > 8 && mf < 30) f.vy = Math.min(f.vy, -10 + (mf - 8) * 0.18); } },
    dspec: { name: 'Sanctuary', startup: 14, active: 2, recovery: 18, pose: 'decree', hits: [], sfx: 'heal', ev: [{ at: 14, fn: (f, g) => { f.percent = Math.max(0, f.percent - 12); g.ring(f.x, f.y - 40, '#cfeaff', 90, 20); g.burst(f.x, f.y - 40, '#fffbe0', 20, 6); g.snd('heal'); } }] },
  },
};

// ---- DLC signature actions ----------------------------------------------------
/** Norrido's Control: possess the nearest foe and drive their body (eyes go black/red). */
function possess(f: Fighter, g: Game) {
  g.ring(f.x + f.facing * 16, f.y - 50, '#b58aff', 60); g.snd('control'); g.afterimage(f, '#b58aff');
  const t = nearestFoe(f, f.idx, g);
  if (!t || Math.hypot(t.x - f.x, (t.y - 40) - (f.y - 40)) > 400) { g.say('NO TARGET', 28); return; }
  if (t.possessedBy >= 0) { g.say('ALREADY HELD', 28); return; }
  t.possessedBy = f.idx; t.possessT = 240; t.doomT = 0;
  g.say('CONTROLLED!', 50);
  g.burst(t.x, t.y - 40, '#7a4aff', 24, 7, 5, 30); g.ring(t.x, t.y - 40, '#ff1a1a', 64, 18);
}
/** Devil's Dark Burst: black fog dooms a foe to walk off the stage. On God it backfires —
 * God turns it to Light Fog, redeems Devil into an Angel, and forfeits (Devil player wins). */
function darkBurst(f: Fighter, g: Game) {
  g.ring(f.x + f.facing * 16, f.y - 50, '#7a4aff', 80); g.snd('darkburst');
  const t = nearestFoe(f, f.idx, g);
  const dir = t ? (t.x >= f.x ? 1 : -1) : f.facing;
  g.spawn(f, { kind: 'wave', dx: 20 * dir, dy: -44, vx: 7 * dir, r: 20, scale: 1.4, life: 40, dmg: 5, bkb: 4, ks: 0.3, ang: 40, fx: 'shadow', col: '#1a0020', col2: '#7a4aff', pierce: true, solidDie: false, reflectable: false });
  if (!t) { g.say('DARK BURST!', 40); return; }
  if (t.isGod) {
    f.morphTo(g, ANGEL); f.morphT = 100000; f.redeemT = 55; // God redeems Devil → Angel
    g.say('LIGHT FOG!', 70); g.flash('#fffbe0', 0.45); g.snd('lightfog'); g.snd('angel');
    g.ring(t.x, t.y - 40, '#ffffff', 130, 24); g.burst(f.x, f.y - 40, '#fff3b0', 30, 8, 6, 32);
  } else {
    t.doomT = 300; t.doomBy = f.idx; t.possessedBy = -1; t.possessT = 0;
    g.say('BLACK FOG!', 50); g.burst(t.x, t.y - 40, '#1a0020', 26, 6, 6, 30); g.ring(t.x, t.y - 40, '#7a4aff', 70, 18);
  }
}

// ============================================================ NORRIDO (DLC · code CONTROL)
const NORRIDO: CharDef = {
  id: 'norrido', name: 'Norrido', title: 'The Puppeteer', role: 'DLC · Controller', color: '#b58aff',
  blurb: 'A hooded marionettist who seizes a foe and pulls their strings. Three controls only: Control, Attack, Jump. His puppets\' eyes turn pure black with a red pupil.',
  stats: { weight: 84, walk: 2.8, run: 5.2, airSpeed: 3.8, airAccel: 0.26, traction: 0.5, gravity: 0.46, fall: 8.4, fastFall: 12, jump: 12.4, djump: 11.4, jumps: 2, w: 28, h: 94 },
  rig: RIGS.norrido, fx: 'shadow', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Puppet Strings', 'Possess the nearest foe and control their body.'], s: ['String Pull', 'Yank a foe toward you.'], u: ['Marionette Lift', 'Rise on taut strings.'], d: ['Snare', 'Lay a binding string trap.'] },
  signature: 'Possesses foes · three controls (Control / Attack / Jump)',
  ai: { range: 150, zoner: false, grabby: 0.1, recovery: 'up' },
  ratings: { power: 5, speed: 6, range: 6, weight: 3, air: 7 },
  controls: [['Control', 'Possess the nearest foe and drive their body — their eyes turn black with a red pupil.'], ['Attack', 'Strike with puppet-string slashes.'], ['Jump', 'Leap (double jump).']],
  kit3: { kind: 'control', act: (f, g) => { f.startMove('nspec', g); } },
  moves: {
    ...buildNormals({ style: 'fist', pw: 0.85, kbm: 0.9, sp: 0.9, rg: 1.0, fx: 'shadow', anim: 'puppeteer', trailCol: '#b58aff' }),
    nspec: { name: 'Puppet Strings', startup: 12, active: 2, recovery: 18, pose: 'cast', hits: [], sfx: 'control', ev: [{ at: 12, fn: (f, g) => possess(f, g) }] },
    sspec: { name: 'String Pull', startup: 12, active: 2, recovery: 18, pose: 'cast', hits: [], sfx: 'magic', ev: [{ at: 12, fn: (f, g) => { g.spawn(f, { kind: 'kunai', dx: 28, dy: -46, vx: 12 * f.facing, r: 8, life: 40, dmg: 4, bkb: 3, ks: 0.2, ang: 160, pull: 8, fx: 'shadow', col: '#b58aff', col2: '#fff', pierce: true, solidDie: false }); g.snd('proj'); } }] },
    uspec: { name: 'Marionette Lift', startup: 7, active: 24, recovery: 16, pose: 'rise', airCtrl: 1.2, gravMul: 0.25, hits: [H({ bone: 'body', oy: -44, r: 26, from: 7, to: 28, rehit: 6, dmg: 2, bkb: 3, ks: 0.1, ang: 84, fx: 'shadow' })], ev: [{ at: 7, fn: (f, g) => { f.vy = -12.5; f.grounded = false; g.snd('djump'); } }], tick: (f, _g, mf) => { if (mf > 7 && mf < 26) f.vy = Math.min(f.vy, -11 + (mf - 7) * 0.16); } },
    dspec: { name: 'Snare', startup: 14, active: 2, recovery: 18, pose: 'decree', hits: [], sfx: 'magic', ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 36, dy: -10, vx: 0, r: 14, life: 180, dmg: 6, bkb: 5, ks: 0.5, ang: 60, fx: 'shadow', col: '#7a4aff', col2: '#b58aff', pierce: true, rehit: 30, solidDie: false, reflectable: false }); g.say('SNARE', 26); } }] },
  },
};

// ============================================================ DEVIL (DLC · code DEVIL)
const DEVIL: CharDef = {
  id: 'devil', name: 'Devil', title: 'The Tempter', role: 'DLC · Corrupter', color: '#ff5a3a',
  blurb: 'A horned tempter wreathed in hellfire. Three controls only: Dark Burst, Attack, Jump. His Black Fog forces foes off the stage — but God turns it to Light and redeems him.',
  stats: { weight: 104, walk: 2.9, run: 5.6, airSpeed: 3.9, airAccel: 0.26, traction: 0.5, gravity: 0.5, fall: 9, fastFall: 13, jump: 12.6, djump: 11.6, jumps: 2, w: 32, h: 98 },
  rig: RIGS.devil, fx: 'shadow', maxCharge: 60, throws: defaultThrows(1.15),
  specials: { n: ['Dark Burst', 'Black Fog forces a foe to leap off the stage. Backfires on God.'], s: ['Hell Rush', 'An armoured fiery charge.'], u: ['Infernal Rise', 'Rise on hellfire.'], d: ['Ember Trap', 'Scatter burning embers.'] },
  signature: 'Black Fog forces self-KOs · three controls (Dark Burst / Attack / Jump)',
  ai: { range: 120, zoner: false, grabby: 0.2, recovery: 'up' },
  ratings: { power: 8, speed: 6, range: 6, weight: 6, air: 7 },
  controls: [['Dark Burst', 'Send Black Fog that forces a foe to jump off the stage. On God it becomes Light Fog and you win.'], ['Attack', 'Rake with hellish claws.'], ['Jump', 'Leap (double jump).']],
  kit3: { kind: 'darkburst', act: (f, g) => { f.startMove('nspec', g); } },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.1, kbm: 1.1, sp: 0.85, rg: 1.1, fx: 'shadow', anim: 'tempter', trailCol: '#ff5a3a' }),
    nspec: { name: 'Dark Burst', startup: 14, active: 2, recovery: 22, pose: 'cast', hits: [], sfx: 'darkburst', ev: [{ at: 14, fn: (f, g) => darkBurst(f, g) }] },
    sspec: { name: 'Hell Rush', startup: 10, active: 20, recovery: 22, pose: 'rush', armor: 12, armorFrames: [4, 28], gravMul: 0.35, hits: [H({ bone: 'body', ox: 20, oy: -44, r: 30, from: 10, to: 28, dmg: 11, bkb: 7, ks: 0.9, ang: 42, fx: 'fire', stop: 3 })], ev: [{ at: 8, fn: (f, g) => { f.vx = 10 * f.facing; g.snd('fire'); } }], tick: (f, g, mf) => { if (mf >= 8 && mf < 28) { f.vx = 9.6 * f.facing; if (mf % 3 === 0) g.burst(f.x, f.y - 20, '#ff5a3a', 1, 3, 4, 16); } else if (mf >= 28) f.vx *= 0.8; } },
    uspec: { name: 'Infernal Rise', startup: 8, active: 26, recovery: 20, pose: 'rise', gravMul: 0.3, airCtrl: 0.7, hits: [H({ bone: 'body', oy: -40, r: 28, from: 8, to: 30, rehit: 5, dmg: 2.4, bkb: 3, ks: 0.1, ang: 82, fx: 'fire' })], ev: [{ at: 8, fn: (f, g) => { f.vy = -13.5; f.grounded = false; g.snd('fire'); } }], tick: (f, g, mf) => { if (mf > 8 && mf < 28) { f.vy = Math.min(f.vy, -11 + (mf - 8) * 0.18); g.burst(f.x, f.y + 4, '#ff5a3a', 1, 3, 4, 18); } } },
    dspec: { name: 'Ember Trap', startup: 16, active: 6, recovery: 22, pose: 'slam', gravMul: 1.4, hits: [H({ bone: 'tip', r: 30, from: 16, to: 22, dmg: 11, bkb: 7, ks: 0.9, ang: 70, fx: 'fire', stop: 3 })], ev: [{ at: 16, fn: (f, g) => { if (f.grounded) { g.shake(6); g.dust(f.x, f.y, 1); g.snd('explode', 0.6); for (const s of [1, -1]) g.spawn(f, { kind: 'wave', dx: 22 * s, dy: -6, vx: 6 * s, r: 13, life: 22, dmg: 6, bkb: 5, ks: 0.5, ang: 60, pierce: true, solidDie: false, fx: 'fire', col: '#ff9a3a', col2: '#ff5a3a' }); } } }], tick: (f, _g, mf) => { if (air(f) && mf >= 8) f.vy = Math.max(f.vy, 13); } },
  },
};

// ============================================================ WATER (Nature Pack · code NATURE)
const WATER: CharDef = {
  id: 'water', name: 'Water', title: 'The Shapeshifter', role: 'Nature · Zoner', color: '#5ad0ff',
  blurb: 'A fluid elemental whose attacks shapeshift mid-flight — orb to spike to crashing wave. Controls the tide and drowns foes in pressure.',
  stats: { weight: 86, walk: 2.7, run: 5.0, airSpeed: 3.8, airAccel: 0.26, traction: 0.5, gravity: 0.42, fall: 7.6, fastFall: 11, jump: 12, djump: 11, jumps: 2, w: 30, h: 94 },
  rig: RIGS.water, fx: 'magic', maxCharge: 60, throws: defaultThrows(0.9),
  specials: { n: ['Aqua Shift', 'A water bolt that shapeshifts as it flies.'], s: ['Tidal Rush', 'A crashing water dash.'], u: ['Geyser', 'A rising column of water.'], d: ['Whirlpool', 'A vortex that drags foes in.'] },
  signature: 'Shapeshifting water projectiles + vortex',
  ai: { range: 240, zoner: true, grabby: 0, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 6, speed: 5, range: 9, weight: 3, air: 7 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 0.9, kbm: 0.95, sp: 0.9, rg: 1.05, fx: 'magic', anim: 'water', trailCol: '#7ae0ff' }),
    nspec: { name: 'Aqua Shift', startup: 13, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'splash', ev: [{ at: 13, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 34, dy: -50, vx: 8, r: 11, life: 84, dmg: 7, bkb: 5, ks: 0.5, ang: 35, fx: 'magic', col: '#5ad0ff', col2: '#eaffff', grav: 0.02, tick: (p, gg) => { const ph = Math.floor(p.age / 16) % 3; p.r = ph === 1 ? 17 : ph === 2 ? 13 : 11; p.scale = ph === 1 ? 1.7 : ph === 2 ? 1.3 : 1; p.vy = ph === 1 ? Math.sin(p.age * 0.4) * 2.4 : p.vy; if (p.age % 4 === 0) gg.burst(p.x, p.y, '#7ae0ff', 1, 1, 3, 12); } }); g.snd('splash'); } }] },
    sspec: { name: 'Tidal Rush', startup: 8, active: 16, recovery: 18, pose: 'rush', gravMul: 0.2, hits: [H({ bone: 'body', ox: 14, oy: -42, r: 28, from: 8, to: 22, dmg: 9, bkb: 6, ks: 0.7, ang: 42, fx: 'magic' })], ev: [{ at: 7, fn: (f, g) => { f.vx = 15 * f.facing; g.snd('splash'); } }], tick: (f, g, mf) => { if (mf >= 7 && mf < 16) { f.vx = 15 * f.facing; g.burst(f.x, f.y - 20, '#7ae0ff', 1, 3, 4, 14); } else if (mf >= 16) f.vx *= 0.72; } },
    uspec: { name: 'Geyser', startup: 8, active: 26, recovery: 18, pose: 'rise', gravMul: 0.3, airCtrl: 0.7, hits: [H({ bone: 'body', oy: -40, r: 28, from: 8, to: 30, rehit: 5, dmg: 2.2, bkb: 3, ks: 0.1, ang: 84, fx: 'magic' })], ev: [{ at: 8, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y, '#7ae0ff', 50); g.snd('splash'); } }], tick: (f, g, mf) => { if (mf > 8 && mf < 28) { f.vy = Math.min(f.vy, -11 + (mf - 8) * 0.18); g.burst(f.x, f.y + 4, '#bfeaff', 1, 3, 4, 18); } } },
    dspec: { name: 'Whirlpool', startup: 16, active: 2, recovery: 20, pose: 'cast', hits: [], sfx: 'splash', ev: [{ at: 16, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 70, dy: -30, vx: 0, r: 30, scale: 1.6, life: 120, dmg: 3, bkb: 4, ks: 0.3, ang: 70, pull: 6, fx: 'magic', col: '#2a7ad0', col2: '#7ae0ff', pierce: true, rehit: 12, solidDie: false, reflectable: false, tick: (p, gg) => { if (p.age % 5 === 0) gg.burst(p.x + rnd(-20, 20), p.y + rnd(-20, 20), '#7ae0ff', 1, 2, 3, 12); } }); g.say('WHIRLPOOL', 30); } }] },
  },
};

// ============================================================ WIND (Nature Pack · code NATURE)
const WIND: CharDef = {
  id: 'wind', name: 'Wind', title: 'The Stormcaller', role: 'Nature · Zoner', color: '#bffff0',
  blurb: 'An airy spirit who commands hurricanes and rain. Gusts shove foes away, tornadoes drag them in, and storm clouds pour rain from above.',
  stats: { weight: 76, walk: 3.0, run: 5.8, airSpeed: 4.4, airAccel: 0.3, traction: 0.5, gravity: 0.36, fall: 6.8, fastFall: 10, jump: 12.6, djump: 11.8, jumps: 3, w: 28, h: 92 },
  rig: RIGS.wind, fx: 'wind', maxCharge: 60, throws: defaultThrows(0.8),
  specials: { n: ['Gust', 'A fast gust that shoves foes away.'], s: ['Hurricane', 'A tornado that drags foes in then launches.'], u: ['Updraft', 'Ride a rising wind.'], d: ['Rain Storm', 'A cloud that pours rain.'] },
  signature: 'Hurricanes + rain + push/pull wind',
  ai: { range: 250, zoner: true, grabby: 0, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 5, speed: 7, range: 9, weight: 2, air: 9 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 0.8, kbm: 0.9, sp: 0.8, rg: 1.0, fx: 'wind', anim: 'wind', trailCol: '#bffff0' }),
    nspec: { name: 'Gust', startup: 10, active: 2, recovery: 14, pose: 'cast', hits: [], sfx: 'gust', ev: [{ at: 10, fn: (f, g) => { g.spawn(f, { kind: 'wave', dx: 28, dy: -46, vx: 12 * f.facing, r: 16, life: 40, dmg: 4, bkb: 8, ks: 0.7, ang: 30, fx: 'wind', col: '#bffff0', col2: '#fff', pierce: true, solidDie: false }); g.snd('gust'); } }] },
    sspec: { name: 'Hurricane', startup: 16, active: 2, recovery: 20, pose: 'cast', hits: [], sfx: 'gust', ev: [{ at: 16, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 60, dy: -40, vx: 3 * f.facing, r: 34, scale: 1.8, life: 130, dmg: 3, bkb: 5, ks: 0.4, ang: 80, pull: 7, fx: 'wind', col: '#9ae0c8', col2: '#eaffff', pierce: true, rehit: 10, solidDie: false, reflectable: false, tick: (p, gg) => { if (p.age % 3 === 0) gg.burst(p.x + rnd(-26, 26), p.y + rnd(-30, 30), '#bffff0', 1, 3, 3, 12); if (p.age === p.life - 2) { gg.ring(p.x, p.y, '#eaffff', 90); gg.snd('gust'); } } }); g.say('HURRICANE', 30); } }] },
    uspec: { name: 'Updraft', startup: 6, active: 28, recovery: 14, pose: 'twirl', airCtrl: 1.5, gravMul: 0.2, hits: [H({ bone: 'body', oy: -46, r: 32, from: 6, to: 32, rehit: 5, dmg: 1.8, bkb: 2, ks: 0, ang: 84, fx: 'wind' })], ev: [{ at: 6, fn: (f, g) => { f.vy = -12.5; f.grounded = false; g.ring(f.x, f.y - 10, '#bffff0', 50); g.snd('djump'); } }], tick: (f, g, mf) => { if (mf > 6 && mf < 28) f.vy = Math.min(f.vy, -11.4 + (mf - 6) * 0.12); if (mf % 4 === 0) g.burst(f.x, f.y - 20, '#eaffff', 2, 3, 3, 14); } },
    dspec: { name: 'Rain Storm', startup: 16, active: 2, recovery: 20, pose: 'castUp', hits: [], sfx: 'gust', ev: [{ at: 16, fn: (f, g) => { g.spawn(f, { kind: 'cloud', dx: 80, dy: -150, vx: 1.2 * f.facing, r: 44, scale: 1.4, life: 150, pierce: true, rehit: 24, dmg: 3, bkb: 3, ks: 0.3, ang: 75, fx: 'wind', col: '#9ae0c8', col2: '#eaffff', solidDie: false, reflectable: false, tick: (p, gg) => { if (p.age % 12 === 0) { gg.spawnRaw(p.owner, { kind: 'kunai', x: p.x + rnd(-34, 34), y: p.y + 18, vx: 0, vy: 11, r: 5, life: 40, dmg: 4, bkb: 3, ks: 0.3, ang: 80, fx: 'wind', col: '#bfeaff', col2: '#fff', grav: 0.12 }); } if (p.age % 4 === 0) gg.burst(p.x + rnd(-30, 30), p.y, '#bffff0', 1, 1, 3, 12); } }); g.say('RAIN STORM', 30); } }] },
  },
};

// ============================================================ FIRE (Nature Pack · code NATURE)
const FIRE: CharDef = {
  id: 'fire', name: 'Fire', title: 'The Emberling', role: 'Nature · Zoner', color: '#ff9a3a',
  blurb: 'Water\'s blazing twin: the same shapeshifting attacks, but wrought in fire that erupts and burns. Pressure that scorches the stage.',
  stats: { weight: 88, walk: 2.7, run: 5.2, airSpeed: 3.8, airAccel: 0.26, traction: 0.5, gravity: 0.44, fall: 8, fastFall: 12, jump: 12, djump: 11, jumps: 2, w: 30, h: 94 },
  rig: RIGS.fire, fx: 'fire', maxCharge: 60, throws: defaultThrows(0.95),
  specials: { n: ['Flame Shift', 'A fire bolt that shapeshifts then erupts.'], s: ['Blaze Rush', 'A blazing dash.'], u: ['Fire Pillar', 'A rising pillar of flame.'], d: ['Eruption', 'Burst the ground into fire.'] },
  signature: 'Shapeshifting fire projectiles + eruption',
  ai: { range: 230, zoner: true, grabby: 0, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 7, speed: 5, range: 9, weight: 3, air: 7 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.0, kbm: 1.0, sp: 0.88, rg: 1.05, fx: 'fire', anim: 'fire', trailCol: '#ff9a3a' }),
    nspec: { name: 'Flame Shift', startup: 13, active: 2, recovery: 16, pose: 'cast', hits: [], sfx: 'fire', ev: [{ at: 13, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 34, dy: -50, vx: 8, r: 11, life: 84, dmg: 8, bkb: 6, ks: 0.6, ang: 38, fx: 'fire', col: '#ff9a3a', col2: '#ffd23a', grav: 0.02, tick: (p, gg) => { const ph = Math.floor(p.age / 16) % 3; p.r = ph === 1 ? 17 : ph === 2 ? 13 : 11; p.scale = ph === 1 ? 1.7 : ph === 2 ? 1.3 : 1; p.vy = ph === 1 ? Math.sin(p.age * 0.4) * 2.4 : p.vy; if (p.age % 3 === 0) gg.burst(p.x, p.y, '#ff9a3a', 1, 2, 3, 12); }, onDie: (p, gg) => { gg.burst(p.x, p.y, '#ff6a1a', 18, 7); gg.ring(p.x, p.y, '#ffd23a', 56); gg.snd('explode', 0.5); gg.shake(3); } }); g.snd('fire'); } }] },
    sspec: { name: 'Blaze Rush', startup: 8, active: 16, recovery: 18, pose: 'rush', gravMul: 0.2, hits: [H({ bone: 'body', ox: 14, oy: -42, r: 28, from: 8, to: 22, dmg: 10, bkb: 6, ks: 0.8, ang: 42, fx: 'fire' })], ev: [{ at: 7, fn: (f, g) => { f.vx = 15 * f.facing; g.snd('fire'); } }], tick: (f, g, mf) => { if (mf >= 7 && mf < 16) { f.vx = 15 * f.facing; g.burst(f.x, f.y - 20, '#ff9a3a', 1, 3, 4, 14); } else if (mf >= 16) f.vx *= 0.72; } },
    uspec: { name: 'Fire Pillar', startup: 8, active: 26, recovery: 18, pose: 'rise', gravMul: 0.3, airCtrl: 0.7, hits: [H({ bone: 'body', oy: -40, r: 28, from: 8, to: 30, rehit: 5, dmg: 2.4, bkb: 3, ks: 0.1, ang: 84, fx: 'fire' })], ev: [{ at: 8, fn: (f, g) => { f.vy = -13; f.grounded = false; g.ring(f.x, f.y, '#ff9a3a', 50); g.snd('fire'); } }], tick: (f, g, mf) => { if (mf > 8 && mf < 28) { f.vy = Math.min(f.vy, -11 + (mf - 8) * 0.18); g.burst(f.x, f.y + 4, '#ffd23a', 1, 3, 4, 18); } } },
    dspec: { name: 'Eruption', startup: 18, active: 6, recovery: 24, pose: 'slam', gravMul: 1.5, hits: [H({ bone: 'tip', r: 32, from: 18, to: 24, dmg: 12, bkb: 7, ks: 1, ang: 75, fx: 'fire', stop: 4 })], ev: [{ at: 18, fn: (f, g) => { if (f.grounded) { g.shake(8); g.dust(f.x, f.y, 1); g.ring(f.x, f.y - 4, '#ff6a1a', 70); g.snd('explode', 0.7); for (const s of [1, -1]) g.spawn(f, { kind: 'wave', dx: 24 * s, dy: -6, vx: 6.5 * s, r: 14, life: 24, dmg: 7, bkb: 6, ks: 0.6, ang: 64, pierce: true, solidDie: false, fx: 'fire', col: '#ffd23a', col2: '#ff5a3a' }); } } }], tick: (f, _g, mf) => { if (air(f) && mf >= 8) f.vy = Math.max(f.vy, 13); }, onLand: (f, g) => { g.shake(7); g.ring(f.x, f.y - 4, '#ff6a1a', 60); g.snd('explode', 0.6); f.setMf(25); } },
  },
};

// ============================================================ ROCK (Nature Pack · code NATURE)
const ROCK: CharDef = {
  id: 'rock', name: 'Rock', title: 'The Boulder', role: 'Nature · Heavy', color: '#d0c0a0',
  blurb: 'A craggy stone brute who curls into a huge rolling boulder and smashes everything in his path. Slow, heavy, and devastating up close.',
  stats: { weight: 132, walk: 2.0, run: 4.0, airSpeed: 2.7, airAccel: 0.15, traction: 0.55, gravity: 0.6, fall: 10, fastFall: 14, jump: 11.8, djump: 10.6, jumps: 1, w: 42, h: 100 },
  rig: RIGS.rock, fx: 'blunt', maxCharge: 60, throws: defaultThrows(1.3),
  specials: { n: ['Boulder Form', 'Curl into a huge rolling boulder that smashes foes.'], s: ['Rock Slide', 'An armoured rolling charge.'], u: ['Stone Rise', 'A heavy leaping rise.'], d: ['Earthquake', 'Slam the ground into shockwaves.'] },
  signature: 'Becomes a huge rolling boulder',
  ai: { range: 70, zoner: false, grabby: 0.25, recovery: 'up' },
  ratings: { power: 9, speed: 2, range: 5, weight: 10, air: 2 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 1.3, kbm: 1.15, sp: 1.3, rg: 1.25, fx: 'blunt', anim: 'rock', trailCol: '#d0c0a0' }),
    nspec: { name: 'Boulder Form', startup: 8, active: 28, recovery: 18, pose: 'spin', armor: 999, armorFrames: [8, 36], gravMul: 1.1, hits: [H({ bone: 'body', ox: 0, oy: -40, r: 42, from: 8, to: 36, rehit: 8, dmg: 9, bkb: 8, ks: 0.9, ang: 42, fx: 'blunt', stop: 3 })], ev: [{ at: 8, fn: (f, g) => { f.boulderT = 30; f.vx = 8.5 * f.facing; g.snd('boulder'); g.dust(f.x, f.y, 1); g.dust(f.x, f.y, -1); } }], tick: (f, g, mf) => { if (mf >= 8 && mf < 36) { f.vx = 8.5 * f.facing; f.boulderT = Math.max(f.boulderT, 4); if (mf % 4 === 0) { g.dust(f.x, f.y, -f.facing); g.shake(3); } } else if (mf >= 36) { f.vx *= 0.7; f.boulderT = 0; } }, onEnd: (f) => { f.boulderT = 0; } },
    sspec: { name: 'Rock Slide', startup: 10, active: 20, recovery: 22, pose: 'rush', armor: 16, armorFrames: [4, 28], gravMul: 0.4, hits: [H({ bone: 'body', ox: 22, oy: -40, r: 34, from: 10, to: 28, dmg: 12, bkb: 8, ks: 1, ang: 40, fx: 'blunt', stop: 4 })], ev: [{ at: 8, fn: (f, g) => { f.vx = 9 * f.facing; g.snd('boulder'); } }], tick: (f, g, mf) => { if (mf >= 8 && mf < 28) { f.vx = 9 * f.facing; if (mf % 3 === 0) g.dust(f.x, f.y, -f.facing); } else if (mf >= 28) f.vx *= 0.8; } },
    uspec: { name: 'Stone Rise', startup: 10, active: 22, recovery: 24, pose: 'rise', gravMul: 0.4, airCtrl: 0.5, hits: [H({ bone: 'body', oy: -40, r: 32, from: 10, to: 28, dmg: 9, bkb: 7, ks: 0.8, ang: 80, fx: 'blunt', stop: 3 })], ev: [{ at: 10, fn: (f, g) => { f.vy = -12.5; f.grounded = false; g.dust(f.x, f.y, 1); g.snd('heavySwing'); } }], tick: (f, _g, mf) => { if (mf > 10 && mf < 24) f.vy = Math.min(f.vy, -9 + (mf - 10) * 0.3); } },
    dspec: { name: 'Earthquake', startup: 22, active: 6, recovery: 28, pose: 'slam', gravMul: 1.7, hits: [H({ bone: 'tip', r: 34, from: 22, to: 28, dmg: 14, bkb: 8, ks: 1.1, ang: 72, fx: 'blunt', stop: 5 })], ev: [{ at: 22, fn: (f, g) => { if (f.grounded) quake(f, g); } }], tick: (f, _g, mf) => { if (air(f) && mf >= 8) f.vy = Math.max(f.vy, 14); }, onLand: (f, g) => { quake(f, g); f.setMf(29); } },
  },
};

// ============================================================ AGENT 47 (Hitman guest · code ALL only)
const AGENT47: CharDef = {
  id: 'agent47', name: 'Agent 47', title: 'The Hitman', role: 'Guest · Assassin', color: '#ff4a5a',
  blurb: 'The world\'s deadliest contract killer, a guest fighter unlocked only by the code ALL. Silent pistol, fiber wire, and cold precision.',
  stats: { weight: 96, walk: 2.9, run: 5.6, airSpeed: 3.8, airAccel: 0.26, traction: 0.55, gravity: 0.5, fall: 9, fastFall: 13, jump: 12.2, djump: 11.2, jumps: 2, w: 30, h: 96 },
  rig: RIGS.agent47, fx: 'slash', maxCharge: 60, throws: defaultThrows(1.05),
  specials: { n: ['Silenced Shot', 'A fast, quiet bullet.'], s: ['Fiber Wire', 'A dashing choke that pulls foes in.'], u: ['Grapple Line', 'Fire a line and rise.'], d: ['Proximity Mine', 'Plant a mine that detonates near foes.'] },
  signature: 'Silenced pistol + fiber wire + mines (ALL only)',
  ai: { range: 230, zoner: true, grabby: 0.15, projSpecial: 'nspec', recovery: 'up' },
  ratings: { power: 7, speed: 7, range: 8, weight: 4, air: 6 },
  moves: {
    ...buildNormals({ style: 'fist', pw: 0.95, kbm: 0.95, sp: 0.85, rg: 1.0, fx: 'slash', anim: 'hitman', trailCol: '#ff4a5a' }),
    nspec: { name: 'Silenced Shot', startup: 9, active: 2, recovery: 13, pose: 'fingerGun', hits: [], sfx: 'shot', ev: [{ at: 9, fn: (f, g) => { g.spawn(f, { kind: 'kunai', dx: 30, dy: -50, vx: 19 * f.facing, r: 5, life: 50, dmg: 6, bkb: 4, ks: 0.35, ang: 24, fx: 'slash', col: '#ffd23a', col2: '#fff', pierce: false }); g.snd('shot'); g.burst(f.x + f.facing * 30, f.y - 50, '#ffd23a', 3, 3, 2, 8); } }] },
    sspec: { name: 'Fiber Wire', startup: 9, active: 14, recovery: 18, pose: 'rush', gravMul: 0.2, hits: [H({ bone: 'hand', ox: 16, oy: -46, r: 24, from: 9, to: 20, dmg: 8, bkb: 4, ks: 0.4, ang: 150, pull: 7, fx: 'slash' })], ev: [{ at: 8, fn: (f, g) => { f.vx = 14 * f.facing; g.snd('grab'); } }], tick: (f, _g, mf) => { if (mf >= 8 && mf < 16) f.vx = 14 * f.facing; else if (mf >= 16) f.vx *= 0.7; } },
    uspec: { name: 'Grapple Line', startup: 7, active: 22, recovery: 16, pose: 'rise', airCtrl: 1.0, gravMul: 0.25, hits: [H({ bone: 'body', oy: -44, r: 24, from: 7, to: 26, dmg: 5, bkb: 5, ks: 0.4, ang: 80, fx: 'slash' })], ev: [{ at: 7, fn: (f, g) => { f.vy = -13; f.grounded = false; g.snd('warp'); g.burst(f.x, f.y - 60, '#c0c0c8', 6, 3, 2, 12); } }], tick: (f, _g, mf) => { if (mf > 7 && mf < 24) f.vy = Math.min(f.vy, -11 + (mf - 7) * 0.16); } },
    dspec: { name: 'Proximity Mine', startup: 14, active: 2, recovery: 18, pose: 'decree', hits: [], sfx: 'select', ev: [{ at: 14, fn: (f, g) => { g.spawn(f, { kind: 'orb', dx: 30, dy: -6, vx: 0, r: 10, life: 300, dmg: 0, bkb: 0, ks: 0, ang: 0, fx: 'fire', col: '#ff4a5a', col2: '#fff', pierce: true, solidDie: false, reflectable: false, grav: 0.2, tick: (p, gg) => { const t = nearestFoe(p, p.owner, gg); if (t && Math.hypot(t.x - p.x, (t.y - 40) - p.y) < 60 && p.age > 20) { p.dead = true; gg.burst(p.x, p.y, '#ff6a1a', 24, 9); gg.ring(p.x, p.y, '#ffd23a', 80); gg.snd('explode'); gg.shake(7); for (const v of gg.fighters) if (v !== f && v.alive && Math.hypot(v.x - p.x, (v.y - 40) - p.y) < 90) gg.hit(f, v, { dmg: 14, bkb: 9, ks: 1, ang: 55, stop: 5, fx: 'fire', dir: (v.x >= p.x ? 1 : -1), x: v.x, y: v.y - 40, kind: 'proj' }); } if (p.age % 20 === 0) gg.burst(p.x, p.y - 8, '#ff4a5a', 1, 1, 2, 10); } }); g.say('MINE SET', 26); } }] },
  },
};

export const ROSTER: CharDef[] = [SOL, BRANNOC, ZEPHYRA, ORIN, GORRUM, THISTLE, JINX, DYNAMO, MORROW, CINDER, FROST, VEX, PIPER, TALON, TALOS, SERAPH, SKAR, RUNA, NERIDA, KAIRO, BOONE, VARGR, PIX, SHIRO, GOD, NORRIDO, DEVIL, WATER, WIND, FIRE, ROCK, AGENT47, ANGEL];
for (const c of ROSTER) c.moves.surge = makeSurge(c);
export { foes, possess, darkBurst, morphRandom };
