import { describe, expect, it } from 'vitest';
import { PACKS } from '../data/packs';
import type { BrickEntity } from '../types/game';
import {
  areBricksAdjacent,
  computeArenaLayout,
  createInitialWall,
  evaluateWallDanger,
  getBrickRect,
  getLevelConfig,
  resolveShortcutStrike,
} from './brickEngine';

describe('brickEngine', () => {
  it('spawns 9 initial staggered bricks arranged as 5 on bottom row and 4 shifted half-brick above with zero gap', () => {
    const layout = computeArenaLayout(1280, 720);
    expect(layout.gap).toBe(0);

    const { bricks, wallOffsetY } = createInitialWall(PACKS.vscode, layout, 42, 0);

    const bottomRow = bricks.filter((b) => b.gridRow === 0);
    const upperRow = bricks.filter((b) => b.gridRow === -1);

    expect(bricks).toHaveLength(9);
    expect(bottomRow).toHaveLength(5);
    expect(upperRow).toHaveLength(4);
    expect(bricks.every((b) => b.state === 'active')).toBe(true);

    // Upper row brick 0 must sit shifted by +0.5 brickWidth directly straddling bottom bricks 0 & 1
    const r0b0 = getBrickRect(bottomRow[0], wallOffsetY, layout);
    const r1b0 = getBrickRect(upperRow[0], wallOffsetY, layout);
    expect(r1b0.x).toBeCloseTo(r0b0.x + layout.brickWidth * 0.5, 4);
    expect(r1b0.bottomY).toBeCloseTo(r0b0.y, 4);
  });

  it('destroys primary lowest matching brick plus all stacked/connected matching bricks via shockwave flood-fill', () => {
    const layout = computeArenaLayout(1280, 720);
    const shortcutA = PACKS.vscode.shortcuts[0]; // Quick Open
    const shortcutB = PACKS.vscode.shortcuts[1]; // Save

    const bricks: BrickEntity[] = [
      // Primary lowest target (row 0 [5-row], col 2 -> center 2.0)
      { uid: 'b-primary', shortcut: shortcutA, col: 2, gridRow: 0, state: 'active', spawnedAtMs: 0 },
      // Stacked directly on top-right of primary (row -1 [4-row], col 2 -> center 2.5, touches 2.0!)
      { uid: 'b-stacked-1', shortcut: shortcutA, col: 2, gridRow: -1, state: 'active', spawnedAtMs: 0 },
      // Chain continues upward! (row -2 [5-row], col 3 -> center 3.0, touches 2.5!)
      { uid: 'b-stacked-2', shortcut: shortcutA, col: 3, gridRow: -2, state: 'active', spawnedAtMs: 0 },
      // Disconnected same shortcut on far left (row 0, col 0 -> does NOT touch col 2)
      { uid: 'b-disconnected', shortcut: shortcutA, col: 0, gridRow: 0, state: 'active', spawnedAtMs: 0 },
      // Touching neighbor with DIFFERENT shortcut (must NOT be hit)
      { uid: 'b-other', shortcut: shortcutB, col: 1, gridRow: 0, state: 'active', spawnedAtMs: 0 },
    ];

    expect(areBricksAdjacent(bricks[0], bricks[1])).toBe(true);
    expect(areBricksAdjacent(bricks[1], bricks[2])).toBe(true);
    expect(areBricksAdjacent(bricks[0], bricks[3])).toBe(false);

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
    expect(result.chained.map((b) => b.uid)).toEqual(['b-stacked-1', 'b-stacked-2']);
    expect(result.allDestroyed.map((b) => b.uid)).toEqual([
      'b-primary',
      'b-stacked-1',
      'b-stacked-2',
    ]);
    expect(result.pointsEarned).toBeGreaterThan(500);
  });

  it('progresses cleanly across EASY, NORMAL, and HARDCORE stages by elapsed time', () => {
    const easyStart = getLevelConfig(0);
    const easyMid = getLevelConfig(25);
    const normal = getLevelConfig(55);
    const hardcore = getLevelConfig(110);

    expect(easyStart.stageId).toBe('easy');
    expect(easyStart.bpm).toBe(120);
    expect(easyStart.maxTier).toBe(1);

    expect(easyMid.stageId).toBe('easy');
    expect(easyMid.bpm).toBe(120);
    expect(easyMid.maxTier).toBe(2);

    expect(normal.stageId).toBe('normal');
    expect(normal.bpm).toBe(136);
    expect(normal.maxTier).toBe(3);
    expect(normal.scoreMultiplier).toBeGreaterThan(easyStart.scoreMultiplier);

    expect(hardcore.stageId).toBe('hardcore');
    expect(hardcore.bpm).toBe(172);
    expect(hardcore.maxTier).toBe(3);
    expect(hardcore.scoreMultiplier).toBeGreaterThan(normal.scoreMultiplier);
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
