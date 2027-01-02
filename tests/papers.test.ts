import { afterEach, describe, expect, it } from 'vitest';
import { bankCases, studioData } from '../src/data';
import { BankStationOverrideSchema } from '../src/data/schemas/bank-station';
import { mergeStationCase } from '../src/core/stationContent';
import {
  paperKind,
  renderBankDocument,
} from '../src/modules/bank/documents';
import { getAppState, saveAppState } from '../src/state/appState';
import {
  inferPaperKind,
  renderDamSimulationSheets,
  renderPaperByKind,
  renderStudioPaperSheet,
  setPaperZoom,
  WATERMARK_FIXED,
} from '../src/ui/papers';

describe('Paso 2 · Plantillas documentales A4, DAM Formatos A/B/C y contrato de datos', () => {
  afterEach(() => {
    setPaperZoom(100);
    const s = getAppState();
    s.prefs.researchMode = false;
    saveAppState(s);
  });

  it('corrige paperKind / inferPaperKind para no rotular como MT700 cualquier título con SWIFT', () => {
    expect(paperKind('Anexo SWIFT').heading).not.toContain('MT700');
    expect(paperKind('SWIFT MT103').heading).toContain('MT103');
    expect(paperKind('Crédito documentario').heading).toContain('MT700');
    expect(inferPaperKind('Mensaje SWIFT').heading).not.toContain('MT700');
    expect(inferPaperKind('Anexo SWIFT MT103').kind).toBe('mt103');
  });

  it('cada fila de rows en los 20 expedientes aparece EXACTAMENTE una vez como botón data-mark', () => {
    for (const c of bankCases) {
      c.docs.forEach((doc, docIndex) => {
        const html = renderBankDocument(c, docIndex, new Set(), true);
        expect(html).toContain('a4-sheet');
        expect(html).toContain(WATERMARK_FIXED);

        // Todos los correos generados por plantillas deben usar dominio .example
        const emails = html.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/gi) ?? [];
        for (const em of emails) {
          expect(em.endsWith('.example'), `Email en ORD-${c.id}: ${em}`).toBe(
            true,
          );
        }

        doc.rows.forEach(([, value], rowIdx) => {
          const attr = `data-mark="${docIndex}:${rowIdx}"`;
          const occurrences = html.split(attr).length - 1;
          expect(
            occurrences,
            `ORD-${c.id} doc ${docIndex} fila ${rowIdx} (${value})`,
          ).toBe(1);
        });
      });
    }
  });

  it('Factura comercial soporta 3 membretes distintos en inglés, moneda en cabecera y E.&O.E.', () => {
    for (const tpl of [1, 2, 3] as const) {
      const html = renderPaperByKind({
        caseId: '01',
        client: 'Industrial Pacífico',
        docIndex: 0,
        docCount: 1,
        title: 'Commercial Invoice INV-482',
        rows: [
          ['Incoterm', 'CFR Callao'],
          ['Total', '13,600.00'],
        ],
        marks: new Set(),
        interactive: true,
        markable: true,
        kind: 'invoice',
        paper: { template: tpl, currency: 'USD' },
      });
      expect(html).toContain(`inv-head-v${tpl}`);
      expect(html).toContain('COMMERCIAL INVOICE');
      expect(html).toContain('UNIT PRICE (USD)');
      expect(html).toContain('AMOUNT (USD)');
      expect(html).toContain('E.&amp;O.E.');
    }
  });

  it('B/L, Packing List, MT103 doble, Volante y Ticket renderizan sus casillas obligatorias', () => {
    const bl = renderStudioPaperSheet('bl', studioData.caseData, false);
    expect(bl).toContain('SAID TO CONTAIN');
    expect(bl).toContain('SHIPPED ON BOARD DATE');
    expect(bl).toContain('ENDORSEMENTS');
    expect(bl).toContain('DRAFT / UNISSUED');

    const pl = renderStudioPaperSheet('packing', studioData.caseData, true);
    expect(pl).toContain('C/NO. (RANGE)');
    expect(pl).toContain('CBM (M³)');

    const mt103 = renderPaperByKind({
      caseId: '17',
      client: 'ElectroImport Perú S.A.C.',
      docIndex: 0,
      docCount: 1,
      title: 'SWIFT MT103',
      rows: [],
      marks: new Set(),
      interactive: false,
      markable: false,
      kind: 'mt103',
      paper: {
        mt103Messages: [
          {
            ref20: 'TRF-904-A',
            op23B: 'CRED',
            val32A: '261118USD10000,00',
            ord50K: 'ELECTROIMPORT PERU SAC',
            ben59: 'SHENZHEN AUDIO TECH LTD',
            rem70: 'INV-904',
            chg71A: 'OUR',
          },
          {
            ref20: 'TRF-904-B',
            op23B: 'CRED',
            val32A: '261119USD15000,00',
            ord50K: 'ELECTROIMPORT PERU SAC',
            ben59: 'SHENZHEN AUDIO TECH LTD',
            rem70: 'BATCH BT-2000 BALANCE',
            chg71A: 'OUR',
          },
        ],
      },
    });
    expect(mt103).toContain('MSG #1');
    expect(mt103).toContain('MSG #2');
    expect(mt103).toContain(':20:TRF-904-A');
    expect(mt103).toContain(':32A:261119USD15000,00');
    expect(mt103).toContain(':71A:OUR');

    const vol = renderPaperByKind({
      caseId: '08',
      client: 'Terminal Norte',
      docIndex: 0,
      docCount: 1,
      title: 'Volante',
      rows: [['Bultos recibidos', '198']],
      marks: new Set(),
      interactive: true,
      markable: true,
      kind: 'volante',
    });
    expect(vol).toContain('VOLANTE DE DESPACHO');
    expect(vol).toContain('MANIFIESTO DE CARGA');

    const tck = renderPaperByKind({
      caseId: '19',
      client: 'AgroExport Piura S.A.C.',
      docIndex: 0,
      docCount: 1,
      title: 'Ticket balanza',
      rows: [['Peso bruto', '20,120 kg']],
      marks: new Set(),
      interactive: true,
      markable: true,
      kind: 'ticket',
    });
    expect(tck).toContain('TICKET DE BALANZA');
    expect(tck).toContain('HORA INGRESO / SALIDA');
  });

  it('DAM Simulada renderiza Formatos A, B y C + hoja aparte de percepción sin autocompletar expected', () => {
    const emptyDam = renderDamSimulationSheets(studioData.caseData, {
      s0: {},
      s1: {},
      s2: {},
      s3: {},
      s4: {},
      s5: {},
    });

    expect(emptyDam).toContain('118 · MARÍTIMA DEL CALLAO');
    expect(emptyDam).toContain('FORMATO A');
    expect(emptyDam).toContain('FORMATOS B y C');
    expect(emptyDam).toContain('1 · MARÍTIMO');
    expect(emptyDam).toContain('SERIE 1 DE 2');
    expect(emptyDam).toContain('SERIE 2 DE 2');
    expect(emptyDam).toContain('PENDIENTE DE VERIFICAR');
    expect(emptyDam).toContain(
      'Liquidación de cobranza - percepción (informativa, no puntúa)',
    );

    // Jamás debe autocompletar valores expected cuando el usuario no ha digitado nada
    expect(emptyDam).not.toContain('8712000000');
    expect(emptyDam).not.toContain('8512100000');
    expect(emptyDam).not.toContain('19300');
    expect(emptyDam).not.toContain('3216.25');

    // Al digitar datos el usuario, estos sí aparecen en sus casillas
    const typedDam = renderDamSimulationSheets(studioData.caseData, {
      s0: {},
      s1: { codeA: '8712.00.00.00' },
      s2: { fob0: '16000', fob1: '2000', freight0: '1200', freight1: '200', ins0: '80', ins1: '20', va0: '17280', va1: '2220' },
      s3: { buyer: 'CicloAndes Import S.A.C.' },
      s4: { av0: '1036.80', av1: '0', igv0: '2839.10', igv1: '344.10', ipm0: '457.92', ipm1: '55.50', taxTotal: '4733.42' },
      s5: { channel: 'Naranja' },
    });
    expect(typedDam).toContain('8712.00.00.00');
    expect(typedDam).toContain('18000.00');
    expect(typedDam).toContain('4733.42');
    expect(typedDam).toContain('CANAL: Naranja');
  });

  it('BankStationOverrideSchema prohíbe estrictamente alterar fields, expected o correct', () => {
    expect(
      BankStationOverrideSchema.safeParse({
        id: '01',
        brief: 'Revisa la orden asignada para despacho.',
      }).success,
    ).toBe(true);

    expect(
      BankStationOverrideSchema.safeParse({
        id: '01',
        correct: 'hold',
      }).success,
    ).toBe(false);

    const base01 = bankCases.find((c) => c.id === '01')!;
    const merged = mergeStationCase(base01, {
      id: '01',
      brief: 'Encargo operativo neutro de prueba.',
    });
    expect(merged.brief).toBe('Encargo operativo neutro de prueba.');
    expect(merged.fields).toEqual(base01.fields);
    expect(merged.correct).toBe(base01.correct);
  });
});
