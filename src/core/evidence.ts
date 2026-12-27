import { bankCases, bankMeta, studioData } from '../data';
import {
  APP_VERSION,
  INSTRUMENT_VERSION,
  ownRecords,
  type AppState,
  type AttemptRecord,
} from '../state/appState';

export interface CompetencyStat {
  group: string;
  short: string;
  n: number;
  aut: number;
  score: number | null;
  accredited: boolean;
}

export interface MeritRankInfo {
  name: string;
  bank: number;
  bankTotal: number;
  dam: number;
  damTotal: number;
  next: { name: string; minBank: number; minDam: number } | null;
}

export interface AchievementItem {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
}

export function competencyGroupOf(area: string): string {
  const found = bankMeta.groups.find((g) => g.areas.includes(area));
  return found ? found.name : 'Gestión documentaria';
}

export function isAutonomousPass(r: AttemptRecord): boolean {
  return r.ok && !r.hinted && !r.glossaryOpened;
}

export function collectEvidenceRows(state: AppState): {
  competency: string;
  evidenceKey: string;
  record: AttemptRecord;
}[] {
  const pid = state.prefs.participantId;
  const rows: { competency: string; evidenceKey: string; record: AttemptRecord }[] = [];

  // Latest bank attempt per case
  const bankLatest = new Map<string, AttemptRecord>();
  for (const r of ownRecords(state.bankHistory, pid)) {
    bankLatest.set(r.id, r);
  }
  for (const r of bankLatest.values()) {
    rows.push({
      competency: competencyGroupOf(r.area),
      evidenceKey: `bank:${r.id}`,
      record: r,
    });
  }

  // Academy autonomous demonstrate attempts (unique by route+seed)
  for (const r of ownRecords(state.academy.records, pid)) {
    if (r.stage === 'demonstrate') {
      rows.push({
        competency: competencyGroupOf(r.area),
        evidenceKey: `academy:${r.id}`,
        record: r,
      });
    }
  }

  // Studio DAM stages
  const stageGroups = [
    'Gestión documentaria',
    'Clasificación arancelaria',
    'Valoración aduanera',
    'Regímenes y control aduanero',
    'Tributación',
    'Regímenes y control aduanero',
  ];
  const stageLatest = new Map<string, AttemptRecord>();
  for (const r of ownRecords(state.studio.attempts, pid)) {
    if (r.module === 'stage') stageLatest.set(r.id, r);
  }
  for (const r of stageLatest.values()) {
    const m = r.id.match(/-stage-(\d+)$/);
    const idx = m ? Number(m[1]) - 1 : 0;
    rows.push({
      competency: stageGroups[idx] ?? 'Gestión documentaria',
      evidenceKey: `stage:${r.id}`,
      record: r,
    });
  }

  return rows;
}

export function computeCompetencyStats(state: AppState): CompetencyStat[] {
  const all = collectEvidenceRows(state).filter((x) => !x.record.researchMode);
  return bankMeta.groups.map((g) => {
    const mine = all.filter((x) => x.competency === g.name);
    const uniqueKeys = new Set(mine.map((x) => x.evidenceKey));
    const n = uniqueKeys.size;
    const autKeys = new Set(
      mine.filter((x) => isAutonomousPass(x.record)).map((x) => x.evidenceKey),
    );
    const aut = autKeys.size;
    const score = mine.length
      ? Math.round(
          mine.reduce((sum, x) => sum + x.record.accuracy, 0) / mine.length,
        )
      : null;
    return {
      group: g.name,
      short: g.short,
      n,
      aut,
      score,
      accredited: n >= 3 && aut >= 3 && (score ?? 0) >= 80,
    };
  });
}

export function computeMeritRank(state: AppState): MeritRankInfo {
  const pid = state.prefs.participantId;
  const bankPassed = new Set(
    ownRecords(state.bankHistory, pid)
      .filter((r) => !r.researchMode && isAutonomousPass(r))
      .map((r) => r.id),
  ).size;

  const damPassed = new Set(
    ownRecords(state.studio.attempts, pid)
      .filter(
        (r) => !r.researchMode && r.module === 'stage' && isAutonomousPass(r),
      )
      .map((r) => r.id),
  ).size;

  let current = bankMeta.meritRanks[0];
  let next: MeritRankInfo['next'] = null;
  for (let i = 0; i < bankMeta.meritRanks.length; i++) {
    const rank = bankMeta.meritRanks[i];
    if (bankPassed >= rank.minBank && damPassed >= rank.minDam) {
      current = rank;
      next = bankMeta.meritRanks[i + 1] ?? null;
    }
  }

  return {
    name: current.name,
    bank: bankPassed,
    bankTotal: bankCases.length,
    dam: damPassed,
    damTotal: studioData.stages.length,
    next,
  };
}

export function computeBankStreak(state: AppState): number {
  const mine = ownRecords(state.bankHistory, state.prefs.participantId).filter(
    (r) => !r.researchMode && r.isFirstAttempt,
  );
  let streak = 0;
  for (let i = mine.length - 1; i >= 0; i--) {
    if (mine[i].ok) streak++;
    else break;
  }
  return streak;
}

export function computeAchievements(state: AppState): AchievementItem[] {
  const pid = state.prefs.participantId;
  const mine = ownRecords(state.bankHistory, pid).filter((r) => !r.researchMode);
  const distinctIds = new Set(mine.map((r) => r.id));
  const passedIds = new Set(mine.filter((r) => r.ok).map((r) => r.id));
  const noHintIds = new Set(
    mine.filter((r) => r.ok && !r.hinted).map((r) => r.id),
  );
  const byId = new Map(bankCases.map((c) => [c.id, c]));

  const hasAdvanced = mine.some(
    (r) => r.ok && !r.hinted && byId.get(r.id)?.difficulty === 'Avanzado',
  );
  const hasExpert = mine.some(
    (r) => r.ok && !r.hinted && byId.get(r.id)?.difficulty === 'Experto',
  );
  const damComplete =
    state.studio.blCorrected &&
    studioData.stages.every((_, i) => state.studio.completedStages.includes(i));

  return [
    {
      id: 'first',
      title: 'Primer expediente conforme',
      description: 'Resuelve un expediente del banco sin diferencias.',
      unlocked: passedIds.size >= 1,
    },
    {
      id: 'three',
      title: 'Tres operaciones conformes',
      description: 'Acumula 3 expedientes distintos conformes.',
      unlocked: passedIds.size >= 3,
    },
    {
      id: 'half',
      title: 'Mitad del banco evaluada',
      description: `Evalúa al menos ${Math.ceil(bankCases.length / 2)} de los ${bankCases.length} expedientes.`,
      unlocked: distinctIds.size >= Math.ceil(bankCases.length / 2),
    },
    {
      id: 'all',
      title: 'Banco completo evaluado',
      description: `Evalúa los ${bankCases.length} expedientes de la biblioteca.`,
      unlocked: distinctIds.size >= bankCases.length,
    },
    {
      id: 'nohint',
      title: 'Criterio propio',
      description: '5 expedientes distintos conformes sin consultar pistas.',
      unlocked: noHintIds.size >= 5,
    },
    {
      id: 'adv',
      title: 'Precisión avanzada',
      description: 'Una orden de nivel Avanzado conforme sin pista.',
      unlocked: hasAdvanced,
    },
    {
      id: 'exp',
      title: 'Control de crisis (Experto)',
      description: 'Un expediente de nivel Experto conforme sin pista.',
      unlocked: hasExpert,
    },
    {
      id: 'dam',
      title: 'Operación integral DAM',
      description: 'Completa las 6 etapas de IMP-2026-001 con B/L corregido.',
      unlocked: damComplete,
    },
  ];
}

function csvQuote(value: unknown): string {
  const s = String(value ?? '').replace(/^[=+@-](?=\D)/, "'$&");
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildItemsCsv(state: AppState): string {
  const headers = [
    'participantId',
    'attemptId',
    'date',
    'appVersion',
    'module',
    'caseId',
    'isFirstAttempt',
    'mode',
    'fieldKey',
    'actual',
    'expected',
    'ok',
    'accuracy',
    'seconds',
    'hinted',
    'glossaryOpened',
    'researchMode',
    'afterSolution',
    'requiredAction',
    'helpLevel',
    'read',
    'totalAnnex',
    'critical',
    'instrumentVersion',
    'seed',
  ];

  const allRecords: AttemptRecord[] = [
    ...state.bankHistory,
    ...state.academy.records,
    ...state.studio.attempts,
  ];

  const lines: string[] = [headers.join(',')];

  for (const r of allRecords) {
    const checks =
      r.checks.length > 0
        ? r.checks
        : [
            {
              key: '_overall',
              label: r.title,
              actual: r.action,
              expected: r.valid ? r.action : 'other',
              ok: r.ok,
              requiredAction: true,
            },
          ];

    for (const ch of checks) {
      const row = [
        r.participantId,
        r.attemptId,
        r.date,
        r.appVersion,
        r.module,
        r.id,
        r.isFirstAttempt,
        r.mode,
        ch.key,
        ch.actual,
        ch.expected,
        ch.ok,
        r.accuracy,
        r.seconds,
        r.hinted,
        r.glossaryOpened,
        r.researchMode,
        r.afterSolution,
        ch.requiredAction,
        r.helpLevel,
        r.read,
        r.totalAnnex,
        r.critical,
        r.instrumentVersion,
        r.seed ?? '',
      ];
      lines.push(row.map(csvQuote).join(','));
    }
  }

  return lines.join('\n');
}

export function buildBackupJson(state: AppState): string {
  return JSON.stringify(
    {
      appVersion: APP_VERSION,
      instrumentVersion: INSTRUMENT_VERSION,
      exportedAt: new Date().toISOString(),
      state,
    },
    null,
    2,
  );
}
