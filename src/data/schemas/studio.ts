import * as z from 'zod';

export const StudioFieldSchema = z.object({
  key: z.string().min(1),
  label: z.string().min(2),
  expected: z.union([z.number(), z.string()]),
  kind: z.enum(['number', 'select', 'code', 'text']).optional(),
  options: z.array(z.string()).optional(),
  hint: z.string().optional(),
  accept: z.array(z.string()).optional(),
});

export type StudioField = z.infer<typeof StudioFieldSchema>;

export const StudioItemSchema = z.object({
  sku: z.string().min(1),
  en: z.string().min(2),
  es: z.string().min(2),
  qty: z.number().positive(),
  unit: z.number().min(0),
  boxes: z.number().int().min(0),
  net: z.number().min(0),
  gross: z.number().min(0),
  fob: z.number().min(0),
  freight: z.number().min(0),
  insurance: z.number().min(0),
  code: z.string().min(4),
  av: z.number().min(0),
});

export const StudioStageSchema = z.object({
  name: z.string().min(3),
  sub: z.string().min(3),
  doc: z.string().min(2),
  hint: z.string().min(3),
  fields: z.array(StudioFieldSchema).min(1),
});

export const StudioWorkSchema = z.object({
  name: z.string().min(3),
  doc: z.string().min(2),
  fields: z.array(StudioFieldSchema).min(1),
});

export const StudioFileSchema = z.object({
  caseData: z.object({
    id: z.string().min(3),
    numberingYear: z.number().int().min(2025).max(2030),
    seller: z.string().min(2),
    buyer: z.string().min(2),
    invoice: z.string().min(2),
    bl: z.string().min(2),
    packing: z.string().min(2),
    origin: z.string().min(2),
    port: z.string().min(2),
    term: z.string().min(2),
    date: z.string().min(4),
    ship: z.string().min(2),
    voyage: z.string().min(2),
    carrier: z.string().min(2),
    sellerAddress: z.string().min(2),
    sellerPhone: z.string().min(2),
    sellerEmail: z.string().min(2),
    carrierAddress: z.string().min(2),
    carrierPhone: z.string().min(2),
    carrierEmail: z.string().min(2),
    container: z.string().min(2),
    seal: z.string().min(2),
    items: z.array(StudioItemSchema).min(1),
  }),
  stages: z.array(StudioStageSchema).length(6),
  workshop: z.array(StudioWorkSchema).length(3),
});

export type StudioFile = z.infer<typeof StudioFileSchema>;
export type StudioStage = z.infer<typeof StudioStageSchema>;
export type StudioWork = z.infer<typeof StudioWorkSchema>;
