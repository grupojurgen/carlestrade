import fs from 'node:fs';
import path from 'node:path';
import * as z from 'zod';
import {
  IncotermCaseSchema,
  IncotermRulesFileSchema,
} from '../src/data/schemas/incoterms.ts';
import {
  TaxRatesFileSchema,
  ValuationExerciseSchema,
} from '../src/data/schemas/valuation.ts';
import { ClearanceScenarioSchema } from '../src/data/schemas/clearance.ts';
import { BankCaseSchema, BankMetaSchema } from '../src/data/schemas/bank.ts';
import { BankStationOverrideSchema } from '../src/data/schemas/bank-station.ts';
import { AcademyRouteSchema } from '../src/data/schemas/academy.ts';
import { StudioFileSchema } from '../src/data/schemas/studio.ts';
import { GlossaryFileSchema } from '../src/data/schemas/glossary.ts';

const root = process.cwd();
const dataDir = path.join(root, 'src', 'data');
const emitSchemas = process.argv.includes('--emit-schemas');

interface CheckResult {
  file: string;
  ok: boolean;
  error?: string;
}

const results: CheckResult[] = [];

function validateFile(relPath: string, schema: z.ZodTypeAny): string | null {
  const abs = path.join(dataDir, relPath);
  try {
    const raw = JSON.parse(fs.readFileSync(abs, 'utf8'));
    const parsed = schema.safeParse(raw);
    if (!parsed.success) {
      const msg = parsed.error.issues
        .map((i) => `${i.path.join('.') || '(raíz)'}: ${i.message}`)
        .join(' | ');
      results.push({ file: relPath, ok: false, error: msg });
      return null;
    }
    results.push({ file: relPath, ok: true });
    return typeof raw.id === 'string' ? raw.id : null;
  } catch (err) {
    results.push({
      file: relPath,
      ok: false,
      error: err instanceof Error ? err.message : String(err),
    });
    return null;
  }
}

function validateFolder(relFolder: string, schema: z.ZodTypeAny): void {
  const absFolder = path.join(dataDir, relFolder);
  if (!fs.existsSync(absFolder)) {
    results.push({ file: relFolder, ok: false, error: 'Carpeta no encontrada' });
    return;
  }
  const files = fs
    .readdirSync(absFolder)
    .filter((f) => f.endsWith('.json') && !f.endsWith('.schema.json'))
    .sort();
  if (files.length === 0) {
    results.push({ file: relFolder, ok: false, error: 'Carpeta sin archivos JSON' });
    return;
  }
  const seenIds = new Set<string>();
  for (const file of files) {
    const rel = path.join(relFolder, file);
    const id = validateFile(rel, schema);
    if (id) {
      if (seenIds.has(id)) {
        results.push({ file: rel, ok: false, error: `ID duplicado: ${id}` });
      }
      seenIds.add(id);
    }
  }
}

// MVP v2.0 datasets
validateFile('incoterms/rules.json', IncotermRulesFileSchema);
validateFolder('incoterms/cases', IncotermCaseSchema);
validateFile('valuation/rates.json', TaxRatesFileSchema);
validateFolder('valuation/exercises', ValuationExerciseSchema);
validateFolder('clearance/scenarios', ClearanceScenarioSchema);

// Full v1.4.0 migrated datasets
validateFile('bank/meta.json', BankMetaSchema);
validateFolder('bank/cases', BankCaseSchema);
if (fs.existsSync(path.join(dataDir, 'bank', 'station'))) {
  const stFiles = fs
    .readdirSync(path.join(dataDir, 'bank', 'station'))
    .filter((f) => f.endsWith('.json'));
  if (stFiles.length > 0) {
    validateFolder('bank/station', BankStationOverrideSchema);
  }
}
validateFolder('academy/routes', AcademyRouteSchema);
validateFile('studio/imp-2026-001.json', StudioFileSchema);
validateFile('glossary/base.json', GlossaryFileSchema);

if (emitSchemas) {
  const outDir = path.join(dataDir, 'schemas');
  const map: Record<string, z.ZodTypeAny> = {
    'incoterm-rules.schema.json': IncotermRulesFileSchema,
    'incoterm-case.schema.json': IncotermCaseSchema,
    'valuation-rates.schema.json': TaxRatesFileSchema,
    'valuation-exercise.schema.json': ValuationExerciseSchema,
    'clearance-scenario.schema.json': ClearanceScenarioSchema,
    'bank-case.schema.json': BankCaseSchema,
    'bank-meta.schema.json': BankMetaSchema,
    'academy-route.schema.json': AcademyRouteSchema,
    'studio-file.schema.json': StudioFileSchema,
    'glossary-file.schema.json': GlossaryFileSchema,
  };
  for (const [name, schema] of Object.entries(map)) {
    const jsonSchema = z.toJSONSchema(schema, { target: 'draft-2020-12' });
    fs.writeFileSync(
      path.join(outDir, name),
      JSON.stringify(jsonSchema, null, 2) + '\n',
      'utf8',
    );
  }
  console.log(
    `JSON Schemas generados en src/data/schemas/ (${Object.keys(map).length} archivos).`,
  );
}

const failed = results.filter((r) => !r.ok);
for (const r of results) {
  const mark = r.ok ? 'OK  ' : 'FAIL';
  console.log(`[${mark}] ${r.file}${r.error ? ' -> ' + r.error : ''}`);
}

console.log(
  `\nResumen: ${results.length - failed.length}/${results.length} archivos JSON válidos.`,
);

if (failed.length > 0) {
  process.exit(1);
}
