import type {
  TaxRatesFile,
  ValuationExercise,
  ValuationStep,
} from '../data/schemas/valuation';

export interface ValuationCalcInput {
  fob: number;
  freight: number;
  insurance: number;
  adjustments?: number;
  adValoremRate: number;
  iscRate?: number;
  antidumping?: number;
  taxYear: number;
  perceptionRate?: number;
  sunatRounding?: boolean;
  roundPerceptionToInt?: boolean;
}

export interface CascadeLine {
  key: string;
  label: string;
  formula: string;
  amount: number;
  exactAmount: number;
  highlight?: 'subtotal' | 'total';
  note?: string;
}

export interface ValuationBreakdown {
  taxYear: number;
  igvRate: number;
  ipmRate: number;
  cif: number;
  adValoremExact: number;
  adValorem: number;
  iscBase: number;
  iscExact: number;
  isc: number;
  igvIpmBase: number;
  igvExact: number;
  igv: number;
  ipmExact: number;
  ipm: number;
  totalTaxes: number;
  antidumping: number;
  perceptionBase: number;
  perceptionExact: number;
  perception: number;
  totalDisbursement: number;
  cascade: CascadeLine[];
}

export interface StepCheckResult {
  key: string;
  label: string;
  kind: ValuationStep['kind'];
  actual: string;
  expected: number | string;
  ok: boolean;
  delta: number | null;
  formula: string;
  explanation: string;
}

export interface ExerciseEvaluation {
  steps: StepCheckResult[];
  correctCount: number;
  totalCount: number;
  accuracy: number;
  allCorrect: boolean;
  firstErrorIndex: number;
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * Redondeo SUNAT RECA-PG.03 v3 por cada tributo:
 * desde 0.50 sube al entero superior; por debajo se suprime.
 */
export function roundSunatInt(value: number): number {
  if (value <= 0) return 0;
  return Math.floor(value + 0.5 + 1e-9);
}

export function formatUsd(value: number, decimals = 2): string {
  return `USD ${value.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function clampNonNegative(n: number): number {
  return Number.isFinite(n) && n > 0 ? n : 0;
}

export function calculateCustomsTaxes(
  raw: ValuationCalcInput,
  rates: TaxRatesFile,
): ValuationBreakdown {
  const yearEntry =
    rates.years[String(raw.taxYear)] ?? rates.years[String(rates.defaultYear)];
  const taxYear =
    String(raw.taxYear) in rates.years ? raw.taxYear : rates.defaultYear;

  const fob = clampNonNegative(raw.fob);
  const freight = clampNonNegative(raw.freight);
  const insurance = clampNonNegative(raw.insurance);
  const adjustments = clampNonNegative(raw.adjustments ?? 0);
  const adValoremRate = clampNonNegative(raw.adValoremRate);
  const iscRate = clampNonNegative(raw.iscRate ?? 0);
  const antidumping = clampNonNegative(raw.antidumping ?? 0);
  const perceptionRate = clampNonNegative(raw.perceptionRate ?? 0);
  const sunatRounding = Boolean(raw.sunatRounding);
  const roundPerceptionToInt = Boolean(raw.roundPerceptionToInt);

  const roundTax = (v: number) => (sunatRounding ? roundSunatInt(v) : round2(v));

  const cif = round2(fob + freight + insurance + adjustments);

  // Bases sin redondeos intermedios (criterio RECA-PG.03)
  const adValoremExact = cif * (adValoremRate / 100);
  const adValorem = roundTax(adValoremExact);

  const iscBase = cif + adValoremExact;
  const iscExact = iscBase * (iscRate / 100);
  const isc = roundTax(iscExact);

  const igvIpmBase = iscBase + iscExact;
  const igvExact = igvIpmBase * (yearEntry.igv / 100);
  const ipmExact = igvIpmBase * (yearEntry.ipm / 100);
  const igv = roundTax(igvExact);
  const ipm = roundTax(ipmExact);

  const totalTaxes = round2(adValorem + isc + igv + ipm);

  // Percepción: valor en aduana + tributos determinados + antidumping
  const perceptionBase = round2(cif + totalTaxes + antidumping);
  const perceptionExact = perceptionBase * (perceptionRate / 100);
  const perception = roundPerceptionToInt
    ? roundSunatInt(perceptionExact)
    : round2(perceptionExact);

  const totalDisbursement = round2(totalTaxes + antidumping + perception);

  const cascade: CascadeLine[] = [
    {
      key: 'cif',
      label: 'Valor en aduana (CIF + ajustes)',
      formula:
        adjustments > 0
          ? `${fob.toLocaleString('en-US')} + ${freight.toLocaleString('en-US')} + ${insurance.toLocaleString('en-US')} + ${adjustments.toLocaleString('en-US')}`
          : `${fob.toLocaleString('en-US')} + ${freight.toLocaleString('en-US')} + ${insurance.toLocaleString('en-US')}`,
      amount: cif,
      exactAmount: cif,
      highlight: 'subtotal',
    },
    {
      key: 'ad_valorem',
      label: `Ad Valorem (${adValoremRate}%)`,
      formula: `${cif.toLocaleString('en-US')} × ${adValoremRate}%`,
      amount: adValorem,
      exactAmount: adValoremExact,
      note: sunatRounding ? 'Redondeado a entero por tributo' : undefined,
    },
  ];

  if (iscRate > 0) {
    cascade.push({
      key: 'isc',
      label: `ISC al valor (${iscRate}%)`,
      formula: `${round2(iscBase).toLocaleString('en-US')} × ${iscRate}%`,
      amount: isc,
      exactAmount: iscExact,
      note: 'Base ISC = CIF + Ad Valorem',
    });
  }

  cascade.push(
    {
      key: 'igv',
      label: `IGV ${taxYear} (${yearEntry.igv}%)`,
      formula: `${round2(igvIpmBase).toLocaleString('en-US')} × ${yearEntry.igv}%`,
      amount: igv,
      exactAmount: igvExact,
      note: 'Base IGV/IPM = CIF + Ad Valorem' + (iscRate > 0 ? ' + ISC' : ''),
    },
    {
      key: 'ipm',
      label: `IPM ${taxYear} (${yearEntry.ipm}%)`,
      formula: `${round2(igvIpmBase).toLocaleString('en-US')} × ${yearEntry.ipm}%`,
      amount: ipm,
      exactAmount: ipmExact,
    },
    {
      key: 'total_taxes',
      label: 'Total deuda tributaria aduanera',
      formula:
        iscRate > 0 ? 'A/V + ISC + IGV + IPM' : 'A/V + IGV + IPM',
      amount: totalTaxes,
      exactAmount: totalTaxes,
      highlight: 'subtotal',
    },
  );

  if (antidumping > 0) {
    cascade.push({
      key: 'antidumping',
      label: 'Derechos antidumping (recargo)',
      formula: 'Importe directo (no integra base IGV/ISC)',
      amount: antidumping,
      exactAmount: antidumping,
      note: 'Sí integra la base de la percepción del IGV',
    });
  }

  if (perceptionRate > 0) {
    cascade.push({
      key: 'perception',
      label: `Percepción del IGV (${perceptionRate}%)`,
      formula: `${perceptionBase.toLocaleString('en-US')} × ${perceptionRate}%`,
      amount: perception,
      exactAmount: perceptionExact,
      note: 'Pago anticipado recuperable; no es costo de inventario',
    });
  }

  cascade.push({
    key: 'total_disbursement',
    label: 'Desembolso aduanero total',
    formula: [
      'Tributos',
      antidumping > 0 ? 'Antidumping' : null,
      perceptionRate > 0 ? 'Percepción' : null,
    ]
      .filter(Boolean)
      .join(' + '),
    amount: totalDisbursement,
    exactAmount: totalDisbursement,
    highlight: 'total',
  });

  return {
    taxYear,
    igvRate: yearEntry.igv,
    ipmRate: yearEntry.ipm,
    cif,
    adValoremExact,
    adValorem,
    iscBase,
    iscExact,
    isc,
    igvIpmBase,
    igvExact,
    igv,
    ipmExact,
    ipm,
    totalTaxes,
    antidumping,
    perceptionBase,
    perceptionExact,
    perception,
    totalDisbursement,
    cascade,
  };
}

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function evaluateValuationExercise(
  exercise: ValuationExercise,
  draft: Record<string, string>,
): ExerciseEvaluation {
  const steps: StepCheckResult[] = exercise.steps.map((step) => {
    const raw = String(draft[step.key] ?? '').trim();
    if (step.kind === 'number') {
      const cleaned = raw.replace(/,/g, '');
      const parsed = cleaned === '' ? Number.NaN : Number(cleaned);
      const expectedNum = Number(step.expected);
      const ok =
        Number.isFinite(parsed) && Math.abs(parsed - expectedNum) < 0.011;
      const delta = Number.isFinite(parsed) ? round2(parsed - expectedNum) : null;
      return {
        key: step.key,
        label: step.label,
        kind: step.kind,
        actual: raw,
        expected: expectedNum,
        ok,
        delta,
        formula: step.formula,
        explanation: step.explanation,
      };
    }

    const expectedStr = String(step.expected);
    const ok = normalizeText(raw) === normalizeText(expectedStr);
    return {
      key: step.key,
      label: step.label,
      kind: step.kind,
      actual: raw,
      expected: expectedStr,
      ok,
      delta: null,
      formula: step.formula,
      explanation: step.explanation,
    };
  });

  const correctCount = steps.filter((s) => s.ok).length;
  const totalCount = steps.length;
  const accuracy = totalCount ? Math.round((correctCount / totalCount) * 100) : 0;
  const firstErrorIndex = steps.findIndex((s) => !s.ok);

  return {
    steps,
    correctCount,
    totalCount,
    accuracy,
    allCorrect: correctCount === totalCount,
    firstErrorIndex,
  };
}
