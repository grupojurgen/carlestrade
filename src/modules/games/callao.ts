import {
  DAY_DURATION,
  dayDeadlineSeconds,
  dayHourLabel,
  localDayString,
  selectDailyCallaoIds,
} from '../../core/gamesEngine';
import { bankCases } from '../../data';
import {
  can,
  getAppState,
  ownRecords,
  profileKey,
  saveAppState,
  type CallaoDayState,
} from '../../state/appState';
import { playGameSignal } from '../../ui/audio';
import { esc } from '../../ui/escape';

let clockHandle: number | null = null;
let rerenderCb: (() => void) | null = null;

export function stopCallaoClock(): void {
  if (clockHandle !== null) {
    window.clearInterval(clockHandle);
    clockHandle = null;
  }
}

function getOrCreateToday(): CallaoDayState {
  const s = getAppState();
  const key = profileKey(s.prefs.participantId);
  const today = localDayString();
  const existing = s.callaoByProfile[key];

  if (existing && existing.date === today) {
    return existing;
  }

  const fresh: CallaoDayState = {
    date: today,
    caseIds: selectDailyCallaoIds(today, bankCases, 5),
    started: null,
    closed: false,
    records: {},
  };
  s.callaoByProfile[key] = fresh;
  saveAppState(s);
  return fresh;
}

function dayElapsed(d: CallaoDayState): number {
  if (!d.started) return 0;
  return Math.max(
    0,
    Math.min(DAY_DURATION, Math.floor((Date.now() - d.started) / 1000)),
  );
}

/**
 * Sincroniza los expedientes resueltos en el Banco desde el inicio del turno
 * y marca automáticamente los vencidos por límite de horario.
 */
function syncCallaoState(d: CallaoDayState): void {
  if (!d.started || d.closed) return;
  const s = getAppState();
  const mine = ownRecords(s.bankHistory, s.prefs.participantId);
  let changed = false;

  for (let i = 0; i < d.caseIds.length; i++) {
    const id = d.caseIds[i];
    if (d.records[id]) continue;

    const solvedSinceStart = mine.find(
      (r) =>
        r.id === id &&
        !r.researchMode &&
        new Date(r.date).getTime() >= d.started!,
    );
    if (solvedSinceStart) {
      d.records[id] = {
        status: solvedSinceStart.action === 'timeout' ? 'timeout' : 'done',
        ok: solvedSinceStart.ok,
        accuracy: solvedSinceStart.accuracy,
        seconds: solvedSinceStart.seconds,
      };
      changed = true;
      continue;
    }

    if (dayElapsed(d) >= dayDeadlineSeconds(i)) {
      d.records[id] = { status: 'expired', ok: false, accuracy: 0, seconds: 0 };
      changed = true;
    }
  }

  if (Object.keys(d.records).length >= d.caseIds.length || dayElapsed(d) >= DAY_DURATION) {
    d.closed = true;
    changed = true;
  }

  if (changed) saveAppState(s);
}

function computeReputation(d: CallaoDayState): [number, number, number] {
  let client = 70;
  let boss = 70;
  let warehouse = 70;

  for (const rec of Object.values(d.records)) {
    if (rec.status === 'done' && rec.ok) {
      client += 6;
      boss += 6;
      warehouse += 5;
    } else if (rec.status === 'done') {
      client -= 4;
      boss -= 6;
      warehouse -= 2;
    } else {
      client -= 8;
      boss -= 10;
      warehouse -= 8;
    }
  }
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  return [clamp(client), clamp(boss), clamp(warehouse)];
}

function ensureClock(d: CallaoDayState): void {
  if (!d.started || d.closed) {
    stopCallaoClock();
    return;
  }
  if (clockHandle !== null) return;
  clockHandle = window.setInterval(() => {
    const cur = getOrCreateToday();
    syncCallaoState(cur);
    const el = document.getElementById('callao-hour');
    if (el) el.textContent = dayHourLabel(dayElapsed(cur));
    if (cur.closed) {
      stopCallaoClock();
      rerenderCb?.();
    }
  }, 1000);
}

export function renderCallaoView(onRerender?: () => void): string {
  rerenderCb = onRerender ?? rerenderCb;

  if (!can('game')) {
    return `
      <section class="card">
        <div class="kicker">Evaluación controlada</div>
        <h1>Turno en el Callao deshabilitado</h1>
        <p class="muted">La bandeja diaria no está disponible durante el Modo Investigación.</p>
        <div><a class="btn primary" href="#/bank">Ir a Expedientes</a></div>
      </section>
    `;
  }

  const d = getOrCreateToday();
  syncCallaoState(d);
  ensureClock(d);

  const elapsed = dayElapsed(d);
  const rep = computeReputation(d);
  const doneN = Object.values(d.records).filter((r) => r.status === 'done').length;
  const okN = Object.values(d.records).filter((r) => r.ok).length;
  const expN = Object.values(d.records).filter(
    (r) => r.status === 'expired' || r.status === 'timeout',
  ).length;

  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Bandeja diaria · ${esc(d.date)}</div>
        <h1>Turno en el Callao</h1>
      </div>
      <div class="row">
        <span class="bank-clock mono" id="callao-hour">${dayHourLabel(elapsed)}</span>
        <a class="btn" href="#/home">← Inicio</a>
      </div>
    </div>

    <section class="card">
      <div class="row between">
        <div>
          <b>Jornada 08:00–16:00 simulados en 30 minutos reales</b>
          <p class="muted">
            ${
              d.closed
                ? `Jornada cerrada: ${doneN}/5 atendidos · ${okN} conformes · ${expN} fuera de plazo.`
                : 'Cinco expedientes idénticos para todos los operadores en esta fecha. Prioriza los límites más próximos sin sacrificar rigor.'
            }
          </p>
        </div>
        ${
          !d.started
            ? '<button type="button" class="btn primary" data-callao-action="start">Iniciar turno del día →</button>'
            : d.closed
              ? '<button type="button" class="btn" data-callao-action="reset-day">Reiniciar práctica de hoy</button>'
              : '<span class="chip ok">Turno en curso</span>'
        }
      </div>

      <div class="val-calc-summary">
        ${(['Cliente', 'Jefe de operaciones', 'Almacén'] as const)
          .map(
            (name, idx) => `
          <div class="val-kpi">
            <div class="row between">
              <small>${name}</small>
              <b class="mono">${rep[idx]}/100</b>
            </div>
            <div class="prog-track"><div class="prog-fill" style="width:${rep[idx]}%"></div></div>
          </div>
        `,
          )
          .join('')}
      </div>
    </section>

    <section class="inc-case-grid" aria-label="Órdenes del turno diario">
      ${d.caseIds
        .map((id, i) => {
          const c = bankCases.find((x) => x.id === id);
          if (!c) return '';
          const rec = d.records[id];
          const deadline = dayHourLabel(dayDeadlineSeconds(i));
          const status = !rec
            ? d.started
              ? 'Pendiente'
              : 'En espera'
            : rec.status === 'done'
              ? rec.ok
                ? 'Conforme'
                : 'Observado'
              : 'Vencido';
          const statusCls = !rec
            ? 'gold'
            : rec.ok
              ? 'ok'
              : 'err';

          return `
          <article class="card inc-case-card">
            <div class="row between">
              <span class="mono kicker">ORD-${esc(c.id)}</span>
              <span class="chip ${statusCls}">${status}</span>
            </div>
            <h3>${esc(c.title)}</h3>
            <p class="muted">${esc(c.client)} · ${esc(c.area)} · ${esc(c.difficulty)}</p>
            <div class="row between">
              <b class="mono">Límite ${deadline}</b>
              ${rec && rec.status === 'done' ? `<small class="mono muted">${rec.accuracy}%</small>` : ''}
            </div>
            <div class="inc-card-foot">
              ${
                !d.started
                  ? '<button type="button" class="btn" disabled>Inicia el turno</button>'
                  : rec || d.closed
                    ? '<button type="button" class="btn" disabled>Cerrada</button>'
                    : `<a class="btn primary" href="#/bank/case/${esc(c.id)}">Atender orden →</a>`
              }
            </div>
          </article>
        `;
        })
        .join('')}
    </section>
  `;
}

export function handleCallaoClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  rerenderCb = rerender;
  const btn = target.closest<HTMLElement>('[data-callao-action]');
  if (!btn) return false;
  const action = btn.dataset.callaoAction;

  if (action === 'start') {
    const d = getOrCreateToday();
    if (!d.started) {
      d.started = Date.now();
      saveAppState(getAppState());
      playGameSignal('tick');
      ensureClock(d);
      rerender();
    }
    return true;
  }

  if (action === 'reset-day') {
    const s = getAppState();
    const key = profileKey(s.prefs.participantId);
    delete s.callaoByProfile[key];
    saveAppState(s);
    stopCallaoClock();
    rerender();
    return true;
  }

  return false;
}
