import { expect, type Page } from '@playwright/test';

export async function dismissRegionWelcome(page: Page) {
  const welcome = page.getByRole('dialog', { name: /where would you like to shop/i });
  if (await welcome.isVisible()) await welcome.getByRole('button', { name: /continue without saving a preference/i }).click();
}

export async function signInWithDevelopmentOtp(page: Page, phone: string) {
  await dismissRegionWelcome(page);
  await page.getByRole('button', { name: 'My account', exact: true }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#auth-phone').fill(phone);
  const otpRequest = page.waitForResponse((response) => response.url().endsWith('/auth/otp/request') && response.request().method() === 'POST');
  await dialog.getByRole('button', { name: /continue/i }).click();
  const response = await otpRequest;
  const payload = await response.json() as { data?: { developmentOtp?: string } };
  expect(payload.data?.developmentOtp).toMatch(/^\d{6}$/);
  await dialog.getByLabel(/digit 1/i).fill(payload.data!.developmentOtp!);
  await dialog.getByRole('button', { name: /verify/i }).click();
  await expect(dialog).toBeHidden();
}
