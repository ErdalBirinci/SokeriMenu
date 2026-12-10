import type { Confidence, Range } from '../../types';
import { AiError } from './types';
import type { AiDishComponent, AiDishPayload, AiMenuDishPayload, AiMenuPayload } from './types';

/** Pull the first JSON object out of a model answer that may include prose or code fences. */
export function extractJson(raw: string): unknown {
  const trimmed = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '');
  const start = trimmed.indexOf('{');
  const end = trimmed.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new AiError('invalid-response', 'The AI answer did not contain a JSON object.');
  }
  try {
    return JSON.parse(trimmed.slice(start, end + 1));
  } catch {
    throw new AiError('invalid-response', 'The AI answer was not valid JSON.');
  }
}

function num(value: unknown, max = 5000): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return Math.min(max, Math.max(0, value));
  if (typeof value === 'string') {
    const parsed = Number(value.replace(',', '.').replace(/[^\d.-]/g, ''));
    if (Number.isFinite(parsed)) return Math.min(max, Math.max(0, parsed));
  }
  return null;
}

function range(value: unknown, max = 5000): Range {
  if (typeof value === 'number' || typeof value === 'string') {
    const single = num(value, max);
    return { low: single, high: single };
  }
  if (value && typeof value === 'object') {
    const item = value as Record<string, unknown>;
    let low = num(item.low, max);
    let high = num(item.high, max);
    if (low !== null && high !== null && low > high) [low, high] = [high, low];
    return { low, high };
  }
  return { low: null, high: null };
}

function text(value: unknown, maxLength = 2000): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

function list(value: unknown, maxItems = 20): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => (typeof item === 'string' ? item.trim() : ''))
    .filter((item) => item.length > 0 && item.length <= 300)
    .slice(0, maxItems);
}

function confidence(value: unknown, fallback: Confidence = 'low'): Confidence {
  return value === 'high' || value === 'medium' || value === 'low' ? value : fallback;
}

export function parseAiDish(raw: string): AiDishPayload {
  const data = extractJson(raw) as Record<string, unknown>;
  const componentsRaw = Array.isArray(data.components) ? data.components : [];
  const components: AiDishComponent[] = [];
  for (const item of componentsRaw.slice(0, 20)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const name = text(record.name, 120);
    if (!name) continue;
    const carbohydrate = range(record.carbohydrate, 1000);
    components.push({
      name,
      grams: num(record.grams, 5000),
      carbohydrate,
      protein: range(record.protein, 1000),
      fat: range(record.fat, 1000),
      fiber: range(record.fiber, 1000),
      energy: range(record.energy, 10000),
      confidence: confidence(record.confidence, 'low'),
      possible: record.possible === true,
    });
  }
  if (components.length === 0) {
    throw new AiError('invalid-response', 'The AI answer did not describe any food components.');
  }
  return {
    dishName: text(data.dishName, 120) || 'Analyzed meal',
    components,
    assumptions: list(data.assumptions),
    missingInformation: list(data.missingInformation),
    confidence: confidence(data.confidence, 'low'),
    explicitAllergens: list(data.explicitAllergens),
    notes: text(data.notes, 1000) || undefined,
  };
}

export function parseAiMenu(raw: string): AiMenuPayload {
  const data = extractJson(raw) as Record<string, unknown>;
  const dishesRaw = Array.isArray(data.dishes) ? data.dishes : [];
  const dishes: AiMenuDishPayload[] = [];
  for (const item of dishesRaw.slice(0, 120)) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const name = text(record.name, 120);
    if (name.length < 2) continue;
    dishes.push({
      name,
      description: text(record.description, 1000) || undefined,
      section: text(record.section, 80) || undefined,
      price: text(record.price, 40) || undefined,
      ingredients: list(record.ingredients),
      explicitAllergens: list(record.explicitAllergens),
      missingInformation: list(record.missingInformation),
    });
  }
  if (dishes.length === 0) {
    throw new AiError('invalid-response', 'The AI answer did not contain any dishes.');
  }
  return { dishes };
}

/**
 * Block unsafe assistant output. The system prompt already forbids dosing advice;
 * this is a second, deterministic guard before text reaches the screen.
 */
const UNSAFE_PATTERNS: RegExp[] = [
  /\b\d+(?:[.,]\d+)?\s*(?:units?|u)\s+(?:of\s+)?insulin\b/i,
  /\binsulin\s+(?:dose|doses|dosage|units?)\b/i,
  /\b(?:bolus|pre-?bolus|correction)\s+(?:dose|doses|insulin|units?)\b/i,
  /\binject(?:ion|ions|ing)?\b.*\binsulin\b/i,
  /\btake\s+\d+\s+units\b/i,
  /\b(?:increase|decrease|change|adjust)\s+(?:your|the)\s+insulin\b/i,
];

export const UNSAFE_REFUSAL =
  'I cannot give insulin doses, timing or treatment advice. I can explain the estimated food composition and the uncertainty in this analysis. Your treatment decisions belong to you and your healthcare team.';

export function guardAssistantText(text: string): string {
  const value = text.trim();
  if (!value) return UNSAFE_REFUSAL;
  return UNSAFE_PATTERNS.some((pattern) => pattern.test(value)) ? UNSAFE_REFUSAL : value;
}
