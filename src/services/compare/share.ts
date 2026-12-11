/**
 * A comparison small enough to travel in a link. It carries dish names,
 * carbohydrate ranges and confidence only: no images, notes or health data.
 */
import type { Confidence } from '../../types';

export const MAX_SHARED_DISHES = 4;
export const MAX_SHARE_URL = 1800;
const MAX_NAME = 80;
const MAX_CARBS = 2000;

export interface SharedDish {
  name: string;
  low: number | null;
  high: number | null;
  confidence: Confidence;
}

export interface SharedComparison {
  basis: 'serving' | '100g';
  dishes: SharedDish[];
}

const CONFIDENCE_CODE: Record<Confidence, number> = { high: 0, medium: 1, low: 2 };
const CODE_CONFIDENCE: Confidence[] = ['high', 'medium', 'low'];

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value: string): string {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/');
  const withPadding = padded + '='.repeat((4 - (padded.length % 4)) % 4);
  const binary = atob(withPadding);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function cleanName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const name = value.replace(/\s+/g, ' ').trim();
  if (!name) return null;
  return name.slice(0, MAX_NAME);
}

function cleanCarb(value: unknown): number | null | undefined {
  if (value === null) return null;
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_CARBS) {
    return undefined;
  }
  return value;
}

/** Returns a URL-safe token; the caller decides whether the whole URL fits. */
export function encodeComparison(comparison: SharedComparison): string {
  const dishes = comparison.dishes.slice(0, MAX_SHARED_DISHES).map((dish) => ({
    n: cleanName(dish.name) ?? 'Dish',
    l: dish.low,
    h: dish.high,
    c: CONFIDENCE_CODE[dish.confidence] ?? 2,
  }));
  return toBase64Url(JSON.stringify({ v: 1, b: comparison.basis === '100g' ? 'h' : 's', d: dishes }));
}

/** Returns null for a missing, truncated or foreign payload. */
export function decodeComparison(token: string | null): SharedComparison | null {
  if (!token) return null;
  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(token));
  } catch {
    return null;
  }
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (data.v !== 1 || (data.b !== 's' && data.b !== 'h') || !Array.isArray(data.d)) return null;
  if (data.d.length < 1 || data.d.length > MAX_SHARED_DISHES) return null;

  const dishes: SharedDish[] = [];
  for (const item of data.d) {
    if (!item || typeof item !== 'object') return null;
    const entry = item as Record<string, unknown>;
    const name = cleanName(entry.n);
    if (!name) return null;
    const low = cleanCarb(entry.l);
    const high = cleanCarb(entry.h);
    if (low === undefined || high === undefined) return null;
    if (low !== null && high !== null && low > high) return null;
    const code = entry.c;
    const confidence = typeof code === 'number' ? CODE_CONFIDENCE[code] : undefined;
    if (!confidence) return null;
    dishes.push({ name, low, high, confidence });
  }

  return { basis: data.b === 'h' ? '100g' : 'serving', dishes };
}
