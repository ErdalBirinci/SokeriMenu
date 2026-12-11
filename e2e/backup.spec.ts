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

  // Three outcome notes, so the restored summary would be able to show a pattern.
  for (let index = 0; index < 3; index += 1) {
    await page.getByRole('button', { name: 'More carbohydrate than estimated' }).click();
    await page.getByRole('button', { name: 'Save note' }).click();
    await expect(page.getByText('Note saved on this device.').first()).toBeVisible();
  }

  // A saved menu on the shelf, with its own local record.
  await page.goto('/#/scan');
  await page.getByLabel('Menu text').fill('MAINS\nChicken pasta 18.50');
  await page.getByLabel('Restaurant or menu name').fill('Backup Bistro');
  await page.getByRole('button', { name: 'Find dishes' }).click();
  await page.getByRole('button', { name: 'Save this menu' }).click();
  await expect(page.locator('p.hint', { hasText: 'Menu saved on this device.' })).toBeVisible();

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

  await page.goto('/#/menus');
  await expect(page.getByText('Backup Bistro')).toBeVisible();

  const outcomeCount = await page.evaluate(async () => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('sokerimenu');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    return await new Promise<number>((resolve, reject) => {
      const request = db.transaction('outcomes', 'readonly').objectStore('outcomes').count();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  });
  expect(outcomeCount).toBe(3);
});
