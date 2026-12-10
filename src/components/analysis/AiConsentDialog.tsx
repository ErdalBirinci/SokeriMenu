import { useApp } from '../../context/AppContext';
import { Modal } from '../common/Modal';

interface Props {
  open: boolean;
  providerLabel: string;
  includesImage: boolean;
  onAccept: () => void;
  onCancel: () => void;
  busy?: boolean;
}

/** Explicit consent before any external AI request. Never shown more than once per request. */
export function AiConsentDialog({ open, providerLabel, includesImage, onAccept, onCancel, busy = false }: Props) {
  const { t } = useApp();
  return (
    <Modal
      open={open}
      title={t('ai.consentTitle', { provider: providerLabel })}
      onClose={onCancel}
      footer={
        <>
          <button type="button" className="btn btn-secondary btn-md" onClick={onCancel} disabled={busy}>
            {t('ai.consentCancel')}
          </button>
          <button type="button" className="btn btn-primary btn-md" onClick={onAccept} disabled={busy}>
            {t('ai.consentAccept')}
          </button>
        </>
      }
    >
      <p>{t('ai.consentText')}</p>
      <ul className="consent-list">
        <li>{t('ai.consentTextData')}</li>
        {includesImage ? <li>{t('ai.consentImage')}</li> : null}
      </ul>
      <p className="hint">{t('ai.consentOnce')}</p>
      <p className="fine-print">{t('settings.aiDisclosure')}</p>
    </Modal>
  );
}
