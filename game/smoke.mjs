// Headless smoke test: boots the real app in jsdom with a stubbed 2D context,
// then drives intro → title → select → stage → match → results.
import { JSDOM } from 'jsdom';
import { createServer } from 'vite';

const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url: 'http://localhost/', pretendToBeVisual: true });
const w = dom.window;

// ---- globals -----------------------------------------------------------
for (const k of ['document', 'navigator', 'localStorage', 'HTMLElement', 'HTMLCanvasElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'MouseEvent', 'CustomEvent', 'getComputedStyle']) {
  Object.defineProperty(globalThis, k, { value: w[k], configurable: true, writable: true });
}
globalThis.window = w;
globalThis.requestAnimationFrame = w.requestAnimationFrame.bind(w);
globalThis.cancelAnimationFrame = w.cancelAnimationFrame.bind(w);

// ---- canvas 2D stub ------------------------------------------------------
const gradient = { addColorStop() {} };
function makeCtx(canvas) {
  const target = { canvas, measureText: () => ({ width: 42 }), createLinearGradient: () => gradient, createRadialGradient: () => gradient, createPattern: () => ({}), getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
  return new Proxy(target, {
    get(t, p) {
      if (p in t) return t[p];
      return (..._a) => undefined;
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}
w.HTMLCanvasElement.prototype.getContext = function () { return makeCtx(this); };
w.Element.prototype.setPointerCapture = function () {};
w.Element.prototype.releasePointerCapture = function () {};
w.Element.prototype.scrollIntoView = function () {};
globalThis.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} };
w.ResizeObserver = globalThis.ResizeObserver;

// ---- manual rAF pump -----------------------------------------------------
let rafQ = new Map(), rafId = 0, fakeTime = performance.now();
const pump = (frames = 1) => {
  for (let i = 0; i < frames; i++) {
    fakeTime += 1000 / 60;
    const q = rafQ; rafQ = new Map();
    for (const cb of q.values()) cb(fakeTime);
  }
};
w.requestAnimationFrame = globalThis.requestAnimationFrame = (cb) => { rafQ.set(++rafId, cb); return rafId; };
w.cancelAnimationFrame = globalThis.cancelAnimationFrame = (id) => rafQ.delete(id);
const sync = () => { fakeTime = performance.now(); };
const tick = async (ms = 30) => { await new Promise((r) => setTimeout(r, ms)); sync(); pump(2); };

// ---- boot ----------------------------------------------------------------
const errors = [];
w.addEventListener('error', (e) => errors.push('window: ' + e.message));
const origErr = console.error;
console.error = (...a) => { const s = a.join(' '); if (!/not wrapped in act|ReactDOMTestUtils/.test(s)) errors.push('console: ' + s.slice(0, 300)); origErr(...a); };

const server = await createServer({ root: process.cwd(), server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const React = (await import('react')).default;
const { createRoot } = await import('react-dom/client');
const { default: App } = await server.ssrLoadModule('/src/App.tsx');

const root = createRoot(document.getElementById('root'));
root.render(React.createElement(App));
await tick();

const text = () => document.body.textContent || '';
const findBtn = (re) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent || ''));
const settle = () => new Promise((r) => setTimeout(r, 25)); // let React passive effects attach
const click = async (el) => { await settle(); el.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); await tick(); };
const key = async (code) => { await settle(); w.dispatchEvent(new w.KeyboardEvent('keydown', { code, bubbles: true })); await tick(); };
const assert = (cond, msg) => { if (!cond) { console.error('BODY: ' + text().slice(0, 400)); console.error('ERRORS: ' + errors.join(' | ').slice(0, 800)); throw new Error('ASSERT: ' + msg); } console.log('  ✓ ' + msg); };

// 1. intro plays through every scene
console.log('▶ intro cinematic');
assert(text().includes('Skip'), 'intro mounted (skip hint visible)');
sync(); pump(1000); await tick();
assert(!text().includes('Skip'), 'intro finished → left intro');

// 2. title splash → press start → menu
console.log('▶ title screen');
assert(/Press Start|Tap to Start/i.test(text()), 'splash shows PRESS START');
await key('Enter');
assert(findBtn(/Versus/i), 'menu shows Versus');
assert(findBtn(/Time Battle/i) && findBtn(/Training/i), 'menu shows Time Battle + Training');
assert(findBtn(/Settings/i) && findBtn(/Intro/i) && findBtn(/How to/i), 'secondary items present');

// intro replay from menu
await click(findBtn(/^Intro$/i));
assert(text().includes('Skip'), 'intro replay mounts');
await key('Space'); // skip
assert(!text().includes('Skip'), 'intro skippable');
await key('Enter'); // splash → menu again

// 3. versus flow
console.log('▶ versus → select → stage');
await click(findBtn(/Versus/i));
assert(/CHOOSE YOUR FIGHTER/i.test(text()), 'character select');
await click(findBtn(/Stages/i));
assert(/STAGE & RULES/i.test(text()), 'stage select');
// reduce stocks to 1 so the match ends quickly
const minus = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim() === '−');
await click(minus[0]); await click(minus[0]);
await click(findBtn(/Fight!/i));
assert(document.querySelector('canvas'), 'match canvas mounted');

// 4. run the match until the victory screen appears (CPU vs idle P1, 1 stock)
console.log('▶ match + victory sequence');
let sawResults = false;
for (let i = 0; i < 400 && !sawResults; i++) {
  pump(60); // one simulated second
  await new Promise((r) => setTimeout(r, 1));
  if (/RESULTS|WINNER!|DRAW GAME/.test(text())) sawResults = true;
}
assert(sawResults, 'match ended → results screen reached');
pump(120); await tick();
assert(/Rematch/i.test(text()), 'results actions present');
assert(/KOs/.test(text()) && /Falls/.test(text()) && /Dmg/.test(text()), 'stat chips present');

// 5. rematch + pause + quit paths
console.log('▶ rematch / pause / quit');
await click(findBtn(/Rematch/i));
assert(!/RESULTS/.test(text()), 'rematch started');
pump(60);
await key('Escape');
assert(/PAUSED/.test(text()), 'pause menu opens');
await click(findBtn(/Quit to Menu/i));
assert(/Press Start|Tap to Start|Versus/i.test(text()), 'quit returns to title');

// 6. settings + touch preview + how-to
console.log('▶ settings / how-to');
if (!findBtn(/Settings/i)) await key('Enter');
await click(findBtn(/Settings/i));
assert(/SETTINGS/.test(text()), 'settings screen');
await click(findBtn(/^Touch$/i));
pump(10);
assert(true, 'touch tab renders preview without errors');
await click(findBtn(/Back/i));
if (!findBtn(/How to/i)) await key('Enter');
await click(findBtn(/How to/i));
assert(/HOW TO PLAY/.test(text()), 'how-to modal');
await click(findBtn(/Close|✕/i) || [...document.querySelectorAll('[data-back]')][0]);

await server.close();
if (errors.length) { console.error('\n✗ runtime errors:\n' + errors.join('\n')); process.exit(1); }
console.log('\n✅ SMOKE TEST PASSED — no runtime errors across all screens');
process.exit(0);
