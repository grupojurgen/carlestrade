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

export const BankDocKindSchema = z.enum([
  'invoice',
  'bl',
  'packing',
  'mt103',
  'volante',
  'ticket',
  'email',
  'generic',
]);

export type BankDocKind = z.infer<typeof BankDocKindSchema>;

export const BankPaperItemSchema = z.object({
  marks: z.string().optional(),
  cartons: z.string().optional(),
  description: z.string().min(1),
  qty: z.string().optional(),
  qtyPerCarton: z.string().optional(),
  unitPrice: z.string().optional(),
  amount: z.string().optional(),
  nw: z.string().optional(),
  gw: z.string().optional(),
  dimensions: z.string().optional(),
  cbm: z.string().optional(),
});

export type BankPaperItem = z.infer<typeof BankPaperItemSchema>;

export const BankMt103MessageSchema = z.object({
  senderBic: z.string().min(4).optional(),
  receiverBic: z.string().min(4).optional(),
  ref20: z.string().min(1),
  op23B: z.string().min(1),
  val32A: z.string().min(1),
  ord50K: z.string().min(1),
  ben59: z.string().min(1),
  rem70: z.string().min(1),
  chg71A: z.string().min(1),
});

export type BankMt103Message = z.infer<typeof BankMt103MessageSchema>;

export const BankPaperMetaSchema = z.object({
  template: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
  issuer: z.string().optional(),
  issuerAddress: z.string().optional(),
  issuerContact: z.string().optional(),
  counterparty: z.string().optional(),
  counterpartyAddress: z.string().optional(),
  notifyParty: z.string().optional(),
  number: z.string().optional(),
  date: z.string().optional(),
  placeOfIssue: z.string().optional(),
  status: z.enum(['draft', 'issued']).optional(),
  currency: z.string().optional(),
  stamps: z.array(z.string().min(1)).optional(),
  slots: z.record(z.string(), z.string()).optional(),
  noise: z.record(z.string(), z.string()).optional(),
  items: z.array(BankPaperItemSchema).optional(),
  mt103Messages: z.array(BankMt103MessageSchema).optional(),
});

export type BankPaperMeta = z.infer<typeof BankPaperMetaSchema>;

export const BankDocSchema = z.object({
  title: z.string().min(2),
  rows: z.array(z.tuple([z.string().min(1), z.string().min(1)])).min(1),
  ref: z.string().optional(),
  date: z.string().optional(),
  kind: BankDocKindSchema.optional(),
  paper: BankPaperMetaSchema.optional(),
});

export type BankDoc = z.infer<typeof BankDocSchema>;

export const BankAnnexSchema = z.object({
  title: z.string().min(2),
  text: z.string().min(5),
  kind: BankDocKindSchema.optional(),
  paper: BankPaperMetaSchema.optional(),
});

export type BankAnnex = z.infer<typeof BankAnnexSchema>;

export const BankCaseSchema = z.object({
  id: z.string().regex(/^\d{2,}$/),
  area: z.string().min(2),
  title: z.string().min(4),
  client: z.string().min(2),
  difficulty: z.enum(['Intermedio', 'Avanzado', 'Experto']),
  /** Fecha de numeración (solo pantalla): YYYY, YYYY-MM o YYYY-MM-DD. Opcional. */
  numberingDate: z
    .string()
    .regex(/^\d{4}(-\d{2}(-\d{2})?)?$/)
    .optional(),
  brief: z.string().min(10),
  docs: z.array(BankDocSchema).min(1),
  annexes: z.array(BankAnnexSchema).min(1),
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
