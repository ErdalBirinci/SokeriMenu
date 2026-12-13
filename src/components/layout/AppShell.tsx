import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { buildFullExportBundle, downloadFile } from '../../services/storage/repository';
import { markBackupExported, shouldShowBackupReminder, snoozeBackupReminder } from '../../services/storage/backupReminder';

const NAV_ITEMS: Array<{
  to: string;
  key:
    | 'nav.dashboard'
    | 'nav.scan'
    | 'nav.photo'
    | 'nav.manual'
    | 'nav.compare'
    | 'nav.meal'
    | 'nav.library'
    | 'nav.menus'
    | 'nav.assistant';
}> = [
  { to: '/', key: 'nav.dashboard' },
  { to: '/scan', key: 'nav.scan' },
  { to: '/photo', key: 'nav.photo' },
  { to: '/manual', key: 'nav.manual' },
  { to: '/compare', key: 'nav.compare' },
  { to: '/meal', key: 'nav.meal' },
  { to: '/library', key: 'nav.library' },
  { to: '/menus', key: 'nav.menus' },
  { to: '/assistant', key: 'nav.assistant' },
];

const BOTTOM_ITEMS = [
  { to: '/scan', key: 'nav.scan' as const, icon: 'scan' },
  { to: '/photo', key: 'nav.photo' as const, icon: 'photo' },
  { to: '/manual', key: 'nav.manual' as const, icon: 'manual' },
  { to: '/compare', key: 'nav.compare' as const, icon: 'compare' },
];

function BottomIcon({ name }: { name: string }) {
  if (name === 'scan') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2" strokeLinecap="round" />
        <path d="M7 12h10" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'photo') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="3" y="6" width="18" height="14" rx="2" />
        <circle cx="12" cy="13" r="3.4" />
        <path d="M8 6l1.4-2h5.2L16 6" strokeLinejoin="round" />
      </svg>
    );
  }
  if (name === 'manual') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16v4Z" strokeLinejoin="round" />
        <path d="M13.5 6.5l4 4" strokeLinecap="round" />
      </svg>
    );
  }
  if (name === 'compare') {
    return (
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
        <rect x="4" y="5" width="7" height="14" rx="1.6" />
        <rect x="13" y="9" width="7" height="10" rx="1.6" />
        <path d="M6.5 15.5v1M15.5 12.5v4" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 11h16a8 8 0 0 1-16 0Z" strokeLinejoin="round" />
      <path d="M9 7c0-1.4 1-2 1-3M13 7c0-1.4 1-2 1-3" strokeLinecap="round" />
    </svg>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t, toasts, dismissToast, storagePersistent, savedDishes, history, settings, notify } = useApp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
  );
  const [online, setOnline] = useState(() => navigator.onLine);
  const [updateReady, setUpdateReady] = useState(false);
  const [backupDue, setBackupDue] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('sokerimenu.theme', theme);
    } catch {
      /* the theme still applies for this session */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    meta?.setAttribute('content', theme === 'dark' ? '#141715' : '#f6f4ee');
  }, [theme]);

  useEffect(() => {
    const hasData = savedDishes.length > 0 || history.length > 0;
    setBackupDue(shouldShowBackupReminder(hasData));
  }, [savedDishes, history]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (hadController) setUpdateReady(true);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
  }, []);

  const exportBackup = async () => {
    const bundle = await buildFullExportBundle(savedDishes, history, settings);
    downloadFile(JSON.stringify(bundle, null, 2), 'sokerimenu-backup.json', 'application/json');
    markBackupExported();
    setBackupDue(false);
    notify(t('backup.done'), 'success');
  };

  useEffect(() => {
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main">
        {t('nav.skip')}
      </a>
      <header className="site-header">
        <div className="container header-inner">
          <Link to="/" className="brand" aria-label={`${t('app.name')} — ${t('nav.dashboard')}`}>
            <span className="brand-mark" aria-hidden="true">
              <svg viewBox="0 0 32 32" width="26" height="26" fill="none">
                <path d="M16 4c4 4.5 6.5 8 6.5 11.5A6.5 6.5 0 0 1 16 22a6.5 6.5 0 0 1-6.5-6.5C9.5 12 12 8.5 16 4Z" fill="currentColor" opacity="0.95" />
                <path d="M16 11v6M13.5 14.5h5" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </span>
            <span className="brand-text">
              <strong>{t('app.name')}</strong>
              <span>{t('app.brand')}</span>
            </span>
          </Link>

          <nav className="primary-nav" aria-label={t('nav.primary')}>
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}
              >
                {t(item.key)}
              </NavLink>
            ))}
            <NavLink to="/history" className={({ isActive }) => `nav-link${isActive ? ' nav-link-active' : ''}`}>
              {t('nav.history')}
            </NavLink>
          </nav>

          <div className="header-tools">
            <button
              type="button"
              className="icon-btn"
              aria-label={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
              title={theme === 'dark' ? t('theme.toLight') : t('theme.toDark')}
              onClick={() => setTheme((current) => (current === 'dark' ? 'light' : 'dark'))}
            >
              {theme === 'dark' ? (
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <circle cx="12" cy="12" r="4" />
                  <path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4" strokeLinecap="round" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a7 7 0 1 0 10.5 10.5Z" strokeLinejoin="round" />
                </svg>
              )}
            </button>
            <Link to="/settings" className="icon-btn" aria-label={t('nav.settings')} title={t('nav.settings')}>
              <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 4.6 15a1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 9 4.6a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8v0a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z" />
              </svg>
            </Link>
            <button
              type="button"
              className="menu-toggle"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              aria-label={menuOpen ? t('nav.close') : t('nav.open')}
              onClick={() => setMenuOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                {menuOpen ? (
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                ) : (
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {menuOpen ? (
          <nav id="mobile-nav" className="mobile-nav" aria-label={t('nav.primary')}>
            {[...NAV_ITEMS, { to: '/history', key: 'nav.history' as const }].map((item) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'} className="mobile-nav-link">
                {t(item.key)}
              </NavLink>
            ))}
            <Link to="/settings" className="mobile-nav-link">
              {t('nav.settings')}
            </Link>
          </nav>
        ) : null}
      </header>

      {updateReady ? (
        <div className="offline-banner offline-banner-info" role="status">
          <span>
            <strong>{t('update.title')}</strong> {t('update.text')}
          </span>
          <div className="banner-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => window.location.reload()}>
              {t('update.reload')}
            </button>
          </div>
        </div>
      ) : null}
      {backupDue ? (
        <div className="offline-banner offline-banner-info" role="status">
          <span>
            <strong>{t('backup.title')}.</strong> {t('backup.text')}
          </span>
          <div className="banner-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={exportBackup}>
              {t('backup.export')}
            </button>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                snoozeBackupReminder();
                setBackupDue(false);
              }}
            >
              {t('backup.later')}
            </button>
          </div>
        </div>
      ) : null}
      {!online ? (
        <div className="offline-banner" role="status">
          {t('error.offline')}
        </div>
      ) : null}
      {storagePersistent === false ? (
        <div className="offline-banner offline-banner-warn" role="status">
          {t('settings.storageTemporary')}
        </div>
      ) : null}

      <main id="main" className="container main-content">
        {children}
      </main>

      <nav className="bottom-nav" aria-label={t('nav.primary')}>
        {BOTTOM_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) => `bottom-nav-link${isActive ? ' nav-link-active' : ''}`}
          >
            <BottomIcon name={item.icon} />
            <span>{t(item.key)}</span>
          </NavLink>
        ))}
      </nav>

      <footer className="site-footer">
        <div className="container footer-inner">
          <div className="footer-brand">
            <p className="footer-name">{t('app.name')}</p>
            <p className="footer-tagline">{t('app.tagline')}</p>
            <p className="footer-privacy">{t('privacy.localOnly')}</p>
          </div>
          <div className="footer-links">
            <Link to="/ingredients">{t('reference.title')}</Link>
            <Link to="/settings">{t('settings.dataTitle')}</Link>
            <a href="https://erdalbirinci.github.io/SokeriLabs/" target="_blank" rel="noreferrer noopener">
              {t('footer.portfolio')}
            </a>
            <a href="./landing.html">{t('footer.about')}</a>
            <a
              href="https://github.com/ErdalBirinci/SokeriMenu/blob/main/PRIVACY.md"
              target="_blank"
              rel="noreferrer noopener"
            >
              {t('footer.privacy')}
            </a>
            <a href="https://github.com/erdalbirinci/SokeriMenu" target="_blank" rel="noreferrer noopener">
              {t('footer.source')}
            </a>
          </div>
          <p className="footer-disclaimer">{t('disclaimer.full')}</p>
          <p className="footer-legal">{t('settings.version', { version: '1.0.0' })}</p>
        </div>
      </footer>

      <div className="toast-region" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.kind}`}>
            <span>{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                className="toast-action"
                onClick={() => {
                  toast.action?.onClick();
                  dismissToast(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
            <button type="button" className="toast-close" onClick={() => dismissToast(toast.id)} aria-label={t('common.close')}>
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
