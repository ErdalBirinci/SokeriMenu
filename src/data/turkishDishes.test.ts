import { describe, expect, it } from 'vitest';
import { INGREDIENT_REFERENCE, findReferencesInText } from './ingredients';

const ids = (text: string) => findReferencesInText(text).map((item) => item.id);

describe('Turkish dish references', () => {
  it('finds a Turkish dish name with its accents', () => {
    expect(ids('Mercimek Çorbası 90 TL')).toContain('mercimek-corbasi');
  });

  it('finds the same dish written without Turkish letters', () => {
    expect(ids('mercimek corbasi')).toContain('mercimek-corbasi');
  });

  it('finds common synonyms and capitals', () => {
    expect(ids('Adana kebap')).toContain('adana-kebap');
    expect(ids('İskender')).toContain('iskender-kebap');
    expect(ids('turkish ravioli')).toContain('manti');
  });

  it('adds nothing for a dish it does not know', () => {
    expect(ids('Testi Kebabı')).toEqual([]);
    expect(ids('Zeytinyağlı Enginar')).toEqual([]);
  });

  it('keeps the longer dish name instead of counting pilav twice', () => {
    expect(ids('Bulgur Pilav')).toEqual(['bulgur-pilavi']);
  });

  it('has unique ids and complete values for every added dish', () => {
    const added = INGREDIENT_REFERENCE.filter((item) => item.retrievedAt === '2026-12-11');
    expect(added.length).toBeGreaterThanOrEqual(20);

    const allIds = INGREDIENT_REFERENCE.map((item) => item.id);
    expect(new Set(allIds).size).toBe(allIds.length);

    for (const item of added) {
      expect(item.aliases.length).toBeGreaterThan(0);
      const values = [
        item.per100g.carbohydrate,
        item.per100g.protein,
        item.per100g.fat,
        item.per100g.fiber,
        item.per100g.energy,
      ];
      for (const value of values) {
        expect(typeof value).toBe('number');
        expect(Number.isFinite(value)).toBe(true);
        expect(value).toBeGreaterThanOrEqual(0);
      }
    }
  });
});
