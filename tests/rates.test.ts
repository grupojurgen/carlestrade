import { describe, expect, it } from 'vitest';
import {
  currentRates,
  defaultTaxYear,
  formatNumberingDate,
  ratesFor,
  ratesLabel,
  yearOf,
} from '../src/core/rates';
import { useLegacyStimuli } from '../src/core/stimuli';
import { RESEARCH_USES_LEGACY_STIMULI } from '../src/core/stimuliConfig';
import { BankCaseSchema } from '../src/data/schemas/bank';
import ratesFile from '../src/data/valuation/rates.json';
import case05 from '../src/data/bank/cases/05.json';
import case17 from '../src/data/bank/cases/17.json';

describe('Paso 0 · ratesFor(fechaNumeracion)', () => {
  it('2026 = IGV 15.5% + IPM 2.5%', () => {
    for (const d of ['2026-01-01', '2026-12-31', '10/12/2026', '2026', 2026]) {
      const r = ratesFor(d);
      expect([r.igv, r.ipm, r.combined, r.verified]).toEqual([15.5, 2.5, 18, true]);
    }
    expect(ratesFor(new Date(2026, 11, 31)).igv).toBe(15.5);
  });

  it('2027 = IGV 15% + IPM 3% (Ley 32387), incluido el 1 de enero', () => {
    for (const d of [new Date(2027, 0, 1), '2027-01-01', '01/01/2027', 2027]) {
      const r = ratesFor(d);
      expect([r.igv, r.ipm, r.combined, r.verified]).toEqual([15, 3, 18, true]);
    }
    expect(ratesLabel(ratesFor('2027'))).toBe('IGV 15% + IPM 3%');
  });

  it('los años fuera de la tabla no se inventan: año más cercano + verified=false', () => {
    const late = ratesFor('2031-05-01');
    expect(late.year).toBe(2029);
    expect(late.requestedYear).toBe(2031);
    expect(late.verified).toBe(false);
    const early = ratesFor(2024);
    expect(early.year).toBe(2025);
    expect(early.verified).toBe(false);
  });

  it('una entrada ilegible nunca pasa como verificada', () => {
    const r = ratesFor('no-es-fecha');
    expect(r.requestedYear).toBeNull();
    expect(r.verified).toBe(false);
    expect(yearOf(new Date('x'))).toBeNull();
  });

  it('todas las filas de rates.json suman la tasa conjunta declarada', () => {
    for (const [y, r] of Object.entries(ratesFile.years)) {
      expect(r.igv + r.ipm, `año ${y}`).toBe(r.combined);
      expect(ratesFor(y).verified).toBe(true);
    }
  });

  it('currentRates y defaultTaxYear usan la fecha que se les inyecta', () => {
    expect(currentRates(new Date(2026, 5, 1)).igv).toBe(15.5);
    expect(currentRates(new Date(2027, 5, 1)).igv).toBe(15);
    expect(defaultTaxYear(new Date(2028, 0, 1))).toBe(2028);
  });

  it('formatNumberingDate', () => {
    expect(formatNumberingDate('2026-12-10')).toBe('10/12/2026');
    expect(formatNumberingDate('2026-12')).toBe('12/2026');
    expect(formatNumberingDate('2026')).toBe('2026');
  });
});

describe('Paso 0 · numberingDate en casos del banco', () => {
  it('el campo opcional valida y solo está donde el texto ya fija la fecha', () => {
    expect(BankCaseSchema.safeParse(case05).success).toBe(true);
    expect(BankCaseSchema.safeParse(case17).success).toBe(true);
    expect((case05 as { numberingDate?: string }).numberingDate).toBe('2026-12-10');
    expect((case17 as { numberingDate?: string }).numberingDate).toBe('2026');
    expect(
      BankCaseSchema.safeParse({ ...case05, numberingDate: '10/12/2026' }).success,
    ).toBe(false);
  });
});

describe('Paso 0 · useLegacyStimuli()', () => {
  it('la constante de instrumento está en true', () => {
    expect(RESEARCH_USES_LEGACY_STIMULI).toBe(true);
  });
  it('solo es legado con Modo Investigación activo', () => {
    expect(useLegacyStimuli({ researchMode: true })).toBe(true);
    expect(useLegacyStimuli({ researchMode: false })).toBe(false);
  });
});
