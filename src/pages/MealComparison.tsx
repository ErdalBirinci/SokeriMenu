import { useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { Range } from '../types';
import { useApp } from '../context/AppContext';
import { analyseDish } from '../engines/analysisEngine';
import { scaleRangeToWeight } from '../engines/nutritionEngine';
import { Modal } from '../components/common/Modal';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { Button } from '../components/common/Button';
import { decodeComparison, encodeComparison, MAX_SHARE_URL } from '../services/compare/share';

type SortKey = 'none' | 'carb' | 'protein' | 'energy' | 'fiber';
type Basis = 'serving' | '100g';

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

/** A range drawn on a shared axis, with the number kept beside it. */
function RangeCell({ range, max, unit }: { range: Range; max: number; unit: string }) {
  if (range.low === null && range.high === null) return <span className="muted">—</span>;
  const low = range.low ?? range.high ?? 0;
  const high = range.high ?? range.low ?? 0;
  return (
    <div className="range-cell">
      <span className="range-value">{cell(range, unit)}</span>
      <span className="range-track" aria-hidden="true">
        <span
          className="range-fill"
          style={{ left: `${(low / max) * 100}%`, width: `${Math.max(2, ((high - low) / max) * 100)}%` }}
        />
      </span>
    </div>
  );
}

export function MealComparison() {
  const { t, settings, comparisonDishes, addToComparison, removeFromComparison, clearComparison, savedDishes, currentDish, notify } =
    useApp();
  const [sort, setSort] = useState<SortKey>('none');
  const [basis, setBasis] = useState<Basis>('serving');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState('');
  const location = useLocation();
  const shared = useMemo(
    () => decodeComparison(new URLSearchParams(location.search).get('share')),
    [location.search],
  );

  const rows = useMemo(() => {
    const items = comparisonDishes.map((dish) => {
      const result = analyseDish(dish, { carbDisplay: settings.carbDisplay });
      const gramsPerServing =
        dish.portionGrams === null ? null : dish.portionGrams / Math.max(1, dish.servings);
      const pick = (range: Range): Range => {
        if (basis === 'serving') return range;
        return gramsPerServing === null ? { low: null, high: null } : scaleRangeToWeight(range, gramsPerServing);
      };
      return {
        dish,
        result,
        view: {
          carb: pick(result.perServingRanges.carbohydrate),
          protein: pick(result.perServingRanges.protein),
          fat: pick(result.perServingRanges.fat),
          fiber: pick(result.perServingRanges.fiber),
          energy: pick(result.perServingRanges.energy),
        },
      };
    });
    if (sort === 'none') return items;
    const key = sort;
    const copy = [...items];
    copy.sort((a, b) => {
      const av = a.view[key].low ?? a.view[key].high ?? Number.POSITIVE_INFINITY;
      const bv = b.view[key].low ?? b.view[key].high ?? Number.POSITIVE_INFINITY;
      return key === 'protein' || key === 'fiber' ? bv - av : av - bv;
    });
    return copy;
  }, [comparisonDishes, settings.carbDisplay, sort, basis]);

  const available = savedDishes.filter(
    (entry) => !comparisonDishes.some((dish) => dish.id === entry.dish.id),
  );
  const pickerMatches = available.filter((entry) => {
    const query = pickerQuery.trim().toLocaleLowerCase();
    if (!query) return true;
    return `${entry.dish.name} ${entry.dish.restaurant ?? ''}`.toLocaleLowerCase().includes(query);
  });

  const maxima = useMemo(() => {
    const max = (key: 'carb' | 'protein' | 'fat' | 'fiber' | 'energy') =>
      Math.max(1, ...rows.map(({ view }) => view[key].high ?? view[key].low ?? 0));
    return { carb: max('carb'), protein: max('protein'), fat: max('fat'), fiber: max('fiber'), energy: max('energy') };
  }, [rows]);

  const copyShare = async () => {
    const token = encodeComparison({
      basis: 'serving',
      dishes: rows.map(({ dish, result }) => ({
        name: dish.name,
        low: result.perServingRanges.carbohydrate.low,
        high: result.perServingRanges.carbohydrate.high,
        confidence: result.confidence,
      })),
    });
    const url = `${window.location.origin}${window.location.pathname}#/compare?share=${token}`;
    if (url.length > MAX_SHARE_URL) {
      notify(t('compare.shareTooLong'), 'error');
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      notify(t('compare.shareCopied'), 'success');
    } catch {
      notify(t('compare.shareFailed'), 'error');
    }
  };

  if (shared) {
    return (
      <div className="page stack-lg">
        <header className="page-head">
          <p className="eyebrow">{t('nav.compare')}</p>
          <h1>{t('compare.sharedTitle')}</h1>
        </header>
        <div className="panel share-banner">
          <p>{t('compare.sharedBanner')}</p>
          <Link to="/compare">{t('compare.sharedOpen')}</Link>
        </div>
        <section className="panel compare-panel">
          <div className="table-scroll" role="region" tabIndex={0} aria-label={t('compare.tableLabel')}>
            <table className="compare-table">
              <thead>
                <tr>
                  <th scope="col">{t('compare.pick')}</th>
                  <th scope="col">{t('compare.carb')}</th>
                  <th scope="col">{t('confidence.label')}</th>
                </tr>
              </thead>
              <tbody>
                {shared.dishes.map((dish) => (
                  <tr key={`${dish.name}-${dish.low}-${dish.high}`}>
                    <th scope="row">{dish.name}</th>
                    <td>{cell({ low: dish.low, high: dish.high }, 'g')}</td>
                    <td>
                      <ConfidenceBadge confidence={dish.confidence} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="compare-note">{shared.basis === '100g' ? t('compare.basisNote') : t('compare.note')}</p>
          <p className="compare-note">{t('compare.sharedNote')}</p>
        </section>
      </div>
    );
  }

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.compare')}</p>
        <h1>{t('compare.title')}</h1>
        <p className="lead">{t('compare.subtitle')}</p>
      </header>

      <div className="compare-toolbar">
        <div className="compare-fields">
          <div className="field">
            <label htmlFor="compare-basis">{t('compare.basis')}</label>
            <select id="compare-basis" value={basis} onChange={(event) => setBasis(event.target.value as Basis)}>
              <option value="serving">{t('compare.basisServing')}</option>
              <option value="100g">{t('compare.basis100g')}</option>
            </select>
          </div>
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
            <Button variant="secondary" onClick={() => void copyShare()}>
              {t('compare.share')}
            </Button>
          ) : null}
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
          <div className="table-scroll" role="region" tabIndex={0} aria-label={t('compare.tableLabel')}>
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
                  {rows.map(({ dish, view }) => (
                    <td key={dish.id}>
                      <RangeCell range={view.carb} max={maxima.carb} unit="g" />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.protein')}</th>
                  {rows.map(({ dish, view }) => (
                    <td key={dish.id}>
                      <RangeCell range={view.protein} max={maxima.protein} unit="g" />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.fat')}</th>
                  {rows.map(({ dish, view }) => (
                    <td key={dish.id}>
                      <RangeCell range={view.fat} max={maxima.fat} unit="g" />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.fiber')}</th>
                  {rows.map(({ dish, view }) => (
                    <td key={dish.id}>
                      <RangeCell range={view.fiber} max={maxima.fiber} unit="g" />
                    </td>
                  ))}
                </tr>
                <tr>
                  <th scope="row">{t('results.energy')}</th>
                  {rows.map(({ dish, view }) => (
                    <td key={dish.id}>
                      <RangeCell range={view.energy} max={maxima.energy} unit="kcal" />
                    </td>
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
          <div className="compare-cards">
            {rows.map(({ dish, result, view }) => (
              <article key={dish.id} className="compare-card">
                <header>
                  <h3>{dish.name}</h3>
                  {dish.restaurant ? <p className="muted">{dish.restaurant}</p> : null}
                  <ConfidenceBadge confidence={result.confidence} />
                </header>
                <dl>
                  <div>
                    <dt>{t('compare.carb')}</dt>
                    <dd><RangeCell range={view.carb} max={maxima.carb} unit="g" /></dd>
                  </div>
                  <div>
                    <dt>{t('results.protein')}</dt>
                    <dd><RangeCell range={view.protein} max={maxima.protein} unit="g" /></dd>
                  </div>
                  <div>
                    <dt>{t('results.fat')}</dt>
                    <dd><RangeCell range={view.fat} max={maxima.fat} unit="g" /></dd>
                  </div>
                  <div>
                    <dt>{t('results.fiber')}</dt>
                    <dd><RangeCell range={view.fiber} max={maxima.fiber} unit="g" /></dd>
                  </div>
                  <div>
                    <dt>{t('results.energy')}</dt>
                    <dd><RangeCell range={view.energy} max={maxima.energy} unit="kcal" /></dd>
                  </div>
                </dl>
                <button type="button" className="link-btn" onClick={() => removeFromComparison(dish.id)}>
                  {t('compare.remove')}
                </button>
              </article>
            ))}
          </div>
          <p className="compare-note">{basis === '100g' ? t('compare.basisNote') : t('compare.note')}</p>
        </section>
      )}

      <Modal open={pickerOpen} title={t('compare.fromLibrary')} onClose={() => setPickerOpen(false)}>
        {available.length === 0 ? (
          <p className="muted">{t('library.empty')}</p>
        ) : (
          <>
            <label className="field">
              <span>{t('library.search')}</span>
              <input
                type="search"
                value={pickerQuery}
                onChange={(event) => setPickerQuery(event.target.value)}
                placeholder={t('library.search')}
              />
            </label>
            {pickerMatches.length === 0 ? <p className="muted">{t('library.noResults')}</p> : null}
            <ul className="mini-list">
              {pickerMatches.map((entry) => (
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
          </>
        )}
      </Modal>
    </div>
  );
}

