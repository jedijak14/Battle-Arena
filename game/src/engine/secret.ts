// Secret / DLC unlock system. Type a code on any menu to unlock fighters:
//   GOD     -> God (the Almighty)
//   CONTROL -> Norrido (the Puppeteer)
//   DEVIL   -> Devil (the Tempter)
//   NATURE  -> the Nature Pack (Water, Wind, Fire, Rock)
//   ALL     -> every DLC fighter, including the guest Agent 47
// Unlocks persist in localStorage and notify subscribers so the select grid reveals
// new fighters live. DLC fighters live after the public roster; Angel is hidden (it is
// only ever reached when God redeems Devil).
import { ROSTER } from './characters';

export const PUBLIC_COUNT = 24; // the original, always-available roster
export const GOD_INDEX = ROSTER.findIndex((c) => c.id === 'god');

// code -> character ids it unlocks
const CODES: Record<string, string[]> = {
  GOD: ['god'],
  CONTROL: ['norrido'],
  DEVIL: ['devil'],
  NATURE: ['water', 'wind', 'fire', 'rock'],
  ALL: ['god', 'norrido', 'devil', 'water', 'wind', 'fire', 'rock', 'agent47'],
};
const CODE_KEYS = Object.keys(CODES).sort((a, b) => b.length - a.length); // longest first
const MAX_CODE = CODE_KEYS[0].length;

const KEY = 'skyforge.dlc.v1';
const unlocked = new Set<string>();
try {
  if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(KEY);
    if (raw) for (const id of JSON.parse(raw) as string[]) unlocked.add(id);
    else if (localStorage.getItem('skyforge.god.v1') === '1') unlocked.add('god'); // migrate old save
  }
} catch { /* private mode */ }

const subs = new Set<() => void>();
const persist = () => { try { localStorage.setItem(KEY, JSON.stringify([...unlocked])); } catch { /* ignore */ } };
const notify = () => subs.forEach((f) => f());

export const isUnlocked = (id: string) => unlocked.has(id);
export const godUnlocked = () => unlocked.has('god');
export function subscribeGod(fn: () => void): () => void { subs.add(fn); return () => { subs.delete(fn); }; }
export const subscribeDlc = subscribeGod;

/** A fighter is selectable if it is public, or a DLC fighter that has been unlocked.
 * Hidden fighters (Angel) are never selectable. */
export function isCharUnlocked(ci: number): boolean {
  const c = ROSTER[ci];
  if (!c || c.hidden) return false;
  return ci < PUBLIC_COUNT || unlocked.has(c.id);
}
/** Real ROSTER indices of every selectable fighter, in roster order. */
export function selectableIndices(): number[] {
  const out: number[] = [];
  for (let i = 0; i < ROSTER.length; i++) if (isCharUnlocked(i)) out.push(i);
  return out;
}

export function unlockIds(ids: string[]): string[] {
  const added: string[] = [];
  for (const id of ids) if (!unlocked.has(id)) { unlocked.add(id); added.push(id); }
  if (added.length) { persist(); notify(); }
  return added;
}
export function unlockGod() { unlockIds(['god']); }

/** Every redeemable code, in display order. */
export const CODE_LIST = Object.keys(CODES);
/** True when every fighter a code grants is already unlocked. */
export function isCodeUnlocked(code: string): boolean {
  const ids = CODES[code.trim().toUpperCase()];
  return !!ids && ids.every((id) => unlocked.has(id));
}
/** Redeem a code entered in the Codes panel (or any UI). Case/space-insensitive.
 * Returns null for an unknown code; otherwise the matched code and the fighters it just
 * unlocked (empty if they were already yours). */
export function redeemCode(raw: string): { code: string; names: string[] } | null {
  const code = raw.trim().toUpperCase();
  const ids = CODES[code];
  if (!ids) return null;
  const added = unlockIds(ids);
  return { code, names: added.map((id) => ROSTER.find((c) => c.id === id)?.name ?? id) };
}

/** Listen for typed codes. Returns a detach function. Buffers letters only, so it can sit
 * alongside normal menu/game keyboard input. Ignores keystrokes aimed at text fields (the
 * Codes panel input, room-code entry, …) so typing there never double-triggers a redeem.
 * `onUnlock` receives the matched code and the names of the fighters it just unlocked
 * (empty if they were already unlocked). */
export function attachCodes(onUnlock?: (code: string, names: string[]) => void): () => void {
  let buf = '';
  const onKey = (e: KeyboardEvent) => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    const k = e.key.toUpperCase();
    if (k.length === 1 && k >= 'A' && k <= 'Z') {
      buf = (buf + k).slice(-MAX_CODE);
      for (const code of CODE_KEYS) {
        if (buf.endsWith(code)) {
          buf = '';
          const r = redeemCode(code);
          if (r) onUnlock?.(r.code, r.names);
          break;
        }
      }
    } else if (k === 'ESCAPE' || k === 'ENTER') buf = '';
  };
  window.addEventListener('keydown', onKey);
  return () => window.removeEventListener('keydown', onKey);
}
// Back-compat alias used by older call sites.
export const attachGodCode = (onUnlock?: () => void) => attachCodes((code, names) => { if (code === 'GOD' || names.length) onUnlock?.(); });
