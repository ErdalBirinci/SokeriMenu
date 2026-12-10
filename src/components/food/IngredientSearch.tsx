import { useMemo, useState } from 'react';
import { INGREDIENT_REFERENCE } from '../../data/ingredients';
import { customFoodToReference, loadCustomFoods } from '../../services/food/customFoods';
import type { IngredientReference } from '../../data/ingredients';
import { useApp } from '../../context/AppContext';

interface Props {
  onSelect: (reference: IngredientReference) => void;
  placeholder?: string;
  label?: string;
}

export function IngredientSearch({ onSelect, placeholder, label }: Props) {
  const { t } = useApp();
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    if (value.length < 2) return [];
    const custom = loadCustomFoods().map(customFoodToReference);
    return [...custom, ...INGREDIENT_REFERENCE]
      .filter((item) =>
        [item.name, ...item.aliases].some((name) => name.toLocaleLowerCase().includes(value)),
      )
      .slice(0, 8);
  }, [query]);

  return (
    <div className="ingredient-search">
      <label className="field">
        <span>{label ?? t('manual.searchIngredient')}</span>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder ?? t('manual.searchPlaceholder')}
          autoComplete="off"
        />
      </label>
      {results.length > 0 ? (
        <ul className="search-results" role="list">
          {results.map((reference) => (
            <li key={reference.id}>
              <button
                type="button"
                className="search-result"
                onClick={() => {
                  onSelect(reference);
                  setQuery('');
                }}
              >
                <span className="search-result-name">{reference.name}</span>
                <span className="search-result-meta">
                  {reference.custom ? `${t('reference.custom')} · ` : ''}
                  {reference.per100g.carbohydrate ?? '—'} g {t('results.carbohydrate').toLocaleLowerCase()} /{' '}
                  {t('reference.per100g')}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : query.trim().length >= 2 ? (
        <p className="hint">{t('manual.noResults')}</p>
      ) : null}
    </div>
  );
}
