import { describe, expect, it } from 'vitest';
import {
  calculateCustomsTaxes,
  evaluateValuationExercise,
  roundSunatInt,
} from '../src/core/valuation';
import ratesFile from '../src/data/valuation/rates.json';
import ex01 from '../src/data/valuation/exercises/01-cfr-molde-art8.json';
import ex06 from '../src/data/valuation/exercises/06-doble-facturacion-giro-paralelo.json';
import type {
  TaxRatesFile,
  ValuationExercise,
} from '../src/data/schemas/valuation';

const rates = ratesFile as TaxRatesFile;

describe('core/valuation', () => {
  it('applies SUNAT RECA-PG.03 half-up integer rounding per tax', () => {
    expect(roundSunatInt(10.49)).toBe(10);
    expect(roundSunatInt(10.5)).toBe(11);
    expect(roundSunatInt(2222.3652)).toBe(2222);
    expect(roundSunatInt(3475.981)).toBe(3476);
    expect(roundSunatInt(560.642)).toBe(561);
  });

  it('reproduces v1.4.0 reference case: USD 7,185.18 (RECA-PG.03 rounding + 3.5% perception)', () => {
    const res = calculateCustomsTaxes(
      {
        fob: 18764.35,
        freight: 1342.8,
        insurance: 96.17,
        adValoremRate: 11,
        taxYear: 2026,
        perceptionRate: 3.5,
        sunatRounding: true,
        roundPerceptionToInt: false,
      },
      rates,
    );

    expect(res.cif).toBe(20203.32);
    expect(res.adValorem).toBe(2222);
    expect(res.igv).toBe(3476);
    expect(res.ipm).toBe(561);
    expect(res.totalTaxes).toBe(6259);
    expect(res.perceptionBase).toBe(26462.32);
    expect(res.perception).toBe(926.18);
    expect(res.totalDisbursement).toBe(7185.18);
  });

  it('reproduces v1.4.0 reference case: USD 33,820 (ISC + antidumping + 10% perception)', () => {
    const res = calculateCustomsTaxes(
      {
        fob: 40000,
        freight: 3200,
        insurance: 300,
        adValoremRate: 6,
        iscRate: 20,
        antidumping: 5000,
        taxYear: 2026,
        perceptionRate: 10,
        sunatRounding: true,
        roundPerceptionToInt: true,
      },
      rates,
    );

    expect(res.cif).toBe(43500);
    expect(res.adValorem).toBe(2610);
    expect(res.isc).toBe(9222);
    expect(res.igv).toBe(8576);
    expect(res.ipm).toBe(1383);
    expect(res.totalTaxes).toBe(21791);
    expect(res.perceptionBase).toBe(70291);
    expect(res.perception).toBe(7029);
    expect(res.totalDisbursement).toBe(33820);
  });

  it('switches IGV/IPM composition across Ley 32387 years (2025, 2026, 2027)', () => {
    const base = {
      fob: 10000,
      freight: 0,
      insurance: 0,
      adValoremRate: 0,
      sunatRounding: false,
    };

    const y2025 = calculateCustomsTaxes({ ...base, taxYear: 2025 }, rates);
    const y2026 = calculateCustomsTaxes({ ...base, taxYear: 2026 }, rates);
    const y2027 = calculateCustomsTaxes({ ...base, taxYear: 2027 }, rates);

    expect([y2025.igv, y2025.ipm]).toEqual([1600, 200]);
    expect([y2026.igv, y2026.ipm]).toEqual([1550, 250]);
    expect([y2027.igv, y2027.ipm]).toEqual([1500, 300]);
  });

  it('evaluates exercises with tolerance and locates the first error step', () => {
    const good = evaluateValuationExercise(ex01 as ValuationExercise, {
      fob: '12000',
      freight: '1600',
      insurance: '120',
      adjust: '400',
      va: '14120',
    });
    expect(good.allCorrect).toBe(true);
    expect(good.accuracy).toBe(100);
    expect(good.firstErrorIndex).toBe(-1);

    const wrong = evaluateValuationExercise(ex01 as ValuationExercise, {
      fob: '13600',
      freight: '1600',
      insurance: '120',
      adjust: '0',
      va: '15320',
    });
    expect(wrong.allCorrect).toBe(false);
    expect(wrong.firstErrorIndex).toBe(0);
    expect(wrong.steps[0].delta).toBe(1600);
    expect(wrong.steps[4].delta).toBe(1200);
  });

  it('evaluates mixed number and select steps (exercise 06)', () => {
    const res = evaluateValuationExercise(ex06 as ValuationExercise, {
      va_real: '26600',
      evasion: '3762',
      riesgo: 'Defraudación de Rentas de Aduana (Ley 28008, art. 4)',
    });
    expect(res.allCorrect).toBe(true);
    expect(res.accuracy).toBe(100);
  });
});
