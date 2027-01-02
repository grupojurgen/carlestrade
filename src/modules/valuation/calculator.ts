import {
  calculateCustomsTaxes,
  formatUsd,
  type ValuationBreakdown,
  type ValuationCalcInput,
} from '../../core/valuation';
import { defaultTaxYear, ratesFor } from '../../core/rates';
import { taxRates } from '../../data';
import { esc } from '../../ui/escape';

/** Valores de partida; el año de numeración es el de la fecha actual. */
function defaultCalc(): ValuationCalcInput {
  return {
    fob: 20000,
    freight: 1400,
    insurance: 100,
    adjustments: 0,
    adValoremRate: 6,
    iscRate: 0,
    antidumping: 0,
    taxYear: defaultTaxYear(),
    perceptionRate: 3.5,
    sunatRounding: true,
    roundPerceptionToInt: false,
  };
}

const PRESETS: Record<string, ValuationCalcInput> = {
  reca: {
    fob: 18764.35,
    freight: 1342.8,
    insurance: 96.17,
    adjustments: 0,
    adValoremRate: 11,
    iscRate: 0,
    antidumping: 0,
    taxYear: 2026,
    perceptionRate: 3.5,
    sunatRounding: true,
    roundPerceptionToInt: false,
  },
  garantia: {
    fob: 40000,
    freight: 3200,
    insurance: 300,
    adjustments: 0,
    adValoremRate: 6,
    iscRate: 20,
    antidumping: 5000,
    taxYear: 2026,
    perceptionRate: 10,
    sunatRounding: true,
    roundPerceptionToInt: true,
  },
};

let calcState: ValuationCalcInput = defaultCalc();

export function renderCascadeBody(res: ValuationBreakdown): string {
  const showExactDiff = (amount: number, exact: number) =>
    Math.abs(amount - exact) >= 0.005
      ? `<span class="val-exact mono">Exacto: ${formatUsd(exact)}</span>`
      : '';

  return `
    <div class="val-calc-summary">
      <div class="val-kpi">
        <small>Valor en aduana (CIF)</small>
        <b class="mono">${formatUsd(res.cif)}</b>
      </div>
      <div class="val-kpi">
        <small>Tributos aduaneros</small>
        <b class="mono">${formatUsd(res.totalTaxes)}</b>
      </div>
      <div class="val-kpi accent">
        <small>Desembolso total</small>
        <b class="mono">${formatUsd(res.totalDisbursement)}</b>
      </div>
    </div>

    <div class="val-cascade" role="list" aria-label="Desglose en cascada">
      ${res.cascade
        .map(
          (line) => `
        <div class="val-cascade-row ${line.highlight ?? ''}" role="listitem">
          <div class="val-cascade-info">
            <b>${esc(line.label)}</b>
            <span class="mono val-formula">${esc(line.formula)}</span>
            ${line.note ? `<small class="muted">${esc(line.note)}</small>` : ''}
          </div>
          <div class="val-cascade-amt">
            <b class="mono">${formatUsd(line.amount)}</b>
            ${showExactDiff(line.amount, line.exactAmount)}
          </div>
        </div>
      `,
        )
        .join('')}
    </div>

    <p class="muted val-footnote">
      Tasas ${res.taxYear}: IGV ${res.igvRate}% + IPM ${res.ipmRate}% (${esc(taxRates.source)}).
    </p>
  `;
}

export function renderValuationCalculator(): string {
  const res = calculateCustomsTaxes(calcState, taxRates);
  const years = Object.keys(taxRates.years).map(Number).sort();
  const today = ratesFor(new Date());

  return `
    <section class="card val-presets">
      <div class="row between">
        <div>
          <div class="kicker">Calculadora libre · Perú</div>
          <h2>Liquidación paso a paso de CIF, tributos y percepción</h2>
        </div>
        <div class="row">
          <button type="button" class="pill-btn" data-val-preset="reca">Ej. RECA-PG.03 (7,185.18)</button>
          <button type="button" class="pill-btn" data-val-preset="garantia">Ej. ISC + Antidumping (33,820)</button>
          <button type="button" class="pill-btn" data-val-preset="default">Restablecer</button>
        </div>
      </div>
    </section>

    <div class="val-split">
      <section class="card">
        <h3>Datos de la operación</h3>
        <div class="val-form-grid">
          <label class="field">
            <span>Valor FOB (USD)</span>
            <input type="number" step="any" min="0" inputmode="decimal" data-val-calc="fob" value="${calcState.fob}" />
          </label>
          <label class="field">
            <span>Flete internacional (USD)</span>
            <input type="number" step="any" min="0" inputmode="decimal" data-val-calc="freight" value="${calcState.freight}" />
          </label>
          <label class="field">
            <span>Seguro internacional (USD)</span>
            <input type="number" step="any" min="0" inputmode="decimal" data-val-calc="insurance" value="${calcState.insurance}" />
          </label>
          <label class="field">
            <span>Ajustes Art. 8 OMC (USD)</span>
            <input type="number" step="any" min="0" inputmode="decimal" data-val-calc="adjustments" value="${calcState.adjustments ?? 0}" />
          </label>
        </div>

        <hr class="val-sep" />

        <h3>Parámetros tributarios</h3>
        <div class="val-form-grid">
          <label class="field">
            <span>Año de numeración</span>
            <select data-val-calc="taxYear">
              ${years
                .map((y) => {
                  const r = taxRates.years[String(y)];
                  return `<option value="${y}" ${calcState.taxYear === y ? 'selected' : ''}>${y} (IGV ${r.igv}% + IPM ${r.ipm}%)${today.verified && today.year === y ? ' · vigente hoy' : ''}</option>`;
                })
                .join('')}
            </select>
          </label>
          <label class="field">
            <span>Ad Valorem (%)</span>
            <input type="number" step="any" min="0" max="100" inputmode="decimal" data-val-calc="adValoremRate" value="${calcState.adValoremRate}" />
          </label>
          <label class="field">
            <span>ISC al valor (%)</span>
            <input type="number" step="any" min="0" max="200" inputmode="decimal" data-val-calc="iscRate" value="${calcState.iscRate ?? 0}" />
          </label>
          <label class="field">
            <span>Antidumping (USD)</span>
            <input type="number" step="any" min="0" inputmode="decimal" data-val-calc="antidumping" value="${calcState.antidumping ?? 0}" />
          </label>
          <label class="field">
            <span>Percepción del IGV (%)</span>
            <select data-val-calc="perceptionRate">
              ${[
                [0, '0% · Exonerado / no aplica'],
                [3.5, '3.5% · Importador habitual'],
                [5, '5% · Bienes usados'],
                [10, '10% · Primera importación / riesgo'],
              ]
                .map(
                  ([rate, label]) =>
                    `<option value="${rate}" ${Number(calcState.perceptionRate) === Number(rate) ? 'selected' : ''}>${label}</option>`,
                )
                .join('')}
            </select>
          </label>
        </div>

        <div class="val-toggles">
          <label class="check-row">
            <input type="checkbox" data-val-calc="sunatRounding" ${calcState.sunatRounding ? 'checked' : ''} />
            <span>Redondeo SUNAT por tributo a entero (RECA-PG.03 v3)</span>
          </label>
          <label class="check-row">
            <input type="checkbox" data-val-calc="roundPerceptionToInt" ${calcState.roundPerceptionToInt ? 'checked' : ''} />
            <span>Redondear también la percepción a entero USD</span>
          </label>
        </div>
      </section>

      <section class="card" id="val-calc-output" aria-live="polite">
        ${renderCascadeBody(res)}
      </section>
    </div>
  `;
}

export function handleCalculatorInput(target: HTMLElement): boolean {
  const key = target.dataset.valCalc as keyof ValuationCalcInput | undefined;
  if (!key) return false;

  if (target instanceof HTMLInputElement && target.type === 'checkbox') {
    if (key === 'sunatRounding') calcState.sunatRounding = target.checked;
    if (key === 'roundPerceptionToInt') {
      calcState.roundPerceptionToInt = target.checked;
    }
  } else if (
    target instanceof HTMLInputElement ||
    target instanceof HTMLSelectElement
  ) {
    const num = Number(target.value);
    const val = Number.isFinite(num) ? num : 0;
    if (key === 'fob') calcState.fob = val;
    else if (key === 'freight') calcState.freight = val;
    else if (key === 'insurance') calcState.insurance = val;
    else if (key === 'adjustments') calcState.adjustments = val;
    else if (key === 'adValoremRate') calcState.adValoremRate = val;
    else if (key === 'iscRate') calcState.iscRate = val;
    else if (key === 'antidumping') calcState.antidumping = val;
    else if (key === 'taxYear') calcState.taxYear = val;
    else if (key === 'perceptionRate') calcState.perceptionRate = val;
  }

  const out = document.getElementById('val-calc-output');
  if (out) {
    out.innerHTML = renderCascadeBody(calculateCustomsTaxes(calcState, taxRates));
  }
  return true;
}

export function applyCalculatorPreset(
  presetKey: string,
  rerender: () => void,
): boolean {
  const preset = presetKey === 'default' ? defaultCalc() : PRESETS[presetKey];
  if (!preset) return false;
  calcState = { ...preset };
  rerender();
  return true;
}
