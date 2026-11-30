import { useEffect, useRef } from 'react';
import { drawCharPreview, drawPortrait, drawStageThumb } from '../engine/render';

interface CharCanvasProps { ci: number; w: number; h: number; anim?: string; moveKey?: string; halo?: string | null; animate?: boolean; scale?: number; costume?: number; className?: string }
export function CharCanvas({ ci, w, h, anim = 'idle', moveKey = 'jab1', halo = null, animate = true, scale = 1, costume = 0, className }: CharCanvasProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    const ctx = c.getContext('2d')!;
    let raf = 0, t = Math.floor(Math.random() * 100);
    const draw = () => { ctx.setTransform(dpr, 0, 0, dpr, 0, 0); drawCharPreview(ctx, ci, w, h, t, anim, moveKey, halo, scale, costume); };
    const loop = () => { t++; draw(); raf = requestAnimationFrame(loop); };
    if (animate) loop(); else draw();
    return () => cancelAnimationFrame(raf);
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
