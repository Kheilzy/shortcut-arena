import { useEffect } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Flame,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { PACKS, TEMPOS } from '../data/packs';
import { getComboForOS } from '../engine/shortcutMatcher';
import type { GameMode, Grade, RunSummary } from '../types/game';
import { ShortcutBadges } from './Keycap';

interface ResultViewProps {
  summary: RunSummary;
  onReplay: () => void;
  onSwitchModeAndReplay: (nextMode: GameMode) => void;
  onBackToLobby: () => void;
}

const GRADE_STYLES: Record<Grade, string> = {
  'S+': 'from-amber-300 via-yellow-200 to-cyan-300 border-amber-300/60 shadow-[0_0_40px_rgba(251,191,36,0.35)]',
  S: 'from-cyan-300 via-sky-200 to-violet-300 border-cyan-300/60 shadow-[0_0_36px_rgba(34,211,238,0.32)]',
  A: 'from-emerald-300 to-cyan-300 border-emerald-400/50 shadow-[0_0_28px_rgba(52,211,153,0.28)]',
  B: 'from-sky-300 to-indigo-300 border-sky-400/50',
  C: 'from-amber-300 to-orange-300 border-amber-400/40',
  D: 'from-rose-400 to-pink-300 border-rose-500/40',
};

export function ResultView({
  summary,
  onReplay,
  onSwitchModeAndReplay,
  onBackToLobby,
}: ResultViewProps) {
  const pack = PACKS[summary.packId];
  const tempo = TEMPOS[summary.tempoId];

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

  const totalJudged = Math.max(
    1,
    summary.perfectCount + summary.goodCount + summary.missCount
  );
  const perfectPct = (summary.perfectCount / totalJudged) * 100;
  const goodPct = (summary.goodCount / totalJudged) * 100;
  const missPct = (summary.missCount / totalJudged) * 100;

  const avgTimingText =
    summary.perfectCount + summary.goodCount === 0
      ? '—'
      : Math.abs(summary.avgDeltaMs) <= 12
        ? 'On Beat'
        : summary.avgDeltaMs < 0
          ? `Early ${summary.avgDeltaMs}ms`
          : `Late +${summary.avgDeltaMs}ms`;

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6">
      {/* Header Banner + Grade Emblem */}
      <section className="studio-card flex flex-col items-center justify-between gap-6 rounded-2xl p-6 sm:flex-row sm:p-7">
        <div className="flex flex-col items-center gap-5 sm:flex-row">
          <div
            className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl border bg-[#0E1422] ${GRADE_STYLES[summary.grade]}`}
          >
            <span
              className={`bg-gradient-to-br bg-clip-text font-mono text-5xl font-extrabold text-transparent ${GRADE_STYLES[summary.grade]}`}
            >
              {summary.grade}
            </span>
          </div>

          <div className="text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-bold uppercase ${
                  summary.cleared
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/40'
                    : 'bg-rose-500/15 text-rose-300 ring-1 ring-rose-500/40'
                }`}
              >
                {summary.cleared ? 'Run Cleared' : 'Shield Depleted'}
              </span>
              <span className="rounded-full bg-slate-800 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                {pack.name} · {tempo.label} ({tempo.bpm} BPM) · {summary.os.toUpperCase()}
              </span>
              {summary.isNewBest && summary.mode === 'arcade' && (
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-300 ring-1 ring-amber-400/50">
                  <Trophy className="h-3 w-3" />
                  NEW BEST
                </span>
              )}
            </div>

            <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
              {summary.cleared
                ? summary.accuracy >= 92
                  ? 'Razor-sharp studio flow.'
                  : 'Solid run — keep building speed.'
                : 'Shield broke — lock in the combos in Practice.'}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              {summary.mode === 'practice'
                ? 'Practice run completed. Switch to Arcade to record an official personal best.'
                : summary.isNewBest
                  ? `Beat previous record of ${summary.previousBest.toLocaleString()} pts.`
                  : `Personal best for this setup: ${Math.max(summary.previousBest, summary.score).toLocaleString()} pts.`}
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:w-auto sm:min-w-[180px]">
          <button
            type="button"
            onClick={onReplay}
            className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-sky-400 px-5 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_rgba(34,211,238,0.3)] transition hover:brightness-110"
          >
            <RotateCcw className="h-4 w-4" />
            Play Again
          </button>

          <button
            type="button"
            onClick={() =>
              onSwitchModeAndReplay(summary.mode === 'arcade' ? 'practice' : 'arcade')
            }
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
          >
            {summary.mode === 'arcade' ? (
              <>
                <Shield className="h-3.5 w-3.5 text-emerald-300" />
                Drill in Practice
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
                Try Arcade Mode
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onBackToLobby}
            className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-800 px-4 py-2 text-xs font-semibold text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Change Pack (Esc)
          </button>
        </div>
      </section>

      {/* 4-Card Telemetry Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
            Final Score
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
            {summary.score.toLocaleString()}
          </div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
            Accuracy
          </div>
          <div className="mt-1 font-mono text-2xl font-extrabold text-cyan-300 tabular-nums">
            {summary.accuracy.toFixed(1)}%
          </div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
            Max Combo
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
            <Flame className="h-5 w-5" />
            {summary.maxCombo}
          </div>
        </div>

        <div className="studio-card rounded-2xl p-4">
          <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
            Avg Timing
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
            {avgTimingText}
          </div>
        </div>
      </section>

      {/* Timing Breakdown & Weakest Shortcuts */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="studio-card rounded-2xl p-5 lg:col-span-5">
          <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
            Timing Breakdown
          </h2>

          <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-800">
            <div style={{ width: `${perfectPct}%` }} className="bg-cyan-400" />
            <div style={{ width: `${goodPct}%` }} className="bg-emerald-400" />
            <div style={{ width: `${missPct}%` }} className="bg-rose-500" />
          </div>

          <div className="mt-5 space-y-3 font-mono text-sm">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-cyan-300">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-400" />
                PERFECT
              </span>
              <span className="font-bold text-white tabular-nums">{summary.perfectCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-emerald-300">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
                GOOD
              </span>
              <span className="font-bold text-white tabular-nums">{summary.goodCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-rose-300">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                MISS
              </span>
              <span className="font-bold text-white tabular-nums">{summary.missCount}</span>
            </div>
            <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
              <span>Wrong Key Presses</span>
              <span className="font-bold text-slate-200 tabular-nums">
                {summary.wrongKeyCount}
              </span>
            </div>
          </div>
        </div>

        {/* Weakest Shortcuts to Drill */}
        <div className="studio-card rounded-2xl p-5 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-slate-400">
              Weakest Shortcuts to Drill
            </h2>
            <span className="font-mono text-[11px] text-slate-500">
              Ranked by misses & wrong hits
            </span>
          </div>

          {summary.weakestShortcuts.length === 0 ? (
            <div className="mt-4 flex flex-col items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-8 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-400" />
              <div className="mt-2 text-base font-bold text-white">
                Flawless Shortcut Recall!
              </div>
              <p className="mt-1 max-w-sm text-xs text-emerald-200/80">
                Zero misses and zero wrong keys across the entire run. Try stepping up the tempo
                to push your speed ceiling.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-2">
              {summary.weakestShortcuts.map((stat) => (
                <div
                  key={stat.shortcut.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#111623] px-3.5 py-2.5"
                >
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <div>
                      <div className="text-sm font-semibold text-slate-100">
                        {stat.shortcut.action}
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {stat.misses > 0 && (
                          <span className="text-rose-300">{stat.misses} missed</span>
                        )}
                        {stat.misses > 0 && stat.wrongAttempts > 0 && ' · '}
                        {stat.wrongAttempts > 0 && (
                          <span className="text-amber-300">
                            {stat.wrongAttempts} wrong key
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <ShortcutBadges
                    combo={getComboForOS(stat.shortcut, summary.os)}
                    os={summary.os}
                    lane={stat.shortcut.lane}
                    size="sm"
                  />
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
