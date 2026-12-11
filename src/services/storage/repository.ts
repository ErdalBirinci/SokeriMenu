import type { Dish, HistoryEntry, OutcomeRecord, SavedDish, SavedMenu, Settings } from '../../types';
import { analyseDish } from '../../engines/analysisEngine';
import { createId, nowIso } from '../../utils/id';
import { importCustomFoods, loadCustomFoods, type CustomFood } from '../food/customFoods';
import { clearStore, deleteRecord, getAll, putRecord, clearDatabase } from './db';

/**
 * 2 adds the saved-menu shelf and the outcome notes. A schema 1 file still
 * imports; an older app refuses this file instead of dropping the new stores.
 */
const EXPORT_SCHEMA_VERSION = 2;

interface ExportBundle {
  app: 'SokeriMenu';
  schema: number;
  exportedAt: string;
  settings?: Settings;
  dishes: SavedDish[];
  history: HistoryEntry[];
  foods?: CustomFood[];
  menus?: SavedMenu[];
  outcomes?: OutcomeRecord[];
}

export async function loadSavedDishes(): Promise<SavedDish[]> {
  const all = await getAll<SavedDish>('dishes');
  return all.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}

/** True only when the store accepted the write, so a quota failure is never shown as saved. */
export async function saveDish(entry: SavedDish): Promise<boolean> {
  const stored: SavedDish = { ...entry, updatedAt: nowIso() };
  return putRecord('dishes', stored);
}

export async function removeSavedDish(id: string): Promise<void> {
  await deleteRecord('dishes', id);
}

export async function loadHistory(): Promise<HistoryEntry[]> {
  const all = await getAll<HistoryEntry>('history');
  return all.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function addHistoryEntry(dish: Dish, result: HistoryEntry['result']): Promise<HistoryEntry> {
  const entry: HistoryEntry = {
    id: createId('history'),
    dish,
    result,
    createdAt: nowIso(),
  };
  await putRecord('history', entry);
  const all = await loadHistory();
  // Keep the 50 most recent analyses so the browser store stays small.
  for (const old of all.slice(50)) {
    await deleteRecord('history', old.id);
  }
  return entry;
}

export async function loadSavedMenus(): Promise<SavedMenu[]> {
  const all = await getAll<SavedMenu>('menus');
  return all.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function saveSavedMenu(menu: SavedMenu): Promise<boolean> {
  return putRecord('menus', menu);
}

export async function removeSavedMenu(id: string): Promise<void> {
  await deleteRecord('menus', id);
}

export async function clearHistory(): Promise<void> {
  await clearStore('history');
}

export async function deleteAllData(): Promise<void> {
  await clearDatabase();
}

export function buildExportBundle(
  dishes: SavedDish[],
  history: HistoryEntry[],
  settings?: Settings,
  foods: CustomFood[] = loadCustomFoods(),
  menus: SavedMenu[] = [],
  outcomes: OutcomeRecord[] = [],
): ExportBundle {
  return {
    app: 'SokeriMenu',
    schema: EXPORT_SCHEMA_VERSION,
    exportedAt: nowIso(),
    settings,
    dishes,
    history,
    foods,
    menus,
    outcomes,
  };
}

/** Read every local store the backup covers, then build the bundle. */
export async function buildFullExportBundle(
  dishes: SavedDish[],
  history: HistoryEntry[],
  settings?: Settings,
): Promise<ExportBundle> {
  const [menus, outcomes] = await Promise.all([
    loadSavedMenus(),
    getAll<OutcomeRecord>('outcomes'),
  ]);
  return buildExportBundle(dishes, history, settings, loadCustomFoods(), menus, outcomes);
}

function isSavedDish(value: unknown): value is SavedDish {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SavedDish>;
  return (
    typeof item.id === 'string' &&
    typeof item.favorite === 'boolean' &&
    typeof item.dish === 'object' &&
    item.dish !== null &&
    typeof (item.dish as Dish).name === 'string' &&
    Array.isArray((item.dish as Dish).ingredients)
  );
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<HistoryEntry>;
  return typeof item.id === 'string' && typeof item.dish === 'object' && item.dish !== null;
}

function isSavedMenu(value: unknown): value is SavedMenu {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<SavedMenu>;
  return (
    typeof item.id === 'string' &&
    typeof item.restaurant === 'string' &&
    typeof item.menuText === 'string' &&
    typeof item.itemCount === 'number' &&
    Number.isFinite(item.itemCount) &&
    Array.isArray(item.sections) &&
    typeof item.createdAt === 'string' &&
    typeof item.updatedAt === 'string'
  );
}

function isOutcomeRecord(value: unknown): value is OutcomeRecord {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<OutcomeRecord>;
  return (
    typeof item.id === 'string' &&
    typeof item.dishKey === 'string' &&
    typeof item.dishName === 'string' &&
    (item.direction === 'more' || item.direction === 'about' || item.direction === 'less') &&
    typeof item.note === 'string' &&
    typeof item.createdAt === 'string'
  );
}

interface ImportResult {
  dishes: number;
  history: number;
  menus: number;
  outcomes: number;
  /** Records that were valid but the store refused to write. */
  failed: number;
  skipped: number;
}

/** Validate and merge an exported bundle. Invalid records are skipped, never guessed. */
export async function importBundle(raw: unknown, replace = false): Promise<ImportResult> {
  if (!raw || typeof raw !== 'object') throw new Error('The file is not a SokeriMenu backup.');
  const bundle = raw as Partial<ExportBundle>;
  if (bundle.app !== 'SokeriMenu' || typeof bundle.schema !== 'number') {
    throw new Error('The file is not a SokeriMenu backup.');
  }
  if (bundle.schema > EXPORT_SCHEMA_VERSION) {
    throw new Error('This backup was made by a newer version of SokeriMenu.');
  }
  if (replace) await clearDatabase();

  const dishes = Array.isArray(bundle.dishes) ? bundle.dishes : [];
  const history = Array.isArray(bundle.history) ? bundle.history : [];
  let saved = 0;
  let skipped = 0;
  let failed = 0;
  for (const item of dishes) {
    if (!isSavedDish(item)) {
      skipped += 1;
    } else if (await putRecord('dishes', item)) {
      saved += 1;
    } else {
      failed += 1;
    }
  }
  let savedHistory = 0;
  for (const item of history) {
    if (!isHistoryEntry(item)) {
      skipped += 1;
    } else if (await putRecord('history', item)) {
      savedHistory += 1;
    } else {
      failed += 1;
    }
  }
  const menus = Array.isArray(bundle.menus) ? bundle.menus : [];
  let savedMenus = 0;
  for (const item of menus) {
    if (!isSavedMenu(item)) {
      skipped += 1;
    } else if (await putRecord('menus', item)) {
      savedMenus += 1;
    } else {
      failed += 1;
    }
  }
  const outcomes = Array.isArray(bundle.outcomes) ? bundle.outcomes : [];
  let savedOutcomes = 0;
  for (const item of outcomes) {
    if (!isOutcomeRecord(item)) {
      skipped += 1;
    } else if (await putRecord('outcomes', item)) {
      savedOutcomes += 1;
    } else {
      failed += 1;
    }
  }
  importCustomFoods(bundle.foods);
  return {
    dishes: saved,
    history: savedHistory,
    menus: savedMenus,
    outcomes: savedOutcomes,
    failed,
    skipped,
  };
}

export function toCsv(dishes: SavedDish[]): string {
  const header = [
    'Dish',
    'Restaurant',
    'Ingredients',
    'Portion (g)',
    'Servings',
    'Carbs per serving low (g)',
    'Carbs per serving high (g)',
    'Confidence',
    'Source',
    'Favorite',
    'Tags',
    'Saved',
    'Notes',
  ];
  const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
  const rows = dishes.map((entry) => {
    const analysis = analyseDish(entry.dish);
    const carbs = analysis.perServingRanges.carbohydrate;
    return [
      entry.dish.name,
      entry.dish.restaurant ?? '',
      entry.dish.ingredients.map((item) => `${item.name}${item.grams ? ` ${item.grams} g` : ''}`).join('; '),
      entry.dish.portionGrams === null ? '' : String(entry.dish.portionGrams),
      String(entry.dish.servings),
      carbs.low === null ? '' : String(carbs.low),
      carbs.high === null ? '' : String(carbs.high),
      analysis.confidence,
      entry.sourceLabel,
      entry.favorite ? 'yes' : 'no',
      entry.tags.join('; '),
      entry.savedAt,
      entry.userNotes,
    ]
      .map((cell) => escape(cell))
      .join(',');
  });
  return [header.map(escape).join(','), ...rows].join('\r\n');
}

export function downloadFile(content: string, filename: string, mime: string): void {
  const blob = new Blob([content], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
