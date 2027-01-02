import { getAppState } from '../state/appState';
import { RESEARCH_USES_LEGACY_STIMULI } from './stimuliConfig';

export { RESEARCH_USES_LEGACY_STIMULI };

/**
 * true solo si el Modo Investigación está activo Y la constante de
 * instrumento está en true. En ese caso nada del rediseño se muestra.
 */
export function useLegacyStimuli(
  prefs: { researchMode: boolean } = getAppState().prefs,
): boolean {
  return prefs.researchMode === true && RESEARCH_USES_LEGACY_STIMULI;
}
