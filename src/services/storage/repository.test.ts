import { beforeEach, describe, expect, it } from 'vitest';
import type { SavedMenu } from '../../types';
import { clearDatabase } from './db';
import {
  buildFullExportBundle,
  importBundle,
  loadSavedMenus,
  saveSavedMenu,
} from './repository';
import { loadAllOutcomes, saveOutcome } from '../outcomes/outcomes';

const menu: SavedMenu = {
  id: 'menu-1',
  restaurant: 'Backup Bistro',
  menuText: 'MAINS\nChicken pasta 18.50',
  itemCount: 1,
  sections: ['MAINS'],
  createdAt: '2026-12-11T10:00:00.000Z',
  updatedAt: '2026-12-11T10:00:00.000Z',
};

beforeEach(async () => {
  await clearDatabase();
});

describe('backup of the saved menus and outcome notes', () => {
  it('exports both stores and restores them after the data is cleared', async () => {
    await saveSavedMenu(menu);
    await saveOutcome('Mercimek Çorbası', 'more', 'Came with bread.');
    await saveOutcome('Mercimek Çorbası', 'about', '');
    await saveOutcome('Mercimek Çorbası', 'less', '');

    const bundle = await buildFullExportBundle([], []);
    expect(bundle.schema).toBe(2);
    expect(bundle.menus).toHaveLength(1);
    expect(bundle.outcomes).toHaveLength(3);

    const text = JSON.stringify(bundle);
    await clearDatabase();
    expect(await loadSavedMenus()).toHaveLength(0);
    expect(await loadAllOutcomes()).toHaveLength(0);

    const result = await importBundle(JSON.parse(text));
    expect(result).toEqual({ dishes: 0, history: 0, menus: 1, outcomes: 3, failed: 0, skipped: 0 });

    const menus = await loadSavedMenus();
    expect(menus[0]?.restaurant).toBe('Backup Bistro');
    expect(menus[0]?.menuText).toContain('Chicken pasta');

    const outcomes = await loadAllOutcomes();
    expect(outcomes).toHaveLength(3);
    expect(outcomes.map((item) => item.direction).sort()).toEqual(['about', 'less', 'more']);
  });

  it('still imports a schema 1 backup that has no menus or outcomes', async () => {
    const result = await importBundle({ app: 'SokeriMenu', schema: 1, dishes: [], history: [] });

    expect(result.menus).toBe(0);
    expect(result.outcomes).toBe(0);
    expect(result.skipped).toBe(0);
  });

  it('skips a malformed menu or outcome instead of guessing', async () => {
    const result = await importBundle({
      app: 'SokeriMenu',
      schema: 2,
      dishes: [],
      history: [],
      menus: [{ id: 'half-a-menu' }],
      outcomes: [{ id: 'half-a-note', direction: 'maybe' }],
    });

    expect(result.menus).toBe(0);
    expect(result.outcomes).toBe(0);
    expect(result.skipped).toBe(2);
    expect(await loadSavedMenus()).toHaveLength(0);
    expect(await loadAllOutcomes()).toHaveLength(0);
  });

  it('refuses a backup from a newer version', async () => {
    await expect(
      importBundle({ app: 'SokeriMenu', schema: 3, dishes: [], history: [] }),
    ).rejects.toThrow(/newer version/);
  });
});
