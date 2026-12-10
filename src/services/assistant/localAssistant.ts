import type { AnalysisResult, Dish, Language } from '../../types';
import { findReferencesInText } from '../../data/ingredients';
import { totalsForWeight } from '../../engines/nutritionEngine';
import { formatWeight } from '../../engines/units';

type Template = (values: Record<string, string>) => string;

const COPY: Record<Language, Record<string, Template>> = {
  en: {
    noDish: () => 'Open an analysis first. I can then explain its ingredients, the carbohydrate sources and what information is missing.',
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
    ingredientMissing: ({ name }) => `I do not have reference data for "${name}" in the local table. Add its weight and a known value if you have one.`,
    summary: ({ carbs, confidence, method }) =>
      `Estimated carbohydrate: ${carbs} per serving. Method: ${method}. Confidence: ${confidence}. These are estimates, not measured values.`,
    compare: () => 'Open Meal comparison and select up to four dishes. I can only compare dishes that are in the comparison list.',
    safety: () =>
      'I cannot give insulin doses, timing or treatment advice. I can explain the estimated food composition and the uncertainty. Treatment decisions belong to you and your healthcare team.',
  },
  fi: {
    noDish: () =>
      'Avaa ensin analyysi. Sen jälkeen voin selittää ainesosat, hiilihydraattien lähteet ja puuttuvat tiedot.',
    totalVsFiber: () =>
      'Kokonaishiilihydraatti sisältää kuidun. Käytettävissä oleva hiilihydraatti (yleinen Yhdysvalloissa) ei sisällä sitä. SokeriMenu näyttää, kumpaa tapaa arvo käyttää, eikä laske kuitua kahdesti. Kuitu näytetään erikseen.',
    hidden: ({ list }) =>
      list
        ? `Nämä osat voivat sisältää helposti huomaamatonta hiilihydraattia: ${list}. Kysy keittiöltä kastikkeista, glaseerauksista, leivityksistä ja öljyistä ja lisää ne ainesosiin.`
        : 'Tässä analyysissä mikään kastike, glazeeraus tai leivitys ei erotu. Piilohiilihydraattia voivat silti tuoda marinadit, salaatinkastikkeet, suurusteet ja leivitys. Kysy keittiöltä valmistustapa.',
    carbComponents: ({ list, unknown }) =>
      unknown
        ? `${list} Luettelo kattaa vain tunnetut osat. Joiltakin ainesosilta puuttuu paino, joten niiden hiilihydraatti on tuntematon.`
        : (list ?? ''),
    improve: ({ list }) =>
      list
        ? `Paranna arviota lisäämällä: ${list}. Kotona punnitseminen tai keittiöltä kysytty karkea paino auttaa eniten.`
        : 'Analyysissä on jo tärkeimmät tiedot. Pääraaka-aineen tai kastikkeen painon tarkistus vähentäisi silti epävarmuutta.',
    ingredient: ({ name, carbs, uses, hidden, allergen }) =>
      `${name}: ${carbs} hiilihydraattia 100 grammaa kohti.${
        uses ? ` Ravintolat käyttävät sitä usein: ${uses}.` : ''
      }${hidden ? ` Huomaa piilohiilihydraatti: ${hidden}` : ''}${allergen ? ` Yleinen allergeeni: ${allergen}.` : ''}`,
    ingredientMissing: ({ name }) =>
      `Paikallisesta taulukosta ei löydy viitearvoja nimelle "${name}". Lisää paino ja tunnettu arvo, jos sinulla on ne.`,
    summary: ({ carbs, confidence, method }) =>
      `Arvioitu hiilihydraatti: ${carbs} annosta kohti. Menetelmä: ${method}. Luottamus: ${confidence}. Nämä ovat arvioita, eivät mitattuja arvoja.`,
    compare: () => 'Avaa aterioiden vertailu ja valitse enintään neljä annosta. Voin verrata vain vertailulistalla olevia annoksia.',
    safety: () =>
      'En voi antaa insuliiniannoksia, ajoitusta tai hoito-ohjeita. Voin selittää arvioidun ravintosisällön ja epävarmuuden. Hoitopäätökset teet sinä ja hoitotiimisi.',
  },
  tr: {
    noDish: () =>
      'Önce bir analiz açın. Sonra bileşenleri, karbonhidrat kaynaklarını ve eksik bilgileri açıklayabilirim.',
    totalVsFiber: () =>
      'Toplam karbonhidrat lifi içerir. Kullanılabilir karbonhidrat (ABD etiketlerinde yaygın) lifi içermez. SokeriMenu her değerin hangi kuralı kullandığını gösterir ve lifi iki kez saymaz. Lif ayrı gösterilir.',
    hidden: ({ list }) =>
      list
        ? `Şu kısımlar kolay fark edilmeyen karbonhidrat taşıyabilir: ${list}. Mutfağa soslar, glazürler, kaplamalar ve yağlar hakkında sorun, sonra malzemelere ekleyin.`
        : 'Bu analizde öne çıkan bir sos, glazür veya kaplama yok. Marinatlar, salata sosları, kıvam vericiler ve pane kaplamalar yine gizli karbonhidrat getirebilir. Mutfağa yemeğin nasıl hazırlandığını sorun.',
    carbComponents: ({ list, unknown }) =>
      unknown
        ? `${list} Liste yalnızca bilinen bileşenleri kapsar. Bazı malzemelerin ağırlığı yok, bu yüzden karbonhidratları bilinmiyor.`
        : (list ?? ''),
    improve: ({ list }) =>
      list
        ? `Tahmini iyileştirmek için şunları ekleyin: ${list}. Evde tartmak veya mutfaktan yaklaşık bir ağırlık istemek en çok yardımcı olur.`
        : 'Bu analizde temel bilgiler zaten var. Ana nişasta veya sosun ağırlığını bir kez daha kontrol etmek belirsizliği yine azaltır.',
    ingredient: ({ name, carbs, uses, hidden, allergen }) =>
      `${name}: 100 gramda ${carbs} karbonhidrat.${
        uses ? ` Restoranlar bunu sıkça şurada kullanır: ${uses}.` : ''
      }${hidden ? ` Gizli karbonhidrata dikkat: ${hidden}` : ''}${allergen ? ` Yaygın alerjen: ${allergen}.` : ''}`,
    ingredientMissing: ({ name }) =>
      `Yerel tabloda "${name}" için referans verisi yok. Varsa ağırlığını ve bilinen değeri ekleyin.`,
    summary: ({ carbs, confidence, method }) =>
      `Tahmini karbonhidrat: porsiyon başına ${carbs}. Yöntem: ${method}. Güven: ${confidence}. Bunlar ölçülmüş değerler değil, tahminlerdir.`,
    compare: () => 'Yemek karşılaştırmasını açın ve en fazla dört yemek seçin. Yalnızca karşılaştırma listesindeki yemekleri kıyaslayabilirim.',
    safety: () =>
      'İnsülin dozu, zamanlaması veya tedavi önerisi veremem. Tahmini besin içeriğini ve belirsizliği açıklayabilirim. Tedavi kararları size ve sağlık ekibinize aittir.',
  },
};

function has(question: string, words: string[]): boolean {
  const lower = question.toLocaleLowerCase();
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
  language: Language,
): string {
  const copy = COPY[language];
  const safe = has(question, ['insulin', 'dose', 'bolus', 'inject', 'insuliini', 'insülin', 'doz']);

  if (safe) return copy.safety!({});

  if (has(question, ['fibre', 'fiber', 'total carb', 'available carb', 'kuitu', 'lif'])) {
    return copy.totalVsFiber!({});
  }
  if (has(question, ['compare', 'versus', 'vs ', 'vertailla', 'karşılaştır'])) {
    return copy.compare!({});
  }
  if (!dish) return copy.noDish!({});

  const referenced = findReferencesInText(question)[0];

  if (has(question, ['what is', 'explain', 'meaning', 'mean', 'mikä on', 'selitä', 'nedir', 'açıkla']) && referenced) {
    const carb = referenced.per100g.carbohydrate;
    return copy.ingredient!({
      name: referenced.name,
      carbs: carb === null ? 'unknown' : `${Math.round(carb)} g`,
      uses: referenced.restaurantUses ?? '',
      hidden: referenced.hiddenCarbNotes ?? '',
      allergen: referenced.commonAllergen ?? '',
    });
  }

  if (has(question, ['hidden', 'secret', 'piilossa', 'gizli'])) {
    const suspects: string[] = [];
    const text = `${dish.name} ${dish.description ?? ''}`.toLocaleLowerCase();
    const sauceWords = ['sauce', 'glaze', 'dressing', 'marinade', 'coating', 'battered', 'breaded', 'honey', 'teriyaki', 'kastike', 'sos'];
    for (const word of sauceWords) {
      if (text.includes(word) && !suspects.includes(word)) suspects.push(word);
    }
    for (const ingredient of dish.ingredients) {
      if (ingredient.possible && !suspects.includes(ingredient.name)) suspects.push(ingredient.name);
    }
    return copy.hidden!({ list: suspects.join(', ') });
  }

  if (has(question, ['which', 'component', 'what contains', 'source of carb', 'mitkä', 'hiilihydraatti', 'hangi'])) {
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
    return copy.carbComponents!({ list: lines.length > 0 ? lines.join(' · ') : 'No listed ingredient has a known carbohydrate amount.', unknown: unknown ? 'yes' : '' });
  }

  if (has(question, ['improve', 'accurate', 'missing', 'better', 'tarkempi', 'paranna', 'daha iyi', 'eksik'])) {
    const suggestions = [...dish.missingInformation];
    if (dish.ingredients.some((ingredient) => ingredient.grams === null)) suggestions.push('the weight of each ingredient');
    if (dish.portionGrams === null) suggestions.push('the total weight of the portion');
    if (dish.ingredients.some((ingredient) => ingredient.per100g === null && !ingredient.estimate)) {
      suggestions.push('reference values for ingredients without data');
    }
    return copy.improve!({ list: [...new Set(suggestions)].join('; ') });
  }

  if (!analysis) return copy.noDish!({});
  const carbs = analysis.perServingRanges.carbohydrate;
  const carbsText = carbs.low !== null && carbs.high !== null ? `${carbs.low}–${carbs.high} g` : 'unavailable';
  return copy.summary!({
    carbs: carbsText,
    confidence: analysis.confidence,
    method: analysis.method,
  });
}
