import { formatDateEs, ratesFor, ratesLabel } from '../../core/rates';
import {
  academyRoutes,
  bankCases,
  glossaryBaseTerms,
  studioData,
  totalAcademyLessons,
} from '../../data';
import {
  can,
  getAppState,
  ownRecords,
  type AttemptRecord,
} from '../../state/appState';
import { esc } from '../../ui/escape';

export interface StationHomeOptions {
  resetUi?: { show: boolean; confirm: boolean };
}

interface HomeSummary {
  mine: AttemptRecord[];
  okIds: Set<string>;
  precision: number | null;
  dam: number;
  lessons: number;
}

function buildSummary(): HomeSummary {
  const s = getAppState();
  const mine = ownRecords(s.bankHistory, s.prefs.participantId);
  const okIds = new Set(mine.filter((r) => r.ok).map((r) => r.id));

  const bestAcc = new Map<string, number>();
  for (const r of mine) {
    bestAcc.set(r.id, Math.max(bestAcc.get(r.id) ?? 0, r.accuracy));
  }
  const accs = [...bestAcc.values()];
  const precision =
    accs.length > 0
      ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length)
      : null;

  const lessons = academyRoutes.reduce(
    (n, r) =>
      n +
      r.lessons.filter((_, i) => Boolean(s.academy.lessons[`${r.id}:${i}`]))
        .length,
    0,
  );

  return {
    mine,
    okIds,
    precision,
    dam: s.studio.completedStages.length,
    lessons,
  };
}

/** Último expediente en curso, o el primero pendiente; null si no hay historial. */
function resolveContinueCaseId(sum: HomeSummary): string | null {
  if (sum.mine.length === 0) return null;
  const last = sum.mine[sum.mine.length - 1];
  if (!sum.okIds.has(last.id)) return last.id;
  const pending = bankCases.find((c) => !sum.okIds.has(c.id));
  return pending ? pending.id : last.id;
}

function recentCases(sum: HomeSummary, limit: number): AttemptRecord[] {
  const seen = new Set<string>();
  const out: AttemptRecord[] = [];
  for (let i = sum.mine.length - 1; i >= 0 && out.length < limit; i--) {
    const r = sum.mine[i];
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    out.push(r);
  }
  return out;
}

function kv(label: string, value: string): string {
  return `
    <div class="st-kv-row">
      <dt>${esc(label)}</dt>
      <dd class="mono">${esc(value)}</dd>
    </div>
  `;
}

/**
 * Portada técnica de "Hoy" (solo bajo html.ui-station):
 * cabecera de estación, tres rutas de entrada y panel inferior 60/40.
 */
export function renderStationHome(opts: StationHomeOptions = {}): string {
  const today = new Date();
  const rates = ratesFor(today);
  const sum = buildSummary();
  const feedback = can('feedback');
  const game = can('game');
  const glossary = can('glossary');
  const total = bankCases.length;

  const contId = resolveContinueCaseId(sum);
  const contCase = contId ? bankCases.find((c) => c.id === contId) : null;
  const primary = contCase
    ? {
        href: `#/bank/case/${contCase.id}`,
        label: 'Continuar último expediente',
        hint: `ORD-${contCase.id} · ${contCase.client}`,
      }
    : {
        href: '#/studio',
        label: 'Abrir operación integral (DAM)',
        hint: `${studioData.caseData.id} · ${studioData.stages.length} etapas`,
      };

  const recent = recentCases(sum, 4);
  const hasActivity = sum.mine.length > 0;
  const nameOf = new Map(bankCases.map((c) => [c.id, c.client]));

  const leftPanel = hasActivity
    ? `
      <section class="st-home-panel" aria-label="Última actividad">
        <h2>Última actividad</h2>
        <table class="st-inbox-table st-mini-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Cliente</th>
              <th>Estado</th>
              <th class="num">Precisión</th>
            </tr>
          </thead>
          <tbody>
            ${recent
              .map((r) => {
                const href = `#/bank/case/${esc(r.id)}`;
                const label = feedback
                  ? r.ok
                    ? 'Conforme'
                    : 'Observado'
                  : 'Registrado';
                const cls = feedback ? (r.ok ? 'is-ok' : 'is-warn') : 'is-pending';
                return `
                <tr class="st-inbox-row" data-row-href="${href}">
                  <td class="mono"><a class="st-ord-link" href="${href}">ORD-${esc(r.id)}</a></td>
                  <td>${esc(nameOf.get(r.id) ?? '—')}</td>
                  <td><span class="st-badge ${cls}">${label}</span></td>
                  <td class="mono num">${feedback ? `${r.accuracy}%` : '—'}</td>
                </tr>
              `;
              })
              .join('')}
          </tbody>
        </table>
      </section>
    `
    : `
      <section class="st-home-panel" aria-label="Cómo operar en la estación">
        <h2>Cómo operar en la estación</h2>
        <ol class="st-steps">
          <li><span class="mono">01</span><span>Revisa los documentos y marca discrepancias.</span></li>
          <li><span class="mono">02</span><span>Completa la ficha técnica y liquida tributos.</span></li>
          <li><span class="mono">03</span><span>Decide si numerar, retener o coordinar reconocimiento.</span></li>
        </ol>
      </section>
    `;

  const precisionText =
    feedback && sum.precision !== null ? `${sum.precision} %` : '—';

  const resetHtml = opts.resetUi?.show
    ? opts.resetUi.confirm
      ? `<div class="row">
           <button type="button" class="btn" data-home-action="cancel-reset">Cancelar</button>
           <button type="button" class="btn danger" data-home-action="confirm-reset">Confirmar borrado</button>
         </div>`
      : '<button type="button" class="btn" data-home-action="ask-reset">Reiniciar progreso</button>'
    : '';

  return `
    <div class="st-home">
      <header class="st-home-head">
        <div class="st-home-eyebrow mono">
          ESTACIÓN DE ENTRENAMIENTO ADUANERO · PERÚ
          <span class="st-home-rates">${esc(ratesLabel(rates))} · Ley 32387${rates.verified ? '' : ' · PENDIENTE DE VERIFICAR'}</span>
        </div>
        <h1>CarlesTrade — Despacho y liquidación aduanera</h1>
        <p class="st-home-lead">
          Entrena auditoría documental, clasificación arancelaria, valoración OMC y liquidación de tributos
          sobre expedientes y documentos simulados de comercio exterior peruano.
        </p>
        <div class="st-home-actions">
          <a class="btn primary" href="${esc(primary.href)}">${esc(primary.label)}</a>
          <a class="btn" href="#/bank">Ir a bandeja de expedientes (${total})</a>
          <span class="mono muted">${esc(primary.hint)}</span>
        </div>
      </header>

      <section class="st-routes" aria-label="Rutas de entrada">
        <article class="st-route">
          <div class="st-route-num mono">01</div>
          <h2>Operación integral (DAM)</h2>
          <p>Despacho de importación completo paso a paso: revisión documental (Factura, B/L, Packing List), corrección de discrepancias, clasificación, valoración y llenado de DAM.</p>
          <div class="st-route-links">
            <a class="st-route-main" href="#/studio">Abrir operación →</a>
            <a href="#/studio/taller">Taller documental</a>
          </div>
        </article>

        <article class="st-route">
          <div class="st-route-num mono">02</div>
          <h2>Bandeja de expedientes (${total})</h2>
          <p>${total} despachos simulados (valoración, origen, restricciones, control y delitos aduaneros) para auditar documentos, detectar inconsistencias y decidir el pase o la retención.</p>
          <div class="st-route-links">
            <a class="st-route-main" href="#/bank">Abrir bandeja →</a>
            ${game ? '<a href="#/callao">Turno Callao</a><a href="#/control">Canal de Control</a>' : ''}
          </div>
        </article>

        <article class="st-route">
          <div class="st-route-num mono">03</div>
          <h2>Base técnica y normativa</h2>
          <p>${totalAcademyLessons()} microlecciones en ${academyRoutes.length} rutas, simulador de Incoterms 2020, ejercicios de valoración${glossary ? `, glosario bilingüe EN/ES (${glossaryBaseTerms.length} términos)` : ''} y calculadora tributaria vigente.</p>
          <div class="st-route-links">
            <a class="st-route-main" href="#/academy">Academia →</a>
            ${glossary ? '<a href="#/glossary">Glosario</a>' : ''}
            <a href="#/valuation/calculadora">Calculadora</a>
          </div>
        </article>
      </section>

      <div class="st-home-bottom">
        ${leftPanel}

        <section class="st-home-panel" aria-label="Resumen de sesión">
          <h2>Resumen de sesión</h2>
          <dl class="st-kv">
            ${kv('Expedientes conformes', feedback ? `${sum.okIds.size} / ${total}` : '—')}
            ${kv('Precisión acumulada', precisionText)}
            ${kv('Operación DAM', `${sum.dam} / ${studioData.stages.length} etapas`)}
            ${kv('Academia', `${sum.lessons} / ${totalAcademyLessons()} lecciones`)}
          </dl>
          <div class="row between st-home-foot">
            <a class="st-route-main" href="#/progress">Ver reporte de desempeño →</a>
            ${resetHtml}
          </div>
        </section>
      </div>
      <span class="sr-only">Fecha ${esc(formatDateEs(today))}</span>
    </div>
  `;
}
