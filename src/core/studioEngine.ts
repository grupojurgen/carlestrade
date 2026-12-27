import { equalBankField, normText } from './bankEngine';
import type { BankField } from '../data/schemas/bank';
import type { StudioField } from '../data/schemas/studio';
import type { AttemptCheckRecord } from '../state/appState';

function normStudioText(value: unknown): string {
  return normText(String(value ?? '').replace(/[.,]/g, ''));
}

export function matchStudioField(field: StudioField, rawValue: unknown): boolean {
  const kind = field.kind ?? 'text';
  if (kind === 'number' || kind === 'code') {
    const synth: BankField = {
      key: field.key,
      label: field.label,
      expected: field.expected,
      initial: '',
      kind,
    };
    return equalBankField(synth, rawValue);
  }
  if (kind === 'select') {
    return String(rawValue ?? '') === String(field.expected);
  }
  const candidates = [String(field.expected), ...(field.accept ?? [])];
  const actual = normStudioText(rawValue);
  return candidates.some((c) => normStudioText(c) === actual);
}

export function evaluateStudioFields(
  fields: readonly StudioField[],
  draft: Record<string, string>,
): {
  checks: AttemptCheckRecord[];
  allCorrect: boolean;
  accuracy: number;
} {
  const checks: AttemptCheckRecord[] = fields.map((f) => {
    const actual = String(draft[f.key] ?? '');
    return {
      key: f.key,
      label: f.label,
      actual,
      expected: f.expected,
      ok: matchStudioField(f, actual),
      requiredAction: true,
    };
  });
  const okCount = checks.filter((c) => c.ok).length;
  const accuracy = checks.length ? Math.round((okCount / checks.length) * 100) : 0;
  return {
    checks,
    allCorrect: checks.length > 0 && okCount === checks.length,
    accuracy,
  };
}

export function isStageUnlocked(
  stageIdx: number,
  completedStages: readonly number[],
  blCorrected: boolean,
  researchMode: boolean,
  recordedStageIndices: ReadonlySet<number>,
): boolean {
  if (stageIdx === 0) return true;
  if (!blCorrected) return false;
  if (researchMode) {
    return recordedStageIndices.has(stageIdx - 1);
  }
  return completedStages.includes(stageIdx - 1);
}
