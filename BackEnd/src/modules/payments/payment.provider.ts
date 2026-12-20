import { randomUUID } from 'node:crypto';
import type { PaymentProvider as PaymentProviderName } from '@prisma/client';

export type PaymentRequest = { amountMinor: number; currency: string; expiresAt: Date };
export type ProviderPaymentRequest = { provider: PaymentProviderName; providerReference: string; redirectUrl?: string };
export type PaymentVerificationRequest = { providerReference: string; amountMinor: number; currency: string };
export type ProviderPaymentVerification = { succeeded: boolean; alreadyVerified: boolean; reference?: string; failureCode?: string };

export interface PaymentProvider {
  createPayment(request: PaymentRequest): Promise<ProviderPaymentRequest>;
  verifyPayment(request: PaymentVerificationRequest): Promise<ProviderPaymentVerification>;
}

export class ZarinpalPaymentProvider implements PaymentProvider {
  constructor(private readonly merchantId: string, private readonly callbackUrl: string) {}
  async createPayment(request: PaymentRequest): Promise<ProviderPaymentRequest> {
    if (request.currency !== 'IRR' || !Number.isSafeInteger(request.amountMinor) || request.amountMinor < 1_000) throw new Error('Zarinpal requires an IRR amount of at least 1000');
    const response = await fetch('https://api.zarinpal.com/pg/v4/payment/request.json', { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' }, body: JSON.stringify({ merchant_id: this.merchantId, amount: request.amountMinor, currency: 'IRR', callback_url: this.callbackUrl, description: 'VYBERN Eyewear order' }) });
    const body = await response.json().catch(() => null) as { data?: { code?: number; authority?: string } } | null;
    const authority = body?.data?.authority;
    if (!response.ok || body?.data?.code !== 100 || !authority) throw new Error('Zarinpal payment request failed');
    return { provider: 'ZARINPAL', providerReference: authority, redirectUrl: `https://www.zarinpal.com/pg/StartPay/${encodeURIComponent(authority)}` };
  }

  async verifyPayment(request: PaymentVerificationRequest): Promise<ProviderPaymentVerification> {
    if (request.currency !== 'IRR' || !Number.isSafeInteger(request.amountMinor) || request.amountMinor < 1_000 || !request.providerReference) {
      throw new Error('Invalid Zarinpal verification request');
    }
    const response = await fetch('https://api.zarinpal.com/pg/v4/payment/verify.json', {
      method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ merchant_id: this.merchantId, amount: request.amountMinor, authority: request.providerReference }),
    });
    const body = await response.json().catch(() => null) as { data?: { code?: number; ref_id?: number } } | null;
    const code = body?.data?.code;
    if (!response.ok) throw new Error('Zarinpal verification unavailable');
    if (code === 100 || code === 101) return { succeeded: true, alreadyVerified: code === 101, reference: body?.data?.ref_id?.toString() };
    return { succeeded: false, alreadyVerified: false, failureCode: `ZARINPAL_${code ?? 'UNKNOWN'}` };
  }
}

export class MockPaymentProvider implements PaymentProvider {
  async createPayment(): Promise<ProviderPaymentRequest> {
    return { provider: 'MOCK', providerReference: `mock_${randomUUID()}` };
  }
  async verifyPayment(): Promise<ProviderPaymentVerification> { throw new Error('Mock payments are settled by the development-only endpoint'); }
}

export class UnconfiguredPaymentProvider implements PaymentProvider {
  async createPayment(): Promise<never> {
    throw new Error('Payment provider is not configured');
  }
  async verifyPayment(): Promise<ProviderPaymentVerification> { throw new Error('Payment provider is not configured'); }
}
