import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Dish } from '../types';
import { useApp } from '../context/AppContext';
import { summariseMeal } from '../engines/mealEngine';
import { Button } from '../components/common/Button';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { Modal } from '../components/common/Modal';
import { downloadFile } from '../services/storage/repository';
import { buildHandoff, handoffFilename, serialiseHandoff } from '../services/handoff/handoff';

const MEAL_KEY = 'sokerimenu.meal.v1';
const COUNTS_KEY = 'sokerimenu.meal.counts.v1';
const MAX_DISHES = 8;

function loadCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(COUNTS_KEY);
    const data: unknown = raw ? JSON.parse(raw) : {};
    if (!data || typeof data !== 'object') return {};
    return Object.fromEntries(
      Object.entries(data as Record<string, unknown>)
        .filter(([, value]) => typeof value === 'number' && Number.isFinite(value))
        .map(([id, value]) => [id, Math.min(9, Math.max(1, Math.round(value as number)))]),
    );
  } catch {
    return {};
  }
}

function loadMealIds(): string[] {
  try {
    const raw = localStorage.getItem(MEAL_KEY);
    if (!raw) return [];
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    return data
      .filter((item): item is string => typeof item === 'string')
      .filter((id, index, list) => list.indexOf(id) === index)
      .slice(0, MAX_DISHES);
  } catch {
    return [];
  }
}

function rangeLabel(range: { low: number | null; high: number | null }): string {
  if (range.low !== null && range.high !== null) return `${range.low}–${range.high} g`;
  if (range.low !== null) return `${range.low} g`;
  if (range.high !== null) return `${range.high} g`;
  return '—';
}

export function MealBuilder() {
  const { t, settings, savedDishes, history, currentDish, notify } = useApp();
  const [ids, setIds] = useState<string[]>(loadMealIds);
  const [counts, setCounts] = useState<Record<string, number>>(loadCounts);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [handoffStatus, setHandoffStatus] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(MEAL_KEY, JSON.stringify(ids));
    } catch {
      /* storage can be full or blocked; the selection still works for this session */
    }
  }, [ids]);

  useEffect(() => {
    try {
      localStorage.setItem(COUNTS_KEY, JSON.stringify(counts));
    } catch {
      /* the count still applies for this session */
    }
  }, [counts]);

  const dishes = useMemo(() => {
    const found: Dish[] = [];
    for (const id of ids) {
      const dish =
        savedDishes.find((entry) => entry.dish.id === id)?.dish ??
        history.find((entry) => entry.dish.id === id)?.dish ??
        (currentDish?.id === id ? currentDish : null);
      if (dish) found.push(dish);
    }
    return found;
  }, [ids, savedDishes, history, currentDish]);

  const meal = useMemo(
    () => summariseMeal(dishes, { carbDisplay: settings.carbDisplay }, counts),
    [dishes, settings.carbDisplay, counts],
  );

  const setCount = (id: string, next: number) => {
    setCounts((current) => ({ ...current, [id]: Math.min(9, Math.max(1, Math.round(next))) }));
  };

  const addDish = (id: string) => {
    if (ids.includes(id)) return;
    if (ids.length >= MAX_DISHES) {
      notify(t('meal.limit'), 'info');
      return;
    }
    setIds((current) => [...current, id]);
  };

  const removeDish = (id: string) => {
    setIds((current) => current.filter((item) => item !== id));
  };

  const matchesQuery = (entry: (typeof savedDishes)[number]) => {
    const value = query.trim().toLocaleLowerCase();
    if (!value) return true;
    return [entry.dish.name, entry.dish.restaurant ?? '', entry.tags.join(' ')]
      .join(' ')
      .toLocaleLowerCase()
      .includes(value);
  };

  const available = savedDishes.filter((entry) => !ids.includes(entry.dish.id) && matchesQuery(entry));
  const hasRange = meal.carbRange.low !== null || meal.carbRange.high !== null;
  const handoffReady = useMemo(() => buildHandoff(meal).ok, [meal]);

  const prepareHandoff = () => {
    const result = buildHandoff(meal);
    if (!result.ok) {
      setHandoffStatus(t('handoff.unavailable'));
      return;
    }
    downloadFile(
      serialiseHandoff(result.payload),
      handoffFilename(result.payload.meal.name),
      'application/json',
    );
    setHandoffStatus(t('handoff.done'));
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.meal')}</p>
        <h1>{t('meal.title')}</h1>
        <p className="lead">{t('meal.subtitle')}</p>
      </header>

      <div className="meal-toolbar">
        <div className="meal-actions">
          <Button variant="primary" onClick={() => setPickerOpen(true)}>
            {t('meal.addDishes')}
          </Button>
          {currentDish && !ids.includes(currentDish.id) ? (
            <Button variant="secondary" onClick={() => addDish(currentDish.id)}>
              {t('meal.addCurrent')}
            </Button>
          ) : null}
          {dishes.length > 0 ? (
            <>
              <Button
                variant="secondary"
                onClick={prepareHandoff}
                disabled={!handoffReady}
                aria-describedby="plate-handoff-note"
              >
                {t('handoff.button')}
              </Button>
              <Button variant="ghost" onClick={() => window.print()}>
                {t('results.print')}
              </Button>
            </>
          ) : null}
        </div>
        {ids.length > 0 ? (
          <Button variant="ghost" onClick={() => setIds([])}>
            {t('common.reset')}
          </Button>
        ) : null}
      </div>

      {dishes.length > 0 ? (
        <>
          <p id="plate-handoff-note" className="hint">
            {handoffReady ? t('handoff.note') : t('handoff.unavailable')}
          </p>
          <p className="visually-hidden" role="status" aria-live="polite">
            {handoffStatus}
          </p>
        </>
      ) : null}

      {dishes.length === 0 ? (
        <div className="empty-state">
          <p>{t('meal.empty')}</p>
          <p className="muted">{t('meal.emptyHint')}</p>
          <div className="result-actions">
            <Button variant="primary" onClick={() => setPickerOpen(true)}>
              {t('meal.addDishes')}
            </Button>
            {currentDish ? (
              <Button variant="secondary" onClick={() => addDish(currentDish.id)}>
                {t('meal.addCurrent')}
              </Button>
            ) : null}
            <Link to="/library" className="btn btn-secondary btn-md">
              {t('nav.library')}
            </Link>
          </div>
        </div>
      ) : (
        <>
          <section className="carb-card meal-total" aria-label={t('meal.total')}>
            <div className="carb-head">
              <span className="eyebrow">{t('meal.total')}</span>
              {meal.confidence ? <ConfidenceBadge confidence={meal.confidence} showLabel /> : null}
            </div>
            {hasRange ? (
              <p className="carb-value">
                {meal.carbRange.low !== null && meal.carbRange.high !== null ? (
                  <>
                    <span>{meal.carbRange.low}</span>
                    <span className="carb-dash">–</span>
                    <span>{meal.carbRange.high}</span>
                  </>
                ) : (
                  <span>{meal.carbRange.low ?? meal.carbRange.high}</span>
                )}
                <span className="carb-unit">g</span>
              </p>
            ) : (
              <p className="carb-insufficient">{t('meal.noData')}</p>
            )}
            <div className="carb-foot">
              <span>{t('meal.totalNote')}</span>
            </div>
            <p className="carb-note">{t('meal.confidenceNote')}</p>
          </section>

          {meal.missingCount > 0 ? <p className="hint">{t('meal.incomplete')}</p> : null}

          <section className="panel">
            <div className="panel-head">
              <h2>{t('meal.dishesTitle')}</h2>
            </div>
            <ul className="meal-list">
              {meal.items.map(({ dish, analysis }) => (
                <li key={dish.id} className="meal-row">
                  <div className="meal-row-main">
                    <h3>{dish.name}</h3>
                    <p className="saved-meta">
                      {dish.restaurant ? <span>{dish.restaurant}</span> : null}
                      <ConfidenceBadge confidence={analysis.confidence} />
                    </p>
                  </div>
                  <div className="meal-row-side">
                    <div className="meal-count" role="group" aria-label={t('meal.servingsFor', { name: dish.name })}>
                      <button
                        type="button"
                        onClick={() => setCount(dish.id, (counts[dish.id] ?? 1) - 1)}
                        aria-label={t('meal.fewer')}
                      >
                        −
                      </button>
                      <span aria-live="polite">{counts[dish.id] ?? 1}</span>
                      <button
                        type="button"
                        onClick={() => setCount(dish.id, (counts[dish.id] ?? 1) + 1)}
                        aria-label={t('meal.more')}
                      >
                        +
                      </button>
                    </div>
                    <span className="saved-carbs">{rangeLabel(analysis.perServingRanges.carbohydrate)}</span>
                    <span className="muted">{t('results.perServing')}</span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => removeDish(dish.id)}
                    aria-label={`${t('common.remove')} ${dish.name}`}
                  >
                    {t('common.remove')}
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}

      <p className="fine-print">
        <Link className="link-inline" to="/questions">
          {t('questions.link')}
        </Link>
      </p>
      <p className="fine-print">{t('disclaimer.short')}</p>

      <Modal
        open={pickerOpen}
        title={t('meal.pickerTitle')}
        onClose={() => setPickerOpen(false)}
        footer={
          <Button variant="primary" onClick={() => setPickerOpen(false)}>
            {t('common.done')}
          </Button>
        }
      >
        {savedDishes.length === 0 ? (
          <p className="muted">{t('library.empty')}</p>
        ) : (
          <>
            <label className="field meal-picker-search">
              <span>{t('library.search')}</span>
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
            </label>
            {available.length === 0 ? (
              <p className="muted">{query.trim() ? t('library.noResults') : t('meal.pickerEmpty')}</p>
            ) : (
              <ul className="mini-list">
                {available.map((entry) => (
                  <li key={entry.id}>
                    <div className="mini-item mini-item-button">
                      <span>
                        <strong>{entry.dish.name}</strong>
                        <span className="muted"> {entry.dish.restaurant ?? ''}</span>
                      </span>
                      <Button variant="secondary" size="sm" onClick={() => addDish(entry.dish.id)}>
                        {t('common.add')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </Modal>
    </div>
  );
}
