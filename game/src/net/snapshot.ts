// Host-authoritative state sync. The host simulates; the guest applies snapshots
// to a shadow Game and renders it. Compact plain-JSON snapshots (~2-5 KB).
import type { Game, Particle } from '../engine/game';
import type { Fighter } from '../engine/fighter';
import type { Item, Projectile } from '../engine/types';
import type { Pose, Skel } from '../engine/pose';
import { ROSTER } from '../engine/characters';

type V2 = { x: number; y: number };
const r2 = (n: number) => Math.round(n * 100) / 100;
const sk = (s: Skel): number[] => [s.hip, s.neck, s.head, s.sF, s.eF, s.hF, s.sB, s.eB, s.hB, s.kF, s.fF, s.kB, s.fB, s.hipF, s.hipB, s.propBase, s.propTip, s.propMid]
  .flatMap((p: V2) => [r2(p.x), r2(p.y)]);
const pose = (p: Pose): number[] => [r2(p.hipY), r2(p.lean), r2(p.head), r2(p.aF[0]), r2(p.aF[1]), r2(p.aB[0]), r2(p.aB[1]), r2(p.lF[0]), r2(p.lF[1]), r2(p.lB[0]), r2(p.lB[1]), r2(p.rot), p.free ? 1 : 0];

export interface Snap {
  t: number; cd: number; ov: boolean; wn: number; et: number; sd: boolean;
  ann: [string, number]; fl: [string, number]; sh: number; zp: number;
  fs: ReturnType<typeof snapFighter>[];
  ps: ReturnType<typeof snapProj>[];
  it: ReturnType<typeof snapItem>[];
  pt: ReturnType<typeof snapParticle>[];
  pl: number[][]; hz: unknown[]; wr: unknown[]; wd: unknown;
  snd: [string, number][];
}

function snapFighter(f: Fighter) {
  return {
    x: r2(f.x), y: r2(f.y), vx: r2(f.vx), vy: r2(f.vy), fa: f.facing, st: f.state, sf: f.sf, t: f.t,
    mv: f.move ? f.moveKey : '', mf: f.mf, pc: r2(f.percent), sk: f.stocks, ko: f.kos, fa2: f.falls, dd: r2(f.dmgDealt),
    sh: r2(f.shield), pa: f.parryT, iv: f.invuln, hs: f.hitstop, fl: f.flash, ht: f.hideT,
    ar: f.armorT, bt: f.buffT, rt: f.reflectT, ct: f.comboT, ch: f.charge, ga: f.gauge, gt: f.gaugeT, sg: f.surge, spd: f.speedT, star: f.starT,
    sx: r2(f.sx), sy: r2(f.sy), gr: f.grounded, al: f.alive, bl: f.blinkT, dm: r2(f.dmgMul), hl: f.helpless,
    ci: ROSTER.indexOf(f.char), bc: f.baseChar ? ROSTER.indexOf(f.baseChar) : -1, mt: f.morphT, // God's morph
    pb: f.possessedBy, ppt: f.possessT, dt: f.doomT, bo: f.boulderT, // DLC: possession / black fog / boulder
    po: pose(f.pose), skel: sk(f.skel), tc: f.trailCol,
    tr: f.trail.slice(-10).map((p) => [r2(p.bx), r2(p.by), r2(p.tx), r2(p.ty), p.age]),
  };
}
function snapProj(p: Projectile) {
  return {
    id: p.id, k: p.kind, ow: p.owner, x: r2(p.x), y: r2(p.y), vx: r2(p.vx), vy: r2(p.vy), r: p.r, sc: p.scale,
    c1: p.col, c2: p.col2, fc: p.face, ag: p.age, lf: p.life, ar: p.armed, hp: p.hp, da: p.data,
  };
}
function snapItem(it: Item) {
  return { id: it.id, k: it.kind, x: r2(it.x), y: r2(it.y), ag: it.age, gr: it.grounded ? 1 : 0 };
}
function snapParticle(p: Particle) {
  const base = { k: p.k, x: r2(p.x), y: r2(p.y), vx: r2(p.vx), vy: r2(p.vy), l: p.life, m: p.max, s: r2(p.size), c: p.col, g: p.grav, ro: r2(p.rot) };
  if (p.k === 'bolt' && p.pts) return { ...base, pts: p.pts.map(r2) };
  if (p.k === 'ghost' && p.snap) return { ...base, gf: p.snap.f.idx, gs: sk(p.snap.sk), gfa: p.snap.facing };
  return base;
}

export function takeSnap(g: Game, snd: [string, number][]): Snap {
  return {
    t: g.time, cd: g.countdown, ov: g.over, wn: g.winner, et: g.endT, sd: g.suddenDeath,
    ann: [g.announce.text, g.announce.t], fl: [g.flashCol, r2(g.flashA)], sh: r2(g.shakeAmt), zp: r2(g.zoomPunch),
    fs: g.fighters.map(snapFighter), ps: g.projs.map(snapProj), it: g.items.map(snapItem), pt: g.particles.map(snapParticle),
    pl: g.stage.plats.map((p) => [r2(p.x), r2(p.y), p.active ? 1 : 0, r2(p.crumbleT)]),
    hz: g.stage.hazards, wr: g.stage.warn, wd: g.stage.wind, snd,
  };
}

type V2Key = 'hip' | 'neck' | 'head' | 'sF' | 'eF' | 'hF' | 'sB' | 'eB' | 'hB' | 'kF' | 'fF' | 'kB' | 'fB' | 'hipF' | 'hipB' | 'propBase' | 'propTip' | 'propMid';
const SK_KEYS: V2Key[] = ['hip', 'neck', 'head', 'sF', 'eF', 'hF', 'sB', 'eB', 'hB', 'kF', 'fF', 'kB', 'fB', 'hipF', 'hipB', 'propBase', 'propTip', 'propMid'];

/** Apply a snapshot onto the guest's shadow game. `smooth` lerps positions for fluid motion. */
export function applySnap(g: Game, s: Snap, smooth = 0.55) {
  g.time = s.t; g.countdown = s.cd; g.over = s.ov; g.winner = s.wn; g.endT = s.et; g.suddenDeath = s.sd;
  g.announce = { text: s.ann[0], t: s.ann[1] }; g.flashCol = s.fl[0]; g.flashA = s.fl[1]; g.shakeAmt = s.sh; g.zoomPunch = s.zp;
  s.fs.forEach((d, i) => {
    const f = g.fighters[i]; if (!f) return;
    // smooth world position toward the authoritative value
    f.x += (d.x - f.x) * smooth; f.y += (d.y - f.y) * smooth;
    if (Math.abs(d.x - f.x) > 220 || Math.abs(d.y - f.y) > 220) { f.x = d.x; f.y = d.y; } // teleport / respawn: snap
    f.vx = d.vx; f.vy = d.vy; f.facing = d.fa as 1 | -1; f.state = d.st as Fighter['state']; f.sf = d.sf; f.t = d.t;
    // God's Smash morph: follow the host's current form so the guest draws the right rig + moves.
    if (d.ci !== undefined && ROSTER[d.ci]) f.char = ROSTER[d.ci];
    f.baseChar = d.bc !== undefined && d.bc >= 0 ? ROSTER[d.bc] ?? null : null; f.morphT = d.mt ?? 0;
    f.possessedBy = d.pb ?? -1; f.possessT = d.ppt ?? 0; f.doomT = d.dt ?? 0; f.boulderT = d.bo ?? 0; // DLC states
    f.moveKey = d.mv; f.move = d.mv ? f.char.moves[d.mv] ?? null : null; f.mf = d.mf;
    f.percent = d.pc; f.stocks = d.sk; f.kos = d.ko; f.falls = d.fa2; f.dmgDealt = d.dd;
    f.shield = d.sh; f.parryT = d.pa; f.invuln = d.iv; f.hitstop = d.hs; f.flash = d.fl; f.hideT = d.ht;
    f.armorT = d.ar; f.buffT = d.bt; f.reflectT = d.rt; f.comboT = d.ct; f.charge = d.ch; f.gauge = d.ga; f.gaugeT = d.gt; f.surge = d.sg; f.speedT = d.spd; f.starT = d.star;
    f.sx = d.sx; f.sy = d.sy; f.grounded = d.gr; f.alive = d.al; f.blinkT = d.bl; f.dmgMul = d.dm; f.helpless = d.hl;
    const p = d.po;
    f.pose = { hipY: p[0], lean: p[1], head: p[2], aF: [p[3], p[4]], aB: [p[5], p[6]], lF: [p[7], p[8]], lB: [p[9], p[10]], rot: p[11], free: !!p[12] };
    const a = d.skel;
    SK_KEYS.forEach((k, j) => { const pt = f.skel[k] as V2; pt.x = a[j * 2]; pt.y = a[j * 2 + 1]; });
    f.skel.propAng = 0; f.skel.lean = f.pose.lean + f.pose.rot; f.skel.headA = f.skel.lean + f.pose.head; f.skel.fFa = 0; f.skel.fBa = 0;
    f.trailCol = d.tc; f.trail = d.tr.map((q) => ({ bx: q[0], by: q[1], tx: q[2], ty: q[3], age: q[4] }));
  });
  g.projs = s.ps.map((d) => ({
    id: d.id, kind: d.k, owner: d.ow, x: d.x, y: d.y, vx: d.vx, vy: d.vy, r: d.r, scale: d.sc,
    col: d.c1, col2: d.c2, face: d.fc as 1 | -1, age: d.ag, life: d.lf, armed: d.ar, hp: d.hp, data: d.da,
    dmg: 0, bkb: 0, ks: 0, ang: 0, grav: 0, fx: 'magic', pierce: false, rehit: 0, hitMap: {}, stop: 0,
    follow: false, solidDie: false, reflectable: false, heal: 0, pull: 0,
  })) as Projectile[];
  g.items = s.it.map((d) => ({ id: d.id, kind: d.k, x: d.x, y: d.y, vx: 0, vy: 0, age: d.ag, life: 900, grounded: !!d.gr, r: 15 })) as Item[];
  g.particles = s.pt.map((d) => {
    const p = { k: d.k, x: d.x, y: d.y, vx: d.vx, vy: d.vy, life: d.l, max: d.m, size: d.s, col: d.c, grav: d.g, rot: d.ro } as Particle;
    if ('pts' in d && d.pts) p.pts = d.pts as number[];
    if ('gf' in d && d.gs !== undefined) {
      const f = g.fighters[d.gf as number];
      if (f) {
        const gs = d.gs as number[]; const copy = { ...f.skel };
        SK_KEYS.forEach((k, j) => { copy[k] = { x: gs[j * 2], y: gs[j * 2 + 1] } as V2; });
        p.snap = { f, sk: copy as Skel, facing: d.gfa as number, pose: '' };
      }
    }
    return p;
  });
  s.pl.forEach((d, i) => { const p = g.stage.plats[i]; if (!p) return; p.x = d[0]; p.y = d[1]; p.active = !!d[2]; p.crumbleT = d[3]; });
  g.stage.hazards = s.hz as Game['stage']['hazards'];
  g.stage.warn = s.wr as Game['stage']['warn'];
  g.stage.wind = s.wd as Game['stage']['wind'];
}
