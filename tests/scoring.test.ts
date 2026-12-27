import { describe, expect, it } from 'vitest';
import {
  evaluateClearanceScenario,
  getScenarioMaxPoints,
} from '../src/core/scoring';
import sc01 from '../src/data/clearance/scenarios/01-senasa-pfi-vencido.json';
import sc02 from '../src/data/clearance/scenarios/02-canal-rojo-diferencia-bultos.json';
import sc03 from '../src/data/clearance/scenarios/03-carga-oculta-canal-rojo.json';
import sc04 from '../src/data/clearance/scenarios/04-precinto-vulnerado-paita.json';
import type { ClearanceScenario } from '../src/data/schemas/clearance';

const allScenarios: ClearanceScenario[] = [
  sc01 as ClearanceScenario,
  sc02 as ClearanceScenario,
  sc03 as ClearanceScenario,
  sc04 as ClearanceScenario,
];

describe('core/scoring', () => {
  it('scores 100% approved when selecting the best option on every step of all scenarios', () => {
    for (const sc of allScenarios) {
      const bestIds = sc.steps.map(
        (s) => s.options.find((o) => o.isBest)!.id,
      );
      const summary = evaluateClearanceScenario(sc, bestIds);

      expect(getScenarioMaxPoints(sc)).toBeGreaterThan(0);
      expect(summary.totalPoints).toBe(summary.maxPoints);
      expect(summary.percentage).toBe(100);
      expect(summary.criticalCount).toBe(0);
      expect(summary.verdict).toBe('approved');
      expect(summary.passed).toBe(true);
    }
  });

  it('flags critical verdict when any step triggers a critical incident', () => {
    const summary = evaluateClearanceScenario(sc03 as ClearanceScenario, [
      'contrabando',
      'partial-pickup',
    ]);

    expect(summary.totalPoints).toBe(10);
    expect(summary.maxPoints).toBe(20);
    expect(summary.percentage).toBe(50);
    expect(summary.criticalCount).toBe(1);
    expect(summary.verdict).toBe('critical');
    expect(summary.passed).toBe(false);
  });

  it('flags observed verdict on non-critical mistakes', () => {
    const summary = evaluateClearanceScenario(sc02 as ClearanceScenario, [
      'ignore-diff',
      'coord-inspect',
    ]);

    expect(summary.totalPoints).toBe(10);
    expect(summary.maxPoints).toBe(20);
    expect(summary.criticalCount).toBe(0);
    expect(summary.verdict).toBe('observed');
    expect(summary.passed).toBe(false);
  });
});
