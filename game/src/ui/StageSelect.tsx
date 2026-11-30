import { Backdrop } from './Backdrop';
import { StageThumb } from './CanvasViews';
import { STAGE_DEFS } from '../engine/stages';
import { audio } from '../engine/audio';
import { ChevronLeftIcon, DiceIcon, SwordsIcon, WarningIcon } from './Icons';
import type { MatchConfig } from '../engine/types';

interface Props { cfg: MatchConfig; setCfg: (c: MatchConfig) => void; onBack: () => void; onStart: () => void }

function Stepper({ label, value, set, min, max, fmt }: { label: string; value: number; set: (v: number) => void; min: number; max: number; fmt?: (v: number) => string }) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2">
      <span className="text-sm font-bold">{label}</span>
      <div className="flex items-center gap-2">
        <button className="btn btn-ghost !px-3 !py-1" onClick={() => { audio.sfx('select'); set(Math.max(min, value - 1)); }}>−</button>
        <span className="w-16 text-center text-lg font-black text-amber-300">{fmt ? fmt(value) : value}</span>
        <button className="btn btn-ghost !px-3 !py-1" onClick={() => { audio.sfx('select'); set(Math.min(max, value + 1)); }}>+</button>
      </div>
    </div>
  );
}

export function StageSelect({ cfg, setCfg, onBack, onStart }: Props) {
  const training = cfg.mode === 'training';
  return (
    <div className="absolute inset-0">
      <Backdrop hue={cfg.stage * 50 + 120} />
      <div className="relative z-10 flex h-full flex-col gap-3 p-3 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button data-back className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => { audio.sfx('back'); onBack(); }}><ChevronLeftIcon size={16} /> Fighters</button>
          <h1 className="logo-text text-2xl sm:text-4xl">STAGE & RULES</h1>
          <button className="btn btn-primary !px-4 !py-2" onClick={() => { audio.sfx('go'); onStart(); }}><SwordsIcon size={18} /> Fight!</button>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 lg:flex-row">
          <div className="scroll-y grid min-h-0 flex-1 content-start gap-3 pr-1" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))' }}>
            {STAGE_DEFS.map((s, i) => (
              <button key={s.name} onClick={() => { audio.sfx('confirm'); setCfg({ ...cfg, stage: i }); }} className="slidein overflow-hidden rounded-2xl border-2 text-left transition-transform hover:-translate-y-1"
                style={{ borderColor: cfg.stage === i ? '#ffd23a' : 'rgba(255,255,255,.18)', boxShadow: cfg.stage === i ? '0 0 26px rgba(255,210,58,.55)' : 'none', animationDelay: i * 50 + 'ms', background: 'rgba(10,8,30,.8)' }}>
                <StageThumb si={i} w={260} h={150} className="w-full" />
                <div className="p-2"><div className="font-ui text-base font-bold uppercase tracking-wide text-amber-200">{s.name}</div><div className="text-[11px] text-indigo-200/90">{s.blurb}</div><div className="mt-1 inline-flex items-center gap-1 rounded bg-rose-500/25 px-1.5 py-0.5 text-[10px] font-bold text-rose-200"><WarningIcon size={11} /> {s.hazardNote}</div></div>
              </button>
            ))}
          </div>
          <div className="panel flex w-full shrink-0 flex-col gap-2 p-4 lg:w-[330px]">
            <h2 className="text-lg font-black text-sky-300">Match Rules</h2>
            {training ? <p className="text-sm text-indigo-100/90">Training Mode: no stocks or timer. Use the pause menu for hitbox view, dummy behaviour, damage reset and percent presets.</p> : (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button className={`btn ${cfg.mode === 'stock' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setCfg({ ...cfg, mode: 'stock' })}>Stock</button>
                  <button className={`btn ${cfg.mode === 'time' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setCfg({ ...cfg, mode: 'time' })}>Time</button>
                </div>
                {cfg.mode === 'stock' ? <Stepper label="Stocks" value={cfg.stocks} set={(v) => setCfg({ ...cfg, stocks: v })} min={1} max={5} /> : <Stepper label="Minutes" value={cfg.minutes} set={(v) => setCfg({ ...cfg, minutes: v })} min={1} max={8} fmt={(v) => v + ':00'} />}
              </>
            )}
            <button className={`btn ${cfg.hazards ? 'btn-red' : 'btn-ghost'}`} onClick={() => setCfg({ ...cfg, hazards: !cfg.hazards })}>Stage hazards: {cfg.hazards ? 'ON' : 'OFF'}</button>
            {!training && <button className={`btn ${(cfg.items ?? true) ? 'btn-green' : 'btn-ghost'}`} onClick={() => { audio.sfx('select'); setCfg({ ...cfg, items: !(cfg.items ?? true) }); }}>Battlefield items: {(cfg.items ?? true) ? 'ON' : 'OFF'}</button>}
            <button className="btn btn-blue" onClick={() => { audio.sfx('confirm'); setCfg({ ...cfg, stage: Math.floor(Math.random() * STAGE_DEFS.length) }); }}><DiceIcon size={17} /> Random stage</button>
            <div className="mt-1 rounded-xl bg-black/25 p-3 text-xs text-indigo-100/90">
              <div className="font-bold text-amber-200">{STAGE_DEFS[cfg.stage].name}</div>
              <div>{STAGE_DEFS[cfg.stage].blurb}</div>
              <div className="mt-1 text-rose-200">Hazards: {STAGE_DEFS[cfg.stage].hazardNote}</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
