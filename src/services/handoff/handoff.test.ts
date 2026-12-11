import { describe, expect, it } from 'vitest';
import type { Dish } from '../../types';
import { summariseMeal } from '../../engines/mealEngine';
import { buildHandoff, handoffFilename, serialiseHandoff } from './handoff';

function makeDish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: 'd1',
    name: 'Pasta',
    restaurant: 'Trattoria',
    ingredients: [
      {
        id: 'i1',
        name: 'Cooked pasta',
        grams: 200,
        per100g: {
          carbohydrate: 25,
          carbBasis: 'total',
          protein: 5.8,
          fat: 1.1,
          fiber: 1.8,
          energy: 158,
        },
        source: 'database',
        confidence: 'high',
      },
    ],
    servings: 1,
    portionGrams: 200,
    source: 'manual',
    confidence: 'high',
    missingInformation: ['Sauce amount is not stated on the menu.'],
    allergens: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('buildHandoff', () => {
  it('keeps the meal carbohydrate range and lists the dishes', () => {
    const meal = summariseMeal([
      makeDish(),
      makeDish({
        id: 'd2',
        name: 'Lemonade',
        restaurant: 'Trattoria',
        ingredients: [
          {
            id: 'i2',
            name: 'Lemonade',
            grams: 250,
            per100g: {
              carbohydrate: 9,
              carbBasis: 'total',
              protein: 0,
              fat: 0,
              fiber: 0,
              energy: 38,
            },
            source: 'database',
            confidence: 'medium',
          },
        ],
        missingInformation: [],
      }),
    ]);

    const result = buildHandoff(meal, { exportedAt: '2026-12-11T10:00:00.000Z' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.payload.format).toBe('sokeri-handoff');
    expect(result.payload.formatVersion).toBe(1);
    expect(result.payload.from).toBe('menu');
    expect(result.payload.to).toBe('plate');
    expect(result.payload.exportedAt).toBe('2026-12-11T10:00:00.000Z');
    expect(result.payload.meal.name).toBe('Trattoria');
    expect(result.payload.meal.restaurant).toBe('Trattoria');
    expect(result.payload.meal.carbsLow).toBe(meal.carbRange.low);
    expect(result.payload.meal.carbsHigh).toBe(meal.carbRange.high);
    expect(result.payload.meal.carbsLow).toBeLessThanOrEqual(result.payload.meal.carbsHigh!);
    expect(result.payload.meal.confidence).toBe('high');
    expect(result.payload.meal.dishes).toHaveLength(2);
    expect(result.payload.meal.dishes.map((dish) => dish.name)).toEqual(['Pasta', 'Lemonade']);
    expect(result.payload.meal.missingInformation).toContain('Sauce amount is not stated on the menu.');
  });

  it('refuses a meal without a carbohydrate range', () => {
    const result = buildHandoff(summariseMeal([]));
    expect(result).toEqual({ ok: false, reason: 'no-range' });
  });

  it('refuses a half or inverted range rather than guessing', () => {
    const meal = summariseMeal([makeDish()]);
    expect(
      buildHandoff({ ...meal, carbRange: { low: 40, high: null } }),
    ).toEqual({ ok: false, reason: 'no-range' });
    expect(
      buildHandoff({ ...meal, carbRange: { low: 60, high: 40 } }),
    ).toEqual({ ok: false, reason: 'no-range' });
    expect(
      buildHandoff({ ...meal, carbRange: { low: Number.NaN, high: 60 } }),
    ).toEqual({ ok: false, reason: 'no-range' });
  });

  it('maps a dish without a range to null and says the total excludes it', () => {
    const meal = summariseMeal([
      makeDish(),
      makeDish({ id: 'd3', name: 'Side salad', ingredients: [], missingInformation: [] }),
    ]);
    const result = buildHandoff(meal);
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const salad = result.payload.meal.dishes.find((dish) => dish.name === 'Side salad');
    expect(salad).toEqual({ name: 'Side salad', carbsLow: null, carbsHigh: null });
    expect(result.payload.meal.missingInformation.join(' ')).toContain('no carbohydrate range');
  });

  it('accepts an explicit name and restaurant', () => {
    const meal = summariseMeal([makeDish()]);
    const result = buildHandoff(meal, { name: 'Friday dinner', restaurant: 'The corner place' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.payload.meal.name).toBe('Friday dinner');
    expect(result.payload.meal.restaurant).toBe('The corner place');
  });
});

describe('serialiseHandoff', () => {
  it('writes JSON with no single carbohydrate value', () => {
    const result = buildHandoff(summariseMeal([makeDish()]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    const text = serialiseHandoff(result.payload);
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const meal = parsed.meal as Record<string, unknown>;

    expect(text.endsWith('\n')).toBe(true);
    expect(meal).not.toHaveProperty('carbsG');
    expect(meal).not.toHaveProperty('carbohydrate');
    expect(meal.carbsLow).toBeTypeOf('number');
    expect(meal.carbsHigh).toBeTypeOf('number');
    expect(parsed.format).toBe('sokeri-handoff');
  });
});

describe('handoffFilename', () => {
  it('makes a safe slug from a Turkish name', () => {
    expect(handoffFilename('Şiş Kebap — Çökertme', new Date('2026-12-11T00:00:00Z'))).toBe(
      'sokeri-handoff-sis-kebap-cokertme-2026-12-11.json',
    );
  });

  it('falls back to meal when the name has no usable letters', () => {
    expect(handoffFilename('—', new Date('2026-12-11T00:00:00Z'))).toBe(
      'sokeri-handoff-meal-2026-12-11.json',
    );
  });

  it('caps a very long name and never ends on a dash', () => {
    const name = handoffFilename('a'.repeat(120), new Date('2026-12-11T00:00:00Z'));
    expect(name.length).toBeLessThan(95);
    expect(name).not.toContain('--');
    expect(name.endsWith('.json')).toBe(true);
  });
});
