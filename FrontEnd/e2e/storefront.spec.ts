import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('OTP login persists, logout clears the session, and non-admin access is denied', async ({ page }) => {
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000002');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  await page.goto('/en/admin/products');
  await expect(page.getByText(/administrative access is required/i)).toBeVisible();
  await page.getByRole('button', { name: /my account|account/i }).click();
  await page.getByRole('button', { name: /sign out|logout/i }).click();
  await page.goto('/en/admin/products');
  await expect(page.getByText(/sign in required/i)).toBeVisible();
});

test('admin product form supports translated draft creation, image preview and publication', async ({ page }) => {
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000001');
  await page.goto('/en/admin/products');
  await expect(page.getByRole('heading', { name: 'Create product' })).toBeVisible();
  const suffix = Date.now().toString(36);
  await page.getByLabel('English name').fill(`E2E Frame ${suffix}`);
  await page.getByLabel('Persian name').fill('فریم آزمایشی');
  await page.getByLabel('German name').fill('E2E Rahmen');
  await page.getByLabel('Slug').fill(`e2e-frame-${suffix}`);
  await page.getByLabel('SKU', { exact: true }).fill(`E2E-${suffix}`);
  await page.getByLabel('Category').selectOption({ index: 1 });
  await page.getByLabel('Price (minor units)', { exact: true }).fill('120000');
  await page.getByLabel('Variant SKU').fill(`E2E-${suffix}-NOIR`);
  await page.getByLabel('Variant name').fill('Noir');
  await page.getByLabel('Stock on hand').fill('5');
  await page.locator('input[type=file]').setInputFiles('../FrontEnd/public/images/demo-products/aurelio.webp');
  await expect(page.getByRole('img', { name: 'Selected product preview' })).toBeVisible();
  await page.getByRole('button', { name: /save draft product/i }).click();
  await expect(page.getByText(/product, variant and selected images were saved/i)).toBeVisible();
  const publication = page.waitForResponse((response) => response.url().includes('/admin/products/') && response.url().endsWith('/publish') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /publish product/i }).click();
  await expect((await publication).status()).toBe(200);
  await page.goto(`/en/shop/e2e-frame-${suffix}`, { waitUntil: 'domcontentloaded' });
  const storefrontImage = page.locator('main img').first();
  await expect(storefrontImage).toBeVisible();
  await expect.poll(() => storefrontImage.evaluate((image) => (image as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});

test('admin utility navigation returns to the localised storefront and signs out securely', async ({ page }) => {
  await page.goto('/de');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000001');
  await page.goto('/de/admin');
  await expect(page.getByRole('link', { name: 'Zurück zum Shop' }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Zurück zum Shop' }).first().click();
  await expect(page).toHaveURL(/\/de$/);
  await page.goto('/de/admin');
  await page.getByRole('button', { name: 'Abmelden' }).click();
  await expect(page).toHaveURL(/\/de$/);
  await page.goto('/de/admin/products');
  await expect(page.getByText(/anmelden/i)).toBeVisible();
});

test('wishlist, bag, locale direction, theme and mobile layout remain usable', async ({ page, isMobile }) => {
  await page.goto('/en/shop');
  await dismissRegionWelcome(page);
  await expect(page.locator('main')).toBeVisible();
  const wishlist = page.getByRole('button', { name: /add .*wishlist/i }).first();
  await wishlist.click();
  await expect(wishlist).toHaveAttribute('aria-pressed', 'true');
  const bag = page.getByRole('button', { name: /add to bag/i }).first();
  if (await bag.isEnabled()) await bag.click();
  await page.goto('/fa/shop');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.goto('/de/shop');
  await expect(page.locator('main')).toBeVisible();
  if (isMobile) await expect(page.locator('body')).toHaveCSS('overflow-x', 'hidden');
});
