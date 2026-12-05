import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('administrator can publish and archive a translated collection with an ordered catalogue', async ({ page }) => {
  const suffix = Date.now().toString(36);
  const name = `E2E Collection ${suffix}`;
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000003');
  await page.goto('/en/admin/collections');
  await expect(page.getByRole('heading', { name: 'Collections' })).toBeVisible();

  await page.getByRole('button', { name: 'Create collection' }).first().click();
  await page.getByLabel('Slug').fill(`e2e-collection-${suffix}`);
  await page.getByLabel('en name').fill(name);
  await page.getByLabel('fa name').fill(`مجموعه ${suffix}`);
  await page.getByLabel('de name').fill(`Kollektion ${suffix}`);
  await page.getByLabel('en description').fill('An English collection description.');
  await page.getByLabel('fa description').fill('توضیح فارسی مجموعه.');
  await page.getByLabel('de description').fill('Eine deutsche Kollektionsbeschreibung.');
  await page.getByLabel('SEO title').fill(`SEO ${name}`);
  await page.getByLabel('SEO description').fill('A concise collection search description.');
  await page.getByLabel('Cover image').setInputFiles('public/images/collections/hero-collections.webp');
  await expect(page.getByAltText('Collection cover preview')).toBeVisible();
  const created = page.waitForResponse((response) => response.url().endsWith('/admin/collections') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Create collection' }).last().click();
  expect((await created).status()).toBe(201);

  const addProduct = page.getByLabel('Add product');
  await addProduct.selectOption({ index: 1 });
  await addProduct.selectOption({ index: 1 });
  const savedProducts = page.waitForResponse((response) => /\/admin\/collections\/[^/]+\/products$/.test(response.url()) && response.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Save product order' }).click();
  expect((await savedProducts).status()).toBe(200);

  const collectionRow = page.locator('tr').filter({ hasText: name });
  await expect(collectionRow.getByRole('button', { name: 'Publish' })).toBeEnabled();
  const published = page.waitForResponse((response) => /\/admin\/collections\/[^/]+\/publish$/.test(response.url()));
  await collectionRow.getByRole('button', { name: 'Publish' }).click();
  expect((await published).status()).toBe(200);
  await page.goto('/en/collections');
  await expect(page.getByRole('tab', { name })).toBeVisible();
  await expect(page.getByRole('heading', { name, level: 3 })).toBeVisible();
  await page.goto('/fa/collections');
  await expect(page.getByRole('tab', { name: `مجموعه ${suffix}` })).toBeVisible();

  await page.goto('/en/admin/collections');
  await page.locator('tr').filter({ hasText: name }).getByRole('button', { name }).click();
  const archivedRow = page.locator('tr').filter({ hasText: name });
  await expect(archivedRow.getByRole('button', { name: 'Archive' })).toBeEnabled();
  const archived = page.waitForResponse((response) => /\/admin\/collections\/[^/]+\/archive$/.test(response.url()));
  await archivedRow.getByRole('button', { name: 'Archive' }).click();
  expect((await archived).status()).toBe(200);
  await page.goto('/en/collections');
  await expect(page.getByRole('tab', { name })).toHaveCount(0);
});
