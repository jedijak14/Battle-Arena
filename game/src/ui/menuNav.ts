// Spatial focus navigation for menus: arrow keys + gamepad D-pad/stick, A = activate, B = back.
import { useEffect } from 'react';
import { input, type NavEvent } from '../engine/input';
import { audio } from '../engine/audio';

const SEL = 'button:not([disabled]), [data-nav], input[type=range], select';

function items(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>(SEL)).filter((e) => e.offsetParent !== null && e.getAttribute('tabindex') !== '-1' && !e.closest('[data-nonav]'));
}

function move(dir: 'up' | 'down' | 'left' | 'right') {
  const list = items(); if (!list.length) return;
  const cur = document.activeElement as HTMLElement | null;
  if (!cur || !list.includes(cur)) { list[0].focus(); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  let best: HTMLElement | null = null, bs = 1e12;
  for (const e of list) {
    if (e === cur) continue;
    const b = e.getBoundingClientRect(), x = b.left + b.width / 2 - cx, y = b.top + b.height / 2 - cy;
    const along = dir === 'left' ? -x : dir === 'right' ? x : dir === 'up' ? -y : y;
    const across = dir === 'left' || dir === 'right' ? Math.abs(y) : Math.abs(x);
    if (along < 4) continue;
    const s = along + across * 2.2;
    if (s < bs) { bs = s; best = e; }
  }
  if (best) { best.focus({ preventScroll: true }); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); audio.sfx('select', 0.6); }
}

function handle(ev: NavEvent) {
  const a = document.activeElement as HTMLElement | null;
  if (ev === 'ok') { if (a && a !== document.body && (a.tagName === 'BUTTON' || a.hasAttribute('data-nav'))) { a.click(); audio.sfx('confirm', 0.6); } else move('down'); return; }
  if (ev === 'back') { const b = document.querySelector<HTMLElement>('[data-back]'); if (b) { b.click(); audio.sfx('back'); } return; }
  if (ev === 'start') return;
  if (a instanceof HTMLInputElement && a.type === 'range' && (ev === 'left' || ev === 'right')) {
    const step = Number(a.step) || 0.05, v = Number(a.value) + (ev === 'right' ? step : -step);
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set; setter?.call(a, String(v));
    a.dispatchEvent(new Event('input', { bubbles: true })); return;
  }
  move(ev);
}

export function useMenuNav(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let raf = 0, lastPoll = 0;
    // Gamepad menu nav only needs ~30Hz; keyboard nav is event-driven below. This keeps
    // idle menus from running a full-rate animation loop just to poll for a controller.
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - lastPoll < 33 || (typeof document !== 'undefined' && document.hidden)) return;
      lastPoll = now;
      for (const e of input.navEvents()) handle(e.ev);
    };
    raf = requestAnimationFrame(loop);
    const onKey = (e: KeyboardEvent) => {
      const a = document.activeElement as HTMLElement | null;
      const dirs: Record<string, 'up' | 'down' | 'left' | 'right'> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
      if (e.code in dirs) {
        if (a instanceof HTMLInputElement && a.type === 'range' && (e.code === 'ArrowLeft' || e.code === 'ArrowRight')) return;
        e.preventDefault(); move(dirs[e.code]);
      } else if (e.code === 'Escape' || e.code === 'Backspace') { if (a instanceof HTMLInputElement && a.type !== 'range') return; const b = document.querySelector<HTMLElement>('[data-back]'); if (b) { e.preventDefault(); b.click(); audio.sfx('back'); } }
    };
    window.addEventListener('keydown', onKey);
    const t = setTimeout(() => { if (!document.activeElement || document.activeElement === document.body) items()[0]?.focus({ preventScroll: true }); }, 60);
    return () => { cancelAnimationFrame(raf); window.removeEventListener('keydown', onKey); clearTimeout(t); };
  }, [enabled]);
}
