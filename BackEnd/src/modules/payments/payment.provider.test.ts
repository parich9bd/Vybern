import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZarinpalPaymentProvider } from './payment.provider.js';

const provider = new ZarinpalPaymentProvider('00000000-0000-0000-0000-000000000000', 'https://api.example/payments/zarinpal/callback');

describe('ZarinpalPaymentProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('creates a gateway redirect only from a successful authority response', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { code: 100, authority: 'A123456789012345' } }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await expect(provider.createPayment({ amountMinor: 125000, currency: 'IRR', expiresAt: new Date() })).resolves.toMatchObject({ provider: 'ZARINPAL', providerReference: 'A123456789012345', redirectUrl: 'https://www.zarinpal.com/pg/StartPay/A123456789012345' });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/payment/request.json'), expect.objectContaining({ method: 'POST' }));
  });

  it('accepts only Zarinpal verification codes 100 and 101', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ data: { code: 101, ref_id: 42 } }), { status: 200 })));
    await expect(provider.verifyPayment({ providerReference: 'A123456789012345', amountMinor: 125000, currency: 'IRR' })).resolves.toEqual({ succeeded: true, alreadyVerified: true, reference: '42' });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ errors: { code: -22 } }), { status: 200 })));
    await expect(provider.verifyPayment({ providerReference: 'A123456789012345', amountMinor: 125000, currency: 'IRR' })).resolves.toMatchObject({ succeeded: false });
  });

  it('rejects a non-IRR amount before a network request', async () => {
    await expect(provider.createPayment({ amountMinor: 1000, currency: 'EUR', expiresAt: new Date() })).rejects.toThrow('IRR');
  });
});
