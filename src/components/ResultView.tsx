import { useEffect } from 'react';
import { AlertTriangle, ArrowLeft, Flame, RotateCcw, Trophy, Zap } from 'lucide-react';
import { PACKS } from '../data/packs';
import { getStageLabel } from '../engine/brickEngine';
import { getComboForOS } from '../engine/shortcutMatcher';
import type { BrickRunSummary } from '../types/game';
import { ShortcutBadges } from './Keycap';

interface ResultViewProps {
  summary: BrickRunSummary;
  onReplay: () => void;
  onBackToLobby: () => void;
}

export function ResultView({ summary, onReplay, onBackToLobby }: ResultViewProps) {
  const pack = PACKS[summary.packId];

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        onReplay();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onBackToLobby();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onBackToLobby, onReplay]);

  return (
    <main className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-4 py-8 sm:px-6">
      {/* Main Score Banner */}
      <section className="studio-card flex flex-col items-center justify-between gap-6 rounded-3xl p-7 text-center sm:flex-row sm:text-left">
        <div>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
            <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase text-rose-300 ring-1 ring-rose-500/40">
              Desk Crushed
            </span>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-200">
              {pack.name} · {summary.os.toUpperCase()}
            </span>
            {summary.isNewBest && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/50">
                <Trophy className="h-3 w-3" />
                NEW BEST
              </span>
            )}
          </div>

          <div className="mt-3 font-mono text-xs font-bold uppercase tracking-[0.22em] text-slate-400">
            Final Score
          </div>
          <div className="font-mono text-5xl font-extrabold tracking-tight text-white tabular-nums drop-shadow-[0_0_24px_rgba(34,211,238,0.35)]">
            {summary.score.toLocaleString()}
          </div>
        </div>

        <div className="flex w-full flex-col gap-2.5 sm:w-auto sm:min-w-[190px]">
          <button
            type="button"
            onClick={onReplay}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 px-5 py-3.5 text-sm font-extrabold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.35)] transition hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>
          <button
            type="button"
            onClick={onBackToLobby}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Title Screen (Esc)
          </button>
        </div>
      </section>

      {/* 4 Telemetry Stats */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Stage Reached
          </div>
          <div
            className={`mt-1 font-mono text-2xl font-extrabold tabular-nums ${
              summary.stageReached === 'hardcore'
                ? 'text-rose-300'
                : summary.stageReached === 'normal'
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {getStageLabel(summary.stageReached)}
          </div>
          <div className="font-mono text-[11px] text-slate-400">{summary.peakBpm} BPM peak</div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Bricks Cleared
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-extrabold text-white tabular-nums">
            <Zap className="h-5 w-5 text-cyan-400" />
            {summary.bricksDestroyed}
          </div>
          <div className="font-mono text-[11px] text-slate-400">{summary.survivalSeconds}s survived</div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Best Shockwave
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
            <Flame className="h-5 w-5" />x{Math.max(1, summary.bestShockwaveChain)}
          </div>
          <div className="font-mono text-[11px] text-slate-400">max bricks in 1 hit</div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-slate-400">
            Wrong Presses
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-slate-100 tabular-nums">
            {summary.wrongKeyCount}
          </div>
          <div className="font-mono text-[11px] text-slate-400">non-matching keys</div>
        </div>
      </section>

      {/* Bottom Bricks That Caught You */}
      {summary.threateningShortcuts.length > 0 && (
        <section className="studio-card rounded-2xl p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-slate-300">
              Bricks Closest to the Desk
            </h2>
            <span className="font-mono text-[11px] text-slate-400">
              Lock these into muscle memory
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {summary.threateningShortcuts.map((shortcut) => (
              <div
                key={shortcut.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#101726] px-3.5 py-2.5"
              >
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                  <span className="text-sm font-semibold text-white">{shortcut.action}</span>
                </div>
                <ShortcutBadges
                  combo={getComboForOS(shortcut, summary.os)}
                  os={summary.os}
                  lane={shortcut.lane}
                  size="sm"
                />
              </div>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
