import { AiError } from './types';
import type { AiCredentials, AiProviderClient, AiRequest } from './types';

const DEFAULT_TIMEOUT_MS = 60_000;

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): { signal: AbortSignal; clear: () => void } {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new DOMException('Request timed out', 'TimeoutError')), timeoutMs);
  const onAbort = () => controller.abort(signal?.reason);
  signal?.addEventListener('abort', onAbort, { once: true });
  return {
    signal: controller.signal,
    clear: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    },
  };
}

function dataUrlToInline(dataUrl: string): { mimeType: string; data: string } {
  const match = /^data:([^;]+);base64,(.*)$/s.exec(dataUrl);
  if (!match) throw new AiError('invalid-response', 'The image could not be encoded for the provider.');
  return { mimeType: match[1]!, data: match[2]! };
}

function openAiLike(credentials: AiCredentials): AiProviderClient {
  return {
    async complete(request: AiRequest): Promise<string> {
      const base = credentials.baseUrl?.replace(/\/+$/, '') || 'https://api.openai.com/v1';
      const { signal, clear } = withTimeout(request.signal, DEFAULT_TIMEOUT_MS);
      try {
        const content: Array<Record<string, unknown>> = [{ type: 'text', text: request.prompt }];
        for (const image of request.images ?? []) {
          content.push({ type: 'image_url', image_url: { url: image } });
        }
        const body: Record<string, unknown> = {
          model: credentials.model,
          temperature: 0.2,
          max_tokens: 1800,
          messages: [
            { role: 'system', content: request.system },
            { role: 'user', content: request.images?.length ? content : request.prompt },
          ],
        };
        if (request.json) body.response_format = { type: 'json_object' };

        const response = await fetch(`${base}/chat/completions`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${credentials.apiKey}`,
          },
          body: JSON.stringify(body),
          signal,
        });
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new AiError('http', `The AI provider returned HTTP ${response.status}. ${detail.slice(0, 200)}`);
        }
        const data = (await response.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const text = data.choices?.[0]?.message?.content;
        if (!text) throw new AiError('invalid-response', 'The AI provider returned an empty answer.');
        return text;
      } catch (error) {
        throw normaliseNetworkError(error);
      } finally {
        clear();
      }
    },
  };
}

function gemini(credentials: AiCredentials): AiProviderClient {
  return {
    async complete(request: AiRequest): Promise<string> {
      const { signal, clear } = withTimeout(request.signal, DEFAULT_TIMEOUT_MS);
      try {
        const parts: Array<Record<string, unknown>> = [{ text: request.prompt }];
        for (const image of request.images ?? []) {
          const inline = dataUrlToInline(image);
          parts.push({ inlineData: inline });
        }
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(credentials.model)}:generateContent`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-goog-api-key': credentials.apiKey,
            },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: request.system }] },
              contents: [{ role: 'user', parts }],
              generationConfig: {
                temperature: 0.2,
                maxOutputTokens: 2048,
                ...(request.json ? { responseMimeType: 'application/json' } : {}),
              },
            }),
            signal,
          },
        );
        if (!response.ok) {
          const detail = await response.text().catch(() => '');
          throw new AiError('http', `The AI provider returned HTTP ${response.status}. ${detail.slice(0, 200)}`);
        }
        const data = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const text = (data.candidates?.[0]?.content?.parts ?? [])
          .map((part) => part.text ?? '')
          .join('')
          .trim();
        if (!text) throw new AiError('invalid-response', 'The AI provider returned an empty answer.');
        return text;
      } catch (error) {
        throw normaliseNetworkError(error);
      } finally {
        clear();
      }
    },
  };
}

function normaliseNetworkError(error: unknown): AiError {
  if (error instanceof AiError) return error;
  if (error instanceof DOMException && error.name === 'AbortError') {
    // AbortController reasons are not consistent across browsers, so the
    // message decides whether the user cancelled or the request timed out.
    const reason = String(error.message || '');
    return reason.includes('timed out')
      ? new AiError('timeout', 'The AI request timed out. Try again or use local mode.')
      : new AiError('cancelled', 'The AI request was cancelled.');
  }
  if (error instanceof Error) {
    return new AiError('network', `The AI request failed: ${error.message}`);
  }
  return new AiError('network', 'The AI request failed. Check your connection and provider settings.');
}

export function createProvider(credentials: AiCredentials): AiProviderClient {
  if (!credentials.apiKey || credentials.apiKey.trim().length < 8) {
    throw new AiError('missing-key', 'Add an API key for the provider first.');
  }
  if (!credentials.model.trim()) {
    throw new AiError('missing-key', 'Add a model name for the provider first.');
  }
  if (credentials.provider === 'gemini') return gemini(credentials);
  if (credentials.provider === 'compatible' && !credentials.baseUrl) {
    throw new AiError('unsupported', 'An OpenAI-compatible provider needs a base URL.');
  }
  return openAiLike(credentials);
}
