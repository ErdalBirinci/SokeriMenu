import type { Settings } from '../types';
import type { Translate } from '../i18n';

export function providerLabel(provider: Settings['ai']['provider'], t: Translate): string {
  if (provider === 'openai') return t('settings.providerOpenai');
  if (provider === 'gemini') return t('settings.providerGemini');
  if (provider === 'compatible') return t('settings.providerCompatible');
  return t('settings.providerNone');
}
