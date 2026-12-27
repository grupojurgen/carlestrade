import { describe, expect, it } from 'vitest';
import {
  buildChain,
  evaluateIncotermAnswer,
  getRuleByCode,
  groupRulesByFamily,
} from '../src/core/incoterms';
import rulesFile from '../src/data/incoterms/rules.json';
import case01 from '../src/data/incoterms/cases/01-fca-contenedor-terminal.json';
import case02 from '../src/data/incoterms/cases/02-cip-seguro-amplio-aereo.json';
import type { IncotermCase, IncotermRule } from '../src/data/schemas/incoterms';

const rules = rulesFile.rules as IncotermRule[];

describe('core/incoterms', () => {
  it('builds a valid logistic chain for all 11 Incoterms 2020 rules', () => {
    expect(rules).toHaveLength(11);

    for (const rule of rules) {
      const chain = buildChain(rule);
      const expectedLen = rule.code === 'FAS' ? 9 : 8;
      expect(chain).toHaveLength(expectedLen);

      const deliveries = chain.filter((s) => s.isDelivery);
      expect(deliveries).toHaveLength(1);
      expect(deliveries[0].riskLabel).toBe('Entrega / riesgo →');

      expect(chain.some((s) => s.customs === 'export')).toBe(true);
      expect(chain.some((s) => s.customs === 'import')).toBe(true);

      for (const seg of chain) {
        if (seg.risk === 'V') expect(seg.riskLabel).toBe('Riesgo: Vendedor');
        if (seg.risk === 'C') expect(seg.riskLabel).toBe('Riesgo: Comprador');
        if (seg.risk === 'N') expect(seg.riskLabel).toBe('No fija entrega');
      }
    }
  });

  it('groups the 11 rules into E (1), F (3), C (4) and D (3)', () => {
    const groups = groupRulesByFamily(rules);
    expect(groups.map((g) => `${g.group}:${g.rules.length}`)).toEqual([
      'E:1',
      'F:3',
      'C:4',
      'D:3',
    ]);
  });

  it('evaluates a correct answer accurately', () => {
    const res = evaluateIncotermAnswer(case01 as IncotermCase, 'FCA', rules);
    expect(res.isCorrect).toBe(true);
    expect(res.sameGroup).toBe(true);
    expect(res.modeMismatch).toBe(false);
    expect(res.correctRule.code).toBe('FCA');
  });

  it('flags maritime-only mismatch when choosing CIF for air cargo', () => {
    const res = evaluateIncotermAnswer(case02 as IncotermCase, 'CIF', rules);
    expect(res.isCorrect).toBe(false);
    expect(res.sameGroup).toBe(true);
    expect(res.modeMismatch).toBe(true);
  });

  it('assigns export/import customs ownership properly for EXW and DDP', () => {
    const exw = getRuleByCode(rules, 'EXW');
    const ddp = getRuleByCode(rules, 'DDP');
    expect(exw.customs).toMatchObject({ export: 'buyer', import: 'buyer' });
    expect(ddp.customs).toMatchObject({ export: 'seller', import: 'seller' });
  });
});
