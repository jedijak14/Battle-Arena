// Pre-match VS splash: both fighters slam in from opposite sides.
import { Backdrop } from './Backdrop';
import { CharCanvas } from './CanvasViews';
import { ROSTER } from '../engine/characters';
import { PLAYER_COLORS } from '../engine/game';
import { STAGE_DEFS } from '../engine/stages';
import { online, useOnline } from '../net/online';
import type { MatchConfig } from '../engine/types';

export function VsSplash() {
  const ol = useOnline();
  const cfg = ol.cfg as MatchConfig | null;
  if (!cfg) return null;
  const hostChar = ol.isHost ? ol.myChar : ol.remoteChar;
  const guestChar = ol.isHost ? ol.remoteChar : ol.myChar;
  const names = ol.isHost ? ['YOU', ol.oppName] : [ol.oppName, 'YOU'];
  const chars = [hostChar, guestChar];

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Backdrop hue={cfg.stage * 40} />
      <div className="rays" style={{ width: '60rem', height: '60rem', top: '50%', left: '50%', marginTop: '-30rem', marginLeft: '-30rem', ['--ray-col' as string]: 'rgba(255,210,58,.14)' }} />
      <div className="relative z-10 flex h-full items-center justify-center gap-2 px-3 sm:gap-8">
        {chars.map((ci, i) => {
          const c = ROSTER[ci];
          return (
            <div key={i} className={`flex min-w-0 flex-1 flex-col items-center ${i === 0 ? 'anim-slideL' : 'anim-slideR'}`} style={{ maxWidth: 380 }}>
              <div className="w-full overflow-hidden rounded-2xl border-[3px] border-[#16121f]" style={{ background: `linear-gradient(160deg, ${c.color}55, rgba(12,9,32,.9))`, boxShadow: `0 6px 0 #16121f, 0 0 34px ${PLAYER_COLORS[i]}66` }}>
                <div className="flex justify-center"><CharCanvas ci={ci} w={240} h={280} anim="attack" moveKey="fsmash" halo={PLAYER_COLORS[i]} scale={1.02} className="max-w-full" /></div>
                <div className="border-t-[3px] border-[#16121f] px-3 py-2 text-center" style={{ background: `linear-gradient(180deg, ${PLAYER_COLORS[i]}, color-mix(in srgb, ${PLAYER_COLORS[i]} 55%, #16121f))` }}>
                  <div className="font-display text-2xl italic leading-none text-white" style={{ textShadow: '0 2px 0 #16121f' }}>{c.name.toUpperCase()}</div>
                  <div className="font-ui text-[11px] font-bold uppercase tracking-[0.24em] text-white/90">{names[i]} · {c.role}</div>
                </div>
              </div>
            </div>
          );
        })}
        <div className="anim-slam pointer-events-none absolute left-1/2 top-1/2 z-20 -translate-x-1/2 -translate-y-1/2 font-display text-7xl italic text-amber-300 sm:text-9xl" style={{ textShadow: '0 4px 0 #16121f, 0 0 44px rgba(255,180,40,.8)', WebkitTextStroke: '3px #16121f' }}>VS</div>
      </div>
      <div className="absolute bottom-6 left-0 right-0 z-10 text-center">
        <div className="chip mx-auto inline-flex items-center gap-2 text-sm">{STAGE_DEFS[cfg.stage].name} · {cfg.mode === 'time' ? `${cfg.minutes}:00 Time` : `${cfg.stocks} Stocks`}</div>
      </div>
    </div>
  );
}

/** Guest waits here while the host picks the stage. */
export function OnlineWaiting() {
  const ol = useOnline();
  const c = ROSTER[ol.myChar];
  return (
    <div className="absolute inset-0">
      <Backdrop hue={ol.myChar * 36} />
      <div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 p-4">
        <div className="pop panel flex flex-col items-center gap-2 p-6 text-center">
          <CharCanvas ci={ol.myChar} w={170} h={210} anim="idle" halo={PLAYER_COLORS[0]} />
          <div className="font-display text-2xl italic" style={{ color: c.color }}>{c.name.toUpperCase()}</div>
          <div className="flex items-center gap-2 font-ui text-sm font-bold uppercase tracking-widest text-sky-200">
            <span className="inline-block h-3 w-3 animate-ping rounded-full bg-sky-300" /> {ol.oppName} is choosing the stage…
          </div>
          <button className="btn btn-red mt-2 !py-2 text-sm" onClick={() => online.leave()}>Leave room</button>
        </div>
      </div>
    </div>
  );
}
