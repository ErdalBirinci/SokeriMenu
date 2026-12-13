import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import type { Dish } from '../../types';
import { useApp } from '../../context/AppContext';
import { analyseDish } from '../../engines/analysisEngine';
import { displayCarbohydrate, roundTo, totalsForWeight } from '../../engines/nutritionEngine';
import { formatWeight } from '../../engines/units';
import { CarbEstimateCard } from '../common/CarbEstimateCard';
import { ConfidenceBadge } from '../common/ConfidenceBadge';
import { PortionAdjuster } from '../nutrition/PortionAdjuster';
import { NutrientTable } from '../nutrition/NutrientTable';
import { Button } from '../common/Button';
import { downloadFile } from '../../services/storage/repository';

interface Props {
  dish: Dish;
  onDishChange?: (dish: Dish) => void;
  onEdit?: () => void;
}

function carbForIngredient(
  ingredient: Dish['ingredients'][number],
  basis: 'total' | 'available',
): string {
  if (ingredient.per100g && ingredient.grams !== null) {
    const totals = totalsForWeight(ingredient.per100g, ingredient.grams);
    if (!totals) return '—';
    const value = displayCarbohydrate(totals, basis).value;
    return value === null ? '—' : `${roundTo(value, 0)} g`;
  }
  if (ingredient.estimate) {
    const range = ingredient.estimate.carbohydrate;
    if (range.low === null && range.high === null) return '—';
    return `${range.low ?? '—'}–${range.high ?? '—'} g`;
  }
  return '—';
}

export function AnalysisView({ dish, onDishChange, onEdit }: Props) {
  const { t, settings, saveToLibrary, addToComparison, notify } = useApp();
  const analysis = useMemo(() => analyseDish(dish, { carbDisplay: settings.carbDisplay }), [dish, settings.carbDisplay]);

  const sourceLabel =
    dish.source === 'menu' ? t('nav.scan') : dish.source === 'photo' ? t('nav.photo') : t('nav.manual');
  const isDemo = dish.notes?.startsWith('Demonstration');

  const handleSave = async () => {
    const saved = await saveToLibrary(dish);
    if (saved) notify(t('results.saved'), 'success');
  };

  const handleCompare = () => {
    if (addToComparison(dish.id)) notify(t('results.added'), 'success');
    else notify(t('results.compareFull'), 'error');
  };

  const handleExport = () => {
    const slug = dish.name.toLocaleLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'dish';
    downloadFile(
      JSON.stringify({ app: 'SokeriMenu', exportedAt: new Date().toISOString(), dish }, null, 2),
      `${slug}.json`,
      'application/json',
    );
  };

  return (
    <div className="analysis-view">
      <header className="analysis-head">
        <div>
          <p className="eyebrow">{t('results.title')}</p>
          <h1>{dish.name}</h1>
          <p className="analysis-meta">
            <span className="tag">{sourceLabel}</span>
            {dish.restaurant ? <span>{dish.restaurant}</span> : null}
            {dish.portionGrams !== null ? <span>{formatWeight(dish.portionGrams, settings.units)}</span> : null}
            <ConfidenceBadge confidence={analysis.confidence} showLabel />
            {isDemo ? <span className="tag tag-demo">{t('common.demo')}</span> : null}
          </p>
          {dish.description ? <p className="analysis-description">{dish.description}</p> : null}
        </div>
        <div className="analysis-actions">
          {onEdit ? (
            <Button variant="secondary" onClick={onEdit}>
              {t('results.edit')}
            </Button>
          ) : null}
          <Button variant="ghost" onClick={() => window.print()}>
            {t('results.print')}
          </Button>
        </div>
      </header>

      <div className="result-grid">
        <CarbEstimateCard analysis={analysis} />
        <div className="result-side">
          <NutrientTable analysis={analysis} />
          {analysis.exactTotal ? (
            <p className="coverage">
              {t('results.coverage')}: <strong>{Math.round(analysis.coverage * 100)}%</strong>
            </p>
          ) : null}
        </div>
      </div>

      {(analysis.warnings.length > 0 || dish.missingInformation.length > 0) && (
        <section className="notice-grid">
          {dish.missingInformation.length > 0 ? (
            <div className="notice notice-warn">
              <h2>{t('results.missing')}</h2>
              <ul>
                {dish.missingInformation.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
              {onEdit ? (
                <Button variant="secondary" size="sm" onClick={onEdit}>
                  {t('results.fillMissing')}
                </Button>
              ) : null}
            </div>
          ) : null}
          {analysis.warnings.length > 0 ? (
            <div className="notice">
              <h2>{t('results.warnings')}</h2>
              <ul>
                {analysis.warnings.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      )}

      {onDishChange ? <PortionAdjuster dish={dish} onChange={onDishChange} /> : null}

      <section className="panel">
        <div className="panel-head">
          <h2>{t('results.ingredients')}</h2>
          <span className="muted">
            {dish.ingredients.length} · {t(`results.method.${analysis.method}`)}
          </span>
        </div>
        {dish.ingredients.length === 0 ? (
          <p className="muted">{t('editor.empty')}</p>
        ) : (
          <div
            className="table-scroll"
            role="region"
            tabIndex={0}
            aria-label={t('results.tableLabel')}
          >
            <table className="ingredient-table">
              <thead>
                <tr>
                  <th scope="col">{t('manual.ingredients')}</th>
                  <th scope="col">{t('editor.grams')}</th>
                  <th scope="col">{t('results.carbohydrate')}</th>
                  <th scope="col">{t('results.source')}</th>
                </tr>
              </thead>
              <tbody>
                {dish.ingredients.map((ingredient) => (
                  <tr key={ingredient.id}>
                    <td>
                      <span className="ingredient-name">{ingredient.name}</span>
                      {ingredient.possible ? <span className="tag tag-possible">{t('editor.possible')}</span> : null}
                      {ingredient.sourceRef?.name ? (
                        <span className="ingredient-source">{ingredient.sourceRef.name}</span>
                      ) : null}
                    </td>
                    <td>{ingredient.grams === null ? <span className="muted">{t('results.weightUnknown')}</span> : `${ingredient.grams} g`}</td>
                    <td>{carbForIngredient(ingredient, settings.carbDisplay)}</td>
                    <td className="muted">
                      {ingredient.source === 'database'
                        ? t('results.sourceDatabase')
                        : ingredient.source === 'ai'
                          ? t('results.sourceAi')
                          : ingredient.source === 'user'
                            ? t('results.sourceUser')
                            : t('results.sourceUnknown')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {analysis.assumptions.length > 0 ? (
        <section className="panel">
          <h2>{t('results.assumptions')}</h2>
          <ul className="plain-list">
            {analysis.assumptions.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      ) : null}

      {dish.notes ? (
        <section className="panel">
          <h2>{dish.source === 'photo' ? t('photo.assumptions') : t('library.notes')}</h2>
          <p className="notes-text">{dish.notes}</p>
        </section>
      ) : null}

      <div className="result-actions result-actions--sticky">
        <Button variant="primary" onClick={handleSave}>
          {t('results.save')}
        </Button>
        <Button variant="secondary" onClick={handleCompare}>
          {t('results.compare')}
        </Button>
        <Link to="/assistant" className="btn btn-ghost btn-md">
          {t('assistant.title')}
        </Link>
        <Button variant="ghost" onClick={handleExport}>
          {t('library.exportJson')}
        </Button>
      </div>
      <p className="fine-print">{t('disclaimer.short')}</p>
    </div>
  );
}
