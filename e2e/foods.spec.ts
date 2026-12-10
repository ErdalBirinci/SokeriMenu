import { expect, test } from '@playwright/test';

test('a custom food with a source can be saved and found in the editor', async ({ page }) => {
  await page.goto('/#/ingredients');
  await page.getByLabel('Food name').fill('Test energy bar');
  await page.getByLabel('Carbohydrate / 100 g').fill('42');
  await page.getByLabel('Source name').fill('Pack label');
  await page.getByRole('button', { name: 'Save food' }).click();
  await expect(page.getByText('Food saved.')).toBeVisible();
  await expect(page.getByText('Test energy bar')).toBeVisible();
  await expect(page.getByText(/Pack label/)).toBeVisible();

  await page.goto('/#/manual');
  await page.getByLabel('Search the reference table').fill('Test energy bar');
  const result = page.getByRole('button', { name: /Test energy bar/ });
  await expect(result).toContainText('My food');
  await result.click();
  await expect(page.locator('.ingredient-row', { hasText: 'Test energy bar' })).toBeVisible();
});
