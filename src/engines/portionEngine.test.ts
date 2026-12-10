import { describe, expect, it } from 'vitest';
import type { Dish } from '../types';
import { applyPortionGrams, baseWeight, scaleDish, setServings } from './portionEngine';

const dish: Dish = {
  id: 'd1',
  name: 'Pasta',
  ingredients: [
    {
      id: 'i1',
      name: 'Cooked pasta',
      grams: 250,
      per100g: { carbohydrate: 25, carbBasis: 'total', protein: 5.8, fat: 1.1, fiber: 1.8, energy: 158 },
      source: 'database',
      confidence: 'high',
    },
    {
      id: 'i2',
      name: 'Tomato sauce',
      grams: 100,
      per100g: { carbohydrate: 9, carbBasis: 'total', protein: 1.6, fat: 2.5, fiber: 1.9, energy: 65 },
      source: 'database',
      confidence: 'high',
    },
  ],
  servings: 1,
  portionGrams: 350,
  source: 'manual',
  confidence: 'high',
  missingInformation: [],
  allergens: [],
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('portionEngine', () => {
  it('computes the base weight', () => {
    expect(baseWeight(dish)).toBe(350);
    expect(baseWeight({ ...dish, portionGrams: null })).toBe(350);
    expect(baseWeight({ ...dish, portionGrams: null, ingredients: [] })).toBeNull();
  });

  it('scales a dish to a target weight', () => {
    const result = applyPortionGrams(dish, 175);
    expect(result.proportional).toBe(true);
    expect(result.dish.portionGrams).toBe(175);
    expect(result.dish.ingredients[0]!.grams).toBe(125);
    expect(result.dish.ingredients[1]!.grams).toBe(50);
  });

  it('halves a dish with the preset factor', () => {
    const result = scaleDish(dish, 0.5);
    expect(result.dish.ingredients[0]!.grams).toBe(125);
    expect(result.dish.portionGrams).toBe(175);
  });

  it('rejects a zero or negative portion', () => {
    const result = applyPortionGrams(dish, 0);
    expect(result.proportional).toBe(false);
    expect(result.dish.ingredients[0]!.grams).toBe(250);
    expect(result.warnings.length).toBe(1);
  });

  it('reports when no base weight exists', () => {
    const result = applyPortionGrams({ ...dish, portionGrams: null, ingredients: [] }, 200);
    expect(result.proportional).toBe(false);
    expect(result.warnings[0]).toContain('No base weight');
  });

  it('scales AI estimate ranges', () => {
    const withEstimate: Dish = {
      ...dish,
      ingredients: [
        {
          id: 'e1',
          name: 'Pasta with sauce',
          grams: 300,
          per100g: null,
          estimate: {
            carbohydrate: { low: 50, high: 70 },
            protein: { low: 10, high: 20 },
            fat: { low: 5, high: 15 },
            fiber: { low: 2, high: 5 },
            energy: { low: 400, high: 600 },
          },
          source: 'ai',
          confidence: 'medium',
        },
      ],
    };
    const result = scaleDish(withEstimate, 0.5);
    expect(result.dish.ingredients[0]!.estimate!.carbohydrate).toEqual({ low: 25, high: 35 });
    expect(result.dish.ingredients[0]!.grams).toBe(150);
  });

  it('keeps servings within a safe range', () => {
    expect(setServings(dish, 2).servings).toBe(2);
    expect(setServings(dish, 0).servings).toBe(0.25);
    expect(setServings(dish, 500).servings).toBe(100);
  });
});
