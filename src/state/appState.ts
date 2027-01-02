import { canPerform, type Capability } from '../core/permissions';
import { RESEARCH_USES_LEGACY_STIMULI } from '../core/stimuliConfig';
import type { GlossaryTerm } from '../data/schemas/glossary';
import type { StorageLike } from './storage';
export type { StorageLike };

export function resolveInstrumentVersion(
  researchUsesLegacy: boolean = RESEARCH_USES_LEGACY_STIMULI,
): string {
  return researchUsesLegacy ? '2.0.0' : '2.1.0';
}

export const APP_VERSION = '2.1.0';
export const INSTRUMENT_VERSION = resolveInstrumentVersion();
export const APP_STATE_KEY = 'carlestrade-v2-state';
export const EDU_SCHEMA = 3;

export type WorkMode = 'learn' | 'pro' | 'race';

export interface UserPrefs {
  name: string;
  participantId: string;
  researchMode: boolean;
  workMode: WorkMode;
  audioEnabled: boolean;
  sidebarCollapsed: boolean;
}

export interface AttemptCheckRecord {
  key: string;
  label: string;
  actual: string;
  expected: string | number;
  ok: boolean;
  requiredAction: boolean;
}

export interface AttemptRecord {
  attemptId: string;
  date: string;
  appVersion: string;
  instrumentVersion: string;
  participantId: string;
  researchMode: boolean;
  module: 'bank' | 'academy' | 'stage' | 'work';
  id: string;
  area: string;
  title: string;
  mode: WorkMode | 'guided' | 'demonstrate';
  seconds: number;
  read: number;
  totalAnnex: number;
  hinted: boolean;
  helpLevel: number;
  glossaryOpened: boolean;
  auditConfirmed: boolean;
  engaged: boolean;
  accuracy: number;
  ok: boolean;
  valid: boolean;
  action: string;
  critical: boolean;
  isFirstAttempt: boolean;
  afterSolution: boolean;
  checks: AttemptCheckRecord[];
  route?: string;
  seed?: number;
  pattern?: string;
  stage?: 'practice' | 'demonstrate';
  firstSeed?: boolean;
  firstPattern?: boolean;
  reviewStatus?: string;
}

export interface AcademyState {
  schemaVersion: number;
  profile: string;
  diagnostic: {
    profile: string;
    goal: string;
    completedAt: string;
  } | null;
  lessons: Record<string, boolean>;
  demos: Record<string, boolean>;
  records: AttemptRecord[];
  seq: number;
}

export interface StudioState {
  stageDrafts: Record<string, Record<string, string>>;
  workDrafts: Record<string, Record<string, string>>;
  blCorrected: boolean;
  completedStages: number[];
  completedWork: number[];
  attempts: AttemptRecord[];
}

export interface CallaoDayState {
  date: string;
  caseIds: string[];
  started: number | null;
  closed: boolean;
  records: Record<
    string,
    { status: 'pending' | 'done' | 'expired' | 'timeout'; ok: boolean; accuracy: number; seconds: number }
  >;
}

export interface ControlRunRecord {
  date: string;
  instrumentVersion: string;
  seed: number;
  untimed: boolean;
  score: number;
  correct: number;
  total: number;
  streak: number;
}

export interface AppState {
  schemaVersion: number;
  prefs: UserPrefs;
  bankHistory: AttemptRecord[];
  academy: AcademyState;
  studio: StudioState;
  customGlossary: GlossaryTerm[];
  callaoByProfile: Record<string, CallaoDayState>;
  controlRunsByProfile: Record<string, ControlRunRecord[]>;
}

export function createBlankAppState(): AppState {
  return {
    schemaVersion: 1,
    prefs: {
      name: '',
      participantId: '',
      researchMode: false,
      workMode: 'learn',
      audioEnabled: false,
      sidebarCollapsed: false,
    },
    bankHistory: [],
    academy: {
      schemaVersion: EDU_SCHEMA,
      profile: '',
      diagnostic: null,
      lessons: {},
      demos: {},
      records: [],
      seq: 0,
    },
    studio: {
      stageDrafts: {},
      workDrafts: {},
      blCorrected: false,
      completedStages: [],
      completedWork: [],
      attempts: [],
    },
    customGlossary: [],
    callaoByProfile: {},
    controlRunsByProfile: {},
  };
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function profileKey(participantId: string): string {
  return participantId.trim() || 'default';
}

export function migrateAppState(raw: unknown): AppState {
  const blank = createBlankAppState();
  if (!raw || typeof raw !== 'object') return blank;
  const obj = raw as Partial<AppState>;
  return {
    schemaVersion: 1,
    prefs: { ...blank.prefs, ...(obj.prefs ?? {}) },
    bankHistory: Array.isArray(obj.bankHistory) ? obj.bankHistory : [],
    academy: {
      ...blank.academy,
      ...(obj.academy ?? {}),
      schemaVersion: EDU_SCHEMA,
      lessons:
        obj.academy?.lessons && typeof obj.academy.lessons === 'object'
          ? { ...obj.academy.lessons }
          : {},
      demos:
        obj.academy?.demos && typeof obj.academy.demos === 'object'
          ? { ...obj.academy.demos }
          : {},
      records: Array.isArray(obj.academy?.records) ? obj.academy.records : [],
    },
    studio: {
      ...blank.studio,
      ...(obj.studio ?? {}),
      stageDrafts:
        obj.studio?.stageDrafts && typeof obj.studio.stageDrafts === 'object'
          ? { ...obj.studio.stageDrafts }
          : {},
      workDrafts:
        obj.studio?.workDrafts && typeof obj.studio.workDrafts === 'object'
          ? { ...obj.studio.workDrafts }
          : {},
      completedStages: Array.isArray(obj.studio?.completedStages)
        ? obj.studio.completedStages
        : [],
      completedWork: Array.isArray(obj.studio?.completedWork)
        ? obj.studio.completedWork
        : [],
      attempts: Array.isArray(obj.studio?.attempts) ? obj.studio.attempts : [],
    },
    customGlossary: Array.isArray(obj.customGlossary) ? obj.customGlossary : [],
    callaoByProfile:
      obj.callaoByProfile && typeof obj.callaoByProfile === 'object'
        ? { ...obj.callaoByProfile }
        : {},
    controlRunsByProfile:
      obj.controlRunsByProfile && typeof obj.controlRunsByProfile === 'object'
        ? { ...obj.controlRunsByProfile }
        : {},
  };
}

let stateCache: AppState | null = null;

export function loadAppState(
  storage: StorageLike | null = getDefaultStorage(),
): AppState {
  if (!storage) return createBlankAppState();
  try {
    const raw = storage.getItem(APP_STATE_KEY);
    if (!raw) return createBlankAppState();
    return migrateAppState(JSON.parse(raw));
  } catch {
    return createBlankAppState();
  }
}

export function saveAppState(
  next: AppState,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (storage === getDefaultStorage()) {
    stateCache = next;
  }
  if (!storage) return;
  try {
    storage.setItem(APP_STATE_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
}

export function getAppState(): AppState {
  if (!stateCache) {
    stateCache = loadAppState();
  }
  return stateCache;
}

export function can(action: Capability | string, state: AppState = getAppState()): boolean {
  return canPerform(action, state.prefs);
}

/**
 * Filtra intentos pertenecientes al participante activo.
 */
export function ownRecords(
  records: readonly AttemptRecord[],
  participantId: string,
): AttemptRecord[] {
  const key = participantId.trim();
  return records.filter((r) => (r.participantId || '').trim() === key);
}

export function createAttemptId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `CT-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Inserta un intento inmutable calculando isFirstAttempt y afterSolution
 * respecto al historial previo del mismo participante.
 */
export function appendImmutableAttempt(
  state: AppState,
  target: 'bank' | 'academy' | 'studio',
  draft: Omit<
    AttemptRecord,
    | 'attemptId'
    | 'date'
    | 'appVersion'
    | 'instrumentVersion'
    | 'participantId'
    | 'researchMode'
    | 'isFirstAttempt'
    | 'afterSolution'
  >,
  storage: StorageLike | null = getDefaultStorage(),
): AttemptRecord {
  const list =
    target === 'bank'
      ? state.bankHistory
      : target === 'academy'
        ? state.academy.records
        : state.studio.attempts;

  const participantId = state.prefs.participantId.trim();
  const prior = ownRecords(list, participantId);
  const isFirstAttempt = !prior.some((r) => r.id === draft.id);
  const afterSolution = prior.some((r) => r.id === draft.id && !r.researchMode);

  const record: AttemptRecord = {
    ...draft,
    attemptId: createAttemptId(),
    date: new Date().toISOString(),
    appVersion: APP_VERSION,
    instrumentVersion: INSTRUMENT_VERSION,
    participantId,
    researchMode: state.prefs.researchMode,
    isFirstAttempt,
    afterSolution,
  };

  list.push(record);
  saveAppState(state, storage);
  return record;
}

export function resetAppState(
  storage: StorageLike | null = getDefaultStorage(),
): AppState {
  const blank = createBlankAppState();
  if (storage === getDefaultStorage()) {
    stateCache = blank;
  }
  if (storage) {
    try {
      storage.removeItem(APP_STATE_KEY);
    } catch {
      // ignore
    }
  }
  return blank;
}
