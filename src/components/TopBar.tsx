import { BookOpen, Keyboard, Volume2, VolumeX } from 'lucide-react';
import type { PlatformOS } from '../types/game';

interface TopBarProps {
  os: PlatformOS;
  onChangeOS: (os: PlatformOS) => void;
  emulateMacCmdOnWin: boolean;
  onToggleEmulateMac: () => void;
  muted: boolean;
  onToggleMute: () => void;
  showCheatSheetButton: boolean;
  onOpenCheatSheet: () => void;
  inGame: boolean;
  onClickLogo: () => void;
}

export function TopBar({
  os,
  onChangeOS,
  emulateMacCmdOnWin,
  onToggleEmulateMac,
  muted,
  onToggleMute,
  showCheatSheetButton,
  onOpenCheatSheet,
  inGame,
  onClickLogo,
}: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-800/80 bg-[#090B10]/85 backdrop-blur-md">
      <div className="mx-auto flex h-full max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={onClickLogo}
          className="group flex items-center gap-2.5 text-left focus:outline-none"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/40 bg-gradient-to-br from-cyan-500/20 to-violet-500/20 shadow-[0_0_16px_rgba(34,211,238,0.18)] transition group-hover:border-cyan-300/70">
            <Keyboard className="h-4 w-4 text-cyan-300" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-base font-bold tracking-tight text-slate-100">
              Shortcut Arena
            </span>
            <span className="hidden rounded border border-slate-700/80 bg-slate-900/90 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-cyan-300 sm:inline-block">
              Web Edition
            </span>
          </div>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {/* OS Profile Switcher */}
          <div
            className="flex items-center rounded-lg border border-slate-800 bg-[#111520] p-0.5"
            role="group"
            aria-label="Operating System Keymap"
          >
            <button
              type="button"
              disabled={inGame}
              onClick={() => onChangeOS('win')}
              className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${
                os === 'win'
                  ? 'bg-cyan-500/20 text-cyan-200 shadow-[0_0_10px_rgba(34,211,238,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              } ${inGame ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              Win
            </button>
            <button
              type="button"
              disabled={inGame}
              onClick={() => onChangeOS('mac')}
              className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition ${
                os === 'mac'
                  ? 'bg-violet-500/20 text-violet-200 shadow-[0_0_10px_rgba(167,139,250,0.2)]'
                  : 'text-slate-400 hover:text-slate-200'
              } ${inGame ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}
            >
              Mac ⌘
            </button>
          </div>

          {/* Smart Mac Cmd Emulation pill when in Mac mode */}
          {os === 'mac' && (
            <button
              type="button"
              onClick={onToggleEmulateMac}
              title="Allows pressing Ctrl on Windows keyboards to trigger Mac ⌘ shortcuts without opening the Start Menu"
              className={`hidden items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold transition md:inline-flex ${
                emulateMacCmdOnWin
                  ? 'border-violet-400/40 bg-violet-500/15 text-violet-200'
                  : 'border-slate-800 bg-[#111520] text-slate-400 hover:text-slate-200'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  emulateMacCmdOnWin ? 'bg-violet-400' : 'bg-slate-600'
                }`}
              />
              Ctrl → ⌘
            </button>
          )}

          {showCheatSheetButton && (
            <button
              type="button"
              onClick={onOpenCheatSheet}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-800 bg-[#111520] px-2.5 py-1.5 text-xs font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              <BookOpen className="h-3.5 w-3.5 text-cyan-300" />
              <span className="hidden sm:inline">Shortcuts</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-[#111520] text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            {muted ? (
              <VolumeX className="h-4 w-4 text-rose-400" />
            ) : (
              <Volume2 className="h-4 w-4 text-cyan-300" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
