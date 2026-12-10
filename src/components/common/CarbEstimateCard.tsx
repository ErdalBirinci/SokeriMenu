import type { AnalysisResult } from '../../types';
import { useApp } from '../../context/AppContext';
import { ConfidenceBadge } from './ConfidenceBadge';

interface Props {
  analysis: AnalysisResult;
  perServing?: boolean;
  compact?: boolean;
}

/**
 * The signature carbohydrate element: range first, confidence second, source third.
 * It never shows a single value as if it were measured.
 */
export function CarbEstimateCard({ analysis, perServing = true, compact = false }: Props) {
  const { t } = useApp();
  const range = perServing ? analysis.perServingRanges.carbohydrate : analysis.totalRanges.carbohydrate;
  const hasRange = range.low !== null || range.high !== null;
  const label = perServing ? t('results.perServing') : t('results.wholeDish');

  return (
    <section className={`carb-card${compact ? ' carb-card-compact' : ''}`} aria-label={t('results.carbs')}>
      <div className="carb-head">
        <span className="eyebrow">{t('results.carbs')}</span>
        <ConfidenceBadge confidence={analysis.confidence} />
      </div>
      {hasRange ? (
        <p className="carb-value">
          {range.low !== null && range.high !== null ? (
            <>
              <span>{range.low}</span>
              <span className="carb-dash">–</span>
              <span>{range.high}</span>
            </>
          ) : (
            <span>{range.low ?? range.high}</span>
          )}
          <span className="carb-unit">g</span>
        </p>
      ) : (
        <p className="carb-insufficient">{t('results.insufficientTitle')}</p>
      )}
      <div className="carb-foot">
        <span>{label}</span>
        <span className="carb-dot" aria-hidden="true">
          ·
        </span>
        <span>{t(`results.method.${analysis.method}`)}</span>
      </div>
      <p className="carb-note">
        {analysis.method === 'estimated'
          ? t('results.aiBanner')
          : analysis.method === 'calculated'
            ? t('results.calcBanner')
            : t('disclaimer.short')}
      </p>
    </section>
  );
}
