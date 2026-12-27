import type {
  ClearanceOption,
  ClearanceScenario,
  ClearanceStep,
} from '../data/schemas/clearance';

export type ClearanceVerdict = 'approved' | 'observed' | 'critical';

export interface StepDecisionResult {
  stepIndex: number;
  stage: ClearanceStep['stage'];
  stageLabel: string;
  chosen: ClearanceOption;
  best: ClearanceOption;
  pointsEarned: number;
  maxPoints: number;
  isBest: boolean;
  isCritical: boolean;
}

export interface ClearanceSummary {
  scenarioId: string;
  steps: StepDecisionResult[];
  totalPoints: number;
  maxPoints: number;
  percentage: number;
  bestCount: number;
  totalSteps: number;
  criticalCount: number;
  verdict: ClearanceVerdict;
  passed: boolean;
}

export function getStepMaxPoints(step: ClearanceStep): number {
  return step.options.reduce((max, opt) => Math.max(max, opt.points), 0);
}

export function getScenarioMaxPoints(scenario: ClearanceScenario): number {
  return scenario.steps.reduce((sum, step) => sum + getStepMaxPoints(step), 0);
}

export function evaluateStepDecision(
  step: ClearanceStep,
  stepIndex: number,
  chosenOptionId: string,
): StepDecisionResult {
  const chosen = step.options.find((o) => o.id === chosenOptionId);
  if (!chosen) {
    throw new Error(
      `Opción no encontrada (${chosenOptionId}) en paso ${stepIndex}`,
    );
  }
  const best = step.options.find((o) => o.isBest) ?? step.options[0];
  const maxPoints = getStepMaxPoints(step);

  return {
    stepIndex,
    stage: step.stage,
    stageLabel: step.stageLabel,
    chosen,
    best,
    pointsEarned: chosen.points,
    maxPoints,
    isBest: chosen.isBest,
    isCritical: Boolean(chosen.critical),
  };
}

export function evaluateClearanceScenario(
  scenario: ClearanceScenario,
  chosenOptionIds: readonly string[],
): ClearanceSummary {
  if (chosenOptionIds.length !== scenario.steps.length) {
    throw new Error(
      `Se esperaban ${scenario.steps.length} decisiones para ${scenario.id}, se recibieron ${chosenOptionIds.length}`,
    );
  }

  const steps = scenario.steps.map((step, idx) =>
    evaluateStepDecision(step, idx, chosenOptionIds[idx]),
  );

  const totalPoints = steps.reduce((sum, s) => sum + s.pointsEarned, 0);
  const maxPoints = steps.reduce((sum, s) => sum + s.maxPoints, 0);
  const percentage =
    maxPoints > 0 ? Math.round((totalPoints / maxPoints) * 100) : 0;
  const bestCount = steps.filter((s) => s.isBest).length;
  const criticalCount = steps.filter((s) => s.isCritical).length;

  let verdict: ClearanceVerdict = 'observed';
  if (criticalCount > 0) {
    verdict = 'critical';
  } else if (bestCount === steps.length) {
    verdict = 'approved';
  }

  return {
    scenarioId: scenario.id,
    steps,
    totalPoints,
    maxPoints,
    percentage,
    bestCount,
    totalSteps: steps.length,
    criticalCount,
    verdict,
    passed: verdict === 'approved',
  };
}
