import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('administrator publishes translated boutique content and can remove it from the storefront', async ({ page }) => {
  const suffix = Date.now().toString(36);
  const title = `Boutique CMS ${suffix}`;
  const body = `Published CMS body ${suffix}`;

  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000007');
  await page.goto('/en/admin/cms');
  await expect(page.getByRole('heading', { name: 'Content' })).toBeVisible();

  await page.getByRole('button', { name: 'New section' }).click();
  await page.getByLabel('Section').selectOption('boutique');
  await page.getByLabel('Position').fill('7');
  const englishFields = page.getByRole('group', { name: 'EN' });
  await englishFields.getByLabel('Heading').fill(title);
  await englishFields.getByLabel('Body').fill(body);
  await englishFields.getByLabel('CTA label').fill('Discover the edit');
  await englishFields.getByLabel('CTA link').fill('/collections');
  const created = page.waitForResponse((response) => response.url().endsWith('/admin/cms') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Save draft' }).click();
  expect((await created).status()).toBe(201);

  const row = page.locator('tr').filter({ hasText: 'boutique' });
  await row.click();
  const published = page.waitForResponse((response) => /\/admin\/cms\/[^/]+\/publish$/.test(response.url()) && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Publish', exact: true }).click();
  expect((await published).status()).toBe(200);

  await page.goto('/en/boutique');
  await expect(page.getByRole('heading', { name: title })).toBeVisible();
  await expect(page.getByText(body)).toBeVisible();

  await page.goto('/en/admin/cms');
  await page.locator('tr').filter({ hasText: 'boutique' }).click();
  await page.getByLabel('Visible').uncheck();
  const hidden = page.waitForResponse((response) => /\/admin\/cms\/[^/]+$/.test(response.url()) && response.request().method() === 'PATCH');
  await page.getByRole('button', { name: 'Save draft' }).click();
  expect((await hidden).status()).toBe(200);
  await page.goto('/en/boutique');
  await expect(page.getByRole('heading', { name: title })).toHaveCount(0);
});
