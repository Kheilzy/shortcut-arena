import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Flame, Pause, Play, RotateCcw, Shield, ArrowLeft } from 'lucide-react';
import { LANE_THEMES, PACKS, TEMPOS } from '../data/packs';
import { audioEngine } from '../engine/audioEngine';
import { generateChart } from '../engine/chartGenerator';
import {
  renderHighway,
  spawnHitParticles,
  type FloatingCallout,
  type HighwayParticle,
  type LaneFlash,
} from '../engine/highwayRenderer';
import {
  buildRunSummary,
  calculateAccuracy,
  calculateHitScore,
  evaluateKeyInput,
  getComboMultiplier,
  getTimingWindows,
} from '../engine/judge';
import {
  formatComboTokens,
  formatEventTokens,
  getComboForOS,
  isModifierOnlyCode,
  matchesCombo,
} from '../engine/shortcutMatcher';
import type {
  ChartNote,
  GameMode,
  HeldModifiers,
  PackId,
  PlatformOS,
  RunSummary,
  ShortcutItem,
  TempoId,
} from '../types/game';
import { Keycap, ShortcutBadges } from './Keycap';

interface ArenaViewProps {
  packId: PackId;
  tempoId: TempoId;
  os: PlatformOS;
  mode: GameMode;
  emulateMacCmdOnWin: boolean;
  previousBest: number;
  runNonce: number;
  onComplete: (summary: RunSummary) => void;
  onRestart: () => void;
  onExit: () => void;
}

interface HudSnapshot {
  score: number;
  combo: number;
  maxCombo: number;
  multiplier: number;
  accuracy: number;
  energy: number;
  progress: number;
  perfects: number;
  goods: number;
  misses: number;
  countdownText: string | null;
  upcomingShortcut: ShortcutItem | null;
}

interface LastInputFeedback {
  tokens: string[];
  status: 'hit' | 'wrong' | 'neutral';
  expectedLabel?: string;
  keyId: number;
}

const INITIAL_MODS: HeldModifiers = {
  ctrl: false,
  meta: false,
  alt: false,
  shift: false,
};

export function ArenaView({
  packId,
  tempoId,
  os,
  mode,
  emulateMacCmdOnWin,
  previousBest,
  runNonce,
  onComplete,
  onRestart,
  onExit,
}: ArenaViewProps) {
  const pack = PACKS[packId];
  const tempo = TEMPOS[tempoId];
  const chart = useMemo(() => generateChart(pack, tempo, Date.now() + runNonce), [pack, tempo, runNonce]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);

  const [heldMods, setHeldMods] = useState<HeldModifiers>(INITIAL_MODS);
  const [lastInput, setLastInput] = useState<LastInputFeedback | null>(null);
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    score: 0,
    combo: 0,
    maxCombo: 0,
    multiplier: 1,
    accuracy: 100,
    energy: 100,
    progress: 0,
    perfects: 0,
    goods: 0,
    misses: 0,
    countdownText: '3',
    upcomingShortcut: chart.notes[0]?.shortcut ?? null,
  }));

  // High-frequency mutable engine state isolated from React re-renders
  const engineRef = useRef({
    notes: chart.notes.map((n) => ({ ...n })) as ChartNote[],
    trackTime: 0,
    score: 0,
    combo: 0,
    maxCombo: 0,
    energy: 100,
    perfects: 0,
    goods: 0,
    misses: 0,
    wrongKeyCount: 0,
    wrongByShortcut: new Map<string, number>(),
    lastGrooveStep: -1,
    lastCountdownBeat: -1,
    flashes: [] as LaneFlash[],
    callouts: [] as FloatingCallout[],
    particles: [] as HighwayParticle[],
    finished: false,
    canvasW: 840,
    canvasH: 520,
    inputSeq: 0,
  });

  // Reset engine cleanly whenever chart changes
  useEffect(() => {
    engineRef.current = {
      notes: chart.notes.map((n) => ({ ...n })),
      trackTime: 0,
      score: 0,
      combo: 0,
      maxCombo: 0,
      energy: 100,
      perfects: 0,
      goods: 0,
      misses: 0,
      wrongKeyCount: 0,
      wrongByShortcut: new Map<string, number>(),
      lastGrooveStep: -1,
      lastCountdownBeat: -1,
      flashes: [],
      callouts: [],
      particles: [],
      finished: false,
      canvasW: engineRef.current.canvasW,
      canvasH: engineRef.current.canvasH,
      inputSeq: 0,
    };
    setPaused(false);
    pausedRef.current = false;
    setHeldMods(INITIAL_MODS);
    setLastInput(null);
    setHud({
      score: 0,
      combo: 0,
      maxCombo: 0,
      multiplier: 1,
      accuracy: 100,
      energy: 100,
      progress: 0,
      perfects: 0,
      goods: 0,
      misses: 0,
      countdownText: '3',
      upcomingShortcut: chart.notes[0]?.shortcut ?? null,
    });
  }, [chart]);

  const syncHud = useCallback(
    (countdownText: string | null) => {
      const eng = engineRef.current;
      const nextNote = eng.notes.find((n) => n.status === 'pending') ?? null;
      setHud({
        score: eng.score,
        combo: eng.combo,
        maxCombo: eng.maxCombo,
        multiplier: getComboMultiplier(eng.combo),
        accuracy: calculateAccuracy(eng.perfects, eng.goods, eng.misses),
        energy: Math.round(eng.energy),
        progress: Math.min(1, Math.max(0, eng.trackTime / chart.totalDuration)),
        perfects: eng.perfects,
        goods: eng.goods,
        misses: eng.misses,
        countdownText,
        upcomingShortcut: nextNote?.shortcut ?? null,
      });
    },
    [chart.totalDuration]
  );

  const finishRun = useCallback(
    (cleared: boolean) => {
      const eng = engineRef.current;
      if (eng.finished) return;
      eng.finished = true;
      audioEngine.playComplete(cleared);

      const summary = buildRunSummary({
        packId,
        tempoId,
        os,
        mode,
        cleared,
        score: eng.score,
        previousBest,
        maxCombo: eng.maxCombo,
        wrongKeyCount: eng.wrongKeyCount,
        wrongAttemptsByShortcut: eng.wrongByShortcut,
        notes: eng.notes,
      });
      onComplete(summary);
    },
    [mode, onComplete, os, packId, previousBest, tempoId]
  );

  const togglePause = useCallback(() => {
    if (engineRef.current.finished) return;
    setPaused((prev) => {
      const next = !prev;
      pausedRef.current = next;
      if (next) {
        setHeldMods(INITIAL_MODS);
      }
      return next;
    });
  }, []);

  // ResizeObserver for razor-sharp High-DPI Canvas rendering
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(320, Math.floor(rect.height));

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      engineRef.current.canvasW = w;
      engineRef.current.canvasH = h;
    };

    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // Browser-Safe Keyboard Capture Listener
  useEffect(() => {
    const updateModsFromEvent = (e: KeyboardEvent) => {
      setHeldMods({
        ctrl: e.ctrlKey,
        meta: e.metaKey,
        alt: e.altKey,
        shift: e.shiftKey,
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (pausedRef.current || engineRef.current.finished) {
        return;
      }

      // Allow browser fullscreen / DevTools if user explicitly invokes them
      if (e.code !== 'F11' && e.code !== 'F12') {
        e.preventDefault();
        e.stopPropagation();
      }

      updateModsFromEvent(e);

      if (e.repeat) return;
      if (isModifierOnlyCode(e.code)) return;

      audioEngine.unlock();

      const eng = engineRef.current;
      const nowMs = performance.now();
      const pressedTokens = formatEventTokens(e, os, emulateMacCmdOnWin);
      const evalResult = evaluateKeyInput(
        eng.notes,
        eng.trackTime,
        tempo.windowScale,
        (shortcut) =>
          matchesCombo(e, getComboForOS(shortcut, os), {
            os,
            emulateMacCmdOnWin,
          })
      );

      eng.inputSeq += 1;

      if (evalResult.type === 'hit') {
        const { note, judgment, deltaMs } = evalResult;
        note.status = 'hit';
        note.judgment = judgment;
        note.deltaMs = deltaMs;

        eng.combo += 1;
        eng.maxCombo = Math.max(eng.maxCombo, eng.combo);
        eng.score += calculateHitScore(judgment, eng.combo, tempo.basePoints);

        if (judgment === 'perfect') {
          eng.perfects += 1;
          eng.energy = Math.min(100, eng.energy + 4.5);
          audioEngine.playPerfect(eng.combo, pack.rootMidi);
        } else {
          eng.goods += 1;
          eng.energy = Math.min(100, eng.energy + 2);
          audioEngine.playGood(pack.rootMidi);
        }

        const theme = LANE_THEMES[note.lane];
        eng.flashes.push({ lane: note.lane, kind: judgment, startedAt: nowMs });
        const timingLabel =
          Math.abs(deltaMs) <= 18
            ? 'ON BEAT'
            : deltaMs < 0
              ? `EARLY ${deltaMs}ms`
              : `LATE +${deltaMs}ms`;
        eng.callouts = eng.callouts.filter((c) => c.lane !== note.lane);
        eng.callouts.push({
          lane: note.lane,
          text: judgment === 'perfect' ? 'PERFECT' : 'GOOD',
          subtext: timingLabel,
          color: judgment === 'perfect' ? theme.hex : '#34D399',
          startedAt: nowMs,
        });

        spawnHitParticles(eng.particles, eng.canvasW, eng.canvasH, note.lane, judgment);

        setLastInput({
          tokens: pressedTokens,
          status: 'hit',
          keyId: eng.inputSeq,
        });
        syncHud(null);
      } else if (evalResult.type === 'wrong') {
        const { note } = evalResult;
        eng.combo = 0;
        eng.wrongKeyCount += 1;
        eng.wrongByShortcut.set(
          note.shortcut.id,
          (eng.wrongByShortcut.get(note.shortcut.id) ?? 0) + 1
        );

        if (mode === 'arcade') {
          eng.energy = Math.max(0, eng.energy - 9);
        }

        audioEngine.playWrong();
        eng.flashes.push({ lane: note.lane, kind: 'wrong', startedAt: nowMs });
        eng.callouts = eng.callouts.filter((c) => c.lane !== note.lane);
        eng.callouts.push({
          lane: note.lane,
          text: 'WRONG KEY',
          subtext: formatComboTokens(getComboForOS(note.shortcut, os), os).join(' + '),
          color: '#FB7185',
          startedAt: nowMs,
        });

        setLastInput({
          tokens: pressedTokens,
          status: 'wrong',
          expectedLabel: formatComboTokens(getComboForOS(note.shortcut, os), os).join(' + '),
          keyId: eng.inputSeq,
        });

        syncHud(null);
        if (mode === 'arcade' && eng.energy <= 0) {
          finishRun(false);
        }
      } else {
        setLastInput({
          tokens: pressedTokens,
          status: 'neutral',
          keyId: eng.inputSeq,
        });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      updateModsFromEvent(e);
    };

    const handleBlur = () => {
      setHeldMods(INITIAL_MODS);
      if (!pausedRef.current && !engineRef.current.finished) {
        pausedRef.current = true;
        setPaused(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      window.removeEventListener('blur', handleBlur);
    };
  }, [emulateMacCmdOnWin, finishRun, mode, os, pack.rootMidi, syncHud, tempo.basePoints, tempo.windowScale, togglePause]);

  // Main 60fps Game & Canvas Render Loop
  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastProgressSyncMs = 0;
    const windows = getTimingWindows(tempo.windowScale);
    const missAfterSeconds = windows.missAfterMs / 1000;

    const frame = (nowMs: number) => {
      const rawDt = (nowMs - lastFrameMs) / 1000;
      lastFrameMs = nowMs;
      const dt = Math.min(0.05, Math.max(0, rawDt));

      const eng = engineRef.current;
      let hudDirty = false;
      let countdownText: string | null = null;

      if (!pausedRef.current && !eng.finished) {
        eng.trackTime += dt;

        // 8th-note procedural Web Audio groove scheduler
        const eighthStep = Math.floor(eng.trackTime / (chart.secondsPerBeat / 2));
        if (eighthStep > eng.lastGrooveStep && eighthStep >= 0) {
          eng.lastGrooveStep = eighthStep;
          audioEngine.playGrooveStep(eighthStep, pack.rootMidi, eng.combo >= 12 || tempoId === 'turbo');
        }

        // Musical 4-beat lead-in countdown ("3", "2", "1", "GO!")
        const beatIndex = Math.floor(eng.trackTime / chart.secondsPerBeat);
        if (beatIndex < chart.leadInBeats) {
          const labels = ['3', '2', '1', 'GO!'];
          countdownText = labels[Math.max(0, Math.min(3, beatIndex))];
          if (beatIndex !== eng.lastCountdownBeat) {
            eng.lastCountdownBeat = beatIndex;
            audioEngine.playCountdown(beatIndex === 3);
            hudDirty = true;
          }
        } else if (eng.lastCountdownBeat < chart.leadInBeats) {
          eng.lastCountdownBeat = chart.leadInBeats;
          countdownText = null;
          hudDirty = true;
        }

        // Detect missed notes past the hit window
        for (const note of eng.notes) {
          if (note.status === 'pending' && eng.trackTime > note.targetTime + missAfterSeconds) {
            note.status = 'missed';
            note.judgment = 'miss';
            eng.misses += 1;
            eng.combo = 0;
            if (mode === 'arcade') {
              eng.energy = Math.max(0, eng.energy - 14);
            }
            audioEngine.playMiss();
            eng.flashes.push({ lane: note.lane, kind: 'miss', startedAt: nowMs });
            eng.callouts = eng.callouts.filter((c) => c.lane !== note.lane);
            eng.callouts.push({
              lane: note.lane,
              text: 'MISS',
              subtext: note.shortcut.action,
              color: '#FB7185',
              startedAt: nowMs,
            });
            hudDirty = true;

            if (mode === 'arcade' && eng.energy <= 0) {
              finishRun(false);
              break;
            }
          }
        }

        // Prune expired visual effects
        if (eng.flashes.length > 0) {
          eng.flashes = eng.flashes.filter((f) => nowMs - f.startedAt < 320);
        }
        if (eng.callouts.length > 0) {
          eng.callouts = eng.callouts.filter((c) => nowMs - c.startedAt < 700);
        }

        // Check natural track completion
        const hasPending = eng.notes.some((n) => n.status === 'pending');
        const lastTarget = eng.notes[eng.notes.length - 1]?.targetTime ?? 0;
        if (
          !eng.finished &&
          ((!hasPending && eng.trackTime >= lastTarget + 1.15) || eng.trackTime >= chart.totalDuration)
        ) {
          finishRun(true);
        }

        if (hudDirty || nowMs - lastProgressSyncMs > 120) {
          lastProgressSyncMs = nowMs;
          syncHud(countdownText);
        }
      }

      // Render 3D perspective highway on canvas
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderHighway(
          ctx,
          {
            width: eng.canvasW,
            height: eng.canvasH,
            nowMs,
            trackTime: eng.trackTime,
            secondsPerBeat: chart.secondsPerBeat,
            approachSeconds: tempo.approachSeconds,
            notes: eng.notes,
            os,
            combo: eng.combo,
            accentHex: pack.accentHex,
            accentRgb: pack.accentRgb,
            flashes: eng.flashes,
            callouts: eng.callouts,
            particles: eng.particles,
          },
          pausedRef.current ? 0 : dt
        );
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => window.cancelAnimationFrame(rafId);
  }, [chart, finishRun, mode, os, pack.accentHex, pack.accentRgb, pack.rootMidi, syncHud, tempo.approachSeconds, tempo.windowScale, tempoId]);

  const isOverdrive = hud.combo >= 18;
  const modLabels =
    os === 'mac'
      ? [
          { key: 'ctrl' as const, label: '⌃', active: heldMods.ctrl && !emulateMacCmdOnWin },
          { key: 'alt' as const, label: '⌥', active: heldMods.alt },
          { key: 'shift' as const, label: '⇧', active: heldMods.shift },
          {
            key: 'meta' as const,
            label: '⌘',
            active: heldMods.meta || (emulateMacCmdOnWin && heldMods.ctrl),
          },
        ]
      : [
          { key: 'ctrl' as const, label: 'Ctrl', active: heldMods.ctrl },
          { key: 'alt' as const, label: 'Alt', active: heldMods.alt },
          { key: 'shift' as const, label: 'Shift', active: heldMods.shift },
        ];

  return (
    <div className="flex h-[calc(100vh-3.5rem)] flex-col overflow-hidden bg-[#090B10]">
      {/* Compact Studio Telemetry HUD */}
      <div className="border-b border-slate-800/80 bg-[#0D111A]/90 px-4 py-2.5 backdrop-blur">
        <div className="mx-auto grid max-w-6xl grid-cols-3 items-center gap-3">
          {/* Left: Track Info & Progress */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: pack.accentHex, boxShadow: `0 0 8px ${pack.accentHex}` }}
              />
              <span className="whitespace-nowrap text-sm font-bold text-white">{pack.name}</span>
              <span className="whitespace-nowrap rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-cyan-300">
                {tempo.label} · {tempo.bpm} BPM
              </span>
              {mode === 'practice' && (
                <span className="hidden whitespace-nowrap rounded border border-emerald-500/40 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300 sm:inline">
                  PRACTICE
                </span>
              )}
            </div>
            <div className="h-1.5 w-full max-w-[230px] overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full transition-[width] duration-150"
                style={{
                  width: `${Math.round(hud.progress * 100)}%`,
                  backgroundColor: pack.accentHex,
                }}
              />
            </div>
          </div>

          {/* Center: Score & Accuracy */}
          <div className="flex items-center justify-center gap-6">
            <div className="text-center">
              <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                Score
              </div>
              <div className="font-mono text-xl font-extrabold tracking-tight text-white tabular-nums sm:text-2xl">
                {hud.score.toLocaleString()}
              </div>
            </div>
            <div className="hidden text-center sm:block">
              <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                Accuracy
              </div>
              <div className="font-mono text-lg font-bold text-cyan-300 tabular-nums">
                {hud.accuracy.toFixed(1)}%
              </div>
            </div>
          </div>

          {/* Right: Combo, Shield & Pause */}
          <div className="flex items-center justify-end gap-3">
            <div className="flex items-center gap-2">
              <div className="text-right">
                <div className="font-mono text-[10px] uppercase tracking-widest text-slate-500">
                  Combo
                </div>
                <div className="flex items-center justify-end gap-1.5">
                  <span
                    className={`font-mono text-lg font-extrabold tabular-nums ${
                      isOverdrive ? 'text-amber-300' : 'text-white'
                    }`}
                  >
                    {hud.combo}
                  </span>
                  <span
                    className={`inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                      isOverdrive
                        ? 'bg-amber-400/20 text-amber-300 ring-1 ring-amber-400/50'
                        : hud.multiplier >= 2
                          ? 'bg-cyan-500/20 text-cyan-200'
                          : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {isOverdrive && <Flame className="h-3 w-3" />}
                    {hud.multiplier}x
                  </span>
                </div>
              </div>
            </div>

            {mode === 'arcade' ? (
              <div className="hidden w-24 flex-col gap-1 sm:flex">
                <div className="flex items-center justify-between font-mono text-[10px]">
                  <span className="text-slate-500">SHIELD</span>
                  <span
                    className={
                      hud.energy <= 30 ? 'font-bold text-rose-400' : 'text-emerald-300'
                    }
                  >
                    {hud.energy}%
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      hud.energy <= 30
                        ? 'bg-rose-500'
                        : hud.energy <= 60
                          ? 'bg-amber-400'
                          : 'bg-emerald-400'
                    }`}
                    style={{ width: `${hud.energy}%` }}
                  />
                </div>
              </div>
            ) : (
              <div className="hidden items-center gap-1 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-semibold text-emerald-300 sm:flex">
                <Shield className="h-3 w-3" />
                NO FAIL
              </div>
            )}

            <button
              type="button"
              onClick={togglePause}
              aria-label="Pause arena"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-slate-900 text-slate-300 transition hover:border-slate-500 hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main High-DPI 3D Perspective Highway Canvas */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Musical Beat-Synced Lead-In Countdown Badge */}
        {hud.countdownText && !paused && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <div className="flex flex-col items-center rounded-2xl border border-cyan-400/30 bg-[#0B0F19]/80 px-8 py-4 backdrop-blur-md">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.25em] text-cyan-300">
                Get Ready · Hands on Keys
              </span>
              <span className="mt-1 font-mono text-5xl font-extrabold tracking-tight text-white drop-shadow-[0_0_24px_rgba(34,211,238,0.65)]">
                {hud.countdownText}
              </span>
            </div>
          </div>
        )}

        {/* Pause Overlay */}
        {paused && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#090B10]/80 backdrop-blur-md">
            <div className="studio-card w-full max-w-sm rounded-2xl p-6 text-center">
              <div className="font-mono text-xs font-bold uppercase tracking-[0.2em] text-cyan-300">
                Session Paused
              </div>
              <h2 className="mt-1 text-2xl font-bold text-white">{pack.name} Arena</h2>
              <p className="mt-1 text-xs text-slate-400">
                Score {hud.score.toLocaleString()} · Accuracy {hud.accuracy.toFixed(1)}%
              </p>

              <div className="mt-6 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={togglePause}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 py-3 text-sm font-bold text-slate-950 transition hover:bg-cyan-300"
                >
                  <Play className="h-4 w-4 fill-slate-950" />
                  Resume (Esc)
                </button>
                <button
                  type="button"
                  onClick={onRestart}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-500 hover:text-white"
                >
                  <RotateCcw className="h-4 w-4" />
                  Restart Run
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-800 bg-transparent px-4 py-2.5 text-sm font-semibold text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Back to Studio Lobby
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom Tactile Live Keycap Monitor Deck */}
      <div className="border-t border-slate-800/80 bg-[#0D111A]/95 px-4 py-2.5">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          {/* Live Held Modifiers */}
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Held
            </span>
            <div className="flex items-center gap-1.5">
              {modLabels.map((m) => (
                <Keycap
                  key={m.key}
                  label={m.label}
                  size="sm"
                  accent={m.active ? 'cyan' : 'neutral'}
                  pressed={m.active}
                />
              ))}
            </div>
          </div>

          {/* Last Captured Combo */}
          <div
            key={lastInput?.keyId ?? 0}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1.5 ${
              lastInput?.status === 'wrong'
                ? 'animate-shake border-rose-500/50 bg-rose-500/10'
                : lastInput?.status === 'hit'
                  ? 'border-cyan-400/40 bg-cyan-500/10'
                  : 'border-slate-800 bg-[#121724]'
            }`}
          >
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Input
            </span>
            {lastInput ? (
              <div className="flex items-center gap-1.5">
                {lastInput.tokens.map((tok, i) => (
                  <Keycap
                    key={`${tok}-${i}`}
                    label={tok}
                    size="xs"
                    accent={
                      lastInput.status === 'wrong'
                        ? 'rose'
                        : lastInput.status === 'hit'
                          ? 'emerald'
                          : 'neutral'
                    }
                  />
                ))}
                {lastInput.status === 'wrong' && lastInput.expectedLabel && (
                  <span className="ml-1 font-mono text-[11px] text-rose-300">
                    → Expected {lastInput.expectedLabel}
                  </span>
                )}
              </div>
            ) : (
              <span className="font-mono text-xs text-slate-500">Waiting for shortcut…</span>
            )}
          </div>

          {/* Up Next Helper Pill */}
          <div className="hidden items-center gap-2.5 lg:flex">
            <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Up Next
            </span>
            {hud.upcomingShortcut ? (
              <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-[#121724] px-3 py-1">
                <span className="text-xs font-medium text-slate-200">
                  {hud.upcomingShortcut.action}
                </span>
                <ShortcutBadges
                  combo={getComboForOS(hud.upcomingShortcut, os)}
                  os={os}
                  lane={hud.upcomingShortcut.lane}
                  size="xs"
                />
              </div>
            ) : (
              <span className="font-mono text-xs text-emerald-300">Track finishing…</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
