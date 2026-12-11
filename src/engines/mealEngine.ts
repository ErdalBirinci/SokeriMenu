import type { AnalysisResult, Confidence, Dish, Range } from '../types';
import { analyseDish } from './analysisEngine';

export interface MealItem {
  dish: Dish;
  analysis: AnalysisResult;
  /** How many servings of this dish the meal contains. */
  count: number;
}

export interface MealSummary {
  items: MealItem[];
  /** Sum of one serving of each dish. Missing values stay null. */
  carbRange: Range;
  /** The lowest confidence in the meal, or null for an empty meal. */
  confidence: Confidence | null;
  /** Dishes with a carbohydrate range. */
  knownCount: number;
  /** Dishes without a carbohydrate range. */
  missingCount: number;
}

const CONFIDENCE_RANK: Record<Confidence, number> = { low: 0, medium: 1, high: 2 };

function worst(first: Confidence | null, next: Confidence): Confidence {
  if (first === null) return next;
  return CONFIDENCE_RANK[next] < CONFIDENCE_RANK[first] ? next : first;
}

/**
 * Combine dishes into one meal. Each dish contributes one serving.
 * A missing carbohydrate range is never treated as zero; the total covers
 * only the dishes that have data, and the missing count is reported.
 */
export function summariseMeal(
  dishes: Dish[],
  options: { carbDisplay?: 'total' | 'available' } = {},
  counts: Record<string, number> = {},
): MealSummary {
  const items = dishes.map((dish) => ({
    dish,
    analysis: analyseDish(dish, options),
    count: Math.max(1, Math.round(counts[dish.id] ?? 1)),
  }));
  let low: number | null = null;
  let high: number | null = null;
  let knownCount = 0;
  let confidence: Confidence | null = null;

  for (const { analysis, count } of items) {
    const range = analysis.perServingRanges.carbohydrate;
    confidence = worst(confidence, analysis.confidence);
    if (range.low !== null || range.high !== null) knownCount += 1;
    if (range.low !== null) low = (low ?? 0) + range.low * count;
    if (range.high !== null) high = (high ?? 0) + range.high * count;
  }

  return {
    items,
    carbRange: { low, high },
    confidence,
    knownCount,
    missingCount: items.length - knownCount,
  };
}
