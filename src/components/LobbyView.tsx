import { useEffect } from 'react';
import {
  BookOpen,
  Code2,
  Flame,
  Gamepad2,
  Layers,
  Play,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from 'lucide-react';
import { PACK_LIST, TEMPO_LIST } from '../data/packs';
import { getComboForOS } from '../engine/shortcutMatcher';
import { getPersonalBest } from '../engine/storage';
import type {
  ArenaStorageData,
  GameMode,
  PackId,
  PlatformOS,
  TempoId,
} from '../types/game';
import { Keycap, ShortcutBadges } from './Keycap';

interface LobbyViewProps {
  selectedPack: PackId;
  onSelectPack: (packId: PackId) => void;
  selectedTempo: TempoId;
  onSelectTempo: (tempoId: TempoId) => void;
  selectedMode: GameMode;
  onSelectMode: (mode: GameMode) => void;
  os: PlatformOS;
  emulateMacCmdOnWin: boolean;
  storage: ArenaStorageData;
  onLaunch: () => void;
  onOpenCheatSheet: () => void;
}

const PACK_ICONS: Record<PackId, typeof Code2> = {
  vscode: Code2,
  figma: Layers,
  productivity: Zap,
};

const TEMPO_ICONS: Record<TempoId, typeof Sparkles> = {
  chill: Sparkles,
  flow: Zap,
  turbo: Flame,
};

export function LobbyView({
  selectedPack,
  onSelectPack,
  selectedTempo,
  onSelectTempo,
  selectedMode,
  onSelectMode,
  os,
  emulateMacCmdOnWin,
  storage,
  onLaunch,
  onOpenCheatSheet,
}: LobbyViewProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        if (target && (target.tagName === 'BUTTON' || target.tagName === 'INPUT')) {
          return;
        }
        e.preventDefault();
        onLaunch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLaunch]);

  const activeBest = getPersonalBest(storage, selectedPack, selectedTempo, os);

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Studio Hero Strip */}
      <section className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 font-mono text-[11px] font-semibold text-cyan-300">
            <span className="h-1.5 w-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_#22D3EE]" />
            Tactile Cyber Studio · 100% Browser-Safe Capture
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Hit shortcuts on the beat.{' '}
            <span className="bg-gradient-to-r from-cyan-300 via-sky-300 to-violet-300 bg-clip-text text-transparent">
              Build real reflex.
            </span>
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Rhythm highway trainer for VS Code, Figma, and daily power-user workflows. Zero
            copyright audio — powered by live Web Audio synthesis.
          </p>
        </div>

        {/* Career Telemetry */}
        <div className="flex items-center gap-2.5 self-start md:self-auto">
          <div className="rounded-xl border border-slate-800/90 bg-[#111520] px-3.5 py-2 text-right">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Runs
            </div>
            <div className="font-mono text-base font-bold text-slate-100 tabular-nums">
              {storage.totalRuns}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800/90 bg-[#111520] px-3.5 py-2 text-right">
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Notes Hit
            </div>
            <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
              {storage.totalNotesHit}
            </div>
          </div>
        </div>
      </section>

      {/* Step 1: Pack Selection */}
      <section aria-label="Shortcut Packs">
        <div className="mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
              01 · Select Shortcut Pack
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenCheatSheet}
            className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-xs font-semibold text-cyan-300 transition hover:text-cyan-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Inspect all keybinds
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {PACK_LIST.map((pack) => {
            const Icon = PACK_ICONS[pack.id];
            const isSelected = selectedPack === pack.id;
            const record = getPersonalBest(storage, pack.id, selectedTempo, os);
            const sampleShortcuts = pack.shortcuts.slice(0, 3);

            return (
              <button
                key={pack.id}
                type="button"
                onClick={() => onSelectPack(pack.id)}
                style={
                  isSelected
                    ? {
                        borderColor: pack.accentHex,
                        boxShadow: `0 0 0 1px ${pack.accentHex}, 0 18px 40px -20px rgba(${pack.accentRgb}, 0.45)`,
                      }
                    : undefined
                }
                className={`studio-card group relative flex cursor-pointer flex-col justify-between rounded-2xl p-5 text-left transition duration-150 ${
                  isSelected
                    ? 'bg-[#161D2F]'
                    : 'hover:border-slate-600/80 hover:bg-[#151B2A]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl border"
                      style={{
                        borderColor: `rgba(${pack.accentRgb}, 0.4)`,
                        backgroundColor: `rgba(${pack.accentRgb}, 0.14)`,
                        color: pack.accentHex,
                      }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>

                    {record ? (
                      <div className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/90 px-2.5 py-1">
                        <Trophy className="h-3.5 w-3.5 text-amber-400" />
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {record.bestGrade}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                          {record.bestScore.toLocaleString()}
                        </span>
                      </div>
                    ) : (
                      <span className="rounded-lg border border-slate-800 bg-slate-900/60 px-2 py-1 font-mono text-[11px] text-slate-400">
                        {pack.shortcuts.length} keys
                      </span>
                    )}
                  </div>

                  <h2 className="mt-4 text-lg font-bold text-white">{pack.name}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {pack.description}
                  </p>
                </div>

                {/* Live OS-aware preview strip */}
                <div className="mt-4 space-y-2 border-t border-slate-800/80 pt-3.5">
                  {sampleShortcuts.map((shortcut) => (
                    <div
                      key={shortcut.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="truncate text-slate-300">{shortcut.action}</span>
                      <ShortcutBadges
                        combo={getComboForOS(shortcut, os)}
                        os={os}
                        lane={shortcut.lane}
                        size="xs"
                      />
                    </div>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Step 2: Tempo & Mode Control Deck */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Tempo Selector */}
        <div className="studio-card rounded-2xl p-5 lg:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
              02 · Select Tempo
            </span>
            <span className="font-mono text-[11px] text-slate-500">
              BPM & timing precision
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {TEMPO_LIST.map((tempo) => {
              const Icon = TEMPO_ICONS[tempo.id];
              const isSelected = selectedTempo === tempo.id;

              return (
                <button
                  key={tempo.id}
                  type="button"
                  onClick={() => onSelectTempo(tempo.id)}
                  className={`flex cursor-pointer flex-col rounded-xl border p-3.5 text-left transition ${
                    isSelected
                      ? 'border-cyan-400/70 bg-cyan-500/12 shadow-[0_0_24px_-12px_rgba(34,211,238,0.65)]'
                      : 'border-slate-800 bg-[#10141F] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-sm font-bold text-white">
                      <Icon
                        className={`h-4 w-4 ${
                          tempo.id === 'turbo'
                            ? 'text-amber-400'
                            : tempo.id === 'flow'
                              ? 'text-cyan-400'
                              : 'text-emerald-400'
                        }`}
                      />
                      {tempo.label}
                    </span>
                    <span className="font-mono text-xs font-bold text-cyan-300">
                      {tempo.bpm} BPM
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{tempo.subtitle}</p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[10px] text-slate-500">
                    <span>{tempo.noteCount} notes</span>
                    <span>Tier 1–{tempo.maxTier}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Selector & Launch Action */}
        <div className="studio-card flex flex-col justify-between gap-4 rounded-2xl p-5 lg:col-span-5">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <span className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
                03 · Arena Mode
              </span>
              {os === 'mac' && emulateMacCmdOnWin && (
                <span className="font-mono text-[10px] text-violet-300">
                  Win KB: Ctrl → ⌘ active
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onSelectMode('arcade')}
                className={`flex cursor-pointer flex-col rounded-xl border p-3 text-left transition ${
                  selectedMode === 'arcade'
                    ? 'border-cyan-400/70 bg-cyan-500/12'
                    : 'border-slate-800 bg-[#10141F] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Gamepad2 className="h-4 w-4 text-cyan-300" />
                  Arcade
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  Shield bar, rank & personal bests
                </p>
              </button>

              <button
                type="button"
                onClick={() => onSelectMode('practice')}
                className={`flex cursor-pointer flex-col rounded-xl border p-3 text-left transition ${
                  selectedMode === 'practice'
                    ? 'border-emerald-400/70 bg-emerald-500/12'
                    : 'border-slate-800 bg-[#10141F] hover:border-slate-700'
                }`}
              >
                <div className="flex items-center gap-1.5 text-sm font-bold text-white">
                  <Shield className="h-4 w-4 text-emerald-300" />
                  Practice
                </div>
                <p className="mt-1 text-[11px] text-slate-400">
                  No game over, stress-free drill
                </p>
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onLaunch}
              className="group relative flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 px-5 py-3.5 text-sm font-bold text-slate-950 shadow-[0_0_28px_rgba(34,211,238,0.35)] transition hover:brightness-110 active:translate-y-[1px]"
            >
              <Play className="h-4 w-4 fill-slate-950" />
              <span>Launch Arena</span>
              <span className="ml-1 hidden rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[10px] font-bold sm:inline">
                Enter
              </span>
            </button>

            <div className="flex items-center justify-between px-1 text-[11px] text-slate-400">
              <span>
                {activeBest ? (
                  <>
                    Best ({os.toUpperCase()}):{' '}
                    <strong className="font-mono text-amber-300">
                      {activeBest.bestScore.toLocaleString()} ({activeBest.bestGrade})
                    </strong>
                  </>
                ) : (
                  <span>No record yet for this setup</span>
                )}
              </span>
              <span className="hidden items-center gap-1 sm:inline-flex">
                Pause anytime: <Keycap label="Esc" size="xs" />
              </span>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}
