import { expect, type Page } from '@playwright/test';

export async function dismissRegionWelcome(page: Page) {
  const dismiss = page.getByRole('button', { name: /continue without saving a preference|ohne gespeicherte präferenz fortfahren/i });
  if (await dismiss.waitFor({ state: 'visible', timeout: 3_000 }).then(() => true).catch(() => false)) {
    await dismiss.click();
  }
}

export async function signInWithDevelopmentOtp(page: Page, phone: string, accountButtonName = 'My account') {
  await dismissRegionWelcome(page);
  await page.getByRole('button', { name: accountButtonName, exact: true }).click({ noWaitAfter: true });
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.locator('#auth-phone').fill(phone);
  let response: Awaited<ReturnType<Page['waitForResponse']>> | undefined;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const otpRequest = page.waitForResponse((candidate) => candidate.url().endsWith('/auth/otp/request') && candidate.request().method() === 'POST');
    await dialog.locator('form button[type="submit"]').click();
    response = await otpRequest;
    if (response.status() !== 429 || attempt === 1) break;
    const retryAfterSeconds = Number(response.headers()['retry-after'] ?? 0);
    if (!Number.isFinite(retryAfterSeconds) || retryAfterSeconds < 1 || retryAfterSeconds > 30) break;
    await page.waitForTimeout(retryAfterSeconds * 1_000);
  }
  expect(response, `OTP request for ${phone} must not be rate-limited`).toBeDefined();
  expect(response!.status(), `OTP request for ${phone} failed`).toBe(202);
  const payload = await response!.json() as { data?: { developmentOtp?: string } };
  expect(payload.data?.developmentOtp).toMatch(/^\d{6}$/);
  await dialog.locator('input[autocomplete="one-time-code"]').fill(payload.data!.developmentOtp!);
  await dialog.locator('button[type="submit"]').click();
  await expect(dialog).toBeHidden();
}
