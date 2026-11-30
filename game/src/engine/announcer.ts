// SSBU-style voiced announcer. Real recorded callouts (sliced from studio
// takes) shout fighter names on select, count down the match, and declare the
// winner. Plays through its own gain bus and ducks the music while speaking.
import { audio } from './audio';
import { getSettings, subscribeSettings } from './settings';
import { ROSTER } from './characters';

import title from '../assets/announcer/title.mp3';
import choose from '../assets/announcer/choose.mp3';
import ready from '../assets/announcer/ready.mp3';
import three from '../assets/announcer/three.mp3';
import two from '../assets/announcer/two.mp3';
import one from '../assets/announcer/one.mp3';
import go from '../assets/announcer/go.mp3';
import game from '../assets/announcer/game.mp3';
import time from '../assets/announcer/time.mp3';
import winner from '../assets/announcer/winner.mp3';
import draw from '../assets/announcer/draw.mp3';
import versus from '../assets/announcer/versus.mp3';
import timebattle from '../assets/announcer/timebattle.mp3';
import training from '../assets/announcer/training.mp3';
import online from '../assets/announcer/online.mp3';
import sol from '../assets/announcer/sol.mp3';
import brannoc from '../assets/announcer/brannoc.mp3';
import zephyra from '../assets/announcer/zephyra.mp3';
import orin from '../assets/announcer/orin.mp3';
import gorrum from '../assets/announcer/gorrum.mp3';
import thistle from '../assets/announcer/thistle.mp3';
import jinx from '../assets/announcer/jinx.mp3';
import dynamo from '../assets/announcer/dynamo.mp3';
import morrow from '../assets/announcer/morrow.mp3';
import cinder from '../assets/announcer/cinder.mp3';
import frost from '../assets/announcer/frost.mp3';
import vex from '../assets/announcer/vex.mp3';
import piper from '../assets/announcer/piper.mp3';
import talon from '../assets/announcer/talon.mp3';
import talos from '../assets/announcer/talos.mp3';
import seraph from '../assets/announcer/seraph.mp3';
import skar from '../assets/announcer/skar.mp3';
import runa from '../assets/announcer/runa.mp3';
import surge from '../assets/announcer/surge.mp3';
import sudden from '../assets/announcer/sudden.mp3';

const URLS: Record<string, string> = {
  title, choose, ready, three, two, one, go, game, time, winner, draw, versus, timebattle, training, online, surge, sudden,
  sol, brannoc, zephyra, orin, gorrum, thistle, jinx, dynamo, morrow, cinder, frost, vex, piper, talon, talos, seraph, skar, runa,
};
const NUM: Record<string, string> = { '3': 'three', '2': 'two', '1': 'one' };

class Announcer {
  private buffers = new Map<string, AudioBuffer>();
  private loadPromise: Promise<void> | null = null;
  private bus: GainNode | null = null;
  private duckTimer: number | null = null;
  private subscribed = false;
  private current: AudioBufferSourceNode | null = null;
  private queue: { key: string; delay: number }[] = [];

  private applyVol() { if (this.bus) this.bus.gain.value = getSettings().announcerVol; }

  private ensure() {
    if (!audio.ctx) return;
    if (!this.bus) {
      this.bus = audio.ctx.createGain(); this.bus.connect(audio.master); this.applyVol();
      if (!this.subscribed) { this.subscribed = true; subscribeSettings(() => this.applyVol()); }
    }
    if (!this.loadPromise) this.loadPromise = this.loadAll();
  }
  private async loadAll() {
    const ctx = audio.ctx; if (!ctx) return;
    await Promise.all(Object.entries(URLS).map(async ([k, url]) => {
      try {
        const res = await fetch(url); const ab = await res.arrayBuffer();
        this.buffers.set(k, await ctx.decodeAudioData(ab));
      } catch { /* missing clip: stay silent */ }
    }));
  }

  /** Play a callout by key (e.g. 'go', 'game', 'winner'). Callouts queue and play one
   *  at a time so they never talk over each other. `replace` clears anything pending
   *  and cuts the current clip — used for menu navigation so the destination screen's
   *  prompt is heard cleanly instead of overlapping the previous screen's callout. */
  say(key: string, delay = 0, replace = false) {
    if (!getSettings().announcer) return;
    audio.init();
    if (!audio.ctx) return;
    this.ensure();
    if (replace) { this.queue.length = 0; this.stopCurrent(); }
    this.queue.push({ key, delay });
    void this.loadPromise?.then(() => this.pump());
  }

  private pump() {
    if (this.current || !audio.ctx || !this.bus) return;
    while (this.queue.length) {
      const { key, delay } = this.queue.shift()!;
      const buf = this.buffers.get(key);
      if (!buf) continue; // missing clip: skip and keep the queue moving
      const src = audio.ctx.createBufferSource(); src.buffer = buf; src.connect(this.bus);
      this.current = src;
      src.onended = () => { if (this.current === src) { this.current = null; this.pump(); } };
      src.start(audio.ctx.currentTime + delay);
      this.duck(buf.duration + delay);
      return;
    }
  }

  private stopCurrent() {
    if (!this.current) return;
    const s = this.current; this.current = null; s.onended = null;
    try { s.stop(); } catch { /* already stopped */ }
  }

  /** Shout a fighter's name by roster index. */
  char(ci: number, delay = 0, replace = false) { const c = ROSTER[ci]; if (c) this.say(c.id, delay, replace); }

  /** Map an in-game announce string ("3", "GO!", "GAME!"…) to a callout. */
  announce(text: string) {
    if (NUM[text]) this.say(NUM[text]);
    else if (text === 'GO!') this.say('go');
    else if (text === 'GAME!') this.say('game');
    else if (text === 'TIME!') this.say('time');
    else if (text === 'READY') this.say('ready');
    else if (text === 'SURGE!') this.say('surge');
    else if (text === 'SUDDEN DEATH') this.say('sudden');
  }

  private duck(dur: number) {
    if (!audio.musicBus) return;
    audio.musicBus.gain.value = getSettings().music * 0.5 * 0.3;
    if (this.duckTimer !== null) window.clearTimeout(this.duckTimer);
    this.duckTimer = window.setTimeout(() => { if (audio.musicBus) audio.musicBus.gain.value = getSettings().music * 0.5; }, dur * 1000 + 150);
  }
}

export const announcer = new Announcer();
