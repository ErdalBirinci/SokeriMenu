import { useEffect, useRef, useState } from 'react';
import { useApp } from '../context/AppContext';
import { Button } from '../components/common/Button';
import { ConfidenceBadge } from '../components/common/ConfidenceBadge';
import { AiConsentDialog } from '../components/analysis/AiConsentDialog';
import { localAssistantAnswer } from '../services/assistant/localAssistant';
import { askAssistant } from '../services/ai';
import { AiError } from '../services/ai/types';
import { analysisSummary } from '../services/nutrition/dishBuilder';
import { providerLabel } from '../utils/aiLabels';
import { createId } from '../utils/id';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  mode: 'local' | 'ai';
}

export function Assistant() {
  const { t, settings, apiKey, currentDish, analysis, notify } = useApp();
  const [mode, setMode] = useState<'local' | 'ai'>('local');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [consentOpen, setConsentOpen] = useState(false);
  const [pending, setPending] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  const aiReady = Boolean(settings.ai.provider && apiKey && currentDish);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'nearest' });
  }, [messages, busy]);

  const push = (role: ChatMessage['role'], text: string, messageMode: ChatMessage['mode']) => {
    setMessages((current) => [...current, { id: createId('msg'), role, text, mode: messageMode }]);
  };

  const answerLocally = (question: string) => {
    push('assistant', localAssistantAnswer(question, currentDish, analysis), 'local');
  };

  const answerWithAi = async (question: string) => {
    setConsentOpen(false);
    if (!currentDish || !analysis) {
      answerLocally(question);
      return;
    }
    if (!settings.ai.provider || !apiKey) {
      notify(t('assistant.noKey'), 'error');
      return;
    }
    setBusy(true);
    try {
      const answer = await askAssistant(
        {
          provider: settings.ai.provider,
          apiKey,
          model: settings.ai.model,
          baseUrl: settings.ai.baseUrl,
        },
        currentDish,
        analysisSummary(currentDish, analysis),
        question,
      );
      push('assistant', answer, 'ai');
    } catch (error) {
      push('assistant', error instanceof AiError ? error.message : t('assistant.error'), 'ai');
    } finally {
      setBusy(false);
    }
  };

  const send = (question: string) => {
    const value = question.trim();
    if (!value || busy) return;
    push('user', value, mode);
    setInput('');
    if (mode === 'ai' && aiReady) {
      // Every external request needs its own confirmation.
      setPending(value);
      setConsentOpen(true);
      return;
    }
    answerLocally(value);
  };

  const examples = [
    t('assistant.example1'),
    t('assistant.example2'),
    t('assistant.example3'),
    t('assistant.example4'),
  ];

  return (
    <div className="page stack-lg">
      <header className="page-head">
        <p className="eyebrow">{t('nav.assistant')}</p>
        <h1>{t('assistant.title')}</h1>
        <p className="lead">{t('assistant.subtitle')}</p>
      </header>

      <section className="panel assistant-panel">
        <div className="assistant-head">
          <div className="assistant-context">
            {currentDish ? (
              <>
                <span className="muted">{t('assistant.basedOn')}:</span> <strong>{currentDish.name}</strong>
                {analysis ? (
                  <>
                    {' · '}
                    {analysis.perServingRanges.carbohydrate.low !== null
                      ? `${analysis.perServingRanges.carbohydrate.low}–${analysis.perServingRanges.carbohydrate.high} g`
                      : t('common.unavailable')}
                    {' · '}
                    {t(`results.method.${analysis.method}`)}
                    {' · '}
                    <ConfidenceBadge confidence={analysis.confidence} showLabel />
                  </>
                ) : null}
              </>
            ) : (
              <span>{t('assistant.noDish')}</span>
            )}
          </div>
          <label className="field field-inline">
            <span>{t('common.name')}</span>
            <select
              value={mode}
              onChange={(event) => setMode(event.target.value as 'local' | 'ai')}
              aria-label={t('assistant.title')}
            >
              <option value="local">{t('assistant.modeLocal')}</option>
              <option value="ai" disabled={!aiReady}>
                {t('assistant.modeAi')}
              </option>
            </select>
          </label>
        </div>

        {currentDish?.missingInformation[0] ? (
          <p className="hint">
            {t('assistant.missingDetail')}: {currentDish.missingInformation[0]}
          </p>
        ) : null}
        <p className="hint">{mode === 'ai' ? t('assistant.aiHint') : t('assistant.localHint')}</p>
        {!aiReady ? <p className="hint">{t('assistant.aiDisabled')}</p> : null}

        <div className="chat" aria-live="polite">
          {messages.length === 0 ? <p className="muted">{t('assistant.empty')}</p> : null}
          {messages.map((message) => (
            <div key={message.id} className={`chat-msg chat-${message.role}`}>
              <span className="chat-tag">{message.mode === 'ai' ? t('assistant.modeAi') : t('assistant.modeLocal')}</span>
              <p>{message.text}</p>
            </div>
          ))}
          {busy ? (
            <div className="chat-msg chat-assistant">
              <span className="chat-tag">{t('assistant.modeAi')}</span>
              <p className="muted">{t('assistant.thinking')}</p>
            </div>
          ) : null}
          <div ref={bottomRef} />
        </div>

        <div className="chat-examples">
          {examples.map((example) => (
            <button key={example} type="button" className="chip-btn" onClick={() => setInput(example)}>
              {example}
            </button>
          ))}
        </div>

        <form
          className="chat-form"
          onSubmit={(event) => {
            event.preventDefault();
            send(input);
          }}
        >
          <label className="field">
            <span className="visually-hidden">{t('assistant.placeholder')}</span>
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t('assistant.placeholder')}
            />
          </label>
          <Button variant="primary" type="submit" onClick={() => undefined} disabled={busy || !input.trim()}>
            {t('assistant.send')}
          </Button>
        </form>
        <p className="fine-print">{t('disclaimer.short')}</p>
      </section>

      <AiConsentDialog
        open={consentOpen}
        providerLabel={providerLabel(settings.ai.provider, t)}
        includesImage={false}
        onCancel={() => {
          setConsentOpen(false);
          setPending('');
        }}
        onAccept={() => {
          if (pending) void answerWithAi(pending);
          setPending('');
        }}
        busy={busy}
      />
    </div>
  );
}
