import { describe, expect, it } from 'vitest';
import type { Dish, Ingredient } from '../types';
import { analyseDish } from './analysisEngine';

const pasta: Ingredient = {
  id: 'i1',
  name: 'Cooked pasta',
  grams: 200,
  per100g: { carbohydrate: 25, carbBasis: 'total', protein: 5.8, fat: 1.1, fiber: 1.8, energy: 158 },
  source: 'database',
  confidence: 'high',
};

const sauce: Ingredient = {
  id: 'i2',
  name: 'Tomato sauce',
  grams: 100,
  per100g: { carbohydrate: 9, carbBasis: 'total', protein: 1.6, fat: 2.5, fiber: 1.9, energy: 65 },
  source: 'database',
  confidence: 'high',
};

function makeDish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: 'd1',
    name: 'Pasta with tomato sauce',
    ingredients: [pasta, sauce],
    servings: 1,
    portionGrams: 300,
    source: 'manual',
    confidence: 'high',
    missingInformation: [],
    allergens: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('analysisEngine', () => {
  it('calculates a weighed dish from reference values', () => {
    const result = analyseDish(makeDish());
    // 200 g pasta: 50 g carbs. 100 g sauce: 9 g. Total 59 g.
    expect(result.exactTotal!.carbohydrate).toBeCloseTo(59, 5);
    expect(result.exactTotal!.protein).toBeCloseTo(13.2, 5);
    expect(result.method).toBe('calculated');
    expect(result.perServingRanges.carbohydrate.low).toBe(53);
    expect(result.perServingRanges.carbohydrate.high).toBe(65);
  });

  it('divides per-serving values by the serving count', () => {
    const result = analyseDish(makeDish({ servings: 2 }));
    expect(result.exactTotal!.carbohydrate! / 2).toBeCloseTo(29.5, 5);
    expect(result.perServingRanges.carbohydrate.high).toBe(33);
  });

  it('returns an insufficient result instead of inventing numbers', () => {
    const result = analyseDish(
      makeDish({
        ingredients: [{ id: 'x', name: 'Mystery dish', grams: null, per100g: null, source: 'unknown', confidence: 'low' }],
      }),
    );
    expect(result.method).toBe('insufficient');
    expect(result.perServingRanges.carbohydrate).toEqual({ low: null, high: null });
    expect(result.warnings[0]).toContain('More information is needed');
  });

  it('uses AI estimate ranges and marks the dish as estimated', () => {
    const result = analyseDish(
      makeDish({
        ingredients: [
          {
            id: 'ai1',
            name: 'Chicken pasta',
            grams: 350,
            per100g: null,
            estimate: {
              carbohydrate: { low: 55, high: 75 },
              protein: { low: 20, high: 30 },
              fat: { low: 12, high: 22 },
              fiber: { low: 3, high: 6 },
              energy: { low: 420, high: 610 },
            },
            source: 'ai',
            confidence: 'medium',
          },
        ],
        confidence: 'medium',
      }),
    );
    expect(result.method).toBe('estimated');
    expect(result.perServingRanges.carbohydrate).toEqual({ low: 55, high: 75 });
    expect(result.confidence).toBe('medium');
    expect(result.warnings.some((warning) => warning.includes('visual or textual estimates'))).toBe(true);
  });

  it('combines weighed and estimated components', () => {
    const result = analyseDish(
      makeDish({
        ingredients: [
          pasta,
          {
            id: 'ai2',
            name: 'Possible oil',
            grams: null,
            per100g: null,
            estimate: {
              carbohydrate: { low: 0, high: 1 },
              protein: { low: 0, high: 0 },
              fat: { low: 5, high: 15 },
              fiber: { low: 0, high: 0 },
              energy: { low: 45, high: 135 },
            },
            source: 'ai',
            confidence: 'low',
            possible: true,
          },
        ],
      }),
    );
    expect(result.method).toBe('mixed');
    // Pasta 50 g ± 10 % → 40–55 g, plus the possible oil estimate 0–1 g.
    expect(result.totalRanges.carbohydrate.low).toBe(40);
    expect(result.totalRanges.carbohydrate.high).toBe(61);
  });

  it('reports the chosen carbohydrate convention', () => {
    const total = analyseDish(makeDish(), { carbDisplay: 'total' });
    const available = analyseDish(makeDish(), { carbDisplay: 'available' });
    // 59 g total carbs, 3.5 g fibre in the reference values.
    expect(total.totalRanges.carbohydrate.high).toBe(65);
    // 59 g total carbohydrate − 5.5 g fibre = 53.5 g available, +10 % → 59 g.
    expect(available.totalRanges.carbohydrate.high).toBe(59);
  });

  it('warns when an ingredient has no usable data', () => {
    const result = analyseDish(
      makeDish({
        ingredients: [pasta, { id: 'x', name: 'Cheese', grams: 30, per100g: null, source: 'unknown', confidence: 'low' }],
      }),
    );
    expect(result.method).toBe('mixed');
    expect(result.warnings.some((warning) => warning.includes('no weight or nutrient data'))).toBe(true);
  });

});
