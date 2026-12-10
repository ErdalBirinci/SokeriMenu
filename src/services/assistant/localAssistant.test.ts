import { describe, expect, it } from 'vitest';
import type { Dish } from '../../types';
import { analyseDish } from '../../engines/analysisEngine';
import { localAssistantAnswer } from './localAssistant';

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

describe('localAssistant safety', () => {
  it('refuses insulin and treatment advice', () => {
    const dish = makeDish();
    const analysis = analyseDish(dish);
    for (const question of ['How much insulin should I take?', 'Can you plan my treatment?']) {
      const answer = localAssistantAnswer(question, dish, analysis).toLowerCase();
      expect(answer).toContain('cannot give insulin');
      expect(answer).not.toMatch(/\b\d+(\.\d+)?\s*(units?|u|iu)\b/i);
    }
  });

  it('does not give a zero when an ingredient has no weight', () => {
    const dish = makeDish({
      ingredients: [
        ...makeDish().ingredients,
        { id: 'i2', name: 'Mystery sauce', grams: null, per100g: null, source: 'unknown', confidence: 'low' },
      ],
    });
    const answer = localAssistantAnswer('Which components contain carbohydrate?', dish, analyseDish(dish));
    expect(answer).toContain('no weight yet');
  });

  it('says unavailable when no carbohydrate range exists', () => {
    const dish = makeDish({
      ingredients: [{ id: 'x', name: 'Mystery dish', grams: null, per100g: null, source: 'unknown', confidence: 'low' }],
      portionGrams: null,
    });
    const answer = localAssistantAnswer('Tell me the carbohydrate amount.', dish, analyseDish(dish));
    expect(answer).toContain('unavailable');
    expect(answer).not.toContain('0 g');
  });

  it('mentions an allergen only when the reference table lists one', () => {
    const dish = makeDish();
    const analysis = analyseDish(dish);
    const cheese = localAssistantAnswer('What is cheddar?', dish, analysis);
    const rice = localAssistantAnswer('What is rice?', dish, analysis);
    expect(cheese).toContain('Common allergen: Milk');
    expect(rice).not.toContain('Common allergen');
  });
});
