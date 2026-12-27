import type { ClearanceSummary, ClearanceVerdict } from '../core/scoring';

export const STORAGE_KEY = 'carlestrade-v2-progress';
export const STORAGE_SCHEMA = 1;

export interface IncotermProgressEntry {
  passed: boolean;
  attempts: number;
  lastCode: string;
  updatedAt: string;
}

export interface ValuationProgressEntry {
  passed: boolean;
  bestAccuracy: number;
  attempts: number;
  updatedAt: string;
}

export interface ClearanceProgressEntry {
  passed: boolean;
  bestPercentage: number;
  bestVerdict: ClearanceVerdict;
  criticalCount: number;
  attempts: number;
  updatedAt: string;
}

export interface ProgressStore {
  schemaVersion: number;
  streak: number;
  bestStreak: number;
  lastRoute: string | null;
  lastLabel: string | null;
  incoterms: Record<string, IncotermProgressEntry>;
  valuation: Record<string, ValuationProgressEntry>;
  clearance: Record<string, ClearanceProgressEntry>;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface OverallStats {
  incDone: number;
  incTotal: number;
  valDone: number;
  valTotal: number;
  clrDone: number;
  clrTotal: number;
  totalDone: number;
  totalItems: number;
  overallPct: number;
  streak: number;
  bestStreak: number;
}

export function createBlankProgress(): ProgressStore {
  return {
    schemaVersion: STORAGE_SCHEMA,
    streak: 0,
    bestStreak: 0,
    lastRoute: null,
    lastLabel: null,
    incoterms: {},
    valuation: {},
    clearance: {},
  };
}

export function migrateProgress(raw: unknown): ProgressStore {
  const blank = createBlankProgress();
  if (!raw || typeof raw !== 'object') return blank;
  const obj = raw as Partial<ProgressStore>;

  const streak =
    typeof obj.streak === 'number' && Number.isFinite(obj.streak) && obj.streak >= 0
      ? Math.floor(obj.streak)
      : 0;
  const bestStreak = Math.max(
    streak,
    typeof obj.bestStreak === 'number' &&
      Number.isFinite(obj.bestStreak) &&
      obj.bestStreak >= 0
      ? Math.floor(obj.bestStreak)
      : 0,
  );

  return {
    schemaVersion: STORAGE_SCHEMA,
    streak,
    bestStreak,
    lastRoute: typeof obj.lastRoute === 'string' ? obj.lastRoute : null,
    lastLabel: typeof obj.lastLabel === 'string' ? obj.lastLabel : null,
    incoterms:
      obj.incoterms && typeof obj.incoterms === 'object' ? { ...obj.incoterms } : {},
    valuation:
      obj.valuation && typeof obj.valuation === 'object' ? { ...obj.valuation } : {},
    clearance:
      obj.clearance && typeof obj.clearance === 'object' ? { ...obj.clearance } : {},
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function loadProgress(storage: StorageLike | null = getDefaultStorage()): ProgressStore {
  if (!storage) return createBlankProgress();
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return createBlankProgress();
    return migrateProgress(JSON.parse(raw));
  } catch {
    return createBlankProgress();
  }
}

export function saveProgress(
  store: ProgressStore,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private-mode errors gracefully
  }
}

function applyStreak(store: ProgressStore, passed: boolean): void {
  if (passed) {
    store.streak += 1;
    store.bestStreak = Math.max(store.bestStreak, store.streak);
  } else {
    store.streak = 0;
  }
}

const VERDICT_RANK: Record<ClearanceVerdict, number> = {
  critical: 0,
  observed: 1,
  approved: 2,
};

let cache: ProgressStore | null = null;

export function getProgress(): ProgressStore {
  if (!cache) {
    cache = loadProgress();
  }
  return cache;
}

export function setLastActivity(
  routeHash: string,
  label: string,
  storage: StorageLike | null = getDefaultStorage(),
): ProgressStore {
  const store = storage === getDefaultStorage() ? getProgress() : loadProgress(storage);
  store.lastRoute = routeHash;
  store.lastLabel = label;
  saveProgress(store, storage);
  return store;
}

export function recordIncotermAttempt(
  caseId: string,
  passed: boolean,
  chosenCode: string,
  storage: StorageLike | null = getDefaultStorage(),
): ProgressStore {
  const store = storage === getDefaultStorage() ? getProgress() : loadProgress(storage);
  const prev = store.incoterms[caseId];
  store.incoterms[caseId] = {
    passed: Boolean(prev?.passed || passed),
    attempts: (prev?.attempts ?? 0) + 1,
    lastCode: chosenCode,
    updatedAt: new Date().toISOString(),
  };
  applyStreak(store, passed);
  saveProgress(store, storage);
  return store;
}

export function recordValuationAttempt(
  exerciseId: string,
  passed: boolean,
  accuracy: number,
  storage: StorageLike | null = getDefaultStorage(),
): ProgressStore {
  const store = storage === getDefaultStorage() ? getProgress() : loadProgress(storage);
  const prev = store.valuation[exerciseId];
  store.valuation[exerciseId] = {
    passed: Boolean(prev?.passed || passed),
    bestAccuracy: Math.max(prev?.bestAccuracy ?? 0, accuracy),
    attempts: (prev?.attempts ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  applyStreak(store, passed);
  saveProgress(store, storage);
  return store;
}

export function recordClearanceAttempt(
  summary: ClearanceSummary,
  storage: StorageLike | null = getDefaultStorage(),
): ProgressStore {
  const store = storage === getDefaultStorage() ? getProgress() : loadProgress(storage);
  const prev = store.clearance[summary.scenarioId];
  const bestVerdict =
    prev && VERDICT_RANK[prev.bestVerdict] > VERDICT_RANK[summary.verdict]
      ? prev.bestVerdict
      : summary.verdict;

  store.clearance[summary.scenarioId] = {
    passed: Boolean(prev?.passed || summary.passed),
    bestPercentage: Math.max(prev?.bestPercentage ?? 0, summary.percentage),
    bestVerdict,
    criticalCount: prev
      ? Math.min(prev.criticalCount, summary.criticalCount)
      : summary.criticalCount,
    attempts: (prev?.attempts ?? 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  applyStreak(store, summary.passed);
  saveProgress(store, storage);
  return store;
}

export function resetProgress(
  storage: StorageLike | null = getDefaultStorage(),
): ProgressStore {
  const blank = createBlankProgress();
  if (storage === getDefaultStorage()) {
    cache = blank;
  }
  if (storage) {
    try {
      storage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
  return blank;
}

export function computeOverallStats(
  store: ProgressStore,
  totals: { incTotal: number; valTotal: number; clrTotal: number },
): OverallStats {
  const incDone = Object.values(store.incoterms).filter((e) => e.passed).length;
  const valDone = Object.values(store.valuation).filter((e) => e.passed).length;
  const clrDone = Object.values(store.clearance).filter((e) => e.passed).length;
  const totalDone = incDone + valDone + clrDone;
  const totalItems = totals.incTotal + totals.valTotal + totals.clrTotal;
  const overallPct =
    totalItems > 0 ? Math.round((totalDone / totalItems) * 100) : 0;

  return {
    incDone,
    incTotal: totals.incTotal,
    valDone,
    valTotal: totals.valTotal,
    clrDone,
    clrTotal: totals.clrTotal,
    totalDone,
    totalItems,
    overallPct,
    streak: store.streak,
    bestStreak: store.bestStreak,
  };
}
