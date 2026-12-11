import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { SavedMenu } from '../types';
import { useApp } from '../context/AppContext';
import { Button } from '../components/common/Button';
import { loadSavedMenus, removeSavedMenu, saveSavedMenu } from '../services/storage/repository';
import { plural } from '../i18n';

function savedOn(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function Menus() {
  const { t, notify } = useApp();
  const navigate = useNavigate();
  const [menus, setMenus] = useState<SavedMenu[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setMenus(await loadSavedMenus());
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const remove = async (menu: SavedMenu) => {
    await removeSavedMenu(menu.id);
    await refresh();
    notify(t('menus.deleted'), 'info', {
      label: t('common.undo'),
      onClick: () => {
        void saveSavedMenu(menu).then(async (ok) => {
          if (!ok) {
            notify(t('error.storage'), 'error');
            return;
          }
          await refresh();
          notify(t('menus.restored'), 'success');
        });
      },
    });
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.menus')}</p>
        <h1>{t('menus.title')}</h1>
        <p className="lead">{t('menus.subtitle')}</p>
      </header>

      <section className="panel">
        {loading ? (
          <p className="muted">{t('common.loading')}</p>
        ) : menus.length === 0 ? (
          <div className="empty-state">
            <p className="muted">{t('menus.empty')}</p>
            <Link className="btn btn-secondary btn-md" to="/scan">
              <span>{t('nav.scan')}</span>
            </Link>
          </div>
        ) : (
          <ul className="mini-list">
            {menus.map((menu) => (
              <li key={menu.id}>
                <div className="mini-item">
                  <div>
                    <strong>{menu.restaurant}</strong>
                    <p className="saved-meta">
                      <span>{plural(t, 'menus.dishCount', menu.itemCount)}</span>
                      {menu.sections.length > 0 ? <span>{menu.sections.slice(0, 3).join(' · ')}</span> : null}
                      {savedOn(menu.updatedAt) ? <span>{savedOn(menu.updatedAt)}</span> : null}
                    </p>
                  </div>
                  <div className="saved-menu-actions">
                    <Button variant="ghost" size="sm" onClick={() => void remove(menu)}>
                      {t('menus.delete')}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={() => navigate(`/scan?menu=${encodeURIComponent(menu.id)}`)}
                    >
                      {t('menus.open')}
                    </Button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="fine-print">{t('menus.localNote')}</p>
    </div>
  );
}
