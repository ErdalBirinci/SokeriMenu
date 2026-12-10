import { describe, expect, it } from 'vitest';
import { classifyConfidence } from './confidenceEngine';

describe('confidenceEngine', () => {
  it('returns low confidence when nothing is defined', () => {
    const result = classifyConfidence({
      totalIngredients: 0,
      weighedIngredients: 0,
      referencedIngredients: 0,
      estimatedIngredients: 0,
      possibleIngredients: 0,
      hasPortionWeight: false,
      missingInfoCount: 0,
    });
    expect(result.confidence).toBe('low');
    expect(result.score).toBe(0);
  });

  it('returns high confidence for a fully weighed, referenced dish', () => {
    const result = classifyConfidence({
      totalIngredients: 5,
      weighedIngredients: 5,
      referencedIngredients: 5,
      estimatedIngredients: 0,
      possibleIngredients: 0,
      hasPortionWeight: true,
      missingInfoCount: 0,
    });
    expect(result.confidence).toBe('high');
    expect(result.reasons).toContain('Every ingredient has a weight and a nutrient reference.');
  });

  it('caps confidence when no weight is known', () => {
    const result = classifyConfidence({
      totalIngredients: 3,
      weighedIngredients: 0,
      referencedIngredients: 3,
      estimatedIngredients: 0,
      possibleIngredients: 0,
      hasPortionWeight: false,
      missingInfoCount: 0,
    });
    expect(result.confidence).not.toBe('high');
    expect(result.reasons.some((reason) => reason.includes('No ingredient weight'))).toBe(true);
  });

  it('lowers confidence for possible and missing information', () => {
    const base = {
      totalIngredients: 4,
      weighedIngredients: 4,
      referencedIngredients: 4,
      estimatedIngredients: 0,
      possibleIngredients: 0,
      hasPortionWeight: true,
      missingInfoCount: 0,
    };
    const clean = classifyConfidence(base);
    const messy = classifyConfidence({ ...base, possibleIngredients: 3, missingInfoCount: 3 });
    expect(messy.score).toBeLessThan(clean.score);
  });

  it('is deterministic', () => {
    const input = {
      totalIngredients: 6,
      weighedIngredients: 3,
      referencedIngredients: 5,
      estimatedIngredients: 1,
      possibleIngredients: 1,
      hasPortionWeight: false,
      missingInfoCount: 2,
    };
    expect(classifyConfidence(input)).toEqual(classifyConfidence(input));
  });
});
