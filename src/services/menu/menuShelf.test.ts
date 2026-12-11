import { describe, expect, it } from 'vitest';
import { createSavedMenu } from './menuShelf';

const MENU = `STARTERS
Garlic bread 5.50
Bruschetta 6.00

MAINS
Chicken pasta 18.50`;

describe('createSavedMenu', () => {
  it('keeps the text, counts the dishes and records the sections', () => {
    const result = createSavedMenu({ restaurant: '  Trattoria   Sole ', menuText: MENU });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.menu.restaurant).toBe('Trattoria Sole');
    expect(result.menu.menuText).toBe(MENU);
    expect(result.menu.itemCount).toBe(3);
    expect(result.menu.sections).toEqual(['STARTERS', 'MAINS']);
    expect(result.menu.createdAt).toBe(result.menu.updatedAt);
  });

  it('refuses a menu without a name', () => {
    expect(createSavedMenu({ restaurant: '   ', menuText: MENU })).toEqual({
      ok: false,
      reason: 'no-name',
    });
  });

  it('refuses empty text and text with no dishes', () => {
    expect(createSavedMenu({ restaurant: 'Cafe', menuText: '  ' })).toEqual({
      ok: false,
      reason: 'no-text',
    });
    expect(createSavedMenu({ restaurant: 'Cafe', menuText: 'hello there' })).toEqual({
      ok: false,
      reason: 'no-dishes',
    });
  });

  it('updates an existing record without changing its id or first save time', () => {
    const first = createSavedMenu({ restaurant: 'Cafe', menuText: MENU });
    expect(first.ok).toBe(true);
    if (!first.ok) return;

    const next = createSavedMenu({
      restaurant: 'Cafe',
      menuText: `${MENU}
Tiramisu 5.00`,
      existing: first.menu,
    });
    expect(next.ok).toBe(true);
    if (!next.ok) return;

    expect(next.menu.id).toBe(first.menu.id);
    expect(next.menu.createdAt).toBe(first.menu.createdAt);
    expect(next.menu.itemCount).toBe(4);
  });
});
