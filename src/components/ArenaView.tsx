import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Pause, Play, RotateCcw, Zap } from 'lucide-react';
import { LANE_THEMES, PACKS } from '../data/packs';
import {
  createAmbientMotes,
  renderArena,
  spawnBrickExplosion,
  type AmbientMote,
  type BrickImpactFlash,
  type ScorePopup,
  type ShardParticle,
  type ShockwaveRing,
} from '../engine/arenaRenderer';
import { audioEngine } from '../engine/audioEngine';
import {
  CLEAN_SWEEP_BONUS,
  computeArenaLayout,
  createInitialWall,
  evaluateWallDanger,
  getBrickRect,
  getLevelConfig,
  resolveShortcutStrike,
  spawnBrickRow,
} from '../engine/brickEngine';
import {
  formatEventTokens,
  getComboForOS,
  isModifierOnlyCode,
  matchesCombo,
} from '../engine/shortcutMatcher';
import type {
  ArenaLayout,
  BrickEntity,
  BrickRunSummary,
  DifficultyStage,
  HeldModifiers,
  LevelConfig,
  PackId,
  PlatformOS,
} from '../types/game';
import { Keycap } from './Keycap';

interface ArenaViewProps {
  packId: PackId;
  os: PlatformOS;
  emulateMacCmdOnWin: boolean;
  previousBest: number;
  runNonce: number;
  onComplete: (summary: BrickRunSummary) => void;
  onRestart: () => void;
  onExit: () => void;
}

interface HudState {
  score: number;
  scoreBumpId: number;
  level: 1 | 2 | 3;
  stageId: DifficultyStage;
  stageLabel: 'EASY' | 'NORMAL' | 'HARDCORE';
  nextStageInSec: number | null;
  bpm: number;
  bricksDestroyed: number;
  streak: number;
  dangerRatio: number;
}

interface LastInputState {
  tokens: string[];
  status: 'hit' | 'miss';
  detail: string;
  seq: number;
}

const EMPTY_MODS: HeldModifiers = {
  ctrl: false,
  meta: false,
  alt: false,
  shift: false,
};

export function ArenaView({
  packId,
  os,
  emulateMacCmdOnWin,
  previousBest,
  runNonce,
  onComplete,
  onRestart,
  onExit,
}: ArenaViewProps) {
  const pack = PACKS[packId];
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const [heldMods, setHeldMods] = useState<HeldModifiers>(EMPTY_MODS);
  const heldModsRef = useRef<HeldModifiers>(EMPTY_MODS);
  const [lastInput, setLastInput] = useState<LastInputState | null>(null);

  const [hud, setHud] = useState<HudState>(() => {
    const lvl1 = getLevelConfig(0);
    return {
      score: 0,
      scoreBumpId: 0,
      level: lvl1.level,
      stageId: lvl1.stageId,
      stageLabel: lvl1.stageLabel,
      nextStageInSec: lvl1.nextStageAtSec,
      bpm: lvl1.bpm,
      bricksDestroyed: 0,
      streak: 0,
      dangerRatio: 0,
    };
  });

  const engineRef = useRef({
    layout: computeArenaLayout(1000, 620) as ArenaLayout,
    bricks: [] as BrickEntity[],
    wallOffsetY: 140,
    targetWallOffsetY: 140,
    topGridRow: -1,
    nextIdRef: { value: 0 },
    rng: () => Math.random(),
    score: 0,
    scoreBumpId: 0,
    bricksDestroyed: 0,
    activeStageCfg: getLevelConfig(0) as LevelConfig,
    level: 1 as 1 | 2 | 3,
    stageId: 'easy' as DifficultyStage,
    skyProgress: 0,
    peakBpm: 120,
    lastHudSecond: 0,
    streak: 0,
    bestChain: 0,
    wrongKeyCount: 0,
    survivalSeconds: 0,
    stepAccumulator: 0,
    stepCount: 0,
    beatsSinceStep: 0,
    dangerRatio: 0,
    crushed: false,
    finished: false,
    strikeGlowAt: -1000,
    shakeUntilMs: 0,
    shockwaves: [] as ShockwaveRing[],
    impacts: [] as BrickImpactFlash[],
    popups: [] as ScorePopup[],
    particles: [] as ShardParticle[],
    motes: createAmbientMotes(1000, 620, 32) as AmbientMote[],
    inputSeq: 0,
    gameOverTimeout: 0,
  });

  const syncHud = useCallback(() => {
    const eng = engineRef.current;
    const cfg = eng.activeStageCfg;
    const nextStageInSec =
      cfg.nextStageAtSec !== null
        ? Math.max(0, Math.ceil(cfg.nextStageAtSec - eng.survivalSeconds))
        : null;
    setHud({
      score: eng.score,
      scoreBumpId: eng.scoreBumpId,
      level: cfg.level,
      stageId: cfg.stageId,
      stageLabel: cfg.stageLabel,
      nextStageInSec,
      bpm: cfg.bpm,
      bricksDestroyed: eng.bricksDestroyed,
      streak: eng.streak,
      dangerRatio: eng.dangerRatio,
    });
  }, []);

  const togglePause = useCallback(() => {
    if (engineRef.current.crushed || engineRef.current.finished) return;
    setPaused((prev) => {
      const next = !prev;
      pausedRef.current = next;
      if (next) {
        heldModsRef.current = EMPTY_MODS;
        setHeldMods(EMPTY_MODS);
      }
      return next;
    });
  }, []);

  // Initialize wall cleanly for each new run
  useEffect(() => {
    const container = containerRef.current;
    const rect = container?.getBoundingClientRect();
    const w = Math.max(320, Math.floor(rect?.width ?? 1000));
    const h = Math.max(420, Math.floor(rect?.height ?? 620));
    const layout = computeArenaLayout(w, h);
    const nowMs = performance.now();
    const initial = createInitialWall(pack, layout, Date.now() + runNonce, nowMs);
    const lvl1 = getLevelConfig(0);

    window.clearTimeout(engineRef.current.gameOverTimeout);

    engineRef.current = {
      layout,
      bricks: initial.bricks,
      wallOffsetY: initial.wallOffsetY,
      targetWallOffsetY: initial.wallOffsetY,
      topGridRow: initial.topGridRow,
      nextIdRef: initial.nextIdRef,
      rng: initial.rng,
      score: 0,
      scoreBumpId: 0,
      bricksDestroyed: 0,
      activeStageCfg: lvl1,
      level: lvl1.level,
      stageId: lvl1.stageId,
      skyProgress: 0,
      peakBpm: lvl1.bpm,
      lastHudSecond: 0,
      streak: 0,
      bestChain: 0,
      wrongKeyCount: 0,
      survivalSeconds: 0,
      // Pre-load first 16th step so Beat 1 starts immediately on launch
      stepAccumulator: 60 / lvl1.bpm / 4,
      stepCount: 0,
      beatsSinceStep: 0,
      dangerRatio: 0,
      crushed: false,
      finished: false,
      strikeGlowAt: -1000,
      shakeUntilMs: 0,
      shockwaves: [],
      impacts: [],
      popups: [],
      particles: [],
      motes: createAmbientMotes(w, h, 32),
      inputSeq: 0,
      gameOverTimeout: 0,
    };

    pausedRef.current = false;
    setPaused(false);
    heldModsRef.current = EMPTY_MODS;
    setHeldMods(EMPTY_MODS);
    setLastInput(null);
    syncHud();
  }, [pack, runNonce, syncHud]);

  // High-DPI ResizeObserver
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(320, Math.floor(rect.width));
      const h = Math.max(420, Math.floor(rect.height));

      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;

      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      engineRef.current.layout = computeArenaLayout(w, h);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // Spawn fresh top row helper (ensures steady brick supply as you destroy more bricks)
  const ensureSkySupply = useCallback(
    (nowMs: number, forceExtraPush: boolean) => {
      const eng = engineRef.current;
      const lvlCfg = eng.activeStageCfg;
      const activeCount = eng.bricks.filter((b) => b.state === 'active').length;

      const topRowY = eng.targetWallOffsetY + eng.topGridRow * eng.layout.rowPitch;
      const spaceAtCeiling = topRowY >= eng.layout.wallTopStartY + eng.layout.rowPitch * 0.65;
      const needsReplenish = activeCount <= lvlCfg.minActiveBricks;

      if (spaceAtCeiling || needsReplenish) {
        eng.topGridRow -= 1;
        const freshRow = spawnBrickRow({
          pack,
          gridRow: eng.topGridRow,
          maxTier: lvlCfg.maxTier,
          existingActive: eng.bricks,
          rng: eng.rng,
          nextIdRef: eng.nextIdRef,
          nowMs,
        });
        eng.bricks.push(...freshRow);

        // If board was nearly wiped, gently slide the new wave cleanly into view
        const newTopY = eng.targetWallOffsetY + eng.topGridRow * eng.layout.rowPitch;
        if ((needsReplenish || forceExtraPush) && newTopY < eng.layout.wallTopStartY) {
          eng.targetWallOffsetY += eng.layout.wallTopStartY - newTopY;
        }
      }
    },
    [pack]
  );

  // Browser-Safe Keyboard Capture
  useEffect(() => {
    const syncMods = (e: KeyboardEvent) => {
      const next: HeldModifiers = {
        ctrl: e.ctrlKey,
        meta: e.metaKey,
        alt: e.altKey,
        shift: e.shiftKey,
      };
      heldModsRef.current = next;
      setHeldMods(next);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        togglePause();
        return;
      }

      if (pausedRef.current || engineRef.current.crushed || engineRef.current.finished) {
        return;
      }

      if (e.code !== 'F11' && e.code !== 'F12') {
        e.preventDefault();
        e.stopPropagation();
      }

      syncMods(e);
      if (e.repeat) return;
      if (isModifierOnlyCode(e.code)) return;

      audioEngine.unlock();

      const eng = engineRef.current;
      const nowMs = performance.now();
      const lvlCfg = eng.activeStageCfg;
      const tokens = formatEventTokens(e, os, emulateMacCmdOnWin);

      const strike = resolveShortcutStrike({
        bricks: eng.bricks,
        wallOffsetY: eng.wallOffsetY,
        layout: eng.layout,
        levelConfig: lvlCfg,
        streak: eng.streak,
        doesMatch: (shortcut) =>
          matchesCombo(e, getComboForOS(shortcut, os), {
            os,
            emulateMacCmdOnWin,
          }),
      });

      eng.inputSeq += 1;

      if (strike.hit && strike.primary) {
        const theme = LANE_THEMES[strike.primary.shortcut.lane];

        // Mark all shockwave-caught connected bricks as destroyed & spawn shatter bursts
        const waveOriginX = eng.layout.programmerX;
        const waveOriginY = eng.layout.deskFloorY + 12;

        for (const destroyedBrick of strike.allDestroyed) {
          destroyedBrick.state = 'destroyed';
          const rect = getBrickRect(destroyedBrick, eng.wallOffsetY, eng.layout);
          const dist = Math.hypot(rect.cx - waveOriginX, rect.cy - waveOriginY);
          const waveDelayMs = Math.min(130, Math.round((dist / Math.max(1, strike.shockwaveRadius)) * 120));

          eng.impacts.push({
            x: rect.x,
            y: rect.y,
            w: rect.w,
            h: rect.h,
            color: theme.hex,
            rgb: theme.rgb,
            startedAt: nowMs + waveDelayMs,
            durationMs: 260,
          });

          spawnBrickExplosion(
            eng.particles,
            rect.cx,
            rect.cy,
            theme.hex,
            strike.allDestroyed.length
          );
        }

        // Emit THICK upward Programmer Shockwave Dome (no laser beam!)
        eng.strikeGlowAt = nowMs;
        eng.shakeUntilMs = nowMs + (strike.allDestroyed.length >= 2 ? 210 : 120);

        eng.shockwaves.push({
          x: waveOriginX,
          y: waveOriginY,
          maxRadius: strike.shockwaveRadius,
          color: theme.hex,
          rgb: theme.rgb,
          startedAt: nowMs,
          durationMs: 440,
          intensity: strike.allDestroyed.length,
        });

        // Score & streak updates (stage progression is strictly time-based!)
        eng.streak += 1;
        eng.bricksDestroyed += strike.allDestroyed.length;
        eng.bestChain = Math.max(eng.bestChain, strike.allDestroyed.length);
        eng.score += strike.pointsEarned;
        eng.scoreBumpId += 1;

        const remainingActive = eng.bricks.filter((b) => b.state === 'active').length;
        let bonusSubtext =
          strike.allDestroyed.length >= 2
            ? `DAR! x${strike.allDestroyed.length} SHOCKWAVE`
            : strike.primary.shortcut.action;

        if (remainingActive === 0) {
          eng.score += CLEAN_SWEEP_BONUS;
          bonusSubtext = `CLEAN SWEEP +${CLEAN_SWEEP_BONUS}!`;
        }

        eng.popups.push({
          x: strike.originX,
          y: strike.originY - 8,
          text: `+${strike.pointsEarned}`,
          subtext: bonusSubtext,
          color: theme.hex,
          startedAt: nowMs,
        });

        audioEngine.playShockwaveBlast(strike.allDestroyed.length, pack.rootMidi);

        // More bricks destroyed -> keep fresh sky waves rolling in!
        ensureSkySupply(nowMs, remainingActive === 0);

        // Prune long-destroyed bricks from array to keep memory flat in endless runs
        if (eng.bricks.length > 80) {
          eng.bricks = eng.bricks.filter((b) => b.state === 'active');
        }

        setLastInput({
          tokens,
          status: 'hit',
          detail:
            strike.allDestroyed.length >= 2
              ? `x${strike.allDestroyed.length} Shockwave (+${strike.pointsEarned})`
              : `${strike.primary.shortcut.action} (+${strike.pointsEarned})`,
          seq: eng.inputSeq,
        });
        syncHud();
      } else {
        eng.streak = 0;
        eng.wrongKeyCount += 1;
        audioEngine.playWrongFizzle();
        setLastInput({
          tokens,
          status: 'miss',
          detail: 'No matching brick on wall',
          seq: eng.inputSeq,
        });
        syncHud();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      syncMods(e);
    };

    const handleBlur = () => {
      heldModsRef.current = EMPTY_MODS;
      setHeldMods(EMPTY_MODS);
      if (!pausedRef.current && !engineRef.current.crushed && !engineRef.current.finished) {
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
  }, [emulateMacCmdOnWin, ensureSkySupply, os, pack.rootMidi, syncHud, togglePause]);

  // 60fps Steady-Tempo Loop & Canvas Renderer
  useEffect(() => {
    let rafId = 0;
    let lastFrameMs = performance.now();

    const frame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastFrameMs) / 1000));
      lastFrameMs = nowMs;

      const eng = engineRef.current;
      let lvlCfg = eng.activeStageCfg;
      let secondsPerBeat = 60 / lvlCfg.bpm;
      let secondsPerStep = secondsPerBeat / 4;

      if (!pausedRef.current && !eng.crushed && !eng.finished) {
        eng.survivalSeconds += dt;
        eng.stepAccumulator += dt;

        // Smoothly update in-stage parameters (e.g., tier 1 -> 2 inside EASY, overtime descent in HARDCORE)
        const targetCfg = getLevelConfig(eng.survivalSeconds);
        if (targetCfg.level === eng.activeStageCfg.level) {
          eng.activeStageCfg = targetCfg;
          lvlCfg = targetCfg;
        }

        // Precision 16th-note Jumpstyle / Cyber-Rave groove sequencer
        while (eng.stepAccumulator >= secondsPerStep) {
          eng.stepAccumulator -= secondsPerStep;

          // Commit stage BPM & pitch transitions seamlessly on the next bar downbeat!
          const pendingCfg = getLevelConfig(eng.survivalSeconds);
          if (pendingCfg.level > eng.activeStageCfg.level && eng.stepCount % 16 === 0) {
            eng.activeStageCfg = pendingCfg;
            eng.level = pendingCfg.level;
            eng.stageId = pendingCfg.stageId;
            eng.peakBpm = Math.max(eng.peakBpm, pendingCfg.bpm);
            lvlCfg = pendingCfg;
            secondsPerBeat = 60 / lvlCfg.bpm;
            secondsPerStep = secondsPerBeat / 4;

            audioEngine.playStageUp(pendingCfg.level, pack.rootMidi);
            eng.popups.push({
              x: eng.layout.width / 2,
              y: eng.layout.deskFloorY - 48,
              text: `${pendingCfg.stageLabel} STAGE`,
              subtext: `TEMPO ${pendingCfg.bpm} BPM`,
              color: pendingCfg.stageId === 'hardcore' ? '#FB7185' : '#FBBF24',
              startedAt: nowMs,
            });
            syncHud();
          }

          const scheduleOffset = Math.max(0.004, 0.022 - eng.stepAccumulator);
          audioEngine.playGrooveStep(
            eng.stepCount,
            eng.dangerRatio,
            lvlCfg.level,
            lvlCfg.pitchShift,
            pack.rootMidi,
            secondsPerStep,
            scheduleOffset
          );

          // Quarter-note beat boundary (every 4 sixteenth steps)
          if (eng.stepCount % 4 === 0) {
            if (eng.stepCount > 0) {
              eng.beatsSinceStep += 1;
            }

            // Step brick wall downward locked strictly onto the bar downbeat
            if (eng.beatsSinceStep >= lvlCfg.beatsPerStep) {
              eng.beatsSinceStep = 0;
              eng.targetWallOffsetY += eng.layout.rowPitch * lvlCfg.stepRowFraction;
              audioEngine.playWallStep();
              ensureSkySupply(nowMs, false);
            }
          }

          eng.stepCount += 1;
        }

        // Update stage countdown once per second while advancing toward NORMAL / HARDCORE
        const curSec = Math.floor(eng.survivalSeconds);
        if (curSec !== eng.lastHudSecond) {
          eng.lastHudSecond = curSec;
          if (eng.activeStageCfg.nextStageAtSec !== null) {
            syncHud();
          }
        }

        // Smooth spring ease of brick wall toward targetWallOffsetY
        const diffY = eng.targetWallOffsetY - eng.wallOffsetY;
        eng.wallOffsetY += diffY * Math.min(1, dt * 11);

        // Smooth atmospheric sky blend (0 = EASY sunset, 1 = NORMAL night, 2 = HARDCORE bright moon)
        const targetSky = eng.stageId === 'hardcore' ? 2 : eng.stageId === 'normal' ? 1 : 0;
        eng.skyProgress += (targetSky - eng.skyProgress) * Math.min(1, dt * 0.85);

        // Evaluate danger line proximity & desk crush
        const danger = evaluateWallDanger(eng.bricks, eng.wallOffsetY, eng.layout);
        if (Math.abs(danger.dangerRatio - eng.dangerRatio) > 0.05) {
          eng.dangerRatio = danger.dangerRatio;
          syncHud();
        } else {
          eng.dangerRatio = danger.dangerRatio;
        }

        if (danger.crushed) {
          eng.crushed = true;
          eng.shakeUntilMs = nowMs + 280;
          audioEngine.playGameOver();

          const summary: BrickRunSummary = {
            packId,
            os,
            score: eng.score,
            isNewBest: eng.score > previousBest,
            previousBest,
            stageReached: eng.stageId,
            levelReached: eng.level,
            peakBpm: eng.peakBpm,
            bricksDestroyed: eng.bricksDestroyed,
            bestShockwaveChain: eng.bestChain,
            wrongKeyCount: eng.wrongKeyCount,
            survivalSeconds: Math.round(eng.survivalSeconds),
            threateningShortcuts: danger.threateningShortcuts,
          };

          eng.gameOverTimeout = window.setTimeout(() => {
            eng.finished = true;
            onComplete(summary);
          }, 480);
        }

        // Prune expired visual effects
        if (eng.shockwaves.length > 0) {
          eng.shockwaves = eng.shockwaves.filter((s) => nowMs - s.startedAt < s.durationMs + 40);
        }
        if (eng.impacts.length > 0) {
          eng.impacts = eng.impacts.filter((imp) => nowMs - imp.startedAt < imp.durationMs + 40);
        }
        if (eng.popups.length > 0) {
          eng.popups = eng.popups.filter((p) => nowMs - p.startedAt < 900);
        }
      }

      const stepInBeat = Math.max(0, eng.stepCount - 1) % 4;
      const beatPhase = Math.max(
        0,
        Math.min(1, (stepInBeat + eng.stepAccumulator / secondsPerStep) / 4)
      );
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (ctx) {
        renderArena(
          ctx,
          {
            layout: eng.layout,
            nowMs,
            beatPhase,
            bricks: eng.bricks,
            wallOffsetY: eng.wallOffsetY,
            os,
            emulateMacCmdOnWin,
            heldMods: heldModsRef.current,
            dangerRatio: eng.dangerRatio,
            crushed: eng.crushed,
            accentHex: pack.accentHex,
            accentRgb: pack.accentRgb,
            stageId: eng.stageId,
            skyProgress: eng.skyProgress,
            strikeGlowAt: eng.strikeGlowAt,
            shakeUntilMs: eng.shakeUntilMs,
            shockwaves: eng.shockwaves,
            impacts: eng.impacts,
            popups: eng.popups,
            particles: eng.particles,
            motes: eng.motes,
          },
          pausedRef.current ? 0 : dt
        );
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(engineRef.current.gameOverTimeout);
    };
  }, [emulateMacCmdOnWin, ensureSkySupply, onComplete, os, pack.accentHex, pack.accentRgb, pack.rootMidi, packId, previousBest, syncHud]);

  const modLabels =
    os === 'mac'
      ? [
          { key: 'ctrl', label: '⌃', active: heldMods.ctrl && !emulateMacCmdOnWin },
          { key: 'alt', label: '⌥', active: heldMods.alt },
          { key: 'shift', label: '⇧', active: heldMods.shift },
          {
            key: 'meta',
            label: '⌘',
            active: heldMods.meta || (emulateMacCmdOnWin && heldMods.ctrl),
          },
        ]
      : [
          { key: 'ctrl', label: 'Ctrl', active: heldMods.ctrl },
          { key: 'alt', label: 'Alt', active: heldMods.alt },
          { key: 'shift', label: 'Shift', active: heldMods.shift },
        ];

  return (
    <div className="flex h-[calc(100vh-3.25rem)] flex-col overflow-hidden bg-[#070A12]">
      {/* Dedicated Top Arena Score Bar (zero overlap with brick grid!) */}
      <div className="border-b border-slate-800/80 bg-[#0B101D]/95 px-4 py-2 sm:px-6">
        <div className="mx-auto grid max-w-6xl grid-cols-3 items-center gap-3">
          {/* Left: Pack & Live Stage Tempo */}
          <div className="flex items-center gap-2">
            <span
              className="h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: pack.accentHex, boxShadow: `0 0 8px ${pack.accentHex}` }}
            />
            <span className="whitespace-nowrap text-xs font-bold text-white sm:text-sm">
              {pack.name}
            </span>
            <span
              className={`whitespace-nowrap rounded-md border px-2 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                hud.stageId === 'hardcore'
                  ? 'border-rose-400/45 bg-rose-500/20 text-rose-300'
                  : hud.stageId === 'normal'
                    ? 'border-amber-400/35 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300'
              }`}
            >
              {hud.stageLabel} · {hud.bpm} BPM
              {hud.nextStageInSec !== null && (
                <span className="ml-1.5 opacity-80">→ {hud.nextStageInSec}s</span>
              )}
            </span>
          </div>

          {/* TOP-CENTER HERO SCORE */}
          <div className="flex items-center justify-center gap-2.5">
            <div className="flex flex-col items-center leading-none">
              <span className="font-mono text-[10px] font-bold uppercase tracking-[0.24em] text-slate-400">
                Score
              </span>
              <span
                key={hud.scoreBumpId}
                className="mt-0.5 font-mono text-2xl font-extrabold tracking-tight text-white tabular-nums drop-shadow-[0_0_16px_rgba(34,211,238,0.4)] sm:text-3xl"
              >
                {hud.score.toLocaleString()}
              </span>
            </div>
            {hud.streak >= 3 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                <Zap className="h-3 w-3" />
                {hud.streak}x
              </span>
            )}
          </div>

          {/* Right: Cleared count + Pause */}
          <div className="flex items-center justify-end gap-2.5">
            <div className="hidden rounded-lg border border-slate-800 bg-[#101726] px-2.5 py-1 font-mono text-xs font-semibold text-slate-200 sm:block">
              Cleared:{' '}
              <strong className="text-cyan-300 tabular-nums">{hud.bricksDestroyed}</strong>
            </div>
            <button
              type="button"
              onClick={togglePause}
              aria-label="Pause game"
              className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-700 bg-[#101726] text-slate-200 transition hover:border-slate-500 hover:text-white"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas Stage */}
      <div ref={containerRef} className="relative flex-1 overflow-hidden">
        <canvas ref={canvasRef} className="block h-full w-full" />

        {/* Pause Modal */}
        {paused && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070A12]/80 backdrop-blur-md">
            <div className="studio-card w-full max-w-xs rounded-2xl p-6 text-center">
              <div className="font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-cyan-300">
                Paused
              </div>
              <h2 className="mt-1 text-2xl font-bold text-white">{pack.name}</h2>
              <p className="mt-1 font-mono text-xs text-slate-300">
                Score {hud.score.toLocaleString()} · {hud.stageLabel} · {hud.bpm} BPM
              </p>

              <div className="mt-5 flex flex-col gap-2.5">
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
                  Restart
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Title Screen
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Slim Bottom Tactile Keystroke Bar */}
      <div className="border-t border-slate-800/80 bg-[#0B101D] px-4 py-2">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            <span className="mr-1 font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Hold
            </span>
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

          <div
            key={lastInput?.seq ?? 0}
            className={`flex items-center gap-2 rounded-xl border px-3 py-1 ${
              lastInput?.status === 'miss'
                ? 'animate-shake border-rose-500/50 bg-rose-500/10'
                : lastInput?.status === 'hit'
                  ? 'border-cyan-400/45 bg-cyan-500/10'
                  : 'border-slate-800 bg-[#101726]'
            }`}
          >
            {lastInput ? (
              <>
                <div className="flex items-center gap-1">
                  {lastInput.tokens.map((tok, i) => (
                    <Keycap
                      key={`${tok}-${i}`}
                      label={tok}
                      size="xs"
                      accent={lastInput.status === 'hit' ? 'emerald' : 'rose'}
                    />
                  ))}
                </div>
                <span
                  className={`font-mono text-xs font-semibold ${
                    lastInput.status === 'hit' ? 'text-cyan-200' : 'text-rose-300'
                  }`}
                >
                  {lastInput.detail}
                </span>
              </>
            ) : (
              <span className="font-mono text-xs text-slate-400">
                Type any shortcut brick on screen…
              </span>
            )}
          </div>

          <div className="hidden font-mono text-[11px] text-slate-400 sm:block">
            Best:{' '}
            <strong className="text-amber-300 tabular-nums">
              {Math.max(previousBest, hud.score).toLocaleString()}
            </strong>
          </div>
        </div>
      </div>
    </div>
  );
}
