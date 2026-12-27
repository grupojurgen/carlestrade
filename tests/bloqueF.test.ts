import { describe, expect, it } from 'vitest';
import {
  buildBackupJson,
  buildItemsCsv,
  computeAchievements,
  computeCompetencyStats,
  computeMeritRank,
} from '../src/core/evidence';
import {
  appendImmutableAttempt,
  createBlankAppState,
  type StorageLike,
} from '../src/state/appState';

function mem(): StorageLike {
  const m = new Map<string, string>();
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => {
      m.set(k, v);
    },
    removeItem: (k) => {
      m.delete(k);
    },
  };
}

describe('Bloque F · Evidencias, Rango, Logros y Exportación CSV/JSON', () => {
  it('computes merit rank, 8 competency groups, and achievements accurately', () => {
    const store = mem();
    const s = createBlankAppState();
    s.prefs.participantId = 'T-01';

    for (const id of ['01', '02', '13']) {
      appendImmutableAttempt(
        s,
        'bank',
        {
          module: 'bank',
          id,
          area: 'Valoración',
          title: `Caso ${id}`,
          mode: 'pro',
          seconds: 50,
          read: 2,
          totalAnnex: 2,
          hinted: false,
          helpLevel: 0,
          glossaryOpened: false,
          auditConfirmed: true,
          engaged: true,
          accuracy: 100,
          ok: true,
          valid: true,
          action: 'send',
          critical: false,
          checks: [
            {
              key: 'va',
              label: 'Valor en aduana',
              actual: '=SUM(1,2)',
              expected: 100,
              ok: true,
              requiredAction: true,
            },
          ],
        },
        store,
      );
    }

    appendImmutableAttempt(
      s,
      'studio',
      {
        module: 'stage',
        id: 'IMP-2026-001-stage-1',
        area: 'Auditoría documental',
        title: 'DAM · Auditoría documental',
        mode: 'learn',
        seconds: 40,
        read: 1,
        totalAnnex: 1,
        hinted: false,
        helpLevel: 0,
        glossaryOpened: false,
        auditConfirmed: true,
        engaged: true,
        accuracy: 100,
        ok: true,
        valid: true,
        action: 'check',
        critical: false,
        checks: [],
      },
      store,
    );

    const rank = computeMeritRank(s);
    expect(rank.bank).toBe(3);
    expect(rank.bankTotal).toBe(20);
    expect(rank.dam).toBe(1);
    expect(rank.name).toBe('Asistente');

    const stats = computeCompetencyStats(s);
    expect(stats).toHaveLength(8);
    const val = stats.find((g) => g.group === 'Valoración aduanera')!;
    expect(val.n).toBe(3);
    expect(val.aut).toBe(3);
    expect(val.accredited).toBe(true);

    const achs = computeAchievements(s);
    expect(achs.find((a) => a.id === 'first')?.unlocked).toBe(true);
    expect(achs.find((a) => a.id === 'three')?.unlocked).toBe(true);

    const csv = buildItemsCsv(s);
    expect(csv.split('\n').length).toBeGreaterThanOrEqual(5);
    // Neutralizes CSV formula injection on =SUM(1,2)
    expect(csv).toContain("\"'=SUM(1,2)\"");

    const backup = JSON.parse(buildBackupJson(s));
    expect(backup.appVersion).toBe('2.0.0');
    expect(backup.state.bankHistory).toHaveLength(3);
  });
});
