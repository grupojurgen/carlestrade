import { buildBackupJson, buildItemsCsv } from '../../core/evidence';
import {
  APP_VERSION,
  can,
  getAppState,
  resetAppState,
  saveAppState,
} from '../../state/appState';
import { resetProgress } from '../../state/storage';
import { playGameSignal } from '../../ui/audio';
import { esc } from '../../ui/escape';
import { stopBankTimer } from '../bank';
import { stopCallaoClock } from '../games/callao';
import { stopControlGame } from '../games/control';

let confirmFullReset = false;

function downloadFile(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function renderSubnav(isHelp: boolean): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Sistema · v${APP_VERSION}</div>
        <h1>${isHelp ? 'Ayuda y funcionamiento' : 'Configuración e investigación'}</h1>
      </div>
      <div class="seg-tabs" role="tablist">
        <a role="tab" aria-selected="${!isHelp}" class="seg-tab ${!isHelp ? 'active' : ''}" href="#/system">Configuración</a>
        <a role="tab" aria-selected="${isHelp}" class="seg-tab ${isHelp ? 'active' : ''}" href="#/system/ayuda">Ayuda</a>
      </div>
    </div>
  `;
}

function renderSettings(): string {
  const s = getAppState();
  const p = s.prefs;

  return `
    ${renderSubnav(false)}

    <div class="grid-2-eq">
      <section class="card">
        <div class="kicker">Perfil y experiencia</div>
        <h2>Preferencias locales</h2>

        <div class="field">
          <label for="sys-name">${can('game') ? 'Nombre para saludos y tarjeta LinkedIn (opcional)' : 'Nombre para saludos (opcional)'}</label>
          <input id="sys-name" type="text" data-sys-input="name" value="${esc(p.name)}" placeholder="Ej. Carlos Pérez" maxlength="60" />
        </div>

        <label class="check-row">
          <input type="checkbox" data-sys-toggle="sidebarCollapsed" ${p.sidebarCollapsed ? 'checked' : ''} />
          <span>Contraer barra lateral en escritorio</span>
        </label>

        ${
          can('game')
            ? `
          <label class="check-row">
            <input type="checkbox" data-sys-toggle="audioEnabled" ${p.audioEnabled ? 'checked' : ''} />
            <span>Audio y vibración suaves en modos de entrenamiento (desactivados por defecto)</span>
          </label>
          ${p.audioEnabled ? '<div><button type="button" class="btn" data-sys-action="test-audio">Probar tono</button></div>' : ''}
        `
            : ''
        }
      </section>

      <section class="card">
        <div class="kicker">Integridad de evaluación</div>
        <h2>Modo Investigación / Evaluación controlada</h2>

        <div class="field">
          <label for="sys-pid">Código de participante (para investigación)</label>
          <input id="sys-pid" type="text" class="mono" data-sys-input="participantId" value="${esc(p.participantId)}" placeholder="Ej. P-001 (vacío = perfil local)" maxlength="60" />
        </div>

        <label class="check-row">
          <input type="checkbox" data-sys-toggle="researchMode" ${p.researchMode ? 'checked' : ''} />
          <span><b>Activar Modo Investigación (Evaluación controlada)</b></span>
        </label>

        <p class="muted" style="font-size:13px">
          Cuando está activo, <code>can()</code> oculta soluciones, pistas, glosario, logros y modos de juego; bloquea la repetición de expedientes oficiales y separa los borradores e historial inmutable por código de participante.
        </p>
      </section>
    </div>

    <section class="card">
      <div class="kicker">Exportación y respaldo</div>
      <h2>Datos locales</h2>
      <p class="muted">Todo tu progreso y los registros inmutables viven únicamente en este navegador.</p>
      <div class="row">
        <button type="button" class="btn primary" data-sys-action="export-csv">Exportar datos para tesis (CSV por ítem)</button>
        <button type="button" class="btn" data-sys-action="export-json">Exportar respaldo completo (JSON)</button>
      </div>
    </section>

    ${
      can('reset')
        ? `
      <section class="card">
        <div class="row between">
          <div>
            <b>Restablecer progreso local</b>
            <p class="muted">Elimina intentos, progreso de Academia, DAM, Callao y términos propios de este navegador.</p>
          </div>
          ${
            confirmFullReset
              ? `
            <div class="row">
              <button type="button" class="btn" data-sys-action="cancel-reset">Cancelar</button>
              <button type="button" class="btn danger" data-sys-action="confirm-reset">Sí, borrar todo</button>
            </div>
          `
              : '<button type="button" class="btn danger" data-sys-action="ask-reset">Borrar progreso local</button>'
          }
        </div>
      </section>
    `
        : '<section class="card"><p class="muted">El borrado de progreso está bloqueado mientras permanece activo el Modo Investigación.</p></section>'
    }
  `;
}

function renderHelp(): string {
  return `
    ${renderSubnav(true)}

    <div class="grid-2-eq">
      <section class="card">
        <h3>Cómo funciona un expediente</h3>
        <p class="muted">1) Revisa todos los documentos simulados (puedes marcar filas sospechosas). 2) Consulta los anexos técnicos. 3) Completa los datos en la mesa de trabajo, confirma la auditoría y elige si derivar, retener o coordinar reconocimiento.</p>
      </section>

      <section class="card">
        <h3>Academia progresiva (6 rutas)</h3>
        <p class="muted">Sigue el ciclo: <b>Aprende</b> (30 microlecciones), <b>Observa</b> (24 pasos de demostración guiada sobre documentos reales), <b>Practica</b> (variantes inéditas con 3 ayudas) y <b>Demuestra</b> (evaluación autónoma sin ayudas).</p>
      </section>

      <section class="card">
        <h3>Operación integral DAM y Taller</h3>
        <p class="muted">En <code>IMP-2026-001</code> recorres 6 etapas encadenadas: primero corriges el B/L V1→V2, luego clasificas, valoras, armas el borrador DAM, liquidas tributos y cierras el control. En el Taller redactas 3 documentos imprimibles.</p>
      </section>

      <section class="card">
        <h3>Alcance educativo y privacidad</h3>
        <p class="muted">CarlesTrade es un simulador educativo de entrenamiento profesional. Los datos técnicos no sustituyen una consulta oficial en SUNAT/VUCE ni constituyen certificación formal. Ningún dato sale de tu navegador salvo cuando exportas manualmente CSV o JSON.</p>
      </section>
    </div>
  `;
}

export function renderSystemView(param?: string): string {
  if (param === 'ayuda') return renderHelp();
  return renderSettings();
}

export function handleSystemClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const btn = target.closest<HTMLElement>('[data-sys-action]');
  if (!btn) return false;
  const action = btn.dataset.sysAction;
  const s = getAppState();

  if (action === 'test-audio') {
    playGameSignal('approved');
    return true;
  }

  if (action === 'export-csv') {
    downloadFile(
      `CarlesTrade_v${APP_VERSION}_items.csv`,
      buildItemsCsv(s),
      'text/csv;charset=utf-8',
    );
    return true;
  }

  if (action === 'export-json') {
    downloadFile(
      `CarlesTrade_v${APP_VERSION}_backup.json`,
      buildBackupJson(s),
      'application/json;charset=utf-8',
    );
    return true;
  }

  if (action === 'ask-reset') {
    confirmFullReset = true;
    rerender();
    return true;
  }

  if (action === 'cancel-reset') {
    confirmFullReset = false;
    rerender();
    return true;
  }

  if (action === 'confirm-reset' && can('reset')) {
    stopBankTimer();
    stopCallaoClock();
    stopControlGame();
    resetAppState();
    resetProgress();
    confirmFullReset = false;
    rerender();
    return true;
  }

  return false;
}

export function handleSystemInput(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const s = getAppState();

  const textKey = target.dataset.sysInput;
  if (textKey && target instanceof HTMLInputElement) {
    if (textKey === 'name') {
      s.prefs.name = target.value.slice(0, 60);
      saveAppState(s);
      return true;
    }
    if (textKey === 'participantId') {
      s.prefs.participantId = target.value.trim().slice(0, 60);
      saveAppState(s);
      return true;
    }
  }

  const toggleKey = target.dataset.sysToggle;
  if (toggleKey && target instanceof HTMLInputElement && target.type === 'checkbox') {
    if (toggleKey === 'sidebarCollapsed') {
      s.prefs.sidebarCollapsed = target.checked;
      saveAppState(s);
      rerender();
      return true;
    }
    if (toggleKey === 'audioEnabled') {
      s.prefs.audioEnabled = target.checked;
      saveAppState(s);
      if (target.checked) playGameSignal('approved');
      rerender();
      return true;
    }
    if (toggleKey === 'researchMode') {
      s.prefs.researchMode = target.checked;
      if (target.checked) {
        stopCallaoClock();
        stopControlGame();
      }
      saveAppState(s);
      rerender();
      return true;
    }
  }

  return false;
}
