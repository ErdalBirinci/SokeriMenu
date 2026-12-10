import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { INGREDIENT_REFERENCE } from '../data/ingredients';
import type { IngredientReference } from '../data/ingredients';
import { useApp } from '../context/AppContext';
import { createEmptyDish, ingredientFromReference } from '../services/nutrition/dishBuilder';
import { Button } from '../components/common/Button';
import { formatWeight } from '../engines/units';
import { nowIso } from '../utils/id';

export function Ingredients() {
  const { t, locale, currentDish, setCurrentDish, notify } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');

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

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('reference.title')}</p>
        <h1>{t('reference.title')}</h1>
        <p className="lead">{t('dashboard.referenceHint')}</p>
      </header>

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
