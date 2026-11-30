// Persistent local settings: audio, graphics, keyboard + gamepad bindings.
import type { Action } from './types';

export type KbMap = Record<'left' | 'right' | 'up' | 'down' | Action | 'cLeft' | 'cRight' | 'cUp' | 'cDown', string>;
export type PadMap = Record<Action, number>;
export type PadLayout = 'xbox' | 'playstation' | 'switch' | 'generic';

export interface Settings {
  master: number; sfx: number; music: number; announcer: boolean; announcerVol: number;
  quality: 'low' | 'medium' | 'high';
  screenShake: boolean; reduceMotion: boolean; showFps: boolean; touchScale: number; touchOpacity: number;
  deadzone: number; tapJump: boolean;
  kb1: KbMap; kb2: KbMap; pad: PadMap; padPreset: 'standard' | 'nintendo';
  hitstopScale: number;
}

export const KB1: KbMap = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS',
  attack: 'KeyJ', special: 'KeyK', jump: 'Space', shield: 'KeyL', grab: 'KeyH', smash: 'KeyU',
  cLeft: 'KeyF', cRight: 'KeyG', cUp: 'KeyT', cDown: 'KeyV',
};
export const KB2: KbMap = {
  left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown',
  attack: 'Period', special: 'Slash', jump: 'Comma', shield: 'Semicolon', grab: 'Quote', smash: 'KeyP',
  cLeft: 'Numpad4', cRight: 'Numpad6', cUp: 'Numpad8', cDown: 'Numpad5',
};
// Standard-mapping button indices (0 bottom, 1 right, 2 left, 3 top, 4 L1, 5 R1, 6 L2, 7 R2)
export const PAD_STANDARD: PadMap = { attack: 0, special: 1, jump: 2, shield: 5, grab: 7, smash: 3 };
export const PAD_NINTENDO: PadMap = { attack: 1, special: 0, jump: 3, shield: 5, grab: 7, smash: 2 };

const PREFERS_REDUCED = typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const DEFAULTS: Settings = {
  master: 0.7, sfx: 0.8, music: 0.45, announcer: true, announcerVol: 0.95, quality: 'high', screenShake: true, reduceMotion: PREFERS_REDUCED, showFps: false,
  touchScale: 1, touchOpacity: 0.75, deadzone: 0.18, tapJump: true,
  kb1: { ...KB1 }, kb2: { ...KB2 }, pad: { ...PAD_STANDARD }, padPreset: 'standard', hitstopScale: 1,
};

const KEY = 'aetherbrawl.settings.v1';
let cur: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      return { ...DEFAULTS, ...p, kb1: { ...KB1, ...p.kb1 }, kb2: { ...KB2, ...p.kb2 }, pad: { ...PAD_STANDARD, ...p.pad } };
    }
  } catch { /* ignore */ }
  return { ...DEFAULTS, kb1: { ...KB1 }, kb2: { ...KB2 }, pad: { ...PAD_STANDARD } };
}
export const getSettings = () => cur;
export function updateSettings(patch: Partial<Settings>) {
  cur = { ...cur, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch { /* ignore */ }
  listeners.forEach((l) => l());
}
export function resetSettings() {
  updateSettings({ ...DEFAULTS, kb1: { ...KB1 }, kb2: { ...KB2 }, pad: { ...PAD_STANDARD } });
}
export function subscribeSettings(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }

export function padLayout(id: string): PadLayout {
  const s = id.toLowerCase();
  if (s.includes('054c') || s.includes('playstation') || s.includes('dualshock') || s.includes('dualsense') || s.includes('sony')) return 'playstation';
  if (s.includes('057e') || s.includes('pro controller') || s.includes('nintendo') || s.includes('joy-con') || s.includes('switch')) return 'switch';
  if (s.includes('xbox') || s.includes('045e') || s.includes('xinput')) return 'xbox';
  return 'generic';
}
const LABELS: Record<PadLayout, string[]> = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS', 'D-Up', 'D-Down', 'D-Left', 'D-Right'],
  playstation: ['Cross', 'Circle', 'Square', 'Triangle', 'L1', 'R1', 'L2', 'R2', 'Share', 'Options', 'L3', 'R3', 'D-Up', 'D-Down', 'D-Left', 'D-Right'],
  switch: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '-', '+', 'LS', 'RS', 'D-Up', 'D-Down', 'D-Left', 'D-Right'],
  generic: ['Btn 0', 'Btn 1', 'Btn 2', 'Btn 3', 'Btn 4', 'Btn 5', 'Btn 6', 'Btn 7', 'Btn 8', 'Btn 9', 'Btn 10', 'Btn 11', 'D-Up', 'D-Down', 'D-Left', 'D-Right'],
};
export const padButtonLabel = (layout: PadLayout, i: number) => LABELS[layout][i] ?? `Btn ${i}`;
export const keyLabel = (code: string) =>
  code.replace('Key', '').replace('Digit', '').replace('Arrow', '↑↓←→'.length ? 'Arrow ' : '').replace('Numpad', 'Num ').replace('Semicolon', ';').replace('Period', '.').replace('Comma', ',').replace('Slash', '/').replace('Quote', "'");
