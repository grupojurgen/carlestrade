import { describe, expect, it } from 'vitest';
import {
  evaluateStudioFields,
  isStageUnlocked,
} from '../src/core/studioEngine';
import { filterGlossaryTerms } from '../src/modules/glossary';
import { glossaryBaseTerms, studioData } from '../src/data';

describe('Bloque D · Studio DAM (6 etapas), Taller (3) y Glosario (181)', () => {
  it('evaluates all 6 stages of IMP-2026-001 to 100% with expected answers', () => {
    expect(studioData.stages).toHaveLength(6);
    for (const stage of studioData.stages) {
      const draft = Object.fromEntries(
        stage.fields.map((f) => [f.key, String(f.expected)]),
      );
      const res = evaluateStudioFields(stage.fields, draft);
      expect(res.allCorrect, `Stage ${stage.name}`).toBe(true);
      expect(res.accuracy).toBe(100);
    }
  });

  it('evaluates all 3 Workshop documents to 100% with expected answers', () => {
    expect(studioData.workshop).toHaveLength(3);
    for (const doc of studioData.workshop) {
      const draft = Object.fromEntries(
        doc.fields.map((f) => [f.key, String(f.expected)]),
      );
      const res = evaluateStudioFields(doc.fields, draft);
      expect(res.allCorrect, `Workshop ${doc.name}`).toBe(true);
      expect(res.accuracy).toBe(100);
    }
  });

  it('requires B/L V2 correction before unlocking Stage 2', () => {
    expect(isStageUnlocked(1, [0], false, false, new Set([0]))).toBe(false);
    expect(isStageUnlocked(1, [0], true, false, new Set([0]))).toBe(true);
    expect(isStageUnlocked(1, [], true, true, new Set([0]))).toBe(true);
  });

  it('searches 181 bilingual EN/ES glossary terms accurately', () => {
    expect(glossaryBaseTerms).toHaveLength(181);
    const byEn = filterGlossaryTerms(glossaryBaseTerms, {
      q: 'bill of lading',
      cat: 'all',
      source: 'all',
      letter: 'all',
    });
    expect(byEn.length).toBeGreaterThan(0);

    const byCat = filterGlossaryTerms(glossaryBaseTerms, {
      q: '',
      cat: 'Aduanas',
      source: 'base',
      letter: 'all',
    });
    expect(byCat.length).toBeGreaterThan(10);
  });
});
