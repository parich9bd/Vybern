export interface SmsProvider {
  deliverOtp(phone: string, code: string): Promise<{ developmentCode?: string }>;
}

export class DevelopmentSmsProvider implements SmsProvider {
  async deliverOtp(_phone: string, code: string): Promise<{ developmentCode: string }> {
    // Deliberately returned only from development flows; never logged or used in production.
    return { developmentCode: code };
  }
}

/** Kavenegar VerifyLookup sends an approved, provider-hosted OTP template. */
export class KavenegarSmsProvider implements SmsProvider {
  constructor(private readonly apiKey: string, private readonly template: string) {}

  async deliverOtp(phone: string, code: string) {
    // Kavenegar's Lookup examples use the domestic Iranian receptor form.
    const receptor = phone.startsWith('+98') ? `0${phone.slice(3)}` : phone;
    const params = new URLSearchParams({ receptor, token: code, template: this.template, type: 'sms' });
    let response: Response;
    try {
      response = await fetch(`https://api.kavenegar.com/v1/${encodeURIComponent(this.apiKey)}/verify/lookup.json?${params}`, { signal: AbortSignal.timeout(10_000), headers: { accept: 'application/json' } });
    } catch {
      throw new Error('Kavenegar OTP delivery unavailable');
    }
    const body = await response.json().catch(() => null) as { return?: { status?: number } } | null;
    if (!response.ok || body?.return?.status !== 200) throw new Error('Kavenegar OTP delivery rejected');
    return {};
  }
}

export class UnconfiguredSmsProvider implements SmsProvider {
  async deliverOtp(): Promise<never> {
    throw new Error('SMS delivery is not configured');
  }
}
