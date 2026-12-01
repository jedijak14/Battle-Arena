import { useEffect, useRef } from 'react';
import { drawCharPreview, drawPortrait, drawStageThumb } from '../engine/render';

interface CharCanvasProps { ci: number; w: number; h: number; anim?: string; moveKey?: string; halo?: string | null; animate?: boolean; scale?: number; costume?: number; className?: string }
export function CharCanvas({ ci, w, h, anim = 'idle', moveKey = 'jab1', halo = null, animate = true, scale = 1, costume = 0, className }: CharCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(1.5, window.devicePixelRatio || 1); // previews don't need 2×
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    let raf = 0, t = Math.floor(Math.random() * 100), lastDraw = 0;
    // Skip work while the canvas is offscreen / display:none (the dossier panel is hidden
    // on small screens) or the tab is backgrounded — it used to repaint regardless.
    let onScreen = true;
    const draw = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawCharPreview(ctx, ci, w, h, t, anim, moveKey, halo, scale, costume); };
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (!onScreen || (typeof document !== 'undefined' && document.hidden)) return;
      if (now - lastDraw < 32) return; // ~30fps is plenty for an idle/attack preview
      lastDraw = now; t++; draw();
    };
    draw();
    let io: IntersectionObserver | null = null;
    if (animate) {
      if (typeof IntersectionObserver !== 'undefined') {
        io = new IntersectionObserver((es) => { onScreen = es.some((e) => e.isIntersecting); }, { threshold: 0 });
        io.observe(c);
      }
      raf = requestAnimationFrame(loop);
    }
    return () => { cancelAnimationFrame(raf); io?.disconnect(); };
  }, [ci, w, h, anim, moveKey, halo, animate, scale, costume]);
  return <canvas ref={ref} style={{ width: w, height: h }} className={className} />;
}

/** SSBU-style circular face portrait. */
export function Portrait({ ci, size, ring, costume = 0, className }: { ci: number; size: number; ring: string; costume?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = size * dpr; c.height = size * dpr;
    const ctx = c.getContext('2d')!; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawPortrait(ctx, ci, size / 2, size / 2, size / 2 - 2, ring, costume);
  }, [ci, size, ring, costume]);
  return <canvas ref={ref} style={{ width: size, height: size }} className={className} />;
}

export function StageThumb({ si, w, h, className }: { si: number; w: number; h: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext('2d')!; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try { drawStageThumb(ctx, si, w, h, 30); } catch { /* ignore */ }
  }, [si, w, h]);
  return <canvas ref={ref} style={{ width: w, height: h }} className={className} />;
}
