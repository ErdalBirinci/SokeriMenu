import type { Dish } from '../../types';
import { AiError } from './types';
import type { AiCredentials, AiDishPayload, AiMenuDishPayload } from './types';
import { createProvider } from './providers';
import { assistantPrompt, assistantSystemPrompt, foodPhotoPrompt, menuExtractionPrompt } from './prompts';
import { guardAssistantText, parseAiDish, parseAiMenu } from './parse';

/** External request 1: extract dish structure from OCR or PDF text. */
export async function extractMenuWithAi(
  credentials: AiCredentials,
  menuText: string,
  signal?: AbortSignal,
): Promise<AiMenuDishPayload[]> {
  if (menuText.trim().length < 10) throw new AiError('invalid-response', 'There is no menu text to analyse.');
  const provider = createProvider(credentials);
  const raw = await provider.complete({
    system:
      'You extract restaurant menu data. You never invent dishes, prices or portion sizes. Answer with JSON only. Write user-facing lists in English.',
    prompt: menuExtractionPrompt(menuText),
    json: true,
    signal,
  });
  return parseAiMenu(raw).dishes;
}

/** External request 2: analyse a meal photo. The image is sent only after consent. */
export async function analyseFoodPhoto(
  credentials: AiCredentials,
  imageDataUrl: string,
  userNote: string,
  signal?: AbortSignal,
): Promise<AiDishPayload> {
  const provider = createProvider(credentials);
  const raw = await provider.complete({
    system: 'You are a careful food description assistant. You separate visible components and give wide, clearly uncertain ranges. You never give medical or insulin advice.',
    prompt: foodPhotoPrompt(userNote),
    images: [imageDataUrl],
    json: true,
    signal,
  });
  return parseAiDish(raw);
}

/** External request 3: the contextual assistant. Text only, no images. */
export async function askAssistant(
  credentials: AiCredentials,
  dish: Dish,
  summary: string,
  question: string,
  signal?: AbortSignal,
): Promise<string> {
  const provider = createProvider(credentials);
  const raw = await provider.complete({
    system: assistantSystemPrompt(),
    prompt: assistantPrompt(question.slice(0, 1000), dish, summary),
    signal,
  });
  return guardAssistantText(raw);
}

/** Check a provider with a tiny text-only request before the user sends real data. */
export async function testProvider(credentials: AiCredentials): Promise<string> {
  const provider = createProvider(credentials);
  const raw = await provider.complete({
    system: 'Reply with the single word: ready',
    prompt: 'Connection test.',
    json: false,
  });
  return raw.trim().slice(0, 80);
}
