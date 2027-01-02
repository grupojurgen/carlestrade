import { afterEach, describe, expect, it } from 'vitest';
import { evaluateBankCase } from '../src/core/bankEngine';
import {
  getEffectiveBankCase,
  getRegisteredStationOverrides,
} from '../src/core/stationContent';
import { bankCases } from '../src/data';
import {
  renderBankAnnexRichContent,
  renderBankPaperStage,
  WATERMARK_FIXED,
} from '../src/ui/papers';
import { getAppState, saveAppState } from '../src/state/appState';

describe('Paso 2 · Banco completo de 20 expedientes en modo Estación (01–20)', () => {
  afterEach(() => {
    const s = getAppState();
    s.prefs.researchMode = false;
    saveAppState(s);
  });

  it('registra los 20 expedientes (01 a 20), preserva cardinalidad 1:1, data-mark único, correos .example y 100% en evaluateBankCase', () => {
    const map = getRegisteredStationOverrides();
    expect(map.size).toBe(20);
    expect([...map.keys()].sort()).toEqual(bankCases.map((c) => c.id).sort());

    for (const base of bankCases) {
      const eff = getEffectiveBankCase(base);

      expect(eff.docs, `ORD-${base.id} docs length`).toHaveLength(
        base.docs.length,
      );
      eff.docs.forEach((d, idx) => {
        expect(
          d.rows,
          `ORD-${base.id} doc ${idx} rows length`,
        ).toHaveLength(base.docs[idx].rows.length);
      });
      expect(eff.annexes, `ORD-${base.id} annexes length`).toHaveLength(
        base.annexes.length,
      );
      expect(eff.fields).toEqual(base.fields);
      expect(eff.correct).toBe(base.correct);
      expect(eff.criticalFieldLabels).toEqual(base.criticalFieldLabels);
      expect(eff.impact).toEqual(base.impact);

      const draft = Object.fromEntries(
        eff.fields.map((f) => [f.key, String(f.expected)]),
      );
      const res = evaluateBankCase(eff, draft, eff.correct, {
        auditConfirmed: true,
        readCount: eff.annexes.length,
        hinted: false,
        helpLevel: 0,
        glossaryOpened: false,
        seconds: 45,
        mode: 'pro',
      });
      expect(res.ok, `Estación ORD-${base.id} debe pasar al 100%`).toBe(true);
      expect(res.accuracy).toBe(100);
      expect(res.critical).toBe(false);

      // Cada fila aparece exactamente una vez con data-mark y marca de agua fija
      eff.docs.forEach((d, docIdx) => {
        const html = renderBankPaperStage(eff, docIdx, new Set(), true);
        expect(html).toContain(WATERMARK_FIXED);
        d.rows.forEach((_, rowIdx) => {
          const attr = `data-mark="${docIdx}:${rowIdx}"`;
          expect(
            html.split(attr).length - 1,
            `ORD-${base.id} ${attr}`,
          ).toBe(1);
        });

        const emails =
          html.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
        for (const em of emails) {
          expect(em.endsWith('.example'), `Doc email ORD-${base.id}: ${em}`).toBe(
            true,
          );
        }
      });

      eff.annexes.forEach((an, anIdx) => {
        const anHtml = renderBankAnnexRichContent(eff, an, anIdx);
        const emails =
          anHtml.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
        for (const em of emails) {
          expect(
            em.endsWith('.example'),
            `Anexo email ORD-${base.id}: ${em}`,
          ).toBe(true);
        }
      });
    }
  });

  it('ORD-17 presenta DOS mensajes MT103 y correo del proveedor sin conclusiones ni tipificación adelantada', () => {
    const base17 = bankCases.find((c) => c.id === '17')!;
    const eff17 = getEffectiveBankCase(base17);

    expect(eff17.brief).not.toContain('no derives');
    expect(eff17.brief).not.toContain('tributos dejados de pagar');

    const mt103Html = renderBankAnnexRichContent(eff17, eff17.annexes[0], 0);
    expect(mt103Html).toContain('MSG #1');
    expect(mt103Html).toContain('MSG #2');
    expect(mt103Html).toContain(':32A:261118USD10000,00');
    expect(mt103Html).toContain(':32A:261119USD15000,00');

    const allAnnexText = eff17.annexes.map((a) => `${a.title} ${a.text}`).join(' ');
    expect(allAnnexText).not.toContain('No existe un servicio distinto');
    expect(allAnnexText).not.toContain('Precio realmente pagado');
    expect(allAnnexText).not.toContain('Defraudación de Rentas de Aduana');
    expect(allAnnexText).toContain('12.50/pc');
    expect(eff17.closingNote).toContain('Ley N.° 28008');
  });

  it('ORD-03 y ORD-09 eliminan V1, V2 y "definitivo" de títulos, brief y evento, dejando vigencia por fechas y remitentes', () => {
    for (const id of ['03', '09']) {
      const base = bankCases.find((c) => c.id === id)!;
      const eff = getEffectiveBankCase(base);
      const visible = [
        eff.brief,
        eff.event,
        ...eff.docs.map((d) => d.title),
        ...eff.annexes.map((a) => a.title),
      ].join(' ');
      expect(visible, `ORD-${id}`).not.toMatch(/\bV1\b|\bV2\b|definitivo|vigente/i);
    }

    const eff09 = getEffectiveBankCase(bankCases.find((c) => c.id === '09')!);
    const annexes09 = eff09.annexes
      .map((a, idx) => renderBankAnnexRichContent(eff09, a, idx))
      .join(' ');
    expect(annexes09).toContain('29/11/2026');
    expect(annexes09).toContain('30/11/2026');
  });

  it('con useLegacyStimuli() activo (Modo Investigación) devuelve los 20 JSON originales sin tocar', () => {
    const s = getAppState();
    s.prefs.researchMode = true;
    saveAppState(s);

    for (const base of bankCases) {
      expect(getEffectiveBankCase(base)).toBe(base);
    }
  });
});
