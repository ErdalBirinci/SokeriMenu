import type { CarbBasis, NutrientTotals, Per100g, Range } from '../types';

export function roundTo(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

const EMPTY_TOTALS: NutrientTotals = {
  carbohydrate: null,
  carbBasis: 'unknown',
  carbohydrateAvailable: null,
  carbohydrateTotalIncludingFiber: null,
  protein: null,
  fat: null,
  fiber: null,
  energy: null,
};

/**
 * Convert a per-100 g profile to a carbohydrate triple for a known weight.
 * Basis handling:
 * - total basis: available = total - fibre (needs fibre)
 * - available basis: total including fibre = available + fibre (needs fibre)
 * - unknown basis: both conventions stay null; the raw value is kept.
 */
export function deriveCarbs(
  carbohydrate: number | null,
  fiber: number | null,
  basis: CarbBasis,
): Pick<NutrientTotals, 'carbohydrate' | 'carbBasis' | 'carbohydrateAvailable' | 'carbohydrateTotalIncludingFiber'> {
  if (carbohydrate === null) {
    return { carbohydrate: null, carbBasis: basis, carbohydrateAvailable: null, carbohydrateTotalIncludingFiber: null };
  }
  if (basis === 'total') {
    return {
      carbohydrate,
      carbBasis: basis,
      carbohydrateTotalIncludingFiber: carbohydrate,
      carbohydrateAvailable: fiber === null ? null : Math.max(0, carbohydrate - fiber),
    };
  }
  if (basis === 'available') {
    return {
      carbohydrate,
      carbBasis: basis,
      carbohydrateAvailable: carbohydrate,
      carbohydrateTotalIncludingFiber: fiber === null ? null : carbohydrate + fiber,
    };
  }
  return {
    carbohydrate,
    carbBasis: basis,
    carbohydrateAvailable: null,
    carbohydrateTotalIncludingFiber: null,
  };
}

/** Nutrient amounts for a weighed ingredient. Returns null when the profile or weight is missing. */
export function totalsForWeight(per100g: Per100g | null, grams: number | null): NutrientTotals | null {
  if (!per100g || grams === null || !Number.isFinite(grams) || grams < 0) return null;
  const factor = grams / 100;
  const scale = (value: number | null) => (value === null ? null : value * factor);
  const carbs = deriveCarbs(scale(per100g.carbohydrate), scale(per100g.fiber), per100g.carbBasis);
  return {
    ...carbs,
    protein: scale(per100g.protein),
    fat: scale(per100g.fat),
    fiber: scale(per100g.fiber),
    energy: scale(per100g.energy),
  };
}

function sumNullable(values: Array<number | null>): number | null {
  let total: number | null = null;
  for (const value of values) {
    if (value === null) continue;
    total = (total ?? 0) + value;
  }
  return total;
}

/**
 * Sum totals from several ingredients.
 * Convention rule: never mix bases silently. If the basis differs between rows,
 * the aggregate basis is 'unknown' and a warning is produced by the analysis layer.
 */
export function sumTotals(list: NutrientTotals[]): NutrientTotals {
  if (list.length === 0) return { ...EMPTY_TOTALS };
  const bases = new Set(list.map((item) => item.carbBasis).filter((basis) => basis !== 'unknown'));
  const aggregateBasis: CarbBasis = bases.size === 1 ? [...bases][0]! : 'unknown';

  const carbohydrate = sumNullable(list.map((item) => item.carbohydrate));
  const fiber = sumNullable(list.map((item) => item.fiber));
  const hasEveryFibre = list.every((item) => item.fiber !== null);

  let available: number | null = null;
  let totalIncl: number | null = null;
  if (aggregateBasis === 'total' && hasEveryFibre && carbohydrate !== null) {
    totalIncl = carbohydrate;
    available = Math.max(0, carbohydrate - fiber!);
  } else if (aggregateBasis === 'available' && hasEveryFibre && carbohydrate !== null) {
    available = carbohydrate;
    totalIncl = carbohydrate + fiber!;
  }

  return {
    carbohydrate,
    carbBasis: aggregateBasis,
    carbohydrateAvailable: available,
    carbohydrateTotalIncludingFiber: totalIncl,
    protein: sumNullable(list.map((item) => item.protein)),
    fat: sumNullable(list.map((item) => item.fat)),
    fiber,
    energy: sumNullable(list.map((item) => item.energy)),
  };
}

/** Multiply every nutrient by a factor. Used for portions and servings. */
export function scaleTotals(totals: NutrientTotals, factor: number): NutrientTotals {
  const scale = (value: number | null) => (value === null ? null : value * factor);
  return {
    ...totals,
    carbohydrate: scale(totals.carbohydrate),
    carbohydrateAvailable: scale(totals.carbohydrateAvailable),
    carbohydrateTotalIncludingFiber: scale(totals.carbohydrateTotalIncludingFiber),
    protein: scale(totals.protein),
    fat: scale(totals.fat),
    fiber: scale(totals.fiber),
    energy: scale(totals.energy),
  };
}

/** Divide a dish total by its serving count. */
export function perServing(totals: NutrientTotals, servings: number): NutrientTotals {
  return scaleTotals(totals, 1 / Math.max(1, servings));
}

/** Scale a per-serving range to 100 g, using the weight of one serving. */
export function scaleRangeToWeight(range: Range, gramsPerServing: number): Range {
  if (!Number.isFinite(gramsPerServing) || gramsPerServing <= 0) return { low: null, high: null };
  const factor = 100 / gramsPerServing;
  return {
    low: range.low === null ? null : Math.floor(range.low * factor),
    high: range.high === null ? null : Math.ceil(range.high * factor),
  };
}

/** Carbohydrate for display in the chosen convention, with documented fallback. */
export function displayCarbohydrate(
  totals: NutrientTotals,
  basis: 'total' | 'available',
): { value: number | null; assumedConversion: boolean } {
  if (basis === 'total') {
    if (totals.carbohydrateTotalIncludingFiber !== null) {
      return { value: totals.carbohydrateTotalIncludingFiber, assumedConversion: false };
    }
    if (totals.carbohydrate !== null) {
      return { value: totals.carbohydrate, assumedConversion: true };
    }
    return { value: null, assumedConversion: false };
  }
  if (totals.carbohydrateAvailable !== null) {
    return { value: totals.carbohydrateAvailable, assumedConversion: false };
  }
  if (totals.carbohydrate !== null) {
    return { value: totals.carbohydrate, assumedConversion: true };
  }
  return { value: null, assumedConversion: false };
}

