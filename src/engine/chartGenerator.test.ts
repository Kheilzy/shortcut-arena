import { describe, expect, it } from 'vitest';
import { PACKS, TEMPOS } from '../data/packs';
import { generateChart } from './chartGenerator';

describe('chartGenerator', () => {
  it('creates expected note count with strictly increasing target times', () => {
    const chart = generateChart(PACKS.vscode, TEMPOS.flow, 42);
    expect(chart.notes).toHaveLength(TEMPOS.flow.noteCount);

    for (let i = 1; i < chart.notes.length; i++) {
      expect(chart.notes[i].targetTime).toBeGreaterThan(chart.notes[i - 1].targetTime);
      expect(chart.notes[i].shortcut.id).not.toBe(chart.notes[i - 1].shortcut.id);
    }

    expect(chart.totalDuration).toBeGreaterThan(chart.notes[chart.notes.length - 1].targetTime);
  });

  it('respects maxTier restriction on Chill tempo', () => {
    const chart = generateChart(PACKS.figma, TEMPOS.chill, 99);
    for (const note of chart.notes) {
      expect(note.shortcut.tier).toBeLessThanOrEqual(TEMPOS.chill.maxTier);
    }
  });

  it('produces reproducible charts for the same seed', () => {
    const a = generateChart(PACKS.productivity, TEMPOS.turbo, 1337);
    const b = generateChart(PACKS.productivity, TEMPOS.turbo, 1337);
    expect(a.notes.map((n) => n.uid)).toEqual(b.notes.map((n) => n.uid));
    expect(a.notes.map((n) => n.targetTime)).toEqual(b.notes.map((n) => n.targetTime));
  });
});
