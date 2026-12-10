import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { AnalysisResult, Range } from '../types';
import { useApp } from '../context/AppContext';
import { analyseDish } from '../engines/analysisEngine';
import { Modal } from '../components/common/Modal';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { Button } from '../components/common/Button';

type SortKey = 'none' | 'carb' | 'protein' | 'energy' | 'fiber';

const SORTS: Array<{ key: SortKey; label: 'compare.sortNone' | 'compare.sortCarb' | 'compare.sortProtein' | 'compare.sortEnergy' | 'compare.sortFiber' }> = [
  { key: 'none', label: 'compare.sortNone' },
  { key: 'carb', label: 'compare.sortCarb' },
  { key: 'protein', label: 'compare.sortProtein' },
  { key: 'energy', label: 'compare.sortEnergy' },
  { key: 'fiber', label: 'compare.sortFiber' },
];

function cell(range: Range, unit: string): string {
  if (range.low === null && range.high === null) return '—';
  if (range.low === null || range.high === null) return `${range.low ?? range.high} ${unit}`;
  return `${range.low}–${range.high} ${unit}`;
}

function metric(result: AnalysisResult, key: SortKey): number {
  const range =
    key === 'carb'
      ? result.perServingRanges.carbohydrate
      : key === 'protein'
        ? result.perServingRanges.protein
        : key === 'energy'
          ? result.perServingRanges.energy
          : result.perServingRanges.fiber;
  return range.low ?? range.high ?? Number.POSITIVE_INFINITY;
}

export function MealComparison() {
  const { t, settings, comparisonDishes, addToComparison, removeFromComparison, clearComparison, savedDishes, currentDish, notify } =
    useApp();
  const [sort, setSort] = useState<SortKey>('none');
  const [pickerOpen, setPickerOpen] = useState(false);

  const rows = useMemo(() => {
    const items = comparisonDishes.map((dish) => ({
      dish,
      result: analyseDish(dish, { carbDisplay: settings.carbDisplay }),
    }));
    if (sort === 'none') return items;
    const copy = [...items];
    copy.sort((a, b) => {
      const av = metric(a.result, sort);
      const bv = metric(b.result, sort);
      return sort === 'protein' || sort === 'fiber' ? bv - av : av - bv;
    });
    return copy;
  }, [comparisonDishes, settings.carbDisplay, sort]);

  const available = savedDishes.filter(
    (entry) => !comparisonDishes.some((dish) => dish.id === entry.dish.id),
  );

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.compare')}</p>
        <h1>{t('compare.title')}</h1>
        <p className="lead">{t('compare.subtitle')}</p>
      </header>

      <div className="compare-toolbar">
        <div className="field">
          <label htmlFor="compare-sort">{t('compare.filter')}</label>
          <select id="compare-sort" value={sort} onChange={(event) => setSort(event.target.value as SortKey)}>
            {SORTS.map((item) => (
              <option key={item.key} value={item.key}>
                {t(item.label)}
              </option>
            ))}
          </select>
        </div>
        <div className="compare-toolbar-actions">
          <Button
            variant="secondary"
            onClick={() => {
              if (!currentDish) {
                notify(t('compare.noCurrent'), 'info');
                return;
              }
              if (addToComparison(currentDish.id)) notify(t('results.added'), 'success');
              else notify(t('results.compareFull'), 'error');
            }}
          >
            {t('compare.fromAnalysis')}
          </Button>
          <Button variant="primary" onClick={() => setPickerOpen(true)}>
            {t('compare.fromLibrary')}
          </Button>
          {rows.length > 0 ? (
            <Button variant="ghost" onClick={clearComparison}>
              {t('common.reset')}
            </Button>
          ) : null}
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="empty-state">
          <p>{t('compare.empty')}</p>
          <div className="result-actions">
            <Link to="/library" className="btn btn-secondary btn-md">
              {t('nav.library')}
            </Link>
            <Link to="/scan" className="btn btn-primary btn-md">
              {t('nav.scan')}
            </Link>
          </div>
        </div>
      ) : (
        <section className="panel compare-panel">
          <div className="table-scroll">
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">{t('compare.pick')}</th>
                  {rows.map(({ dish }) => (
                    <th key={dish.id} scope="col">
                      <span className="compare-dish">{dish.name}</span>
                      <span className="muted">{dish.restaurant ?? ''}</span>
                      <button type="button" className="link-btn" onClick={() => removeFromComparison(dish.id)}>
                        {t('compare.remove')}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <th scope="row">{t('compare.carb')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>{cell(result.perServingRanges.carbohydrate, 'g')}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.protein')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>{cell(result.perServingRanges.protein, 'g')}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.fat')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>{cell(result.perServingRanges.fat, 'g')}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.fiber')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>{cell(result.perServingRanges.fiber, 'g')}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.energy')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>{cell(result.perServingRanges.energy, 'kcal')}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('compare.portion')}</th>
                  {rows.map(({ dish }) => (
                    <td key={dish.id}>{dish.portionGrams === null ? '—' : `${Math.round(dish.portionGrams)} g`}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('confidence.label')}</th>
                  {rows.map(({ dish, result }) => (
                    <td key={dish.id}>
                      <ConfidenceBadge confidence={result.confidence} />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('compare.ingredients')}</th>
                  {rows.map(({ dish }) => (
                    <td key={dish.id}>{dish.ingredients.map((item) => item.name).join(', ') || '—'}</td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('compare.missing')}</th>
                  {rows.map(({ dish }) => (
                    <td key={dish.id}>{dish.missingInformation[0] ?? '—'}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="compare-note">{t('compare.note')}</p>
        </section>
      )}

      <Modal open={pickerOpen} title={t('compare.fromLibrary')} onClose={() => setPickerOpen(false)}>
        {available.length === 0 ? (
          <p className="muted">{t('library.empty')}</p>
        ) : (
          <ul className="mini-list">
            {available.map((entry) => (
              <li key={entry.id}>
                <div className="mini-item mini-item-button">
                  <span>
                    <strong>{entry.dish.name}</strong>
                    <span className="muted"> {entry.dish.restaurant ?? ''}</span>
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (addToComparison(entry.dish.id)) {
                        notify(t('results.added'), 'success');
                        setPickerOpen(false);
                      } else {
                        notify(t('results.compareFull'), 'error');
                      }
                    }}
                  >
                    {t('common.add')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Modal>
    </div>
  );
}

