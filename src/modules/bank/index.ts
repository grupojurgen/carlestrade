import {
  evaluateBankCase,
  normText,
  requiresFieldAction,
  sealOf,
  selectWeeklyShift,
  shuffledOptions,
  type BankEvalOutput,
} from '../../core/bankEngine';
import { formatUsd } from '../../core/valuation';
import { bankCases, bankMeta } from '../../data';
import type { BankCase } from '../../data/schemas/bank';
import {
  appendImmutableAttempt,
  can,
  getAppState,
  ownRecords,
  saveAppState,
  type AttemptRecord,
  type WorkMode,
} from '../../state/appState';
import { setLastActivity } from '../../state/storage';
import {
  getEffectiveBankCase,
  type EffectiveBankCase,
} from '../../core/stationContent';
import { useLegacyStimuli } from '../../core/stimuli';
import { formatNumberingDate } from '../../core/rates';
import { esc } from '../../ui/escape';
import { closeFloatingCalc, openFloatingCalc } from '../../ui/floatingCalc';
import { closeGlossaryModal, openGlossaryModal } from '../../ui/glossaryModal';
import {
  printActivePaper,
  renderBankAnnexRichContent,
  renderPaperToolbarHtml,
} from '../../ui/papers';
import { getSplitPct, renderSplitterHtml } from '../../ui/splitter';
import { openExpandedDocumentModal, renderBankDocument } from './documents';

export interface TopBarCaseMeta {
  expediente: string;
  cliente: string;
  aduana: string;
  regimen: string;
  fechaNumeracion: string;
  plazo: string;
}

interface BankFilterState {
  q: string;
  area: string;
  dif: string;
  st: 'all' | 'new' | 'ok' | 'ref';
}

interface ChatState {
  sender: string;
  role: string;
  hour: string;
  text: string;
  replyId: string | null;
}

interface ActiveCaseSession {
  c: EffectiveBankCase;
  mode: WorkMode;
  draft: Record<string, string>;
  read: Set<number>;
  marks: Set<string>;
  docTab: number;
  pane: 'docs' | 'annex' | 'task';
  auditConfirmed: boolean;
  hinted: boolean;
  showHint: boolean;
  glossaryOpened: boolean;
  startMs: number;
  elapsed: number;
  limit: number;
  notified: boolean;
  chat: ChatState | null;
  ended: boolean;
  notice: string;
  result?: {
    evalOut: BankEvalOutput;
    record: AttemptRecord;
    action: string;
  };
}

const filters: BankFilterState = {
  q: '',
  area: 'all',
  dif: 'all',
  st: 'all',
};

let queue: string[] = [];
let queueIndex = 0;
let sessionRun: AttemptRecord[] = [];
let active: ActiveCaseSession | null = null;
let tickHandle: number | null = null;
let rerenderFn: (() => void) | null = null;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}:${String(rem).padStart(2, '0')}`;
}

export function stopBankTimer(): void {
  if (tickHandle !== null) {
    window.clearInterval(tickHandle);
    tickHandle = null;
  }
  closeFloatingCalc();
  closeGlossaryModal();
}

function getOwnBankHistory(): AttemptRecord[] {
  const s = getAppState();
  return ownRecords(s.bankHistory, s.prefs.participantId);
}

function firstByCase(records: readonly AttemptRecord[]): Map<string, AttemptRecord> {
  const map = new Map<string, AttemptRecord>();
  for (const r of records) {
    if (!map.has(r.id)) map.set(r.id, r);
  }
  return map;
}

function bestByCase(records: readonly AttemptRecord[]): Map<string, AttemptRecord> {
  const map = new Map<string, AttemptRecord>();
  for (const r of records) {
    const prev = map.get(r.id);
    if (!prev || (r.ok && !prev.ok) || r.accuracy > prev.accuracy) {
      map.set(r.id, r);
    }
  }
  return map;
}

function renderOfficeChatHtml(chat: ChatState | null): string {
  if (!can('game') || !chat) return '';
  const chosenReply = chat.replyId
    ? bankMeta.chatReplies.find((r) => r.id === chat.replyId)
    : null;

  return `
    <div class="office-chat" role="region" aria-label="Bandeja de operaciones">
      <div class="row between">
        <span class="kicker">Bandeja de operaciones</span>
        <small class="mono muted">${esc(chat.hour)}</small>
      </div>
      <b>${esc(chat.sender)} · ${esc(chat.role)}</b>
      <p class="office-message">${esc(chat.text)}</p>
      ${
        chosenReply
          ? `<div class="office-reply-done"><b>Tu respuesta:</b> ${esc(chosenReply.text)}<br><small class="muted">${esc(chosenReply.epilogue)}</small></div>`
          : `
        <div class="row office-replies">
          ${bankMeta.chatReplies
            .map(
              (r) =>
                `<button type="button" class="pill-btn" data-bank-action="chat-reply" data-reply="${esc(r.id)}">${esc(r.text)}</button>`,
            )
            .join('')}
        </div>
      `
      }
    </div>
  `;
}

function startCaseSession(caseId: string, resetQueue = false): void {
  stopBankTimer();
  const baseCase = bankCases.find((x) => x.id === caseId);
  if (!baseCase) return;
  const c = getEffectiveBankCase(baseCase);

  if (resetQueue || !queue.includes(caseId)) {
    queue = [caseId];
    queueIndex = 0;
    sessionRun = [];
  } else {
    queueIndex = queue.indexOf(caseId);
  }

  const appState = getAppState();
  const mode: WorkMode = appState.prefs.workMode;
  const limit = bankMeta.modes[mode].limitSeconds;
  const draft: Record<string, string> = {};
  for (const f of c.fields) {
    draft[f.key] = String(f.initial ?? '');
  }

  active = {
    c,
    mode,
    draft,
    read: new Set<number>(),
    marks: new Set<string>(),
    docTab: 0,
    pane: 'docs',
    auditConfirmed: false,
    hinted: false,
    showHint: false,
    glossaryOpened: false,
    startMs: Date.now(),
    elapsed: 0,
    limit,
    notified: false,
    chat: null,
    ended: false,
    notice: '',
  };

  setLastActivity(
    `#/bank/case/${c.id}`,
    useLegacyStimuli()
      ? `Expediente ORD-${c.id} · ${c.title}`
      : `Despacho ORD-${c.id} · ${c.client}`,
  );

  tickHandle = window.setInterval(() => {
    if (!active || active.ended) return;
    active.elapsed = Math.floor((Date.now() - active.startMs) / 1000);

    const clockEl = document.getElementById('bank-clock');
    if (clockEl) {
      const display =
        active.mode === 'learn'
          ? formatClock(active.elapsed)
          : formatClock(Math.max(0, active.limit - active.elapsed));
      clockEl.textContent = display;
      if (active.mode !== 'learn' && active.limit - active.elapsed <= 30) {
        clockEl.classList.add('is-low');
      }
    }

    if (
      can('game') &&
      !active.notified &&
      active.elapsed >= 25 &&
      active.c.event
    ) {
      active.notified = true;
      const roleInfo = bankMeta.chatRoles[active.c.area] ?? {
        sender: 'Equipo',
        role: 'Coordinación de operaciones',
      };
      active.chat = {
        sender: roleInfo.sender,
        role: roleInfo.role,
        hour: new Date().toLocaleTimeString('es-PE', {
          hour: '2-digit',
          minute: '2-digit',
        }),
        text: active.c.event,
        replyId: null,
      };
      const slot = document.getElementById('bank-chat-slot');
      if (slot) {
        slot.innerHTML = renderOfficeChatHtml(active.chat);
        slot.classList.remove('hidden');
      }
    }

    if (active.mode !== 'learn' && active.elapsed >= active.limit) {
      finishActiveCase('timeout');
    }
  }, 1000);
}

function finishActiveCase(action: 'send' | 'hold' | 'inspect' | 'timeout'): void {
  if (!active || active.ended) return;
  active.elapsed = Math.floor((Date.now() - active.startMs) / 1000);
  const finalAction =
    active.mode !== 'learn' && active.elapsed >= active.limit
      ? 'timeout'
      : action;

  if (
    can('requireAudit') &&
    finalAction !== 'timeout' &&
    active.c.requireDataBeforeDecide &&
    !active.c.fields.some(
      (f) => String(active!.draft[f.key] ?? '').trim() !== '',
    ) &&
    active.marks.size === 0
  ) {
    active.notice =
      'Registra al menos un dato solicitado o marca evidencia sospechosa antes de decidir.';
    rerenderFn?.();
    return;
  }

  if (
    can('requireAudit') &&
    finalAction !== 'timeout' &&
    (!active.auditConfirmed ||
      (!active.c.fields.some(requiresFieldAction) &&
        active.read.size < active.c.annexes.length))
  ) {
    active.notice =
      'Confirma la auditoría y consulta los anexos antes de enviar tu decisión.';
    rerenderFn?.();
    return;
  }

  active.notice = '';
  active.ended = true;
  stopBankTimer();

  const evalOut = evaluateBankCase(active.c, active.draft, finalAction, {
    auditConfirmed: active.auditConfirmed,
    readCount: active.read.size,
    hinted: active.hinted,
    helpLevel: active.hinted ? 1 : 0,
    glossaryOpened: active.glossaryOpened,
    seconds: active.elapsed,
    mode: active.mode,
  });

  const record = appendImmutableAttempt(getAppState(), 'bank', {
    module: 'bank',
    id: active.c.id,
    area: active.c.area,
    title: active.c.title,
    mode: active.mode,
    seconds: active.elapsed,
    read: active.read.size,
    totalAnnex: active.c.annexes.length,
    hinted: active.hinted,
    helpLevel: active.hinted ? 1 : 0,
    glossaryOpened: active.glossaryOpened,
    auditConfirmed: evalOut.audited,
    engaged: evalOut.engaged,
    accuracy: evalOut.accuracy,
    ok: evalOut.ok,
    valid: evalOut.valid,
    action: finalAction,
    critical: evalOut.critical,
    checks: evalOut.checks,
    reviewStatus: active.c.reviewStatus,
  });

  sessionRun.push(record);
  active.result = { evalOut, record, action: finalAction };
  window.location.hash = '#/bank/result';
}

function renderSubnav(tab: 'lib' | 'turno'): string {
  return `
    <div class="inc-head">
      <div>
        <div class="kicker">Biblioteca operativa · ${bankCases.length} expedientes</div>
        <h1>Expedientes aduaneros (ORD-01 a ORD-${bankCases.length})</h1>
      </div>
      <div class="seg-tabs" role="tablist" aria-label="Vista de expedientes">
        <a
          role="tab"
          aria-selected="${tab === 'lib'}"
          class="seg-tab ${tab === 'lib' ? 'active' : ''}"
          href="#/bank"
        >Biblioteca (${bankCases.length})</a>
        ${
          can('game')
            ? `
          <a
            role="tab"
            aria-selected="${tab === 'turno'}"
            class="seg-tab ${tab === 'turno' ? 'active' : ''}"
            href="#/bank/turno"
          >Turno semanal (3)</a>
        `
            : ''
        }
      </div>
    </div>
  `;
}

function renderModeSelector(): string {
  const cur = getAppState().prefs.workMode;
  const game = can('game');
  return `
    <div class="bank-mode-bar">
      <div class="row">
        <b style="font-size:13px">Modo de trabajo:</b>
        ${(['learn', 'pro', 'race'] as const)
          .map(
            (m) => `
          <button
            type="button"
            class="pill-btn ${cur === m ? 'active' : ''}"
            data-bank-action="set-mode"
            data-mode="${m}"
            aria-pressed="${cur === m}"
          >${esc(bankMeta.modes[m].label)}</button>
        `,
          )
          .join('')}
      </div>
      <small class="muted">
        ${
          game
            ? esc(bankMeta.modes[cur].description)
            : cur === 'learn'
              ? 'Sin límite de tiempo'
              : cur === 'pro'
                ? '6 min por orden'
                : '3 min por orden'
        }
      </small>
    </div>
  `;
}

export interface InboxCaseMeta {
  customs: string;
  regime: string;
  subject: string;
  docs: number;
}

const INBOX_SUBJECT_BY_ID: Record<string, string> = {
  '01': 'Importación · INV-482 / B/L SHA-821 (China)',
  '02': 'Importación · INV NB-2041 (China)',
  '03': 'Importación · INV HMB-714 / B/L RTM-9920',
  '04': 'Importación · INV CA-408 (China)',
  '05': 'Importación · 2 series (10/12/2026)',
  '06': 'Destinación · Convenio EXP-45 / EQ-2207',
  '07': 'Importación · INV USB-904 / VUCE (EE. UU.)',
  '08': 'Despacho · Volante VOL-26-00841 (Callao)',
  '09': 'Exportación · OC-319 / BKG-7740 (Paita)',
  '10': 'Cotización exportación · COT-510 (2,000 kg)',
  '11': 'Exportación · LC-27-4410 / B/L CLL-HMB-772',
  '12': 'Flete aéreo · Requerimiento REQ-120 (1,200 kg)',
  '13': 'Importación · INV GM-813A / GM-813B (Japón)',
  '14': 'Estiba · Orden ORD-350 (350 cajas)',
  '15': 'Importación · INV MUM-1520 (India)',
  '16': 'Importación · INV CTG-616 (Embarque Cartagena)',
  '17': 'Importación · INV-904 (China · 2026)',
  '18': 'Despacho · Acta ACT-AFO-1804 (Callao)',
  '19': 'Exportación · B/L PAI-RTM-190 (Paita)',
  '20': 'Importación · INV MU-712 (China)',
};

/**
 * Deriva Vía/Aduana, Régimen y Asunto operativo neutro directamente de los
 * documentos del caso, sin delatar la trampa ni campos evaluados (ej. régimen en ORD-06).
 */
export function deriveInboxMeta(c: BankCase): InboxCaseMeta {
  const eff = getEffectiveBankCase(c);
  const blob = [
    ...eff.docs.map(
      (d) =>
        `${d.title} ${d.rows.map(([k, v]) => `${k} ${v}`).join(' ')} ${d.paper?.noise ? Object.values(d.paper.noise).join(' ') : ''}`,
    ),
  ].join(' ');

  let customs = '118 Marítima';
  if (/paita/i.test(blob)) {
    customs = '046 Paita';
  } else if (/aeropuerto|aéreo|aérea|\bawb\b|aerocargo|skybridge|rapidwing|usb-904/i.test(blob)) {
    customs = '235 Aérea';
  } else if (/parihuela|estiba|rack|ord-350/i.test(blob)) {
    customs = 'Almacén · Callao';
  }

  let regime = '10 · Imp. Def.';
  if (eff.fields.some((f) => f.key === 'regime')) {
    regime = 'Por definir';
  } else if (/aerocargo|skybridge|req-120/i.test(blob)) {
    regime = 'Logística aérea';
  } else if (/parihuela|estiba|ord-350/i.test(blob)) {
    regime = 'Logística almacén';
  } else if (
    eff.area === 'Exportación' ||
    /cot-510|lc-27-4410|pai-rtm-190|bkg-7740/i.test(blob)
  ) {
    regime = '40 · Exp. Def.';
  }

  const fallbackDoc = eff.docs[0]?.title ?? `ORD-${c.id}`;
  const subject =
    INBOX_SUBJECT_BY_ID[c.id] ?? `${regime.startsWith('40') ? 'Exportación' : 'Importación'} · ${fallbackDoc}`;

  return { customs, regime, subject, docs: eff.docs.length };
}

export function getActiveBankTopMeta(routeParam?: string): TopBarCaseMeta | null {
  if (!routeParam || !routeParam.startsWith('case/')) return null;
  const id = routeParam.slice('case/'.length);
  const c = active?.c.id === id ? active.c : bankCases.find((x) => x.id === id);
  if (!c) return null;
  const mode = active?.c.id === id ? active.mode : getAppState().prefs.workMode;
  const limitSec = bankMeta.modes[mode].limitSeconds;
  const meta = deriveInboxMeta(c);
  return {
    expediente: `ORD-${c.id}`,
    cliente: c.client,
    aduana: meta.customs,
    regimen: meta.regime,
    fechaNumeracion: c.numberingDate ? formatNumberingDate(c.numberingDate) : '—',
    plazo: limitSec > 0 ? formatClock(limitSec) : 'Sin límite',
  };
}

export function renderStationInboxTable(opts?: {
  isHome?: boolean;
  resetUi?: { show: boolean; confirm: boolean };
}): string {
  const history = getOwnBankHistory();
  const firsts = firstByCase(history);
  const bests = bestByCase(history);
  const curMode = getAppState().prefs.workMode;
  const limitSec = bankMeta.modes[curMode].limitSeconds;
  const showDeadlineCol = curMode !== 'learn';
  const plazoStr = limitSec > 0 ? formatClock(limitSec) : 'Sin límite';
  const q = normText(filters.q);

  const metaMap = new Map<string, InboxCaseMeta>(
    bankCases.map((c) => [c.id, deriveInboxMeta(c)]),
  );

  const filtered = bankCases.filter((c) => {
    const first = firsts.get(c.id);
    const best = bests.get(c.id);
    const meta = metaMap.get(c.id)!;
    if (can('feedback')) {
      if (filters.st === 'new' && first) return false;
      if (filters.st === 'ok' && !best?.ok) return false;
      if (filters.st === 'ref' && (!first || best?.ok)) return false;
    }
    if (
      q &&
      !normText(
        `ORD-${c.id} ${c.client} ${meta.subject} ${meta.customs} ${meta.regime}`,
      ).includes(q)
    ) {
      return false;
    }
    return true;
  });

  let pendingCount = 0;
  let observedCount = 0;
  let doneCount = 0;
  const evaluatedAccs: number[] = [];

  for (const c of bankCases) {
    const first = firsts.get(c.id);
    const best = bests.get(c.id);
    if (!can('feedback')) {
      if (first) doneCount++;
      else pendingCount++;
    } else if (!best) {
      pendingCount++;
    } else {
      evaluatedAccs.push(best.accuracy);
      if (best.ok) doneCount++;
      else observedCount++;
    }
  }

  const avgPrecision =
    evaluatedAccs.length > 0
      ? `${Math.round(evaluatedAccs.reduce((a, b) => a + b, 0) / evaluatedAccs.length)}%`
      : '—';

  const colCount = showDeadlineCol ? 9 : 8;

  const quickBar = opts?.isHome
    ? `
    <div class="st-workbar" aria-label="Accesos operativos directos">
      <div class="st-quicklinks">
        <a href="#/studio">Operación integral DAM</a>
        ${can('game') ? '<a href="#/callao">Turno Callao</a><a href="#/control">Canal de Control</a>' : ''}
      </div>
      ${
        opts.resetUi?.show
          ? opts.resetUi.confirm
            ? `<div class="row"><button type="button" class="btn" data-home-action="cancel-reset">Cancelar</button><button type="button" class="btn danger" data-home-action="confirm-reset">Confirmar borrado</button></div>`
            : `<button type="button" class="btn" data-home-action="ask-reset">Reiniciar progreso</button>`
          : ''
      }
    </div>
  `
    : '';

  return `
    ${quickBar}
    <section class="st-inbox-panel" aria-label="Bandeja de expedientes">
      <div class="st-inbox-metrics" role="status" aria-label="Resumen de bandeja">
        ${
          can('feedback')
            ? `
          <span><b class="mono">${pendingCount}</b> pendientes</span>
          <span class="st-meta-sep">·</span>
          <span><b class="mono">${observedCount}</b> observados</span>
          <span class="st-meta-sep">·</span>
          <span><b class="mono">${doneCount}</b> conformes</span>
          <span class="st-meta-sep">·</span>
          <span>Precisión <b class="mono">${avgPrecision}</b></span>
        `
            : `
          <span><b class="mono">${pendingCount}</b> pendientes</span>
          <span class="st-meta-sep">·</span>
          <span><b class="mono">${doneCount}</b> registrados</span>
        `
        }
      </div>

      <div class="st-inbox-head">
        <div class="row">
          <h1>Bandeja de expedientes</h1>
          ${!opts?.isHome && can('game') ? '<a class="btn" href="#/bank/turno">Turno semanal (3)</a>' : ''}
        </div>

        <div class="st-inbox-tools">
          <input
            id="bf-q"
            class="st-inbox-search"
            type="text"
            data-bank-filter="q"
            value="${esc(filters.q)}"
            placeholder="Filtrar orden, cliente o aduana..."
            aria-label="Filtrar por orden, cliente o aduana"
            autocomplete="off"
          />
          <div class="row" role="group" aria-label="Modo de trabajo">
            ${(['learn', 'pro', 'race'] as const)
              .map(
                (m) => `
              <button
                type="button"
                class="pill-btn ${curMode === m ? 'active' : ''}"
                data-bank-action="set-mode"
                data-mode="${m}"
                aria-pressed="${curMode === m}"
              >${esc(bankMeta.modes[m].label)}</button>
            `,
              )
              .join('')}
          </div>
          ${
            can('feedback')
              ? `
            <div class="row" role="group" aria-label="Estado del expediente">
              ${(
                [
                  ['all', 'Todos'],
                  ['new', 'Pendientes'],
                  ['ok', 'Conformes'],
                  ['ref', 'Observados'],
                ] as const
              )
                .map(
                  ([k, label]) => `
                <button
                  type="button"
                  class="pill-btn ${filters.st === k ? 'active' : ''}"
                  data-bank-action="filter-st"
                  data-st="${k}"
                  aria-pressed="${filters.st === k}"
                >${label}</button>
              `,
                )
                .join('')}
            </div>
          `
              : ''
          }
        </div>
      </div>

      <div class="st-inbox-wrap">
        <table class="st-inbox-table">
          <thead>
            <tr>
              <th>Orden</th>
              <th>Cliente</th>
              <th>Asunto</th>
              <th>Vía / Aduana</th>
              <th>Régimen</th>
              <th>Docs</th>
              ${showDeadlineCol ? '<th>Plazo</th>' : ''}
              <th>Estado</th>
              <th class="st-col-action"><span class="sr-only">Acción</span></th>
            </tr>
          </thead>
          <tbody>
            ${
              filtered.length === 0
                ? `<tr><td colspan="${colCount}" class="muted">Sin expedientes para el filtro actual. <button type="button" class="btn" data-bank-action="clear-filters">Limpiar filtro</button></td></tr>`
                : filtered
                    .map((c) => {
                      const first = firsts.get(c.id);
                      const best = bests.get(c.id);
                      const meta = metaMap.get(c.id)!;
                      const locked = !can('feedback') && Boolean(first);
                      let stLabel = 'Pendiente';
                      let badgeCls = 'is-pending';
                      if (!can('feedback')) {
                        stLabel = first ? 'Registrado' : 'Pendiente';
                        badgeCls = first ? 'is-ok' : 'is-pending';
                      } else if (best) {
                        stLabel = best.ok ? 'Conforme' : 'Observado';
                        badgeCls = best.ok ? 'is-ok' : 'is-warn';
                      }
                      const ordText = `ORD-${esc(c.id)}`;
                      const href = `#/bank/case/${esc(c.id)}`;
                      return `
                      <tr class="${locked ? '' : 'st-inbox-row'}" ${locked ? '' : `data-row-href="${href}"`}>
                        <td class="mono">${locked ? ordText : `<a class="st-ord-link" href="${href}">${ordText}</a>`}</td>
                        <td class="st-col-client">${esc(c.client)}</td>
                        <td class="st-col-subject">${esc(meta.subject)}</td>
                        <td class="mono">${esc(meta.customs)}</td>
                        <td class="mono">${esc(meta.regime)}</td>
                        <td class="mono">${meta.docs} ${meta.docs === 1 ? 'doc' : 'docs'}</td>
                        ${showDeadlineCol ? `<td class="mono">${esc(plazoStr)}</td>` : ''}
                        <td><span class="st-badge ${badgeCls}">${stLabel}</span></td>
                        <td class="st-col-action">${locked ? '<span class="muted">Registrado</span>' : `<a class="st-row-open" href="${href}">Abrir →</a>`}</td>
                      </tr>
                    `;
                    })
                    .join('')
            }
          </tbody>
        </table>
      </div>
    </section>
  `;
}

function renderLibrary(): string {
  if (!useLegacyStimuli()) {
    return renderStationInboxTable({ isHome: false });
  }
  const history = getOwnBankHistory();
  const firsts = firstByCase(history);
  const bests = bestByCase(history);
  const areas = [...new Set(bankCases.map((c) => c.area))];
  const q = normText(filters.q);

  const filtered = bankCases.filter((c) => {
    const first = firsts.get(c.id);
    const best = bests.get(c.id);
    if (can('feedback')) {
      if (filters.st === 'new' && first) return false;
      if (filters.st === 'ok' && !best?.ok) return false;
      if (filters.st === 'ref' && (!first || best?.ok)) return false;
    }
    if (filters.area !== 'all' && c.area !== filters.area) return false;
    if (filters.dif !== 'all' && c.difficulty !== filters.dif) return false;
    if (
      q &&
      !normText(`ORD-${c.id} ${c.title} ${c.client} ${c.area}`).includes(q)
    ) {
      return false;
    }
    return true;
  });

  const doneCount = can('feedback')
    ? bankCases.filter((c) => bests.get(c.id)?.ok).length
    : firsts.size;

  return `
    ${renderSubnav('lib')}

    <section class="card">
      ${renderModeSelector()}
      <div class="bank-filters">
        <div class="field">
          <label for="bf-q">Buscar expediente</label>
          <input id="bf-q" type="text" data-bank-filter="q" value="${esc(filters.q)}" placeholder="ORD-17, cliente, área..." autocomplete="off" />
        </div>
        <div class="field">
          <label for="bf-area">Área</label>
          <select id="bf-area" data-bank-filter="area">
            <option value="all">Todas (${areas.length})</option>
            ${areas
              .map(
                (a) =>
                  `<option value="${esc(a)}" ${filters.area === a ? 'selected' : ''}>${esc(a)}</option>`,
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="bf-dif">Dificultad</label>
          <select id="bf-dif" data-bank-filter="dif">
            <option value="all">Todas</option>
            ${(['Intermedio', 'Avanzado', 'Experto'] as const)
              .map(
                (d) =>
                  `<option value="${d}" ${filters.dif === d ? 'selected' : ''}>${d}</option>`,
              )
              .join('')}
          </select>
        </div>
      </div>

      ${
        can('feedback')
          ? `
        <div class="row between">
          <div class="row" role="group" aria-label="Filtrar por estado">
            ${(
              [
                ['all', 'Todos'],
                ['new', 'Pendientes'],
                ['ok', 'Completados'],
                ['ref', 'Requiere refuerzo'],
              ] as const
            )
              .map(
                ([k, label]) => `
              <button
                type="button"
                class="pill-btn ${filters.st === k ? 'active' : ''}"
                data-bank-action="filter-st"
                data-st="${k}"
                aria-pressed="${filters.st === k}"
              >${label}</button>
            `,
              )
              .join('')}
          </div>
          <span class="chip ${doneCount === bankCases.length ? 'ok' : 'gold'}">
            ${doneCount}/${bankCases.length} conformes
          </span>
        </div>
      `
          : `<span class="chip">Modo Investigación · ${doneCount}/${bankCases.length} registrados</span>`
      }
    </section>

    <section class="inc-case-grid" aria-label="Listado de expedientes">
      ${
        filtered.length === 0
          ? `<div class="card" style="grid-column:1/-1"><b>Sin resultados</b><p class="muted">Ningún expediente coincide con los filtros actuales.</p><div><button type="button" class="btn" data-bank-action="clear-filters">Limpiar filtros</button></div></div>`
          : filtered
              .map((c) => {
                const first = firsts.get(c.id);
                const best = bests.get(c.id);
                if (!can('feedback')) {
                  return `
                  <article class="card inc-case-card">
                    <div class="row between">
                      <span class="mono kicker">ORD-${esc(c.id)}</span>
                      <span class="chip">${first ? 'Registrado' : 'Pendiente'}</span>
                    </div>
                    <h2>${esc(c.client)}</h2>
                    <p class="muted">${esc(c.area)} · ${esc(c.difficulty)}</p>
                    <div class="inc-card-foot">
                      ${
                        first
                          ? '<button type="button" class="btn" disabled>Registrado</button>'
                          : `<a class="btn primary" href="#/bank/case/${esc(c.id)}">Abrir expediente</a>`
                      }
                    </div>
                  </article>
                `;
                }

                const statusBadge = !best
                  ? ['Sin evaluar', '']
                  : best.ok
                    ? ['Conforme', 'ok']
                    : ['Requiere refuerzo', 'gold'];
                const difCls =
                  c.difficulty === 'Experto'
                    ? 'err'
                    : c.difficulty === 'Avanzado'
                      ? 'gold'
                      : '';
                const opLabel =
                  bankMeta.areaOperationLabels[c.area] || 'Importación';

                return `
                <article class="card inc-case-card">
                  <div class="row between">
                    <span class="mono kicker">ORD-${esc(c.id)}</span>
                    <span class="chip ${statusBadge[1]}">${statusBadge[0]}</span>
                  </div>
                  <div>
                    <h2>${esc(c.title)}</h2>
                    <p class="muted">${esc(c.client)} · ${esc(c.area)} · ${esc(opLabel)}</p>
                  </div>
                  <div class="row">
                    <span class="chip ${difCls}">${esc(c.difficulty)}</span>
                    <span class="chip">≈ ${c.difficulty === 'Intermedio' ? 5 : 6} min</span>
                    <span class="chip">${c.docs.length} docs · ${c.annexes.length} anexos</span>
                  </div>
                  <div class="prog-track" aria-label="Mejor precisión">
                    <div class="prog-fill" style="width:${best ? best.accuracy : 0}%"></div>
                  </div>
                  <div class="bank-card-merit">
                    <small class="muted">1.er intento: ${first ? `${first.accuracy}% · ${esc(sealOf(first))}` : 'Pendiente'}</small>
                    <small><b>Mejor:</b> ${best ? `${best.accuracy}% · ${esc(sealOf(best))}` : 'Pendiente'}</small>
                  </div>
                  <div class="inc-card-foot">
                    <a class="btn ${best?.ok ? '' : 'primary'}" href="#/bank/case/${esc(c.id)}">
                      ${first ? 'Repetir expediente' : 'Abrir expediente'}
                    </a>
                  </div>
                </article>
              `;
              })
              .join('')
      }
    </section>
  `;
}

function renderWeeklyShift(): string {
  if (!can('game')) {
    return `<section class="card"><h1>Evaluación controlada</h1><p class="muted">Selecciona los expedientes pendientes desde la biblioteca.</p><div><a class="btn primary" href="#/bank">Ir a Biblioteca</a></div></section>`;
  }
  const shift = selectWeeklyShift(bankCases, getOwnBankHistory(), 3);
  const legacy = useLegacyStimuli();
  return `
    ${legacy ? renderSubnav('turno') : ''}
    <section class="card">
      <div class="kicker">Práctica dirigida</div>
      <h2>Turno semanal (3 expedientes prioritarios)</h2>
      <p class="muted">Selección automática según errores previos o expedientes pendientes. Sin penalización por repetir.</p>
      ${renderModeSelector()}
      <div class="val-cascade">
        ${shift
          .map(
            (c, i) =>
              legacy
                ? `
          <div class="val-cascade-row">
            <div class="val-cascade-info">
              <b>${i + 1}. ORD-${esc(c.id)} · ${esc(c.title)}</b>
              <span class="muted">${esc(c.client)} · ${esc(c.area)} · ${esc(c.difficulty)}</span>
            </div>
            <span class="chip ${c.difficulty === 'Experto' ? 'err' : 'gold'}">${esc(c.difficulty)}</span>
          </div>
        `
                : `
          <div class="val-cascade-row">
            <div class="val-cascade-info">
              <b>${i + 1}. ORD-${esc(c.id)} · ${esc(c.client)}</b>
              <span class="muted">Despacho ORD-${esc(c.id)}</span>
            </div>
            <span class="chip mono">ORD-${esc(c.id)}</span>
          </div>
        `,
          )
          .join('')}
      </div>
      <div class="row">
        <button type="button" class="btn primary" data-bank-action="start-weekly">Iniciar turno semanal →</button>
        <a class="btn" href="#/bank">Ver los ${bankCases.length} expedientes</a>
      </div>
    </section>
  `;
}

function renderActiveCase(): string {
  if (!active) return renderLibrary();
  const s = active;
  const c = s.c;
  const clockStr =
    s.mode === 'learn'
      ? formatClock(s.elapsed)
      : formatClock(Math.max(0, s.limit - s.elapsed));
  const hideHelp = !can('hints') || s.mode === 'race';

  if (!useLegacyStimuli()) {
    return `
      <div class="bank-mobile-tabs" role="tablist" aria-label="Secciones del expediente">
        <button type="button" role="tab" aria-selected="${s.pane === 'docs'}" class="seg-tab ${s.pane === 'docs' ? 'active' : ''}" data-bank-action="pane" data-pane="docs">Documentos</button>
        <button type="button" role="tab" aria-selected="${s.pane === 'annex'}" class="seg-tab ${s.pane === 'annex' ? 'active' : ''}" data-bank-action="pane" data-pane="annex">Anexos (${s.read.size}/${c.annexes.length})</button>
        <button type="button" role="tab" aria-selected="${s.pane === 'task'}" class="seg-tab ${s.pane === 'task' ? 'active' : ''}" data-bank-action="pane" data-pane="task">Ficha</button>
      </div>

      <div
        class="st-split-workspace"
        data-split-root="bank"
        data-pane="${s.pane}"
        style="--split-left:${getSplitPct('bank')}%"
      >
        <div class="st-pane-viewer" data-scroll-pane="bank-viewer">
          <div class="st-doc-tabs" role="tablist" aria-label="Documentos del expediente">
            ${c.docs
              .map(
                (d, i) => `
              <button
                type="button"
                role="tab"
                aria-selected="${i === s.docTab}"
                class="st-doc-tab ${i === s.docTab ? 'active' : ''}"
                data-bank-action="doc-tab"
                data-doc="${i}"
              >${esc(d.title)}</button>
            `,
              )
              .join('')}
            <span class="st-doc-tab-spacer"></span>
            <button type="button" class="st-doc-action" data-bank-action="expand-doc">Ampliar</button>
          </div>

          ${renderPaperToolbarHtml(`ORD-${c.id} · DOC ${s.docTab + 1}/${c.docs.length}`, true, 'data-bank-action="print-doc"')}

          <div class="st-viewer-canvas">
            <div class="bank-pane-docs">
              ${renderBankDocument(c, s.docTab, s.marks, true)}
            </div>

            <section class="card bank-pane-annex">
              <div class="row between">
                <h3>Anexos del expediente</h3>
                <small class="mono muted" id="bank-annex-count">Consultados ${s.read.size}/${c.annexes.length}</small>
              </div>
              <div class="val-annexes">
                ${c.annexes
                  .map(
                    (an, i) => `
                  <details class="val-annex ${s.read.has(i) ? 'is-read' : ''}" data-bank-annex="${i}" ${s.read.has(i) ? 'open' : ''}>
                    <summary>
                      <span>${esc(an.title)}</span>
                      <span class="chip ${s.read.has(i) ? 'ok' : ''}" data-annex-badge="${i}">${s.read.has(i) ? 'Consultado' : 'Pendiente'}</span>
                    </summary>
                    ${renderBankAnnexRichContent(c, an, i)}
                  </details>
                `,
                  )
                  .join('')}
              </div>
            </section>
          </div>

          <div class="st-statusbar" role="status" aria-live="polite">
            <span class="mono">ORD-${esc(c.id)} · DOC ${s.docTab + 1}/${c.docs.length}</span>
            <span>Anexos: <b class="mono" id="bank-annex-status">${s.read.size}/${c.annexes.length}</b> · Marcas: <b class="mono" id="bank-marks-count">${s.marks.size}</b></span>
          </div>
        </div>

        ${renderSplitterHtml('bank')}

        <section class="st-pane-sheet" data-scroll-pane="bank-sheet">
          <div class="st-sheet-bar">
            <div class="row">
              <a class="btn" href="#/bank">← Bandeja</a>
              <div>
                <div class="kicker mono">ORD-${esc(c.id)} · ${queueIndex + 1}/${Math.max(1, queue.length)}</div>
                <b>Despacho ORD-${esc(c.id)} · ${esc(c.client)}</b>
              </div>
            </div>
            <div class="row">
              <span class="chip">${esc(bankMeta.modes[s.mode].label)}</span>
              <span class="bank-clock mono" id="bank-clock" aria-label="Cronómetro">${clockStr}</span>
              ${can('glossary') && !hideHelp ? '<button type="button" class="btn" data-bank-action="open-glossary">Glosario</button>' : ''}
              <button type="button" class="btn" data-bank-action="open-calc">Calculadora</button>
              ${!hideHelp ? `<button type="button" class="btn" data-bank-action="toggle-hint" aria-expanded="${s.showHint}">${s.showHint ? 'Ocultar pista' : 'Pista'}</button>` : ''}
            </div>
          </div>

          <div class="st-brief-box">
            <b>Encargo:</b> ${esc(c.brief)}
            ${c.numberingDate ? `<div class="mono muted">Fecha de numeración: ${esc(formatNumberingDate(c.numberingDate))}</div>` : ''}
          </div>

          ${s.showHint && !hideHelp ? `<p class="inc-hint-inline" role="note">${esc(c.hint)}</p>` : ''}

          <div id="bank-chat-slot" class="${s.chat ? '' : 'hidden'}" aria-live="polite">
            ${renderOfficeChatHtml(s.chat)}
          </div>

          ${s.notice ? `<div class="inc-alert" role="alert">${esc(s.notice)}</div>` : ''}

          <div class="val-steps-form">
            ${c.fields
              .map((f) => {
                const val = s.draft[f.key] ?? '';
                if (f.kind === 'select' && f.options) {
                  const opts = shuffledOptions(f.options, `${c.id}:${f.key}`);
                  return `
                  <div class="field">
                    <label for="bf-${esc(f.key)}">${esc(f.label)}</label>
                    <select id="bf-${esc(f.key)}" data-bank-field="${esc(f.key)}">
                      ${String(f.initial ?? '') === '' ? '<option value="">Selecciona una opción...</option>' : ''}
                      ${opts
                        .map(
                          (o) =>
                            `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`,
                        )
                        .join('')}
                    </select>
                  </div>
                `;
                }
                return `
                <div class="field">
                  <label for="bf-${esc(f.key)}">${esc(f.label)}</label>
                  <input
                    id="bf-${esc(f.key)}"
                    data-bank-field="${esc(f.key)}"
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
            <input type="checkbox" data-bank-audit ${s.auditConfirmed ? 'checked' : ''} />
            <span>Confirmo haber revisado documentos y anexos vigentes</span>
          </label>

          <div class="bank-actions">
            <button type="button" class="btn primary" data-bank-action="decide" data-decision="send">${esc(c.action)}</button>
            ${
              c.canInspect
                ? '<button type="button" class="btn" data-bank-action="decide" data-decision="inspect">Coordinar reconocimiento</button>'
                : ''
            }
            <button type="button" class="btn" data-bank-action="decide" data-decision="hold">Retener / gestionar incidencia</button>
          </div>

          <small class="muted">
            ${can('feedback') ? 'Las respuestas y el análisis técnico aparecen al finalizar.' : 'Evaluación controlada: soluciones reservadas para investigación.'}
          </small>
        </section>
      </div>
    `;
  }

  return `
    <div class="bank-topbar">
      <div class="row">
        <a class="btn" href="#/bank">← Biblioteca</a>
        <div>
          <div class="kicker mono">ORD-${esc(c.id)} · ${queueIndex + 1} de ${Math.max(1, queue.length)}</div>
          <b>${esc(c.client)}</b>
        </div>
      </div>
      <div class="row">
        <span class="chip">${esc(bankMeta.modes[s.mode].label)}</span>
        <span class="bank-clock mono" id="bank-clock" aria-label="Cronómetro">${clockStr}</span>
        ${can('glossary') && !hideHelp ? '<button type="button" class="btn" data-bank-action="open-glossary">Glosario EN/ES</button>' : ''}
        <button type="button" class="btn" data-bank-action="open-calc">Calculadora</button>
      </div>
    </div>

    <section class="card">
      <div class="row between">
        <div class="row">
          <span class="chip ${c.difficulty === 'Experto' ? 'err' : 'gold'}">${esc(c.difficulty)}</span>
          <span class="chip">${esc(c.area)}</span>
          ${!useLegacyStimuli() && c.numberingDate ? `<span class="chip mono">Numeración ${esc(formatNumberingDate(c.numberingDate))}</span>` : ''}
        </div>
        ${s.marks.size > 0 ? `<span class="chip err">${s.marks.size} ${s.marks.size === 1 ? 'marca sospechosa' : 'marcas sospechosas'}</span>` : ''}
      </div>
      <h2>${esc(c.title)}</h2>
      <p><b>Instrucción:</b> ${esc(c.brief)}</p>
    </section>

    <div id="bank-chat-slot" class="${s.chat ? '' : 'hidden'}" aria-live="polite">
      ${renderOfficeChatHtml(s.chat)}
    </div>

    ${s.notice ? `<div class="inc-alert" role="alert">${esc(s.notice)}</div>` : ''}

    <div class="bank-mobile-tabs" role="tablist" aria-label="Secciones del expediente">
      <button type="button" role="tab" aria-selected="${s.pane === 'docs'}" class="seg-tab ${s.pane === 'docs' ? 'active' : ''}" data-bank-action="pane" data-pane="docs">Documentos</button>
      <button type="button" role="tab" aria-selected="${s.pane === 'annex'}" class="seg-tab ${s.pane === 'annex' ? 'active' : ''}" data-bank-action="pane" data-pane="annex">Anexos (${s.read.size}/${c.annexes.length})</button>
      <button type="button" role="tab" aria-selected="${s.pane === 'task'}" class="seg-tab ${s.pane === 'task' ? 'active' : ''}" data-bank-action="pane" data-pane="task">Mesa</button>
    </div>

    <div class="bank-workspace" data-pane="${s.pane}">
      <div class="bank-left">
        <section class="card bank-pane-docs">
          <div class="row between">
            <div class="row" role="tablist" aria-label="Documentos del expediente">
              ${c.docs
                .map(
                  (d, i) => `
                <button
                  type="button"
                  role="tab"
                  aria-selected="${i === s.docTab}"
                  class="pill-btn ${i === s.docTab ? 'active' : ''}"
                  data-bank-action="doc-tab"
                  data-doc="${i}"
                >${esc(d.title)}</button>
              `,
                )
                .join('')}
            </div>
            <button type="button" class="btn" data-bank-action="expand-doc">Ampliar / Imprimir</button>
          </div>
          ${renderBankDocument(c, s.docTab, s.marks, true)}
        </section>

        <section class="card bank-pane-annex">
          <div class="row between">
            <h3>Anexos y evidencias</h3>
            <small class="mono muted" id="bank-annex-count">Consultados ${s.read.size}/${c.annexes.length}</small>
          </div>
          <div class="val-annexes">
            ${c.annexes
              .map(
                (an, i) => `
              <details class="val-annex ${s.read.has(i) ? 'is-read' : ''}" data-bank-annex="${i}" ${s.read.has(i) ? 'open' : ''}>
                <summary>
                  <span>${esc(an.title)}</span>
                  <span class="chip ${s.read.has(i) ? 'ok' : ''}" data-annex-badge="${i}">${s.read.has(i) ? 'Consultado' : 'Pendiente'}</span>
                </summary>
                <p>${esc(an.text)}</p>
              </details>
            `,
              )
              .join('')}
          </div>
        </section>
      </div>

      <section class="card bank-pane-task">
        <div class="row between">
          <div>
            <div class="kicker">Mesa de trabajo</div>
            <h3>Auditoría y decisión operativa</h3>
          </div>
          ${
            !hideHelp
              ? `<button type="button" class="btn" data-bank-action="toggle-hint" aria-expanded="${s.showHint}">${s.showHint ? 'Ocultar pista' : 'Ver pista'}</button>`
              : ''
          }
        </div>

        <p class="muted">Completa los datos solicitados con base en los documentos y anexos. Conserva los registros correctos y corrige solo los necesarios.</p>
        ${s.showHint && !hideHelp ? `<p class="inc-hint-inline" role="note">${esc(c.hint)}</p>` : ''}

        <div class="val-steps-form">
          ${c.fields
            .map((f) => {
              const val = s.draft[f.key] ?? '';
              if (f.kind === 'select' && f.options) {
                const opts = shuffledOptions(f.options, `${c.id}:${f.key}`);
                return `
                <div class="field">
                  <label for="bf-${esc(f.key)}">${esc(f.label)}</label>
                  <select id="bf-${esc(f.key)}" data-bank-field="${esc(f.key)}">
                    ${String(f.initial ?? '') === '' ? '<option value="">Selecciona una opción...</option>' : ''}
                    ${opts
                      .map(
                        (o) =>
                          `<option value="${esc(o)}" ${val === o ? 'selected' : ''}>${esc(o)}</option>`,
                      )
                      .join('')}
                  </select>
                </div>
              `;
              }
              return `
              <div class="field">
                <label for="bf-${esc(f.key)}">${esc(f.label)}</label>
                <input
                  id="bf-${esc(f.key)}"
                  data-bank-field="${esc(f.key)}"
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
          <input type="checkbox" data-bank-audit ${s.auditConfirmed ? 'checked' : ''} />
          <span>Confirmo haber revisado documentos y anexos vigentes</span>
        </label>

        <div class="bank-actions">
          <button type="button" class="btn primary" data-bank-action="decide" data-decision="send">${esc(c.action)}</button>
          ${
            c.canInspect
              ? '<button type="button" class="btn" data-bank-action="decide" data-decision="inspect">Coordinar reconocimiento</button>'
              : ''
          }
          <button type="button" class="btn" data-bank-action="decide" data-decision="hold">Retener / gestionar incidencia</button>
        </div>

        <small class="muted">
          ${can('feedback') ? 'Las respuestas y el análisis técnico aparecen al finalizar.' : 'Evaluación controlada: soluciones reservadas para investigación.'}
        </small>
      </section>
    </div>
  `;
}

function renderResult(): string {
  if (!active || !active.result) return renderLibrary();
  const { evalOut, record } = active.result;
  const c = active.c;
  const hasNextInQueue = queueIndex + 1 < queue.length;
  const nextQueueId = hasNextInQueue ? queue[queueIndex + 1] : null;
  const nextCatalogIdx = bankCases.findIndex((x) => x.id === c.id);
  const nextCatalog = bankCases[(nextCatalogIdx + 1) % bankCases.length];

  if (!can('feedback') || record.researchMode) {
    return `
      <section class="card">
        <div class="kicker">Modo Investigación · Registro inmutable</div>
        <h1>Evaluación registrada</h1>
        <p class="muted">El resultado detallado y las soluciones se reservan para la investigación (ORD-${esc(c.id)} · intento ${esc(record.attemptId)}).</p>
        <div class="row">
          ${
            nextQueueId
              ? `<a class="btn primary" href="#/bank/case/${esc(nextQueueId)}">Siguiente expediente →</a>`
              : '<a class="btn primary" href="#/bank">Volver a biblioteca</a>'
          }
        </div>
      </section>
    `;
  }

  const chatReply = active.chat?.replyId
    ? bankMeta.chatReplies.find((r) => r.id === active!.chat!.replyId)
    : null;

  return `
    <section class="card inc-feedback ${record.ok ? 'is-ok' : 'is-err'}" aria-live="polite">
      <div class="row between">
        <div>
          <div class="kicker">ORD-${esc(c.id)} · ${esc(c.area)}</div>
          <h1>${record.ok ? 'Expediente conforme' : 'Expediente observado · requiere revisión'}</h1>
        </div>
        <div class="row">
          <span class="chip ${record.ok ? 'ok' : 'err'}">${record.accuracy}%</span>
          <span class="chip gold">${esc(sealOf(record))}</span>
        </div>
      </div>

      ${
        record.critical
          ? `<div class="inc-alert"><b>Incidencia crítica del escenario:</b> la decisión o un dato clave incumple una condición crítica de control aduanero o valoración.</div>`
          : ''
      }

      <div class="val-calc-summary">
        <div class="val-kpi accent">
          <small>Precisión del expediente</small>
          <b class="mono">${record.accuracy}%</b>
        </div>
        <div class="val-kpi">
          <small>Decisión operativa</small>
          <b>${evalOut.valid ? 'Correcta' : `Elegiste "${esc(record.action)}" (esperado: ${esc(c.correct)})`}</b>
        </div>
        <div class="val-kpi">
          <small>Tiempo y anexos</small>
          <b class="mono">${formatClock(record.seconds)} · ${record.read}/${record.totalAnnex} anexos</b>
        </div>
      </div>

      ${
        can('game')
          ? `
        <div class="bank-impact-box">
          <div class="kicker">Impacto operativo de referencia</div>
          <b class="mono bank-impact-amt">${formatUsd(c.impact.amount)}</b>
          <p><b>${esc(c.impact.description)}</b></p>
          <span class="mono muted">${esc(c.impact.formula)}</span>
          <small class="muted">Supuesto didáctico del escenario; no constituye una multa ni una pérdida efectivamente realizada.</small>
        </div>
      `
          : ''
      }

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

      <div class="inc-trap-box">
        <b>Solución y sustento técnico:</b> ${esc(c.solution)}
        ${c.closingNote ? `<br><b>Marco legal y parámetros del cierre:</b> ${esc(c.closingNote)}` : ''}
        ${c.reviewStatus ? `<br><small class="muted"><em>${esc(c.reviewStatus)}</em></small>` : ''}
      </div>

      ${
        active.chat
          ? `<p class="muted"><b>Cierre de bandeja de operaciones:</b> ${esc(chatReply ? chatReply.epilogue : 'El mensaje del equipo quedó sin respuesta antes del cierre (no altera la nota).')}</p>`
          : ''
      }

      <div class="row between inc-result-actions">
        <button type="button" class="btn" data-bank-action="retry-case">Repetir expediente</button>
        <div class="row">
          <a class="btn" href="#/bank">Biblioteca</a>
          ${
            nextQueueId
              ? `<a class="btn primary" href="#/bank/case/${esc(nextQueueId)}">Siguiente del turno →</a>`
              : sessionRun.length > 1
                ? '<a class="btn primary" href="#/bank/session">Ver resumen del turno →</a>'
                : `<a class="btn primary" href="#/bank/case/${esc(nextCatalog.id)}">Siguiente (ORD-${esc(nextCatalog.id)}) →</a>`
          }
        </div>
      </div>
    </section>
  `;
}

function renderSessionSummary(): string {
  if (sessionRun.length === 0) return renderLibrary();
  const okN = sessionRun.filter((r) => r.ok).length;
  const avg = Math.round(
    sessionRun.reduce((s, r) => s + r.accuracy, 0) / sessionRun.length,
  );

  return `
    <section class="card">
      <div class="kicker">Resumen de sesión</div>
      <h1>Turno completado (${sessionRun.length} expedientes)</h1>
      <div class="val-calc-summary">
        <div class="val-kpi accent">
          <small>Conformes</small>
          <b class="mono">${okN} / ${sessionRun.length}</b>
        </div>
        <div class="val-kpi">
          <small>Precisión promedio</small>
          <b class="mono">${avg}%</b>
        </div>
        <div class="val-kpi">
          <small>Incidencias críticas</small>
          <b class="mono">${sessionRun.filter((r) => r.critical).length}</b>
        </div>
      </div>

      <div class="val-cascade">
        ${sessionRun
          .map(
            (r) => `
          <div class="val-cascade-row">
            <div class="val-cascade-info">
              <b>ORD-${esc(r.id)} · ${esc(r.title)}</b>
              <span class="muted">${esc(r.area)} · ${esc(sealOf(r))} · ${formatClock(r.seconds)}</span>
            </div>
            <span class="chip ${r.ok ? 'ok' : r.critical ? 'err' : 'gold'} mono">${r.accuracy}%</span>
          </div>
        `,
          )
          .join('')}
      </div>

      <div class="row">
        <a class="btn primary" href="#/bank">Volver a biblioteca</a>
        <a class="btn" href="#/bank/turno">Nuevo turno semanal</a>
      </div>
    </section>
  `;
}

export function renderBankView(param?: string, onRerender?: () => void): string {
  rerenderFn = onRerender ?? rerenderFn;

  if (!param) {
    stopBankTimer();
    return renderLibrary();
  }
  if (param === 'turno') {
    stopBankTimer();
    return renderWeeklyShift();
  }
  if (param === 'result') {
    return renderResult();
  }
  if (param === 'session') {
    stopBankTimer();
    return renderSessionSummary();
  }
  if (param.startsWith('case/')) {
    const id = param.slice('case/'.length);
    if (!active || active.c.id !== id || active.ended) {
      startCaseSession(id, false);
    }
    return renderActiveCase();
  }

  stopBankTimer();
  return renderLibrary();
}

export function handleBankClick(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  rerenderFn = rerender;
  const rowLink = target.closest<HTMLElement>('tr[data-row-href]');
  if (rowLink && !target.closest('a, button, input, select')) {
    const href = rowLink.dataset.rowHref;
    if (href) {
      window.location.hash = href;
      return true;
    }
  }
  const btn = target.closest<HTMLElement>('[data-bank-action]');
  if (!btn) return false;
  const action = btn.dataset.bankAction;

  if (action === 'set-mode') {
    const mode = btn.dataset.mode as WorkMode | undefined;
    if (mode && mode in bankMeta.modes) {
      const s = getAppState();
      s.prefs.workMode = mode;
      saveAppState(s);
      rerender();
    }
    return true;
  }

  if (action === 'filter-st') {
    filters.st = (btn.dataset.st as BankFilterState['st']) || 'all';
    rerender();
    return true;
  }

  if (action === 'clear-filters') {
    filters.q = '';
    filters.area = 'all';
    filters.dif = 'all';
    filters.st = 'all';
    rerender();
    return true;
  }

  if (action === 'start-weekly') {
    const shift = selectWeeklyShift(bankCases, getOwnBankHistory(), 3);
    queue = shift.map((c) => c.id);
    queueIndex = 0;
    sessionRun = [];
    if (queue[0]) {
      startCaseSession(queue[0], false);
      window.location.hash = `#/bank/case/${queue[0]}`;
    }
    return true;
  }

  if (!active) return false;

  if (action === 'pane') {
    const p = btn.dataset.pane;
    if (p === 'docs' || p === 'annex' || p === 'task') {
      active.pane = p;
      rerender();
    }
    return true;
  }

  if (action === 'doc-tab') {
    const idx = Number(btn.dataset.doc);
    if (Number.isInteger(idx) && idx >= 0 && idx < active.c.docs.length) {
      active.docTab = idx;
      rerender();
    }
    return true;
  }

  if (action === 'toggle-mark') {
    const key = btn.dataset.mark;
    if (key) {
      const nowMarked = !active.marks.has(key);
      if (nowMarked) active.marks.add(key);
      else active.marks.delete(key);

      if (!useLegacyStimuli()) {
        btn.classList.toggle('is-marked', nowMarked);
        btn.setAttribute('aria-pressed', String(nowMarked));
        const marksEl = document.getElementById('bank-marks-count');
        if (marksEl) marksEl.textContent = String(active.marks.size);
      } else {
        rerender();
      }
    }
    return true;
  }

  if (action === 'expand-doc') {
    openExpandedDocumentModal(active.c, active.docTab, active.marks);
    return true;
  }

  if (action === 'print-doc') {
    printActivePaper(
      document.querySelector<HTMLElement>('.bank-pane-docs .ppr-stage'),
    );
    return true;
  }

  if (action === 'open-calc') {
    openFloatingCalc();
    return true;
  }

  if (action === 'open-glossary') {
    if (!can('glossary')) return true;
    active.glossaryOpened = true;
    openGlossaryModal();
    return true;
  }

  if (action === 'toggle-hint') {
    if (!can('hints') || active.mode === 'race') return true;
    active.hinted = true;
    active.showHint = !active.showHint;
    rerender();
    return true;
  }

  if (action === 'chat-reply') {
    const replyId = btn.dataset.reply;
    if (active.chat && replyId && !active.chat.replyId) {
      active.chat.replyId = replyId;
      const slot = document.getElementById('bank-chat-slot');
      if (slot) slot.innerHTML = renderOfficeChatHtml(active.chat);
    }
    return true;
  }

  if (action === 'decide') {
    const d = btn.dataset.decision;
    if (d === 'send' || d === 'hold' || d === 'inspect') {
      finishActiveCase(d);
    }
    return true;
  }

  if (action === 'retry-case') {
    const id = active.c.id;
    startCaseSession(id, true);
    window.location.hash = `#/bank/case/${id}`;
    rerender();
    return true;
  }

  return false;
}

export function handleBankInput(
  target: HTMLElement,
  rerender: () => void,
): boolean {
  const filterKey = target.dataset.bankFilter as keyof BankFilterState | undefined;
  if (
    filterKey &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    if (filterKey === 'q') filters.q = target.value;
    else if (filterKey === 'area') filters.area = target.value;
    else if (filterKey === 'dif') filters.dif = target.value;
    rerender();
    if (filterKey === 'q') {
      const el = document.getElementById('bf-q') as HTMLInputElement | null;
      if (el) {
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
      }
    }
    return true;
  }

  if (!active) return false;

  if (target instanceof HTMLInputElement && target.hasAttribute('data-bank-audit')) {
    active.auditConfirmed = target.checked;
    return true;
  }

  const fieldKey = target.dataset.bankField;
  if (
    fieldKey &&
    (target instanceof HTMLInputElement || target instanceof HTMLSelectElement)
  ) {
    active.draft[fieldKey] = target.value;
    return true;
  }

  return false;
}

export function handleBankAnnexToggle(detailsEl: HTMLDetailsElement): void {
  if (!active) return;
  const idx = Number(detailsEl.dataset.bankAnnex);
  if (!Number.isInteger(idx) || !detailsEl.open) return;
  active.read.add(idx);
  detailsEl.classList.add('is-read');
  const badge = detailsEl.querySelector(`[data-annex-badge="${idx}"]`);
  if (badge) {
    badge.textContent = 'Consultado';
    badge.classList.add('ok');
  }
  const counter = document.getElementById('bank-annex-count');
  if (counter) {
    counter.textContent = `Consultados ${active.read.size}/${active.c.annexes.length}`;
  }
  const statusEl = document.getElementById('bank-annex-status');
  if (statusEl) {
    statusEl.textContent = `${active.read.size}/${active.c.annexes.length}`;
  }
}
