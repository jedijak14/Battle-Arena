import { useEffect, useRef, useState } from 'react';
import { Backdrop } from './Backdrop';
import { TouchControls } from './TouchControls';
import { input } from '../engine/input';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { getSettings, keyLabel, KB1, KB2, PAD_NINTENDO, PAD_STANDARD, padButtonLabel, resetSettings, subscribeSettings, updateSettings, type KbMap, type PadLayout } from '../engine/settings';
import { ChevronLeftIcon, SpeakerIcon, MonitorIcon, KeyboardIcon, GamepadIcon, TouchIcon } from './Icons';
import type { Action } from '../engine/types';

type Tab = 'audio' | 'video' | 'keyboard' | 'gamepad' | 'touch';
const ACTION_LABEL: Record<string, string> = {
  left: 'Move Left', right: 'Move Right', up: 'Up / Aim Up', down: 'Down / Crouch', attack: 'Attack', special: 'Special', jump: 'Jump', shield: 'Shield / Dodge', grab: 'Grab', smash: 'Smash modifier',
  cLeft: 'C-stick Left', cRight: 'C-stick Right', cUp: 'C-stick Up', cDown: 'C-stick Down',
};
const PAD_ACTIONS: Action[] = ['attack', 'special', 'jump', 'shield', 'grab', 'smash'];

function useSettings() { const [s, set] = useState(getSettings()); useEffect(() => subscribeSettings(() => set(getSettings())), []); return s; }

function Slider({ label, value, min = 0, max = 1, step = 0.05, onChange, fmt }: { label: string; value: number; min?: number; max?: number; step?: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (<label className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2 text-sm font-bold"><span className="w-32 shrink-0">{label}</span><input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="min-w-0 flex-1" /><span className="w-12 text-right text-amber-300">{fmt ? fmt(value) : Math.round(value * 100)}</span></label>);
}
function Toggle({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (<button className="flex w-full items-center justify-between gap-3 rounded-xl bg-black/25 px-3 py-2 text-left text-sm font-bold hover:bg-black/40" onClick={() => onChange(!value)}><span>{label}{hint && <span className="block text-[11px] font-normal text-indigo-200/80">{hint}</span>}</span><span className={`rounded-full px-3 py-0.5 text-xs font-black ${value ? 'bg-emerald-500 text-black' : 'bg-slate-600'}`}>{value ? 'ON' : 'OFF'}</span></button>);
}

function KeyboardTab({ which }: { which: 'kb1' | 'kb2' }) {
  const s = useSettings();
  const map = s[which];
  const [listen, setListen] = useState<string | null>(null);
  useEffect(() => {
    if (!listen) return;
    const h = (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.code !== 'Escape') updateSettings({ [which]: { ...getSettings()[which], [listen]: e.code } } as never);
      setListen(null);
    };
    window.addEventListener('keydown', h, true); return () => window.removeEventListener('keydown', h, true);
  }, [listen, which]);
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {(Object.keys(map) as (keyof KbMap)[]).map((k) => (
        <div key={k} className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-1.5">
          <span className="text-sm font-bold">{ACTION_LABEL[k]}</span>
          <button className={`min-w-[96px] rounded-lg border-2 px-3 py-1 text-sm font-black ${listen === k ? 'animate-pulse border-amber-300 bg-amber-500/30' : 'border-white/20 bg-white/10 hover:bg-white/20'}`} onClick={() => setListen(k)}>{listen === k ? 'Press key…' : keyLabel(map[k])}</button>
        </div>
      ))}
      <button className="btn btn-ghost sm:col-span-2" onClick={() => updateSettings({ [which]: { ...(which === 'kb1' ? KB1 : KB2) } } as never)}>Reset {which === 'kb1' ? 'Keyboard 1' : 'Keyboard 2'} to defaults</button>
    </div>
  );
}

function GamepadTab() {
  const s = useSettings();
  const [pads, setPads] = useState(input.pads());
  const [listen, setListen] = useState<Action | null>(null);
  const [live, setLive] = useState<{ pressed: number[]; ax: number[] }>({ pressed: [], ax: [0, 0, 0, 0] });
  const lastBtn = useRef(0);
  useEffect(() => {
    let raf = 0, armed = false, lastPoll = 0, prevKey = '';
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      // Poll at ~15Hz and only re-render when something actually changed — this used to
      // setState on every animation frame, re-rendering the whole settings tab 60×/sec.
      if (now - lastPoll < 66) return;
      lastPoll = now;
      const list = input.pads(); if (list.length !== pads.length) setPads(list);
      const p = list[0] ? input.pad(list[0].index) : null;
      if (p) {
        const pr = p.buttons.map((b, i) => (b.pressed ? i : -1)).filter((i) => i >= 0);
        const ax = Array.from(p.axes).slice(0, 4).map((v) => Math.round(v * 20) / 20);
        const key = pr.join(',') + '|' + ax.join(',');
        if (key !== prevKey) { prevKey = key; setLive({ pressed: pr, ax }); }
      }
      if (listen) {
        const b = input.firstPadButton();
        if (b === null) armed = true;
        else if (armed) { updateSettings({ pad: { ...getSettings().pad, [listen]: b }, padPreset: 'standard' }); setListen(null); lastBtn.current = performance.now(); audio.sfx('confirm'); }
      }
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listen, pads.length]);
  const layout: PadLayout = pads[0]?.layout ?? 'xbox';
  return (
    <div className="grid gap-3">
      <div className="rounded-xl bg-black/25 p-3 text-sm">
        {pads.length === 0 ? <span className="text-amber-200">No controller detected — connect one and press any button.</span> : pads.map((p) => (<div key={p.index} className="flex items-center justify-between"><span className="flex items-center gap-1.5 truncate font-bold"><GamepadIcon size={16} className="flex-none text-emerald-300" /> Pad {p.index + 1}: <span className="text-emerald-300">{p.layout === 'xbox' ? 'Xbox' : p.layout === 'playstation' ? 'PlayStation' : p.layout === 'switch' ? 'Switch Pro' : 'Generic'}</span></span><span className="ml-2 hidden truncate text-[11px] text-indigo-200/70 sm:inline">{p.id.slice(0, 54)}</span></div>))}
        {pads.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
            <div className="relative h-14 w-14 rounded-full border border-white/30 bg-black/40"><i className="absolute h-3 w-3 rounded-full bg-amber-300" style={{ left: 28 + live.ax[0] * 22 - 6, top: 28 + live.ax[1] * 22 - 6 }} /></div>
            <div className="relative h-14 w-14 rounded-full border border-white/30 bg-black/40"><i className="absolute h-3 w-3 rounded-full bg-sky-300" style={{ left: 28 + live.ax[2] * 22 - 6, top: 28 + live.ax[3] * 22 - 6 }} /></div>
            <div className="text-indigo-100">Pressed: {live.pressed.length ? live.pressed.map((i) => padButtonLabel(layout, i)).join(', ') : '—'}</div>
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className={`btn ${s.padPreset === 'standard' ? 'btn-primary' : 'btn-ghost'} !text-xs`} onClick={() => updateSettings({ pad: { ...PAD_STANDARD }, padPreset: 'standard' })}>Preset: Xbox / PlayStation layout</button>
        <button className={`btn ${s.padPreset === 'nintendo' ? 'btn-primary' : 'btn-ghost'} !text-xs`} onClick={() => updateSettings({ pad: { ...PAD_NINTENDO }, padPreset: 'nintendo' })}>Preset: Nintendo layout (A/B swapped)</button>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {PAD_ACTIONS.map((a) => (
          <div key={a} className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-1.5">
            <span className="text-sm font-bold">{ACTION_LABEL[a]}</span>
            <button className={`min-w-[96px] rounded-lg border-2 px-3 py-1 text-sm font-black ${listen === a ? 'animate-pulse border-amber-300 bg-amber-500/30' : 'border-white/20 bg-white/10 hover:bg-white/20'}`} onClick={() => setListen(a)}>{listen === a ? 'Press button…' : padButtonLabel(layout, s.pad[a])}</button>
          </div>
        ))}
      </div>
      <Slider label="Stick deadzone" value={s.deadzone} min={0.05} max={0.4} step={0.01} onChange={(v) => updateSettings({ deadzone: v })} fmt={(v) => v.toFixed(2)} />
      <Toggle label="Tap-jump (flick stick up)" hint="Analog sticks only" value={s.tapJump} onChange={(v) => updateSettings({ tapJump: v })} />
      <p className="text-[11px] text-indigo-200/80">Left stick/D-pad move (analog tilt = walk, flick = run/smash) · right stick = c-stick (aerials & smashes) · L1 also shields · Start = pause / join. Menu navigation: D-pad/stick, A to select, B to go back.</p>
    </div>
  );
}

export function SettingsScreen({ onBack }: { onBack: () => void }) {
  const s = useSettings();
  const [tab, setTab] = useState<Tab>('audio');
  const tabs: [Tab, string, React.ReactNode][] = [
    ['audio', 'Audio', <SpeakerIcon size={15} />], ['video', 'Graphics', <MonitorIcon size={15} />],
    ['keyboard', 'Keyboard', <KeyboardIcon size={15} />], ['gamepad', 'Gamepad', <GamepadIcon size={15} />], ['touch', 'Touch', <TouchIcon size={15} />],
  ];
  const [kbTab, setKbTab] = useState<'kb1' | 'kb2'>('kb1');
  return (
    <div className="absolute inset-0">
      <Backdrop hue={200} />
      <div className="relative z-10 flex h-full flex-col gap-3 p-3 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button data-back className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => { audio.sfx('back'); onBack(); }}><ChevronLeftIcon size={16} /> Back</button>
          <h1 className="logo-text text-3xl sm:text-4xl">SETTINGS</h1>
          <button className="btn btn-red !px-3 !py-2 text-xs" onClick={() => { resetSettings(); audio.sfx('back'); }}>Reset all</button>
        </div>
        <div className="flex flex-wrap gap-2">{tabs.map(([t, l, ic]) => <button key={t} className={`btn !px-3 !py-1.5 text-xs sm:text-sm ${tab === t ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { audio.sfx('select'); setTab(t); }}>{ic}{l}</button>)}</div>
        <div className="panel scroll-y min-h-0 flex-1 p-4">
          {tab === 'audio' && (
            <div className="grid max-w-2xl gap-2">
              <Slider label="Master volume" value={s.master} onChange={(v) => updateSettings({ master: v })} />
              <Slider label="Music" value={s.music} onChange={(v) => updateSettings({ music: v })} />
              <Slider label="Sound effects" value={s.sfx} onChange={(v) => { updateSettings({ sfx: v }); audio.init(); audio.sfx('hit2'); }} />
              <div className="flex items-center justify-between gap-2 rounded-xl bg-black/25 px-3 py-2">
                <span className="text-sm font-bold">Announcer</span>
                <button className={`btn !px-3 !py-1 text-xs ${s.announcer ? 'btn-green' : 'btn-ghost'}`} onClick={() => { updateSettings({ announcer: !s.announcer }); audio.init(); if (!s.announcer) announcer.say('go'); }}>{s.announcer ? 'ON' : 'OFF'}</button>
              </div>
              <Slider label="Announcer volume" value={s.announcerVol} onChange={(v) => updateSettings({ announcerVol: v })} />
              <div className="flex gap-2"><button className="btn btn-blue !text-xs" onClick={() => { audio.init(); audio.sfx('hit3'); }}>Test heavy hit</button><button className="btn btn-ghost !text-xs" onClick={() => { audio.init(); audio.sfx('parry'); }}>Test parry</button><button className="btn btn-ghost !text-xs" onClick={() => { audio.init(); announcer.say('winner', 0, true); announcer.char(0); }}>Test announcer</button><button className="btn btn-ghost !text-xs" onClick={() => { audio.init(); audio.startMusic(Math.floor(Math.random() * 7)); setTimeout(() => audio.stopMusic(), 4000); }}>Test music</button></div>
            </div>
          )}
          {tab === 'video' && (
            <div className="grid max-w-2xl gap-2">
              <div className="rounded-xl bg-black/25 p-3"><div className="mb-2 text-sm font-bold">Graphics quality <span className="text-[11px] font-normal text-indigo-200/80">(particles, backgrounds, resolution)</span></div><div className="grid grid-cols-3 gap-2">{(['low', 'medium', 'high'] as const).map((q) => <button key={q} className={`btn !py-1.5 text-sm ${s.quality === q ? 'btn-primary' : 'btn-ghost'}`} onClick={() => updateSettings({ quality: q })}>{q}</button>)}</div></div>
              <Toggle label="Screen shake" value={s.screenShake} onChange={(v) => updateSettings({ screenShake: v })} />
              <Toggle label="Reduce motion" hint="Turns off confetti, screen shake, camera punch and spinning sunbursts. Auto-on if your device prefers reduced motion." value={s.reduceMotion} onChange={(v) => updateSettings({ reduceMotion: v })} />
              <Toggle label="Show FPS counter" value={s.showFps} onChange={(v) => updateSettings({ showFps: v })} />
              <Slider label="Hit-stop amount" value={s.hitstopScale} min={0} max={1.6} step={0.1} onChange={(v) => updateSettings({ hitstopScale: v })} fmt={(v) => v.toFixed(1) + '×'} />
            </div>
          )}
          {tab === 'keyboard' && (<div className="grid gap-3"><div className="grid grid-cols-2 gap-2"><button className={`btn !py-1.5 text-sm ${kbTab === 'kb1' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setKbTab('kb1')}>Keyboard 1 (P-left)</button><button className={`btn !py-1.5 text-sm ${kbTab === 'kb2' ? 'btn-primary' : 'btn-ghost'}`} onClick={() => setKbTab('kb2')}>Keyboard 2 (P-right)</button></div><KeyboardTab which={kbTab} /><p className="text-[11px] text-indigo-200/80">Click a binding, then press the new key (Esc cancels). On keyboards, direction + Attack = tilt; use the Smash key (or c-stick keys) for smash attacks and aerials. Esc / P pauses.</p></div>)}
          {tab === 'gamepad' && <GamepadTab />}
          {tab === 'touch' && (
            <div className="grid gap-3 md:grid-cols-2">
              <div className="grid content-start gap-2"><Slider label="Button size" value={s.touchScale} min={0.7} max={1.4} step={0.05} onChange={(v) => updateSettings({ touchScale: v })} fmt={(v) => v.toFixed(2) + '×'} /><Slider label="Opacity" value={s.touchOpacity} min={0.3} max={1} step={0.05} onChange={(v) => updateSettings({ touchOpacity: v })} /><p className="text-[11px] text-indigo-200/80">The analog stick is floating: touch anywhere on the left half. Flick quickly for run / smash attacks. Layout adapts to portrait & landscape.</p></div>
              <div className="relative h-56 overflow-hidden rounded-xl border-2 border-white/20 bg-gradient-to-b from-[#1c1650] to-[#0b0820] md:h-72"><div className="absolute left-3 top-2 text-[11px] font-bold text-white/60">Preview (touch to try)</div><TouchControls scale={s.touchScale} opacity={s.touchOpacity} /></div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
