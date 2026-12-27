import { describe, expect, it } from 'vitest';
import {
  buildControlDeck,
  DAY_DURATION,
  dayDeadlineSeconds,
  dayHourLabel,
  evaluateControlChoice,
  selectDailyCallaoIds,
} from '../src/core/gamesEngine';

describe('Bloque E · Canal de Control y Turno en el Callao', () => {
  it('selects 5 deterministic daily Callao cases per date', () => {
    const a = selectDailyCallaoIds('2026-12-26');
    const b = selectDailyCallaoIds('2026-12-26');
    const c = selectDailyCallaoIds('2026-12-27');

    expect(a).toHaveLength(5);
    expect(new Set(a).size).toBe(5);
    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it('maps 0..1800 real seconds to 08:00..16:00 simulated shift hours', () => {
    expect(dayHourLabel(0)).toBe('08:00');
    expect(dayHourLabel(DAY_DURATION / 2)).toBe('12:00');
    expect(dayHourLabel(DAY_DURATION)).toBe('16:00');
    expect(dayDeadlineSeconds(0)).toBe(360);
    expect(dayDeadlineSeconds(4)).toBe(1800);
  });

  it('generates deterministic Control decks and evaluates pass vs observe accurately', () => {
    const d1 = buildControlDeck(42, 18);
    const d2 = buildControlDeck(42, 18);
    expect(d1).toEqual(d2);
    expect(d1).toHaveLength(18);

    const cleanCard = d1.find((c) => c.wrongIndex === -1);
    const badCard = d1.find((c) => c.wrongIndex >= 0);
    expect(cleanCard).toBeDefined();
    expect(badCard).toBeDefined();

    if (cleanCard) {
      expect(evaluateControlChoice(cleanCard, 'pass').correct).toBe(true);
      expect(evaluateControlChoice(cleanCard, 'observe', 0).correct).toBe(false);
    }
    if (badCard) {
      expect(evaluateControlChoice(badCard, 'pass').correct).toBe(false);
      expect(
        evaluateControlChoice(badCard, 'observe', badCard.wrongIndex).correct,
      ).toBe(true);
    }
  });
});
