import { describe, expect, it } from 'vitest';
import { canPerform } from '../src/core/permissions';
import {
  appendImmutableAttempt,
  createBlankAppState,
  loadAppState,
  ownRecords,
  type StorageLike,
} from '../src/state/appState';
import {
  academyRoutes,
  bankCases,
  bankMeta,
  glossaryBaseTerms,
  incotermRules,
  studioData,
  totalAcademyDemos,
  totalAcademyLessons,
} from '../src/data';

function makeMemoryStorage(): StorageLike {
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

describe('Bloque A · Migración completa v1.4.0 y permisos can()', () => {
  it('preserves 100% of v1.4.0 dataset counts in JSON files', () => {
    expect(bankCases).toHaveLength(20);
    expect(bankCases.map((c) => c.id)).toEqual([
      '01', '02', '03', '04', '05', '06', '07', '08', '09', '10',
      '11', '12', '13', '14', '15', '16', '17', '18', '19', '20',
    ]);
    expect(academyRoutes).toHaveLength(6);
    expect(totalAcademyLessons()).toBe(30);
    expect(totalAcademyDemos()).toBe(24);

    const perRoute = Object.fromEntries(
      academyRoutes.map((r) => [
        r.id,
        { lessons: r.lessons.length, demos: r.demos.length },
      ]),
    );
    expect(perRoute).toEqual({
      doc: { lessons: 5, demos: 4 },
      inc: { lessons: 4, demos: 4 },
      val: { lessons: 6, demos: 4 },
      clas: { lessons: 5, demos: 4 },
      tax: { lessons: 5, demos: 4 },
      log: { lessons: 5, demos: 4 },
    });

    expect(glossaryBaseTerms).toHaveLength(181);
    expect(incotermRules).toHaveLength(11);
    expect(studioData.stages).toHaveLength(6);
    expect(studioData.workshop).toHaveLength(3);
    expect(bankMeta.groups).toHaveLength(8);
    expect(bankMeta.meritRanks).toHaveLength(5);
  });

  it('enforces strict Research Mode isolation via canPerform()', () => {
    const normal = { researchMode: false };
    const research = { researchMode: true };

    const normalOnly = [
      'feedback',
      'learning',
      'practice',
      'repeat',
      'requireAudit',
      'glossary',
      'reset',
      'hints',
      'publication',
      'game',
    ] as const;

    for (const cap of normalOnly) {
      expect(canPerform(cap, normal)).toBe(true);
      expect(canPerform(cap, research)).toBe(false);
    }

    expect(canPerform('advanceOnResponse', normal)).toBe(false);
    expect(canPerform('advanceOnResponse', research)).toBe(true);
    expect(canPerform('unknownCapability', normal)).toBe(false);
    expect(canPerform('unknownCapability', research)).toBe(false);
  });

  it('keeps attempt history immutable and isolated by participantId', () => {
    const mem = makeMemoryStorage();
    const state = createBlankAppState();
    state.prefs.participantId = 'P-01';

    const first = appendImmutableAttempt(
      state,
      'bank',
      {
        module: 'bank',
        id: '01',
        area: 'Valoración',
        title: 'El precio que no era FOB',
        mode: 'learn',
        seconds: 45,
        read: 3,
        totalAnnex: 3,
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
        checks: [],
      },
      mem,
    );

    const second = appendImmutableAttempt(
      state,
      'bank',
      {
        module: 'bank',
        id: '01',
        area: 'Valoración',
        title: 'El precio que no era FOB',
        mode: 'pro',
        seconds: 30,
        read: 3,
        totalAnnex: 3,
        hinted: false,
        helpLevel: 0,
        glossaryOpened: false,
        auditConfirmed: true,
        engaged: true,
        accuracy: 80,
        ok: false,
        valid: true,
        action: 'send',
        critical: false,
        checks: [],
      },
      mem,
    );

    state.prefs.participantId = 'P-02';
    const otherParticipant = appendImmutableAttempt(
      state,
      'bank',
      {
        module: 'bank',
        id: '01',
        area: 'Valoración',
        title: 'El precio que no era FOB',
        mode: 'learn',
        seconds: 60,
        read: 3,
        totalAnnex: 3,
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
        checks: [],
      },
      mem,
    );

    expect(first.isFirstAttempt).toBe(true);
    expect(first.afterSolution).toBe(false);
    expect(second.isFirstAttempt).toBe(false);
    expect(second.afterSolution).toBe(true);
    expect(otherParticipant.isFirstAttempt).toBe(true);
    expect(otherParticipant.afterSolution).toBe(false);

    const reloaded = loadAppState(mem);
    expect(reloaded.bankHistory).toHaveLength(3);
    expect(ownRecords(reloaded.bankHistory, 'P-01')).toHaveLength(2);
    expect(ownRecords(reloaded.bankHistory, 'P-02')).toHaveLength(1);
  });
});
