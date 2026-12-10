import type { AnalysisResult, Dish, Ingredient, Per100g } from '../../types';
import type { IngredientReference } from '../../data/ingredients';
import type { AiDishPayload } from '../ai/types';
import { createId, nowIso } from '../../utils/id';

export function createEmptyDish(name = ''): Dish {
  const timestamp = nowIso();
  return {
    id: createId('dish'),
    name,
    ingredients: [],
    servings: 1,
    portionGrams: null,
    source: 'manual',
    confidence: 'medium',
    missingInformation: [],
    allergens: [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function ingredientFromReference(reference: IngredientReference, grams: number | null = null): Ingredient {
  return {
    id: createId('ing'),
    name: reference.name,
    category: reference.category,
    grams,
    per100g: reference.per100g,
    typicalPortionGrams: reference.typicalPortionGrams,
    source: 'database',
    confidence: 'medium',
    sourceRef: reference.sourceName
      ? { name: reference.sourceName, url: reference.sourceUrl, retrievedAt: reference.retrievedAt }
      : {
          name: 'SokeriMenu reference table',
          detail: 'Approximate values per 100 g.',
          retrievedAt: '2026-12-10',
        },
  };
}

/** Copy a dish with new IDs so it can be reused without changing the saved record. */
export function duplicateDish(dish: Dish): Dish {
  const timestamp = nowIso();
  return {
    ...dish,
    id: createId('dish'),
    ingredients: dish.ingredients.map((ingredient) => ({ ...ingredient, id: createId('ing') })),
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}

export function createCustomIngredient(name: string, grams: number | null, per100g: Per100g | null = null): Ingredient {
  return {
    id: createId('ing'),
    name,
    grams,
    per100g,
    source: 'user',
    confidence: per100g ? 'medium' : 'low',
    sourceRef: per100g ? { name: 'Your input' } : undefined,
  };
}


/** Convert an AI estimate into a dish. AI values stay marked as estimates. */
export function buildDishFromAiPayload(payload: AiDishPayload, restaurant?: string): Dish {
  const ingredients: Ingredient[] = payload.components.map((component) => ({
    id: createId('ing'),
    name: component.name,
    grams: component.grams,
    per100g: null,
    estimate: {
      carbohydrate: component.carbohydrate,
      protein: component.protein,
      fat: component.fat,
      fiber: component.fiber,
      energy: component.energy,
    },
    source: 'ai',
    confidence: component.confidence,
    possible: component.possible,
    note: component.possible ? 'Possible component, not confirmed.' : undefined,
  }));
  const allWeighed = ingredients.every((item) => item.grams !== null);
  const portionGrams = allWeighed
    ? ingredients.reduce((sum, item) => sum + (item.grams ?? 0), 0)
    : null;
  const timestamp = nowIso();
  return {
    id: createId('dish'),
    name: payload.dishName,
    restaurant,
    ingredients: ingredients.length > 0 ? ingredients : [],
    servings: 1,
    portionGrams: portionGrams && portionGrams > 0 ? Math.round(portionGrams) : null,
    source: 'photo',
    confidence: payload.confidence,
    missingInformation: payload.missingInformation,
    allergens: payload.explicitAllergens,
    notes: payload.assumptions.length > 0 ? payload.assumptions.join('\n') : undefined,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
}


/** One-line context for the AI assistant. Contains no image data. */
export function analysisSummary(dish: Dish, analysis: AnalysisResult): string {
  const carbs = analysis.perServingRanges.carbohydrate;
  const carbText = carbs.low === null || carbs.high === null ? 'unavailable' : `${carbs.low}-${carbs.high} g`;
  const protein = analysis.perServingRanges.protein;
  const proteinText = protein.low === null || protein.high === null ? 'unavailable' : `${protein.low}-${protein.high} g`;
  return [
    `Carbohydrate per serving: ${carbText}`,
    `Protein per serving: ${proteinText}`,
    `Portion: ${dish.portionGrams ? `${dish.portionGrams} g` : 'unknown'}`,
    `Method: ${analysis.method}`,
    `Confidence: ${analysis.confidence}`,
  ].join('; ');
}
