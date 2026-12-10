import type { Confidence, Range } from '../../types';

type AiProviderId = 'openai' | 'gemini' | 'compatible';

export interface AiCredentials {
  provider: AiProviderId;
  apiKey: string;
  model: string;
  /** Required for OpenAI-compatible providers. */
  baseUrl?: string;
}

export interface AiRequest {
  system: string;
  prompt: string;
  /** Data URLs. Only shown to the provider after explicit consent. */
  images?: string[];
  /** Ask the provider for a JSON-only answer. */
  json?: boolean;
  signal?: AbortSignal;
}

export interface AiProviderClient {
  complete(request: AiRequest): Promise<string>;
}

type AiErrorCode =
  | 'missing-key'
  | 'unsupported'
  | 'network'
  | 'timeout'
  | 'http'
  | 'invalid-response'
  | 'cancelled';

export class AiError extends Error {
  readonly code: AiErrorCode;

  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiError';
    this.code = code;
  }
}

export interface AiDishComponent {
  name: string;
  grams: number | null;
  carbohydrate: Range;
  protein: Range;
  fat: Range;
  fiber: Range;
  energy: Range;
  confidence: Confidence;
  possible: boolean;
}

export interface AiDishPayload {
  dishName: string;
  components: AiDishComponent[];
  assumptions: string[];
  missingInformation: string[];
  confidence: Confidence;
  explicitAllergens: string[];
  notes?: string;
}

export interface AiMenuDishPayload {
  name: string;
  description?: string;
  section?: string;
  price?: string;
  ingredients?: string[];
  explicitAllergens?: string[];
  missingInformation?: string[];
}

export interface AiMenuPayload {
  dishes: AiMenuDishPayload[];
}
