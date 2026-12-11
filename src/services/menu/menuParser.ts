import type { Dish } from '../../types';
import { findReferencesInText } from '../../data/ingredients';
import { createId, nowIso } from '../../utils/id';

interface ParsedMenuItem {
  name: string;
  description: string;
  section?: string;
  price?: string;
}

interface ParsedMenu {
  items: ParsedMenuItem[];
  sections: string[];
  lineCount: number;
}

const SECTION_WORDS = [
  'starters',
  'appetisers',
  'appetizers',
  'small plates',
  'mains',
  'main courses',
  'main dishes',
  'salads',
  'soups',
  'pasta',
  'pizza',
  'burgers',
  'sandwiches',
  'sides',
  'desserts',
  'puddings',
  'drinks',
  'beverages',
  'cocktails',
  'wines',
  'beers',
  'breakfast',
  'lunch',
  'dinner',
  'kids',
  'children',
  'grill',
  'seafood',
  'vegetarian',
  'vegan',
  'gluten free',
  // Turkish menu structure. Dish names are never translated.
  'başlangıçlar',
  'ara sıcaklar',
  'ana yemekler',
  'çorbalar',
  'salatalar',
  'tatlılar',
  'içecekler',
  'kahvaltı',
  'mezeler',
  'pilavlar',
  'makarnalar',
  'deniz ürünleri',
  'et yemekleri',
  'sıcak içecekler',
  'soğuk içecekler',
  'çocuk menüsü',
];

const PRICE_PATTERN = /(?:€|\$|£|₺|TL|tl)\s*(\d{1,4}(?:[.,]\d{1,2})?)|(\d{1,4}(?:[.,]\d{1,2})?)\s*(?:€|\$|£|₺|TL|tl|eur|euros?|dollars?)|\s(\d{1,3}[.,]\d{2})\s*$/i;

const ALLERGEN_WORDS = [
  'gluten',
  'milk',
  'lactose',
  'egg',
  'peanut',
  'peanuts',
  'nuts',
  'almond',
  'hazelnut',
  'soy',
  'soya',
  'sesame',
  'fish',
  'shellfish',
  'crustacean',
  'celery',
  'mustard',
  'sulphite',
  'sulfite',
  'lupin',
  'mollusc',
];

function isSectionHeader(line: string): boolean {
  if (line.length > 48) return false;
  const lower = line.toLocaleLowerCase('tr');
  const lettersOnly = line.replace(/[^\p{L}]/gu, '');
  if (lettersOnly.length < 3) return false;
  const upper = lettersOnly === lettersOnly.toLocaleUpperCase('tr');
  const known = SECTION_WORDS.some((word) => lower === word || lower.startsWith(`${word}:`));
  return known || (upper && line.split(/\s+/).length <= 6 && !/\d/.test(line) && !PRICE_PATTERN.test(line));
}

function splitNameAndDescription(line: string): { name: string; description: string } {
  const separator = /\s+[–—]\s+|\s+-\s+|:\s+/.exec(line);
  if (separator && separator.index > 0) {
    return {
      name: line.slice(0, separator.index).trim(),
      description: line.slice(separator.index + separator[0].length).trim(),
    };
  }
  return { name: line.trim(), description: '' };
}

function cleanName(name: string): string {
  return name.replace(/^[•·*\-–—\d.)\s]+/, '').replace(/\s{2,}/g, ' ').trim();
}

/**
 * Local, deterministic menu text parser.
 * It does not guess dish names or prices: it works from line structure and known headers.
 */
export function parseMenuText(raw: string): ParsedMenu {
  const lines = raw
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, ' ').replace(/\s{2,}/g, ' ').trim())
    .filter((line) => line.length > 0 && !/^page\s+\d+$/i.test(line));

  const items: ParsedMenuItem[] = [];
  const sections: string[] = [];
  let currentSection: string | undefined;
  let lastItem: ParsedMenuItem | undefined;

  for (const line of lines) {
    if (isSectionHeader(line)) {
      currentSection = cleanName(line.replace(/:$/, ''));
      sections.push(currentSection);
      lastItem = undefined;
      continue;
    }

    const priceMatch = PRICE_PATTERN.exec(line);
    if (priceMatch) {
      const price = (priceMatch[1] ?? priceMatch[2] ?? priceMatch[3] ?? '').trim();
      const withoutPrice = cleanName(line.slice(0, priceMatch.index).trim());
      if (withoutPrice.length < 2) continue;
      const { name, description } = splitNameAndDescription(withoutPrice);
      const item: ParsedMenuItem = {
        name: cleanName(name),
        description,
        ...(currentSection ? { section: currentSection } : {}),
        ...(price ? { price } : {}),
      };
      if (!items.some((existing) => existing.name.toLocaleLowerCase() === item.name.toLocaleLowerCase())) {
        items.push(item);
      }
      lastItem = item;
      continue;
    }

    // A short line without a price can still be a dish name in menus that list prices separately.
    if (!lastItem && line.length >= 3 && line.length <= 60 && items.length < 200) {
      const looksLikeName = /^\p{Lu}/u.test(line) && !/[.;]$/.test(line);
      if (looksLikeName) {
        const item: ParsedMenuItem = {
          name: cleanName(line),
          description: '',
          ...(currentSection ? { section: currentSection } : {}),
        };
        items.push(item);
        lastItem = item;
      }
      continue;
    }

    if (lastItem) {
      const wordCount = line.split(/\s+/).length;
      const looksLikeDescription =
        /^\p{Ll}/u.test(line) || wordCount > 6 || /[.,;]$/.test(line) || line.length > 70;
      if (looksLikeDescription && line.length >= 8) {
        lastItem.description = `${lastItem.description} ${line}`.trim().slice(0, 600);
        continue;
      }
      // A title-case line after a dish is a new dish whose price is printed elsewhere.
      if (line.length >= 3 && line.length <= 60) {
        const item: ParsedMenuItem = {
          name: cleanName(line),
          description: '',
          ...(currentSection ? { section: currentSection } : {}),
        };
        items.push(item);
        lastItem = item;
      }
    }
  }

  return { items, sections, lineCount: lines.length };
}

/** Allergens that the text explicitly names. Nothing is inferred from ingredients. */
export function explicitAllergens(text: string): string[] {
  const lower = text.toLocaleLowerCase();
  const hasContainsPhrase = /contains?|allergens?/i.test(lower);
  const found: string[] = [];
  for (const allergen of ALLERGEN_WORDS) {
    if (lower.includes(allergen) && hasContainsPhrase) {
      found.push(allergen.charAt(0).toLocaleUpperCase() + allergen.slice(1));
    }
  }
  return [...new Set(found)];
}

function ingredientsFromText(text: string): Dish['ingredients'] {
  return findReferencesInText(text).map((reference) => ({
    id: createId('ing'),
    name: reference.name,
    category: reference.category,
    grams: null,
    per100g: reference.per100g,
    source: 'database' as const,
    confidence: 'medium' as const,
    sourceRef: {
      name: 'SokeriMenu reference table',
      detail: 'Approximate values per 100 g.',
      retrievedAt: '2026-12-10',
    },
  }));
}

export function buildDishFromParsedItem(item: ParsedMenuItem, restaurant?: string): Dish {
  const text = `${item.name}. ${item.description}`;
  const ingredients = ingredientsFromText(text);
  const missingInformation = [
    'Portion weight is not stated on the menu.',
    'Ingredient quantities are not stated on the menu.',
  ];
  if (/sauce|dressing|glaze|marinade|dip|kastike|sos/i.test(text)) {
    missingInformation.push('The sauce or dressing recipe is not described.');
  }
  return {
    id: createId('dish'),
    name: item.name,
    description: item.description || undefined,
    restaurant,
    section: item.section,
    price: item.price,
    ingredients,
    servings: 1,
    portionGrams: null,
    source: 'menu',
    confidence: 'low',
    missingInformation,
    allergens: explicitAllergens(text),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}

/** Merge AI-extracted dish structure with local reference data. AI never supplies amounts here. */
export function buildDishFromAiMenuItem(
  item: {
    name: string;
    description?: string;
    section?: string;
    price?: string;
    ingredients?: string[];
    explicitAllergens?: string[];
    missingInformation?: string[];
  },
  restaurant?: string,
): Dish {
  const text = [item.name, item.description, ...(item.ingredients ?? [])].filter(Boolean).join('. ');
  const ingredients = ingredientsFromText(text);
  const missingInformation = [
    ...(item.missingInformation ?? []),
    'Portion weight is not stated on the menu.',
  ];
  return {
    id: createId('dish'),
    name: item.name,
    description: item.description,
    restaurant,
    section: item.section,
    price: item.price,
    ingredients,
    servings: 1,
    portionGrams: null,
    source: 'menu',
    confidence: 'low',
    missingInformation: [...new Set(missingInformation)].slice(0, 6),
    allergens: item.explicitAllergens ?? [],
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
}
