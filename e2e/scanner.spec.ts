import { expect, test } from '@playwright/test';

const MENU = `STARTERS
Garlic bread 5.50
Bruschetta 6.00
Toasted bread, tomato, basil and olive oil

MAINS
Chicken pasta 18.50
Grilled salmon with potatoes and lemon butter 24.00
Pizza Margherita 14.00`;

test('menu text becomes dishes with a reviewable analysis', async ({ page }) => {
  await page.goto('/#/scan');
  await page.getByLabel('Menu text').fill(MENU);
  await page.getByLabel('Restaurant or menu name').fill('Trattoria Sole');
  await page.getByRole('button', { name: 'Find dishes' }).click();

  await expect(page.getByRole('heading', { name: 'Dishes found' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Chicken pasta' })).toBeVisible();

  // One ingredient uses the singular; two use the plural.
  const garlicRow = page.locator('.dish-row', { hasText: 'Garlic bread' });
  await expect(garlicRow.getByText('1 ingredient', { exact: true })).toBeVisible();
  const chickenRow = page.locator('.dish-row', { hasText: 'Chicken pasta' });
  await expect(chickenRow.getByText('2 ingredients', { exact: true })).toBeVisible();

  // The hand-entry form must not say "Add ingredient".
  await expect(page.getByRole('button', { name: 'Add dish' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add ingredient' })).toHaveCount(0);
  await chickenRow.getByRole('button', { name: 'Open dish' }).click();

  await expect(page.getByRole('heading', { name: 'Chicken pasta' })).toBeVisible();
  await expect(page.getByText('Trattoria Sole')).toBeVisible();
  await expect(page.getByText('More information is needed for a reliable estimate.').first()).toBeVisible();
  await expect(page.getByText('Portion weight is not stated on the menu.')).toBeVisible();

  // Editing adds a weight and produces a calculated range.
  await page.getByRole('button', { name: 'Edit ingredients' }).click();
  const editor = page.getByRole('dialog', { name: 'Edit dish' });
  await expect(editor).toBeVisible();
  await editor.getByRole('spinbutton', { name: 'Weight (g)', exact: true }).first().fill('200');
  await editor.getByRole('button', { name: 'Save changes' }).click();
  await expect(editor).toBeHidden();
  await expect(page.getByText('200 g').first()).toBeVisible();
});

test('the scanner rejects unreadable input without inventing dishes', async ({ page }) => {
  await page.goto('/#/scan');
  await page.getByLabel('Menu text').fill('  ');
  await page.getByRole('button', { name: 'Find dishes' }).click();
  await expect(page.getByRole('alert')).toContainText('No dishes were found');
});
