import { describe, expect, it } from 'vitest';
import type { Per100g } from '../types';
import {
  deriveCarbs,
  displayCarbohydrate,
  perServing,
  roundTo,
  scaleRangeToWeight,
  scaleTotals,
  sumTotals,
  totalsForWeight,
} from './nutritionEngine';

const rice: Per100g = {
  carbohydrate: 28,
  carbBasis: 'total',
  protein: 2.7,
  fat: 0.3,
  fiber: 0.4,
  energy: 130,
};

describe('nutritionEngine', () => {
  it('scales per-100 g values by weight', () => {
    const totals = totalsForWeight(rice, 150);
    expect(totals).not.toBeNull();
    expect(totals!.carbohydrate).toBeCloseTo(42, 5);
    expect(totals!.protein).toBeCloseTo(4.05, 5);
    expect(totals!.fat).toBeCloseTo(0.45, 5);
    expect(totals!.fiber).toBeCloseTo(0.6, 5);
    expect(totals!.energy).toBeCloseTo(195, 5);
  });

  it('returns null for a missing weight instead of zero', () => {
    expect(totalsForWeight(rice, null)).toBeNull();
    expect(totalsForWeight(null, 100)).toBeNull();
  });

  it('derives available carbohydrate from a total-basis profile', () => {
    const carbs = deriveCarbs(20, 4, 'total');
    expect(carbs.carbohydrateTotalIncludingFiber).toBe(20);
    expect(carbs.carbohydrateAvailable).toBe(16);
  });

  it('derives total carbohydrate from an available-basis profile', () => {
    const carbs = deriveCarbs(20, 4, 'available');
    expect(carbs.carbohydrateAvailable).toBe(20);
    expect(carbs.carbohydrateTotalIncludingFiber).toBe(24);
  });

  it('does not guess a conversion when fibre is missing', () => {
    const carbs = deriveCarbs(20, null, 'total');
    expect(carbs.carbohydrateAvailable).toBeNull();
    const display = displayCarbohydrate(
      {
        carbohydrate: 20,
        carbBasis: 'total',
        carbohydrateAvailable: null,
        carbohydrateTotalIncludingFiber: 20,
        protein: null,
        fat: null,
        fiber: null,
        energy: null,
      },
      'available',
    );
    expect(display.value).toBe(20);
    expect(display.assumedConversion).toBe(true);
  });

  it('sums nutrients and ignores missing values', () => {
    const a = totalsForWeight(rice, 100)!;
    const b = totalsForWeight(rice, 50)!;
    const sum = sumTotals([a, b]);
    expect(sum.carbohydrate).toBeCloseTo(42, 5);
    expect(sum.carbohydrateAvailable).toBeCloseTo(41.4, 5);
    expect(sumTotals([]).carbohydrate).toBeNull();
  });

  it('marks a mixed carbohydrate basis as unknown', () => {
    const total = totalsForWeight(rice, 100)!;
    const available = totalsForWeight({ ...rice, carbBasis: 'available' }, 100)!;
    const sum = sumTotals([total, available]);
    expect(sum.carbBasis).toBe('unknown');
    expect(sum.carbohydrateAvailable).toBeNull();
    expect(sum.carbohydrate).toBeCloseTo(56, 5);
  });

  it('scales and divides totals', () => {
    const totals = totalsForWeight(rice, 200)!;
    expect(scaleTotals(totals, 0.5).carbohydrate).toBeCloseTo(28, 5);
    expect(perServing(totals, 4).carbohydrate).toBeCloseTo(14, 5);
    expect(perServing(totals, 0).carbohydrate).toBeCloseTo(56, 5);
  });

  it('rounds symmetrically', () => {
    expect(roundTo(12.35, 1)).toBe(12.4);
    expect(roundTo(12.34, 1)).toBe(12.3);
  });

  it('scales a serving range to 100 g', () => {
    expect(scaleRangeToWeight({ low: 46, high: 54 }, 230)).toEqual({ low: 20, high: 24 });
    expect(scaleRangeToWeight({ low: null, high: 54 }, 0)).toEqual({ low: null, high: null });
  });
});
