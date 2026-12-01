// Lightweight canvas confetti for the victory screen.
import { useEffect, useRef } from 'react';
import { getSettings } from '../engine/settings';

interface Piece { x: number; y: number; vx: number; vy: number; rot: number; vr: number; w: number; h: number; col: string; ph: number }

export function Confetti({ colors, count = 130 }: { colors: string[]; count?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = getSettings().reduceMotion;
  useEffect(() => {
    if (reduced) return;
    const c = ref.current!, ctx = c.getContext('2d')!;
    let raf = 0, W = 0, H = 0, dpr = 1;
    const resize = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = c.clientWidth; H = c.clientHeight; c.width = W * dpr; c.height = H * dpr; };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(c);
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const pieces: Piece[] = Array.from({ length: count }, () => ({
      x: rnd(0, 1), y: rnd(-1.2, -0.05), vx: rnd(-0.6, 0.6), vy: rnd(1.2, 3), rot: rnd(0, 6.28), vr: rnd(-0.12, 0.12),
      w: rnd(5, 11), h: rnd(3, 7), col: colors[Math.floor(Math.random() * colors.length)], ph: rnd(0, 6.28),
    }));
    let t = 0;
    const loop = () => {
      // Celebrate for a while, then stop — this used to animate forever on the results
      // screen, keeping a core busy while the player just reads the scoreboard.
      if (t > 12) { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); return; }
      raf = requestAnimationFrame(loop); t += 0.016;
      if (typeof document !== 'undefined' && document.hidden) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      for (const p of pieces) {
        p.y += p.vy / Math.max(1, H); p.x += (p.vx + Math.sin(t * 2.2 + p.ph) * 0.5) / Math.max(1, W);
        p.rot += p.vr;
        if (p.y > 1.05) { p.y = rnd(-0.25, -0.05); p.x = rnd(0, 1); }
        ctx.save(); ctx.translate(p.x * W, p.y * H); ctx.rotate(p.rot);
        ctx.fillStyle = p.col; ctx.globalAlpha = 0.9;
        const squish = Math.abs(Math.sin(t * 3 + p.ph));
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (0.35 + squish * 0.65));
        ctx.restore();
      }
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, [colors, count, reduced]);
  if (reduced) return null;
  return <canvas ref={ref} className="pointer-events-none absolute inset-0 z-20 h-full w-full" />;
}
