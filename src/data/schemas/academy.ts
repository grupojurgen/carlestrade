import * as z from 'zod';

export const MicroLessonSchema = z
  .object({
    index: z.number().int().min(0),
    title: z.string().min(3),
    goal: z.string().min(5),
    body: z.string().min(10),
    diagram: z.array(z.string().min(2)).min(2),
    example: z.string().min(5),
    error: z.string().min(5),
    impact: z.string().min(5),
    question: z.string().min(5),
    answer: z.union([z.number(), z.string().min(1)]),
    solution: z.string().min(5),
    kind: z.enum(['number', 'select', 'code']),
    options: z.array(z.string().min(1)).min(2).optional(),
    tip: z.string(),
    curiosity: z.string(),
    source: z.string(),
    url: z.string(),
  })
  .refine(
    (l) =>
      l.kind !== 'select' ||
      (Array.isArray(l.options) && l.options.includes(String(l.answer))),
    {
      message: 'Una microlección select debe incluir answer dentro de options',
    },
  );

export type MicroLesson = z.infer<typeof MicroLessonSchema>;

export const DemoFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(2),
  expected: z.union([z.number(), z.string()]),
  kind: z.enum(['number', 'select', 'code', 'text']),
  options: z.array(z.string()).optional(),
  hint: z.string().optional(),
  accept: z.array(z.string()).optional(),
});

export const DemoStepSchema = z.object({
  title: z.string().min(3),
  doc: z.enum([
    'invoice',
    'bl',
    'packing',
    'costs',
    'technical',
    'tariff',
    'control',
  ]),
  prompt: z.string().min(5),
  field: DemoFieldSchema,
  feedback: z.string().min(5),
});

export type DemoStep = z.infer<typeof DemoStepSchema>;

export const AcademyRouteSchema = z.object({
  id: z.enum(['doc', 'inc', 'val', 'clas', 'tax', 'log']),
  name: z.string().min(3),
  area: z.string().min(2),
  originals: z.array(z.string().min(2)).min(1),
  goal: z.string().min(10),
  guides: z.array(z.string().min(5)).min(1),
  ref: z.object({
    source: z.string().min(3),
    url: z.string().min(5),
    scope: z.string().min(3),
  }),
  lessons: z.array(MicroLessonSchema).min(1),
  demos: z.array(DemoStepSchema).min(1),
});

export type AcademyRoute = z.infer<typeof AcademyRouteSchema>;
