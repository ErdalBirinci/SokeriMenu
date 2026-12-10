import type { Confidence } from '../types';
import { clamp, roundTo } from './nutritionEngine';

interface ConfidenceInput {
  totalIngredients: number;
  /** Ingredients that have both a weight and reference values. */
  weighedIngredients: number;
  /** Ingredients that have reference values per 100 g. */
  referencedIngredients: number;
  /** Ingredients represented only by an AI or user estimate. */
  estimatedIngredients: number;
  /** Ingredients that are possible but not explicitly listed. */
  possibleIngredients: number;
  hasPortionWeight: boolean;
  missingInfoCount: number;
}

interface ConfidenceResult {
  confidence: Confidence;
  score: number;
  reasons: string[];
}

const HIGH_THRESHOLD = 0.75;
const MEDIUM_THRESHOLD = 0.45;

/**
 * Deterministic confidence classification. Same input always gives the same result.
 * The score is a transparency device, not a statistical probability.
 */
export function classifyConfidence(input: ConfidenceInput): ConfidenceResult {
  const reasons: string[] = [];
  const total = Math.max(0, input.totalIngredients);

  if (total === 0) {
    return {
      confidence: 'low',
      score: 0,
      reasons: ['No ingredients are defined, so no estimate is possible.'],
    };
  }

  const estimatedShare = input.estimatedIngredients / total;
  // An estimated component carries information, but less than a weighed value.
  const knownShare = (input.weighedIngredients + input.estimatedIngredients * 0.6) / total;
  const referencedShare = input.referencedIngredients / total;
  const possibleShare = input.possibleIngredients / total;

  let score = 0.2 + 0.45 * knownShare + 0.15 * referencedShare;
  if (input.hasPortionWeight) score += 0.1;
  if (input.missingInfoCount === 0) score += 0.1;
  score -= 0.08 * possibleShare;
  if (input.estimatedIngredients > 0) {
    score -= 0.05 * estimatedShare;
    // A dish built only from visual estimates can never be high confidence.
    score = Math.min(score, 0.74);
  }

  if (input.weighedIngredients === 0 && input.estimatedIngredients === 0) {
    score = Math.min(score, 0.65);
    reasons.push('No ingredient weight is known; portions are assumed.');
  }
  if (input.estimatedIngredients > 0) {
    reasons.push('Some components are visual or textual estimates, not weighed values.');
  }
  if (input.possibleIngredients > 0) {
    reasons.push('Some ingredients are possible rather than listed.');
  }
  if (input.missingInfoCount > 0) {
    reasons.push(`${input.missingInfoCount} detail(s) that affect the estimate are missing.`);
  }
  if (input.weighedIngredients === total && input.missingInfoCount === 0) {
    reasons.push('Every ingredient has a weight and a nutrient reference.');
  }

  const bounded = roundTo(clamp(score, 0, 1), 2);
  const confidence: Confidence =
    bounded >= HIGH_THRESHOLD ? 'high' : bounded >= MEDIUM_THRESHOLD ? 'medium' : 'low';

  return { confidence, score: bounded, reasons };
}
