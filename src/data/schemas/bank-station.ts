import * as z from 'zod';
import { BankAnnexSchema, BankDocSchema } from './bank';

/**
 * Esquema de sustitución parcial de estímulos para modo Estación.
 * Prohibido incluir fields, expected, options, correct, criticalFieldLabels o impact (.strict()).
 */
export const BankStationOverrideSchema = z
  .object({
    id: z.string().regex(/^\d{2,}$/),
    brief: z.string().min(10).optional(),
    event: z.string().min(5).optional(),
    docs: z.array(BankDocSchema).min(1).optional(),
    annexes: z.array(BankAnnexSchema).min(1).optional(),
    /** Nota adicional de marco legal / tasas explicadas que solo aparece en el cierre. */
    closingNote: z.string().min(5).optional(),
  })
  .strict();

export type BankStationOverride = z.infer<typeof BankStationOverrideSchema>;
