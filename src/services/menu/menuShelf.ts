/**
 * A saved menu keeps the recognised text, not a frozen analysis.
 *
 * Reopening it runs the deterministic parser again, so the dishes come back
 * even after the reference table or the parser changes. No OCR pass is needed.
 */
import type { SavedMenu } from '../../types';
import { createId, nowIso } from '../../utils/id';
import { parseMenuText } from './menuParser';

const MAX_NAME = 80;
const MAX_TEXT = 20000;
const MAX_SECTIONS = 20;

export type SavedMenuFailure = 'no-name' | 'no-text' | 'no-dishes';

export type SavedMenuResult =
  | { ok: true; menu: SavedMenu }
  | { ok: false; reason: SavedMenuFailure };

/** Build a record from the user's text. The caller decides where it is stored. */
export function createSavedMenu(input: {
  restaurant: string;
  menuText: string;
  existing?: SavedMenu;
}): SavedMenuResult {
  const restaurant = input.restaurant.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME);
  const menuText = input.menuText.trim().slice(0, MAX_TEXT);
  if (!restaurant) return { ok: false, reason: 'no-name' };
  if (!menuText) return { ok: false, reason: 'no-text' };

  const parsed = parseMenuText(menuText);
  if (parsed.items.length === 0) return { ok: false, reason: 'no-dishes' };

  const now = nowIso();
  return {
    ok: true,
    menu: {
      id: input.existing?.id ?? createId('menu'),
      restaurant,
      menuText,
      itemCount: parsed.items.length,
      sections: parsed.sections.slice(0, MAX_SECTIONS),
      createdAt: input.existing?.createdAt ?? now,
      updatedAt: now,
    },
  };
}
