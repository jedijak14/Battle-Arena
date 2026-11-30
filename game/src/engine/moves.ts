// Move construction helpers. Normals are generated from a per-character "kit" so that each fighter
// gets a full moveset (jabs, tilts, smashes, aerials, grab) with its own speed, power, reach and animation style.
import type { Bone, FxKind, Hitbox, Move, Throws } from './types';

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
}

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
  const add = (key: string, mv: Move) => { m[key] = { trailCol: k.trailCol, sfx: mv.smash ? 'heavySwing' : 'swing', ...mv, ...(k.over?.[key] ?? {}) }; };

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
