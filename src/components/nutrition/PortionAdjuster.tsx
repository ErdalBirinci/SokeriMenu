import { useEffect, useState } from 'react';
import type { Dish } from '../../types';
import { useApp } from '../../context/AppContext';
import { applyPortionGrams, baseWeight, setServings } from '../../engines/portionEngine';
import { parseNumber } from '../../engines/units';

interface Props {
  dish: Dish;
  onChange: (dish: Dish) => void;
}

export function PortionAdjuster({ dish, onChange }: Props) {
  const { t } = useApp();
  const [grams, setGrams] = useState(dish.portionGrams === null ? '' : String(dish.portionGrams));
  const [factor, setFactor] = useState('1');
  const base = baseWeight(dish);

  useEffect(() => {
    setGrams(dish.portionGrams === null ? '' : String(dish.portionGrams));
  }, [dish.id, dish.portionGrams]);

  const applyGrams = () => {
    const value = parseNumber(grams);
    if (value === null) return;
    const result = applyPortionGrams(dish, value);
    onChange(result.dish);
  };

  const applyFactor = (value: number) => {
    if (!base) return;
    const result = applyPortionGrams(dish, base * value);
    onChange(result.dish);
  };

  return (
    <section className="panel portion-panel" aria-labelledby="portion-title">
      <div className="panel-head">
        <div>
          <h2 id="portion-title">{t('results.portion')}</h2>
          <p className="muted">{t('results.portionHint')}</p>
        </div>
        <span className="portion-current">
          {t('results.totalWeight')}: {base === null ? t('common.unavailable') : `${Math.round(base)} g`}
        </span>
      </div>

      <div className="preset-row">
        <button type="button" className="chip-btn" onClick={() => applyFactor(0.5)} disabled={!base}>
          {t('results.half')}
        </button>
        <button type="button" className="chip-btn" onClick={() => applyFactor(1)} disabled={!base}>
          {t('results.standard')}
        </button>
        <button type="button" className="chip-btn" onClick={() => applyFactor(2)} disabled={!base}>
          {t('results.double')}
        </button>
      </div>

      <div className="portion-controls">
        <div className="field">
          <label htmlFor="portion-grams">{t('results.totalWeight')} (g)</label>
          <div className="inline-input">
            <input
              id="portion-grams"
              type="number"
              min={1}
              step={5}
              inputMode="decimal"
              value={grams}
              onChange={(event) => setGrams(event.target.value)}
              disabled={base === null}
            />
            <button type="button" className="btn btn-secondary btn-sm" onClick={applyGrams} disabled={base === null}>
              {t('common.apply')}
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="portion-factor">{t('results.custom')}</label>
          <div className="inline-input">
            <input
              id="portion-factor"
              type="number"
              min={0.1}
              step={0.1}
              inputMode="decimal"
              value={factor}
              onChange={(event) => setFactor(event.target.value)}
            />
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                const value = parseNumber(factor);
                if (value && value > 0) applyFactor(value);
              }}
              disabled={!base}
            >
              {t('common.apply')}
            </button>
          </div>
        </div>

        <div className="field">
          <label htmlFor="servings-input">{t('manual.servings')}</label>
          <input
            id="servings-input"
            type="number"
            min={0.25}
            step={0.25}
            inputMode="decimal"
            value={dish.servings}
            onChange={(event) => {
              const value = parseNumber(event.target.value);
              if (value !== null) onChange(setServings(dish, value));
            }}
          />
        </div>
      </div>
      {base === null ? <p className="hint">{t('editor.portionHelp')}</p> : null}
    </section>
  );
}
