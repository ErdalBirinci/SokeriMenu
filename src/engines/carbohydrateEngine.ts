import type { Confidence } from '../types';

/**
 * Uncertainty model for carbohydrate estimates.
 *
 * These bands are product decisions, not measured data:
 * - calculated from weighed ingredients and a stated reference: ±10 %
 * - calculated with some missing weights or AI components: ±20 %
 * - mostly assumptions: ±35 %
 * The bands never go below 0 g.
 */
export const CARB_UNCERTAINTY_PERCENT: Record<Confidence, number> = {
  high: 10,
  medium: 20,
  low: 35,
};
