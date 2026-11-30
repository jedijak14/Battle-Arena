// Thirteen stages ("rooms") with distinct layouts, backgrounds and interactive hazards.
import type { Game } from './game';
import type { StageHazardBox } from './types';
import { TAU, rgba } from './util';

export interface Solid { x: number; y: number; w: number; h: number }
export interface Plat {
  id: number; x: number; y: number; w: number; dx: number; dy: number;
  crumble?: boolean; active: boolean; crumbleT: number; respawnT: number; occ: boolean; moving?: boolean; style: 'stone' | 'metal' | 'leaf' | 'cloud' | 'neon';
}
export interface Ledge { x: number; y: number; side: -1 | 1; taken: number }
export type GroundStyle = 'ruins' | 'forge' | 'sky' | 'roof' | 'grove' | 'void' | 'rail' | 'basalt' | 'ice' | 'brass' | 'coral' | 'peak' | 'market';
export interface Theme { top: string; body: string; edge: string; plat: string; platTop: string; taper: number; ground?: GroundStyle }

export interface Stage {
  name: string; blurb: string; theme: Theme; track: number;
  blast: { l: number; r: number; t: number; b: number };
  solids: Solid[]; plats: Plat[]; ledges: Ledge[]; spawns: { x: number; y: number }[];
  respawn: { x: number; y: number };
  cam: { l: number; r: number; t: number; b: number };
  hazards: StageHazardBox[];
  warn: { x: number; y: number; w: number; h: number; col: string; a: number }[];
  wind: { x: number; dir: number; str: number; on: boolean } | null;
  update(g: Game, t: number): void;
  drawBg(c: CanvasRenderingContext2D, W: number, H: number, cx: number, cy: number, z: number, t: number, hq: boolean): void;
  drawDeco?(c: CanvasRenderingContext2D, t: number): void;
}
export interface StageDef { name: string; blurb: string; hazardNote: string; create(): Stage }

let pid = 1;
const plat = (x: number, y: number, w: number, style: Plat['style'] = 'stone', extra: Partial<Plat> = {}): Plat =>
  ({ id: pid++, x, y, w, dx: 0, dy: 0, active: true, crumbleT: 0, respawnT: 0, occ: false, style, ...extra });
const ledgesFor = (s: Solid): Ledge[] => [{ x: s.x, y: s.y, side: -1, taken: -1 }, { x: s.x + s.w, y: s.y, side: 1, taken: -1 }];
const grad = (c: CanvasRenderingContext2D, H: number, stops: [number, string][]) => {
  const g = c.createLinearGradient(0, 0, 0, H); stops.forEach(([o, col]) => g.addColorStop(o, col)); c.fillStyle = g;
};
// deterministic rng for decorations
function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const par = (cx: number, z: number, k: number) => -cx * z * k;

function base(o: Partial<Stage> & Pick<Stage, 'name' | 'blurb' | 'theme' | 'track' | 'solids' | 'plats' | 'drawBg'>): Stage {
  return {
    blast: { l: -1000, r: 1000, t: -820, b: 700 },
    ledges: o.solids.flatMap(ledgesFor), spawns: [{ x: -170, y: 0 }, { x: 170, y: 0 }, { x: -60, y: 0 }, { x: 60, y: 0 }],
    respawn: { x: 0, y: -330 }, cam: { l: -620, r: 620, t: -480, b: 300 }, hazards: [], warn: [], wind: null,
    update() { /* noop */ }, ...o,
  } as Stage;
}

// ------------------------------------------------------------------ 1. Aurelian Ruins
function ruins(): Stage {
  const rng = mulberry(11);
  const clouds = Array.from({ length: 7 }, () => ({ x: rng() * 2400 - 1200, y: rng() * 260 - 80, s: 0.6 + rng() * 1.0 }));
  const mover = plat(0, -250, 130, 'stone', { moving: true });
  return base({
    name: 'Aurelian Ruins', blurb: 'Sunrise over a toppled temple. A drifting stone slab hovers above the arena.',
    theme: { ground: 'ruins', top: '#7fb86a', body: '#9a7a62', edge: '#d8c0a0', plat: '#b99a7a', platTop: '#e6d2b0', taper: 150 }, track: 0,
    solids: [{ x: -340, y: 0, w: 680, h: 70 }],
    plats: [plat(-215, -130, 140), plat(215, -130, 140), mover],
    update(_g, t) { const nx = Math.sin(t / 150) * 120; mover.dx = nx - (mover.x); mover.x = nx; mover.dy = 0; },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#46509e'], [0.45, '#ff9a6b'], [1, '#ffd9a0']]); c.fillRect(0, 0, W, H);
      const sx = W * 0.62 + par(cx, 1, 0.03), sy = H * 0.4 - _cy * 0.02;
      const sg = c.createRadialGradient(sx, sy, 0, sx, sy, H * 0.55); sg.addColorStop(0, 'rgba(255,240,180,0.9)'); sg.addColorStop(0.3, 'rgba(255,190,120,0.35)'); sg.addColorStop(1, 'rgba(255,150,100,0)');
      c.fillStyle = sg; c.fillRect(0, 0, W, H);
      c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(sx, sy, H * 0.1, 0, TAU); c.fill();
      c.fillStyle = 'rgba(255,255,255,0.55)';
      for (const cl of clouds) { const x = ((cl.x + t * 0.15 * cl.s + par(cx, 1, 0.1) + 1200) % 2400 + 2400) % 2400 - 1200 + W / 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x + i * 34 * cl.s, H * 0.3 + cl.y + (i % 2) * 8, 60 * cl.s, 16 * cl.s, 0, 0, TAU); c.fill(); } }
      const col = (k: number, a: number, h: number, w: number, n: number, col: string) => { c.fillStyle = rgba(col, a); for (let i = -n; i < n; i++) { const x = W / 2 + par(cx, 1, k) + i * w * 2.2; c.fillRect(x, H * 0.85 - h - (i % 3) * 18, w * 0.6, h + 400); c.fillRect(x - 4, H * 0.85 - h - (i % 3) * 18 - 8, w * 0.6 + 8, 10); } };
      col(0.12, 0.35, 150, 40, 14, '#b05a8a'); col(0.25, 0.6, 110, 46, 14, '#6a3a78');
      if (hq) { c.fillStyle = 'rgba(255,230,160,0.08)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(sx - 20 + i * 14, sy); c.lineTo(sx - 380 + i * 160, H); c.lineTo(sx - 300 + i * 160, H); c.closePath(); c.fill(); } }
    },
    drawDeco(c) {
      c.fillStyle = '#c9ad8c'; c.strokeStyle = '#14101c'; c.lineWidth = 2.5;
      for (const x of [-300, 300]) { c.fillRect(x - 16, -70, 32, 70); c.strokeRect(x - 16, -70, 32, 70); c.fillRect(x - 22, -78, 44, 10); c.strokeRect(x - 22, -78, 44, 10); }
    },
  });
}

// ------------------------------------------------------------------ 2. Cinderforge Foundry
function foundry(): Stage {
  const geys = [-210, 0, 210];
  const s = base({
    name: 'Cinderforge Foundry', blurb: 'Lava geysers crack open and erupt through the forge floor. Watch the glowing fissures!',
    theme: { ground: 'forge', top: '#5a5a66', body: '#3a3440', edge: '#8a8a98', plat: '#4a4652', platTop: '#ff8a3a', taper: 60 }, track: 1,
    blast: { l: -1000, r: 1000, t: -820, b: 560 },
    solids: [{ x: -390, y: 0, w: 780, h: 80 }],
    plats: [plat(-250, -140, 120, 'metal'), plat(250, -140, 120, 'metal'), plat(0, -245, 110, 'metal')],
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#120508'], [0.6, '#4a1408'], [1, '#c8420a']]); c.fillRect(0, 0, W, H);
      for (let k = 0; k < 3; k++) {
        const gx = W * (0.2 + k * 0.3) + par(cx, 1, 0.1 + k * 0.05), gy = H * (0.4 + (k % 2) * 0.15), R = 80 + k * 30;
        c.save(); c.translate(gx, gy); c.rotate(t * 0.004 * (k % 2 ? -1 : 1)); c.fillStyle = 'rgba(30,10,10,0.8)'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.fill();
        for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.fillRect(-9, -R - 14, 18, 20); }
        c.fillStyle = '#4a1408'; c.beginPath(); c.arc(0, 0, R * 0.45, 0, TAU); c.fill(); c.restore();
      }
      c.strokeStyle = 'rgba(20,8,8,0.9)'; c.lineWidth = 5;
      for (let i = 0; i < 8; i++) { const x = W * i / 7 + par(cx, 1, 0.2); c.beginPath(); c.moveTo(x, 0); c.lineTo(x + Math.sin(t * 0.02 + i) * 6, H * 0.5); c.stroke(); }
      const lg = c.createLinearGradient(0, H * 0.7, 0, H); lg.addColorStop(0, 'rgba(255,120,30,0)'); lg.addColorStop(1, 'rgba(255,170,60,0.75)'); c.fillStyle = lg; c.fillRect(0, H * 0.7, W, H * 0.3);
      if (hq) for (let i = 0; i < 30; i++) { const x = (i * 97 + t * 0.4 * (1 + (i % 3))) % W, y = H - ((i * 53 + t * (0.8 + (i % 4) * 0.4)) % (H * 0.8)); c.fillStyle = `rgba(255,${150 + (i % 5) * 20},60,${0.8 - y / H * 0.5})`; c.fillRect(x, y, 2.5, 2.5); }
    },
    update(_g, t) {
      s.hazards = []; s.warn = [];
      geys.forEach((gx, i) => {
        const ph = (t + i * 140) % 520;
        if (ph >= 250 && ph < 340) s.warn.push({ x: gx - 26, y: -4, w: 52, h: 8, col: '#ff6a1a', a: 0.4 + 0.6 * Math.abs(Math.sin(ph * 0.3)) });
        else if (ph >= 340 && ph < 395) s.hazards.push({ id: 1000 + i, x: gx - 30, y: -270, w: 60, h: 270, dmg: 12, bkb: 7, ks: 0.7, ang: 82, col: '#ff7a1a' });
      });
    },
    drawDeco(c, t) {
      c.fillStyle = '#ff7a1a';
      geys.forEach((gx, i) => {
        const ph = (t + i * 140) % 520; const glow = ph >= 250 && ph < 395;
        c.fillStyle = glow ? '#ff9a3a' : '#7a2a10'; c.fillRect(gx - 22, -3, 44, 4);
        if (ph >= 340 && ph < 395) { const k = Math.min(1, (ph - 340) / 8) * (1 - Math.max(0, (ph - 385) / 10)); const g2 = c.createLinearGradient(0, 0, 0, -270 * k); g2.addColorStop(0, '#fff2a0'); g2.addColorStop(0.4, '#ffa030'); g2.addColorStop(1, 'rgba(255,60,10,0.0)'); c.fillStyle = g2; c.fillRect(gx - 24 * k, -270 * k, 48 * k, 270 * k); }
      });
    },
  });
  return s;
}

// ------------------------------------------------------------------ 3. Aether Drift
function aether(): Stage {
  const rng = mulberry(5);
  const isl = Array.from({ length: 6 }, () => ({ x: rng() * 2200 - 1100, y: rng() * 400, w: 80 + rng() * 120 }));
  const orbA = plat(-260, -90, 110, 'cloud', { moving: true }), orbB = plat(260, -90, 110, 'cloud', { moving: true });
  const s: Stage = base({
    name: 'Aether Drift', blurb: 'A tiny sky island with two orbiting cloud pads. Periodic crosswinds shove fighters around.',
    theme: { ground: 'sky', top: '#9be07a', body: '#8a6a52', edge: '#e0f0d0', plat: '#eaf6ff', platTop: '#ffffff', taper: 170 }, track: 2,
    blast: { l: -1150, r: 1150, t: -900, b: 800 },
    solids: [{ x: -200, y: 0, w: 400, h: 50 }],
    plats: [orbA, orbB, plat(0, -230, 110, 'cloud')],
    spawns: [{ x: -110, y: 0 }, { x: 110, y: 0 }, { x: -40, y: 0 }, { x: 40, y: 0 }],
    cam: { l: -700, r: 700, t: -520, b: 380 },
    update(_g, t) {
      const nx = Math.cos(t / 200) * 250, ny = -110 + Math.sin(t / 200) * 70;
      orbA.dx = nx - orbA.x; orbA.dy = ny - orbA.y; orbA.x = nx; orbA.y = ny;
      const mx = -Math.cos(t / 200) * 250, my = -110 - Math.sin(t / 200) * 70;
      orbB.dx = mx - orbB.x; orbB.dy = my - orbB.y; orbB.x = mx; orbB.y = my;
      const ph = t % 720;
      if (ph > 420 && ph < 640) s.wind = { x: 0, dir: Math.floor(t / 720) % 2 ? 1 : -1, str: 0.16, on: true };
      else s.wind = ph > 360 && ph <= 420 ? { x: 0, dir: Math.floor(t / 720) % 2 ? 1 : -1, str: 0, on: false } : null;
    },
    drawBg(c, W, H, cx, cy, _z, t, hq) {
      grad(c, H, [[0, '#4aa8f0'], [0.7, '#bfe6ff'], [1, '#f2fbff']]); c.fillRect(0, 0, W, H);
      for (const i of isl) { const x = W / 2 + i.x + par(cx, 1, 0.15), y = H * 0.5 + i.y - cy * 0.05; c.fillStyle = 'rgba(120,170,220,0.45)'; c.beginPath(); c.ellipse(x, y, i.w, 14, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(x - i.w, y); c.lineTo(x, y + i.w * 0.6); c.lineTo(x + i.w, y); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,0.8)';
      for (let k = 0; k < 9; k++) { const x = ((k * 330 + t * (0.25 + (k % 3) * 0.12) + par(cx, 1, 0.1 + (k % 3) * 0.08)) % (W + 600)) - 300, y = H * (0.15 + (k * 0.09) % 0.7); for (let i = 0; i < 3; i++) { c.beginPath(); c.ellipse(x + i * 42, y + (i % 2) * 9, 60, 20, 0, 0, TAU); c.fill(); } }
      if (s.wind?.on && hq) { c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2; for (let i = 0; i < 18; i++) { const y = (i * 61 + 20) % H, x = (((t * 22 * s.wind.dir + i * 211) % (W + 200)) + W + 200) % (W + 200) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 70 * s.wind.dir, y); c.stroke(); } }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 4. Voltage Rooftop
function voltage(): Stage {
  const rng = mulberry(77);
  const bld = (n: number, minH: number) => Array.from({ length: n }, (_, i) => ({ x: i * 90 - 700, w: 60 + rng() * 60, h: minH + rng() * 260, hue: rng() > 0.5 ? '#ff2fa8' : '#2fe8ff', ph: rng() * 6 }));
  const far = bld(24, 120), near = bld(20, 90);
  const cols = [-340, -170, 0, 170, 340];
  const s: Stage = base({
    name: 'Voltage Rooftop', blurb: 'Neon skyline rooftop. Springpad in the middle; lightning strikes telegraphed in red.',
    theme: { ground: 'roof', top: '#3c3a52', body: '#232136', edge: '#2fe8ff', plat: '#2a2842', platTop: '#ff2fa8', taper: 0 }, track: 3,
    blast: { l: -1050, r: 1050, t: -840, b: 640 },
    solids: [{ x: -430, y: 0, w: 860, h: 110 }],
    plats: [plat(-290, -125, 120, 'neon'), plat(290, -125, 120, 'neon'), plat(0, -215, 170, 'neon')],
    cam: { l: -660, r: 660, t: -480, b: 300 },
    update(g, t) {
      s.hazards = []; s.warn = [];
      const cyc = 400, idx = Math.floor(t / cyc), ph = t % cyc, cx = cols[Math.abs((idx * 7 + 3) % 5)];
      if (ph >= 250 && ph < 320) s.warn.push({ x: cx - 24, y: -700, w: 48, h: 704, col: '#ff3a3a', a: 0.15 + 0.35 * Math.abs(Math.sin(ph * 0.35)) });
      if (ph >= 320 && ph < 334) { s.hazards.push({ id: 2000 + idx, x: cx - 26, y: -700, w: 52, h: 704, dmg: 11, bkb: 7, ks: 0.75, ang: 70, col: '#fffbb0' }); if (ph === 320) { g.snd('thunder'); g.shake(6); g.flash('#ffffff', 0.5); } }
      // bounce pad
      for (const f of g.fighters) {
        if (f.alive && f.grounded && f.y === 0 && Math.abs(f.x) < 44 && f.state !== 'shield' && f.state !== 'hitstun') { f.vy = -18.5; f.grounded = false; f.jumpsLeft = Math.max(f.jumpsLeft, 1); f.sy = 0.6; f.sx = 1.3; g.snd('bounce'); g.ring(f.x, 0, '#2fe8ff', 50); }
      }
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#07061c'], [0.6, '#2a0f4a'], [1, '#6a1a6a']]); c.fillRect(0, 0, W, H);
      c.fillStyle = '#fdf6e0'; c.beginPath(); c.arc(W * 0.8 + par(cx, 1, 0.02), H * 0.2, H * 0.06, 0, TAU); c.fill();
      for (const [arr, k, dark, base] of [[far, 0.1, '#150a2c', 0.62], [near, 0.25, '#0c0618', 0.78]] as [typeof far, number, string, number][]) {
        for (const b of arr) {
          const x = W / 2 + b.x * 1.3 + par(cx, 1, k), y = H * base + 0;
          c.fillStyle = dark; c.fillRect(x, y - b.h, b.w, b.h + H);
          c.fillStyle = b.hue; c.globalAlpha = 0.6; c.fillRect(x, y - b.h, b.w, 3); c.globalAlpha = 1;
          for (let wy = 14; wy < b.h - 6; wy += 20) for (let wx = 8; wx < b.w - 8; wx += 16) { if (Math.sin(wx * 3.1 + wy * 1.7 + b.ph + (t * 0.002) * (wy % 3)) > 0.1) { c.fillStyle = (wx + wy) % 3 ? 'rgba(255,230,140,0.7)' : rgba(b.hue, 0.8); c.fillRect(x + wx, y - b.h + wy, 6, 8); } }
        }
      }
      if (hq) { c.strokeStyle = 'rgba(180,200,255,0.25)'; c.lineWidth = 1; c.beginPath(); for (let i = 0; i < 80; i++) { const x = (i * 83 + t * 3) % W, y = (i * 47 + t * 18) % H; c.moveTo(x, y); c.lineTo(x - 3, y + 14); } c.stroke(); }
    },
    drawDeco(c, t) {
      c.fillStyle = '#2fe8ff'; c.fillRect(-430, -3, 860, 3);
      c.fillStyle = '#ff2fa8'; c.fillRect(-44, -7, 88, 7); c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) c.fillRect(-36 + i * 22 + (Math.floor(t / 8) % 2) * 3, -5, 8, 3);
      for (const x of cols) { c.fillStyle = '#4a4668'; c.fillRect(x - 3, 0, 6, 90); }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 5. Moonlit Grove
function grove(): Stage {
  const rng = mulberry(31);
  const trees = (n: number) => Array.from({ length: n }, (_, i) => ({ x: i * 150 - 900 + rng() * 60, h: 220 + rng() * 240, w: 24 + rng() * 22 }));
  const t1 = trees(14), t2 = trees(12);
  const flies = Array.from({ length: 24 }, () => ({ x: rng() * 1600, y: rng() * 700, p: rng() * 6 }));
  return base({
    name: 'Moonlit Grove', blurb: 'Glowing leaf platforms crumble if you stand on them too long, then regrow.',
    theme: { ground: 'grove', top: '#4aa86a', body: '#4a3a2a', edge: '#b8ffb0', plat: '#2f8a4a', platTop: '#8affa8', taper: 90 }, track: 4,
    solids: [{ x: -320, y: 0, w: 640, h: 80 }],
    plats: [plat(-200, -125, 120, 'leaf', { crumble: true }), plat(200, -125, 120, 'leaf', { crumble: true }), plat(0, -240, 130, 'leaf', { crumble: true })],
    update(_g) {
      for (const p of this.plats) {
        if (!p.crumble) continue;
        if (p.active) { if (p.occ) p.crumbleT++; else p.crumbleT = Math.max(0, p.crumbleT - 0.5); if (p.crumbleT > 50) { p.active = false; p.respawnT = 280; p.crumbleT = 0; } }
        else { p.respawnT--; if (p.respawnT <= 0) { p.active = true; p.crumbleT = 0; } }
        p.occ = false;
      }
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#050c1c'], [0.55, '#10304a'], [1, '#1a5a4a']]); c.fillRect(0, 0, W, H);
      const mx = W * 0.3 + par(cx, 1, 0.03), my = H * 0.25;
      const mg = c.createRadialGradient(mx, my, 0, mx, my, H * 0.5); mg.addColorStop(0, 'rgba(200,230,255,0.5)'); mg.addColorStop(1, 'rgba(200,230,255,0)'); c.fillStyle = mg; c.fillRect(0, 0, W, H);
      c.fillStyle = '#e6f2ff'; c.beginPath(); c.arc(mx, my, H * 0.07, 0, TAU); c.fill();
      for (const [arr, k, col, by] of [[t1, 0.12, '#0b2a3a', 0.9], [t2, 0.3, '#06161f', 1.0]] as [typeof t1, number, string, number][]) {
        c.fillStyle = col;
        for (const t of arr) { const x = W / 2 + t.x * 1.2 + par(cx, 1, k), y = H * by; c.fillRect(x, y - t.h, t.w, t.h); c.beginPath(); c.arc(x + t.w / 2, y - t.h, t.w * 2.6, 0, TAU); c.fill(); }
      }
      if (hq) for (const f of flies) { const x = (f.x + Math.sin(t * 0.01 + f.p) * 40 + par(cx, 1, 0.2) + 4000) % (W + 200), y = f.y % H + Math.cos(t * 0.013 + f.p) * 30; c.fillStyle = `rgba(200,255,140,${0.4 + 0.5 * Math.sin(t * 0.05 + f.p)})`; c.beginPath(); c.arc(x, y, 2.4, 0, TAU); c.fill(); }
      c.fillStyle = 'rgba(150,220,200,0.07)'; c.fillRect(0, H * 0.75, W, H * 0.25);
    },
  });
}

// ------------------------------------------------------------------ 6. Omega Void
function voidStage(): Stage {
  const rng = mulberry(3);
  const stars = Array.from({ length: 140 }, () => ({ x: rng(), y: rng(), s: rng() * 2 + 0.4, p: rng() * 6 }));
  return base({
    name: 'Omega Void', blurb: 'A flat, hazard-free battlefield at the edge of reality. Pure fundamentals.',
    theme: { ground: 'void', top: '#c9c3e8', body: '#2a2250', edge: '#e8e2ff', plat: '#3a3070', platTop: '#b0a8ff', taper: 120 }, track: 5,
    solids: [{ x: -380, y: 0, w: 760, h: 60 }], plats: [],
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#06030f'], [0.6, '#1d0e48'], [1, '#42186a']]); c.fillRect(0, 0, W, H);
      for (const [x, y, r, col] of [[0.25, 0.4, 0.4, 'rgba(120,60,220,0.28)'], [0.75, 0.6, 0.35, 'rgba(40,120,220,0.22)']] as [number, number, number, string][]) { const g = c.createRadialGradient(W * x, H * y, 0, W * x, H * y, H * r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }
      for (const s of stars) { c.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * Math.abs(Math.sin(t * 0.02 + s.p))})`; c.fillRect(((s.x * W + par(cx, 1, s.s * 0.06)) % W + W) % W, s.y * H, s.s, s.s); }
      if (hq) { c.strokeStyle = 'rgba(160,120,255,0.18)'; c.lineWidth = 1; const hy = H * 0.82; for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(W / 2 + i * 40 + par(cx, 1, 0.3), hy); c.lineTo(W / 2 + i * 200 + par(cx, 1, 0.3), H); c.stroke(); } for (let j = 0; j < 6; j++) { const y = hy + Math.pow(j / 6, 2) * (H - hy) + ((t * 0.3) % 20) * (j / 6); c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } }
    },
  });
}

// ------------------------------------------------------------------ 7. Skyrail Crossing
function skyrail(): Stage {
  const rng = mulberry(23);
  const peaks = Array.from({ length: 12 }, (_, i) => ({ x: i * 200 - 1200, h: 160 + rng() * 240, w: 150 + rng() * 120 }));
  const gondola = plat(0, -150, 150, 'metal', { moving: true });
  // pure function of t so the online guest can draw it without running update()
  const trainAt = (t: number) => {
    const cyc = 620, idx = Math.floor(t / cyc), ph = t % cyc, dir = idx % 2 ? -1 : 1;
    if (ph < 370 || ph >= 470) return null;
    const k = (ph - 370) / 100;
    return { x: dir > 0 ? -1350 + k * 2700 : 1350 - k * 2700, dir };
  };
  const s: Stage = base({
    name: 'Skyrail Crossing', blurb: 'Two cable towers over a mountain pass. Ride the gondola — and mind the express train.',
    theme: { ground: 'rail', top: '#8a9ab0', body: '#4a5468', edge: '#c8d8e8', plat: '#5a6478', platTop: '#ffd23a', taper: 90 }, track: 2,
    blast: { l: -1100, r: 1100, t: -860, b: 700 },
    solids: [{ x: -430, y: -40, w: 210, h: 120 }, { x: 220, y: -40, w: 210, h: 120 }],
    plats: [gondola, plat(0, -300, 110, 'neon')],
    spawns: [{ x: -325, y: -40 }, { x: 325, y: -40 }, { x: -280, y: -40 }, { x: 280, y: -40 }],
    cam: { l: -680, r: 680, t: -520, b: 320 },
    update(_g, t) {
      const nx = Math.sin(t / 170) * 250; gondola.dx = nx - gondola.x; gondola.x = nx; gondola.dy = 0;
      s.hazards = []; s.warn = [];
      const cyc = 620, idx = Math.floor(t / cyc), ph = t % cyc, dir = idx % 2 ? -1 : 1;
      if (ph >= 300 && ph < 370) s.warn.push({ x: dir > 0 ? -430 : 220, y: -34, w: 210, h: 10, col: '#ff3a3a', a: 0.3 + 0.6 * Math.abs(Math.sin(ph * 0.4)) });
      const tr = trainAt(t);
      if (tr) s.hazards.push({ id: 3000 + idx, x: tr.x - 150, y: -18, w: 300, h: 110, dmg: 14, bkb: 8, ks: 0.9, ang: 52, col: '#c8d8e8' });
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#2a3a6a'], [0.5, '#7a6a9a'], [1, '#e8a87a']]); c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,240,200,0.9)'; c.beginPath(); c.arc(W * 0.72 + par(cx, 1, 0.02), H * 0.3, H * 0.07, 0, TAU); c.fill();
      for (const [k, col, by] of [[0.1, '#3a4a7a', 0.72], [0.22, '#2a3458', 0.86]] as [number, string, number][]) {
        c.fillStyle = col;
        for (const p of peaks) { const x = W / 2 + p.x + par(cx, 1, k), y = H * by; c.beginPath(); c.moveTo(x - p.w, y + 300); c.lineTo(x, y - p.h); c.lineTo(x + p.w, y + 300); c.closePath(); c.fill(); c.fillStyle = 'rgba(255,255,255,0.25)'; c.beginPath(); c.moveTo(x - p.w * 0.2, y - p.h * 0.62); c.lineTo(x, y - p.h); c.lineTo(x + p.w * 0.2, y - p.h * 0.62); c.closePath(); c.fill(); c.fillStyle = col; }
      }
      c.strokeStyle = 'rgba(20,24,40,0.6)'; c.lineWidth = 3;
      c.beginPath(); c.moveTo(0, H * 0.5 + par(cx, 1, 0.05)); c.quadraticCurveTo(W / 2, H * 0.62, W, H * 0.5); c.stroke();
      if (hq) { c.fillStyle = 'rgba(255,255,255,0.5)'; for (let i = 0; i < 20; i++) { const x = (i * 137 + t * 0.6) % W, y = (i * 71 + t * 0.2) % (H * 0.6); c.fillRect(x, y, 2, 2); } }
    },
    drawDeco(c, t) {
      // rail line across the gap
      c.fillStyle = '#2a2e3e'; c.fillRect(-430, 86, 860, 8); c.fillStyle = '#5a6478'; for (let x = -420; x < 430; x += 34) c.fillRect(x, 80, 6, 14);
      // cable + gondola arm
      c.strokeStyle = '#16121f'; c.lineWidth = 3; c.beginPath(); c.moveTo(-430, -330); c.quadraticCurveTo(0, -260, 430, -330); c.stroke();
      const gx = Math.sin(t / 170) * 250;
      c.beginPath(); c.moveTo(gx, -292 + Math.abs(gx) * 0.06); c.lineTo(gx, -150); c.stroke();
      // train
      const tr = trainAt(t);
      if (tr) {
        const tx = tr.x, dir = tr.dir;
        c.save(); c.translate(tx, 0); c.scale(dir, 1);
        c.fillStyle = '#c8d8e8'; c.strokeStyle = '#16121f'; c.lineWidth = 3;
        c.beginPath(); c.roundRect(-150, -14, 300, 96, 10); c.fill(); c.stroke();
        c.fillStyle = '#ff3a55'; c.fillRect(-150, 30, 300, 12);
        c.fillStyle = '#2a3458'; for (let i = 0; i < 5; i++) { c.beginPath(); c.roundRect(-126 + i * 54, -2, 38, 26, 5); c.fill(); }
        c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(140, 52, 8, 0, TAU); c.fill();
        c.restore();
      }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 8. Volcanic Core
function volcanic(): Stage {
  const rng = mulberry(57);
  const emb = Array.from({ length: 26 }, () => ({ x: rng() * 1800, y: rng() * 700, p: rng() * 6 }));
  const lavaAt = (t: number) => 320 - 360 * Math.pow(0.5 + 0.5 * Math.sin((t / 900) * TAU - Math.PI / 2), 1.6);
  const s: Stage = base({
    name: 'Volcanic Core', blurb: 'A caldera arena where the lava tide rises and falls. Keep to the high platforms when it surges.',
    theme: { ground: 'basalt', top: '#6a4a3a', body: '#3a2420', edge: '#ff8a3a', plat: '#4a3028', platTop: '#ffb347', taper: 70 }, track: 1,
    blast: { l: -1050, r: 1050, t: -880, b: 760 },
    solids: [{ x: -270, y: -60, w: 540, h: 90 }],
    plats: [plat(-210, -200, 120, 'metal'), plat(210, -200, 120, 'metal'), plat(0, -310, 110, 'metal')],
    spawns: [{ x: -160, y: -60 }, { x: 160, y: -60 }, { x: -60, y: -60 }, { x: 60, y: -60 }],
    cam: { l: -640, r: 640, t: -560, b: 340 },
    update(_g, t) {
      const lavaY = lavaAt(t); // 320 (low) .. -40 (surge)
      s.hazards = [{ id: 4000, x: -1100, y: lavaY, w: 2200, h: 900, dmg: 10, bkb: 7, ks: 0.8, ang: 84, col: '#ff7a1a' }];
      s.warn = lavaY < 60 ? [{ x: -270, y: -64, w: 540, h: 8, col: '#ff3a1a', a: 0.3 + 0.5 * Math.abs(Math.sin(t * 0.3)) }] : [];
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#1a0a0a'], [0.55, '#4a1408'], [1, '#8a2a0a']]); c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a1008';
      for (let i = 0; i < 7; i++) { const x = W * i / 6 + par(cx, 1, 0.12), h = 120 + (i % 3) * 70; c.beginPath(); c.moveTo(x - 130, H); c.lineTo(x, H * 0.4 - h); c.lineTo(x + 130, H); c.closePath(); c.fill(); }
      const lg = c.createRadialGradient(W / 2, H * 1.05, 0, W / 2, H * 1.05, H * 0.9); lg.addColorStop(0, 'rgba(255,150,40,0.8)'); lg.addColorStop(1, 'rgba(255,80,10,0)'); c.fillStyle = lg; c.fillRect(0, 0, W, H);
      if (hq) for (const e of emb) { const x = (e.x + Math.sin(t * 0.01 + e.p) * 30 + par(cx, 1, 0.2) + 4000) % (W + 100), y = H - ((e.y + t * (0.5 + (e.p % 1))) % (H + 100)); c.fillStyle = `rgba(255,${140 + (e.p * 20) % 80},50,${0.5 + 0.4 * Math.sin(t * 0.05 + e.p)})`; c.fillRect(x, y, 2.5, 2.5); }
    },
    drawDeco(c, t) {
      const lavaY = lavaAt(t);
      const g = c.createLinearGradient(0, lavaY, 0, lavaY + 300); g.addColorStop(0, '#ffd23a'); g.addColorStop(0.15, '#ff8a1f'); g.addColorStop(1, '#a82a08');
      c.fillStyle = g; c.fillRect(-1100, lavaY, 2200, 900);
      c.fillStyle = 'rgba(255,240,160,0.85)';
      for (let i = 0; i < 14; i++) { const x = -1000 + i * 150 + Math.sin(t * 0.03 + i) * 20; c.beginPath(); c.ellipse(x, lavaY + 4, 40, 6, 0, 0, TAU); c.fill(); }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 9. Frostspire Summit
function frostspire(): Stage {
  const rng = mulberry(83);
  const spires = Array.from({ length: 10 }, (_, i) => ({ x: i * 240 - 1200, h: 200 + rng() * 260, w: 60 + rng() * 70 }));
  const snow = Array.from({ length: 60 }, () => ({ x: rng() * 1600, y: rng() * 900, p: rng() * 6 }));
  const slider = plat(0, -250, 120, 'cloud', { moving: true });
  const s: Stage = base({
    name: 'Frostspire Summit', blurb: 'Aurora-lit ice spires. Snow platforms crumble, and blizzard gusts sweep the summit.',
    theme: { ground: 'ice', top: '#bfe8ff', body: '#5a7a9a', edge: '#e8f8ff', plat: '#a8d8f0', platTop: '#ffffff', taper: 130 }, track: 4,
    blast: { l: -1080, r: 1080, t: -880, b: 740 },
    solids: [{ x: -310, y: 0, w: 620, h: 75 }],
    plats: [plat(-200, -130, 120, 'cloud', { crumble: true }), plat(200, -130, 120, 'cloud', { crumble: true }), slider],
    cam: { l: -660, r: 660, t: -540, b: 320 },
    update(_g, t) {
      const nx = Math.sin(t / 140) * 180; slider.dx = nx - slider.x; slider.x = nx; slider.dy = 0;
      for (const p of s.plats) {
        if (!p.crumble) continue;
        if (p.active) { if (p.occ) p.crumbleT++; else p.crumbleT = Math.max(0, p.crumbleT - 0.5); if (p.crumbleT > 55) { p.active = false; p.respawnT = 260; p.crumbleT = 0; } }
        else { p.respawnT--; if (p.respawnT <= 0) { p.active = true; p.crumbleT = 0; } }
        p.occ = false;
      }
      const ph = t % 800, dir = Math.floor(t / 800) % 2 ? 1 : -1;
      if (ph > 480 && ph < 700) s.wind = { x: 0, dir, str: 0.22, on: true };
      else s.wind = ph > 420 && ph <= 480 ? { x: 0, dir, str: 0, on: false } : null;
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#060a24'], [0.5, '#10204a'], [1, '#1a3a5a']]); c.fillRect(0, 0, W, H);
      // aurora
      if (hq) for (let b = 0; b < 3; b++) {
        c.save(); c.globalAlpha = 0.16; const g = c.createLinearGradient(0, 0, 0, H * 0.5);
        g.addColorStop(0, 'rgba(80,255,180,0)'); g.addColorStop(0.5, b % 2 ? 'rgba(120,180,255,0.8)' : 'rgba(80,255,180,0.8)'); g.addColorStop(1, 'rgba(80,255,180,0)');
        c.fillStyle = g; c.beginPath(); c.moveTo(0, H * 0.1);
        for (let x = 0; x <= W; x += 40) c.lineTo(x, H * (0.16 + b * 0.06) + Math.sin(x * 0.008 + t * 0.01 + b) * 30);
        c.lineTo(W, H * 0.5); c.lineTo(0, H * 0.5); c.closePath(); c.fill(); c.restore();
      }
      c.fillStyle = '#e8f4ff'; c.beginPath(); c.arc(W * 0.24 + par(cx, 1, 0.02), H * 0.2, H * 0.05, 0, TAU); c.fill();
      for (const [k, col, by] of [[0.12, '#1a2a4a', 0.8], [0.26, '#0e1830', 0.95]] as [number, string, number][]) {
        c.fillStyle = col;
        for (const p of spires) { const x = W / 2 + p.x + par(cx, 1, k), y = H * by; c.beginPath(); c.moveTo(x - p.w, y + 300); c.lineTo(x - p.w * 0.2, y - p.h); c.lineTo(x + p.w * 0.15, y - p.h * 0.8); c.lineTo(x + p.w, y + 300); c.closePath(); c.fill(); }
      }
      if (hq) { c.fillStyle = 'rgba(255,255,255,0.8)'; for (const f of snow) { const x = (f.x + t * (0.6 + (f.p % 1)) + par(cx, 1, 0.15) + 4000) % (W + 60) - 30, y = (f.y + t * (1 + (f.p % 1) * 0.8)) % (H + 40) - 20; c.beginPath(); c.arc(x, y, 1.6 + (f.p % 1), 0, TAU); c.fill(); } }
      if (s.wind?.on && hq) { c.strokeStyle = 'rgba(220,240,255,0.6)'; c.lineWidth = 2; for (let i = 0; i < 16; i++) { const y = (i * 57 + 10) % H, x = (((t * 26 * s.wind.dir + i * 197) % (W + 200)) + W + 200) % (W + 200) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 80 * s.wind.dir, y); c.stroke(); } }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 10. Clockwork Bastion
function clockwork(): Stage {
  const gears = [plat(-150, -180, 100, 'metal', { moving: true }), plat(150, -180, 100, 'metal', { moving: true }), plat(0, -320, 90, 'metal', { moving: true })];
  const vents = [-280, 280];
  const s: Stage = base({
    name: 'Clockwork Bastion', blurb: 'A brass fortress of turning gears. Orbiting cog platforms and steam vents keep you moving.',
    theme: { ground: 'brass', top: '#c8a86a', body: '#6a5230', edge: '#ffd88a', plat: '#8a6a3a', platTop: '#ffd23a', taper: 60 }, track: 3,
    blast: { l: -1060, r: 1060, t: -880, b: 700 },
    solids: [{ x: -340, y: 0, w: 680, h: 85 }],
    plats: gears,
    cam: { l: -640, r: 640, t: -560, b: 320 },
    update(_g, t) {
      const set = (p: typeof gears[0], r: number, sp: number, off: number, cy: number) => {
        const a = t * sp + off, nx = Math.cos(a) * r, ny = cy + Math.sin(a) * r * 0.45;
        p.dx = nx - p.x; p.dy = ny - p.y; p.x = nx; p.y = ny;
      };
      set(gears[0], 170, 0.012, 0, -190); set(gears[1], 170, 0.012, Math.PI, -190); set(gears[2], 120, -0.017, 1.2, -300);
      s.hazards = []; s.warn = [];
      vents.forEach((vx, i) => {
        const ph = (t + i * 230) % 460;
        if (ph >= 260 && ph < 330) s.warn.push({ x: vx - 24, y: -4, w: 48, h: 8, col: '#c8d8e8', a: 0.3 + 0.6 * Math.abs(Math.sin(ph * 0.35)) });
        else if (ph >= 330 && ph < 385) s.hazards.push({ id: 5000 + i, x: vx - 28, y: -250, w: 56, h: 250, dmg: 9, bkb: 6.5, ks: 0.7, ang: 84, col: '#e8f0f8' });
      });
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#2a1e10'], [0.6, '#4a3418'], [1, '#6a4a20']]); c.fillRect(0, 0, W, H);
      // giant clock face
      const cxp = W * 0.5 + par(cx, 1, 0.06), cyp = H * 0.42, R = H * 0.34;
      c.fillStyle = 'rgba(200,168,106,0.16)'; c.beginPath(); c.arc(cxp, cyp, R, 0, TAU); c.fill();
      c.strokeStyle = 'rgba(255,216,138,0.3)'; c.lineWidth = 4; c.beginPath(); c.arc(cxp, cyp, R, 0, TAU); c.stroke();
      for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.beginPath(); c.moveTo(cxp + Math.cos(a) * R * 0.86, cyp + Math.sin(a) * R * 0.86); c.lineTo(cxp + Math.cos(a) * R * 0.96, cyp + Math.sin(a) * R * 0.96); c.stroke(); }
      c.save(); c.translate(cxp, cyp); c.rotate(t * 0.004); c.strokeStyle = 'rgba(255,216,138,0.4)'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -R * 0.6); c.stroke(); c.rotate(t * 0.0007); c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(R * 0.4, 0); c.stroke(); c.restore();
      // background gears
      for (const [gx, gy, gr, sp] of [[0.16, 0.6, 90, 0.006], [0.84, 0.55, 120, -0.004], [0.7, 0.8, 70, 0.009]] as [number, number, number, number][]) {
        const x = W * gx + par(cx, 1, 0.12), y = H * gy;
        c.save(); c.translate(x, y); c.rotate(t * sp); c.fillStyle = 'rgba(40,28,12,0.7)'; c.beginPath(); c.arc(0, 0, gr, 0, TAU); c.fill();
        for (let i = 0; i < 10; i++) { c.rotate(TAU / 10); c.fillRect(-8, -gr - 12, 16, 16); }
        c.fillStyle = 'rgba(200,168,106,0.2)'; c.beginPath(); c.arc(0, 0, gr * 0.4, 0, TAU); c.fill(); c.restore();
      }
      if (hq) { c.fillStyle = 'rgba(255,230,180,0.06)'; for (let i = 0; i < 5; i++) { const x = W * (0.1 + i * 0.2), y = H * 0.7 + Math.sin(t * 0.02 + i) * 10; c.beginPath(); c.ellipse(x, y, 60, 18, 0, 0, TAU); c.fill(); } }
    },
    drawDeco(c, t) {
      // gear teeth under each orbiting platform
      for (const p of gears) {
        c.save(); c.translate(p.x, p.y + 16); c.rotate(t * 0.02);
        c.fillStyle = '#6a5230'; c.strokeStyle = '#16121f'; c.lineWidth = 2.5;
        c.beginPath(); c.arc(0, 0, 26, 0, TAU); c.fill(); c.stroke();
        for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.fillRect(-5, -34, 10, 12); c.strokeRect(-5, -34, 10, 12); }
        c.fillStyle = '#c8a86a'; c.beginPath(); c.arc(0, 0, 9, 0, TAU); c.fill(); c.stroke();
        c.restore();
      }
      // steam vents
      for (const vx of vents) { c.fillStyle = '#4a3418'; c.fillRect(vx - 20, -8, 40, 10); c.fillStyle = '#8a6a3a'; c.fillRect(vx - 14, -12, 28, 6); }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 11. Tidal Keep
function tidal(): Stage {
  const rng = mulberry(41);
  const drops = Array.from({ length: 70 }, () => ({ x: rng() * 1600, y: rng() * 900, p: rng() * 6 }));
  const buoyA = plat(-230, -120, 110, 'metal', { moving: true }), buoyB = plat(230, -120, 110, 'metal', { moving: true });
  const waveAt = (t: number) => {
    const cyc = 720, idx = Math.floor(t / cyc), ph = t % cyc, dir = idx % 2 ? -1 : 1;
    if (ph < 400 || ph >= 520) return null;
    const k = (ph - 400) / 120;
    return { x: dir > 0 ? -820 + k * 1640 : 820 - k * 1640, dir };
  };
  const s: Stage = base({
    name: 'Tidal Keep', blurb: 'A sea fortress lashed by rain. Bobbing buoys offer footing — until a tidal wave sweeps the deck.',
    theme: { ground: 'coral', top: '#7a9ab0', body: '#3a5468', edge: '#bfe4f0', plat: '#5a6a78', platTop: '#ffd23a', taper: 80 }, track: 2,
    blast: { l: -1080, r: 1080, t: -860, b: 720 },
    solids: [{ x: -300, y: 0, w: 600, h: 75 }],
    plats: [buoyA, buoyB, plat(0, -250, 120, 'stone')],
    spawns: [{ x: -180, y: 0 }, { x: 180, y: 0 }, { x: -70, y: 0 }, { x: 70, y: 0 }],
    cam: { l: -660, r: 660, t: -520, b: 320 },
    update(_g, t) {
      const ay = -120 + Math.sin(t / 55) * 14, by = -120 + Math.sin(t / 55 + 2) * 14;
      buoyA.dy = ay - buoyA.y; buoyA.y = ay; buoyA.dx = 0;
      buoyB.dy = by - buoyB.y; buoyB.y = by; buoyB.dx = 0;
      s.hazards = []; s.warn = [];
      const cyc = 720, idx = Math.floor(t / cyc), ph = t % cyc, dir = idx % 2 ? -1 : 1;
      if (ph >= 320 && ph < 400) s.warn.push({ x: dir > 0 ? -760 : 620, y: -40, w: 140, h: 70, col: '#3ad0ff', a: 0.3 + 0.6 * Math.abs(Math.sin(ph * 0.4)) });
      const w = waveAt(t);
      if (w) s.hazards.push({ id: 6000 + idx, x: w.x - 70, y: -70, w: 140, h: 130, dmg: 10, bkb: 7, ks: 0.8, ang: 55, col: '#3ad0ff' });
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#2a3a5a'], [0.5, '#4a6a8a'], [1, '#6a8aa0']]); c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(200,220,235,0.5)';
      for (let i = 0; i < 6; i++) { const x = ((i * 320 + t * 0.2 + par(cx, 1, 0.08)) % (W + 400)) - 200, y = H * (0.12 + (i % 3) * 0.08); for (let j = 0; j < 3; j++) { c.beginPath(); c.ellipse(x + j * 40, y + (j % 2) * 8, 60, 18, 0, 0, TAU); c.fill(); } }
      // distant sea
      c.fillStyle = '#2a4a6a'; c.fillRect(0, H * 0.72, W, H * 0.28);
      c.strokeStyle = 'rgba(180,220,240,0.3)'; c.lineWidth = 2;
      for (let i = 0; i < 5; i++) { const y = H * 0.76 + i * 18; c.beginPath(); for (let x = 0; x <= W; x += 30) c.lineTo(x, y + Math.sin(x * 0.03 + t * 0.04 + i) * 4); c.stroke(); }
      if (hq) { c.strokeStyle = 'rgba(200,225,245,0.4)'; c.lineWidth = 1.4; c.beginPath(); for (const d of drops) { const x = (d.x + t * 2 + par(cx, 1, 0.1)) % W, y = (d.y + t * 14) % H; c.moveTo(x, y); c.lineTo(x - 3, y + 13); } c.stroke(); }
    },
    drawDeco(c, t) {
      // waterline at the base
      c.fillStyle = 'rgba(40,90,130,0.85)'; c.fillRect(-1080, 60, 2160, 200);
      c.fillStyle = 'rgba(180,225,245,0.5)';
      for (let i = 0; i < 16; i++) { const x = -1000 + i * 130 + Math.sin(t * 0.05 + i) * 12; c.beginPath(); c.ellipse(x, 62, 36, 5, 0, 0, TAU); c.fill(); }
      // buoy ropes
      for (const b of [buoyA, buoyB]) { c.strokeStyle = '#2a3a4a'; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, b.y + 8); c.lineTo(b.x, 70); c.stroke(); c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(b.x, b.y + 14, 6, 0, TAU); c.fill(); }
      // tidal wave
      const w = waveAt(t);
      if (w) {
        c.save(); c.translate(w.x, 0); c.scale(w.dir, 1);
        const g = c.createLinearGradient(0, -70, 0, 60); g.addColorStop(0, '#bfeaff'); g.addColorStop(0.4, '#3ad0ff'); g.addColorStop(1, '#1a6a9a');
        c.fillStyle = g; c.beginPath(); c.moveTo(-70, 60); c.quadraticCurveTo(-70, -60, 10, -68); c.quadraticCurveTo(70, -60, 70, 60); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.ellipse(20, -60, 40, 12, -0.3, 0, TAU); c.fill();
        c.restore();
      }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 12. Stormcrown Peak
function stormcrown(): Stage {
  const rng = mulberry(67);
  const peaks = Array.from({ length: 11 }, (_, i) => ({ x: i * 220 - 1200, h: 180 + rng() * 280, w: 130 + rng() * 110 }));
  const cols = [-220, -110, 0, 110, 220];
  const s: Stage = base({
    name: 'Stormcrown Peak', blurb: 'A windswept summit under a thunderhead. Narrow footing, howling gusts, and lightning that marks its target.',
    theme: { ground: 'peak', top: '#6a7a8a', body: '#3a4452', edge: '#c8d8e8', plat: '#4a5462', platTop: '#9fdcff', taper: 110 }, track: 3,
    blast: { l: -1050, r: 1050, t: -880, b: 700 },
    solids: [{ x: -260, y: 0, w: 520, h: 80 }],
    plats: [plat(-180, -140, 100, 'stone'), plat(180, -140, 100, 'stone'), plat(0, -270, 90, 'stone')],
    cam: { l: -640, r: 640, t: -560, b: 320 },
    update(g, t) {
      s.hazards = []; s.warn = [];
      const cyc = 420, idx = Math.floor(t / cyc), ph = t % cyc, cx = cols[Math.abs((idx * 5 + 2) % 5)];
      if (ph >= 250 && ph < 320) s.warn.push({ x: cx - 22, y: -720, w: 44, h: 724, col: '#ff3a3a', a: 0.15 + 0.35 * Math.abs(Math.sin(ph * 0.35)) });
      if (ph >= 320 && ph < 334) { s.hazards.push({ id: 7000 + idx, x: cx - 24, y: -720, w: 48, h: 724, dmg: 11, bkb: 7, ks: 0.75, ang: 70, col: '#fffbb0' }); if (ph === 320) { g.snd('thunder'); g.shake(6); g.flash('#ffffff', 0.5); } }
      const wp = t % 760, dir = Math.floor(t / 760) % 2 ? 1 : -1;
      if (wp > 460 && wp < 680) s.wind = { x: 0, dir, str: 0.2, on: true };
      else s.wind = wp > 400 && wp <= 460 ? { x: 0, dir, str: 0, on: false } : null;
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#1a2030'], [0.5, '#3a4a5a'], [1, '#5a6a7a']]); c.fillRect(0, 0, W, H);
      // thunderhead
      c.fillStyle = 'rgba(20,26,38,0.85)';
      for (let i = 0; i < 7; i++) { const x = W * i / 6 + par(cx, 1, 0.04), y = H * 0.16 + (i % 2) * 20; c.beginPath(); c.ellipse(x, y, 130, 46, 0, 0, TAU); c.fill(); }
      for (const [k, col, by] of [[0.12, '#2a3442', 0.82], [0.26, '#1a222e', 0.96]] as [number, string, number][]) {
        c.fillStyle = col;
        for (const p of peaks) { const x = W / 2 + p.x + par(cx, 1, k), y = H * by; c.beginPath(); c.moveTo(x - p.w, y + 300); c.lineTo(x, y - p.h); c.lineTo(x + p.w, y + 300); c.closePath(); c.fill(); }
      }
      if (hq) { c.strokeStyle = 'rgba(200,220,240,0.35)'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 83 + t * 4) % W, y = (i * 47 + t * 17) % H; c.moveTo(x, y); c.lineTo(x - 4, y + 15); } c.stroke(); }
      if (s.wind?.on && hq) { c.strokeStyle = 'rgba(220,235,250,0.5)'; c.lineWidth = 2; for (let i = 0; i < 14; i++) { const y = (i * 61 + 10) % H, x = (((t * 26 * s.wind.dir + i * 197) % (W + 200)) + W + 200) % (W + 200) - 100; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 80 * s.wind.dir, y); c.stroke(); } }
    },
  });
  return s;
}

// ------------------------------------------------------------------ 13. Ashen Bazaar
function bazaar(): Stage {
  const rng = mulberry(91);
  const stalls = Array.from({ length: 9 }, (_, i) => ({ x: i * 180 - 800, w: 90 + rng() * 50, h: 70 + rng() * 50, hue: rng() > 0.5 ? '#e86b3a' : '#d9a83a' }));
  const lanterns = Array.from({ length: 12 }, () => ({ x: rng() * 1600, y: rng() * 200 + 40, p: rng() * 6 }));
  const cols = [-280, -140, 0, 140, 280];
  const s = base({
    name: 'Ashen Bazaar', blurb: 'A dusk market under a rain of embers. Fabric awnings crumble underfoot; burning coals fall where the warning glows.',
    theme: { ground: 'market', top: '#c89a5a', body: '#7a5230', edge: '#ffd88a', plat: '#8a6a3a', platTop: '#ff8a3a', taper: 70 }, track: 1,
    blast: { l: -1060, r: 1060, t: -880, b: 700 },
    solids: [{ x: -340, y: 0, w: 680, h: 75 }],
    plats: [plat(-210, -130, 120, 'leaf', { crumble: true }), plat(210, -130, 120, 'leaf', { crumble: true }), plat(0, -250, 120, 'leaf', { crumble: true })],
    cam: { l: -640, r: 640, t: -560, b: 320 },
    update(_g, t) {
      for (const p of s.plats) {
        if (!p.crumble) continue;
        if (p.active) { if (p.occ) p.crumbleT++; else p.crumbleT = Math.max(0, p.crumbleT - 0.5); if (p.crumbleT > 55) { p.active = false; p.respawnT = 250; p.crumbleT = 0; } }
        else { p.respawnT--; if (p.respawnT <= 0) { p.active = true; p.crumbleT = 0; } }
        p.occ = false;
      }
      s.hazards = []; s.warn = [];
      const cyc = 380, idx = Math.floor(t / cyc), ph = t % cyc, cx = cols[Math.abs((idx * 3 + 1) % 5)];
      if (ph >= 200 && ph < 280) s.warn.push({ x: cx - 26, y: -700, w: 52, h: 704, col: '#ff6a1a', a: 0.2 + 0.5 * Math.abs(Math.sin(ph * 0.3)) });
      if (ph >= 280 && ph < 340) s.hazards.push({ id: 8000 + idx, x: cx - 28, y: -700, w: 56, h: 704, dmg: 9, bkb: 6, ks: 0.7, ang: 78, col: '#ff8a3a' });
    },
    drawBg(c, W, H, cx, _cy, _z, t, hq) {
      grad(c, H, [[0, '#3a2030'], [0.5, '#8a4a30'], [1, '#d98a4a']]); c.fillRect(0, 0, W, H);
      c.fillStyle = 'rgba(255,220,150,0.85)'; c.beginPath(); c.arc(W * 0.7 + par(cx, 1, 0.02), H * 0.3, H * 0.08, 0, TAU); c.fill();
      for (const st of stalls) {
        const x = W / 2 + st.x + par(cx, 1, 0.18), y = H * 0.82;
        c.fillStyle = '#4a3020'; c.fillRect(x, y - st.h, st.w, st.h + 200);
        c.fillStyle = st.hue; c.beginPath(); c.moveTo(x - 12, y - st.h); c.lineTo(x + st.w / 2, y - st.h - 26); c.lineTo(x + st.w + 12, y - st.h); c.closePath(); c.fill();
        c.fillStyle = 'rgba(255,230,160,0.5)'; c.fillRect(x + st.w * 0.3, y - st.h + 14, st.w * 0.4, st.h * 0.5);
      }
      if (hq) for (const l of lanterns) { const x = (l.x + par(cx, 1, 0.1) + 4000) % (W + 100), y = l.y + Math.sin(t * 0.03 + l.p) * 6; c.fillStyle = `rgba(255,${150 + (l.p * 20) % 80},60,${0.6 + 0.3 * Math.sin(t * 0.06 + l.p)})`; c.beginPath(); c.ellipse(x, y, 6, 8, 0, 0, TAU); c.fill(); }
      if (hq) { c.fillStyle = 'rgba(255,180,90,0.5)'; for (let i = 0; i < 24; i++) { const x = (i * 97 + t * 0.6) % W, y = H - ((i * 53 + t * (0.7 + (i % 3) * 0.3)) % (H * 0.7)); c.fillRect(x, y, 2, 2); } }
    },
    drawDeco(c, t) {
      // falling ember in the active column
      const cyc = 380, idx = Math.floor(t / cyc), ph = t % cyc, cx = cols[Math.abs((idx * 3 + 1) % 5)];
      if (ph >= 280 && ph < 340) {
        const k = (ph - 280) / 60, y = -700 + k * 760;
        const g = c.createRadialGradient(cx, y, 0, cx, y, 30); g.addColorStop(0, '#fff2a0'); g.addColorStop(0.5, '#ff8a3a'); g.addColorStop(1, 'rgba(255,80,20,0)');
        c.fillStyle = g; c.beginPath(); c.arc(cx, y, 30, 0, TAU); c.fill();
        c.fillStyle = '#ffd23a'; c.beginPath(); c.arc(cx, y, 9, 0, TAU); c.fill();
      }
    },
  });
  return s;
}

export const STAGE_DEFS: StageDef[] = [
  { name: 'Aurelian Ruins', blurb: 'Sunrise over a toppled temple.', hazardNote: 'Moving platform', create: ruins },
  { name: 'Cinderforge Foundry', blurb: 'Lava geysers erupt from the forge floor.', hazardNote: 'Lava geysers', create: foundry },
  { name: 'Aether Drift', blurb: 'Tiny sky island with orbiting clouds.', hazardNote: 'Crosswinds, orbiting pads', create: aether },
  { name: 'Voltage Rooftop', blurb: 'Neon rooftop with a springpad.', hazardNote: 'Lightning + springpad', create: voltage },
  { name: 'Moonlit Grove', blurb: 'Crumbling leaf platforms.', hazardNote: 'Crumbling platforms', create: grove },
  { name: 'Omega Void', blurb: 'Flat, no hazards.', hazardNote: 'None', create: voidStage },
  { name: 'Skyrail Crossing', blurb: 'Cable towers over a mountain pass.', hazardNote: 'Express train + gondola', create: skyrail },
  { name: 'Volcanic Core', blurb: 'Caldera arena with a rising lava tide.', hazardNote: 'Rising lava', create: volcanic },
  { name: 'Frostspire Summit', blurb: 'Aurora-lit ice spires.', hazardNote: 'Blizzards + crumbling snow', create: frostspire },
  { name: 'Clockwork Bastion', blurb: 'Brass fortress of turning gears.', hazardNote: 'Orbiting cogs + steam vents', create: clockwork },
  { name: 'Tidal Keep', blurb: 'Rain-lashed sea fortress with bobbing buoys.', hazardNote: 'Sweeping tidal wave', create: tidal },
  { name: 'Stormcrown Peak', blurb: 'Windswept summit under a thunderhead.', hazardNote: 'Gusts + lightning', create: stormcrown },
  { name: 'Ashen Bazaar', blurb: 'Dusk market under a rain of embers.', hazardNote: 'Falling embers + crumbling awnings', create: bazaar },
];
