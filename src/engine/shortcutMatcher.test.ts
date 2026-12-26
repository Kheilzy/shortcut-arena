import { describe, expect, it } from 'vitest';
import { PACKS } from '../data/packs';
import {
  formatComboString,
  formatEventTokens,
  isModifierOnlyCode,
  matchesCombo,
} from './shortcutMatcher';

describe('shortcutMatcher', () => {
  it('ignores modifier-only keydown events', () => {
    expect(isModifierOnlyCode('ControlLeft')).toBe(true);
    expect(isModifierOnlyCode('ShiftRight')).toBe(true);
    expect(isModifierOnlyCode('MetaLeft')).toBe(true);
    expect(isModifierOnlyCode('KeyP')).toBe(false);
  });

  it('matches exact Windows Ctrl+Shift+P Command Palette', () => {
    const cmdPalette = PACKS.vscode.shortcuts.find((s) => s.id === 'vsc-cmd-palette')!;
    const ok = matchesCombo(
      {
        code: 'KeyP',
        key: 'P',
        ctrlKey: true,
        shiftKey: true,
        altKey: false,
        metaKey: false,
      },
      cmdPalette.win,
      { os: 'win', emulateMacCmdOnWin: false }
    );
    expect(ok).toBe(true);

    const wrongMissingShift = matchesCombo(
      {
        code: 'KeyP',
        key: 'p',
        ctrlKey: true,
        shiftKey: false,
        altKey: false,
        metaKey: false,
      },
      cmdPalette.win,
      { os: 'win', emulateMacCmdOnWin: false }
    );
    expect(wrongMissingShift).toBe(false);
  });

  it('matches physical event.code for Shift+1 regardless of shifted symbol "!"', () => {
    const zoomFit = PACKS.figma.shortcuts.find((s) => s.id === 'fig-zoom-fit')!;
    expect(
      matchesCombo(
        {
          code: 'Digit1',
          key: '!',
          ctrlKey: false,
          shiftKey: true,
          altKey: false,
          metaKey: false,
        },
        zoomFit.win,
        { os: 'win', emulateMacCmdOnWin: false }
      )
    ).toBe(true);
  });

  it('supports Mac Cmd emulation via Ctrl on Windows keyboards while still accepting real Meta', () => {
    const quickOpen = PACKS.vscode.shortcuts.find((s) => s.id === 'vsc-quick-open')!;

    // Ctrl+P accepted in Mac mode when emulateMacCmdOnWin is true
    expect(
      matchesCombo(
        {
          code: 'KeyP',
          key: 'p',
          ctrlKey: true,
          shiftKey: false,
          altKey: false,
          metaKey: false,
        },
        quickOpen.mac,
        { os: 'mac', emulateMacCmdOnWin: true }
      )
    ).toBe(true);

    // Real Meta+P also accepted
    expect(
      matchesCombo(
        {
          code: 'KeyP',
          key: 'p',
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
          metaKey: true,
        },
        quickOpen.mac,
        { os: 'mac', emulateMacCmdOnWin: true }
      )
    ).toBe(true);

    // Ctrl+P rejected when emulation is disabled
    expect(
      matchesCombo(
        {
          code: 'KeyP',
          key: 'p',
          ctrlKey: true,
          shiftKey: false,
          altKey: false,
          metaKey: false,
        },
        quickOpen.mac,
        { os: 'mac', emulateMacCmdOnWin: false }
      )
    ).toBe(false);
  });

  it('formats Mac and Win combos cleanly', () => {
    const cmdPalette = PACKS.vscode.shortcuts.find((s) => s.id === 'vsc-cmd-palette')!;
    expect(formatComboString(cmdPalette.win, 'win')).toBe('Ctrl + Shift + P');
    expect(formatComboString(cmdPalette.mac, 'mac')).toBe('⇧ + ⌘ + P');
  });

  it('formats live keyboard event tokens accurately', () => {
    const tokens = formatEventTokens(
      {
        code: 'KeyK',
        key: 'k',
        ctrlKey: true,
        shiftKey: true,
        altKey: false,
        metaKey: false,
      },
      'mac',
      true
    );
    expect(tokens).toEqual(['⇧', '⌘', 'K']);
  });

  it('ensures every pack contains only distinct browser-safe bindings per OS', () => {
    const unsafeWinCombos = new Set([
      'ctrl:KeyW',
      'ctrl:KeyT',
      'ctrl:KeyN',
      'ctrl+shift:KeyT',
      'ctrl+shift:KeyN',
      'ctrl+shift:KeyI',
      'ctrl+shift:KeyJ',
      'ctrl+shift:KeyC',
    ]);

    for (const pack of Object.values(PACKS)) {
      const seenWin = new Set<string>();
      const seenMac = new Set<string>();

      for (const s of pack.shortcuts) {
        const winKey = [
          s.win.ctrl ? 'ctrl' : '',
          s.win.alt ? 'alt' : '',
          s.win.shift ? 'shift' : '',
          s.win.meta ? 'meta' : '',
        ]
          .filter(Boolean)
          .join('+') + `:${s.win.code}`;

        const macKey = [
          s.mac.ctrl ? 'ctrl' : '',
          s.mac.alt ? 'alt' : '',
          s.mac.shift ? 'shift' : '',
          s.mac.meta ? 'meta' : '',
        ]
          .filter(Boolean)
          .join('+') + `:${s.mac.code}`;

        expect(unsafeWinCombos.has(winKey)).toBe(false);
        expect(seenWin.has(winKey)).toBe(false);
        expect(seenMac.has(macKey)).toBe(false);
        seenWin.add(winKey);
        seenMac.add(macKey);
      }
    }
  });
});
