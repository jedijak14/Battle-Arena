// Secret fighter unlock: type the code GOD on any menu to awaken the Almighty.
// The unlock persists in localStorage and notifies subscribers so the character
// select grid reveals God without a reload. God lives at the tail of ROSTER; the
// public roster is everything before him.
import { ROSTER } from './characters';

export const GOD_INDEX = ROSTER.findIndex((c) => c.id === 'god');
export const PUBLIC_COUNT = GOD_INDEX >= 0 ? GOD_INDEX : ROSTER.length;

const KEY = 'skyforge.god.v1';
let unlocked = false;
try { unlocked = typeof localStorage !== 'undefined' && localStorage.getItem(KEY) === '1'; } catch { /* private mode */ }

const subs = new Set<() => void>();
export const godUnlocked = () => unlocked;
export function subscribeGod(fn: () => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
export function unlockGod() {
  if (unlocked) return;
  unlocked = true;
  try { localStorage.setItem(KEY, '1'); } catch { /* ignore */ }
  subs.forEach((f) => f());
}

/** Listen for the typed code G-O-D. Returns a detach function. Only buffers letters,
 * so it can sit alongside normal menu/game keyboard input without interfering. */
export function attachGodCode(onUnlock?: () => void): () => void {
  let buf = '';
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toUpperCase();
    if (k.length === 1 && k >= 'A' && k <= 'Z') {
      buf = (buf + k).slice(-3);
      if (buf === 'GOD') { buf = ''; unlockGod(); onUnlock?.(); }
    } else if (k === 'ESCAPE' || k === 'ENTER') buf = '';
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
