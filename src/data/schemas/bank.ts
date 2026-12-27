import * as z from 'zod';

export const BankFieldSchema = z
  .object({
    key: z.string().min(1),
    label: z.string().min(2),
    expected: z.union([z.number(), z.string()]),
    initial: z.union([z.number(), z.string()]),
    kind: z.enum(['number', 'select', 'code', 'text', 'rules']),
    options: z.array(z.string().min(1)).min(2).optional(),
  })
  .refine(
    (f) =>
      f.kind !== 'select' ||
      (Array.isArray(f.options) && f.options.includes(String(f.expected))),
    {
      message: 'Un campo select debe incluir expected dentro de options',
    },
  );

export type BankField = z.infer<typeof BankFieldSchema>;

export const BankCaseSchema = z.object({
  id: z.string().regex(/^\d{2,}$/),
  area: z.string().min(2),
  title: z.string().min(4),
  client: z.string().min(2),
  difficulty: z.enum(['Intermedio', 'Avanzado', 'Experto']),
  brief: z.string().min(10),
  docs: z
    .array(
      z.object({
        title: z.string().min(2),
        rows: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1),
        ref: z.string().optional(),
        date: z.string().optional(),
      }),
    )
    .min(1),
  annexes: z
    .array(
      z.object({
        title: z.string().min(2),
        text: z.string().min(5),
      }),
    )
    .min(1),
  fields: z.array(BankFieldSchema).min(1),
  solution: z.string().min(10),
  hint: z.string().min(5),
  action: z.string().min(3),
  correct: z.enum(['send', 'hold', 'inspect']),
  event: z.string().min(5),
  reviewStatus: z.string().optional(),
  canInspect: z.boolean(),
  requireDataBeforeDecide: z.boolean(),
  criticalFieldLabels: z.array(z.string().min(1)).optional(),
  impact: z.object({
    amount: z.number().min(0),
    formula: z.string().min(2),
    description: z.string().min(5),
  }),
});

export type BankCase = z.infer<typeof BankCaseSchema>;

export const BankMetaSchema = z.object({
  modes: z.record(
    z.enum(['learn', 'pro', 'race']),
    z.object({
      label: z.string().min(2),
      description: z.string().min(5),
      limitSeconds: z.number().int().min(0),
    }),
  ),
  groups: z
    .array(
      z.object({
        name: z.string().min(2),
        areas: z.array(z.string().min(2)).min(1),
        short: z.string().min(2),
      }),
    )
    .min(1),
  meritRanks: z
    .array(
      z.object({
        name: z.string().min(2),
        minBank: z.number().int().min(0),
        minDam: z.number().int().min(0),
      }),
    )
    .min(1),
  chatRoles: z.record(
    z.string(),
    z.object({
      sender: z.string().min(2),
      role: z.string().min(2),
    }),
  ),
  chatReplies: z
    .array(
      z.object({
        id: z.string().min(1),
        text: z.string().min(3),
        epilogue: z.string().min(3),
      }),
    )
    .min(1),
  areaOperationLabels: z.record(z.string(), z.string()),
});

export type BankMeta = z.infer<typeof BankMetaSchema>;
