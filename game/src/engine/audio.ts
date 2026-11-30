// Procedural WebAudio: all sound effects and music are synthesised, no assets needed.
import { getSettings, subscribeSettings } from './settings';

type Wave = OscillatorType;

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode; sfxBus!: GainNode; musicBus!: GainNode;
  noiseBuf: AudioBuffer | null = null;
  lastPlay: Record<string, number> = {};
  musicTimer: number | null = null;
  track = -1; step = 0; nextTime = 0;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.sfxBus = this.ctx.createGain(); this.musicBus = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    this.sfxBus.connect(this.master); this.musicBus.connect(this.master); this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    subscribeSettings(() => this.applyVolumes());
  }
  applyVolumes() {
    if (!this.ctx) return;
    const s = getSettings();
    this.master.gain.value = s.master; this.sfxBus.gain.value = s.sfx; this.musicBus.gain.value = s.music * 0.5;
  }
  tone(freq: number, dur: number, type: Wave = 'square', vol = 0.2, slide = 0, delay = 0, bus?: GainNode) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus ?? this.sfxBus); o.start(t); o.stop(t + dur + 0.02);
  }
  noise(dur: number, vol = 0.2, f0 = 2000, f1 = 400, delay = 0, type: BiquadFilterType = 'lowpass', bus?: GainNode) {
    const c = this.ctx; if (!c || !this.noiseBuf) return;
    const t = c.currentTime + delay;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus ?? this.sfxBus); s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }
  sfx(name: string, v = 1) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - (this.lastPlay[name] ?? 0) < 0.035) return; // throttle spam
    this.lastPlay[name] = now;
    switch (name) {
      case 'hit1': this.noise(0.09, 0.35 * v, 3000, 500); this.tone(220, 0.08, 'square', 0.15 * v, -120); break;
      case 'hit2': this.noise(0.14, 0.5 * v, 2500, 300); this.tone(150, 0.14, 'sawtooth', 0.22 * v, -90); break;
      case 'hit3': this.noise(0.35, 0.8 * v, 3500, 120); this.tone(90, 0.4, 'sawtooth', 0.35 * v, -60); this.tone(55, 0.5, 'sine', 0.5 * v, -20); break;
      case 'swing': this.noise(0.12, 0.12 * v, 1500, 5000, 0, 'bandpass'); break;
      case 'heavySwing': this.noise(0.22, 0.2 * v, 600, 3500, 0, 'bandpass'); break;
      case 'jump': this.tone(300, 0.12, 'square', 0.08 * v, 300); break;
      case 'djump': this.tone(420, 0.14, 'triangle', 0.14 * v, 400); break;
      case 'land': this.noise(0.08, 0.15 * v, 800, 150); break;
      case 'shield': this.tone(520, 0.2, 'sine', 0.12 * v, -200); this.tone(780, 0.2, 'triangle', 0.06 * v, -300); break;
      case 'shieldHit': this.tone(300, 0.16, 'square', 0.12 * v, 300); this.noise(0.1, 0.2 * v, 4000, 1500); break;
      case 'parry': this.tone(1200, 0.25, 'sine', 0.2 * v, 600); this.tone(1800, 0.3, 'triangle', 0.12 * v, 400); break;
      case 'grab': this.tone(180, 0.1, 'square', 0.14 * v, 60); break;
      case 'proj': this.tone(500, 0.18, 'sawtooth', 0.1 * v, -300); this.noise(0.1, 0.08 * v, 3000, 800); break;
      case 'fire': this.noise(0.3, 0.2 * v, 900, 2500, 0, 'bandpass'); break;
      case 'zap': this.tone(900, 0.18, 'sawtooth', 0.14 * v, -700); this.noise(0.12, 0.22 * v, 6000, 2000, 0, 'highpass'); break;
      case 'magic': this.tone(600, 0.3, 'sine', 0.14 * v, 600); this.tone(900, 0.3, 'triangle', 0.08 * v, 300, 0.05); break;
      case 'charge': this.tone(200, 0.12, 'triangle', 0.05 * v, 200); break;
      case 'explode': this.noise(0.5, 0.7 * v, 2000, 80); this.tone(70, 0.4, 'sine', 0.5 * v, -40); break;
      case 'warp': this.tone(1000, 0.2, 'sine', 0.15 * v, -800); this.tone(300, 0.25, 'sine', 0.12 * v, 900, 0.1); break;
      case 'heal': this.tone(660, 0.1, 'sine', 0.12 * v); this.tone(880, 0.16, 'sine', 0.12 * v, 0, 0.09); break;
      case 'ko': this.noise(0.8, 0.8 * v, 4000, 100); this.tone(120, 0.8, 'sawtooth', 0.4 * v, -90); this.tone(900, 0.5, 'sine', 0.2 * v, -700, 0.05); break;
      case 'tech': this.tone(700, 0.08, 'square', 0.1 * v, 200); break;
      case 'select': this.tone(520, 0.06, 'square', 0.07 * v); break;
      case 'confirm': this.tone(520, 0.08, 'square', 0.1 * v); this.tone(780, 0.12, 'square', 0.1 * v, 0, 0.07); break;
      case 'back': this.tone(400, 0.08, 'square', 0.1 * v, -150); break;
      case 'count': this.tone(660, 0.18, 'square', 0.15 * v); break;
      case 'go': this.tone(990, 0.4, 'square', 0.18 * v); this.tone(1320, 0.4, 'triangle', 0.12 * v); break;
      case 'bounce': this.tone(200, 0.25, 'sine', 0.3 * v, 500); break;
      case 'thunder': this.noise(0.6, 0.6 * v, 5000, 100); this.tone(60, 0.5, 'sawtooth', 0.3 * v, -30); break;
      case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'square', 0.12 * v, 0, i * 0.12)); break;
      default: this.tone(440, 0.05, 'square', 0.05);
    }
  }

  // ---- procedural music ----
  startMusic(track: number) {
    if (!this.ctx) return;
    if (this.track === track && this.musicTimer !== null) return;
    this.stopMusic();
    this.track = track; this.step = 0; this.nextTime = this.ctx.currentTime + 0.1;
    this.musicTimer = window.setInterval(() => this.schedule(), 80);
  }
  stopMusic() {
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    this.track = -1;
  }
  schedule() {
    const c = this.ctx; if (!c) return;
    const tr = TRACKS[this.track % TRACKS.length];
    const spb = 60 / tr.bpm / 2; // eighth notes
    while (this.nextTime < c.currentTime + 0.3) {
      const s = this.step, d = this.nextTime - c.currentTime;
      const bar = Math.floor(s / 16) % tr.prog.length;
      const root = tr.root + tr.prog[bar];
      const f = (semi: number) => 440 * Math.pow(2, (semi - 69) / 12);
      const st = s % 16;
      if (st % 2 === 0 || tr.busyBass) this.tone(f(root - 24 + (st % 8 === 6 ? 7 : 0)), spb * 1.6, tr.bassWave, 0.22, 0, d, this.musicBus);
      const lead = tr.lead[(s % tr.lead.length)];
      if (lead >= 0 && (s / 16) % 4 >= 1) this.tone(f(root + tr.scale[lead % tr.scale.length] + 12 * Math.floor(lead / tr.scale.length)), spb * 0.9, tr.leadWave, 0.09, 0, d, this.musicBus);
      if (st % 4 === 0) { this.tone(110, 0.12, 'sine', 0.5, -80, d, this.musicBus); }
      if (st % 8 === 4) this.noise(0.12, 0.18, 3000, 800, d, 'highpass', this.musicBus);
      if (st % 2 === 1) this.noise(0.03, 0.07, 9000, 7000, d, 'highpass', this.musicBus);
      this.step++; this.nextTime += spb;
    }
  }
}

interface Track { bpm: number; root: number; prog: number[]; scale: number[]; lead: number[]; bassWave: Wave; leadWave: Wave; busyBass?: boolean }
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11], PENT = [0, 3, 5, 7, 10];
const TRACKS: Track[] = [
  { bpm: 112, root: 62, prog: [0, -2, 3, 5], scale: MAJOR, lead: [4, -1, 2, 4, 5, -1, 4, 2, 0, -1, 2, -1, 4, 2, 1, -1], bassWave: 'triangle', leadWave: 'square' },
  { bpm: 128, root: 57, prog: [0, 0, 5, 3], scale: MINOR, lead: [0, 2, 4, -1, 7, 4, 2, -1, 0, 2, 3, 4, -1, 2, 0, -1], bassWave: 'sawtooth', leadWave: 'square', busyBass: true },
  { bpm: 100, root: 64, prog: [0, 5, 3, 7], scale: PENT, lead: [2, -1, -1, 4, 3, -1, 1, -1, 0, -1, 2, -1, 4, 3, -1, -1], bassWave: 'sine', leadWave: 'triangle' },
  { bpm: 140, root: 59, prog: [0, 3, 5, 2], scale: MINOR, lead: [4, 4, -1, 2, 4, -1, 5, 4, 2, -1, 0, 2, 3, -1, 2, -1], bassWave: 'square', leadWave: 'sawtooth', busyBass: true },
  { bpm: 90, root: 55, prog: [0, 8, 5, 7], scale: MINOR, lead: [0, -1, 2, -1, 4, -1, 2, -1, 3, -1, 2, -1, 0, -1, -1, -1], bassWave: 'triangle', leadWave: 'sine' },
  { bpm: 120, root: 60, prog: [0, 7, 5, 3], scale: PENT, lead: [4, -1, 3, 2, 4, -1, 3, 2, 1, -1, 2, 3, 4, -1, 2, -1], bassWave: 'sawtooth', leadWave: 'square' },
];

export const audio = new AudioEngine();
