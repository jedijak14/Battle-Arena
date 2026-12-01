// Valley of Light — the adventure world map. A winding trail of beacon nodes across
// a cheerful valley that brightens as you relight it. Pick a hero, battle node by
// node, and face the Umbral Heart at the end. Progress saves automatically.
import { useEffect, useState } from 'react';
import { CharCanvas, Portrait } from './CanvasViews';
import { Confetti } from './Confetti';
import { ROSTER } from '../engine/characters';
import { selectableIndices, subscribeDlc } from '../engine/secret';
import { STAGE_DEFS } from '../engine/stages';
import { LEVEL_NAMES } from '../engine/ai';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { NODES, getSave, subscribeAdventure, isCleared, isUnlocked, lightPct, allCleared, setHero, resetAdventure, type AdventureNode } from '../engine/adventure';
import { SunIcon, StarIcon, LockIcon, SparkleIcon, ChevronLeftIcon, SwordsIcon, RefreshIcon, XIcon, UsersIcon } from './Icons';

interface Props { onBack: () => void; onBattle: (node: AdventureNode) => void }

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const mix = (c1: number[], c2: number[], t: number) => `rgb(${c1.map((v, i) => Math.round(lerp(v, c2[i], t))).join(',')})`;

// Deterministic drifting clouds (no Math.random — pure functions of index).
const CLOUDS = Array.from({ length: 5 }, (_, i) => {
  const r = (n: number) => { const x = Math.sin(i * 91.7 + n * 47.3) * 43758.5453; return x - Math.floor(x); };
  return { left: r(1) * 90, top: 4 + r(2) * 30, w: 90 + r(3) * 120, dur: 7 + r(4) * 6, delay: r(5) * 5 };
});

export function AdventureMap({ onBack, onBattle }: Props) {
  const [save, setSave] = useState(getSave);
  const [node, setNode] = useState<AdventureNode | null>(null);   // detail modal
  const [heroPick, setHeroPick] = useState(false);
  const [toast, setToast] = useState('');
  const [, setDlcTick] = useState(0);
  useEffect(() => subscribeDlc(() => setDlcTick((t) => t + 1)), []);
  const heroIndices = selectableIndices(); // public + unlocked DLC heroes
  useEffect(() => subscribeAdventure(() => setSave(getSave())), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 2200); return () => clearTimeout(t); }, [toast]);

  const pct = lightPct();
  const t = pct / 100;                       // 0 = dimmed valley, 1 = full light
  const skyTop = mix([40, 30, 84], [72, 160, 250], t);
  const skyMid = mix([84, 56, 118], [135, 200, 255], t);
  const horizon = mix([188, 106, 92], [255, 232, 150], t);
  const hillFar = mix([58, 48, 96], [110, 200, 140], t);
  const hillMid = mix([46, 38, 80], [82, 180, 110], t);
  const hillNear = mix([34, 28, 64], [56, 156, 88], t);
  const hero = ROSTER[save.hero];
  const done = allCleared();
  const modal = node !== null || heroPick;
  const clearedCount = save.cleared.length;
  const litPoints = NODES.slice(0, Math.min(NODES.length, clearedCount + 1)).map((n) => `${n.x},${n.y}`).join(' ');
  const cheer = done ? 'Every beacon sings — the valley is saved!' : pct === 0 ? 'The valley is waiting for its hero. Light the first beacon!' : pct < 50 ? 'You are bringing the light back — keep going, champion!' : 'Almost there! The whole valley can feel the light returning!';

  const openNode = (n: AdventureNode) => {
    audio.sfx('select');
    if (!isUnlocked(n.id)) { setToast('Relight the previous beacon first — you can do it!'); audio.sfx('back'); return; }
    setNode(n);
  };
  const battle = (n: AdventureNode) => { audio.sfx('confirm'); announcer.say('versus', 0, true); onBattle(n); };

  return (
    <div className="absolute inset-0 overflow-hidden">
      {/* ---- the valley itself: sky brightens with progress ---- */}
      <div className="absolute inset-0" style={{ background: `linear-gradient(180deg, ${skyTop} 0%, ${skyMid} 52%, ${horizon} 100%)`, transition: 'background 1.2s ease' }} />
      {/* sun grows brighter as light returns */}
      <div className="pointer-events-none absolute rounded-full" style={{ right: '7%', top: '6%', width: 90, height: 90, background: `radial-gradient(circle, #fff7d6 0%, #ffd86a 55%, transparent 72%)`, opacity: 0.35 + t * 0.65, boxShadow: `0 0 ${40 + t * 90}px ${20 + t * 40}px rgba(255,216,106,${0.25 + t * 0.45})`, transition: 'all 1.2s ease' }} />
      {CLOUDS.map((c, i) => (
        <div key={i} className="pointer-events-none absolute rounded-full bg-white" style={{ left: c.left + '%', top: c.top + '%', width: c.w, height: c.w * 0.32, opacity: 0.16 + t * 0.4, filter: 'blur(2px)', animation: `floaty ${c.dur}s ease-in-out ${c.delay}s infinite` }} />
      ))}
      {/* rolling hills */}
      <svg className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] w-full" viewBox="0 0 100 40" preserveAspectRatio="none">
        <path d="M0 18 Q 18 6 38 16 T 72 14 T 100 18 L100 40 L0 40 Z" fill={hillFar} style={{ transition: 'fill 1.2s ease' }} />
        <path d="M0 26 Q 22 14 46 24 T 82 22 T 100 27 L100 40 L0 40 Z" fill={hillMid} style={{ transition: 'fill 1.2s ease' }} />
        <path d="M0 33 Q 26 24 52 31 T 100 32 L100 40 L0 40 Z" fill={hillNear} style={{ transition: 'fill 1.2s ease' }} />
      </svg>

      {/* ---- trail + nodes (spatial-nav friendly real buttons) ---- */}
      <div className="absolute inset-0" {...(modal ? { 'data-nonav': '' } : {})}>
        <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={NODES.map((n) => `${n.x},${n.y}`).join(' ')} fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth={0.7} strokeDasharray="1.6 1.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          {clearedCount > 0 && <polyline points={litPoints} fill="none" stroke="#ffd86a" strokeWidth={1.1} strokeLinecap="round" vectorEffect="non-scaling-stroke" style={{ filter: 'drop-shadow(0 0 6px rgba(255,216,106,0.9))' }} />}
        </svg>
        {NODES.map((n) => {
          const cleared = isCleared(n.id), unlocked = isUnlocked(n.id);
          const size = n.boss ? 'h-20 w-20 sm:h-24 sm:w-24' : 'h-14 w-14 sm:h-16 sm:w-16';
          return (
            <button key={n.id} onClick={() => openNode(n)} aria-label={`${n.name}${cleared ? ' (relit)' : unlocked ? '' : ' (locked)'}`}
              className={`absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-[3px] transition-transform hover:scale-110 focus:scale-110 ${size} ${unlocked && !cleared ? 'press-pulse' : ''}`}
              style={{
                left: n.x + '%', top: n.y + '%',
                borderColor: cleared ? '#ffd86a' : n.boss ? '#b58aff' : unlocked ? '#ffffff' : 'rgba(255,255,255,0.35)',
                background: cleared ? 'radial-gradient(circle at 35% 30%, #fff3c4, #ffc93a 70%)' : unlocked ? (n.boss ? 'radial-gradient(circle at 35% 30%, #6a4fd0, #2a1f52 75%)' : 'radial-gradient(circle at 35% 30%, #ffffff, #cfe6ff 75%)') : 'rgba(20,16,44,0.75)',
                boxShadow: cleared ? '0 0 22px rgba(255,216,106,0.85), 0 4px 0 rgba(22,18,31,0.55)' : unlocked ? `0 0 16px ${n.boss ? 'rgba(181,138,255,0.8)' : 'rgba(255,255,255,0.6)'}, 0 4px 0 rgba(22,18,31,0.55)` : '0 4px 0 rgba(22,18,31,0.55)',
              }}>
              {cleared ? <StarIcon size={n.boss ? 34 : 26} className="text-[#8a5a00]" />
                : unlocked ? <Portrait ci={n.foe} size={n.boss ? 62 : 44} ring={n.boss ? '#b58aff' : '#2a6fe0'} />
                : <LockIcon size={n.boss ? 30 : 22} className="text-white/60" />}
              {cleared && <SparkleIcon size={14} className="absolute -right-1 -top-1 text-white" />}
              <span className="pointer-events-none absolute left-1/2 top-full mt-1 -translate-x-1/2 whitespace-nowrap font-ui text-[9px] font-bold uppercase tracking-wider text-white sm:text-[10px]" style={{ textShadow: '0 1px 0 #16121f, 0 0 8px rgba(0,0,0,0.6)' }}>{n.name}</span>
            </button>
          );
        })}
      </div>

      {/* ---- header ---- */}
      <div className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 border-b-2 border-white/15 bg-black/25 px-3 py-2 backdrop-blur-[2px] sm:gap-3 sm:px-4" {...(modal ? { 'data-nonav': '' } : {})}>
        <button {...(modal ? {} : { 'data-back': '' })} className="btn btn-ghost !px-3 !py-2 !text-sm" onClick={() => { audio.sfx('back'); onBack(); }}><ChevronLeftIcon size={17} /> Title</button>
        <h1 className="logo-text flex min-w-0 items-center gap-2 text-xl sm:text-3xl"><SunIcon size={24} className="flex-none text-amber-300" /> <span className="truncate">VALLEY OF LIGHT</span></h1>
        <div className="ml-auto flex flex-none items-center gap-2">
          <div className="hidden h-3 w-32 overflow-hidden rounded-full border-2 border-[#16121f] bg-black/40 sm:block">
            <div className="h-full rounded-full" style={{ width: pct + '%', background: 'linear-gradient(90deg, #ffc93a, #fff3c4)', boxShadow: '0 0 10px rgba(255,216,106,0.8)', transition: 'width 0.8s ease' }} />
          </div>
          <span className="chip flex items-center gap-1 px-2 py-1 font-ui text-[11px] font-bold uppercase tracking-wider text-amber-200"><SunIcon size={13} /> {clearedCount}/{NODES.length} · {pct}%</span>
        </div>
      </div>

      {/* ---- hero plate + encouragement ---- */}
      <div className="absolute inset-x-0 bottom-0 z-10 flex items-end justify-between gap-2 p-3" {...(modal ? { 'data-nonav': '' } : {})}>
        <div className="panel flex items-center gap-2 p-2 pr-3">
          <Portrait ci={save.hero} size={46} ring={hero.color} />
          <div className="min-w-0">
            <div className="font-ui text-[9px] font-bold uppercase tracking-[0.2em] text-white/55">Your hero</div>
            <div className="truncate font-display text-lg italic leading-none" style={{ color: hero.color }}>{hero.name}</div>
          </div>
          <button className="btn btn-blue !px-3 !py-2 !text-xs" onClick={() => { audio.sfx('select'); setHeroPick(true); }}><UsersIcon size={14} /> Change</button>
        </div>
        <div className="hidden max-w-sm text-right font-ui text-xs font-bold uppercase tracking-wider text-white/85 sm:block" style={{ textShadow: '0 1px 0 #16121f' }}>{cheer}</div>
      </div>

      {/* ---- full-clear celebration ---- */}
      {done && (
        <>
          <Confetti colors={['#ffd86a', '#ffffff', '#ff7ad1', '#7ad8ff', '#52e88a']} />
          <div className="pointer-events-none absolute inset-x-0 top-16 z-10 flex justify-center px-3">
            <div className="anim-slam plate shine pointer-events-auto flex flex-col items-center gap-2 px-6 py-3 text-center" style={{ background: 'linear-gradient(180deg, #ffe27a, #ff8a1f 60%, #f06414)' }}>
              <div className="flex items-center gap-2 font-display text-2xl italic text-[#16121f] sm:text-3xl"><SparkleIcon size={24} /> THE VALLEY SHINES AGAIN! <SparkleIcon size={24} /></div>
              <button className="btn btn-ghost !px-3 !py-1.5 !text-xs" onClick={() => { audio.sfx('confirm'); resetAdventure(); setToast('A new journey begins — the valley needs you again!'); }}><RefreshIcon size={14} /> New Journey</button>
            </div>
          </div>
        </>
      )}

      {toast && <div className="absolute bottom-24 left-1/2 z-20 -translate-x-1/2"><div className="plate anim-rise whitespace-nowrap bg-[#262052] px-4 py-2 font-ui text-sm font-bold text-white">{toast}</div></div>}

      {/* ---- node detail modal ---- */}
      {node && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-3">
          <div className="panel anim-rise scroll-y max-h-full w-full max-w-lg p-4 sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <div className="font-ui text-[10px] font-bold uppercase tracking-[0.24em] text-amber-300">{node.boss ? 'Final Beacon' : `Beacon ${node.id + 1} of ${NODES.length}`}</div>
                <h2 className="logo-text text-2xl sm:text-3xl">{node.name}</h2>
              </div>
              <button data-back className="btn btn-red !px-3 !py-2" onClick={() => { audio.sfx('back'); setNode(null); }} aria-label="Close"><XIcon size={17} /></button>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex-none"><CharCanvas ci={node.foe} w={120} h={160} anim="idle" halo={ROSTER[node.foe].color} /></div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-xl italic leading-none" style={{ color: ROSTER[node.foe].color }}>{ROSTER[node.foe].name}</div>
                <div className="font-ui text-[11px] font-bold uppercase tracking-wider text-white/60">{ROSTER[node.foe].title}</div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className="chip px-2 py-0.5 font-ui text-[10px] font-bold uppercase text-rose-200">CPU · {LEVEL_NAMES[node.level]}</span>
                  <span className="chip px-2 py-0.5 font-ui text-[10px] font-bold uppercase text-sky-200">{STAGE_DEFS[node.stage].name}</span>
                  {isCleared(node.id) && <span className="chip flex items-center gap-1 px-2 py-0.5 font-ui text-[10px] font-bold uppercase text-amber-200"><StarIcon size={11} /> Relit</span>}
                </div>
              </div>
            </div>
            <p className="mt-3 rounded-xl border-2 border-[#16121f] bg-black/30 p-3 text-sm leading-relaxed text-indigo-100/95">{isCleared(node.id) ? node.win : node.intro}</p>
            <button className="btn btn-primary mt-3 w-full text-lg" onClick={() => battle(node)}><SwordsIcon size={20} /> {isCleared(node.id) ? 'Replay Battle' : node.boss ? 'Face the Umbral Heart!' : 'Battle!'}</button>
          </div>
        </div>
      )}

      {/* ---- hero picker modal ---- */}
      {heroPick && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-3">
          <div className="panel anim-rise scroll-y max-h-full w-full max-w-xl p-4 sm:p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="logo-text text-2xl">CHOOSE YOUR HERO</h2>
              <button data-back className="btn btn-red !px-3 !py-2" onClick={() => { audio.sfx('back'); setHeroPick(false); }} aria-label="Close"><XIcon size={17} /></button>
            </div>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {heroIndices.map((ci) => {
                const c = ROSTER[ci];
                return (
                <button key={c.id} onClick={() => { setHero(ci); audio.sfx('confirm'); announcer.char(ci, 0, true); setHeroPick(false); }}
                  className="flex flex-col items-center gap-1 rounded-xl border-2 p-1.5 transition-transform hover:scale-105 focus:scale-105"
                  style={{ borderColor: save.hero === ci ? c.color : '#16121f', background: save.hero === ci ? `linear-gradient(160deg, ${c.color}33, rgba(9,7,20,0.6))` : 'rgba(9,7,20,0.6)', boxShadow: save.hero === ci ? `0 0 14px ${c.color}66` : 'none' }}>
                  <Portrait ci={ci} size={48} ring={c.color} />
                  <span className="w-full truncate text-center font-ui text-[9px] font-bold uppercase" style={{ color: c.color }}>{c.name}</span>
                </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
