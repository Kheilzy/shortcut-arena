import type {
  ArenaLayout,
  BrickEntity,
  DifficultyStage,
  LevelConfig,
  ShortcutItem,
  ShortcutPack,
} from '../types/game';

export const WALL_COLS = 5;
export const INITIAL_ROWS = 2; // Row 0 (5 bricks) + Row -1 (4 bricks) = 9 staggered bricks
export const BASE_BRICK_POINTS = 100;
export const CHAIN_BONUS_POINTS = 85;
export const CLEAN_SWEEP_BONUS = 500;
export const NORMAL_STAGE_AT_SEC = 50;
export const HARDCORE_STAGE_AT_SEC = 105;

export function getStageLabel(stage: DifficultyStage): 'EASY' | 'NORMAL' | 'HARDCORE' {
  if (stage === 'hardcore') return 'HARDCORE';
  if (stage === 'normal') return 'NORMAL';
  return 'EASY';
}

/**
 * Running-bond brick row counts:
 * Even rows (bottom row 0, -2, -4...) hold 5 full bricks;
 * Odd rows (-1, -3, -5...) hold 4 staggered bricks shifted by half a brick width.
 */
export function getRowBrickCount(gridRow: number): number {
  return Math.abs(gridRow) % 2 === 0 ? WALL_COLS : WALL_COLS - 1;
}

function getLogicalCenterCol(col: number, gridRow: number): number {
  return col + (getRowBrickCount(gridRow) === WALL_COLS - 1 ? 0.5 : 0);
}

/**
 * True when two bricks physically touch in the running-bond masonry wall:
 * - Same row: immediate left/right neighbors
 * - Adjacent rows: half-brick overlapping bricks directly resting on each other
 */
export function areBricksAdjacent(a: BrickEntity, b: BrickEntity): boolean {
  if (a.uid === b.uid) return false;
  const rowDiff = Math.abs(a.gridRow - b.gridRow);
  if (rowDiff === 0) {
    return Math.abs(a.col - b.col) === 1;
  }
  if (rowDiff === 1) {
    const ax = getLogicalCenterCol(a.col, a.gridRow);
    const bx = getLogicalCenterCol(b.col, b.gridRow);
    return Math.abs(ax - bx) <= 0.6;
  }
  return false;
}

/** Simple deterministic mulberry32 PRNG */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeArenaLayout(width: number, height: number): ArenaLayout {
  // Leave cozy study-room attic margins on left and right on wide screens
  const horizontalPad = Math.max(24, Math.min(110, width * 0.1));
  const playWidth = Math.min(width - horizontalPad * 2, 860);
  const playLeft = (width - playWidth) / 2;

  // Bricks touch directly edge-to-edge (zero gap — separated only by brick mortar outline!)
  const gap = 0;
  const brickWidth = playWidth / WALL_COLS;
  const brickHeight = Math.max(58, Math.min(72, Math.round(height * 0.105)));
  const rowPitch = brickHeight;

  const wallTopStartY = 10;
  const deskFloorY = Math.max(wallTopStartY + rowPitch * 3.2, height - 118);

  return {
    width,
    height,
    cols: WALL_COLS,
    playLeft,
    playWidth,
    gap,
    brickWidth,
    brickHeight,
    rowPitch,
    wallTopStartY,
    deskFloorY,
    programmerX: width / 2,
    programmerY: height - 56,
  };
}

export function getLevelConfig(survivalSeconds: number): LevelConfig {
  if (survivalSeconds < NORMAL_STAGE_AT_SEC) {
    return {
      level: 1,
      stageId: 'easy',
      stageLabel: 'EASY',
      bpm: 120,
      pitchShift: 0,
      stageStartSec: 0,
      nextStageAtSec: NORMAL_STAGE_AT_SEC,
      beatsPerStep: 4,
      stepRowFraction: 0.24,
      maxTier: survivalSeconds < 20 ? 1 : 2,
      minActiveBricks: 6,
      scoreMultiplier: 1,
    };
  }

  if (survivalSeconds < HARDCORE_STAGE_AT_SEC) {
    return {
      level: 2,
      stageId: 'normal',
      stageLabel: 'NORMAL',
      bpm: 136,
      pitchShift: 2,
      stageStartSec: NORMAL_STAGE_AT_SEC,
      nextStageAtSec: HARDCORE_STAGE_AT_SEC,
      beatsPerStep: 4,
      stepRowFraction: 0.4,
      maxTier: 3,
      minActiveBricks: 8,
      scoreMultiplier: 1.5,
    };
  }

  const overtimeSteps = Math.floor(Math.max(0, survivalSeconds - (HARDCORE_STAGE_AT_SEC + 30)) / 30);
  return {
    level: 3,
    stageId: 'hardcore',
    stageLabel: 'HARDCORE',
    bpm: 172,
    pitchShift: 5,
    stageStartSec: HARDCORE_STAGE_AT_SEC,
    nextStageAtSec: null,
    beatsPerStep: 4,
    stepRowFraction: Math.min(0.7, 0.54 + overtimeSteps * 0.03),
    maxTier: 3,
    minActiveBricks: 10,
    scoreMultiplier: 2.5,
  };
}

export function getBrickRect(
  brick: BrickEntity,
  wallOffsetY: number,
  layout: ArenaLayout
): { x: number; y: number; w: number; h: number; cx: number; cy: number; bottomY: number } {
  const isStaggeredRow = getRowBrickCount(brick.gridRow) === WALL_COLS - 1;
  const rowOffsetX = isStaggeredRow ? layout.brickWidth * 0.5 : 0;
  const x = layout.playLeft + rowOffsetX + brick.col * layout.brickWidth;
  const y = wallOffsetY + brick.gridRow * layout.rowPitch;
  return {
    x,
    y,
    w: layout.brickWidth,
    h: layout.brickHeight,
    cx: x + layout.brickWidth / 2,
    cy: y + layout.brickHeight / 2,
    bottomY: y + layout.brickHeight,
  };
}

export function spawnBrickRow(params: {
  pack: ShortcutPack;
  gridRow: number;
  maxTier: 1 | 2 | 3;
  existingActive: readonly BrickEntity[];
  rng: () => number;
  nextIdRef: { value: number };
  nowMs: number;
}): BrickEntity[] {
  const { pack, gridRow, maxTier, existingActive, rng, nextIdRef, nowMs } = params;
  const eligible = pack.shortcuts.filter((s) => s.tier <= maxTier);
  const pool = eligible.length > 0 ? eligible : pack.shortcuts;
  const rowCount = getRowBrickCount(gridRow);

  // Track active counts so clusters feel satisfying without flooding the whole wall
  const activeCounts = new Map<string, number>();
  const belowRowBricks: BrickEntity[] = [];
  for (const b of existingActive) {
    if (b.state === 'active') {
      activeCounts.set(b.shortcut.id, (activeCounts.get(b.shortcut.id) ?? 0) + 1);
      if (b.gridRow === gridRow + 1) {
        belowRowBricks.push(b);
      }
    }
  }

  const rowCounts = new Map<string, number>();
  const rowBricks: BrickEntity[] = [];

  // Allow satisfying connected clusters (up to 3 in one row, up to 5 active total on board)
  const canPick = (item: ShortcutItem) =>
    (rowCounts.get(item.id) ?? 0) < 3 && (activeCounts.get(item.id) ?? 0) < 5;

  for (let col = 0; col < rowCount; col++) {
    const myCenter = getLogicalCenterCol(col, gridRow);
    const touchingBelow = belowRowBricks
      .filter((b) => Math.abs(getLogicalCenterCol(b.col, b.gridRow) - myCenter) <= 0.6)
      .map((b) => b.shortcut)
      .filter(canPick);

    const leftShortcut = rowBricks.length > 0 ? rowBricks[rowBricks.length - 1].shortcut : null;
    const canContinueHorizontal = leftShortcut !== null && canPick(leftShortcut);

    const validPool = pool.filter(canPick);
    const roll = rng();
    let chosen: ShortcutItem;

    if (touchingBelow.length > 0 && roll < 0.38) {
      // Intentional vertical/diagonal stacked duplicate cluster for satisfying shockwave pops!
      chosen = touchingBelow[Math.floor(rng() * touchingBelow.length)];
    } else if (canContinueHorizontal && leftShortcut && roll < 0.72) {
      // Intentional horizontal paired/triple cluster on the same masonry row!
      chosen = leftShortcut;
    } else if (validPool.length > 0) {
      chosen = validPool[Math.floor(rng() * validPool.length)];
    } else {
      chosen = pool[Math.floor(rng() * pool.length)];
    }

    rowCounts.set(chosen.id, (rowCounts.get(chosen.id) ?? 0) + 1);
    activeCounts.set(chosen.id, (activeCounts.get(chosen.id) ?? 0) + 1);

    nextIdRef.value += 1;
    rowBricks.push({
      uid: `b-${nextIdRef.value}-${chosen.id}`,
      shortcut: chosen,
      col,
      gridRow,
      state: 'active',
      spawnedAtMs: nowMs,
    });
  }

  return rowBricks;
}

export function createInitialWall(
  pack: ShortcutPack,
  layout: ArenaLayout,
  seed: number = Date.now(),
  nowMs: number = 0
): {
  bricks: BrickEntity[];
  wallOffsetY: number;
  topGridRow: number;
  nextIdRef: { value: number };
  rng: () => number;
} {
  const rng = createRng(seed);
  const nextIdRef = { value: 0 };
  const bricks: BrickEntity[] = [];

  // Bottom row (gridRow = 0 -> 5 bricks), then upper staggered row (gridRow = -1 -> 4 bricks)
  for (let r = 0; r > -INITIAL_ROWS; r--) {
    const row = spawnBrickRow({
      pack,
      gridRow: r,
      maxTier: 1,
      existingActive: bricks,
      rng,
      nextIdRef,
      nowMs,
    });
    bricks.push(...row);
  }

  // Top row (-1) begins neatly at wallTopStartY; bottom row (0) sits flush right underneath it
  const wallOffsetY = layout.wallTopStartY + (INITIAL_ROWS - 1) * layout.rowPitch;

  return {
    bricks,
    wallOffsetY,
    topGridRow: -(INITIAL_ROWS - 1),
    nextIdRef,
    rng,
  };
}

export interface ShockwaveStrikeResult {
  hit: boolean;
  primary: BrickEntity | null;
  chained: BrickEntity[];
  allDestroyed: BrickEntity[];
  originX: number;
  originY: number;
  shockwaveRadius: number;
  pointsEarned: number;
}

/**
 * Resolves a programmer shockwave strike:
 * 1. Targets the lowest matching active brick (closest to the programmer's desk).
 * 2. Flood-fills across ALL touching/stacked bricks with the SAME shortcut (running-bond adjacency)
 *    so stacked or paired matching bricks shatter together in one satisfying chain reaction.
 * 3. Computes the programmer shockwave dome radius wide enough to visibly sweep over the cluster.
 */
export function resolveShortcutStrike(params: {
  bricks: readonly BrickEntity[];
  wallOffsetY: number;
  layout: ArenaLayout;
  levelConfig: LevelConfig;
  streak: number;
  doesMatch: (shortcut: ShortcutItem) => boolean;
}): ShockwaveStrikeResult {
  const { bricks, wallOffsetY, layout, levelConfig, doesMatch } = params;

  const matching = bricks
    .filter((b) => b.state === 'active' && doesMatch(b.shortcut))
    .map((brick) => ({
      brick,
      rect: getBrickRect(brick, wallOffsetY, layout),
    }));

  if (matching.length === 0) {
    return {
      hit: false,
      primary: null,
      chained: [],
      allDestroyed: [],
      originX: layout.programmerX,
      originY: layout.programmerY,
      shockwaveRadius: 0,
      pointsEarned: 0,
    };
  }

  // Primary target = lowest matching brick (highest bottomY = closest to programmer)
  matching.sort((a, b) => {
    if (b.rect.bottomY !== a.rect.bottomY) return b.rect.bottomY - a.rect.bottomY;
    return Math.abs(a.rect.cx - layout.programmerX) - Math.abs(b.rect.cx - layout.programmerX);
  });

  const primaryEntry = matching[0];
  const sameIdBricks = matching.filter(
    (entry) => entry.brick.shortcut.id === primaryEntry.brick.shortcut.id
  );

  // BFS flood-fill over physically touching/stacked identical bricks
  const visited = new Set<string>([primaryEntry.brick.uid]);
  const queue = [primaryEntry];
  const chainedEntries: typeof matching = [];

  while (queue.length > 0) {
    const current = queue.shift()!;
    for (const candidate of sameIdBricks) {
      if (visited.has(candidate.brick.uid)) continue;
      if (areBricksAdjacent(current.brick, candidate.brick)) {
        visited.add(candidate.brick.uid);
        chainedEntries.push(candidate);
        queue.push(candidate);
      }
    }
  }

  const destroyedEntries = [primaryEntry, ...chainedEntries];
  const chained = chainedEntries.map((e) => e.brick);
  const allDestroyed = destroyedEntries.map((e) => e.brick);

  // Compute dome radius from programmer origin so the thick upward wave sweeps cleanly past all hit bricks
  const waveOriginX = layout.programmerX;
  const waveOriginY = layout.deskFloorY + 12;
  let farthestDist = Math.max(layout.playWidth * 0.56, 300);
  for (const entry of destroyedEntries) {
    const dist = Math.hypot(entry.rect.cx - waveOriginX, entry.rect.cy - waveOriginY);
    farthestDist = Math.max(farthestDist, dist + 105);
  }

  const extraCount = chained.length;
  const rawPoints =
    allDestroyed.length * BASE_BRICK_POINTS + extraCount * extraCount * CHAIN_BONUS_POINTS;
  const pointsEarned = Math.round(rawPoints * levelConfig.scoreMultiplier);

  return {
    hit: true,
    primary: primaryEntry.brick,
    chained,
    allDestroyed,
    originX: primaryEntry.rect.cx,
    originY: primaryEntry.rect.cy,
    shockwaveRadius: Math.round(farthestDist),
    pointsEarned,
  };
}

export function evaluateWallDanger(
  bricks: readonly BrickEntity[],
  wallOffsetY: number,
  layout: ArenaLayout
): {
  lowestBottomY: number;
  dangerRatio: number;
  crushed: boolean;
  threateningShortcuts: ShortcutItem[];
} {
  const active = bricks.filter((b) => b.state === 'active');
  if (active.length === 0) {
    return {
      lowestBottomY: layout.wallTopStartY,
      dangerRatio: 0,
      crushed: false,
      threateningShortcuts: [],
    };
  }

  const positioned = active.map((brick) => ({
    brick,
    rect: getBrickRect(brick, wallOffsetY, layout),
  }));
  positioned.sort((a, b) => b.rect.bottomY - a.rect.bottomY);

  const lowestBottomY = positioned[0].rect.bottomY;
  const dangerZoneHeight = Math.max(160, layout.rowPitch * 2.7);
  const dangerStart = layout.deskFloorY - dangerZoneHeight;
  const dangerRatio = Math.max(
    0,
    Math.min(1, (lowestBottomY - dangerStart) / dangerZoneHeight)
  );

  const seenIds = new Set<string>();
  const threateningShortcuts: ShortcutItem[] = [];
  for (const entry of positioned) {
    if (!seenIds.has(entry.brick.shortcut.id)) {
      seenIds.add(entry.brick.shortcut.id);
      threateningShortcuts.push(entry.brick.shortcut);
      if (threateningShortcuts.length >= 5) break;
    }
  }

  return {
    lowestBottomY,
    dangerRatio,
    crushed: lowestBottomY >= layout.deskFloorY,
    threateningShortcuts,
  };
}
