import type { Dish, Language, Preferences, Settings } from '../../types';

const KEY = 'sokerimenu.preferences.v1';

const DEFAULT_SETTINGS: Settings = {
  language: 'en',
  carbDisplay: 'total',
  units: 'metric',
  ai: {
    provider: null,
    model: 'gpt-4o-mini',
  },
};

export const DEFAULT_PREFERENCES: Preferences = {
  settings: DEFAULT_SETTINGS,
  draft: null,
  comparisonIds: [],
};

const LANGUAGES: Language[] = ['en', 'fi', 'tr'];

function parsePreferences(raw: string | null): Preferences {
  if (!raw) return structuredClone(DEFAULT_PREFERENCES);
  try {
    const data = JSON.parse(raw) as Partial<Preferences>;
    const settings = (data.settings ?? {}) as Partial<Settings>;
    const language = LANGUAGES.includes(settings.language as Language)
      ? (settings.language as Language)
      : DEFAULT_SETTINGS.language;
    const ai = (settings.ai ?? DEFAULT_SETTINGS.ai) as Partial<Settings['ai']>;
    return {
      settings: {
        language,
        carbDisplay: settings.carbDisplay === 'available' ? 'available' : 'total',
        units: settings.units === 'imperial' ? 'imperial' : 'metric',
        ai: {
          provider: ['openai', 'gemini', 'compatible'].includes(ai.provider as string)
            ? (ai.provider as Settings['ai']['provider'])
            : null,
          model: typeof ai.model === 'string' && ai.model.trim() ? ai.model.trim() : DEFAULT_SETTINGS.ai.model,
          baseUrl: typeof ai.baseUrl === 'string' ? ai.baseUrl : undefined,
        },
      },
      draft: (data.draft as Dish | null) ?? null,
      comparisonIds: Array.isArray(data.comparisonIds)
        ? data.comparisonIds.filter((id): id is string => typeof id === 'string').slice(0, 4)
        : [],
    };
  } catch {
    return structuredClone(DEFAULT_PREFERENCES);
  }
}

export function loadPreferences(): Preferences {
  try {
    return parsePreferences(localStorage.getItem(KEY));
  } catch {
    return structuredClone(DEFAULT_PREFERENCES);
  }
}

export function savePreferences(preferences: Preferences): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(preferences));
  } catch {
    /* Storage can be full or blocked. The in-memory state still works for this session. */
  }
}

