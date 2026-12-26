import type {
  ChartNote,
  GameMode,
  Grade,
  Judgment,
  PackId,
  PlatformOS,
  RunSummary,
  ShortcutItem,
  ShortcutStat,
  TempoId,
} from '../types/game';

export const BASE_PERFECT_MS = 100;
export const BASE_GOOD_MS = 190;
export const BASE_MISMATCH_WINDOW_MS = 210;

export interface TimingWindows {
  perfectMs: number;
  goodMs: number;
  missAfterMs: number;
  mismatchWindowMs: number;
}

export function getTimingWindows(windowScale: number): TimingWindows {
  const perfectMs = Math.round(BASE_PERFECT_MS * windowScale);
  const goodMs = Math.round(BASE_GOOD_MS * windowScale);
  return {
    perfectMs,
    goodMs,
    missAfterMs: goodMs + 20,
    mismatchWindowMs: Math.round(BASE_MISMATCH_WINDOW_MS * windowScale),
  };
}

export function evaluateTiming(deltaMs: number, windowScale: number): Judgment | null {
  const abs = Math.abs(deltaMs);
  const windows = getTimingWindows(windowScale);
  if (abs <= windows.perfectMs) return 'perfect';
  if (abs <= windows.goodMs) return 'good';
  return null;
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 18) return 4;
  if (combo >= 10) return 3;
  if (combo >= 5) return 2;
  return 1;
}

export function calculateHitScore(
  judgment: Exclude<Judgment, 'miss'>,
  nextCombo: number,
  basePoints: number
): number {
  const multiplier = getComboMultiplier(nextCombo);
  const qualityFactor = judgment === 'perfect' ? 1 : 0.65;
  return Math.round(basePoints * qualityFactor * multiplier);
}

export function calculateAccuracy(
  perfectCount: number,
  goodCount: number,
  missCount: number
): number {
  const total = perfectCount + goodCount + missCount;
  if (total === 0) return 100;
  const weighted = perfectCount * 100 + goodCount * 70;
  return Math.round((weighted / total) * 10) / 10;
}

export function calculateGrade(
  accuracy: number,
  missCount: number,
  cleared: boolean
): Grade {
  if (!cleared) return 'D';
  if (accuracy >= 98 && missCount === 0) return 'S+';
  if (accuracy >= 92) return 'S';
  if (accuracy >= 84) return 'A';
  if (accuracy >= 72) return 'B';
  if (accuracy >= 58) return 'C';
  return 'D';
}

export type InputEvaluation =
  | { type: 'hit'; note: ChartNote; judgment: Exclude<Judgment, 'miss'>; deltaMs: number }
  | { type: 'wrong'; note: ChartNote; deltaMs: number }
  | { type: 'ignore' };

export function evaluateKeyInput(
  notes: readonly ChartNote[],
  currentTimeSeconds: number,
  windowScale: number,
  doesNoteMatch: (shortcut: ShortcutItem) => boolean
): InputEvaluation {
  const windows = getTimingWindows(windowScale);

  const inWindow: Array<{ note: ChartNote; deltaMs: number }> = [];
  for (const note of notes) {
    if (note.status !== 'pending') continue;
    const deltaMs = Math.round((currentTimeSeconds - note.targetTime) * 1000);
    if (deltaMs < -windows.mismatchWindowMs) {
      // Notes are sorted chronologically, so we can stop scanning early
      break;
    }
    if (Math.abs(deltaMs) <= windows.mismatchWindowMs) {
      inWindow.push({ note, deltaMs });
    }
  }

  if (inWindow.length === 0) {
    return { type: 'ignore' };
  }

  // First priority: earliest matching note within hittable Good/Perfect timing window
  for (const candidate of inWindow) {
    if (doesNoteMatch(candidate.note.shortcut)) {
      const judgment = evaluateTiming(candidate.deltaMs, windowScale);
      if (judgment === 'perfect' || judgment === 'good') {
        return {
          type: 'hit',
          note: candidate.note,
          judgment,
          deltaMs: candidate.deltaMs,
        };
      }
    }
  }

  // No matching note — report wrong key against the closest active note in window
  const closest = inWindow.reduce((best, item) =>
    Math.abs(item.deltaMs) < Math.abs(best.deltaMs) ? item : best
  );

  return {
    type: 'wrong',
    note: closest.note,
    deltaMs: closest.deltaMs,
  };
}

export interface BuildRunSummaryInput {
  packId: PackId;
  tempoId: TempoId;
  os: PlatformOS;
  mode: GameMode;
  cleared: boolean;
  score: number;
  previousBest: number;
  maxCombo: number;
  wrongKeyCount: number;
  wrongAttemptsByShortcut: ReadonlyMap<string, number>;
  notes: readonly ChartNote[];
}

export function buildRunSummary(input: BuildRunSummaryInput): RunSummary {
  let perfectCount = 0;
  let goodCount = 0;
  let missCount = 0;
  const hitDeltas: number[] = [];

  const statMap = new Map<string, ShortcutStat>();

  for (const note of input.notes) {
    const existing = statMap.get(note.shortcut.id) ?? {
      shortcut: note.shortcut,
      hits: 0,
      perfects: 0,
      misses: 0,
      wrongAttempts: input.wrongAttemptsByShortcut.get(note.shortcut.id) ?? 0,
    };

    if (note.status === 'hit') {
      existing.hits += 1;
      if (note.judgment === 'perfect') {
        perfectCount += 1;
        existing.perfects += 1;
      } else {
        goodCount += 1;
      }
      if (typeof note.deltaMs === 'number') {
        hitDeltas.push(note.deltaMs);
      }
    } else if (note.status === 'missed') {
      missCount += 1;
      existing.misses += 1;
    }

    statMap.set(note.shortcut.id, existing);
  }

  const accuracy = calculateAccuracy(perfectCount, goodCount, missCount);
  const grade = calculateGrade(accuracy, missCount, input.cleared);
  const avgDeltaMs =
    hitDeltas.length > 0
      ? Math.round(hitDeltas.reduce((sum, d) => sum + d, 0) / hitDeltas.length)
      : 0;

  const allStats = Array.from(statMap.values());
  const weakestShortcuts = allStats
    .filter((s) => s.misses > 0 || s.wrongAttempts > 0)
    .sort((a, b) => {
      const aPenalty = a.misses * 3 + a.wrongAttempts;
      const bPenalty = b.misses * 3 + b.wrongAttempts;
      return bPenalty - aPenalty;
    })
    .slice(0, 5);

  return {
    packId: input.packId,
    tempoId: input.tempoId,
    os: input.os,
    mode: input.mode,
    cleared: input.cleared,
    score: input.score,
    isNewBest: input.cleared && input.score > input.previousBest,
    previousBest: input.previousBest,
    accuracy,
    grade,
    maxCombo: input.maxCombo,
    perfectCount,
    goodCount,
    missCount,
    wrongKeyCount: input.wrongKeyCount,
    avgDeltaMs,
    totalNotes: input.notes.length,
    weakestShortcuts,
    allStats,
  };
}
