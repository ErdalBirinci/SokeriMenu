/**
 * Core domain types for SokeriMenu.
 *
 * Rules encoded here:
 * - A nutrient value is `null` when it is unavailable. It is never silently zero.
 * - Carbohydrate values always carry their labelling basis (total vs available).
 * - Estimates keep a range, not a single "true" number.
 */

export type Confidence = 'high' | 'medium' | 'low';

/**
 * `total` = carbohydrate includes fibre (EU/UK style labelling).
 * `available` = carbohydrate excludes fibre (US/ANZ style labelling).
 * `unknown` = the source did not say.
 */
export type CarbBasis = 'total' | 'available' | 'unknown';

type EstimateSource = 'user' | 'database' | 'ai' | 'unknown';

type DishSource = 'manual' | 'menu' | 'photo' | 'library';

export interface Range {
  low: number | null;
  high: number | null;
}

export interface NutrientRangeSet {
  carbohydrate: Range;
  protein: Range;
  fat: Range;
  fiber: Range;
  energy: Range;
}

export interface NutrientTotals {
  /** Carbohydrate in the basis recorded on the source, grams. */
  carbohydrate: number | null;
  carbBasis: CarbBasis;
  /** Carbohydrate excluding fibre, grams. Null when it cannot be derived. */
  carbohydrateAvailable: number | null;
  /** Carbohydrate including fibre, grams. Null when it cannot be derived. */
  carbohydrateTotalIncludingFiber: number | null;
  protein: number | null;
  fat: number | null;
  fiber: number | null;
  /** Kilocalories. */
  energy: number | null;
}

export interface Per100g {
  carbohydrate: number | null;
  carbBasis: CarbBasis;
  protein: number | null;
  fat: number | null;
  fiber: number | null;
  energy: number | null;
}

interface SourceRef {
  name: string;
  detail?: string;
  url?: string;
  /** ISO date (YYYY-MM-DD) when the reference values were read. */
  retrievedAt?: string;
}

export interface Ingredient {
  id: string;
  name: string;
  category?: string;
  /** Weight of this ingredient in the dish, grams. Null when unknown. */
  grams: number | null;
  /** Reference values per 100 g, when known. */
  per100g: Per100g | null;
  /** Typical portion from the reference table, grams. Approximate. */
  typicalPortionGrams?: number;
  /** Estimated nutrition for this portion (AI or user estimate), when used instead of per100g. */
  estimate?: NutrientRangeSet | null;
  source: EstimateSource;
  confidence: Confidence;
  sourceRef?: SourceRef;
  /** True when the ingredient is not explicitly listed and is only possible. */
  possible?: boolean;
  /** True only when an allergen is explicitly identified by a menu or the user. */
  explicitAllergen?: boolean;
  note?: string;
}

export interface Dish {
  id: string;
  name: string;
  /** Original menu or user description, unchanged. */
  description?: string;
  restaurant?: string;
  section?: string;
  price?: string;
  ingredients: Ingredient[];
  /** Number of servings the ingredient list produces. */
  servings: number;
  /** Total edible weight of the dish, grams, when known. */
  portionGrams: number | null;
  source: DishSource;
  confidence: Confidence;
  /** Information that is missing and would improve the estimate. */
  missingInformation: string[];
  /** Allergens that were explicitly named. Nothing is inferred. */
  allergens: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AnalysisResult {
  dishId: string;
  method: 'calculated' | 'estimated' | 'mixed' | 'insufficient';
  /** Per-serving ranges. For calculated dishes the range is the rounding spread. */
  perServingRanges: NutrientRangeSet;
  totalRanges: NutrientRangeSet;
  exactTotal: NutrientTotals | null;
  confidence: Confidence;
  /** 0..1: share of path weight backed by data. */
  coverage: number;
  warnings: string[];
  assumptions: string[];
}

export interface SavedDish {
  id: string;
  dish: Dish;
  favorite: boolean;
  tags: string[];
  userNotes: string;
  /** Where the estimate came from, in user-facing words. */
  sourceLabel: string;
  savedAt: string;
  updatedAt: string;
}

export interface SavedMenu {
  id: string;
  /** Restaurant or menu name the user typed when saving. */
  restaurant: string;
  /** The recognised or pasted menu text, kept so the dishes can be rebuilt without OCR. */
  menuText: string;
  itemCount: number;
  sections: string[];
  createdAt: string;
  updatedAt: string;
}

export interface HistoryEntry {
  id: string;
  dish: Dish;
  result: {
    carbsPerServingLow: number | null;
    carbsPerServingHigh: number | null;
    confidence: Confidence;
    method: AnalysisResult['method'];
  };
  createdAt: string;
}

export interface AiProviderConfig {
  provider: 'openai' | 'gemini' | 'compatible' | null;
  model: string;
  /** Only for OpenAI-compatible endpoints. */
  baseUrl?: string;
}

export interface Settings {
  /** Which carbohydrate convention the interface shows first. */
  carbDisplay: 'total' | 'available';
  units: 'metric' | 'imperial';
  /** Language of the local text recognition. The interface stays English. */
  ocrLanguage: 'eng' | 'tur';
  ai: AiProviderConfig;
}

export interface Preferences {
  settings: Settings;
  draft: Dish | null;
  comparisonIds: string[];
}


export type OutcomeDirection = 'more' | 'about' | 'less';

/** A private note about how a meal compared with the estimate. */
export interface OutcomeRecord {
  id: string;
  /** Normalised dish name, so a new analysis of the same dish finds it. */
  dishKey: string;
  dishName: string;
  direction: OutcomeDirection;
  note: string;
  createdAt: string;
}
