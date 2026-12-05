import { expect, test } from '@playwright/test';
import { dismissRegionWelcome, signInWithDevelopmentOtp } from './auth';

test('administrator can access the dedicated reviews moderation workspace', async ({ page }) => {
  await page.goto('/en');
  await dismissRegionWelcome(page);
  await signInWithDevelopmentOtp(page, '+989100000006');
  await page.goto('/en/admin/reviews');
  await expect(page.getByRole('heading', { name: 'Reviews' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Pending' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('columnheader', { name: 'Product' })).toBeVisible();
});
