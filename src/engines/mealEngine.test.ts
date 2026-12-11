import { describe, expect, it } from 'vitest';
import type { Dish } from '../types';
import { summariseMeal } from './mealEngine';

function makeDish(overrides: Partial<Dish> = {}): Dish {
  return {
    id: 'd1',
    name: 'Pasta',
    ingredients: [
      {
        id: 'i1',
        name: 'Cooked pasta',
        grams: 200,
        per100g: { carbohydrate: 25, carbBasis: 'total', protein: 5.8, fat: 1.1, fiber: 1.8, energy: 158 },
        source: 'database',
        confidence: 'high',
      },
    ],
    servings: 1,
    portionGrams: 200,
    source: 'manual',
    confidence: 'high',
    missingInformation: [],
    allergens: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

const estimated: Dish = makeDish({
  id: 'd2',
  name: 'Soup',
  ingredients: [
    {
      id: 'i2',
      name: 'Soup',
      grams: 100,
      per100g: null,
      estimate: {
        carbohydrate: { low: 20, high: 30 },
        protein: { low: 2, high: 4 },
        fat: { low: 1, high: 3 },
        fiber: { low: 1, high: 2 },
        energy: { low: 100, high: 150 },
      },
      source: 'ai',
      confidence: 'medium',
    },
  ],
  source: 'photo',
  confidence: 'medium',
});

const unknown: Dish = makeDish({
  id: 'd3',
  name: 'Mystery dish',
  ingredients: [],
  portionGrams: null,
  confidence: 'low',
});

describe('mealEngine', () => {
  it('multiplies a dish by its serving count', () => {
    const single = summariseMeal([makeDish()]);
    const doubled = summariseMeal([makeDish()], {}, { d1: 2 });

    expect(doubled.items[0]?.count).toBe(2);
    expect(doubled.carbRange.low).toBe((single.carbRange.low ?? 0) * 2);
    expect(doubled.carbRange.high).toBe((single.carbRange.high ?? 0) * 2);
  });

  it('sums one serving of each dish', () => {
    const meal = summariseMeal([makeDish(), estimated]);
    expect(meal.carbRange).toEqual({ low: 65, high: 86 });
    expect(meal.knownCount).toBe(2);
    expect(meal.missingCount).toBe(0);
  });

  it('uses the lowest confidence in the meal', () => {
    expect(summariseMeal([makeDish(), estimated]).confidence).toBe('medium');
  });

  it('divides each dish by its serving count before summing', () => {
    const meal = summariseMeal([makeDish({ servings: 2 }), estimated]);
    expect(meal.carbRange).toEqual({ low: 42, high: 58 });
  });

  it('never treats a missing range as zero', () => {
    const meal = summariseMeal([makeDish(), estimated, unknown]);
    expect(meal.carbRange).toEqual({ low: 65, high: 86 });
    expect(meal.missingCount).toBe(1);
    expect(meal.confidence).toBe('low');
  });

  it('reports an empty meal', () => {
    const meal = summariseMeal([]);
    expect(meal.carbRange).toEqual({ low: null, high: null });
    expect(meal.confidence).toBeNull();
    expect(meal.items).toEqual([]);
  });
});
