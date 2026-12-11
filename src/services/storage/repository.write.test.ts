import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Dish, HistoryEntry, OutcomeRecord, SavedDish, SavedMenu } from '../../types';

const { putRecord } = vi.hoisted(() => ({ putRecord: vi.fn() }));

vi.mock('./db', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./db')>();
  return {
    ...actual,
    putRecord: (...args: Parameters<typeof actual.putRecord>) => putRecord(...args),
  };
});

import { importBundle, saveDish } from './repository';

const dish: Dish = {
  id: 'dish-1',
  name: 'Lentil soup',
  ingredients: [
    {
      id: 'ingredient-1',
      name: 'Red lentils',
      grams: 200,
      per100g: {
        carbohydrate: 20,
        carbBasis: 'total',
        protein: 9,
        fat: 1,
        fiber: 8,
        energy: 116,
      },
      source: 'database',
      confidence: 'high',
    },
  ],
  servings: 1,
  portionGrams: 300,
  source: 'manual',
  confidence: 'high',
  missingInformation: [],
  allergens: [],
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

const savedDish: SavedDish = {
  id: 'saved-1',
  dish,
  favorite: false,
  tags: [],
  userNotes: '',
  sourceLabel: 'Manual entry',
  savedAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

const history: HistoryEntry = {
  id: 'history-1',
  dish,
  result: {
    carbsPerServingLow: 40,
    carbsPerServingHigh: 44,
    confidence: 'high',
    method: 'calculated',
  },
  createdAt: '2026-12-11T10:00:00.000Z',
};

const menu: SavedMenu = {
  id: 'menu-1',
  restaurant: 'Backup Bistro',
  menuText: 'MAINS\nLentil soup 8.50',
  itemCount: 1,
  sections: ['MAINS'],
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

const outcome: OutcomeRecord = {
  id: 'outcome-1',
  dishKey: 'lentil-soup',
  dishName: 'Lentil soup',
  direction: 'about',
  note: '',
  createdAt: '2026-12-11T10:00:00.000Z',
};

beforeEach(() => {
  putRecord.mockReset();
});

describe('a failed write is never reported as saved', () => {
  it('returns false from saveDish when the store refuses the write', async () => {
    putRecord.mockResolvedValue(false);

    await expect(saveDish(savedDish)).resolves.toBe(false);
  });

  it('returns true from saveDish only when the store accepted the write', async () => {
    putRecord.mockResolvedValue(true);

    await expect(saveDish(savedDish)).resolves.toBe(true);
    expect(putRecord).toHaveBeenCalledWith('dishes', expect.objectContaining({ id: 'saved-1' }));
  });
});

describe('import counts follow the write results', () => {
  it('counts only the records the store accepted', async () => {
    putRecord.mockImplementation(async (store: string) => store !== 'menus');

    const result = await importBundle({
      app: 'SokeriMenu',
      schema: 2,
      dishes: [savedDish],
      history: [history],
      menus: [menu],
      outcomes: [outcome],
    });

    expect(result).toEqual({
      dishes: 1,
      history: 1,
      menus: 0,
      outcomes: 1,
      failed: 1,
      skipped: 0,
    });
  });

  it('reports every refused write and no false success', async () => {
    putRecord.mockResolvedValue(false);

    const result = await importBundle({
      app: 'SokeriMenu',
      schema: 2,
      dishes: [savedDish],
      history: [history],
      menus: [menu],
      outcomes: [outcome],
    });

    expect(result).toEqual({
      dishes: 0,
      history: 0,
      menus: 0,
      outcomes: 0,
      failed: 4,
      skipped: 0,
    });
  });
});
