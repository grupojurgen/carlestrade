import type {
  BankDocKind,
  BankPaperMeta,
} from '../../data/schemas/bank';
import { esc } from '../escape';

export const WATERMARK_FIXED =
  'SIMULACIÓN DE ENTRENAMIENTO · SIN VALOR ADUANERO';

export type PaperZoom = 100 | 125 | 150;

let currentZoom: PaperZoom = 100;

export function getPaperZoom(): PaperZoom {
  return currentZoom;
}

export function setPaperZoom(next: PaperZoom): PaperZoom {
  if (next === 100 || next === 125 || next === 150) {
    currentZoom = next;
    if (typeof document !== 'undefined') {
      document.querySelectorAll<HTMLElement>('.ppr-stage').forEach((el) => {
        el.setAttribute('data-zoom', String(currentZoom));
      });
      document
        .querySelectorAll<HTMLElement>('[data-paper-zoom]')
        .forEach((btn) => {
          const z = Number(btn.dataset.paperZoom);
          const active = z === currentZoom;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
    }
  }
  return currentZoom;
}

let zoomListenersBound = false;

export function initPaperZoomListeners(): void {
  if (zoomListenersBound || typeof document === 'undefined') return;
  zoomListenersBound = true;

  document.addEventListener('click', (e) => {
    const t = e.target;
    if (!(t instanceof HTMLElement)) return;
    const btn = t.closest<HTMLElement>('[data-paper-zoom]');
    if (!btn) return;
    const z = Number(btn.dataset.paperZoom);
    if (z === 100 || z === 125 || z === 150) {
      setPaperZoom(z);
    }
  });
}

export function renderPaperToolbarHtml(
  docLabel: string,
  includePrintBtn = false,
  printAttr = 'data-paper-print',
): string {
  const z = getPaperZoom();
  return `
    <div class="ppr-toolbar" role="toolbar" aria-label="Controles del visor documental">
      <span class="mono">${esc(docLabel)}</span>
      <div class="row">
        <div class="ppr-zoom-group" role="group" aria-label="Zoom del documento">
          ${([100, 125, 150] as const)
            .map(
              (lvl) => `
            <button
              type="button"
              class="ppr-zoom-btn ${z === lvl ? 'active' : ''}"
              data-paper-zoom="${lvl}"
              aria-pressed="${z === lvl}"
            >${lvl}%</button>
          `,
            )
            .join('')}
        </div>
        ${includePrintBtn ? `<button type="button" class="btn" ${printAttr}>Imprimir A4</button>` : ''}
      </div>
    </div>
  `;
}

export interface InferredPaperMeta {
  kind: BankDocKind;
  cls: string;
  heading: string;
  stamp: string;
}

/**
 * Clasifica el tipo de documento por kind explícito o título.
 * Corrige el fallo previo donde cualquier "SWIFT" se rotulaba como MT700.
 */
export function inferPaperKind(
  title: string,
  explicitKind?: BankDocKind,
): InferredPaperMeta {
  if (explicitKind) {
    const map: Record<BankDocKind, Omit<InferredPaperMeta, 'kind'>> = {
      invoice: {
        cls: 'paper-invoice',
        heading: 'COMMERCIAL INVOICE',
        stamp: 'COMMERCIAL',
      },
      bl: {
        cls: 'paper-bl',
        heading: 'BILL OF LADING',
        stamp: 'TRANSPORT',
      },
      packing: {
        cls: 'paper-packing',
        heading: 'PACKING LIST',
        stamp: 'PACKING',
      },
      mt103: {
        cls: 'paper-mt103',
        heading: 'SWIFT FIN MT103 · SINGLE CUSTOMER CREDIT TRANSFER',
        stamp: 'SWIFT FIN',
      },
      volante: {
        cls: 'paper-volante',
        heading: 'VOLANTE DE DESPACHO · DEPÓSITO TEMPORAL',
        stamp: 'DEPÓSITO',
      },
      ticket: {
        cls: 'paper-ticket',
        heading: 'TICKET DE BALANZA · CONTROL DE PESO',
        stamp: 'BALANZA',
      },
      email: {
        cls: 'paper-email',
        heading: 'CORRESPONDENCIA OPERATIVA',
        stamp: 'CORREO',
      },
      generic: {
        cls: 'paper-generic',
        heading: title.toUpperCase(),
        stamp: 'SOPORTE',
      },
    };
    return { kind: explicitKind, ...map[explicitKind] };
  }

  if (/mt\s*103|giro swift|transferencia swift/i.test(title)) {
    return {
      kind: 'mt103',
      cls: 'paper-mt103',
      heading: 'SWIFT FIN MT103 · SINGLE CUSTOMER CREDIT TRANSFER',
      stamp: 'SWIFT FIN',
    };
  }
  if (/mt\s*700|crédito documentario|carta de crédito/i.test(title)) {
    return {
      kind: 'generic',
      cls: 'paper-swift',
      heading: 'SWIFT MT700 · CRÉDITO DOCUMENTARIO',
      stamp: 'BANCA',
    };
  }
  if (/swift/i.test(title)) {
    return {
      kind: 'generic',
      cls: 'paper-swift',
      heading: 'MENSAJE SWIFT · OPERACIÓN BANCARIA',
      stamp: 'SWIFT',
    };
  }
  if (/factura|invoice/i.test(title)) {
    return {
      kind: 'invoice',
      cls: 'paper-invoice',
      heading: 'COMMERCIAL INVOICE',
      stamp: 'COMMERCIAL',
    };
  }
  if (/b\/l|bill of lading|conocimiento de embarque|booking|embarque|guía|awb/i.test(title)) {
    return {
      kind: 'bl',
      cls: 'paper-bl',
      heading: 'BILL OF LADING / TRANSPORT DOCUMENT',
      stamp: 'TRANSPORT',
    };
  }
  if (/packing|empaque|lista de empaque/i.test(title)) {
    return {
      kind: 'packing',
      cls: 'paper-packing',
      heading: 'PACKING LIST',
      stamp: 'PACKING',
    };
  }
  if (/volante/i.test(title)) {
    return {
      kind: 'volante',
      cls: 'paper-volante',
      heading: 'VOLANTE DE DESPACHO · DEPÓSITO TEMPORAL',
      stamp: 'DEPÓSITO',
    };
  }
  if (/ticket|balanza/i.test(title)) {
    return {
      kind: 'ticket',
      cls: 'paper-ticket',
      heading: 'TICKET DE BALANZA · CONTROL DE PESO',
      stamp: 'BALANZA',
    };
  }
  if (/correo|e-?mail|comunicado|mensaje/i.test(title)) {
    return {
      kind: 'email',
      cls: 'paper-email',
      heading: 'CORRESPONDENCIA OPERATIVA',
      stamp: 'CORREO',
    };
  }
  return {
    kind: 'generic',
    cls: 'paper-generic',
    heading: title.toUpperCase(),
    stamp: 'SOPORTE',
  };
}

export interface PaperRenderInput {
  caseId: string;
  client: string;
  docIndex: number;
  docCount: number;
  title: string;
  rows: readonly [string, string][];
  marks: ReadonlySet<string>;
  interactive: boolean;
  markable: boolean;
  kind?: BankDocKind;
  paper?: BankPaperMeta;
}

/**
 * Asigna cada fila de rows exactamente una vez como celda marcable (o estática
 * cuando markable=false en Studio / vista de solo lectura).
 */
export class RowTracker {
  private readonly used = new Set<number>();

  constructor(private readonly input: PaperRenderInput) {}

  renderRowButton(rowIdx: number, showKey = false): string {
    const [label, value] = this.input.rows[rowIdx];
    const markKey = `${this.input.docIndex}:${rowIdx}`;
    const marked = this.input.marks.has(markKey);

    if (!this.input.markable || !this.input.interactive) {
      return `
        <div class="bank-paper-row ${marked ? 'is-marked' : ''}">
          ${showKey ? `<span class="ppr-mark-k">${esc(label)}</span>` : ''}
          <span class="ppr-mark-v mono">${esc(value)}</span>
        </div>
      `;
    }

    return `
      <button
        type="button"
        class="bank-paper-row is-clickable ppr-mark-btn ${marked ? 'is-marked' : ''}"
        data-bank-action="toggle-mark"
        data-mark="${markKey}"
        aria-pressed="${marked}"
        title="${esc(label)}: ${esc(value)}"
      >
        ${showKey ? `<span class="ppr-mark-k">${esc(label)}</span>` : ''}
        <span class="ppr-mark-v mono">${esc(value)}</span>
      </button>
    `;
  }

  claim(slotName: string, labelPattern: RegExp, showKey = false): string | null {
    const slots = this.input.paper?.slots;
    if (slots) {
      for (let i = 0; i < this.input.rows.length; i++) {
        if (!this.used.has(i) && slots[String(i)] === slotName) {
          this.used.add(i);
          return this.renderRowButton(i, showKey);
        }
      }
    }
    for (let i = 0; i < this.input.rows.length; i++) {
      if (!this.used.has(i) && labelPattern.test(this.input.rows[i][0])) {
        this.used.add(i);
        return this.renderRowButton(i, showKey);
      }
    }
    return null;
  }

  claimOrNoise(
    slotName: string,
    labelPattern: RegExp,
    fallbackNoise: string,
    mono = false,
  ): string {
    const claimed = this.claim(slotName, labelPattern, false);
    if (claimed !== null) return claimed;
    return `<span class="ppr-v ${mono ? 'mono' : ''}">${esc(fallbackNoise)}</span>`;
  }

  hasUnclaimed(): boolean {
    return this.used.size < this.input.rows.length;
  }

  flushRemaining(sectionHeading = 'ADDITIONAL DOCUMENT PARTICULARS'): string {
    const pending: number[] = [];
    for (let i = 0; i < this.input.rows.length; i++) {
      if (!this.used.has(i)) {
        this.used.add(i);
        pending.push(i);
      }
    }
    if (pending.length === 0) return '';
    return `
      <div>
        <div class="dam-sec-bar">${esc(sectionHeading)}</div>
        <div class="ppr-grid ppr-grid-2">
          ${pending
            .map((idx) => {
              const [label] = this.input.rows[idx];
              return `
              <div class="ppr-cell">
                <span class="ppr-k">${esc(label)}</span>
                ${this.renderRowButton(idx, false)}
              </div>
            `;
            })
            .join('')}
          ${pending.length % 2 === 1 ? '<div class="ppr-cell"><span class="ppr-k">—</span><span class="ppr-v mono">—</span></div>' : ''}
        </div>
      </div>
    `;
  }
}

export function wrapA4Sheet(opts: {
  ariaLabel: string;
  docRef: string;
  bodyHtml: string;
  stampText?: string;
  isDraftStamp?: boolean;
  diagStatus?: string;
  autoHeight?: boolean;
}): string {
  return `
    <article
      class="a4-sheet bank-paper ${opts.autoHeight ? 'a4-auto-height' : ''}"
      aria-label="${esc(opts.ariaLabel)}"
    >
      <div class="a4-watermark-diag" aria-hidden="true">${WATERMARK_FIXED}</div>
      ${
        opts.diagStatus
          ? `<div class="a4-diag-status" aria-hidden="true">${esc(opts.diagStatus)}</div>`
          : ''
      }
      ${
        opts.stampText
          ? `<div class="a4-stamp-float ${opts.isDraftStamp ? 'is-draft' : ''}" aria-hidden="true">${esc(opts.stampText)}</div>`
          : ''
      }
      <div class="a4-body">
        ${opts.bodyHtml}
      </div>
      <footer class="a4-watermark-foot">
        <span>${WATERMARK_FIXED}</span>
        <span>${esc(opts.docRef)}</span>
      </footer>
    </article>
  `;
}
