import { useCallback, useEffect, useState } from 'react';
import { Intro } from './ui/Intro';
import { TitleScreen } from './ui/TitleScreen';
import { CharSelect } from './ui/CharSelect';
import { StageSelect } from './ui/StageSelect';
import { MatchScreen } from './ui/MatchScreen';
import { Results } from './ui/Results';
import { SettingsScreen } from './ui/SettingsScreen';
import { OnlineScreen } from './ui/OnlineScreen';
import { OnlineWaiting, VsSplash } from './ui/VsSplash';
import { AdventureMap } from './ui/AdventureMap';
import { useMenuNav } from './ui/menuNav';
import { input } from './engine/input';
import { audio } from './engine/audio';
import { getSettings, subscribeSettings } from './engine/settings';
import { NODES, getSave, recordResult, type AdventureNode } from './engine/adventure';
import { ROSTER } from './engine/characters';
import { attachCodes } from './engine/secret';
import { localDevice, online, useOnline } from './net/online';
import type { FighterResult, MatchConfig, PlayerSlot } from './engine/types';

type Screen = 'intro' | 'title' | 'online' | 'select' | 'stage' | 'match' | 'results' | 'settings' | 'adventure';
const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 1);

const defaultSlots = (): PlayerSlot[] => [
  { kind: 'human', device: isTouch ? 'touch' : 'kb1', char: 0, level: 2, name: 'P1' },
  { kind: 'cpu', device: '', char: 2, level: 2, name: 'CPU' },
  { kind: 'off', device: '', char: 3, level: 2, name: 'P3' },
  { kind: 'off', device: '', char: 5, level: 2, name: 'P4' },
];

export default function App() {
  const [screen, setScreen] = useState<Screen>('intro');
  const [slots, setSlots] = useState<PlayerSlot[]>(defaultSlots);
  const [cfg, setCfg] = useState<MatchConfig>({ mode: 'stock', stocks: 3, minutes: 3, stage: 0, slots: defaultSlots(), hazards: true, items: true });
  const [results, setResults] = useState<FighterResult[]>([]);
  const [matchKey, setMatchKey] = useState(0);
  // adventure (Valley of Light): the node being challenged, null outside adventure
  const [advNode, setAdvNode] = useState<AdventureNode | null>(null);
  // online state
  const ol = useOnline();
  const [onlineDevice, setOnlineDevice] = useState(localDevice);
  const [onlineCfg, setOnlineCfg] = useState<MatchConfig>({ mode: 'stock', stocks: 3, minutes: 3, stage: 0, slots: [], hazards: true, items: true });
  const [netMatchKey, setNetMatchKey] = useState(0);
  useEffect(() => { if (ol.phase === 'vs') setNetMatchKey((k) => k + 1); }, [ol.phase]);
  const [reduceMotion, setReduceMotion] = useState(getSettings().reduceMotion);
  const [lowFx, setLowFx] = useState(getSettings().quality === 'low');
  useEffect(() => subscribeSettings(() => { setReduceMotion(getSettings().reduceMotion); setLowFx(getSettings().quality === 'low'); }), []);
  // lowfx drops the decorative animated layers (sunburst/embers/halftone) on weak machines
  const rootCls = `fixed inset-0 overflow-hidden bg-[#0b0820] ${reduceMotion ? 'reduce-motion' : ''} ${lowFx ? 'lowfx' : ''}`;

  const netSlots: PlayerSlot[] = [
    { kind: 'human', device: onlineDevice, char: ol.myChar, level: 2, name: 'P1', costume: ol.myCostume },
    { kind: 'human', device: 'remote', char: ol.remoteChar, level: 2, name: ol.oppName, costume: ol.remoteCostume },
  ];
  const netCfg: MatchConfig = ol.cfg ?? { ...onlineCfg, slots: netSlots };

  const inNetMatch = ol.phase === 'match' || ol.phase === 'vs';
  useMenuNav(screen !== 'match' && screen !== 'intro' && !inNetMatch);
  useEffect(() => { input.attach(); }, []);

  // Secret / DLC codes: typing GOD / CONTROL / DEVIL / NATURE / ALL on any menu unlocks
  // fighters (not during a match, so normal play keys can't accidentally trigger them).
  const [dlcToast, setDlcToast] = useState<{ code: string; names: string[] } | null>(null);
  const inMatch = screen === 'match' || inNetMatch;
  useEffect(() => {
    if (inMatch) return;
    return attachCodes((code, names) => { audio.init(); audio.sfx(names.length ? 'angel' : 'back'); setDlcToast({ code, names }); });
  }, [inMatch]);
  useEffect(() => { if (!dlcToast) return; const t = setTimeout(() => setDlcToast(null), 3800); return () => clearTimeout(t); }, [dlcToast]);
  useEffect(() => {
    if (ol.active) {
      if (ol.phase === 'select' || ol.phase === 'stage' || ol.phase === 'results' || ol.phase === 'waiting') audio.startMusic(5);
      return;
    }
    if (screen !== 'match') {
      if (screen === 'adventure') audio.startMusic(6);
      else if (screen === 'title' || screen === 'select' || screen === 'stage' || screen === 'online') audio.startMusic(screen === 'title' ? 7 : 5); // title opens with the Lifelight-inspired theme
    }
  }, [screen, ol.phase, ol.active]);

  const start = useCallback((mode: MatchConfig['mode']) => {
    let s = slots;
    if (mode === 'training') s = slots.map((x, i) => (i === 0 ? (x.kind === 'human' ? x : { ...x, kind: 'human' as const, device: isTouch ? 'touch' : 'kb1' }) : i === 1 ? { ...x, kind: 'cpu' as const } : { ...x, kind: 'off' as const }));
    setSlots(s); setAdvNode(null); setCfg((c) => ({ ...c, mode: mode === 'training' ? 'training' : mode })); setScreen('select');
  }, [slots]);

  const begin = () => {
    const named = slots.map((s, i) => ({ ...s, name: s.kind === 'cpu' ? 'CPU' + (i + 1) : 'P' + (i + 1) }));
    const finalSlots = cfg.mode === 'training' ? named.map((s, i) => (i > 1 ? { ...s, kind: 'off' as const } : s)) : named;
    setAdvNode(null); setCfg({ ...cfg, slots: finalSlots }); setMatchKey((k) => k + 1); setScreen('match');
  };

  // Valley of Light: launch a beacon battle with the saved hero vs the node's guardian
  const startAdventure = (node: AdventureNode) => {
    const pads = input.pads();
    const device = pads.length ? 'pad' + pads[0].index : isTouch ? 'touch' : 'kb1';
    const s: PlayerSlot[] = [
      { kind: 'human', device, char: getSave().hero, level: 2, name: 'HERO' },
      { kind: 'cpu', device: '', char: node.foe, level: node.level, name: node.boss ? 'UMBRA' : ROSTER[node.foe].name },
      { kind: 'off', device: '', char: 0, level: 2, name: 'P3' },
      { kind: 'off', device: '', char: 0, level: 2, name: 'P4' },
    ];
    setAdvNode(node);
    setCfg({ mode: 'stock', stocks: node.id === 0 ? 1 : node.boss || node.level >= 4 ? 3 : 2, minutes: 3, stage: node.stage, slots: s, hazards: node.id >= 2, items: true });
    setMatchKey((k) => k + 1); setScreen('match');
  };

  const leaveOnline = () => { online.leave(); setScreen('title'); };

  // ---------------------------------------------------------------- online tree
  if (ol.active) {
    return (
      <div className={rootCls}>
        {dlcToast && <DlcToast toast={dlcToast} />}
        {ol.phase === 'waiting' && <OnlineScreen onBack={() => setScreen('title')} />}
        {ol.phase === 'select' && (
          <CharSelect
            slots={netSlots} setSlots={(s) => setOnlineDevice(s[0].device)} mode="stock"
            onBack={() => online.leave()} onNext={() => online.goStage()}
            online={{ myChar: ol.myChar, remoteChar: ol.remoteChar, oppName: ol.oppName, isHost: ol.isHost, onPick: (ci, costume) => online.pick(ci, costume) }}
          />
        )}
        {ol.phase === 'stage' && (ol.isHost
          ? <StageSelect cfg={onlineCfg} setCfg={setOnlineCfg} onBack={() => online.toSelect()} onStart={() => online.startMatch({ ...onlineCfg, slots: netSlots })} />
          : <OnlineWaiting />)}
        {ol.phase === 'vs' && <VsSplash />}
        {ol.phase === 'match' && ol.cfg && (
          <MatchScreen key={netMatchKey} cfg={netCfg} netRole={ol.isHost ? 'host' : 'guest'}
            onEnd={(r) => online.finishMatch(r)} onQuit={leaveOnline} onRestart={() => { /* online: rematch from results */ }} />
        )}
        {ol.phase === 'results' && ol.results && (
          <Results results={ol.results} cfg={netCfg} onlineGuest={!ol.isHost}
            onRematch={() => online.requestRematch()} onSelect={() => online.toSelect()} onMenu={leaveOnline} />
        )}
      </div>
    );
  }

  // ---------------------------------------------------------------- local tree
  return (
    <div className={rootCls}>
      {dlcToast && <DlcToast toast={dlcToast} />}
      {screen === 'intro' && <Intro onDone={() => setScreen('title')} />}
      {screen === 'title' && <TitleScreen onStart={start} onSettings={() => setScreen('settings')} onIntro={() => setScreen('intro')} onOnline={() => setScreen('online')} onAdventure={() => setScreen('adventure')} />}
      {screen === 'online' && <OnlineScreen onBack={() => setScreen('title')} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('title')} />}
      {screen === 'adventure' && <AdventureMap onBack={() => setScreen('title')} onBattle={startAdventure} />}
      {screen === 'select' && <CharSelect slots={slots} setSlots={setSlots} mode={cfg.mode} onBack={() => setScreen('title')} onNext={() => setScreen('stage')} />}
      {screen === 'stage' && <StageSelect cfg={cfg} setCfg={setCfg} onBack={() => setScreen('select')} onStart={begin} />}
      {screen === 'match' && <MatchScreen key={matchKey} cfg={cfg} onEnd={(r) => {
        setResults(r);
        if (advNode) { recordResult(advNode.id, r.some((x) => x.winner && !x.cpu)); audio.startMusic(6); }
        else audio.startMusic(5);
        setScreen('results');
      }} onQuit={() => setScreen(advNode ? 'adventure' : 'title')} onRestart={() => setMatchKey((k) => k + 1)} />}
      {screen === 'results' && <Results results={results} cfg={cfg}
        adventure={advNode ? { node: advNode, won: results.some((x) => x.winner && !x.cpu), hasNext: advNode.id < NODES.length - 1 } : undefined}
        onNext={() => { if (advNode && advNode.id < NODES.length - 1) startAdventure(NODES[advNode.id + 1]); }}
        onRematch={() => { setMatchKey((k) => k + 1); setScreen('match'); }}
        onSelect={() => setScreen(advNode ? 'adventure' : 'select')}
        onMenu={() => setScreen(advNode ? 'adventure' : 'title')} />}
    </div>
  );
}

/** Banner shown the moment a secret / DLC code is typed. */
function DlcToast({ toast }: { toast: { code: string; names: string[] } }) {
  const fresh = toast.names.length > 0;
  const title = toast.code === 'GOD' ? 'GOD HAS AWAKENED'
    : toast.code === 'ALL' ? 'EVERYTHING UNLOCKED'
    : fresh ? 'DLC UNLOCKED' : 'ALREADY UNLOCKED';
  const sub = fresh ? toast.names.join(' · ') + ' join the roster' : 'These fighters are already yours';
  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <div className="anim-slam max-w-[90vw] rounded-2xl border-4 border-amber-300 px-10 py-6 text-center"
        style={{ background: 'linear-gradient(180deg, rgba(255,250,230,.97), rgba(255,214,110,.97))', boxShadow: '0 0 70px rgba(255,220,120,.85)' }}>
        <div className="font-display text-4xl italic text-amber-900" style={{ textShadow: '0 1px 0 #fff' }}>{title}</div>
        <div className="mt-1 font-ui text-sm font-bold uppercase tracking-[0.2em] text-amber-800">{sub}</div>
        <div className="mt-1 font-ui text-xs font-bold uppercase tracking-[0.4em] text-amber-600">code · {toast.code}</div>
      </div>
    </div>
  );
}
