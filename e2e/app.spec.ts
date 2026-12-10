import { expect, test } from '@playwright/test';

test('dashboard is usable and local features work offline', async ({ page, context }) => {
  await page.goto('/');
  await expect(page.getByText('What are you eating today?')).toBeVisible();
  await expect(page.getByText('Your records stay in this browser.').first()).toBeVisible();

  await context.setOffline(true);
  await page.getByRole('link', { name: 'Enter manually', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Manual food entry' })).toBeVisible();
  await context.setOffline(false);
});

test('assistant answers locally without a provider', async ({ page }) => {
  await page.goto('/', { waitUntil: 'networkidle' });
  const requests: string[] = [];
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith('http://127.0.0.1:4173')) requests.push(url);
  });

  await page.goto('/#/assistant');
  await page.getByRole('button', { name: 'What is the difference between total carbohydrate and fibre?' }).click();
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Total carbohydrate includes fibre.')).toBeVisible();
  expect(requests).toEqual([]);
});

test('language switch and full data deletion work', async ({ page }) => {
  await page.goto('/#/settings');
  await page.locator('.lang-select select').selectOption('fi');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fi');
  await page.locator('.lang-select select').selectOption('en');

  await page.goto('/#/library');
  await expect(page.getByText('Your library is empty. Save an analysis to keep it.')).toBeVisible();

  await page.goto('/#/settings');
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete all app data' }).click();
  await expect(page.getByText('All local data was deleted.')).toBeVisible();
});
