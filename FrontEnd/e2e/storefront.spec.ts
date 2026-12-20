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
  await page.goto('/en/account');
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeVisible();
  const accountMenu = page.getByRole('button', { name: 'Account menu' });
  await accountMenu.focus();
  await page.keyboard.press('Enter');
  await expect(accountMenu).toHaveAttribute('aria-expanded', 'true');
  const signOut = page.getByRole('menuitem', { name: /log ?out|sign out/i });
  await expect(signOut).toBeVisible();
  await signOut.focus();
  await expect(signOut).toBeFocused();
  const logoutResponse = page.waitForResponse((response) => response.url().endsWith('/auth/logout') && response.request().method() === 'POST');
  await page.keyboard.press('Enter');
  const response = await logoutResponse;
  expect(response.request().headers()['x-csrf-token']).toBeTruthy();
  expect(response.status()).toBe(204);
  await expect(page.getByRole('button', { name: 'My account', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Account menu' })).toBeHidden();
  await expect.poll(() => page.evaluate(async () => (await fetch('http://127.0.0.1:3101/api/v1/auth/me', { credentials: 'include' })).status)).toBe(401);
  await page.goto('/en/account');
  await expect(page.getByText(/could not load your account/i)).toBeVisible();
  await page.goto('/en/admin/products');
  await expect(page.getByText(/sign in to continue/i)).toBeVisible();
});

test('admin product form supports translated draft creation, image preview and publication', async ({ page }) => {
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000008');
  await page.goto('/en/admin/products');
  await page.getByRole('link', { name: 'Create product' }).click();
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
  await page.context().addCookies([{ name: 'vybern_region_preference', value: 'global', url: 'http://127.0.0.1:3100' }]);
  await page.goto('/de');
  await signInWithDevelopmentOtp(page, '+989100000009', 'Mein Konto');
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
  const wishlist = page.locator('[data-shop-wishlist]').first();
  await expect(wishlist).toHaveAccessibleName(/add .*wishlist/i);
  await wishlist.click();
  await expect(wishlist).toHaveAttribute('aria-pressed', 'true');
  await expect(wishlist).toHaveAccessibleName(/remove .*wishlist/i);
  const bag = page.getByRole('button', { name: /add to bag/i }).first();
  if (await bag.isEnabled()) await bag.click();
  await page.goto('/fa/shop');
  await expect(page.locator('html')).toHaveAttribute('dir', 'rtl');
  await page.goto('/de/shop');
  await expect(page.locator('main')).toBeVisible();
  if (isMobile) await expect(page.locator('body')).toHaveCSS('overflow-x', 'hidden');
});

test('authenticated checkout reaches the localised mock-payment result', async ({ page }) => {
  await page.goto('/en/shop');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, `+989${String(Date.now()).slice(-9)}`);
  await page.evaluate(async () => {
    const csrf = document.cookie.split('; ').find((item) => item.startsWith('vybern_session_csrf='))?.split('=')[1];
    const response = await fetch('http://127.0.0.1:3101/api/v1/account/addresses', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf ?? '') }, body: JSON.stringify({ firstName: 'E2E', lastName: 'Buyer', phone: '+989121234567', addressLine1: '1 Test Street', city: 'Tehran', province: 'Tehran', postalCode: '1234567890', isDefault: true }) });
    if (!response.ok) throw new Error(`Address setup failed: ${response.status}`);
  });
  const added = page.waitForResponse((response) => response.url().endsWith('/cart/items?locale=en') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /add to bag/i }).first().click();
  expect((await added).status()).toBe(200);
  await page.getByRole('button', { name: /shopping bag/i }).click();
  const initiated = page.waitForResponse((response) => response.url().endsWith('/payments') && response.request().method() === 'POST');
  await page.getByRole('button', { name: /continue to secure payment/i }).click();
  const initiation = await initiated;
  expect(initiation.status()).toBe(201);
  const payload = await initiation.json() as { data: { id: string; provider: string } };
  expect(payload.data.provider).toBe('MOCK');
  const paymentId = payload.data.id;
  const settled = await page.evaluate(async (id) => {
    const csrf = document.cookie.split('; ').find((item) => item.startsWith('vybern_session_csrf='))?.split('=')[1];
    const response = await fetch(`http://127.0.0.1:3101/api/v1/payments/${id}/mock`, { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json', 'x-csrf-token': decodeURIComponent(csrf ?? '') }, body: JSON.stringify({ action: 'success' }) });
    return { status: response.status, body: await response.json() as { data: { status: string } } };
  }, paymentId);
  expect(settled).toMatchObject({ status: 200, body: { data: { status: 'SUCCEEDED' } } });
  await page.goto(`/en/payment-result?paymentId=${encodeURIComponent(paymentId)}`);
  await expect(page.getByRole('heading', { name: 'Payment confirmed' })).toBeVisible();
});
