import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('administrator can create, edit, disable and remove a product promotion', async ({ page }) => {
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000005');
  await page.goto('/en/admin/promotions');
  await expect(page.getByRole('heading', { name: 'Promotions' })).toBeVisible();
  await page.getByLabel('Product').selectOption({ index: 1 });
  await page.getByLabel('Amount').fill('25');
  const created = page.waitForResponse((response) => response.url().endsWith('/admin/promotions') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Create promotion' }).click();
  expect((await created).status()).toBe(201);
  await expect(page.getByText('25%').last()).toBeVisible();
  page.once('dialog', (dialog) => dialog.accept('20'));
  await page.getByRole('button', { name: 'Edit' }).last().click();
  await expect(page.getByText('20%').last()).toBeVisible();
  await page.getByRole('button', { name: 'Disable' }).last().click();
  await expect(page.getByText('Inactive').last()).toBeVisible();
  await page.getByRole('button', { name: 'Remove' }).last().click();
  await expect(page.getByText('20%')).toHaveCount(0);
});
