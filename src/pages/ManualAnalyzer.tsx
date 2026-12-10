import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { Dish } from '../types';
import { useApp } from '../context/AppContext';
import { IngredientSearch } from '../components/food/IngredientSearch';
import { Button } from '../components/common/Button';
import { DishEditor } from '../components/analysis/DishEditor';
import { createEmptyDish, ingredientFromReference } from '../services/nutrition/dishBuilder';
import { parseNumber } from '../engines/units';
import { nowIso } from '../utils/id';

export function ManualAnalyzer() {
  const { t, setCurrentDish, recordHistory, notify, currentDish } = useApp();
  const navigate = useNavigate();
  const [dish, setDish] = useState<Dish>(() =>
    currentDish && currentDish.source === 'manual' && currentDish.ingredients.length > 0
      ? currentDish
      : createEmptyDish(),
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [error, setError] = useState('');

  // Keep the work in the persisted draft so a closed tab does not lose it.
  useEffect(() => {
    if (dish.name.trim() || dish.ingredients.length > 0) setCurrentDish(dish);
  }, [dish, setCurrentDish]);

  const calculate = async () => {
    if (!dish.name.trim()) {
      setError(t('manual.emptyName'));
      return;
    }
    const usable = dish.ingredients.filter((item) => item.grams !== null && item.grams > 0);
    if (usable.length === 0) {
      setError(t('manual.emptyIngredients'));
      return;
    }
    const weight = dish.ingredients.reduce((sum, item) => sum + (item.grams ?? 0), 0);
    const prepared: Dish = {
      ...dish,
      name: dish.name.trim(),
      portionGrams: dish.portionGrams ?? (weight > 0 ? weight : null),
      updatedAt: nowIso(),
    };
    setCurrentDish(prepared);
    await recordHistory(prepared);
    navigate('/results');
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.manual')}</p>
        <h1>{t('manual.title')}</h1>
        <p className="lead">{t('manual.subtitle')}</p>
      </header>

      <section className="panel">
        <div className="field-grid">
          <label className="field">
            <span>{t('manual.dishName')}</span>
            <input
              type="text"
              value={dish.name}
              onChange={(event) => setDish({ ...dish, name: event.target.value })}
              placeholder={t('manual.dishNamePlaceholder')}
            />
          </label>
          <label className="field">
            <span>{t('manual.restaurant')}</span>
            <input
              type="text"
              value={dish.restaurant ?? ''}
              onChange={(event) => setDish({ ...dish, restaurant: event.target.value || undefined })}
            />
          </label>
          <label className="field">
            <span>{t('manual.servings')}</span>
            <input
              type="number"
              min={0.25}
              step={0.25}
              value={dish.servings}
              onChange={(event) =>
                setDish({ ...dish, servings: Math.max(0.25, parseNumber(event.target.value) ?? 1) })
              }
            />
          </label>
          <label className="field">
            <span>{t('manual.portion')}</span>
            <input
              type="number"
              min={1}
              step={5}
              value={dish.portionGrams ?? ''}
              onChange={(event) => {
                const value = parseNumber(event.target.value);
                setDish({ ...dish, portionGrams: value !== null && value > 0 ? value : null });
              }}
            />
          </label>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>{t('manual.ingredients')}</h2>
          <Button variant="secondary" size="sm" onClick={() => setEditorOpen(true)}>
            {t('editor.valuesTitle')}
          </Button>
        </div>
        <IngredientSearch
          onSelect={(reference) => {
            const ingredient = ingredientFromReference(reference);
            setDish((current) => ({ ...current, ingredients: [...current.ingredients, ingredient] }));
          }}
        />
        {dish.ingredients.length === 0 ? (
          <p className="muted">{t('editor.empty')}</p>
        ) : (
          <ul className="ingredient-list">
            {dish.ingredients.map((ingredient) => (
              <li key={ingredient.id} className="ingredient-row">
                <div className="ingredient-main">
                  <div className="ingredient-readonly">
                    <strong>{ingredient.name}</strong>
                    <span className="muted">
                      {ingredient.per100g?.carbohydrate ?? '—'} g {t('results.carbohydrate').toLocaleLowerCase()} /{' '}
                      {t('reference.per100g')}
                    </span>
                  </div>
                  <label className="field field-weight">
                    <span>{t('manual.weight')}</span>
                    <input
                      type="number"
                      min={0}
                      step={5}
                      inputMode="decimal"
                      value={ingredient.grams ?? ''}
                      placeholder={t('editor.noWeight')}
                      onChange={(event) => {
                        const value = parseNumber(event.target.value);
                        setDish((current) => ({
                          ...current,
                          ingredients: current.ingredients.map((item) =>
                            item.id === ingredient.id ? { ...item, grams: value !== null && value > 0 ? value : null } : item,
                          ),
                        }));
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    className="icon-btn danger"
                    aria-label={t('common.remove')}
                    onClick={() =>
                      setDish((current) => ({
                        ...current,
                        ingredients: current.ingredients.filter((item) => item.id !== ingredient.id),
                      }))
                    }
                  >
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
        <p className="hint">{t('manual.referenceNote')}</p>
      </section>

      {error ? (
        <p className="form-error" role="alert">
          {error}
        </p>
      ) : null}

      <div className="result-actions">
        <Button variant="primary" onClick={() => void calculate()}>
          {t('manual.calculate')}
        </Button>
        <Button variant="secondary" onClick={() => setEditorOpen(true)}>
          {t('common.edit')}
        </Button>
        <Button
          variant="ghost"
          onClick={() => {
            setDish(createEmptyDish());
            setCurrentDish(null);
            setError('');
            notify(t('common.reset'), 'info');
          }}
        >
          {t('common.reset')}
        </Button>
      </div>

      <DishEditor
        open={editorOpen}
        dish={dish}
        onClose={() => setEditorOpen(false)}
        onSave={(updated) => {
          setDish(updated);
          notify(t('results.saved'), 'success');
        }}
      />
    </div>
  );
}
