import {
  buildControlDeck,
  evaluateControlChoice,
  type ControlCard,
} from '../../core/gamesEngine';
import {
  can,
  getAppState,
  INSTRUMENT_VERSION,
  profileKey,
  saveAppState,
} from '../../state/appState';
import { playGameSignal } from '../../ui/audio';
import { esc } from '../../ui/escape';

interface ControlAnswer {
  card: ControlCard;
  decision: 'pass' | 'observe';
  selectedRow: number;
  correct: boolean;
  points: number;
}

interface ControlSession {
  seed: number;
  untimed: boolean;
  phase: 'play' | 'done';
  endMs: number;
  deck: ControlCard[];
  idx: number;
  observing: boolean;
  score: number;
  streak: number;
  bestStreak: number;
  answers: ControlAnswer[];
  lastFlash: { ok: boolean; text: string } | null;
}

let session: ControlSession | null = null;
let timerHandle: number | null = null;
let rerenderCb: (() => void) | null = null;

export function stopControlGame(): void {
  if (timerHandle !== null) {
    window.clearInterval(timerHandle);
    timerHandle = null;
  }
  session = null;
}

function finishControlRun(): void {
  if (!session || session.phase === 'done') return;
  if (timerHandle !== null) {
    window.clearInterval(timerHandle);
    timerHandle = null;
  }
  session.phase = 'done';

  const s = getAppState();
  const key = profileKey(s.prefs.participantId);
  const prev = s.controlRunsByProfile[key] ?? [];
  s.controlRunsByProfile[key] = [
    ...prev,
    {
      date: new Date().toISOString(),
      instrumentVersion: INSTRUMENT_VERSION,
      seed: session.seed,
      untimed: session.untimed,
      score: session.score,
      correct: session.answers.filter((a) => a.correct).length,
      total: session.answers.length,
      streak: session.bestStreak,
    },
  ].slice(-30);
  saveAppState(s);
  rerenderCb?.();
}

function startControlRun(untimed: boolean): void {
  if (!can('game')) return;
  stopControlGame();
  const seed = (Date.now() % 2147483646) + 1;
  session = {
    seed,
    untimed,
    phase: 'play',
    endMs: Date.now() + 60_000,
    deck: buildControlDeck(seed, untimed ? 15 : 40),
    idx: 0,
    observing: false,
    score: 0,
    streak: 0,
    bestStreak: 0,
    answers: [],
    lastFlash: null,
  };

  if (!untimed) {
    timerHandle = window.setInterval(() => {
      if (!session || session.phase !== 'play') return;
      const rem = Math.max(0, Math.ceil((session.endMs - Date.now()) / 1000));
      const el = document.getElementById('cc-clock');
      if (el) {
        el.textContent = `${rem} s`;
        if (rem <= 10) el.classList.add('is-low');
      }
      if (rem <= 0) {
        finishControlRun();
      }
    }, 250);
  }
  rerenderCb?.();
}

function commitDecision(decision: 'pass' | 'observe', rowIdx = -1): void {
  if (!session || session.phase !== 'play') return;
  const card = session.deck[session.idx];
  if (!card) return;

  const evalRes = evaluateControlChoice(card, decision, rowIdx);
  if (evalRes.correct) {
    session.streak += 1;
    session.bestStreak = Math.max(session.bestStreak, session.streak);
    const bonus = session.streak >= 3 ? 2 : 0;
    session.score += evalRes.points + bonus;
    session.lastFlash = { ok: true, text: `✓ Correcto (+${evalRes.points + bonus} pts)` };
    playGameSignal('approved');
  } else {
    session.streak = 0;
    session.lastFlash = { ok: false, text: `✕ ${card.explanation}` };
    playGameSignal('observed');
  }

  session.answers.push({
    card,
    decision,
    selectedRow: rowIdx,
    correct: evalRes.correct,
    points: evalRes.points,
  });

  session.observing = false;
  session.idx += 1;
  if (session.idx >= session.deck.length) {
    finishControlRun();
    return;
  }
  rerenderCb?.();
}

export function renderControlView(onRerender?: () => void): string {
  rerenderCb = onRerender ?? rerenderCb;

  if (!can('game')) {
    return `
      <section class="card">
        <div class="kicker">Evaluación controlada</div>
        <h1>Canal de Control deshabilitado</h1>
        <p class="muted">Los modos de juego rápido no están disponibles durante el Modo Investigación.</p>
        <div><a class="btn primary" href="#/bank">Ir a Expedientes</a></div>
      </section>
    `;
  }

  const s = getAppState();
  const runs = s.controlRunsByProfile[profileKey(s.prefs.participantId)] ?? [];
  const bestTimed = Math.max(
    0,
    ...runs.filter((r) => !r.untimed).map((r) => r.score),
  );

  if (!session) {
    return `
      <div class="inc-head">
        <div>
          <div class="kicker">Entrenamiento rápido · 60 s</div>
          <h1>Canal de Control</h1>
        </div>
        <a class="btn" href="#/home">← Volver a Inicio</a>
      </div>

      <section class="hero">
        <div class="hero-copy">
          <div class="kicker">Detección de inconsistencias</div>
          <h2 style="color:#fff">Una revisión. Decide si derivar u observar antes de liberar.</h2>
          <p>Contrasta el contexto documental con la tabla propuesta. Si todo coincide, pulsa <b>Derivar</b> (→). Si detectas un error, pulsa <b>Observar</b> (←) y señala el dato exacto.</p>
          <div class="hero-actions">
            <button type="button" class="btn accent" data-cc-action="start-timed">Iniciar reto 60 segundos →</button>
            <button type="button" class="btn" data-cc-action="start-free">Práctica sin reloj (15 tarjetas)</button>
          </div>
        </div>
        <div class="hero-stats">
          <div class="hero-stat">
            <small>Mejor puntaje (60 s)</small>
            <b class="mono">${bestTimed} pts</b>
          </div>
          <div class="hero-stat">
            <small>Partidas registradas</small>
            <b class="mono">${runs.length}</b>
          </div>
          <div class="hero-stat">
            <small>Atajos de teclado</small>
            <b class="mono">← Observar · → Derivar</b>
          </div>
        </div>
      </section>
    `;
  }

  if (session.phase === 'done') {
    const okCount = session.answers.filter((a) => a.correct).length;
    const total = session.answers.length;
    const acc = total > 0 ? Math.round((okCount / total) * 100) : 0;
    const missed = session.answers.filter((a) => !a.correct);

    return `
      <section class="card">
        <div class="row between">
          <div>
            <div class="kicker">Canal de Control · Cierre</div>
            <h1>${session.untimed ? 'Práctica completada' : 'Tiempo cumplido'}</h1>
          </div>
          <span class="chip ok mono">${session.score} pts</span>
        </div>

        <div class="val-calc-summary">
          <div class="val-kpi accent">
            <small>Puntaje final</small>
            <b class="mono">${session.score} pts</b>
          </div>
          <div class="val-kpi">
            <small>Precisión</small>
            <b class="mono">${okCount}/${total} (${acc}%)</b>
          </div>
          <div class="val-kpi">
            <small>Mejor racha</small>
            <b class="mono">${session.bestStreak}</b>
          </div>
        </div>

        ${
          missed.length > 0
            ? `
          <h3>Inconsistencias para repasar (${missed.length})</h3>
          <div class="val-cascade">
            ${missed
              .map(
                (m) => `
              <div class="val-review-step err">
                <b>${esc(m.card.kind)} · ${esc(m.card.ref)}</b>
                <p class="muted">${esc(m.card.explanation)}</p>
              </div>
            `,
              )
              .join('')}
          </div>
        `
            : '<div class="clr-feedback is-ok"><b>¡Sin errores!</b> Todas las revisiones fueron exactas.</div>'
        }

        <div class="row">
          <button type="button" class="btn primary" data-cc-action="start-timed">Nuevo reto 60 s</button>
          <button type="button" class="btn" data-cc-action="start-free">Práctica sin reloj</button>
          <button type="button" class="btn" data-cc-action="exit">Salir</button>
        </div>
      </section>
    `;
  }

  const card = session.deck[session.idx];
  const remSec = session.untimed
    ? 0
    : Math.max(0, Math.ceil((session.endMs - Date.now()) / 1000));

  return `
    <div class="bank-topbar">
      <div class="row">
        <button type="button" class="btn" data-cc-action="end-now">Finalizar</button>
        <span class="mono muted">Tarjeta ${session.idx + 1}/${session.deck.length}</span>
      </div>
      <div class="row">
        <span class="chip gold mono">${session.score} pts</span>
        <span class="chip ok mono">Racha ${session.streak}</span>
        ${
          session.untimed
            ? '<span class="chip">Sin reloj</span>'
            : `<span class="bank-clock mono ${remSec <= 10 ? 'is-low' : ''}" id="cc-clock">${remSec} s</span>`
        }
      </div>
    </div>

    ${
      session.lastFlash
        ? `<div class="clr-feedback ${session.lastFlash.ok ? 'is-ok' : 'is-warn'}" aria-live="polite"><b>${esc(session.lastFlash.text)}</b></div>`
        : ''
    }

    <section class="card" id="cc-card">
      <div class="row between">
        <span class="chip gold">${esc(card.kind)}</span>
        <span class="mono muted">${esc(card.ref)}</span>
      </div>
      <p class="clr-context">${esc(card.context)}</p>

      <div class="bank-paper">
        <div class="kicker">${session.observing ? 'Haz clic en el dato con inconsistencia:' : 'Registro propuesto para revisión'}</div>
        <div class="bank-paper-rows">
          ${card.rows
            .map((r, i) =>
              session!.observing
                ? `
              <button type="button" class="bank-paper-row is-clickable" data-cc-action="pick-row" data-row="${i}">
                <span class="bank-paper-k">${esc(r.label)}</span>
                <span class="bank-paper-v mono">${esc(r.value)}</span>
              </button>
            `
                : `
              <div class="bank-paper-row">
                <span class="bank-paper-k">${esc(r.label)}</span>
                <span class="bank-paper-v mono">${esc(r.value)}</span>
              </div>
            `,
            )
            .join('')}
        </div>
      </div>

      ${
        session.observing
          ? `
        <div class="row between">
          <span class="muted">Selecciona arriba el campo incorrecto.</span>
          <button type="button" class="btn" data-cc-action="cancel-observe">Cancelar observación</button>
        </div>
      `
          : `
        <div class="row between">
          <button type="button" class="btn danger" data-cc-action="observe">← Observar inconsistencia</button>
          <button type="button" class="btn primary" data-cc-action="pass">Todo conforme · Derivar →</button>
        </div>
      `
      }
    </section>
  `;
}

export function handleControlClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  rerenderCb = rerender;
  const btn = target.closest<HTMLElement>('[data-cc-action]');
  if (!btn) return false;
  const action = btn.dataset.ccAction;

  if (action === 'start-timed') {
    startControlRun(false);
    return true;
  }
  if (action === 'start-free') {
    startControlRun(true);
    return true;
  }
  if (action === 'exit') {
    stopControlGame();
    rerender();
    return true;
  }
  if (action === 'end-now') {
    finishControlRun();
    return true;
  }
  if (action === 'pass') {
    commitDecision('pass');
    return true;
  }
  if (action === 'observe' && session && session.phase === 'play') {
    session.observing = true;
    rerender();
    return true;
  }
  if (action === 'cancel-observe' && session) {
    session.observing = false;
    rerender();
    return true;
  }
  if (action === 'pick-row') {
    const idx = Number(btn.dataset.row);
    if (Number.isInteger(idx)) commitDecision('observe', idx);
    return true;
  }
  return false;
}

export function handleControlKeydown(
  event: KeyboardEvent,
  rerender: () => void,
): void {
  if (
    !can('game') ||
    !session ||
    session.phase !== 'play' ||
    session.observing ||
    event.repeat
  ) {
    return;
  }
  rerenderCb = rerender;
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    commitDecision('pass');
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    session.observing = true;
    rerender();
  }
}
