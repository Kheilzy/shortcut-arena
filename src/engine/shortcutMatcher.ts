import type { KeyCombo, PlatformOS, ShortcutItem } from '../types/game';

export interface KeyEventLike {
  code: string;
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
}

export interface MatchOptions {
  os: PlatformOS;
  emulateMacCmdOnWin: boolean;
}

const MODIFIER_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'ShiftLeft',
  'ShiftRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight',
]);

export function isModifierOnlyCode(code: string): boolean {
  return MODIFIER_CODES.has(code);
}

export function detectDefaultOS(): PlatformOS {
  if (typeof navigator === 'undefined') return 'win';
  const nav = navigator as Navigator & {
    userAgentData?: { platform?: string };
  };
  const platform = (nav.userAgentData?.platform ?? navigator.platform ?? navigator.userAgent).toLowerCase();
  return platform.includes('mac') ? 'mac' : 'win';
}

export function getComboForOS(shortcut: ShortcutItem, os: PlatformOS): KeyCombo {
  return os === 'mac' ? shortcut.mac : shortcut.win;
}

export function normalizeCode(code: string): string {
  if (code === 'NumpadEnter') return 'Enter';
  return code;
}

export function matchesCombo(
  event: KeyEventLike,
  expected: KeyCombo,
  options: MatchOptions
): boolean {
  if (isModifierOnlyCode(event.code)) return false;

  if (normalizeCode(event.code) !== normalizeCode(expected.code)) {
    return false;
  }

  const needCtrl = Boolean(expected.ctrl);
  const needMeta = Boolean(expected.meta);
  const needAlt = Boolean(expected.alt);
  const needShift = Boolean(expected.shift);

  if (event.altKey !== needAlt || event.shiftKey !== needShift) {
    return false;
  }

  // On Windows keyboards practicing Mac mode, allow Ctrl to satisfy Mac ⌘ (Meta)
  // while still accepting a real Meta key if present.
  if (options.os === 'mac' && options.emulateMacCmdOnWin) {
    if (needMeta && !needCtrl) {
      return event.metaKey || event.ctrlKey;
    }
    if (needCtrl && !needMeta) {
      return event.ctrlKey && !event.metaKey;
    }
    if (needMeta && needCtrl) {
      return event.metaKey && event.ctrlKey;
    }
    return !event.ctrlKey && !event.metaKey;
  }

  return event.ctrlKey === needCtrl && event.metaKey === needMeta;
}

export function formatComboTokens(combo: KeyCombo, os: PlatformOS): string[] {
  const tokens: string[] = [];

  if (os === 'mac') {
    if (combo.ctrl) tokens.push('⌃');
    if (combo.alt) tokens.push('⌥');
    if (combo.shift) tokens.push('⇧');
    if (combo.meta) tokens.push('⌘');
  } else {
    if (combo.ctrl) tokens.push('Ctrl');
    if (combo.alt) tokens.push('Alt');
    if (combo.shift) tokens.push('Shift');
    if (combo.meta) tokens.push('Win');
  }

  tokens.push(combo.keyLabel);
  return tokens;
}

export function formatComboString(combo: KeyCombo, os: PlatformOS): string {
  return formatComboTokens(combo, os).join(' + ');
}

const CODE_TO_LABEL: Record<string, string> = {
  Slash: '/',
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  Space: 'Space',
  Backspace: '⌫',
  Tab: 'Tab',
  Escape: 'Esc',
  Minus: '-',
  Equal: '=',
  Comma: ',',
  Period: '.',
  Semicolon: ';',
  Quote: "'",
  Backslash: '\\',
};

export function codeToKeycapLabel(code: string, fallbackKey: string): string {
  if (CODE_TO_LABEL[code]) return CODE_TO_LABEL[code];
  if (code.startsWith('Key') && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith('Digit') && code.length === 6) {
    return code.slice(5);
  }
  if (/^F\d{1,2}$/.test(code)) {
    return code;
  }
  if (fallbackKey.length === 1) {
    return fallbackKey.toUpperCase();
  }
  return fallbackKey || code;
}

export function formatEventTokens(
  event: KeyEventLike,
  os: PlatformOS,
  emulateMacCmdOnWin: boolean
): string[] {
  const tokens: string[] = [];

  if (os === 'mac') {
    const showAsCmd = event.metaKey || (emulateMacCmdOnWin && event.ctrlKey);
    if (event.ctrlKey && !emulateMacCmdOnWin) tokens.push('⌃');
    if (event.altKey) tokens.push('⌥');
    if (event.shiftKey) tokens.push('⇧');
    if (showAsCmd) tokens.push('⌘');
  } else {
    if (event.ctrlKey) tokens.push('Ctrl');
    if (event.altKey) tokens.push('Alt');
    if (event.shiftKey) tokens.push('Shift');
    if (event.metaKey) tokens.push('Win');
  }

  if (!isModifierOnlyCode(event.code)) {
    const mainLabel =
      os === 'mac' && (event.code === 'Enter' || event.code === 'NumpadEnter')
        ? '↵'
        : codeToKeycapLabel(event.code, event.key);
    tokens.push(mainLabel);
  }

  return tokens;
}
