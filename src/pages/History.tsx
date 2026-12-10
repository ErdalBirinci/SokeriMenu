import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { Button } from '../components/common/Button';
import { deleteRecord } from '../services/storage/db';
import { formatDateTime } from '../utils/id';

export function History() {
  const { t, locale, history, setCurrentDish, clearHistoryData, refresh, notify } = useApp();
  const navigate = useNavigate();

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.history')}</p>
        <h1>{t('history.title')}</h1>
        <p className="lead">{t('history.subtitle')}</p>
      </header>

      {history.length === 0 ? (
        <div className="empty-state">
          <p>{t('history.empty')}</p>
          <div className="result-actions">
            <Button variant="primary" onClick={() => navigate('/scan')}>
              {t('nav.scan')}
            </Button>
            <Button variant="secondary" onClick={() => navigate('/manual')}>
              {t('nav.manual')}
            </Button>
          </div>
        </div>
      ) : (
        <>
          <div className="history-head">
            <span className="muted">{history.length}</span>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                if (window.confirm(t('history.clearConfirm'))) void clearHistoryData();
              }}
            >
              {t('history.clear')}
            </Button>
          </div>
          <ul className="history-list">
            {history.map((entry) => (
              <li key={entry.id} className="history-row">
                <div className="history-main">
                  <div>
                    <h2>{entry.dish.name}</h2>
                    <p className="saved-meta">
                      {entry.dish.restaurant ? <span>{entry.dish.restaurant}</span> : null}
                      <span>{formatDateTime(entry.createdAt, locale)}</span>
                      <ConfidenceBadge confidence={entry.result.confidence} />
                      <span className="tag">{t(`results.method.${entry.result.method}`)}</span>
                    </p>
                  </div>
                  <div className="saved-value">
                    <span className="saved-carbs">
                      {entry.result.carbsPerServingLow !== null && entry.result.carbsPerServingHigh !== null
                        ? `${entry.result.carbsPerServingLow}–${entry.result.carbsPerServingHigh} g`
                        : '—'}
                    </span>
                    <span className="muted">{t('results.perServing')}</span>
                  </div>
                </div>
                <div className="history-actions">
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      setCurrentDish(entry.dish);
                      navigate('/results');
                    }}
                  >
                    {t('history.view')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      await deleteRecord('history', entry.id);
                      await refresh();
                      notify(t('common.done'), 'info');
                    }}
                  >
                    {t('common.delete')}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
