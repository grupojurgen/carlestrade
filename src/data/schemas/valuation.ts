import * as z from 'zod';

export const TaxYearRateSchema = z.object({
  igv: z.number().min(0).max(100),
  ipm: z.number().min(0).max(100),
  combined: z.number().min(0).max(100),
});

export const TaxRatesFileSchema = z
  .object({
    defaultYear: z.number().int().min(2025).max(2030),
    source: z.string().min(5),
    years: z.record(z.string().regex(/^\d{4}$/), TaxYearRateSchema),
  })
  .refine((f) => String(f.defaultYear) in f.years, {
    message: 'defaultYear debe existir en years',
  });

export type TaxRatesFile = z.infer<typeof TaxRatesFileSchema>;

export const ValuationStepSchema = z
  .object({
    key: z.string().regex(/^[a-z0-9_]+$/),
    label: z.string().min(3),
    kind: z.enum(['number', 'select']),
    expected: z.union([z.number(), z.string().min(1)]),
    initial: z.union([z.number(), z.string()]).optional(),
    options: z.array(z.string().min(1)).min(2).optional(),
    formula: z.string().min(3),
    explanation: z.string().min(10),
  })
  .refine(
    (s) =>
      s.kind === 'number'
        ? typeof s.expected === 'number'
        : typeof s.expected === 'string' &&
          Array.isArray(s.options) &&
          s.options.includes(s.expected),
    {
      message:
        'Un paso number requiere expected numérico; un paso select requiere options que contenga expected',
    },
  );

export type ValuationStep = z.infer<typeof ValuationStepSchema>;

export const ValuationExerciseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceRef: z.string().optional(),
  title: z.string().min(5),
  level: z.enum(['basico', 'intermedio', 'avanzado', 'experto']),
  taxYear: z.number().int().min(2025).max(2030),
  brief: z.string().min(15),
  documents: z
    .array(
      z.object({
        title: z.string().min(2),
        rows: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1),
      }),
    )
    .min(1),
  annexes: z
    .array(
      z.object({
        title: z.string().min(2),
        text: z.string().min(10),
      }),
    )
    .min(1),
  steps: z.array(ValuationStepSchema).min(2),
  hint: z.string().min(10),
  summary: z.string().min(20),
  legalBasis: z.string().min(10),
});

export type ValuationExercise = z.infer<typeof ValuationExerciseSchema>;
