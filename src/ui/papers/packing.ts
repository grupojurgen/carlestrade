import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderPackingPaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const seller =
    p.issuer ?? 'NINGBO HARBOR INDUSTRIAL EXPORT CO., LTD.';
  const sellerAddr =
    p.issuerAddress ??
    'No. 218 Binhai Trade Ave., Ningbo 315800, China · logistics@ningbo-harbor.example';
  const buyer = p.counterparty ?? input.client;
  const plNo = p.number ?? `PL-26-${input.caseId}`;
  const date = p.date ?? noise.date ?? '02/12/2026';

  const cartonsCell = tracker.claim(
    'cartons',
    /bultos|cajas|cartons|packages/i,
  );
  const netCell = tracker.claim('net', /peso neto|neto|net weight|n\.w\./i);
  const grossCell = tracker.claim(
    'gross',
    /peso bruto|bruto|gross weight|g\.w\./i,
  );
  const cbmCell = tracker.claim('cbm', /volumen|cbm|measurement/i);

  const rowsHtml =
    p.items && p.items.length > 0
      ? p.items
          .map(
            (it, idx) => `
          <tr>
            <td class="mono">${esc(it.cartons ?? `001–${String((idx + 1) * 50).padStart(3, '0')}`)}</td>
            <td>${esc(it.description)}</td>
            <td class="num">${esc(it.qtyPerCarton ?? '1')}</td>
            <td class="num">${esc(it.qty ?? '—')}</td>
            <td class="num">${esc(it.nw ?? '—')}</td>
            <td class="num">${esc(it.gw ?? '—')}</td>
            <td class="mono">${esc(it.dimensions ?? '60×40×40')}</td>
            <td class="num">${esc(it.cbm ?? '—')}</td>
          </tr>
        `,
          )
          .join('')
      : `
        <tr>
          <td class="mono">${esc(noise.cartonRange ?? 'C/NO. 001 – END')}</td>
          <td>${esc(noise.description ?? 'EXPORT CARTONS PACKED ON FUMIGATED WOODEN SKIDS')}</td>
          <td class="num">${esc(noise.qtyPerCarton ?? 'STD')}</td>
          <td class="num">${esc(noise.totalQty ?? 'AS INVOICED')}</td>
          <td class="num">${esc(noise.lineNw ?? 'SEE TOTAL')}</td>
          <td class="num">${esc(noise.lineGw ?? 'SEE TOTAL')}</td>
          <td class="mono">${esc(noise.dimensions ?? '60×40×40 CM')}</td>
          <td class="num">${esc(noise.lineCbm ?? '—')}</td>
        </tr>
      `;

  const bodyHtml = `
    <header class="inv-head-v3">
      <div>
        <div class="inv-co">${esc(seller)}</div>
        <div>${esc(sellerAddr)}</div>
      </div>
      <div style="text-align:right">
        <b style="font-size:14px;letter-spacing:0.08em">PACKING LIST</b>
        <div class="mono">NO.: ${esc(plNo)} · DATE: ${esc(date)}</div>
      </div>
    </header>

    <div class="ppr-grid ppr-grid-3">
      <div class="ppr-cell">
        <span class="ppr-k">CONSIGNEE / BUYER</span>
        <span class="ppr-v"><b>${esc(buyer)}</b></span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">SHIPPING MARKS</span>
        <span class="ppr-v mono">${esc(noise.marks ?? `${buyer.slice(0, 14).toUpperCase()} / CALLAO / MADE IN CHINA`)}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">CONTAINER / SEAL NO.</span>
        <span class="ppr-v mono">${esc(noise.container ?? `PMTU40812${input.caseId} / HL-7741${input.caseId}`)}</span>
      </div>
    </div>

    <table class="ppr-table">
      <thead>
        <tr>
          <th style="width:13%">C/NO. (RANGE)</th>
          <th style="width:27%">DESCRIPTION</th>
          <th class="num" style="width:9%">QTY/CTN</th>
          <th class="num" style="width:10%">TOTAL QTY</th>
          <th class="num" style="width:11%">N.W. (KG)</th>
          <th class="num" style="width:11%">G.W. (KG)</th>
          <th style="width:10%">DIM (CM)</th>
          <th class="num" style="width:9%">CBM (M³)</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="2"><b>TOTAL PACKAGES:</b> ${cartonsCell ?? `<span class="mono">${esc(noise.totalCartons ?? 'AS STATED')}</span>`}</td>
          <td colspan="2" class="num"><b>TOTAL WEIGHTS / VOL:</b></td>
          <td class="num">${netCell ?? `<span class="mono">${esc(noise.totalNw ?? '—')}</span>`}</td>
          <td class="num">${grossCell ?? `<span class="mono">${esc(noise.totalGw ?? '—')}</span>`}</td>
          <td></td>
          <td class="num">${cbmCell ?? `<span class="mono">${esc(noise.totalCbm ?? '—')}</span>`}</td>
        </tr>
      </tfoot>
    </table>

    ${tracker.flushRemaining('PACKING NOTES & WEIGHT PARTICULARS')}

    <div class="ppr-grid ppr-grid-2" style="margin-top:auto">
      <div class="ppr-cell">
        <span class="ppr-k">PACKAGING NOTE</span>
        <span class="ppr-v" style="font-size:9.5px">Gross weight refers to cargo + export packaging/pallets as declared; excludes ocean container tare weight (SOLAS VGM declared separately).</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">WAREHOUSE &amp; DISPATCH CHECK</span>
        <div class="mono" style="padding-top:8px;font-size:10px">/s/ Warehouse Export Control — ${esc(seller)}</div>
      </div>
    </div>
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · DOC ${input.docIndex + 1}/${input.docCount} · PACKING LIST`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? 'PACKING VERIFIED',
  });
}
