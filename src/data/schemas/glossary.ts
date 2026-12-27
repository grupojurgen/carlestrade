import * as z from 'zod';

export const GlossaryTermSchema = z.object({
  id: z.string().min(2),
  p: z.number().int().min(0),
  cat: z.string().min(2),
  es: z.string().min(1),
  en: z.string().min(1),
  def: z.string().min(5),
});

export type GlossaryTerm = z.infer<typeof GlossaryTermSchema>;

export const GlossaryFileSchema = z
  .object({
    version: z.string().min(3),
    terms: z.array(GlossaryTermSchema).min(1),
  })
  .refine((f) => new Set(f.terms.map((t) => t.id)).size === f.terms.length, {
    message: 'glossary/base.json no puede contener IDs duplicados',
  });

export type GlossaryFile = z.infer<typeof GlossaryFileSchema>;
