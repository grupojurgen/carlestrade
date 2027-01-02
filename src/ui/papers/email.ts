import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderEmailPaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const from =
    p.issuer ?? `operations@${input.client.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.example`;
  const to = p.counterparty ?? 'despachos@agencia-aduanas-sim.example';
  const date = p.date ?? noise.date ?? '09/12/2026 16:42';
  const subject = p.number ?? `${input.title} — Ref. ORD-${input.caseId}`;

  const bodyHtml = `
    <header class="inv-head-v3">
      <div>
        <div class="inv-co">REGISTRO DE CORREO ELECTRÓNICO</div>
        <div class="mono">Archivo documental del expediente ORD-${esc(input.caseId)}</div>
      </div>
      <span class="mono" style="border:1px solid #111418;padding:1px 6px;font-weight:700">EMAIL PRINT</span>
    </header>

    <div class="ppr-grid ppr-grid-2">
      <div class="ppr-cell">
        <span class="ppr-k">FROM / DE</span>
        <span class="ppr-v mono">${esc(from)}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">DATE / FECHA</span>
        <span class="ppr-v mono">${esc(date)}</span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">TO / PARA</span>
        <span class="ppr-v mono">${esc(to)}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">SUBJECT / ASUNTO</span>
        <span class="ppr-v"><b>${esc(subject)}</b></span>
      </div>
    </div>

    ${
      noise.body
        ? `<div class="ppr-cell" style="border:1px solid #111418;padding:10px;white-space:pre-wrap;line-height:1.45">${esc(noise.body)}</div>`
        : ''
    }

    ${tracker.flushRemaining('DATOS ADJUNTOS EN EL MENSAJE')}
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · EMAIL`,
    bodyHtml,
    autoHeight: true,
  });
}
