// Procedural WebAudio: all sound effects and music are synthesised, no assets needed.
import { getSettings, subscribeSettings } from './settings';

type Wave = OscillatorType;

class AudioEngine {
  ctx: AudioContext | null = null;
  master!: GainNode; sfxBus!: GainNode; musicBus!: GainNode;
  noiseBuf: AudioBuffer | null = null;
  lastPlay: Record<string, number> = {};
  musicTimer: number | null = null;
  musicDelay: DelayNode | null = null;
  track = -1; step = 0; nextTime = 0;

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.sfxBus = this.ctx.createGain(); this.musicBus = this.ctx.createGain();
    const comp = this.ctx.createDynamicsCompressor();
    this.sfxBus.connect(this.master); this.musicBus.connect(this.master); this.master.connect(comp); comp.connect(this.ctx.destination);
    // Filtered feedback delay — a send from the lead/pad voices adds space and warmth.
    this.musicDelay = this.ctx.createDelay(1.0); this.musicDelay.delayTime.value = 0.27;
    const fb = this.ctx.createGain(); fb.gain.value = 0.32;
    const damp = this.ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = 2600;
    const wet = this.ctx.createGain(); wet.gain.value = 0.3;
    this.musicDelay.connect(damp); damp.connect(fb); fb.connect(this.musicDelay); damp.connect(wet); wet.connect(this.musicBus);
    const len = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
    subscribeSettings(() => this.applyVolumes());
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onVisibility);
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
      // Layered impacts: a fast pitch-drop thump (body) + a filtered noise crack (snap) +
      // a mid punch, so hits read as solid strikes instead of thin beeps.
      case 'hit1': this.noise(0.07, 0.32 * v, 4200, 700); this.tone(240, 0.07, 'square', 0.13 * v, -150); this.tone(130, 0.09, 'sine', 0.22 * v, -70); break;
      case 'hit2': this.noise(0.12, 0.46 * v, 3200, 380); this.tone(170, 0.12, 'sawtooth', 0.18 * v, -110); this.tone(95, 0.16, 'sine', 0.34 * v, -45); this.noise(0.05, 0.2 * v, 7000, 2500, 0.01, 'highpass'); break;
      case 'hit3': this.noise(0.3, 0.7 * v, 4000, 140); this.tone(110, 0.34, 'sawtooth', 0.28 * v, -75); this.tone(60, 0.46, 'sine', 0.5 * v, -28); this.tone(45, 0.5, 'sine', 0.4 * v, -15, 0.02); this.noise(0.08, 0.3 * v, 8000, 3000, 0.01, 'highpass'); break;
      case 'swing': this.noise(0.13, 0.13 * v, 900, 4200, 0, 'bandpass'); this.tone(320, 0.1, 'sine', 0.04 * v, 260); break;
      case 'heavySwing': this.noise(0.24, 0.2 * v, 420, 3000, 0, 'bandpass'); this.tone(180, 0.18, 'sine', 0.08 * v, 160); break;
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
      case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.1 * v, 0, i * 0.16)); break;
      // DLC / power signatures
      case 'control': this.tone(160, 0.4, 'sawtooth', 0.16 * v, -60); this.tone(320, 0.35, 'sine', 0.1 * v, -180, 0.05); this.noise(0.3, 0.1 * v, 1200, 300, 0.02); break;
      case 'darkburst': this.tone(90, 0.5, 'sawtooth', 0.3 * v, -40); this.noise(0.5, 0.3 * v, 900, 120); this.tone(200, 0.4, 'sine', 0.12 * v, -150, 0.06); break;
      case 'lightfog': [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.5, 'sine', 0.1 * v, 60, i * 0.07)); this.noise(0.4, 0.08 * v, 5000, 2000, 0, 'highpass'); break;
      case 'shot': this.noise(0.09, 0.3 * v, 3000, 500); this.tone(420, 0.06, 'square', 0.12 * v, -300); break;
      case 'boulder': this.noise(0.4, 0.6 * v, 700, 90); this.tone(70, 0.45, 'sine', 0.45 * v, -30); this.tone(120, 0.3, 'sawtooth', 0.2 * v, -60); break;
      case 'gust': this.noise(0.5, 0.22 * v, 700, 2600, 0, 'bandpass'); this.tone(300, 0.4, 'sine', 0.06 * v, 200); break;
      case 'splash': this.noise(0.25, 0.25 * v, 2500, 500); this.tone(500, 0.18, 'sine', 0.1 * v, -250); break;
      case 'angel': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.6, 'sine', 0.1 * v, 40, i * 0.09)); break;
      default: this.tone(440, 0.05, 'square', 0.05);
    }
  }

  // ---- procedural music ----
  startMusic(track: number) {
    if (!this.ctx) return;
    if (this.track === track && (this.musicTimer !== null || this.hidden())) return;
    this.stopMusic();
    this.track = track; this.step = 0; this.nextTime = this.ctx.currentTime + 0.12;
    if (!this.hidden()) this.musicTimer = window.setInterval(() => this.schedule(), 80);
  }
  stopMusic() {
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    this.track = -1;
  }
  private hidden() { return typeof document !== 'undefined' && document.hidden === true; }
  /** Stop burning CPU on music while the tab is in the background, and resync on return
   * so the scheduler never replays a backlog of notes all at once. */
  private onVisibility = () => {
    if (!this.ctx) return;
    if (this.hidden()) {
      if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    } else if (this.track >= 0 && this.musicTimer === null) {
      this.nextTime = this.ctx.currentTime + 0.08;
      this.musicTimer = window.setInterval(() => this.schedule(), 80);
    }
  };

  // One music voice: ADSR envelope, optional lowpass warmth, vibrato, detuned chorus
  // pair and a send into the shared delay. Much smoother than the old bare beeps.
  private mvoice(freq: number, dur: number, type: Wave, vol: number, d: number, o: { filter?: number; filterEnv?: number; attack?: number; release?: number; send?: number; vibrato?: number; detune?: number; harm?: number } = {}) {
    const c = this.ctx; if (!c) return;
    const t = c.currentTime + d;
    const g = c.createGain();
    const a = o.attack ?? 0.012, rel = o.release ?? 0.09;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    g.gain.setValueAtTime(vol * 0.82, t + Math.max(a + 0.01, dur - rel));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    const mk = (det: number, mul = 1, v = 1) => {
      const osc = c.createOscillator(); osc.type = type; osc.frequency.setValueAtTime(freq * mul, t); osc.detune.value = det;
      if (o.vibrato) { const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 5.4; lg.gain.value = o.vibrato; lfo.connect(lg); lg.connect(osc.frequency); lfo.start(t); lfo.stop(t + dur + 0.1); }
      let head: AudioNode = osc;
      if (o.filter) {
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.7;
        const top = o.filterEnv ? Math.min(9000, o.filter * o.filterEnv) : o.filter;
        lp.frequency.setValueAtTime(top, t);
        lp.frequency.exponentialRampToValueAtTime(Math.max(300, o.filter), t + dur * 0.7);
        osc.connect(lp); head = lp;
      }
      if (v !== 1) { const vg = c.createGain(); vg.gain.value = v; head.connect(vg); vg.connect(g); } else head.connect(g);
      osc.start(t); osc.stop(t + dur + 0.12);
    };
    mk(o.detune ?? 0);
    if (o.detune) mk(-o.detune);
    if (o.harm) mk(0, 2, o.harm); // soft octave shimmer adds body without a bare beep
    g.connect(this.musicBus);
    if (o.send && this.musicDelay) { const sg = c.createGain(); sg.gain.value = o.send; g.connect(sg); sg.connect(this.musicDelay); }
  }
  private pad(freqs: number[], dur: number, tr: Track, d: number) {
    for (const f of freqs) this.mvoice(f, dur, tr.padWave, 0.045, d, { filter: 1500, filterEnv: 1.5, attack: 0.09, release: 0.4, send: 0.12, detune: 7 });
    // a soft high shimmer a fifth above the root lifts the pad out of the mud
    this.mvoice(freqs[0] * 1.5, dur, 'sine', 0.02, d, { filter: 3000, attack: 0.12, release: 0.4, send: 0.18 });
  }
  private bassNote(freq: number, dur: number, tr: Track, d: number) {
    this.mvoice(freq, dur, tr.bassWave, 0.2, d, { filter: 520, filterEnv: 1.8, attack: 0.006, release: 0.06 });
  }
  private lead(freq: number, dur: number, tr: Track, d: number, vol = 0.1) {
    // octave shimmer only on the main melody; the quiet sparkle arp stays single-voice
    this.mvoice(freq, dur, tr.leadWave, vol, d, { filter: 3200, filterEnv: 2.2, attack: 0.014, release: 0.08, send: 0.3, vibrato: 4, detune: 8, harm: vol > 0.06 ? 0.16 : 0 });
  }
  private drumKit(tr: Track, st: number, s: number, d: number) {
    if (tr.drums === 'none') return;
    const soft = tr.drums === 'soft';
    if (st === 0 || st === 4 || (tr.drums === 'drive' && st === 6)) this.tone(125, 0.13, 'sine', soft ? 0.32 : 0.5, -75, d, this.musicBus);
    if (st === 2 || st === 6) this.noise(soft ? 0.09 : 0.14, soft ? 0.1 : 0.2, 3600, 950, d, 'highpass', this.musicBus);
    if (!soft || st % 2 === 0) this.noise(0.03, st % 2 === 0 ? 0.055 : 0.035, 9000, 7200, d, 'highpass', this.musicBus);
    if (!soft && s % 32 === 30) this.noise(0.11, 0.16, 4200, 1300, d, 'bandpass', this.musicBus);
  }

  schedule() {
    const c = this.ctx; if (!c) return;
    const tr = TRACKS[this.track % TRACKS.length];
    if (!tr) return;
    const spb = 60 / tr.bpm / 2; // eighth notes
    const f = (semi: number) => 440 * Math.pow(2, (semi - 69) / 12);
    // Background tabs throttle the timer: without this resync the loop below would fire
    // hundreds of oscillators at once (CPU spike + a burst of noise) every time it woke up.
    if (this.nextTime < c.currentTime - 0.25) this.nextTime = c.currentTime + 0.06;
    let guard = 0;
    while (this.nextTime < c.currentTime + 0.35 && guard++ < 24) {
      const s = this.step, d = this.nextTime - c.currentTime;
      const bar = Math.floor(s / 8) % tr.prog.length; // one chord per measure
      const chord = tr.prog[bar], triad = tr.chords[bar], st = s % 8;
      if (st === 0) this.pad(triad.map((x) => f(tr.key + x)), spb * 7.6, tr, d);
      // bass: root on beat 1, fifth on beat 3, busy kits add an octave pop
      if (st === 0) this.bassNote(f(tr.key + chord - 12), spb * 3.4, tr, d);
      else if (st === 4) this.bassNote(f(tr.key + chord + 7 - 12), spb * 3, tr, d);
      else if (tr.busyBass && st === 6) this.bassNote(f(tr.key + chord), spb * 1.4, tr, d);
      // lead melody stays in the global key, so it is consonant over every chord
      const deg = tr.melody[s % tr.melody.length];
      if (deg >= 0) this.lead(f(tr.key + scaleNote(tr.scale, deg)), spb * 0.95, tr, d);
      // sparkle arpeggio on off-beats, an octave above the pad
      if (tr.arp && st % 2 === 1) this.lead(f(tr.key + triad[(s >> 1) % triad.length] + 12), spb * 0.5, tr, d, 0.04);
      this.drumKit(tr, st, s, d);
      this.step++; this.nextTime += spb;
    }
  }
}

interface Track {
  bpm: number; key: number; scale: number[];
  prog: number[];        // chord root offsets (semitones from the key)
  chords: number[][];    // triad voicings per chord (semitones from the key)
  melody: number[];      // scale degrees in the global key (-1 = rest, >7 = octave up)
  bassWave: Wave; leadWave: Wave; padWave: Wave;
  drums: 'pop' | 'rock' | 'soft' | 'drive' | 'none';
  busyBass?: boolean; arp?: boolean;
}
const MINOR = [0, 2, 3, 5, 7, 8, 10], MAJOR = [0, 2, 4, 5, 7, 9, 11];
const scaleNote = (scale: number[], deg: number) => { const n = scale.length; return scale[((deg % n) + n) % n] + 12 * Math.floor(deg / n); };
// Hand-composed, consonant tunes: a bright title fanfare, driving battle themes,
// a gentle select lullaby and a hopeful adventure theme. Melodies live in one key
// while the pads/bass move through a I–V–vi–IV style progression underneath.
const TRACKS: Track[] = [
  // 0 — sunrise battle (Aurelian Ruins): adventurous D major
  { bpm: 124, key: 62, scale: MAJOR, prog: [0, 7, 9, 5], chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    melody: [0, 0, 2, 4, 5, 4, 2, 0, 4, 4, 5, 7, 9, 7, 5, 4, 5, 5, 7, 9, 7, 5, 4, 2, 0, 2, 4, 5, 4, 2, 0, -1],
    bassWave: 'sawtooth', leadWave: 'square', padWave: 'sawtooth', drums: 'drive', busyBass: true },
  // 1 — forge / volcanic / bazaar: heroic A minor
  { bpm: 132, key: 57, scale: MINOR, prog: [0, 10, 8, 10], chords: [[0, 3, 7], [10, 14, 17], [8, 12, 15], [10, 14, 17]],
    melody: [0, 2, 3, 5, 7, 5, 3, 2, 0, 2, 3, 5, 8, 7, 5, 3, 7, 7, 8, 10, 8, 7, 5, 3, 2, 3, 5, 7, 5, 3, 2, 0],
    bassWave: 'square', leadWave: 'sawtooth', padWave: 'sawtooth', drums: 'rock', busyBass: true },
  // 2 — aether / skyrail / tidal: floating E major
  { bpm: 100, key: 64, scale: MAJOR, prog: [0, 5, 0, 7], chords: [[0, 4, 7], [5, 9, 12], [0, 4, 7], [7, 11, 14]],
    melody: [4, 5, 7, 5, 4, 2, 0, -1, 2, 4, 5, 7, 9, 7, 5, 4, 7, 5, 4, 2, 4, 5, 7, 9, 7, 5, 4, 2, 0, -1, 2, -1],
    bassWave: 'sine', leadWave: 'triangle', padWave: 'triangle', drums: 'soft', arp: true },
  // 3 — voltage / clockwork / stormcrown: fast B minor
  { bpm: 140, key: 59, scale: MINOR, prog: [0, 8, 3, 10], chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]],
    melody: [0, 0, 3, 5, 7, 5, 3, 0, 2, 2, 5, 7, 10, 7, 5, 2, 3, 3, 7, 8, 7, 5, 3, 2, 0, 2, 3, 5, 3, 2, 0, -1],
    bassWave: 'sawtooth', leadWave: 'square', padWave: 'sawtooth', drums: 'drive', busyBass: true },
  // 4 — title screen: bright, cheerful C major fanfare
  { bpm: 116, key: 60, scale: MAJOR, prog: [0, 7, 9, 5], chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    melody: [2, 4, 5, 4, 2, 0, 1, 2, 1, 3, 4, 3, 2, 1, -1, 1, 0, 2, 5, 4, 3, 2, 1, 0, 3, 5, 4, 3, 2, 1, 0, -1],
    bassWave: 'triangle', leadWave: 'triangle', padWave: 'sawtooth', drums: 'pop', arp: true },
  // 5 — character select / results: gentle F major lullaby
  { bpm: 108, key: 65, scale: MAJOR, prog: [0, 5, 2, 7], chords: [[0, 4, 7], [5, 9, 12], [2, 5, 9], [7, 11, 14]],
    melody: [4, 2, 0, 2, 4, 5, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2, 4, 2, 0, 2, 4, 5, 7, 5, 4, 2, 1, 2, 0, -1, -1, -1],
    bassWave: 'sine', leadWave: 'sine', padWave: 'triangle', drums: 'soft' },
  // 6 — Valley of Light adventure: hopeful D major journey
  { bpm: 112, key: 62, scale: MAJOR, prog: [0, 7, 9, 5], chords: [[0, 4, 7], [7, 11, 14], [9, 12, 16], [5, 9, 12]],
    melody: [0, 2, 4, 7, 5, 4, 2, 0, 2, 4, 5, 7, 9, 7, 5, 4, 5, 7, 9, 7, 9, 7, 5, 4, 2, 4, 5, 7, 5, 4, 2, 0],
    bassWave: 'triangle', leadWave: 'triangle', padWave: 'sawtooth', drums: 'pop', arp: true },
  // 7 — OPENING THEME, an original homage to "Lifelight" (SSBU): D natural minor, 132 BPM,
  // i–VI–III–VII (Dm–B♭–F–C), a soaring anthemic melody that climbs to the dominant octave.
  // Orchestral sawtooth strings/brass + choir-ish pad, driving kit. Not a copy — same key,
  // tempo and hopeful "spire of flame" contour, freshly composed for Skyforge.
  { bpm: 132, key: 62, scale: MINOR, prog: [0, 8, 3, 10], chords: [[0, 3, 7], [8, 12, 15], [3, 7, 10], [10, 14, 17]],
    melody: [4, 4, 5, 4, 3, 2, 1, 0, 2, 3, 4, 5, 7, 5, 4, 3, 4, 4, 6, 7, 6, 4, 3, 2, 1, 3, 6, 7, 8, 7, 6, -1],
    bassWave: 'sawtooth', leadWave: 'sawtooth', padWave: 'sawtooth', drums: 'drive', busyBass: true, arp: true },
];

export const audio = new AudioEngine();
