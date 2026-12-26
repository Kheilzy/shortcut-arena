import type {
  ArenaStorageData,
  Grade,
  PackId,
  PersonalBestRecord,
  PlatformOS,
  RunSummary,
  TempoId,
} from '../types/game';

const STORAGE_KEY = 'shortcut-arena:v1';

const GRADE_RANK: Record<Grade, number> = {
  'S+': 6,
  S: 5,
  A: 4,
  B: 3,
  C: 2,
  D: 1,
};

const EMPTY_STORAGE: ArenaStorageData = {
  records: {},
  totalRuns: 0,
  totalNotesHit: 0,
};

export function makeRecordKey(packId: PackId, tempoId: TempoId, os: PlatformOS): string {
  return `${packId}:${tempoId}:${os}`;
}

export function loadArenaStorage(): ArenaStorageData {
  if (typeof window === 'undefined') return EMPTY_STORAGE;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY_STORAGE;
    const parsed = JSON.parse(raw) as Partial<ArenaStorageData>;
    return {
      records: parsed.records ?? {},
      totalRuns: typeof parsed.totalRuns === 'number' ? parsed.totalRuns : 0,
      totalNotesHit: typeof parsed.totalNotesHit === 'number' ? parsed.totalNotesHit : 0,
    };
  } catch {
    return EMPTY_STORAGE;
  }
}

export function getPersonalBest(
  data: ArenaStorageData,
  packId: PackId,
  tempoId: TempoId,
  os: PlatformOS
): PersonalBestRecord | null {
  return data.records[makeRecordKey(packId, tempoId, os)] ?? null;
}

export function saveRunToStorage(summary: RunSummary): ArenaStorageData {
  const current = loadArenaStorage();
  const key = makeRecordKey(summary.packId, summary.tempoId, summary.os);
  const prev = current.records[key];

  const updatedRecords = { ...current.records };
  if (summary.cleared && summary.mode === 'arcade') {
    const bestGrade =
      prev && GRADE_RANK[prev.bestGrade] > GRADE_RANK[summary.grade]
        ? prev.bestGrade
        : summary.grade;

    updatedRecords[key] = {
      bestScore: Math.max(prev?.bestScore ?? 0, summary.score),
      bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, summary.accuracy),
      bestGrade,
      bestMaxCombo: Math.max(prev?.bestMaxCombo ?? 0, summary.maxCombo),
      runsCompleted: (prev?.runsCompleted ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    };
  }

  const next: ArenaStorageData = {
    records: updatedRecords,
    totalRuns: current.totalRuns + 1,
    totalNotesHit: current.totalNotesHit + summary.perfectCount + summary.goodCount,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota / private mode errors gracefully
    }
  }

  return next;
}
