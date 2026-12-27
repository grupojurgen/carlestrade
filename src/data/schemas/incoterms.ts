import * as z from 'zod';

export const INCOTERM_CODES = [
  'EXW',
  'FCA',
  'CPT',
  'CIP',
  'DAP',
  'DPU',
  'DDP',
  'FAS',
  'FOB',
  'CFR',
  'CIF',
] as const;

export const IncotermCodeSchema = z.enum(INCOTERM_CODES);
export type IncotermCode = z.infer<typeof IncotermCodeSchema>;

export const IncotermRuleSchema = z
  .object({
    code: IncotermCodeSchema,
    name: z.string().min(3),
    group: z.enum(['E', 'F', 'C', 'D']),
    mode: z.enum(['multimodal', 'maritime']),
    deliveryPoint: z.string().min(10),
    customs: z.object({
      export: z.enum(['seller', 'buyer']),
      import: z.enum(['seller', 'buyer']),
      summary: z.string().min(3),
    }),
    insurance: z.object({
      required: z.boolean(),
      coverage: z.string().min(3),
    }),
    containersNote: z.string().min(5),
    officeTrap: z.string().min(5),
    matrix: z.object({
      cost: z.array(z.enum(['V', 'C', 'P'])).min(8).max(9),
      risk: z.array(z.enum(['V', 'C', 'E', 'N'])).min(8).max(9),
    }),
  })
  .refine((r) => r.matrix.cost.length === r.matrix.risk.length, {
    message: 'matrix.cost y matrix.risk deben tener la misma longitud',
  });

export type IncotermRule = z.infer<typeof IncotermRuleSchema>;

export const IncotermRulesFileSchema = z
  .object({
    standard: z.string().min(3),
    rules: z.array(IncotermRuleSchema).length(11),
  })
  .refine((f) => new Set(f.rules.map((r) => r.code)).size === 11, {
    message: 'rules.json debe contener las 11 reglas Incoterms sin duplicados',
  });

export const IncotermCaseSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: z.string().min(5),
  level: z.enum(['basico', 'intermedio', 'avanzado']),
  route: z.object({
    origin: z.string().min(2),
    destination: z.string().min(2),
    mode: z.enum(['maritimo', 'aereo', 'terrestre', 'multimodal']),
  }),
  cargo: z.string().min(5),
  scenario: z.string().min(20),
  requirements: z.array(z.string().min(5)).min(2),
  correctCode: IncotermCodeSchema,
  explanation: z.string().min(20),
  commonTrap: z.string().min(10),
  hint: z.string().min(10),
});

export type IncotermCase = z.infer<typeof IncotermCaseSchema>;
