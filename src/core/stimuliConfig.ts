/**
 * Configuración del instrumento de investigación.
 *
 * true  → con el Modo Investigación activo la app muestra exactamente los
 *         documentos, textos y estilos de v2.0.1 (estímulos "legado").
 * false → el Modo Investigación también usa los estímulos de la estación de
 *         trabajo. En ese caso INSTRUMENT_VERSION sube a 2.1.0 (Paso 1) y el
 *         cambio queda en la columna instrumentVersion del CSV.
 *
 * Este archivo no importa nada a propósito, para evitar ciclos con appState.
 */
export const RESEARCH_USES_LEGACY_STIMULI = true;
