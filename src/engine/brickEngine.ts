import type {
  ArenaLayout,
  BrickEntity,
  LevelConfig,
  ShortcutItem,
  ShortcutPack,
} from '../types/game';

export const WALL_COLS = 5;
export const INITIAL_ROWS = 2; // 2 rows x 5 cols = 10 initial bricks
export const BASE_BRICK_POINTS = 100;
export const CHAIN_BONUS_POINTS = 75;
export const CLEAN_SWEEP_BONUS = 500;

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
  const horizontalPad = Math.max(16, Math.min(48, width * 0.04));
  const playWidth = Math.min(width - horizontalPad * 2, 890);
  const playLeft = (width - playWidth) / 2;
  const gap = playWidth < 600 ? 6 : 10;
  const brickWidth = (playWidth - gap * (WALL_COLS - 1)) / WALL_COLS;
  const brickHeight = Math.max(58, Math.min(72, Math.round(height * 0.105)));
  const rowPitch = brickHeight + gap;

  const wallTopStartY = 14;
  const deskFloorY = Math.max(wallTopStartY + rowPitch * 3.2, height - 114);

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

export function getLevelConfig(bricksDestroyed: number): LevelConfig {
  if (bricksDestroyed < 10) {
    return {
      level: 1,
      bpm: 74,
      beatsPerStep: 4,
      stepRowFraction: 0.42,
      maxTier: 1,
      minActiveBricks: 5,
      scoreMultiplier: 1,
    };
  }
  if (bricksDestroyed < 22) {
    return {
      level: 2,
      bpm: 84,
      beatsPerStep: 4,
      stepRowFraction: 0.48,
      maxTier: 2,
      minActiveBricks: 6,
      scoreMultiplier: 1.25,
    };
  }
  if (bricksDestroyed < 36) {
    return {
      level: 3,
      bpm: 96,
      beatsPerStep: 3,
      stepRowFraction: 0.5,
      maxTier: 2,
      minActiveBricks: 7,
      scoreMultiplier: 1.5,
    };
  }
  if (bricksDestroyed < 54) {
    return {
      level: 4,
      bpm: 108,
      beatsPerStep: 3,
      stepRowFraction: 0.55,
      maxTier: 3,
      minActiveBricks: 8,
      scoreMultiplier: 1.8,
    };
  }
  if (bricksDestroyed < 76) {
    return {
      level: 5,
      bpm: 120,
      beatsPerStep: 2,
      stepRowFraction: 0.48,
      maxTier: 3,
      minActiveBricks: 9,
      scoreMultiplier: 2.2,
    };
  }

  const extraLevels = Math.floor((bricksDestroyed - 76) / 24);
  const level = 6 + extraLevels;
  return {
    level,
    bpm: Math.min(148, 130 + extraLevels * 6),
    beatsPerStep: 2,
    stepRowFraction: Math.min(0.62, 0.52 + extraLevels * 0.03),
    maxTier: 3,
    minActiveBricks: 10,
    scoreMultiplier: Number((2.5 + extraLevels * 0.35).toFixed(2)),
  };
}

export function getBrickRect(
  brick: BrickEntity,
  wallOffsetY: number,
  layout: ArenaLayout
): { x: number; y: number; w: number; h: number; cx: number; cy: number; bottomY: number } {
  const x = layout.playLeft + brick.col * (layout.brickWidth + layout.gap);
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

  // Count currently active shortcuts on board so no single shortcut floods the wall
  const activeCounts = new Map<string, number>();
  for (const b of existingActive) {
    if (b.state === 'active') {
      activeCounts.set(b.shortcut.id, (activeCounts.get(b.shortcut.id) ?? 0) + 1);
    }
  }

  // Nearby active shortcuts (from the row directly underneath) for intentional shockwave clusters
  const neighborShortcuts = existingActive
    .filter((b) => b.state === 'active' && b.gridRow === gridRow + 1)
    .map((b) => b.shortcut);

  const rowCounts = new Map<string, number>();
  const rowBricks: BrickEntity[] = [];

  const canPick = (item: ShortcutItem) =>
    (rowCounts.get(item.id) ?? 0) < 2 && (activeCounts.get(item.id) ?? 0) < 3;

  for (let col = 0; col < WALL_COLS; col++) {
    let chosen: ShortcutItem;

    // 32% intentional duplicate clustering bias (capped at <=2/row & <=3 total on board)
    const clusterPool: ShortcutItem[] = [];
    if (rowBricks.length > 0) {
      clusterPool.push(rowBricks[rowBricks.length - 1].shortcut);
    }
    if (neighborShortcuts.length > 0) {
      clusterPool.push(...neighborShortcuts);
    }
    const validClusters = clusterPool.filter(canPick);
    const validPool = pool.filter(canPick);

    if (validClusters.length > 0 && rng() < 0.32) {
      chosen = validClusters[Math.floor(rng() * validClusters.length)];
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

  // Build bottom row (gridRow = 0) first, then upper row (gridRow = -1) -> 10 bricks total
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

  // Position so top row (-1) starts cleanly at wallTopStartY and bottom row (0) sits right below it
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

export function getShockwaveRadius(layout: ArenaLayout, streak: number): number {
  const streakBoost = Math.min(0.45, streak * 0.04);
  return Math.round(layout.brickWidth * (2.15 + streakBoost));
}

export function resolveShortcutStrike(params: {
  bricks: readonly BrickEntity[];
  wallOffsetY: number;
  layout: ArenaLayout;
  levelConfig: LevelConfig;
  streak: number;
  doesMatch: (shortcut: ShortcutItem) => boolean;
}): ShockwaveStrikeResult {
  const { bricks, wallOffsetY, layout, levelConfig, streak, doesMatch } = params;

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

  // Primary target = lowest matching brick (highest bottomY = closest to programmer!)
  matching.sort((a, b) => {
    if (b.rect.bottomY !== a.rect.bottomY) return b.rect.bottomY - a.rect.bottomY;
    return Math.abs(a.rect.cx - layout.programmerX) - Math.abs(b.rect.cx - layout.programmerX);
  });

  const primaryEntry = matching[0];
  const shockwaveRadius = getShockwaveRadius(layout, streak);

  const chained: BrickEntity[] = [];
  for (let i = 1; i < matching.length; i++) {
    const candidate = matching[i];
    const dx = candidate.rect.cx - primaryEntry.rect.cx;
    const dy = candidate.rect.cy - primaryEntry.rect.cy;
    const dist = Math.hypot(dx, dy);
    if (dist <= shockwaveRadius) {
      chained.push(candidate.brick);
    }
  }

  const allDestroyed = [primaryEntry.brick, ...chained];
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
    shockwaveRadius,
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

  // Deduplicate bottom-most threatening shortcuts for post-run review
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
