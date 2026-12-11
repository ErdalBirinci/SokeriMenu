import { expect, test } from '@playwright/test';

const MENU = `STARTERS
Garlic bread 5.50
Bruschetta 6.00

MAINS
Chicken pasta 18.50`;

test('a menu can be saved, reopened from the shelf and deleted', async ({ page }) => {
  await page.goto('/#/scan');
  await page.getByLabel('Menu text').fill(MENU);
  await page.getByLabel('Restaurant or menu name').fill('Trattoria Sole');
  await page.getByRole('button', { name: 'Find dishes' }).click();

  await page.getByRole('button', { name: 'Save this menu' }).click();
  await expect(page.locator('p.hint', { hasText: 'Menu saved on this device.' })).toBeVisible();

  await page.getByRole('link', { name: 'Open saved menus' }).click();
  await expect(page.getByRole('heading', { name: 'Saved menus', level: 1 })).toBeVisible();
  await expect(page.getByText('Trattoria Sole')).toBeVisible();
  await expect(page.getByText('3 dishes', { exact: true })).toBeVisible();

  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Dishes found' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Garlic bread' })).toBeVisible();

  await page.goto('/#/menus');
  page.once('dialog', (dialog) => void dialog.accept());
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await expect(page.getByText('No saved menus yet.')).toBeVisible();
});

test('the question card switches language and prints', async ({ page }) => {
  await page.goto('/#/questions');
  await expect(page.getByRole('heading', { name: 'What the menu does not say', level: 1 })).toBeVisible();
  await expect(page.getByText('How much does one portion weigh?')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Print this card' })).toBeVisible();

  await page.getByRole('button', { name: 'Türkçe' }).click();
  await expect(page.getByText('Bir porsiyon kaç gram?')).toBeVisible();
  await expect(page.getByText('An educational aid, not medical advice.')).toBeVisible();
});
