// Shared engine types.
import type { Fighter } from './fighter';
import type { Game } from './game';
import type { RigDef } from './rigs';
import type { AnimDyn } from './pose';

export interface Controls {
  x: number; y: number; cx: number; cy: number;
  attack: boolean; special: boolean; jump: boolean; shield: boolean; grab: boolean; smash: boolean;
  pause?: boolean;
  /** true when stick values come from digital inputs (keyboard / dpad) */
  digital?: boolean;
}
export const emptyControls = (): Controls => ({
  x: 0, y: 0, cx: 0, cy: 0, attack: false, special: false, jump: false, shield: false, grab: false, smash: false, digital: true,
});
export type Action = 'attack' | 'special' | 'jump' | 'shield' | 'grab' | 'smash';
export const ACTIONS: Action[] = ['attack', 'special', 'jump', 'shield', 'grab', 'smash'];

export type FxKind = 'slash' | 'blunt' | 'fire' | 'elec' | 'nature' | 'shadow' | 'wind' | 'magic';
export type Bone = 'hand' | 'handB' | 'tip' | 'mid' | 'foot' | 'foot2' | 'head' | 'body';

export interface Hitbox {
  bone: Bone; ox: number; oy: number; r: number;
  from: number; to: number;
  dmg: number; bkb: number; ks: number; ang: number;
  stop?: number; fx?: FxKind; rehit?: number; grab?: boolean;
  heal?: number; pull?: number; shieldDmg?: number; id?: number;
}

export interface Move {
  name: string;
  startup: number; active: number; recovery: number;
  pose: string; pose2?: string;
  hits: Hitbox[];
  ground?: boolean; // ground-only
  landLag?: number; autoCancel?: number;
  ev?: { at: number; fn: (f: Fighter, g: Game) => void }[];
  tick?: (f: Fighter, g: Game, mf: number) => void;
  onLand?: (f: Fighter, g: Game) => void;
  onEnd?: (f: Fighter, g: Game) => void;
  chargeAt?: number; chargeBtn?: 'attack' | 'special'; maxCharge?: number;
  chain?: { to: string; from: number; until: number };
  gravMul?: number; frictionMul?: number; airCtrl?: number; helpless?: boolean; lockFacing?: boolean;
  armor?: number; armorFrames?: [number, number];
  invuln?: [number, number];
  counter?: { from: number; to: number; strike: number; whiff: number; onTrigger?: (f: Fighter, g: Game, att: Fighter | null) => void };
  autoThrow?: { after: number; dmg: number; bkb: number; ks: number; ang: number };
  sfx?: string; trailCol?: string;
  smash?: boolean; aerial?: boolean;
  dyn?: AnimDyn; // per-fighter motion dynamics (windup depth, snap, hop, recoil)
}

export interface Projectile {
  id: number; kind: string; owner: number;
  x: number; y: number; vx: number; vy: number; r: number;
  life: number; age: number;
  dmg: number; bkb: number; ks: number; ang: number;
  grav: number; hp: number; fx: FxKind; col: string; col2: string;
  pierce: boolean; rehit: number; hitMap: Record<number, number>;
  stop: number; follow: boolean; face: number;
  solidDie: boolean; reflectable: boolean; armed: boolean;
  heal: number; pull: number; scale: number;
  data: Record<string, number>;
  tick?: (p: Projectile, g: Game) => void;
  onDie?: (p: Projectile, g: Game) => void;
  dead?: boolean;
}

export interface AIProfile {
  range: number; // preferred fight distance
  zoner: boolean; // prefers neutral special at range
  grabby: number; // 0..1
  projSpecial?: 'nspec' | 'sspec';
  recovery: 'up' | 'jump' | 'teleport';
}

export interface CharStats {
  weight: number; walk: number; run: number; airSpeed: number; airAccel: number; traction: number;
  gravity: number; fall: number; fastFall: number; jump: number; djump: number; jumps: number;
  w: number; h: number;
}
export interface Throws { f: Throw; b: Throw; u: Throw; d: Throw }
export interface Throw { dmg: number; bkb: number; ks: number; ang: number }

export interface CharDef {
  id: string; name: string; title: string; role: string; blurb: string;
  color: string; // UI theme colour
  stats: CharStats; rig: RigDef;
  moves: Record<string, Move>;
  throws: Throws; fx: FxKind; maxCharge: number;
  specials: { n: [string, string]; s: [string, string]; u: [string, string]; d: [string, string] };
  signature: string;
  ai: AIProfile;
  ratings: { power: number; speed: number; range: number; weight: number; air: number };
  hidden?: boolean; // never shown in select (e.g. Angel, reached only via God redeeming Devil)
  controls?: [string, string][]; // custom 3-button control scheme shown in the dossier
  // Simplified 3-button kit (Norrido / God / Devil): Jump + Attack + one signature button.
  // `act` runs the signature directly so it survives God's morph into another fighter.
  kit3?: { kind: 'control' | 'morph' | 'darkburst'; act: (f: Fighter, g: Game) => void };
}

export interface StageHazardBox { x: number; y: number; w: number; h: number; dmg: number; bkb: number; ks: number; ang: number; id: number; col: string }

// Battlefield pickups. The host simulates them; guests render from snapshots.
export type ItemKind = 'heart' | 'surge' | 'speed' | 'star';
export interface Item {
  id: number; kind: ItemKind;
  x: number; y: number; vx: number; vy: number;
  age: number; life: number; grounded: boolean; r: number;
}

export interface PlayerSlot {
  kind: 'off' | 'human' | 'cpu';
  device: string; // 'kb1' | 'kb2' | 'pad0'.. | 'touch'
  char: number; // roster index
  level: number; // cpu level 1..4
  name: string;
  costume?: number; // alternate palette index (0 = default)
}
export interface MatchConfig {
  mode: 'stock' | 'time' | 'training';
  stocks: number; minutes: number;
  stage: number;
  slots: PlayerSlot[];
  hazards: boolean;
  items?: boolean; // battlefield pickups (default: on for stock/time, off for training)
}
export interface FighterResult { idx: number; name: string; char: number; kos: number; falls: number; dmgDealt: number; stocks: number; winner: boolean; cpu: boolean }
