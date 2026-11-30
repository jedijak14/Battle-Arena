// Slice the two announcer recordings into per-call MP3 clips.
// Decodes with mpg123-decoder to find silence gaps, then cuts the ORIGINAL
// mp3 bytes at frame boundaries (no re-encode). Verifies segment counts.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { MPEGDecoder } from 'mpg123-decoder';

const OUT = 'src/assets/announcer';
mkdirSync(OUT, { recursive: true });

// ---- MP3 frame table -----------------------------------------------------
const BR_V1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const BR_V2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
const SR = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
function frameTable(buf) {
  let off = 0;
  if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) { // ID3v2
    const size = ((buf[6] & 0x7f) << 21) | ((buf[7] & 0x7f) << 14) | ((buf[8] & 0x7f) << 7) | (buf[9] & 0x7f);
    off = 10 + size;
  }
  const frames = []; let spf = 0, sr = 0;
  while (off + 4 <= buf.length) {
    if (buf[off] !== 0xff || (buf[off + 1] & 0xe0) !== 0xe0) { off++; continue; }
    const verBits = (buf[off + 1] >> 3) & 3, layer = (buf[off + 1] >> 1) & 3;
    if (verBits === 1 || layer !== 1) { off++; continue; }
    const ver = verBits === 3 ? 3 : verBits === 2 ? 2 : 0;
    const brIdx = (buf[off + 2] >> 4) & 15, srIdx = (buf[off + 2] >> 2) & 3, pad = (buf[off + 2] >> 1) & 1;
    if (brIdx === 0 || brIdx === 15 || srIdx === 3) { off++; continue; }
    const br = (ver === 3 ? BR_V1 : BR_V2)[brIdx] * 1000;
    sr = SR[ver][srIdx]; spf = ver === 3 ? 1152 : 576;
    const size = Math.floor((spf / 8) * br / sr) + pad;
    if (size < 4) { off++; continue; }
    frames.push({ off, size });
    off += size;
  }
  return { frames, spf, sr };
}

// ---- silence detection ---------------------------------------------------
function segments(pcm, sampleRate, expect) {
  const win = Math.floor(sampleRate * 0.01); // 10ms
  const n = Math.floor(pcm.length / win);
  const rms = new Float32Array(n);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    let s = 0;
    for (let j = i * win; j < (i + 1) * win; j++) s += pcm[j] * pcm[j];
    rms[i] = Math.sqrt(s / win); peak = Math.max(peak, rms[i]);
  }
  const thr = Math.max(0.006, peak * 0.04);
  const minGap = 12; // >=120ms of quiet splits shouts
  const bounds = []; // sample positions of gap centers
  let run = 0;
  for (let i = 0; i < n; i++) {
    if (rms[i] < thr) run++;
    else {
      if (run >= minGap) bounds.push(Math.floor((i - run / 2) * win));
      run = 0;
    }
  }
  // leading/trailing quiet: trim start, keep end at full length
  let start = 0;
  while (start < n && rms[start] < thr) start++;
  const segs = [];
  let prev = start * win;
  for (const b of bounds) { if (b > prev + sampleRate * 0.12) { segs.push([prev, b]); prev = b; } }
  segs.push([prev, pcm.length]);
  console.log(`  peak=${peak.toFixed(3)} thr=${thr.toFixed(4)} gaps=${bounds.length} -> ${segs.length} segments (expect ${expect})`);
  segs.forEach(([a, b], i) => console.log(`    ${i + 1}: ${(a / sampleRate).toFixed(2)}s – ${(b / sampleRate).toFixed(2)}s (${((b - a) / sampleRate).toFixed(2)}s)`));
  return segs;
}

async function slice(file, keys) {
  const buf = readFileSync(file);
  const dec = new MPEGDecoder();
  await dec.ready;
  const { channelData, sampleRate } = dec.decode(new Uint8Array(buf));
  dec.free();
  const { frames, spf, sr } = frameTable(buf);
  console.log(`${file}: ${sampleRate}Hz decoded, ${sr}Hz header, ${frames.length} frames, spf=${spf}, ${(channelData[0].length / sampleRate).toFixed(2)}s`);
  if (sr !== sampleRate) throw new Error('sample rate mismatch');
  const segs = segments(channelData[0], sampleRate, keys.length);
  if (segs.length !== keys.length) throw new Error(`segment count ${segs.length} != ${keys.length} for ${file}`);
  let total = 0;
  segs.forEach(([a, b], i) => {
    const f0 = Math.floor(a / spf), f1 = Math.min(frames.length, Math.ceil(b / spf));
    const start = frames[f0].off, end = frames[f1 - 1].off + frames[f1 - 1].size;
    const out = buf.subarray(start, end);
    writeFileSync(`${OUT}/${keys[i]}.mp3`, out);
    total += out.length;
    console.log(`  ✓ ${keys[i]}.mp3 (${(out.length / 1024).toFixed(1)} KB)`);
  });
  console.log(`  total ${(total / 1024).toFixed(0)} KB`);
}

const NAME_KEYS = ['sol', 'brannoc', 'zephyra', 'orin', 'gorrum', 'thistle', 'jinx', 'dynamo', 'morrow', 'cinder', 'frost', 'vex', 'piper', 'talon'];
const CALL_KEYS = ['title', 'choose', 'ready', 'three', 'two', 'one', 'go', 'game', 'time', 'winner', 'draw', 'versus', 'timebattle', 'training', 'online'];
const EXTRA_KEYS = ['surge', 'sudden'];
const NEW_NAME_KEYS = ['talos', 'seraph', 'skar', 'runa'];

await slice('audio-src/names.mp3', NAME_KEYS);
await slice('audio-src/calls.mp3', CALL_KEYS);
await slice('audio-src/extra.mp3', EXTRA_KEYS);
await slice('audio-src/new-names.mp3', NEW_NAME_KEYS);
console.log('DONE');
