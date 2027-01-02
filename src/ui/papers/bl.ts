import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderBlPaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const carrier =
    p.issuer ?? 'PACIFIC MARITIME TRAINING LINE LTD. (FICTIONAL CARRIER)';
  const carrierAddr =
    p.issuerAddress ??
    'Harbor Operational Center 12F, Kowloon, Hong Kong · docs@pacific-maritime.example';
  const shipper =
    noise.shipper ?? 'NINGBO HARBOR INDUSTRIAL EXPORT CO., LTD. · NINGBO, CHINA';
  const consignee =
    p.counterparty ?? `${input.client} · CALLAO, PERU`;
  const notify = p.notifyParty ?? `SAME AS CONSIGNEE (${input.client})`;
  const blNo =
    p.number ??
    (input.title.replace(/^(b\/l|booking)\s*/i, '').trim() ||
      `PMTL-SHA-${input.caseId}82`);
  const bookingNo = noise.bookingNo ?? `BKG-${input.caseId}9041`;
  const isDraft =
    p.status === 'draft' || /draft|borrador|v1|booking/i.test(input.title);

  const vesselCell = tracker.claimOrNoise(
    'vessel',
    /nave|buque|vessel|voyage/i,
    noise.vessel ?? 'M.V. HORIZONTE TRADER / V.264E',
    true,
  );
  const polCell = tracker.claimOrNoise(
    'pol',
    /puerto de embarque|port of loading|origen/i,
    noise.pol ?? 'SHANGHAI, CHINA',
    true,
  );
  const podCell = tracker.claimOrNoise(
    'pod',
    /puerto de descarga|port of discharge|destino|puerto/i,
    noise.pod ?? 'CALLAO, PERU',
    true,
  );
  const pkgsCell = tracker.claimOrNoise(
    'pkgs',
    /bultos|cajas|packages|pkgs/i,
    noise.pkgs ?? 'AS PER PACKING LIST',
    true,
  );
  const descCell = tracker.claimOrNoise(
    'description',
    /mercanc[ií]a|descripci[oó]n|producto|description/i,
    noise.description ?? 'SAID TO CONTAIN GENERAL MERCHANDISE PACKED IN EXPORT CARTONS',
    false,
  );
  const grossCell = tracker.claimOrNoise(
    'gross',
    /peso bruto|bruto|gross weight/i,
    noise.gross ?? 'SEE CARGO MANIFEST',
    true,
  );
  const cbmCell = tracker.claimOrNoise(
    'cbm',
    /volumen|cbm|measurement/i,
    noise.cbm ?? '28.400 CBM',
    true,
  );
  const contCell = tracker.claimOrNoise(
    'container',
    /contenedor|precinto|container|seal/i,
    noise.container ?? `PMTU40812${input.caseId} / SEAL HL-7741${input.caseId}`,
    true,
  );
  const freightCell = tracker.claimOrNoise(
    'freight',
    /condici[oó]n|flete|freight/i,
    noise.freightTerms ?? 'FREIGHT PREPAID',
    true,
  );
  const onBoardCell = tracker.claimOrNoise(
    'onBoard',
    /a bordo|on board|fecha de embarque/i,
    noise.onBoard ?? p.date ?? '04/12/2026',
    true,
  );

  const bodyHtml = `
    <div class="ppr-grid ppr-grid-2">
      <div class="ppr-cell">
        <span class="ppr-k">1. SHIPPER / EXPORTER</span>
        <div class="ppr-v">${esc(shipper)}</div>
      </div>
      <div class="ppr-cell no-r">
        <div style="display:flex;justify-content:space-between;align-items:flex-start">
          <div>
            <b style="font-size:13px">${esc(carrier)}</b>
            <div style="font-size:9.5px">${esc(carrierAddr)}</div>
          </div>
          <span class="mono" style="border:1px solid #111418;padding:1px 6px;font-weight:700">BILL OF LADING</span>
        </div>
        <div class="ppr-grid ppr-grid-2" style="margin-top:6px">
          <div class="ppr-cell">
            <span class="ppr-k">B/L NO.</span>
            <span class="ppr-v mono"><b>${esc(blNo)}</b></span>
          </div>
          <div class="ppr-cell no-r">
            <span class="ppr-k">BOOKING NO.</span>
            <span class="ppr-v mono">${esc(bookingNo)}</span>
          </div>
        </div>
      </div>

      <div class="ppr-cell">
        <span class="ppr-k">2. CONSIGNEE</span>
        <div class="ppr-v"><b>${esc(consignee)}</b></div>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">3. NOTIFY PARTY</span>
        <div class="ppr-v">${esc(notify)}</div>
      </div>
    </div>

    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">OCEAN VESSEL / VOYAGE</span>
        ${vesselCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PORT OF LOADING</span>
        ${polCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PORT OF DISCHARGE</span>
        ${podCell}
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">PLACE OF DELIVERY</span>
        <span class="ppr-v mono">${esc(noise.placeOfDelivery ?? 'CALLAO CY')}</span>
      </div>
    </div>

    <table class="ppr-table">
      <thead>
        <tr>
          <th style="width:18%">MARKS &amp; NOS. / CONTAINER</th>
          <th style="width:14%">NO. OF PKGS</th>
          <th style="width:38%">DESCRIPTION OF PACKAGES AND GOODS ("SAID TO CONTAIN")</th>
          <th class="num" style="width:15%">GROSS WEIGHT</th>
          <th class="num" style="width:15%">MEASUREMENT</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <div class="mono">${esc(noise.marks ?? `N/M · ORD-${input.caseId}`)}</div>
            <div style="margin-top:4px"><span class="ppr-k">CONTAINER / SEAL</span>${contCell}</div>
          </td>
          <td>${pkgsCell}</td>
          <td>
            <div><b>"SAID TO CONTAIN"</b></div>
            ${descCell}
            <div class="mono" style="margin-top:4px;font-size:9.5px">SHIPPER'S LOAD, STOW, WEIGHT AND COUNT · FCL/FCL</div>
          </td>
          <td class="num">${grossCell}</td>
          <td class="num">${cbmCell}</td>
        </tr>
      </tbody>
    </table>

    ${tracker.flushRemaining('ADDITIONAL TRANSPORT CLAUSES & PARTICULARS')}

    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">FREIGHT &amp; CHARGES</span>
        ${freightCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">SHIPPED ON BOARD DATE</span>
        ${onBoardCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">NO. OF ORIGINAL B/Ls</span>
        <span class="ppr-v mono">${esc(noise.originals ?? (isDraft ? 'ZERO (0) · DRAFT' : 'THREE (3) /3'))}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">PLACE AND DATE OF ISSUE</span>
        <span class="ppr-v mono">${esc(p.placeOfIssue ?? noise.placeAndDate ?? `SHANGHAI · ${p.date ?? '04/12/2026'}`)}</span>
      </div>
    </div>

    <div class="bl-clause">
      RECEIVED by the Carrier from the Shipper in apparent good order and condition (unless otherwise noted herein) the total number or quantity of Containers or other packages or units indicated above for Carriage from the Port of Loading to the Port of Discharge subject to the terms of this Training Transport Document. The weight, measure, marks, numbers, quality, contents and value, being particulars furnished by the Shipper, are not checked by the Carrier on loading. IN WITNESS WHEREOF the number of Original Bills of Lading stated above have been signed, one of which being accomplished, the others to stand void.
    </div>

    <div class="ppr-grid ppr-grid-2" style="margin-top:auto">
      <div class="bl-endorse" style="border-right:none">
        <b>ENDORSEMENTS / RECORD OF TRANSFER (BACK FACE SUMMARY)</b><br>
        Deliver to the order of: ___________________________ · Without commercial value.
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">SIGNED FOR THE CARRIER (${esc(carrier)})</span>
        <div class="mono" style="padding-top:8px;font-size:10px">/s/ As Agents for the Carrier — Simulation Port Desk</div>
      </div>
    </div>
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · DOC ${input.docIndex + 1}/${input.docCount} · B/L`,
    bodyHtml,
    stampText: isDraft ? 'DRAFT · CHECK COPY' : (p.stamps?.[0] ?? 'SHIPPED ON BOARD'),
    isDraftStamp: isDraft,
    diagStatus: isDraft ? 'DRAFT / UNISSUED' : 'ISSUED · COPY NON-NEGOTIABLE',
  });
}
