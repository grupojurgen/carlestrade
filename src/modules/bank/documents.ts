import type { BankCase } from '../../data/schemas/bank';
import { esc } from '../../ui/escape';

function paperKind(title: string): { cls: string; heading: string; stamp: string } {
  if (/factura|invoice/i.test(title)) {
    return { cls: 'paper-invoice', heading: 'FACTURA COMERCIAL / INVOICE', stamp: 'COMERCIAL' };
  }
  if (/b\/l|booking|embarque|guía|awb/i.test(title)) {
    return { cls: 'paper-bl', heading: 'DOCUMENTO DE TRANSPORTE', stamp: 'TRANSPORTE' };
  }
  if (/packing|empaque|bultos/i.test(title)) {
    return { cls: 'paper-packing', heading: 'PACKING LIST / EMPAQUE', stamp: 'CARGA' };
  }
  if (/declaración|sistema de despacho|liquidación|borrador/i.test(title)) {
    return { cls: 'paper-dam', heading: 'BORRADOR / DESPACHO ADUANERO', stamp: 'ADUANA' };
  }
  if (/crédito documentario|swift/i.test(title)) {
    return { cls: 'paper-swift', heading: 'SWIFT MT700 · CRÉDITO DOCUMENTARIO', stamp: 'BANCA' };
  }
  if (/vuce|senasa|nso|sanitaria|permiso/i.test(title)) {
    return { cls: 'paper-vuce', heading: 'CONTROL SECTORIAL / VUCE', stamp: 'SECTORIAL' };
  }
  return { cls: 'paper-generic', heading: title.toUpperCase(), stamp: 'SOPORTE' };
}

export function renderBankDocument(
  c: BankCase,
  docIndex: number,
  marks: ReadonlySet<string>,
  interactive = true,
): string {
  const d = c.docs[docIndex];
  if (!d) return '';
  const meta = paperKind(d.title);

  return `
    <article class="bank-paper ${meta.cls}" aria-label="${esc(d.title)}">
      <header class="bank-paper-head">
        <div>
          <span class="mono bank-paper-issuer">ORD-${esc(c.id)} · ${esc(c.client)}</span>
          <h3>${esc(meta.heading)}</h3>
          <small class="muted">${esc(d.title)} · DOC ${docIndex + 1}/${c.docs.length}</small>
        </div>
        <span class="bank-paper-stamp mono">${esc(meta.stamp)}</span>
      </header>

      <div class="bank-paper-rows">
        ${d.rows
          .map(([label, value], rowIdx) => {
            const markKey = `${docIndex}:${rowIdx}`;
            const marked = marks.has(markKey);
            if (!interactive) {
              return `
              <div class="bank-paper-row ${marked ? 'is-marked' : ''}">
                <span class="bank-paper-k">${esc(label)}</span>
                <span class="bank-paper-v mono">${esc(value)}</span>
              </div>
            `;
            }
            return `
            <button
              type="button"
              class="bank-paper-row is-clickable ${marked ? 'is-marked' : ''}"
              data-bank-action="toggle-mark"
              data-mark="${markKey}"
              aria-pressed="${marked}"
            >
              <span class="bank-paper-k">${esc(label)}</span>
              <span class="bank-paper-v mono">
                ${esc(value)}
                ${marked ? '<span class="chip err">Sospechoso</span>' : ''}
              </span>
            </button>
          `;
          })
          .join('')}
      </div>

      ${
        interactive
          ? '<p class="muted bank-paper-note">Haz clic en cualquier fila para marcarla como dato sospechoso durante tu auditoría.</p>'
          : ''
      }
    </article>
  `;
}

const EXPAND_MODAL_ID = 'ct-doc-expand-modal';

export function openExpandedDocumentModal(
  c: BankCase,
  docIndex: number,
  marks: ReadonlySet<string>,
): void {
  document.getElementById(EXPAND_MODAL_ID)?.remove();
  const backdrop = document.createElement('div');
  backdrop.id = EXPAND_MODAL_ID;
  backdrop.className = 'modal-backdrop';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-label', 'Documento ampliado');

  backdrop.innerHTML = `
    <div class="modal-card modal-wide">
      <div class="row between">
        <b>Vista ampliada · ORD-${esc(c.id)}</b>
        <div class="row">
          <button type="button" class="btn" data-doc-print>Imprimir</button>
          <button type="button" class="pill-btn" data-doc-close aria-label="Cerrar vista ampliada">✕ Cerrar</button>
        </div>
      </div>
      ${renderBankDocument(c, docIndex, marks, false)}
    </div>
  `;

  document.body.appendChild(backdrop);
  backdrop.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    if (t === backdrop || t.closest('[data-doc-close]')) {
      backdrop.remove();
    } else if (t.closest('[data-doc-print]')) {
      window.print();
    }
  });
}
