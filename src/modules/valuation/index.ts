import {
  evaluateValuationExercise,
  type ExerciseEvaluation,
} from '../../core/valuation';
import { valuationExercises } from '../../data';
import type { ValuationExercise } from '../../data/schemas/valuation';
import {
  getProgress,
  recordValuationAttempt,
  setLastActivity,
} from '../../state/storage';
import { esc } from '../../ui/escape';
import {
  applyCalculatorPreset,
  handleCalculatorInput,
  renderValuationCalculator,
} from './calculator';

type LevelFilter = 'all' | ValuationExercise['level'];

interface ValuationSessionState {
  levelFilter: LevelFilter;
  activeId: string | null;
  draft: Record<string, string>;
  evaluation: ExerciseEvaluation | null;
  showHint: boolean;
  mobilePane: 'docs' | 'sheet';
}

const state: ValuationSessionState = {
  levelFilter: 'all',
  activeId: null,
  draft: {},
  evaluation: null,
  showHint: false,
  mobilePane: 'docs',
};

const LEVEL_LABELS: Record<ValuationExercise['level'], string> = {
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
  experto: 'Experto',
};

function initDraft(ex: ValuationExercise): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of ex.steps) {
    out[s.key] = s.initial !== undefined ? String(s.initial) : '';
  }
  return out;
}

function syncActiveExercise(ex: ValuationExercise): void {
  if (state.activeId !== ex.id) {
    state.activeId = ex.id;
    state.draft = initDraft(ex);
    state.evaluation = null;
    state.showHint = false;
    state.mobilePane = 'docs';
    setLastActivity(`#/valuation/${ex.id}`, `Valoración · ${ex.title}`);
  }
}

function renderSubnav(isCalc: boolean): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Módulo 2 · OMC &amp; SUNAT</div>
        <h1>Valoración aduanera y tributos</h1>
      </div>
      <div class="seg-tabs" role="tablist" aria-label="Vista de Valoración">
        <a
          role="tab"
          aria-selected="${!isCalc}"
          class="seg-tab ${!isCalc ? 'active' : ''}"
          href="#/valuation"
        >Ejercicios (${valuationExercises.length})</a>
        <a
          role="tab"
          aria-selected="${isCalc}"
          class="seg-tab ${isCalc ? 'active' : ''}"
          href="#/valuation/calculadora"
        >Calculadora libre</a>
      </div>
    </div>
  `;
}

function renderExerciseList(): string {
  const progress = getProgress().valuation;
  const filtered =
    state.levelFilter === 'all'
      ? valuationExercises
      : valuationExercises.filter((e) => e.level === state.levelFilter);

  const solvedCount = valuationExercises.filter((e) => progress[e.id]?.passed).length;
  const nextUnsolved =
    valuationExercises.find((e) => !progress[e.id]?.passed) ??
    valuationExercises[0];

  return `
    ${renderSubnav(false)}

    <section class="card">
      <div class="row between">
        <div class="row" role="group" aria-label="Filtrar ejercicios por nivel">
          ${(['all', 'intermedio', 'avanzado', 'experto'] as const)
            .map(
              (lvl) => `
            <button
              type="button"
              class="pill-btn ${state.levelFilter === lvl ? 'active' : ''}"
              data-val-action="filter-level"
              data-level="${lvl}"
              aria-pressed="${state.levelFilter === lvl}"
            >${lvl === 'all' ? 'Todos' : LEVEL_LABELS[lvl]}</button>
          `,
            )
            .join('')}
        </div>
        <div class="row">
          <span class="chip ${solvedCount === valuationExercises.length ? 'ok' : 'gold'}">
            ${solvedCount}/${valuationExercises.length} resueltos
          </span>
          <a class="btn primary" href="#/valuation/${esc(nextUnsolved.id)}">
            ${solvedCount > 0 && solvedCount < valuationExercises.length ? 'Siguiente pendiente →' : 'Iniciar ejercicio →'}
          </a>
        </div>
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Listado de ejercicios de valoración">
      ${filtered
        .map((ex) => {
          const entry = progress[ex.id];
          const solved = Boolean(entry?.passed);
          const lvlCls =
            solved ? 'ok' : ex.level === 'experto' ? 'err' : 'gold';
          const badgeText = solved
            ? 'Resuelto · 100%'
            : entry
              ? `Mejor: ${entry.bestAccuracy}%`
              : LEVEL_LABELS[ex.level];
          return `
          <article class="card inc-case-card">
            <div class="row between">
              <span class="chip ${lvlCls}">${badgeText}</span>
              <span class="mono muted">${ex.steps.length} pasos · ${ex.taxYear}</span>
            </div>
            <h2>${esc(ex.title)}</h2>
            <p class="muted">${esc(ex.brief)}</p>
            <div class="inc-card-foot row between">
              ${ex.sourceRef ? `<span class="mono muted">${esc(ex.sourceRef)}</span>` : '<span></span>'}
              <a class="btn ${solved ? '' : 'primary'}" href="#/valuation/${esc(ex.id)}">
                ${solved ? 'Repasar' : 'Resolver'}
              </a>
            </div>
          </article>
        `;
        })
        .join('')}
    </section>
  `;
}

function formatExpected(val: number | string): string {
  if (typeof val === 'number') {
    return val.toLocaleString('en-US', {
      minimumFractionDigits: Number.isInteger(val) ? 0 : 2,
      maximumFractionDigits: 2,
    });
  }
  return val;
}

function renderExercisePlayer(ex: ValuationExercise): string {
  const idx = valuationExercises.findIndex((e) => e.id === ex.id);
  const nextEx = valuationExercises[(idx + 1) % valuationExercises.length];
  const res = state.evaluation;

  return `
    ${renderSubnav(false)}

    <div class="row between">
      <a class="btn" href="#/valuation">← Volver a ejercicios</a>
      <span class="mono muted">Ejercicio ${idx + 1} de ${valuationExercises.length}${ex.sourceRef ? ' · ' + esc(ex.sourceRef) : ''}</span>
    </div>

    <section class="card">
      <div class="row between">
        <div class="row">
          <span class="chip ${ex.level === 'experto' ? 'err' : 'gold'}">${LEVEL_LABELS[ex.level]}</span>
          <span class="chip">Año fiscal ${ex.taxYear}</span>
        </div>
        <button
          type="button"
          class="btn"
          data-val-action="toggle-hint"
          aria-expanded="${state.showHint}"
        >${state.showHint ? 'Ocultar pista' : 'Ver pista'}</button>
      </div>
      <h2>${esc(ex.title)}</h2>
      <p>${esc(ex.brief)}</p>
      ${state.showHint ? `<p class="inc-hint-inline" role="note">${esc(ex.hint)}</p>` : ''}
    </section>

    <div class="val-mobile-tabs" role="tablist" aria-label="Cambiar panel en móvil">
      <button
        type="button"
        role="tab"
        aria-selected="${state.mobilePane === 'docs'}"
        class="seg-tab ${state.mobilePane === 'docs' ? 'active' : ''}"
        data-val-action="mobile-pane"
        data-pane="docs"
      >Documentos (${ex.documents.length + ex.annexes.length})</button>
      <button
        type="button"
        role="tab"
        aria-selected="${state.mobilePane === 'sheet'}"
        class="seg-tab ${state.mobilePane === 'sheet' ? 'active' : ''}"
        data-val-action="mobile-pane"
        data-pane="sheet"
      >Hoja de cálculo (${ex.steps.length})</button>
    </div>

    <div class="val-split" data-mobile-pane="${state.mobilePane}">
      <div class="val-col val-col-docs">
        ${ex.documents
          .map(
            (doc) => `
          <article class="card val-doc">
            <div class="kicker">Documento comercial</div>
            <h3>${esc(doc.title)}</h3>
            <dl class="val-doc-rows">
              ${doc.rows
                .map(
                  ([k, v]) => `
                <div class="val-doc-row">
                  <dt>${esc(k)}</dt>
                  <dd class="mono">${esc(v)}</dd>
                </div>
              `,
                )
                .join('')}
            </dl>
          </article>
        `,
          )
          .join('')}

        <section class="card">
          <div class="kicker">Anexos técnicos (${ex.annexes.length})</div>
          <div class="val-annexes">
            ${ex.annexes
              .map(
                (an, i) => `
              <details class="val-annex" ${i === 0 ? 'open' : ''}>
                <summary>${esc(an.title)}</summary>
                <p>${esc(an.text)}</p>
              </details>
            `,
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="card val-col val-col-sheet">
        <div class="row between">
          <div>
            <div class="kicker">Hoja de liquidación</div>
            <h3>Completa paso a paso</h3>
          </div>
          <a class="btn" href="#/valuation/calculadora">Calculadora</a>
        </div>

        <form class="val-steps-form" data-val-form="true" novalidate>
          ${ex.steps
            .map((step, i) => {
              const val = state.draft[step.key] ?? '';
              const check = res?.steps[i];
              const cls = check ? (check.ok ? 'is-ok' : 'is-err') : '';
              return `
              <div class="field val-step-field ${cls}">
                <label for="val-f-${esc(step.key)}">
                  <span class="mono muted">${i + 1}.</span> ${esc(step.label)}
                </label>
                ${
                  step.kind === 'select' && step.options
                    ? `
                  <select
                    id="val-f-${esc(step.key)}"
                    data-val-field="${esc(step.key)}"
                    ${res ? 'disabled' : ''}
                  >
                    <option value="">Selecciona una opción...</option>
                    ${step.options
                      .map(
                        (opt) =>
                          `<option value="${esc(opt)}" ${val === opt ? 'selected' : ''}>${esc(opt)}</option>`,
                      )
                      .join('')}
                  </select>
                `
                    : `
                  <input
                    id="val-f-${esc(step.key)}"
                    type="number"
                    step="any"
                    inputmode="decimal"
                    class="mono"
                    data-val-field="${esc(step.key)}"
                    value="${esc(val)}"
                    placeholder="0.00"
                    autocomplete="off"
                    ${res ? 'disabled' : ''}
                  />
                `
                }
              </div>
            `;
            })
            .join('')}

          ${
            !res
              ? `
            <div class="row between inc-submit-bar">
              <button type="button" class="btn" data-val-action="reset-draft">Limpiar</button>
              <button type="submit" class="btn primary">Verificar liquidación</button>
            </div>
          `
              : ''
          }
        </form>
      </section>
    </div>

    ${
      res
        ? `
      <section class="card inc-feedback ${res.allCorrect ? 'is-ok' : 'is-err'}" aria-live="polite">
        <div class="row between">
          <div>
            <div class="kicker">${res.allCorrect ? 'Liquidación conforme' : 'Desglose paso a paso'}</div>
            <h2>
              ${
                res.allCorrect
                  ? `¡Excelente! ${res.correctCount}/${res.totalCount} pasos correctos`
                  : `${res.correctCount}/${res.totalCount} pasos correctos (${res.accuracy}%)`
              }
            </h2>
          </div>
          <span class="chip ${res.allCorrect ? 'ok' : 'err'}">
            ${res.accuracy}% de precisión
          </span>
        </div>

        <p>${esc(ex.summary)}</p>

        <div class="val-cascade" role="list" aria-label="Revisión paso a paso">
          ${res.steps
            .map((s, i) => {
              const isFirstErr = i === res.firstErrorIndex;
              const deltaText =
                !s.ok && s.delta !== null
                  ? `Diferencia: ${s.delta > 0 ? '+' : ''}${s.delta.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
                  : '';
              return `
              <div class="val-review-step ${s.ok ? 'ok' : 'err'} ${isFirstErr ? 'first-err' : ''}" role="listitem">
                <div class="row between">
                  <b><span class="mono">${i + 1}.</span> ${esc(s.label)}</b>
                  <span class="chip ${s.ok ? 'ok' : 'err'}">
                    ${s.ok ? 'Correcto' : isFirstErr ? 'Primer desvío' : 'Revisar'}
                  </span>
                </div>
                <div class="val-review-nums mono">
                  <span>Tu respuesta: <b>${s.actual === '' ? '(vacío)' : esc(s.actual)}</b></span>
                  <span>Esperado: <b>${esc(formatExpected(s.expected))}</b></span>
                  ${deltaText ? `<span class="val-delta">${esc(deltaText)}</span>` : ''}
                </div>
                <div class="mono val-formula">Fórmula: ${esc(s.formula)}</div>
                <p class="muted">${esc(s.explanation)}</p>
              </div>
            `;
            })
            .join('')}
        </div>

        <p class="muted val-footnote"><b>Base técnica:</b> ${esc(ex.legalBasis)}</p>

        <div class="row between inc-result-actions">
          <button type="button" class="btn" data-val-action="retry-exercise">Reintentar ejercicio</button>
          <div class="row">
            <a class="btn" href="#/valuation/calculadora">Abrir calculadora</a>
            <a class="btn primary" href="#/valuation/${esc(nextEx.id)}">Siguiente ejercicio →</a>
          </div>
        </div>
      </section>
    `
        : ''
    }
  `;
}

export function renderValuationView(param?: string): string {
  if (param === 'calculadora') {
    return `${renderSubnav(true)}${renderValuationCalculator()}`;
  }
  if (param) {
    const found = valuationExercises.find((e) => e.id === param);
    if (found) {
      syncActiveExercise(found);
      return renderExercisePlayer(found);
    }
  }
  return renderExerciseList();
}

export function handleValuationClick(
  target: HTMLElement,
  param: string | undefined,
  rerender: () => void,
): boolean {
  const presetBtn = target.closest<HTMLElement>('[data-val-preset]');
  if (presetBtn && presetBtn.dataset.valPreset) {
    return applyCalculatorPreset(presetBtn.dataset.valPreset, rerender);
  }

  const btn = target.closest<HTMLElement>('[data-val-action]');
  if (!btn) return false;
  const action = btn.dataset.valAction;

  if (action === 'filter-level') {
    state.levelFilter = (btn.dataset.level as LevelFilter) || 'all';
    rerender();
    return true;
  }

  if (action === 'toggle-hint') {
    state.showHint = !state.showHint;
    rerender();
    return true;
  }

  if (action === 'mobile-pane') {
    const pane = btn.dataset.pane;
    if (pane === 'docs' || pane === 'sheet') {
      state.mobilePane = pane;
      rerender();
    }
    return true;
  }

  if (action === 'reset-draft') {
    if (!param) return true;
    const found = valuationExercises.find((e) => e.id === param);
    if (found) {
      state.draft = initDraft(found);
      rerender();
    }
    return true;
  }

  if (action === 'retry-exercise') {
    if (!param) return true;
    const found = valuationExercises.find((e) => e.id === param);
    if (found) {
      state.draft = initDraft(found);
      state.evaluation = null;
      rerender();
    }
    return true;
  }

  return false;
}

export function handleValuationInput(target: HTMLElement): boolean {
  if (handleCalculatorInput(target)) return true;

  const fieldKey = target.dataset.valField;
  if (
    fieldKey &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    state.draft[fieldKey] = target.value;
    return true;
  }
  return false;
}

export function handleValuationSubmit(
  form: HTMLFormElement,
  param: string | undefined,
  rerender: () => void,
): boolean {
  if (form.dataset.valForm !== 'true' || !param) return false;
  const ex = valuationExercises.find((e) => e.id === param);
  if (!ex) return false;

  const res = evaluateValuationExercise(ex, state.draft);
  state.evaluation = res;
  recordValuationAttempt(ex.id, res.allCorrect, res.accuracy);
  rerender();
  return true;
}
