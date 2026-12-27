import * as z from 'zod';

export const ClearanceOptionSchema = z.object({
  id: z.string().regex(/^[a-z0-9_-]+$/),
  text: z.string().min(5),
  points: z.number().int().min(0),
  isBest: z.boolean(),
  critical: z.boolean().optional(),
  feedback: z.string().min(10),
});

export const ClearanceStepSchema = z
  .object({
    stage: z.enum([
      'documentacion',
      'numeracion',
      'canal',
      'reconocimiento',
      'levante',
      'embarque',
    ]),
    stageLabel: z.string().min(3),
    context: z.string().min(15),
    evidence: z
      .array(
        z.object({
          label: z.string().min(2),
          value: z.string().min(1),
        }),
      )
      .optional(),
    question: z.string().min(10),
    options: z.array(ClearanceOptionSchema).min(2),
  })
  .refine((s) => s.options.some((o) => o.isBest), {
    message: 'Cada paso debe tener al menos una opción marcada con isBest: true',
  })
  .refine((s) => new Set(s.options.map((o) => o.id)).size === s.options.length, {
    message: 'Las opciones de un paso no pueden repetir id',
  });

export const ClearanceScenarioSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  sourceRef: z.string().optional(),
  title: z.string().min(5),
  client: z.string().min(3),
  area: z.string().min(3),
  level: z.enum(['basico', 'intermedio', 'avanzado', 'experto']),
  brief: z.string().min(15),
  legalNote: z.string().min(10),
  reviewStatus: z.string().optional(),
  steps: z.array(ClearanceStepSchema).min(2),
});

export type ClearanceScenario = z.infer<typeof ClearanceScenarioSchema>;
export type ClearanceStep = z.infer<typeof ClearanceStepSchema>;
export type ClearanceOption = z.infer<typeof ClearanceOptionSchema>;
