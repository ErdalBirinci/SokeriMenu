import type { Confidence } from '../../types';
import { useApp } from '../../context/AppContext';

const NOTES: Record<Confidence, 'confidence.highNote' | 'confidence.mediumNote' | 'confidence.lowNote'> = {
  high: 'confidence.highNote',
  medium: 'confidence.mediumNote',
  low: 'confidence.lowNote',
};

export function ConfidenceBadge({ confidence, showLabel = false }: { confidence: Confidence; showLabel?: boolean }) {
  const { t } = useApp();
  return (
    <span className={`confidence confidence-${confidence}`} title={t(NOTES[confidence])}>
      <span className="confidence-dot" aria-hidden="true" />
      {showLabel ? `${t('confidence.label')}: ` : ''}
      {t(`confidence.${confidence}`)}
    </span>
  );
}
