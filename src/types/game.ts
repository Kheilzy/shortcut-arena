export type PlatformOS = 'win' | 'mac';

export type PackId = 'vscode' | 'figma' | 'productivity';

export type DifficultyStage = 'easy' | 'normal' | 'hardcore';

export type LaneIndex = 0 | 1 | 2 | 3;

export interface KeyCombo {
  /** Physical KeyboardEvent.code, e.g. 'KeyP', 'Digit1', 'Slash', 'ArrowUp', 'F2' */
  code: string;
  /** Human-readable main keycap label, e.g. 'P', '1', '/', '↑', 'F2' */
  keyLabel: string;
  ctrl?: boolean;
  meta?: boolean;
  alt?: boolean;
  shift?: boolean;
}

export interface ShortcutItem {
  id: string;
  packId: PackId;
  action: string;
  category: string;
  lane: LaneIndex;
  tier: 1 | 2 | 3;
  win: KeyCombo;
  mac: KeyCombo;
}

export interface ShortcutPack {
  id: PackId;
  name: string;
  tagline: string;
  description: string;
  accentHex: string;
  accentRgb: string;
  rootMidi: number;
  shortcuts: ShortcutItem[];
}

export interface LevelConfig {
  level: 1 | 2 | 3;
  stageId: DifficultyStage;
  stageLabel: 'EASY' | 'NORMAL' | 'HARDCORE';
  bpm: number;
  /** Semitone brightness/key lift as tempo ramps up across the 3 stages (0, +2, +5) */
  pitchShift: number;
  /** Seconds elapsed when this stage starts */
  stageStartSec: number;
  /** Seconds elapsed when the next stage begins (null on HARDCORE) */
  nextStageAtSec: number | null;
  /** Beats between each downward step of the brick wall */
  beatsPerStep: number;
  /** Fraction of a brick row height descended per step */
  stepRowFraction: number;
  /** Maximum shortcut tier unlocked at this moment */
  maxTier: 1 | 2 | 3;
  /** Minimum active bricks kept on screen before forcing an early fresh wave */
  minActiveBricks: number;
  /** Score multiplier for this stage */
  scoreMultiplier: number;
}

export interface BrickEntity {
  uid: string;
  shortcut: ShortcutItem;
  col: number;
  /** Logical row in the descending wall (0 = initial bottom row, negative = newer rows above) */
  gridRow: number;
  state: 'active' | 'destroyed';
  spawnedAtMs: number;
}

export interface ArenaLayout {
  width: number;
  height: number;
  cols: number;
  playLeft: number;
  playWidth: number;
  gap: number;
  brickWidth: number;
  brickHeight: number;
  rowPitch: number;
  wallTopStartY: number;
  deskFloorY: number;
  programmerX: number;
  programmerY: number;
}

export interface BrickRunSummary {
  packId: PackId;
  os: PlatformOS;
  score: number;
  isNewBest: boolean;
  previousBest: number;
  stageReached: DifficultyStage;
  levelReached: number;
  peakBpm: number;
  bricksDestroyed: number;
  bestShockwaveChain: number;
  wrongKeyCount: number;
  survivalSeconds: number;
  /** Bottom-most surviving shortcuts that reached the danger zone */
  threateningShortcuts: ShortcutItem[];
}

export interface PersonalBestRecord {
  bestScore: number;
  bestLevel: number;
  bestChain: number;
  runsCompleted: number;
  updatedAt: string;
}

export interface ArenaStorageData {
  records: Record<string, PersonalBestRecord>;
  totalRuns: number;
  totalBricksDestroyed: number;
}

export interface HeldModifiers {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}
