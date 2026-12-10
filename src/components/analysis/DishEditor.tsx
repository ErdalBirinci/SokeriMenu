import { useEffect, useMemo, useState } from 'react';
import type { CarbBasis, Dish, Ingredient, Per100g } from '../../types';
import { useApp } from '../../context/AppContext';
import { Button } from '../common/Button';
import { Modal } from '../common/Modal';
import { IngredientSearch } from '../food/IngredientSearch';
import { createCustomIngredient, ingredientFromReference } from '../../services/nutrition/dishBuilder';
import { parseNumber } from '../../engines/units';
import type { IngredientReference } from '../../data/ingredients';
import { nowIso } from '../../utils/id';

interface Props {
  open: boolean;
  dish: Dish;
  onSave: (dish: Dish) => void;
  onClose: () => void;
}

function toNumberOrNull(value: string): number | null {
  const parsed = parseNumber(value);
  return parsed === null || parsed < 0 ? null : parsed;
}

function numberInput(value: number | null): string {
  return value === null ? '' : String(value);
}

function IngredientRow({
  ingredient,
  onChange,
  onRemove,
}: {
  ingredient: Ingredient;
  onChange: (next: Ingredient) => void;
  onRemove: () => void;
}) {
  const { t } = useApp();
  const [expanded, setExpanded] = useState(false);

  const updatePer100g = (patch: Partial<Per100g>) => {
    const base: Per100g = ingredient.per100g ?? {
      carbohydrate: null,
      carbBasis: 'total',
      protein: null,
      fat: null,
      fiber: null,
      energy: null,
    };
    onChange({
      ...ingredient,
      per100g: { ...base, ...patch },
      estimate: null,
      source: 'user',
      confidence: 'medium',
      sourceRef: { name: 'Your input' },
    });
  };

  return (
    <li className="ingredient-row">
      <div className="ingredient-main">
        <label className="field field-name">
          <span className="visually-hidden">{t('manual.ingredients')}</span>
          <input
            type="text"
            value={ingredient.name}
            onChange={(event) => onChange({ ...ingredient, name: event.target.value })}
            placeholder={t('editor.customName')}
          />
        </label>
        <label className="field field-weight">
          <span>{t('editor.grams')}</span>
          <input
            type="number"
            min={0}
            step={5}
            inputMode="decimal"
            value={numberInput(ingredient.grams)}
            placeholder={t('editor.noWeight')}
            onChange={(event) => onChange({ ...ingredient, grams: toNumberOrNull(event.target.value) })}
          />
        </label>
        <button type="button" className="icon-btn danger" onClick={onRemove} aria-label={t('editor.remove')}>
          ×
        </button>
      </div>

      {ingredient.typicalPortionGrams ? (
        <div className="portion-chips">
          <span className="hint">
            {t('editor.typicalPortion')}: ~{ingredient.typicalPortionGrams} g
          </span>
          {[0.5, 1, 2].map((factor) => {
            const grams = Math.max(1, Math.round(ingredient.typicalPortionGrams! * factor));
            return (
              <button
                key={factor}
                type="button"
                className="chip-btn"
                onClick={() => onChange({ ...ingredient, grams })}
                aria-label={`${t('editor.typicalPortion')} ${grams} g`}
              >
                {factor === 0.5 ? '½' : factor} × {grams} g
              </button>
            );
          })}
        </div>
      ) : null}

      <div className="ingredient-meta">
        <span className={`source-tag source-${ingredient.source}`}>
          {ingredient.source === 'database'
            ? t('results.sourceDatabase')
            : ingredient.source === 'ai'
              ? t('results.sourceAi')
              : ingredient.source === 'user'
                ? t('results.sourceUser')
                : t('results.sourceUnknown')}
        </span>
        {ingredient.possible ? <span className="tag tag-possible">{t('editor.possible')}</span> : null}
        <span className="ingredient-values">
          {ingredient.per100g?.carbohydrate !== null && ingredient.per100g !== null
            ? `${ingredient.per100g.carbohydrate} g ${t('results.carbohydrate').toLocaleLowerCase()} / 100 g`
            : ingredient.estimate
              ? `${t('results.carbohydrate')}: ${ingredient.estimate.carbohydrate.low ?? '—'}–${ingredient.estimate.carbohydrate.high ?? '—'} g`
              : t('results.sourceUnknown')}
        </span>
        <button type="button" className="link-btn" onClick={() => setExpanded((value) => !value)}>
          {expanded ? t('common.close') : t('editor.valuesTitle')}
        </button>
      </div>

      <label className="check-row">
        <input
          type="checkbox"
          checked={Boolean(ingredient.possible)}
          onChange={(event) => onChange({ ...ingredient, possible: event.target.checked })}
        />
        <span>{t('editor.possible')}</span>
      </label>

      {expanded && ingredient.estimate ? (
        <div className="ingredient-values-panel">
          <p className="hint">{t('editor.valuesHint')}</p>
          <div className="field-grid">
            <label className="field">
              <span>{t('results.carbohydrate')} (g)</span>
              <div className="range-inputs">
                <input
                  type="number"
                  min={0}
                  value={numberInput(ingredient.estimate.carbohydrate.low)}
                  aria-label={`${t('results.carbohydrate')} low`}
                  onChange={(event) =>
                    onChange({
                      ...ingredient,
                      estimate: {
                        ...ingredient.estimate!,
                        carbohydrate: {
                          ...ingredient.estimate!.carbohydrate,
                          low: toNumberOrNull(event.target.value),
                        },
                      },
                    })
                  }
                />
                <span>–</span>
                <input
                  type="number"
                  min={0}
                  value={numberInput(ingredient.estimate.carbohydrate.high)}
                  aria-label={`${t('results.carbohydrate')} high`}
                  onChange={(event) =>
                    onChange({
                      ...ingredient,
                      estimate: {
                        ...ingredient.estimate!,
                        carbohydrate: {
                          ...ingredient.estimate!.carbohydrate,
                          high: toNumberOrNull(event.target.value),
                        },
                      },
                    })
                  }
                />
              </div>
            </label>
          </div>
          <p className="fine-print">{t('results.aiBanner')}</p>
        </div>
      ) : null}

      {expanded && !ingredient.estimate ? (
        <div className="ingredient-values-panel">
          <p className="hint">{t('editor.valuesHint')}</p>
          <div className="field-grid">
            <label className="field">
              <span>{t('results.carbohydrate')} / 100 g</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={numberInput(ingredient.per100g?.carbohydrate ?? null)}
                onChange={(event) => updatePer100g({ carbohydrate: toNumberOrNull(event.target.value) })}
              />
            </label>
            <label className="field">
              <span>{t('results.protein')} / 100 g</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={numberInput(ingredient.per100g?.protein ?? null)}
                onChange={(event) => updatePer100g({ protein: toNumberOrNull(event.target.value) })}
              />
            </label>
            <label className="field">
              <span>{t('results.fat')} / 100 g</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={numberInput(ingredient.per100g?.fat ?? null)}
                onChange={(event) => updatePer100g({ fat: toNumberOrNull(event.target.value) })}
              />
            </label>
            <label className="field">
              <span>{t('results.fiber')} / 100 g</span>
              <input
                type="number"
                min={0}
                step={0.1}
                value={numberInput(ingredient.per100g?.fiber ?? null)}
                onChange={(event) => updatePer100g({ fiber: toNumberOrNull(event.target.value) })}
              />
            </label>
            <label className="field">
              <span>{t('results.energy')} / 100 g</span>
              <input
                type="number"
                min={0}
                step={1}
                value={numberInput(ingredient.per100g?.energy ?? null)}
                onChange={(event) => updatePer100g({ energy: toNumberOrNull(event.target.value) })}
              />
            </label>
            <label className="field">
              <span>{t('results.basis')}</span>
              <select
                value={ingredient.per100g?.carbBasis ?? 'total'}
                onChange={(event) => updatePer100g({ carbBasis: event.target.value as CarbBasis })}
              >
                <option value="total">{t('settings.total')}</option>
                <option value="available">{t('settings.available')}</option>
                <option value="unknown">{t('common.unavailable')}</option>
              </select>
            </label>
          </div>
        </div>
      ) : null}
    </li>
  );
}

export function DishEditor({ open, dish, onSave, onClose }: Props) {
  const { t } = useApp();
  const [draft, setDraft] = useState<Dish>(dish);
  const [customName, setCustomName] = useState('');
  const [allergenText, setAllergenText] = useState(dish.allergens.join(', '));
  const [missingText, setMissingText] = useState(dish.missingInformation.join('\n'));
  const [error, setError] = useState('');

  useEffect(() => {
    setDraft(dish);
    setAllergenText(dish.allergens.join(', '));
    setMissingText(dish.missingInformation.join('\n'));
    setError('');
  }, [dish, open]);

  const totalWeight = useMemo(
    () => draft.ingredients.reduce((sum, ingredient) => sum + (ingredient.grams ?? 0), 0),
    [draft.ingredients],
  );

  const updateIngredient = (id: string, next: Ingredient) => {
    setDraft((current) => ({
      ...current,
      ingredients: current.ingredients.map((item) => (item.id === id ? next : item)),
    }));
  };

  const addReference = (reference: IngredientReference) => {
    setDraft((current) => ({
      ...current,
      ingredients: [...current.ingredients, ingredientFromReference(reference)],
    }));
  };

  const addCustom = () => {
    const name = customName.trim();
    if (!name) return;
    setDraft((current) => ({
      ...current,
      ingredients: [...current.ingredients, createCustomIngredient(name, null)],
    }));
    setCustomName('');
  };

  const save = () => {
    if (!draft.name.trim()) {
      setError(t('manual.emptyName'));
      return;
    }
    const cleaned: Dish = {
      ...draft,
      name: draft.name.trim(),
      servings: Math.max(0.25, draft.servings || 1),
      portionGrams: draft.portionGrams === null ? (totalWeight > 0 ? totalWeight : null) : draft.portionGrams,
      ingredients: draft.ingredients
        .filter((ingredient) => ingredient.name.trim().length > 0)
        .map((ingredient) => ({
          ...ingredient,
          name: ingredient.name.trim(),
          grams: ingredient.grams !== null && ingredient.grams <= 0 ? null : ingredient.grams,
        })),
      allergens: allergenText
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean),
      missingInformation: missingText
        .split('\n')
        .map((value) => value.trim())
        .filter(Boolean)
        .slice(0, 10),
      updatedAt: nowIso(),
    };
    onSave(cleaned);
    onClose();
  };

  return (
    <Modal
      open={open}
      title={t('editor.title')}
      onClose={onClose}
      wide
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" onClick={save}>
            {t('editor.saveChanges')}
          </Button>
        </>
      }
    >
      <div className="field-grid">
        <label className="field">
          <span>{t('manual.dishName')}</span>
          <input
            type="text"
            value={draft.name}
            onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            placeholder={t('manual.dishNamePlaceholder')}
          />
        </label>
        <label className="field">
          <span>{t('manual.restaurant')}</span>
          <input
            type="text"
            value={draft.restaurant ?? ''}
            onChange={(event) => setDraft({ ...draft, restaurant: event.target.value || undefined })}
            placeholder={t('scan.restaurantPlaceholder')}
          />
        </label>
      </div>

      <label className="field">
        <span>{t('scan.textTitle')}</span>
        <textarea
          rows={2}
          value={draft.description ?? ''}
          onChange={(event) => setDraft({ ...draft, description: event.target.value || undefined })}
        />
      </label>

      <div className="field-grid">
        <label className="field">
          <span>{t('manual.servings')}</span>
          <input
            type="number"
            min={0.25}
            step={0.25}
            value={draft.servings}
            onChange={(event) => setDraft({ ...draft, servings: Math.max(0.25, parseNumber(event.target.value) ?? 1) })}
          />
        </label>
        <label className="field">
          <span>{t('results.totalWeight')} (g)</span>
          <input
            type="number"
            min={1}
            step={5}
            value={numberInput(draft.portionGrams)}
            onChange={(event) => setDraft({ ...draft, portionGrams: toNumberOrNull(event.target.value) })}
          />
        </label>
      </div>

      <section className="editor-section">
        <h3>{t('editor.ingredients')}</h3>
        {draft.ingredients.length === 0 ? <p className="muted">{t('editor.empty')}</p> : null}
        <ul className="ingredient-list">
          {draft.ingredients.map((ingredient) => (
            <IngredientRow
              key={ingredient.id}
              ingredient={ingredient}
              onChange={(next) => updateIngredient(ingredient.id, next)}
              onRemove={() =>
                setDraft((current) => ({
                  ...current,
                  ingredients: current.ingredients.filter((item) => item.id !== ingredient.id),
                }))
              }
            />
          ))}
        </ul>

        <div className="editor-add">
          <IngredientSearch onSelect={addReference} />
          <div className="custom-add">
            <label className="field">
              <span>{t('manual.custom')}</span>
              <input
                type="text"
                value={customName}
                onChange={(event) => setCustomName(event.target.value)}
                placeholder={t('editor.customName')}
              />
            </label>
            <Button variant="secondary" onClick={addCustom}>
              {t('manual.addCustom')}
            </Button>
          </div>
        </div>
      </section>

      <div className="field-grid">
        <label className="field">
          <span>{t('editor.allergens')}</span>
          <input
            type="text"
            value={allergenText}
            onChange={(event) => setAllergenText(event.target.value)}
            placeholder={t('editor.allergensPlaceholder')}
          />
        </label>
        <label className="field">
          <span>{t('editor.weightHint')}</span>
          <input type="text" value={`${Math.round(totalWeight)} g`} readOnly />
        </label>
      </div>

      <label className="field">
        <span>{t('editor.missingInfo')}</span>
        <textarea rows={3} value={missingText} onChange={(event) => setMissingText(event.target.value)} />
      </label>

      <label className="field">
        <span>{t('library.notes')}</span>
        <textarea
          rows={2}
          value={draft.notes ?? ''}
          onChange={(event) => setDraft({ ...draft, notes: event.target.value || undefined })}
        />
      </label>

      {error ? <p className="form-error">{error}</p> : null}
    </Modal>
  );
}
