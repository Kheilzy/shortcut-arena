import type { KeyCombo, PlatformOS } from '../types/game';
import { formatComboTokens } from '../engine/shortcutMatcher';

interface KeycapProps {
  label: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  accent?: 'neutral' | 'cyan' | 'violet' | 'amber' | 'emerald' | 'rose';
  pressed?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<KeycapProps['size']>, string> = {
  xs: 'min-w-[22px] h-5 px-1.5 text-[10px] rounded-md',
  sm: 'min-w-[26px] h-6 px-2 text-[11px] rounded-md',
  md: 'min-w-[32px] h-8 px-2.5 text-xs rounded-lg',
  lg: 'min-w-[40px] h-10 px-3.5 text-sm rounded-lg',
};

const ACCENT_CLASSES: Record<NonNullable<KeycapProps['accent']>, string> = {
  neutral: 'bg-[#1A2133] border-slate-600/60 text-slate-200',
  cyan: 'bg-cyan-500/20 border-cyan-400/70 text-cyan-100',
  violet: 'bg-violet-500/20 border-violet-400/70 text-violet-100',
  amber: 'bg-amber-500/20 border-amber-400/70 text-amber-100',
  emerald: 'bg-emerald-500/20 border-emerald-400/70 text-emerald-100',
  rose: 'bg-rose-500/20 border-rose-400/70 text-rose-100',
};

export function Keycap({
  label,
  size = 'sm',
  accent = 'neutral',
  pressed = false,
}: KeycapProps) {
  return (
    <kbd
      className={`inline-flex items-center justify-center border font-mono font-bold tracking-tight select-none ${SIZE_CLASSES[size]} ${ACCENT_CLASSES[accent]} ${pressed ? 'keycap-3d-pressed' : 'keycap-3d'}`}
    >
      {label}
    </kbd>
  );
}

const LANE_TO_ACCENT = ['cyan', 'violet', 'amber', 'emerald'] as const;

interface ShortcutBadgesProps {
  combo: KeyCombo;
  os: PlatformOS;
  lane?: 0 | 1 | 2 | 3;
  size?: 'xs' | 'sm' | 'md';
}

export function ShortcutBadges({ combo, os, lane, size = 'sm' }: ShortcutBadgesProps) {
  const tokens = formatComboTokens(combo, os);
  const mainAccent = typeof lane === 'number' ? LANE_TO_ACCENT[lane] : 'cyan';

  return (
    <span className="inline-flex items-center gap-1">
      {tokens.map((token, idx) => {
        const isMain = idx === tokens.length - 1;
        return (
          <span key={`${token}-${idx}`} className="inline-flex items-center gap-1">
            {idx > 0 && <span className="text-[10px] font-mono text-slate-500">+</span>}
            <Keycap label={token} size={size} accent={isMain ? mainAccent : 'neutral'} />
          </span>
        );
      })}
    </span>
  );
}
