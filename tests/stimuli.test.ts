import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bankCases, studioData } from '../src/data';
import { renderBankDocument } from '../src/modules/bank/documents';
import { renderStationHome } from '../src/modules/home';
import {
  getActiveBankTopMeta,
  renderBankView,
  renderStationInboxTable,
  stopBankTimer,
} from '../src/modules/bank';
import {
  getActiveStudioTopMeta,
  getEffectiveStageFields,
  renderStudioView,
} from '../src/modules/studio';
import {
  getAppState,
  resolveInstrumentVersion,
  saveAppState,
} from '../src/state/appState';
import { renderStudioDocument } from '../src/ui/studioDocs';
import {
  applySplitPctToDom,
  clampSplitPct,
  getSplitPct,
  handleSplitterKey,
} from '../src/ui/splitter';

describe('Paso 1 · Estación de trabajo aduanera vs Modo Investigación legado', () => {
  beforeEach(() => {
    if (typeof globalThis.window === 'undefined') {
      (globalThis as unknown as { window: unknown }).window = {
        setInterval: () => 1,
        clearInterval: () => {},
        location: { hash: '' },
      };
    }
    if (typeof globalThis.document === 'undefined') {
      (globalThis as unknown as { document: unknown }).document = {
        getElementById: () => null,
        querySelector: () => null,
        querySelectorAll: () => [],
      };
    }
  });

  afterEach(() => {
    stopBankTimer();
    const s = getAppState();
    s.prefs.researchMode = false;
    saveAppState(s);
    applySplitPctToDom('bank', 55);
  });

  it('sube instrumentVersion a 2.1.0 solo si RESEARCH_USES_LEGACY_STIMULI pasa a false', () => {
    expect(resolveInstrumentVersion(true)).toBe('2.0.0');
    expect(resolveInstrumentVersion(false)).toBe('2.1.0');
  });

  it('la Bandeja de expedientes (Casos) muestra columnas reales, métricas, Docs, oculta Plazo en Aprendizaje y no filtra títulos ni respuestas', () => {
    const html = renderStationInboxTable({ isHome: false });
    for (const col of [
      '<th>Orden</th>',
      '<th>Cliente</th>',
      '<th>Asunto</th>',
      '<th>Vía / Aduana</th>',
      '<th>Régimen</th>',
      '<th>Docs</th>',
      '<th>Estado</th>',
    ]) {
      expect(html).toContain(col);
    }
    expect(html).not.toContain('<th>Plazo</th>');
    expect(html).toContain('3 docs');
    expect(html).not.toContain('Rutas Academia');
    expect(html).toContain('pendientes');
    expect(html).toContain('Precisión');
    expect(html).toContain('Abrir →');
    expect(html).toContain('118 Marítima');
    expect(html).toContain('046 Paita');
    expect(html).toContain('Por definir');
    expect(html).not.toContain('Admisión temporal');

    for (const c of bankCases) {
      expect(html).toContain(`ORD-${c.id}`);
      expect(html).not.toContain(c.title);
    }
    expect(html).not.toContain('Intermedio');
    expect(html).not.toContain('Experto');

    // En modo Turno profesional sí aparece la columna Plazo
    const s = getAppState();
    s.prefs.workMode = 'pro';
    saveAppState(s);
    const proHtml = renderStationInboxTable({ isHome: false });
    expect(proHtml).toContain('<th>Plazo</th>');
    expect(proHtml).toContain('6:00');
    s.prefs.workMode = 'learn';
    saveAppState(s);
  });

  it('Hoy (portada técnica): cabecera, 3 rutas, panel 60/40, sin tabla de 20 filas ni cinta de botones', () => {
    const html = renderStationHome();
    expect(html).toContain('ESTACIÓN DE ENTRENAMIENTO ADUANERO · PERU'.replace('PERU', 'PERÚ'));
    expect(html).toContain('CarlesTrade — Despacho y liquidación aduanera');
    expect(html).toContain('Ley 32387');
    expect(html).toContain('Abrir operación integral (DAM)');
    expect(html).not.toContain('Continuar último expediente');
    expect(html).toContain('Ir a bandeja de expedientes (20)');
    expect(html).toContain('Operación integral (DAM)');
    expect(html).toContain('Bandeja de expedientes (20)');
    expect(html).toContain('Base técnica y normativa');
    expect(html).toContain('Cómo operar en la estación');
    expect(html).toContain('Expedientes conformes');
    expect(html).toContain('0 / 20');
    expect(html).toContain('0 / 30 lecciones');
    expect(html).toContain('0 / 6 etapas');
    expect(html).toContain('href="#/progress"');
    expect(html).toContain('Turno Callao');
    expect(html).toContain('Glosario');
    expect(html).not.toContain('st-inbox-table');
    expect(html).not.toContain('Rutas Academia');

    // Modo Investigación: la portada respeta can('game') y can('glossary')
    const s = getAppState();
    s.prefs.researchMode = true;
    saveAppState(s);
    const restricted = renderStationHome();
    expect(restricted).not.toContain('Turno Callao');
    expect(restricted).not.toContain('Canal de Control');
    expect(restricted).not.toContain('>Glosario<');
    expect(restricted).not.toContain('gloss');
    expect(restricted).toContain('Calculadora');
  });

  it('renderBankView(case/01) en estación oculta título/área/dificultad, conserva data-* y muestra divisor 55/45', () => {
    const html = renderBankView('case/01');
    expect(html).toContain('st-split-workspace');
    expect(html).toContain('data-splitter="bank"');
    expect(html).toContain('aria-valuenow="55"');
    expect(html).toContain('data-bank-action="decide"');
    expect(html).toContain('data-mark="0:0"');
    expect(html).toContain('data-bank-field="fob"');
    expect(html).toContain('data-bank-annex="0"');
    expect(html).toContain('data-bank-audit');
    expect(html).toContain('Despacho ORD-01');
    expect(html).not.toContain('El precio que no era FOB');
    expect(html).not.toContain('>Intermedio<');
    expect(html).not.toContain('>Valoración<');

    expect(getActiveBankTopMeta('case/01')).toEqual({
      expediente: 'ORD-01',
      cliente: 'Industrial Pacífico',
      aduana: '118 Marítima',
      regimen: '10 · Imp. Def.',
      fechaNumeracion: '—',
      plazo: 'Sin límite',
    });
    expect(getActiveBankTopMeta('case/05')?.fechaNumeracion).toBe('10/12/2026');

    const s = getAppState();
    s.prefs.researchMode = true;
    saveAppState(s);
    const legacyCaseHtml = renderBankView('case/01');
    expect(legacyCaseHtml).toContain('bank-topbar');
    expect(legacyCaseHtml).not.toContain('st-split-workspace');
  });

  it('renderBankDocument quita nota y chip Sospechoso en estación, pero los conserva en modo legado', () => {
    const c01 = bankCases.find((c) => c.id === '01')!;
    const marks = new Set(['0:0']);

    const stationHtml = renderBankDocument(c01, 0, marks, true);
    expect(stationHtml).toContain('data-mark="0:0"');
    expect(stationHtml).toContain('is-marked');
    expect(stationHtml).toContain(
      'SIMULACIÓN DE ENTRENAMIENTO · SIN VALOR ADUANERO',
    );
    expect(stationHtml).not.toContain('Sospechoso');
    expect(stationHtml).not.toContain('Haz clic en cualquier fila');

    const s = getAppState();
    s.prefs.researchMode = true;
    saveAppState(s);

    const legacyHtml = renderBankDocument(c01, 0, marks, true);
    expect(legacyHtml).toContain('Sospechoso');
    expect(legacyHtml).toContain('Haz clic en cualquier fila');
    expect(legacyHtml).not.toContain('SIMULACIÓN DE ENTRENAMIENTO');
  });

  it('en Studio oculta spoilers de B/L 109/110, mueve botón de corrección, cambia etiqueta boxes y saca extracto de Ficha técnica', () => {
    const stationFields = getEffectiveStageFields(0);
    expect(stationFields.find((f) => f.key === 'boxes')?.label).toBe(
      'Bultos (cajas)',
    );

    const studioHtml = renderStudioView();
    expect(studioHtml).toContain('st-split-workspace');
    expect(studioHtml).toContain('data-splitter="studio"');
    expect(studioHtml).toContain('Bultos (cajas)');
    expect(studioHtml).toContain('Solicitar corrección documental');
    expect(studioHtml).toContain('data-st-action="correct-bl"');
    expect(studioHtml).not.toContain('109 cajas frente a 110');
    expect(studioHtml).not.toContain('B/L V1 con discrepancia');
    expect(studioHtml).not.toContain('Bultos correctos según packing list');
    expect(getActiveStudioTopMeta().aduana).toBe('118 · Marítima del Callao');

    const techStation = renderStudioDocument(
      'technical',
      studioData.caseData,
      false,
    );
    const tariffStation = renderStudioDocument(
      'tariff',
      studioData.caseData,
      false,
    );
    expect(techStation).not.toContain('D.S. 404-2021-EF');
    expect(tariffStation).toContain('D.S. 404-2021-EF');

    const s = getAppState();
    s.prefs.researchMode = true;
    saveAppState(s);

    const legacyStudioHtml = renderStudioView();
    expect(legacyStudioHtml).toContain('Bultos correctos según packing list');
    expect(legacyStudioHtml).toContain('B/L V1 con discrepancia');
    const techLegacy = renderStudioDocument(
      'technical',
      studioData.caseData,
      false,
    );
    expect(techLegacy).toContain('Extracto de consulta · D.S. 404-2021-EF');
  });

  it('conserva todos los criticalFieldLabels existentes en los 20 expedientes', () => {
    for (const c of bankCases) {
      if (c.criticalFieldLabels) {
        const labels = new Set(c.fields.map((f) => f.label));
        for (const crit of c.criticalFieldLabels) {
          expect(labels.has(crit), `Caso ${c.id}: ${crit}`).toBe(true);
        }
      }
    }
  });

  it('divisor operable por teclado (55/45 por defecto, ±2%, Shift ±5%, Home/End/Enter)', () => {
    expect(getSplitPct('bank')).toBe(55);
    expect(handleSplitterKey('bank', 'ArrowLeft', false)).toBe(53);
    expect(handleSplitterKey('bank', 'ArrowRight', true)).toBe(58);
    expect(handleSplitterKey('bank', 'Home', false)).toBe(28);
    expect(handleSplitterKey('bank', 'End', false)).toBe(72);
    expect(handleSplitterKey('bank', 'Enter', false)).toBe(55);
    expect(clampSplitPct(10)).toBe(28);
    expect(clampSplitPct(95)).toBe(72);
  });
});
