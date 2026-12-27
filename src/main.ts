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

import { onRouteChange, type RouteMatch, type RouteName } from './router';
import {
  academyRoutes,
  bankCases,
  clearanceScenarios,
  glossaryBaseTerms,
  incotermCases,
  incotermRules,
  studioData,
  taxRates,
  totalAcademyDemos,
  totalAcademyLessons,
  valuationExercises,
} from './data';
import {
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
  handleBankAnnexToggle,
  handleBankClick,
  handleBankInput,
  renderBankView,
  stopBankTimer,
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
import { APP_VERSION, can, getAppState, ownRecords } from './state/appState';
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

const NAV_ICONS: Record<RouteName, string> = {
  home: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1v-9.5Z"/></svg>',
  studio:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M12 9v11"/></svg>',
  bank: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h6l2 2h10v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6Z"/></svg>',
  academy:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5h7a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H2V5Z"/><path d="M22 5h-7a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h8V5Z"/></svg>',
  incoterms:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 20c2 0 3-1 4-1s2 1 4 1 3-1 4-1 2 1 4 1 3-1 4-1"/><path d="M4 17 6 9h12l2 8"/><path d="M9 9V5h6v4"/></svg>',
  valuation:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8M8 11h2M14 11h2M8 15h2M14 15h2M8 19h8"/></svg>',
  clearance:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  glossary:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z"/></svg>',
  tools:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76Z"/></svg>',
  callao:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  control:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 3 14h9l-1 8 10-12h-9l1-8Z"/></svg>',
  progress:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m7 15 4-4 3 3 5-7"/></svg>',
  system:
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/></svg>',
};

interface NavDef {
  id: RouteName;
  group: string;
  label: string;
  short: string;
  mobile?: boolean;
  gameOnly?: boolean;
  glossaryOnly?: boolean;
}

const NAV_ITEMS: NavDef[] = [
  { id: 'home', group: 'GENERAL', label: 'Inicio', short: 'Inicio', mobile: true },
  { id: 'studio', group: 'OPERACIONES', label: 'Operación integral DAM', short: 'DAM', mobile: true },
  { id: 'bank', group: 'OPERACIONES', label: `Expedientes (${bankCases.length})`, short: 'Expedientes', mobile: true },
  { id: 'callao', group: 'OPERACIONES', label: 'Turno en el Callao', short: 'Callao', gameOnly: true },
  { id: 'control', group: 'OPERACIONES', label: 'Canal de Control (60 s)', short: 'Control', gameOnly: true },
  { id: 'clearance', group: 'OPERACIONES', label: 'Escenarios guiados', short: 'Despacho' },
  { id: 'academy', group: 'ACADEMIA', label: `Academia (${academyRoutes.length} rutas)`, short: 'Academia', mobile: true },
  { id: 'incoterms', group: 'ACADEMIA', label: 'Incoterms 2020', short: 'Incoterms' },
  { id: 'valuation', group: 'ACADEMIA', label: 'Valoración y calculadora', short: 'Valoración' },
  { id: 'glossary', group: 'RECURSOS', label: `Glosario EN/ES (${glossaryBaseTerms.length})`, short: 'Glosario', glossaryOnly: true },
  { id: 'tools', group: 'RECURSOS', label: 'Herramientas y tasas', short: 'Herramientas' },
  { id: 'progress', group: 'DESEMPEÑO', label: 'Evidencias y LinkedIn', short: 'Progreso', mobile: true },
  { id: 'system', group: 'SISTEMA', label: 'Configuración y ayuda', short: 'Sistema' },
];

let confirmReset = false;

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
    return {
      href: store.lastRoute,
      label: store.lastLabel,
      isResume: true,
    };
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
    href: '#/incoterms/explorador',
    label: 'Explorador de Incoterms 2020',
    isResume: false,
  };
}

function renderHome(): string {
  const y = taxRates.defaultYear;
  const r = taxRates.years[String(y)];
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
  const hasAnyActivity =
    stats.totalDone > 0 ||
    stats.bestStreak > 0 ||
    Object.keys(store.incoterms).length > 0 ||
    Object.keys(store.valuation).length > 0 ||
    Object.keys(store.clearance).length > 0;

  return `
    <section class="hero">
      <div class="hero-copy">
        <div class="kicker">${appState.prefs.researchMode ? 'Evaluación controlada · Modo Investigación' : `Entrenamiento práctico · Perú ${y}`}</div>
        <h1>${opName ? `Hola, ${esc(opName)} · ` : ''}Domina Incoterms, valoración y despacho con casos reales</h1>
        <p>Practica decisiones de comercio exterior con desglose paso a paso y retroalimentación inmediata. Tasas vigentes por defecto: IGV ${r.igv}% + IPM ${r.ipm}%.</p>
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
          <a class="btn primary" href="#/bank">Abrir biblioteca (${new Set(ownRecords(getAppState().bankHistory, getAppState().prefs.participantId).filter((r) => r.ok).map((r) => r.id)).size}/${bankCases.length})</a>
          <a class="btn" href="#/bank/turno">Turno semanal</a>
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
          <a class="btn" href="#/academy/diagnostico">Diagnóstico</a>
        </div>
      </article>
      <article class="card">
        <div class="row between">
          <span class="chip gold">${studioData.stages.length} etapas DAM · ${studioData.workshop.length} talleres</span>
        </div>
        <h2>Operación integral (${esc(studioData.caseData.id)})</h2>
        <p class="muted">Acompaña una importación completa de inicio a fin: auditoría documental con corrección de B/L, clasificación, valoración, DAM, liquidación y taller imprimible.</p>
        <div class="row home-card-actions">
          <a class="btn primary" href="#/studio">Abrir DAM (${getAppState().studio.completedStages.length}/${studioData.stages.length})</a>
          <a class="btn" href="#/studio/taller">Taller</a>
        </div>
      </article>

      <article class="card">
        <div class="row between">
          <span class="chip gold">${glossaryBaseTerms.length} términos base · EN / ES</span>
        </div>
        <h2>Glosario bilingüe Comex</h2>
        <p class="muted">Consulta los 181 términos técnicos en 9 categorías en español e inglés, y agrega tus propios términos operativos.</p>
        <div class="row home-card-actions">
          <a class="btn primary" href="#/glossary">Abrir Glosario</a>
          <a class="btn" href="#/tools">Herramientas y tasas</a>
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

    <section class="grid-3" aria-label="Módulos de entrenamiento">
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
        <h2>Despacho aduanero</h2>
        <p class="muted">Resuelve incidencias reales de documentación, canales de control y seguridad paso a paso.</p>
        ${progressBar('Progreso en Despacho aduanero', stats.clrDone, stats.clrTotal)}
        <div class="row between home-card-actions">
          <a class="btn primary" href="#/clearance">${stats.clrDone > 0 ? 'Continuar' : 'Abrir módulo'}</a>
        </div>
      </article>
    </section>

    ${
      hasAnyActivity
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
  }

  const app = document.getElementById('app');
  if (!app) return;

  if (route.name !== 'bank') {
    stopBankTimer();
  }
  if (route.name !== 'control') {
    stopControlGame();
  }
  if (route.name !== 'callao') {
    stopCallaoClock();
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

  const visibleNav = NAV_ITEMS.filter(
    (item) =>
      (!item.gameOnly || can('game')) &&
      (!item.glossaryOnly || can('glossary')),
  );
  const groups = [...new Set(visibleNav.map((i) => i.group))];
  const collapsed = getAppState().prefs.sidebarCollapsed;

  app.innerHTML = `
    <a class="skip-link" href="#main-content">Saltar al contenido principal</a>
    <div class="shell ${collapsed ? 'is-collapsed' : ''}">
      <aside class="sidebar" aria-label="Navegación principal">
        <div class="brand">
          <div class="brand-name">CarlesTrade</div>
          <div class="brand-sub">v${APP_VERSION} · Grupo Jürgen</div>
        </div>
        <nav class="nav-list">
          ${groups
            .map(
              (grp) => `
            <div class="nav-section">${grp}</div>
            ${visibleNav
              .filter((i) => i.group === grp)
              .map(
                (item) => `
              <a
                class="nav-link ${route.name === item.id ? 'active' : ''}"
                href="#/${item.id}"
                title="${esc(item.label)}"
                ${route.name === item.id ? 'aria-current="page"' : ''}
              >
                ${NAV_ICONS[item.id]}
                <span>${item.label}</span>
              </a>
            `,
              )
              .join('')}
          `,
            )
            .join('')}
        </nav>
        <div class="sidebar-foot">
          <span>v${APP_VERSION} · Perú ${taxRates.defaultYear}</span>
          <a href="./legacy/index.html">Abrir v1.4.0 (legacy)</a>
        </div>
      </aside>

      <main class="main" id="main-content" tabindex="-1">
        ${content}
      </main>

      <nav class="mobile-nav" aria-label="Navegación móvil">
        ${NAV_ITEMS.filter((i) => i.mobile)
          .map(
            (item) => `
          <a
            class="${route.name === item.id ? 'active' : ''}"
            href="#/${item.id}"
            ${route.name === item.id ? 'aria-current="page"' : ''}
          >
            ${NAV_ICONS[item.id]}
            <span>${item.short}</span>
          </a>
        `,
          )
          .join('')}
      </nav>
    </div>
  `;

  if (routeChanged) {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

document.addEventListener('click', (event) => {
  const target = event.target;
  if (!(target instanceof HTMLElement)) return;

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

  if (currentRoute.name === 'studio') {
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
  if (currentRoute.name === 'studio') {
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
  if (currentRoute.name === 'studio') {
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

onRouteChange(render);
