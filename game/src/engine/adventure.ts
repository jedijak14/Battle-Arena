// Valley of Light — single-player adventure. A shadow has crept in and dimmed the
// valley's beacons. Travel the map, win a battle at each beacon to relight it, and
// reach the Umbral Heart to restore the light. Progress + chosen hero persist locally.
import { ROSTER } from './characters';

export interface AdventureNode {
  id: number;
  name: string;
  stage: number;   // stage index
  foe: number;     // opponent roster index
  level: number;   // CPU level 1..4 (difficulty curve)
  x: number; y: number; // map position, percent
  intro: string;   // story beat before the battle
  win: string;     // encouraging message on victory
  boss?: boolean;
}

// A winding journey through all 13 arenas, ending at the heart of the shadow.
export const NODES: AdventureNode[] = [
  { id: 0, name: 'Valley Gate', stage: 0, foe: 0, level: 1, x: 10, y: 84,
    intro: 'The shadow crept in at dawn and dimmed the first beacon. A brave guardian stands watch — show them the light still shines!',
    win: 'The Valley Gate glows again! One beacon down — the valley is already a little brighter. ✨' },
  { id: 1, name: 'Glowgrove Lantern', stage: 4, foe: 5, level: 1, x: 24, y: 72,
    intro: 'Deep in the grove the lanterns have gone quiet. The sprout guardian means well, but the shadow has tangled its roots.',
    win: 'The grove twinkles like fireflies! Lovely work, champion. 🌟' },
  { id: 2, name: 'Skyward Light', stage: 2, foe: 2, level: 2, x: 15, y: 56,
    intro: 'A sky island drifts above the valley, its beacon cold. The gale dancer guards it — keep your footing in the crosswinds!',
    win: 'The sky beacon spins to life! The clouds part and sun pours through. ☀️' },
  { id: 3, name: 'Tide Beacon', stage: 10, foe: 10, level: 2, x: 31, y: 44,
    intro: 'The sea fortress beacon is frozen dark. Mind the tidal wave — and the glacier dancer who calls it home.',
    win: 'The tide sparkles with light! You are doing amazing — keep going! 🌊' },
  { id: 4, name: 'The Crossing Lamp', stage: 6, foe: 13, level: 2, x: 47, y: 56,
    intro: 'The cable towers lost their lamp. The sky hunter dives between them — ride the gondola and relight the crossing!',
    win: 'The crossing lamp blazes! Travelers can find their way again. 🚡' },
  { id: 5, name: 'Forge Flame', stage: 1, foe: 7, level: 3, x: 62, y: 68,
    intro: 'The great forge has gone cold. Its powercell guardian hums with borrowed shadow — reignite the forge flame!',
    win: 'The forge roars back to life! Warmth spreads across the valley. 🔥' },
  { id: 6, name: 'Neon Spark', stage: 3, foe: 6, level: 3, x: 77, y: 56,
    intro: 'The rooftop neon flickers out. A trickster dances in the dark — dodge the lightning and bring back the spark!',
    win: 'Neon floods the skyline! The city below cheers for you. ⚡' },
  { id: 7, name: 'The Brass Beacon', stage: 9, foe: 12, level: 3, x: 89, y: 42,
    intro: 'The clockwork bastion’s beacon has stopped turning. The bard’s melody masks the shadow — wind the gears back to light!',
    win: 'The brass beacon chimes and glows! Like a song returning. 🎶' },
  { id: 8, name: 'Aurora Light', stage: 8, foe: 15, level: 3, x: 75, y: 28,
    intro: 'At the summit the aurora has faded. The dawnwing seraph waits in the cold — climb high and rekindle the aurora!',
    win: 'The aurora dances again! The whole valley looks up in wonder. 🌌' },
  { id: 9, name: 'Ember Heart', stage: 7, foe: 9, level: 4, x: 60, y: 38,
    intro: 'The caldera’s ember heart is dying. The ashwing drake guards the last heat — brave the rising lava and save it!',
    win: 'The ember heart beats strong! You are so close to the source now. 🌋' },
  { id: 10, name: 'Market Lantern', stage: 12, foe: 11, level: 4, x: 46, y: 26,
    intro: 'The dusk market’s lanterns are dim. The hexweaver spins shadows between the stalls — light the market back up!',
    win: 'Lanterns bloom over the bazaar! The merchants celebrate their hero. 🏮' },
  { id: 11, name: 'The Storm Lamp', stage: 11, foe: 16, level: 4, x: 31, y: 16,
    intro: 'The last beacon before the heart sits on the stormcrown. The blade mantis strikes from the thunder — stand firm!',
    win: 'The storm lamp pierces the clouds! Only the Umbral Heart remains. ⛈️' },
  { id: 12, name: 'The Umbral Heart', stage: 5, foe: 8, level: 4, x: 52, y: 12, boss: true,
    intro: 'At the edge of reality pulses the source of the shadow — the Umbral Heart, wearing the Reaper’s form. End this, champion. Bring back the light!',
    win: 'The Umbral Heart shatters into a thousand stars! Light floods the valley — every beacon sings. You did it. You really did it! 🌟✨🌟' },
];

export const LOSS_LINES = [
  'So close! The beacon flickered — give it another go, you have got this!',
  'The shadow held on this time. Shake it off and try again — I believe in you!',
  'Almost! Every try makes you stronger. Let us light that beacon!',
  'Do not give up! The valley is counting on you — one more try!',
  'That was a tough one! Take a breath and charge back in!',
];
export const lossLine = () => LOSS_LINES[Math.floor(Math.random() * LOSS_LINES.length)];

const KEY = 'skyforge.adventure.v1';
export interface AdventureSave { cleared: number[]; hero: number }
const listeners = new Set<() => void>();

function load(): AdventureSave {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw);
      const cleared = Array.isArray(p.cleared) ? p.cleared.filter((n: number) => NODES.some((nd) => nd.id === n)) : [];
      const hero = typeof p.hero === 'number' && p.hero >= 0 && p.hero < ROSTER.length ? p.hero : 0;
      return { cleared, hero };
    }
  } catch { /* ignore */ }
  return { cleared: [], hero: 0 };
}
let save: AdventureSave = load();
function persist() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* ignore */ } listeners.forEach((l) => l()); }

export const getSave = () => save;
export const subscribeAdventure = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn); }; };
export const isCleared = (id: number) => save.cleared.includes(id);
export const isUnlocked = (id: number) => id === 0 || isCleared(id - 1);
export const lightPct = () => Math.round((save.cleared.length / NODES.length) * 100);
export const allCleared = () => save.cleared.length >= NODES.length;
export const nextNode = () => NODES.find((n) => isUnlocked(n.id) && !isCleared(n.id)) ?? null;
export function setHero(ci: number) { if (ci >= 0 && ci < ROSTER.length) { save = { ...save, hero: ci }; persist(); } }
export function recordResult(id: number, win: boolean) { if (win && isUnlocked(id) && !isCleared(id)) { save = { ...save, cleared: [...save.cleared, id] }; persist(); } }
export function resetAdventure() { save = { cleared: [], hero: save.hero }; persist(); }
