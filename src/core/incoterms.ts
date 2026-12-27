import type {
  IncotermCase,
  IncotermCode,
  IncotermRule,
} from '../data/schemas/incoterms';

export type CostOwner = 'V' | 'C' | 'P';
export type RiskState = 'V' | 'C' | 'E' | 'N';

export interface ChainSegment {
  label: string;
  cost: CostOwner;
  costLabel: string;
  risk: RiskState;
  riskLabel: string;
  isDelivery: boolean;
  customs: 'export' | 'import' | null;
}

export interface IncotermEvaluation {
  isCorrect: boolean;
  chosenCode: IncotermCode;
  correctCode: IncotermCode;
  chosenRule: IncotermRule;
  correctRule: IncotermRule;
  sameGroup: boolean;
  modeMismatch: boolean;
}

const COST_LABELS: Record<CostOwner, string> = {
  V: 'Vendedor',
  C: 'Comprador',
  P: 'Según contrato / lugar',
};

const RISK_LABELS: Record<RiskState, string> = {
  V: 'Riesgo: Vendedor',
  C: 'Riesgo: Comprador',
  E: 'Entrega / riesgo →',
  N: 'No fija entrega',
};

const DELIVERY_STAGE_BY_CODE: Partial<Record<IncotermCode, string>> = {
  FCA: 'Entrega al transportista designado',
  CPT: 'Entrega al transportista contratado',
  CIP: 'Entrega al transportista contratado',
};

const MARITIME_ONLY: ReadonlySet<IncotermCode> = new Set([
  'FAS',
  'FOB',
  'CFR',
  'CIF',
]);

export function getRuleByCode(
  rules: readonly IncotermRule[],
  code: IncotermCode,
): IncotermRule {
  const found = rules.find((r) => r.code === code);
  if (!found) {
    throw new Error(`Regla Incoterm no encontrada: ${code}`);
  }
  return found;
}

export function buildChain(rule: IncotermRule): ChainSegment[] {
  const code = rule.code;
  const names: string[] = [
    'Puesta a disposición en fábrica',
    DELIVERY_STAGE_BY_CODE[code] ?? 'Recogida / transporte en origen',
    'Despacho exportación',
    ...(code === 'FAS' ? ['Colocación al costado del buque'] : []),
    ['FOB', 'CFR', 'CIF'].includes(code)
      ? 'Carga a bordo del buque'
      : 'Carga transporte principal',
    'Flete principal',
    'Despacho de importación',
    ['DAP', 'DDP'].includes(code)
      ? 'Llegada al lugar pactado, lista para descargar'
      : 'Traslado hasta lugar convenido',
    code === 'DPU' ? 'Descarga en lugar pactado' : 'Descarga en destino',
  ];

  if (
    names.length !== rule.matrix.cost.length ||
    names.length !== rule.matrix.risk.length
  ) {
    throw new Error(
      `Longitud de matriz inconsistente para ${code}: esperados ${names.length} tramos`,
    );
  }

  return names.map((label, idx) => {
    const cost = rule.matrix.cost[idx];
    const risk = rule.matrix.risk[idx];
    const customs =
      label === 'Despacho exportación'
        ? 'export'
        : label === 'Despacho de importación'
          ? 'import'
          : null;

    return {
      label,
      cost,
      costLabel: COST_LABELS[cost],
      risk,
      riskLabel: RISK_LABELS[risk],
      isDelivery: risk === 'E',
      customs,
    };
  });
}

export function evaluateIncotermAnswer(
  item: IncotermCase,
  chosenCode: IncotermCode,
  rules: readonly IncotermRule[],
): IncotermEvaluation {
  const chosenRule = getRuleByCode(rules, chosenCode);
  const correctRule = getRuleByCode(rules, item.correctCode);
  const isMaritimeRule = MARITIME_ONLY.has(chosenCode);
  const modeMismatch = isMaritimeRule && item.route.mode !== 'maritimo';

  return {
    isCorrect: chosenCode === item.correctCode,
    chosenCode,
    correctCode: item.correctCode,
    chosenRule,
    correctRule,
    sameGroup: chosenRule.group === correctRule.group,
    modeMismatch,
  };
}

export function groupRulesByFamily(rules: readonly IncotermRule[]): {
  group: 'E' | 'F' | 'C' | 'D';
  title: string;
  subtitle: string;
  rules: IncotermRule[];
}[] {
  const defs: {
    group: 'E' | 'F' | 'C' | 'D';
    title: string;
    subtitle: string;
  }[] = [
    { group: 'E', title: 'Grupo E · Salida', subtitle: 'Entrega en instalaciones del vendedor' },
    { group: 'F', title: 'Grupo F · Sin flete principal', subtitle: 'Comprador contrata transporte principal' },
    { group: 'C', title: 'Grupo C · Flete principal pagado', subtitle: 'Vendedor paga flete, riesgo pasa en origen' },
    { group: 'D', title: 'Grupo D · Llegada', subtitle: 'Vendedor asume costos y riesgo hasta destino' },
  ];

  return defs.map((d) => ({
    ...d,
    rules: rules.filter((r) => r.group === d.group),
  }));
}
