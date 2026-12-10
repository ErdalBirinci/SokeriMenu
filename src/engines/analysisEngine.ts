import type {
  AnalysisResult,
  Dish,
  Ingredient,
  NutrientRangeSet,
  NutrientTotals,
  Range,
} from '../types';
import { classifyConfidence } from './confidenceEngine';
import { CARB_UNCERTAINTY_PERCENT } from './carbohydrateEngine';
import { clamp, displayCarbohydrate, roundTo, sumTotals, totalsForWeight } from './nutritionEngine';

interface AnalysisOptions {
  /** Carbohydrate convention shown first in the interface. */
  carbDisplay?: 'total' | 'available';
}

interface Contribution {
  ingredient: Ingredient;
  method: 'calculated' | 'estimated' | 'none';
  totals: NutrientTotals | null;
  ranges: NutrientRangeSet | null;
  weight: number;
}

function emptyRanges(): NutrientRangeSet {
  return {
    carbohydrate: { low: null, high: null },
    protein: { low: null, high: null },
    fat: { low: null, high: null },
    fiber: { low: null, high: null },
    energy: { low: null, high: null },
  };
}

function multiplyRange(range: Range, factor: number): Range {
  // Round outward so per-serving ranges never look tighter than the model allows.
  return {
    low: range.low === null ? null : Math.floor(range.low * factor),
    high: range.high === null ? null : Math.ceil(range.high * factor),
  };
}

function combineRange(
  calculated: number | null,
  estimates: Range[],
  percent: number,
): Range {
  let low: number | null = null;
  let high: number | null = null;
  if (calculated !== null) {
    low = calculated * (1 - percent);
    high = calculated * (1 + percent);
  }
  for (const range of estimates) {
    if (range.low !== null) low = (low ?? 0) + range.low;
    if (range.high !== null) high = (high ?? 0) + range.high;
  }
  // Round outward so the published range is never narrower than the model.
  if (low !== null) low = Math.floor(Math.max(0, low));
  if (high !== null) high = Math.ceil(Math.max(0, high));
  if (low !== null && high !== null && high < low) [low, high] = [high, low];
  return { low, high };
}

/**
 * Analyse one dish.
 *
 * The AI is never allowed to do the arithmetic for weighed ingredients:
 * this function calculates them from reference values. AI values are treated
 * as ranges and reported separately as assumptions.
 */
export function analyseDish(dish: Dish, options: AnalysisOptions = {}): AnalysisResult {
  const carbDisplay = options.carbDisplay ?? 'total';
  const servings = Math.max(1, dish.servings);
  const ingredients = dish.ingredients;

  const contributions: Contribution[] = ingredients.map((ingredient) => {
    const calculated = ingredient.per100g ? totalsForWeight(ingredient.per100g, ingredient.grams) : null;
    if (calculated) {
      return { ingredient, method: 'calculated', totals: calculated, ranges: null, weight: ingredient.grams ?? 0 };
    }
    if (ingredient.estimate) {
      return {
        ingredient,
        method: 'estimated',
        totals: null,
        ranges: ingredient.estimate,
        weight: ingredient.grams ?? 0,
      };
    }
    return { ingredient, method: 'none', totals: null, ranges: null, weight: ingredient.grams ?? 0 };
  });

  const warnings: string[] = [];
  const assumptions: string[] = [];
  const calculated = contributions.filter((item) => item.method === 'calculated');
  const estimated = contributions.filter((item) => item.method === 'estimated');
  const unknown = contributions.filter((item) => item.method === 'none');

  const confidence = classifyConfidence({
    totalIngredients: ingredients.length,
    weighedIngredients: calculated.filter((item) => item.ingredient.grams !== null).length,
    referencedIngredients: ingredients.filter((item) => item.per100g !== null).length,
    estimatedIngredients: estimated.length,
    possibleIngredients: ingredients.filter((item) => item.possible).length,
    hasPortionWeight: dish.portionGrams !== null && dish.portionGrams > 0,
    missingInfoCount: dish.missingInformation.length,
  });

  const exactTotal = calculated.length > 0 ? sumTotals(calculated.map((item) => item.totals!)) : null;

  if (calculated.length === 0 && estimated.length === 0) {
    return {
      dishId: dish.id,
      method: 'insufficient',
      perServingRanges: emptyRanges(),
      totalRanges: emptyRanges(),
      exactTotal: null,
      confidence: 'low',
      coverage: 0,
      warnings: ['More information is needed for a reliable estimate.'],
      assumptions,
    };
  }

  const percent = CARB_UNCERTAINTY_PERCENT[confidence.confidence] / 100;

  // Carbohydrate: calculated part in the chosen convention, estimated parts as given.
  const calculatedCarbs =
    exactTotal === null ? null : displayCarbohydrate(exactTotal, carbDisplay).value;
  const estimatedCarbs = estimated
    .map((item) => item.ranges!.carbohydrate)
    .filter((range) => range.low !== null || range.high !== null);

  const totalRanges: NutrientRangeSet = {
    carbohydrate: combineRange(calculatedCarbs, estimatedCarbs, percent),
    protein: combineRange(
      exactTotal?.protein ?? null,
      estimated.map((item) => item.ranges!.protein),
      percent,
    ),
    fat: combineRange(
      exactTotal?.fat ?? null,
      estimated.map((item) => item.ranges!.fat),
      percent,
    ),
    fiber: combineRange(
      exactTotal?.fiber ?? null,
      estimated.map((item) => item.ranges!.fiber),
      percent,
    ),
    energy: combineRange(
      exactTotal?.energy ?? null,
      estimated.map((item) => item.ranges!.energy),
      percent,
    ),
  };

  const perServingRanges: NutrientRangeSet = {
    carbohydrate: multiplyRange(totalRanges.carbohydrate, 1 / servings),
    protein: multiplyRange(totalRanges.protein, 1 / servings),
    fat: multiplyRange(totalRanges.fat, 1 / servings),
    fiber: multiplyRange(totalRanges.fiber, 1 / servings),
    energy: multiplyRange(totalRanges.energy, 1 / servings),
  };

  const method: AnalysisResult['method'] =
    unknown.length > 0 || (calculated.length > 0 && estimated.length > 0)
      ? 'mixed'
      : estimated.length > 0
        ? 'estimated'
        : 'calculated';

  const knownWeights = contributions.reduce((sum, item) => sum + item.weight, 0);
  const usableWeights = contributions
    .filter((item) => item.method !== 'none')
    .reduce((sum, item) => sum + item.weight, 0);
  const coverage =
    knownWeights > 0 ? clamp(usableWeights / knownWeights, 0, 1) : clamp((calculated.length + estimated.length) / Math.max(1, ingredients.length), 0, 1);

  if (unknown.length > 0) {
    warnings.push(
      `${unknown.length} ingredient${unknown.length === 1 ? ' has' : 's have'} no weight or nutrient data. The estimate covers only the known part.`,
    );
  }
  if (estimated.length > 0) {
    warnings.push('Some values are visual or textual estimates, not measured or weighed values.');
    assumptions.push('Estimated component amounts come from the provider or from you. They are assumptions about weight and recipe.');
    assumptions.push('Estimated carbohydrate ranges are treated as total carbohydrate (fibre included).');
  }
  if (exactTotal && exactTotal.carbBasis === 'unknown' && calculated.length > 0) {
    warnings.push('At least one carbohydrate value did not state whether fibre is included.');
  }
  if (ingredients.some((item) => item.possible)) {
    assumptions.push('Possible ingredients are included at an assumed amount. Remove them if they are not in the dish.');
  }
  if (calculated.length > 0) {
    assumptions.push(
      carbDisplay === 'available'
        ? 'Weighed ingredients use available carbohydrate (fibre excluded) where the reference states it.'
        : 'Weighed ingredients use total carbohydrate (fibre included) where the reference states it.',
    );
  }
  assumptions.push('Values scale proportionally with portion size. Recipes that do not scale evenly need component-by-component changes.');

  // Confidence comes from the current data, not from where the dish first came from.
  // If the user later adds weights, the confidence can rise.
  return {
    dishId: dish.id,
    method,
    perServingRanges,
    totalRanges,
    exactTotal,
    confidence: confidence.confidence,
    coverage: roundTo(coverage, 2),
    warnings: [...warnings, ...confidence.reasons.filter((reason) => reason.startsWith('No ingredient weight'))],
    assumptions,
  };
}

