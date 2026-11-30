// Online lobby: create a room (shareable code), join by code, or search the
// network for open rooms (public MQTT directory). Codes work even when the
// directory is unreachable.
import { useEffect, useState } from 'react';
import { Backdrop } from './Backdrop';
import { audio } from '../engine/audio';
import { cleanCode } from '../net/room';
import { lobby, online, useLobby, useOnline } from '../net/online';
import { STAGE_DEFS } from '../engine/stages';
import { ChevronLeftIcon, CopyIcon, GlobeIcon, LinkIcon, RefreshIcon, SearchIcon, UsersIcon, WifiIcon, XIcon } from './Icons';

export function OnlineScreen({ onBack }: { onBack: () => void }) {
  const ol = useOnline();
  const lb = useLobby();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | ''>('');
  const [err, setErr] = useState('');
  const [copied, setCopied] = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    setSearching(true);
    lobby.connect().finally(() => setSearching(false));
  }, []);

  const create = async () => {
    if (busy || ol.active) return;
    audio.sfx('confirm'); setBusy('create'); setErr('');
    try { await online.createRoom(); } catch (e) { setErr((e as Error).message); }
    setBusy('');
  };
  const join = async (c: string) => {
    const cc = cleanCode(c);
    if (cc.length !== 5) { setErr('Room codes are 5 letters/digits.'); return; }
    if (busy || ol.active) return;
    audio.sfx('confirm'); setBusy('join'); setErr('');
    try { await online.joinRoom(cc); } catch (e) { setErr((e as Error).message); }
    setBusy('');
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(ol.code); setCopied(true); setTimeout(() => setCopied(false), 1600); audio.sfx('select'); } catch { /* clipboard blocked */ }
  };
  const cancel = () => { audio.sfx('back'); online.leave(); };
  const refresh = () => { audio.sfx('select'); setSearching(true); lobby.connect().finally(() => setSearching(false)); };

  const rooms = lb.freshRooms();
  const waiting = ol.phase === 'waiting';

  return (
    <div className="absolute inset-0">
      <Backdrop hue={205} />
      <div className="relative z-10 flex h-full flex-col gap-3 p-3 sm:p-5">
        <div className="flex items-center justify-between gap-2">
          <button data-back className="btn btn-ghost !px-3 !py-2 text-sm" onClick={() => { audio.sfx('back'); if (ol.active) online.leave(); onBack(); }}><ChevronLeftIcon size={16} /> Menu</button>
          <h1 className="logo-text flex items-center gap-3 text-2xl sm:text-4xl"><GlobeIcon size={30} className="text-sky-300" /> ONLINE BATTLE</h1>
          <span className={`chip flex items-center gap-1.5 text-[11px] ${lb.available ? '!bg-emerald-500/20 !text-emerald-200' : '!bg-white/10'}`}>
            <WifiIcon size={13} /> {lb.available ? 'Directory online' : 'Codes only'}
          </span>
        </div>

        {(ol.notice || err || ol.error) && (
          <div className="pop flex items-center justify-between gap-2 rounded-xl border-2 border-amber-400/50 bg-amber-500/15 px-3 py-2 text-sm font-bold text-amber-200">
            <span>{err || ol.error || ol.notice}</span>
            <button onClick={() => { setErr(''); ol.notice = ''; ol.error = ''; }} aria-label="Dismiss"><XIcon size={15} /></button>
          </div>
        )}

        {waiting ? (
          /* ------------------------- waiting room ------------------------- */
          <div className="flex min-h-0 flex-1 items-center justify-center">
            <div className="panel anim-rise w-full max-w-lg p-6 text-center">
              {ol.isHost ? (
                <>
                  <div className="font-ui text-sm font-bold uppercase tracking-[0.3em] text-sky-300">Your room code</div>
                  <div className="my-3 flex items-center justify-center gap-2">
                    <div className="rounded-2xl border-[3px] border-[#16121f] bg-gradient-to-b from-amber-300 to-amber-500 px-6 py-3 font-display text-5xl tracking-[0.18em] text-[#16121f] shadow-[0_5px_0_#16121f] sm:text-6xl">{ol.code}</div>
                    <button className="btn btn-blue !px-3 !py-3" onClick={copy} aria-label="Copy code">{copied ? <span className="text-xs font-black">OK!</span> : <CopyIcon size={20} />}</button>
                  </div>
                  <p className="text-sm text-indigo-100/90">Share this code with a friend — or wait for them to find your room in <b>Network search</b> on their device.</p>
                  <div className="mt-4 flex items-center justify-center gap-2 font-ui text-sm font-bold uppercase tracking-widest text-amber-200">
                    <span className="inline-block h-3 w-3 animate-ping rounded-full bg-amber-300" /> Waiting for a challenger…
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center gap-2 py-6 font-ui text-sm font-bold uppercase tracking-widest text-sky-200">
                  <span className="inline-block h-3 w-3 animate-ping rounded-full bg-sky-300" /> Connecting to room {ol.code}…
                </div>
              )}
              <button className="btn btn-red mt-5" onClick={cancel}><XIcon size={16} /> Cancel</button>
            </div>
          </div>
        ) : (
          /* ------------------------- lobby panels ------------------------- */
          <div className="scroll-y grid min-h-0 flex-1 content-start gap-3 lg:grid-cols-3">
            {/* create */}
            <div className="panel anim-rise flex flex-col gap-3 p-4" style={{ animationDelay: '40ms' }}>
              <h2 className="flex items-center gap-2 font-ui text-lg font-bold uppercase tracking-wider text-amber-300"><UsersIcon size={20} /> Create a room</h2>
              <p className="text-sm text-indigo-100/90">Host a 1-on-1 battle. You'll get a 5-character code to share, and your room appears in everyone's network search.</p>
              <div className="rounded-xl bg-black/25 p-3 text-xs text-indigo-200/90">You pick the stage & rules. Your opponent joins with the code or finds your room below.</div>
              <button className="btn btn-primary mt-auto" disabled={busy !== ''} onClick={create}>{busy === 'create' ? 'Opening room…' : 'Create room'}</button>
            </div>

            {/* join by code */}
            <div className="panel anim-rise flex flex-col gap-3 p-4" style={{ animationDelay: '100ms' }}>
              <h2 className="flex items-center gap-2 font-ui text-lg font-bold uppercase tracking-wider text-sky-300"><LinkIcon size={20} /> Join by code</h2>
              <p className="text-sm text-indigo-100/90">Got a code from a friend? Enter it here to jump straight into their room.</p>
              <input
                value={code} onChange={(e) => setCode(cleanCode(e.target.value))} maxLength={5}
                onKeyDown={(e) => { if (e.key === 'Enter') join(code); }}
                placeholder="ABCDE" autoCapitalize="characters" autoComplete="off" spellCheck={false}
                className="w-full rounded-xl border-[3px] border-[#16121f] bg-black/40 px-4 py-3 text-center font-display text-3xl tracking-[0.3em] text-amber-200 outline-none placeholder:text-white/20 focus:border-sky-400"
                aria-label="Room code"
              />
              <button className="btn btn-blue mt-auto" disabled={busy !== '' || code.length !== 5} onClick={() => join(code)}>{busy === 'join' ? 'Connecting…' : 'Join room'}</button>
            </div>

            {/* network search */}
            <div className="panel anim-rise flex flex-col gap-2 p-4 lg:row-span-2" style={{ animationDelay: '160ms' }}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-ui text-lg font-bold uppercase tracking-wider text-emerald-300"><SearchIcon size={20} /> Network search</h2>
                <button className="btn btn-ghost !px-2.5 !py-1.5" onClick={refresh} aria-label="Refresh"><RefreshIcon size={15} className={searching ? 'animate-spin' : ''} /></button>
              </div>
              <p className="text-xs text-indigo-200/90">Open rooms found on the public directory. {lb.available ? 'Updates live.' : searching ? 'Searching…' : 'Directory unreachable right now — room codes still work.'}</p>
              <div className="scroll-y grid min-h-[120px] flex-1 content-start gap-2">
                {rooms.length === 0 && (
                  <div className="grid place-items-center rounded-xl border-2 border-dashed border-white/15 px-3 py-8 text-center text-sm text-indigo-200/70">
                    {searching ? 'Scanning the network…' : lb.available ? 'No open rooms right now. Create one and invite a friend!' : 'Search unavailable — join with a room code instead.'}
                  </div>
                )}
                {rooms.map((r) => (
                  <div key={r.code} className="pop flex items-center gap-2 rounded-xl border-2 border-white/15 bg-black/30 p-2">
                    <div className="grid h-10 w-14 shrink-0 place-items-center rounded-lg border-2 border-[#16121f] bg-gradient-to-b from-sky-400 to-sky-600 font-display text-sm tracking-wider text-[#16121f]">{r.code}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-black text-white">{r.host}'s room</div>
                      <div className="truncate text-[11px] text-indigo-200/80">{r.mode} · {STAGE_DEFS.some((s) => s.name === r.stage) ? r.stage : 'Custom stage'} · {Math.max(0, Math.round((Date.now() - r.ts) / 1000))}s ago</div>
                    </div>
                    <button className="btn btn-green !px-3 !py-1.5 text-xs" disabled={busy !== ''} onClick={() => join(r.code)}>Join</button>
                  </div>
                ))}
              </div>
            </div>

            {/* how it works */}
            <div className="panel anim-rise flex flex-col gap-2 p-4 lg:col-span-2" style={{ animationDelay: '220ms' }}>
              <h3 className="font-ui text-sm font-bold uppercase tracking-wider text-indigo-200">How online works</h3>
              <div className="grid gap-2 text-xs text-indigo-100/90 sm:grid-cols-3">
                <div className="rounded-lg bg-black/25 p-2"><b className="text-amber-200">1 · Connect</b><br />Create or join a room. The match runs peer-to-peer between your two devices for the lowest latency.</div>
                <div className="rounded-lg bg-black/25 p-2"><b className="text-sky-200">2 · Pick fighters</b><br />Both players choose on the SSBU-style select screen — you see each other's cursor live.</div>
                <div className="rounded-lg bg-black/25 p-2"><b className="text-emerald-200">3 · Brawl</b><br />The host chooses the stage and rules. Stock or time battle, just like local play. Rematch instantly.</div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
