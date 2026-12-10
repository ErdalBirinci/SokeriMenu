import { expect, test } from '@playwright/test';

test('meal view combines dishes into one range and keeps each dish visible', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Load demo dishes' }).click();
  await page.goto('/#/meal');

  await page.getByRole('button', { name: 'Add dishes' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add a dish' });
  await dialog
    .locator('.mini-item', { hasText: 'Homemade burger' })
    .getByRole('button', { name: 'Add' })
    .click();
  await dialog
    .locator('.mini-item', { hasText: 'Chicken pasta' })
    .getByRole('button', { name: 'Add' })
    .click();
  await dialog.getByRole('button', { name: 'Done' }).click();

  await expect(page.getByRole('heading', { name: 'Homemade burger', level: 3 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chicken pasta', level: 3 })).toBeVisible();

  const total = page.locator('.meal-total');
  await expect(total).toContainText('91');
  await expect(total).toContainText('123');
  await expect(total.getByText('Confidence: Medium')).toBeVisible();

  // The selection survives a reload.
  await page.reload();
  await expect(page.locator('.meal-total')).toContainText('91');
});
