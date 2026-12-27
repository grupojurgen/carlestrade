import { describe, expect, it } from 'vitest';
import {
  checkDemoField,
  checkLessonAnswer,
  evaluateDiagnostic,
  generateAcademyVariant,
} from '../src/core/academyEngine';
import { evaluateBankCase } from '../src/core/bankEngine';
import { academyRoutes } from '../src/data';

describe('core/academyEngine', () => {
  it('generates deterministic, solvable variants for all 6 routes and all branches', () => {
    for (const r of academyRoutes) {
      const seeds = r.id === 'inc' ? [1, 2, 3, 4, 5] : [1, 2, 3];
      for (const seed of seeds) {
        const v1 = generateAcademyVariant(r.id, seed);
        const v2 = generateAcademyVariant(r.id, seed);
        expect(v1).toEqual(v2);

        const draft = Object.fromEntries(
          v1.fields.map((f) => [f.key, String(f.expected)]),
        );
        const res = evaluateBankCase(v1, draft, v1.correct, {
          auditConfirmed: true,
          readCount: v1.annexes.length,
          hinted: false,
          helpLevel: 0,
          glossaryOpened: false,
          seconds: 30,
          mode: 'learn',
        });

        expect(res.ok, `Variant ${r.id} seed ${seed} should pass`).toBe(true);
        expect(res.accuracy).toBe(100);
      }
    }
  });

  it('validates all 30 micro-lessons and all 24 interactive demo fields against their expected answers', () => {
    let lessonCount = 0;
    let demoCount = 0;

    for (const r of academyRoutes) {
      for (const lesson of r.lessons) {
        lessonCount++;
        expect(
          checkLessonAnswer(lesson, String(lesson.answer)),
          `Lesson ${r.id}:${lesson.index}`,
        ).toBe(true);
      }
      for (const demo of r.demos) {
        demoCount++;
        expect(
          checkDemoField(demo.field, String(demo.field.expected)),
          `Demo ${r.id}:${demo.title}`,
        ).toBe(true);
      }
    }

    expect(lessonCount).toBe(30);
    expect(demoCount).toBe(24);
  });

  it('evaluates diagnostic items and recommends the first missed route', () => {
    const perfect = evaluateDiagnostic({ d1: '108', d2: '4000', d3: '50' });
    expect(perfect.correct).toBe(3);
    expect(perfect.recommendedRoute).toBe('inc');

    const missTax = evaluateDiagnostic({ d1: '108', d2: '4000', d3: '40' });
    expect(missTax.correct).toBe(2);
    expect(missTax.recommendedRoute).toBe('tax');
  });
});
