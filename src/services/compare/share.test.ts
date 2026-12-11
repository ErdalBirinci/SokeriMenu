import { describe, expect, it } from 'vitest';
import { decodeComparison, encodeComparison, MAX_SHARE_URL } from './share';

const comparison = {
  basis: 'serving' as const,
  dishes: [
    { name: 'Adana kebap', low: 45, high: 60, confidence: 'medium' as const },
    { name: 'Mercimek çorbası', low: 20, high: 28, confidence: 'high' as const },
  ],
};

describe('comparison links', () => {
  it('round-trips names, ranges and confidence', () => {
    expect(decodeComparison(encodeComparison(comparison))).toEqual(comparison);
  });

  it('rejects malformed or empty tokens without throwing', () => {
    expect(decodeComparison('not-a-real-payload')).toBeNull();
    expect(decodeComparison(null)).toBeNull();
    expect(decodeComparison('')).toBeNull();
  });

  it('rejects an inverted range', () => {
    const bad = encodeComparison({
      basis: 'serving',
      dishes: [{ name: 'Soup', low: 40, high: 20, confidence: 'low' }],
    });
    expect(decodeComparison(bad)).toBeNull();
  });

  it('caps at four dishes and keeps the link under the limit', () => {
    const many = {
      basis: 'serving' as const,
      dishes: Array.from({ length: 8 }, (_, index) => ({
        name: `Dish number ${index} with a long restaurant name`,
        low: 10,
        high: 20,
        confidence: 'low' as const,
      })),
    };
    const token = encodeComparison(many);
    expect(decodeComparison(token)?.dishes).toHaveLength(4);
    const url = `https://erdalbirinci.github.io/SokeriMenu/#/compare?share=${token}`;
    expect(url.length).toBeLessThan(MAX_SHARE_URL);
  });
});
