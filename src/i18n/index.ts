import { en } from './en';
import type { TranslationKey } from './en';

export type { TranslationKey };

export type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

export function createTranslator(): Translate {
  return (key, vars) => {
    const template = en[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars[name];
      return value === undefined ? match : String(value);
    });
  };
}

/** Plural-aware text for counted nouns. English uses one/other. */
type PluralBase = 'count.ingredient' | 'count.dish' | 'scan.resultsHint' | 'library.count' | 'menus.dishCount';

export function plural(t: Translate, base: PluralBase, count: number): string {
  const suffix = count === 1 ? 'one' : 'other';
  return t(`${base}.${suffix}` as TranslationKey, { count });
}
