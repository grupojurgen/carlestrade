import { esc } from '../escape';
import {
  inferPaperKind,
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderGenericPaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const meta = inferPaperKind(input.title, input.kind);
  const tracker = new RowTracker(input);

  const bodyHtml = `
    <header class="inv-head-v2">
      <div>
        <span class="ppr-k">EXPEDIENTE ORD-${esc(input.caseId)} · ${esc(input.client)}</span>
        <b style="font-size:13px">${esc(meta.heading)}</b>
        <div class="mono">${esc(input.title)}${p.number ? ` · REF: ${esc(p.number)}` : ''}${p.date ? ` · FECHA: ${esc(p.date)}` : ''}</div>
      </div>
      <div class="inv-box-title">
        <span>${esc(meta.stamp)}</span>
        <span class="mono" style="font-size:9.5px">DOC ${input.docIndex + 1}/${input.docCount}</span>
      </div>
    </header>

    ${
      p.issuer
        ? `
      <div class="ppr-grid ppr-grid-2">
        <div class="ppr-cell">
          <span class="ppr-k">EMISOR / ORIGEN DEL REGISTRO</span>
          <span class="ppr-v">${esc(p.issuer)}</span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">DESTINATARIO / TITULAR</span>
          <span class="ppr-v">${esc(p.counterparty ?? input.client)}</span>
        </div>
      </div>
    `
        : ''
    }

    ${tracker.flushRemaining('REGISTROS Y DATOS DEL DOCUMENTO')}

    ${
      p.noise?.note
        ? `<div class="ppr-cell" style="border:1px solid #111418;padding:6px 8px;font-size:10px">${esc(p.noise.note)}</div>`
        : ''
    }
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · DOC ${input.docIndex + 1}/${input.docCount} · ${meta.stamp}`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? meta.stamp,
  });
}
