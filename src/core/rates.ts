import ratesFile from '../data/valuation/rates.json';
import type { TaxRatesFile } from '../data/schemas/valuation';

const RATES = ratesFile as TaxRatesFile;

export type NumberingDateInput = Date | string | number;

export interface RatesForResult {
  /** Año pedido (null si la entrada no se pudo interpretar). */
  requestedYear: number | null;
  /** Año cuyas tasas se aplican. */
  year: number;
  igv: number;
  ipm: number;
  combined: number;
  source: string;
  /**
   * false cuando el año pedido no existe en rates.json: se usa el año más
   * cercano y la interfaz debe rotularlo "PENDIENTE DE VERIFICAR".
   */
  verified: boolean;
}

/**
 * Año de una fecha de numeración. Acepta Date (componentes locales), año
 * numérico, "YYYY", "YYYY-MM", "YYYY-MM-DD" y "DD/MM/YYYY".
 */
export function yearOf(input: NumberingDateInput): number | null {
  if (input instanceof Date) {
    return Number.isNaN(input.getTime()) ? null : input.getFullYear();
  }
  if (typeof input === 'number') {
    return Number.isInteger(input) && input >= 1900 && input <= 9999
      ? input
      : null;
  }
  const s = String(input).trim();
  const iso = s.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
  if (iso) return Number(iso[1]);
  const es = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (es) return Number(es[3]);
  return null;
}

/**
 * Tasas IGV + IPM (Ley N.° 32387) según la fecha de numeración.
 * Fuente única: rates.json. Nunca inventa un año: fuera de la tabla devuelve
 * el más cercano con verified=false.
 */
export function ratesFor(
  numberingDate: NumberingDateInput,
  rates: TaxRatesFile = RATES,
): RatesForResult {
  const requested = yearOf(numberingDate);
  const years = Object.keys(rates.years)
    .map(Number)
    .sort((a, b) => a - b);

  const build = (year: number, verified: boolean): RatesForResult => {
    const r = rates.years[String(year)];
    return {
      requestedYear: requested,
      year,
      igv: r.igv,
      ipm: r.ipm,
      combined: r.combined,
      source: rates.source,
      verified,
    };
  };

  if (requested !== null && String(requested) in rates.years) {
    return build(requested, true);
  }

  const target = requested ?? new Date().getFullYear();
  const nearest = years.reduce((best, y) =>
    Math.abs(y - target) < Math.abs(best - target) ? y : best,
  );
  return build(nearest, false);
}

/** Tasas a la fecha actual. */
export function currentRates(now: Date = new Date()): RatesForResult {
  return ratesFor(now);
}

/**
 * Año que usan por defecto calculadora y herramientas. Punto único para
 * decidir (D3) si el Modo Investigación debe fijar un año en lugar de la
 * fecha actual.
 */
export function defaultTaxYear(now: Date = new Date()): number {
  return ratesFor(now).year;
}

function num(n: number): string {
  return String(n);
}

/** "IGV 15% + IPM 3%" */
export function ratesLabel(r: Pick<RatesForResult, 'igv' | 'ipm'>): string {
  return `IGV ${num(r.igv)}% + IPM ${num(r.ipm)}%`;
}

export function formatDateEs(d: Date): string {
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}/${d.getFullYear()}`;
}

/** "2026-12-10" → "10/12/2026"; "2026-12" → "12/2026"; "2026" → "2026". */
export function formatNumberingDate(value: string): string {
  const m = value.match(/^(\d{4})(?:-(\d{2})(?:-(\d{2}))?)?$/);
  if (!m) return value;
  const [, y, mo, d] = m;
  if (d) return `${d}/${mo}/${y}`;
  if (mo) return `${mo}/${y}`;
  return y;
}
