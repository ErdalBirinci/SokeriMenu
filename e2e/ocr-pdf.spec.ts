import { expect, test } from '@playwright/test';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Build a small, valid PDF with a real text layer, so pdf.js can extract it. */
function buildPdf(lines: string[]): Buffer {
  const escape = (value: string) => value.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const content = lines
    .map((line, index) => `BT /F1 26 Tf 72 ${760 - index * 42} Td (${escape(line)}) Tj ET`)
    .join('\n');

  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(content, 'latin1')} >>\nstream\n${content}\nendstream`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefStart = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'latin1');
}

test('a menu photo goes through OCR and a PDF menu goes through text extraction', async ({ page }) => {
  test.setTimeout(300_000);
  const dir = await mkdtemp(join(tmpdir(), 'sokeri-e2e-'));
  const imagePath = join(dir, 'menu.png');
  const pdfPath = join(dir, 'menu.pdf');

  try {
    // Draw a clean, high-contrast menu image in the browser and save it as PNG.
    await page.goto('about:blank');
    const dataUrl = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 1000;
      canvas.height = 560;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas is not available');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#111111';
      const lines = ['STARTERS', 'Garlic bread 5.50', 'Tomato soup 7.00', 'MAINS', 'Chicken pasta 18.50'];
      lines.forEach((line, index) => {
        context.font = index === 0 || index === 3 ? 'bold 48px sans-serif' : '40px sans-serif';
        context.fillText(line, 60, 90 + index * 95);
      });
      return canvas.toDataURL('image/png');
    });
    await writeFile(imagePath, Buffer.from(dataUrl.split(',')[1]!, 'base64'));
    await writeFile(
      pdfPath,
      buildPdf(['PIZZA', 'Pizza Margherita 14.00', 'Pizza Diavola 16.00']),
    );

    await page.goto('/#/scan');
    // A fresh browser context must start without saved menu text, so any text below
    // can only come from OCR or PDF extraction.
    await expect(page.getByLabel('Menu text')).toHaveValue('');
    const fileInput = page.locator('input[type="file"]').first();

    // 1. The image is read by local OCR.
    await fileInput.setInputFiles(imagePath);
    await expect(page.locator('.page-card img')).toBeVisible();
    await page.getByRole('button', { name: 'Read menu text' }).click();
    await expect(page.getByLabel('Menu text')).toHaveValue(/Garlic bread/i, { timeout: 240_000 });

    await page.getByRole('button', { name: 'Find dishes' }).click();
    await expect(page.getByRole('heading', { name: 'Dishes found' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Garlic bread/i })).toBeVisible();

    // 2. The PDF text layer is extracted locally, then both menus are parsed together.
    await fileInput.setInputFiles(pdfPath);
    await expect(page.getByLabel('Menu text')).toHaveValue(/Pizza Margherita/i, { timeout: 60_000 });
    await page.getByRole('button', { name: 'Find dishes' }).click();

    await expect(page.getByRole('heading', { name: /Pizza Margherita/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Garlic bread/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Chicken pasta/i })).toBeVisible();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
