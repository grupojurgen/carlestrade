import { describe, expect, it } from 'vitest';
import {
  getBreadcrumb,
  getPrimaryNavItems,
  getSectionTabs,
  resolveDestination,
} from '../src/core/navigation';

const normal = { researchMode: false };
const research = { researchMode: true };

describe('v2.0.1 · Navegación minimalista, pestañas y Modo Investigación', () => {
  it('shows 5 primary destinations in normal mode and hides Glosario in Research Mode', () => {
    const normItems = getPrimaryNavItems(normal, 20);
    expect(normItems.map((i) => i.label)).toEqual([
      'Hoy',
      'Casos',
      'Academia',
      'Glosario',
      'Desempeño',
    ]);

    const resItems = getPrimaryNavItems(research, 20);
    expect(resItems.map((i) => i.label)).toEqual([
      'Hoy',
      'Casos',
      'Academia',
      'Desempeño',
    ]);
  });

  it('returns exact section tabs and hides game tabs in Research Mode', () => {
    expect(getSectionTabs('cases', normal, 20).map((t) => t.label)).toEqual([
      'Integral (DAM)',
      'Expedientes (20)',
      'Taller',
      'Turno Callao',
      'Canal de Control',
      'Escenarios guiados',
    ]);
    expect(getSectionTabs('cases', research, 20).map((t) => t.label)).toEqual([
      'Integral (DAM)',
      'Expedientes (20)',
      'Taller',
      'Escenarios guiados',
    ]);

    expect(getSectionTabs('academy', normal, 20).map((t) => t.label)).toEqual([
      'Rutas (6)',
      'Incoterms 2020',
      'Valoración y tributos',
      'Herramientas y tasas',
    ]);

    expect(getSectionTabs('glossary', normal, 20)).toEqual([]);

    expect(getSectionTabs('progress', normal, 20).map((t) => t.label)).toEqual([
      'Competencias',
      'Historial',
      'Tarjeta LinkedIn',
    ]);
    expect(getSectionTabs('progress', research, 20).map((t) => t.label)).toEqual([
      'Competencias',
      'Historial',
    ]);

    expect(getSectionTabs('system', normal, 20).map((t) => t.label)).toEqual([
      'Configuración',
      'Ayuda',
    ]);
  });

  it('builds exact breadcrumbs and maps all routes to their parent destination', () => {
    expect(getBreadcrumb({ name: 'home' }, normal, 20).text).toBe(
      'Carles Trade / Hoy',
    );
    expect(getBreadcrumb({ name: 'bank', param: 'case/17' }, normal, 20).text).toBe(
      'Carles Trade / Casos / Expedientes (20)',
    );
    expect(getBreadcrumb({ name: 'studio', param: 'taller' }, normal, 20).text).toBe(
      'Carles Trade / Casos / Taller',
    );
    expect(getBreadcrumb({ name: 'incoterms', param: 'explorador' }, normal, 20).text).toBe(
      'Carles Trade / Academia / Incoterms 2020',
    );
    expect(getBreadcrumb({ name: 'glossary' }, normal, 20).text).toBe(
      'Carles Trade / Glosario',
    );
    expect(getBreadcrumb({ name: 'progress', param: 'linkedin' }, normal, 20).text).toBe(
      'Carles Trade / Desempeño / Tarjeta LinkedIn',
    );
    expect(getBreadcrumb({ name: 'system', param: 'ayuda' }, normal, 20).text).toBe(
      'Carles Trade / Sistema / Ayuda',
    );
    expect(resolveDestination({ name: 'callao' })).toBe('cases');
    expect(resolveDestination({ name: 'tools' })).toBe('academy');
  });

  it('falls back safely when last visited subtab is hidden by Research Mode', () => {
    const items = getPrimaryNavItems(research, 20, {
      cases: '#/callao',
      progress: '#/progress/linkedin',
    });
    expect(items.find((i) => i.id === 'cases')?.href).toBe('#/studio');
    expect(items.find((i) => i.id === 'progress')?.href).toBe('#/progress');
  });
});
