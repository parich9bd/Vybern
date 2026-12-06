import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

const shots = 'e2e-screenshots';

async function dismissCookieBanner(page: import('@playwright/test').Page) {
  const reject = page.getByRole('button', { name: /reject optional/i });
  if (await reject.isVisible().catch(() => false)) await reject.click();
}

test('captures desktop Header workflows', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Desktop visual capture');
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await dismissCookieBanner(page);
  const themeToggle = page.getByRole('button', { name: /switch to dark theme/i });
  await expect(themeToggle).toBeVisible();
  await page.screenshot({ path: `${shots}/desktop-light-header.png` });
  await themeToggle.click();
  await expect(page.getByRole('button', { name: /switch to light theme/i })).toBeVisible();
  await page.screenshot({ path: `${shots}/desktop-dark-header.png` });

  await page.getByRole('button', { name: /shopping bag/i }).click();
  await expect(page.getByRole('dialog', { name: /preview bag/i })).toBeVisible();
  await page.screenshot({ path: `${shots}/shopping-bag-drawer.png` });
  await page.getByRole('dialog', { name: /preview bag/i }).getByRole('button', { name: /close preview cart/i }).click();

  await page.getByRole('button', { name: /search products/i }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.screenshot({ path: `${shots}/search-dialog.png` });
  await page.keyboard.press('Escape');

  await page.goto('/en/wishlist');
  await page.screenshot({ path: `${shots}/wishlist.png` });

  await page.goto('/en');
  await dismissCookieBanner(page);
  await signInWithDevelopmentOtp(page, '+989100000021');
  await page.getByRole('button', { name: /account menu/i }).click();
  await expect(page.getByRole('menu')).toBeVisible();
  await page.screenshot({ path: `${shots}/authenticated-account-menu.png` });

  await page.goto('/fa');
  await page.screenshot({ path: `${shots}/persian-rtl-header.png` });
});

test('captures mobile navigation', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Mobile visual capture');
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await page.getByRole('button', { name: /open menu/i }).click();
  await expect(page.getByRole('navigation', { name: /main navigation/i }).last()).toBeVisible();
  await page.screenshot({ path: `${shots}/mobile-navigation.png` });
});
