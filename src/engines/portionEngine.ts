import type { Dish, Ingredient } from '../types';

/** Sum of ingredient weights that are known. */
function knownWeight(ingredients: Ingredient[]): number {
  return ingredients.reduce((sum, item) => sum + (item.grams ?? 0), 0);
}

/** Weight of the dish used for scaling: stated portion weight, else the sum of weighed ingredients. */
export function baseWeight(dish: Dish): number | null {
  if (dish.portionGrams !== null && dish.portionGrams > 0) return dish.portionGrams;
  const sum = knownWeight(dish.ingredients);
  return sum > 0 ? sum : null;
}

interface ScaleResult {
  dish: Dish;
  /** False when some component has no weight and could not be scaled. */
  proportional: boolean;
  factor: number;
  warnings: string[];
}

function scaleEstimate(ingredient: Ingredient, factor: number): Ingredient['estimate'] {
  if (!ingredient.estimate) return ingredient.estimate;
  const scaleRange = (range: { low: number | null; high: number | null }) => ({
    low: range.low === null ? null : range.low * factor,
    high: range.high === null ? null : range.high * factor,
  });
  return {
    carbohydrate: scaleRange(ingredient.estimate.carbohydrate),
    protein: scaleRange(ingredient.estimate.protein),
    fat: scaleRange(ingredient.estimate.fat),
    fiber: scaleRange(ingredient.estimate.fiber),
    energy: scaleRange(ingredient.estimate.energy),
  };
}

/**
 * Scale a dish by a factor. Foods are assumed to be homogeneous unless the user
 * changes individual components; that assumption is reported to the interface.
 */
export function scaleDish(dish: Dish, factor: number): ScaleResult {
  if (!Number.isFinite(factor) || factor <= 0) {
    return { dish, proportional: true, factor: 1, warnings: ['The portion factor must be greater than zero.'] };
  }
  const warnings: string[] = [];
  const unknown = dish.ingredients.filter((item) => item.grams === null && item.estimate);
  if (unknown.length > 0) {
    warnings.push('Some estimated components have no weight, so they were scaled by the same factor.');
  }
  const ingredients = dish.ingredients.map((item) => {
    const grams = item.grams === null ? null : Math.round(item.grams * factor * 10) / 10;
    return { ...item, grams, estimate: scaleEstimate(item, factor) };
  });
  const portionGrams = dish.portionGrams === null ? null : Math.round(dish.portionGrams * factor * 10) / 10;
  return {
    dish: { ...dish, ingredients, portionGrams, updatedAt: new Date().toISOString() },
    proportional: true,
    factor,
    warnings,
  };
}

/** Set the total portion weight in grams. Requires a known base weight to scale from. */
export function applyPortionGrams(dish: Dish, targetGrams: number): ScaleResult {
  const base = baseWeight(dish);
  if (base === null) {
    return {
      dish,
      proportional: false,
      factor: 1,
      warnings: ['No base weight is known. Add ingredient weights before you change the portion weight.'],
    };
  }
  if (!Number.isFinite(targetGrams) || targetGrams <= 0) {
    return { dish, proportional: false, factor: 1, warnings: ['Enter a portion weight greater than zero.'] };
  }
  const result = scaleDish(dish, targetGrams / base);
  if (result.dish.portionGrams !== null) {
    // Remove rounding drift from the requested target.
    result.dish = { ...result.dish, portionGrams: targetGrams };
  }
  return result;
}

/** Number of servings is independent of portion weight; it only divides the total. */
export function setServings(dish: Dish, servings: number): Dish {
  const safe = Math.min(100, Math.max(0.25, servings));
  return { ...dish, servings: safe, updatedAt: new Date().toISOString() };
}
