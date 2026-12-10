import { describe, expect, it } from 'vitest';
import type { AiDishPayload } from '../ai/types';
import { buildDishFromAiPayload, duplicateDish } from './dishBuilder';

const payload: AiDishPayload = {
  dishName: 'Café breakfast',
  components: [
    {
      name: 'Milk',
      grams: 200,
      carbohydrate: { low: 8, high: 11 },
      protein: { low: 6, high: 8 },
      fat: { low: 6, high: 8 },
      fiber: { low: 0, high: 0 },
      energy: { low: 110, high: 150 },
      confidence: 'medium',
      possible: false,
    },
  ],
  assumptions: [],
  missingInformation: [],
  confidence: 'medium',
  explicitAllergens: [],
};

describe('dishBuilder', () => {
  it('never infers an allergen from an ingredient name', () => {
    const dish = buildDishFromAiPayload(payload);
    expect(dish.allergens).toEqual([]);
    expect(buildDishFromAiPayload({ ...payload, explicitAllergens: ['Milk'] }).allergens).toEqual(['Milk']);
  });

  it('copies a dish with new dish and ingredient IDs', () => {
    const dish = buildDishFromAiPayload(payload);
    const copy = duplicateDish(dish);
    expect(copy.id).not.toBe(dish.id);
    expect(copy.ingredients[0]!.id).not.toBe(dish.ingredients[0]!.id);
    expect(copy.name).toBe(dish.name);
    expect(dish.ingredients).toHaveLength(1);
  });
});
