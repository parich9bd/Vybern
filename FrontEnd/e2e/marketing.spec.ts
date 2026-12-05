import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('visitor subscribes with recorded consent and an administrator saves a multilingual campaign draft', async ({ page }) => {
  const suffix = Date.now().toString(36);
  const email = `newsletter-${suffix}@example.test`;
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await page.evaluate(() => { document.cookie = `vybern_cookie_consent=${encodeURIComponent(JSON.stringify({ version: '2026-11', timestamp: new Date().toISOString(), categories: { necessary: true, functional: false, analytics: false, marketing: true } }))}; Path=/`; });
  await page.reload();
  await dismissRegionWelcome(page);
  await page.locator('#vybern-newsletter').fill(email);
  await page.getByRole('button', { name: /join the world/i }).click();
  await expect(page.getByText('You are subscribed.')).toBeVisible();
  await page.locator('#vybern-newsletter').fill(email);
  await page.getByRole('button', { name: /join the world/i }).click();
  await expect(page.getByText('You are already subscribed.')).toBeVisible();

  await signInWithDevelopmentOtp(page, '+989100000004');
  await page.goto('/en/admin/marketing');
  await expect(page.getByRole('heading', { name: 'Marketing & newsletter' })).toBeVisible();
  await page.getByLabel('Subject').nth(0).fill(`Campaign ${suffix}`);
  await page.getByLabel('Body').nth(0).fill('English campaign body.');
  await page.getByLabel('Subject').nth(1).fill(`کمپین ${suffix}`);
  await page.getByLabel('Body').nth(1).fill('متن کمپین فارسی.');
  await page.getByLabel('Subject').nth(2).fill(`Kampagne ${suffix}`);
  await page.getByLabel('Body').nth(2).fill('Deutscher Kampagnentext.');
  const created = page.waitForResponse((response) => response.url().endsWith('/admin/marketing/campaigns') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Save campaign' }).click();
  expect((await created).status()).toBe(201);
  await expect(page.getByText(`Campaign ${suffix}`)).toBeVisible();
});
