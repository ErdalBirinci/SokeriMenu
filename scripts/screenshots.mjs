/**
 * Capture README screenshots from the production build.
 * Usage: node scripts/screenshots.mjs http://127.0.0.1:4174
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const base = process.argv[2] ?? 'http://127.0.0.1:4174';
const outDir = fileURLToPath(new URL('../docs/screenshots/', import.meta.url));

await mkdir(outDir, { recursive: true });

const MENU = `STARTERS
Garlic bread 5.50
Bruschetta 6.00
Toasted bread, tomato, basil and olive oil

MAINS
Chicken pasta 18.50
Grilled salmon with potatoes and lemon butter 24.00
Pizza Margherita 14.00`;

async function tidy(page) {
  // Sticky headers and toasts distort full-page screenshots.
  await page.addStyleTag({
    content: '.site-header{position:static !important} .toast-region{display:none !important}',
  });
}

async function shot(page, name, fullPage = false) {
  await tidy(page);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${outDir}${name}`, fullPage });
}

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(base, { waitUntil: 'networkidle' });
await shot(page, 'dashboard.png');

const demoButton = page.getByRole('button', { name: 'Load demo dishes' });
if (await demoButton.count()) {
  await demoButton.click();
  await page.waitForTimeout(400);
  await page.goto(`${base}/#/results`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  await shot(page, 'analysis.png', true);

  await page.getByRole('button', { name: 'Add to comparison' }).click();
  await page.goto(`${base}/#/compare`, { waitUntil: 'networkidle' });
  await shot(page, 'comparison.png');

  await page.goto(`${base}/#/library`, { waitUntil: 'networkidle' });
  await shot(page, 'library.png');

  await page.goto(`${base}/#/meal`, { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'Add dishes' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add a dish' });
  for (const name of ['Homemade burger', 'Chicken pasta']) {
    await dialog.locator('.mini-item', { hasText: name }).getByRole('button', { name: 'Add' }).click();
  }
  await dialog.getByRole('button', { name: 'Done' }).click();
  await shot(page, 'meal.png', true);
}

await page.goto(`${base}/#/scan`, { waitUntil: 'networkidle' });
await page.getByLabel('Menu text').fill(MENU);
await page.getByRole('button', { name: 'Find dishes' }).click();
await page.waitForTimeout(300);
await shot(page, 'scanner.png', true);

const mobile = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
const mobilePage = await mobile.newPage();
await mobilePage.goto(base, { waitUntil: 'networkidle' });
await shot(mobilePage, 'mobile-dashboard.png');

await mobile.close();
await context.close();
await browser.close();
console.log(`Screenshots written to ${outDir}`);
