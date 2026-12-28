import type {
  ArenaStorageData,
  BrickRunSummary,
  PackId,
  PersonalBestRecord,
  PlatformOS,
} from '../types/game';

const STORAGE_KEY = 'shortcut-arena:v2';

const EMPTY_STORAGE: ArenaStorageData = {
  records: {},
  totalRuns: 0,
  totalBricksDestroyed: 0,
};

export function makeRecordKey(packId: PackId, os: PlatformOS): string {
  return `${packId}:${os}`;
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
      totalBricksDestroyed:
        typeof parsed.totalBricksDestroyed === 'number' ? parsed.totalBricksDestroyed : 0,
    };
  } catch {
    return EMPTY_STORAGE;
  }
}

export function getPersonalBest(
  data: ArenaStorageData,
  packId: PackId,
  os: PlatformOS
): PersonalBestRecord | null {
  return data.records[makeRecordKey(packId, os)] ?? null;
}

export function saveRunToStorage(summary: BrickRunSummary): ArenaStorageData {
  const current = loadArenaStorage();
  const key = makeRecordKey(summary.packId, summary.os);
  const prev = current.records[key];

  const updatedRecords: Record<string, PersonalBestRecord> = {
    ...current.records,
    [key]: {
      bestScore: Math.max(prev?.bestScore ?? 0, summary.score),
      bestLevel: Math.max(prev?.bestLevel ?? 1, summary.levelReached),
      bestChain: Math.max(prev?.bestChain ?? 0, summary.bestShockwaveChain),
      runsCompleted: (prev?.runsCompleted ?? 0) + 1,
      updatedAt: new Date().toISOString(),
    },
  };

  const next: ArenaStorageData = {
    records: updatedRecords,
    totalRuns: current.totalRuns + 1,
    totalBricksDestroyed: current.totalBricksDestroyed + summary.bricksDestroyed,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore private browsing or storage quota errors
    }
  }

  return next;
}
