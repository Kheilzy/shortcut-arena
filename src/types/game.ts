export type PlatformOS = 'win' | 'mac';

export type PackId = 'vscode' | 'figma' | 'productivity';

export type TempoId = 'chill' | 'flow' | 'turbo';

export type GameMode = 'arcade' | 'practice';

export type LaneIndex = 0 | 1 | 2 | 3;

export type Judgment = 'perfect' | 'good' | 'miss';

export type Grade = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';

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

export interface TempoConfig {
  id: TempoId;
  label: string;
  subtitle: string;
  bpm: number;
  noteCount: number;
  /** Seconds from top of highway to hit line */
  approachSeconds: number;
  /** Beats between consecutive notes (min/max) */
  beatSpacing: [number, number];
  /** Timing window multiplier (wider for chill, tighter for turbo) */
  windowScale: number;
  /** Max shortcut tier included */
  maxTier: 1 | 2 | 3;
  /** Base score per perfect hit */
  basePoints: number;
}

export interface ChartNote {
  uid: string;
  shortcut: ShortcutItem;
  lane: LaneIndex;
  /** Target hit time in seconds from track start (t = 0) */
  targetTime: number;
  beatNumber: number;
  status: 'pending' | 'hit' | 'missed';
  judgment?: Judgment;
  /** Signed timing error in ms (negative = early, positive = late) */
  deltaMs?: number;
}

export interface HitFeedback {
  id: number;
  lane: LaneIndex;
  judgment: Judgment | 'wrong';
  deltaMs: number;
  label: string;
  createdAt: number;
}

export interface ShortcutStat {
  shortcut: ShortcutItem;
  hits: number;
  perfects: number;
  misses: number;
  wrongAttempts: number;
}

export interface RunSummary {
  packId: PackId;
  tempoId: TempoId;
  os: PlatformOS;
  mode: GameMode;
  cleared: boolean;
  score: number;
  isNewBest: boolean;
  previousBest: number;
  accuracy: number;
  grade: Grade;
  maxCombo: number;
  perfectCount: number;
  goodCount: number;
  missCount: number;
  wrongKeyCount: number;
  avgDeltaMs: number;
  totalNotes: number;
  weakestShortcuts: ShortcutStat[];
  allStats: ShortcutStat[];
}

export interface PersonalBestRecord {
  bestScore: number;
  bestAccuracy: number;
  bestGrade: Grade;
  bestMaxCombo: number;
  runsCompleted: number;
  updatedAt: string;
}

export interface ArenaStorageData {
  records: Record<string, PersonalBestRecord>;
  totalRuns: number;
  totalNotesHit: number;
}

export interface HeldModifiers {
  ctrl: boolean;
  meta: boolean;
  alt: boolean;
  shift: boolean;
}
