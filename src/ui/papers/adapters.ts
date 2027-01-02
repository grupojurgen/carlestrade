import { ratesFor, ratesLabel } from '../../core/rates';
import type { BankAnnex, BankCase } from '../../data/schemas/bank';
import { esc } from '../escape';
import type { ShipmentCase, StudioDocId } from '../studioDocs';
import { renderBlPaper } from './bl';
import { renderEmailPaper } from './email';
import { renderGenericPaper } from './generic';
import { renderInvoicePaper } from './invoice';
import {
  getPaperZoom,
  inferPaperKind,
  type PaperRenderInput,
  wrapA4Sheet,
} from './model';
import { renderMt103Paper } from './mt103';
import { renderPackingPaper } from './packing';
import { renderTicketPaper } from './ticket';
import { renderVolantePaper } from './volante';

export function renderPaperByKind(input: PaperRenderInput): string {
  const meta = inferPaperKind(input.title, input.kind);
  switch (meta.kind) {
    case 'invoice':
      return renderInvoicePaper(input);
    case 'bl':
      return renderBlPaper(input);
    case 'packing':
      return renderPackingPaper(input);
    case 'mt103':
      return renderMt103Paper(input);
    case 'volante':
      return renderVolantePaper(input);
    case 'ticket':
      return renderTicketPaper(input);
    case 'email':
      return renderEmailPaper(input);
    case 'generic':
      return renderGenericPaper(input);
  }
}

export function renderBankPaperSheet(
  c: BankCase,
  docIndex: number,
  marks: ReadonlySet<string>,
  interactive = true,
): string {
  const d = c.docs[docIndex];
  if (!d) return '';
  return renderPaperByKind({
    caseId: c.id,
    client: c.client,
    docIndex,
    docCount: c.docs.length,
    title: d.title,
    rows: d.rows,
    marks,
    interactive,
    markable: true,
    kind: d.kind,
    paper: d.paper,
  });
}

export function renderBankPaperStage(
  c: BankCase,
  docIndex: number,
  marks: ReadonlySet<string>,
  interactive = true,
): string {
  const z = getPaperZoom();
  return `<div class="ppr-stage" data-zoom="${z}">${renderBankPaperSheet(c, docIndex, marks, interactive)}</div>`;
}

export function renderBankAnnexRichContent(
  c: BankCase,
  annex: BankAnnex,
  annexIndex: number,
): string {
  if (!annex.kind && !annex.paper) {
    return `<p>${esc(annex.text)}</p>`;
  }
  const sheet = renderPaperByKind({
    caseId: c.id,
    client: c.client,
    docIndex: 100 + annexIndex,
    docCount: c.annexes.length,
    title: annex.title,
    rows: [],
    marks: new Set(),
    interactive: false,
    markable: false,
    kind: annex.kind,
    paper: {
      ...annex.paper,
      noise: {
        body: annex.text,
        note: annex.text,
        ...(annex.paper?.noise ?? {}),
      },
    },
  });
  return `<div class="ppr-stage" data-zoom="${getPaperZoom()}">${sheet}</div>`;
}

function fmtNum(n: number, dec = 2): string {
  return n.toLocaleString('en-US', {
    minimumFractionDigits: dec,
    maximumFractionDigits: dec,
  });
}

/**
 * Adaptador compartido para Studio (IMP-2026-001 y demos) usando las mismas
 * plantillas A4 de Factura (solo EN, moneda en cabecera), B/L y Packing List.
 */
export function renderStudioPaperSheet(
  docId: StudioDocId,
  c: ShipmentCase,
  blCorrected = false,
): string {
  const items = c.items;
  const totalBoxes = items.reduce((s, i) => s + i.boxes, 0);
  const totalNet = items.reduce((s, i) => s + i.net, 0);
  const totalGross = items.reduce((s, i) => s + i.gross, 0);
  const totalQty = items.reduce((s, i) => s + i.qty, 0);
  const totalCif = items.reduce(
    (s, i) => s + i.fob + i.freight + i.insurance,
    0,
  );

  if (docId === 'invoice') {
    return renderInvoicePaper({
      caseId: c.id,
      client: c.buyer,
      docIndex: 0,
      docCount: 7,
      title: `Commercial Invoice ${c.invoice}`,
      rows: [],
      marks: new Set(),
      interactive: false,
      markable: false,
      kind: 'invoice',
      paper: {
        template: 2,
        issuer: c.seller,
        issuerAddress: c.sellerAddress,
        issuerContact: `Tel: ${c.sellerPhone} · ${c.sellerEmail}`,
        counterparty: c.buyer,
        counterpartyAddress: `${c.port}, Peru`,
        number: c.invoice,
        date: c.date,
        currency: 'USD',
        items: items.map((it) => ({
          marks: `${c.invoice} / ${it.sku}`,
          description: `${it.en} (SKU: ${it.sku})`,
          qty: `${it.qty} PCS`,
          unitPrice: fmtNum(it.unit),
          amount: fmtNum(it.qty * it.unit),
        })),
        noise: {
          incoterm: `${c.term.toUpperCase()} (INCOTERMS® 2020)`,
          origin: c.origin.toUpperCase(),
          paymentTerms: 'T/T 30% ADVANCE, 70% AGAINST COPY DOCS',
          total: fmtNum(totalCif),
          totalInWords: `US DOLLARS ${fmtNum(totalCif)} CIF ${c.port.toUpperCase()} ONLY.`,
        },
      },
    });
  }

  if (docId === 'bl') {
    const pkgs = totalBoxes - (blCorrected ? 0 : 1);
    return renderBlPaper({
      caseId: c.id,
      client: c.buyer,
      docIndex: 1,
      docCount: 7,
      title: `Bill of Lading ${c.bl}`,
      rows: [],
      marks: new Set(),
      interactive: false,
      markable: false,
      kind: 'bl',
      paper: {
        issuer: c.carrier,
        issuerAddress: `${c.carrierAddress} · ${c.carrierEmail}`,
        counterparty: c.buyer,
        notifyParty: c.buyer,
        number: c.bl,
        date: '04/12/2026',
        status: blCorrected ? 'issued' : 'draft',
        placeOfIssue: `${(c.pol || 'SHANGHAI').toUpperCase()} · 04/12/2026`,
        noise: {
          shipper: `${c.seller} · ${c.sellerAddress}`,
          bookingNo: `BKG-${c.invoice}`,
          vessel: `${c.ship} / ${c.voyage}`,
          pol: (c.pol || 'Shanghai, China').toUpperCase(),
          pod: `${c.port.toUpperCase()}, PERU`,
          placeOfDelivery: `${c.port.toUpperCase()} CY`,
          marks: c.invoice,
          container: `${c.container} / SEAL ${c.seal}`,
          pkgs: `${pkgs} CARTONS`,
          description: items.map((i) => `${i.en} (${i.sku})`).join('; '),
          gross: `${totalGross.toLocaleString('en-US')} KG`,
          cbm: '31.200 CBM',
          freightTerms: 'FREIGHT PREPAID',
          onBoard: '04/12/2026',
        },
      },
    });
  }

  if (docId === 'packing') {
    let cursor = 1;
    return renderPackingPaper({
      caseId: c.id,
      client: c.buyer,
      docIndex: 2,
      docCount: 7,
      title: `Packing List ${c.packing}`,
      rows: [],
      marks: new Set(),
      interactive: false,
      markable: false,
      kind: 'packing',
      paper: {
        issuer: c.seller,
        issuerAddress: `${c.sellerAddress} · ${c.sellerEmail}`,
        counterparty: c.buyer,
        number: c.packing,
        date: c.date,
        items: items.map((it) => {
          const start = cursor;
          const end = cursor + it.boxes - 1;
          cursor = end + 1;
          const perCtn = it.boxes > 0 ? Math.round((it.qty / it.boxes) * 100) / 100 : it.qty;
          return {
            cartons: `${String(start).padStart(3, '0')}–${String(end).padStart(3, '0')} (${it.boxes} CTNS)`,
            description: `${it.en} (${it.sku})`,
            qtyPerCarton: String(perCtn),
            qty: `${it.qty} PCS`,
            nw: fmtNum(it.net, 0),
            gw: fmtNum(it.gross, 0),
            dimensions: it.sku.startsWith('MT') ? '142×22×76' : '38×28×24',
            cbm: it.sku.startsWith('MT') ? '23.74' : '0.26',
          };
        }),
        noise: {
          marks: `${c.buyer.toUpperCase()} / ${c.invoice} / ${c.port.toUpperCase()}`,
          container: `${c.container} / ${c.seal}`,
          totalCartons: `${totalBoxes} CARTONS (${totalQty} PCS)`,
          totalNw: `${totalNet.toLocaleString('en-US')} KG`,
          totalGw: `${totalGross.toLocaleString('en-US')} KG`,
          totalCbm: '24.00 CBM',
        },
      },
    });
  }

  if (docId === 'technical') {
    const bodyHtml = `
      <header class="inv-head-v2">
        <div>
          <span class="ppr-k">ENGINEERING &amp; PRODUCT SPECIFICATION</span>
          <b style="font-size:13px">TECHNICAL DATA SHEET / FICHA TÉCNICA</b>
          <div class="mono">REF: TDS-${esc(c.invoice)} · EXPORTER: ${esc(c.seller)}</div>
        </div>
        <div class="inv-box-title"><span>TECH SPEC</span></div>
      </header>
      ${items
        .map(
          (i, idx) => `
        <div class="dam-sec-bar">ITEM ${idx + 1} · SKU ${esc(i.sku)} — ${esc(i.en)}</div>
        <div class="ppr-grid ppr-grid-3">
          <div class="ppr-cell span-3 no-r">
            <span class="ppr-k">COMMERCIAL DESCRIPTION / DESCRIPCIÓN</span>
            <span class="ppr-v">${esc(i.es)}</span>
          </div>
          ${
            idx === 0
              ? `
            <div class="ppr-cell"><span class="ppr-k">MATERIAL</span><span class="ppr-v">Aluminio, acero, caucho</span></div>
            <div class="ppr-cell"><span class="ppr-k">PRESENTACIÓN</span><span class="ppr-v">Cuadro, horquilla, ruedas, frenos, transmisión, manubrio y sillín completos en caja; requiere montaje</span></div>
            <div class="ppr-cell no-r"><span class="ppr-k">PROPULSIÓN</span><span class="ppr-v">Pedales, sin motor</span></div>
          `
              : `
            <div class="ppr-cell"><span class="ppr-k">FUNCIÓN</span><span class="ppr-v">Alumbrado eléctrico para bicicleta</span></div>
            <div class="ppr-cell"><span class="ppr-k">ALIMENTACIÓN</span><span class="ppr-v">Dínamo de bicicleta, sin batería</span></div>
            <div class="ppr-cell no-r"><span class="ppr-k">PRESENTACIÓN</span><span class="ppr-v">Faro completo, separado de las bicicletas</span></div>
          `
          }
        </div>
      `,
        )
        .join('')}
    `;
    return wrapA4Sheet({
      ariaLabel: 'Ficha técnica',
      docRef: `${c.id} · TDS`,
      bodyHtml,
      autoHeight: true,
    });
  }

  if (docId === 'costs') {
    const bodyHtml = `
      <header class="inv-head-v3">
        <div>
          <div class="inv-co">${esc(c.seller)}</div>
          <div class="mono">COST BREAKDOWN STATEMENT · REF INVOICE ${esc(c.invoice)}</div>
        </div>
        <b class="mono">ANX-COST-01</b>
      </header>
      <p style="margin:0">Confirmación comercial del proveedor: desglose de valor FOB, transporte internacional y prima de seguro incluidos en el precio CIF pactado. Sin vinculación comercial ni ajustes adicionales.</p>
      <table class="ppr-table">
        <thead>
          <tr>
            <th>SKU</th>
            <th class="num">FOB (USD)</th>
            <th class="num">FREIGHT / FLETE (USD)</th>
            <th class="num">INSURANCE / PRIMA (USD)</th>
            <th class="num">TOTAL CIF (USD)</th>
          </tr>
        </thead>
        <tbody>
          ${items
            .map(
              (i) => `
            <tr>
              <td class="mono">${esc(i.sku)}</td>
              <td class="num">${fmtNum(i.fob)}</td>
              <td class="num">${fmtNum(i.freight)}</td>
              <td class="num">${fmtNum(i.insurance)}</td>
              <td class="num">${fmtNum(i.fob + i.freight + i.insurance)}</td>
            </tr>
          `,
            )
            .join('')}
        </tbody>
      </table>
      <div class="ppr-grid ppr-grid-2">
        <div class="ppr-cell"><span class="ppr-k">FECHA PREVISTA DE NUMERACIÓN</span><span class="ppr-v mono">10/12/2026 (Despacho anticipado)</span></div>
        <div class="ppr-cell no-r"><span class="ppr-k">TRATO PREFERENCIAL</span><span class="ppr-v">Sin preferencia arancelaria solicitada</span></div>
      </div>
    `;
    return wrapA4Sheet({
      ariaLabel: 'Desglose comercial de costos',
      docRef: `${c.id} · ANX-COST-01`,
      bodyHtml,
      autoHeight: true,
    });
  }

  if (docId === 'tariff') {
    const numberingRates = ratesFor(c.numberingYear ?? c.date);
    const bodyHtml = `
      <header class="inv-head-v2">
        <div>
          <span class="ppr-k">EXTRACTO NORMATIVO DIDÁCTICO · D.S. 404-2021-EF</span>
          <b style="font-size:13px">CONSULTA DE ARANCEL DE ADUANAS Y PARÁMETROS TRIBUTARIOS</b>
        </div>
        <div class="inv-box-title"><span>ARANCEL</span></div>
      </header>
      <div class="ppr-cell" style="border:1px solid #111418">
        <span class="ppr-k">NOTAS LEGALES Y RGI</span>
        <div class="ppr-v">Sección XVII, Nota 2 f): los artículos eléctricos del capítulo 85 no se consideran partes o accesorios de esta sección. RGI 2a: los artículos completos presentados desmontados se clasifican como completos.</div>
      </div>
      <table class="ppr-table">
        <thead>
          <tr><th>CÓDIGO</th><th>DESCRIPCIÓN ARANCELARIA</th><th class="num">A/V BASE</th></tr>
        </thead>
        <tbody>
          <tr><td class="mono">87.12</td><td>Bicicletas sin motor</td><td class="num">—</td></tr>
          <tr><td class="mono">8712.00.00.00</td><td>Bicicletas y demás velocípedos sin motor</td><td class="num">6%</td></tr>
          <tr><td class="mono">87.14</td><td>Partes y accesorios de vehículos de 87.11 a 87.13</td><td class="num">—</td></tr>
          <tr><td class="mono">85.12</td><td>Aparatos eléctricos de alumbrado o señalización para ciclos</td><td class="num">—</td></tr>
          <tr><td class="mono">8512.10.00.00</td><td>Alumbrado o señalización visual utilizados en bicicletas</td><td class="num">0%</td></tr>
        </tbody>
      </table>
      <div class="ppr-cell" style="border:1px solid #111418">
        <span class="ppr-k">PARÁMETROS TRIBUTARIOS SEGÚN FECHA DE NUMERACIÓN (${numberingRates.year})</span>
        <div class="ppr-v mono">${esc(ratesLabel(numberingRates))} (Ley 32387). Base imponible: VA + A/V. Sin ISC ni otros recargos en el supuesto.</div>
      </div>
    `;
    return wrapA4Sheet({
      ariaLabel: 'Extracto arancelario',
      docRef: `${c.id} · ARANCEL`,
      bodyHtml,
      autoHeight: true,
    });
  }

  return renderEmailPaper({
    caseId: c.id,
    client: c.buyer,
    docIndex: 6,
    docCount: 7,
    title: 'Coordinación de despacho',
    rows: [],
    marks: new Set(),
    interactive: false,
    markable: false,
    kind: 'email',
    paper: {
      issuer: 'supervision@agencia-aduanas-sim.example',
      counterparty: 'auxiliar-despacho@agencia-aduanas-sim.example',
      date: '10/12/2026 09:15',
      number: `Estado de numeración · Orden ${c.id}`,
      noise: {
        body: 'Modalidad: despacho anticipado (10/12/2026). Sin preferencia arancelaria solicitada.\nEstado del sistema tras transmisión del despachador autorizado: CANAL NARANJA asignado en el escenario.\n\nNota operativa: el auxiliar prepara y deriva el borrador con documentación digitalizada; el despachador autorizado transmite; la autoridad aduanera ejecuta la revisión documentaria y otorga el levante.',
      },
    },
  });
}
