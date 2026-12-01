// SSBU-style character select: a dense mosaic of face portraits, player cursors
// tagged on the grid, big fighter art on the side, and player token plates below.
import { useEffect, useMemo, useState } from 'react';
import { Backdrop } from './Backdrop';
import { CharCanvas, Portrait } from './CanvasViews';
import { ROSTER } from '../engine/characters';
import { selectableIndices, subscribeDlc } from '../engine/secret';
import { input } from '../engine/input';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { padButtonLabel, padLayout } from '../engine/settings';
import { LEVEL_NAMES } from '../engine/ai';
import { PLAYER_COLORS } from '../engine/game';
import { COSTUME_COUNT, costumeFilter } from '../engine/render';
import { ChevronLeftIcon, ChevronRightIcon, DiceIcon, RefreshIcon, GlobeIcon } from './Icons';
import type { MatchConfig, PlayerSlot } from '../engine/types';

export interface OnlineInfo { myChar: number; remoteChar: number; oppName: string; isHost: boolean; onPick: (ci: number, costume?: number) => void }
interface Props {
  slots: PlayerSlot[]; setSlots: (s: PlayerSlot[]) => void; mode: MatchConfig['mode'];
  onBack: () => void; onNext: () => void; online?: OnlineInfo;
}

const SEQ = ['idle', 'run', 'jab1', 'ftilt', 'fsmash', 'nair', 'fair', 'dair', 'nspec', 'sspec', 'uspec', 'dspec'];
const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
const INK = '#16121f';

interface Opt { kind: PlayerSlot['kind']; device: string; label: string }

export function CharSelect({ slots, setSlots, mode, onBack, onNext, online }: Props) {
  const training = mode === 'training';
  const visible = online ? 2 : training ? 2 : 4;
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [seq, setSeq] = useState(0);
  const [pads, setPads] = useState(() => input.pads());
  const [toast, setToast] = useState('');
  const [picked, setPicked] = useState(false);
  // Secret / DLC fighters stay hidden until their code is typed; reveal tiles live.
  const [, setDlcTick] = useState(0);
  useEffect(() => subscribeDlc(() => setDlcTick((t) => t + 1)), []);
  const indices = selectableIndices(); // ROSTER indices of public + unlocked DLC fighters

  // online: characters come from the session; devices still live in slots
  const eff: PlayerSlot[] = online
    ? [
        { ...slots[0], kind: 'human', char: online.myChar, name: 'YOU' },
        { kind: 'human', device: 'remote', char: online.remoteChar, level: 2, name: online.oppName },
      ]
    : slots;

  // Only re-render when the connected pads actually change (this polled into state every
  // 600ms, reconciling the whole 33-tile mosaic even with no controller plugged in).
  useEffect(() => {
    let prev = '';
    const t = setInterval(() => {
      const list = input.pads(), key = list.map((p) => p.index + p.layout).join(',');
      if (key !== prev) { prev = key; setPads(list); }
    }, 600);
    return () => clearInterval(t);
  }, []);
  useEffect(() => { announcer.say('choose', 0, true); }, []);
  const previewChar = hover ?? eff[active]?.char ?? 0;
  useEffect(() => { setSeq(0); const t = setInterval(() => setSeq((s) => (s + 1) % SEQ.length), 2300); return () => clearInterval(t); }, [previewChar]);
  useEffect(() => { if (!picked) return; const t = setTimeout(() => setPicked(false), 500); return () => clearTimeout(t); }, [picked]);

  // controllers join with Start (local play only)
  useEffect(() => {
    if (online) return;
    let raf = 0, lastPoll = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // ~10Hz is instant-feeling for "press Start to join" and stops a 60fps poll loop.
      if (now - lastPoll < 100 || (typeof document !== 'undefined' && document.hidden)) return;
      lastPoll = now;
      for (const idx of input.newPadPress()) {
        const dev = 'pad' + idx;
        if (slots.some((s, i) => i < visible && s.kind === 'human' && s.device === dev)) continue;
        let slot = slots.findIndex((s, i) => i < visible && s.kind === 'off');
        if (slot < 0) slot = slots.findIndex((s, i) => i < visible && s.kind === 'cpu' && !training);
        if (slot < 0 && training) slot = 0;
        if (slot < 0) continue;
        const next = slots.map((s, i) => (i === slot ? { ...s, kind: 'human' as const, device: dev } : s));
        setSlots(next); setActive(slot); audio.sfx('confirm');
        const info = input.pads().find((p) => p.index === idx);
        setToast(`${info?.layout ?? 'Gamepad'} controller ${idx + 1} joined as P${slot + 1} (${padButtonLabel(padLayout(info?.id ?? ''), 0)} = attack)`); setTimeout(() => setToast(''), 3500);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [slots, setSlots, visible, training, online]);

  const options: Opt[] = useMemo(() => {
    const o: Opt[] = online
      ? [{ kind: 'human', device: 'kb1', label: 'Keyboard (WASD)' }]
      : [{ kind: 'off', device: '', label: 'Off' }, { kind: 'cpu', device: '', label: 'CPU' }, { kind: 'human', device: 'kb1', label: 'Keyboard 1 (WASD)' }, { kind: 'human', device: 'kb2', label: 'Keyboard 2 (Arrows)' }];
    for (const p of pads) o.push({ kind: 'human', device: 'pad' + p.index, label: `Gamepad ${p.index + 1} · ${p.layout === 'xbox' ? 'Xbox' : p.layout === 'playstation' ? 'PlayStation' : p.layout === 'switch' ? 'Switch Pro' : 'Generic'}` });
    if (isTouch()) o.push({ kind: 'human', device: 'touch', label: 'Touch Screen' });
    return o;
  }, [pads, online]);

  const labelOf = (s: PlayerSlot) => s.device === 'remote' ? 'Online opponent' : options.find((o) => o.kind === s.kind && o.device === s.device)?.label ?? (s.kind === 'human' ? s.device : s.kind === 'cpu' ? 'CPU' : 'Off');
  const cycleDevice = (i: number) => {
    if (online && i !== 0) return;
    audio.sfx('select');
    const cur = options.findIndex((o) => o.kind === eff[i].kind && o.device === eff[i].device);
    for (let k = 1; k <= options.length; k++) {
      const o = options[(cur + k + options.length) % options.length];
      if (i === 0 && o.kind === 'off') continue;
      if (training && i === 1 && o.kind !== 'cpu') continue;
      if (training && i === 0 && o.kind === 'cpu') continue;
      if (o.kind === 'human' && slots.some((s, j) => j !== i && j < visible && s.kind === 'human' && s.device === o.device)) continue;
      setSlots(slots.map((s, j) => (j === i ? { ...s, kind: o.kind, device: o.device } : s))); return;
    }
  };
  const cycleLevel = (i: number) => { audio.sfx('select'); setSlots(slots.map((s, j) => (j === i ? { ...s, level: (s.level % 4) + 1 } : s))); };
  const pick = (ci: number) => {
    audio.sfx('confirm'); setPicked(true); announcer.char(ci, 0, true);
    if (online) { online.onPick(ci); return; }
    const next = slots.map((s, j) => (j === active ? { ...s, char: ci } : s));
    setSlots(next);
    for (let k = 1; k < visible; k++) { const n = (active + k) % visible; if (next[n].kind !== 'off' && n > active) { setActive(n); break; } }
  };
  const random = () => pick(indices[Math.floor(Math.random() * indices.length)]);
  const setCostume = (i: number) => {
    audio.sfx('select');
    if (online) { online.onPick(eff[0].char, i); return; }
    setSlots(slots.map((s, j) => (j === active ? { ...s, costume: i } : s)));
  };
  const activeCostume = eff[active]?.costume ?? 0;
  const ready = online ? true : eff.slice(0, visible).filter((s) => s.kind !== 'off').length >= 2;
  const key = SEQ[seq];
  const ch = ROSTER[previewChar];
  const mvName = key === 'idle' ? 'Idle stance' : key === 'run' ? 'Run cycle' : ch.moves[key]?.name ?? key;
  const tagOf = (j: number) => online ? (j === 0 ? 'YOU' : 'OPP') : eff[j].kind === 'cpu' ? 'CPU' : 'P' + (j + 1);

  return (
    <div className="absolute inset-0">
      <Backdrop hue={previewChar * 36} />
      <div className="relative z-10 flex h-full flex-col gap-2 p-2 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <button data-back className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => { audio.sfx('back'); onBack(); }}><ChevronLeftIcon size={16} /> {online ? 'Leave' : 'Back'}</button>
          <h1 className="logo-text text-center text-2xl sm:text-4xl">{online ? 'ONLINE · CHOOSE YOUR FIGHTER' : training ? 'TRAINING · PICK FIGHTERS' : 'CHOOSE YOUR FIGHTER!'}</h1>
          {online && !online.isHost
            ? <span className="chip flex items-center gap-1.5 !py-2 text-xs"><GlobeIcon size={14} className="animate-pulse" /> Host picks stage…</span>
            : <button className="btn btn-primary !px-3 !py-2 text-sm" disabled={!ready} onClick={() => { audio.sfx('confirm'); onNext(); }}>Stages <ChevronRightIcon size={16} /></button>}
        </div>
        {toast && <div className="pop absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-xl bg-emerald-600/95 px-4 py-2 text-sm font-bold shadow-xl">{toast}</div>}

        <div className="flex min-h-0 flex-1 gap-3">
          {/* ---- portrait mosaic (SSBU style) ---- */}
          <div className="scroll-y min-h-0 flex-1 pr-1">
            <div className="grid gap-1.5 sm:gap-2" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(86px, 1fr))' }}>
              {indices.map((ci) => {
                const c = ROSTER[ci];
                const cursors = eff.map((s, j) => ({ s, j })).filter((o) => o.j < visible && o.s.kind !== 'off' && o.s.char === ci);
                const hovered = hover === ci;
                const mine = cursors.some((u) => u.j === active);
                return (
                  <button key={c.id} onMouseEnter={() => setHover(ci)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(ci)} onBlur={() => setHover(null)} onClick={() => pick(ci)}
                    className="group relative aspect-[1/1.08] overflow-hidden rounded-xl border-[3px] transition-transform duration-100 hover:z-10 hover:scale-[1.06]"
                    style={{
                      borderColor: mine ? PLAYER_COLORS[active] : cursors.length ? PLAYER_COLORS[cursors[0].j] : INK,
                      background: `linear-gradient(160deg, ${c.color}40, rgba(12,9,32,.92) 70%)`,
                      boxShadow: mine ? `0 0 18px ${PLAYER_COLORS[active]}aa, inset 0 0 0 2px ${PLAYER_COLORS[active]}` : cursors.length ? `0 0 12px ${PLAYER_COLORS[cursors[0].j]}77` : '0 3px 0 rgba(0,0,0,.45)',
                    }}>
                    <div className="flex h-[78%] items-center justify-center pt-1">
                      <Portrait ci={ci} size={74} ring={hovered ? '#ffffff' : c.color} className="max-h-full max-w-full" />
                    </div>
                    <div className="absolute inset-x-0 bottom-0 truncate border-t-2 px-1 py-0.5 text-center font-ui text-[11px] font-bold uppercase tracking-wide"
                      style={{ background: `linear-gradient(180deg, ${c.color}, color-mix(in srgb, ${c.color} 60%, ${INK}))`, borderColor: INK, color: '#fff', textShadow: `0 1px 0 ${INK}` }}>
                      {c.name}
                    </div>
                    {/* player cursor tags */}
                    <div className="absolute left-0.5 top-0.5 flex flex-col gap-0.5">
                      {cursors.map((u) => (
                        <span key={u.j} className={`rounded-md border-2 px-1 text-[9px] font-black leading-tight text-black ${u.j === active && picked ? 'anim-slam' : ''}`} style={{ background: PLAYER_COLORS[u.j], borderColor: INK }}>{tagOf(u.j)}</span>
                      ))}
                    </div>
                    {hovered && !cursors.length && <div className="pointer-events-none absolute inset-0 rounded-lg border-2 border-dashed" style={{ borderColor: PLAYER_COLORS[active] }} />}
                  </button>
                );
              })}
              <button onClick={random} onMouseEnter={() => setHover(null)} className="relative flex aspect-[1/1.08] flex-col items-center justify-center gap-1 rounded-xl border-[3px] border-dashed border-white/30 bg-white/5 text-white/70 transition-transform hover:scale-[1.06] hover:bg-white/10">
                <DiceIcon size={30} /><span className="font-ui text-[10px] font-bold uppercase tracking-widest">Random</span>
              </button>
            </div>
            <div className="mt-2 hidden text-center text-[11px] text-indigo-200/70 sm:block">
              {online ? 'Pick your fighter — your opponent sees your choice live.' : <>Click a player plate below to choose who you're picking for · press <kbd>Start</kbd> on a controller to join · arrows/D-pad + A work too</>}
            </div>
          </div>

          {/* ---- big art + fighter dossier ---- */}
          <div className="panel scroll-y hidden w-[36%] max-w-[440px] shrink-0 flex-col gap-2 p-3 lg:flex">
            <div className="flex items-start gap-3">
              <div className="relative rounded-xl" style={{ background: `radial-gradient(circle at 50% 70%, ${ch.color}55, transparent 70%)` }}>
                <CharCanvas ci={previewChar} w={168} h={228} anim={key === 'idle' || key === 'run' ? key : 'attack'} moveKey={key} halo={PLAYER_COLORS[active]} scale={1.05} costume={activeCostume} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-display text-3xl italic leading-none" style={{ color: ch.color, textShadow: `0 2px 0 ${INK}` }}>{ch.name.toUpperCase()}</div>
                <div className="text-sm italic text-indigo-200">{ch.title}</div>
                <div className="mt-1 inline-block rounded bg-white/10 px-2 py-0.5 text-xs font-bold uppercase tracking-wider">{ch.role}</div>
                <div className="mt-2 rounded bg-black/30 px-2 py-1 text-xs font-bold text-amber-200">▶ {mvName}</div>
              </div>
            </div>
            <p className="text-xs leading-snug text-indigo-100/90">{ch.blurb}</p>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1">
              {([['power', 'Power'], ['speed', 'Speed'], ['range', 'Range'], ['weight', 'Weight'], ['air', 'Air game']] as const).map(([k, l]) => (
                <div key={k}><div className="flex justify-between text-[11px] font-bold"><span>{l}</span><span>{ch.ratings[k]}</span></div><div className="bar"><i style={{ width: ch.ratings[k] * 10 + '%', background: ch.color }} /></div></div>
              ))}
              <div className="text-[11px] font-bold text-indigo-200">Air jumps: <span className="text-white">{ch.stats.jumps}</span> · Weight: <span className="text-white">{ch.stats.weight}</span></div>
            </div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300">Signature: <span className="normal-case text-white">{ch.signature}</span></div>
            {ch.controls ? (
              <>
                <div className="rounded-lg bg-fuchsia-500/15 px-2 py-1 text-[11px] font-bold text-fuchsia-200">🎭 Three controls only — <span className="font-normal text-fuchsia-100">this fighter uses just the three buttons below (plus the move stick).</span></div>
                <div className="grid gap-1">
                  {ch.controls.map(([label, desc]) => (
                    <div key={label} className="rounded-lg bg-black/25 px-2 py-1 text-xs"><span className="mr-1 rounded bg-fuchsia-400/25 px-1.5 font-black text-fuchsia-200">{label}</span><div className="mt-0.5 text-[11px] text-indigo-200/90">{desc}</div></div>
                  ))}
                </div>
              </>
            ) : (
              <>
                <div className="rounded-lg bg-amber-500/15 px-2 py-1 text-[11px] font-bold text-amber-200">⚡ Skyforge Surge: <span className="font-normal text-amber-100">fill the meter with damage, then press Shield + Special to unleash a super.</span></div>
                <div className="grid gap-1">
                  {([['n', 'Neutral'], ['s', 'Side'], ['u', 'Up'], ['d', 'Down']] as const).map(([k, l]) => (
                    <div key={k} className="rounded-lg bg-black/25 px-2 py-1 text-xs"><span className="mr-1 rounded bg-white/15 px-1.5 font-black text-amber-300">{l}</span><b>{ch.specials[k][0]}</b><div className="text-[11px] text-indigo-200/90">{ch.specials[k][1]}</div></div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* ---- alternate costume picker (controls the active player) ---- */}
        <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-black/25 px-3 py-1.5">
          <span className="mr-1 font-ui text-[10px] font-bold uppercase tracking-widest text-indigo-200">{online ? 'Your color' : training && active === 1 ? 'Dummy color' : `P${active + 1} color`}</span>
          {Array.from({ length: COSTUME_COUNT }, (_, i) => (
            <button key={i} onClick={() => setCostume(i)} aria-label={`Color ${i + 1}`} title={`Color ${i + 1}`}
              className="h-6 w-6 rounded-full border-2 transition-transform hover:scale-110"
              style={{ background: ch.color, filter: costumeFilter(i), borderColor: activeCostume === i ? '#ffffff' : '#16121f', boxShadow: activeCostume === i ? '0 0 9px #ffffffcc' : '0 2px 0 rgba(0,0,0,.4)' }} />
          ))}
        </div>

        {/* ---- player token plates (SSBU bottom bar) ---- */}
        <div className={`grid gap-2 ${visible === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {eff.slice(0, visible).map((s, i) => {
            const on = s.kind !== 'off', c = ROSTER[s.char];
            const isActive = active === i && !online;
            return (
              <div key={i} onClick={() => on && !online && setActive(i)} className="relative flex items-center gap-2 overflow-hidden rounded-xl border-[3px] p-1.5 transition-all"
                style={{
                  borderColor: isActive || (online && i === 0) ? PLAYER_COLORS[i] : INK,
                  background: on ? `linear-gradient(120deg, ${PLAYER_COLORS[i]}2e, rgba(12,9,32,.9) 55%)` : 'rgba(12,9,32,.6)',
                  boxShadow: isActive || (online && i === 0) ? `0 0 16px ${PLAYER_COLORS[i]}88` : '0 3px 0 rgba(0,0,0,.4)',
                  opacity: on ? 1 : 0.65, cursor: online ? 'default' : 'pointer',
                }}>
                <div className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-lg border-2" style={{ borderColor: INK, background: on ? `${c.color}33` : 'rgba(255,255,255,.06)' }}>
                  {on ? <Portrait ci={s.char} size={46} ring={PLAYER_COLORS[i]} costume={s.costume ?? 0} /> : <span className="text-lg font-black text-white/30">–</span>}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded border-2 px-1 text-[10px] font-black leading-tight text-black" style={{ background: PLAYER_COLORS[i], borderColor: INK }}>{online ? (i === 0 ? 'YOU' : 'OPP') : training && i === 1 ? 'DUMMY' : 'P' + (i + 1)}</span>
                    <span className="truncate font-ui text-sm font-bold uppercase tracking-wide" style={{ color: on ? c.color : '#9a9ac0' }}>{on ? c.name : 'Not playing'}</span>
                  </div>
                  {online && i === 1
                    ? <div className="mt-0.5 truncate rounded bg-white/10 px-1.5 py-0.5 text-[11px] font-bold text-indigo-200">{s.name} · connected</div>
                    : <button className="mt-0.5 flex w-full items-center gap-1 truncate rounded bg-white/10 px-1.5 py-0.5 text-left text-[11px] font-bold hover:bg-white/20" onClick={(e) => { e.stopPropagation(); cycleDevice(i); }}><span className="truncate">{labelOf(s)}</span><RefreshIcon size={11} className="ml-auto flex-none opacity-70" /></button>}
                  {s.kind === 'cpu' && !training && !online && <button className="mt-0.5 flex w-full items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-left text-[11px] font-bold text-amber-200 hover:bg-amber-500/30" onClick={(e) => { e.stopPropagation(); cycleLevel(i); }}><span className="truncate">Level: {LEVEL_NAMES[s.level]}</span><RefreshIcon size={11} className="ml-auto flex-none opacity-70" /></button>}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
