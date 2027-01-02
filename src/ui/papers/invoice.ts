import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

const FICTIONAL_SELLERS = [
  {
    name: 'NINGBO HARBOR INDUSTRIAL EXPORT CO., LTD.',
    addr: 'No. 218 Binhai Trade Ave., Beilun District, Ningbo 315800, China',
    contact: 'Tel: +86-574-5501-0190 · export-docs@ningbo-harbor.example',
    bank: 'EAST HARBOR COMMERCIAL BANK · NINGBO BRANCH · SWIFT: EHCBCN2NXXX · A/C: 8801-4429-019',
  },
  {
    name: 'SHANGHAI MERIDIAN MANUFACTURING CORP.',
    addr: 'Fl. 14, Block B, Pudong Export Park, Shanghai 200135, China',
    contact: 'Tel: +86-21-5508-2210 · billing@shanghai-meridian.example',
    bank: 'MERIDIAN TRADE SETTLEMENT BANK · SHANGHAI · SWIFT: MTSBCNSHXXX · A/C: 6019-7731-804',
  },
  {
    name: 'SHENZHEN PACIFIC TECH & SUPPLY LTD.',
    addr: 'Unit 904, Qianhai Logistics Tower, Nanshan, Shenzhen 518052, China',
    contact: 'Tel: +86-755-5504-8820 · trade@sz-pacifictech.example',
    bank: 'SOUTH CHINA OVERSEAS BANK · SHENZHEN · SWIFT: SCOBCNSZXXX · A/C: 3309-1182-550',
  },
] as const;

function pickTemplate(input: PaperRenderInput): 1 | 2 | 3 {
  if (input.paper?.template) return input.paper.template;
  const n = Number(input.caseId.replace(/\D/g, '')) || 1;
  return (((n - 1) % 3) + 1) as 1 | 2 | 3;
}

export function renderInvoicePaper(input: PaperRenderInput): string {
  const tpl = pickTemplate(input);
  const preset = FICTIONAL_SELLERS[(tpl - 1) % FICTIONAL_SELLERS.length];
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const sellerName = p.issuer ?? preset.name;
  const sellerAddr = p.issuerAddress ?? preset.addr;
  const sellerContact = p.issuerContact ?? preset.contact;
  const buyerName = p.counterparty ?? input.client;
  const buyerAddr =
    p.counterpartyAddress ?? 'Av. Argentina 2840, Zona Industrial, Callao, Peru · imports@consignee-pe.example';
  const currency = p.currency ?? 'USD';
  const invNo =
    p.number ??
    (input.title.replace(/^(factura|invoice)\s*/i, '').trim() ||
      `INV-26-${input.caseId}`);
  const invDate = p.date ?? noise.date ?? '02/12/2026';

  const headerHtml =
    tpl === 1
      ? `
      <header class="inv-head-v1">
        <div class="inv-co">${esc(sellerName)}</div>
        <div>${esc(sellerAddr)} · ${esc(sellerContact)}</div>
        <div class="inv-docname">COMMERCIAL INVOICE</div>
      </header>
    `
      : tpl === 2
        ? `
      <header class="inv-head-v2">
        <div>
          <b style="font-size:13px">${esc(sellerName)}</b>
          <div>${esc(sellerAddr)}</div>
          <div class="mono">${esc(sellerContact)}</div>
        </div>
        <div class="inv-box-title">
          <span>COMMERCIAL INVOICE</span>
          <span class="mono" style="font-size:10px;opacity:0.85">EXPORT ORIGINAL</span>
        </div>
      </header>
    `
        : `
      <header class="inv-head-v3">
        <div>
          <div class="inv-co">${esc(sellerName)}</div>
          <div>${esc(sellerAddr)}</div>
          <div class="mono">${esc(sellerContact)}</div>
        </div>
        <div style="text-align:right">
          <b style="font-size:14px;letter-spacing:0.08em">COMMERCIAL INVOICE</b>
          <div class="mono">REF: ${esc(invNo)}</div>
        </div>
      </header>
    `;

  const incotermCell = tracker.claimOrNoise(
    'incoterm',
    /incoterm|condici[oó]n de entrega|delivery term/i,
    noise.incoterm ?? 'FOB PORT OF LOADING (INCOTERMS® 2020)',
    true,
  );
  const originCell = tracker.claimOrNoise(
    'origin',
    /origen|country of origin/i,
    noise.origin ?? 'CHINA',
    true,
  );
  const descCell = tracker.claim(
    'description',
    /mercanc[ií]a|descripci[oó]n|producto|description|referencia a/i,
  );
  const qtyCell = tracker.claim(
    'qty',
    /cantidad|unidades|quantity|qty/i,
  );
  const unitPriceCell = tracker.claim(
    'unitPrice',
    /precio unitario|unit price/i,
  );
  const totalCell = tracker.claim(
    'total',
    /total factura|subtotal|importe total|invoice total|fob|total/i,
  );

  const itemsRowsHtml =
    p.items && p.items.length > 0
      ? p.items
          .map(
            (it, idx) => `
          <tr>
            <td class="mono">${esc(it.marks ?? `N/M · ${idx + 1}`)}</td>
            <td>${idx === 0 && descCell ? descCell : esc(it.description)}</td>
            <td class="num">${idx === 0 && qtyCell ? qtyCell : esc(it.qty ?? '—')}</td>
            <td class="num">${idx === 0 && unitPriceCell ? unitPriceCell : esc(it.unitPrice ?? '—')}</td>
            <td class="num">${esc(it.amount ?? '—')}</td>
          </tr>
        `,
          )
          .join('')
      : `
        <tr>
          <td class="mono">${esc(noise.marks ?? `CT-${input.caseId} / CALLAO`)}</td>
          <td>${descCell ?? esc(noise.description ?? 'GENERAL COMMERCIAL MERCHANDISE AS PER PROFORMA CONTRACT')}</td>
          <td class="num">${qtyCell ?? esc(noise.qty ?? 'AS PER PACKING LIST')}</td>
          <td class="num">${unitPriceCell ?? esc(noise.unitPrice ?? 'AS AGREED')}</td>
          <td class="num">${totalCell ?? esc(noise.amount ?? 'SEE TOTAL')}</td>
        </tr>
      `;

  // Si totalCell no se usó arriba porque había p.items, lo colocamos en la fila TOTAL
  const footerTotalHtml =
    p.items && p.items.length > 0
      ? (totalCell ?? `<span class="mono"><b>${esc(noise.total ?? '—')}</b></span>`)
      : `<span class="mono">${esc(noise.totalEcho ?? 'AS ABOVE')}</span>`;

  const bodyHtml = `
    ${headerHtml}

    <div class="ppr-grid ppr-grid-2">
      <div class="ppr-cell">
        <span class="ppr-k">SELLER / EXPORTER</span>
        <div class="ppr-v"><b>${esc(sellerName)}</b><br>${esc(sellerAddr)}</div>
      </div>
      <div class="ppr-grid ppr-grid-2" style="border:none">
        <div class="ppr-cell">
          <span class="ppr-k">INVOICE NO.</span>
          <span class="ppr-v mono"><b>${esc(invNo)}</b></span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">DATE</span>
          <span class="ppr-v mono">${esc(invDate)}</span>
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">DELIVERY TERMS (INCOTERMS® 2020)</span>
          ${incotermCell}
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">COUNTRY OF ORIGIN</span>
          ${originCell}
        </div>
      </div>

      <div class="ppr-cell">
        <span class="ppr-k">SOLD TO / CONSIGNEE</span>
        <div class="ppr-v"><b>${esc(buyerName)}</b><br>${esc(buyerAddr)}</div>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">PAYMENT TERMS &amp; BENEFICIARY BANK</span>
        <div class="ppr-v">
          Terms: <span class="mono">${esc(noise.paymentTerms ?? 'T/TWIRE TRANSFER')}</span><br>
          Bank: <span class="mono">${esc(noise.bank ?? preset.bank)}</span>
        </div>
      </div>
    </div>

    <table class="ppr-table">
      <thead>
        <tr>
          <th style="width:16%">MARKS &amp; NOS.</th>
          <th style="width:40%">DESCRIPTION OF GOODS</th>
          <th class="num" style="width:14%">QUANTITY</th>
          <th class="num" style="width:15%">UNIT PRICE (${esc(currency)})</th>
          <th class="num" style="width:15%">AMOUNT (${esc(currency)})</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRowsHtml}
      </tbody>
      <tfoot>
        <tr>
          <td colspan="4" style="text-align:right"><b>TOTAL INVOICE VALUE (${esc(currency)})</b></td>
          <td class="num">${footerTotalHtml}</td>
        </tr>
      </tfoot>
    </table>

    <div class="ppr-grid ppr-grid-2">
      <div class="ppr-cell span-2 no-r">
        <span class="ppr-k">SAY TOTAL (${esc(currency)}) IN WORDS</span>
        <span class="ppr-v mono">${esc(noise.totalInWords ?? 'AMOUNT AS STATED IN COMMERCIAL TOTAL ABOVE ONLY.')}</span>
      </div>
    </div>

    ${tracker.flushRemaining('COMMERCIAL PARTICULARS & REFERENCES')}

    <div class="ppr-grid ppr-grid-2" style="margin-top:auto">
      <div class="ppr-cell">
        <span class="ppr-k">DECLARATION &amp; REMARKS</span>
        <div class="ppr-v" style="font-size:9.5px">
          WE HEREBY CERTIFY THAT THIS COMMERCIAL INVOICE IS TRUE AND CORRECT AND THAT THE GOODS ARE OF ${esc(noise.origin ?? 'DECLARED')} ORIGIN. <b>E.&amp;O.E.</b>
        </div>
      </div>
      <div class="ppr-cell no-r" style="display:flex;flex-direction:column;justify-content:space-between">
        <span class="ppr-k">FOR AND ON BEHALF OF SELLER (AUTHORIZED SIGNATURE)</span>
        <div class="mono" style="padding-top:10px;border-bottom:1px solid #111418;font-size:10px">
          /s/ Export Documentation Division — ${esc(sellerName)}
        </div>
      </div>
    </div>
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · DOC ${input.docIndex + 1}/${input.docCount} · INVOICE`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? 'COMMERCIAL ORIGINAL',
  });
}
