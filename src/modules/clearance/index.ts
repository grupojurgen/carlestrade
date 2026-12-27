import {
  evaluateClearanceScenario,
  evaluateStepDecision,
  getScenarioMaxPoints,
  type ClearanceSummary,
  type ClearanceVerdict,
  type StepDecisionResult,
} from '../../core/scoring';
import { clearanceScenarios } from '../../data';
import type { ClearanceScenario } from '../../data/schemas/clearance';
import {
  getProgress,
  recordClearanceAttempt,
  setLastActivity,
} from '../../state/storage';
import { esc } from '../../ui/escape';

type LevelFilter = 'all' | ClearanceScenario['level'];

interface ClearanceSessionState {
  levelFilter: LevelFilter;
  activeId: string | null;
  currentStep: number;
  decisions: (StepDecisionResult | null)[];
  completed: boolean;
  lastSummary: ClearanceSummary | null;
}

const state: ClearanceSessionState = {
  levelFilter: 'all',
  activeId: null,
  currentStep: 0,
  decisions: [],
  completed: false,
  lastSummary: null,
};

const LEVEL_LABELS: Record<ClearanceScenario['level'], string> = {
  basico: 'Básico',
  intermedio: 'Intermedio',
  avanzado: 'Avanzado',
  experto: 'Experto',
};

const VERDICT_META: Record<
  ClearanceVerdict,
  { chip: string; chipCls: string; title: string; subtitle: string }
> = {
  approved: {
    chip: 'Despacho conforme',
    chipCls: 'ok',
    title: 'Gestión operativa conforme sin incidencias críticas',
    subtitle: 'Tomaste la decisión óptima en cada etapa del despacho.',
  },
  observed: {
    chip: 'Con observaciones',
    chipCls: 'gold',
    title: 'Despacho con observaciones por corregir',
    subtitle:
      'Evitaste incidencias críticas, pero hubo al menos una decisión mejorable.',
  },
  critical: {
    chip: 'Incidencia crítica',
    chipCls: 'err',
    title: 'Se registró una incidencia crítica de control aduanero',
    subtitle:
      'Una decisión comprometió el cumplimiento normativo o la seguridad de la carga.',
  },
};

function syncActiveScenario(sc: ClearanceScenario): void {
  if (state.activeId !== sc.id) {
    state.activeId = sc.id;
    state.currentStep = 0;
    state.decisions = sc.steps.map(() => null);
    state.completed = false;
    state.lastSummary = null;
    setLastActivity(`#/clearance/${sc.id}`, `Despacho · ${sc.title}`);
  }
}

function renderScenarioList(): string {
  const progress = getProgress().clearance;
  const filtered =
    state.levelFilter === 'all'
      ? clearanceScenarios
      : clearanceScenarios.filter((s) => s.level === state.levelFilter);

  const approvedCount = clearanceScenarios.filter(
    (s) => progress[s.id]?.passed,
  ).length;
  const nextPending =
    clearanceScenarios.find((s) => !progress[s.id]?.passed) ??
    clearanceScenarios[0];

  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Módulo 3 · Operación y Control Aduanero</div>
        <h1>Escenarios operativos de despacho</h1>
      </div>
      <div class="row">
        <span class="chip ${approvedCount === clearanceScenarios.length ? 'ok' : 'gold'}">
          ${approvedCount}/${clearanceScenarios.length} conformes
        </span>
      </div>
    </div>

    <section class="card">
      <div class="row between">
        <div class="row" role="group" aria-label="Filtrar escenarios por nivel">
          ${(['all', 'intermedio', 'avanzado', 'experto'] as const)
            .map(
              (lvl) => `
            <button
              type="button"
              class="pill-btn ${state.levelFilter === lvl ? 'active' : ''}"
              data-clr-action="filter-level"
              data-level="${lvl}"
              aria-pressed="${state.levelFilter === lvl}"
            >${lvl === 'all' ? 'Todos' : LEVEL_LABELS[lvl]}</button>
          `,
            )
            .join('')}
        </div>
        <a class="btn primary" href="#/clearance/${esc(nextPending.id)}">
          ${approvedCount > 0 && approvedCount < clearanceScenarios.length ? 'Siguiente escenario →' : 'Iniciar escenario →'}
        </a>
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Listado de escenarios de despacho">
      ${filtered
        .map((sc) => {
          const prev = progress[sc.id];
          const lvlCls = sc.level === 'experto' ? 'err' : 'gold';
          const statusChip = prev
            ? `<span class="chip ${VERDICT_META[prev.bestVerdict].chipCls}">${VERDICT_META[prev.bestVerdict].chip} · ${prev.bestPercentage}%</span>`
            : `<span class="chip ${lvlCls}">${LEVEL_LABELS[sc.level]}</span>`;
          return `
          <article class="card inc-case-card">
            <div class="row between">
              <span class="chip">${esc(sc.area)}</span>
              ${statusChip}
            </div>
            <h2>${esc(sc.title)}</h2>
            <p class="clr-client"><b>Cliente:</b> ${esc(sc.client)}</p>
            <p class="muted">${esc(sc.brief)}</p>
            <div class="inc-card-foot row between">
              <span class="mono muted">${sc.steps.length} pasos · ${getScenarioMaxPoints(sc)} pts${sc.sourceRef ? ' · ' + esc(sc.sourceRef) : ''}</span>
              <a class="btn ${prev?.passed ? '' : 'primary'}" href="#/clearance/${esc(sc.id)}">
                ${prev ? 'Repasar' : 'Iniciar'}
              </a>
            </div>
          </article>
        `;
        })
        .join('')}
    </section>
  `;
}

function renderTimeline(sc: ClearanceScenario): string {
  return `
    <ol class="clr-timeline" aria-label="Etapas del escenario">
      ${sc.steps
        .map((step, i) => {
          const dec = state.decisions[i];
          const isCurrent = !state.completed && i === state.currentStep;
          const stepCls = dec
            ? dec.isCritical
              ? 'is-critical'
              : dec.isBest
                ? 'is-ok'
                : 'is-warn'
            : isCurrent
              ? 'is-current'
              : 'is-upcoming';
          const badge = dec
            ? dec.isCritical
              ? '!'
              : dec.isBest
                ? '✓'
                : '•'
            : String(i + 1);
          return `
          <li class="clr-step-node ${stepCls}" ${isCurrent ? 'aria-current="step"' : ''}>
            <span class="clr-step-dot mono">${badge}</span>
            <span class="clr-step-label">${esc(step.stageLabel)}</span>
          </li>
        `;
        })
        .join('')}
    </ol>
  `;
}

function renderSummary(
  sc: ClearanceScenario,
  summary: ClearanceSummary,
): string {
  const idx = clearanceScenarios.findIndex((s) => s.id === sc.id);
  const nextSc = clearanceScenarios[(idx + 1) % clearanceScenarios.length];
  const meta = VERDICT_META[summary.verdict];

  return `
    <section class="card inc-feedback ${summary.passed ? 'is-ok' : 'is-err'}" aria-live="polite">
      <div class="row between">
        <div>
          <div class="kicker">Resumen final del despacho</div>
          <h2>${esc(meta.title)}</h2>
          <p class="muted">${esc(meta.subtitle)}</p>
        </div>
        <span class="chip ${meta.chipCls}">${esc(meta.chip)}</span>
      </div>

      <div class="val-calc-summary">
        <div class="val-kpi accent">
          <small>Puntaje obtenido</small>
          <b class="mono">${summary.totalPoints} / ${summary.maxPoints} pts (${summary.percentage}%)</b>
        </div>
        <div class="val-kpi">
          <small>Decisiones óptimas</small>
          <b class="mono">${summary.bestCount} / ${summary.totalSteps}</b>
        </div>
        <div class="val-kpi">
          <small>Incidencias críticas</small>
          <b class="mono">${summary.criticalCount}</b>
        </div>
      </div>

      <div class="val-cascade" role="list" aria-label="Detalle de decisiones">
        ${summary.steps
          .map(
            (s) => `
          <div class="val-review-step ${s.isBest ? 'ok' : 'err'}" role="listitem">
            <div class="row between">
              <b>${esc(s.stageLabel)}</b>
              <span class="chip ${s.isCritical ? 'err' : s.isBest ? 'ok' : 'gold'}">
                ${s.isCritical ? 'Incidencia crítica' : s.isBest ? '+' + s.pointsEarned + ' pts · Óptima' : '+' + s.pointsEarned + ' pts · Mejorable'}
              </span>
            </div>
            <p><b>Tu decisión:</b> ${esc(s.chosen.text)}</p>
            ${
              !s.isBest
                ? `<p class="clr-best-note"><b>Actuación óptima:</b> ${esc(s.best.text)}</p>`
                : ''
            }
            <p class="muted">${esc(s.chosen.feedback)}</p>
          </div>
        `,
          )
          .join('')}
      </div>

      <p class="muted val-footnote">
        <b>Referencia técnica:</b> ${esc(sc.legalNote)}
        ${sc.reviewStatus ? ` · <em>${esc(sc.reviewStatus)}</em>` : ''}
      </p>

      <div class="row between inc-result-actions">
        <button type="button" class="btn" data-clr-action="retry">Reintentar escenario</button>
        <div class="row">
          <a class="btn" href="#/clearance">Todos los escenarios</a>
          <a class="btn primary" href="#/clearance/${esc(nextSc.id)}">Siguiente escenario →</a>
        </div>
      </div>
    </section>
  `;
}

function renderScenarioPlayer(sc: ClearanceScenario): string {
  const idx = clearanceScenarios.findIndex((s) => s.id === sc.id);
  const maxPoints = getScenarioMaxPoints(sc);
  const earnedSoFar = state.decisions.reduce(
    (sum, d) => sum + (d?.pointsEarned ?? 0),
    0,
  );
  const criticalSoFar = state.decisions.filter((d) => d?.isCritical).length;

  let body = '';
  if (state.completed && state.lastSummary) {
    body = renderSummary(sc, state.lastSummary);
  } else {
    const step = sc.steps[state.currentStep];
    const currentDecision = state.decisions[state.currentStep];
    const isLast = state.currentStep === sc.steps.length - 1;

    body = `
      <section class="card">
        <div class="row between">
          <span class="chip gold">${esc(step.stageLabel)}</span>
          <span class="mono muted">Paso ${state.currentStep + 1} de ${sc.steps.length}</span>
        </div>

        <p class="clr-context">${esc(step.context)}</p>

        ${
          step.evidence && step.evidence.length > 0
            ? `
          <div class="clr-evidence" aria-label="Evidencia del expediente">
            <div class="kicker">Evidencia del expediente</div>
            <dl class="val-doc-rows">
              ${step.evidence
                .map(
                  (ev) => `
                <div class="val-doc-row">
                  <dt>${esc(ev.label)}</dt>
                  <dd class="mono">${esc(ev.value)}</dd>
                </div>
              `,
                )
                .join('')}
            </dl>
          </div>
        `
            : ''
        }

        <h3 class="clr-question">${esc(step.question)}</h3>

        <div class="clr-options" role="group" aria-label="Opciones de decisión">
          ${step.options
            .map((opt) => {
              const isChosen = currentDecision?.chosen.id === opt.id;
              const optCls = !currentDecision
                ? ''
                : opt.isBest
                  ? 'is-best'
                  : isChosen
                    ? opt.critical
                      ? 'is-critical'
                      : 'is-wrong'
                    : 'is-muted';
              return `
              <button
                type="button"
                class="clr-option ${optCls}"
                data-clr-action="choose"
                data-option-id="${esc(opt.id)}"
                ${currentDecision ? 'disabled' : ''}
              >
                <span class="clr-option-text">${esc(opt.text)}</span>
                ${
                  currentDecision && (isChosen || opt.isBest)
                    ? `<span class="chip ${opt.isBest ? 'ok' : opt.critical ? 'err' : 'gold'}">${opt.isBest ? '+' + opt.points + ' pts' : opt.critical ? 'Crítico' : '0 pts'}</span>`
                    : ''
                }
              </button>
            `;
            })
            .join('')}
        </div>

        ${
          currentDecision
            ? `
          <div class="clr-feedback ${currentDecision.isCritical ? 'is-critical' : currentDecision.isBest ? 'is-ok' : 'is-warn'}" aria-live="polite">
            <div class="row between">
              <b>
                ${
                  currentDecision.isCritical
                    ? 'Incidencia crítica detectada'
                    : currentDecision.isBest
                      ? 'Decisión óptima (+' + currentDecision.pointsEarned + ' pts)'
                      : 'Decisión no óptima (+' + currentDecision.pointsEarned + ' pts)'
                }
              </b>
              <span class="chip ${currentDecision.isCritical ? 'err' : currentDecision.isBest ? 'ok' : 'gold'}">
                ${currentDecision.isCritical ? 'Alto riesgo' : currentDecision.isBest ? 'Correcto' : 'Revisar'}
              </span>
            </div>
            <p>${esc(currentDecision.chosen.feedback)}</p>
            <div class="row between clr-next-bar">
              <span class="muted">${isLast ? 'Último paso completado.' : 'Avanza al siguiente paso del despacho.'}</span>
              <button type="button" class="btn primary" data-clr-action="next-step">
                ${isLast ? 'Ver resumen final →' : 'Siguiente paso →'}
              </button>
            </div>
          </div>
        `
            : ''
        }
      </section>
    `;
  }

  return `
    <div class="row between">
      <a class="btn" href="#/clearance">← Volver a escenarios</a>
      <div class="row">
        <span class="chip gold mono">Puntaje: ${earnedSoFar}/${maxPoints} pts</span>
        ${criticalSoFar > 0 ? `<span class="chip err">Incidencias críticas: ${criticalSoFar}</span>` : ''}
      </div>
    </div>

    <section class="card clr-header-card">
      <div class="row between">
        <div class="row">
          <span class="chip ${sc.level === 'experto' ? 'err' : 'gold'}">${LEVEL_LABELS[sc.level]}</span>
          <span class="chip">${esc(sc.area)}</span>
          ${sc.sourceRef ? `<span class="mono muted">${esc(sc.sourceRef)}</span>` : ''}
        </div>
        <span class="mono muted">Escenario ${idx + 1} de ${clearanceScenarios.length}</span>
      </div>
      <h1>${esc(sc.title)}</h1>
      <p class="muted"><b>${esc(sc.client)}</b> · ${esc(sc.brief)}</p>
      ${renderTimeline(sc)}
    </section>

    ${body}
  `;
}

export function renderClearanceView(param?: string): string {
  if (param) {
    const found = clearanceScenarios.find((s) => s.id === param);
    if (found) {
      syncActiveScenario(found);
      return renderScenarioPlayer(found);
    }
  }
  return renderScenarioList();
}

export function handleClearanceAction(
  target: HTMLElement,
  param: string | undefined,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-clr-action]');
  if (!btn) return false;
  const action = btn.dataset.clrAction;

  if (action === 'filter-level') {
    state.levelFilter = (btn.dataset.level as LevelFilter) || 'all';
    rerender();
    return true;
  }

  if (!param) return false;
  const sc = clearanceScenarios.find((s) => s.id === param);
  if (!sc) return false;

  if (action === 'choose') {
    const optionId = btn.dataset.optionId;
    if (!optionId || state.decisions[state.currentStep]) return true;
    const step = sc.steps[state.currentStep];
    state.decisions[state.currentStep] = evaluateStepDecision(
      step,
      state.currentStep,
      optionId,
    );
    rerender();
    return true;
  }

  if (action === 'next-step') {
    if (!state.decisions[state.currentStep]) return true;
    if (state.currentStep < sc.steps.length - 1) {
      state.currentStep += 1;
    } else {
      const ids = state.decisions.map((d) => d!.chosen.id);
      const summary = evaluateClearanceScenario(sc, ids);
      state.lastSummary = summary;
      state.completed = true;
      recordClearanceAttempt(summary);
    }
    rerender();
    return true;
  }

  if (action === 'retry') {
    state.currentStep = 0;
    state.decisions = sc.steps.map(() => null);
    state.completed = false;
    state.lastSummary = null;
    rerender();
    return true;
  }

  return false;
}
