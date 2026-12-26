import { useCallback, useState } from 'react';
import { ArenaView } from './components/ArenaView';
import { CheatSheetDrawer } from './components/CheatSheetDrawer';
import { LobbyView } from './components/LobbyView';
import { ResultView } from './components/ResultView';
import { TopBar } from './components/TopBar';
import { PACKS } from './data/packs';
import { audioEngine } from './engine/audioEngine';
import { detectDefaultOS } from './engine/shortcutMatcher';
import { getPersonalBest, loadArenaStorage, saveRunToStorage } from './engine/storage';
import type {
  ArenaStorageData,
  GameMode,
  PackId,
  PlatformOS,
  RunSummary,
  TempoId,
} from './types/game';

type Screen = 'lobby' | 'arena' | 'result';

export default function App() {
  const [detectedOS] = useState<PlatformOS>(() => detectDefaultOS());
  const [os, setOS] = useState<PlatformOS>(detectedOS);
  const [emulateMacCmdOnWin, setEmulateMacCmdOnWin] = useState<boolean>(
    () => detectedOS === 'win'
  );

  const [selectedPack, setSelectedPack] = useState<PackId>('vscode');
  const [selectedTempo, setSelectedTempo] = useState<TempoId>('flow');
  const [selectedMode, setSelectedMode] = useState<GameMode>('arcade');

  const [screen, setScreen] = useState<Screen>('lobby');
  const [runNonce, setRunNonce] = useState(1);
  const [muted, setMuted] = useState(false);
  const [cheatSheetOpen, setCheatSheetOpen] = useState(false);

  const [storage, setStorage] = useState<ArenaStorageData>(() => loadArenaStorage());
  const [lastSummary, setLastSummary] = useState<RunSummary | null>(null);

  const handleToggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setMuted(next);
      return next;
    });
  }, []);

  const handleLaunch = useCallback(() => {
    audioEngine.unlock();
    setCheatSheetOpen(false);
    setRunNonce((n) => n + 1);
    setScreen('arena');
  }, []);

  const handleComplete = useCallback((summary: RunSummary) => {
    const updated = saveRunToStorage(summary);
    setStorage(updated);
    setLastSummary(summary);
    setScreen('result');
  }, []);

  const handleSwitchModeAndReplay = useCallback((nextMode: GameMode) => {
    audioEngine.unlock();
    setSelectedMode(nextMode);
    setRunNonce((n) => n + 1);
    setScreen('arena');
  }, []);

  const currentPreviousBest =
    getPersonalBest(storage, selectedPack, selectedTempo, os)?.bestScore ?? 0;

  return (
    <div className="studio-grid-bg flex min-h-screen flex-col text-slate-100">
      <TopBar
        os={os}
        onChangeOS={setOS}
        emulateMacCmdOnWin={emulateMacCmdOnWin}
        onToggleEmulateMac={() => setEmulateMacCmdOnWin((prev) => !prev)}
        muted={muted}
        onToggleMute={handleToggleMute}
        showCheatSheetButton={screen !== 'arena'}
        onOpenCheatSheet={() => setCheatSheetOpen(true)}
        inGame={screen === 'arena'}
        onClickLogo={() => setScreen('lobby')}
      />

      {screen === 'lobby' && (
        <LobbyView
          selectedPack={selectedPack}
          onSelectPack={setSelectedPack}
          selectedTempo={selectedTempo}
          onSelectTempo={setSelectedTempo}
          selectedMode={selectedMode}
          onSelectMode={setSelectedMode}
          os={os}
          emulateMacCmdOnWin={emulateMacCmdOnWin}
          storage={storage}
          onLaunch={handleLaunch}
          onOpenCheatSheet={() => setCheatSheetOpen(true)}
        />
      )}

      {screen === 'arena' && (
        <ArenaView
          packId={selectedPack}
          tempoId={selectedTempo}
          os={os}
          mode={selectedMode}
          emulateMacCmdOnWin={emulateMacCmdOnWin}
          previousBest={currentPreviousBest}
          runNonce={runNonce}
          onComplete={handleComplete}
          onRestart={handleLaunch}
          onExit={() => setScreen('lobby')}
        />
      )}

      {screen === 'result' && lastSummary && (
        <ResultView
          summary={lastSummary}
          onReplay={handleLaunch}
          onSwitchModeAndReplay={handleSwitchModeAndReplay}
          onBackToLobby={() => setScreen('lobby')}
        />
      )}

      <CheatSheetDrawer
        open={cheatSheetOpen}
        onClose={() => setCheatSheetOpen(false)}
        pack={PACKS[selectedPack]}
        os={os}
        emulateMacCmdOnWin={emulateMacCmdOnWin}
      />
    </div>
  );
}
