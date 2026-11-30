import { useCallback, useEffect, useState } from 'react';
import { Intro } from './ui/Intro';
import { TitleScreen } from './ui/TitleScreen';
import { CharSelect } from './ui/CharSelect';
import { StageSelect } from './ui/StageSelect';
import { MatchScreen } from './ui/MatchScreen';
import { Results } from './ui/Results';
import { SettingsScreen } from './ui/SettingsScreen';
import { useMenuNav } from './ui/menuNav';
import { input } from './engine/input';
import { audio } from './engine/audio';
import { ROSTER } from './engine/characters';
import type { FighterResult, MatchConfig, PlayerSlot } from './engine/types';

type Screen = 'intro' | 'title' | 'select' | 'stage' | 'match' | 'results' | 'settings';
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
  const [cfg, setCfg] = useState<MatchConfig>({ mode: 'stock', stocks: 3, minutes: 3, stage: 0, slots: defaultSlots(), hazards: true });
  const [results, setResults] = useState<FighterResult[]>([]);
  const [matchKey, setMatchKey] = useState(0);
  useMenuNav(screen !== 'match' && screen !== 'intro');
  useEffect(() => { input.attach(); }, []);
  useEffect(() => { if (screen !== 'match') { if (screen === 'title' || screen === 'select' || screen === 'stage') { audio.startMusic(screen === 'title' ? 4 : 5); } } }, [screen]);

  const start = useCallback((mode: MatchConfig['mode']) => {
    let s = slots;
    if (mode === 'training') s = slots.map((x, i) => (i === 0 ? (x.kind === 'human' ? x : { ...x, kind: 'human' as const, device: isTouch ? 'touch' : 'kb1' }) : i === 1 ? { ...x, kind: 'cpu' as const } : { ...x, kind: 'off' as const }));
    setSlots(s); setCfg((c) => ({ ...c, mode: mode === 'training' ? 'training' : mode })); setScreen('select');
  }, [slots]);

  const begin = () => {
    const named = slots.map((s, i) => ({ ...s, name: s.kind === 'cpu' ? 'CPU' + (i + 1) : 'P' + (i + 1) }));
    const finalSlots = cfg.mode === 'training' ? named.map((s, i) => (i > 1 ? { ...s, kind: 'off' as const } : s)) : named;
    setCfg({ ...cfg, slots: finalSlots }); setMatchKey((k) => k + 1); setScreen('match');
  };
  const cfgWithSlots: MatchConfig = { ...cfg, slots: cfg.slots };
  void ROSTER;

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#0b0820]">
      {screen === 'intro' && <Intro onDone={() => setScreen('title')} />}
      {screen === 'title' && <TitleScreen onStart={start} onSettings={() => setScreen('settings')} onIntro={() => setScreen('intro')} />}
      {screen === 'settings' && <SettingsScreen onBack={() => setScreen('title')} />}
      {screen === 'select' && <CharSelect slots={slots} setSlots={setSlots} mode={cfg.mode} onBack={() => setScreen('title')} onNext={() => setScreen('stage')} />}
      {screen === 'stage' && <StageSelect cfg={cfg} setCfg={setCfg} onBack={() => setScreen('select')} onStart={begin} />}
      {screen === 'match' && <MatchScreen key={matchKey} cfg={cfgWithSlots} onEnd={(r) => { setResults(r); setScreen('results'); audio.startMusic(5); }} onQuit={() => setScreen('title')} onRestart={() => setMatchKey((k) => k + 1)} />}
      {screen === 'results' && <Results results={results} cfg={cfg} onRematch={() => { setMatchKey((k) => k + 1); setScreen('match'); }} onSelect={() => setScreen('select')} onMenu={() => setScreen('title')} />}
    </div>
  );
}
