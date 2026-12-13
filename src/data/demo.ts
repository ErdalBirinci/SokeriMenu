import type { Dish, Ingredient } from '../types';
import { getReference } from './ingredients';
import { createId, nowIso } from '../utils/id';

/**
 * Demonstration data. Every demo dish is labelled in the interface and in
 * `notes`, so it can never be mistaken for a live analysis of the user's food.
 */

function fromReference(referenceId: string, grams: number | null): Ingredient {
  const reference = getReference(referenceId);
  if (!reference) throw new Error(`Unknown reference: ${referenceId}`);
  return {
    id: createId('ing'),
    name: reference.name,
    category: reference.category,
    grams,
    per100g: reference.per100g,
    source: 'database',
    confidence: 'high',
    sourceRef: {
      name: 'SokeriMenu reference table',
      detail: 'Approximate values per 100 g.',
      retrievedAt: '2026-12-10',
    },
  };
}

function baseDish(overrides: Partial<Dish> & Pick<Dish, 'name' | 'ingredients'>): Dish {
  const timestamp = nowIso();
  return {
    id: createId('demo'),
    description: undefined,
    restaurant: undefined,
    servings: 1,
    portionGrams: null,
    source: 'manual',
    confidence: 'medium',
    missingInformation: [],
    allergens: [],
    notes: 'Demonstration data — not a real analysis.',
    createdAt: timestamp,
    updatedAt: timestamp,
    ...overrides,
  };
}

export function createDemoDishes(): Dish[] {
  const burger = baseDish({
    name: 'Homemade burger',
    description: 'Demonstration dish with weighed ingredients.',
    ingredients: [
      fromReference('burger-bun', 75),
      fromReference('beef-patty', 120),
      fromReference('cheddar', 20),
      fromReference('tomato', 30),
      fromReference('lettuce', 15),
      fromReference('mayonnaise', 20),
    ],
    portionGrams: 280,
    confidence: 'high',
    notes: 'Demonstration data — weighed ingredients from the reference table.',
  });

  const chickenPasta = baseDish({
    name: 'Chicken pasta',
    description: 'Demonstration of a photo-type estimate with ranges.',
    source: 'photo',
    confidence: 'medium',
    portionGrams: 350,
    missingInformation: ['Exact weight of the pasta', 'Oil used during cooking'],
    ingredients: [
      {
        id: createId('ing'),
        name: 'Cooked pasta',
        grams: 250,
        per100g: null,
        estimate: {
          carbohydrate: { low: 50, high: 65 },
          protein: { low: 8, high: 12 },
          fat: { low: 2, high: 6 },
          fiber: { low: 2, high: 4 },
          energy: { low: 380, high: 470 },
        },
        source: 'ai',
        confidence: 'medium',
      },
      {
        id: createId('ing'),
        name: 'Tomato sauce',
        grams: 80,
        per100g: null,
        estimate: {
          carbohydrate: { low: 6, high: 12 },
          protein: { low: 1, high: 3 },
          fat: { low: 3, high: 8 },
          fiber: { low: 1, high: 3 },
          energy: { low: 60, high: 120 },
        },
        source: 'ai',
        confidence: 'medium',
      },
      {
        id: createId('ing'),
        name: 'Grilled chicken',
        grams: 100,
        per100g: null,
        estimate: {
          carbohydrate: { low: 0, high: 2 },
          protein: { low: 20, high: 28 },
          fat: { low: 3, high: 8 },
          fiber: { low: 0, high: 0 },
          energy: { low: 140, high: 210 },
        },
        source: 'ai',
        confidence: 'medium',
      },
      {
        id: createId('ing'),
        name: 'Possible cooking oil',
        grams: 10,
        per100g: null,
        estimate: {
          carbohydrate: { low: 0, high: 0 },
          protein: { low: 0, high: 0 },
          fat: { low: 8, high: 12 },
          fiber: { low: 0, high: 0 },
          energy: { low: 70, high: 110 },
        },
        source: 'ai',
        confidence: 'low',
        possible: true,
      },
    ],
    notes: 'Demonstration data — ranges are illustrative, not a live AI answer.',
  });

  const teriyaki = baseDish({
    name: 'Teriyaki salmon bowl',
    description: 'Salmon, jasmine rice, teriyaki glaze, edamame, pickled cucumber.',
    restaurant: 'Demo Kitchen',
    source: 'menu',
    confidence: 'low',
    missingInformation: ['Portion weight is not stated on the menu.', 'Amount of glaze is not stated.'],
    ingredients: [
      fromReference('salmon', null),
      fromReference('cooked-rice', null),
      fromReference('teriyaki-sauce', null),
      fromReference('cucumber', null),
    ],
    notes: 'Demonstration data — a menu dish before the user adds weights.',
  });

  // Saved in this order: the fully weighed burger is written last, so the
  // library (newest first) opens on a dish with numbers instead of dashes.
  return [teriyaki, chickenPasta, burger];
}
