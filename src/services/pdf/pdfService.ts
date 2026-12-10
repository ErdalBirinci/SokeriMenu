/**
 * PDF handling with pdf.js.
 * Text-based menus are read locally. Scanned pages are rendered to images and
 * sent to the local OCR path instead of an external service.
 */

interface PdfExtraction {
  text: string;
  pageCount: number;
  /** Rendered page images for pages without a text layer. */
  scannedPages: Blob[];
}

export async function extractPdf(file: File, onProgress?: (progress: number) => void): Promise<PdfExtraction> {
  const pdfjs = await import('pdfjs-dist');
  const workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc;

  const data = new Uint8Array(await file.arrayBuffer());
  const pdfDocument = await pdfjs.getDocument({ data, isEvalSupported: false }).promise;
  const textParts: string[] = [];
  const scannedPages: Blob[] = [];

  for (let pageNumber = 1; pageNumber <= pdfDocument.numPages; pageNumber += 1) {
    const page = await pdfDocument.getPage(pageNumber);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join('\n')
      .replace(/\n{2,}/g, '\n')
      .trim();

    if (pageText.length >= 40) {
      textParts.push(pageText);
    } else {
      const viewport = page.getViewport({ scale: 2 });
      const canvas = document.createElement('canvas');
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      const context = canvas.getContext('2d');
      if (context) {
        await page.render({ canvasContext: context, viewport }).promise;
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9));
        if (blob) scannedPages.push(blob);
      }
    }
    onProgress?.(pageNumber / pdfDocument.numPages);
  }

  const count = pdfDocument.numPages;
  await pdfDocument.destroy();
  return { text: textParts.join('\n\n'), pageCount: count, scannedPages };
}
