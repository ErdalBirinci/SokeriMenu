import type { AnalysisResult, Range } from '../../types';
import { useApp } from '../../context/AppContext';

const ROWS = [
  { key: 'carbohydrate', label: 'results.carbohydrate', unit: 'g' },
  { key: 'protein', label: 'results.protein', unit: 'g' },
  { key: 'fat', label: 'results.fat', unit: 'g' },
  { key: 'fiber', label: 'results.fiber', unit: 'g' },
  { key: 'energy', label: 'results.energy', unit: 'kcal' },
] as const;

function show(range: Range, unit: string): string {
  if (range.low === null && range.high === null) return '—';
  if (range.low === null || range.high === null) return `${range.low ?? range.high} ${unit}`;
  if (range.low === range.high) return `${range.low} ${unit}`;
  return `${range.low}–${range.high} ${unit}`;
}

export function NutrientTable({ analysis }: { analysis: AnalysisResult }) {
  const { t } = useApp();
  // Estimated ranges are requested as total carbohydrate, so show that convention
  // when no weighed reference values exist. Never claim a convention we did not use.
  const basis =
    analysis.exactTotal?.carbBasis ??
    (analysis.method === 'estimated' || analysis.method === 'mixed' ? 'total' : null);
  const basisLabel =
    basis === 'available' ? t('settings.available') : basis === 'total' ? t('settings.total') : t('common.unavailable');

  return (
    <div className="nutrient-block">
      <table className="nutrient-table">
        <caption className="visually-hidden">{t('results.nutrients')}</caption>
        <thead>
          <tr>
            <th scope="col">{t('results.nutrients')}</th>
            <th scope="col">{t('results.perServingLabel')}</th>
            <th scope="col">{t('results.totalLabel')}</th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.key}>
              <th scope="row">{t(row.label)}</th>
              <td>{show(analysis.perServingRanges[row.key], row.unit)}</td>
              <td>{show(analysis.totalRanges[row.key], row.unit)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="table-note">
        {t('results.basis')}: {basisLabel}. {t('results.scalingNote')}
      </p>
    </div>
  );
}
