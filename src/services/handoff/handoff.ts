/**
 * A small handoff file for SokeriPlate.
 *
 * The meal keeps its carbohydrate range: there is deliberately no single
 * carbohydrate value in this format. The file is written on the device and
 * read by SokeriPlate; nothing is uploaded.
 */
import type { Confidence } from '../../types';
import type { MealSummary } from '../../engines/mealEngine';

export interface HandoffDish {
  name: string;
  carbsLow: number | null;
  carbsHigh: number | null;
}

export interface HandoffPayload {
  format: 'sokeri-handoff';
  formatVersion: 1;
  from: 'menu';
  to: 'plate';
  exportedAt: string;
  meal: {
    name: string;
    restaurant: string;
    carbsLow: number;
    carbsHigh: number;
    confidence: Confidence;
    missingInformation: string[];
    dishes: HandoffDish[];
  };
}

export type HandoffResult =
  | { ok: true; payload: HandoffPayload }
  | { ok: false; reason: 'no-range' };

const MAX_MISSING = 12;

function unique(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const value of values) {
    if (!value || seen.has(value)) continue;
    seen.add(value);
    result.push(value);
  }
  return result;
}

function completeRange(
  low: number | null,
  high: number | null,
): { low: number; high: number } | null {
  if (
    low === null ||
    high === null ||
    !Number.isFinite(low) ||
    !Number.isFinite(high) ||
    low < 0 ||
    high < low
  ) {
    return null;
  }
  return { low, high };
}

/**
 * Build the payload from a meal summary. A meal without a complete, finite
 * range cannot become a handoff file: a half range would look like a value.
 */
export function buildHandoff(
  meal: MealSummary,
  options: { name?: string; restaurant?: string; exportedAt?: string } = {},
): HandoffResult {
  const range = completeRange(meal.carbRange.low, meal.carbRange.high);
  if (!range) return { ok: false, reason: 'no-range' };

  const restaurants = unique(
    meal.items.map(({ dish }) => dish.restaurant?.trim() ?? '').filter(Boolean),
  );
  const restaurant = options.restaurant?.trim() || restaurants.join(', ');
  const name = options.name?.trim() || restaurant || 'Restaurant meal';

  const missingInformation = unique(
    meal.items.flatMap(({ dish }) => dish.missingInformation.map((item) => item.trim())),
  );
  if (meal.missingCount > 0) {
    missingInformation.push(
      `${meal.missingCount} ${meal.missingCount === 1 ? 'dish has' : 'dishes have'} no carbohydrate range, so the total does not include them.`,
    );
  }

  return {
    ok: true,
    payload: {
      format: 'sokeri-handoff',
      formatVersion: 1,
      from: 'menu',
      to: 'plate',
      exportedAt: options.exportedAt ?? new Date().toISOString(),
      meal: {
        name,
        restaurant,
        carbsLow: range.low,
        carbsHigh: range.high,
        confidence: meal.confidence ?? 'low',
        missingInformation: missingInformation.slice(0, MAX_MISSING),
        dishes: meal.items.map(({ dish, analysis }) => {
          const range = analysis.perServingRanges.carbohydrate;
          return {
            name: dish.name,
            carbsLow: range.low,
            carbsHigh: range.high,
          };
        }),
      },
    },
  };
}

export function serialiseHandoff(payload: HandoffPayload): string {
  return `${JSON.stringify(payload, null, 2)}\n`;
}

/** A file name that survives every common file system. */
export function handoffFilename(name: string, date = new Date()): string {
  const slug = name
    .replace(/ı/g, 'i')
    .replace(/İ/g, 'I')
    .replace(/ş/g, 's')
    .replace(/Ş/g, 'S')
    .replace(/ğ/g, 'g')
    .replace(/Ğ/g, 'G')
    .replace(/ç/g, 'c')
    .replace(/Ç/g, 'C')
    .replace(/ö/g, 'o')
    .replace(/Ö/g, 'O')
    .replace(/ü/g, 'u')
    .replace(/Ü/g, 'U')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLocaleLowerCase('en')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');

  const stamp = date.toISOString().slice(0, 10);
  return `sokeri-handoff-${slug || 'meal'}-${stamp}.json`;
}
