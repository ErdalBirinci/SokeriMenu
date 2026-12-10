import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { FileDrop } from '../components/upload/FileDrop';
import { Button } from '../components/common/Button';
import { AiConsentDialog } from '../components/analysis/AiConsentDialog';
import { compressImage, downscaleForAi, validateImageFile } from '../services/image/imageService';
import { analyseFoodPhoto } from '../services/ai';
import { AiError } from '../services/ai/types';
import type { AiCredentials } from '../services/ai/types';
import { buildDishFromAiPayload } from '../services/nutrition/dishBuilder';
import { createDemoDishes } from '../data/demo';
import { providerLabel } from '../utils/aiLabels';

export function FoodAnalyzer() {
  const { t, language, settings, apiKey, setCurrentDish, recordHistory, notify } = useApp();
  const navigate = useNavigate();
  const [blob, setBlob] = useState<Blob | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [consentOpen, setConsentOpen] = useState(false);
  const urlRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const aiReady = Boolean(settings.ai.provider && apiKey);

  const handleFiles = async (files: File[]) => {
    const file = files[0];
    if (!file) return;
    const message = validateImageFile(file);
    if (message) {
      setError(message);
      return;
    }
    setError('');
    try {
      const compressed = await compressImage(file, 1600, 0.85);
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(compressed);
      urlRef.current = url;
      setBlob(compressed);
      setPreview(url);
    } catch {
      setError(t('error.image'));
    }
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

  const run = async () => {
    setConsentOpen(false);
    const config = credentials();
    if (!config || !blob) {
      if (!blob) setError(t('photo.invalid'));
      return;
    }
    setBusy(true);
    setError('');
    try {
      const dataUrl = await downscaleForAi(blob, 1400);
      const payload = await analyseFoodPhoto(config, dataUrl, note, language);
      const dish = buildDishFromAiPayload(payload);
      setCurrentDish(dish);
      await recordHistory(dish);
      notify(t('photo.result'), 'success');
      navigate('/results');
    } catch (err) {
      setError(err instanceof AiError ? err.message : t('error.ai'));
    } finally {
      setBusy(false);
    }
  };

  const start = () => {
    if (!blob) {
      setError(t('photo.invalid'));
      return;
    }
    if (!aiReady) {
      setError(t('photo.requiresAi'));
      return;
    }
    // Consent is requested for every external request, never remembered.
    setConsentOpen(true);
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.photo')}</p>
        <h1>{t('photo.title')}</h1>
        <p className="lead">{t('photo.subtitle')}</p>
      </header>

      {!aiReady ? (
        <div className="banner banner-info">
          <p>{t('photo.requiresAi')}</p>
          <div className="banner-actions">
            <Link to="/settings" className="btn btn-secondary btn-sm">
              {t('photo.configure')}
            </Link>
            <Link to="/manual" className="btn btn-ghost btn-sm">
              {t('nav.manual')}
            </Link>
          </div>
        </div>
      ) : null}

      <div className="photo-layout">
        <section className="panel">
          <FileDrop
            accept="image/jpeg,image/png,image/webp,image/heic"
            multiple={false}
            onFiles={(files) => void handleFiles(files)}
            title={t('photo.upload')}
            hint={t('scan.dropHint')}
            labelFile={t('photo.upload')}
            labelCamera={t('photo.camera')}
          />
          {preview ? (
            <figure className="photo-preview">
              <img src={preview} alt={t('photo.analysedAt')} />
              <figcaption className="fine-print">{t('photo.providerNote')}</figcaption>
            </figure>
          ) : null}
        </section>

        <section className="panel">
          <label className="field">
            <span>{t('photo.note')}</span>
            <textarea
              rows={5}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder={t('photo.notePlaceholder')}
            />
          </label>
          {error ? (
            <p className="form-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="stack-sm">
            <Button variant="primary" onClick={start} disabled={busy || !blob}>
              {busy ? t('photo.running') : t('photo.analyse')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                const demo = createDemoDishes()[1];
                if (demo) {
                  setCurrentDish(demo);
                  notify(t('common.demoData'), 'info');
                  navigate('/results');
                }
              }}
            >
              {t('photo.demo')}
            </Button>
          </div>
          <p className="fine-print">{t('settings.aiDisclosure')}</p>
        </section>
      </div>

      <section className="panel">
        <h2>{t('photo.review')}</h2>
        <p className="muted">
          {t('photo.result')}: {t('results.ingredients')}, {t('results.carbohydrate')}, {t('confidence.label')}.
        </p>
      </section>

      <AiConsentDialog
        open={consentOpen}
        providerLabel={providerLabel(settings.ai.provider, t)}
        includesImage
        onCancel={() => setConsentOpen(false)}
        onAccept={() => void run()}
        busy={busy}
      />
    </div>
  );
}
