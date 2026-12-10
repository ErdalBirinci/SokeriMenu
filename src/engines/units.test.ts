import { describe, expect, it } from 'vitest';
import { formatWeight, gramsToUnit, massToGrams, parseNumber, toGrams, volumeToGrams } from './units';

describe('units', () => {
  it('converts mass units to grams', () => {
    expect(massToGrams(1, 'kg')).toBe(1000);
    expect(massToGrams(1, 'lb')).toBeCloseTo(453.59237, 4);
    expect(massToGrams(2, 'oz')).toBeCloseTo(56.699, 2);
  });

  it('converts volume with an explicit density', () => {
    expect(volumeToGrams(1, 'cup')).toBeCloseTo(236.588, 2);
    expect(volumeToGrams(1, 'tbsp', 1.03)).toBeCloseTo(15.23, 1);
  });

  it('dispatches on unit type', () => {
    expect(toGrams(100, 'g')).toBe(100);
    expect(toGrams(1, 'dl')).toBeCloseTo(100, 5);
  });

  it('converts grams back to a unit', () => {
    expect(gramsToUnit(1000, 'kg')).toBeCloseTo(1, 5);
    expect(gramsToUnit(236.5882365, 'cup')).toBeCloseTo(1, 4);
  });

  it('parses comma and dot decimals', () => {
    expect(parseNumber('12.5')).toBe(12.5);
    expect(parseNumber('12,5')).toBe(12.5);
    expect(parseNumber(' 1 000 ')).toBe(1000);
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('abc')).toBeNull();
  });

  it('formats weights for metric and imperial users', () => {
    expect(formatWeight(250, 'metric')).toBe('250 g');
    expect(formatWeight(1250, 'metric')).toBe('1.25 kg');
    expect(formatWeight(null, 'metric')).toBe('Unavailable');
    expect(formatWeight(28.349523125, 'imperial')).toContain('oz');
  });
});
