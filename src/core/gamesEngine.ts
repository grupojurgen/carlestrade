import { generateAcademyVariant } from './academyEngine';
import { bankCases } from '../data';
import type { BankCase } from '../data/schemas/bank';

export const DAY_DURATION = 1800; // 30 real min = 08:00–16:00 simulated
export const DAY_SLOT = 360; // 5 slots × 6 min real

function rng(seed: number): (a: number, b: number) => number {
  let x = (seed >>> 0) || 1;
  return (a: number, b: number) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return a + Math.floor((x / 4294967296) * (b - a + 1));
  };
}

function shuffleWith<T>(items: readonly T[], rand: (a: number, b: number) => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = rand(0, i);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function localDayString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dayHourLabel(elapsedSeconds: number): string {
  const clamped = Math.min(DAY_DURATION, Math.max(0, elapsedSeconds));
  const minutes = 480 + Math.floor((clamped * 480) / DAY_DURATION);
  const hh = String(Math.floor(minutes / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function dayDeadlineSeconds(slotIndex: number): number {
  return (slotIndex + 1) * DAY_SLOT;
}

/**
 * Selecciona 5 expedientes diarios determinísticos según fecha local YYYY-MM-DD.
 */
export function selectDailyCallaoIds(
  dateStr: string,
  cases: readonly BankCase[] = bankCases,
  count = 5,
): string[] {
  let seed = 2166136261;
  for (let i = 0; i < dateStr.length; i++) {
    seed ^= dateStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  const rand = rng(seed >>> 0);
  return shuffleWith(
    cases.map((c) => c.id),
    rand,
  ).slice(0, Math.min(count, cases.length));
}

export interface ControlCardRow {
  label: string;
  value: string;
  correctValue: string;
}

export interface ControlCard {
  ref: string;
  kind: string;
  context: string;
  rows: ControlCardRow[];
  wrongIndex: number; // -1 si todo es conforme
  explanation: string;
}

function fmtNum(n: number | string): string {
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: 2 });
}

export function buildControlDeck(seed: number, count: number): ControlCard[] {
  const rand = rng(seed);
  const deck: ControlCard[] = [];
  const getBank = (id: string) => bankCases.find((c) => c.id === id)!;
  const exp = (c: BankCase, key: string) =>
    c.fields.find((f) => f.key === key)!.expected;

  let order: number[] = [];

  for (let i = 0; i < count; i++) {
    if (i % 6 === 0) order = shuffleWith([0, 1, 2, 3, 4, 5], rand);
    const type = order[i % 6];
    const vseed = rand(1, 100000);
    const hasError = rand(0, 1) === 1;

    let ref = '';
    let kind = '';
    let context = '';
    let rawRows: { label: string; value: string; alternate: string }[] = [];
    let explanation = '';

    if (type === 0) {
      const c = getBank('03');
      const q = Number(exp(c, 'qty'));
      const g = Number(exp(c, 'gross'));
      const n = Number(exp(c, 'net'));
      ref = `ORD-${c.id}`;
      kind = 'Cantidad y pesos';
      context = `Factura: 18 docenas. Packing V2: 12 cajas × 18 unidades; neto ${fmtNum(n)} kg. B/L: ${fmtNum(g)} kg bruto.`;
      rawRows = [
        { label: 'Piezas totales', value: `${q} piezas`, alternate: `${q + 18} piezas` },
        { label: 'Peso neto', value: `${fmtNum(n)} kg`, alternate: `${fmtNum(n + 24)} kg` },
        { label: 'Peso bruto', value: `${fmtNum(g)} kg`, alternate: `${fmtNum(g - 30)} kg` },
      ];
      explanation = '18 docenas equivalen a 216 piezas; neto y bruto deben coincidir con V2 y B/L.';
    } else if (type === 1) {
      const v = generateAcademyVariant('doc', vseed);
      const q = Number(exp(v, 'qty'));
      const g = Number(exp(v, 'gross'));
      const origin = String(exp(v, 'origin'));
      ref = v.id;
      kind = 'Packing List vigente';
      context = `Embarque desde Amberes, Bélgica; fabricación en ${origin}. Packing V2 sustituye V1 con ${q} piezas y ${fmtNum(g)} kg brutos.`;
      rawRows = [
        { label: 'Cantidad V2', value: `${q} piezas`, alternate: `${q - 12} piezas` },
        { label: 'Peso bruto', value: `${fmtNum(g)} kg`, alternate: `${fmtNum(g + 20)} kg` },
        { label: 'País de origen', value: origin, alternate: 'Bélgica' },
      ];
      explanation = 'El país de embarque no reemplaza al país de origen; prevalece Packing V2.';
    } else if (type === 2) {
      const v = generateAcademyVariant('inc', vseed);
      const term = v.docs[0].rows.find((r) => r[0] === 'Incoterm 2020')?.[1] ?? 'FCA';
      const flete = String(exp(v, 'flete'));
      const seg = String(exp(v, 'seg'));
      const risk = String(exp(v, 'risk'));
      ref = v.id;
      kind = 'Incoterms® 2020';
      context = `Contrato pactado bajo ${term}. Obligaciones estándar ICC 2020 sin modificaciones.`;
      rawRows = [
        { label: 'Flete principal', value: flete, alternate: flete === 'Vendedor' ? 'Comprador' : 'Vendedor' },
        { label: 'Seguro obligatorio', value: seg, alternate: seg === 'Cláusula A' ? 'Cláusula C' : 'Cláusula A' },
        { label: 'Transmisión riesgo', value: risk, alternate: risk.includes('destino') ? 'A bordo del buque en origen' : 'Mercancía descargada en destino' },
      ];
      explanation = `Bajo ${term} deben corresponder flete, seguro obligatorio y punto exacto de riesgo.`;
    } else if (type === 3) {
      const v = generateAcademyVariant('tax', vseed);
      const year = vseed % 2 ? 2026 : 2027;
      const base = Number(exp(v, 'base'));
      const igv = Number(exp(v, 'igv'));
      const ipm = Number(exp(v, 'ipm'));
      ref = v.id;
      kind = 'Tasas por periodo';
      context = `Numeración 10/12/${year} (Ley 32387). Base imponible IGV/IPM: USD ${fmtNum(base)}.`;
      rawRows = [
        { label: `IGV ${year}`, value: `USD ${fmtNum(igv)}`, alternate: `USD ${fmtNum(Math.round(base * 0.16 * 100) / 100)}` },
        { label: `IPM ${year}`, value: `USD ${fmtNum(ipm)}`, alternate: `USD ${fmtNum(Math.round(base * 0.02 * 100) / 100)}` },
        { label: 'Base IGV/IPM', value: `USD ${fmtNum(base)}`, alternate: `USD ${fmtNum(base - 300)}` },
      ];
      explanation = `En ${year} la composición IGV/IPM cambia según Ley 32387 (2026: 15.5%/2.5%; 2027: 15%/3%).`;
    } else if (type === 4) {
      const c = getBank('09');
      const g = Number(exp(c, 'gross'));
      const n = Number(exp(c, 'net'));
      ref = `ORD-${c.id}`;
      kind = 'Peso de embarque';
      context = `Packing List V2: 480 cajas × 20 kg netos + 1.2 kg embalaje/caja + 10 pallets × 25 kg.`;
      rawRows = [
        { label: 'Peso neto', value: `${fmtNum(n)} kg`, alternate: `${fmtNum(n + 250)} kg` },
        { label: 'Peso bruto carga', value: `${fmtNum(g)} kg`, alternate: `${fmtNum(g - 250)} kg` },
        { label: 'Cajas totales', value: '480 cajas', alternate: '460 cajas' },
      ];
      explanation = 'Peso bruto = 9,600 neto + 576 cajas + 250 pallets = 10,426 kg.';
    } else {
      const v = generateAcademyVariant('val', vseed);
      const fob = Number(exp(v, 'fob'));
      const fr = Number(exp(v, 'freight'));
      const va = Number(exp(v, 'va'));
      ref = v.id;
      kind = 'Valoración OMC';
      context = `Valor de transacción: FOB USD ${fmtNum(fob)}, flete USD ${fmtNum(fr)}, seguro y ajustes según anexo. VA esperado: USD ${fmtNum(va)}.`;
      rawRows = [
        { label: 'FOB comercial', value: `USD ${fmtNum(fob)}`, alternate: `USD ${fmtNum(fob + fr)}` },
        { label: 'Flete internacional', value: `USD ${fmtNum(fr)}`, alternate: `USD ${fmtNum(fr + 200)}` },
        { label: 'Valor en aduana', value: `USD ${fmtNum(va)}`, alternate: `USD ${fmtNum(va + fr)}` },
      ];
      explanation = 'Evitar duplicar flete o incluir transporte posterior en el valor en aduana.';
    }

    const shuffled = shuffleWith(rawRows, rand);
    const wrongIndex = hasError ? rand(0, shuffled.length - 1) : -1;
    const rows: ControlCardRow[] = shuffled.map((r, idx) => ({
      label: r.label,
      value: idx === wrongIndex ? r.alternate : r.value,
      correctValue: r.value,
    }));

    deck.push({
      ref,
      kind,
      context,
      rows,
      wrongIndex,
      explanation:
        wrongIndex >= 0
          ? `${explanation} Dato observado: ${rows[wrongIndex].label} (correcto: ${rows[wrongIndex].correctValue}).`
          : `${explanation} Todos los registros coinciden.`,
    });
  }

  return deck;
}

export function evaluateControlChoice(
  card: ControlCard,
  decision: 'pass' | 'observe',
  selectedRowIndex = -1,
): { correct: boolean; points: number } {
  if (decision === 'pass') {
    const ok = card.wrongIndex === -1;
    return { correct: ok, points: ok ? 10 : 0 };
  }
  const ok = card.wrongIndex >= 0 && selectedRowIndex === card.wrongIndex;
  return { correct: ok, points: ok ? 12 : 0 };
}
