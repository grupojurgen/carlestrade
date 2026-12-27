import type { BankCase, BankField } from '../data/schemas/bank';
import type { AttemptCheckRecord, AttemptRecord, WorkMode } from '../state/appState';

export function normText(value: unknown): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function equalBankField(field: BankField, rawValue: unknown): boolean {
  const str = String(rawValue ?? '').trim();
  if (field.kind === 'number') {
    const cleaned = str.replace(/,/g, '');
    return (
      cleaned !== '' &&
      Number.isFinite(Number(cleaned)) &&
      Math.abs(Number(cleaned) - Number(field.expected)) < 0.011
    );
  }
  if (field.kind === 'code') {
    return (
      str.replace(/[.\s-]/g, '') ===
      String(field.expected).replace(/[.\s-]/g, '')
    );
  }
  if (field.kind === 'rules') {
    const actualNums = (normText(str).match(/\d+/g) ?? []).sort().join(',');
    const expNums = (normText(field.expected).match(/\d+/g) ?? [])
      .sort()
      .join(',');
    return actualNums !== '' && actualNums === expNums;
  }
  return normText(str) === normText(field.expected);
}

export function requiresFieldAction(field: BankField): boolean {
  const init = String(field.initial ?? '').trim();
  return init === '' || !equalBankField(field, init);
}

export function criticalRisk(
  c: BankCase,
  checks: readonly AttemptCheckRecord[],
  action: string,
): boolean {
  if (action !== 'send') return false;
  if (c.correct === 'hold' || c.correct === 'inspect') return true;
  if (c.criticalFieldLabels && c.criticalFieldLabels.length > 0) {
    return checks.some(
      (x) => c.criticalFieldLabels!.includes(x.label) && !x.ok,
    );
  }
  return false;
}

export interface BankAuditMeta {
  auditConfirmed: boolean;
  readCount: number;
  hinted: boolean;
  helpLevel: number;
  glossaryOpened: boolean;
  seconds: number;
  mode: WorkMode;
}

export interface BankEvalOutput {
  valid: boolean;
  checks: AttemptCheckRecord[];
  changedChecks: AttemptCheckRecord[];
  preservedChecks: AttemptCheckRecord[];
  audited: boolean;
  engaged: boolean;
  accuracy: number;
  ok: boolean;
  critical: boolean;
}

export function evaluateBankCase(
  c: BankCase,
  draft: Record<string, string>,
  action: string,
  meta: BankAuditMeta,
): BankEvalOutput {
  const valid = action === c.correct;
  const checks: AttemptCheckRecord[] = c.fields.map((f) => ({
    key: f.key,
    label: f.label,
    actual: String(draft[f.key] ?? ''),
    expected: f.expected,
    ok: equalBankField(f, draft[f.key]),
    requiredAction: requiresFieldAction(f),
  }));

  const changedChecks = checks.filter((x) => x.requiredAction);
  const preservedChecks = checks.filter((x) => !x.requiredAction);
  const audited = meta.auditConfirmed && meta.readCount >= c.annexes.length;
  const engaged =
    changedChecks.some((x) => x.ok) ||
    action !== 'send' ||
    (!changedChecks.length && audited);

  const rawScore =
    (changedChecks.filter((x) => x.ok).length +
      Number(valid) -
      preservedChecks.filter((x) => !x.ok).length) /
    (changedChecks.length + 1);

  const accuracy = engaged ? Math.max(0, Math.round(100 * rawScore)) : 0;
  const ok = engaged && valid && checks.every((x) => x.ok);
  const critical = criticalRisk(c, checks, action);

  return {
    valid,
    checks,
    changedChecks,
    preservedChecks,
    audited,
    engaged,
    accuracy,
    ok,
    critical,
  };
}

export function sealOf(record: Pick<AttemptRecord, 'ok' | 'hinted' | 'glossaryOpened' | 'mode'>): string {
  if (!record.ok) return 'Requiere refuerzo';
  const assisted = record.hinted || record.glossaryOpened;
  const base = assisted ? 'Asistido' : 'Autónomo';
  const timed = record.mode === 'pro' || record.mode === 'race';
  return timed ? `${base} · Bajo plazo` : base;
}

export function selectWeeklyShift(
  cases: readonly BankCase[],
  ownHistory: readonly AttemptRecord[],
  count = 3,
): BankCase[] {
  const bestById = new Map<string, AttemptRecord>();
  for (const r of ownHistory) {
    const prev = bestById.get(r.id);
    if (!prev || (r.ok && !prev.ok) || r.accuracy > prev.accuracy) {
      bestById.set(r.id, r);
    }
  }

  const failed = cases.filter((c) => {
    const b = bestById.get(c.id);
    return b && !b.ok;
  });
  const pending = cases.filter((c) => !bestById.has(c.id));
  const rest = cases.filter((c) => bestById.get(c.id)?.ok);

  return [...failed, ...pending, ...rest].slice(0, count);
}

/**
 * Mezcla determinística de opciones select por clave (caso + campo)
 * para evitar sesgo posicional manteniendo estabilidad durante la sesión.
 */
export function shuffledOptions(
  options: readonly string[],
  seedKey: string,
): string[] {
  let h = 2166136261;
  for (let i = 0; i < seedKey.length; i++) {
    h ^= seedKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  const arr = [...options];
  for (let i = arr.length - 1; i > 0; i--) {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    const j = h % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}
