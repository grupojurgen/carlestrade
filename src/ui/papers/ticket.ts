import { esc } from '../escape';
import {
  RowTracker,
  wrapA4Sheet,
  type PaperRenderInput,
} from './model';

export function renderTicketPaper(input: PaperRenderInput): string {
  const p = input.paper ?? {};
  const noise = p.noise ?? {};
  const tracker = new RowTracker(input);

  const terminal =
    p.issuer ?? 'TERMINAL PORTUARIO NORTE SIMULADO S.A. · BALANZA N° 03';
  const addr =
    p.issuerAddress ??
    'Zona Operativa Portuaria s/n · balanza@terminal-norte.example';
  const ticketNo = p.number ?? `TCK-26-${input.caseId}408`;

  const blCell = tracker.claimOrNoise(
    'bl',
    /b\/l|booking|embarque/i,
    noise.bl ?? `BKG-${input.caseId}904`,
    true,
  );
  const contCell = tracker.claimOrNoise(
    'container',
    /contenedor|container/i,
    noise.container ?? `HLXU90241${input.caseId}`,
    true,
  );
  const sealCell = tracker.claimOrNoise(
    'seal',
    /precinto|seal/i,
    noise.seal ?? 'VERIFICADO EN PUERTA',
    true,
  );
  const pkgsCell = tracker.claimOrNoise(
    'pkgs',
    /bultos|cajas/i,
    noise.pkgs ?? 'FCL CERRADO',
    true,
  );
  const grossCell = tracker.claimOrNoise(
    'gross',
    /peso bruto|bruto registrado|bruto/i,
    noise.gross ?? '—',
    true,
  );
  const tareCell = tracker.claimOrNoise(
    'tare',
    /tara/i,
    noise.tare ?? '—',
    true,
  );
  const netCell = tracker.claimOrNoise(
    'net',
    /peso neto|neto/i,
    noise.net ?? '—',
    true,
  );

  const bodyHtml = `
    <header class="inv-head-v3">
      <div>
        <div class="inv-co">${esc(terminal)}</div>
        <div>${esc(addr)}</div>
      </div>
      <div style="text-align:right">
        <b class="mono" style="font-size:13px">TICKET DE BALANZA</b>
        <div class="mono">N° ${esc(ticketNo)}</div>
      </div>
    </header>

    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">CLIENTE / EXPORTADOR</span>
        <span class="ppr-v"><b>${esc(p.counterparty ?? input.client)}</b></span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">MANIFIESTO / BOOKING</span>
        <span class="ppr-v mono">${esc(noise.manifest ?? `MNF-2026-${input.caseId}11`)}</span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">B/L / REFERENCIA</span>
        ${blCell}
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">FECHA</span>
        <span class="ppr-v mono">${esc(p.date ?? noise.date ?? '10/12/2026')}</span>
      </div>

      <div class="ppr-cell">
        <span class="ppr-k">CONTENEDOR</span>
        ${contCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PRECINTO EN PUERTA</span>
        ${sealCell}
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">PLACA VEHÍCULO</span>
        <span class="ppr-v mono">${esc(noise.plate ?? 'T4M-918 / C2R-991')}</span>
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">HORA INGRESO / SALIDA</span>
        <span class="ppr-v mono">${esc(noise.timeIn ?? '14:08')} / ${esc(noise.timeOut ?? '14:21')}</span>
      </div>
    </div>

    <div class="dam-sec-bar">LECTURA CERTIFICADA DE PESAJE</div>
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

    ${tracker.flushRemaining('INCIDENCIAS Y REGISTRO DE GARITA')}
  `;

  return wrapA4Sheet({
    ariaLabel: input.title,
    docRef: `ORD-${input.caseId} · TICKET ${ticketNo}`,
    bodyHtml,
    stampText: p.stamps?.[0] ?? 'PESAJE BALANZA',
  });
}
