import { shuffledOptions } from '../../core/bankEngine';
import { useLegacyStimuli } from '../../core/stimuli';
import {
  evaluateStudioFields,
  isStageUnlocked,
} from '../../core/studioEngine';
import { formatUsd } from '../../core/valuation';
import { studioData } from '../../data';
import stationOverrides from '../../data/studio/station-overrides.json';
import type { StudioField } from '../../data/schemas/studio';
import {
  appendImmutableAttempt,
  can,
  getAppState,
  ownRecords,
  saveAppState,
  type AttemptCheckRecord,
} from '../../state/appState';
import { setLastActivity } from '../../state/storage';
import { esc } from '../../ui/escape';
import { openFloatingCalc } from '../../ui/floatingCalc';
import { openGlossaryModal } from '../../ui/glossaryModal';
import {
  getPaperZoom,
  printActivePaper,
  renderDamSimulationSheets,
  renderPaperToolbarHtml,
} from '../../ui/papers';
import { getSplitPct, renderSplitterHtml } from '../../ui/splitter';
import {
  renderStudioDocument,
  STUDIO_DOC_TABS,
  type StudioDocId,
} from '../../ui/studioDocs';
import type { TopBarCaseMeta } from '../bank';

export function getActiveStudioTopMeta(): TopBarCaseMeta {
  const s = getAppState();
  const c = studioData.caseData;
  return {
    expediente: c.id,
    cliente: c.buyer,
    aduana: '118 · Marítima del Callao',
    regimen: s.studio.completedStages.includes(3) ? '10 · Imp. consumo' : '—',
    fechaNumeracion: '10/12/2026',
    plazo: 'Sin límite',
  };
}

export function getEffectiveStageFields(stageIdx: number): StudioField[] {
  const raw = studioData.stages[stageIdx]?.fields ?? [];
  if (useLegacyStimuli()) return [...raw];
  const map = stationOverrides.stageFieldLabels as Record<string, string>;
  return raw.map((f) => {
    const over = map[`${stageIdx}:${f.key}`];
    return over ? { ...f, label: over } : f;
  });
}

interface StudioUiState {
  step: number;
  workIdx: number;
  activeDoc: StudioDocId;
  showHint: boolean;
  glossaryUsed: boolean;
  stageChecks: Record<number, AttemptCheckRecord[]>;
  workChecks: Record<number, AttemptCheckRecord[]>;
  showOutput: boolean;
  startMs: number;
}

const ui: StudioUiState = {
  step: 0,
  workIdx: 0,
  activeDoc: 'invoice',
  showHint: false,
  glossaryUsed: false,
  stageChecks: {},
  workChecks: {},
  showOutput: false,
  startMs: Date.now(),
};

function getRecordedStageIndices(): Set<number> {
  const s = getAppState();
  const mine = ownRecords(s.studio.attempts, s.prefs.participantId);
  const set = new Set<number>();
  for (const r of mine) {
    if (r.module === 'stage') {
      const m = r.id.match(/-stage-(\d+)$/);
      if (m) set.add(Number(m[1]) - 1);
    }
  }
  return set;
}

function getStageDraft(stageIdx: number): Record<string, string> {
  const s = getAppState();
  const key = `${s.prefs.participantId.trim() || 'default'}:${stageIdx}`;
  return s.studio.stageDrafts[key] ?? {};
}

function setStageField(stageIdx: number, fieldKey: string, value: string): void {
  const s = getAppState();
  const key = `${s.prefs.participantId.trim() || 'default'}:${stageIdx}`;
  s.studio.stageDrafts[key] = { ...(s.studio.stageDrafts[key] ?? {}), [fieldKey]: value };
  saveAppState(s);
}

function getWorkDraft(workIdx: number): Record<string, string> {
  const s = getAppState();
  const key = `${s.prefs.participantId.trim() || 'default'}:work:${workIdx}`;
  return s.studio.workDrafts[key] ?? {};
}

function setWorkField(workIdx: number, fieldKey: string, value: string): void {
  const s = getAppState();
  const key = `${s.prefs.participantId.trim() || 'default'}:work:${workIdx}`;
  s.studio.workDrafts[key] = { ...(s.studio.workDrafts[key] ?? {}), [fieldKey]: value };
  saveAppState(s);
}

function renderFields(
  fields: readonly StudioField[],
  draft: Record<string, string>,
  checks: readonly AttemptCheckRecord[] | undefined,
  scope: 'stage' | 'work',
  seedPrefix: string,
): string {
  const checkMap = new Map((checks ?? []).map((c) => [c.key, c]));
  const showFb = can('feedback');

  return fields
    .map((f) => {
      const val = draft[f.key] ?? '';
      const ch = showFb ? checkMap.get(f.key) : undefined;
      const cls = ch ? (ch.ok ? 'is-ok' : 'is-err') : '';
      return `
      <div class="field val-step-field ${cls}">
        <label for="st-${scope}-${esc(f.key)}">${esc(f.label)}</label>
        ${
          f.kind === 'select' && f.options
            ? `
          <select id="st-${scope}-${esc(f.key)}" data-st-field="${esc(f.key)}" data-st-scope="${scope}">
            <option value="">Selecciona una opción...</option>
            ${shuffledOptions(f.options, `${seedPrefix}:${f.key}`)
              .map(
                (o) =>
                  `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`,
              )
              .join('')}
          </select>
        `
            : `
          <input
            id="st-${scope}-${esc(f.key)}"
            data-st-field="${esc(f.key)}"
            data-st-scope="${scope}"
            type="text"
            inputmode="${f.kind === 'number' ? 'decimal' : f.kind === 'code' ? 'numeric' : 'text'}"
            class="${f.kind === 'number' || f.kind === 'code' ? 'mono' : ''}"
            value="${esc(val)}"
            autocomplete="off"
          />
        `
        }
        ${ch ? `<small class="${ch.ok ? 'st-ok-txt' : 'st-err-txt'}">${ch.ok ? '✓ Conforme' : 'Revisar dato'}</small>` : ''}
      </div>
    `;
    })
    .join('');
}

function renderSubnav(isWork: boolean): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Document Operations · ${esc(studioData.caseData.id)}</div>
        <h1>${isWork ? 'Taller de documentos' : 'Operación integral (DAM)'}</h1>
      </div>
    </div>
  `;
}

function renderDamPreview(): string {
  const c = studioData.caseData;
  const s0 = getStageDraft(0);
  const s1 = getStageDraft(1);
  const s2 = getStageDraft(2);
  const s3 = getStageDraft(3);
  const s4 = getStageDraft(4);
  const s5 = getStageDraft(5);

  if (!useLegacyStimuli()) {
    return `
      <div class="ppr-stage" id="ct-print-output" data-zoom="${getPaperZoom()}">
        ${renderDamSimulationSheets(c, { s0, s1, s2, s3, s4, s5 })}
      </div>
      <div class="row">
        <button type="button" class="btn" data-st-action="print-dam">Imprimir DAM y percepción (A4)</button>
      </div>
    `;
  }

  return `
    <article class="bank-paper" id="ct-print-output">
      <header class="bank-paper-head">
        <div>
          <span class="mono bank-paper-issuer">BORRADOR EDUCATIVO · ${esc(c.id)}</span>
          <h3>DECLARACIÓN ADUANERA DE MERCANCÍAS (DAM SIMULADA)</h3>
          <small class="muted">Importador: ${esc(c.buyer)} · Proveedor: ${esc(c.seller)}</small>
        </div>
        <span class="bank-paper-stamp mono">SIMULADO</span>
      </header>
      <dl class="val-doc-rows">
        <div class="val-doc-row"><dt>Factura / B/L</dt><dd class="mono">${esc(c.invoice)} · ${esc(c.bl)}</dd></div>
        <div class="val-doc-row"><dt>Bultos / Bruto (Etapa 1)</dt><dd class="mono">${esc(s0.boxes || '—')} cajas · ${esc(s0.gross || '—')} kg</dd></div>
        <div class="val-doc-row"><dt>Subpartidas (Etapa 2)</dt><dd class="mono">S1: ${esc(s1.codeA || '—')} · S2: ${esc(s1.codeB || '—')}</dd></div>
        <div class="val-doc-row"><dt>Valor en aduana total (Etapa 3)</dt><dd class="mono">USD ${esc(s2.vaTotal || '—')}</dd></div>
        <div class="val-doc-row"><dt>Modalidad / Régimen (Etapa 4)</dt><dd class="mono">${esc(s3.modality || '—')} · ${esc(s3.regime || '—')}</dd></div>
        <div class="val-doc-row"><dt>Liquidación tributaria (Etapa 5)</dt><dd class="mono">A/V ${esc(s4.avTotal || '—')} · IGV ${esc(s4.igv || '—')} · IPM ${esc(s4.ipm || '—')}</dd></div>
        <div class="val-doc-row"><dt>Control y cierre (Etapa 6)</dt><dd class="mono">${esc(s5.channel || '—')} · ${esc(s5.decision || '—')}</dd></div>
      </dl>
      <div class="row">
        <button type="button" class="btn" data-st-action="print">Imprimir borrador DAM</button>
      </div>
    </article>
  `;
}

function renderOperationView(): string {
  const s = getAppState();
  const stages = studioData.stages;
  const completed = s.studio.completedStages;
  const blCorrected = s.studio.blCorrected;
  const recorded = getRecordedStageIndices();
  const stage = stages[ui.step];
  const draft = getStageDraft(ui.step);
  const checks = ui.stageChecks[ui.step];
  const stageDone = completed.includes(ui.step);
  const allSixDone = stages.every((_, i) => completed.includes(i)) && blCorrected;
  const pct = Math.round((completed.length / stages.length) * 100);

  setLastActivity('#/studio', `Operación DAM · Etapa ${ui.step + 1} (${stage.name})`);

  if (!useLegacyStimuli()) {
    const effFields = getEffectiveStageFields(ui.step);
    const showObsNotice =
      ui.step === 0 && !blCorrected && (Boolean(checks) || recorded.has(0));

    return `
      <div
        class="st-split-workspace"
        data-split-root="studio"
        style="--split-left:${getSplitPct('studio')}%"
      >
        <div class="st-pane-viewer" data-scroll-pane="studio-viewer">
          <div class="st-doc-tabs" role="tablist" aria-label="Documentos de la operación">
            ${STUDIO_DOC_TABS.map(
              ([id, label]) => `
              <button
                type="button"
                role="tab"
                aria-selected="${ui.activeDoc === id}"
                class="st-doc-tab ${ui.activeDoc === id ? 'active' : ''}"
                data-st-action="doc-tab"
                data-doc="${id}"
              >${label}</button>
            `,
            ).join('')}
            <span class="st-doc-tab-spacer"></span>
            <button type="button" class="st-doc-action" data-st-action="toggle-output">
              ${ui.showOutput ? 'Ocultar DAM' : 'Borrador DAM'}
            </button>
          </div>

          ${renderPaperToolbarHtml(`${studioData.caseData.id} · ${ui.activeDoc.toUpperCase()}`, true, 'data-st-action="print"')}

          <div class="st-viewer-canvas">
            ${renderStudioDocument(ui.activeDoc, studioData.caseData, blCorrected)}
            ${ui.showOutput ? renderDamPreview() : ''}
          </div>

          <div class="st-statusbar" role="status">
            <span class="mono">${esc(studioData.caseData.id)} · DOC: ${esc(ui.activeDoc.toUpperCase())}</span>
            <span>Etapas conformes: <b class="mono">${completed.length}/${stages.length} (${pct}%)</b></span>
          </div>
        </div>

        ${renderSplitterHtml('studio')}

        <section class="st-pane-sheet" data-scroll-pane="studio-sheet">
          <ol class="st-stage-bar" aria-label="Etapas de la operación integral">
            ${stages
              .map((st, i) => {
                const unlocked = isStageUnlocked(
                  i,
                  completed,
                  blCorrected,
                  s.prefs.researchMode,
                  recorded,
                );
                const done = completed.includes(i);
                const isAct = i === ui.step;
                const lockTitle =
                  !unlocked && i === 1 && !blCorrected
                    ? ' title="Quedan observaciones documentales sin gestionar"'
                    : '';
                return `
                <li>
                  <button
                    type="button"
                    class="st-stage-btn ${isAct ? 'active' : ''} ${done ? 'done' : ''}"
                    data-st-action="select-stage"
                    data-stage="${i}"${lockTitle}
                    ${unlocked ? '' : 'disabled'}
                  >
                    <span class="mono">${done ? '✓' : i + 1}</span>
                    <span>${esc(st.name)}</span>
                  </button>
                </li>
              `;
              })
              .join('')}
          </ol>

          ${
            allSixDone && can('feedback')
              ? `
            <div class="clr-feedback is-ok">
              <b>Operación integral ${esc(studioData.caseData.id)} completada</b>
              <p>Las seis etapas quedaron conformes. El borrador DAM está disponible para revisión e impresión.</p>
            </div>
          `
              : ''
          }

          <div class="st-sheet-bar">
            <div>
              <div class="kicker">Etapa ${ui.step + 1} de ${stages.length}</div>
              <h2>${esc(stage.name)}</h2>
            </div>
            <div class="row">
              ${can('glossary') ? '<button type="button" class="btn" data-st-action="open-glossary">Glosario</button>' : ''}
              <button type="button" class="btn" data-st-action="open-calc">Calculadora</button>
              ${
                can('hints')
                  ? `<button type="button" class="btn" data-st-action="toggle-hint" aria-expanded="${ui.showHint}">${ui.showHint ? 'Ocultar orientación' : 'Orientación'}</button>`
                  : ''
              }
            </div>
          </div>

          <p class="muted">${esc(stage.sub)}</p>
          ${ui.showHint && can('hints') ? `<p class="inc-hint-inline">${esc(stage.hint)}</p>` : ''}
          ${showObsNotice ? '<div class="st-obs-banner" role="status">Quedan observaciones documentales sin gestionar</div>' : ''}

          <div class="val-steps-form">
            ${renderFields(effFields, draft, checks, 'stage', `${studioData.caseData.id}:stage:${ui.step}`)}
          </div>

          <div class="row between inc-submit-bar">
            <div class="row">
              <button type="button" class="btn primary" data-st-action="check-stage">
                ${can('feedback') ? 'Comprobar etapa' : 'Registrar etapa'}
              </button>
              ${
                ui.step === 0
                  ? `<button type="button" class="btn" data-st-action="correct-bl" ${blCorrected ? 'disabled' : ''}>${blCorrected ? 'Corrección documental gestionada' : 'Solicitar corrección documental'}</button>`
                  : ''
              }
            </div>
            <div class="row">
              <button type="button" class="btn" data-st-action="toggle-output">
                ${ui.showOutput ? 'Ocultar borrador DAM' : 'Ver borrador DAM'}
              </button>
              ${
                ui.step + 1 < stages.length &&
                isStageUnlocked(
                  ui.step + 1,
                  completed,
                  blCorrected,
                  s.prefs.researchMode,
                  recorded,
                )
                  ? `<button type="button" class="btn primary" data-st-action="select-stage" data-stage="${ui.step + 1}">Siguiente etapa →</button>`
                  : ''
              }
            </div>
          </div>

          ${
            checks && can('feedback')
              ? `
            <div class="clr-feedback ${stageDone ? 'is-ok' : 'is-warn'}" aria-live="polite">
              <b>${stageDone ? '✓ Etapa conforme' : `Revisa los campos marcados (${checks.filter((c) => c.ok).length}/${checks.length} conformes)`}</b>
              ${
                stageDone && ui.step === 0 && !blCorrected
                  ? '<p>Quedan observaciones documentales sin gestionar.</p>'
                  : ''
              }
            </div>
          `
              : ''
          }
        </section>
      </div>
    `;
  }

  return `
    ${renderSubnav(false)}

    <section class="card">
      <div class="row between">
        <div>
          <span class="chip gold">Caso ${esc(studioData.caseData.id)} · ${esc(studioData.caseData.buyer)}</span>
          <span class="chip ${blCorrected ? 'ok' : 'err'}">${blCorrected ? 'B/L V2 corregido ✓' : 'B/L V1 con discrepancia'}</span>
        </div>
        <span class="mono muted">${completed.length}/${stages.length} etapas conformes (${pct}%)</span>
      </div>
      <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
      <ol class="st-stage-bar" aria-label="Etapas de la operación integral">
        ${stages
          .map((st, i) => {
            const unlocked = isStageUnlocked(
              i,
              completed,
              blCorrected,
              s.prefs.researchMode,
              recorded,
            );
            const done = completed.includes(i);
            const active = i === ui.step;
            return `
            <li>
              <button
                type="button"
                class="st-stage-btn ${active ? 'active' : ''} ${done ? 'done' : ''}"
                data-st-action="select-stage"
                data-stage="${i}"
                ${unlocked ? '' : 'disabled'}
              >
                <span class="mono">${done ? '✓' : i + 1}</span>
                <span>${esc(st.name)}</span>
              </button>
            </li>
          `;
          })
          .join('')}
      </ol>
    </section>

    ${
      allSixDone && can('feedback')
        ? `
      <section class="card inc-feedback is-ok">
        <div class="kicker">CIERRE · ${esc(studioData.caseData.id)}</div>
        <h2>¡Operación integral completada!</h2>
        <p>Las seis etapas de la importación quedaron conformes y el borrador DAM está listo para revisión e impresión. El levante y la numeración son simulados con fines educativos.</p>
        ${renderDamPreview()}
      </section>
    `
        : ''
    }

    <div class="bank-workspace">
      <section class="card">
        <div class="row between">
          <div class="row" role="tablist" aria-label="Documentos de la operación">
            ${STUDIO_DOC_TABS.map(
              ([id, label]) => `
              <button
                type="button"
                role="tab"
                aria-selected="${ui.activeDoc === id}"
                class="pill-btn ${ui.activeDoc === id ? 'active' : ''}"
                data-st-action="doc-tab"
                data-doc="${id}"
              >${label}</button>
            `,
            ).join('')}
          </div>
          ${
            ui.step === 0 && !blCorrected
              ? '<button type="button" class="btn accent" data-st-action="correct-bl">Solicitar corrección B/L (emitir V2)</button>'
              : ''
          }
        </div>
        ${renderStudioDocument(ui.activeDoc, studioData.caseData, blCorrected)}
      </section>

      <section class="card">
        <div class="row between">
          <div>
            <div class="kicker">Etapa ${ui.step + 1} de ${stages.length}</div>
            <h2>${esc(stage.name)}</h2>
          </div>
          <div class="row">
            ${can('glossary') ? '<button type="button" class="btn" data-st-action="open-glossary">Glosario</button>' : ''}
            <button type="button" class="btn" data-st-action="open-calc">Calculadora</button>
          </div>
        </div>
        <p class="muted">${esc(stage.sub)}</p>

        ${
          ui.step === 0 && !blCorrected
            ? '<div class="inc-alert">El B/L V1 declara 109 cajas frente a 110 en el Packing List. Solicita la corrección a <b>B/L V2</b> antes de avanzar a la Etapa 2.</div>'
            : ''
        }

        ${
          can('hints')
            ? `
          <div class="row">
            <button type="button" class="btn" data-st-action="toggle-hint" aria-expanded="${ui.showHint}">
              ${ui.showHint ? 'Ocultar orientación' : 'Ver orientación'}
            </button>
          </div>
          ${ui.showHint ? `<p class="inc-hint-inline">${esc(stage.hint)}</p>` : ''}
        `
            : ''
        }

        <div class="val-steps-form">
          ${renderFields(stage.fields, draft, checks, 'stage', `${studioData.caseData.id}:stage:${ui.step}`)}
        </div>

        <div class="row between inc-submit-bar">
          <button type="button" class="btn primary" data-st-action="check-stage">
            ${can('feedback') ? 'Comprobar etapa' : 'Registrar etapa'}
          </button>
          <div class="row">
            <button type="button" class="btn" data-st-action="toggle-output">
              ${ui.showOutput ? 'Ocultar borrador DAM' : 'Ver borrador DAM'}
            </button>
            ${
              ui.step + 1 < stages.length &&
              isStageUnlocked(
                ui.step + 1,
                completed,
                blCorrected,
                s.prefs.researchMode,
                recorded,
              )
                ? `<button type="button" class="btn primary" data-st-action="select-stage" data-stage="${ui.step + 1}">Siguiente etapa →</button>`
                : ''
            }
          </div>
        </div>

        ${
          checks && can('feedback')
            ? `
          <div class="clr-feedback ${stageDone ? 'is-ok' : 'is-warn'}" aria-live="polite">
            <b>${stageDone ? '✓ Etapa conforme' : `Revisa los campos marcados (${checks.filter((c) => c.ok).length}/${checks.length} conformes)`}</b>
            ${
              stageDone && ui.step === 0 && !blCorrected
                ? '<p>Tus datos son correctos; recuerda emitir el <b>B/L V2 corregido</b> para desbloquear la Etapa 2.</p>'
                : ''
            }
          </div>
        `
            : ''
        }

        ${ui.showOutput ? renderDamPreview() : ''}
      </section>
    </div>
  `;
}

function renderWorkshopPreview(workIdx: number, draft: Record<string, string>): string {
  const w = studioData.workshop[workIdx];
  if (workIdx === 0) {
    const amtA = (Number(draft.qtyA) || 0) * (Number(draft.priceA) || 0);
    const amtB = (Number(draft.qtyB) || 0) * (Number(draft.priceB) || 0);
    return `
      <article class="bank-paper" id="ct-print-output">
        <header class="bank-paper-head">
          <div>
            <span class="mono bank-paper-issuer">BORRADOR ELABORADO POR EL PARTICIPANTE</span>
            <h3>COMMERCIAL INVOICE / FACTURA COMERCIAL</h3>
            <small class="mono muted">${esc(draft.invoice || 'SIN NÚMERO')}</small>
          </div>
          <span class="bank-paper-stamp mono">TALLER</span>
        </header>
        <dl class="val-doc-rows">
          <div class="val-doc-row"><dt>Seller / Vendedor</dt><dd>${esc(draft.seller || '—')}</dd></div>
          <div class="val-doc-row"><dt>Buyer / Comprador</dt><dd>${esc(draft.buyer || '—')}</dd></div>
          <div class="val-doc-row"><dt>Incoterm</dt><dd class="mono">${esc(draft.term || '—')}</dd></div>
          <div class="val-doc-row"><dt>MT-290 (${esc(draft.qtyA || '0')} × ${esc(draft.priceA || '0')})</dt><dd class="mono">${formatUsd(amtA)}</dd></div>
          <div class="val-doc-row"><dt>LED-D1 (${esc(draft.qtyB || '0')} × ${esc(draft.priceB || '0')})</dt><dd class="mono">${formatUsd(amtB)}</dd></div>
          <div class="val-doc-row"><dt>TOTAL CIF USD</dt><dd class="mono"><b>USD ${esc(draft.total || '—')}</b></dd></div>
        </dl>
        <div><button type="button" class="btn" data-st-action="print">Imprimir factura</button></div>
      </article>
    `;
  }

  if (workIdx === 1) {
    return `
      <article class="bank-paper" id="ct-print-output">
        <header class="bank-paper-head">
          <div>
            <span class="mono bank-paper-issuer">BORRADOR ELABORADO POR EL PARTICIPANTE</span>
            <h3>PACKING LIST / LISTA DE EMPAQUE</h3>
            <small class="mono muted">Ref. ${esc(draft.ref || '—')}</small>
          </div>
          <span class="bank-paper-stamp mono">TALLER</span>
        </header>
        <dl class="val-doc-rows">
          <div class="val-doc-row"><dt>MT-290 · Cajas</dt><dd class="mono">${esc(draft.boxesA || '—')}</dd></div>
          <div class="val-doc-row"><dt>LED-D1 · Cajas</dt><dd class="mono">${esc(draft.boxesB || '—')}</dd></div>
          <div class="val-doc-row"><dt>Total cajas</dt><dd class="mono"><b>${esc(draft.boxes || '—')}</b></dd></div>
          <div class="val-doc-row"><dt>Peso neto total (kg)</dt><dd class="mono">${esc(draft.net || '—')} kg</dd></div>
          <div class="val-doc-row"><dt>Peso bruto total (kg)</dt><dd class="mono">${esc(draft.gross || '—')} kg</dd></div>
        </dl>
        <div><button type="button" class="btn" data-st-action="print">Imprimir packing list</button></div>
      </article>
    `;
  }

  return `
    <article class="bank-paper" id="ct-print-output">
      <header class="bank-paper-head">
        <div>
          <span class="mono bank-paper-issuer">BORRADOR PARA EL TRANSPORTISTA</span>
          <h3>SHIPPING INSTRUCTIONS / INSTRUCCIONES DE EMBARQUE</h3>
          <small class="mono muted">SI · SIM</small>
        </div>
        <span class="bank-paper-stamp mono">TALLER</span>
      </header>
      <dl class="val-doc-rows">
        ${w.fields
          .map(
            (f) =>
              `<div class="val-doc-row"><dt>${esc(f.label)}</dt><dd class="mono">${esc(draft[f.key] || '—')}</dd></div>`,
          )
          .join('')}
      </dl>
      <div><button type="button" class="btn" data-st-action="print">Imprimir instrucciones</button></div>
    </article>
  `;
}

function renderWorkshopView(): string {
  const s = getAppState();
  const w = studioData.workshop[ui.workIdx];
  const draft = getWorkDraft(ui.workIdx);
  const checks = ui.workChecks[ui.workIdx];
  const passed = s.studio.completedWork.includes(ui.workIdx);

  if (!useLegacyStimuli()) {
    return `
      <div
        class="st-split-workspace"
        data-split-root="studio"
        style="--split-left:${getSplitPct('studio')}%"
      >
        <div class="st-pane-viewer" data-scroll-pane="studio-viewer">
          <div class="st-doc-tabs" role="tablist" aria-label="Documentos de referencia">
            ${STUDIO_DOC_TABS.slice(0, 5)
              .map(
                ([id, label]) => `
              <button
                type="button"
                role="tab"
                aria-selected="${ui.activeDoc === id}"
                class="st-doc-tab ${ui.activeDoc === id ? 'active' : ''}"
                data-st-action="doc-tab"
                data-doc="${id}"
              >${label}</button>
            `,
              )
              .join('')}
          </div>
          ${renderPaperToolbarHtml(`TALLER · ${studioData.caseData.id}`, true, 'data-st-action="print"')}
          <div class="st-viewer-canvas">
            ${renderStudioDocument(ui.activeDoc, studioData.caseData, true)}
            ${ui.showOutput || passed ? renderWorkshopPreview(ui.workIdx, draft) : ''}
          </div>
          <div class="st-statusbar">
            <span class="mono">TALLER · ${esc(studioData.caseData.id)}</span>
            <span class="mono">${s.studio.completedWork.length}/3 documentos conformes</span>
          </div>
        </div>

        ${renderSplitterHtml('studio')}

        <section class="st-pane-sheet" data-scroll-pane="studio-sheet">
          <div class="st-sheet-bar">
            <div class="row" role="tablist" aria-label="Formatos del taller">
              ${studioData.workshop
                .map(
                  (item, i) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${i === ui.workIdx}"
                  class="pill-btn ${i === ui.workIdx ? 'active' : ''}"
                  data-st-action="select-work"
                  data-work="${i}"
                >${s.studio.completedWork.includes(i) ? '✓ ' : ''}${esc(item.name)}</button>
              `,
                )
                .join('')}
            </div>
            <button type="button" class="btn" data-st-action="open-calc">Calculadora</button>
          </div>

          <h2>${esc(w.name)}</h2>

          <div class="val-steps-form">
            ${renderFields(w.fields, draft, checks, 'work', `${studioData.caseData.id}:work:${ui.workIdx}`)}
          </div>

          <div class="row between inc-submit-bar">
            <button type="button" class="btn primary" data-st-action="check-work">Comprobar documento</button>
            <button type="button" class="btn" data-st-action="toggle-output">
              ${ui.showOutput ? 'Ocultar vista imprimible' : 'Vista previa imprimible'}
            </button>
          </div>

          ${
            checks && can('feedback')
              ? `
            <div class="clr-feedback ${passed ? 'is-ok' : 'is-warn'}" aria-live="polite">
              <b>${passed ? '✓ Documento conforme · listo para imprimir' : `Revisa los campos marcados (${checks.filter((c) => c.ok).length}/${checks.length} conformes)`}</b>
            </div>
          `
              : ''
          }
        </section>
      </div>
    `;
  }

  return `
    ${renderSubnav(true)}

    <section class="card">
      <div class="row between">
        <div class="row" role="tablist" aria-label="Formatos del taller">
          ${studioData.workshop
            .map(
              (item, i) => `
            <button
              type="button"
              role="tab"
              aria-selected="${i === ui.workIdx}"
              class="pill-btn ${i === ui.workIdx ? 'active' : ''}"
              data-st-action="select-work"
              data-work="${i}"
            >${s.studio.completedWork.includes(i) ? '✓ ' : ''}${esc(item.name)}</button>
          `,
            )
            .join('')}
        </div>
        <span class="chip ${s.studio.completedWork.length === 3 ? 'ok' : 'gold'}">${s.studio.completedWork.length}/3 documentos conformes</span>
      </div>
    </section>

    <div class="bank-workspace">
      <section class="card">
        <div class="row" role="tablist">
          ${STUDIO_DOC_TABS.slice(0, 5)
            .map(
              ([id, label]) => `
            <button
              type="button"
              role="tab"
              aria-selected="${ui.activeDoc === id}"
              class="pill-btn ${ui.activeDoc === id ? 'active' : ''}"
              data-st-action="doc-tab"
              data-doc="${id}"
            >${label}</button>
          `,
            )
            .join('')}
        </div>
        ${renderStudioDocument(ui.activeDoc, studioData.caseData, true)}
      </section>

      <section class="card">
        <div class="row between">
          <div>
            <div class="kicker">Elaboración práctica</div>
            <h2>${esc(w.name)}</h2>
          </div>
          <button type="button" class="btn" data-st-action="open-calc">Calculadora</button>
        </div>

        <div class="val-steps-form">
          ${renderFields(w.fields, draft, checks, 'work', `${studioData.caseData.id}:work:${ui.workIdx}`)}
        </div>

        <div class="row between inc-submit-bar">
          <button type="button" class="btn primary" data-st-action="check-work">Comprobar documento</button>
          <button type="button" class="btn" data-st-action="toggle-output">
            ${ui.showOutput ? 'Ocultar vista imprimible' : 'Vista previa imprimible'}
          </button>
        </div>

        ${
          checks && can('feedback')
            ? `
          <div class="clr-feedback ${passed ? 'is-ok' : 'is-warn'}" aria-live="polite">
            <b>${passed ? '✓ Documento conforme · listo para imprimir' : `Revisa los campos marcados (${checks.filter((c) => c.ok).length}/${checks.length} conformes)`}</b>
          </div>
        `
            : ''
        }

        ${ui.showOutput || passed ? renderWorkshopPreview(ui.workIdx, draft) : ''}
      </section>
    </div>
  `;
}

export function renderStudioView(param?: string): string {
  if (param === 'taller') {
    return renderWorkshopView();
  }
  return renderOperationView();
}

export function handleStudioClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-st-action]');
  if (!btn) return false;
  const action = btn.dataset.stAction;
  const s = getAppState();

  if (action === 'open-calc') {
    openFloatingCalc();
    return true;
  }
  if (action === 'open-glossary') {
    if (can('glossary')) {
      ui.glossaryUsed = true;
      openGlossaryModal();
    }
    return true;
  }
  if (action === 'print') {
    if (!useLegacyStimuli()) {
      printActivePaper(
        document.querySelector<HTMLElement>('.st-pane-viewer .ppr-stage'),
      );
    } else {
      window.print();
    }
    return true;
  }
  if (action === 'print-dam') {
    printActivePaper(document.getElementById('ct-print-output'));
    return true;
  }
  if (action === 'toggle-hint') {
    ui.showHint = !ui.showHint;
    rerender();
    return true;
  }
  if (action === 'toggle-output') {
    ui.showOutput = !ui.showOutput;
    rerender();
    return true;
  }
  if (action === 'doc-tab') {
    const id = btn.dataset.doc as StudioDocId | undefined;
    if (id) {
      ui.activeDoc = id;
      rerender();
    }
    return true;
  }
  if (action === 'correct-bl') {
    s.studio.blCorrected = true;
    ui.activeDoc = 'bl';
    saveAppState(s);
    rerender();
    return true;
  }
  if (action === 'select-stage') {
    const idx = Number(btn.dataset.stage);
    if (
      Number.isInteger(idx) &&
      idx >= 0 &&
      idx < studioData.stages.length &&
      isStageUnlocked(
        idx,
        s.studio.completedStages,
        s.studio.blCorrected,
        s.prefs.researchMode,
        getRecordedStageIndices(),
      )
    ) {
      ui.step = idx;
      ui.activeDoc = studioData.stages[idx].doc as StudioDocId;
      ui.showHint = false;
      ui.startMs = Date.now();
      rerender();
    }
    return true;
  }
  if (action === 'select-work') {
    const idx = Number(btn.dataset.work);
    if (Number.isInteger(idx) && idx >= 0 && idx < studioData.workshop.length) {
      ui.workIdx = idx;
      ui.activeDoc = studioData.workshop[idx].doc as StudioDocId;
      ui.showOutput = false;
      ui.startMs = Date.now();
      rerender();
    }
    return true;
  }
  if (action === 'check-stage') {
    const stage = studioData.stages[ui.step];
    const effFields = getEffectiveStageFields(ui.step);
    const draft = getStageDraft(ui.step);
    const res = evaluateStudioFields(effFields, draft);
    ui.stageChecks[ui.step] = res.checks;
    if (res.allCorrect && !s.studio.completedStages.includes(ui.step)) {
      s.studio.completedStages.push(ui.step);
    }
    appendImmutableAttempt(s, 'studio', {
      module: 'stage',
      id: `${studioData.caseData.id}-stage-${ui.step + 1}`,
      area: stage.name,
      title: `DAM · ${stage.name}`,
      mode: 'learn',
      seconds: Math.floor((Date.now() - ui.startMs) / 1000),
      read: 1,
      totalAnnex: 1,
      hinted: ui.showHint,
      helpLevel: ui.showHint ? 1 : 0,
      glossaryOpened: ui.glossaryUsed,
      auditConfirmed: true,
      engaged: true,
      accuracy: res.accuracy,
      ok: res.allCorrect,
      valid: res.allCorrect,
      action: 'check',
      critical: false,
      checks: res.checks,
    });
    rerender();
    return true;
  }
  if (action === 'check-work') {
    const w = studioData.workshop[ui.workIdx];
    const draft = getWorkDraft(ui.workIdx);
    const res = evaluateStudioFields(w.fields, draft);
    ui.workChecks[ui.workIdx] = res.checks;
    if (res.allCorrect && !s.studio.completedWork.includes(ui.workIdx)) {
      s.studio.completedWork.push(ui.workIdx);
    }
    appendImmutableAttempt(s, 'studio', {
      module: 'work',
      id: `${studioData.caseData.id}-work-${ui.workIdx + 1}`,
      area: 'Taller de documentos',
      title: w.name,
      mode: 'learn',
      seconds: Math.floor((Date.now() - ui.startMs) / 1000),
      read: 1,
      totalAnnex: 1,
      hinted: false,
      helpLevel: 0,
      glossaryOpened: ui.glossaryUsed,
      auditConfirmed: true,
      engaged: true,
      accuracy: res.accuracy,
      ok: res.allCorrect,
      valid: res.allCorrect,
      action: 'check',
      critical: false,
      checks: res.checks,
    });
    rerender();
    return true;
  }

  return false;
}

export function handleStudioInput(target: HTMLElement): boolean {
  const key = target.dataset.stField;
  const scope = target.dataset.stScope;
  if (
    !key ||
    !(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    return false;
  }
  if (scope === 'stage') {
    setStageField(ui.step, key, target.value);
    return true;
  }
  if (scope === 'work') {
    setWorkField(ui.workIdx, key, target.value);
    return true;
  }
  return false;
}
