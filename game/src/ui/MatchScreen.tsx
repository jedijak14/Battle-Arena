import { useCallback, useEffect, useRef, useState } from 'react';
import { Game } from '../engine/game';
import { ROSTER } from '../engine/characters';
import { renderGame } from '../engine/render';
import { input } from '../engine/input';
import { audio } from '../engine/audio';
import { announcer } from '../engine/announcer';
import { emptyControls, type Controls, type FighterResult, type MatchConfig } from '../engine/types';
import { getSettings, subscribeSettings, updateSettings } from '../engine/settings';
import { TouchControls } from './TouchControls';
import { useMenuNav } from './menuNav';
import { PauseIcon, PlayIcon, RefreshIcon, WifiIcon, XIcon } from './Icons';
import { localDevice, online, useOnline } from '../net/online';

interface Props { cfg: MatchConfig; onEnd: (r: FighterResult[]) => void; onQuit: () => void; onRestart: () => void; netRole?: 'host' | 'guest' }

function Slider({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (<label className="flex items-center justify-between gap-3 text-sm font-bold"><span className="w-16">{label}</span><input type="range" min={0} max={1} step={0.05} value={value} onChange={(e) => onChange(parseFloat(e.target.value))} className="flex-1" /><span className="w-9 text-right text-amber-300">{Math.round(value * 100)}</span></label>);
}

export function MatchScreen({ cfg, onEnd, onQuit, onRestart, netRole }: Props) {
  const wrap = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [paused, setPaused] = useState(false);
  const [, force] = useState(0);
  const [portrait, setPortrait] = useState(window.innerHeight > window.innerWidth);
  const [st, setSt] = useState(getSettings());
  const ol = useOnline();
  const training = cfg.mode === 'training';
  const guestDev = netRole === 'guest' ? localDevice() : '';
  const showTouch = netRole === 'guest' ? guestDev === 'touch' : netRole === 'host' ? cfg.slots[0]?.device === 'touch' : cfg.slots.some((s) => s.kind === 'human' && s.device === 'touch');
  const pausedRef = useRef(false);
  const lastAnn = useRef('');
  useMenuNav(paused);
  useEffect(() => subscribeSettings(() => setSt(getSettings())), []);

  const setPause = useCallback((p: boolean) => {
    pausedRef.current = p; setPaused(p);
    if (gameRef.current) gameRef.current.paused = p;
    if (netRole === 'host') online.setPaused(p);
    audio.sfx(p ? 'select' : 'back');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [netRole]);

  useEffect(() => {
    const gDev = netRole === 'guest' ? localDevice() : '';
    const controllers: (() => Controls)[] = cfg.slots.map((s) => (s.kind === 'human' && s.device !== 'remote' ? () => input.getControls(s.device) : () => emptyControls()));
    if (netRole === 'host') controllers[1] = online.remoteControls;
    const game = new Game(cfg, controllers);
    gameRef.current = game;
    game.onEnd = onEnd;
    if (netRole === 'host') game.netSoundTap = online.tapSound;
    if (netRole === 'guest') game.fighters.forEach((f) => f.posePreview('idle', 0)); // init skeletons before first snapshot
    audio.init(); audio.startMusic(game.stage.track);
    input.captureKeys = true;
    (document.activeElement as HTMLElement | null)?.blur();
    const canvas = cv.current!, ctx = canvas.getContext('2d')!;
    let raf = 0, last = performance.now(), acc = 0, fpsN = 0, fpsT = last, fps = 0;
    const padStart: Record<number, boolean> = {};
    const resize = () => {
      const w = wrap.current!, dpr = Math.min(2, window.devicePixelRatio || 1);
      const s = game.q === 0 ? 0.7 : 1; // follows the live (possibly auto-reduced) quality
      canvas.width = Math.max(2, Math.floor(w.clientWidth * dpr * s)); canvas.height = Math.max(2, Math.floor(w.clientHeight * dpr * s));
      canvas.style.width = w.clientWidth + 'px'; canvas.style.height = w.clientHeight + 'px';
      setPortrait(window.innerHeight > window.innerWidth);
    };
    resize();
    const ro = new ResizeObserver(resize); ro.observe(wrap.current!);
    window.addEventListener('resize', resize);
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP' && !cfg.slots.some((s) => s.device === 'kb2' && s.kind === 'human')) { e.preventDefault(); setPause(!pausedRef.current); }
      if (training && !pausedRef.current) {
        if (e.code === 'KeyR') { game.resetTraining(); }
        if (e.code === 'KeyB') { game.training.showBoxes = !game.training.showBoxes; force((n) => n + 1); }
      }
    };
    window.addEventListener('keydown', onKey);
    let frame = 0, slowSince = 0, fastSince = 0, lastPausedDraw = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(100, now - last); last = now;
      for (const p of input.pads()) {
        const gp = input.pad(p.index); const s = !!gp?.buttons[9]?.pressed;
        if (s && !padStart[p.index]) setPause(!pausedRef.current);
        padStart[p.index] = s;
      }
      if (netRole === 'guest') {
        // guest: relay local input, render the host's authoritative snapshots
        online.sendInput(input.getControls(gDev));
        online.tickGuest(game);
      } else if (!pausedRef.current) {
        acc += dt; let n = 0;
        while (acc >= 1000 / 60 && n < 5) { game.step(); acc -= 1000 / 60; n++; }
        if (n === 5) acc = 0;
        if (game.training.infiniteShield) for (const f of game.fighters) f.shield = 100;
        if (netRole === 'host') { frame++; if (frame % 2 === 0) online.pushSnapshot(game); }
      }
      const at = game.announce.text;
      if (at && at !== lastAnn.current) {
        lastAnn.current = at; announcer.announce(at);
        if (at === 'SURGE!') { const sf = game.fighters.find((f) => f.moveKey === 'surge' && f.state === 'attack'); if (sf) announcer.char(ROSTER.indexOf(sf.char)); }
      }
      fpsN++; if (now - fpsT > 500) {
        fps = Math.round((fpsN * 1000) / (now - fpsT)); fpsN = 0; fpsT = now;
        // Auto performance guard: if the machine can't hold framerate, step quality down
        // (fewer particles, no cel-shading, 0.7× resolution) instead of grinding forever.
        const sq = getSettings().quality, targetQ = sq === 'high' ? 2 : sq === 'medium' ? 1 : 0;
        if (fps < 42 && game.q > 0) {
          if (!slowSince) slowSince = now;
          else if (now - slowSince > 1800) { game.q--; slowSince = 0; fastSince = 0; resize(); }
        } else slowSince = 0;
        if (fps > 57 && game.q < targetQ) {
          if (!fastSince) fastSince = now;
          else if (now - fastSince > 8000) { game.q++; fastSince = 0; resize(); }
        } else fastSince = 0;
      }
      // A paused local match is a frozen scene — don't repaint it 60× a second.
      if (pausedRef.current && !netRole && now - lastPausedDraw < 100) return;
      lastPausedDraw = now;
      const dpr = canvas.width / (wrap.current?.clientWidth || canvas.width);
      renderGame(ctx, game, canvas.width, canvas.height, dpr, getSettings().showFps ? fps : 0);
    };
    raf = requestAnimationFrame(loop);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', resize); window.removeEventListener('keydown', onKey); input.captureKeys = false; audio.stopMusic(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!netRole) return;
    const t = setInterval(() => force((n) => n + 1), 1000); // refresh ping badge
    return () => clearInterval(t);
  }, [netRole]);

  const g = gameRef.current;
  const T = g?.training;
  const dummyModes: ('stand' | 'shield' | 'jump' | 'attack' | 'cpu')[] = ['stand', 'shield', 'jump', 'attack', 'cpu'];

  return (
    <div className="absolute inset-0 flex flex-col bg-black">
      <div ref={wrap} className="relative min-h-0 flex-1">
        <canvas ref={cv} className="absolute inset-0" />
        <button className="absolute right-2 top-2 z-10 grid h-10 w-10 place-items-center rounded-xl border-2 border-[#16121f] bg-black/55 text-white/90 shadow-[0_3px_0_#16121f] hover:bg-black/75" onClick={() => setPause(true)} aria-label="Pause"><PauseIcon size={19} /></button>
        {netRole && (
          <div className="absolute left-2 top-2 z-10 flex items-center gap-1.5 rounded-lg border-2 border-[#16121f] bg-black/55 px-2 py-1 font-ui text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <WifiIcon size={13} /> {online.room?.ping ?? 0}ms · {netRole === 'host' ? 'Hosting' : 'Connected'}
          </div>
        )}
        {netRole === 'guest' && ol.paused && !paused && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55">
            <div className="panel anim-rise p-6 text-center">
              <div className="logo-text text-3xl">HOST PAUSED</div>
              <div className="mt-1 text-sm text-indigo-200">Waiting for the host to resume…</div>
            </div>
          </div>
        )}
        {training && !paused && (
          <div className="absolute left-2 top-[118px] z-10 flex gap-1 text-[10px] font-bold">
            <button className="rounded bg-black/55 px-2 py-1 hover:bg-black/75" onClick={() => g?.resetTraining()}>Reset (R)</button>
            <button className="rounded bg-black/55 px-2 py-1 hover:bg-black/75" onClick={() => { if (g) { g.training.showBoxes = !g.training.showBoxes; force((n) => n + 1); } }}>Hitboxes (B)</button>
          </div>
        )}
        {showTouch && !portrait && <TouchControls scale={st.touchScale} opacity={st.touchOpacity} />}
      </div>
      {showTouch && portrait && <div className="relative h-[36%] shrink-0 border-t-2 border-white/10 bg-gradient-to-b from-[#120d2e] to-[#0b0820]"><TouchControls scale={st.touchScale} opacity={Math.max(0.85, st.touchOpacity)} /></div>}

      {paused && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-3">
          <div className="panel scroll-y max-h-full w-full max-w-2xl p-5">
            <h2 className="logo-text mb-3 text-center text-4xl">PAUSED</h2>
            <div className={`grid gap-4 ${training ? 'sm:grid-cols-2' : ''}`}>
              <div className="grid content-start gap-2">
                <button className="btn btn-primary" onClick={() => setPause(false)}><PlayIcon size={18} /> {netRole === 'guest' ? 'Back to match' : 'Resume'}</button>
                {!netRole && <button className="btn btn-blue" onClick={() => { audio.sfx('confirm'); onRestart(); }}><RefreshIcon size={18} /> Restart</button>}
                <div className="rounded-xl bg-black/25 p-3">
                  <Slider label="Master" value={st.master} onChange={(v) => updateSettings({ master: v })} />
                  <Slider label="Music" value={st.music} onChange={(v) => updateSettings({ music: v })} />
                  <Slider label="SFX" value={st.sfx} onChange={(v) => { updateSettings({ sfx: v }); audio.sfx('hit1'); }} />
                  <button className="btn btn-ghost mt-2 w-full !py-1.5 text-xs" onClick={() => updateSettings({ showFps: !st.showFps })}>FPS counter: {st.showFps ? 'ON' : 'OFF'}</button>
                  <p className="mt-2 text-[11px] leading-snug text-amber-200/90">⚡ <b>Skyforge Surge:</b> fill the meter with damage, then press <b>Shield + Special</b> to unleash a super.</p>
                </div>
                <button data-back className="btn btn-red" onClick={() => { audio.sfx('back'); onQuit(); }}><XIcon size={18} /> {netRole ? 'Leave match' : 'Quit to Menu'}</button>
              </div>
              {training && T && g && (
                <div className="grid content-start gap-2 rounded-xl bg-black/25 p-3">
                  <h3 className="font-black text-emerald-300">Training Options</h3>
                  <button className={`btn ${T.showBoxes ? 'btn-green' : 'btn-ghost'} !py-1.5 text-sm`} onClick={() => { T.showBoxes = !T.showBoxes; force((n) => n + 1); }}>Hitbox / hurtbox view: {T.showBoxes ? 'ON' : 'OFF'}</button>
                  <button className={`btn ${T.infiniteShield ? 'btn-green' : 'btn-ghost'} !py-1.5 text-sm`} onClick={() => { T.infiniteShield = !T.infiniteShield; force((n) => n + 1); }}>Infinite shield: {T.infiniteShield ? 'ON' : 'OFF'}</button>
                  <div className="text-xs font-bold text-indigo-200">Dummy behaviour</div>
                  <div className="grid grid-cols-3 gap-1">{dummyModes.map((m) => <button key={m} className={`btn !px-1 !py-1 text-[11px] ${T.dummy === m ? 'btn-primary' : 'btn-ghost'}`} onClick={() => { T.dummy = m; force((n) => n + 1); }}>{m}</button>)}</div>
                  <div className="text-xs font-bold text-indigo-200">Set damage</div>
                  <div className="grid grid-cols-4 gap-1">{[0, 50, 100, 150].map((p) => <button key={p} className="btn btn-ghost !px-1 !py-1 text-xs" onClick={() => g.setPercent(p)}>{p}%</button>)}</div>
                  <button className="btn btn-blue !py-1.5 text-sm" onClick={() => { g.resetTraining(); setPause(false); }}>Reset positions & damage</button>
                  <p className="text-[11px] text-indigo-200/80">Frame data (Startup / Active / Recovery) is shown top-left while attacking. Keys: <kbd>R</kbd> reset, <kbd>B</kbd> hitboxes.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
