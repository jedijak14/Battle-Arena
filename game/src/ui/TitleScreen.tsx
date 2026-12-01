import { useEffect, useRef, useState } from 'react';
import { Backdrop } from './Backdrop';
import { GameLogo } from './GameLogo';
import { CharCanvas } from './CanvasViews';
import { ROSTER } from '../engine/characters';
import { selectableIndices, subscribeDlc, redeemCode, isCodeUnlocked, CODE_LIST } from '../engine/secret';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { SwordsIcon, TimerIcon, TargetIcon, GearIcon, QuestionIcon, FilmIcon, ChevronRightIcon, XIcon, KeyboardIcon, GamepadIcon, TouchIcon, BoltIcon, GlobeIcon, SunIcon, KeyIcon, LockIcon, SparkleIcon } from './Icons';
import { lightPct } from '../engine/adventure';
import type { MatchConfig } from '../engine/types';

interface Props { onStart: (mode: MatchConfig['mode']) => void; onSettings: () => void; onIntro: () => void; onOnline: () => void; onAdventure: () => void }

const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 1);
const SHOW_MOVES = ['fsmash', 'uspec', 'sspec', 'dspec'];

export function TitleScreen({ onStart, onSettings, onIntro, onOnline, onAdventure }: Props) {
  const [phase, setPhase] = useState<'splash' | 'menu'>('splash');
  const [help, setHelp] = useState(false);
  const [codes, setCodes] = useState(false);
  const [, setDlcTick] = useState(0);
  useEffect(() => subscribeDlc(() => setDlcTick((t) => t + 1)), []);
  const indices = selectableIndices(); // public + unlocked DLC, never the hidden Angel
  const count = indices.length;
  const [showcase, setShowcase] = useState(() => Math.floor(Math.random() * count));
  const firstItem = useRef<HTMLButtonElement>(null);

  useEffect(() => { const t = setInterval(() => setShowcase((s) => (s + 1) % count), 4000); return () => clearInterval(t); }, [count]);

  const press = (fromPointer: boolean) => {
    audio.init(); audio.sfx('go'); audio.startMusic(7); announcer.say('title', 0, true); // Lifelight-inspired opening theme
    setPhase('menu');
    // The splash dismisses on pointerdown, so the same gesture's `click` would otherwise
    // land on whichever menu button renders under the cursor. Swallow that one click.
    if (fromPointer) {
      const swallow = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener('click', swallow, { capture: true }), 450);
    }
    setTimeout(() => firstItem.current?.focus({ preventScroll: true }), 80);
  };

  // Splash: any key / tap / click starts (gamepad A works via menu nav focus).
  useEffect(() => {
    if (phase !== 'splash') return;
    const onKey = (e: KeyboardEvent) => { if (e.repeat) return; e.preventDefault(); press(false); };
    const onPtr = (e: PointerEvent) => { e.preventDefault(); press(true); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onPtr);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onPtr); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const go = (m: MatchConfig['mode']) => { audio.init(); audio.sfx('confirm'); announcer.say(m === 'training' ? 'training' : m === 'time' ? 'timebattle' : 'versus', 0, true); onStart(m); };
  const ci = indices[showcase % count];
  const ch = ROSTER[ci];

  if (phase === 'splash') {
    return (
      <div className="absolute inset-0">
        <Backdrop hue={ci * 24} />
        <button className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-8 bg-transparent px-4" onClick={() => press(true)} aria-label="Start">
          <div className="anim-slam text-[17vw] sm:text-7xl md:text-8xl xl:text-9xl"><GameLogo tag="Platform Fighter" /></div>
          <div className="press-pulse font-ui text-xl font-bold uppercase tracking-[0.42em] text-amber-200 sm:text-2xl" style={{ textShadow: '0 2px 0 #16121f, 0 0 24px rgba(255,180,60,.5)' }}>
            {isTouch ? 'Tap to Start' : 'Press Start'}
          </div>
          <div className="absolute bottom-5 left-0 right-0 flex items-center justify-center gap-5 text-white/40">
            <span className="flex items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-widest"><KeyboardIcon size={16} /> Keyboard</span>
            <span className="flex items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-widest"><GamepadIcon size={16} /> Gamepad</span>
            <span className="flex items-center gap-1.5 font-ui text-xs font-bold uppercase tracking-widest"><TouchIcon size={16} /> Touch</span>
          </div>
        </button>
      </div>
    );
  }

  return (
    <div className="absolute inset-0">
      <Backdrop hue={ci * 24} />

      {/* character showcase — faint backdrop on phones, full panel on desktop */}
      <div className="pointer-events-none absolute inset-y-0 right-0 flex w-[62%] items-end justify-center opacity-25 lg:relative lg:inset-auto lg:float-right lg:h-full lg:w-[48%] lg:opacity-100">
        <div className="rays" style={{ width: '46rem', height: '46rem', bottom: '-8rem', left: '50%', marginLeft: '-23rem', ['--ray-col' as string]: `${ch.color}2e` }} />
        <div key={showcase} className="pop relative mb-[9vh] flex flex-col items-center">
          <div style={{ animation: 'floaty 5.5s ease-in-out infinite' }}>
            <CharCanvas ci={ci} w={330} h={440} anim="attack" moveKey={SHOW_MOVES[ci % SHOW_MOVES.length]} halo={ch.color} scale={1.06} />
          </div>
          <div className="plate -mt-4 hidden px-6 py-2 text-center lg:block" style={{ background: `linear-gradient(180deg, ${ch.color}, color-mix(in srgb, ${ch.color} 55%, #16121f))` }}>
            <div>
              <div className="font-display text-2xl italic leading-none text-white" style={{ textShadow: '0 2px 0 #16121f' }}>{ch.name.toUpperCase()}</div>
              <div className="font-ui text-xs font-bold uppercase tracking-[0.28em] text-white/85">{ch.role}</div>
            </div>
          </div>
        </div>
      </div>

      {/* menu column */}
      <div className="scroll-y relative z-10 flex h-full flex-col justify-center gap-6 px-5 pt-6 pb-16 sm:px-10 lg:w-[52%] lg:pl-[6vw]">
        <div className="anim-rise text-6xl sm:text-7xl xl:text-8xl"><GameLogo /></div>

        <nav className="grid max-w-md gap-3">
          <button ref={firstItem} className="mitem anim-rise" style={{ ['--mi-col' as string]: '#ffc93a', animationDelay: '60ms' }} onClick={() => go('stock')}>
            <span className="mitem-in">
              <span className="mi-icon"><SwordsIcon size={24} /></span>
              <span><span className="mi-title block text-2xl sm:text-3xl">Versus</span><span className="mi-sub block text-xs">Stock battle · last fighter standing</span></span>
              <ChevronRightIcon className="mi-arrow" size={22} />
            </span>
          </button>
          <button className="mitem anim-rise" style={{ ['--mi-col' as string]: '#ffd86a', animationDelay: '120ms' }} onClick={() => { audio.init(); audio.sfx('confirm'); announcer.say('ready', 0, true); onAdventure(); }}>
            <span className="mitem-in">
              <span className="mi-icon"><SunIcon size={24} /></span>
              <span><span className="mi-title block text-2xl sm:text-3xl">Valley of Light</span><span className="mi-sub block text-xs">{lightPct() > 0 ? `Adventure · ${lightPct()}% of the valley relit — welcome back!` : 'Adventure · relight the valley, one beacon at a time'}</span></span>
              <ChevronRightIcon className="mi-arrow" size={22} />
            </span>
          </button>
          <button className="mitem anim-rise" style={{ ['--mi-col' as string]: '#35d0ff', animationDelay: '180ms' }} onClick={() => { audio.init(); audio.sfx('confirm'); announcer.say('online', 0, true); onOnline(); }}>
            <span className="mitem-in">
              <span className="mi-icon"><GlobeIcon size={24} /></span>
              <span><span className="mi-title block text-2xl sm:text-3xl">Online</span><span className="mi-sub block text-xs">Battle a friend · room codes & network search</span></span>
              <ChevronRightIcon className="mi-arrow" size={22} />
            </span>
          </button>
          <button className="mitem anim-rise" style={{ ['--mi-col' as string]: '#b58aff', animationDelay: '240ms' }} onClick={() => go('time')}>
            <span className="mitem-in">
              <span className="mi-icon"><TimerIcon size={24} /></span>
              <span><span className="mi-title block text-2xl sm:text-3xl">Time Battle</span><span className="mi-sub block text-xs">Most KOs before the clock hits zero</span></span>
              <ChevronRightIcon className="mi-arrow" size={22} />
            </span>
          </button>
          <button className="mitem anim-rise" style={{ ['--mi-col' as string]: '#4ade80', animationDelay: '300ms' }} onClick={() => go('training')}>
            <span className="mitem-in">
              <span className="mi-icon"><TargetIcon size={24} /></span>
              <span><span className="mi-title block text-2xl sm:text-3xl">Training</span><span className="mi-sub block text-xs">Lab combos, hitboxes & frame data</span></span>
              <ChevronRightIcon className="mi-arrow" size={22} />
            </span>
          </button>

          <div className="anim-rise mt-1 grid grid-cols-2 gap-2 sm:grid-cols-4" style={{ animationDelay: '360ms' }}>
            <button className="mitem mitem-sm" style={{ ['--mi-col' as string]: '#ff8a1f' }} onClick={() => { audio.init(); audio.sfx('select'); onIntro(); }}>
              <span className="mitem-in"><span className="mi-icon"><FilmIcon size={16} /></span><span className="mi-title text-sm">Intro</span></span>
            </button>
            <button className="mitem mitem-sm" style={{ ['--mi-col' as string]: '#b58aff' }} onClick={() => { audio.init(); audio.sfx('select'); onSettings(); }}>
              <span className="mitem-in"><span className="mi-icon"><GearIcon size={16} /></span><span className="mi-title text-sm">Settings</span></span>
            </button>
            <button className="mitem mitem-sm" style={{ ['--mi-col' as string]: '#ff7ad1' }} onClick={() => { audio.init(); audio.sfx('select'); setHelp(true); }}>
              <span className="mitem-in"><span className="mi-icon"><QuestionIcon size={16} /></span><span className="mi-title text-sm">How to</span></span>
            </button>
            <button className="mitem mitem-sm" style={{ ['--mi-col' as string]: '#ffd23f' }} onClick={() => { audio.init(); audio.sfx('select'); setCodes(true); }}>
              <span className="mitem-in"><span className="mi-icon"><KeyIcon size={16} /></span><span className="mi-title text-sm">Codes</span></span>
            </button>
          </div>
        </nav>

        <div className="anim-rise flex max-w-md items-center gap-2 text-white/45" style={{ animationDelay: '420ms' }}>
          <BoltIcon size={14} className="text-amber-400/70" />
          <span className="font-ui text-[11px] font-bold uppercase tracking-[0.22em]">{count} fighters · 13 stages · adventure · online & local play</span>
        </div>
      </div>

      {/* footer strip */}
      <div className="absolute bottom-0 left-0 right-0 z-10 flex items-center justify-between border-t-2 border-white/10 bg-black/30 px-4 py-2 backdrop-blur-[2px]">
        <span className="font-ui text-[11px] font-bold uppercase tracking-[0.24em] text-white/40">Skyforge Arena · Ver 1.1</span>
        <span className="hidden items-center gap-4 text-white/40 sm:flex">
          <span className="flex items-center gap-1.5 font-ui text-[11px] font-bold uppercase tracking-widest"><KeyboardIcon size={14} /> Keyboard</span>
          <span className="flex items-center gap-1.5 font-ui text-[11px] font-bold uppercase tracking-widest"><GamepadIcon size={14} /> Gamepad</span>
          <span className="flex items-center gap-1.5 font-ui text-[11px] font-bold uppercase tracking-widest"><TouchIcon size={14} /> Touch</span>
        </span>
      </div>

      {help && <HowTo onClose={() => setHelp(false)} />}
      {codes && <CodesPanel onClose={() => setCodes(false)} />}
    </div>
  );
}

function HowTo({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-3">
      <div className="panel scroll-y anim-rise max-h-full w-full max-w-4xl p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="logo-text flex items-center gap-3 text-3xl"><QuestionIcon size={28} className="text-amber-300" /> HOW TO PLAY</h2>
          <button data-back className="btn btn-red !px-3 !py-2" onClick={onClose} aria-label="Close"><XIcon size={18} /></button>
        </div>
        <div className="grid gap-4 text-sm sm:grid-cols-2">
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-amber-300">Goal</h3><p className="text-indigo-100/90">Damage % raises knockback. Launch opponents past any blast zone (top, bottom, left, right) to take a stock. Last fighter standing – or most KOs in Time Battle – wins.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-sky-300">Keyboard P1</h3><p className="text-indigo-100/90"><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> move · <kbd>Space</kbd> jump · <kbd>J</kbd> attack · <kbd>K</kbd> special · <kbd>L</kbd> shield · <kbd>H</kbd> grab · <kbd>U</kbd> smash modifier · <kbd>F</kbd><kbd>G</kbd><kbd>T</kbd><kbd>V</kbd> c-stick smash/aerials</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-sky-300">Keyboard P2</h3><p className="text-indigo-100/90">Arrows move · <kbd>,</kbd> jump · <kbd>.</kbd> attack · <kbd>/</kbd> special · <kbd>;</kbd> shield · <kbd>'</kbd> grab · <kbd>P</kbd> smash · numpad 8/4/5/6 c-stick. (All rebindable in Settings.)</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-sky-300">Gamepad</h3><p className="text-indigo-100/90">Press <kbd>Start</kbd> on the character screen to join. <b>Left stick</b> moves (the D-pad is for menus only) · flick the stick for run & smash · right stick = c-stick · A/Cross attack · B/Circle special · X/Square jump · R1 shield · R2 grab · Y/Triangle smash. Layout presets for Xbox, PlayStation & Switch Pro in Settings.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-sky-300">Touch</h3><p className="text-indigo-100/90">Floating analog stick on the left, Attack / Special / Jump / Shield / Grab / Smash on the right. Flick the stick fast for smash attacks, or hold the Smash button.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-emerald-300">Online</h3><p className="text-indigo-100/90">Create a room and share the 5-character code, or find open rooms via <b>Network search</b>. Both players pick fighters live on the select screen; the host chooses stage & rules. Matches run peer-to-peer. The host's pause freezes both players; rematch instantly from the results screen.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-sky-300">Tech</h3><p className="text-indigo-100/90">Tap shield just before a hit to <b>parry</b>. Press shield + direction to roll / spot-dodge. Press shield in the air to air-dodge. Hold attack on smashes to charge. Press shield just before landing while tumbling to <b>tech</b>. Grab ledges, drop through soft platforms with down, fast-fall with down.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-amber-300">⚡ Skyforge Surge</h3><p className="text-indigo-100/90">Dealing and taking damage fills your <b>surge meter</b> (the glowing bar on your HUD plate). When it's full your fighter pulses and shows <b>SURGE READY</b> — press <kbd>Shield</kbd> + <kbd>Special</kbd> (<kbd>L</kbd>+<kbd>K</kbd>) to unleash an invulnerable elemental nova that launches everyone nearby. The CPU uses it too!</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-fuchsia-300">Costumes & Sudden Death</h3><p className="text-indigo-100/90">Pick one of <b>6 alternate colors</b> per fighter on the select screen (synced online). If a match ends in a tie, it goes to <b>Sudden Death</b>: everyone at 300% with one stock — first KO wins.</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-emerald-300">Battlefield Items</h3><p className="text-indigo-100/90">Pickups drop onto the stage during Stock &amp; Time matches (toggle them in Stage &amp; Rules). Walk over one to grab it: <b>❤ Heart</b> heals 30%, <b>⚡ Surge Cell</b> adds +50 surge, <b>» Speed Boot</b> boosts your speed, and <b>★ Star</b> makes you briefly invincible. The CPU grabs them too!</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-amber-300">☀ Valley of Light</h3><p className="text-indigo-100/90">A solo adventure! A shadow has dimmed the valley's <b>13 beacons</b>. Pick your hero, travel the map, and win a battle at each beacon to relight it — the whole valley brightens as you go. Guardians grow tougher toward the <b>Umbral Heart</b>, the final boss. Progress saves automatically, so you can leave and come back anytime. Losing just means try again — the valley believes in you!</p></div>
          <div><h3 className="mb-1 font-ui text-base font-bold uppercase tracking-wider text-fuchsia-300">🎭 Three-Control Fighters</h3><p className="text-indigo-100/90"><b>Norrido</b>: Control / Attack / Jump — seize a foe and drive their body. <b>God</b>: Morph / Attack / Jump. <b>Devil</b>: Dark Burst / Attack / Jump. Try Dark Burst on God and He turns the Black Fog to Light, redeems Devil into an <b>Angel</b>, and forfeits — letting you win.</p></div>
        </div>
      </div>
    </div>
  );
}

// Redeemable codes and what each one grants. Kept out of How to Play so the codes live in
// one dedicated place (and can be entered on touch, not just typed on a keyboard).
const CODE_INFO: Record<string, { label: string; desc: string }> = {
  GOD: { label: 'The Almighty', desc: 'God — one-shots every foe. Three controls: Morph / Attack / Jump.' },
  CONTROL: { label: 'The Puppeteer', desc: 'Norrido — possesses foes; their eyes turn black with a red pupil.' },
  DEVIL: { label: 'The Tempter', desc: 'Devil — his Black Fog forces foes off the stage.' },
  NATURE: { label: 'Nature Pack', desc: 'Water, Wind, Fire & Rock — four elemental fighters.' },
  ALL: { label: 'Everything', desc: 'Every DLC fighter, including the guest Agent 47 (only via ALL).' },
};

function CodesPanel({ onClose }: { onClose: () => void }) {
  const [val, setVal] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [, setTick] = useState(0);
  useEffect(() => subscribeDlc(() => setTick((t) => t + 1)), []);

  const submit = () => {
    const raw = val.trim();
    if (!raw) return;
    const r = redeemCode(raw);
    if (!r) { setMsg({ ok: false, text: `“${raw.toUpperCase()}” isn't a code. Check the list below.` }); audio.sfx('back'); return; }
    setVal('');
    if (r.names.length) { setMsg({ ok: true, text: `${r.code} unlocked ${r.names.join(', ')}!` }); audio.sfx('angel'); }
    else { setMsg({ ok: true, text: `${r.code} — those fighters are already yours.` }); audio.sfx('select'); }
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/75 p-3">
      <div className="panel scroll-y anim-rise max-h-full w-full max-w-2xl p-5 sm:p-7">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="logo-text flex items-center gap-3 text-3xl"><KeyIcon size={28} className="text-amber-300" /> CODES</h2>
          <button data-back className="btn btn-red !px-3 !py-2" onClick={onClose} aria-label="Close"><XIcon size={18} /></button>
        </div>
        <p className="mb-3 text-sm text-indigo-100/90">Enter a secret code to unlock fighters — or just type it on any menu with a keyboard. Unlocks are saved on this device.</p>
        <div className="mb-1 flex gap-2">
          <input
            value={val} onChange={(e) => setVal(e.target.value)} maxLength={12}
            onKeyDown={(e) => { if (e.key === 'Enter') submit(); }}
            placeholder="ENTER CODE" autoCapitalize="characters" autoComplete="off" spellCheck={false}
            className="w-full rounded-xl border-[3px] border-[#16121f] bg-black/40 px-4 py-3 text-center font-display text-2xl tracking-[0.25em] text-amber-200 uppercase outline-none placeholder:text-white/20 focus:border-amber-400"
            aria-label="Secret code"
          />
          <button className="btn btn-primary shrink-0" onClick={submit}>Redeem</button>
        </div>
        {msg && <p className={`mb-2 text-sm font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</p>}
        <div className="mt-3 grid gap-2">
          {CODE_LIST.map((code) => {
            const info = CODE_INFO[code];
            const owned = isCodeUnlocked(code);
            return (
              <div key={code} className={`flex items-center gap-3 rounded-xl border-2 p-3 ${owned ? 'border-emerald-400/50 bg-emerald-500/10' : 'border-white/15 bg-black/25'}`}>
                <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${owned ? 'bg-emerald-500/25 text-emerald-300' : 'bg-white/10 text-amber-300'}`}>
                  {owned ? <SparkleIcon size={18} /> : <LockIcon size={18} />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-display text-xl italic tracking-wider text-amber-200">{code}</span>
                    <span className="font-ui text-[11px] font-bold uppercase tracking-widest text-white/50">{info.label}</span>
                  </div>
                  <p className="text-xs text-indigo-100/85">{info.desc}</p>
                </div>
                <span className={`shrink-0 font-ui text-[11px] font-bold uppercase tracking-widest ${owned ? 'text-emerald-300' : 'text-white/40'}`}>{owned ? 'Unlocked' : 'Locked'}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
