import rulesFile from './incoterms/rules.json';
import ratesFile from './valuation/rates.json';
import bankMetaFile from './bank/meta.json';
import studioFile from './studio/imp-2026-001.json';
import demoCaseFile from './academy/demo-case.json';
import glossaryFile from './glossary/base.json';

import type { IncotermCase, IncotermRule } from './schemas/incoterms';
import type { TaxRatesFile, ValuationExercise } from './schemas/valuation';
import type { ClearanceScenario } from './schemas/clearance';
import type { BankCase, BankMeta } from './schemas/bank';
import type { AcademyRoute } from './schemas/academy';
import type { StudioFile } from './schemas/studio';
import type { GlossaryFile, GlossaryTerm } from './schemas/glossary';

const incotermCaseModules = import.meta.glob<IncotermCase>(
  './incoterms/cases/*.json',
  { eager: true, import: 'default' },
);

const valuationExerciseModules = import.meta.glob<ValuationExercise>(
  './valuation/exercises/*.json',
  { eager: true, import: 'default' },
);

const clearanceScenarioModules = import.meta.glob<ClearanceScenario>(
  './clearance/scenarios/*.json',
  { eager: true, import: 'default' },
);

const bankCaseModules = import.meta.glob<BankCase>('./bank/cases/*.json', {
  eager: true,
  import: 'default',
});

const academyRouteModules = import.meta.glob<AcademyRoute>(
  './academy/routes/*.json',
  { eager: true, import: 'default' },
);

const ACADEMY_ORDER: readonly AcademyRoute['id'][] = [
  'doc',
  'inc',
  'val',
  'clas',
  'tax',
  'log',
];

export const incotermRules: IncotermRule[] = rulesFile.rules as IncotermRule[];
export const incotermCases: IncotermCase[] = Object.values(incotermCaseModules).sort(
  (a, b) => a.id.localeCompare(b.id),
);

export const taxRates: TaxRatesFile = ratesFile as TaxRatesFile;
export const valuationExercises: ValuationExercise[] = Object.values(
  valuationExerciseModules,
).sort((a, b) => a.id.localeCompare(b.id));

export const clearanceScenarios: ClearanceScenario[] = Object.values(
  clearanceScenarioModules,
).sort((a, b) => a.id.localeCompare(b.id));

export const bankMeta: BankMeta = bankMetaFile as BankMeta;
export const bankCases: BankCase[] = Object.values(bankCaseModules).sort((a, b) =>
  a.id.localeCompare(b.id, undefined, { numeric: true }),
);

export const academyRoutes: AcademyRoute[] = Object.values(
  academyRouteModules,
).sort(
  (a, b) => ACADEMY_ORDER.indexOf(a.id) - ACADEMY_ORDER.indexOf(b.id),
);

export const totalAcademyLessons = (): number =>
  academyRoutes.reduce((sum, r) => sum + r.lessons.length, 0);

export const totalAcademyDemos = (): number =>
  academyRoutes.reduce((sum, r) => sum + r.demos.length, 0);

export const studioData: StudioFile = studioFile as StudioFile;
export const demoCaseData = demoCaseFile as StudioFile['caseData'] & { pol?: string };
export const glossaryBaseFile: GlossaryFile = glossaryFile as GlossaryFile;
export const glossaryBaseTerms: GlossaryTerm[] = glossaryBaseFile.terms;
