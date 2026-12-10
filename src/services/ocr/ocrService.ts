import type { Language } from '../../types';

export interface OcrProgress {
  status: string;
  progress: number;
}

const OCR_LANGUAGE: Record<Language, string> = { en: 'eng', fi: 'fin', tr: 'tur' };

/**
 * Local OCR with tesseract.js.
 *
 * The engine and language data are downloaded once from the tesseract.js CDN
 * (jsDelivr) and cached by the browser. Images never leave the device.
 * See PRIVACY.md for the exact request list.
 */
export async function recogniseText(
  images: Blob[],
  onProgress?: (progress: OcrProgress) => void,
  language: Language = 'en',
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  if (images.length === 0) return '';

  const worker = await createWorker(OCR_LANGUAGE[language], 1, {
    logger: (message: { status?: string; progress?: number }) => {
      onProgress?.({ status: message.status ?? 'working', progress: message.progress ?? 0 });
    },
  });

  try {
    const pages: string[] = [];
    for (let index = 0; index < images.length; index += 1) {
      if (images.length > 1) {
        onProgress?.({ status: `page ${index + 1} of ${images.length}`, progress: index / images.length });
      }
      const result = await worker.recognize(images[index]!);
      pages.push(result.data.text.trim());
    }
    return pages.filter(Boolean).join('\n\n');
  } finally {
    await worker.terminate();
  }
}
