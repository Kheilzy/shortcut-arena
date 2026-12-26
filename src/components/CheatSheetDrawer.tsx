import { ShieldCheck, X } from 'lucide-react';
import { LANE_THEMES } from '../data/packs';
import { getComboForOS } from '../engine/shortcutMatcher';
import type { PlatformOS, ShortcutPack } from '../types/game';
import { ShortcutBadges } from './Keycap';

interface CheatSheetDrawerProps {
  open: boolean;
  onClose: () => void;
  pack: ShortcutPack;
  os: PlatformOS;
  emulateMacCmdOnWin: boolean;
}

export function CheatSheetDrawer({
  open,
  onClose,
  pack,
  os,
  emulateMacCmdOnWin,
}: CheatSheetDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-800 bg-[#0D111A] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white">{pack.name} Shortcut Reference</h2>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold uppercase text-cyan-300">
                {os === 'mac' ? 'macOS' : 'Windows'}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              {pack.shortcuts.length} browser-safe shortcuts mapped across 4 highway lanes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close cheat sheet"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 transition hover:border-slate-600 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {os === 'mac' && emulateMacCmdOnWin && (
            <div className="flex items-start gap-2.5 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs text-violet-200">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-violet-300" />
              <span>
                <strong>Ctrl → ⌘ Emulation Active:</strong> On a Windows keyboard, press{' '}
                <code className="rounded bg-violet-950/80 px-1 py-0.5">Ctrl</code> wherever{' '}
                <code className="rounded bg-violet-950/80 px-1 py-0.5">⌘</code> is shown.
              </span>
            </div>
          )}

          {LANE_THEMES.map((lane) => {
            const items = pack.shortcuts.filter((s) => s.lane === lane.index);
            if (items.length === 0) return null;

            return (
              <section key={lane.index}>
                <div className="mb-2.5 flex items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: lane.hex, boxShadow: `0 0 10px ${lane.hex}` }}
                  />
                  <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-slate-300">
                    Lane {lane.index + 1} · {lane.name}
                  </h3>
                </div>

                <div className="space-y-1.5">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800/90 bg-[#121724] px-3.5 py-2.5"
                    >
                      <div>
                        <div className="text-sm font-medium text-slate-100">{item.action}</div>
                        <div className="mt-0.5 flex items-center gap-2 text-[11px] text-slate-400">
                          <span>{item.category}</span>
                          <span className="text-slate-600">•</span>
                          <span className="font-mono text-slate-500">Tier {item.tier}</span>
                        </div>
                      </div>
                      <ShortcutBadges
                        combo={getComboForOS(item, os)}
                        os={os}
                        lane={item.lane}
                        size="sm"
                      />
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
