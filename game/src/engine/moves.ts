// Move construction helpers. Normals are generated from a per-character "kit" so that each fighter
// gets a full moveset (jabs, tilts, smashes, aerials, grab) with its own speed, power, reach and animation style.
import type { Bone, FxKind, Hitbox, Move, Throws } from './types';
import type { AnimDyn } from './pose';

export const H = (o: Partial<Hitbox> & { from: number; to: number }): Hitbox => ({
  bone: 'tip', ox: 0, oy: 0, r: 14, dmg: 5, bkb: 4, ks: 0.4, ang: 45, ...o,
});

export interface Kit {
  style: 'weapon' | 'fist' | 'kick';
  pw: number; // damage multiplier
  kbm: number; // knockback growth multiplier
  sp: number; // frame-time multiplier (<1 = faster)
  rg: number; // hitbox size multiplier
  fx: FxKind;
  over?: Record<string, Partial<Move>>;
  trailCol?: string;
  anim?: string; // animation personality (see ANIM) — gives each fighter a distinct moveset
}

// Per-fighter animation personalities. Each maps a normal to a pose template so that
// fighters with the same weapon still move differently (a knight overheads, a ninja
// thrusts, a mantis spin-slashes, a colossus pounds…). Every roster member now has a
// unique combination of strikes, and ANIM_DYN below layers a distinct motion feel on top
// (windup depth, snap timing, hop, recoil) so even shared templates read differently.
const ANIM: Record<string, Record<string, string>> = {
  brawler: { jab1: 'hook', jab2: 'punch2', jab3: 'haymaker', ftilt: 'hook', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'overhead', usmash: 'uppercut', dsmash: 'pound', dashAtk: 'shoulder', fair: 'haymaker', uair: 'uppercut', dair: 'stomp', nair: 'spin' },
  knight: { jab1: 'swingLow', jab2: 'swingHigh', jab3: 'rush', ftilt: 'thrust', utilt: 'upSwing', dtilt: 'sweep', fsmash: 'overhead', usmash: 'upSwing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'swingHigh', uair: 'upSwing', dair: 'stomp', nair: 'spinSlash' },
  ninja: { jab1: 'claw', jab2: 'backhand', jab3: 'flip', ftilt: 'thrust', utilt: 'kickU', dtilt: 'sweepKick', fsmash: 'spinSlash', usmash: 'kickU', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'thrust', uair: 'flip', dair: 'diveKick', nair: 'spinSlash' },
  mage: { jab1: 'cast', jab2: 'castWave', jab3: 'fingerGun', ftilt: 'cast', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'cast', uair: 'castUp', dair: 'stomp', nair: 'twirl' },
  golem: { jab1: 'pound', jab2: 'hook', jab3: 'slam', ftilt: 'pound', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'slam', usmash: 'pound', dsmash: 'spinLow', dashAtk: 'shoulder', fair: 'pound', uair: 'uppercut', dair: 'stomp', nair: 'spin' },
  wild: { jab1: 'claw', jab2: 'backhand', jab3: 'whip', ftilt: 'claw', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'whip', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'claw', uair: 'flip', dair: 'diveKick', nair: 'spin' },
  feral: { jab1: 'claw', jab2: 'claw', jab3: 'flip', ftilt: 'hook', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'roundhouse', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'claw', uair: 'flip', dair: 'diveKick', nair: 'flip' },
  mech: { jab1: 'punch', jab2: 'punch2', jab3: 'pound', ftilt: 'thrust', utilt: 'uppercut', dtilt: 'sweep', fsmash: 'pound', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'shoulder', fair: 'thrust', uair: 'uppercut', dair: 'stomp', nair: 'helicopter' },
  hex: { jab1: 'cast', jab2: 'backhand', jab3: 'twirl', ftilt: 'cast', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'cast', uair: 'castUp', dair: 'diveKick', nair: 'twirl' },
  striker: { jab1: 'hook', jab2: 'punch2', jab3: 'roundhouse', ftilt: 'kickF', utilt: 'kickU', dtilt: 'sweepKick', fsmash: 'roundhouse', usmash: 'kickU', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'kickF', uair: 'kickU', dair: 'diveKick', nair: 'spin' },
  lancer: { jab1: 'thrust', jab2: 'thrust', jab3: 'lunge', ftilt: 'thrust', utilt: 'upSwing', dtilt: 'sweepKick', fsmash: 'lunge', usmash: 'upSwing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'thrust', uair: 'upSwing', dair: 'stomp', nair: 'spinSlash' },
  witch: { jab1: 'fingerGun', jab2: 'cast', jab3: 'whip', ftilt: 'cast', utilt: 'castUp', dtilt: 'sweep', fsmash: 'whip', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'fingerGun', uair: 'castUp', dair: 'diveKick', nair: 'twirl' },
  bard: { jab1: 'swingLow', jab2: 'swingHigh', jab3: 'twirl', ftilt: 'thrust', utilt: 'upSwing', dtilt: 'sweepKick', fsmash: 'swingHigh', usmash: 'upSwing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'swingHigh', uair: 'upSwing', dair: 'stomp', nair: 'twirl' },
  raptor: { jab1: 'claw', jab2: 'backhand', jab3: 'diveKick', ftilt: 'wing', utilt: 'wing', dtilt: 'sweepKick', fsmash: 'wing', usmash: 'wing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'wing', uair: 'wing', dair: 'diveKick', nair: 'helicopter' },
  colossus: { jab1: 'punch', jab2: 'pound', jab3: 'overhead', ftilt: 'hook', utilt: 'uppercut', dtilt: 'sweep', fsmash: 'overhead', usmash: 'uppercut', dsmash: 'pound', dashAtk: 'shoulder', fair: 'hook', uair: 'uppercut', dair: 'stomp', nair: 'spin' },
  seraph: { jab1: 'thrust', jab2: 'wing', jab3: 'rise', ftilt: 'thrust', utilt: 'wing', dtilt: 'sweepKick', fsmash: 'thrust', usmash: 'wing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'thrust', uair: 'wing', dair: 'diveKick', nair: 'spinSlash' },
  mantis: { jab1: 'claw', jab2: 'backhand', jab3: 'spinSlash', ftilt: 'claw', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'spinSlash', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'claw', uair: 'flip', dair: 'diveKick', nair: 'spinSlash' },
  runes: { jab1: 'fingerGun', jab2: 'cast', jab3: 'castWave', ftilt: 'fingerGun', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'cast', uair: 'castUp', dair: 'stomp', nair: 'twirl' },
  duelist: { jab1: 'thrust', jab2: 'backhand', jab3: 'whip', ftilt: 'thrust', utilt: 'upSwing', dtilt: 'sweepKick', fsmash: 'crescent', usmash: 'upSwing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'whip', uair: 'upSwing', dair: 'stomp', nair: 'spinSlash' },
  monk: { jab1: 'doublePalm', jab2: 'elbow', jab3: 'knee', ftilt: 'doublePalm', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'doublePalm', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'shoulder', fair: 'doublePalm', uair: 'uppercut', dair: 'stomp', nair: 'spin' },
  gunner: { jab1: 'thrust', jab2: 'punch', jab3: 'pound', ftilt: 'thrust', utilt: 'uppercut', dtilt: 'sweep', fsmash: 'pound', usmash: 'castUp', dsmash: 'pound', dashAtk: 'shoulder', fair: 'thrust', uair: 'uppercut', dair: 'stomp', nair: 'helicopter' },
  wolf: { jab1: 'claw', jab2: 'claw', jab3: 'headbutt', ftilt: 'talons', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'talons', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'shoulder', fair: 'talons', uair: 'flip', dair: 'diveKick', nair: 'spin' },
  sprite: { jab1: 'cast', jab2: 'castWave', jab3: 'twirl', ftilt: 'fingerGun', utilt: 'castUp', dtilt: 'sweepKick', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'fingerGun', uair: 'castUp', dair: 'diveKick', nair: 'helicopter' },
  samurai: { jab1: 'swingLow', jab2: 'swingHigh', jab3: 'spinSlash', ftilt: 'thrust', utilt: 'upSwing', dtilt: 'sweepKick', fsmash: 'crescent', usmash: 'upSwing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'swingHigh', uair: 'upSwing', dair: 'stomp', nair: 'spinSlash' },
  god: { jab1: 'decree', jab2: 'dismiss', jab3: 'smite', ftilt: 'decree', utilt: 'judgment', dtilt: 'dismiss', fsmash: 'smite', usmash: 'judgment', dsmash: 'judgment', dashAtk: 'shoulder', fair: 'smite', uair: 'judgment', dair: 'stomp', nair: 'helicopter' },
  puppeteer: { jab1: 'fingerGun', jab2: 'cast', jab3: 'whip', ftilt: 'fingerGun', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'fingerGun', uair: 'castUp', dair: 'diveKick', nair: 'twirl' },
  tempter: { jab1: 'claw', jab2: 'backhand', jab3: 'smite', ftilt: 'claw', utilt: 'uppercut', dtilt: 'sweepKick', fsmash: 'talons', usmash: 'uppercut', dsmash: 'spinLow', dashAtk: 'shoulder', fair: 'claw', uair: 'flip', dair: 'diveKick', nair: 'spin' },
  water: { jab1: 'cast', jab2: 'castWave', jab3: 'whip', ftilt: 'cast', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'cast', uair: 'castUp', dair: 'stomp', nair: 'twirl' },
  wind: { jab1: 'fingerGun', jab2: 'castWave', jab3: 'twirl', ftilt: 'fingerGun', utilt: 'castUp', dtilt: 'sweepKick', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'fingerGun', uair: 'castUp', dair: 'diveKick', nair: 'helicopter' },
  fire: { jab1: 'cast', jab2: 'castWave', jab3: 'whip', ftilt: 'cast', utilt: 'castUp', dtilt: 'sweep', fsmash: 'castWave', usmash: 'castUp', dsmash: 'twirl', dashAtk: 'lunge', fair: 'cast', uair: 'castUp', dair: 'stomp', nair: 'spin' },
  rock: { jab1: 'pound', jab2: 'pound', jab3: 'overhead', ftilt: 'hook', utilt: 'uppercut', dtilt: 'sweep', fsmash: 'overhead', usmash: 'pound', dsmash: 'pound', dashAtk: 'shoulder', fair: 'hook', uair: 'uppercut', dair: 'stomp', nair: 'spin' },
  hitman: { jab1: 'thrust', jab2: 'punch', jab3: 'pound', ftilt: 'thrust', utilt: 'uppercut', dtilt: 'sweep', fsmash: 'fingerGun', usmash: 'castUp', dsmash: 'pound', dashAtk: 'shoulder', fair: 'thrust', uair: 'uppercut', dair: 'stomp', nair: 'helicopter' },
  angel: { jab1: 'thrust', jab2: 'wing', jab3: 'rise', ftilt: 'thrust', utilt: 'wing', dtilt: 'sweepKick', fsmash: 'smite', usmash: 'wing', dsmash: 'spinLow', dashAtk: 'lunge', fair: 'thrust', uair: 'wing', dair: 'diveKick', nair: 'spinSlash' },
};

// Motion dynamics per personality — the "feel" layer. snap≈1 holds the windup then strikes
// in a blink (samurai, fencer, mantis); snap≈0 coils slow and heavy (colossus, golem); hop
// lifts the body off the ground mid-swing (sprite, raptor, seraph); recoil rocks back after
// impact (gunner kickback, brawler follow-through).
const ANIM_DYN: Record<string, AnimDyn> = {
  brawler: { amp: 1.18, snap: 0.8, recoil: 1.0 },
  knight: { amp: 1.1, wind: 1.2, snap: 0.35, recoil: 0.6 },
  ninja: { amp: 0.95, snap: 0.95 },
  mage: { amp: 1.12, snap: 0.4, hop: 2 },
  golem: { amp: 1.3, wind: 1.35, snap: 0.15, recoil: 0.8 },
  wild: { amp: 1.2, snap: 0.7, recoil: 1.1 },
  feral: { amp: 1.15, snap: 0.85, hop: 3 },
  mech: { amp: 0.88, snap: 0.6 },
  hex: { amp: 1.15, snap: 0.45, hop: 1.5 },
  striker: { amp: 1.22, snap: 0.85, recoil: 0.7 },
  lancer: { amp: 1.0, snap: 0.95 },
  witch: { amp: 1.18, snap: 0.4, hop: 2 },
  bard: { amp: 1.05, snap: 0.55 },
  raptor: { amp: 1.1, snap: 0.85, hop: 4 },
  colossus: { amp: 1.4, wind: 1.5, snap: 0.12, recoil: 1.0 },
  seraph: { amp: 1.1, snap: 0.5, hop: 3 },
  mantis: { amp: 1.12, snap: 0.97 },
  runes: { amp: 1.06, snap: 0.45, hop: 1 },
  duelist: { amp: 0.96, snap: 0.96 },
  monk: { amp: 1.12, snap: 0.6 },
  gunner: { amp: 0.9, snap: 0.8, recoil: 1.3 },
  wolf: { amp: 1.25, snap: 0.8, hop: 2.5, recoil: 0.9 },
  sprite: { amp: 1.15, snap: 0.5, hop: 3.5 },
  samurai: { amp: 1.05, wind: 1.3, snap: 0.98 },
  god: { amp: 1.2, wind: 1.2, snap: 0.7, hop: 3 },
  puppeteer: { amp: 1.05, snap: 0.5, hop: 1 },
  tempter: { amp: 1.2, snap: 0.75, recoil: 0.8 },
  water: { amp: 1.1, snap: 0.45, hop: 2 },
  wind: { amp: 1.08, snap: 0.5, hop: 3.5 },
  fire: { amp: 1.15, snap: 0.55, hop: 1.5 },
  rock: { amp: 1.35, wind: 1.4, snap: 0.12, recoil: 0.9 },
  hitman: { amp: 0.9, snap: 0.9, recoil: 1.2 },
  angel: { amp: 1.1, snap: 0.55, hop: 3 },
};

export function buildNormals(k: Kit): Record<string, Move> {
  const wp = k.style === 'weapon', kick = k.style === 'kick';
  const fr = (n: number) => Math.max(2, Math.round(n * k.sp));
  const arm = (from: number, to: number, dmg: number, bkb: number, ks: number, ang: number, r = 14, ex: Partial<Hitbox> = {}): Hitbox[] => {
    const base = { from, to, dmg: dmg * k.pw, bkb, ks: ks * k.kbm, ang, r: r * k.rg, fx: k.fx, ...ex };
    return wp ? [H({ ...base, bone: 'tip' }), H({ ...base, bone: 'mid', r: base.r * 0.9 })] : [H({ ...base, bone: 'hand' })];
  };
  const leg = (bone: Bone, from: number, to: number, dmg: number, bkb: number, ks: number, ang: number, r = 14, ex: Partial<Hitbox> = {}) =>
    H({ bone, from, to, dmg: dmg * k.pw, bkb, ks: ks * k.kbm, ang, r: r * k.rg, fx: k.fx, ...ex });
  const m: Record<string, Move> = {};
  const anim = k.anim ? ANIM[k.anim] : undefined;
  // Which limb each pose strikes with, so hitboxes follow the visible animation.
  const POSE_LIMB: Record<string, 'arm' | 'foot' | 'foot2' | 'both' | 'head' | 'body' | 'none'> = {
    punch: 'arm', punch2: 'arm', hook: 'arm', uppercut: 'arm', overhead: 'arm', thrust: 'arm', lunge: 'arm',
    backhand: 'arm', doublePalm: 'arm', claw: 'arm', wing: 'arm', elbow: 'arm', swingLow: 'arm', swingHigh: 'arm',
    upSwing: 'arm', rush: 'arm', slam: 'arm', pound: 'arm', cast: 'arm', castUp: 'arm', castWave: 'arm', twirl: 'arm',
    grab: 'arm', pummel: 'arm', throwF: 'arm', spinSlash: 'arm', sweep: 'arm', guard: 'none', flex: 'none',
    haymaker: 'arm', whip: 'arm', fingerGun: 'arm', crescent: 'arm', talons: 'arm', smite: 'arm', decree: 'arm', judgment: 'arm', dismiss: 'arm',
    kickF: 'foot', kickU: 'foot', stomp: 'foot', roundhouse: 'foot', axeKick: 'foot', sweepKick: 'foot', knee: 'foot',
    diveKick: 'foot', flip: 'foot', rise: 'foot', dive: 'foot', scissor: 'foot', kickB: 'foot2', spin: 'both', spinLow: 'both',
    helicopter: 'both', headbutt: 'head', shoulder: 'body',
  };
  const armBone: Bone = wp ? 'tip' : 'hand';
  const retarget = (hits: Hitbox[], pose: string): Hitbox[] => {
    const limb = POSE_LIMB[pose] ?? 'arm';
    if (limb === 'none' || limb === 'both') return hits;
    const isArm = (b: Bone) => b === 'hand' || b === 'handB' || b === 'tip' || b === 'mid' || b === 'body';
    const map = (b: Bone): Bone => {
      if (limb === 'arm') return b === 'foot' || b === 'foot2' ? armBone : b;
      if (limb === 'foot') return isArm(b) || b === 'foot' ? 'foot' : b;
      if (limb === 'foot2') return isArm(b) ? 'foot2' : b;
      if (limb === 'head') return isArm(b) ? 'head' : b;
      if (limb === 'body') return isArm(b) ? 'body' : b;
      return b;
    };
    const seen = new Set<string>();
    const out: Hitbox[] = [];
    for (const h of hits) {
      const bone = map(h.bone);
      const oy = limb === 'body' && h.oy === 0 ? -44 : h.oy; // shoulder checks strike at torso height
      const key = `${bone}@${h.from}@${h.to}@${h.ox}@${oy}`;
      if (seen.has(key)) continue; // collapse weapon tip+mid when both become one limb
      seen.add(key);
      out.push({ ...h, bone, oy });
    }
    return out;
  };
  const add = (key: string, mv: Move) => {
    const over = k.over?.[key] ?? {};
    const pose = (over.pose ?? anim?.[key] ?? mv.pose) as string;
    const built: Move = { trailCol: k.trailCol, sfx: mv.smash ? 'heavySwing' : 'swing', dyn: k.anim ? ANIM_DYN[k.anim] : undefined, ...mv, ...over, pose };
    built.hits = retarget(built.hits, pose);
    m[key] = built;
  };

  // ---- jab chain
  const j1 = fr(4);
  add('jab1', { name: 'Jab', startup: j1, active: 3, recovery: fr(9), pose: wp ? 'swingLow' : 'punch', hits: arm(j1, j1 + 3, 2.4, 2.5, 0.1, 55, 13), chain: { to: 'jab2', from: j1 + 3, until: j1 + 12 } });
  add('jab2', { name: 'Jab 2', startup: j1, active: 3, recovery: fr(10), pose: wp ? 'swingHigh' : 'punch2', hits: arm(j1, j1 + 3, 2.6, 2.8, 0.1, 55, 13), chain: { to: 'jab3', from: j1 + 3, until: j1 + 13 } });
  const j3 = fr(6);
  add('jab3', {
    name: 'Jab Finisher', startup: j3, active: 4, recovery: fr(16), pose: kick ? 'kickF' : wp ? 'rush' : 'kickF',
    hits: [leg(kick || !wp ? 'foot' : 'tip', j3, j3 + 4, 4.5, 5, 0.5, 42, 16)].concat(wp ? [leg('mid', j3, j3 + 4, 4.5, 5, 0.5, 42, 14)] : []),
  });
  // ---- tilts
  const ft = fr(8);
  add('ftilt', { name: 'Forward Tilt', startup: ft, active: 4, recovery: fr(15), pose: wp ? 'swingLow' : kick ? 'kickF' : 'punch', hits: kick ? [leg('foot', ft, ft + 4, 7, 4, 0.5, 38, 15)] : arm(ft, ft + 4, 7, 4, 0.5, 38, 15) });
  const ut = fr(7);
  add('utilt', { name: 'Up Tilt', startup: ut, active: 5, recovery: fr(14), pose: kick ? 'kickU' : 'upSwing', hits: kick ? [leg('foot', ut, ut + 5, 6.5, 4, 0.55, 88, 16)] : arm(ut, ut + 5, 6.5, 4, 0.55, 88, 16) });
  const dt = fr(6);
  add('dtilt', { name: 'Down Tilt', startup: dt, active: 4, recovery: fr(12), pose: 'sweep', hits: arm(dt, dt + 4, 5.5, 3.5, 0.35, 76, 14) });
  // ---- dash attack
  const da = fr(9);
  add('dashAtk', { name: 'Dash Attack', startup: da, active: 6, recovery: fr(20), pose: 'rush', hits: arm(da, da + 6, 8, 4.5, 0.6, 48, 15), tick: (f, _g, mf) => { if (f.grounded && mf < da + 6) f.vx += f.facing * 0.25; } });
  // ---- smashes (chargeable)
  const fs = fr(14);
  add('fsmash', { name: 'Forward Smash', smash: true, startup: fs, active: 4, recovery: fr(28), pose: wp ? 'swingHigh' : 'punch', chargeAt: Math.floor(fs * 0.55), chargeBtn: 'attack', maxCharge: 60, hits: arm(fs, fs + 4, 15, 8, 1.1, 36, 18), ev: [{ at: fs - 1, fn: (_f, g) => g.snd('heavySwing') }] });
  const us = fr(12);
  add('usmash', { name: 'Up Smash', smash: true, startup: us, active: 5, recovery: fr(30), pose: kick ? 'kickU' : 'upSwing', chargeAt: Math.floor(us * 0.55), chargeBtn: 'attack', maxCharge: 60, hits: kick ? [leg('foot', us, us + 5, 14, 8, 1.1, 88, 20), leg('head', us, us + 5, 14, 8, 1.1, 88, 14)] : arm(us, us + 5, 14, 8, 1.1, 88, 20) });
  const ds = fr(9);
  add('dsmash', {
    name: 'Down Smash', smash: true, startup: ds, active: 6, recovery: fr(30), pose: 'spinLow', chargeAt: Math.floor(ds * 0.5), chargeBtn: 'attack', maxCharge: 60,
    hits: [leg('foot', ds, ds + 6, 12, 6.5, 1.0, 28, 17), leg('foot2', ds, ds + 6, 12, 6.5, 1.0, 152, 17)].concat(wp ? [leg('tip', ds, ds + 6, 12, 6.5, 1.0, 28, 16)] : []),
  });
  // ---- aerials
  const na = fr(5);
  add('nair', { name: 'Neutral Air', aerial: true, startup: na, active: 14, recovery: fr(12), pose: 'spin', landLag: 8, autoCancel: na + 17, hits: [leg('foot', na, na + 14, 6, 3.5, 0.3, 58, 15, { rehit: 7 }), leg('foot2', na, na + 14, 6, 3.5, 0.3, 122, 15, { rehit: 7 })].concat(wp ? [leg('tip', na, na + 14, 6, 3.5, 0.3, 58, 15, { rehit: 7 })] : []) });
  const fa = fr(8);
  add('fair', { name: 'Forward Air', aerial: true, startup: fa, active: 5, recovery: fr(18), pose: wp ? 'swingHigh' : kick ? 'kickF' : 'swingHigh', landLag: 14, autoCancel: fa + 17, hits: kick ? [leg('foot', fa, fa + 5, 9, 5, 0.6, 40, 17)] : arm(fa, fa + 5, 9, 5, 0.6, 40, 17) });
  const ba = fr(7);
  add('bair', { name: 'Back Air', aerial: true, startup: ba, active: 4, recovery: fr(16), pose: 'kickB', landLag: 12, autoCancel: ba + 14, hits: [leg('foot2', ba, ba + 4, 11, 5.5, 0.75, 148, 17)] });
  const ua = fr(6);
  add('uair', { name: 'Up Air', aerial: true, startup: ua, active: 5, recovery: fr(16), pose: kick ? 'kickU' : 'upSwing', landLag: 11, autoCancel: ua + 14, hits: kick ? [leg('foot', ua, ua + 5, 8, 4.5, 0.6, 88, 17)] : arm(ua, ua + 5, 8, 4.5, 0.6, 88, 17) });
  const dA = fr(12);
  add('dair', { name: 'Down Air', aerial: true, startup: dA, active: 6, recovery: fr(20), pose: 'stomp', landLag: 20, autoCancel: dA + 22, hits: [leg('foot', dA, dA + 3, 11, 5.5, 0.6, -62, 16), leg('foot', dA + 3, dA + 6, 7, 4, 0.4, 70, 15)].concat(wp ? [leg('foot2', dA, dA + 6, 7, 4, 0.4, 70, 14)] : []) });
  // ---- grab + pummel
  const gr = fr(7);
  add('grab', { name: 'Grab', ground: true, startup: gr, active: 3, recovery: fr(22), pose: 'grab', hits: [H({ bone: 'hand', from: gr, to: gr + 3, r: 17 * k.rg, grab: true, dmg: 0 }), H({ bone: 'body', ox: 28, oy: -44, from: gr, to: gr + 3, r: 16, grab: true, dmg: 0 })] });
  add('pummel', { name: 'Pummel', startup: 2, active: 1, recovery: 12, pose: 'pummel', hits: [] });
  return m;
}

export const defaultThrows = (pw = 1): Throws => ({
  f: { dmg: 8 * pw, bkb: 6, ks: 0.65, ang: 38 },
  b: { dmg: 9 * pw, bkb: 6.5, ks: 0.7, ang: 145 },
  u: { dmg: 7 * pw, bkb: 5.5, ks: 0.55, ang: 88 },
  d: { dmg: 6 * pw, bkb: 4.5, ks: 0.4, ang: 72 },
});
