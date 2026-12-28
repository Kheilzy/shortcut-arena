import { useEffect, useRef } from 'react';
import { BookOpen, Code2, Layers, Play, Trophy, Zap } from 'lucide-react';
import { PACKS, PACK_LIST } from '../data/packs';
import {
  createAmbientMotes,
  renderArena,
  type AmbientMote,
} from '../engine/arenaRenderer';
import { computeArenaLayout, createInitialWall } from '../engine/brickEngine';
import { getPersonalBest } from '../engine/storage';
import type { ArenaStorageData, PackId, PlatformOS } from '../types/game';

interface LobbyViewProps {
  selectedPack: PackId;
  onSelectPack: (packId: PackId) => void;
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

export function LobbyView({
  selectedPack,
  onSelectPack,
  os,
  emulateMacCmdOnWin,
  storage,
  onLaunch,
  onOpenCheatSheet,
}: LobbyViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pack = PACKS[selectedPack];
  const bestRecord = getPersonalBest(storage, selectedPack, os);

  // Press Enter anywhere on title screen to jump straight in
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const target = e.target as HTMLElement | null;
        if (target && target.tagName === 'BUTTON') return;
        e.preventDefault();
        onLaunch();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onLaunch]);

  // Live animated background preview (drifting bricks + typing programmer at bottom desk)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let width = 1200;
    let height = 700;
    let layout = computeArenaLayout(width, height);
    let wall = createInitialWall(pack, layout, 2026, performance.now());
    let motes: AmbientMote[] = createAmbientMotes(width, height, 30);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = Math.max(320, Math.floor(rect.width));
      height = Math.max(420, Math.floor(rect.height));
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout = computeArenaLayout(width, height);
      wall = createInitialWall(pack, layout, 2026, performance.now());
      motes = createAmbientMotes(width, height, 30);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let lastMs = performance.now();
    const startMs = lastMs;

    const frame = (nowMs: number) => {
      const dt = Math.min(0.05, Math.max(0, (nowMs - lastMs) / 1000));
      lastMs = nowMs;

      const elapsed = (nowMs - startMs) / 1000;
      const beatPhase = ((elapsed * 120) / 60) % 1;
      const gentleBob = Math.sin(elapsed * 0.9) * 14;

      const ctx = canvas.getContext('2d');
      if (ctx) {
        renderArena(
          ctx,
          {
            layout,
            nowMs,
            beatPhase,
            bricks: wall.bricks,
            wallOffsetY: wall.wallOffsetY + gentleBob,
            os,
            emulateMacCmdOnWin,
            heldMods: { ctrl: false, meta: false, alt: false, shift: false },
            dangerRatio: 0,
            crushed: false,
            accentHex: pack.accentHex,
            accentRgb: pack.accentRgb,
            stageId: 'easy',
            skyProgress: 0,
            strikeGlowAt: -1000,
            shakeUntilMs: 0,
            shockwaves: [],
            impacts: [],
            popups: [],
            particles: [],
            motes,
            previewMode: true,
          },
          dt
        );
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [emulateMacCmdOnWin, os, pack]);

  return (
    <main
      ref={containerRef}
      className="relative flex h-[calc(100vh-3.25rem)] w-full items-center justify-center overflow-hidden"
    >
      {/* Alive Animated Arena Backdrop */}
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 block h-full w-full" />

      {/* Radial vignette so center title controls pop sharply */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(8,11,18,0.82)_0%,rgba(8,11,18,0.45)_55%,rgba(8,11,18,0.22)_100%)]" />

      {/* Minimalist Centered Launch Panel — Zero Clutter */}
      <section className="relative z-10 mx-4 -mt-12 flex w-full max-w-md flex-col items-center rounded-3xl border border-slate-700/70 bg-[#0C111E]/90 px-7 py-8 text-center shadow-[0_24px_70px_-16px_rgba(0,0,0,0.85)] backdrop-blur-xl">
        <span
          className="mb-3 rounded-full border px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-[0.2em]"
          style={{
            borderColor: `rgba(${pack.accentRgb}, 0.45)`,
            backgroundColor: `rgba(${pack.accentRgb}, 0.12)`,
            color: pack.accentHex,
          }}
        >
          Shortcut Brick Defense
        </span>

        <h1 className="text-4xl font-bold tracking-tight text-white sm:text-5xl">
          SHORTCUT{' '}
          <span
            className="bg-clip-text text-transparent"
            style={{
              backgroundImage: `linear-gradient(135deg, #FFFFFF 0%, ${pack.accentHex} 100%)`,
            }}
          >
            ARENA
          </span>
        </h1>

        {/* Clean 3-Pack Pill Selector */}
        <div
          className="mt-7 grid w-full grid-cols-3 gap-2"
          role="radiogroup"
          aria-label="Select Shortcut Pack"
        >
          {PACK_LIST.map((item) => {
            const Icon = PACK_ICONS[item.id];
            const active = selectedPack === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelectPack(item.id)}
                style={
                  active
                    ? {
                        borderColor: item.accentHex,
                        backgroundColor: `rgba(${item.accentRgb}, 0.16)`,
                        boxShadow: `0 0 22px -8px rgba(${item.accentRgb}, 0.65)`,
                      }
                    : undefined
                }
                className={`flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border px-2 py-3 transition ${
                  active
                    ? 'text-white'
                    : 'border-slate-800 bg-[#111829]/80 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                <Icon
                  className="h-4 w-4"
                  style={{ color: active ? item.accentHex : '#94A3B8' }}
                />
                <span className="text-xs font-bold tracking-tight">{item.name}</span>
                <span className="font-mono text-[10px] text-slate-400">
                  {item.shortcuts.length} keys
                </span>
              </button>
            );
          })}
        </div>

        {/* Bold PLAY CTA */}
        <button
          type="button"
          onClick={onLaunch}
          style={{
            boxShadow: `0 0 32px -4px rgba(${pack.accentRgb}, 0.55)`,
          }}
          className="mt-6 flex w-full cursor-pointer items-center justify-center gap-2.5 rounded-2xl bg-gradient-to-r from-cyan-400 via-sky-400 to-violet-400 px-6 py-4 text-base font-extrabold tracking-wide text-slate-950 transition hover:brightness-110 active:translate-y-[1px]"
        >
          <Play className="h-5 w-5 fill-slate-950" />
          PLAY
          <span className="ml-1 rounded bg-slate-950/20 px-1.5 py-0.5 font-mono text-[11px] font-bold">
            Enter
          </span>
        </button>

        {/* Minimal Footer: High Score + Keys Drawer */}
        <div className="mt-4 flex w-full items-center justify-between px-1 text-xs text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            {bestRecord ? (
              <span>
                Best:{' '}
                <strong className="text-amber-300">
                  {bestRecord.bestScore.toLocaleString()}
                </strong>
              </span>
            ) : (
              <span className="text-slate-400">No record yet</span>
            )}
          </span>

          <button
            type="button"
            onClick={onOpenCheatSheet}
            className="inline-flex cursor-pointer items-center gap-1.5 font-mono font-semibold text-cyan-300 transition hover:text-cyan-200"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Keybinds
          </button>
        </div>
      </section>

      <footer className="pointer-events-none absolute inset-x-0 bottom-2.5 z-10 text-center font-mono text-[10px] tracking-wide text-slate-400/75">
        Original Procedural Web Audio &amp; Canvas · Educational shortcut trainer referencing VS Code &amp; Figma
      </footer>
    </main>
  );
}
