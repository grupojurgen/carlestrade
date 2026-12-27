import { describe, expect, it } from 'vitest';
import {
  evaluateBankCase,
  sealOf,
  selectWeeklyShift,
  shuffledOptions,
} from '../src/core/bankEngine';
import { bankCases } from '../src/data';

describe('core/bankEngine (all 20 expedientes)', () => {
  it('evaluates all 20 cases to ok=true and accuracy=100 with expected answers', () => {
    expect(bankCases).toHaveLength(20);

    for (const c of bankCases) {
      const draft = Object.fromEntries(
        c.fields.map((f) => [f.key, String(f.expected)]),
      );
      const res = evaluateBankCase(c, draft, c.correct, {
        auditConfirmed: true,
        readCount: c.annexes.length,
        hinted: false,
        helpLevel: 0,
        glossaryOpened: false,
        seconds: 40,
        mode: 'learn',
      });

      expect(res.ok, `Case ${c.id} should pass`).toBe(true);
      expect(res.accuracy, `Case ${c.id} accuracy`).toBe(100);
      expect(res.critical, `Case ${c.id} critical`).toBe(false);
    }
  });

  it('flags critical=true when attempting send on hold/inspect cases (including 17-20)', () => {
    for (const id of ['07', '08', '11', '17', '18', '19', '20']) {
      const c = bankCases.find((x) => x.id === id)!;
      const draft = Object.fromEntries(
        c.fields.map((f) => [f.key, String(f.expected)]),
      );
      const res = evaluateBankCase(c, draft, 'send', {
        auditConfirmed: true,
        readCount: c.annexes.length,
        hinted: false,
        helpLevel: 0,
        glossaryOpened: false,
        seconds: 40,
        mode: 'learn',
      });

      expect(res.ok).toBe(false);
      expect(res.critical, `Case ${id} must trigger critical risk on send`).toBe(
        true,
      );
    }
  });

  it('flags critical=true on case 01 when adjustments field is wrong on send', () => {
    const c01 = bankCases.find((x) => x.id === '01')!;
    const draft = Object.fromEntries(
      c01.fields.map((f) => [f.key, String(f.expected)]),
    );
    draft.adjust = '0';
    const res = evaluateBankCase(c01, draft, 'send', {
      auditConfirmed: true,
      readCount: c01.annexes.length,
      hinted: false,
      helpLevel: 0,
      glossaryOpened: false,
      seconds: 40,
      mode: 'pro',
    });
    expect(res.ok).toBe(false);
    expect(res.critical).toBe(true);
  });

  it('computes seals, weekly shift priority, and deterministic option shuffles', () => {
    expect(
      sealOf({ ok: true, hinted: false, glossaryOpened: false, mode: 'learn' }),
    ).toBe('Autónomo');
    expect(
      sealOf({ ok: true, hinted: false, glossaryOpened: false, mode: 'pro' }),
    ).toBe('Autónomo · Bajo plazo');
    expect(
      sealOf({ ok: true, hinted: true, glossaryOpened: false, mode: 'pro' }),
    ).toBe('Asistido · Bajo plazo');

    const shift = selectWeeklyShift(bankCases, []);
    expect(shift.map((c) => c.id)).toEqual(['01', '02', '03']);

    const opts = ['A', 'B', 'C', 'D'];
    expect(shuffledOptions(opts, '17:riesgo')).toEqual(
      shuffledOptions(opts, '17:riesgo'),
    );
    expect(shuffledOptions(opts, '17:riesgo').sort()).toEqual(opts);
  });
});
