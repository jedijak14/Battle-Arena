import { useEffect, useMemo, useState } from 'react';
import { Backdrop } from './Backdrop';
import { CharCanvas } from './CanvasViews';
import { ROSTER } from '../engine/characters';
import { input } from '../engine/input';
import { audio } from '../engine/audio';
import { padButtonLabel, padLayout } from '../engine/settings';
import { LEVEL_NAMES } from '../engine/ai';
import { PLAYER_COLORS } from '../engine/game';
import { ChevronLeftIcon, ChevronRightIcon, DiceIcon, RefreshIcon } from './Icons';
import type { MatchConfig, PlayerSlot } from '../engine/types';

interface Props {
  slots: PlayerSlot[]; setSlots: (s: PlayerSlot[]) => void; mode: MatchConfig['mode'];
  onBack: () => void; onNext: () => void;
}

const SEQ = ['idle', 'run', 'jab1', 'ftilt', 'fsmash', 'nair', 'fair', 'dair', 'nspec', 'sspec', 'uspec', 'dspec'];
const isTouch = () => typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);

interface Opt { kind: PlayerSlot['kind']; device: string; label: string }

export function CharSelect({ slots, setSlots, mode, onBack, onNext }: Props) {
  const training = mode === 'training';
  const visible = training ? 2 : 4;
  const [active, setActive] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [seq, setSeq] = useState(0);
  const [pads, setPads] = useState(() => input.pads());
  const [toast, setToast] = useState('');

  useEffect(() => { const t = setInterval(() => setPads(input.pads()), 600); return () => clearInterval(t); }, []);
  const previewChar = hover ?? slots[active]?.char ?? 0;
  useEffect(() => { setSeq(0); const t = setInterval(() => setSeq((s) => (s + 1) % SEQ.length), 2300); return () => clearInterval(t); }, [previewChar]);

  // controllers join with Start
  useEffect(() => {
    let raf = 0;
    const loop = () => {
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
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [slots, setSlots, visible, training]);

  const options: Opt[] = useMemo(() => {
    const o: Opt[] = [{ kind: 'off', device: '', label: 'Off' }, { kind: 'cpu', device: '', label: 'CPU' }, { kind: 'human', device: 'kb1', label: 'Keyboard 1 (WASD)' }, { kind: 'human', device: 'kb2', label: 'Keyboard 2 (Arrows)' }];
    for (const p of pads) o.push({ kind: 'human', device: 'pad' + p.index, label: `Gamepad ${p.index + 1} · ${p.layout === 'xbox' ? 'Xbox' : p.layout === 'playstation' ? 'PlayStation' : p.layout === 'switch' ? 'Switch Pro' : 'Generic'}` });
    if (isTouch()) o.push({ kind: 'human', device: 'touch', label: 'Touch Screen' });
    return o;
  }, [pads]);

  const labelOf = (s: PlayerSlot) => options.find((o) => o.kind === s.kind && o.device === s.device)?.label ?? (s.kind === 'human' ? s.device : s.kind === 'cpu' ? 'CPU' : 'Off');
  const cycleDevice = (i: number) => {
    audio.sfx('select');
    const cur = options.findIndex((o) => o.kind === slots[i].kind && o.device === slots[i].device);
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
    audio.sfx('confirm');
    const next = slots.map((s, j) => (j === active ? { ...s, char: ci } : s));
    setSlots(next);
    // advance to next occupied slot
    for (let k = 1; k < visible; k++) { const n = (active + k) % visible; if (next[n].kind !== 'off' && n > active) { setActive(n); break; } }
  };
  const random = () => pick(Math.floor(Math.random() * ROSTER.length));
  const ready = slots.slice(0, visible).filter((s) => s.kind !== 'off').length >= 2;
  const key = SEQ[seq];
  const ch = ROSTER[previewChar];
  const mvName = key === 'idle' ? 'Idle stance' : key === 'run' ? 'Run cycle' : ch.moves[key]?.name ?? key;

  return (
    <div className="absolute inset-0">
      <Backdrop hue={previewChar * 36} />
      <div className="relative z-10 flex h-full flex-col gap-2 p-2 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <button data-back className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => { audio.sfx('back'); onBack(); }}><ChevronLeftIcon size={16} /> Back</button>
          <h1 className="logo-text text-2xl sm:text-4xl">{training ? 'TRAINING · PICK FIGHTERS' : 'CHOOSE YOUR FIGHTER'}</h1>
          <button className="btn btn-primary !px-3 !py-2 text-sm" disabled={!ready} onClick={() => { audio.sfx('confirm'); onNext(); }}>Stages <ChevronRightIcon size={16} /></button>
        </div>
        {toast && <div className="pop absolute left-1/2 top-16 z-20 -translate-x-1/2 rounded-xl bg-emerald-600/95 px-4 py-2 text-sm font-bold shadow-xl">{toast}</div>}

        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          <div className="scroll-y grid min-h-0 flex-1 content-start gap-2 pr-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(104px, 1fr))' }}>
            {ROSTER.map((c, i) => {
              const users = slots.map((s, j) => ({ s, j })).filter((o) => o.j < visible && o.s.kind !== 'off' && o.s.char === i);
              const sel = slots[active]?.char === i;
              return (
                <button key={c.id} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)} onClick={() => pick(i)}
                  className="group relative overflow-hidden rounded-2xl border-2 p-1 text-left transition-transform hover:-translate-y-1"
                  style={{ borderColor: sel ? c.color : 'rgba(255,255,255,.15)', background: `linear-gradient(180deg, ${c.color}33, rgba(10,8,30,.85))`, boxShadow: sel ? `0 0 22px ${c.color}88` : 'none' }}>
                  <div className="flex justify-center"><CharCanvas ci={i} w={92} h={112} animate={hover === i || sel} halo={null} /></div>
                  <div className="px-1 pb-1 leading-tight"><div className="text-sm font-black" style={{ color: c.color }}>{c.name}</div><div className="truncate text-[10px] text-indigo-200/80">{c.role}</div></div>
                  <div className="absolute left-1 top-1 flex gap-1">{users.map((u) => <span key={u.j} className="rounded px-1.5 text-[10px] font-black text-black" style={{ background: PLAYER_COLORS[u.j] }}>{u.s.kind === 'cpu' ? 'CPU' : 'P' + (u.j + 1)}</span>)}</div>
                </button>
              );
            })}
            <button onClick={random} className="flex min-h-[150px] flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-white/30 bg-white/5 text-white/70 hover:bg-white/10"><DiceIcon size={34} /><span className="font-ui text-xs font-bold uppercase tracking-widest">Random</span></button>
          </div>

          <div className="panel scroll-y hidden w-[38%] max-w-[470px] shrink-0 flex-col gap-2 p-3 lg:flex">
            <div className="flex items-start gap-3">
              <div className="rounded-xl" style={{ background: `radial-gradient(circle at 50% 70%, ${ch.color}55, transparent 70%)` }}><CharCanvas ci={previewChar} w={170} h={230} anim={key === 'idle' || key === 'run' ? key : 'attack'} moveKey={key} halo={PLAYER_COLORS[active]} scale={1.05} /></div>
              <div className="min-w-0 flex-1">
                <div className="text-3xl font-black leading-none" style={{ color: ch.color }}>{ch.name}</div>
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
            <div className="grid gap-1">
              {([['n', 'Neutral'], ['s', 'Side'], ['u', 'Up'], ['d', 'Down']] as const).map(([k, l]) => (
                <div key={k} className="rounded-lg bg-black/25 px-2 py-1 text-xs"><span className="mr-1 rounded bg-white/15 px-1.5 font-black text-amber-300">{l}</span><b>{ch.specials[k][0]}</b><div className="text-[11px] text-indigo-200/90">{ch.specials[k][1]}</div></div>
              ))}
            </div>
          </div>
        </div>

        <div className={`grid gap-2 ${visible === 2 ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-4'}`}>
          {slots.slice(0, visible).map((s, i) => {
            const on = s.kind !== 'off', c = ROSTER[s.char];
            return (
              <div key={i} onClick={() => on && setActive(i)} className="panel relative flex items-center gap-2 p-2 transition-all" style={{ borderColor: active === i ? PLAYER_COLORS[i] : undefined, boxShadow: active === i ? `0 0 18px ${PLAYER_COLORS[i]}99` : undefined, opacity: on ? 1 : 0.7 }}>
                <div className="flex h-14 w-9 shrink-0 items-center justify-center rounded-lg text-lg font-black text-black" style={{ background: PLAYER_COLORS[i] }}>{training && i === 1 ? 'DUM' : 'P' + (i + 1)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-black" style={{ color: on ? c.color : '#9a9ac0' }}>{on ? c.name : 'Not playing'}</div>
                  <button className="mt-0.5 flex w-full items-center gap-1 truncate rounded bg-white/10 px-1.5 py-0.5 text-left text-[11px] font-bold hover:bg-white/20" onClick={(e) => { e.stopPropagation(); cycleDevice(i); }}><span className="truncate">{labelOf(s)}</span><RefreshIcon size={11} className="ml-auto flex-none opacity-70" /></button>
                  {s.kind === 'cpu' && !training && <button className="mt-0.5 flex w-full items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-left text-[11px] font-bold text-amber-200 hover:bg-amber-500/30" onClick={(e) => { e.stopPropagation(); cycleLevel(i); }}><span className="truncate">Level: {LEVEL_NAMES[s.level]}</span><RefreshIcon size={11} className="ml-auto flex-none opacity-70" /></button>}
                  {s.kind === 'human' && s.device.startsWith('pad') && <div className="text-[10px] text-emerald-300">Press Start to join more</div>}
                </div>
                {on && <div className="hidden shrink-0 sm:block"><CharCanvas ci={s.char} w={56} h={70} animate={false} /></div>}
              </div>
            );
          })}
        </div>
        <div className="text-center text-[11px] text-indigo-200/70">Click a slot to choose who you're picking for · press <kbd>Start</kbd> on a controller to join · menus work with keyboard arrows and gamepad D-pad (A = select, B = back)</div>
      </div>
    </div>
  );
}
