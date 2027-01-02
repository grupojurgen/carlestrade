import '@fontsource/manrope/600.css';
import '@fontsource/manrope/700.css';
import '@fontsource/manrope/800.css';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/ibm-plex-mono/400.css';
import '@fontsource/ibm-plex-mono/500.css';

import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/station.css';
import './styles/papers.css';

import { onRouteChange, type RouteMatch } from './router';
import {
  getActiveSubtab,
  getBreadcrumb,
  getPrimaryNavItems,
  getSectionTabs,
  resolveDestination,
  type DestinationId,
} from './core/navigation';
import {
  academyRoutes,
  bankCases,
  clearanceScenarios,
  glossaryBaseTerms,
  incotermCases,
  incotermRules,
  studioData,
  totalAcademyDemos,
  totalAcademyLessons,
  valuationExercises,
} from './data';
import {
  getActiveStudioTopMeta,
  handleStudioClick,
  handleStudioInput,
  renderStudioView,
} from './modules/studio';
import {
  handleGlossaryClick,
  handleGlossaryInput,
  renderGlossaryView,
} from './modules/glossary';
import {
  handleAcademyAnnexToggle,
  handleAcademyClick,
  handleAcademyInput,
  renderAcademyView,
} from './modules/academy';
import {
  getActiveBankTopMeta,
  handleBankAnnexToggle,
  handleBankClick,
  handleBankInput,
  renderBankView,
  renderStationInboxTable,
  stopBankTimer,
  type TopBarCaseMeta,
} from './modules/bank';
import {
  handleControlClick,
  handleControlKeydown,
  renderControlView,
  stopControlGame,
} from './modules/games/control';
import {
  handleCallaoClick,
  renderCallaoView,
  stopCallaoClock,
} from './modules/games/callao';
import { handleToolsClick, renderToolsView } from './modules/tools';
import {
  handleProgressClick,
  renderProgressView,
} from './modules/progress';
import {
  handleSystemClick,
  handleSystemInput,
  renderSystemView,
} from './modules/system';
import { computeMeritRank } from './core/evidence';
import { formatDateEs, ratesFor, ratesLabel } from './core/rates';
import { useLegacyStimuli } from './core/stimuli';
import {
  APP_VERSION,
  can,
  getAppState,
  ownRecords,
  saveAppState,
} from './state/appState';
import {
  handleIncotermsAction,
  renderIncotermsView,
} from './modules/incoterms';
import {
  handleValuationClick,
  handleValuationInput,
  handleValuationSubmit,
  renderValuationView,
} from './modules/valuation';
import {
  handleClearanceAction,
  renderClearanceView,
} from './modules/clearance';
import {
  computeOverallStats,
  getProgress,
  resetProgress,
} from './state/storage';
import { esc } from './ui/escape';
import { initPaperZoomListeners } from './ui/papers';
import {
  capturePaneScrolls,
  initSplitterListeners,
  restorePaneScrolls,
} from './ui/splitter';

const ICONS = {
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"/></svg>',
  cases:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="6" width="18" height="14" rx="2"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M3 12h18"/></svg>',
  academy:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2V5Z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8V5Z"/></svg>',
  glossary:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>',
  progress:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-7"/></svg>',
  settings:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
  help: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.8.8c0 1.6-2.3 2-2.3 3.4"/><circle cx="12" cy="17" r="0.6" fill="currentColor"/></svg>',
  collapse:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/></svg>',
  bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
} as const;

let confirmReset = false;
let bellOpen = false;
const lastSubRoute: Partial<Record<DestinationId, string>> = {};

function progressBar(label: string, done: number, total: number): string {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return `
    <div class="prog-wrap">
      <div class="row between prog-meta">
        <span class="muted">${done}/${total} completados</span>
        <span class="mono prog-pct">${pct}%</span>
      </div>
      <div
        class="prog-track"
        role="progressbar"
        aria-label="${esc(label)}"
        aria-valuenow="${pct}"
        aria-valuemin="0"
        aria-valuemax="100"
      >
        <div class="prog-fill" style="width:${pct}%"></div>
      </div>
    </div>
  `;
}

function getContinueTarget(): { href: string; label: string; isResume: boolean } {
  const store = getProgress();
  if (store.lastRoute && store.lastLabel) {
    const blockedGame =
      !can('game') &&
      (store.lastRoute.startsWith('#/callao') ||
        store.lastRoute.startsWith('#/control') ||
        store.lastRoute.startsWith('#/progress/linkedin'));
    const blockedGlossary =
      !can('glossary') && store.lastRoute.startsWith('#/glossary');
    if (!blockedGame && !blockedGlossary) {
      return {
        href: store.lastRoute,
        label: store.lastLabel,
        isResume: true,
      };
    }
  }
  const nextInc = incotermCases.find((c) => !store.incoterms[c.id]?.passed);
  if (nextInc) {
    return {
      href: `#/incoterms/${nextInc.id}`,
      label: `Incoterms · ${nextInc.title}`,
      isResume: false,
    };
  }
  const nextVal = valuationExercises.find((e) => !store.valuation[e.id]?.passed);
  if (nextVal) {
    return {
      href: `#/valuation/${nextVal.id}`,
      label: `Valoración · ${nextVal.title}`,
      isResume: false,
    };
  }
  const nextClr = clearanceScenarios.find((s) => !store.clearance[s.id]?.passed);
  if (nextClr) {
    return {
      href: `#/clearance/${nextClr.id}`,
      label: `Despacho · ${nextClr.title}`,
      isResume: false,
    };
  }
  return {
    href: '#/bank',
    label: `Biblioteca de expedientes (${bankCases.length})`,
    isResume: false,
  };
}

function renderHome(): string {
  const today = new Date();
  const r = ratesFor(today);
  const appState = getAppState();
  const rank = computeMeritRank(appState);
  const store = getProgress();
  const stats = computeOverallStats(store, {
    incTotal: incotermCases.length,
    valTotal: valuationExercises.length,
    clrTotal: clearanceScenarios.length,
  });
  const cont = getContinueTarget();
  const opName = appState.prefs.name.trim();
  const bankDone = new Set(
    ownRecords(appState.bankHistory, appState.prefs.participantId)
      .filter((x) => x.ok)
      .map((x) => x.id),
  ).size;

  const hasAnyActivity =
    appState.bankHistory.length > 0 ||
    appState.studio.attempts.length > 0 ||
    appState.academy.records.length > 0 ||
    stats.totalDone > 0 ||
    stats.bestStreak > 0 ||
    Object.keys(store.incoterms).length > 0 ||
    Object.keys(store.valuation).length > 0 ||
    Object.keys(store.clearance).length > 0;

  if (!useLegacyStimuli(appState.prefs)) {
    return renderStationInboxTable({
      isHome: true,
      resetUi: {
        show: hasAnyActivity && can('reset'),
        confirm: confirmReset,
      },
    });
  }

  return `
    <section class="hero">
      <div class="hero-copy">
        <div class="kicker">${appState.prefs.researchMode ? 'Evaluación controlada · Modo Investigación' : 'Entrenamiento práctico · Perú'}</div>
        <h1>${opName ? `Hola, ${esc(opName)} · ` : ''}Domina Incoterms, valoración y despacho con casos reales</h1>
        <p>Practica decisiones de comercio exterior con desglose paso a paso y retroalimentación inmediata. Tasas a la fecha (${formatDateEs(today)}): ${ratesLabel(r)}${r.verified ? '' : ' · PENDIENTE DE VERIFICAR'}.</p>
        <div class="hero-actions">
          <a class="btn accent" href="${esc(cont.href)}">
            ${cont.isResume ? 'Continuar donde quedaste →' : 'Empezar entrenamiento →'}
          </a>
          <span class="hero-hint">${esc(cont.label)}</span>
        </div>
      </div>

      <div class="hero-stats" aria-label="Resumen de progreso">
        <div class="hero-stat">
          <small>Rango por mérito</small>
          <b class="mono">${can('game') ? esc(rank.name) : 'Controlado'}</b>
        </div>
        <div class="hero-stat">
          <small>Expedientes sin ayuda</small>
          <b class="mono">${rank.bank}/${rank.bankTotal}</b>
        </div>
        <div class="hero-stat">
          <small>Módulos interactivos</small>
          <b class="mono">${stats.totalDone}/${stats.totalItems} (${stats.overallPct}%)</b>
        </div>
      </div>
    </section>

    <section class="grid-2-eq">
      <article class="card">
        <div class="row between">
          <span class="chip gold">${bankCases.length} expedientes · ORD-01 a ORD-${bankCases.length}</span>
        </div>
        <h2>Biblioteca completa de expedientes</h2>
        <p class="muted">Los 20 expedientes operativos (Intermedio, Avanzado y Experto) con documentos simulados, reloj por modo, chat de oficina, impacto operativo y Turno semanal.</p>
        <div class="row home-card-actions">
          <a class="btn primary" href="#/bank">Abrir biblioteca (${bankDone}/${bankCases.length})</a>
          ${can('game') ? '<a class="btn" href="#/bank/turno">Turno semanal</a>' : ''}
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${academyRoutes.length} rutas · ${totalAcademyLessons()} microlecciones · ${totalAcademyDemos()} demos</span>
        </div>
        <h2>Academia CarlesTrade</h2>
        <p class="muted">Aprende antes de evaluar con 30 microlecciones interactivas, 24 demostraciones guiadas sobre documentos reales y generador ilimitado de variantes por semilla.</p>
        <div class="row home-card-actions">
          <a class="btn primary" href="#/academy">Abrir Academia</a>
          ${can('learning') ? '<a class="btn" href="#/academy/diagnostico">Diagnóstico</a>' : ''}
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${studioData.stages.length} etapas DAM · ${studioData.workshop.length} talleres</span>
        </div>
        <h2>Operación integral (${esc(studioData.caseData.id)})</h2>
        <p class="muted">Acompaña una importación completa de inicio a fin: auditoría documental con corrección de B/L, clasificación, valoración, DAM, liquidación y taller imprimible.</p>
        <div class="row home-card-actions">
          <a class="btn primary" href="#/studio">Abrir DAM (${appState.studio.completedStages.length}/${studioData.stages.length})</a>
          <a class="btn" href="#/studio/taller">Taller</a>
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${glossaryBaseTerms.length} términos base · EN / ES</span>
        </div>
        <h2>Glosario y herramientas</h2>
        <p class="muted">Consulta los 181 términos técnicos en 9 categorías en español e inglés, tasas Ley 32387 y portales oficiales SUNAT/VUCE.</p>
        <div class="row home-card-actions">
          ${can('glossary') ? '<a class="btn primary" href="#/glossary">Abrir Glosario</a>' : ''}
          <a class="btn ${can('glossary') ? '' : 'primary'}" href="#/tools">Herramientas y tasas</a>
        </div>
      </article>
    </section>

    ${
      can('game')
        ? `
      <section class="grid-2-eq" aria-label="Modos de entrenamiento rápido">
        <article class="card">
          <div class="row between">
            <span class="chip gold">Bandeja diaria · 5 expedientes</span>
          </div>
          <h2>Turno en el Callao</h2>
          <p class="muted">Jornada simulada 08:00–16:00 en 30 min reales con horarios límite por expediente y reputación ante cliente, jefatura y almacén.</p>
          <div class="row home-card-actions">
            <a class="btn primary" href="#/callao">Abrir turno del día →</a>
          </div>
        </article>

        <article class="card">
          <div class="row between">
            <span class="chip gold">Reto 60 s · o sin reloj</span>
          </div>
          <h2>Canal de Control</h2>
          <p class="muted">Cruza datos documentarios a alta velocidad: deriva lo conforme o señala la inconsistencia exacta antes de liberar.</p>
          <div class="row home-card-actions">
            <a class="btn primary" href="#/control">Iniciar Canal de Control →</a>
          </div>
        </article>
      </section>
    `
        : ''
    }

    <section class="grid-3" aria-label="Simuladores interactivos">
      <article class="card">
        <div class="row between">
          <span class="chip gold">${incotermRules.length} reglas · ${incotermCases.length} casos</span>
          ${stats.incDone === stats.incTotal ? '<span class="chip ok">Completo</span>' : ''}
        </div>
        <h2>Simulador de Incoterms 2020</h2>
        <p class="muted">Elige el Incoterm adecuado y visualiza quién asume costos, riesgos y trámites entre vendedor y comprador.</p>
        ${progressBar('Progreso en Incoterms 2020', stats.incDone, stats.incTotal)}
        <div class="row between home-card-actions">
          <a class="btn primary" href="#/incoterms">${stats.incDone > 0 ? 'Continuar' : 'Abrir módulo'}</a>
          <a class="btn" href="#/incoterms/explorador">Explorador</a>
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${valuationExercises.length} ejercicios</span>
          ${stats.valDone === stats.valTotal ? '<span class="chip ok">Completo</span>' : ''}
        </div>
        <h2>Valoración y tributos</h2>
        <p class="muted">Calcula valor CIF, ajustes del Art. 8, Ad Valorem, IGV e IPM con desglose paso a paso si te desvías.</p>
        ${progressBar('Progreso en Valoración aduanera', stats.valDone, stats.valTotal)}
        <div class="row between home-card-actions">
          <a class="btn primary" href="#/valuation">${stats.valDone > 0 ? 'Continuar' : 'Abrir módulo'}</a>
          <a class="btn" href="#/valuation/calculadora">Calculadora</a>
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${clearanceScenarios.length} escenarios</span>
          ${stats.clrDone === stats.clrTotal ? '<span class="chip ok">Completo</span>' : ''}
        </div>
        <h2>Escenarios guiados</h2>
        <p class="muted">Resuelve incidencias reales de documentación, canales de control y seguridad paso a paso.</p>
        ${progressBar('Progreso en Escenarios guiados', stats.clrDone, stats.clrTotal)}
        <div class="row between home-card-actions">
          <a class="btn primary" href="#/clearance">${stats.clrDone > 0 ? 'Continuar' : 'Abrir módulo'}</a>
        </div>
      </article>
    </section>

    ${
      hasAnyActivity && can('reset')
        ? `
      <section class="card home-reset-bar" aria-label="Gestión de progreso local">
        <div class="row between">
          <div>
            <b>Progreso guardado localmente en este navegador</b>
            <p class="muted">Tu avance, racha y último caso se conservan automáticamente al recargar.</p>
          </div>
          ${
            confirmReset
              ? `
            <div class="row">
              <button type="button" class="btn" data-home-action="cancel-reset">Cancelar</button>
              <button type="button" class="btn danger" data-home-action="confirm-reset">Sí, borrar progreso</button>
            </div>
          `
              : `<button type="button" class="btn" data-home-action="ask-reset">Reiniciar progreso</button>`
          }
        </div>
      </section>
    `
        : ''
    }
  `;
}

let currentRoute: RouteMatch = { name: 'home' };
let lastRouteKey = '';

function render(route: RouteMatch): void {
  const routeKey = `${route.name}:${route.param ?? ''}`;
  const routeChanged = routeKey !== lastRouteKey;
  lastRouteKey = routeKey;
  currentRoute = route;
  if (routeChanged) {
    confirmReset = false;
    bellOpen = false;
  }

  const app = document.getElementById('app');
  if (!app) return;

  const scrollSnap = routeChanged ? new Map<string, number>() : capturePaneScrolls();

  if (route.name !== 'bank') stopBankTimer();
  if (route.name !== 'control') stopControlGame();
  if (route.name !== 'callao') stopCallaoClock();

  const appState = getAppState();
  const prefs = appState.prefs;
  const legacy = useLegacyStimuli(prefs);
  document.documentElement.classList.toggle('ui-station', !legacy);
  const dest = resolveDestination(route);
  const activeTab = getActiveSubtab(route, prefs, bankCases.length);
  if (activeTab && (dest === 'cases' || dest === 'academy' || dest === 'progress')) {
    lastSubRoute[dest] = activeTab.href;
  }

  let content = '';
  if (route.name === 'home') {
    content = renderHome();
  } else if (route.name === 'studio') {
    content = renderStudioView(route.param);
  } else if (route.name === 'bank') {
    content = renderBankView(route.param, () => render(currentRoute));
  } else if (route.name === 'academy') {
    content = renderAcademyView(route.param);
  } else if (route.name === 'incoterms') {
    content = renderIncotermsView(route.param);
  } else if (route.name === 'valuation') {
    content = renderValuationView(route.param);
  } else if (route.name === 'glossary') {
    content = renderGlossaryView();
  } else if (route.name === 'tools') {
    content = renderToolsView();
  } else if (route.name === 'callao') {
    content = renderCallaoView(() => render(currentRoute));
  } else if (route.name === 'control') {
    content = renderControlView(() => render(currentRoute));
  } else if (route.name === 'progress') {
    content = renderProgressView(route.param);
  } else if (route.name === 'system') {
    content = renderSystemView(route.param);
  } else {
    content = renderClearanceView(route.param);
  }

  const primaryItems = getPrimaryNavItems(prefs, bankCases.length, lastSubRoute);
  const sectionTabs = getSectionTabs(dest, prefs, bankCases.length);
  const breadcrumb = getBreadcrumb(route, prefs, bankCases.length);
  const collapsed = prefs.sidebarCollapsed;
  const isSettingsActive = route.name === 'system' && route.param !== 'ayuda';
  const isHelpActive = route.name === 'system' && route.param === 'ayuda';
  const rank = computeMeritRank(appState);

  const isSplitHost =
    !legacy &&
    (route.name === 'studio' ||
      (route.name === 'bank' && Boolean(route.param?.startsWith('case/'))));

  const activeTopMeta: TopBarCaseMeta | null = !legacy
    ? route.name === 'bank'
      ? getActiveBankTopMeta(route.param)
      : route.name === 'studio'
        ? getActiveStudioTopMeta()
        : null
    : null;

  const today = new Date();
  const todayRates = ratesFor(today);
  const topMetaHtml = !legacy
    ? activeTopMeta
      ? `
        <div class="st-top-meta" aria-label="Ficha de cabecera del expediente">
          <span class="st-meta-kv"><span class="st-meta-k">Exp</span><span class="st-meta-v mono">${esc(activeTopMeta.expediente)}</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Cliente</span><span class="st-meta-v">${esc(activeTopMeta.cliente)}</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Aduana</span><span class="st-meta-v mono">${esc(activeTopMeta.aduana)}</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Régimen</span><span class="st-meta-v mono">${esc(activeTopMeta.regimen)}</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Numeración</span><span class="st-meta-v mono">${esc(activeTopMeta.fechaNumeracion)}</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Plazo</span><span class="st-meta-v mono">${esc(activeTopMeta.plazo)}</span></span>
        </div>
      `
      : `
        <div class="st-top-meta" aria-label="Parámetros vigentes">
          <span class="st-meta-kv"><span class="st-meta-k">Exp</span><span class="st-meta-v mono">—</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Aduana</span><span class="st-meta-v mono">—</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Régimen</span><span class="st-meta-v mono">—</span></span>
          <span class="st-meta-sep">·</span>
          <span class="st-meta-kv"><span class="st-meta-k">Fecha</span><span class="st-meta-v mono">${formatDateEs(today)} · ${esc(ratesLabel(todayRates))}</span></span>
        </div>
      `
    : '';

  app.innerHTML = `
    <a class="skip-link" href="#main-content">Saltar al contenido principal</a>
    <div class="shell ${collapsed ? 'is-collapsed' : ''}">
      <aside class="sidebar" aria-label="Navegación principal">
        <div class="brand">
          <div class="brand-name">${!legacy || collapsed ? 'CT' : 'Carles Trade'}</div>
          <div class="brand-sub">Operations Studio</div>
        </div>

        <nav class="nav-list" aria-label="Espacio de trabajo">
          <div class="nav-section">ESPACIO DE TRABAJO</div>
          ${primaryItems
            .map((item) => {
              const isAct = dest === item.id;
              return `
              <a
                class="nav-link ${isAct ? 'active' : ''}"
                href="${esc(item.href)}"
                title="${esc(item.label)}"
                aria-label="${esc(item.label)}"
                ${isAct ? 'aria-current="page"' : ''}
              >
                ${ICONS[item.id]}
                <span>${esc(item.label)}</span>
              </a>
            `;
            })
            .join('')}
        </nav>

        <div class="sidebar-foot">
          <a
            class="nav-link ${isSettingsActive ? 'active' : ''}"
            href="#/system"
            title="Configuración"
            aria-label="Configuración"
            ${isSettingsActive ? 'aria-current="page"' : ''}
          >
            ${ICONS.settings}
            <span>Configuración</span>
          </a>
          <a
            class="nav-link ${isHelpActive ? 'active' : ''}"
            href="#/system/ayuda"
            title="Ayuda"
            aria-label="Ayuda"
            ${isHelpActive ? 'aria-current="page"' : ''}
          >
            ${ICONS.help}
            <span>Ayuda</span>
          </a>
          <div class="sidebar-version">v${APP_VERSION} · Perú</div>
          <button
            type="button"
            class="nav-link nav-collapse-btn"
            data-shell-action="toggle-sidebar"
            title="${collapsed ? 'Expandir menú' : 'Contraer menú'}"
            aria-label="${collapsed ? 'Expandir menú' : 'Contraer menú'}"
          >
            ${ICONS.collapse}
            <span>${collapsed ? 'Expandir menú' : 'Contraer menú'}</span>
          </button>
        </div>
      </aside>

      <div class="workspace-col ${isSplitHost ? 'has-split' : ''}">
        <header class="top">
          <nav class="top-breadcrumb" aria-label="Ruta de navegación">
            <span class="crumb-brand">Carles Trade</span>
            <span class="crumb-sep" aria-hidden="true">/</span>
            <span class="crumb-dest ${breadcrumb.subtabLabel ? '' : 'is-current'}">${esc(breadcrumb.destinationLabel)}</span>
            ${
              breadcrumb.subtabLabel
                ? `<span class="crumb-sep" aria-hidden="true">/</span><span class="crumb-sub is-current">${esc(breadcrumb.subtabLabel)}</span>`
                : ''
            }
          </nav>

          ${topMetaHtml}

          <div class="top-actions">
            ${
              prefs.researchMode
                ? '<span class="chip err">Modo Investigación</span>'
                : ''
            }
            ${
              can('game')
                ? `
              <button
                type="button"
                class="top-icon-btn"
                data-shell-action="toggle-bell"
                aria-label="Notificaciones y estado"
                aria-expanded="${bellOpen}"
                title="Notificaciones y estado"
              >
                ${ICONS.bell}
              </button>
            `
                : ''
            }
            <a
              class="top-icon-btn ${route.name === 'system' ? 'active' : ''}"
              href="#/system"
              aria-label="Configuración"
              title="Configuración"
            >
              ${ICONS.settings}
            </a>
          </div>
        </header>

        ${
          bellOpen && can('game')
            ? `
          <div class="top-popover" role="region" aria-label="Estado de la sesión">
            <div class="row between">
              <b>Estado operativo · v${APP_VERSION}</b>
              <button type="button" class="pill-btn" data-shell-action="toggle-bell" aria-label="Cerrar">✕</button>
            </div>
            <p class="muted">Rango actual: <b>${esc(rank.name)}</b> (${rank.bank}/${rank.bankTotal} expedientes sin ayuda · ${rank.dam}/${rank.damTotal} etapas DAM).</p>
            <div class="row">
              <a class="btn primary" href="#/callao">Ir a Turno Callao</a>
              <a class="btn" href="#/control">Canal de Control</a>
            </div>
          </div>
        `
            : ''
        }

        ${
          sectionTabs.length > 0
            ? `
          <nav class="section-tabs" role="tablist" aria-label="Subsecciones de ${esc(breadcrumb.destinationLabel)}">
            ${sectionTabs
              .map((tab) => {
                const isAct = tab.isActive(route);
                return `
                <a
                  role="tab"
                  class="section-tab ${isAct ? 'active' : ''}"
                  href="${esc(tab.href)}"
                  aria-selected="${isAct}"
                  ${isAct ? 'aria-current="page"' : ''}
                >
                  <span class="tab-full">${esc(tab.label)}</span>
                  <span class="tab-short">${esc(tab.shortLabel)}</span>
                </a>
              `;
              })
              .join('')}
          </nav>
        `
            : ''
        }

        <main class="main ${isSplitHost ? 'is-split-host' : ''}" id="main-content" tabindex="-1">
          ${content}
        </main>
      </div>

      <nav class="mnav" aria-label="Navegación móvil">
        ${primaryItems
          .map((item) => {
            const isAct = dest === item.id;
            return `
            <a
              class="${isAct ? 'active' : ''}"
              href="${esc(item.href)}"
              ${isAct ? 'aria-current="page"' : ''}
            >
              ${ICONS[item.id]}
              <span>${esc(item.label)}</span>
            </a>
          `;
          })
          .join('')}
      </nav>
    </div>
  `;

  if (routeChanged) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  } else {
    restorePaneScrolls(scrollSnap);
  }
}

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

  const shellBtn = target.closest<HTMLElement>('[data-shell-action]');
  if (shellBtn) {
    const act = shellBtn.dataset.shellAction;
    if (act === 'toggle-sidebar') {
      const s = getAppState();
      s.prefs.sidebarCollapsed = !s.prefs.sidebarCollapsed;
      saveAppState(s);
      render(currentRoute);
      return;
    }
    if (act === 'toggle-bell') {
      bellOpen = !bellOpen;
      render(currentRoute);
      return;
    }
  }

  const homeBtn = target.closest<HTMLElement>('[data-home-action]');
  if (homeBtn) {
    const act = homeBtn.dataset.homeAction;
    if (act === 'ask-reset') {
      confirmReset = true;
      render(currentRoute);
    } else if (act === 'cancel-reset') {
      confirmReset = false;
      render(currentRoute);
    } else if (act === 'confirm-reset') {
      resetProgress();
      confirmReset = false;
      render(currentRoute);
    }
    return;
  }

  if (currentRoute.name === 'home' && !useLegacyStimuli()) {
    handleBankClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'studio') {
    handleStudioClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'bank') {
    handleBankClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'academy') {
    handleAcademyClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'incoterms') {
    handleIncotermsAction(target, currentRoute.param, () =>
      render(currentRoute),
    );
  } else if (currentRoute.name === 'valuation') {
    handleValuationClick(target, currentRoute.param, () =>
      render(currentRoute),
    );
  } else if (currentRoute.name === 'glossary') {
    handleGlossaryClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'tools') {
    handleToolsClick(target);
  } else if (currentRoute.name === 'callao') {
    handleCallaoClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'control') {
    handleControlClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'progress') {
    handleProgressClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'system') {
    handleSystemClick(target, () => render(currentRoute));
  } else if (currentRoute.name === 'clearance') {
    handleClearanceAction(target, currentRoute.param, () =>
      render(currentRoute),
    );
  }
});

document.addEventListener('input', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (currentRoute.name === 'home' && !useLegacyStimuli()) {
    handleBankInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'studio') {
    handleStudioInput(target);
  } else if (currentRoute.name === 'bank') {
    handleBankInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'academy') {
    handleAcademyInput(target);
  } else if (currentRoute.name === 'glossary') {
    handleGlossaryInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'system') {
    handleSystemInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'valuation') {
    handleValuationInput(target);
  }
});

document.addEventListener('change', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;
  if (currentRoute.name === 'home' && !useLegacyStimuli()) {
    handleBankInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'studio') {
    handleStudioInput(target);
  } else if (currentRoute.name === 'bank') {
    handleBankInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'academy') {
    handleAcademyInput(target);
  } else if (currentRoute.name === 'glossary') {
    handleGlossaryInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'system') {
    handleSystemInput(target, () => render(currentRoute));
  } else if (currentRoute.name === 'valuation') {
    handleValuationInput(target);
  }
});

document.addEventListener(
  'toggle',
  (event) => {
    const target = event.target;
    if (!(target instanceof HTMLDetailsElement)) return;
    if (currentRoute.name === 'bank' && target.hasAttribute('data-bank-annex')) {
      handleBankAnnexToggle(target);
    } else if (
      currentRoute.name === 'academy' &&
      target.hasAttribute('data-edu-var-annex')
    ) {
      handleAcademyAnnexToggle(target);
    }
  },
  true,
);

document.addEventListener('submit', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLFormElement)) return;
  if (currentRoute.name === 'valuation') {
    event.preventDefault();
    handleValuationSubmit(target, currentRoute.param, () =>
      render(currentRoute),
    );
  }
});

document.addEventListener('keydown', (event) => {
  if (currentRoute.name === 'control') {
    handleControlKeydown(event, () => render(currentRoute));
  }
});

initSplitterListeners();
initPaperZoomListeners();
onRouteChange(render);
