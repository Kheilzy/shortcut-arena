import { describe, expect, it } from 'vitest';
import { PACKS } from '../data/packs';
import type { ChartNote } from '../types/game';
import {
  buildRunSummary,
  calculateAccuracy,
  calculateGrade,
  calculateHitScore,
  evaluateKeyInput,
  evaluateTiming,
  getComboMultiplier,
} from './judge';

function makeNote(idx: number, targetTime: number): ChartNote {
  return {
    uid: `n-${idx}`,
    shortcut: PACKS.vscode.shortcuts[idx],
    lane: PACKS.vscode.shortcuts[idx].lane,
    targetTime,
    beatNumber: idx * 2,
    status: 'pending',
  };
}

describe('judge', () => {
  it('classifies perfect and good windows accurately', () => {
    expect(evaluateTiming(0, 1)).toBe('perfect');
    expect(evaluateTiming(-95, 1)).toBe('perfect');
    expect(evaluateTiming(140, 1)).toBe('good');
    expect(evaluateTiming(250, 1)).toBeNull();
  });

  it('scales combo multiplier across thresholds', () => {
    expect(getComboMultiplier(1)).toBe(1);
    expect(getComboMultiplier(5)).toBe(2);
    expect(getComboMultiplier(10)).toBe(3);
    expect(getComboMultiplier(18)).toBe(4);
    expect(calculateHitScore('perfect', 18, 150)).toBe(600);
  });

  it('hits matching note, reports wrong key inside active window, and ignores idle presses', () => {
    const notes = [makeNote(0, 2.0), makeNote(1, 4.0)];

    // Idle press way before first note -> ignore
    expect(evaluateKeyInput(notes, 0.5, 1, () => false)).toEqual({ type: 'ignore' });

    // Correct shortcut near targetTime -> hit
    const hit = evaluateKeyInput(notes, 2.04, 1, (s) => s.id === notes[0].shortcut.id);
    expect(hit.type).toBe('hit');
    if (hit.type === 'hit') {
      expect(hit.judgment).toBe('perfect');
      expect(hit.deltaMs).toBe(40);
    }

    // Wrong shortcut near targetTime -> wrong
    const wrong = evaluateKeyInput(notes, 1.98, 1, () => false);
    expect(wrong.type).toBe('wrong');
  });

  it('computes accuracy, grade, and weakest shortcuts in summary', () => {
    const n0 = makeNote(0, 2.0);
    n0.status = 'hit';
    n0.judgment = 'perfect';
    n0.deltaMs = -15;

    const n1 = makeNote(1, 4.0);
    n1.status = 'missed';
    n1.judgment = 'miss';

    const wrongMap = new Map<string, number>([[n1.shortcut.id, 2]]);
    const summary = buildRunSummary({
      packId: 'vscode',
      tempoId: 'flow',
      os: 'win',
      mode: 'arcade',
      cleared: true,
      score: 600,
      previousBest: 300,
      maxCombo: 1,
      wrongKeyCount: 2,
      wrongAttemptsByShortcut: wrongMap,
      notes: [n0, n1],
    });

    expect(summary.accuracy).toBe(50);
    expect(summary.isNewBest).toBe(true);
    expect(summary.weakestShortcuts[0].shortcut.id).toBe(n1.shortcut.id);
    expect(calculateAccuracy(9, 1, 0)).toBe(97);
    expect(calculateGrade(99, 0, true)).toBe('S+');
    expect(calculateGrade(95, 1, false)).toBe('D');
  });
});
