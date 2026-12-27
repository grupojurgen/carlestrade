export type Capability =
  | 'feedback'
  | 'learning'
  | 'practice'
  | 'repeat'
  | 'requireAudit'
  | 'glossary'
  | 'reset'
  | 'hints'
  | 'publication'
  | 'game'
  | 'advanceOnResponse';

const NORMAL_ONLY: ReadonlySet<string> = new Set<Capability>([
  'feedback',
  'learning',
  'practice',
  'repeat',
  'requireAudit',
  'glossary',
  'reset',
  'hints',
  'publication',
  'game',
]);

export interface PermissionPrefs {
  researchMode: boolean;
}

/**
 * Control de aislamiento del Modo Investigación (Evaluación controlada).
 * Fail-closed: cualquier capacidad no reconocida retorna false.
 */
export function canPerform(
  action: Capability | string,
  prefs: PermissionPrefs,
): boolean {
  if (action === 'advanceOnResponse') {
    return prefs.researchMode === true;
  }
  if (NORMAL_ONLY.has(action)) {
    return prefs.researchMode !== true;
  }
  return false;
}
