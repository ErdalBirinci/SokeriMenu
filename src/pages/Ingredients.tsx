import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { INGREDIENT_REFERENCE } from '../data/ingredients';
import type { IngredientReference } from '../data/ingredients';
import { useApp } from '../context/AppContext';
import { createEmptyDish, ingredientFromReference } from '../services/nutrition/dishBuilder';
import { Button } from '../components/common/Button';
import type { CarbBasis, Per100g } from '../types';
import { formatWeight, parseNumber } from '../engines/units';
import { nowIso } from '../utils/id';
import {
  customFoodToReference,
  deleteCustomFood,
  loadCustomFoods,
  saveCustomFood,
} from '../services/food/customFoods';

interface FoodDraft {
  name: string;
  carbs: string;
  fiber: string;
  protein: string;
  fat: string;
  energy: string;
  sourceName: string;
  sourceUrl: string;
  basis: CarbBasis;
}

const EMPTY_FOOD_DRAFT: FoodDraft = {
  name: '',
  carbs: '',
  fiber: '',
  protein: '',
  fat: '',
  energy: '',
  sourceName: '',
  sourceUrl: '',
  basis: 'total',
};

export function Ingredients() {
  const { t, locale, currentDish, setCurrentDish, notify } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [foods, setFoods] = useState(() => loadCustomFoods());
  const [foodDraft, setFoodDraft] = useState<FoodDraft>(EMPTY_FOOD_DRAFT);

  const categories = useMemo(
    () => ['all', ...new Set(INGREDIENT_REFERENCE.map((item) => item.category))],
    [],
  );

  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    return INGREDIENT_REFERENCE.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!value) return true;
      return [item.name, ...item.aliases, item.category].join(' ').toLocaleLowerCase().includes(value);
    });
  }, [query, category]);

  const addToDish = (reference: IngredientReference) => {
    const base = currentDish ?? createEmptyDish();
    const ingredient = ingredientFromReference(reference, 100);
    setCurrentDish({
      ...base,
      ingredients: [...base.ingredients, ingredient],
      updatedAt: nowIso(),
    });
    notify(t('results.added'), 'success');
  };

  const patchFood = (patch: Partial<FoodDraft>) => setFoodDraft((current) => ({ ...current, ...patch }));

  const addFood = () => {
    const carbs = parseNumber(foodDraft.carbs);
    if (!foodDraft.name.trim() || carbs === null) {
      notify(t('reference.invalidFood'), 'error');
      return;
    }
    const per100g: Per100g = {
      carbohydrate: carbs,
      carbBasis: foodDraft.basis,
      protein: parseNumber(foodDraft.protein),
      fat: parseNumber(foodDraft.fat),
      fiber: parseNumber(foodDraft.fiber),
      energy: parseNumber(foodDraft.energy),
    };
    saveCustomFood({
      name: foodDraft.name.trim(),
      per100g,
      sourceName: foodDraft.sourceName.trim() || undefined,
      sourceUrl: foodDraft.sourceUrl.trim() || undefined,
      retrievedAt: new Date().toISOString().slice(0, 10),
    });
    setFoods(loadCustomFoods());
    setFoodDraft(EMPTY_FOOD_DRAFT);
    notify(t('reference.savedFood'), 'success');
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('reference.title')}</p>
        <h1>{t('reference.title')}</h1>
        <p className="lead">{t('dashboard.referenceHint')}</p>
      </header>

      <section className="panel">
        <h2>{t('reference.myFoods')}</h2>
        <p className="muted">{t('reference.myFoodsText')}</p>
        <div className="field-grid">
          <label className="field">
            <span>{t('reference.foodName')}</span>
            <input
              type="text"
              value={foodDraft.name}
              onChange={(event) => patchFood({ name: event.target.value })}
              placeholder={t('reference.foodName')}
            />
          </label>
          <label className="field">
            <span>{t('results.carbohydrate')} / 100 g</span>
            <input
              type="number"
              min={0}
              step={0.1}
              inputMode="decimal"
              value={foodDraft.carbs}
              onChange={(event) => patchFood({ carbs: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('results.fiber')} / 100 g</span>
            <input
              type="number"
              min={0}
              step={0.1}
              inputMode="decimal"
              value={foodDraft.fiber}
              onChange={(event) => patchFood({ fiber: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('results.protein')} / 100 g</span>
            <input
              type="number"
              min={0}
              step={0.1}
              inputMode="decimal"
              value={foodDraft.protein}
              onChange={(event) => patchFood({ protein: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('results.fat')} / 100 g</span>
            <input
              type="number"
              min={0}
              step={0.1}
              inputMode="decimal"
              value={foodDraft.fat}
              onChange={(event) => patchFood({ fat: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('results.energy')} / 100 g</span>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="decimal"
              value={foodDraft.energy}
              onChange={(event) => patchFood({ energy: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('results.basis')}</span>
            <select
              value={foodDraft.basis}
              onChange={(event) => patchFood({ basis: event.target.value as CarbBasis })}
            >
              <option value="total">{t('settings.total')}</option>
              <option value="available">{t('settings.available')}</option>
              <option value="unknown">{t('common.unavailable')}</option>
            </select>
          </label>
          <label className="field">
            <span>{t('reference.sourceName')}</span>
            <input
              type="text"
              value={foodDraft.sourceName}
              onChange={(event) => patchFood({ sourceName: event.target.value })}
            />
          </label>
          <label className="field">
            <span>{t('reference.sourceUrl')}</span>
            <input
              type="url"
              value={foodDraft.sourceUrl}
              onChange={(event) => patchFood({ sourceUrl: event.target.value })}
              placeholder="https://"
            />
          </label>
        </div>
        <Button variant="secondary" onClick={addFood} disabled={!foodDraft.name.trim()}>
          {t('reference.addFood')}
        </Button>
        {foods.length === 0 ? <p className="muted">{t('reference.noFoods')}</p> : null}
        {foods.length > 0 ? (
          <ul className="plain-list custom-food-list">
            {foods.map((food) => (
              <li key={food.id} className="custom-food-row">
                <span>
                  <strong>{food.name}</strong>{' '}
                  <span className="muted">
                    {food.per100g.carbohydrate ?? '—'} g / 100 g
                    {food.sourceName ? ` · ${food.sourceName}` : ''}
                  </span>
                </span>
                <span className="custom-food-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => addToDish(customFoodToReference(food))}
                  >
                    {t('reference.quickAddWeight')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      if (window.confirm(t('reference.deleteConfirm'))) {
                        deleteCustomFood(food.id);
                        setFoods(loadCustomFoods());
                      }
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <div className="library-toolbar">
        <label className="field">
          <span>{t('reference.search')}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <label className="field">
          <span>{t('manual.ingredients')}</span>
          <select value={category} onChange={(event) => setCategory(event.target.value)}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item === 'all' ? t('reference.title') : item}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtered.length === 0 ? (
        <p className="muted">{t('reference.empty')}</p>
      ) : (
        <ul className="reference-grid">
          {filtered.map((item) => (
            <li key={item.id} className="reference-card">
              <div className="reference-card-head">
                <h2>{item.name}</h2>
                <span className="reference-carb">{item.per100g.carbohydrate ?? '—'} g / 100 g</span>
              </div>
              <dl className="reference-values">
                <div>
                  <dt>{t('results.protein')}</dt>
                  <dd>{item.per100g.protein ?? '—'} g</dd>
                </div>
                <div>
                  <dt>{t('results.fat')}</dt>
                  <dd>{item.per100g.fat ?? '—'} g</dd>
                </div>
                <div>
                  <dt>{t('results.fiber')}</dt>
                  <dd>{item.per100g.fiber ?? '—'} g</dd>
                </div>
                <div>
                  <dt>{t('results.energy')}</dt>
                  <dd>{item.per100g.energy ?? '—'} kcal</dd>
                </div>
              </dl>
              {item.typicalPortionGrams ? (
                <p className="reference-line">
                  <strong>{t('reference.typicalPortion')}:</strong>{' '}
                  {formatWeight(item.typicalPortionGrams, 'metric', locale)}
                </p>
              ) : null}
              {item.restaurantUses ? (
                <p className="reference-line">
                  <strong>{t('reference.restaurantUses')}:</strong> {item.restaurantUses}
                </p>
              ) : null}
              {item.hiddenCarbNotes ? (
                <p className="reference-line reference-warn">
                  <strong>{t('reference.hiddenCarbs')}:</strong> {item.hiddenCarbNotes}
                </p>
              ) : null}
              {item.commonAllergen ? (
                <p className="reference-line">
                  <strong>{t('reference.allergen')}:</strong> {item.commonAllergen}
                </p>
              ) : null}
              <div className="reference-actions">
                <Button variant="secondary" size="sm" onClick={() => addToDish(item)}>
                  {t('reference.quickAddWeight')}
                </Button>
                {currentDish ? (
                  <Button variant="ghost" size="sm" onClick={() => navigate('/results')}>
                    {t('results.edit')}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <p className="fine-print">
        {t('reference.retrieved', { date: '2026-12-10' })} · {t('manual.referenceNote')}
      </p>
    </div>
  );
}
