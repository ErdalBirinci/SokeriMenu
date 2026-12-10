export interface OcrProgress {
  status: string;
  progress: number;
}

const READY_KEY = 'sokerimenu.ocr.ready.eng';

function ocrAsset(file: string): string {
  return new URL(`ocr/${file}`, document.baseURI).toString();
}

function ocrDirectory(): string {
  return new URL('ocr/', document.baseURI).toString();
}

/**
 * Local OCR with tesseract.js.
 *
 * The worker, core and English language file are served from this app.
 * The browser caches them after the first use, so later scans work offline.
 * Images never leave the device.
 */
export async function recogniseText(
  images: Blob[],
  onProgress?: (progress: OcrProgress) => void,
): Promise<string> {
  const { createWorker } = await import('tesseract.js');
  if (images.length === 0) return '';

  const worker = await createWorker('eng', 1, {
    workerPath: ocrAsset('worker.min.js'),
    corePath: ocrDirectory(),
    langPath: ocrDirectory(),
    gzip: false,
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

/** True when the English OCR files were prepared for offline use on this device. */
export function isOcrPrepared(): boolean {
  try {
    return localStorage.getItem(READY_KEY) !== null;
  } catch {
    return false;
  }
}

/** Download and initialise the OCR files, then stop the worker. */
export async function prepareOcr(): Promise<void> {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    workerPath: ocrAsset('worker.min.js'),
    corePath: ocrDirectory(),
    langPath: ocrDirectory(),
    gzip: false,
  });
  await worker.terminate();
  try {
    localStorage.setItem(READY_KEY, new Date().toISOString());
  } catch {
    /* storage can be blocked; the files still stay in the browser cache */
  }
}
