import {
  evaluateIncotermAnswer,
  getRuleByCode,
  groupRulesByFamily,
  type IncotermEvaluation,
} from '../../core/incoterms';
import { incotermCases, incotermRules } from '../../data';
import type { IncotermCase, IncotermCode } from '../../data/schemas/incoterms';
import {
  getProgress,
  recordIncotermAttempt,
  setLastActivity,
} from '../../state/storage';
import { esc } from '../../ui/escape';
import { renderIncotermChain } from './chain';

type LevelFilter = 'all' | IncotermCase['level'];

interface IncotermsSessionState {
  levelFilter: LevelFilter;
  explorerCode: IncotermCode;
  activeCaseId: string | null;
  selectedCode: IncotermCode | null;
  evaluation: IncotermEvaluation | null;
  compareTab: 'correct' | 'chosen';
  showHint: boolean;
}

const state: IncotermsSessionState = {
  levelFilter: 'all',
  explorerCode: 'FCA',
  activeCaseId: null,
  selectedCode: null,
  evaluation: null,
  compareTab: 'correct',
  showHint: false,
};

const LEVEL_LABELS: Record<IncotermCase['level'], string> = {
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
};

const MODE_LABELS: Record<IncotermCase['route']['mode'], string> = {
  maritimo: 'Marítimo',
  aereo: 'Aéreo',
  terrestre: 'Terrestre',
  multimodal: 'Multimodal',
};

function syncActiveCase(item: IncotermCase): void {
  if (state.activeCaseId !== item.id) {
    state.activeCaseId = item.id;
    state.selectedCode = null;
    state.evaluation = null;
    state.compareTab = 'correct';
    state.showHint = false;
    setLastActivity(`#/incoterms/${item.id}`, `Incoterms · ${item.title}`);
  }
}

function renderSubnav(isExplorer: boolean): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Módulo 1 · ICC 2020</div>
        <h1>Simulador de Incoterms 2020</h1>
      </div>
      <div class="seg-tabs" role="tablist" aria-label="Vista de Incoterms">
        <a
          role="tab"
          aria-selected="${!isExplorer}"
          class="seg-tab ${!isExplorer ? 'active' : ''}"
          href="#/incoterms"
        >Casos prácticos (${incotermCases.length})</a>
        <a
          role="tab"
          aria-selected="${isExplorer}"
          class="seg-tab ${isExplorer ? 'active' : ''}"
          href="#/incoterms/explorador"
        >Explorador (11 reglas)</a>
      </div>
    </div>
  `;
}

function renderCaseList(): string {
  const progress = getProgress().incoterms;
  const filtered =
    state.levelFilter === 'all'
      ? incotermCases
      : incotermCases.filter((c) => c.level === state.levelFilter);

  const solvedCount = incotermCases.filter((c) => progress[c.id]?.passed).length;
  const nextUnsolved =
    incotermCases.find((c) => !progress[c.id]?.passed) ?? incotermCases[0];

  return `
    ${renderSubnav(false)}

    <section class="card inc-toolbar">
      <div class="row between">
        <div class="row" role="group" aria-label="Filtrar casos por nivel">
          ${(['all', 'basico', 'intermedio', 'avanzado'] as const)
            .map(
              (lvl) => `
            <button
              type="button"
              class="pill-btn ${state.levelFilter === lvl ? 'active' : ''}"
              data-inc-action="filter-level"
              data-level="${lvl}"
              aria-pressed="${state.levelFilter === lvl}"
            >${lvl === 'all' ? 'Todos' : LEVEL_LABELS[lvl]}</button>
          `,
            )
            .join('')}
        </div>
        <div class="row">
          <span class="chip ${solvedCount === incotermCases.length ? 'ok' : 'gold'}">
            ${solvedCount}/${incotermCases.length} resueltos
          </span>
          <a class="btn primary" href="#/incoterms/${esc(nextUnsolved.id)}">
            ${solvedCount > 0 && solvedCount < incotermCases.length ? 'Siguiente pendiente →' : 'Iniciar caso →'}
          </a>
        </div>
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Listado de casos de Incoterms">
      ${filtered
        .map((item) => {
          const solved = Boolean(progress[item.id]?.passed);
          return `
          <article class="card inc-case-card">
            <div class="row between">
              <span class="chip">${MODE_LABELS[item.route.mode]}</span>
              <span class="chip ${solved ? 'ok' : 'gold'}">${solved ? 'Resuelto' : LEVEL_LABELS[item.level]}</span>
            </div>
            <h2>${esc(item.title)}</h2>
            <p class="inc-route mono">${esc(item.route.origin)} → ${esc(item.route.destination)}</p>
            <p class="muted">${esc(item.cargo)}</p>
            <div class="inc-card-foot">
              <a class="btn ${solved ? '' : 'primary'}" href="#/incoterms/${esc(item.id)}">
                ${solved ? 'Repasar caso' : 'Resolver caso'}
              </a>
            </div>
          </article>
        `;
        })
        .join('')}
    </section>
  `;
}

function renderCasePlayer(item: IncotermCase): string {
  const families = groupRulesByFamily(incotermRules);
  const evalRes = state.evaluation;
  const idx = incotermCases.findIndex((c) => c.id === item.id);
  const nextCase = incotermCases[(idx + 1) % incotermCases.length];

  const ruleToDisplay = evalRes
    ? state.compareTab === 'chosen' && !evalRes.isCorrect
      ? evalRes.chosenRule
      : evalRes.correctRule
    : null;

  return `
    ${renderSubnav(false)}

    <div class="row between">
      <a class="btn" href="#/incoterms">← Volver a casos</a>
      <span class="mono muted">Caso ${idx + 1} de ${incotermCases.length}</span>
    </div>

    <section class="card inc-scenario-card">
      <div class="row between">
        <div class="row">
          <span class="chip gold">${LEVEL_LABELS[item.level]}</span>
          <span class="chip">${MODE_LABELS[item.route.mode]}</span>
        </div>
        <span class="mono muted">${esc(item.route.origin)} → ${esc(item.route.destination)}</span>
      </div>

      <h2>${esc(item.title)}</h2>
      <p class="inc-cargo"><b>Mercancía:</b> ${esc(item.cargo)}</p>
      <p>${esc(item.scenario)}</p>

      <div class="inc-req-box">
        <b>Condiciones clave de la operación</b>
        <ul>
          ${item.requirements.map((req) => `<li>${esc(req)}</li>`).join('')}
        </ul>
      </div>

      <div class="row">
        <button
          type="button"
          class="btn"
          data-inc-action="toggle-hint"
          aria-expanded="${state.showHint}"
        >${state.showHint ? 'Ocultar pista' : 'Ver pista'}</button>
        ${
          state.showHint
            ? `<p class="inc-hint-inline" role="note">${esc(item.hint)}</p>`
            : ''
        }
      </div>
    </section>

    <section class="card">
      <div class="row between">
        <div>
          <h3>Elige el Incoterm® 2020 correcto</h3>
          <p class="muted">Agrupados por familia (E, F, C y D). Fíjate en el modo de transporte admitido.</p>
        </div>
        ${
          state.selectedCode && !evalRes
            ? `<span class="chip gold">Seleccionado: ${esc(state.selectedCode)}</span>`
            : ''
        }
      </div>

      <div class="inc-family-grid">
        ${families
          .map(
            (fam) => `
          <div class="inc-family">
            <div class="inc-family-head">
              <b>${esc(fam.title)}</b>
              <small class="muted">${esc(fam.subtitle)}</small>
            </div>
            <div class="inc-code-list">
              ${fam.rules
                .map((r) => {
                  const isSelected = state.selectedCode === r.code;
                  const isCorrectMark =
                    evalRes && r.code === evalRes.correctCode;
                  const isWrongMark =
                    evalRes && !evalRes.isCorrect && r.code === evalRes.chosenCode;
                  const stateCls = isCorrectMark
                    ? 'correct'
                    : isWrongMark
                      ? 'wrong'
                      : isSelected
                        ? 'selected'
                        : '';
                  return `
                  <button
                    type="button"
                    class="inc-choice ${stateCls}"
                    data-inc-action="select-code"
                    data-code="${esc(r.code)}"
                    aria-pressed="${isSelected}"
                    ${evalRes ? 'disabled' : ''}
                  >
                    <span class="mono inc-choice-code">${esc(r.code)}</span>
                    <span class="inc-choice-mode">${r.mode === 'maritime' ? 'Marítimo' : 'Multimodal'}</span>
                  </button>
                `;
                })
                .join('')}
            </div>
          </div>
        `,
          )
          .join('')}
      </div>

      ${
        !evalRes
          ? `
        <div class="row between inc-submit-bar">
          <span class="muted">
            ${
              state.selectedCode
                ? `Has elegido <b>${esc(state.selectedCode)}</b> (${esc(getRuleByCode(incotermRules, state.selectedCode).name)}).`
                : 'Selecciona una de las 11 reglas para verificar tu respuesta.'
            }
          </span>
          <button
            type="button"
            class="btn primary"
            data-inc-action="submit-case"
            ${state.selectedCode ? '' : 'disabled'}
          >Verificar respuesta</button>
        </div>
      `
          : ''
      }
    </section>

    ${
      evalRes && ruleToDisplay
        ? `
      <section class="card inc-feedback ${evalRes.isCorrect ? 'is-ok' : 'is-err'}" aria-live="polite">
        <div class="row between">
          <div>
            <div class="kicker">${evalRes.isCorrect ? 'Respuesta correcta' : 'Revisa la asignación de costos y riesgo'}</div>
            <h2>
              ${
                evalRes.isCorrect
                  ? `¡Bien! ${esc(evalRes.correctCode)} es la regla adecuada`
                  : `Elegiste ${esc(evalRes.chosenCode)}, pero la regla adecuada es ${esc(evalRes.correctCode)}`
              }
            </h2>
          </div>
          <span class="chip ${evalRes.isCorrect ? 'ok' : 'err'}">
            ${evalRes.isCorrect ? 'Conforme' : 'Por corregir'}
          </span>
        </div>

        ${
          evalRes.modeMismatch
            ? `<div class="inc-alert"><b>Atención al modo de transporte:</b> ${esc(evalRes.chosenCode)} es exclusivo de transporte marítimo y vías navegables interiores; este caso es <b>${MODE_LABELS[item.route.mode].toLowerCase()}</b>.</div>`
            : ''
        }

        <p>${esc(item.explanation)}</p>
        <div class="inc-trap-box">
          <b>Trampa frecuente:</b> ${esc(item.commonTrap)}
        </div>

        ${
          !evalRes.isCorrect
            ? `
          <div class="row inc-compare-bar" role="tablist" aria-label="Comparar reglas">
            <button
              type="button"
              role="tab"
              aria-selected="${state.compareTab === 'correct'}"
              class="pill-btn ${state.compareTab === 'correct' ? 'active' : ''}"
              data-inc-action="compare-tab"
              data-tab="correct"
            >Regla correcta (${esc(evalRes.correctCode)})</button>
            <button
              type="button"
              role="tab"
              aria-selected="${state.compareTab === 'chosen'}"
              class="pill-btn ${state.compareTab === 'chosen' ? 'active' : ''}"
              data-inc-action="compare-tab"
              data-tab="chosen"
            >Tu elección (${esc(evalRes.chosenCode)})</button>
          </div>
        `
            : ''
        }

        ${renderIncotermChain(ruleToDisplay, {
          headingPrefix:
            state.compareTab === 'chosen' && !evalRes.isCorrect
              ? `Comparativa · por qué ${evalRes.chosenCode} no encaja`
              : `Cadena logística · ${evalRes.correctCode}`,
        })}

        <div class="row between inc-result-actions">
          <button type="button" class="btn" data-inc-action="retry-case">Reintentar caso</button>
          <div class="row">
            <a class="btn" href="#/incoterms">Todos los casos</a>
            <a class="btn primary" href="#/incoterms/${esc(nextCase.id)}">Siguiente caso →</a>
          </div>
        </div>
      </section>
    `
        : ''
    }
  `;
}

function renderExplorer(): string {
  const multimodal = incotermRules.filter((r) => r.mode === 'multimodal');
  const maritime = incotermRules.filter((r) => r.mode === 'maritime');
  const activeRule = getRuleByCode(incotermRules, state.explorerCode);

  return `
    ${renderSubnav(true)}

    <section class="card">
      <div class="inc-explorer-groups">
        <div>
          <div class="kicker">Cualquier modo de transporte (7 reglas)</div>
          <div class="inc-explorer-pills" role="group" aria-label="Reglas para cualquier modo de transporte">
            ${multimodal
              .map(
                (r) => `
              <button
                type="button"
                class="pill-btn mono ${state.explorerCode === r.code ? 'active' : ''}"
                data-inc-action="explore-code"
                data-code="${esc(r.code)}"
                aria-pressed="${state.explorerCode === r.code}"
              >${esc(r.code)}</button>
            `,
              )
              .join('')}
          </div>
        </div>

        <div>
          <div class="kicker">Marítimo y vías navegables interiores (4 reglas)</div>
          <div class="inc-explorer-pills" role="group" aria-label="Reglas exclusivas de transporte marítimo">
            ${maritime
              .map(
                (r) => `
              <button
                type="button"
                class="pill-btn mono ${state.explorerCode === r.code ? 'active' : ''}"
                data-inc-action="explore-code"
                data-code="${esc(r.code)}"
                aria-pressed="${state.explorerCode === r.code}"
              >${esc(r.code)}</button>
            `,
              )
              .join('')}
          </div>
        </div>
      </div>

      ${renderIncotermChain(activeRule)}
    </section>
  `;
}

export function renderIncotermsView(param?: string): string {
  if (param === 'explorador') {
    return renderExplorer();
  }
  if (param) {
    const found = incotermCases.find((c) => c.id === param);
    if (found) {
      syncActiveCase(found);
      return renderCasePlayer(found);
    }
  }
  return renderCaseList();
}

export function handleIncotermsAction(
  target: HTMLElement,
  param: string | undefined,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-inc-action]');
  if (!btn) return false;

  const action = btn.dataset.incAction;
  if (action === 'filter-level') {
    state.levelFilter = (btn.dataset.level as LevelFilter) || 'all';
    rerender();
    return true;
  }

  if (action === 'explore-code') {
    const code = btn.dataset.code as IncotermCode | undefined;
    if (code) {
      state.explorerCode = code;
      rerender();
    }
    return true;
  }

  if (action === 'toggle-hint') {
    state.showHint = !state.showHint;
    rerender();
    return true;
  }

  if (action === 'select-code') {
    if (state.evaluation) return true;
    const code = btn.dataset.code as IncotermCode | undefined;
    if (code) {
      state.selectedCode = code;
      rerender();
    }
    return true;
  }

  if (action === 'submit-case') {
    if (!param || !state.selectedCode) return true;
    const item = incotermCases.find((c) => c.id === param);
    if (!item) return true;
    const res = evaluateIncotermAnswer(item, state.selectedCode, incotermRules);
    state.evaluation = res;
    state.compareTab = 'correct';
    recordIncotermAttempt(item.id, res.isCorrect, state.selectedCode);
    rerender();
    return true;
  }

  if (action === 'compare-tab') {
    const tab = btn.dataset.tab;
    if (tab === 'correct' || tab === 'chosen') {
      state.compareTab = tab;
      rerender();
    }
    return true;
  }

  if (action === 'retry-case') {
    state.selectedCode = null;
    state.evaluation = null;
    state.compareTab = 'correct';
    rerender();
    return true;
  }

  return false;
}
