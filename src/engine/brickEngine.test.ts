import { describe, expect, it } from 'vitest';
import { PACKS } from '../data/packs';
import type { BrickEntity } from '../types/game';
import {
  computeArenaLayout,
  createInitialWall,
  evaluateWallDanger,
  getLevelConfig,
  resolveShortcutStrike,
} from './brickEngine';

describe('brickEngine', () => {
  it('spawns 10 initial bricks arranged as 2 stacked rows x 5 columns without flooding duplicates', () => {
    const layout = computeArenaLayout(1280, 720);
    const { bricks } = createInitialWall(PACKS.vscode, layout, 42, 0);

    expect(bricks).toHaveLength(10);
    expect(bricks.every((b) => b.state === 'active')).toBe(true);
    expect(bricks.filter((b) => b.gridRow === 0)).toHaveLength(5);
    expect(bricks.filter((b) => b.gridRow === -1)).toHaveLength(5);

    const counts = new Map<string, number>();
    for (const b of bricks) {
      counts.set(b.shortcut.id, (counts.get(b.shortcut.id) ?? 0) + 1);
    }
    for (const count of counts.values()) {
      expect(count).toBeLessThanOrEqual(3);
    }
  });

  it('destroys primary lowest matching brick plus duplicates inside shockwave radius, sparing far bricks', () => {
    const layout = computeArenaLayout(1280, 720);
    const shortcutA = PACKS.vscode.shortcuts[0]; // Quick Open
    const shortcutB = PACKS.vscode.shortcuts[1]; // Save

    const bricks: BrickEntity[] = [
      // Primary lowest target (col 2, row 0)
      { uid: 'b-primary', shortcut: shortcutA, col: 2, gridRow: 0, state: 'active', spawnedAtMs: 0 },
      // Adjacent duplicate inside shockwave radius (col 3, row -1)
      { uid: 'b-near', shortcut: shortcutA, col: 3, gridRow: -1, state: 'active', spawnedAtMs: 0 },
      // Far away duplicate outside shockwave radius (col 0, row -5)
      { uid: 'b-far', shortcut: shortcutA, col: 0, gridRow: -5, state: 'active', spawnedAtMs: 0 },
      // Different shortcut right next door (must NOT be hit)
      { uid: 'b-other', shortcut: shortcutB, col: 1, gridRow: 0, state: 'active', spawnedAtMs: 0 },
    ];

    const result = resolveShortcutStrike({
      bricks,
      wallOffsetY: 300,
      layout,
      levelConfig: getLevelConfig(0),
      streak: 0,
      doesMatch: (s) => s.id === shortcutA.id,
    });

    expect(result.hit).toBe(true);
    expect(result.primary?.uid).toBe('b-primary');
    expect(result.chained.map((b) => b.uid)).toEqual(['b-near']);
    expect(result.allDestroyed.map((b) => b.uid)).toEqual(['b-primary', 'b-near']);
    expect(result.pointsEarned).toBeGreaterThan(200);
  });

  it('escalates tempo BPM and unlocks higher shortcut tiers as bricks are destroyed', () => {
    const lvl1 = getLevelConfig(0);
    const lvl3 = getLevelConfig(30);
    const lvl5 = getLevelConfig(60);

    expect(lvl1.level).toBe(1);
    expect(lvl1.maxTier).toBe(1);
    expect(lvl3.bpm).toBeGreaterThan(lvl1.bpm);
    expect(lvl5.bpm).toBeGreaterThan(lvl3.bpm);
    expect(lvl5.maxTier).toBe(3);
  });

  it('detects danger proximity and desk-floor crush accurately', () => {
    const layout = computeArenaLayout(1280, 720);
    const { bricks, wallOffsetY } = createInitialWall(PACKS.figma, layout, 7, 0);

    const safeCheck = evaluateWallDanger(bricks, wallOffsetY, layout);
    expect(safeCheck.crushed).toBe(false);
    expect(safeCheck.dangerRatio).toBeLessThan(0.5);

    const crushedCheck = evaluateWallDanger(bricks, layout.deskFloorY + 10, layout);
    expect(crushedCheck.crushed).toBe(true);
    expect(crushedCheck.dangerRatio).toBe(1);
    expect(crushedCheck.threateningShortcuts.length).toBeGreaterThan(0);
  });
});
