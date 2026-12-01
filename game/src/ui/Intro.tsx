// Opening cinematic, inspired by platform-fighter reveal trailers:
// a light streak, rapid fighter cut-ins (each showing a signature attack),
// the full 24-fighter roster lining up, a clash cross-flash and the logo slam.
// Any input skips. The timeline is frame-deterministic so it always plays through.
import { useEffect, useRef } from 'react';
import { Fighter } from '../engine/fighter';
import { ROSTER } from '../engine/characters';
import { PUBLIC_COUNT } from '../engine/secret';
import { paintFighter } from '../engine/render';
import { audio } from '../engine/audio';
import { input } from '../engine/input';
import { ChevronRightIcon } from './Icons';

const END = 840; // ~14s at 60fps
const sr = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (v: number) => 1 - Math.pow(1 - clamp01(v), 3);
const easeIn = (v: number) => Math.pow(clamp01(v), 3);
const backOut = (v: number) => { const t = clamp01(v) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };

// cut-in montage: [roster index, move key] — chosen to show off the new, distinct animations
// Sol overhead blade · Jinx roundhouse · Skar mantis special · Talon wing sweep · Gorrum slam · Zephyra ninja special
const CUTS: [number, string][] = [[0, 'fsmash'], [6, 'fsmash'], [16, 'sspec'], [13, 'fsmash'], [4, 'fsmash'], [2, 'sspec']];
const CUT_LEN = 70, CUT_START = 60;
const LINE_START = CUT_START + CUTS.length * CUT_LEN;      // 480
const CLASH_START = LINE_START + 140;                       // 620
const LOGO_START = CLASH_START + 80;                        // 700
const MID = (PUBLIC_COUNT - 1) / 2;                         // public roster only — the secret fighter stays hidden
const CLASH_A = 0, CLASH_B = 16;                            // Sol vs Skar — contrasting silhouettes

const SFX_AT: [number, string, number][] = [
  [6, 'warp', 0.8], [40, 'fire', 0.7],
  ...CUTS.flatMap((_, i): [number, string, number][] => [[CUT_START + i * CUT_LEN + 4, 'heavySwing', 0.8], [CUT_START + i * CUT_LEN + 40, 'hit2', 0.9]]),
  [LINE_START + 8, 'charge', 0.8], [LINE_START + 70, 'magic', 0.7],
  [CLASH_START + 40, 'hit3', 1], [CLASH_START + 41, 'explode', 0.8],
  [LOGO_START + 16, 'go', 1], [LOGO_START + 62, 'win', 0.9],
];

export function Intro({ onDone }: { onDone: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const doneRef = useRef(false);

  useEffect(() => {
    const canvas = cv.current!, c = canvas.getContext('2d')!;
    const fighters = ROSTER.map((r) => new Fighter(0, r, ''));
    let raf = 0, t = 0, W = 0, H = 0, dpr = 1, last = performance.now(), acc = 0;
    const played = new Set<number>();
    const hadAudio = !!audio.ctx;
    if (hadAudio) audio.startMusic(7); // Lifelight-inspired opening theme
    try { document.fonts?.load('italic 100px "Archivo Black"'); document.fonts?.load('800 italic 30px "Barlow Condensed"'); } catch { /* ignore */ }

    const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = window.innerWidth; H = window.innerHeight; canvas.width = W * dpr; canvas.height = H * dpr; };
    resize();
    window.addEventListener('resize', resize);

    const finish = (fromPointer = false) => {
      if (doneRef.current) return; doneRef.current = true; if (hadAudio) audio.stopMusic();
      if (fromPointer) { // don't let this gesture's click fall through onto the next screen
        const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', swallow, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 450);
      }
      onDone();
    };
    const onKey = (e: KeyboardEvent) => { if (!e.repeat) { e.preventDefault(); finish(false); } };
    const onPtr = (e: PointerEvent) => { e.preventDefault(); finish(true); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPtr);

    // ---- drawing helpers --------------------------------------------
    const drawFighter = (ci: number, x: number, y: number, s: number, facing: number, anim: string, key: string, pt: number, halo: string | null, alpha = 1) => {
      const f = fighters[ci];
      f.posePreview(anim, pt, key);
      c.save(); c.globalAlpha = alpha; c.translate(x, y); c.scale(s * facing, s);
      paintFighter(c, f, pt, halo);
      c.restore();
    };
    const speedLines = (u: number, col: string, n = 22) => {
      c.save(); c.globalAlpha = 0.5;
      for (let i = 0; i < n; i++) {
        const y = sr(i + 40) * H, len = 60 + sr(i + 80) * 220, sp = 26 + sr(i) * 30;
        const x = W + 100 - ((u * sp + sr(i + 7) * (W + 300)) % (W + 400));
        c.fillStyle = col; c.globalAlpha = 0.1 + sr(i + 3) * 0.25;
        c.fillRect(x, y, len, 1.5 + sr(i + 11) * 2.5);
      }
      c.restore();
    };
    const slashFlash = (u: number) => { // u: 0..1 life of the flash
      if (u <= 0 || u >= 1) return;
      const a = u < 0.25 ? u / 0.25 : 1 - (u - 0.25) / 0.75;
      c.save(); c.translate(W / 2, H / 2); c.rotate(-0.32);
      c.globalAlpha = a;
      c.fillStyle = '#ffffff'; c.fillRect(-W, -H * 0.045 * (1 + u), W * 2, H * 0.09 * (1 + u));
      c.globalAlpha = a * 0.8; c.fillStyle = '#ffc93a'; c.fillRect(-W, H * 0.06, W * 2, H * 0.018);
      c.fillRect(-W, -H * 0.09, W * 2, H * 0.012);
      c.restore();
    };
    const crossFlash = (u: number) => { // expanding 4-point star
      if (u <= 0 || u >= 1) return;
      const r = (0.12 + easeOut(u) * 1.5) * Math.max(W, H), a = u < 0.2 ? u / 0.2 : 1 - easeIn((u - 0.2) / 0.8);
      c.save(); c.translate(W / 2, H / 2); c.rotate(0.3 + u * 0.15); c.globalAlpha = a;
      c.beginPath();
      c.moveTo(0, -r); c.lineTo(r * 0.09, -r * 0.09); c.lineTo(r, 0); c.lineTo(r * 0.09, r * 0.09);
      c.lineTo(0, r); c.lineTo(-r * 0.09, r * 0.09); c.lineTo(-r, 0); c.lineTo(-r * 0.09, -r * 0.09);
      c.closePath();
      c.fillStyle = '#fff8e0'; c.fill(); c.lineWidth = 8; c.strokeStyle = '#ffc93a'; c.stroke();
      c.restore();
    };
    const rays = (cx: number, cy: number, rot: number, col: string, alpha: number) => {
      c.save(); c.translate(cx, cy); c.rotate(rot); c.globalAlpha = alpha; c.fillStyle = col;
      const R = Math.max(W, H) * 1.2;
      for (let i = 0; i < 14; i++) {
        c.rotate((Math.PI * 2) / 14);
        c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, R, -0.055, 0.055); c.closePath(); c.fill();
      }
      c.restore();
    };
    const embers = (tt: number, n = 36) => {
      c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const sp = 0.5 + sr(i + 200) * 1.4, ph = (tt * sp * 0.012 + sr(i + 300)) % 1;
        const x = sr(i + 400) * W + Math.sin(tt * 0.02 + i) * 24, y = H + 20 - ph * (H + 60);
        c.globalAlpha = (1 - ph) * 0.7; c.fillStyle = sr(i + 500) > 0.3 ? '#ffb347' : '#ffe27a';
        c.beginPath(); c.arc(x, y, 1.5 + sr(i + 600) * 3, 0, 7); c.fill();
      }
      c.restore();
    };
    const vignette = () => {
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(2,1,10,0.6)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    };
    const nameTag = (ci: number, u: number) => {
      const ch = ROSTER[ci], a = easeOut((u - 6) / 10) * (u > 56 ? 1 - (u - 56) / 12 : 1);
      if (a <= 0) return;
      const x = -40 + easeOut((u - 6) / 12) * 40;
      c.save(); c.globalAlpha = clamp01(a); c.translate(x + W * 0.055, H * 0.8); c.transform(1, 0, -0.18, 1, 0, 0);
      c.fillStyle = '#16121f'; c.fillRect(-14, -46, 360, 66);
      c.fillStyle = ch.color; c.fillRect(-14, -46, 8, 66);
      c.font = 'italic 34px "Archivo Black", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
      c.fillStyle = '#fff'; c.fillText(ch.name.toUpperCase(), 12, -12);
      c.font = '700 15px "Barlow Condensed", sans-serif'; c.fillStyle = ch.color;
      c.fillText(ch.title.toUpperCase(), 13, 10);
      c.restore();
    };
    const logo = (u: number) => { // u: frames since LOGO_START
      const k = backOut((u - 14) / 16);
      if (u < 14) return;
      const size = Math.min(W * 0.16, H * 0.24), cx = W / 2, cy = H * 0.44;
      const shake = u < 26 ? (26 - u) * 0.8 : 0;
      c.save();
      c.translate(cx + (sr(u) - 0.5) * shake, cy + (sr(u + 9) - 0.5) * shake);
      c.transform(1, 0, -0.12, 1, 0, 0); c.scale(k, k);
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
      const word = (txt: string, px: number, y: number, x: number) => {
        c.font = `italic ${px}px "Archivo Black", sans-serif`;
        c.lineWidth = px * 0.17; c.strokeStyle = '#16121f'; c.strokeText(txt, x, y);
        const g = c.createLinearGradient(0, y - px * 0.55, 0, y + px * 0.55);
        g.addColorStop(0, '#fffbe0'); g.addColorStop(0.32, '#ffe27a'); g.addColorStop(0.55, '#ffb02e'); g.addColorStop(0.78, '#ff7a1f'); g.addColorStop(1, '#ff3d55');
        c.fillStyle = g; c.fillText(txt, x, y);
      };
      word('SKYFORGE', size * 0.5, -size * 0.62, -size * 0.16);
      word('ARENA', size, size * 0.12, size * 0.1);
      // cross accent
      c.save(); c.translate(size * 1.62, -size * 0.95); c.rotate(0.32);
      const r = size * 0.3;
      c.beginPath(); c.moveTo(0, -r); c.lineTo(r * 0.14, -r * 0.14); c.lineTo(r, 0); c.lineTo(r * 0.14, r * 0.14); c.lineTo(0, r); c.lineTo(-r * 0.14, r * 0.14); c.lineTo(-r, 0); c.lineTo(-r * 0.14, -r * 0.14); c.closePath();
      c.fillStyle = '#ffc93a'; c.fill(); c.lineWidth = 4; c.strokeStyle = '#16121f'; c.stroke(); c.restore();
      c.restore();
      // tagline
      const ta = clamp01((u - 66) / 20);
      if (ta > 0) {
        c.save(); c.globalAlpha = ta; c.font = '700 italic 20px "Barlow Condensed", sans-serif';
        c.textAlign = 'center'; c.fillStyle = '#ffd88a';
        c.fillText('T W E N T Y - F O U R   F I G H T E R S   ·   O N E   A R E N A', cx, cy + size * 0.85);
        c.restore();
      }
    };

    // ---- scene render -------------------------------------------------
    const render = () => {
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      c.fillStyle = '#05030e'; c.fillRect(0, 0, W, H);
      const shakeX = (n: number) => (sr(t * 3 + n) - 0.5) * n;

      if (t < CUT_START) {
        // streak of light
        const u = t / CUT_START;
        for (let i = 0; i < 60; i++) { c.globalAlpha = 0.2 + sr(i) * 0.5; c.fillStyle = '#cfd8ff'; c.fillRect(sr(i + 1) * W, sr(i + 2) * H, 1.6, 1.6); }
        c.globalAlpha = 1;
        const px = easeIn(u) * W * 1.2 - W * 0.1, py = H * 0.85 - easeOut(u) * H * 0.7 + Math.sin(u * 9) * 20;
        c.save(); c.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 26; i++) {
          const k = i / 26, tx = px - k * 260 * u, ty = py + k * 150 * u + Math.sin((u - k * 0.1) * 9) * 18 * k;
          c.globalAlpha = (1 - k) * 0.8; c.fillStyle = k < 0.3 ? '#fff6d8' : '#ffb02e';
          c.beginPath(); c.arc(tx, ty, (1 - k) * 10 + 1, 0, 7); c.fill();
        }
        c.globalAlpha = 1; c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, 7, 0, 7); c.fill();
        c.restore();
      } else if (t < LINE_START) {
        // fighter cut-ins — each shows a signature attack from the new animation library
        const i = Math.floor((t - CUT_START) / CUT_LEN), u = (t - CUT_START) % CUT_LEN;
        const [ci, key] = CUTS[i], ch = ROSTER[ci];
        const dir = i % 2 === 0 ? 1 : -1;
        c.save(); c.translate(shakeX(u > 40 && u < 50 ? 7 : 0), 0);
        c.fillStyle = '#0a0718'; c.fillRect(-20, 0, W + 40, H);
        c.save(); c.transform(1, 0, -0.35, 1, 0, 0);
        c.fillStyle = ch.color + '30'; c.fillRect(W * 0.35, 0, W * 0.75, H);
        c.fillStyle = ch.color + '1c'; c.fillRect(W * 0.2, 0, W * 0.12, H);
        c.restore();
        speedLines(u, '#ffffff');
        const s = H * 0.0052;
        const enter = easeOut(u / 14);
        const fx = W / 2 + dir * (1 - enter) * W * 0.7, fy = H * 0.82;
        // time-scale the attack so the strike lands exactly on the slash (u=40)
        const mv = ch.moves[key];
        const strikeT = ((mv?.startup ?? 14) + 2) / 0.7;
        const pt = u <= 40 ? (u / 40) * strikeT : strikeT;
        if (u < 20) for (let k = 1; k <= 3; k++) drawFighter(ci, fx - dir * k * 55, fy, s, dir, 'attack', key, pt, ch.color, 0.16 * (4 - k));
        drawFighter(ci, fx, fy, s, dir, 'attack', key, pt, null);
        slashFlash((u - 40) / 16);
        nameTag(ci, u);
        if (u > 60) { const wu = (u - 60) / 10; c.save(); c.transform(1, 0, -0.35, 1, 0, 0); c.fillStyle = '#05030e'; c.fillRect(-W * 0.4 + W * 1.8 * (1 - easeIn(wu)) - W, 0, W * 2, H); c.restore(); }
        c.restore();
      } else if (t < CLASH_START) {
        // full 24-fighter lineup, camera pan, colour sweep
        const u = t - LINE_START, pan = easeOut(u / 140) * 2 - 1; // -1..1
        const sky = c.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, '#131033'); sky.addColorStop(0.7, '#2a1a4a'); sky.addColorStop(1, '#0a0718');
        c.fillStyle = sky; c.fillRect(0, 0, W, H);
        rays(W / 2, H * 0.9, t * 0.002, '#ffc93a', 0.05);
        const gy = H * 0.84, spacing = W * 0.13, camX = pan * spacing * MID;
        c.fillStyle = '#0c0920'; c.fillRect(0, gy, W, H - gy);
        c.fillStyle = '#ffc93a'; c.globalAlpha = 0.5; c.fillRect(0, gy, W, 3); c.globalAlpha = 1;
        const s = H * 0.0032;
        for (let i = 0; i < PUBLIC_COUNT; i++) {
          const x = W / 2 + (i - MID) * spacing - camX;
          if (x < -120 || x > W + 120) continue;
          const lit = x < W / 2 + (pan + 1) * W * 0.5 - W * 0.5 + 40;
          drawFighter(i, x, gy, s, i % 2 === 0 ? 1 : -1, 'idle', 'jab1', t + i * 37, lit ? null : '#1e1836');
          if (lit) { c.save(); c.globalAlpha = 0.35; c.fillStyle = ROSTER[i].color; c.beginPath(); c.ellipse(x, gy + 4, 34, 6, 0, 0, 7); c.fill(); c.restore(); }
        }
        c.save(); c.font = '700 italic 18px "Barlow Condensed", sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd88a'; c.globalAlpha = clamp01((u - 30) / 20);
        c.fillText('T W E N T Y - F O U R   F I G H T E R S', W / 2, H * 0.16); c.restore();
      } else if (t < LOGO_START) {
        // the clash — Sol's overhead blade meets Skar's spinning mantis slash
        const u = t - CLASH_START;
        c.fillStyle = '#0a0718'; c.fillRect(0, 0, W, H);
        speedLines(u, '#ffc93a', 16);
        const gy = H * 0.8, s = H * 0.0048;
        const rush = easeIn(Math.min(1, u / 40));
        const lx = -100 + rush * (W / 2 - 60 - (-100)), rx = W + 100 - rush * (W + 100 - (W / 2 + 60));
        c.save(); c.translate(shakeX(u > 40 && u < 56 ? 10 : 0), shakeX(u > 40 && u < 56 ? 6 : 0));
        if (u < 40) {
          drawFighter(CLASH_A, lx - 50, gy, s, 1, 'run', 'jab1', t, ROSTER[CLASH_A].color, 0.25);
          drawFighter(CLASH_A, lx, gy, s, 1, 'run', 'jab1', t, null);
          drawFighter(CLASH_B, rx + 50, gy, s, -1, 'run', 'jab1', t + 9, ROSTER[CLASH_B].color, 0.25);
          drawFighter(CLASH_B, rx, gy, s, -1, 'run', 'jab1', t + 9, null);
        } else {
          const st0 = ((ROSTER[CLASH_A].moves.fsmash?.startup ?? 14) + 2) / 0.7;
          const st1 = ((ROSTER[CLASH_B].moves.fsmash?.startup ?? 14) + 2) / 0.7;
          drawFighter(CLASH_A, W / 2 - 60, gy, s, 1, 'attack', 'fsmash', st0, null);
          drawFighter(CLASH_B, W / 2 + 60, gy, s, -1, 'attack', 'fsmash', st1, null);
          c.save(); c.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 20; i++) {
            const a = sr(i + 50) * 6.28, d = (u - 40) * (3 + sr(i + 60) * 7);
            c.globalAlpha = Math.max(0, 1 - (u - 40) / 30); c.fillStyle = i % 2 ? '#ffc93a' : '#fff';
            c.beginPath(); c.arc(W / 2 + Math.cos(a) * d, gy - 70 + Math.sin(a) * d, 2.5, 0, 7); c.fill();
          }
          c.restore();
        }
        c.restore();
        crossFlash((u - 40) / 40);
      } else {
        // logo slam
        const u = t - LOGO_START;
        const g = c.createRadialGradient(W / 2, H * 0.44, 0, W / 2, H * 0.44, Math.max(W, H) * 0.8);
        g.addColorStop(0, '#241a4e'); g.addColorStop(1, '#070512');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        rays(W / 2, H * 0.44, t * 0.004, '#ffc93a', 0.09);
        embers(t);
        logo(u);
        if (u > END - LOGO_START - 24) { c.globalAlpha = easeIn((u - (END - LOGO_START - 24)) / 24); c.fillStyle = '#05030e'; c.fillRect(0, 0, W, H); c.globalAlpha = 1; }
      }

      // letterbox during the movie, retract for the logo
      const bar = t < LOGO_START ? 1 : Math.max(0, 1 - (t - LOGO_START) / 20);
      if (bar > 0) { c.fillStyle = '#020108'; c.fillRect(0, 0, W, H * 0.085 * bar); c.fillRect(0, H - H * 0.085 * bar, W, H * 0.085 * bar); }
      vignette();
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      acc += Math.min(100, Math.max(0, now - last)); last = now;
      let stepped = false;
      while (acc >= 1000 / 60) {
        acc -= 1000 / 60; t++; stepped = true;
        for (let i = 0; i < SFX_AT.length; i++) {
          const [at, name, v] = SFX_AT[i];
          if (t >= at && !played.has(i)) { played.add(i); if (hadAudio) audio.sfx(name, v); }
        }
        if (input.navEvents().some((e) => e.ev === 'ok' || e.ev === 'start' || e.ev === 'back')) { finish(); return; }
      }
      if (t >= END) { finish(); return; }
      if (stepped) render();
    };
    raf = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onPtr);
      if (hadAudio) audio.stopMusic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0 bg-[#05030e]">
      <canvas ref={cv} className="absolute inset-0 h-full w-full" />
      <div className="press-pulse absolute bottom-4 right-5 z-10 flex items-center gap-1.5 font-ui text-sm font-bold uppercase tracking-[0.24em] text-white/60">
        Skip <ChevronRightIcon size={16} />
      </div>
    </div>
  );
}
