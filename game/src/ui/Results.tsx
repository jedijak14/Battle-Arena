import { useEffect, useState } from 'react';
import { Backdrop } from './Backdrop';
import { CharCanvas } from './CanvasViews';
import { Confetti } from './Confetti';
import { ROSTER } from '../engine/characters';
import { PLAYER_COLORS } from '../engine/game';
import { STAGE_DEFS } from '../engine/stages';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { SwordsIcon, UsersIcon, HomeIcon, TrophyIcon, TimerIcon, FlagIcon, SunIcon, MapIcon, RefreshIcon, SparkleIcon, ChevronRightIcon } from './Icons';
import { lossLine, type AdventureNode } from '../engine/adventure';
import type { FighterResult, MatchConfig } from '../engine/types';

interface AdvInfo { node: AdventureNode; won: boolean; hasNext: boolean }
interface Props { results: FighterResult[]; cfg: MatchConfig; onRematch: () => void; onSelect: () => void; onMenu: () => void; onlineGuest?: boolean; adventure?: AdvInfo; onNext?: () => void }

const RANK_COL = ['#ffc93a', '#d4dbe8', '#e0996a', '#8a86a8'];

function useCountUp(target: number, delay = 0, dur = 850) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now() + delay;
    const loop = (now: number) => {
      const k = Math.min(1, Math.max(0, (now - t0) / dur));
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [target, delay, dur]);
  return v;
}

function Stat({ label, value, col, delay }: { label: string; value: number; col: string; delay: number }) {
  const v = useCountUp(value, delay);
  return (
    <div className="chip px-2 py-1 text-center">
      <b className="block font-ui text-lg leading-none" style={{ color: col, fontWeight: 800 }}>{v}</b>
      <span className="font-ui text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">{label}</span>
    </div>
  );
}

export function Results({ results, cfg, onRematch, onSelect, onMenu, onlineGuest, adventure: adv, onNext }: Props) {
  const win = results.find((r) => r.winner);
  const advLoss = !!adv && !adv.won;
  const sorted = [...results].sort((a, b) => (b.winner ? 1 : 0) - (a.winner ? 1 : 0) || b.kos - a.kos || a.falls - b.falls);
  const slotIdx = (r: FighterResult) => cfg.slots.map((s, i) => ({ s, i })).filter((o) => o.s.kind !== 'off')[r.idx]?.i ?? r.idx;
  const costumeOf = (r: FighterResult) => cfg.slots[slotIdx(r)]?.costume ?? 0;
  const winCol = win ? PLAYER_COLORS[slotIdx(win)] : '#ffc93a';
  const winChar = win ? ROSTER[win.char] : null;
  const modeLabel = cfg.mode === 'stock' ? `Stock ×${cfg.stocks}` : cfg.mode === 'time' ? `Time ${cfg.minutes}:00` : 'Training';
  const [lossMsg] = useState(lossLine);
  const heroResult = results.find((r) => !r.cpu);

  useEffect(() => {
    if (advLoss) { audio.sfx('lose'); return; } // gentle: no winner fanfare when the shadow holds
    audio.sfx('win');
    if (win) { announcer.say('winner', 0, true); announcer.char(win.char); }
    else announcer.say('draw');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="absolute inset-0">
      <Backdrop hue={advLoss ? 210 : win ? win.char * 30 : 0} />
      {win && !advLoss && <Confetti colors={[winCol, ROSTER[win.char].color, '#ffc93a', '#ffffff', '#ff7ad1']} />}

      <div className="scroll-y relative z-10 flex h-full flex-col lg:flex-row">
        {/* ---- winner showcase ---- */}
        <div className="relative flex min-h-[46vh] flex-1 flex-col items-center justify-center overflow-hidden px-4 py-6 lg:min-h-0">
          <div className="rays" style={{ width: '44rem', height: '44rem', left: '50%', top: '50%', marginLeft: '-22rem', marginTop: '-22rem', ['--ray-col' as string]: `${advLoss ? '#7ad8ff' : winCol}26` }} />
          {advLoss && heroResult ? (
            <>
              <div className="anim-slam plate z-10 px-8 py-2" style={{ background: 'linear-gradient(180deg, #8fd0ff, #4a8fe0 60%, #2a6fe0)' }}>
                <div className="flex items-center gap-3">
                  <SparkleIcon size={28} className="text-[#16121f]" />
                  <span className="font-display text-4xl italic text-[#16121f] sm:text-5xl" style={{ textShadow: '0 2px 0 rgba(255,255,255,0.35)' }}>SO CLOSE!</span>
                </div>
              </div>
              <div className="anim-rise relative -mt-2" style={{ animationDelay: '150ms' }}>
                <CharCanvas ci={heroResult.char} w={250} h={330} anim="idle" halo="#7ad8ff" scale={1.02} costume={costumeOf(heroResult)} />
              </div>
              <div className="anim-rise z-10 -mt-2 max-w-md text-center" style={{ animationDelay: '260ms' }}>
                <div className="font-display text-2xl italic leading-none text-sky-200" style={{ textShadow: '0 2px 0 #16121f' }}>{adv!.node.name} still waits…</div>
                <p className="mt-2 font-ui text-sm font-bold text-white/90">{lossMsg}</p>
              </div>
            </>
          ) : win && winChar ? (
            <>
              <div className="anim-slam plate shine z-10 px-8 py-2" style={{ background: 'linear-gradient(180deg, #ffe27a, #ff8a1f 60%, #f06414)' }}>
                <div className="flex items-center gap-3">
                  {adv ? <SunIcon size={30} className="text-[#16121f]" /> : <TrophyIcon size={30} className="text-[#16121f]" />}
                  <span className="font-display text-4xl italic text-[#16121f] sm:text-5xl" style={{ textShadow: '0 2px 0 rgba(255,255,255,0.35)' }}>{adv ? (adv.node.boss ? 'LIGHT RESTORED!' : 'BEACON RELIT!') : 'WINNER!'}</span>
                </div>
              </div>
              <div className="anim-rise relative -mt-2" style={{ animationDelay: '150ms' }}>
                <div className="absolute bottom-2 left-1/2 h-6 w-52 -translate-x-1/2 rounded-[50%]" style={{ background: `radial-gradient(ellipse, ${winCol}66, transparent 70%)` }} />
                <CharCanvas ci={win.char} w={280} h={370} anim="win" halo={winCol} scale={1.05} costume={costumeOf(win)} />
              </div>
              <div className="anim-rise z-10 -mt-3 text-center" style={{ animationDelay: '260ms' }}>
                <div className="font-display text-3xl italic leading-none sm:text-4xl" style={{ color: winChar.color, textShadow: '0 3px 0 #16121f, 0 0 26px rgba(0,0,0,0.5)' }}>{winChar.name.toUpperCase()}</div>
                <div className="mt-1 flex items-center justify-center gap-2">
                  <span className="plate px-3 py-0.5" style={{ background: winCol }}><span className="font-ui text-sm font-bold uppercase tracking-widest text-[#16121f]">{win.name}{win.cpu ? ' · CPU' : ''}</span></span>
                  <span className="font-ui text-xs font-bold uppercase tracking-[0.24em] text-white/60">{winChar.title}</span>
                </div>
                {adv && <p className="mx-auto mt-3 max-w-md font-ui text-sm font-bold text-amber-100/95">{adv.node.win}</p>}
              </div>
            </>
          ) : (
            <>
              <div className="anim-slam plate z-10 bg-gradient-to-b from-[#5a5480] to-[#322c56] px-8 py-2">
                <span className="font-display text-4xl italic text-white sm:text-5xl" style={{ textShadow: '0 3px 0 #16121f' }}>DRAW GAME</span>
              </div>
              <div className="mt-2 flex items-end justify-center gap-2">
                {sorted.slice(0, 2).map((r) => (
                  <div key={r.idx} className="anim-rise" style={{ animationDelay: '150ms' }}>
                    <CharCanvas ci={r.char} w={190} h={260} anim="idle" halo={PLAYER_COLORS[slotIdx(r)]} costume={costumeOf(r)} />
                    <div className="text-center font-display text-xl italic" style={{ color: ROSTER[r.char].color, textShadow: '0 2px 0 #16121f' }}>{ROSTER[r.char].name.toUpperCase()}</div>
                  </div>
                ))}
              </div>
              <p className="mt-2 font-ui text-sm font-bold uppercase tracking-[0.24em] text-white/60">No one takes the crown — run it back.</p>
            </>
          )}
        </div>

        {/* ---- standings ---- */}
        <div className="relative z-10 flex w-full shrink-0 flex-col gap-3 p-4 lg:w-[430px] lg:justify-center lg:py-8 lg:pr-8">
          <div className="panel anim-rise p-4" style={{ animationDelay: '200ms' }}>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="logo-text text-2xl">{adv ? 'BEACON REPORT' : 'RESULTS'}</h2>
              <div className="flex gap-1.5">
                {adv && <span className="chip flex items-center gap-1 px-2 py-1 font-ui text-[10px] font-bold uppercase tracking-wider text-amber-200"><SunIcon size={12} /> Valley of Light</span>}
                <span className="chip flex items-center gap-1 px-2 py-1 font-ui text-[10px] font-bold uppercase tracking-wider text-amber-200">{cfg.mode === 'time' ? <TimerIcon size={12} /> : <FlagIcon size={12} />}{modeLabel}</span>
                <span className="chip px-2 py-1 font-ui text-[10px] font-bold uppercase tracking-wider text-sky-200">{STAGE_DEFS[cfg.stage].name}</span>
              </div>
            </div>
            <div className="grid gap-2">
              {sorted.map((r, i) => {
                const c = ROSTER[r.char], col = PLAYER_COLORS[slotIdx(r)];
                return (
                  <div key={r.idx} className="anim-rise relative flex items-center gap-2.5 rounded-xl border-2 p-2"
                    style={{ animationDelay: 300 + i * 110 + 'ms', borderColor: r.winner ? col : '#16121f', background: r.winner ? `linear-gradient(100deg, ${col}22, rgba(9,7,20,0.6))` : 'rgba(9,7,20,0.6)', boxShadow: r.winner ? `0 0 22px ${col}55, 0 4px 0 #16121f` : '0 4px 0 #16121f' }}>
                    {/* rank */}
                    <div className="grid h-9 w-9 flex-none rotate-45 place-items-center rounded-md border-2 border-[#16121f]" style={{ background: RANK_COL[i] ?? RANK_COL[3], boxShadow: '0 3px 0 #16121f' }}>
                      <span className="-rotate-45 font-display text-base italic text-[#16121f]">{i + 1}</span>
                    </div>
                    <div className="flex-none"><CharCanvas ci={r.char} w={46} h={60} anim={r.winner ? 'win' : 'idle'} animate={r.winner} halo={null} costume={costumeOf(r)} /></div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-ui text-lg font-bold uppercase leading-none" style={{ color: c.color }}>{c.name}</span>
                        {r.winner && <TrophyIcon size={15} className="flex-none text-amber-300" />}
                      </div>
                      <div className="mt-0.5 flex items-center gap-1.5">
                        <span className="rounded px-1.5 font-ui text-[10px] font-bold uppercase text-[#16121f]" style={{ background: col }}>{r.name}{r.cpu ? ' CPU' : ''}</span>
                        {cfg.mode === 'stock' && <span className="flex gap-0.5">{Array.from({ length: Math.max(0, Math.min(5, r.stocks)) }, (_, k) => <i key={k} className="h-2 w-2 rounded-full border border-white/60" style={{ background: col }} />)}</span>}
                      </div>
                    </div>
                    <div className="grid flex-none grid-cols-3 gap-1">
                      <Stat label="KOs" value={r.kos} col="#52e88a" delay={450 + i * 110} />
                      <Stat label="Falls" value={r.falls} col="#ff6a7a" delay={450 + i * 110} />
                      <Stat label="Dmg" value={r.dmgDealt} col="#ffc93a" delay={450 + i * 110} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="anim-rise grid gap-2" style={{ animationDelay: '520ms' }}>
            {adv ? (
              <>
                {adv.won && adv.hasNext && <button className="btn btn-primary text-lg" onClick={() => { audio.sfx('confirm'); onNext?.(); }}><ChevronRightIcon size={20} /> Next Beacon</button>}
                {adv.won && !adv.hasNext && <button className="btn btn-primary text-lg" onClick={() => { audio.sfx('confirm'); onMenu(); }}><SunIcon size={20} /> Return to the Valley</button>}
                {!adv.won && <button className="btn btn-primary text-lg" onClick={() => { audio.sfx('confirm'); onRematch(); }}><RefreshIcon size={20} /> Try Again!</button>}
                <div className="grid grid-cols-2 gap-2">
                  {adv.won && <button className="btn btn-blue !text-sm" onClick={() => { audio.sfx('select'); onRematch(); }}><RefreshIcon size={17} /> Replay</button>}
                  <button data-back className={`btn btn-ghost !text-sm ${adv.won ? '' : 'col-span-2'}`} onClick={() => { audio.sfx('back'); onMenu(); }}><MapIcon size={17} /> Valley Map</button>
                </div>
              </>
            ) : (
              <>
                <button className="btn btn-primary text-lg" onClick={() => { audio.sfx('confirm'); onRematch(); }}><SwordsIcon size={20} /> {onlineGuest ? 'Request rematch' : 'Rematch'}</button>
                <div className={`grid gap-2 ${onlineGuest ? '' : 'grid-cols-2'}`}>
                  {!onlineGuest && <button className="btn btn-blue !text-sm" onClick={() => { audio.sfx('select'); onSelect(); }}><UsersIcon size={17} /> Fighters</button>}
                  <button data-back className="btn btn-ghost !text-sm" onClick={() => { audio.sfx('back'); onMenu(); }}><HomeIcon size={17} /> {onlineGuest ? 'Leave room' : 'Main Menu'}</button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
