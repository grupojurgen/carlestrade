import {
  checkDemoField,
  checkLessonAnswer,
  DIAGNOSTIC_ITEMS,
  evaluateDiagnostic,
  generateAcademyVariant,
  getRecommendedStep,
  getRouteProgress,
  type GeneratedVariant,
} from '../../core/academyEngine';
import {
  evaluateBankCase,
  requiresFieldAction,
  shuffledOptions,
  type BankEvalOutput,
} from '../../core/bankEngine';
import {
  academyRoutes,
  demoCaseData,
  totalAcademyDemos,
  totalAcademyLessons,
} from '../../data';
import type { AcademyRoute } from '../../data/schemas/academy';
import {
  appendImmutableAttempt,
  can,
  getAppState,
  ownRecords,
  saveAppState,
  type AttemptRecord,
} from '../../state/appState';
import { setLastActivity } from '../../state/storage';
import { esc } from '../../ui/escape';
import { openFloatingCalc } from '../../ui/floatingCalc';
import { openGlossaryModal } from '../../ui/glossaryModal';
import {
  renderStudioDocument,
  STUDIO_DOC_TABS,
  type StudioDocId,
} from '../../ui/studioDocs';
import { renderBankDocument } from '../bank/documents';

interface LessonSession {
  key: string;
  answer: string;
  checked: boolean;
  ok: boolean;
}

interface DemoSession {
  routeId: AcademyRoute['id'];
  stepIdx: number;
  activeDoc: StudioDocId;
  draft: Record<number, string>;
  passed: Set<number>;
  checkedStep: Record<number, boolean>;
}

interface VariantSession {
  variant: GeneratedVariant;
  stage: 'practice' | 'demonstrate';
  draft: Record<string, string>;
  read: Set<number>;
  marks: Set<string>;
  docTab: number;
  auditConfirmed: boolean;
  helpLevel: number;
  glossaryOpened: boolean;
  startMs: number;
  notice: string;
  result?: {
    evalOut: BankEvalOutput;
    record: AttemptRecord;
  };
}

let lessonSess: LessonSession | null = null;
let demoSess: DemoSession | null = null;
let variantSess: VariantSession | null = null;

const diagDraft: {
  profile: string;
  answers: Record<string, string>;
  result: ReturnType<typeof evaluateDiagnostic> | null;
} = {
  profile: '',
  answers: {},
  result: null,
};

function getOwnAcademyRecords(): AttemptRecord[] {
  const s = getAppState();
  return ownRecords(s.academy.records, s.prefs.participantId);
}

function getRoute(id: string): AcademyRoute | undefined {
  return academyRoutes.find((r) => r.id === id);
}

function renderAcademyHub(): string {
  const appState = getAppState();
  const ownRecs = getOwnAcademyRecords();

  if (!can('learning')) {
    return `
      <div class="inc-head">
        <div>
          <div class="kicker">Evaluación controlada</div>
          <h1>Academia CarlesTrade</h1>
        </div>
      </div>
      <div class="inc-case-grid">
        ${academyRoutes
          .map(
            (r) => `
          <article class="card inc-case-card">
            <h2>${esc(r.name)}</h2>
            <p class="muted">${esc(r.goal)}</p>
            <div><a class="btn primary" href="#/academy/ruta/${esc(r.id)}">Abrir evaluación autónoma</a></div>
          </article>
        `,
          )
          .join('')}
      </div>
    `;
  }

  const totalLessons = totalAcademyLessons();
  const doneLessons = academyRoutes.reduce(
    (sum, r) =>
      sum +
      r.lessons.filter((_, i) => Boolean(appState.academy.lessons[`${r.id}:${i}`]))
        .length,
    0,
  );
  const doneDemos = academyRoutes.filter((r) => appState.academy.demos[r.id]).length;
  const rec = getRecommendedStep(academyRoutes, appState.academy, ownRecs);

  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Aprendizaje progresivo · 6 rutas · ${totalLessons} microlecciones · ${totalAcademyDemos()} demos</div>
        <h1>Academia CarlesTrade</h1>
      </div>
      <div class="row">
        <a class="btn" href="#/academy/diagnostico">
          ${appState.academy.diagnostic ? 'Editar diagnóstico' : 'Diagnóstico inicial'}
        </a>
      </div>
    </div>

    <section class="hero">
      <div class="hero-copy">
        <div class="kicker">Siguiente paso recomendado</div>
        <h2 style="color:#fff">${esc(rec.label)}</h2>
        <p>Aprende antes de evaluar: microlecciones breves, demostraciones guiadas sobre documentos reales y operaciones inéditas por semilla.</p>
        <div class="hero-actions">
          <a class="btn accent" href="${esc(rec.href)}">Continuar ruta →</a>
        </div>
      </div>
      <div class="hero-stats">
        <div class="hero-stat">
          <small>Microlecciones</small>
          <b class="mono">${doneLessons}/${totalLessons}</b>
        </div>
        <div class="hero-stat">
          <small>Demostraciones</small>
          <b class="mono">${doneDemos}/${academyRoutes.length}</b>
        </div>
        <div class="hero-stat">
          <small>Evidencias autónomas</small>
          <b class="mono">${ownRecs.filter((x) => x.stage === 'demonstrate' && x.ok && !x.hinted).length}</b>
        </div>
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Rutas de aprendizaje">
      ${academyRoutes
        .map((r) => {
          const p = getRouteProgress(r, appState.academy, ownRecs);
          const pct = Math.round((p.lessonsDone / p.lessonsTotal) * 100);
          return `
          <article class="card inc-case-card">
            <div class="row between">
              <span class="chip gold">${esc(r.area)}</span>
              <span class="chip ${p.demoDone ? 'ok' : ''}">${p.demoDone ? 'Demo ✓' : 'Demo pendiente'}</span>
            </div>
            <h2>${esc(r.name)}</h2>
            <p class="muted">${esc(r.goal)}</p>
            <div class="prog-wrap">
              <div class="row between prog-meta">
                <span class="muted">${p.lessonsDone}/${p.lessonsTotal} microlecciones</span>
                <span class="mono prog-pct">${pct}%</span>
              </div>
              <div class="prog-track" role="progressbar" aria-label="Microlecciones de ${esc(r.name)}" aria-valuenow="${pct}" aria-valuemin="0" aria-valuemax="100">
                <div class="prog-fill" style="width:${pct}%"></div>
              </div>
            </div>
            <div class="row between">
              <small class="muted">${p.autonomousPassCount} autónomas conformes</small>
              <a class="btn primary" href="#/academy/ruta/${esc(r.id)}">Abrir ruta</a>
            </div>
          </article>
        `;
        })
        .join('')}
    </section>
  `;
}

function renderDiagnostic(): string {
  const appState = getAppState();
  const currentProfile = diagDraft.profile || appState.academy.profile || '';
  const res = diagDraft.result;

  return `
    <div class="row between">
      <a class="btn" href="#/academy">← Volver a Academia</a>
      <span class="chip">Opcional · no restringe rutas</span>
    </div>

    <section class="card">
      <div class="kicker">Diagnóstico inicial</div>
      <h1>Ubica tu punto de partida</h1>
      <p class="muted">No altera tus evidencias ni bloquea el acceso a ninguna ruta. Solo sugiere por dónde empezar.</p>

      <div class="field">
        <label for="edu-profile">Experiencia actual en comercio exterior</label>
        <select id="edu-profile" data-edu-diag-profile>
          ${[
            ['', 'Prefiero no indicar'],
            ['Estudiante', 'Estudiante de negocios internacionales / aduanas'],
            ['Practicante', 'Practicante o asistente operativo'],
            ['Analista', 'Analista o coordinador de comercio exterior'],
          ]
            .map(
              ([v, lbl]) =>
                `<option value="${v}" ${currentProfile === v ? 'selected' : ''}>${lbl}</option>`,
            )
            .join('')}
        </select>
      </div>

      <div class="val-steps-form">
        ${DIAGNOSTIC_ITEMS.map(
          (item, i) => `
          <div class="field">
            <label for="diag-${item.id}">${i + 1}. ${esc(item.prompt)}</label>
            <input
              id="diag-${item.id}"
              type="number"
              step="any"
              inputmode="decimal"
              class="mono"
              data-edu-diag="${item.id}"
              value="${esc(diagDraft.answers[item.id] ?? '')}"
              autocomplete="off"
            />
          </div>
        `,
        ).join('')}
      </div>

      <div class="row">
        <button type="button" class="btn primary" data-edu-action="eval-diagnostic">Ver recomendación</button>
      </div>

      ${
        res
          ? `
        <div class="inc-risk-box" aria-live="polite">
          <b>Resultado orientativo: ${res.correct}/${res.total}</b>
          <p>Ruta recomendada para empezar: <b>${esc(getRoute(res.recommendedRoute)?.name ?? res.recommendedRoute)}</b>.</p>
          <div><a class="btn primary" href="#/academy/ruta/${esc(res.recommendedRoute)}">Ir a la ruta recomendada →</a></div>
        </div>
      `
          : ''
      }
    </section>
  `;
}

function renderRouteDetail(r: AcademyRoute): string {
  const appState = getAppState();
  const ownRecs = getOwnAcademyRecords();
  const p = getRouteProgress(r, appState.academy, ownRecs);

  if (!can('learning')) {
    return `
      <div class="row between"><a class="btn" href="#/academy">← Volver a Academia</a></div>
      <section class="card">
        <div class="kicker">Evaluación controlada · resultados reservados</div>
        <h1>${esc(r.name)}</h1>
        <p class="muted">${esc(r.goal)}</p>
        <div>
          <button type="button" class="btn primary" data-edu-action="launch-variant" data-route="${esc(r.id)}" data-stage="demonstrate">
            Iniciar evaluación autónoma →
          </button>
        </div>
      </section>
    `;
  }

  return `
    <div class="row between">
      <a class="btn" href="#/academy">← Volver a Academia</a>
      <span class="chip gold">${esc(r.area)}</span>
    </div>

    <section class="card">
      <div class="kicker">Ruta de aprendizaje</div>
      <h1>${esc(r.name)}</h1>
      <p class="muted">${esc(r.goal)}</p>
      <div class="row">
        <span class="chip ${p.lessonsDone === p.lessonsTotal ? 'ok' : ''}">${p.lessonsDone}/${p.lessonsTotal} microlecciones</span>
        <span class="chip ${p.demoDone ? 'ok' : ''}">${p.demoDone ? 'Demo completada' : 'Demo pendiente'}</span>
        <span class="chip">${p.autonomousPassCount} evaluaciones autónomas conformes</span>
      </div>
    </section>

    <div class="val-split">
      <section class="card">
        <div class="kicker">01 · Aprende</div>
        <h2>Microlecciones (${r.lessons.length})</h2>
        <div class="val-cascade">
          ${r.lessons
            .map((l, i) => {
              const done = Boolean(appState.academy.lessons[`${r.id}:${i}`]);
              return `
              <a class="edu-lesson-row ${done ? 'is-done' : ''}" href="#/academy/leccion/${esc(r.id)}/${i}">
                <div>
                  <b>${i + 1}. ${esc(l.title)}</b>
                  <p class="muted">${esc(l.goal)}</p>
                </div>
                <span class="chip ${done ? 'ok' : ''}">${done ? '✓ Lista' : 'Abrir'}</span>
              </a>
            `;
            })
            .join('')}
        </div>
        ${
          r.id === 'inc'
            ? '<div class="row"><a class="btn" href="#/incoterms/explorador">Abrir explorador visual de los 11 Incoterms® →</a></div>'
            : r.id === 'val' || r.id === 'tax'
              ? '<div class="row"><a class="btn" href="#/valuation/calculadora">Abrir calculadora libre de Valoración y Tributos →</a></div>'
              : ''
        }
      </section>

      <div class="val-col">
        <section class="card">
          <div class="kicker">02 · Observa</div>
          <h2>Demostración guiada (${r.demos.length} pasos)</h2>
          <p class="muted">Resuelve paso a paso sobre documentos reales simulados (<code>DEMO-2026-001</code>) con retroalimentación inmediata.</p>
          <div class="row">
            <a class="btn primary" href="#/academy/demo/${esc(r.id)}">${p.demoDone ? 'Repasar demostración' : 'Iniciar demostración →'}</a>
          </div>
        </section>

        <section class="card">
          <div class="kicker">03 · Practica y 04 · Demuestra</div>
          <h2>Operaciones inéditas por semilla</h2>
          <p class="muted">Cada vez que inicias, el generador crea una operación nueva con datos y escenarios distintos.</p>
          <div class="row">
            <button type="button" class="btn" data-edu-action="launch-variant" data-route="${esc(r.id)}" data-stage="practice">
              Práctica guiada (con 3 niveles de ayuda)
            </button>
            <button type="button" class="btn primary" data-edu-action="launch-variant" data-route="${esc(r.id)}" data-stage="demonstrate">
              Evaluación autónoma →
            </button>
          </div>
        </section>

        <section class="card">
          <div class="kicker">Fuente de referencia</div>
          <p class="muted">
            <a href="${esc(r.ref.url)}" target="_blank" rel="noopener">${esc(r.ref.source)}</a> · ${esc(r.ref.scope)}
          </p>
        </section>
      </div>
    </div>
  `;
}

function renderLessonView(r: AcademyRoute, idx: number): string {
  if (!can('learning')) return renderRouteDetail(r);
  const lesson = r.lessons[idx];
  if (!lesson) return renderRouteDetail(r);

  const key = `${r.id}:${idx}`;
  if (!lessonSess || lessonSess.key !== key) {
    lessonSess = { key, answer: '', checked: false, ok: false };
    setLastActivity(
      `#/academy/leccion/${r.id}/${idx}`,
      `Academia · ${lesson.title}`,
    );
  }
  const appState = getAppState();
  const alreadyDone = Boolean(appState.academy.lessons[key]);
  const pct = Math.round(((idx + 1) / r.lessons.length) * 100);

  return `
    <div class="row between">
      <a class="btn" href="#/academy/ruta/${esc(r.id)}">← Volver a ${esc(r.name)}</a>
      <span class="mono muted">Microlección ${idx + 1} / ${r.lessons.length}</span>
    </div>

    <section class="card">
      <div class="prog-track" aria-label="Avance en la ruta">
        <div class="prog-fill" style="width:${pct}%"></div>
      </div>
      <div class="row between">
        <span class="chip gold">${esc(r.name)}</span>
        ${alreadyDone ? '<span class="chip ok">✓ Completada</span>' : ''}
      </div>
      <h1>${esc(lesson.title)}</h1>
      <p><b>Objetivo:</b> ${esc(lesson.goal)}</p>
      <p>${esc(lesson.body)}</p>

      <div class="edu-diagram">
        ${lesson.diagram
          .map((step) => `<div class="edu-diag-step">${esc(step)}</div>`)
          .join('')}
      </div>

      <div class="inc-facts">
        <div class="inc-fact">
          <b>Ejemplo aplicado</b>
          <p>${esc(lesson.example)}</p>
        </div>
        <div class="inc-fact">
          <b>Error frecuente</b>
          <p>${esc(lesson.error)}</p>
        </div>
        <div class="inc-fact" style="grid-column:1/-1">
          <b>Impacto operativo</b>
          <p>${esc(lesson.impact)}</p>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="row between">
        <div>
          <div class="kicker">Mini-reto de comprobación</div>
          <h2>Aplica el criterio</h2>
        </div>
        <button type="button" class="btn" data-edu-action="open-calc">Calculadora</button>
      </div>
      <p>${esc(lesson.question)}</p>

      <div class="field">
        ${
          lesson.kind === 'select' && lesson.options
            ? `
          <label for="edu-lesson-ans">Selecciona la respuesta correcta</label>
          <select id="edu-lesson-ans" data-edu-lesson-input>
            <option value="">Selecciona una opción...</option>
            ${shuffledOptions(lesson.options, `lesson:${key}`)
              .map(
                (o) =>
                  `<option value="${esc(o)}" ${lessonSess!.answer === o ? 'selected' : ''}>${esc(o)}</option>`,
              )
              .join('')}
          </select>
        `
            : `
          <label for="edu-lesson-ans">Tu respuesta</label>
          <input
            id="edu-lesson-ans"
            type="${lesson.kind === 'number' ? 'number' : 'text'}"
            ${lesson.kind === 'number' ? 'step="any" inputmode="decimal"' : ''}
            class="mono"
            data-edu-lesson-input
            value="${esc(lessonSess.answer)}"
            autocomplete="off"
          />
        `
        }
      </div>

      <div class="row">
        <button type="button" class="btn primary" data-edu-action="check-lesson" data-route="${esc(r.id)}" data-idx="${idx}">
          Comprobar respuesta
        </button>
      </div>

      ${
        lessonSess.checked
          ? `
        <div class="clr-feedback ${lessonSess.ok ? 'is-ok' : 'is-warn'}" aria-live="polite">
          <b>${lessonSess.ok ? '✓ Correcto · microlección completada' : 'Revisa el criterio e inténtalo de nuevo'}</b>
          <p>${esc(lesson.solution)}</p>
          ${lesson.tip ? `<p><b>Consejo práctico:</b> ${esc(lesson.tip)}</p>` : ''}
          ${lesson.curiosity ? `<p class="muted"><b>Dato técnico:</b> ${esc(lesson.curiosity)}</p>` : ''}
          ${
            lesson.source
              ? `<small class="muted">Fuente: ${
                  lesson.url
                    ? `<a href="${esc(lesson.url)}" target="_blank" rel="noopener">${esc(lesson.source)}</a>`
                    : esc(lesson.source)
                }</small>`
              : ''
          }
        </div>
      `
          : ''
      }

      <div class="row between inc-result-actions">
        ${
          idx > 0
            ? `<a class="btn" href="#/academy/leccion/${esc(r.id)}/${idx - 1}">← Anterior</a>`
            : '<span></span>'
        }
        ${
          idx + 1 < r.lessons.length
            ? `<a class="btn primary" href="#/academy/leccion/${esc(r.id)}/${idx + 1}">Siguiente microlección →</a>`
            : `<a class="btn primary" href="#/academy/demo/${esc(r.id)}">Ir a la demostración guiada →</a>`
        }
      </div>
    </section>
  `;
}

function renderDemoView(r: AcademyRoute): string {
  if (!can('learning')) return renderRouteDetail(r);
  if (!demoSess || demoSess.routeId !== r.id) {
    demoSess = {
      routeId: r.id,
      stepIdx: 0,
      activeDoc: r.demos[0].doc,
      draft: {},
      passed: new Set(),
      checkedStep: {},
    };
  }
  const d = demoSess;
  const step = r.demos[d.stepIdx];
  const pct = Math.round((d.passed.size / r.demos.length) * 100);
  const val = d.draft[d.stepIdx] ?? '';
  const checked = d.stepIdx in d.checkedStep;
  const ok = d.checkedStep[d.stepIdx] === true;
  const isLast = d.stepIdx === r.demos.length - 1;

  return `
    <div class="row between">
      <a class="btn" href="#/academy/ruta/${esc(r.id)}">← Volver a ${esc(r.name)}</a>
      <span class="mono muted">Demostración guiada · Paso ${d.stepIdx + 1}/${r.demos.length}</span>
    </div>

    <section class="card">
      <div class="row between">
        <div>
          <div class="kicker">${esc(r.name)} · DEMO-2026-001</div>
          <h1>${esc(step.title)}</h1>
        </div>
        <span class="chip ${d.passed.size === r.demos.length ? 'ok' : 'gold'}">${d.passed.size}/${r.demos.length} comprobados</span>
      </div>
      <div class="prog-track"><div class="prog-fill" style="width:${pct}%"></div></div>
    </section>

    <div class="bank-workspace">
      <section class="card">
        <div class="row" role="tablist" aria-label="Documentos de demostración">
          ${STUDIO_DOC_TABS.map(
            ([docId, label]) => `
            <button
              type="button"
              role="tab"
              aria-selected="${d.activeDoc === docId}"
              class="pill-btn ${d.activeDoc === docId ? 'active' : ''}"
              data-edu-action="demo-doc"
              data-doc="${docId}"
            >${label}</button>
          `,
          ).join('')}
        </div>
        ${renderStudioDocument(d.activeDoc, demoCaseData, false)}
      </section>

      <section class="card">
        <div class="row between">
          <div class="kicker">Paso ${d.stepIdx + 1} · Documento sugerido: ${esc(step.doc)}</div>
          <button type="button" class="btn" data-edu-action="open-calc">Calculadora</button>
        </div>
        <p>${esc(step.prompt)}</p>

        <div class="field">
          <label for="edu-demo-in">${esc(step.field.label)}</label>
          ${
            step.field.kind === 'select' && step.field.options
              ? `
            <select id="edu-demo-in" data-edu-demo-input>
              <option value="">Selecciona una opción...</option>
              ${shuffledOptions(step.field.options, `demo:${r.id}:${d.stepIdx}`)
                .map(
                  (o) =>
                    `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`,
                )
                .join('')}
            </select>
          `
              : `
            <input
              id="edu-demo-in"
              type="text"
              inputmode="${step.field.kind === 'number' ? 'decimal' : 'numeric'}"
              class="mono"
              data-edu-demo-input
              value="${esc(val)}"
              autocomplete="off"
            />
          `
          }
        </div>

        <div class="row">
          <button type="button" class="btn primary" data-edu-action="check-demo">Comprobar paso</button>
        </div>

        ${
          checked
            ? `
          <div class="clr-feedback ${ok ? 'is-ok' : 'is-warn'}" aria-live="polite">
            <b>${ok ? '✓ Paso correcto' : 'Revisa el documento y vuelve a intentarlo'}</b>
            <p>${esc(step.feedback)}</p>
          </div>
        `
            : ''
        }

        <div class="row between inc-result-actions">
          <button type="button" class="btn" data-edu-action="demo-step" data-delta="-1" ${d.stepIdx === 0 ? 'disabled' : ''}>← Anterior</button>
          ${
            isLast && d.passed.size === r.demos.length
              ? `<button type="button" class="btn primary" data-edu-action="demo-finish">Finalizar demostración ✓</button>`
              : `<button type="button" class="btn primary" data-edu-action="demo-step" data-delta="1" ${!d.passed.has(d.stepIdx) || isLast ? 'disabled' : ''}>Siguiente paso →</button>`
          }
        </div>
      </section>
    </div>
  `;
}

function renderVariantView(): string {
  if (!variantSess) return renderAcademyHub();
  const v = variantSess;
  const c = v.variant;

  if (v.result) {
    const { evalOut, record } = v.result;
    if (!can('feedback') || record.researchMode) {
      return `
        <section class="card">
          <div class="kicker">Evaluación controlada</div>
          <h1>Evaluación registrada</h1>
          <p class="muted">Semilla ${c.seed} · ${esc(c.id)} · resultados reservados para investigación.</p>
          <div><a class="btn primary" href="#/academy/ruta/${esc(c.route)}">Volver a la ruta</a></div>
        </section>
      `;
    }
    return `
      <section class="card inc-feedback ${record.ok ? 'is-ok' : 'is-err'}" aria-live="polite">
        <div class="row between">
          <div>
            <div class="kicker">${v.stage === 'demonstrate' ? 'Evaluación autónoma' : 'Práctica guiada'} · Semilla ${c.seed}</div>
            <h1>${record.ok ? 'Operación inédita conforme' : 'Operación observada · revisa el criterio'}</h1>
          </div>
          <span class="chip ${record.ok ? 'ok' : 'err'} mono">${record.accuracy}%</span>
        </div>

        ${record.critical ? '<div class="inc-alert"><b>Incidencia crítica:</b> se incumplió una condición crítica definida en el escenario.</div>' : ''}

        <div class="val-cascade">
          ${evalOut.checks
            .map(
              (ch) => `
            <div class="val-review-step ${ch.ok ? 'ok' : 'err'}">
              <div class="row between">
                <b>${esc(ch.label)}</b>
                <span class="chip ${ch.ok ? 'ok' : 'err'}">${ch.ok ? 'Correcto' : 'Corregir'}</span>
              </div>
              <div class="val-review-nums mono">
                <span>Tu registro: <b>${ch.actual === '' ? '(vacío)' : esc(ch.actual)}</b></span>
                <span>Esperado: <b>${esc(ch.expected)}</b></span>
              </div>
            </div>
          `,
            )
            .join('')}
        </div>

        <div class="inc-trap-box"><b>Solución técnica:</b> ${esc(c.solution)}</div>

        <div class="row between inc-result-actions">
          <a class="btn" href="#/academy/ruta/${esc(c.route)}">Volver a ruta</a>
          <button type="button" class="btn primary" data-edu-action="launch-variant" data-route="${esc(c.route)}" data-stage="${v.stage}">
            Generar nueva variante →
          </button>
        </div>
      </section>
    `;
  }

  const allowHelp = v.stage === 'practice' && can('hints');
  const helpNames = ['', 'Orientación', 'Criterio técnico', 'Resolución guiada'];

  return `
    <div class="bank-topbar">
      <div class="row">
        <a class="btn" href="#/academy/ruta/${esc(c.route)}">← Volver a ruta</a>
        <div>
          <div class="kicker mono">${esc(c.id)} · Semilla ${c.seed}</div>
          <b>${esc(c.client)}</b>
        </div>
      </div>
      <div class="row">
        <span class="chip gold">${v.stage === 'demonstrate' ? 'Evaluación autónoma' : 'Práctica guiada'}</span>
        ${allowHelp && can('glossary') ? '<button type="button" class="btn" data-edu-action="var-glossary">Glosario EN/ES</button>' : ''}
        <button type="button" class="btn" data-edu-action="open-calc">Calculadora</button>
      </div>
    </div>

    <section class="card">
      <h2>${esc(c.title)}</h2>
      <p><b>Instrucción:</b> ${esc(c.brief)}</p>
    </section>

    ${v.notice ? `<div class="inc-alert" role="alert">${esc(v.notice)}</div>` : ''}

    <div class="bank-workspace">
      <div class="bank-left">
        <section class="card">
          <div class="row" role="tablist">
            ${c.docs
              .map(
                (d, i) =>
                  `<button type="button" role="tab" aria-selected="${i === v.docTab}" class="pill-btn ${i === v.docTab ? 'active' : ''}" data-edu-action="var-doc" data-doc="${i}">${esc(d.title)}</button>`,
              )
              .join('')}
          </div>
          ${renderBankDocument(c, v.docTab, v.marks, false)}
        </section>

        <section class="card">
          <div class="row between">
            <h3>Anexos</h3>
            <small class="mono muted" id="edu-var-annex-count">Consultados ${v.read.size}/${c.annexes.length}</small>
          </div>
          <div class="val-annexes">
            ${c.annexes
              .map(
                (an, i) => `
              <details class="val-annex ${v.read.has(i) ? 'is-read' : ''}" data-edu-var-annex="${i}" ${v.read.has(i) ? 'open' : ''}>
                <summary>
                  <span>${esc(an.title)}</span>
                  <span class="chip ${v.read.has(i) ? 'ok' : ''}">${v.read.has(i) ? 'Consultado' : 'Pendiente'}</span>
                </summary>
                <p>${esc(an.text)}</p>
              </details>
            `,
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="card">
        <div class="kicker">Mesa de trabajo · variante procedural</div>
        <h3>Registra los datos y decide</h3>

        ${
          allowHelp
            ? `
          <div class="row">
            <button type="button" class="btn" data-edu-action="var-hint" ${v.helpLevel >= 3 ? 'disabled' : ''}>
              ${v.helpLevel >= 3 ? 'Ayuda máxima consultada' : v.helpLevel ? `Consultar ayuda ${v.helpLevel + 1}` : 'Ayuda 1 · Orientación'}
            </button>
            <small class="muted">Ayuda ${v.helpLevel}/3 ${v.helpLevel ? '· ' + helpNames[v.helpLevel] : ''}</small>
          </div>
          ${v.helpLevel > 0 ? `<p class="inc-hint-inline">${esc(c.guides[v.helpLevel - 1] ?? c.hint)}</p>` : ''}
        `
            : ''
        }

        <div class="val-steps-form">
          ${c.fields
            .map((f) => {
              const val = v.draft[f.key] ?? '';
              if (f.kind === 'select' && f.options) {
                const opts = shuffledOptions(f.options, `${c.id}:${f.key}`);
                return `
                <div class="field">
                  <label for="vf-${esc(f.key)}">${esc(f.label)}</label>
                  <select id="vf-${esc(f.key)}" data-edu-var-field="${esc(f.key)}">
                    <option value="">Selecciona una opción...</option>
                    ${opts.map((o) => `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}
                  </select>
                </div>
              `;
              }
              return `
              <div class="field">
                <label for="vf-${esc(f.key)}">${esc(f.label)}</label>
                <input
                  id="vf-${esc(f.key)}"
                  data-edu-var-field="${esc(f.key)}"
                  type="${f.kind === 'number' ? 'number' : 'text'}"
                  ${f.kind === 'number' ? 'step="any" inputmode="decimal"' : ''}
                  class="mono"
                  value="${esc(val)}"
                  autocomplete="off"
                />
              </div>
            `;
            })
            .join('')}
        </div>

        <label class="check-row">
          <input type="checkbox" data-edu-var-audit ${v.auditConfirmed ? 'checked' : ''} />
          <span>Confirmo haber revisado documentos y anexos vigentes</span>
        </label>

        <div class="bank-actions">
          <button type="button" class="btn primary" data-edu-action="var-decide" data-decision="send">${esc(c.action)}</button>
          <button type="button" class="btn" data-edu-action="var-decide" data-decision="hold">Retener / gestionar incidencia</button>
        </div>
      </section>
    </div>
  `;
}

export function renderAcademyView(param?: string): string {
  if (!param) return renderAcademyHub();
  if (param === 'diagnostico') return renderDiagnostic();

  if (param.startsWith('ruta/')) {
    const r = getRoute(param.slice('ruta/'.length));
    return r ? renderRouteDetail(r) : renderAcademyHub();
  }

  if (param.startsWith('leccion/')) {
    const [, routeId, idxStr] = param.split('/');
    const r = getRoute(routeId);
    const idx = Number(idxStr);
    if (r && Number.isInteger(idx)) return renderLessonView(r, idx);
    return renderAcademyHub();
  }

  if (param.startsWith('demo/')) {
    const r = getRoute(param.slice('demo/'.length));
    return r ? renderDemoView(r) : renderAcademyHub();
  }

  if (param === 'variante') {
    return renderVariantView();
  }

  return renderAcademyHub();
}

export function handleAcademyClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-edu-action]');
  if (!btn) return false;
  const action = btn.dataset.eduAction;

  if (action === 'open-calc') {
    openFloatingCalc();
    return true;
  }

  if (action === 'eval-diagnostic') {
    const res = evaluateDiagnostic(diagDraft.answers);
    diagDraft.result = res;
    const appState = getAppState();
    appState.academy.profile = diagDraft.profile || appState.academy.profile;
    appState.academy.diagnostic = {
      profile: appState.academy.profile,
      goal: res.recommendedRoute,
      completedAt: new Date().toISOString(),
    };
    saveAppState(appState);
    rerender();
    return true;
  }

  if (action === 'check-lesson') {
    const routeId = btn.dataset.route ?? '';
    const idx = Number(btn.dataset.idx);
    const r = getRoute(routeId);
    if (!r || !r.lessons[idx] || !lessonSess) return true;
    const ok = checkLessonAnswer(r.lessons[idx], lessonSess.answer);
    lessonSess.checked = true;
    lessonSess.ok = ok;
    if (ok) {
      const appState = getAppState();
      appState.academy.lessons[`${r.id}:${idx}`] = true;
      saveAppState(appState);
    }
    rerender();
    return true;
  }

  if (action === 'demo-doc' && demoSess) {
    const docId = btn.dataset.doc as StudioDocId | undefined;
    if (docId) {
      demoSess.activeDoc = docId;
      rerender();
    }
    return true;
  }

  if (action === 'check-demo' && demoSess) {
    const r = getRoute(demoSess.routeId);
    if (!r) return true;
    const step = r.demos[demoSess.stepIdx];
    const ok = checkDemoField(step.field, demoSess.draft[demoSess.stepIdx] ?? '');
    demoSess.checkedStep[demoSess.stepIdx] = ok;
    if (ok) demoSess.passed.add(demoSess.stepIdx);
    rerender();
    return true;
  }

  if (action === 'demo-step' && demoSess) {
    const r = getRoute(demoSess.routeId);
    if (!r) return true;
    const delta = Number(btn.dataset.delta);
    const next = demoSess.stepIdx + delta;
    if (next >= 0 && next < r.demos.length) {
      if (delta > 0 && !demoSess.passed.has(demoSess.stepIdx)) return true;
      demoSess.stepIdx = next;
      demoSess.activeDoc = r.demos[next].doc;
      rerender();
    }
    return true;
  }

  if (action === 'demo-finish' && demoSess) {
    const r = getRoute(demoSess.routeId);
    if (r && demoSess.passed.size === r.demos.length) {
      const appState = getAppState();
      appState.academy.demos[r.id] = true;
      saveAppState(appState);
      window.location.hash = `#/academy/ruta/${r.id}`;
    }
    return true;
  }

  if (action === 'launch-variant') {
    const routeId = btn.dataset.route as AcademyRoute['id'] | undefined;
    const stage = btn.dataset.stage as 'practice' | 'demonstrate' | undefined;
    if (!routeId || !stage) return true;
    if (!can('practice') && stage !== 'demonstrate') return true;
    const appState = getAppState();
    const seed = ++appState.academy.seq;
    saveAppState(appState);
    const variant = generateAcademyVariant(routeId, seed);
    const draft: Record<string, string> = {};
    for (const f of variant.fields) draft[f.key] = String(f.initial ?? '');
    variantSess = {
      variant,
      stage,
      draft,
      read: new Set(),
      marks: new Set(),
      docTab: 0,
      auditConfirmed: false,
      helpLevel: 0,
      glossaryOpened: false,
      startMs: Date.now(),
      notice: '',
    };
    window.location.hash = '#/academy/variante';
    rerender();
    return true;
  }

  if (!variantSess) return false;

  if (action === 'var-doc') {
    const idx = Number(btn.dataset.doc);
    if (Number.isInteger(idx)) {
      variantSess.docTab = idx;
      rerender();
    }
    return true;
  }

  if (action === 'var-glossary') {
    if (can('glossary')) {
      variantSess.glossaryOpened = true;
      openGlossaryModal();
    }
    return true;
  }

  if (action === 'var-hint') {
    if (variantSess.stage === 'practice' && can('hints') && variantSess.helpLevel < 3) {
      variantSess.helpLevel += 1;
      rerender();
    }
    return true;
  }

  if (action === 'var-decide') {
    const decision = btn.dataset.decision as 'send' | 'hold' | undefined;
    if (!decision) return true;
    const c = variantSess.variant;
    if (
      can('requireAudit') &&
      (!variantSess.auditConfirmed ||
        (!c.fields.some(requiresFieldAction) &&
          variantSess.read.size < c.annexes.length))
    ) {
      variantSess.notice = 'Confirma la auditoría antes de enviar tu decisión.';
      rerender();
      return true;
    }
    variantSess.notice = '';
    const seconds = Math.floor((Date.now() - variantSess.startMs) / 1000);
    const evalOut = evaluateBankCase(c, variantSess.draft, decision, {
      auditConfirmed: variantSess.auditConfirmed,
      readCount: variantSess.read.size,
      hinted: variantSess.helpLevel > 0,
      helpLevel: variantSess.helpLevel,
      glossaryOpened: variantSess.glossaryOpened,
      seconds,
      mode: 'learn',
    });

    const record = appendImmutableAttempt(getAppState(), 'academy', {
      module: 'academy',
      id: c.id,
      area: c.area,
      title: c.title,
      mode: variantSess.stage === 'demonstrate' ? 'demonstrate' : 'guided',
      seconds,
      read: variantSess.read.size,
      totalAnnex: c.annexes.length,
      hinted: variantSess.helpLevel > 0,
      helpLevel: variantSess.helpLevel,
      glossaryOpened: variantSess.glossaryOpened,
      auditConfirmed: evalOut.audited,
      engaged: evalOut.engaged,
      accuracy: evalOut.accuracy,
      ok: evalOut.ok,
      valid: evalOut.valid,
      action: decision,
      critical: evalOut.critical,
      checks: evalOut.checks,
      route: c.route,
      seed: c.seed,
      pattern: c.pattern,
      stage: variantSess.stage,
    });

    variantSess.result = { evalOut, record };
    rerender();
    return true;
  }

  return false;
}

export function handleAcademyInput(target: HTMLElement): boolean {
  if (
    target instanceof HTMLSelectElement &&
    target.hasAttribute('data-edu-diag-profile')
  ) {
    diagDraft.profile = target.value;
    return true;
  }
  const diagKey = target.dataset.eduDiag;
  if (diagKey && target instanceof HTMLInputElement) {
    diagDraft.answers[diagKey] = target.value;
    return true;
  }
  if (
    lessonSess &&
    target.hasAttribute('data-edu-lesson-input') &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    lessonSess.answer = target.value;
    return true;
  }
  if (
    demoSess &&
    target.hasAttribute('data-edu-demo-input') &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    demoSess.draft[demoSess.stepIdx] = target.value;
    return true;
  }
  if (variantSess) {
    if (
      target instanceof HTMLInputElement &&
      target.hasAttribute('data-edu-var-audit')
    ) {
      variantSess.auditConfirmed = target.checked;
      return true;
    }
    const fKey = target.dataset.eduVarField;
    if (
      fKey &&
      (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
    ) {
      variantSess.draft[fKey] = target.value;
      return true;
    }
  }
  return false;
}

export function handleAcademyAnnexToggle(detailsEl: HTMLDetailsElement): void {
  if (!variantSess) return;
  const idx = Number(detailsEl.dataset.eduVarAnnex);
  if (!Number.isInteger(idx) || !detailsEl.open) return;
  variantSess.read.add(idx);
  detailsEl.classList.add('is-read');
  const counter = document.getElementById('edu-var-annex-count');
  if (counter) {
    counter.textContent = `Consultados ${variantSess.read.size}/${variantSess.variant.annexes.length}`;
  }
}
