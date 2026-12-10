import type { Language } from '../types';
import { en } from './en';
import type { TranslationKey } from './en';
import { fi } from './fi';
import { tr } from './tr';

export type { TranslationKey };

const DICTIONARIES: Record<Language, Record<TranslationKey, string>> = { en, fi, tr };

export const LOCALES: Record<Language, string> = {
  en: 'en-GB',
  fi: 'fi-FI',
  tr: 'tr-TR',
};

export const LANGUAGE_NAMES: Record<Language, string> = {
  en: 'English',
  fi: 'Suomi',
  tr: 'Türkçe',
};

export type Translate = (key: TranslationKey, vars?: Record<string, string | number>) => string;

export function createTranslator(language: Language): Translate {
  const dictionary = DICTIONARIES[language] ?? en;
  return (key, vars) => {
    const template = dictionary[key] ?? en[key] ?? key;
    if (!vars) return template;
    return template.replace(/\{(\w+)\}/g, (match, name: string) => {
      const value = vars[name];
      return value === undefined ? match : String(value);
    });
  };
}

/**
 * Plural-aware text for counted nouns. English and Finnish use one/other;
 * Turkish keeps the noun singular after a number.
 */
type PluralBase = 'count.ingredient' | 'count.dish' | 'scan.resultsHint' | 'library.count';

export function plural(t: Translate, base: PluralBase, count: number): string {
  const suffix = count === 1 ? 'one' : 'other';
  return t(`${base}.${suffix}` as TranslationKey, { count });
}

