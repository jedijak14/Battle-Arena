// Online session: ties the WebRTC room + MQTT lobby to the game flow.
// Host simulates and broadcasts snapshots; guest relays inputs and renders.
import { useEffect, useState } from 'react';
import { Room, makeCode, type NetMsg } from './room';
import { Lobby, type RoomListing } from './lobby';
import { takeSnap, applySnap, type Snap } from './snapshot';
import { emptyControls, type Controls, type FighterResult, type MatchConfig } from '../engine/types';
import type { Game } from '../engine/game';
import { input } from '../engine/input';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { STAGE_DEFS } from '../engine/stages';

export type OnlinePhase = 'off' | 'waiting' | 'select' | 'stage' | 'vs' | 'match' | 'results';
export const lobby = new Lobby();

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 1);
export const localDevice = () => (input.pads().length ? 'pad' + input.pads()[0].index : isTouch ? 'touch' : 'kb1');

class OnlineSession {
  role: 'host' | 'guest' | null = null;
  phase: OnlinePhase = 'off';
  room: Room | null = null;
  code = '';
  oppName = 'Opponent';
  notice = '';
  error = '';
  myChar = 0;
  remoteChar = 2;
  myCostume = 0;
  remoteCostume = 0;
  cfg: MatchConfig | null = null;
  results: FighterResult[] | null = null;
  remoteInput: Controls = emptyControls();
  paused = false;
  ping = 0;
  private soundQ: [string, number][] = [];
  private lastSnap: Snap | null = null;
  private snapFresh = false;
  private vsTimer: number | null = null;
  private listeners = new Set<() => void>();

  subscribe(fn: () => void) { this.listeners.add(fn); return () => { this.listeners.delete(fn); }; }
  private bump() { this.ping = this.room?.ping ?? 0; this.listeners.forEach((l) => l()); }
  get active() { return this.phase !== 'off'; }
  get isHost() { return this.role === 'host'; }

  // ---------------------------------------------------------------- setup
  async createRoom() {
    this.reset();
    this.role = 'host'; this.phase = 'waiting'; this.notice = ''; this.error = '';
    this.myChar = 0; this.remoteChar = 2; this.myCostume = 0; this.remoteCostume = 0;
    this.bump();
    const room = new Room(); this.room = room;
    const code = makeCode(); this.code = code;
    room.onMessage = (m) => this.hostMsg(m);
    room.onClose = (reason) => { if (this.active) this.abort(reason); };
    try {
      await room.host(code);
    } catch (e) {
      this.error = (e as Error).message; this.phase = 'off'; this.role = null; this.room = null; this.bump();
      throw e;
    }
    this.bump();
    // announce on the public directory (best effort — codes work without it)
    lobby.connect().then((ok) => {
      if (ok && this.phase === 'waiting') lobby.announce({ code, host: 'Player', mode: 'Stock', stage: STAGE_DEFS[0].name, players: 1, state: 'waiting' });
    });
  }

  async joinRoom(code: string) {
    this.reset();
    this.role = 'guest'; this.phase = 'waiting'; this.notice = ''; this.error = '';
    this.myChar = 2; this.remoteChar = 0; this.myCostume = 0; this.remoteCostume = 0;
    this.bump();
    const room = new Room(); this.room = room; this.code = code;
    room.onMessage = (m) => this.guestMsg(m);
    room.onClose = (reason) => { if (this.active) this.abort(reason); };
    try {
      await room.join(code);
    } catch (e) {
      this.error = (e as Error).message; this.phase = 'off'; this.role = null; this.room = null; this.bump();
      throw e;
    }
    room.send({ t: 'hello', name: 'Player' });
    this.bump();
  }

  private reset() {
    if (this.vsTimer !== null) window.clearTimeout(this.vsTimer);
    this.room?.close('');
    this.room = null; this.cfg = null; this.results = null; this.lastSnap = null;
    this.remoteInput = emptyControls(); this.paused = false; this.soundQ = [];
  }

  abort(reason: string) {
    lobby.retract();
    this.reset();
    this.phase = 'off'; this.role = null; this.notice = reason; this.bump();
  }
  leave() {
    this.room?.send({ t: 'leave' });
    lobby.retract();
    this.reset();
    this.phase = 'off'; this.role = null; this.notice = ''; this.bump();
  }

  // ---------------------------------------------------------------- flow
  pick(char: number, costume = this.myCostume) {
    this.myChar = char; this.myCostume = costume;
    this.room?.send({ t: 'pick', char, costume });
    this.bump();
  }
  goStage() {
    if (!this.isHost) return;
    this.phase = 'stage'; this.room?.send({ t: 'phase', p: 'stage' }); this.bump();
  }
  startMatch(cfg: MatchConfig) {
    if (!this.isHost) return;
    this.cfg = cfg; this.results = null; this.lastSnap = null; this.paused = false;
    lobby.retract();
    this.phase = 'vs'; this.room?.send({ t: 'start', cfg }); this.bump();
    this.armVs();
  }
  private armVs() {
    if (this.vsTimer !== null) window.clearTimeout(this.vsTimer);
    this.vsTimer = window.setTimeout(() => { if (this.phase === 'vs') { this.phase = 'match'; this.bump(); } }, 2400);
  }
  finishMatch(results: FighterResult[]) {
    if (!this.isHost) return;
    this.results = results; this.phase = 'results';
    this.room?.send({ t: 'end', results }); this.bump();
  }
  requestRematch() {
    if (this.isHost) { if (this.cfg) this.startMatch(this.cfg); }
    else this.room?.send({ t: 'rematch' });
  }
  toSelect() {
    if (!this.isHost) return;
    this.phase = 'select'; this.results = null;
    this.room?.send({ t: 'phase', p: 'select' }); this.bump();
  }
  setPaused(p: boolean) {
    if (!this.isHost) return;
    this.paused = p; this.room?.send({ t: 'pause', on: p }); this.bump();
  }

  // ---------------------------------------------------------------- match wiring
  tapSound = (n: string, v: number) => { this.soundQ.push([n, v]); };
  pushSnapshot(g: Game) {
    if (!this.room?.open) return;
    const s = takeSnap(g, this.soundQ); this.soundQ = [];
    this.room.send({ t: 'snap', s });
  }
  remoteControls = (): Controls => this.remoteInput;
  sendInput(c: Controls) {
    this.room?.send({ t: 'input', c: { x: c.x, y: c.y, cx: c.cx, cy: c.cy, attack: c.attack, special: c.special, jump: c.jump, shield: c.shield, grab: c.grab, smash: c.smash, digital: c.digital } });
  }
  tickGuest(g: Game) {
    if (!this.lastSnap) return;
    applySnap(g, this.lastSnap, 0.5);
    if (this.snapFresh) {
      this.snapFresh = false;
      for (const [n, v] of this.lastSnap.snd) audio.sfx(n, v);
    }
  }

  // ---------------------------------------------------------------- messages
  private hostMsg(m: NetMsg) {
    switch (m.t) {
      case 'hello':
        this.oppName = (m.name as string) || 'Challenger';
        lobby.retract();
        this.phase = 'select';
        this.room?.send({ t: 'welcome', name: 'Host', char: this.myChar, costume: this.myCostume });
        audio.sfx('confirm'); this.bump();
        break;
      case 'pick': { const nc = m.char as number; if (nc !== this.remoteChar) announcer.char(nc); this.remoteChar = nc; this.remoteCostume = (m.costume as number) ?? this.remoteCostume; this.bump(); break; }
      case 'input': this.remoteInput = { ...emptyControls(), ...(m.c as Controls) }; break;
      case 'rematch': if (this.cfg) this.startMatch(this.cfg); break;
      case 'leave': this.abort('Opponent left the room.'); break;
    }
  }
  private guestMsg(m: NetMsg) {
    switch (m.t) {
      case 'welcome':
        this.oppName = (m.name as string) || 'Host';
        this.remoteChar = m.char as number;
        this.remoteCostume = (m.costume as number) ?? 0;
        this.phase = 'select'; audio.sfx('confirm'); this.bump();
        break;
      case 'pick': { const nc = m.char as number; if (nc !== this.remoteChar) announcer.char(nc); this.remoteChar = nc; this.remoteCostume = (m.costume as number) ?? this.remoteCostume; this.bump(); break; }
      case 'phase':
        this.phase = m.p as OnlinePhase; this.bump();
        break;
      case 'start':
        this.cfg = m.cfg as MatchConfig; this.results = null; this.lastSnap = null;
        this.phase = 'vs'; this.bump(); this.armVs();
        break;
      case 'snap':
        this.lastSnap = m.s as Snap; this.snapFresh = true;
        break;
      case 'end':
        this.results = m.results as FighterResult[]; this.phase = 'results'; this.bump();
        break;
      case 'pause': this.paused = !!m.on; this.bump(); break;
      case 'leave': this.abort('Opponent left the room.'); break;
    }
  }
}

export const online = new OnlineSession();

export function useOnline() {
  const [, force] = useState(0);
  useEffect(() => online.subscribe(() => force((n) => n + 1)), []);
  return online;
}
export function useLobby() {
  const [, force] = useState(0);
  useEffect(() => {
    const un = () => force((n) => n + 1);
    lobby.onChange = un; lobby.onStatus = un;
    return () => { lobby.onChange = () => {}; lobby.onStatus = () => {}; };
  }, []);
  return lobby;
}
export type { RoomListing };
