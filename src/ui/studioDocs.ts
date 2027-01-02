import { ratesFor, ratesLabel } from '../core/rates';
import { useLegacyStimuli } from '../core/stimuli';
import { formatUsd } from '../core/valuation';
import type { StudioFile } from '../data/schemas/studio';
import { esc } from './escape';
import { getPaperZoom, renderStudioPaperSheet } from './papers';

export type StudioDocId =
  | 'invoice'
  | 'bl'
  | 'packing'
  | 'technical'
  | 'costs'
  | 'tariff'
  | 'control';

export const STUDIO_DOC_TABS: readonly [StudioDocId, string][] = [
  ['invoice', 'Factura'],
  ['bl', 'B/L'],
  ['packing', 'Packing List'],
  ['technical', 'Ficha técnica'],
  ['costs', 'Costos'],
  ['tariff', 'Arancel'],
  ['control', 'Control'],
];

export type ShipmentCase = StudioFile['caseData'] & { pol?: string };

function sumField(
  c: ShipmentCase,
  key: 'qty' | 'boxes' | 'net' | 'gross' | 'fob' | 'freight' | 'insurance',
): number {
  return c.items.reduce((acc, item) => acc + item[key], 0);
}

function tableHtml(headers: string[], rows: (string | number)[][]): string {
  return `
    <div class="ct-table-wrap">
      <table class="ct-table">
        <thead>
          <tr>${headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r) =>
                `<tr>${r.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function kvRows(rows: [string, string][]): string {
  return `
    <dl class="val-doc-rows">
      ${rows
        .map(
          ([k, v]) => `
        <div class="val-doc-row">
          <dt>${esc(k)}</dt>
          <dd class="mono">${esc(v)}</dd>
        </div>
      `,
        )
        .join('')}
    </dl>
  `;
}

function paperWrap(
  title: string,
  ref: string,
  body: string,
  issuer?: string,
): string {
  const legacy = useLegacyStimuli();
  return `
    <article class="bank-paper">
      <header class="bank-paper-head">
        <div>
          ${issuer ? `<span class="mono bank-paper-issuer">${esc(issuer)}</span>` : ''}
          <h3>${esc(title)}</h3>
          <small class="mono muted">${esc(ref)}</small>
        </div>
        <span class="bank-paper-stamp mono">SIMULADO</span>
      </header>
      ${body}
      ${!legacy ? '<div class="st-watermark">SIMULACIÓN DE ENTRENAMIENTO · SIN VALOR ADUANERO</div>' : ''}
    </article>
  `;
}

function tariffExtractHtml(): string {
  return `
    <div class="ct-spec">
      <h4>Extracto de consulta · D.S. 404-2021-EF</h4>
      <p class="muted">Sección XVII, Nota 2 f): los artículos eléctricos del capítulo 85 no se consideran partes o accesorios de esta sección. RGI 2a: los artículos completos presentados desmontados se clasifican como completos.</p>
      ${tableHtml(
        ['Código', 'Descripción', 'A/V base'],
        [
          ['87.12', 'Bicicletas sin motor', '—'],
          ['8712.00.00.00', 'Bicicletas y demás velocípedos sin motor', '6%'],
          ['87.14', 'Partes y accesorios de vehículos de 87.11 a 87.13', '—'],
          ['85.12', 'Aparatos eléctricos de alumbrado o señalización para ciclos', '—'],
          ['8512.10.00.00', 'Alumbrado o señalización visual utilizados en bicicletas', '0%'],
        ],
      )}
    </div>
  `;
}

export function renderStudioDocument(
  docId: StudioDocId,
  c: ShipmentCase,
  blCorrected = false,
): string {
  if (!useLegacyStimuli()) {
    return `<div class="ppr-stage" data-zoom="${getPaperZoom()}">${renderStudioPaperSheet(docId, c, blCorrected)}</div>`;
  }
  const items = c.items;

  if (docId === 'invoice') {
    const subtotal = items.reduce((n, i) => n + i.qty * i.unit, 0);
    const totalCif =
      sumField(c, 'fob') + sumField(c, 'freight') + sumField(c, 'insurance');
    return paperWrap(
      'Commercial Invoice / Factura comercial',
      c.invoice,
      `
        <div class="ct-two-col">
          <div>
            <small class="muted">EXPORTER / SELLER</small>
            <h4>${esc(c.seller)}</h4>
            <p class="muted" style="font-size:12px">${esc(c.sellerAddress)}<br>Tel. ${esc(c.sellerPhone)} · ${esc(c.sellerEmail)}</p>
          </div>
          ${kvRows([
            ['INVOICE NO.', c.invoice],
            ['DATE', c.date],
            ['INCOTERM', `${c.term} · Incoterms® 2020`],
            ['CURRENCY', 'USD'],
          ])}
        </div>
        ${kvRows([
          ['SOLD TO (CONSIGNEE)', c.buyer],
          ['SHIP TO / ORIGIN', `${c.port}, Perú · origen ${c.origin}`],
        ])}
        ${tableHtml(
          ['ITEM / SKU', 'DESCRIPTION / DESCRIPCIÓN', 'QTY', 'UNIT USD', 'AMOUNT USD'],
          items.map((i) => [
            i.sku,
            `${i.en} / ${i.es}`,
            i.qty,
            formatUsd(i.unit),
            formatUsd(i.qty * i.unit),
          ]),
        )}
        ${kvRows([
          ['SUBTOTAL USD', formatUsd(subtotal)],
          ['TOTAL CIF USD', formatUsd(totalCif)],
        ])}
      `,
      c.seller,
    );
  }

  if (docId === 'bl') {
    const pkgs = sumField(c, 'boxes') - (blCorrected ? 0 : 1);
    return paperWrap(
      'Bill of Lading / Conocimiento de embarque',
      `${c.bl} · ${blCorrected ? 'V2 CORRECTED' : 'V1 DRAFT'}`,
      `
        <div class="ct-two-col">
          ${kvRows([
            ['1. SHIPPER', c.seller],
            ['2. CONSIGNEE', c.buyer],
            ['3. NOTIFY PARTY', c.buyer],
          ])}
          <div>
            <small class="muted">OCEAN CARRIER</small>
            <h4>${esc(c.carrier)}</h4>
            <p class="muted" style="font-size:12px">${esc(c.carrierAddress)} · ${esc(c.carrierEmail)}</p>
            ${kvRows([
              ['B/L NO.', c.bl],
              ['STATUS', blCorrected ? 'V2 CORRECTED' : 'V1 DRAFT · NO EMITIDO'],
            ])}
          </div>
        </div>
        ${kvRows([
          ['VESSEL / VOYAGE', `${c.ship} · ${c.voyage}`],
          ['PORT OF LOADING', c.pol || 'Shanghái, China'],
          ['PORT OF DISCHARGE', `${c.port}, Perú`],
          ['CONTAINER / SEAL', `${c.container} / ${c.seal}`],
          ['ON BOARD', '04/12/2026'],
          ['FREIGHT TERMS', 'Prepaid / Pagado'],
        ])}
        ${tableHtml(
          ['MARKS & NOS', 'NO. OF PKGS', 'DESCRIPTION OF GOODS', 'GROSS WEIGHT'],
          [
            [
              c.invoice,
              `${pkgs} cartons / cajas`,
              'Bicycles and lights / Bicicletas y faros',
              `${sumField(c, 'gross').toLocaleString('en-US')} kg`,
            ],
          ],
        )}
        <p class="muted" style="font-size:12px">${
          blCorrected
            ? 'V2: corrección emitida por el transportista; sustituye V1.'
            : 'V1: borrador remitido para comprobación antes de emisión definitiva.'
        }</p>
      `,
      c.carrier,
    );
  }

  if (docId === 'packing') {
    return paperWrap(
      'Packing List / Lista de empaque',
      c.packing,
      `
        ${kvRows([
          ['Seller / Vendedor', c.seller],
          ['Consignee / Consignatario', c.buyer],
          ['Invoice ref.', c.invoice],
          ['Date', c.date],
        ])}
        ${tableHtml(
          ['SKU', 'DESCRIPTION', 'QTY', 'CARTONS', 'NET KG', 'GROSS KG'],
          items
            .map((i) => [i.sku, `${i.en} / ${i.es}`, i.qty, i.boxes, i.net, i.gross])
            .concat([
              [
                'TOTAL SHIPMENT',
                '',
                sumField(c, 'qty'),
                sumField(c, 'boxes'),
                sumField(c, 'net'),
                sumField(c, 'gross'),
              ],
            ]),
        )}
        <p class="muted" style="font-size:12px">El peso bruto corresponde a la carga embalada, no al VGM del contenedor.</p>
      `,
      c.seller,
    );
  }

  if (docId === 'technical') {
    return paperWrap(
      'Technical Data Sheet / Ficha técnica',
      `TDS-${c.invoice.split('-').at(-1) ?? '001'}`,
      `
        ${items
          .map(
            (i, idx) => `
          <div class="ct-spec">
            <h4>${esc(i.sku)} · ${esc(i.en)}</h4>
            <p class="muted">${esc(i.es)}.</p>
            ${kvRows(
              idx === 0
                ? [
                    ['Material', 'Aluminio, acero, caucho'],
                    ['Presentación', 'Cuadro, horquilla, ruedas, frenos, transmisión, manubrio y sillín completos en caja; requiere montaje'],
                    ['Propulsión', 'Pedales, sin motor'],
                  ]
                : [
                    ['Función', 'Alumbrado eléctrico para bicicleta'],
                    ['Alimentación', 'Dínamo de bicicleta, sin batería'],
                    ['Presentación', 'Faro completo, separado de las bicicletas'],
                  ],
            )}
          </div>
        `,
          )
          .join('')}
        ${useLegacyStimuli() ? tariffExtractHtml() : ''}
      `,
    );
  }

  if (docId === 'costs') {
    return paperWrap(
      'Commercial Cost Breakdown / Desglose comercial',
      'ANX-01',
      `
        <p class="muted">Confirmación del proveedor: precio CIF por ítem, con transporte y prima incluidos. No hay ajustes adicionales ni vinculación que afecte el precio.</p>
        ${tableHtml(
          ['Ref.', 'FOB USD', 'Freight / Flete', 'Insurance / Prima'],
          items.map((i) => [
            i.sku,
            formatUsd(i.fob),
            formatUsd(i.freight),
            formatUsd(i.insurance),
          ]),
        )}
        <p class="muted" style="font-size:12px">Fecha prevista de numeración: 10/12/2026 (anticipado). Sin preferencia comercial.</p>
      `,
    );
  }

  if (docId === 'tariff') {
    const numberingRates = ratesFor(c.numberingYear ?? c.date);
    return paperWrap(
      'Tariff Extract / Extracto arancelario',
      '2026 · SUPUESTO',
      `
        ${tariffExtractHtml()}
        <div class="inc-risk-box">
          <b>Parámetros tributarios del ejercicio</b>
          <p>${esc(ratesLabel(numberingRates))} (Ley 32387, año de numeración ${numberingRates.year}). Base VA + A/V. Sin ISC ni otros derechos en el supuesto.</p>
        </div>
      `,
    );
  }

  return paperWrap(
    'Operations Inbox / Bandeja de operaciones',
    'CONTROL SIM',
    `
      <div class="inc-risk-box">
        <b>Coordinación de despacho · 10/12/2026</b>
        <p>Despacho anticipado. Sin preferencia solicitada. Tras la numeración simulada se asigna canal naranja por diseño del escenario.</p>
      </div>
      <div class="inc-trap-box">
        <b>Responsabilidad profesional:</b> el auxiliar prepara y deriva el borrador; el despachador autorizado transmite; SUNAT realiza el control y otorga el levante.
      </div>
    `,
  );
}
