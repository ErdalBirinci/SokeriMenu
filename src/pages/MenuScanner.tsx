import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { Dish } from '../types';
import { useApp } from '../context/AppContext';
import { FileDrop } from '../components/upload/FileDrop';
import { Button } from '../components/common/Button';
import { AiConsentDialog } from '../components/analysis/AiConsentDialog';
import { DishEditor } from '../components/analysis/DishEditor';
import { compressImage, cropImage, rotateImage, validateImageFile } from '../services/image/imageService';
import { extractPdf } from '../services/pdf/pdfService';
import { recogniseText } from '../services/ocr/ocrService';
import type { OcrProgress } from '../services/ocr/ocrService';
import {
  buildDishFromAiMenuItem,
  buildDishFromParsedItem,
  parseMenuText,
} from '../services/menu/menuParser';
import { extractMenuWithAi } from '../services/ai';
import { AiError } from '../services/ai/types';
import type { AiCredentials } from '../services/ai/types';
import { createEmptyDish } from '../services/nutrition/dishBuilder';
import { createDemoDishes } from '../data/demo';
import { createSavedMenu } from '../services/menu/menuShelf';
import { loadSavedMenus, saveSavedMenu } from '../services/storage/repository';
import { providerLabel } from '../utils/aiLabels';
import { plural } from '../i18n';
import { createId } from '../utils/id';

interface MenuPage {
  id: string;
  blob: Blob;
  url: string;
  label: string;
}

const DRAFT_KEY = 'sokerimenu.scan.v1';

interface ScanDraft {
  menuText: string;
  restaurant: string;
  dishes: Dish[];
}

/** Pasted text and the review list survive an accidental tab close. Images do not persist. */
function loadScanDraft(): ScanDraft {
  const empty: ScanDraft = { menuText: '', restaurant: '', dishes: [] };
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return empty;
    const data = JSON.parse(raw) as { menuText?: unknown; restaurant?: unknown; dishes?: unknown };
    return {
      menuText: typeof data.menuText === 'string' ? data.menuText : '',
      restaurant: typeof data.restaurant === 'string' ? data.restaurant : '',
      dishes: Array.isArray(data.dishes)
        ? data.dishes.filter(
            (item): item is Dish =>
              Boolean(item) && typeof (item as Dish).id === 'string' && Array.isArray((item as Dish).ingredients),
          )
        : [],
    };
  } catch {
    return empty;
  }
}

export function MenuScanner() {
  const { t, settings, apiKey, setCurrentDish, recordHistory, notify, addToComparison } = useApp();
  const navigate = useNavigate();
  const [draft] = useState(loadScanDraft);
  const [pages, setPages] = useState<MenuPage[]>([]);
  const [menuText, setMenuText] = useState(draft.menuText);
  const [restaurant, setRestaurant] = useState(draft.restaurant);
  const [dishes, setDishes] = useState<Dish[]>(draft.dishes);
  const [busy, setBusy] = useState<'idle' | 'files' | 'ocr' | 'parse' | 'ai'>('idle');
  const [progress, setProgress] = useState<OcrProgress | null>(null);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<Dish | null>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [savedMenuId, setSavedMenuId] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [saveError, setSaveError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedMenu = searchParams.get('menu');
  const requestedMenuHandled = useRef(false);
  const urls = useRef<string[]>([]);

  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url);
    },
    [],
  );

  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ menuText, restaurant, dishes }));
    } catch {
      /* storage can be full or blocked */
    }
  }, [menuText, restaurant, dishes]);

  // A saved menu is reopened from the shelf by id. The text is parsed again, so
  // no OCR pass runs and no old analysis is trusted as current.
  useEffect(() => {
    if (!requestedMenu || requestedMenuHandled.current) return;
    requestedMenuHandled.current = true;
    void (async () => {
      const found = (await loadSavedMenus()).find((menu) => menu.id === requestedMenu);
      if (!found) {
        setError(t('menus.notFound'));
        return;
      }
      const parsed = parseMenuText(found.menuText);
      setRestaurant(found.restaurant);
      setMenuText(found.menuText);
      setDishes(parsed.items.map((item) => buildDishFromParsedItem(item, found.restaurant)));
      setSavedMenuId(found.id);
      setSaveMessage(t('menus.opened'));
      setSearchParams({}, { replace: true });
    })();
  }, [requestedMenu, setSearchParams, t]);

  const addPage = (blob: Blob, label: string) => {
    const url = URL.createObjectURL(blob);
    urls.current.push(url);
    setPages((current) => [...current, { id: createId('page'), blob, url, label }]);
  };

  const handleFiles = async (files: File[]) => {
    setBusy('files');
    setError('');
    try {
      for (const file of files) {
        const isPdf = file.type === 'application/pdf' || file.name.toLocaleLowerCase().endsWith('.pdf');
        if (isPdf) {
          const extraction = await extractPdf(file);
          if (extraction.text) {
            setMenuText((current) => `${current}\n\n${extraction.text}`.trim());
          }
          for (const blob of extraction.scannedPages) {
            addPage(blob, `${file.name} · ${t('scan.scannedNote')}`);
          }
        } else {
          const message = validateImageFile(file);
          if (message) {
            setError(message);
            continue;
          }
          const compressed = await compressImage(file);
          addPage(compressed, file.name);
        }
      }
    } catch {
      setError(t('error.pdf'));
    } finally {
      setBusy('idle');
    }
  };

  const readText = async () => {
    if (pages.length === 0) {
      setError(t('error.noText'));
      return;
    }
    setBusy('ocr');
    setError('');
    setProgress({ status: 'starting', progress: 0 });
    try {
      const text = await recogniseText(
        pages.map((page) => page.blob),
        setProgress,
        settings.ocrLanguage,
      );
      if (!text.trim()) {
        setError(t('error.noText'));
        return;
      }
      setMenuText((current) => `${current}\n\n${text}`.trim());
    } catch {
      setError(t('error.ocr'));
    } finally {
      setBusy('idle');
      setProgress(null);
    }
  };

  const findDishes = () => {
    setBusy('parse');
    setError('');
    try {
      const result = parseMenuText(menuText);
      if (result.items.length === 0) {
        setError(t('scan.empty'));
        setDishes([]);
        return;
      }
      setDishes(result.items.map((item) => buildDishFromParsedItem(item, restaurant || undefined)));
      notify(plural(t, 'scan.resultsHint', result.items.length), 'success');
    } finally {
      setBusy('idle');
    }
  };

  const saveCurrentMenu = async () => {
    setSaveError('');
    setSaveMessage('');
    if (!restaurant.trim()) {
      setSaveError(t('menus.nameRequired'));
      return;
    }
    if (dishes.length === 0) {
      setSaveError(t('menus.nothing'));
      return;
    }
    const existing = savedMenuId
      ? (await loadSavedMenus()).find((menu) => menu.id === savedMenuId)
      : undefined;
    const result = createSavedMenu({ restaurant, menuText, existing });
    if (!result.ok) {
      setSaveError(
        result.reason === 'no-name'
          ? t('menus.nameRequired')
          : result.reason === 'no-text'
            ? t('menus.nothing')
            : t('scan.empty'),
      );
      return;
    }
    const stored = await saveSavedMenu(result.menu);
    if (!stored) {
      setSaveError(t('error.storage'));
      return;
    }
    setSavedMenuId(result.menu.id);
    setSaveMessage(existing ? t('menus.updated') : t('menus.saved'));
    notify(existing ? t('menus.updated') : t('menus.saved'), 'success');
  };

  const credentials = (): AiCredentials | null => {
    if (!settings.ai.provider || !apiKey) {
      notify(t('error.missingKey'), 'error');
      return null;
    }
    return {
      provider: settings.ai.provider,
      apiKey,
      model: settings.ai.model,
      baseUrl: settings.ai.baseUrl,
    };
  };

  const runAiExtraction = async () => {
    setConsentOpen(false);
    const config = credentials();
    if (!config) return;
    if (!menuText.trim()) {
      setError(t('scan.noText'));
      return;
    }
    setBusy('ai');
    setError('');
    try {
      const items = await extractMenuWithAi(config, menuText);
      const built = items.map((item) => buildDishFromAiMenuItem(item, restaurant || undefined));
      setDishes(built);
      notify(plural(t, 'scan.resultsHint', built.length), 'success');
    } catch (err) {
      const message = err instanceof AiError ? err.message : t('error.ai');
      setError(message);
    } finally {
      setBusy('idle');
    }
  };

  const startAi = () => {
    if (!credentials()) return;
    // Consent is requested for every external request, never remembered.
    setConsentOpen(true);
  };

  const openDish = (dish: Dish) => {
    setCurrentDish(dish);
    void recordHistory(dish);
    navigate('/results');
  };

  const toggleSelected = (id: string) => {
    setSelected((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  };

  const compareSelected = () => {
    const chosen = dishes.filter((dish) => selected.includes(dish.id));
    const added = chosen.filter((dish) => addToComparison(dish.id)).length;
    if (added === 0) {
      notify(t('results.compareFull'), 'error');
      return;
    }
    notify(t('scan.compareAdded', { count: added }), 'success');
    navigate('/compare');
  };

  const addSelectedToMeal = () => {
    const chosen = dishes.filter((dish) => selected.includes(dish.id));
    if (chosen.length === 0) return;
    let ids: string[] = [];
    try {
      const raw = localStorage.getItem('sokerimenu.meal.v1');
      const data: unknown = raw ? JSON.parse(raw) : [];
      if (Array.isArray(data)) ids = data.filter((item): item is string => typeof item === 'string');
    } catch {
      ids = [];
    }
    const merged = [...new Set([...ids, ...chosen.map((dish) => dish.id)])];
    if (merged.length > 8) {
      notify(t('meal.limit'), 'info');
      return;
    }
    try {
      localStorage.setItem('sokerimenu.meal.v1', JSON.stringify(merged));
    } catch {
      /* the meal still opens for this session */
    }
    navigate('/meal');
  };

  const loadDemo = () => {
    const demoDishes = createDemoDishes();
    setDishes([demoDishes[2]!]);
    setRestaurant('Demo Kitchen');
    setMenuText('Demo menu: Teriyaki salmon bowl with jasmine rice, teriyaki glaze, edamame and pickled cucumber.');
    notify(t('common.demoData'), 'info');
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.scan')}</p>
        <h1>{t('scan.title')}</h1>
        <p className="lead">{t('scan.subtitle')}</p>
      </header>

      <FileDrop
        accept="image/jpeg,image/png,image/webp,image/heic,application/pdf"
        onFiles={(files) => void handleFiles(files)}
        title={t('scan.dropTitle')}
        hint={t('scan.dropHint')}
        labelFile={t('scan.upload')}
        labelCamera={t('scan.camera')}
        busy={busy === 'files'}
      />

      {error ? (
        <div className="banner banner-error" role="alert">
          {error}
        </div>
      ) : null}

      {pages.length > 0 ? (
        <section className="panel">
          <div className="panel-head">
            <h2>{t('scan.files')}</h2>
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                for (const url of urls.current) URL.revokeObjectURL(url);
                urls.current = [];
                setPages([]);
              }}
            >
              {t('scan.clearFiles')}
            </button>
          </div>
          <ul className="page-grid">
            {pages.map((page) => (
              <li key={page.id} className="page-card">
                <img src={page.url} alt={page.label} />
                <div className="page-actions">
                  <button
                    type="button"
                    className="link-btn"
                    onClick={async () => {
                      const rotated = await rotateImage(page.blob, 90);
                      const url = URL.createObjectURL(rotated);
                      urls.current.push(url);
                      setPages((current) =>
                        current.map((item) => (item.id === page.id ? { ...item, blob: rotated, url } : item)),
                      );
                    }}
                  >
                    {t('scan.rotate')}
                  </button>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={async () => {
                      const cropped = await cropImage(page.blob, { x: 0.04, y: 0.04, width: 0.92, height: 0.92 });
                      const url = URL.createObjectURL(cropped);
                      urls.current.push(url);
                      setPages((current) =>
                        current.map((item) => (item.id === page.id ? { ...item, blob: cropped, url } : item)),
                      );
                    }}
                  >
                    {t('scan.crop')}
                  </button>
                  <button
                    type="button"
                    className="link-btn"
                    onClick={() => setPages((current) => current.filter((item) => item.id !== page.id))}
                  >
                    {t('common.remove')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <div className="scanner-controls">
            <Button variant="primary" onClick={() => void readText()} disabled={busy !== 'idle'}>
              {busy === 'ocr' ? t('scan.extracting') : t('scan.extract')}
            </Button>
          </div>
          {progress ? (
            <p className="hint" role="status">
              {t('scan.ocrStatus', {
                status: progress.status,
                progress: Math.round(progress.progress * 100),
              })}
            </p>
          ) : null}
        </section>
      ) : null}

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>{t('scan.textTitle')}</h2>
            <p className="muted">{t('scan.textHint')}</p>
          </div>
        </div>
        <label className="field">
          <span>{t('scan.restaurant')}</span>
          <input
            type="text"
            value={restaurant}
            onChange={(event) => setRestaurant(event.target.value)}
            placeholder={t('scan.restaurantPlaceholder')}
          />
        </label>
        <label className="field">
          <span>{t('scan.textTitle')}</span>
          <textarea
            rows={7}
            value={menuText}
            onChange={(event) => setMenuText(event.target.value)}
            placeholder={t('scan.textPlaceholder')}
          />
        </label>
        <div className="scanner-controls">
          <Button variant="primary" onClick={findDishes} disabled={busy !== 'idle'}>
            {busy === 'parse' ? t('scan.parsing') : t('scan.parse')}
          </Button>
          <Button variant="secondary" onClick={startAi} disabled={busy !== 'idle'}>
            {busy === 'ai' ? t('scan.aiWorking') : t('scan.aiExtract')}
          </Button>
          <Button variant="ghost" onClick={loadDemo} disabled={busy !== 'idle'}>
            {t('scan.demo')}
          </Button>
        </div>
        <p className="hint">{t('scan.aiHint')}</p>
      </section>

      {dishes.length > 0 ? (
        <section className="panel">
          <div className="panel-head">
            <div>
              <h2>{t('scan.resultsTitle')}</h2>
              <p className="muted">{plural(t, 'scan.resultsHint', dishes.length)}</p>
            </div>
            <Link className="link-inline" to="/questions">
              {t('questions.link')}
            </Link>
          </div>
          {selected.length > 0 ? (
            <div className="bulk-bar" role="region" aria-label={t('scan.selectedCount', { count: selected.length })}>
              <strong>{t('scan.selectedCount', { count: selected.length })}</strong>
              <div className="bulk-actions">
                <Button variant="secondary" size="sm" onClick={compareSelected}>
                  {t('scan.compareSelected')}
                </Button>
                <Button variant="primary" size="sm" onClick={addSelectedToMeal}>
                  {t('scan.addSelectedToMeal')}
                </Button>
                <button type="button" className="link-btn" onClick={() => setSelected([])}>
                  {t('scan.clearSelection')}
                </button>
              </div>
            </div>
          ) : null}
          <ul className="dish-list">
            {dishes.map((dish) => (
              <li key={dish.id} className="dish-row">
                <div className="dish-row-main">
                  <div className="dish-row-content">
                  <label className="dish-check">
                    <input
                      type="checkbox"
                      checked={selected.includes(dish.id)}
                      onChange={() => toggleSelected(dish.id)}
                      aria-label={t('scan.selectDish', { name: dish.name })}
                    />
                  </label>
                  <div>
                    <h3>{dish.name}</h3>
                    {dish.description ? <p className="dish-desc">{dish.description}</p> : null}
                    <p className="dish-meta">
                      {dish.section ? <span className="tag">{dish.section}</span> : null}
                      {dish.price ? <span className="tag">{dish.price}</span> : null}
                      <span>{plural(t, 'count.ingredient', dish.ingredients.length)}</span>
                    </p>
                  </div>
                  </div>
                  <div className="dish-row-actions">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(dish)}>
                      {t('common.edit')}
                    </Button>
                    <Button variant="primary" size="sm" onClick={() => openDish(dish)}>
                      {t('scan.openDish')}
                    </Button>
                  </div>
                </div>
                {dish.missingInformation.length > 0 ? (
                  <p className="dish-missing">{dish.missingInformation[0]}</p>
                ) : null}
              </li>
            ))}
          </ul>
          <div className="saved-menu-actions">
            <Button variant="secondary" onClick={() => void saveCurrentMenu()}>
              {t('menus.save')}
            </Button>
            <Link className="link-inline" to="/menus">
              {t('menus.openShelf')}
            </Link>
          </div>
          {saveError ? (
            <p className="banner banner-error" role="alert">
              {saveError}
            </p>
          ) : null}
          {saveMessage ? (
            <p className="hint" role="status">
              {saveMessage}
            </p>
          ) : null}
          <p className="hint">{t('menus.localNote')}</p>
        </section>
      ) : null}

      <section className="panel">
        <h2>{t('scan.manualAdd')}</h2>
        <AddDishForm
          onAdd={(dish) => {
            setDishes((current) => [...current, dish]);
            setEditing(dish);
          }}
        />
      </section>

      {editing ? (
        <DishEditor
          open={Boolean(editing)}
          dish={editing}
          onClose={() => setEditing(null)}
          onSave={(updated) => {
            setDishes((current) => current.map((item) => (item.id === updated.id ? updated : item)));
            setEditing(null);
          }}
        />
      ) : null}

      <AiConsentDialog
        open={consentOpen}
        providerLabel={providerLabel(settings.ai.provider, t)}
        includesImage={false}
        onCancel={() => setConsentOpen(false)}
        onAccept={() => void runAiExtraction()}
        busy={busy === 'ai'}
      />

    </div>
  );
}

function AddDishForm({ onAdd }: { onAdd: (dish: Dish) => void }) {
  const { t } = useApp();
  const [name, setName] = useState('');
  return (
    <form
      className="inline-form"
      onSubmit={(event) => {
        event.preventDefault();
        if (!name.trim()) return;
        const dish = createEmptyDish(name.trim());
        onAdd(dish);
        setName('');
      }}
    >
      <label className="field">
        <span>{t('scan.newDishName')}</span>
        <input type="text" value={name} onChange={(event) => setName(event.target.value)} />
      </label>
      <Button variant="secondary" type="submit" disabled={!name.trim()}>
        {t('scan.addDish')}
      </Button>
    </form>
  );
}
