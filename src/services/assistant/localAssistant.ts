import type { AnalysisResult, Dish } from '../../types';
import { findReferencesInText } from '../../data/ingredients';
import { totalsForWeight } from '../../engines/nutritionEngine';
import { formatWeight } from '../../engines/units';

type Template = (values: Record<string, string>) => string;

const COPY: Record<string, Template> = {
  noDish: () =>
    'Open an analysis first. I can then explain its ingredients, the carbohydrate sources and what information is missing.',
  totalVsFiber: () =>
    'Total carbohydrate includes fibre. Available carbohydrate (often used on US labels) excludes it. SokeriMenu shows which convention each value uses and never adds fibre twice. Fibre is listed separately in the nutrient table.',
  hidden: ({ list }) =>
    list
      ? `These parts can carry carbohydrate that is easy to miss: ${list}. Ask the kitchen about sauces, glazes, coatings and oils, then add them to the ingredient list.`
      : 'In this analysis no sauce, glaze or coating stands out. Hidden carbohydrate can still come from marinades, dressings, thickeners and breading. Ask the kitchen how the dish is prepared.',
  carbComponents: ({ list, unknown }) =>
    unknown
      ? `${list} This list covers known components only. Some ingredients have no weight yet, so their carbohydrate is unknown.`
      : (list ?? ''),
  improve: ({ list }) =>
    list
      ? `To improve the estimate, add: ${list}. Weighing the parts at home, or asking the kitchen for a rough weight, helps most.`
      : 'This analysis already has the key details. A second weight check of the main starch or the sauce would still reduce uncertainty.',
  ingredient: ({ name, carbs, uses, hidden, allergen }) =>
    `For ${name}: ${carbs} of carbohydrate per 100 g.${
      uses ? ` Restaurants often use it in ${uses}.` : ''
    }${hidden ? ` Watch for hidden carbohydrate: ${hidden}` : ''}${allergen ? ` Common allergen: ${allergen}.` : ''}`,
  ingredientMissing: ({ name }) =>
    `I do not have reference data for "${name}" in the local table. Add its weight and a known value if you have one.`,
  summary: ({ carbs, confidence, method }) =>
    `Estimated carbohydrate: ${carbs} per serving. Method: ${method}. Confidence: ${confidence}. These are estimates, not measured values.`,
  compare: () =>
    'Open Meal comparison and select up to four dishes. I can only compare dishes that are in the comparison list.',
  safety: () =>
    'I cannot give insulin doses, timing or treatment advice. I can explain the estimated food composition and the uncertainty. Treatment decisions belong to you and your healthcare team.',
};

function has(question: string, words: string[]): boolean {
  const lower = question.toLowerCase();
  return words.some((word) => lower.includes(word));
}

/**
 * Deterministic local assistant. It answers from the current dish and the local
 * reference table only, so it works without a network connection.
 */
export function localAssistantAnswer(
  question: string,
  dish: Dish | null,
  analysis: AnalysisResult | null,
): string {
  const safe = has(question, ['insulin', 'dose', 'bolus', 'inject', 'treatment']);
  if (safe) return COPY.safety!({});

  if (has(question, ['fibre', 'fiber', 'total carb', 'available carb'])) {
    return COPY.totalVsFiber!({});
  }
  if (has(question, ['compare', 'versus', 'vs '])) {
    return COPY.compare!({});
  }
  if (!dish) return COPY.noDish!({});

  const referenced = findReferencesInText(question)[0];

  if (has(question, ['what is', 'explain', 'meaning', 'mean']) && referenced) {
    const carb = referenced.per100g.carbohydrate;
    return COPY.ingredient!({
      name: referenced.name,
      carbs: carb === null ? 'unknown' : `${Math.round(carb)} g`,
      uses: referenced.restaurantUses ?? '',
      hidden: referenced.hiddenCarbNotes ?? '',
      allergen: referenced.commonAllergen ?? '',
    });
  }

  if (has(question, ['hidden', 'secret'])) {
    const suspects: string[] = [];
    const text = `${dish.name} ${dish.description ?? ''}`.toLowerCase();
    const sauceWords = ['sauce', 'glaze', 'dressing', 'marinade', 'coating', 'battered', 'breaded', 'honey', 'teriyaki'];
    for (const word of sauceWords) {
      if (text.includes(word) && !suspects.includes(word)) suspects.push(word);
    }
    for (const ingredient of dish.ingredients) {
      if (ingredient.possible && !suspects.includes(ingredient.name)) suspects.push(ingredient.name);
    }
    return COPY.hidden!({ list: suspects.join(', ') });
  }

  if (has(question, ['which', 'component', 'what contains', 'source of carb'])) {
    const lines = dish.ingredients
      .map((ingredient) => {
        const carbs = ingredient.per100g
          ? totalsForWeight(ingredient.per100g, ingredient.grams ?? 100)!.carbohydrateTotalIncludingFiber
          : ingredient.estimate?.carbohydrate.high ?? null;
        if (carbs === null || carbs < 1) return null;
        const weight = ingredient.grams === null ? null : formatWeight(ingredient.grams, 'metric');
        return `${ingredient.name}${weight ? ` (${weight})` : ''}: about ${Math.round(carbs)} g`;
      })
      .filter((line): line is string => line !== null);
    const unknown = dish.ingredients.some((ingredient) => ingredient.grams === null);
    return COPY.carbComponents!({
      list: lines.length > 0 ? lines.join(' · ') : 'No listed ingredient has a known carbohydrate amount.',
      unknown: unknown ? 'yes' : '',
    });
  }

  if (has(question, ['improve', 'accurate', 'missing', 'better'])) {
    const suggestions = [...dish.missingInformation];
    if (dish.ingredients.some((ingredient) => ingredient.grams === null)) suggestions.push('the weight of each ingredient');
    if (dish.portionGrams === null) suggestions.push('the total weight of the portion');
    if (dish.ingredients.some((ingredient) => ingredient.per100g === null && !ingredient.estimate)) {
      suggestions.push('reference values for ingredients without data');
    }
    return COPY.improve!({ list: [...new Set(suggestions)].join('; ') });
  }

  if (!analysis) return COPY.noDish!({});
  const carbs = analysis.perServingRanges.carbohydrate;
  const carbsText = carbs.low !== null && carbs.high !== null ? `${carbs.low}–${carbs.high} g` : 'unavailable';
  return COPY.summary!({
    carbs: carbsText,
    confidence: analysis.confidence,
    method: analysis.method,
  });
}
