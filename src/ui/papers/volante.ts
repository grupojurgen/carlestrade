import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderVolantePaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const depot =
    p.issuer ?? 'DEPÓSITO TEMPORAL PACÍFICO SUR S.A. (ALMACÉN SIMULADO 3042)';
  const depotAddr =
    p.issuerAddress ??
    'Av. Néstor Gambetta Km 14.2, Callao · recepcion@deposito-pacifico.example';
  const volNo = p.number ?? `VOL-2026-00${input.caseId}91`;

  const manifestCell = tracker.claimOrNoise(
    'manifest',
    /manifiesto/i,
    noise.manifest ?? `118-2026-0284${input.caseId}`,
    true,
  );
  const blCell = tracker.claimOrNoise(
    'bl',
    /b\/l|documento de transporte|conocimiento/i,
    noise.bl ?? `PMTL-SHA-${input.caseId}82`,
    true,
  );
  const contCell = tracker.claimOrNoise(
    'container',
    /contenedor|container/i,
    noise.container ?? `PMTU40812${input.caseId}`,
    true,
  );
  const sealCell = tracker.claimOrNoise(
    'seal',
    /precinto|seal/i,
    noise.seal ?? `HL-7741${input.caseId}`,
    true,
  );
  const pkgsCell = tracker.claimOrNoise(
    'pkgs',
    /bultos recibidos|bultos|cajas/i,
    noise.pkgs ?? 'SEGÚN TARJA',
    true,
  );
  const grossCell = tracker.claimOrNoise(
    'gross',
    /peso bruto|bruto/i,
    noise.gross ?? '—',
    true,
  );
  const tareCell = tracker.claimOrNoise(
    'tare',
    /tara/i,
    noise.tare ?? '3,850 kg',
    true,
  );
  const netCell = tracker.claimOrNoise(
    'net',
    /peso neto|neto/i,
    noise.net ?? '—',
    true,
  );

  const bodyHtml = `
    <header class="inv-head-v2">
      <div>
        <b>${esc(depot)}</b>
        <div>${esc(depotAddr)}</div>
        <div class="mono">CONSIGNATARIO: ${esc(p.counterparty ?? input.client)}</div>
      </div>
      <div class="inv-box-title">
        <span>VOLANTE DE DESPACHO</span>
        <span class="mono" style="font-size:10px">${esc(volNo)}</span>
      </div>
    </header>

    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">N° VOLANTE</span>
        <span class="ppr-v mono"><b>${esc(volNo)}</b></span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">MANIFIESTO DE CARGA</span>
        ${manifestCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">B/L ASOCIADO</span>
        ${blCell}
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">FECHA RECEPCIÓN</span>
        <span class="ppr-v mono">${esc(p.date ?? noise.date ?? '09/12/2026')}</span>
      </div>

      <div class="ppr-cell">
        <span class="ppr-k">CONTENEDOR</span>
        ${contCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PRECINTO RECIBIDO</span>
        ${sealCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PLACA TRACTO</span>
        <span class="ppr-v mono">${esc(noise.plate ?? 'B9K-842')}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">INGRESO / SALIDA</span>
        <span class="ppr-v mono">${esc(noise.timeIn ?? '08:14')} / ${esc(noise.timeOut ?? '09:02')}</span>
      </div>
    </div>

    <div class="dam-sec-bar">RESULTADO DE TARJA Y PESAJE EN RECEPCIÓN</div>
    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">BULTOS RECIBIDOS</span>
        ${pkgsCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PESO BRUTO</span>
        ${grossCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">TARA</span>
        ${tareCell}
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">PESO NETO</span>
        ${netCell}
      </div>
    </div>

    ${tracker.flushRemaining('OBSERVACIONES DE TARJA Y ALMACÉN')}

    <div class="ppr-grid ppr-grid-2" style="margin-top:auto">
      <div class="ppr-cell">
        <span class="ppr-k">CONDICIÓN EXTERIOR AL INGRESO</span>
        <span class="ppr-v">${esc(noise.remarks ?? 'Recepción registrada conforme a acta de tarja del depósito temporal.')}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">CONTROL DE TARJA</span>
        <div class="mono" style="padding-top:8px;font-size:10px">/s/ Jefatura de Tarja y Balanza — ${esc(depot)}</div>
      </div>
    </div>
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · VOLANTE ${volNo}`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? 'TARJA REGISTRADA',
  });
}
