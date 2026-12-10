import { expect, test } from '@playwright/test';

test('library backup exports as JSON and imports again', async ({ page }) => {
  await page.goto('/#/manual');
  await page.getByLabel('Dish name').fill('Backup dish');
  await page.getByLabel('Search the reference table').fill('cooked pasta');
  await page.getByRole('button', { name: /Cooked pasta/ }).click();
  await page.getByLabel('Weight (g)', { exact: true }).fill('180');
  await page.getByRole('button', { name: 'Calculate' }).click();
  await page.getByRole('button', { name: 'Save to library' }).click();
  await expect(page.getByText('Saved to your library')).toBeVisible();

  await page.goto('/#/settings');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Export all data (JSON)' }).click(),
  ]);
  const file = await download.path();
  expect(file).toBeTruthy();

  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete all app data' }).click();
  await expect(page.getByText('All local data was deleted.')).toBeVisible();

  await page.goto('/#/library');
  await expect(page.getByText('Your library is empty. Save an analysis to keep it.')).toBeVisible();

  await page.goto('/#/settings');
  await page.locator('input[type="file"]').last().setInputFiles(file!);
  await expect(page.getByText(/Imported 1 dishes/)).toBeVisible();

  await page.goto('/#/library');
  await expect(page.getByRole('heading', { name: 'Backup dish' })).toBeVisible();
});
