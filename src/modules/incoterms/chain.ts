import { buildChain } from '../../core/incoterms';
import type { IncotermRule } from '../../data/schemas/incoterms';
import { esc } from '../../ui/escape';

const MODE_LABELS: Record<IncotermRule['mode'], string> = {
  multimodal: 'Cualquier modo de transporte',
  maritime: 'Marítimo y vías navegables interiores',
};

function customsBadge(
  kind: 'export' | 'import' | null,
  rule: IncotermRule,
): string {
  if (!kind) return '';
  const owner =
    kind === 'export' ? rule.customs.export : rule.customs.import;
  const ownerLabel = owner === 'seller' ? 'Vendedor' : 'Comprador';
  const cls = owner === 'seller' ? 'seller' : 'buyer';
  const title = kind === 'export' ? 'Trámite expo' : 'Trámite impo';
  return `<span class="inc-customs ${cls}" title="${title}: ${ownerLabel}">Trámite: ${ownerLabel}</span>`;
}

export function renderIncotermChain(
  rule: IncotermRule,
  options?: { headingPrefix?: string; compact?: boolean },
): string {
  const segments = buildChain(rule);
  const prefix = options?.headingPrefix
    ? `<div class="kicker">${esc(options.headingPrefix)}</div>`
    : '';
  const extraDeliveryNote =
    rule.code === 'DAP' || rule.code === 'DDP'
      ? '<p class="muted">El comprador descarga bajo su riesgo; el costo puede estar incluido en el contrato de transporte del vendedor.</p>'
      : rule.code === 'DPU'
        ? '<p class="muted">El vendedor realiza y asume la descarga de entrega en destino.</p>'
        : '';

  return `
    <div class="inc-panel" data-rule="${esc(rule.code)}">
      ${prefix}
      <div class="inc-panel-head">
        <div>
          <h3><span class="mono inc-code-pill">${esc(rule.code)}</span> ${esc(rule.name)}</h3>
          <p class="muted">${MODE_LABELS[rule.mode]} · Grupo ${esc(rule.group)}</p>
        </div>
        <div class="inc-summary-pills">
          <span class="chip ${rule.customs.export === 'seller' ? 'ok' : ''}">Expo: ${rule.customs.export === 'seller' ? 'Vendedor' : 'Comprador'}</span>
          <span class="chip ${rule.customs.import === 'seller' ? 'ok' : ''}">Impo: ${rule.customs.import === 'seller' ? 'Vendedor' : 'Comprador'}</span>
          <span class="chip ${rule.insurance.required ? 'gold' : ''}">Seguro: ${rule.insurance.required ? 'Obligatorio' : 'No exigido'}</span>
        </div>
      </div>

      <div class="inc-chain" role="list" aria-label="Cadena esquemática de costos, riesgo y trámites para ${esc(rule.code)}">
        ${segments
          .map(
            (seg, i) => `
          <div class="inc-segment ${seg.isDelivery ? 'inc-delivery' : ''}" role="listitem">
            <div class="inc-seg-top">
              <span class="inc-step-num mono">${i + 1}</span>
              <b class="inc-seg-name">${esc(seg.label)}</b>
            </div>
            ${customsBadge(seg.customs, rule)}
            <div class="inc-cost-wrap">
              <div class="inc-cost ${seg.cost === 'V' ? 'seller' : seg.cost === 'P' ? 'contract' : 'buyer'}" aria-hidden="true"></div>
              <span class="inc-cost-label">Costo: ${esc(seg.costLabel)}</span>
            </div>
            <div class="inc-risk ${seg.risk === 'C' || seg.risk === 'N' ? 'buyer' : 'seller'} ${seg.isDelivery ? 'delivery' : ''}">
              ${esc(seg.riskLabel)}
            </div>
          </div>
        `,
          )
          .join('')}
      </div>

      <p class="inc-legend">
        Barra superior (Costo): verde vendedor · gris comprador · rayado según contrato. Línea inferior (Riesgo): dorada vendedor · gris comprador.
      </p>

      <div class="inc-risk-box">
        <div class="kicker">Punto exacto de transmisión del riesgo</div>
        <p>${esc(rule.deliveryPoint)}</p>
        ${extraDeliveryNote}
        <small class="muted">Esquema de cumplimiento normal (ICC 2020); prevalece el lugar convenido en el contrato.</small>
      </div>

      ${
        options?.compact
          ? ''
          : `
      <div class="inc-facts">
        <div class="inc-fact">
          <b>Despacho expo / impo</b>
          <p>${esc(rule.customs.summary)}</p>
        </div>
        <div class="inc-fact">
          <b>Seguro obligatorio</b>
          <p>${esc(rule.insurance.coverage)}</p>
        </div>
        <div class="inc-fact">
          <b>Contenedores y modo</b>
          <p>${esc(rule.containersNote)}</p>
        </div>
        <div class="inc-fact">
          <b>Trampa de oficina</b>
          <p>${esc(rule.officeTrap)}</p>
        </div>
      </div>
      `
      }
    </div>
  `;
}
