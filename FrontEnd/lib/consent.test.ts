import { describe, expect, it } from 'vitest';
import { CONSENT_VERSION, acceptedConsent, createConsent, initialPrompt, parseConsent, rejectedOptionalConsent } from './consent';

describe('consent preferences', () => {
  it('requires welcome on a genuine first visit', () => expect(initialPrompt(false, null)).toBe('welcome'));
  it('sequences consent after a known region', () => expect(initialPrompt(true, null)).toBe('consent'));
  it('suppresses prompts with current persisted consent', () => expect(initialPrompt(true, createConsent(rejectedOptionalConsent, '2026-11-30T00:00:00.000Z'))).toBe('none'));
  it('persists Accept All categories', () => expect(createConsent(acceptedConsent).categories).toEqual(acceptedConsent));
  it('persists Reject Optional categories', () => expect(createConsent(rejectedOptionalConsent).categories).toEqual(rejectedOptionalConsent));
  it('persists custom preferences', () => expect(createConsent({ functional: true, analytics: false, marketing: true }).categories).toEqual({ necessary: true, functional: true, analytics: false, marketing: true }));
  it('shows consent again after withdrawal clears the stored record', () => expect(initialPrompt(true, null)).toBe('consent'));
  it('rejects invalid stored preferences', () => expect(parseConsent('{not-json')).toBeNull());
  it('rejects outdated consent versions', () => expect(parseConsent(JSON.stringify({ version: 'old', timestamp: '2026-11-30T00:00:00.000Z', categories: rejectedOptionalConsent }))).toBeNull());
  it('parses valid reopened or withdrawn consent', () => expect(parseConsent(JSON.stringify(createConsent(rejectedOptionalConsent, '2026-11-30T00:00:00.000Z')))?.version).toBe(CONSENT_VERSION));
});
