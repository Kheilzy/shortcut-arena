import type { ChartNote, ShortcutItem, ShortcutPack, TempoConfig } from '../types/game';

export interface GeneratedChart {
  notes: ChartNote[];
  bpm: number;
  secondsPerBeat: number;
  leadInBeats: number;
  totalDuration: number;
}

/** Simple deterministic mulberry32 PRNG */
function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateChart(
  pack: ShortcutPack,
  tempo: TempoConfig,
  seed: number = Date.now()
): GeneratedChart {
  const rng = createRng(seed);
  const secondsPerBeat = 60 / tempo.bpm;
  const leadInBeats = 4; // 1 full 4/4 bar before first note hits

  const eligible = pack.shortcuts.filter((s) => s.tier <= tempo.maxTier);
  const tier1 = eligible.filter((s) => s.tier === 1);
  const tier1And2 = eligible.filter((s) => s.tier <= 2);

  const notes: ChartNote[] = [];
  let currentBeat = leadInBeats;
  let lastShortcutId = '';
  let lastLane = -1;

  // Track usage count so every shortcut in the pack gets fair coverage
  const usageCount = new Map<string, number>();
  for (const item of eligible) {
    usageCount.set(item.id, 0);
  }

  const pickShortcut = (progress: number): ShortcutItem => {
    let pool = eligible;
    if (progress < 0.25 && tier1.length >= 4) {
      pool = tier1;
    } else if (progress < 0.65 && tier1And2.length >= 6) {
      pool = tier1And2;
    }

    // Prefer items not just used and ideally from a different lane for rhythmic variety
    const withoutRepeat = pool.filter((s) => s.id !== lastShortcutId);
    const candidates = withoutRepeat.length > 0 ? withoutRepeat : pool;

    // Weight toward less-used items and fresh lanes
    const minUsage = Math.min(...candidates.map((c) => usageCount.get(c.id) ?? 0));
    const fresh = candidates.filter((c) => (usageCount.get(c.id) ?? 0) <= minUsage + 1);
    const differentLane = fresh.filter((c) => c.lane !== lastLane);

    const finalPool =
      differentLane.length > 0 && rng() < 0.8 ? differentLane : fresh.length > 0 ? fresh : candidates;

    const chosen = finalPool[Math.floor(rng() * finalPool.length)];
    usageCount.set(chosen.id, (usageCount.get(chosen.id) ?? 0) + 1);
    lastShortcutId = chosen.id;
    lastLane = chosen.lane;
    return chosen;
  };

  const [minStep, maxStep] = tempo.beatSpacing;

  for (let i = 0; i < tempo.noteCount; i++) {
    const progress = i / Math.max(1, tempo.noteCount - 1);
    const shortcut = pickShortcut(progress);

    notes.push({
      uid: `${pack.id}-${i}-${shortcut.id}`,
      shortcut,
      lane: shortcut.lane,
      targetTime: Number((currentBeat * secondsPerBeat).toFixed(4)),
      beatNumber: currentBeat,
      status: 'pending',
    });

    // Advance beat cleanly on musical half-beat/beat grid
    const span = maxStep - minStep;
    const rawStep =
      progress < 0.2
        ? maxStep
        : progress > 0.78
          ? minStep
          : minStep + (rng() < 0.55 ? 0 : span);

    // Give complex 3-key shortcuts an extra 0.5 beat breathing room so it feels fair & musical
    const modifierCount =
      Number(Boolean(shortcut.win.ctrl)) +
      Number(Boolean(shortcut.win.alt)) +
      Number(Boolean(shortcut.win.shift)) +
      Number(Boolean(shortcut.win.meta));
    const breathingBonus = modifierCount >= 2 && tempo.id !== 'turbo' ? 0.5 : 0;

    currentBeat += rawStep + breathingBonus;
  }

  const lastTargetTime = notes[notes.length - 1]?.targetTime ?? leadInBeats * secondsPerBeat;
  const totalDuration = Number((lastTargetTime + 2.0).toFixed(4));

  return {
    notes,
    bpm: tempo.bpm,
    secondsPerBeat,
    leadInBeats,
    totalDuration,
  };
}
