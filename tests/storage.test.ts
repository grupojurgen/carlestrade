import { describe, expect, it } from 'vitest';
import {
  computeOverallStats,
  loadProgress,
  recordClearanceAttempt,
  recordIncotermAttempt,
  recordValuationAttempt,
  resetProgress,
  setLastActivity,
  STORAGE_KEY,
  type StorageLike,
} from '../src/state/storage';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

describe('state/storage', () => {
  it('recovers gracefully from corrupted JSON in localStorage', () => {
    const mem = makeMemoryStorage();
    mem.setItem(STORAGE_KEY, '{broken json');
    const store = loadProgress(mem);
    expect(store.schemaVersion).toBe(1);
    expect(store.streak).toBe(0);
    expect(store.incoterms).toEqual({});
  });

  it('tracks streak, bestStreak, last activity and module completion', () => {
    const mem = makeMemoryStorage();

    setLastActivity('#/incoterms/01-fca-contenedor-terminal', 'Incoterms · FCA', mem);
    recordIncotermAttempt('01-fca-contenedor-terminal', true, 'FCA', mem);
    recordValuationAttempt('01-cfr-molde-art8', true, 100, mem);
    recordClearanceAttempt(
      {
        scenarioId: '02-canal-rojo-diferencia-bultos',
        steps: [],
        totalPoints: 20,
        maxPoints: 20,
        percentage: 100,
        bestCount: 2,
        totalSteps: 2,
        criticalCount: 0,
        verdict: 'approved',
        passed: true,
      },
      mem,
    );

    let store = loadProgress(mem);
    expect(store.streak).toBe(3);
    expect(store.bestStreak).toBe(3);
    expect(store.lastRoute).toBe('#/incoterms/01-fca-contenedor-terminal');

    // A failed attempt resets current streak but keeps bestStreak and previous passed status
    recordIncotermAttempt('01-fca-contenedor-terminal', false, 'FOB', mem);
    store = loadProgress(mem);
    expect(store.streak).toBe(0);
    expect(store.bestStreak).toBe(3);
    expect(store.incoterms['01-fca-contenedor-terminal'].passed).toBe(true);
    expect(store.incoterms['01-fca-contenedor-terminal'].attempts).toBe(2);

    const stats = computeOverallStats(store, {
      incTotal: 6,
      valTotal: 6,
      clrTotal: 4,
    });
    expect(stats.totalDone).toBe(3);
    expect(stats.totalItems).toBe(16);
    expect(stats.overallPct).toBe(19);

    resetProgress(mem);
    expect(loadProgress(mem).bestStreak).toBe(0);
  });
});
