import type { Per100g } from '../../types';
import type { IngredientReference } from '../../data/ingredients';
import { createId, nowIso } from '../../utils/id';

export interface CustomFood {
  id: string;
  name: string;
  per100g: Per100g;
  sourceName?: string;
  sourceUrl?: string;
  /** ISO date when the values were read or entered. */
  retrievedAt: string;
  createdAt: string;
}

const KEY = 'sokerimenu.foods.v1';

function isCustomFood(value: unknown): value is CustomFood {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CustomFood>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    Boolean(item.per100g) &&
    typeof item.per100g === 'object'
  );
}

export function loadCustomFoods(): CustomFood[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    return Array.isArray(data) ? data.filter(isCustomFood) : [];
  } catch {
    return [];
  }
}

function persist(foods: CustomFood[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(foods));
  } catch {
    /* storage can be blocked; the food still works until the tab closes */
  }
}

export function saveCustomFood(food: Omit<CustomFood, 'id' | 'createdAt'>): CustomFood {
  const entry: CustomFood = {
    ...food,
    id: createId('food'),
    createdAt: nowIso(),
  };
  persist([entry, ...loadCustomFoods()]);
  return entry;
}

export function deleteCustomFood(id: string): void {
  persist(loadCustomFoods().filter((food) => food.id !== id));
}

export function clearCustomFoods(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* storage can be blocked */
  }
}

/** Merge custom foods from a backup. Invalid records are skipped. */
export function importCustomFoods(raw: unknown): void {
  if (!Array.isArray(raw)) return;
  const incoming = raw.filter(isCustomFood);
  if (incoming.length === 0) return;
  const merged = new Map(loadCustomFoods().map((food) => [food.id, food]));
  for (const food of incoming) merged.set(food.id, food);
  persist([...merged.values()]);
}

export function customFoodToReference(food: CustomFood): IngredientReference {
  return {
    id: food.id,
    name: food.name,
    aliases: [],
    category: 'custom',
    per100g: food.per100g,
    sourceName: food.sourceName ?? 'Your input',
    sourceUrl: food.sourceUrl,
    retrievedAt: food.retrievedAt,
    custom: true,
  };
}
