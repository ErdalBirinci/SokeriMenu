import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  AnalysisResult,
  Dish,
  HistoryEntry,
  Preferences,
  SavedDish,
  Settings,
} from '../types';
import { analyseDish } from '../engines/analysisEngine';
import { createTranslator } from '../i18n';
import type { Translate } from '../i18n';
import { DEFAULT_PREFERENCES, loadPreferences, savePreferences } from '../services/storage/preferences';
import {
  addHistoryEntry,
  clearHistory,
  deleteAllData,
  loadHistory,
  loadSavedDishes,
  removeSavedDish,
  saveDish,
} from '../services/storage/repository';
import { isPersistentStorageAvailable } from '../services/storage/db';
import { resetBackupReminder } from '../services/storage/backupReminder';
import { clearCustomFoods } from '../services/food/customFoods';
import { createId, nowIso } from '../utils/id';

type ToastKind = 'info' | 'success' | 'error';

interface Toast {
  id: string;
  message: string;
  kind: ToastKind;
  action?: { label: string; onClick: () => void };
}

interface AppContextValue {
  settings: Settings;
  updateSettings: (patch: Partial<Settings>) => void;
  locale: string;
  t: Translate;
  savedDishes: SavedDish[];
  history: HistoryEntry[];
  currentDish: Dish | null;
  setCurrentDish: (dish: Dish | null) => void;
  analysis: AnalysisResult | null;
  comparisonIds: string[];
  comparisonDishes: Dish[];
  addToComparison: (dishId: string) => boolean;
  removeFromComparison: (dishId: string) => void;
  clearComparison: () => void;
  /** API key for the configured provider, kept in memory only. */
  apiKey: string;
  setApiKey: (key: string) => void;
  clearApiKey: () => void;
  storagePersistent: boolean | null;
  toasts: Toast[];
  notify: (message: string, kind?: ToastKind, action?: { label: string; onClick: () => void }) => void;
  dismissToast: (id: string) => void;
  saveToLibrary: (dish: Dish, options?: { favorite?: boolean; notes?: string; tags?: string[] }) => Promise<SavedDish | null>;
  updateSavedDish: (id: string, patch: Partial<SavedDish>) => Promise<boolean>;
  deleteSavedDish: (id: string) => Promise<void>;
  toggleFavorite: (id: string) => Promise<void>;
  recordHistory: (dish: Dish) => Promise<void>;
  clearHistoryData: () => Promise<void>;
  deleteEverything: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

function sourceLabelFor(dish: Dish, t: Translate): string {
  if (dish.source === 'photo') return t('results.sourceAi');
  if (dish.ingredients.some((item) => item.estimate)) return t('results.sourceAi');
  if (dish.ingredients.some((item) => item.source === 'user')) return t('results.sourceUser');
  if (dish.ingredients.some((item) => item.per100g)) return t('results.sourceDatabase');
  return t('results.sourceUnknown');
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => loadPreferences());
  const [savedDishes, setSavedDishes] = useState<SavedDish[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentDish, setCurrentDishState] = useState<Dish | null>(() => loadPreferences().draft);
  const [storagePersistent, setStoragePersistent] = useState<boolean | null>(null);
  const [apiKey, setApiKeyState] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const timers = useRef<number[]>([]);

  const { settings } = preferences;
  const t = useMemo(() => createTranslator(), []);
  const locale = 'en-GB';

  const analysis = useMemo(
    () => (currentDish ? analyseDish(currentDish, { carbDisplay: settings.carbDisplay }) : null),
    [currentDish, settings.carbDisplay],
  );

  const refresh = useCallback(async () => {
    const [dishes, entries, persistent] = await Promise.all([
      loadSavedDishes(),
      loadHistory(),
      isPersistentStorageAvailable(),
    ]);
    setSavedDishes(dishes);
    setHistory(entries);
    setStoragePersistent(persistent);
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    void refresh();
    return () => {
      for (const timer of activeTimers) window.clearTimeout(timer);
    };
  }, [refresh]);

  useEffect(() => {
    savePreferences(preferences);
  }, [preferences]);

  const updateSettings = useCallback((patch: Partial<Settings>) => {
    setPreferences((current) => ({ ...current, settings: { ...current.settings, ...patch } }));
  }, []);

  const notify = useCallback(
    (message: string, kind: ToastKind = 'info', action?: { label: string; onClick: () => void }) => {
      const toast: Toast = { id: createId('toast'), message, kind, action };
      setToasts((current) => [...current, toast]);
      const timer = window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== toast.id));
      }, action ? 7000 : 4000);
      timers.current.push(timer);
    },
    [],
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const setCurrentDish = useCallback((dish: Dish | null) => {
    setCurrentDishState(dish);
    setPreferences((current) => ({ ...current, draft: dish }));
  }, []);

  const saveToLibrary = useCallback(
    async (dish: Dish, options: { favorite?: boolean; notes?: string; tags?: string[] } = {}) => {
      const existing = savedDishes.find((entry) => entry.dish.id === dish.id);
      const entry: SavedDish = {
        id: existing?.id ?? createId('saved'),
        dish,
        favorite: options.favorite ?? existing?.favorite ?? false,
        tags: options.tags ?? existing?.tags ?? [],
        userNotes: options.notes ?? existing?.userNotes ?? '',
        sourceLabel: sourceLabelFor(dish, t),
        savedAt: existing?.savedAt ?? nowIso(),
        updatedAt: nowIso(),
      };
      const ok = await saveDish(entry);
      if (!ok) {
        notify(t('error.storage'), 'error');
        return null;
      }
      await refresh();
      return entry;
    },
    [notify, refresh, savedDishes, t],
  );

  const updateSavedDish = useCallback(
    async (id: string, patch: Partial<SavedDish>): Promise<boolean> => {
      const existing = savedDishes.find((entry) => entry.id === id);
      if (!existing) return false;
      const ok = await saveDish({ ...existing, ...patch, id: existing.id });
      if (!ok) {
        notify(t('error.storage'), 'error');
        return false;
      }
      await refresh();
      return true;
    },
    [notify, refresh, savedDishes, t],
  );

  const deleteSavedDish = useCallback(
    async (id: string) => {
      await removeSavedDish(id);
      setPreferences((current) => ({
        ...current,
        comparisonIds: current.comparisonIds.filter((entry) => entry !== id),
      }));
      await refresh();
    },
    [refresh],
  );

  const toggleFavorite = useCallback(
    async (id: string) => {
      const existing = savedDishes.find((entry) => entry.id === id);
      if (!existing) return;
      await updateSavedDish(id, { favorite: !existing.favorite });
    },
    [savedDishes, updateSavedDish],
  );

  const recordHistory = useCallback(
    async (dish: Dish) => {
      const result = analyseDish(dish, { carbDisplay: settings.carbDisplay });
      await addHistoryEntry(dish, {
        carbsPerServingLow: result.perServingRanges.carbohydrate.low,
        carbsPerServingHigh: result.perServingRanges.carbohydrate.high,
        confidence: result.confidence,
        method: result.method,
      });
      await refresh();
    },
    [refresh, settings.carbDisplay],
  );

  const clearHistoryData = useCallback(async () => {
    await clearHistory();
    await refresh();
  }, [refresh]);

  const deleteEverything = useCallback(async () => {
    await deleteAllData();
    clearCustomFoods();
    resetBackupReminder();
    try {
      localStorage.removeItem('sokerimenu.scan.v1');
      localStorage.removeItem('sokerimenu.meal.v1');
    } catch {
      /* storage can be blocked */
    }
    setPreferences(structuredClone(DEFAULT_PREFERENCES));
    setCurrentDishState(null);
    setApiKeyState('');
    await refresh();
  }, [refresh]);

  const addToComparison = useCallback(
    (dishId: string) => {
      if (preferences.comparisonIds.includes(dishId)) return true;
      if (preferences.comparisonIds.length >= 4) return false;
      setPreferences((current) => ({
        ...current,
        comparisonIds: [...current.comparisonIds, dishId].slice(0, 4),
      }));
      return true;
    },
    [preferences.comparisonIds, setPreferences],
  );

  const removeFromComparison = useCallback((dishId: string) => {
    setPreferences((current) => ({
      ...current,
      comparisonIds: current.comparisonIds.filter((id) => id !== dishId),
    }));
  }, [setPreferences]);

  const clearComparison = useCallback(() => {
    setPreferences((current) => ({ ...current, comparisonIds: [] }));
  }, [setPreferences]);

  const comparisonDishes = useMemo(() => {
    const dishes: Dish[] = [];
    for (const id of preferences.comparisonIds) {
      const fromLibrary = savedDishes.find((entry) => entry.dish.id === id)?.dish;
      const fromHistory = history.find((entry) => entry.dish.id === id)?.dish;
      const match = fromLibrary ?? fromHistory ?? (currentDish?.id === id ? currentDish : null);
      if (match) dishes.push(match);
    }
    return dishes;
  }, [preferences.comparisonIds, savedDishes, history, currentDish]);

  const setApiKey = useCallback((key: string) => setApiKeyState(key.trim()), []);
  const clearApiKey = useCallback(() => setApiKeyState(''), []);

  const value: AppContextValue = {
    settings,
    updateSettings,
    locale,
    t,
    savedDishes,
    history,
    currentDish,
    setCurrentDish,
    analysis,
    comparisonIds: preferences.comparisonIds,
    comparisonDishes,
    addToComparison,
    removeFromComparison,
    clearComparison,
    apiKey,
    setApiKey,
    clearApiKey,
    storagePersistent,
    toasts,
    notify,
    dismissToast,
    saveToLibrary,
    updateSavedDish,
    deleteSavedDish,
    toggleFavorite,
    recordHistory,
    clearHistoryData,
    deleteEverything,
    refresh,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useApp must be used inside AppProvider');
  return context;
}

