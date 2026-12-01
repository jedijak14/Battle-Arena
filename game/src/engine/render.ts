// Canvas renderer: stage, fighters, projectiles, particles, HUD and UI preview helpers.
import { ITEM_COL, type Game } from './game';
import { Fighter } from './fighter';
import { ROSTER } from './characters';
import { STAGE_DEFS, type Plat, type Solid, type Stage, type Theme } from './stages';
import { Painter, drawRig, INK } from './rigs';
import type { Projectile } from './types';
import { clamp, rgba, shade, TAU } from './util';
import { getSettings } from './settings';

const rr = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

// Alternate costumes: a hue/saturation shift applied at draw time. Black outlines and
// white highlights are achromatic so they survive the rotation — only the fighter's
// colours change. Costume 0 is the default (no filter, zero cost).
export const COSTUME_HUES = [0, 40, 95, 160, 215, 285];
export const COSTUME_SAT = [1, 1.1, 1.15, 1.1, 1.2, 1.25];
export const COSTUME_COUNT = COSTUME_HUES.length;
export const costumeFilter = (i: number) => { const k = ((i % COSTUME_COUNT) + COSTUME_COUNT) % COSTUME_COUNT; return k === 0 ? 'none' : `hue-rotate(${COSTUME_HUES[k]}deg) saturate(${COSTUME_SAT[k]})`; };

// ------------------------------------------------------------------ terrain
function drawPlat(c: CanvasRenderingContext2D, st: Stage, p: Plat, t: number) {
  const th = st.theme, x = p.x - p.w / 2, y = p.y;
  c.save();
  if (!p.active) { c.globalAlpha = 0.14; c.strokeStyle = th.platTop; c.setLineDash([6, 6]); c.strokeRect(x, y, p.w, 10); c.restore(); return; }
  if (p.crumbleT > 0) c.translate(Math.sin(t * 2.2) * p.crumbleT * 0.06, Math.cos(t * 3) * p.crumbleT * 0.04);
  c.lineWidth = 2.5; c.strokeStyle = INK; c.lineJoin = 'round';
  switch (p.style) {
    case 'cloud': {
      c.fillStyle = 'rgba(255,255,255,0.95)';
      for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + 14 + i * (p.w - 28) / 4, y + 6 + (i % 2) * 2, 20, 11, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#dff1ff'; rr(c, x + 6, y + 6, p.w - 12, 10, 5); c.fill();
      c.fillStyle = '#fff'; c.fillRect(x + 4, y - 1, p.w - 8, 4);
      break;
    }
    case 'leaf': {
      const crum = p.crumbleT / 50;
      c.fillStyle = crum > 0.4 ? '#8a7a3a' : th.plat;
      c.beginPath(); c.moveTo(x - 8, y + 4); c.quadraticCurveTo(p.x, y - 14, x + p.w + 8, y + 4); c.quadraticCurveTo(p.x, y + 22, x - 8, y + 4); c.fill(); c.stroke();
      c.strokeStyle = th.platTop; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y + 5); c.lineTo(x + p.w, y + 5); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.35)'; c.lineWidth = 1.5; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + i * p.w / 5, y + 5); c.lineTo(x + i * p.w / 5 + 8, y + 12); c.stroke(); }
      c.fillStyle = `rgba(160,255,160,${0.2 + 0.1 * Math.sin(t * 0.08)})`; c.fillRect(x, y + 14, p.w, 3);
      break;
    }
    case 'neon': {
      c.fillStyle = th.plat; rr(c, x, y, p.w, 14, 4); c.fill(); c.stroke();
      c.fillStyle = th.platTop; c.shadowColor = th.platTop; c.shadowBlur = 12; c.fillRect(x + 3, y + 1, p.w - 6, 3); c.shadowBlur = 0;
      c.fillStyle = '#2fe8ff'; c.fillRect(x + 6, y + 10, p.w - 12, 2);
      break;
    }
    case 'metal': {
      c.fillStyle = th.plat; rr(c, x, y, p.w, 14, 3); c.fill(); c.stroke();
      c.fillStyle = '#ff8a3a'; c.fillRect(x + 2, y + 1, p.w - 4, 3);
      c.fillStyle = '#8a8a98'; for (let i = 0; i < p.w / 18; i++) { c.beginPath(); c.arc(x + 9 + i * 18, y + 9, 2, 0, TAU); c.fill(); }
      break;
    }
    default: {
      c.fillStyle = th.plat; rr(c, x, y, p.w, 16, 4); c.fill(); c.stroke();
      c.fillStyle = th.platTop; c.fillRect(x + 3, y + 1, p.w - 6, 4);
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1.5; for (let i = 1; i < p.w / 26; i++) { c.beginPath(); c.moveTo(x + i * 26, y + 5); c.lineTo(x + i * 26, y + 16); c.stroke(); }
      if (p.moving) { c.fillStyle = 'rgba(255,230,160,0.4)'; c.fillRect(x + 6, y + 17, p.w - 12, 3); }
    }
  }
  c.restore();
}

// deterministic decoration hash (pure function of n — no Math.random, so host/guest match)
const gh = (n: number) => { const x = Math.sin(n * 91.7 + 47.3) * 24634.6345; return x - Math.floor(x); };

// Each stage's main ground gets a distinct surface, silhouette and props so the arenas
// read as different places at a glance. Collision solids are untouched — this is pure art.
function drawGround(c: CanvasRenderingContext2D, s: Solid, th: Theme, t: number) {
  const x = s.x, y = s.y, w = s.w, h = s.h, cx = x + w / 2, style = th.ground ?? 'ruins';
  c.save(); c.lineJoin = 'round'; c.lineWidth = 3; c.strokeStyle = INK;
  const bodyGrad = (c0: string, c1: string, y1 = y + h + th.taper) => { const g = c.createLinearGradient(0, y, 0, y1); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; };
  const taperPath = () => {
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h);
    if (th.taper > 0) { c.bezierCurveTo(x + w * 0.85, y + h + th.taper * 0.3, x + w * 0.62, y + h + th.taper * 0.9, cx, y + h + th.taper); c.bezierCurveTo(x + w * 0.38, y + h + th.taper * 0.9, x + w * 0.15, y + h + th.taper * 0.3, x, y + h); }
    else c.lineTo(x, y + h);
    c.closePath();
  };
  const cap = (col: string, hh = 15) => { c.fillStyle = col; rr(c, x - 3, y - 4, w + 6, hh, 5); c.fill(); c.strokeStyle = INK; c.lineWidth = 3; c.stroke(); c.fillStyle = 'rgba(255,255,255,0.28)'; c.fillRect(x + 4, y - 2, w - 8, 3); };
  const tufts = (col: string, n: number) => { c.strokeStyle = col; c.lineWidth = 2; for (let i = 0; i < n; i++) { const gx = x + 8 + (w - 16) * (i + 0.5) / n; c.beginPath(); c.moveTo(gx, y - 3); c.lineTo(gx - 3, y - 11); c.moveTo(gx, y - 3); c.lineTo(gx + 1, y - 13); c.moveTo(gx, y - 3); c.lineTo(gx + 4, y - 10); c.stroke(); } };

  switch (style) {
    case 'sky': { // floating cloud island
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w, y + h * 0.6); c.quadraticCurveTo(cx, y + h + 34, x, y + h * 0.6); c.closePath();
      c.fillStyle = bodyGrad(shade(th.body, 0.1), shade(th.body, -0.35), y + h + 34); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.96)';
      for (let i = 0; i < 7; i++) { const px = x + w * (i + 0.5) / 7, py = y + h * 0.55 + gh(i) * 12, pr = 22 + gh(i + 3) * 15; c.beginPath(); c.ellipse(px, py, pr, pr * 0.72, 0, 0, TAU); c.fill(); }
      c.fillStyle = '#eaf6ff'; for (let i = 0; i < 5; i++) { c.beginPath(); c.ellipse(x + w * (i + 0.5) / 5, y + h * 0.72, 26, 16, 0, 0, TAU); c.fill(); }
      cap(th.top); tufts(shade(th.top, 0.25), 7); break;
    }
    case 'forge': { // riveted metal deck with glowing seams
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.1), shade(th.body, -0.4)); c.fill(); c.stroke();
      cap(th.top, 14);
      c.strokeStyle = 'rgba(255,255,255,0.12)'; c.lineWidth = 1.5;
      for (let i = 0; i < w / 22; i++) for (let j = 0; j < 2; j++) { const dx = x + 10 + i * 22 + (j % 2) * 11, dy = y + 2 + j * 6; c.beginPath(); c.moveTo(dx, dy); c.lineTo(dx + 5, dy + 3); c.stroke(); }
      c.fillStyle = shade(th.edge, -0.1); for (let i = 0; i < w / 30; i++) { c.beginPath(); c.arc(x + 15 + i * 30, y + 10, 2.5, 0, TAU); c.fill(); }
      c.fillStyle = rgba(th.platTop, 0.5 + 0.2 * Math.sin(t * 0.05)); c.fillRect(x + 6, y + h - 3, w - 12, 3);
      c.lineWidth = 2; for (const fx of [0.3, 0.7]) { c.fillStyle = shade(th.body, -0.3); rr(c, x + w * fx - 18, y - 9, 36, 8, 2); c.fill(); c.strokeStyle = INK; c.stroke(); c.strokeStyle = shade(th.body, 0.2); c.lineWidth = 1; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + w * fx - 18 + k * 9, y - 8); c.lineTo(x + w * fx - 18 + k * 9, y - 2); c.stroke(); } c.lineWidth = 2; }
      break;
    }
    case 'roof': { // concrete rooftop, neon edge, AC units + antenna
      c.beginPath(); c.rect(x, y, w, h + 40); c.fillStyle = bodyGrad(shade(th.body, 0.12), shade(th.body, -0.3), y + h + 40); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { c.beginPath(); c.moveTo(x + i * w / 8, y + 6); c.lineTo(x + i * w / 8, y + h + 40); c.stroke(); }
      cap(th.top, 12);
      c.fillStyle = th.edge; c.shadowColor = th.edge; c.shadowBlur = 10; c.fillRect(x, y - 5, w, 3); c.shadowBlur = 0;
      c.lineWidth = 2.5; for (const fx of [0.22, 0.78]) { c.fillStyle = shade(th.body, 0.2); rr(c, x + w * fx - 22, y - 26, 44, 24, 3); c.fill(); c.strokeStyle = INK; c.stroke(); c.strokeStyle = shade(th.body, -0.2); c.lineWidth = 1.5; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + w * fx - 18, y - 22 + k * 5); c.lineTo(x + w * fx + 18, y - 22 + k * 5); c.stroke(); } c.lineWidth = 2.5; }
      c.strokeStyle = th.edge; c.lineWidth = 3; c.beginPath(); c.moveTo(cx, y - 4); c.lineTo(cx, y - 46); c.stroke(); c.fillStyle = '#ff2fa8'; c.beginPath(); c.arc(cx, y - 46, 3, 0, TAU); c.fill();
      break;
    }
    case 'grove': { // grassy mound with roots, flowers, mushrooms
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.1), shade(th.body, -0.4)); c.fill(); c.stroke();
      c.strokeStyle = shade(th.body, -0.3); c.lineWidth = 3; for (const fx of [0.2, 0.5, 0.8]) { c.beginPath(); c.moveTo(x + w * fx, y + h); c.quadraticCurveTo(x + w * fx + 10, y + h + th.taper * 0.5, x + w * fx - 6, y + h + th.taper * 0.8); c.stroke(); }
      cap(th.top, 18); tufts(shade(th.top, 0.3), 12);
      for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ff8ac0' : '#ffe86a'; c.beginPath(); c.arc(x + 12 + (w - 24) * gh(i + 5), y - 12, 3, 0, TAU); c.fill(); }
      for (const fx of [0.1, 0.9]) { c.fillStyle = '#e86b6b'; c.beginPath(); c.arc(x + w * fx, y - 8, 6, Math.PI, 0); c.fill(); c.fillStyle = '#f0e0d0'; c.fillRect(x + w * fx - 2, y - 8, 4, 8); }
      break;
    }
    case 'void': { // faceted crystal shard with floating fragments
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w * 0.92, y + h + th.taper * 0.5); c.lineTo(cx, y + h + th.taper); c.lineTo(x + w * 0.08, y + h + th.taper * 0.5); c.closePath();
      c.fillStyle = bodyGrad(shade(th.body, 0.25), shade(th.body, -0.3)); c.fill(); c.stroke();
      c.strokeStyle = rgba(th.platTop, 0.4); c.lineWidth = 2; c.beginPath(); c.moveTo(cx, y); c.lineTo(cx, y + h + th.taper); c.moveTo(x + w * 0.25, y); c.lineTo(x + w * 0.08, y + h + th.taper * 0.5); c.moveTo(x + w * 0.75, y); c.lineTo(x + w * 0.92, y + h + th.taper * 0.5); c.stroke();
      cap(th.top, 12);
      c.fillStyle = rgba(th.platTop, 0.3 + 0.15 * Math.sin(t * 0.04)); c.fillRect(x + 4, y - 3, w - 8, 3);
      c.fillStyle = rgba(th.platTop, 0.6); for (let i = 0; i < 4; i++) { const sx = x + w * (0.2 + i * 0.2), sy = y - 20 - gh(i) * 24 + Math.sin(t * 0.03 + i) * 4; c.save(); c.translate(sx, sy); c.rotate(0.6); c.beginPath(); c.moveTo(0, -7); c.lineTo(4, 0); c.lineTo(0, 7); c.lineTo(-4, 0); c.closePath(); c.fill(); c.restore(); }
      break;
    }
    case 'rail': { // steel cable tower with sleepers + rails
      c.beginPath(); c.rect(x, y, w, h + th.taper); c.fillStyle = bodyGrad(shade(th.body, 0.15), shade(th.body, -0.35)); c.fill(); c.stroke();
      c.strokeStyle = shade(th.edge, -0.2); c.lineWidth = 3; const seg = (h + th.taper - 20) / 3; for (let i = 0; i < 3; i++) { const yy = y + 10 + i * seg; c.beginPath(); c.moveTo(x + 6, yy); c.lineTo(x + w - 6, yy + seg); c.moveTo(x + w - 6, yy); c.lineTo(x + 6, yy + seg); c.stroke(); }
      cap(th.top, 12);
      c.fillStyle = shade(th.body, -0.2); for (let i = 0; i < w / 24; i++) c.fillRect(x + 6 + i * 24, y - 6, 12, 8);
      c.fillStyle = th.platTop; c.fillRect(x + 4, y - 8, w - 8, 3); c.fillRect(x + 4, y - 2, w - 8, 3);
      break;
    }
    case 'basalt': { // columnar volcanic rock with lava cracks
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.08), shade(th.body, -0.4)); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.3)'; c.lineWidth = 2; for (let i = 1; i < 8; i++) { const bx = x + i * w / 8; c.beginPath(); c.moveTo(bx, y + 3); c.lineTo(bx + (gh(i) - 0.5) * 8, y + h + th.taper * 0.6); c.stroke(); }
      cap(th.top, 12);
      c.strokeStyle = rgba(th.platTop, 0.7 + 0.2 * Math.sin(t * 0.06)); c.lineWidth = 2.5; for (let i = 0; i < 4; i++) { const bx = x + w * (0.15 + i * 0.22); c.beginPath(); c.moveTo(bx, y + 4); c.lineTo(bx + 8, y + h * 0.4); c.lineTo(bx - 4, y + h * 0.7); c.lineTo(bx + 6, y + h); c.stroke(); }
      c.fillStyle = rgba(th.platTop, 0.25); c.fillRect(x + 8, y + h - 2, w - 16, 4);
      break;
    }
    case 'ice': { // glacier cliff with snow drifts + icicles
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.3), shade(th.body, -0.15)); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,0.3)'; c.lineWidth = 2; for (let i = 1; i < 5; i++) { c.beginPath(); c.moveTo(x + i * w / 5, y + 4); c.lineTo(x + i * w / 5 + 12, y + h + th.taper * 0.5); c.stroke(); }
      cap(th.top, 16);
      c.fillStyle = '#fff'; for (let i = 0; i < 6; i++) { c.beginPath(); c.ellipse(x + w * (i + 0.5) / 6, y - 3, 20, 6, 0, 0, TAU); c.fill(); }
      c.fillStyle = rgba(th.top, 0.85); c.strokeStyle = INK; c.lineWidth = 1.5; for (let i = 0; i < 8; i++) { const ix = x + w * (i + 0.5) / 8, il = 12 + gh(i) * 22; c.beginPath(); c.moveTo(ix - 5, y + h); c.lineTo(ix + 5, y + h); c.lineTo(ix, y + h + il); c.closePath(); c.fill(); c.stroke(); }
      break;
    }
    case 'brass': { // clockwork base with turning embedded cogs
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.15), shade(th.body, -0.35)); c.fill(); c.stroke();
      cap(th.top, 14);
      c.fillStyle = shade(th.top, -0.15); for (let i = 0; i < w / 20; i++) c.fillRect(x + 4 + i * 20, y - 9, 10, 6);
      c.lineWidth = 2.5; for (const fx of [0.3, 0.7]) { const gx = x + w * fx, gy = y + h * 0.5, gr = 22; c.fillStyle = shade(th.plat, -0.1); c.beginPath(); c.arc(gx, gy, gr, 0, TAU); c.fill(); c.strokeStyle = INK; c.stroke(); c.save(); c.translate(gx, gy); c.rotate(t * 0.02 * (fx < 0.5 ? 1 : -1)); c.fillStyle = shade(th.plat, -0.2); for (let k = 0; k < 8; k++) { c.rotate(TAU / 8); c.fillRect(gr - 3, -4, 8, 8); } c.restore(); c.fillStyle = shade(th.body, -0.3); c.beginPath(); c.arc(gx, gy, 7, 0, TAU); c.fill(); c.stroke(); }
      c.fillStyle = shade(th.edge, -0.1); for (let i = 0; i < w / 40; i++) { c.beginPath(); c.arc(x + 20 + i * 40, y + 8, 2.5, 0, TAU); c.fill(); }
      break;
    }
    case 'coral': { // sea fortress rock with coral, barnacles, seaweed
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.12), shade(th.body, -0.35)); c.fill(); c.stroke();
      cap(th.top, 13);
      c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x + 4, y - 2, w - 8, 2);
      for (const fx of [0.18, 0.5, 0.82]) { const bx = x + w * fx; c.strokeStyle = fx === 0.5 ? '#ff8a6a' : '#ff6a9a'; c.lineWidth = 4; c.beginPath(); c.moveTo(bx, y - 3); c.lineTo(bx, y - 20); c.moveTo(bx, y - 12); c.lineTo(bx - 8, y - 22); c.moveTo(bx, y - 14); c.lineTo(bx + 8, y - 24); c.stroke(); }
      c.fillStyle = shade(th.edge, -0.2); for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + 14 + i * (w - 28) / 5, y + 8, 3, 0, TAU); c.fill(); }
      c.strokeStyle = '#4a9a6a'; c.lineWidth = 3; for (const fx of [0.1, 0.9]) { c.beginPath(); c.moveTo(x + w * fx, y + h); c.quadraticCurveTo(x + w * fx + 8, y + h + 20, x + w * fx - 4, y + h + 36); c.stroke(); }
      break;
    }
    case 'peak': { // jagged windswept summit with snow + rock spires
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); c.lineTo(x + w * 0.9, y + h + th.taper * 0.4); c.lineTo(x + w * 0.7, y + h + th.taper * 0.7); c.lineTo(cx, y + h + th.taper); c.lineTo(x + w * 0.3, y + h + th.taper * 0.6); c.lineTo(x + w * 0.1, y + h + th.taper * 0.35); c.closePath();
      c.fillStyle = bodyGrad(shade(th.body, 0.15), shade(th.body, -0.35)); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 2; for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + i * w / 4, y + 4); c.lineTo(x + i * w / 4 + 10, y + h + th.taper * 0.4); c.stroke(); }
      cap(th.top, 12);
      c.fillStyle = 'rgba(255,255,255,0.8)'; for (let i = 0; i < 4; i++) { c.beginPath(); c.ellipse(x + w * (0.2 + i * 0.2), y - 2, 16, 5, 0, 0, TAU); c.fill(); }
      c.fillStyle = shade(th.body, 0.05); c.strokeStyle = INK; c.lineWidth = 2.5; for (const fx of [0.12, 0.88]) { c.beginPath(); c.moveTo(x + w * fx - 12, y - 2); c.lineTo(x + w * fx, y - 30 - gh(fx) * 14); c.lineTo(x + w * fx + 12, y - 2); c.closePath(); c.fill(); c.stroke(); }
      break;
    }
    case 'market': { // bazaar stone with rug, crates, awning + lanterns
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.12), shade(th.body, -0.35)); c.fill(); c.stroke();
      cap(th.top, 13);
      c.fillStyle = '#a83a3a'; c.fillRect(x + w * 0.3, y - 6, w * 0.4, 6); c.fillStyle = '#ffd88a'; for (let i = 0; i < 5; i++) c.fillRect(x + w * 0.32 + i * w * 0.07, y - 5, w * 0.03, 4);
      c.lineWidth = 2.5; for (const fx of [0.16, 0.84]) { c.fillStyle = shade(th.plat, 0.1); rr(c, x + w * fx - 16, y - 26, 32, 24, 2); c.fill(); c.strokeStyle = INK; c.stroke(); c.strokeStyle = shade(th.plat, -0.2); c.lineWidth = 1.5; c.beginPath(); c.moveTo(x + w * fx - 16, y - 14); c.lineTo(x + w * fx + 16, y - 14); c.moveTo(x + w * fx, y - 26); c.lineTo(x + w * fx, y - 2); c.stroke(); c.lineWidth = 2.5; }
      for (const fx of [0.35, 0.65]) { c.strokeStyle = shade(th.body, -0.2); c.lineWidth = 4; c.beginPath(); c.moveTo(x + w * fx, y - 4); c.lineTo(x + w * fx, y - 40); c.stroke(); }
      c.fillStyle = rgba(th.platTop, 0.85); c.beginPath(); c.moveTo(x + w * 0.33, y - 40); c.quadraticCurveTo(cx, y - 30, x + w * 0.67, y - 40); c.lineTo(x + w * 0.67, y - 36); c.quadraticCurveTo(cx, y - 26, x + w * 0.33, y - 36); c.closePath(); c.fill();
      c.fillStyle = '#ffcf5a'; for (const fx of [0.4, 0.6]) { c.beginPath(); c.arc(x + w * fx, y - 30, 4, 0, TAU); c.fill(); }
      break;
    }
    default: { // 'ruins' — toppled temple stone with grass + broken columns
      taperPath(); c.fillStyle = bodyGrad(shade(th.body, 0.08), shade(th.body, -0.45)); c.fill(); c.stroke();
      c.strokeStyle = 'rgba(0,0,0,0.2)'; c.lineWidth = 1.5;
      for (let i = 1; i < 4; i++) { c.beginPath(); c.moveTo(x + 10, y + i * h / 4); c.lineTo(x + w - 10, y + i * h / 4); c.stroke(); }
      for (let i = 1; i < 6; i++) { const bx = x + i * w / 6; c.beginPath(); c.moveTo(bx, y + 4); c.lineTo(bx, y + h); c.stroke(); }
      cap(th.top); tufts(shade(th.top, 0.2), 9);
      c.lineWidth = 2.5; for (const fx of [0.15, 0.85]) { const colx = x + w * fx, cw = 26, chh = 38 + gh(fx * 10) * 14; c.fillStyle = shade(th.edge, -0.1); rr(c, colx - cw / 2, y - 4 - chh, cw, chh + 4, 3); c.fill(); c.strokeStyle = INK; c.stroke(); c.fillStyle = shade(th.edge, -0.28); c.fillRect(colx - cw / 2, y - 4 - chh, cw, 5); }
      c.fillStyle = shade(th.edge, -0.15); rr(c, cx - 16, y - 14, 32, 12, 2); c.fill(); c.strokeStyle = INK; c.stroke();
      break;
    }
  }
  c.restore();
}

export function drawTerrain(c: CanvasRenderingContext2D, st: Stage, t: number) {
  const th = st.theme;
  for (const s of st.solids) drawGround(c, s, th, t);
  st.drawDeco?.(c, t);
  for (const p of st.plats) drawPlat(c, st, p, t);
  for (const w of st.warn) { c.fillStyle = rgba(w.col, w.a); c.fillRect(w.x, w.y, w.w, w.h); }
}

// ------------------------------------------------------------------ fighters
const portraitCache = new Map<number, Fighter>();
function portraitFighter(i: number, variant = 0) {
  const key = i + variant * 100;
  let f = portraitCache.get(key);
  if (!f) { f = new Fighter(0, ROSTER[i], ''); portraitCache.set(key, f); }
  return f;
}

export function paintFighter(c: CanvasRenderingContext2D, f: Fighter, t: number, haloCol: string | null, whiteFlash = false) {
  const p = new Painter(c), v = f.view(t);
  if (haloCol) { p.halo = true; p.hc = haloCol; drawRig(p, f.char.rig, v); p.halo = false; }
  drawRig(p, f.char.rig, v);
  if (whiteFlash) { c.globalAlpha *= 0.75; p.halo = true; p.hc = '#fff'; drawRig(p, f.char.rig, v); p.halo = false; }
}

function drawFighter(c: CanvasRenderingContext2D, f: Fighter, g: Game) {
  if (f.state === 'dead') return;
  const t = g.time, rig = f.char.rig;
  c.save();
  let alpha = f.hideT > 0 || f.boulderT > 0 ? 0 : 1; // Rock's rig is hidden while he is a boulder
  if (f.invuln > 0 && f.state !== 'shield' && f.state !== 'respawn' && f.state !== 'win') alpha = f.invuln > 90 ? 1 : (f.t % 6 < 3 ? 0.5 : 0.95);
  if (f.move?.invuln && f.mf >= f.move.invuln[0] && f.mf < f.move.invuln[1]) alpha = 0.45;
  if (f.isCountering()) alpha = 0.55;
  if (alpha <= 0) { c.restore(); return; }
  c.globalAlpha = alpha;
  const hover = rig.hover ? rig.hover * (1 + Math.sin(t * 0.07) * 0.3) : 0;
  const jx = f.hitstop > 0 && f.state === 'hitstun' ? (Math.random() - 0.5) * 7 : 0;
  c.translate(f.x + jx, f.y - (f.state === 'ledge' || f.state === 'down' ? hover * 0.3 : hover));
  c.scale(f.facing * f.sx, f.sy);
  // ground shadow/ring (alternate costume hue-shifts the rig, not the outlines)
  c.filter = costumeFilter(f.costume);
  paintFighter(c, f, t, f.color, f.flash > 0);
  c.restore();
}

function drawFighterFx(c: CanvasRenderingContext2D, f: Fighter, g: Game) {
  if (f.state === 'dead') return;
  const t = g.time;
  // trails
  if (f.trail.length > 1) {
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 1; i < f.trail.length; i++) {
      const a = f.trail[i - 1], b = f.trail[i], k = 1 - b.age / 10;
      if (k <= 0) continue;
      c.fillStyle = rgba(f.trailCol, 0.55 * k);
      c.beginPath(); c.moveTo(a.bx, a.by); c.lineTo(a.tx, a.ty); c.lineTo(b.tx, b.ty); c.lineTo(b.bx, b.by); c.closePath(); c.fill();
      c.strokeStyle = rgba('#ffffff', 0.7 * k); c.lineWidth = 2.5; c.beginPath(); c.moveTo(a.tx, a.ty); c.lineTo(b.tx, b.ty); c.stroke();
    }
    c.restore();
  }
  const cy = f.y - f.h * 0.5;
  // shield bubble
  if (f.state === 'shield') {
    const R = 26 + f.shield * 0.16 + (f.parryT > 0 ? 6 : 0), sy = f.y - f.h * 0.45;
    const gr = c.createRadialGradient(f.x, sy, R * 0.2, f.x, sy, R);
    gr.addColorStop(0, rgba(f.color, 0.05)); gr.addColorStop(1, rgba(f.parryT > 0 ? '#ffffff' : f.color, 0.45));
    c.fillStyle = gr; c.beginPath(); c.arc(f.x, sy, R, 0, TAU); c.fill();
    c.strokeStyle = rgba('#ffffff', 0.55 + (f.parryT > 0 ? 0.4 : 0)); c.lineWidth = 2; c.stroke();
    c.strokeStyle = rgba(f.color, 0.4); c.lineWidth = 1; c.beginPath(); c.arc(f.x, sy, R * 0.72 + Math.sin(t * 0.2) * 2, 0, TAU); c.stroke();
  }
  // buffs
  if (f.armorT > 0 || f.buffT > 0) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const a = 0.25 + 0.12 * Math.sin(t * 0.2);
    c.fillStyle = rgba(f.armorT > 0 ? '#ffd27a' : f.char.rig.pal.glow, a); c.beginPath(); c.ellipse(f.x, cy, f.w * 0.9, f.h * 0.62, 0, 0, TAU); c.fill(); c.restore();
  }
  // item buffs: Starman gold aura + orbiting sparkles, Speed Boot green streaks
  if (f.starT > 0) {
    c.save(); c.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.3), R = 52 + pulse * 10;
    const gr = c.createRadialGradient(f.x, cy, 0, f.x, cy, R);
    gr.addColorStop(0, rgba('#fff0a0', 0.42)); gr.addColorStop(1, rgba('#ffd23a', 0));
    c.fillStyle = gr; c.beginPath(); c.arc(f.x, cy, R, 0, TAU); c.fill();
    c.strokeStyle = rgba('#fff0a0', 0.6 + 0.3 * pulse); c.lineWidth = 2.5; c.beginPath(); c.arc(f.x, cy, 40 + pulse * 6, 0, TAU); c.stroke();
    for (let i = 0; i < 3; i++) { const a = t * 0.12 + i * TAU / 3; c.fillStyle = rgba('#ffffff', 0.85); c.beginPath(); c.arc(f.x + Math.cos(a) * 44, cy + Math.sin(a) * 30, 3, 0, TAU); c.fill(); }
    c.restore();
  }
  if (f.speedT > 0) {
    c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba('#4aff8a', 0.55); c.lineWidth = 2.5; c.lineCap = 'round';
    for (let i = 0; i < 3; i++) { const ox = -f.facing * (16 + i * 9), yy = cy - 16 + i * 13; c.beginPath(); c.moveTo(f.x + ox, yy); c.lineTo(f.x + ox - f.facing * 13, yy); c.stroke(); }
    c.restore();
  }
  // Rock's Boulder Form: a huge craggy rolling boulder replaces his body
  if (f.boulderT > 0) {
    c.save(); c.translate(f.x, cy + 6); c.rotate(t * 0.22 * f.facing);
    const R = 40;
    const gr = c.createRadialGradient(-R * 0.3, -R * 0.3, R * 0.2, 0, 0, R);
    gr.addColorStop(0, '#a09080'); gr.addColorStop(1, '#5a4a3a');
    c.fillStyle = gr; c.beginPath();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, rr2 = R * (i % 2 ? 0.86 : 1); c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
    c.closePath(); c.fill(); c.lineWidth = 3; c.strokeStyle = '#2a2018'; c.stroke();
    c.strokeStyle = 'rgba(40,32,24,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-R * 0.5, -R * 0.2); c.lineTo(R * 0.1, R * 0.3); c.moveTo(R * 0.2, -R * 0.5); c.lineTo(R * 0.5, R * 0.1); c.stroke();
    c.fillStyle = 'rgba(255,255,255,0.18)'; c.beginPath(); c.arc(-R * 0.35, -R * 0.35, R * 0.22, 0, TAU); c.fill();
    c.restore();
  }
  // Mind control / Black Fog: a swirling dark aura with red embers around a possessed or
  // doomed fighter (their eyes also turn pure black with a red pupil — see rigs.eyes).
  if (f.possessedBy >= 0 || f.doomT > 0) {
    c.save();
    const R = 52 + Math.sin(t * 0.18) * 6;
    const gr = c.createRadialGradient(f.x, cy, 4, f.x, cy, R);
    gr.addColorStop(0, 'rgba(8,0,14,0.6)'); gr.addColorStop(0.65, 'rgba(26,0,38,0.34)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = gr; c.beginPath(); c.arc(f.x, cy, R, 0, TAU); c.fill();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const a = t * 0.09 + i * TAU / 5; c.fillStyle = rgba('#ff1a1a', 0.5); c.beginPath(); c.arc(f.x + Math.cos(a) * R * 0.72, cy + Math.sin(a) * R * 0.5, 2.4, 0, TAU); c.fill(); }
    c.restore();
  }
  // Skyforge Surge: pulsing aura when charged, big elemental glow while unleashing
  const surging = f.state === 'attack' && f.moveKey === 'surge';
  if (f.surge >= 100 || surging) {
    const col = f.char.rig.pal.glow, pulse = 0.5 + 0.5 * Math.sin(t * 0.25);
    c.save(); c.globalCompositeOperation = 'lighter';
    const R = surging ? 80 + pulse * 34 : 42 + pulse * 8;
    const gr = c.createRadialGradient(f.x, cy, 0, f.x, cy, R);
    gr.addColorStop(0, rgba(col, surging ? 0.55 : 0.3 + 0.15 * pulse)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.beginPath(); c.arc(f.x, cy, R, 0, TAU); c.fill();
    if (!surging) { c.strokeStyle = rgba(col, 0.5 + 0.4 * pulse); c.lineWidth = 2; c.beginPath(); c.arc(f.x, cy, 34 + pulse * 5, 0, TAU); c.stroke(); }
    c.restore();
  }
  if (f.reflectT > 0) { c.strokeStyle = rgba('#c0f0ff', 0.85); c.lineWidth = 3; c.beginPath(); c.arc(f.x + f.facing * 14, cy, 48 + Math.sin(t * 0.5) * 3, -1.2, 1.2); c.stroke(); c.beginPath(); c.arc(f.x + f.facing * 14, cy, 48, Math.PI - 1.2, Math.PI + 1.2); c.stroke(); }
  if (f.isCountering()) { c.strokeStyle = rgba('#ffffff', 0.8); c.lineWidth = 3; c.beginPath(); c.arc(f.x, cy, 50 + Math.sin(t * 0.6) * 4, 0, TAU); c.stroke(); }
  // charge glow + bar
  if (f.charge > 0 && f.state === 'attack') {
    const k = Math.min(1, f.charge / ((f.move?.maxCharge) ?? 60));
    c.save(); c.globalCompositeOperation = 'lighter'; const gl = c.createRadialGradient(f.x, cy, 0, f.x, cy, 40 + k * 40 + Math.sin(t * 0.8) * 4);
    gl.addColorStop(0, rgba(f.char.rig.pal.glow, 0.5 * k + 0.1)); gl.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = gl; c.beginPath(); c.arc(f.x, cy, 90, 0, TAU); c.fill(); c.restore();
    c.fillStyle = 'rgba(0,0,0,0.6)'; c.fillRect(f.x - 20, f.y - f.h - 38, 40, 5); c.fillStyle = rgba(f.char.rig.pal.glow, 1); c.fillRect(f.x - 19, f.y - f.h - 37, 38 * k, 3);
  }
  // tag
  if (f.state !== 'respawn' || true) {
    const ty = f.y - f.h - 26 - (f.skel ? 0 : 0) + Math.sin(t * 0.1) * 1.5, tx = f.x;
    c.save(); c.font = 'bold 12px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const label = f.name.length > 7 ? f.name.slice(0, 7) : f.name, w = c.measureText(label).width + 14;
    c.fillStyle = f.color; rr(c, tx - w / 2, ty - 8, w, 16, 8); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.moveTo(tx - 5, ty + 8); c.lineTo(tx + 5, ty + 8); c.lineTo(tx, ty + 14); c.closePath(); c.fillStyle = f.color; c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.6)'; c.lineWidth = 3; c.strokeText(label, tx, ty + 0.5); c.fillText(label, tx, ty + 0.5); c.restore();
  }
  // "SURGE READY" pill so the super is discoverable
  if (f.surge >= 100 && !surging) {
    const ty = f.y - f.h - 44, tx = f.x, pulse = 0.6 + 0.4 * Math.sin(t * 0.3);
    c.save(); c.font = 'bold 10px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const label = 'SURGE READY', w = c.measureText(label).width + 12;
    c.globalAlpha = pulse; c.fillStyle = f.char.rig.pal.glow; rr(c, tx - w / 2, ty - 7, w, 14, 7); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#16121f'; c.fillText(label, tx, ty + 0.5); c.restore();
  }
}

// ------------------------------------------------------------------ items
function drawItems(c: CanvasRenderingContext2D, g: Game) {
  const t = g.time;
  for (const it of g.items) {
    const col = ITEM_COL[it.kind];
    const bob = it.grounded ? Math.sin(t * 0.08 + it.id) * 3 : 0;
    const fade = it.age < 16 ? it.age / 16 : it.age > it.life - 120 ? (Math.floor(t / 6) % 2 ? 0.35 : 1) : 1;
    const x = it.x, y = it.y + bob;
    c.save(); c.globalAlpha = fade;
    c.globalCompositeOperation = 'lighter';
    const gr = c.createRadialGradient(x, y, 0, x, y, 30);
    gr.addColorStop(0, rgba(col, 0.5)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, 30, 0, TAU); c.fill();
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = 'rgba(22,18,31,0.88)'; c.beginPath(); c.arc(x, y, 14, 0, TAU); c.fill();
    c.strokeStyle = col; c.lineWidth = 2.5; c.stroke();
    c.fillStyle = rgba(col, 0.22); c.beginPath(); c.arc(x, y, 12, 0, TAU); c.fill();
    c.fillStyle = col; c.strokeStyle = col; c.lineWidth = 2.2; c.lineJoin = 'round'; c.lineCap = 'round';
    switch (it.kind) {
      case 'heart': c.beginPath(); c.moveTo(x, y + 6); c.bezierCurveTo(x - 9, y - 1, x - 6, y - 8, x, y - 3); c.bezierCurveTo(x + 6, y - 8, x + 9, y - 1, x, y + 6); c.fill(); break;
      case 'surge': c.beginPath(); c.moveTo(x + 3, y - 8); c.lineTo(x - 4, y + 1); c.lineTo(x, y + 1); c.lineTo(x - 3, y + 8); c.lineTo(x + 4, y - 1); c.lineTo(x, y - 1); c.closePath(); c.fill(); break;
      case 'speed': c.beginPath(); c.moveTo(x - 6, y - 6); c.lineTo(x, y); c.lineTo(x - 6, y + 6); c.moveTo(x + 1, y - 6); c.lineTo(x + 7, y); c.lineTo(x + 1, y + 6); c.stroke(); break;
      case 'star': c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.5 : 8; const px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.closePath(); c.fill(); break;
    }
    c.restore();
  }
}

// ------------------------------------------------------------------ projectiles
function drawProj(c: CanvasRenderingContext2D, p: Projectile, g: Game) {
  const t = g.time + p.id, r = p.r * p.scale, a = Math.atan2(p.vy, p.vx || p.face), life = 1 - p.age / p.life;
  c.save(); c.translate(p.x, p.y);
  const glow = (rad: number, col: string, al = 0.7) => { c.save(); c.globalCompositeOperation = 'lighter'; const gr = c.createRadialGradient(0, 0, 0, 0, 0, rad); gr.addColorStop(0, rgba(col, al)); gr.addColorStop(1, rgba(col, 0)); c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rad, 0, TAU); c.fill(); c.restore(); };
  c.lineJoin = 'round'; c.lineWidth = 2; c.strokeStyle = INK;
  switch (p.kind) {
    case 'kunai': c.rotate(a); glow(18, p.col, 0.6); c.fillStyle = '#e8f6ff'; c.beginPath(); c.moveTo(12, 0); c.lineTo(-6, -4.5); c.lineTo(-3, 0); c.lineTo(-6, 4.5); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = p.col; c.beginPath(); c.arc(-9, 0, 3, 0, TAU); c.stroke(); break;
    case 'orb': case 'orb2': {
      glow(r * 2.3, p.col, 0.8); c.fillStyle = p.col; c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(-r * 0.15, -r * 0.15, r * 0.45, 0, TAU); c.fill();
      c.strokeStyle = rgba(p.col2, 0.8); c.lineWidth = 2; for (let i = 0; i < (p.kind === 'orb2' ? 3 : 1); i++) { c.beginPath(); c.arc(0, 0, r * (0.9 + i * 0.18), t * 0.15 + i, t * 0.15 + i + 2.2); c.stroke(); } break;
    }
    case 'boulder': c.rotate(t * 0.08 * p.face); c.fillStyle = p.col; c.beginPath(); for (let i = 0; i < 9; i++) { const aa = (i / 9) * TAU, rr2 = r * (0.85 + ((i * 37) % 5) * 0.06); c.lineTo(Math.cos(aa) * rr2, Math.sin(aa) * rr2); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = p.col2; c.beginPath(); c.ellipse(-r * 0.2, -r * 0.5, r * 0.4, r * 0.2, 0.4, 0, TAU); c.fill(); c.fillStyle = 'rgba(0,0,0,0.2)'; c.beginPath(); c.arc(r * 0.25, r * 0.2, r * 0.3, 0, TAU); c.fill(); break;
    case 'seed': c.rotate(a); glow(12, p.col, 0.5); c.fillStyle = p.col; c.beginPath(); c.ellipse(0, 0, 8, 4.5, 0, 0, TAU); c.fill(); c.stroke(); c.fillStyle = p.col2; c.beginPath(); c.arc(-6, 0, 3, 0, TAU); c.fill(); break;
    case 'sentry': {
      const o = g.fighters[p.owner], fire = p.data.fire ?? 0; if (fire > 0) p.data.fire--;
      const grow = Math.min(1, p.age / 14), warn = p.life - p.age < 90 && (p.age % 10 < 5);
      c.globalAlpha = warn ? 0.5 : 1; c.scale(1, grow);
      c.fillStyle = '#4f9a4a'; c.strokeStyle = INK; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(-9, 2); c.quadraticCurveTo(-5, -14, 0, -26); c.quadraticCurveTo(5, -14, 9, 2); c.closePath(); c.fill(); c.stroke();
      for (const s of [-1, 1]) { c.fillStyle = '#6ac35a'; c.beginPath(); c.ellipse(s * 13, -4, 11, 5, s * 0.5, 0, TAU); c.fill(); c.stroke(); }
      c.save(); c.translate(0, -32 + fire * 0.4); const sc = 1 + fire * 0.03; c.scale(sc, sc);
      c.fillStyle = '#f58fb4'; for (let i = 0; i < 6; i++) { c.save(); c.rotate((i / 6) * TAU + Math.sin(t * 0.04) * 0.15); c.beginPath(); c.ellipse(0, -10, 5, 9, 0, 0, TAU); c.fill(); c.stroke(); c.restore(); }
      c.fillStyle = '#ffd84a'; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.stroke(); c.fillStyle = '#3a2a1a'; c.beginPath(); c.arc(o && o.x < p.x ? -2 : 2, 0, 3, 0, TAU); c.fill(); c.restore();
      c.globalAlpha = 1; c.scale(1, 1 / grow);
      c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(-14, 8, 28, 4); c.fillStyle = '#8ee06a'; c.fillRect(-13, 9, 26 * clamp(p.hp / 16, 0, 1), 2);
      break;
    }
    case 'whip': {
      const o = g.fighters[p.owner]; c.translate(-p.x, -p.y);
      const sx = o.x + o.facing * 14, sy = o.y - 34, ex = p.x, ey = p.y; const pts: number[] = [];
      for (let i = 0; i <= 10; i++) { const k = i / 10; pts.push(sx + (ex - sx) * k, sy + (ey - sy) * k + Math.sin(k * 7 + g.time * 0.9) * 7 * Math.sin(k * Math.PI) * life); }
      c.lineCap = 'round'; c.strokeStyle = INK; c.lineWidth = 9; c.beginPath(); c.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]); c.stroke();
      c.strokeStyle = '#4f9a4a'; c.lineWidth = 5.5; c.stroke();
      c.fillStyle = '#b8ff7a'; for (let i = 2; i < 10; i += 2) { c.beginPath(); c.moveTo(pts[i * 2], pts[i * 2 + 1]); c.lineTo(pts[i * 2] + 3, pts[i * 2 + 1] - 7); c.lineTo(pts[i * 2] + 6, pts[i * 2 + 1]); c.fill(); }
      c.translate(p.x, p.y); c.fillStyle = '#f58fb4'; c.beginPath(); c.arc(0, 0, 8, 0, TAU); c.fill(); c.stroke(); break;
    }
    case 'cloud': {
      c.globalAlpha = Math.min(1, life * 3) * 0.75; for (let i = 0; i < 9; i++) { const aa = (i / 9) * TAU + t * 0.01, rad = r * 0.55 * (0.5 + 0.5 * ((i * 53) % 7) / 7); c.fillStyle = i % 3 === 0 ? rgba(p.col2, 0.45) : rgba(p.col, 0.45); c.beginPath(); c.arc(Math.cos(aa) * r * 0.45, Math.sin(aa * 1.3) * r * 0.35, rad, 0, TAU); c.fill(); }
      c.fillStyle = rgba(p.col, 0.3); c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.fill(); break;
    }
    case 'card': {
      c.rotate(t * 0.3 * p.face); glow(r * 2, p.col === '#222' ? '#aaaaff' : p.col, 0.5); c.fillStyle = '#fff'; c.strokeStyle = INK; c.beginPath(); c.roundRect(-8 * p.scale, -11 * p.scale, 16 * p.scale, 22 * p.scale, 3); c.fill(); c.stroke();
      c.fillStyle = p.col; c.font = `bold ${15 * p.scale}px serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(['♠', '♥', '♦', '♣'][p.data.suit ?? 0], 0, 1); break;
    }
    case 'sunwave': {
      c.rotate(p.face > 0 ? 0 : Math.PI); glow(r * 2.2, p.col, 0.55);
      c.fillStyle = p.col; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(-6, -r * 1.25); c.quadraticCurveTo(r * 1.5, -r * 0.3, r * 1.5, 0); c.quadraticCurveTo(r * 1.5, r * 0.3, -6, r * 1.25); c.quadraticCurveTo(r * 0.5, 0, -6, -r * 1.25); c.fill(); c.stroke();
      c.fillStyle = p.col2; c.beginPath(); c.moveTo(0, -r * 0.8); c.quadraticCurveTo(r * 1.1, -0.2, r * 1.2, 0); c.quadraticCurveTo(r * 1.1, 0.2, 0, r * 0.8); c.quadraticCurveTo(r * 0.4, 0, 0, -r * 0.8); c.fill(); break;
    }
    case 'wave': {
      c.scale(Math.sign(p.vx) || 1, 1); glow(r * 2.5, p.col, 0.5); c.fillStyle = p.col; c.strokeStyle = INK; c.beginPath(); c.moveTo(-8, 8); c.quadraticCurveTo(0, -r * 2.2, 14, -r * 1.4); c.lineTo(10, 8); c.closePath(); c.fill(); c.stroke(); c.fillStyle = p.col2; c.beginPath(); c.moveTo(-4, 6); c.quadraticCurveTo(2, -r * 1.2, 10, -r); c.lineTo(7, 6); c.fill(); break;
    }
    case 'rune': {
      if (p.armed) { glow(r * 1.6, p.col, 0.9); c.fillStyle = rgba(p.col, 0.5); c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); break; }
      const pulse = 1 + Math.sin(t * 0.15) * 0.1, ar = Math.min(1, p.age / 24);
      c.scale(1, 0.38); glow(r * 2, p.col, 0.5 * ar); c.strokeStyle = rgba(p.col, 0.4 + 0.6 * ar); c.lineWidth = 3; c.beginPath(); c.arc(0, 0, r * pulse, 0, TAU); c.stroke(); c.rotate(t * 0.04); c.beginPath(); for (let i = 0; i < 5; i++) { const aa = (i * 2 / 5) * TAU; c.lineTo(Math.cos(aa) * r * 0.85, Math.sin(aa) * r * 0.85); } c.closePath(); c.stroke(); c.strokeStyle = rgba(p.col2, ar); c.beginPath(); c.arc(0, 0, r * 0.4, 0, TAU); c.stroke(); break;
    }
    case 'skull': {
      c.scale(p.vx >= 0 ? 1 : -1, 1); glow(r * 2.6, p.col, 0.6); c.fillStyle = '#efece0'; c.strokeStyle = INK; c.beginPath(); c.arc(0, 0, r * 0.85, 0, TAU); c.fill(); c.stroke(); c.fillRect(-r * 0.5, r * 0.5, r, r * 0.4); c.strokeRect(-r * 0.5, r * 0.5, r, r * 0.4);
      c.fillStyle = p.col; c.beginPath(); c.arc(-r * 0.3, -r * 0.1, r * 0.22, 0, TAU); c.arc(r * 0.3, -r * 0.1, r * 0.22, 0, TAU); c.fill(); break;
    }
    case 'fist': {
      const o = g.fighters[p.owner]; c.save(); c.translate(-p.x, -p.y); c.strokeStyle = '#4a5666'; c.lineWidth = 3; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(o.x + o.facing * 14, o.y - 42); c.lineTo(p.x, p.y); c.stroke(); c.restore();
      c.scale(p.vx >= 0 ? 1 : -1, 1); glow(r * 2.4, p.col2, 0.7); c.fillStyle = '#a9b6c4'; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.roundRect(-r * 0.9, -r * 0.8, r * 1.8, r * 1.6, 5); c.fill(); c.stroke();
      c.fillStyle = '#ffd23a'; c.fillRect(-r * 0.9, -r * 0.2, r * 0.7, r * 0.5); c.fillStyle = '#5ef2ff'; c.fillRect(r * 0.35, -r * 0.5, r * 0.3, r); c.fillStyle = 'rgba(255,170,60,0.9)'; c.beginPath(); c.moveTo(-r * 0.9, -r * 0.4); c.lineTo(-r * 1.8 - Math.random() * 6, 0); c.lineTo(-r * 0.9, r * 0.4); c.fill(); break;
    }
    case 'flame': { const k = life; glow(r * 2.2 * (1.4 - k * 0.5), p.col, 0.7 * k + 0.1); c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(k > 0.5 ? p.col : p.col2, 0.8 * k + 0.1); c.beginPath(); c.arc(0, 0, r * (0.5 + (1 - k) * 0.8), 0, TAU); c.fill(); c.fillStyle = rgba('#ffffff', 0.5 * k); c.beginPath(); c.arc(0, 0, r * 0.3 * k, 0, TAU); c.fill(); break; }
    case 'blast': { const k = p.age / p.life; c.globalCompositeOperation = 'lighter'; glow(r * 1.4, p.col, 0.9); c.strokeStyle = rgba(p.col2, 1 - k); c.lineWidth = 8 * (1 - k) + 2; c.beginPath(); c.arc(0, 0, r * (0.4 + k * 0.7), 0, TAU); c.stroke(); break; }
    default: glow(r * 2, p.col, 0.8); c.fillStyle = p.col; c.beginPath(); c.arc(0, 0, r * 0.7, 0, TAU); c.fill();
  }
  c.restore();
}

// ------------------------------------------------------------------ particles
function drawParticles(c: CanvasRenderingContext2D, g: Game) {
  for (const p of g.particles) {
    const k = p.life / p.max;
    switch (p.k) {
      case 'dot': c.globalCompositeOperation = 'lighter'; c.fillStyle = p.col; c.globalAlpha = Math.min(1, k * 1.4); c.beginPath(); c.arc(p.x, p.y, p.size * (0.4 + k * 0.6), 0, TAU); c.fill(); break;
      case 'comet': c.globalCompositeOperation = 'lighter'; c.fillStyle = p.col; c.globalAlpha = k * 0.5; c.beginPath(); c.arc(p.x, p.y, p.size * k, 0, TAU); c.fill(); break;
      case 'dust': c.globalCompositeOperation = 'source-over'; c.globalAlpha = k * 0.55; c.fillStyle = '#e8e2d8'; c.beginPath(); c.arc(p.x, p.y, p.size, 0, TAU); c.fill(); break;
      case 'spark': c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, k * 1.5); c.strokeStyle = p.col; c.lineWidth = 2.6 * k + 0.6; c.lineCap = 'round'; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - Math.cos(p.rot) * p.size * k, p.y - Math.sin(p.rot) * p.size * k); c.stroke(); break;
      case 'ring': c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.strokeStyle = p.col; c.lineWidth = 2 + 6 * k; c.beginPath(); c.arc(p.x, p.y, p.size * (1 - k * k) + 4, 0, TAU); c.stroke(); break;
      case 'star': { c.globalCompositeOperation = 'lighter'; c.globalAlpha = k; c.fillStyle = p.col; const s = p.size * (0.4 + (1 - k) * 0.8), w = s * 0.14; c.save(); c.translate(p.x, p.y); c.rotate(p.rot * 3); c.beginPath(); for (let i = 0; i < 4; i++) { c.rotate(Math.PI / 2); c.moveTo(0, 0); c.lineTo(w, -w); c.lineTo(0, -s); c.lineTo(-w, -w); c.closePath(); } c.fill(); c.restore(); break; }
      case 'bolt': if (p.pts) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.9; c.strokeStyle = p.col; c.lineWidth = 2.4; c.lineJoin = 'round'; c.beginPath(); c.moveTo(p.pts[0], p.pts[1]); for (let i = 2; i < p.pts.length; i += 2) c.lineTo(p.pts[i], p.pts[i + 1]); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 1; c.stroke(); } break;
      case 'ghost': if (p.snap) {
        c.globalCompositeOperation = 'source-over'; c.globalAlpha = k * 0.45; c.save(); c.translate(p.x, p.y); c.scale(p.snap.facing, 1);
        const pp = new Painter(c); pp.halo = true; pp.hc = p.col; const f = p.snap.f; const v = f.view(g.time); v.sk = p.snap.sk; drawRig(pp, f.char.rig, v); c.restore();
      } break;
    }
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
}

// ------------------------------------------------------------------ main
export function renderGame(c: CanvasRenderingContext2D, g: Game, W: number, H: number, dpr: number, fps = 0) {
  Painter.shade = g.q >= 1; // cel-shading on medium/high quality
  g.updateCamera(W / dpr, H / dpr);
  const w = W / dpr, h = H / dpr;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  const st = g.stage, cam = g.cam, zoom = cam.zoom * (1 + (getSettings().reduceMotion ? 0 : g.zoomPunch));
  st.drawBg(c, w, h, cam.x, cam.y, zoom, g.time, g.q >= 1);
  c.save();
  const sh = g.shakeAmt;
  c.translate(w / 2 + (Math.random() - 0.5) * sh * 2, h / 2 + (Math.random() - 0.5) * sh * 2);
  c.scale(zoom, zoom); c.translate(-cam.x, -cam.y);
  drawTerrain(c, st, g.time);
  // victory sunburst behind the winner
  if (g.over && g.winner >= 0 && g.endT > 30) {
    const wf = g.fighters[g.winner];
    if (wf.state !== 'dead') {
      const k = clamp((g.endT - 30) / 30, 0, 1);
      c.save(); c.globalCompositeOperation = 'lighter'; c.translate(wf.x, wf.y - wf.h * 0.5); c.rotate(g.time * 0.006);
      c.fillStyle = rgba(wf.color, 0.08 * k);
      for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 460, -0.06, 0.06); c.closePath(); c.fill(); }
      c.restore();
    }
  }
  // respawn platforms
  for (const f of g.fighters) if (f.state === 'respawn') {
    c.save(); c.translate(f.x, f.y + 4); c.fillStyle = rgba(f.color, 0.35); c.beginPath(); c.ellipse(0, 4, 54, 12, 0, 0, TAU); c.fill();
    c.fillStyle = '#2a2640'; c.strokeStyle = f.color; c.lineWidth = 3; rr(c, -44, 0, 88, 9, 4); c.fill(); c.stroke(); c.restore();
  }
  // ground shadows
  for (const f of g.fighters) if (f.alive && f.grounded) { c.fillStyle = 'rgba(0,0,0,0.28)'; c.beginPath(); c.ellipse(f.x, f.y + 2, f.w * 0.55, 5, 0, 0, TAU); c.fill(); }
  drawParticlesBehind(c, g);
  drawItems(c, g);
  for (const f of g.fighters) drawFighter(c, f, g);
  for (const f of g.fighters) drawFighterFx(c, f, g);
  for (const p of g.projs) drawProj(c, p, g);
  drawParticles(c, g);
  if (g.cfg.mode === 'training' && g.training.showBoxes) drawBoxes(c, g);
  c.restore();
  // screen space
  if (g.flashA > 0) { c.fillStyle = rgba(g.flashCol, g.flashA); c.fillRect(0, 0, w, h); }
  // victory spotlight: darken the arena around the winner
  if (g.over && g.winner >= 0 && g.endT > 45) {
    const wf = g.fighters[g.winner];
    if (wf.state !== 'dead') {
      const k = clamp((g.endT - 45) / 30, 0, 1);
      const sx = w / 2 + (wf.x - cam.x) * zoom, sy = h / 2 + (wf.y - wf.h * 0.5 - cam.y) * zoom;
      const gr = c.createRadialGradient(sx, sy, 100 * zoom, sx, sy, Math.max(w, h) * 0.72);
      gr.addColorStop(0, 'rgba(4,2,14,0)'); gr.addColorStop(1, `rgba(4,2,14,${0.72 * k})`);
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // winner plate
      if (g.endT > 110) {
        const a = clamp((g.endT - 110) / 20, 0, 1);
        const py = h / 2 + (wf.y - wf.h - 52 - cam.y) * zoom;
        c.save(); c.globalAlpha = a; c.translate(w / 2 + (wf.x - cam.x) * zoom, py); c.transform(1, 0, -0.18, 1, 0, 0);
        c.font = 'italic 17px "Archivo Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        const label = `${wf.name} WINS`;
        const tw = c.measureText(label).width + 30;
        c.fillStyle = '#16121f'; c.fillRect(-tw / 2 - 3, -16, tw + 6, 32);
        c.fillStyle = wf.color; c.fillRect(-tw / 2, -13, tw, 26);
        c.fillStyle = '#fff'; c.strokeStyle = 'rgba(0,0,0,0.55)'; c.lineWidth = 3; c.lineJoin = 'round';
        c.strokeText(label, 0, 1); c.fillText(label, 0, 1);
        c.restore();
      }
    }
  }
  drawOffscreen(c, g, w, h, zoom);
  drawHud(c, g, w, h);
  if (fps) { c.fillStyle = 'rgba(0,0,0,0.5)'; c.fillRect(6, 6, 64, 20); c.fillStyle = '#9f9'; c.font = '12px monospace'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(`${fps} FPS`, 12, 16); }
}

function drawParticlesBehind(c: CanvasRenderingContext2D, g: Game) { void c; void g; }

function drawBoxes(c: CanvasRenderingContext2D, g: Game) {
  c.lineWidth = 1.5;
  for (const f of g.fighters) {
    const r = f.hurtRect(); c.strokeStyle = f.hittable() ? 'rgba(80,160,255,0.9)' : 'rgba(255,255,255,0.5)'; c.fillStyle = 'rgba(80,160,255,0.12)'; c.fillRect(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1); c.strokeRect(r.x1, r.y1, r.x2 - r.x1, r.y2 - r.y1);
    for (const hb of f.activeHits()) { c.fillStyle = hb.hb.grab ? 'rgba(255,230,60,0.35)' : 'rgba(255,60,60,0.35)'; c.strokeStyle = hb.hb.grab ? '#ffe03c' : '#ff4a4a'; c.beginPath(); c.arc(hb.x, hb.y, hb.r, 0, TAU); c.fill(); c.stroke(); }
    c.fillStyle = '#fff'; for (const j of [f.skel.hF, f.skel.fF, f.skel.propTip]) { c.beginPath(); c.arc(f.x + f.facing * j.x, f.y + j.y, 2, 0, TAU); c.fill(); }
  }
  for (const p of g.projs) { c.strokeStyle = '#ff9a3a'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.stroke(); }
}

function drawOffscreen(c: CanvasRenderingContext2D, g: Game, w: number, h: number, zoom: number) {
  for (const f of g.fighters) {
    if (f.state === 'dead') continue;
    const sx = w / 2 + (f.x - g.cam.x) * zoom, sy = h / 2 + (f.y - f.h / 2 - g.cam.y) * zoom, m = 26;
    if (sx > m && sx < w - m && sy > m && sy < h - m) continue;
    const ex = clamp(sx, m, w - m), ey = clamp(sy, m, h - m), a = Math.atan2(sy - h / 2, sx - w / 2);
    c.save(); c.translate(ex, ey); c.rotate(a);
    c.fillStyle = f.color; c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(24, 0); c.lineTo(8, -12); c.lineTo(8, 12); c.closePath(); c.fill(); c.stroke(); c.restore();
    c.fillStyle = f.color; c.beginPath(); c.arc(ex, ey, 14, 0, TAU); c.fill(); c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.name.slice(0, 3), ex, ey + 1);
  }
}

function pctColor(p: number) {
  const k = clamp(p / 180, 0, 1);
  const r = 255, gch = Math.round(255 - k * 205), b = Math.round(255 - k * 235);
  return `rgb(${r},${gch},${b})`;
}

/** Paint a portrait directly (uncached). Used to bake the cached bitmaps below. */
function renderPortrait(c: CanvasRenderingContext2D, ci: number, cx: number, cy: number, r: number, col: string, costume = 0) {
  const f = portraitFighter(ci); f.posePreview('idle', 0);
  const rig = ROSTER[ci].rig;
  Painter.shade = true;
  c.save(); c.filter = costumeFilter(costume);
  c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.clip();
  // A mini in-arena "screenshot": tinted sky, a ground ledge, then the ACTUAL full-body
  // fighter rendered feet-to-head (same rig as in battle) — not an abstract face crop.
  const bg = c.createLinearGradient(cx, cy - r, cx, cy + r);
  bg.addColorStop(0, shade(ROSTER[ci].color, -0.18)); bg.addColorStop(0.62, shade(ROSTER[ci].color, -0.5)); bg.addColorStop(1, shade(ROSTER[ci].color, -0.72));
  c.fillStyle = bg; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  const glow = c.createRadialGradient(cx, cy - r * 0.4, r * 0.1, cx, cy - r * 0.4, r * 1.1);
  glow.addColorStop(0, rgba(ROSTER[ci].color, 0.4)); glow.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = glow; c.fillRect(cx - r, cy - r, r * 2, r * 2);
  // ground ledge the fighter stands on
  c.fillStyle = shade(ROSTER[ci].color, -0.62); c.fillRect(cx - r, cy + r * 0.82, r * 2, r * 0.3);
  c.fillStyle = rgba('#ffffff', 0.16); c.fillRect(cx - r, cy + r * 0.82, r * 2, 2);
  // full-body render framed to the disc (158 ≈ rig height in local units, as in preview)
  const s = (r * 1.82) / 158;
  c.translate(cx, cy + r * 0.86); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 2, 30, 5, 0, 0, TAU); c.fill();
  c.translate(0, -(rig.hover ?? 0));
  paintFighter(c, f, 0, null); c.restore();
  c.strokeStyle = col; c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke();
}

// Portraits are static (idle pose), but the HUD used to repaint a full cel-shaded rig for
// every fighter on every frame — dozens of clipped gradients × 4 fighters × 60fps. Bake
// each (fighter, ring colour, costume) once into an offscreen bitmap and blit it instead.
const PORTRAIT_PX = 160;
const portraitBitmaps = new Map<string, HTMLCanvasElement>();
function portraitBitmap(ci: number, col: string, costume: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || !document.createElement) return null;
  const key = `${ci}|${col}|${costume}`;
  const hit = portraitBitmaps.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = cv.height = PORTRAIT_PX;
  const bc = cv.getContext('2d');
  if (!bc) return null;
  renderPortrait(bc, ci, PORTRAIT_PX / 2, PORTRAIT_PX / 2, PORTRAIT_PX / 2 - 3, col, costume);
  if (portraitBitmaps.size >= 72) { const oldest = portraitBitmaps.keys().next().value; if (oldest !== undefined) portraitBitmaps.delete(oldest); }
  portraitBitmaps.set(key, cv);
  return cv;
}

export function drawPortrait(c: CanvasRenderingContext2D, ci: number, cx: number, cy: number, r: number, col: string, costume = 0) {
  Painter.shade = true;
  const bm = portraitBitmap(ci, col, costume);
  if (bm) {
    // bitmap circle radius is (PORTRAIT_PX/2 - 3); scale so it lands exactly on r
    const k = r / (PORTRAIT_PX / 2 - 3), s = PORTRAIT_PX * k;
    c.drawImage(bm, cx - s / 2, cy - s / 2, s, s);
    return;
  }
  renderPortrait(c, ci, cx, cy, r, col, costume);
}

function drawHud(c: CanvasRenderingContext2D, g: Game, w: number, h: number) {
  const fs = g.fighters, n = fs.length; if (!n) return;
  const S = clamp(Math.min(w / 900, h / 560), 0.55, 1.25), pw = 200 * S, ph = 78 * S, gap = 14 * S;
  const total = n * pw + (n - 1) * gap, x0 = (w - total) / 2, y0 = h - ph - 10 * S;
  fs.forEach((f, i) => {
    const x = x0 + i * (pw + gap), y = y0;
    c.fillStyle = 'rgba(10,8,22,0.72)'; rr(c, x, y, pw, ph, 12 * S); c.fill();
    c.strokeStyle = f.color; c.lineWidth = 3; c.stroke();
    c.fillStyle = f.color; rr(c, x, y, pw, 7 * S, 4); c.fill();
    drawPortrait(c, ROSTER.indexOf(f.char), x + 30 * S, y + 42 * S, 24 * S, f.color, f.costume);
    c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillStyle = '#fff'; c.font = `bold ${12 * S}px system-ui`;
    c.fillText(`${f.name}${f.cpu ? ' · CPU' : ''}`, x + 60 * S, y + 24 * S);
    const bump = 1 + Math.min(0.3, f.comboT > 70 ? 0.3 : 0), pct = Math.floor(f.percent);
    c.save(); c.translate(x + 60 * S, y + 62 * S); c.scale(bump, bump); c.font = `900 ${34 * S}px system-ui`; c.lineWidth = 5 * S; c.strokeStyle = '#000'; c.lineJoin = 'round';
    c.strokeText(String(pct), 0, 0); c.fillStyle = pctColor(f.percent); c.fillText(String(pct), 0, 0);
    const tw = c.measureText(String(pct)).width; c.font = `900 ${16 * S}px system-ui`; c.strokeText('%', tw + 2, 0); c.fillText('%', tw + 2, 0); c.restore();
    // stocks
    if (g.cfg.mode === 'stock' || g.suddenDeath) {
      const cnt = Math.max(0, f.stocks);
      if (cnt <= 5) for (let k = 0; k < cnt; k++) { c.fillStyle = ROSTER[ROSTER.indexOf(f.char)].color; c.strokeStyle = '#fff'; c.lineWidth = 1.5; c.beginPath(); c.arc(x + pw - 14 * S - k * 15 * S, y + 22 * S, 6 * S, 0, TAU); c.fill(); c.stroke(); }
      else { c.fillStyle = '#fff'; c.textAlign = 'right'; c.font = `bold ${12 * S}px system-ui`; c.fillText(`× ${cnt}`, x + pw - 10 * S, y + 26 * S); }
    } else if (g.cfg.mode === 'time') { c.fillStyle = '#fff'; c.textAlign = 'right'; c.font = `bold ${13 * S}px system-ui`; c.fillText(`KO ${f.kos}  ✕ ${f.falls}`, x + pw - 10 * S, y + 24 * S); }
    // shield / gauge mini bars
    c.fillStyle = 'rgba(255,255,255,0.15)'; c.fillRect(x + 62 * S, y + ph - 9 * S, pw - 74 * S, 3 * S); c.fillStyle = f.shield < 30 ? '#ff6a6a' : '#7fd4ff'; c.fillRect(x + 62 * S, y + ph - 9 * S, (pw - 74 * S) * f.shield / 100, 3 * S);
    // surge meter (pulses white when the super is ready)
    const sw = pw - 74 * S, sx = x + 62 * S, sy = y + ph - 14 * S, full = f.surge >= 100, pulse = 0.55 + 0.45 * Math.sin(g.time * 0.3);
    c.fillStyle = 'rgba(255,255,255,0.12)'; c.fillRect(sx, sy, sw, 3 * S);
    c.fillStyle = full ? rgba('#ffffff', pulse) : rgba(f.char.rig.pal.glow, 0.95); c.fillRect(sx, sy, sw * Math.min(1, f.surge / 100), 3 * S);
    if (f.char.id === 'dynamo') for (let k = 0; k < 3; k++) { c.fillStyle = k < f.gauge ? '#5ef2ff' : 'rgba(255,255,255,0.15)'; c.fillRect(x + pw - 52 * S + k * 14 * S, y + 40 * S, 11 * S, 5 * S); }
  });
  // timer
  if (g.cfg.mode !== 'training') {
    const sec = g.cfg.mode === 'time' ? Math.ceil(g.timeLeft / 60) : Math.floor(Math.max(0, g.time - 150) / 60);
    const txt = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    c.fillStyle = 'rgba(10,8,22,0.7)'; rr(c, w / 2 - 50 * S, 8 * S, 100 * S, 34 * S, 10 * S); c.fill();
    c.fillStyle = g.cfg.mode === 'time' && sec <= 10 ? '#ff6a6a' : '#fff'; c.font = `900 ${24 * S}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, w / 2, 26 * S);
  }
  if (g.suddenDeath && !g.over) {
    const pulse = 0.7 + 0.3 * Math.sin(g.time * 0.2);
    c.fillStyle = rgba('#ff4a4a', pulse); c.font = `900 ${13 * S}px system-ui`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('SUDDEN DEATH', w / 2, 54 * S);
  }
  // announce
  if (g.announce.t > 0) {
    const a = g.announce, k = Math.min(1, a.t / 14), s = (1 + (1 - k) * 0.8) * S;
    c.save(); c.translate(w / 2, h * 0.32); c.scale(s, s); c.globalAlpha = Math.min(1, a.t / 10); c.font = '900 84px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 14; c.strokeStyle = '#14101c'; c.strokeText(a.text, 0, 0); const gr = c.createLinearGradient(0, -40, 0, 40); gr.addColorStop(0, '#fff7c0'); gr.addColorStop(1, '#ff9a3a'); c.fillStyle = gr; c.fillText(a.text, 0, 0); c.restore();
  }
  // training readout
  if (g.cfg.mode === 'training') {
    const f = fs[0], T = g.training, d = fs[1] ?? fs[0];
    c.fillStyle = 'rgba(10,8,22,0.7)'; rr(c, 10, 10, 250 * S, 96 * S, 10); c.fill(); c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.font = `bold ${12 * S}px ui-monospace, monospace`;
    const lines = [`Last hit: ${T.lastDmg.toFixed(1)}%  (${T.lastMove || '-'})`, `Launch speed: ${T.lastKb.toFixed(1)}`, `Combo: ${d.comboHits} hits / ${d.comboDmg.toFixed(1)}%`, f.move ? `Move: ${f.move.name}  S${f.move.startup} A${f.move.active} R${f.move.recovery}  f${f.mf}` : `State: ${f.state}`, `Dummy: ${T.dummy}`];
    lines.forEach((l, i) => c.fillText(l, 20, 28 * S + i * 15 * S));
  }
}

// ------------------------------------------------------------------ UI helpers
export function drawCharPreview(c: CanvasRenderingContext2D, ci: number, w: number, h: number, t: number, anim: string, key: string, haloCol: string | null, scale = 1, costume = 0) {
  const f = portraitFighter(ci, 1);
  c.clearRect(0, 0, w, h);
  f.posePreview(anim, t, key);
  Painter.shade = true;
  c.save();
  c.filter = costumeFilter(costume);
  const s = (h / 158) * scale;
  c.translate(w / 2, h * 0.92); c.scale(s, s);
  c.fillStyle = 'rgba(0,0,0,0.3)'; c.beginPath(); c.ellipse(0, 2, 34, 6, 0, 0, TAU); c.fill();
  c.translate(0, -(ROSTER[ci].rig.hover ?? 0) * (1 + Math.sin(t * 0.07) * 0.3));
  // preview fighters show a slight lean toward viewer-right
  if (f.state === 'attack' && f.trail) { /* no trail in preview */ }
  paintFighter(c, f, t, haloCol);
  c.restore();
}

export function drawStageThumb(c: CanvasRenderingContext2D, si: number, w: number, h: number, t: number) {
  const st = STAGE_DEFS[si].create();
  c.save(); c.beginPath(); c.rect(0, 0, w, h); c.clip();
  st.drawBg(c, w, h, 0, 0, 1, t, false);
  const z = Math.min(w / 900, h / 560) * 1.0;
  c.translate(w / 2, h * 0.72); c.scale(z, z);
  for (let i = 0; i < 60; i++) st.update({ fighters: [], snd() { /* */ }, shake() { /* */ }, flash() { /* */ } } as never, t + i);
  drawTerrain(c, st, t);
  c.restore();
}
