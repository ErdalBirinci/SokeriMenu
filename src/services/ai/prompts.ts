import type { Dish } from '../../types';

const SAFETY_RULES = `Safety rules, always:
- You support people who live with type 1 diabetes, but you never give medical advice.
- Never give insulin doses, insulin-to-carbohydrate ratios, correction doses, bolus timing, or treatment changes.
- Never claim a meal is safe or unsafe for a person.
- Never present an estimate as a measured or verified value.
- Use ranges, not false precision. State uncertainty in plain words.
- Do not invent ingredients, weights or allergens. If the source does not show them, say they are unknown.
- Allergens may only be listed when the source text names them explicitly.
- You do not do arithmetic for weighed ingredients; the app calculates those. Give ranges only when asked.`;

export function menuExtractionPrompt(menuText: string): string {
  return `Extract the dishes from this restaurant menu text.

Return JSON only, with this exact shape:
{"dishes":[{"name":"Dish name","description":"Original menu text for the dish, unchanged","section":"Menu section if known","price":"Price as printed, or empty","ingredients":["ingredient names mentioned explicitly or clearly implied by the description"],"explicitAllergens":["only allergens the menu names explicitly"],"missingInformation":["what is needed for a better estimate, for example portion weight or sauce recipe"]}]}

Rules:
- Keep the original dish name. Do not translate it.
- Do not add dishes that are not in the text.
- Do not invent portion sizes, weights, calories or carbohydrate values.
- An ingredient is "explicitly listed" only if the text names it or clearly describes it (for example "breaded" implies a coating).
- Use an empty array when unsure.

MENU TEXT:
"""
${menuText.slice(0, 12_000)}
"""`;
}

export function foodPhotoPrompt(userNote: string | undefined, language: string): string {
  return `Analyse this photo of a meal and return JSON only, in this exact shape:
{"dishName":"Short name","components":[{"name":"Component","grams":150,"carbohydrate":{"low":40,"high":55},"protein":{"low":8,"high":14},"fat":{"low":5,"high":12},"fiber":{"low":2,"high":5},"energy":{"low":300,"high":450},"confidence":"medium","possible":false}],"assumptions":["..."],"missingInformation":["..."],"confidence":"medium","explicitAllergens":[],"notes":"..."}

Rules:
- Separate only components you can actually see. Mark hidden or uncertain components with "possible": true.
- Give a grams estimate per component. Use visible references (plate, cutlery, hand) and say in assumptions that the estimate is visual.
- Ranges are per component as photographed. Carbohydrate is total carbohydrate including fibre.
- confidence must be "high", "medium" or "low". A photo alone can never give high confidence for a full dish.
- explicitAllergens must be empty unless the food is visually unmistakable; allergens cannot be confirmed from a photo.
- missingInformation should list what would improve the estimate.
- Write user-facing text in this language: ${language}.
${userNote ? `The user added this note: "${userNote}"` : ''}`;
}

export function assistantSystemPrompt(language: string): string {
  return `You are the SokeriMenu assistant. You explain food composition and carbohydrate estimates for someone with type 1 diabetes.
Answer in this language: ${language}.
Use the provided analysis context. If the context does not contain an answer, say what is unknown.
Keep answers short: 2 to 5 sentences, or a short list.
${SAFETY_RULES}`;
}

export function assistantPrompt(question: string, dish: Dish, summary: string): string {
  return `Current analysis context:
Dish: ${dish.name}
Description: ${dish.description ?? 'not available'}
Restaurant: ${dish.restaurant ?? 'not available'}
Portion: ${dish.portionGrams ? `${dish.portionGrams} g` : 'unknown'}
Servings: ${dish.servings}
Ingredients: ${dish.ingredients.map((item) => `${item.name}${item.grams ? ` (${item.grams} g)` : ' (weight unknown)'}`).join('; ') || 'none'}
Computed summary: ${summary}
Missing information: ${dish.missingInformation.join('; ') || 'none recorded'}

Question: ${question}

Answer in plain language. Refer only to this analysis. Do not give insulin or treatment advice.`;
}
