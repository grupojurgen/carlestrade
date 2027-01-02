import type { StudioFile } from '../../data/schemas/studio';
import { esc } from '../escape';
import { wrapA4Sheet } from './model';

export interface DamStageDrafts {
  s0: Record<string, string>;
  s1: Record<string, string>;
  s2: Record<string, string>;
  s3: Record<string, string>;
  s4: Record<string, string>;
  s5: Record<string, string>;
}

/**
 * Etiquetas de casillas DAM cuyo nombre exacto no estaba especificado en el
 * repositorio ni en el encargo: se rotulan con PENDIENTE DE VERIFICAR (Regla 7).
 */
export const DAM_UNVERIFIED_LABELS = {
  box1_2: '1.2 Tipo / N° Doc. Identidad [PENDIENTE DE VERIFICAR]',
  box1_3: '1.3 Dirección fiscal [PENDIENTE DE VERIFICAR]',
  box1_4: '1.4 Código / Condición [PENDIENTE DE VERIFICAR]',
  box4_1: '4.1 Cód. Depósito Temporal [PENDIENTE DE VERIFICAR]',
  box4_2: '4.2 Razón social Depósito [PENDIENTE DE VERIFICAR]',
  box4_3: '4.3 Plazo / Ubicación [PENDIENTE DE VERIFICAR]',
  box5_2: '5.2 Entidad / Medio de pago [PENDIENTE DE VERIFICAR]',
} as const;

function valOrEmpty(raw: string | undefined, mono = true): string {
  const clean = (raw ?? '').trim();
  if (!clean) return '<span class="dam-empty">(sin dato)</span>';
  return `<span class="ppr-v ${mono ? 'mono' : ''}">${esc(clean)}</span>`;
}

function parseUserNumber(raw: string | undefined): number | null {
  const clean = (raw ?? '').replace(/,/g, '').trim();
  if (!clean) return null;
  const n = Number(clean);
  return Number.isFinite(n) ? n : null;
}

/**
 * Suma estrictamente valores digitados por el usuario; si ninguno fue digitado,
 * devuelve cadena vacía (jamás autocompleta con expected).
 */
function sumUserTyped(aRaw: string | undefined, bRaw: string | undefined): string {
  const a = parseUserNumber(aRaw);
  const b = parseUserNumber(bRaw);
  if (a === null && b === null) return '';
  if (a === null || b === null) return '';
  return (Math.round((a + b) * 100) / 100).toFixed(2);
}

/**
 * Renderiza la DAM simulada (Formatos A, B y C) + hoja aparte informativa de
 * Percepción del IGV. Muestra SOLO lo que el usuario digitó y los datos
 * documentales no evaluados; casilla sin dato = casilla vacía.
 */
export function renderDamSimulationSheets(
  caseData: StudioFile['caseData'],
  drafts: DamStageDrafts,
): string {
  const { s0, s1, s2, s3, s4, s5 } = drafts;

  const fobTotal = sumUserTyped(s2.fob0, s2.fob1);
  const freightTotal = sumUserTyped(s2.freight0, s2.freight1);
  const insTotal = sumUserTyped(s2.ins0, s2.ins1);
  const vaTotal =
    sumUserTyped(s3.damVA0, s3.damVA1) || sumUserTyped(s2.va0, s2.va1);
  const adjTotal = fobTotal && freightTotal && insTotal ? '0.00' : '';

  const avTotal = sumUserTyped(s4.av0, s4.av1);
  const ipmTotal = sumUserTyped(s4.ipm0, s4.ipm1);
  const igvTotal = sumUserTyped(s4.igv0, s4.igv1);

  const channelText = (s5.channel ?? '').trim();

  const headerBand = (fmtLabel: string) => `
    <header class="dam-band">
      <div>
        <div class="dam-band-title">DECLARACIÓN ADUANERA DE MERCANCÍAS (DAM)</div>
        <div class="mono" style="font-size:9.5px;opacity:0.9">ADUANA: 118 MARÍTIMA DEL CALLAO · DESTINACIÓN: 10 · ORDEN INTERNA: ${esc(caseData.id)}</div>
      </div>
      <span class="dam-band-fmt">${esc(fmtLabel)}</span>
    </header>
    <div class="ppr-grid ppr-grid-4">
      <div class="ppr-cell">
        <span class="ppr-k">ADUANA - CÓDIGO</span>
        <span class="ppr-v mono"><b>118 · MARÍTIMA DEL CALLAO</b></span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">N° DE ORDEN</span>
        <span class="ppr-v mono">${esc(caseData.id)}</span>
      </div>
      <div class="ppr-cell">
        <span class="ppr-k">DESTINACIÓN / RÉGIMEN</span>
        ${s3.regime?.trim() ? `<span class="ppr-v mono">10 · ${esc(s3.regime)}</span>` : '<span class="ppr-v mono">10</span>'}
      </div>
      <div class="ppr-cell no-r">
        <span class="ppr-k">MODALIDAD / TIPO DESPACHO</span>
        ${valOrEmpty(s3.mode, false)}
      </div>
    </div>
  `;

  const serieBlocks = caseData.items
    .map((item, idx) => {
      const isS1 = idx === 0;
      const subp = isS1 ? s3.damCode0 || s1.codeA : s3.damCode1 || s1.codeB;
      const qty = isS1 ? s3.damQty0 || s0.qtyA : s3.damQty1 || s0.qtyB;
      const fob = isS1 ? s2.fob0 : s2.fob1;
      const flt = isS1 ? s2.freight0 : s2.freight1;
      const ins = isS1 ? s2.ins0 : s2.ins1;
      const va = isS1 ? s3.damVA0 || s2.va0 : s3.damVA1 || s2.va1;
      const adj = fob?.trim() && flt?.trim() && ins?.trim() ? '0.00' : '';
      const invWithDate = s3.invoice?.trim()
        ? `${s3.invoice.trim()} · ${caseData.date}`
        : '';

      return `
        <div class="dam-sec-bar">7. DECLARACIÓN DE MERCANCÍAS — SERIE ${idx + 1} DE ${caseData.items.length}</div>
        <div class="ppr-grid ppr-grid-4">
          <div class="ppr-cell">
            <span class="ppr-k">7.1 SERIE</span>
            <span class="ppr-v mono">${idx + 1} / ${caseData.items.length}</span>
          </div>
          <div class="ppr-cell">
            <span class="ppr-k">7.12 BULTOS (TOTAL DAM: ${esc(s3.damBoxes?.trim() || '—')})</span>
            ${isS1 ? valOrEmpty(s3.damBoxes || s0.boxes) : '<span class="dam-empty">(incluido en total)</span>'}
          </div>
          <div class="ppr-cell">
            <span class="ppr-k">7.14 PESO NETO KG</span>
            ${isS1 ? valOrEmpty(s3.damNet) : '<span class="dam-empty">(incluido en total)</span>'}
          </div>
          <div class="ppr-cell no-r">
            <span class="ppr-k">7.15 PESO BRUTO KG</span>
            ${isS1 ? valOrEmpty(s3.damGross || s0.gross) : '<span class="dam-empty">(incluido en total)</span>'}
          </div>

          <div class="ppr-cell span-2">
            <span class="ppr-k">7.19 SUBPARTIDA NACIONAL - DV</span>
            ${valOrEmpty(subp)}
          </div>
          <div class="ppr-cell">
            <span class="ppr-k">7.26 PAÍS DE ORIGEN</span>
            ${valOrEmpty(s3.origin, false)}
          </div>
          <div class="ppr-cell no-r">
            <span class="ppr-k">7.36 FACTURA Y FECHA</span>
            ${valOrEmpty(invWithDate)}
          </div>

          <div class="ppr-cell">
            <span class="ppr-k">7.30 FOB (USD)</span>
            ${valOrEmpty(fob)}
          </div>
          <div class="ppr-cell">
            <span class="ppr-k">7.31 FLETE (USD)</span>
            ${valOrEmpty(flt)}
          </div>
          <div class="ppr-cell">
            <span class="ppr-k">7.32 SEGURO (USD)</span>
            ${valOrEmpty(ins)}
          </div>
          <div class="ppr-cell no-r">
            <span class="ppr-k">7.33 AJUSTE / 7.34 VALOR ADUANA</span>
            <span class="ppr-v mono">${adj || '—'} / <b>${esc(va?.trim() || '—')}</b></span>
          </div>

          <div class="ppr-cell span-4">
            <span class="ppr-k">7.35 DESCRIPCIÓN COMERCIAL (SKU DOCUMENTAL: ${esc(item.sku)})</span>
            <div class="ppr-v">${esc(item.es)} · Cant. declarada: <span class="mono">${esc(qty?.trim() || '(sin dato)')}</span></div>
          </div>
        </div>
      `;
    })
    .join('');

  const formatoA = wrapA4Sheet({
    ariaLabel: 'DAM Simulada · Formato A',
    docRef: `${caseData.id} · DAM FORMATO A`,
    autoHeight: true,
    bodyHtml: `
      ${headerBand('FORMATO A')}

      <div class="dam-sec-bar">1. IDENTIFICACIÓN DEL IMPORTADOR &amp; 2. REGISTRO DE ADUANA</div>
      <div class="ppr-grid ppr-grid-4">
        <div class="ppr-cell span-2">
          <span class="ppr-k">1.1 IMPORTADOR / DUEÑO O CONSIGNATARIO</span>
          ${valOrEmpty(s3.buyer, false)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box1_2)}</span>
          <span class="dam-empty">—</span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">2. REGISTRO DE ADUANA (CANAL)</span>
          <span class="ppr-v mono">${channelText ? `CANAL: ${esc(channelText)}` : '(pendiente de asignación)'}</span>
        </div>
        <div class="ppr-cell span-2">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box1_3)}</span>
          <span class="dam-empty">—</span>
        </div>
        <div class="ppr-cell span-2 no-r">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box1_4)}</span>
          <span class="dam-empty">—</span>
        </div>
      </div>

      <div class="dam-sec-bar">3. TRANSPORTE · 4. ALMACÉN · 5. TRANSACCIÓN</div>
      <div class="ppr-grid ppr-grid-4">
        <div class="ppr-cell">
          <span class="ppr-k">3.1 EMPRESA TRANSPORTE</span>
          <span class="ppr-v">${esc(caseData.carrier)}</span>
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">3.2 DOC. TRANSPORTE / NAVE</span>
          ${s3.bl?.trim() ? `<span class="ppr-v mono">${esc(s3.bl)} · ${esc(caseData.ship)}</span>` : '<span class="dam-empty">(sin dato)</span>'}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">3.3 VÍA TRANSPORTE</span>
          <span class="ppr-v mono">1 · MARÍTIMO</span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">3.4 PUERTO DE DESCARGA</span>
          ${valOrEmpty(s3.port, false)}
        </div>

        <div class="ppr-cell">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box4_1)}</span>
          <span class="dam-empty">—</span>
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box4_2)}</span>
          <span class="dam-empty">—</span>
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">${esc(DAM_UNVERIFIED_LABELS.box4_3)}</span>
          <span class="dam-empty">—</span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">5.1 INCOTERM / 5.2 PAGO</span>
          <div>${valOrEmpty(s3.term)} <small class="dam-empty">(${esc(DAM_UNVERIFIED_LABELS.box5_2)})</small></div>
        </div>
      </div>

      <div class="dam-sec-bar">6. VALOR EN ADUANA CONSOLIDADO (USD)</div>
      <div class="ppr-grid ppr-grid-4">
        <div class="ppr-cell">
          <span class="ppr-k">6.1 FOB TOTAL (USD)</span>
          ${valOrEmpty(fobTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">6.2 FLETE TOTAL (USD)</span>
          ${valOrEmpty(freightTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">6.3 SEGURO (USD)</span>
          ${valOrEmpty(insTotal)}
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">6.4 AJUSTES / 6.5 VALOR ADUANA</span>
          <span class="ppr-v mono">${adjTotal || '(sin dato)'} / <b>${vaTotal || '(sin dato)'}</b></span>
        </div>
      </div>

      ${serieBlocks}
    `,
  });

  const formatoBC = wrapA4Sheet({
    ariaLabel: 'DAM Simulada · Formatos B y C',
    docRef: `${caseData.id} · DAM FORMATOS B Y C`,
    autoHeight: true,
    bodyHtml: `
      ${headerBand('FORMATOS B y C')}

      <div class="dam-sec-bar">FORMATO B · SECCIÓN 8 — DETERMINACIÓN DEL VALOR EN ADUANA (USD)</div>
      <div class="ppr-grid ppr-grid-4">
        <div class="ppr-cell">
          <span class="ppr-k">8.1 BASE (PRECIO NETO / FOB)</span>
          ${valOrEmpty(fobTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">8.2 ADICIONES (ART. 8 OMC)</span>
          ${valOrEmpty(adjTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">8.3 GASTOS DE TRANSPORTE</span>
          ${valOrEmpty(freightTotal)}
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">8.4 SEGURO / 8.5 DEDUCCIONES</span>
          <span class="ppr-v mono">${insTotal || '(sin dato)'} / —</span>
        </div>
      </div>

      <div class="dam-sec-bar">FORMATO C · SECCIÓN 3 — VALOR EN ADUANA (USD)</div>
      <div class="ppr-grid ppr-grid-4">
        <div class="ppr-cell">
          <span class="ppr-k">3.1 FOB</span>
          ${valOrEmpty(fobTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">3.2 FLETE</span>
          ${valOrEmpty(freightTotal)}
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">3.3 SEGURO</span>
          ${valOrEmpty(insTotal)}
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">3.4 AJUSTES / 3.5 VALOR ADUANA</span>
          <span class="ppr-v mono">${adjTotal || '(sin dato)'} / <b>${vaTotal || '(sin dato)'}</b></span>
        </div>
      </div>

      <div class="dam-sec-bar">FORMATO C · SECCIÓN 4 — LIQUIDACIÓN DE LA DEUDA TRIBUTARIA ADUANERA (USD)</div>
      <table class="ppr-table">
        <thead>
          <tr>
            <th style="width:16%">CASILLA</th>
            <th style="width:54%">CONCEPTO TRIBUTARIO / RECARGO</th>
            <th class="num" style="width:30%">IMPORTE DIGITADO (USD)</th>
          </tr>
        </thead>
        <tbody>
          <tr><td class="mono">4.1</td><td>Ad Valorem</td><td class="num">${valOrEmpty(avTotal)}</td></tr>
          <tr><td class="mono">4.2</td><td>Sobretasa adicional</td><td class="num"><span class="dam-empty">—</span></td></tr>
          <tr><td class="mono">4.3</td><td>Derecho específico</td><td class="num"><span class="dam-empty">—</span></td></tr>
          <tr><td class="mono">4.4</td><td>Impuesto Selectivo al Consumo (ISC)</td><td class="num"><span class="dam-empty">—</span></td></tr>
          <tr><td class="mono">4.5</td><td>Impuesto de Promoción Municipal (IPM)</td><td class="num">${valOrEmpty(ipmTotal)}</td></tr>
          <tr><td class="mono">4.6</td><td>Impuesto General a las Ventas (IGV)</td><td class="num">${valOrEmpty(igvTotal)}</td></tr>
          <tr><td class="mono">4.7</td><td>Derechos Antidumping / Compensatorios</td><td class="num"><span class="dam-empty">—</span></td></tr>
          <tr><td class="mono">4.8</td><td>Tasa por Servicio de Despacho Aduanero</td><td class="num"><span class="dam-empty">—</span></td></tr>
          <tr><td class="mono">4.9</td><td>Interés compensatorio</td><td class="num"><span class="dam-empty">—</span></td></tr>
        </tbody>
        <tfoot>
          <tr>
            <td class="mono"><b>4.13</b></td>
            <td><b>TOTAL LIQUIDACIÓN FORMATO C (USD)</b></td>
            <td class="num"><b>${valOrEmpty(s4.taxTotal)}</b></td>
          </tr>
        </tfoot>
      </table>
    `,
  });

  const percepcionDoc = wrapA4Sheet({
    ariaLabel: 'Liquidación de cobranza - percepción (informativa, no puntúa)',
    docRef: `${caseData.id} · DOC. APARTE PERCEPCIÓN IGV`,
    autoHeight: true,
    stampText: 'INFORMATIVO · NO PUNTÚA',
    bodyHtml: `
      <header class="inv-head-v2">
        <div>
          <span class="ppr-k">DOCUMENTO INDEPENDIENTE DEL FORMATO C (LEY N.° 29173)</span>
          <b style="font-size:13px">Liquidación de cobranza - percepción (informativa, no puntúa)</b>
          <div class="mono">Referencia DAM: ${esc(caseData.id)} · Importador: ${esc(s3.buyer?.trim() || '—')}</div>
        </div>
        <div class="inv-box-title">
          <span>COBRANZA</span>
          <span class="mono" style="font-size:9.5px">SIN PUNTAJE</span>
        </div>
      </header>

      <div class="ppr-grid ppr-grid-3">
        <div class="ppr-cell">
          <span class="ppr-k">BASE DE REFERENCIA</span>
          <span class="dam-empty">Valor en aduana + tributos determinados (no integra Formato C)</span>
        </div>
        <div class="ppr-cell">
          <span class="ppr-k">TASA DE PERCEPCIÓN DEL CASO</span>
          <span class="dam-empty">PENDIENTE DE DEFINIR POR CASO</span>
        </div>
        <div class="ppr-cell no-r">
          <span class="ppr-k">IMPORTE PERCEPCIÓN</span>
          <span class="ppr-v mono">—</span>
        </div>
      </div>
    `,
  });

  return `${formatoA}${formatoBC}${percepcionDoc}`;
}
