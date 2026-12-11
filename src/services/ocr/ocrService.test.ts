import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { createWorkerMock } = vi.hoisted(() => ({ createWorkerMock: vi.fn() }));

vi.mock('tesseract.js', () => ({ createWorker: createWorkerMock }));

const store = new Map<string, string>();

beforeEach(() => {
  createWorkerMock.mockReset();
  createWorkerMock.mockResolvedValue({
    recognize: vi.fn(async () => ({ data: { text: ' Mercimek Çorbası ' } })),
    terminate: vi.fn(async () => undefined),
  });
  store.clear();
  vi.stubGlobal('document', { baseURI: 'http://localhost/SokeriMenu/' });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

async function service() {
  return import('./ocrService');
}

describe('ocrService language selection', () => {
  it('loads the local English language by default', async () => {
    const { recogniseText } = await service();
    const text = await recogniseText([new Blob(['x'])]);

    expect(text).toBe('Mercimek Çorbası');
    expect(createWorkerMock).toHaveBeenCalledTimes(1);
    const [language, , options] = createWorkerMock.mock.calls[0] as [string, number, { langPath: string }];
    expect(language).toBe('eng');
    expect(options.langPath).toBe('http://localhost/SokeriMenu/ocr/');
  });

  it('loads the bundled Turkish language when asked', async () => {
    const { recogniseText } = await service();
    await recogniseText([new Blob(['x'])], undefined, 'tur');

    const [language] = createWorkerMock.mock.calls[0] as [string];
    expect(language).toBe('tur');
  });

  it('remembers preparation per language', async () => {
    const { isOcrPrepared, prepareOcr } = await service();
    expect(isOcrPrepared('tur')).toBe(false);

    await prepareOcr('tur');
    expect(createWorkerMock.mock.calls[0]?.[0]).toBe('tur');
    expect(isOcrPrepared('tur')).toBe(true);
    expect(isOcrPrepared('eng')).toBe(false);
  });
});
