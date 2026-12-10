import { describe, expect, it } from 'vitest';
import { buildDishFromParsedItem, explicitAllergens, parseMenuText } from './menuParser';

const MENU = `
  Trattoria Sole
  STARTERS
  Garlic bread 5.50
  Bruschetta
  Toasted bread, tomato, basil and olive oil 6.00
  Tomato soup
  Creamy tomato soup with basil oil 7.00

  MAINS
  Chicken pasta 18.50
  Grilled salmon with potatoes, lemon butter and salad 24.00
  Pizza Margherita 14.00

  DESSERTS
  Tiramisu 8.00
`;

describe('menuParser', () => {
  it('finds sections, dishes and prices', () => {
    const parsed = parseMenuText(MENU);
    expect(parsed.sections).toEqual(expect.arrayContaining(['STARTERS', 'MAINS', 'DESSERTS']));
    const names = parsed.items.map((item) => item.name);
    expect(names).toContain('Garlic bread');
    expect(names).toContain('Chicken pasta');
    expect(names).toContain('Tiramisu');
    const garlic = parsed.items.find((item) => item.name === 'Garlic bread')!;
    expect(garlic.price).toBe('5.50');
    expect(garlic.section).toBe('STARTERS');
  });

  it('keeps the original description text', () => {
    const parsed = parseMenuText(MENU);
    const salmon = parsed.items.find((item) => item.name.includes('Grilled salmon'))!;
    expect(`${salmon.name} ${salmon.description}`).toContain('lemon butter');
  });

  it('does not invent dishes from empty text', () => {
    expect(parseMenuText('   \n\n  ').items).toHaveLength(0);
  });

  it('only reports allergens that are explicitly named', () => {
    expect(explicitAllergens('Contains: milk, gluten')).toEqual(['Gluten', 'Milk']);
    expect(explicitAllergens('Breaded chicken with milk sauce')).toEqual([]);
  });

  it('builds a dish with reference ingredients and no invented weights', () => {
    const parsed = parseMenuText(MENU);
    const pizza = parsed.items.find((item) => item.name.includes('Pizza'))!;
    const dish = buildDishFromParsedItem(pizza, 'Trattoria Sole');
    expect(dish.source).toBe('menu');
    expect(dish.portionGrams).toBeNull();
    expect(dish.ingredients.every((ingredient) => ingredient.grams === null)).toBe(true);
    expect(dish.confidence).toBe('low');
    expect(dish.missingInformation.length).toBeGreaterThan(0);
    expect(dish.restaurant).toBe('Trattoria Sole');
  });
});
