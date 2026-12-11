import { useEffect, useRef, useState } from 'react';
import type { AiProviderConfig, Settings as SettingsType } from '../types';
import { useApp } from '../context/AppContext';
import { Button } from '../components/common/Button';
import {
  buildFullExportBundle,
  downloadFile,
  importBundle,
  toCsv,
} from '../services/storage/repository';
import { testProvider } from '../services/ai';
import { AiError } from '../services/ai/types';
import { isOcrPrepared, prepareOcr } from '../services/ocr/ocrService';
import { markBackupExported } from '../services/storage/backupReminder';

export function Settings() {
  const {
    t,
    settings,
    updateSettings,
    apiKey,
    setApiKey,
    clearApiKey,
    savedDishes,
    history,
    refresh,
    notify,
    deleteEverything,
    storagePersistent,
  } = useApp();
  const [keyInput, setKeyInput] = useState('');
  const [testState, setTestState] = useState<'idle' | 'testing' | 'ok' | 'fail'>('idle');
  const [testMessage, setTestMessage] = useState('');
  const [ocrState, setOcrState] = useState<'idle' | 'preparing' | 'ready'>(() =>
    isOcrPrepared(settings.ocrLanguage) ? 'ready' : 'idle',
  );

  useEffect(() => {
    setOcrState(isOcrPrepared(settings.ocrLanguage) ? 'ready' : 'idle');
  }, [settings.ocrLanguage]);
  const fileRef = useRef<HTMLInputElement>(null);

  const patchAi = (patch: Partial<AiProviderConfig>) => {
    updateSettings({ ai: { ...settings.ai, ...patch } });
  };

  const exportJson = async () => {
    const bundle = await buildFullExportBundle(savedDishes, history, settings);
    downloadFile(JSON.stringify(bundle, null, 2), 'sokerimenu-backup.json', 'application/json');
    markBackupExported();
  };

  const prepareTextRecognition = async () => {
    setOcrState('preparing');
    try {
      await prepareOcr(settings.ocrLanguage);
      setOcrState('ready');
      notify(t('ocr.ready'), 'success');
    } catch {
      setOcrState('idle');
      notify(t('ocr.failed'), 'error');
    }
  };

  const runTest = async () => {
    const provider = settings.ai.provider;
    const key = keyInput.trim() || apiKey;
    if (!provider || !key) {
      setTestState('fail');
      setTestMessage(t('error.missingKey'));
      return;
    }
    setTestState('testing');
    setTestMessage('');
    try {
      await testProvider({
        provider,
        apiKey: key,
        model: settings.ai.model,
        baseUrl: settings.ai.baseUrl,
      });
      setTestState('ok');
      setTestMessage(t('settings.testOk'));
    } catch (error) {
      setTestState('fail');
      setTestMessage(error instanceof AiError ? error.message : t('settings.testFail'));
    }
  };

  const importFile = async (file: File) => {
    try {
      const data: unknown = JSON.parse(await file.text());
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
      notify(t('error.import'), 'error');
    }
  };

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.settings')}</p>
        <h1>{t('settings.title')}</h1>
        <p className="lead">{t('settings.subtitle')}</p>
      </header>

      <section className="panel">
        <h2>{t('settings.display')}</h2>
        <div className="field-grid">
          <label className="field">
            <span>{t('settings.units')}</span>
            <select
              value={settings.units}
              onChange={(event) => updateSettings({ units: event.target.value as SettingsType['units'] })}
            >
              <option value="metric">{t('settings.metric')}</option>
              <option value="imperial">{t('settings.imperial')}</option>
            </select>
          </label>
          <label className="field">
            <span>{t('settings.carbDisplay')}</span>
            <select
              value={settings.carbDisplay}
              onChange={(event) =>
                updateSettings({ carbDisplay: event.target.value as SettingsType['carbDisplay'] })
              }
            >
              <option value="total">{t('settings.total')}</option>
              <option value="available">{t('settings.available')}</option>
            </select>
          </label>
        </div>
        <p className="hint">{t('settings.carbNote')}</p>
      </section>

      <section className="panel">
        <h2>{t('settings.aiTitle')}</h2>
        <p className="muted">{t('settings.aiText')}</p>
        <div className="field-grid">
          <label className="field">
            <span>{t('settings.provider')}</span>
            <select
              value={settings.ai.provider ?? 'none'}
              onChange={(event) =>
                patchAi({
                  provider: event.target.value === 'none' ? null : (event.target.value as AiProviderConfig['provider']),
                })
              }
            >
              <option value="none">{t('settings.providerNone')}</option>
              <option value="openai">{t('settings.providerOpenai')}</option>
              <option value="gemini">{t('settings.providerGemini')}</option>
              <option value="compatible">{t('settings.providerCompatible')}</option>
            </select>
          </label>
          <label className="field">
            <span>{t('settings.model')}</span>
            <input
              type="text"
              value={settings.ai.model}
              onChange={(event) => patchAi({ model: event.target.value })}
              placeholder="gpt-4o-mini"
            />
          </label>
          {settings.ai.provider === 'compatible' ? (
            <label className="field">
              <span>{t('settings.baseUrl')}</span>
              <input
                type="url"
                value={settings.ai.baseUrl ?? ''}
                onChange={(event) => patchAi({ baseUrl: event.target.value })}
                placeholder="https://api.example.com/v1"
              />
            </label>
          ) : null}
        </div>

        <div className="ai-key-row">
          <label className="field">
            <span>{t('settings.key')}</span>
            <input
              type="password"
              autoComplete="off"
              value={keyInput}
              onChange={(event) => setKeyInput(event.target.value)}
              placeholder={apiKey ? '••••••••' : 'sk-…'}
            />
          </label>
          <div className="ai-key-actions">
            <Button
              variant="secondary"
              onClick={() => {
                setApiKey(keyInput);
                setKeyInput('');
                notify(t('settings.keyActive'), 'success');
              }}
              disabled={!keyInput.trim()}
            >
              {t('common.save')}
            </Button>
            <Button
              variant="ghost"
              onClick={() => {
                clearApiKey();
                setTestState('idle');
                notify(t('settings.keyClear'), 'info');
              }}
              disabled={!apiKey}
            >
              {t('settings.keyClear')}
            </Button>
            <Button variant="ghost" onClick={() => void runTest()} disabled={!settings.ai.provider || testState === 'testing'}>
              {testState === 'testing' ? t('settings.testing') : t('settings.test')}
            </Button>
          </div>
        </div>
        <p className="hint">{apiKey ? t('settings.keyActive') : t('settings.keyHint')}</p>
        {testMessage ? (
          <p className={testState === 'ok' ? 'form-success' : 'form-error'} role="status">
            {testMessage}
          </p>
        ) : null}
        <p className="fine-print">{t('settings.aiDisclosure')}</p>
      </section>

      <section className="panel">
        <h2>{t('ocr.title')}</h2>
        <p className="muted">{t('ocr.text')}</p>
        <div className="field-grid">
          <label className="field">
            <span>{t('ocr.language')}</span>
            <select
              value={settings.ocrLanguage}
              onChange={(event) =>
                updateSettings({ ocrLanguage: event.target.value as SettingsType['ocrLanguage'] })
              }
            >
              <option value="eng">{t('ocr.english')}</option>
              <option value="tur">{t('ocr.turkish')}</option>
            </select>
          </label>
        </div>
        <p className="hint">{t('ocr.languageNote')}</p>
        <p className="hint">{ocrState === 'ready' ? t('ocr.notNeeded') : t('ocr.notReady')}</p>
        <Button variant="secondary" onClick={() => void prepareTextRecognition()} disabled={ocrState === 'preparing'}>
          {ocrState === 'preparing' ? t('ocr.preparing') : t('ocr.prepare')}
        </Button>
      </section>

      <section className="panel">
        <h2>{t('settings.dataTitle')}</h2>
        <p className="muted">{t('settings.dataText')}</p>
        <p className="hint">
          {storagePersistent === false ? t('settings.storageTemporary') : t('settings.storagePersistent')}
        </p>
        <div className="result-actions">
          <Button variant="secondary" onClick={exportJson}>
            {t('settings.exportJson')}
          </Button>
          <Button variant="secondary" onClick={() => downloadFile(toCsv(savedDishes), 'sokerimenu-dishes.csv', 'text/csv')}>
            {t('settings.exportCsv')}
          </Button>
          <Button variant="ghost" onClick={() => fileRef.current?.click()}>
            {t('settings.import')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            className="visually-hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void importFile(file);
              event.target.value = '';
            }}
          />
          <Button
            variant="danger"
            onClick={() => {
              if (window.confirm(t('settings.deleteAllConfirm'))) {
                void deleteEverything().then(() => notify(t('settings.deleted'), 'success'));
              }
            }}
          >
            {t('settings.deleteAll')}
          </Button>
        </div>
      </section>

      <section className="panel">
        <h2>{t('settings.about')}</h2>
        <p className="muted">{t('settings.aboutText')}</p>
        <p className="hint">{t('settings.version', { version: '1.0.0' })}</p>
        <div className="pwa-box">
          <h3>{t('settings.pwa')}</h3>
          <p className="muted">{t('settings.pwaText')}</p>
        </div>
        <p className="fine-print">{t('disclaimer.full')}</p>
      </section>

      <p className="fine-print">{t('settings.savePreferences')}</p>
    </div>
  );
}
