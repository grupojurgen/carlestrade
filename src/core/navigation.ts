import { canPerform, type PermissionPrefs } from './permissions';
import type { RouteMatch } from '../router';

export type DestinationId =
  | 'home'
  | 'cases'
  | 'academy'
  | 'glossary'
  | 'progress'
  | 'system';

export interface SidebarDestination {
  id: Exclude<DestinationId, 'system'>;
  label: string;
  href: string;
}

export interface SectionTab {
  id: string;
  label: string;
  shortLabel: string;
  href: string;
  gameOnly?: boolean;
  isActive: (route: RouteMatch) => boolean;
}

export const DESTINATION_LABELS: Record<DestinationId, string> = {
  home: 'Hoy',
  cases: 'Casos',
  academy: 'Academia',
  glossary: 'Glosario',
  progress: 'Desempeño',
  system: 'Sistema',
};

export function resolveDestination(route: RouteMatch): DestinationId {
  switch (route.name) {
    case 'home':
      return 'home';
    case 'studio':
    case 'bank':
    case 'callao':
    case 'control':
    case 'clearance':
      return 'cases';
    case 'academy':
    case 'incoterms':
    case 'valuation':
    case 'tools':
      return 'academy';
    case 'glossary':
      return 'glossary';
    case 'progress':
      return 'progress';
    case 'system':
      return 'system';
  }
}

export function getSectionTabs(
  dest: DestinationId,
  prefs: PermissionPrefs,
  bankCount: number,
): SectionTab[] {
  const allowGame = canPerform('game', prefs);

  if (dest === 'cases') {
    const all: SectionTab[] = [
      {
        id: 'dam',
        label: 'Integral (DAM)',
        shortLabel: 'DAM',
        href: '#/studio',
        isActive: (r) => r.name === 'studio' && r.param !== 'taller',
      },
      {
        id: 'bank',
        label: `Expedientes (${bankCount})`,
        shortLabel: `Expedientes`,
        href: '#/bank',
        isActive: (r) => r.name === 'bank',
      },
      {
        id: 'taller',
        label: 'Taller',
        shortLabel: 'Taller',
        href: '#/studio/taller',
        isActive: (r) => r.name === 'studio' && r.param === 'taller',
      },
      {
        id: 'callao',
        label: 'Turno Callao',
        shortLabel: 'Callao',
        href: '#/callao',
        gameOnly: true,
        isActive: (r) => r.name === 'callao',
      },
      {
        id: 'control',
        label: 'Canal de Control',
        shortLabel: 'Control',
        href: '#/control',
        gameOnly: true,
        isActive: (r) => r.name === 'control',
      },
      {
        id: 'clearance',
        label: 'Escenarios guiados',
        shortLabel: 'Escenarios',
        href: '#/clearance',
        isActive: (r) => r.name === 'clearance',
      },
    ];
    return all.filter((t) => !t.gameOnly || allowGame);
  }

  if (dest === 'academy') {
    return [
      {
        id: 'routes',
        label: 'Rutas (6)',
        shortLabel: 'Rutas (6)',
        href: '#/academy',
        isActive: (r) => r.name === 'academy',
      },
      {
        id: 'incoterms',
        label: 'Incoterms 2020',
        shortLabel: 'Incoterms',
        href: '#/incoterms',
        isActive: (r) => r.name === 'incoterms',
      },
      {
        id: 'valuation',
        label: 'Valoración y tributos',
        shortLabel: 'Valoración',
        href: '#/valuation',
        isActive: (r) => r.name === 'valuation',
      },
      {
        id: 'tools',
        label: 'Herramientas y tasas',
        shortLabel: 'Herramientas',
        href: '#/tools',
        isActive: (r) => r.name === 'tools',
      },
    ];
  }

  if (dest === 'progress') {
    const all: SectionTab[] = [
      {
        id: 'skills',
        label: 'Competencias',
        shortLabel: 'Competencias',
        href: '#/progress',
        isActive: (r) => r.name === 'progress' && !r.param,
      },
      {
        id: 'history',
        label: 'Historial',
        shortLabel: 'Historial',
        href: '#/progress/historial',
        isActive: (r) => r.name === 'progress' && r.param === 'historial',
      },
      {
        id: 'linkedin',
        label: 'Tarjeta LinkedIn',
        shortLabel: 'LinkedIn',
        href: '#/progress/linkedin',
        gameOnly: true,
        isActive: (r) => r.name === 'progress' && r.param === 'linkedin',
      },
    ];
    return all.filter((t) => !t.gameOnly || allowGame);
  }

  if (dest === 'system') {
    return [
      {
        id: 'settings',
        label: 'Configuración',
        shortLabel: 'Configuración',
        href: '#/system',
        isActive: (r) => r.name === 'system' && r.param !== 'ayuda',
      },
      {
        id: 'help',
        label: 'Ayuda',
        shortLabel: 'Ayuda',
        href: '#/system/ayuda',
        isActive: (r) => r.name === 'system' && r.param === 'ayuda',
      },
    ];
  }

  return [];
}

export function getActiveSubtab(
  route: RouteMatch,
  prefs: PermissionPrefs,
  bankCount: number,
): SectionTab | null {
  const dest = resolveDestination(route);
  const tabs = getSectionTabs(dest, prefs, bankCount);
  return tabs.find((t) => t.isActive(route)) ?? null;
}

export function getBreadcrumb(
  route: RouteMatch,
  prefs: PermissionPrefs,
  bankCount: number,
): { destinationLabel: string; subtabLabel: string | null; text: string } {
  const dest = resolveDestination(route);
  const destinationLabel = DESTINATION_LABELS[dest];
  const activeTab = getActiveSubtab(route, prefs, bankCount);
  const subtabLabel = activeTab ? activeTab.label : null;
  const text = subtabLabel
    ? `Carles Trade / ${destinationLabel} / ${subtabLabel}`
    : `Carles Trade / ${destinationLabel}`;
  return { destinationLabel, subtabLabel, text };
}

function safeLastHref(
  candidate: string | undefined,
  fallback: string,
  allowedTabs: readonly SectionTab[],
): string {
  if (!candidate) return fallback;
  return allowedTabs.some((t) => t.href === candidate) ? candidate : fallback;
}

export function getPrimaryNavItems(
  prefs: PermissionPrefs,
  bankCount: number,
  lastSubRoute: Partial<Record<DestinationId, string>> = {},
): SidebarDestination[] {
  const casesTabs = getSectionTabs('cases', prefs, bankCount);
  const academyTabs = getSectionTabs('academy', prefs, bankCount);
  const progressTabs = getSectionTabs('progress', prefs, bankCount);

  const items: SidebarDestination[] = [
    { id: 'home', label: 'Hoy', href: '#/home' },
    {
      id: 'cases',
      label: 'Casos',
      href: safeLastHref(lastSubRoute.cases, '#/studio', casesTabs),
    },
    {
      id: 'academy',
      label: 'Academia',
      href: safeLastHref(lastSubRoute.academy, '#/academy', academyTabs),
    },
  ];

  if (canPerform('glossary', prefs)) {
    items.push({ id: 'glossary', label: 'Glosario', href: '#/glossary' });
  }

  items.push({
    id: 'progress',
    label: 'Desempeño',
    href: safeLastHref(lastSubRoute.progress, '#/progress', progressTabs),
  });

  return items;
}
