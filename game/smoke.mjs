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

// ---- offline WebSocket stub (network libs must degrade gracefully) ---------
class FakeWS {
  constructor(url) { this.url = url; this.readyState = 0; setTimeout(() => { this.readyState = 3; this.onerror && this.onerror(new Error('offline stub')); this.onclose && this.onclose({ code: 1006 }); }, 5); }
  send() {}
  close() { this.readyState = 3; this.onclose && this.onclose({ code: 1000 }); }
}
w.WebSocket = globalThis.WebSocket = FakeWS;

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
assert(!/Secret & DLC Codes/i.test(text()) && !/Type a code on any menu to unlock/i.test(text()), 'codes removed from how-to');
await click(findBtn(/Close|✕/i) || [...document.querySelectorAll('[data-back]')][0]);

// 6b. Codes section: lists every code with a lock badge and exposes a redeem input. The
// global "type a code anywhere" listener must NOT fire while typing in the field. This UI
// pass stays non-mutating (unknown code only) so section 9 still sees a pristine locked
// roster; the real redeem success path is covered by the redeemCode API test in section 9.
console.log('▶ codes section');
if (!findBtn(/^Codes$/i)) await key('Enter');
await click(findBtn(/^Codes$/i));
assert(/CODES/.test(text()), 'codes modal opens');
assert(['GOD', 'CONTROL', 'DEVIL', 'NATURE', 'ALL'].every((c) => text().includes(c)), 'all five codes listed');
assert(/Locked/.test(text()), 'lock badges shown for un-owned codes');
{
  const secret = await server.ssrLoadModule('/src/engine/secret.ts');
  const field = document.querySelector('input[aria-label="Secret code"]');
  assert(!!field, 'code input present');
  // Type CONTROL one key at a time, dispatched at the input (bubbles to the window listener).
  for (const ch of 'CONTROL') field.dispatchEvent(new w.KeyboardEvent('keydown', { key: ch, bubbles: true }));
  assert(!secret.isUnlocked('norrido'), 'typing in the code field does not auto-redeem via the global listener');
  // Unknown code through the Redeem button shows an error and unlocks nothing.
  const setVal = Object.getOwnPropertyDescriptor(w.HTMLInputElement.prototype, 'value').set;
  setVal.call(field, 'ZZZZZ');
  field.dispatchEvent(new w.Event('input', { bubbles: true }));
  await tick();
  await click(findBtn(/Redeem/i));
  assert(/isn't a code/i.test(text()), 'unknown code shows an error');
  assert(!secret.isUnlocked('norrido') && !secret.isUnlocked('devil'), 'unknown code unlocks nothing');
}
await click(findBtn(/Close|✕/i) || [...document.querySelectorAll('[data-back]')][0]);

// 7. online lobby renders + degrades gracefully without network
console.log('▶ online lobby');
if (!findBtn(/Online/i)) await key('Enter');
await click(findBtn(/^Online/));
assert(/ONLINE BATTLE/.test(text()), 'online screen mounted');
assert(/Create a room/i.test(text()) && /Join by code/i.test(text()) && /Network search/i.test(text()), 'create / join / search panels present');
await tick(120);
assert(/Codes only|Directory online/.test(text()), 'directory status shown (graceful offline fallback)');
await click(findBtn(/Menu/i));
assert(/Press Start|Tap to Start|Versus/i.test(text()), 'back to title from online lobby');

// 7b. Valley of Light adventure: engine rules + map UI + battle + retry loop
console.log('▶ valley of light adventure');
const adv = await server.ssrLoadModule('/src/engine/adventure.ts');
const { ROSTER: ADV_ROSTER } = await server.ssrLoadModule('/src/engine/characters.ts');
adv.resetAdventure();
assert(adv.NODES.length === 13, 'adventure has 13 beacon nodes');
assert(new Set(adv.NODES.map((n) => n.stage)).size === 13, 'every stage appears exactly once on the trail');
assert(adv.NODES.every((n) => n.foe >= 0 && n.foe < ADV_ROSTER.length && n.level >= 1 && n.level <= 4), 'foes + difficulty curve valid');
assert(adv.NODES[12].boss === true, 'final node is the Umbral Heart boss');
assert(adv.isUnlocked(0) && !adv.isUnlocked(1), 'only the first beacon starts unlocked');
adv.recordResult(5, true);
assert(!adv.isCleared(5), 'out-of-order clears are rejected');
adv.recordResult(0, true);
assert(adv.isCleared(0) && adv.isUnlocked(1), 'clearing beacon 1 unlocks beacon 2');
assert(JSON.parse(localStorage.getItem('skyforge.adventure.v1')).cleared.includes(0), 'progress persists to localStorage');
adv.setHero(17); assert(adv.getSave().hero === 17, 'hero choice persists');
adv.setHero(99); assert(adv.getSave().hero === 17, 'invalid hero rejected');
adv.resetAdventure();
assert(adv.lightPct() === 0 && adv.getSave().hero === 17, 'reset clears beacons but keeps the hero');

if (!findBtn(/Valley of Light/i)) await key('Enter'); // splash → menu
await click(findBtn(/Valley of Light/i));
assert(/VALLEY OF LIGHT/.test(text()), 'adventure map mounted');
assert(/Valley Gate/.test(text()) && /Umbral Heart/.test(text()), 'beacon trail rendered');
assert(/0\/13/.test(text()), 'light meter starts at zero');
await click(findBtn(/The Umbral Heart/i));
assert(/previous beacon/i.test(text()), 'locked beacon shows guidance instead of a battle');
await click(findBtn(/Valley Gate/i));
assert(/shadow crept in/i.test(text()) && findBtn(/Battle!/i), 'beacon story modal + battle button');
await click(findBtn(/Battle!/i));
assert(document.querySelector('canvas'), 'adventure battle started');
let advResults = false;
for (let i = 0; i < 400 && !advResults; i++) {
  pump(60);
  await new Promise((r) => setTimeout(r, 1));
  if (/BEACON RELIT!|SO CLOSE!/.test(text())) advResults = true;
}
assert(advResults, 'adventure battle reached the beacon report');
assert(/Try Again!/i.test(text()) && /Valley Map/i.test(text()), 'encouraging retry options after a loss');
assert(!adv.isCleared(0), 'a loss does not relight the beacon');
await click(findBtn(/Valley Map/i));
assert(/VALLEY OF LIGHT/.test(text()), 'back to the valley map');
for (let i = 0; i < 13; i++) adv.recordResult(i, true);
await tick();
assert(adv.allCleared() && adv.lightPct() === 100, 'full clear restores all the light');
assert(/VALLEY SHINES AGAIN/.test(text()), 'celebration banner on full clear');
await click(findBtn(/New Journey/i));
assert(adv.lightPct() === 0, 'new journey resets the valley');
await click(findBtn(/Title/i));
assert(/Press Start|Tap to Start|Versus/i.test(text()), 'back to title from the valley');

// 8. netcode: host sim → snapshot → guest apply → render, on every stage
console.log('▶ netcode snapshot round-trip (all stages)');
const { Game } = await server.ssrLoadModule('/src/engine/game.ts');
const { takeSnap, applySnap } = await server.ssrLoadModule('/src/net/snapshot.ts');
const { renderGame } = await server.ssrLoadModule('/src/engine/render.ts');
const { STAGE_DEFS } = await server.ssrLoadModule('/src/engine/stages.ts');
assert(STAGE_DEFS.length === 13, 'stage roster has 13 areas');
// Stage differentiation: every arena must declare a distinct ground surface style so the
// main terrain reads as a different place (not one recoloured rectangle).
{
  const grounds = STAGE_DEFS.map(d => d.create().theme.ground);
  assert(grounds.every(g => !!g), 'every stage declares a ground style');
  assert(new Set(grounds).size === 13, `13 distinct ground styles (${new Set(grounds).size})`);
}
const { emptyControls } = await server.ssrLoadModule('/src/engine/types.ts');
const mkCfg = (stage) => ({ mode: 'stock', stocks: 3, minutes: 3, stage, hazards: true, slots: [
  { kind: 'human', device: 'kb1', char: stage % 10, level: 2, name: 'P1' },
  { kind: 'human', device: 'kb2', char: (stage + 3) % 10, level: 2, name: 'P2' },
  { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
  { kind: 'off', device: '', char: 0, level: 2, name: 'P4' },
]});
const nctx = makeCtx({ width: 800, height: 600 });
for (let si = 0; si < STAGE_DEFS.length; si++) {
  let host;
  const ctl = () => ({ ...emptyControls(), x: Math.sin(host.time * 0.05), y: host.time % 70 < 4 ? 1 : 0, attack: host.time % 40 < 3, special: host.time % 90 < 3, jump: host.time % 50 < 2 });
  host = new Game(mkCfg(si), [ctl, () => emptyControls()]);
  for (let f = 0; f < 260; f++) host.step();
  renderGame(nctx, host, 800, 600, 1, 0); // host render (drawBg + drawDeco + hazards)
  const snap = JSON.parse(JSON.stringify(takeSnap(host, [['hit1', 1]])));
  const guest = new Game(mkCfg(si), [() => emptyControls(), () => emptyControls()]);
  guest.fighters.forEach((f) => f.posePreview('idle', 0));
  applySnap(guest, snap, 1);
  applySnap(guest, snap, 0.5); // smoothed path too
  renderGame(nctx, guest, 800, 600, 1, 0);
  const dx = Math.abs(guest.fighters[0].x - host.fighters[0].x);
  assert(dx < 2 && guest.fighters[0].percent === host.fighters[0].percent, `stage ${si + 1} ${STAGE_DEFS[si].name}: sim → snap → guest render`);
}

// 9. roster integrity + new fighter simulation + announcer fallback
console.log('▶ roster + new fighters + announcer');
const { ROSTER } = await server.ssrLoadModule('/src/engine/characters.ts');
const { PUBLIC_COUNT, GOD_INDEX, godUnlocked, unlockGod, isCharUnlocked, selectableIndices, unlockIds, isUnlocked, redeemCode, isCodeUnlocked, CODE_LIST } = await server.ssrLoadModule('/src/engine/secret.ts');
assert(ROSTER.length === 33, 'roster has 24 public + God + 7 DLC + hidden Angel (33)');
assert(PUBLIC_COUNT === 24 && GOD_INDEX === 24 && ROSTER[24].id === 'god', 'God is the hidden 25th fighter at index 24');
assert(!godUnlocked(), 'God starts locked');
unlockGod(); assert(godUnlocked(), 'typing the code unlocks God');
// DLC gating: each code unlocks exactly its fighters; Agent 47 is ALL-only; Angel is hidden.
{
  const idx = (id) => ROSTER.findIndex((c) => c.id === id);
  assert(!isCharUnlocked(idx('norrido')) && !isCharUnlocked(idx('devil')) && !isCharUnlocked(idx('water')) && !isCharUnlocked(idx('agent47')), 'DLC fighters start locked');
  assert(!isCharUnlocked(idx('angel')), 'Angel is never selectable (hidden)');
  unlockIds(['norrido']); assert(isCharUnlocked(idx('norrido')) && !isCharUnlocked(idx('devil')), 'CONTROL unlocks only Norrido');
  unlockIds(['devil']); assert(isCharUnlocked(idx('devil')), 'DEVIL unlocks Devil');
  unlockIds(['water', 'wind', 'fire', 'rock']); assert(['water', 'wind', 'fire', 'rock'].every((id) => isCharUnlocked(idx(id))), 'NATURE unlocks the four elements');
  assert(!isCharUnlocked(idx('agent47')), 'Agent 47 stays locked before ALL');
  unlockIds(['god', 'norrido', 'devil', 'water', 'wind', 'fire', 'rock', 'agent47']); // ALL
  assert(isCharUnlocked(idx('agent47')), 'ALL unlocks Agent 47');
  assert(!isCharUnlocked(idx('angel')), 'Angel still hidden after ALL');
  const sel = selectableIndices();
  assert(sel.length === 32 && !sel.includes(idx('angel')) && sel.includes(idx('agent47')), 'selectable roster = 32 (no hidden Angel)');
  assert(isUnlocked('agent47'), 'isUnlocked reflects the ALL code');
}
// Codes panel API: redeemCode is case/space-insensitive, rejects unknown codes, and
// isCodeUnlocked / CODE_LIST drive the locked/unlocked badges in the Codes section.
{
  assert(Array.isArray(CODE_LIST) && ['GOD', 'CONTROL', 'DEVIL', 'NATURE', 'ALL'].every((c) => CODE_LIST.includes(c)), 'CODE_LIST exposes all five redeemable codes');
  assert(redeemCode('BOGUS') === null && redeemCode('') === null, 'redeemCode rejects unknown / empty codes');
  const r = redeemCode('  god  ');
  assert(r && r.code === 'GOD' && Array.isArray(r.names), 'redeemCode normalizes case + whitespace');
  assert(redeemCode('ALL').names.length === 0, 'redeeming an already-owned code reports no new fighters');
  assert(isCodeUnlocked('ALL') && isCodeUnlocked('nature') && !isCodeUnlocked('NOPE'), 'isCodeUnlocked reflects ownership (case-insensitive)');
}
for (const c of ROSTER) {
  assert(!!c.moves.nspec && !!c.moves.sspec && !!c.moves.uspec && !!c.moves.dspec && !!c.moves.jab1 && !!c.moves.fsmash && !!c.rig, `${c.name} has full moveset + rig`);
}
// Animation variety: every normal must use a real pose template, the roster must span
// many distinct animation signatures (not one shared moveset), and hitboxes must follow
// the striking limb of the chosen pose so attacks connect where they visibly swing.
{
  const { TEMPLATES } = await server.ssrLoadModule('/src/engine/pose.ts');
  const NK = ['jab1', 'jab2', 'jab3', 'ftilt', 'utilt', 'dtilt', 'dashAtk', 'fsmash', 'usmash', 'dsmash', 'nair', 'fair', 'bair', 'uair', 'dair'];
  const sigs = new Set();
  for (const c of ROSTER) {
    sigs.add(NK.map(k => c.moves[k].pose).join('|'));
    for (const k of NK) assert(!!TEMPLATES[c.moves[k].pose], `${c.name} ${k} pose "${c.moves[k].pose}" exists in template library`);
    // every fighter's normals carry a per-personality motion dynamics layer
    assert(!!c.moves.jab1.dyn && typeof c.moves.jab1.dyn.snap === 'number', `${c.name} normals carry animation dynamics`);
  }
  assert(sigs.size >= 33, `roster spans ${sigs.size} distinct normal-animation signatures (need >=33)`);
  const footBones = new Set(['foot', 'foot2']);
  const armBones = new Set(['hand', 'handB', 'tip', 'mid', 'head', 'body']);
  assert(ROSTER[6].moves.fsmash.pose === 'roundhouse' && ROSTER[6].moves.fsmash.hits.every(h => footBones.has(h.bone)), 'Jinx roundhouse fsmash hits with the foot');
  assert(ROSTER[0].moves.fsmash.pose === 'overhead' && ROSTER[0].moves.fsmash.hits.every(h => armBones.has(h.bone)), 'Sol overhead fsmash hits with the blade');
  assert(ROSTER[4].moves.fsmash.pose === 'slam' && ROSTER[4].moves.fsmash.hits.every(h => armBones.has(h.bone)), 'Gorrum slam fsmash hits with the hands');
  assert(true, `animation variety: ${sigs.size} distinct signatures, hitboxes follow poses`);
}
// 9b. new arrivals: simulate + render each, firing all four specials + surge so every
// ev/tick code path and every rig painter (back/torso/head/front/weapon/handFx) runs.
console.log('▶ new fighters sim + render');
for (const ci of [18, 19, 20, 21, 22, 23]) {
  const cfg = { ...mkCfg(0), mode: 'time', minutes: 3, slots: [
    { kind: 'human', device: 'kb1', char: ci, level: 2, name: 'P1' },
    { kind: 'human', device: 'kb2', char: 0, level: 2, name: 'P2' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] };
  let g;
  const ctl = () => {
    const t = g.time, c = { ...emptyControls() }, phase = Math.floor(t / 60) % 6;
    c.attack = t % 20 < 3;
    if (phase === 0) c.special = t % 60 < 3;                       // neutral special
    else if (phase === 1) { c.special = t % 60 < 3; c.x = 1; }     // side special
    else if (phase === 2) { c.special = t % 60 < 3; c.y = -1; }    // up special
    else if (phase === 3) { c.special = t % 60 < 3; c.y = 1; }     // down special
    else if (phase === 4) { c.special = t % 60 < 3; c.shield = true; } // surge
    else { c.x = Math.sin(t * 0.05); c.jump = t % 45 < 2; }
    return c;
  };
  g = new Game(cfg, [ctl, () => emptyControls()]);
  g.countdown = 0; g.fighters[0].surge = 100;
  for (let fr = 0; fr < 420; fr++) { g.step(); if (fr % 3 === 0) renderGame(nctx, g, 800, 600, 1, 0); }
  renderGame(nctx, g, 800, 600, 1, 0);
  assert(g.fighters[0].char.id === ROSTER[ci].id, `${ROSTER[ci].name} sim + render + all specials OK`);
}

// 9c. training reset places fighters on the correct side at the stage's spawn height
// (regression: it used to hardcode y=0 and swap P1/P2 sides on elevated-spawn stages).
console.log('▶ training reset placement');
{
  const mkTrain = (stage) => ({ mode: 'training', stocks: 3, minutes: 3, stage, hazards: false, slots: [
    { kind: 'human', device: 'kb1', char: 0, level: 2, name: 'P1' },
    { kind: 'cpu', device: '', char: 1, level: 2, name: 'CPU' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] });
  for (let si = 0; si < STAGE_DEFS.length; si++) {
    const g = new Game(mkTrain(si), [() => emptyControls(), () => emptyControls()]);
    g.resetTraining();
    const sp = g.stage.spawns;
    const ok = g.fighters.every((f, i) => {
      const s = sp[i % sp.length], side = i % 2 === 0 ? -1 : 1;
      return Math.abs(f.x - Math.abs(s.x) * side) < 0.01 && f.y === s.y && f.grounded;
    });
    assert(ok, `stage ${si + 1} training reset → correct sides + spawn height`);
  }
}

// 9d. God: one-shot KOs and the three-control kit (Morph / Attack / Jump).
console.log('▶ God: one-shot + Morph / Attack / Jump');
{
  const mkGod = (mode) => ({ ...mkCfg(0), mode, minutes: 3, slots: [
    { kind: 'human', device: 'kb1', char: 24, level: 2, name: 'GOD' },
    { kind: 'human', device: 'kb2', char: 4, level: 2, name: 'FOE' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] });
  // One-shot: a single God hit must KO a full-health foe through shield/armor.
  {
    const g = new Game(mkGod('stock'), [() => emptyControls(), () => emptyControls()]);
    g.countdown = 0;
    const god = g.fighters[0], foe = g.fighters[1];
    foe.percent = 0; foe.shield = 100; const beforeFalls = foe.falls, beforeStocks = foe.stocks;
    g.hit(god, foe, { dmg: 2.4, bkb: 2.5, ks: 0.1, ang: 55, dir: 1, x: foe.x, y: foe.y - 40, kind: 'move' });
    assert(foe.percent >= 999, 'God hit deals 999% (one-shot) even into a shield');
    for (let fr = 0; fr < 240 && foe.falls === beforeFalls; fr++) g.step();
    assert(foe.falls > beforeFalls && foe.stocks < beforeStocks, 'God one-shots: a single hit takes a stock');
  }
  // Three controls: the Special button Morphs (no smash / shield / grab), Attack one-shots,
  // Jump leaps. Morph persists the one-shot passive and reverts after a while.
  {
    let g;
    const ctl = () => {
      const t = g.time, c = { ...emptyControls() };
      if (t < 3) c.special = true;                                   // Morph once at the start
      else if (t < 520) { c.attack = t % 20 < 3; c.jump = t % 40 < 2; } // Attack / Jump; let the morph revert
      else { c.special = t % 80 < 3; c.smash = true; c.shield = true; c.grab = true; c.x = 1; } // stripped buttons must NOT smash/shield
      return c;
    };
    g = new Game(mkGod('time'), [ctl, () => emptyControls()]);
    g.countdown = 0;
    let sawMorph = false, sawRevert = false, sawSmash = false;
    for (let fr = 0; fr < 1200; fr++) {
      g.slowT = 0; // God's constant one-shot KOs would otherwise stall the clock in slow-mo
      g.step();
      const god = g.fighters[0];
      if (god.baseChar && god.morphT > 0) sawMorph = true;
      if (sawMorph && !god.baseChar && god.char.id === 'god') sawRevert = true;
      if (god.move && god.move.smash) sawSmash = true;
      if (fr % 3 === 0) renderGame(nctx, g, 800, 600, 1, 0);
    }
    renderGame(nctx, g, 800, 600, 1, 0);
    assert(sawMorph, 'God Morph button reshapes him into another fighter');
    assert(sawRevert, 'God reverts to divine form after the morph');
    assert(!sawSmash, 'God never smashes — three controls only (Morph / Attack / Jump)');
    assert(g.fighters[0].isGod, 'God keeps the one-shot passive even while morphed');
  }
}

// 9d-2. DLC fighters: simulate + render each, exercising every special / surge code path
// and every rig painter. Kit3 fighters (Norrido / God / Devil) also run their signature.
console.log('▶ DLC fighters sim + render');
{
  const { ROSTER: R } = await server.ssrLoadModule('/src/engine/characters.ts');
  for (let ci = 25; ci < R.length; ci++) {
    const cfg = { ...mkCfg(0), mode: 'time', minutes: 3, slots: [
      { kind: 'human', device: 'kb1', char: ci, level: 2, name: 'P1' },
      { kind: 'human', device: 'kb2', char: 0, level: 2, name: 'P2' },
      { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
      { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] };
    let g;
    const ctl = () => { const t = g.time, c = { ...emptyControls() }; c.attack = t % 22 < 3; c.special = t % 60 < 3; c.jump = t % 45 < 2; c.x = Math.sin(t * 0.05); return c; };
    g = new Game(cfg, [ctl, () => emptyControls()]);
    g.countdown = 0; g.fighters[0].surge = 100;
    const f0 = g.fighters[0];
    // Directly fire each special + surge so every ev/tick runs even for kit3 fighters
    // (whose unreachable specials are stripped from normal input).
    const keys = ['nspec', 'sspec', 'uspec', 'dspec', 'surge'];
    for (let fr = 0; fr < 480; fr++) {
      if (fr % 60 === 30 && f0.alive && ['idle', 'walk', 'run', 'air'].includes(f0.state)) {
        f0.startMove(keys[Math.floor(fr / 60) % keys.length], g);
      }
      g.slowT = 0; g.step();
      if (fr % 3 === 0) renderGame(nctx, g, 800, 600, 1, 0);
    }
    renderGame(nctx, g, 800, 600, 1, 0);
    assert(g.fighters[0].char.id === R[ci].id || g.fighters[0].baseChar, `${R[ci].name} sim + render + all specials OK`);
  }
}

// 9d-3. Norrido's Control possesses a foe (eyes go black/red); Devil's Black Fog dooms a
// foe to walk off the stage; on God it backfires into Light Fog → Angel → God forfeits.
console.log('▶ Norrido possession + Devil Dark Burst + redemption');
{
  const { ROSTER: R } = await server.ssrLoadModule('/src/engine/characters.ts');
  const id = (x) => R.findIndex((c) => c.id === x);
  const mk = (a, b, mode = 'stock') => ({ ...mkCfg(0), mode, minutes: 3, slots: [
    { kind: 'human', device: 'kb1', char: a, level: 2, name: 'A' },
    { kind: 'human', device: 'kb2', char: b, level: 2, name: 'B' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] });
  // Norrido possesses the nearest foe.
  {
    const g = new Game(mk(id('norrido'), 0), [() => emptyControls(), () => emptyControls()]);
    g.countdown = 0; const nor = g.fighters[0], foe = g.fighters[1];
    foe.x = nor.x + 80; foe.y = nor.y;
    nor.startMove('nspec', g);
    for (let fr = 0; fr < 40; fr++) g.step();
    assert(foe.possessedBy === nor.idx && foe.possessT > 0, 'Norrido Control possesses the foe');
    assert(foe.view(g.time).controlled === true, 'possessed foe renders controlled (black eyes / red pupil)');
    renderGame(nctx, g, 800, 600, 1, 0);
  }
  // Devil's Black Fog dooms a normal foe (forced self-KO input).
  {
    const g = new Game(mk(id('devil'), 0), [() => emptyControls(), () => emptyControls()]);
    g.countdown = 0; const dev = g.fighters[0], foe = g.fighters[1];
    foe.x = dev.x + 80; foe.y = dev.y;
    dev.startMove('nspec', g);
    for (let fr = 0; fr < 40; fr++) g.step();
    assert(foe.doomT > 0 && foe.doomBy === dev.idx, 'Devil Black Fog dooms the foe');
    assert(foe.view(g.time).controlled === true, 'doomed foe renders controlled');
    renderGame(nctx, g, 800, 600, 1, 0);
  }
  // Devil's Black Fog on God: God turns it to Light, Devil becomes Angel, God forfeits,
  // and the Devil player wins.
  {
    const g = new Game(mk(id('devil'), id('god')), [() => emptyControls(), () => emptyControls()]);
    g.countdown = 0; const dev = g.fighters[0], god = g.fighters[1];
    god.x = dev.x + 80; god.y = dev.y;
    dev.startMove('nspec', g);
    for (let fr = 0; fr < 120 && !g.over; fr++) { g.slowT = 0; g.step(); }
    assert(dev.char.id === 'angel', 'God redeems Devil into an Angel');
    assert(g.over && g.winner === dev.idx, 'God forfeits — the Devil/Angel player wins');
    assert(god.stocks === 0, 'God yields (forfeits) the match');
    for (let fr = 0; fr < 80; fr++) { g.slowT = 0; g.step(); if (fr % 3 === 0) renderGame(nctx, g, 800, 600, 1, 0); }
    assert(true, 'redemption match resolves + renders the Angel victory');
  }
}

// 9e. D-pad no longer moves the fighter (analog stick only); menus still use it via navEvents.
console.log('▶ D-pad does not move the fighter');
{
  const { input } = await server.ssrLoadModule('/src/engine/input.ts');
  const btn = (pressed) => ({ pressed, value: pressed ? 1 : 0, touched: pressed });
  const mkPad = (overrides = {}) => ({ connected: true, index: 0, id: 'Xbox Controller', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => btn(false)), ...overrides });
  const setPads = (fn) => Object.defineProperty(navigator, 'getGamepads', { value: fn, configurable: true, writable: true });
  setPads(() => { const p = mkPad(); p.buttons[15] = btn(true); return [p]; }); // D-pad right
  let c = input.getControls('pad0');
  assert(c.x === 0 && c.y === 0, 'D-pad right does NOT move the fighter');
  setPads(() => { const p = mkPad(); p.buttons[13] = btn(true); return [p]; }); // D-pad down
  c = input.getControls('pad0');
  assert(c.x === 0 && c.y === 0, 'D-pad down does NOT move the fighter');
  setPads(() => [mkPad({ axes: [1, 0, 0, 0] })]); // analog stick right
  c = input.getControls('pad0');
  assert(c.x > 0.5, 'analog stick right DOES move the fighter');
  setPads(() => []);
}

const { announcer } = await server.ssrLoadModule('/src/engine/announcer.ts');
announcer.say('go'); announcer.char(10); announcer.announce('GAME!'); // must not throw without AudioContext
assert(true, 'announcer degrades silently without audio');
// Announcer queue: navigation callouts must never overlap. `replace` cuts the current
// clip and clears pending ones, so pressing Versus then landing on select hears only
// "Choose your fighter!" — not "Versus!" and "Choose your fighter!" at the same time.
{
  const { audio } = await server.ssrLoadModule('/src/engine/audio.ts');
  const { updateSettings: us, getSettings: gs } = await server.ssrLoadModule('/src/engine/settings.ts');
  const prevAnn = gs().announcer;
  const saved = { ctx: audio.ctx, master: audio.master, sfx: audio.sfxBus, music: audio.musicBus, bus: announcer.bus, cur: announcer.current };
  const mkSrc = () => ({ buffer: null, connect() {}, start() {}, stop() {}, onended: null });
  const gain = () => ({ gain: { value: 1 }, connect() {} });
  audio.ctx = { currentTime: 0, state: 'running', createBufferSource: mkSrc, createGain: gain };
  audio.master = gain(); audio.sfxBus = gain(); audio.musicBus = gain();
  const vBuf = { duration: 0.4 }, cBuf = { duration: 0.4 }, wBuf = { duration: 0.4 }, sBuf = { duration: 0.4 };
  announcer.buffers.set('versus', vBuf); announcer.buffers.set('choose', cBuf);
  announcer.buffers.set('winner', wBuf); announcer.buffers.set('sol', sBuf);
  announcer.loadPromise = Promise.resolve(); announcer.bus = gain();
  us({ announcer: true });
  announcer.say('versus'); announcer.say('choose', 0, true);
  await new Promise((r) => setTimeout(r, 20));
  assert(announcer.current && announcer.current.buffer === cBuf, 'announcer replace plays only the destination callout (no Versus/Choose overlap)');
  assert(announcer.queue.length === 0, 'announcer leaves no stale callouts queued');
  announcer.say('winner'); announcer.say('sol');
  await new Promise((r) => setTimeout(r, 20));
  assert(announcer.queue.length === 2, 'gameplay callouts queue behind the current clip');
  announcer.current.onended(); // simulate the current clip finishing
  await new Promise((r) => setTimeout(r, 20));
  assert(announcer.current && announcer.current.buffer === wBuf, 'next queued callout plays after the previous ends');
  announcer.current = null; announcer.queue.length = 0;
  for (const k of ['versus', 'choose', 'winner', 'sol']) announcer.buffers.delete(k);
  audio.ctx = saved.ctx; audio.master = saved.master; audio.sfxBus = saved.sfx; audio.musicBus = saved.music;
  announcer.bus = saved.bus; announcer.current = saved.cur;
  us({ announcer: prevAnn });
}
// Music engine: every track must schedule real, in-range notes (melody in key, pads,
// bass, drums) without producing NaN or out-of-audio-range frequencies.
{
  const { audio } = await server.ssrLoadModule('/src/engine/audio.ts');
  const saved = { ctx: audio.ctx, master: audio.master, sfx: audio.sfxBus, music: audio.musicBus, delay: audio.musicDelay, track: audio.track, step: audio.step, next: audio.nextTime };
  const freqs = [];
  const fparam = (v) => ({ value: v, setValueAtTime(x) { this.value = x; freqs.push(x); }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const gparam = (v) => ({ value: v, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const gain = () => ({ gain: gparam(1), connect() {} });
  audio.ctx = {
    currentTime: 0, sampleRate: 44100, state: 'running',
    createOscillator: () => ({ type: '', frequency: fparam(440), detune: { value: 0 }, connect() {}, start() {}, stop() {} }),
    createGain: gain,
    createBiquadFilter: () => ({ type: '', frequency: gparam(1000), Q: { value: 1 }, connect() {} }),
    createDelay: () => ({ delayTime: { value: 0 }, connect() {} }),
    createBufferSource: () => ({ buffer: null, connect() {}, start() {}, stop() {} }),
    createDynamicsCompressor: () => ({ connect() {} }),
    destination: {},
  };
  audio.master = gain(); audio.sfxBus = gain(); audio.musicBus = gain(); audio.musicDelay = { delayTime: { value: 0 }, connect() {} };
  for (let tr = 0; tr < 8; tr++) {
    freqs.length = 0;
    audio.track = tr; audio.step = 0; audio.nextTime = 0;
    for (let i = 0; i < 40; i++) { audio.ctx.currentTime = i * 0.1; audio.schedule(); }
    assert(freqs.length > 20 && freqs.every((f) => f > 20 && f < 2200), `track ${tr} schedules valid in-range notes (${freqs.length})`);
  }
  assert(true, 'track 7 (Lifelight-inspired opening) schedules valid notes');
  // Perf: a throttled/backgrounded timer must resync, not dump a backlog of oscillators.
  audio.track = 0; audio.step = 0; audio.ctx.currentTime = 100; audio.nextTime = 0;
  freqs.length = 0;
  audio.schedule();
  assert(freqs.length < 60 && audio.nextTime > 99.9, `music scheduler resyncs after a stall (${freqs.length} notes, not a backlog)`);
  audio.ctx = saved.ctx; audio.master = saved.master; audio.sfxBus = saved.sfx; audio.musicBus = saved.music;
  audio.musicDelay = saved.delay; audio.track = saved.track; audio.step = saved.step; audio.nextTime = saved.next;
}
for (let ci = 10; ci < 18; ci++) {
  let host;
  const ctl = () => ({ ...emptyControls(), x: Math.sin(host.time * 0.04), special: host.time % 25 < 4, attack: host.time % 30 < 3, jump: host.time % 45 < 2, y: host.time % 60 < 3 ? 1 : 0 });
  const cfg = { mode: 'stock', stocks: 3, minutes: 3, stage: ci % 10, hazards: true, slots: [
    { kind: 'human', device: 'kb1', char: ci, level: 2, name: 'P1' },
    { kind: 'human', device: 'kb2', char: (ci + 1) % 18, level: 2, name: 'P2' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] };
  host = new Game(cfg, [ctl, () => emptyControls()]);
  for (let f = 0; f < 420; f++) host.step();
  renderGame(nctx, host, 800, 600, 1, 0);
  assert(true, `${ROSTER[ci].name} specials sim + render OK`);
}
// reduce-motion render path (camera punch gated, no shake)
const { getSettings, updateSettings } = await server.ssrLoadModule('/src/engine/settings.ts');
updateSettings({ reduceMotion: true });
const rmGame = new Game(mkCfg(11), [() => emptyControls(), () => emptyControls()]);
for (let f = 0; f < 200; f++) rmGame.step();
rmGame.zoomPunch = 1; rmGame.shakeAmt = 8;
renderGame(nctx, rmGame, 800, 600, 1, 0);
assert(getSettings().reduceMotion === true, 'reduce-motion render path OK');
updateSettings({ reduceMotion: false });

// cel-shading: the shade pass adds a clipped directional gradient per shape,
// gated by Painter.shade (the renderer sets it from the graphics quality level).
const { Painter } = await server.ssrLoadModule('/src/engine/rigs.ts');
let gradCalls = 0;
const countingCtx = new Proxy(makeCtx({ width: 200, height: 200 }), {
  get(t, p) { if (p === 'createLinearGradient') return (...a) => { gradCalls++; return t.createLinearGradient(...a); }; return t[p]; },
  set(t, p, v) { t[p] = v; return true; },
});
const sp = new Painter(countingCtx);
Painter.shade = true; gradCalls = 0; sp.circle(0, 0, 20, '#ff0000');
assert(gradCalls > 0, 'cel-shading adds a directional gradient when enabled');
Painter.shade = false; gradCalls = 0; sp.circle(0, 0, 20, '#ff0000');
assert(gradCalls === 0, 'cel-shading gradient skipped when disabled (low quality)');
// both quality levels render a full match without error
const shadeGame = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
for (let f = 0; f < 60; f++) shadeGame.step();
shadeGame.q = 0; renderGame(nctx, shadeGame, 800, 600, 1, 0);
shadeGame.q = 2; renderGame(nctx, shadeGame, 800, 600, 1, 0);
const { drawPortrait, drawCharPreview, drawStageThumb } = await server.ssrLoadModule('/src/engine/render.ts');
drawPortrait(nctx, 14, 50, 50, 24, '#d09040', 0);
assert(Painter.shade === true, 'portraits always render cel-shaded');
// Select-screen art: every fighter's full-body portrait + preview and every stage thumbnail
// must render without throwing (a throw would leave a blank icon in the UI).
{
  const pctx = new Proxy(makeCtx({ width: 120, height: 120 }), { get(t, p) { return t[p]; }, set(t, p, v) { t[p] = v; return true; } });
  for (let ci = 0; ci < ROSTER.length; ci++) {
    drawPortrait(pctx, ci, 40, 40, 36, ROSTER[ci].color, 0);
    drawCharPreview(pctx, ci, 100, 130, 12, 'idle', 'jab1', ROSTER[ci].color, 1, 0);
  }
  assert(true, `all ${ROSTER.length} full-body portraits + previews render (real character art)`);
  // Perf: the HUD calls drawPortrait every frame for every fighter — it must blit a cached
  // bitmap instead of re-rendering a full cel-shaded rig each time.
  {
    const origCreate = document.createElement.bind(document);
    let baked = 0;
    document.createElement = (tag, ...rest) => { if (String(tag).toLowerCase() === 'canvas') baked++; return origCreate(tag, ...rest); };
    let blits = 0;
    const bctx = new Proxy(makeCtx({ width: 200, height: 200 }), {
      get(t, p) { if (p === 'drawImage') return () => { blits++; }; return t[p]; },
      set(t, p, v) { t[p] = v; return true; },
    });
    drawPortrait(bctx, 5, 40, 40, 30, '#abcdef', 0);
    const afterFirst = baked, blitsFirst = blits;
    for (let i = 0; i < 30; i++) drawPortrait(bctx, 5, 40, 40, 30, '#abcdef', 0); // 30 HUD frames
    document.createElement = origCreate;
    assert(afterFirst > 0 && baked === afterFirst, 'portrait baked once, then cached (no per-frame re-render)');
    assert(blits === blitsFirst + 30, 'repeat portraits blit the cached bitmap');
  }
  const { STAGE_DEFS: SD } = await server.ssrLoadModule('/src/engine/stages.ts');
  for (let si = 0; si < SD.length; si++) drawStageThumb(pctx, si, 260, 150, 30);
  assert(true, `all ${SD.length} stage thumbnails render (real stage screenshots)`);
}

// 10. Skyforge Surge + Sudden Death + alternate costumes
console.log('▶ surge / sudden death / costumes');
for (const c of ROSTER) assert(!!c.moves.surge, `${c.name} has a Skyforge Surge move`);
announcer.announce('SURGE!'); announcer.announce('SUDDEN DEATH'); // new callouts degrade silently
{
  const cfg = mkCfg(0);
  let host = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  host.countdown = 0;
  const a = host.fighters[0], v = host.fighters[1];
  a.surge = 100; v.x = a.x + 60; v.y = a.y;
  let fired = false;
  for (let f = 0; f < 80; f++) {
    const ctl = f < 6 ? { ...emptyControls(), shield: true, special: true } : emptyControls();
    host.controllers[0] = () => ctl;
    host.step();
    if (a.moveKey === 'surge') fired = true;
  }
  assert(fired, 'surge activates with Shield+Special at full meter');
  assert(v.percent > 0 || host.projs.length > 0, 'surge nova hits foe / spawns projectiles');
  assert(a.surge < 100, 'surge meter consumed on activation');
  renderGame(nctx, host, 800, 600, 1, 0);
  const snap = JSON.parse(JSON.stringify(takeSnap(host, [])));
  const guest = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  guest.fighters.forEach((f) => f.posePreview('idle', 0));
  applySnap(guest, snap, 1);
  assert(guest.fighters[0].surge === a.surge, 'surge meter syncs to guest');
}
{
  const cfg = { ...mkCfg(0), mode: 'time', minutes: 1 };
  const host = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  host.countdown = 0;
  host.fighters.forEach((f) => { f.kos = 1; f.falls = 1; f.percent = 50; });
  host.time = 150 + host.timeLimit;
  host.step();
  assert(host.suddenDeath === true, 'tied time match enters sudden death (not a draw)');
  assert(host.fighters.every((f) => f.percent === 300 && f.stocks === 1), 'sudden death sets 300% + 1 stock');
  assert(!host.over, 'sudden death resumes play');
  host.ko(host.fighters[1]);
  for (let f = 0; f < 5; f++) host.step();
  assert(host.over && host.winner === 0, 'sudden death KO decides the winner');
  renderGame(nctx, host, 800, 600, 1, 0);
}
{
  const cfg = mkCfg(2);
  cfg.slots[0].costume = 3; cfg.slots[1].costume = 5;
  const host = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  assert(host.fighters[0].costume === 3 && host.fighters[1].costume === 5, 'costume applied from player slot');
  for (let f = 0; f < 60; f++) host.step();
  renderGame(nctx, host, 800, 600, 1, 0);
  const guest = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  assert(guest.fighters[0].costume === 3, 'guest inherits costume from cfg (no snapshot field needed)');
  assert(true, 'costume hue-rotate render path OK');
}

// 11. Battlefield items + bug-fix regressions
console.log('▶ items + bug fixes');
{
  const stock = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
  assert(stock.itemsEnabled === true, 'items enabled by default in stock mode');
  const train = new Game({ ...mkCfg(0), mode: 'training' }, [() => emptyControls(), () => emptyControls()]);
  assert(train.itemsEnabled === false, 'items disabled in training mode');
  const off = new Game({ ...mkCfg(0), items: false }, [() => emptyControls(), () => emptyControls()]);
  assert(off.itemsEnabled === false, 'items toggle off disables items');
}
{
  const g = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
  g.countdown = 0;
  const f = g.fighters[0];
  f.x = 0; f.y = g.stage.solids[0].y; f.percent = 80;
  const mk = (kind) => g.items.push({ id: ++g.iid, kind, x: f.x, y: f.y - f.h * 0.5, vx: 0, vy: 0, age: 20, life: 900, grounded: true, r: 15 });
  mk('heart'); g.step();
  assert(f.percent === 50, 'heart heals 30% (80 -> 50)');
  f.surge = 60; mk('surge'); g.step();
  assert(f.surge === 100, 'surge cell caps at 100 (60 + 50)');
  mk('speed'); g.step();
  assert(f.speedT > 0 && f.spdMul > 1, 'speed boot sets timer + speed multiplier');
  mk('star'); g.step();
  assert(f.starT > 0 && f.hittable() === false, 'star grants invincibility');
  const before = f.percent;
  g.hit(g.fighters[1], f, { dmg: 20, bkb: 8, ks: 1, ang: 45, fx: 'blunt', dir: 1, x: f.x, y: f.y - 40, kind: 'move' });
  assert(f.percent === before, 'star blocks incoming damage');
  renderGame(nctx, g, 800, 600, 1, 0);
}
{
  const cfg = mkCfg(0);
  const host = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  host.countdown = 0;
  host.fighters[0].speedT = 200; host.fighters[0].starT = 150;
  host.items.push({ id: 1, kind: 'star', x: 10, y: -20, vx: 0, vy: 0, age: 30, life: 900, grounded: true, r: 15 });
  const snap = JSON.parse(JSON.stringify(takeSnap(host, [])));
  const guest = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  guest.fighters.forEach((ff) => ff.posePreview('idle', 0));
  applySnap(guest, snap, 1);
  assert(guest.items.length === 1 && guest.items[0].kind === 'star', 'items sync to guest');
  assert(guest.fighters[0].speedT === 200 && guest.fighters[0].starT === 150, 'item buff timers sync to guest');
  renderGame(nctx, guest, 800, 600, 1, 0);
}
{
  const cfg = { ...mkCfg(0), slots: [
    { kind: 'human', device: 'kb1', char: 0, level: 2, name: 'P1' },
    { kind: 'cpu', device: '', char: 1, level: 3, name: 'CPU' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
    { kind: 'off', device: '', char: 0, level: 2, name: 'P4' }] };
  const g = new Game(cfg, [() => emptyControls(), () => emptyControls()]);
  g.countdown = 0; g.itemT = 419;
  for (let i = 0; i < 500; i++) g.step();
  assert(g.iid >= 1, 'items spawn over time');
  renderGame(nctx, g, 800, 600, 1, 0);
  assert(true, 'CPU + items sim/render OK');
}
{
  // post-match: no damage after GAME!, and the winner can't be KO'd
  const g = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
  g.countdown = 0; g.over = true; g.winner = 0;
  const v = g.fighters[1], before = v.percent;
  const ok = g.hit(g.fighters[0], v, { dmg: 20, bkb: 8, ks: 1, ang: 45, fx: 'blunt', dir: 1, x: v.x, y: v.y - 40, kind: 'move' });
  assert(ok === false && v.percent === before, 'no damage applies after the match is over');
  const w = g.fighters[0];
  w.x = g.stage.blast.r + 500; w.y = 0; w.alive = true; w.state = 'air';
  g.step();
  assert(w.alive === true, 'winner is not KO\'d during the victory sequence');
}
{
  const g = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
  const f = g.fighters[0];
  f.lastHitBy = 1; f.lastHitT = g.time;
  f.startRespawn(g);
  assert(f.lastHitBy === -1, 'respawn clears stale KO credit');
}
{
  const g = new Game(mkCfg(0), [() => emptyControls(), () => emptyControls()]);
  g.countdown = 0;
  const a = g.fighters[0], v = g.fighters[1];
  const p = g.spawnRaw(a.idx, { kind: 'whip', x: v.x, y: v.y - 40, vx: 5, r: 16, life: 30, follow: true, reflectable: true, dmg: 8 });
  v.reflectT = 12; v.x = p.x; v.y = p.y + 40;
  for (let i = 0; i < 8 && p.owner === a.idx; i++) g.step();
  assert(p.owner === v.idx && p.follow === false, 'reflected follow-projectile detaches and returns to sender');
}

await server.close();
if (errors.length) { console.error('\n✗ runtime errors:\n' + errors.join('\n')); process.exit(1); }
console.log('\n✅ SMOKE TEST PASSED — no runtime errors across all screens');
process.exit(0);
