// On-screen controls: floating analog stick (left) + Attack / Special / Jump / Shield / Grab / Smash (right).
// Chunky outlined buttons with crafted SVG glyphs, gloss + press glow, and a
// directional-highlight stick. Input behaviour is unchanged.
import { useEffect, useRef, useState } from 'react';
import { input } from '../engine/input';
import type { Action } from '../engine/types';
import { ActionGlyph, StickChevrons } from './ControlIcons';

interface Props { scale: number; opacity: number }

const BUTTONS: { a: Action; sub: string; cx: number; cy: number; s: number; c1: string; c2: string }[] = [
  { a: 'attack', sub: 'Attack', cx: 1.0, cy: 1.0, s: 1.32, c1: '#ff9a4a', c2: '#c9241a' },
  { a: 'special', sub: 'Special', cx: 2.55, cy: 0.78, s: 1.06, c1: '#6ac0ff', c2: '#2448c8' },
  { a: 'jump', sub: 'Jump', cx: 0.92, cy: 2.5, s: 1.06, c1: '#6aeb9a', c2: '#0f8a3c' },
  { a: 'shield', sub: 'Shield', cx: 2.48, cy: 2.02, s: 0.96, c1: '#c09aff', c2: '#5c2ec0' },
  { a: 'grab', sub: 'Grab', cx: 3.62, cy: 1.42, s: 0.84, c1: '#ffe06a', c2: '#c88a06' },
  { a: 'smash', sub: 'Smash', cx: 3.45, cy: 2.55, s: 0.84, c1: '#ff8ad8', c2: '#b01e70' },
];

const buzz = (ms: number) => { try { navigator.vibrate?.(ms); } catch { /* unsupported */ } };

export function TouchControls({ scale, opacity }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState(64);
  const [stick, setStick] = useState<{ on: boolean; bx: number; by: number; tx: number; ty: number }>({ on: false, bx: 0, by: 0, tx: 0, ty: 0 });
  const [pressed, setPressed] = useState<Record<string, boolean>>({});
  const pid = useRef<number | null>(null);
  const R = size * 1.05;

  useEffect(() => {
    const upd = () => { const r = root.current?.getBoundingClientRect(); if (!r) return; const land = r.width > r.height * 1.3; const base = land ? Math.min(r.width * 0.1, r.height * 0.15) : Math.min(r.width * 0.17, r.height * 0.22); setSize(Math.max(36, Math.min(92, base * scale))); };
    upd(); const ro = new ResizeObserver(upd); if (root.current) ro.observe(root.current); return () => ro.disconnect();
  }, [scale]);
  useEffect(() => () => { input.touch.x = input.touch.y = 0; for (const b of Object.keys(input.touch.btn) as Action[]) input.touch.btn[b] = false; }, []);

  const local = (e: React.PointerEvent) => { const r = root.current!.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; };
  const down = (e: React.PointerEvent) => {
    if (pid.current !== null) return;
    pid.current = e.pointerId; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = local(e); setStick({ on: true, bx: p.x, by: p.y, tx: p.x, ty: p.y }); input.lastDevice = 'touch';
  };
  const move = (e: React.PointerEvent) => {
    if (e.pointerId !== pid.current) return;
    const p = local(e);
    setStick((s) => {
      let dx = p.x - s.bx, dy = p.y - s.by; const m = Math.hypot(dx, dy);
      if (m > R) { // drag the base along so the thumb never leaves the ring
        const k = (m - R) / m; s = { ...s, bx: s.bx + dx * k, by: s.by + dy * k }; dx = p.x - s.bx; dy = p.y - s.by;
      }
      const nx = dx / R, ny = dy / R, mag = Math.hypot(nx, ny);
      const dz = 0.1, sc = mag < dz ? 0 : Math.min(1, (mag - dz) / (1 - dz)) / (mag || 1);
      input.touch.x = nx * sc; input.touch.y = ny * sc;
      return { ...s, tx: p.x, ty: p.y };
    });
  };
  const up = (e: React.PointerEvent) => {
    if (e.pointerId !== pid.current) return;
    pid.current = null; input.touch.x = 0; input.touch.y = 0; setStick((s) => ({ ...s, on: false }));
  };
  const btn = (a: Action, v: boolean) => (e: React.PointerEvent) => {
    e.stopPropagation();
    if (v) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); buzz(6); }
    input.touch.btn[a] = v; setPressed((p) => ({ ...p, [a]: v }));
  };

  const thumbX = stick.on ? Math.max(-R, Math.min(R, stick.tx - stick.bx)) : 0, thumbY = stick.on ? Math.max(-R, Math.min(R, stick.ty - stick.by)) : 0;
  const mag = Math.hypot(thumbX, thumbY), tl = mag > R ? R / mag : 1;
  const dir: 'up' | 'down' | 'left' | 'right' | null = !stick.on || mag < R * 0.35 ? null : Math.abs(thumbX) > Math.abs(thumbY) ? (thumbX > 0 ? 'right' : 'left') : thumbY > 0 ? 'down' : 'up';
  const knob = (x: number, y: number, d: number) => (
    <div className="absolute rounded-full" style={{ left: x, top: y, width: d, height: d, background: 'radial-gradient(circle at 34% 28%, #ffffff 0%, #dfe4f2 42%, #9aa3c0 100%)', border: '2.5px solid #16121f', boxShadow: '0 4px 8px rgba(0,0,0,0.45), inset 0 -4px 8px rgba(20,16,28,0.25)' }}>
      <i className="absolute rounded-full bg-white/90" style={{ left: '22%', top: '16%', width: '26%', height: '18%', filter: 'blur(1px)' }} />
    </div>
  );

  return (
    <div ref={root} className="pointer-events-none absolute inset-0 select-none" style={{ opacity, touchAction: 'none' }}>
      {/* stick zone */}
      <div className="pointer-events-auto absolute bottom-0 left-0 h-[78%] w-[46%]" style={{ touchAction: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {!stick.on && (
          <div className="absolute" style={{ left: size * 0.5, bottom: size * 0.55, width: size * 2.1, height: size * 2.1 }}>
            <div className="absolute inset-0 rounded-full border-2 border-white/30 bg-white/[0.07]" style={{ boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.3)' }} />
            <StickChevrons active={null} />
            {knob(size * 2.1 / 2 - size * 0.475, size * 2.1 / 2 - size * 0.475, size * 0.95)}
            <div className="absolute inset-x-0 text-center font-ui text-[10px] font-bold uppercase tracking-[0.3em] text-white/50" style={{ top: size * 2.1 + 4 }}>Move</div>
          </div>
        )}
      </div>
      {stick.on && (
        <div className="pointer-events-none absolute" style={{ left: stick.bx - R, top: stick.by - R, width: R * 2, height: R * 2 }}>
          <div className="absolute inset-0 rounded-full border-[3px] border-white/55 bg-white/[0.08]" style={{ boxShadow: '0 0 24px rgba(0,0,0,0.35), inset 0 0 20px rgba(0,0,0,0.25)' }} />
          <StickChevrons active={dir} />
          {/* tick marks */}
          <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2 + Math.PI / 8; return <line key={i} x1={50 + Math.cos(a) * 44} y1={50 + Math.sin(a) * 44} x2={50 + Math.cos(a) * 47.5} y2={50 + Math.sin(a) * 47.5} stroke="rgba(255,255,255,0.35)" strokeWidth="1.6" />; })}
          </svg>
          {knob(R - size * 0.5 + thumbX * tl, R - size * 0.5 + thumbY * tl, size)}
        </div>
      )}
      {/* action buttons */}
      <div className="pointer-events-none absolute bottom-0 right-0" style={{ width: size * 4.2, height: size * 3.2, marginRight: 6, marginBottom: 6 }}>
        {BUTTONS.map((b) => {
          const d = b.s * size, on = !!pressed[b.a];
          return (
            <button key={b.a} aria-label={b.sub} data-on={on ? '1' : '0'}
              className="tbtn pointer-events-auto"
              style={{ right: (b.cx - b.s / 2) * size, bottom: (b.cy - b.s / 2) * size, width: d, height: d, background: `radial-gradient(circle at 35% 28%, ${b.c1} 0%, ${b.c2} 78%)`, ['--tb-glow' as string]: b.c1 }}
              onPointerDown={btn(b.a, true)} onPointerUp={btn(b.a, false)} onPointerCancel={btn(b.a, false)} onContextMenu={(e) => e.preventDefault()}>
              {/* gloss + inner ring */}
              <i className="pointer-events-none absolute rounded-full" style={{ left: '12%', top: '5%', width: '76%', height: '40%', background: 'linear-gradient(180deg, rgba(255,255,255,0.55), rgba(255,255,255,0))' }} />
              <i className="pointer-events-none absolute rounded-full border border-white/25" style={{ inset: 3 }} />
              <span className="pointer-events-none relative flex flex-col items-center justify-center gap-[2px]">
                <ActionGlyph a={b.a} size={d * 0.5} col={b.c1} />
                <span className="tb-label" style={{ fontSize: Math.max(8, d * 0.13) }}>{b.sub}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
