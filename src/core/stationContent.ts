import type { BankCase } from '../data/schemas/bank';
import type { BankStationOverride } from '../data/schemas/bank-station';
import { useLegacyStimuli } from './stimuli';

const stationModules = import.meta.glob<BankStationOverride>(
  '../data/bank/station/*.json',
  { eager: true, import: 'default' },
);

const overridesById = new Map<string, BankStationOverride>();
for (const mod of Object.values(stationModules)) {
  if (mod && typeof mod.id === 'string') {
    overridesById.set(mod.id, mod);
  }
}

export type EffectiveBankCase = BankCase & { closingNote?: string };

/**
 * Fusiona los estímulos del modo Estación sin alterar jamás fields, expected,
 * options, correct, criticalFieldLabels, impact ni la cardinalidad de docs/rows/annexes.
 * Cuando useLegacyStimuli() === true devuelve el caso base intacto.
 */
export function mergeStationCase(
  base: BankCase,
  override?: BankStationOverride,
): EffectiveBankCase {
  if (!override) return base;

  const docs =
    override.docs &&
    override.docs.length === base.docs.length &&
    override.docs.every((d, i) => d.rows.length === base.docs[i].rows.length)
      ? override.docs
      : base.docs;

  const annexes =
    override.annexes && override.annexes.length === base.annexes.length
      ? override.annexes
      : base.annexes;

  return {
    ...base,
    brief: override.brief ?? base.brief,
    event: override.event ?? base.event,
    docs,
    annexes,
    closingNote: override.closingNote,
  };
}

export function getEffectiveBankCase(base: BankCase): EffectiveBankCase {
  if (useLegacyStimuli()) return base;
  return mergeStationCase(base, overridesById.get(base.id));
}

export function getRegisteredStationOverrides(): ReadonlyMap<
  string,
  BankStationOverride
> {
  return overridesById;
}
