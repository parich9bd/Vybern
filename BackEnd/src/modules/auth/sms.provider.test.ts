import { afterEach, describe, expect, it, vi } from 'vitest';
import { KavenegarSmsProvider } from './sms.provider.js';

describe('KavenegarSmsProvider', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('uses the approved lookup template and domestic receptor without returning the OTP', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(JSON.stringify({ return: { status: 200 }, entries: { status: 5 } }), { status: 200 }));
    vi.stubGlobal('fetch', fetch);
    await expect(new KavenegarSmsProvider('private-api-key-value', 'vybern-otp').deliverOtp('+989011220337', '123456')).resolves.toEqual({});
    const [url] = fetch.mock.calls[0] as [string];
    expect(url).toContain('/verify/lookup.json?');
    expect(url).toContain('receptor=09011220337');
    expect(url).toContain('template=vybern-otp');
    expect(url).toContain('token=123456');
  });

  it('rejects provider-level failures without leaking request details', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ return: { status: 400 } }), { status: 200 })));
    await expect(new KavenegarSmsProvider('private-api-key-value', 'vybern-otp').deliverOtp('+989011220337', '123456')).rejects.toThrow('Kavenegar OTP delivery rejected');
  });
});
