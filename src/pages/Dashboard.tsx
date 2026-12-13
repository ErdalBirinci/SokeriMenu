import { useMemo } from 'react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Dish } from '../types';
import { useApp } from '../context/AppContext';
import { CarbEstimateCard } from '../components/common/CarbEstimateCard';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { createDemoDishes } from '../data/demo';
import { analyseDish } from '../engines/analysisEngine';
import { formatDate } from '../utils/id';
import { getReference, QUICK_REFERENCE_IDS } from '../data/ingredients';

export function Dashboard() {
  const { t, history, savedDishes, settings, locale, saveToLibrary, setCurrentDish, notify } = useApp();
  const [demoLoaded, setDemoLoaded] = useState(false);

  const favorites = savedDishes.filter((entry) => entry.favorite).slice(0, 3);
  const recent = history.slice(0, 4);
  const restaurants = useMemo(() => {
    const names = new Set<string>();
    for (const entry of savedDishes) if (entry.dish.restaurant) names.add(entry.dish.restaurant);
    for (const entry of history) if (entry.dish.restaurant) names.add(entry.dish.restaurant);
    return [...names].slice(0, 6);
  }, [savedDishes, history]);

  const reference = QUICK_REFERENCE_IDS.map((id) => getReference(id)).filter((item) => item !== undefined);
  const latest = history[0] ? analyseDish(history[0].dish, { carbDisplay: settings.carbDisplay }) : null;

  const loadDemo = async () => {
    const loaded: Dish[] = [];
    for (const dish of createDemoDishes()) {
      const existing = savedDishes.find(
        (entry) => entry.dish.name === dish.name && entry.dish.notes?.startsWith('Demonstration'),
      );
      if (existing) {
        loaded.push(existing.dish);
        continue;
      }
      const saved = await saveToLibrary(dish);
      loaded.push(saved?.dish ?? dish);
    }
    const burger = loaded.find((dish) => dish.name === 'Homemade burger') ?? loaded.at(-1) ?? null;
    setCurrentDish(burger);
    notify(t('dashboard.demoLoaded'), 'success');
    setDemoLoaded(true);
  };

  return (
    <div className="stack-lg">
      <section className="hero">
        <div className="hero-copy">
          <p className="eyebrow">{t('app.brand')}</p>
          <h1>{t('dashboard.title')}</h1>
          <p className="lead">{t('dashboard.subtitle')}</p>
          <div className="hero-actions">
            <Link to="/scan" className="btn btn-primary btn-md">
              {t('dashboard.scanTitle')}
            </Link>
            <Link to="/manual" className="btn btn-secondary btn-md">
              {t('nav.manual')}
            </Link>
          </div>
          <p className="hero-privacy">{t('privacy.localOnly')}</p>
        </div>
        <div className="hero-visual">
          {latest && history[0] ? (
            <>
              <p className="hero-visual-label">{t('dashboard.recent')}</p>
              <p className="hero-visual-dish">{history[0].dish.name}</p>
              <CarbEstimateCard analysis={latest} compact />
              <p className="hero-visual-date">{formatDate(history[0].createdAt, locale)}</p>
            </>
          ) : (
            <div className="hero-steps">
              <p className="hero-visual-label">{t('dashboard.how')}</p>
              <ol>
                <li>{t('dashboard.step1')}</li>
                <li>{t('dashboard.step2')}</li>
                <li>{t('dashboard.step3')}</li>
                <li>{t('dashboard.step4')}</li>
              </ol>
            </div>
          )}
        </div>
      </section>

      <section className="action-grid" aria-label={t('dashboard.how')}>
        <Link to="/scan" className="action-card">
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="4" y="3" width="16" height="18" rx="2" />
              <path d="M8 8h8M8 12h8M8 16h5" strokeLinecap="round" />
            </svg>
          </span>
          <h2>{t('dashboard.scanTitle')}</h2>
          <p>{t('dashboard.scanText')}</p>
          <span className="action-link">{t('dashboard.start')} →</span>
        </Link>
        <Link to="/photo" className="action-card">
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z" />
              <circle cx="12" cy="13" r="3.4" />
            </svg>
          </span>
          <h2>{t('dashboard.photoTitle')}</h2>
          <p>{t('dashboard.photoText')}</p>
          <span className="action-link">{t('dashboard.start')} →</span>
        </Link>
        <Link to="/manual" className="action-card">
          <span className="action-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" strokeLinejoin="round" />
              <path d="M13.5 6.5 17.5 10.5" />
            </svg>
          </span>
          <h2>{t('dashboard.manualTitle')}</h2>
          <p>{t('dashboard.manualText')}</p>
          <span className="action-link">{t('dashboard.start')} →</span>
        </Link>
      </section>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>{t('dashboard.recent')}</h2>
            <Link to="/history" className="link-btn">
              {t('nav.history')}
            </Link>
          </div>
          {recent.length === 0 ? (
            <p className="muted">{t('dashboard.recentEmpty')}</p>
          ) : (
            <ul className="mini-list">
              {recent.map((entry) => (
                <li key={entry.id}>
                  <Link to="/history" className="mini-item">
                    <span>
                      <strong>{entry.dish.name}</strong>
                      <span className="muted"> {entry.dish.restaurant ?? ''}</span>
                    </span>
                    <span className="mini-meta">
                      {entry.result.carbsPerServingLow !== null && entry.result.carbsPerServingHigh !== null
                        ? `${entry.result.carbsPerServingLow}–${entry.result.carbsPerServingHigh} g`
                        : '—'}
                      <ConfidenceBadge confidence={entry.result.confidence} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>{t('dashboard.favorites')}</h2>
            <Link to="/library" className="link-btn">
              {t('nav.library')}
            </Link>
          </div>
          {favorites.length === 0 ? (
            <p className="muted">{t('dashboard.favoritesEmpty')}</p>
          ) : (
            <ul className="mini-list">
              {favorites.map((entry) => {
                const analysis = analyseDish(entry.dish, { carbDisplay: settings.carbDisplay });
                const range = analysis.perServingRanges.carbohydrate;
                return (
                  <li key={entry.id}>
                    <Link to="/library" className="mini-item">
                      <span>
                        <strong>{entry.dish.name}</strong>
                        <span className="muted"> {entry.dish.restaurant ?? ''}</span>
                      </span>
                      <span className="mini-meta">
                        {range.low !== null && range.high !== null ? `${range.low}–${range.high} g` : '—'}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>{t('dashboard.reference')}</h2>
            <Link to="/ingredients" className="link-btn">
              {t('reference.title')}
            </Link>
          </div>
          <p className="muted">{t('dashboard.referenceHint')}</p>
          <ul className="reference-list">
            {reference.map((item) => (
              <li key={item.id}>
                <span>{item.name}</span>
                <span className="reference-value">{item.per100g.carbohydrate} g</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h2>{t('dashboard.restaurants')}</h2>
          </div>
          {restaurants.length === 0 ? (
            <p className="muted">{t('dashboard.restaurantsEmpty')}</p>
          ) : (
            <ul className="tag-list">
              {restaurants.map((name) => (
                <li key={name} className="tag">
                  {name}
                </li>
              ))}
            </ul>
          )}
          <div className="demo-box">
            <h3>{t('dashboard.demoTitle')}</h3>
            <p className="muted">{t('dashboard.demoText')}</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => void loadDemo()}>
              {t('dashboard.demoLoad')}
            </button>
            {demoLoaded ? (
              <p className="demo-loaded" role="status">
                {t('dashboard.demoLoaded')}{' '}
                <Link to="/library">{t('nav.library')}</Link>
                {' · '}
                <Link to="/compare">{t('nav.compare')}</Link>
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <section className="privacy-strip">
        <div>
          <h2>{t('dashboard.privacyTitle')}</h2>
          <p>{t('privacy.localOnly')}</p>
        </div>
        <div className="privacy-strip-actions">
          <Link to="/settings" className="btn btn-ghost btn-sm">
            {t('settings.dataTitle')}
          </Link>
          <Link to="/assistant" className="btn btn-secondary btn-sm">
            {t('assistant.title')}
          </Link>
        </div>
      </section>
    </div>
  );
}
