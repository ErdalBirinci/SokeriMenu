import { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { analyseDish } from '../engines/analysisEngine';
import { plural } from '../i18n';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { Button } from '../components/common/Button';
import {
  buildFullExportBundle,
  downloadFile,
  importBundle,
  saveDish,
  toCsv,
} from '../services/storage/repository';
import { formatDate } from '../utils/id';
import { duplicateDish } from '../services/nutrition/dishBuilder';
import { markBackupExported } from '../services/storage/backupReminder';

export function Favorites() {
  const {
    t,
    locale,
    settings,
    savedDishes,
    history,
    setCurrentDish,
    toggleFavorite,
    deleteSavedDish,
    updateSavedDish,
    refresh,
    notify,
  } = useApp();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(() => {
    const value = query.trim().toLocaleLowerCase();
    if (!value) return savedDishes;
    return savedDishes.filter((entry) =>
      [entry.dish.name, entry.dish.restaurant ?? '', entry.tags.join(' '), entry.userNotes]
        .join(' ')
        .toLocaleLowerCase()
        .includes(value),
    );
  }, [query, savedDishes]);

  const openEntry = (dishId: string) => {
    const entry = savedDishes.find((item) => item.dish.id === dishId);
    if (!entry) return;
    setCurrentDish(entry.dish);
    navigate('/results');
  };

  const reuseEntry = (dishId: string) => {
    const entry = savedDishes.find((item) => item.dish.id === dishId);
    if (!entry) return;
    setCurrentDish(duplicateDish(entry.dish));
    notify(t('library.reused'), 'info');
    navigate('/results');
  };

  const exportJson = async () => {
    const bundle = await buildFullExportBundle(savedDishes, history, settings);
    downloadFile(JSON.stringify(bundle, null, 2), 'sokerimenu-backup.json', 'application/json');
    markBackupExported();
  };

  const exportCsv = () => {
    downloadFile(toCsv(savedDishes), 'sokerimenu-dishes.csv', 'text/csv');
  };

  const importFile = async (file: File) => {
    try {
      const text = await file.text();
      const data: unknown = JSON.parse(text);
      const result = await importBundle(data);
      await refresh();
      const counts = {
        dishes: result.dishes,
        history: result.history,
        menus: result.menus,
        outcomes: result.outcomes,
      };
      notify(
        result.failed > 0
          ? t('library.importPartial', { ...counts, failed: result.failed })
          : t('library.imported', counts),
        result.failed > 0 ? 'error' : 'success',
      );
    } catch {
      notify(t('library.importError'), 'error');
    }
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.library')}</p>
        <h1>{t('library.title')}</h1>
        <p className="lead">{t('library.subtitle')}</p>
      </header>

      <div className="library-toolbar">
        <label className="field">
          <span>{t('library.search')}</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
        </label>
        <div className="library-actions">
          <Button variant="secondary" size="sm" onClick={exportJson}>
            {t('library.exportJson')}
          </Button>
          <Button variant="secondary" size="sm" onClick={exportCsv}>
            {t('library.exportCsv')}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => fileRef.current?.click()}>
            {t('library.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            aria-label={t('library.import')}
            className="visually-hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
              event.target.value = '';
            }}
          />
        </div>
      </div>

      <p className="muted">{plural(t, 'library.count', filtered.length)}</p>

      {savedDishes.length === 0 ? (
        <div className="empty-state">
          <p>{t('library.empty')}</p>
          <div className="result-actions">
            <button type="button" className="btn btn-primary btn-md" onClick={() => navigate('/manual')}>
              {t('nav.manual')}
            </button>
            <button type="button" className="btn btn-secondary btn-md" onClick={() => navigate('/scan')}>
              {t('nav.scan')}
            </button>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <p className="muted">{t('library.noResults')}</p>
      ) : (
        <ul className="saved-list">
          {filtered.map((entry) => {
            const analysis = analyseDish(entry.dish, { carbDisplay: settings.carbDisplay });
            const carbs = analysis.perServingRanges.carbohydrate;
            const isOpen = expanded === entry.id;
            return (
              <li key={entry.id} className="saved-card">
                <div className="saved-main">
                  <div>
                    <h2>{entry.dish.name}</h2>
                    <p className="saved-meta">
                      {entry.dish.restaurant ? <span>{entry.dish.restaurant}</span> : null}
                      <span>{formatDate(entry.savedAt, locale)}</span>
                      <ConfidenceBadge confidence={analysis.confidence} />
                      <span className="tag">{entry.sourceLabel}</span>
                    </p>
                  </div>
                  <div className="saved-value">
                    <span className="saved-carbs">
                      {carbs.low !== null && carbs.high !== null ? `${carbs.low}–${carbs.high} g` : '—'}
                    </span>
                    <span className="muted">{t('results.perServing')}</span>
                  </div>
                </div>

                <div className="saved-actions">
                  <Button variant="primary" size="sm" onClick={() => openEntry(entry.dish.id)}>
                    {t('library.open')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => reuseEntry(entry.dish.id)}>
                    {t('library.useAgain')}
                  </Button>
                  <Button variant="secondary" size="sm" onClick={() => void toggleFavorite(entry.id)}>
                    {entry.favorite ? `★ ${t('library.favorite')}` : `☆ ${t('library.favorite')}`}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setExpanded(isOpen ? null : entry.id);
                      setNotes(entry.userNotes);
                      setTags(entry.tags.join(', '));
                    }}
                  >
                    {t('library.notes')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const restore = entry;
                      void (async () => {
                        await deleteSavedDish(entry.id);
                        notify(t('library.deleted', { name: entry.dish.name }), 'info', {
                          label: t('common.undo'),
                          onClick: () => {
                            void saveDish(restore).then(async (ok) => {
                              if (!ok) {
                                notify(t('error.storage'), 'error');
                                return;
                              }
                              await refresh();
                              notify(t('library.restored'), 'success');
                            });
                          },
                        });
                      })();
                    }}
                  >
                    {t('library.delete')}
                  </Button>
                </div>

                {entry.dish.ingredients.length > 0 ? (
                  <p className="saved-ingredients">
                    {entry.dish.ingredients.map((item) => item.name).join(' · ')}
                  </p>
                ) : null}

                {isOpen ? (
                  <div className="saved-edit">
                    <label className="field">
                      <span>{t('library.notes')}</span>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(event) => setNotes(event.target.value)}
                        placeholder={t('library.notesPlaceholder')}
                      />
                    </label>
                    <label className="field">
                      <span>{t('library.tags')}</span>
                      <input
                        type="text"
                        value={tags}
                        onChange={(event) => setTags(event.target.value)}
                        placeholder="pizza, lunch"
                      />
                    </label>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => {
                        void (async () => {
                          const ok = await updateSavedDish(entry.id, {
                            userNotes: notes,
                            tags: tags
                              .split(',')
                              .map((tag) => tag.trim())
                              .filter(Boolean),
                          });
                          if (ok) notify(t('results.saved'), 'success');
                          setExpanded(null);
                        })();
                      }}
                    >
                      {t('common.save')}
                    </Button>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
