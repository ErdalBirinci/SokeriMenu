import { expect, test } from '@playwright/test';

test('manual entry calculates, scales and saves a dish', async ({ page }) => {
  await page.goto('/#/manual');

  await page.getByLabel('Dish name').fill('Rice bowl');
  await page.getByLabel('Search the reference table').fill('rice');
  await page.getByRole('button', { name: /Cooked white rice/ }).click();
  await page.getByLabel('Weight (g)', { exact: true }).fill('150');
  await page.getByRole('button', { name: 'Calculate' }).click();

  await expect(page.getByRole('heading', { name: 'Rice bowl' })).toBeVisible();
  // 150 g cooked rice → 42 g carbohydrate, ±10 % → 37–47 g.
  await expect(page.getByText('37–47 g').first()).toBeVisible();
  await expect(page.getByText('Estimated nutrients').first()).toBeVisible();

  // Portion adjuster halves the weight and the values.
  await page.getByRole('button', { name: 'Half' }).click();
  await expect(page.getByLabel('Total weight (g)')).toHaveValue('75');
  await expect(page.getByText('18–24 g').first()).toBeVisible();

  await page.getByRole('button', { name: 'Save to library' }).click();
  await expect(page.getByText('Saved to your library')).toBeVisible();

  await page.reload();
  await page.goto('/#/library');
  await expect(page.getByRole('heading', { name: 'Rice bowl' })).toBeVisible();
  await expect(page.getByText('1 saved dish', { exact: true })).toBeVisible();
});

test('a saved dish can be added to the comparison view', async ({ page }) => {
  await page.goto('/#/manual');
  await page.getByLabel('Dish name').fill('Bread plate');
  await page.getByLabel('Search the reference table').fill('baguette');
  await page.getByRole('button', { name: /Baguette/ }).click();
  await page.getByLabel('Weight (g)', { exact: true }).fill('60');
  await page.getByRole('button', { name: 'Calculate' }).click();
  await page.getByRole('button', { name: 'Add to comparison' }).click();
  await page.goto('/#/compare');
  await expect(page.getByRole('columnheader', { name: /Bread plate/ })).toBeVisible();
  await expect(page.getByText('A dish with a lower value is not medically safer.')).toBeVisible();
});
