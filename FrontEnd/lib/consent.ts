export const CONSENT_VERSION = '2026-11';
export type ConsentCategories = Readonly<{ necessary: true; functional: boolean; analytics: boolean; marketing: boolean }>;
export type ConsentRecord = Readonly<{ version: typeof CONSENT_VERSION; timestamp: string; categories: ConsentCategories }>;
export const rejectedOptionalConsent: ConsentCategories = { necessary: true, functional: false, analytics: false, marketing: false };
export const acceptedConsent: ConsentCategories = { necessary: true, functional: true, analytics: true, marketing: true };
export function createConsent(categories: Omit<ConsentCategories, 'necessary'>, timestamp = new Date().toISOString()): ConsentRecord { return { version: CONSENT_VERSION, timestamp, categories: { necessary: true, ...categories } }; }
export function parseConsent(value: string | null | undefined): ConsentRecord | null { if (!value) return null; try { const candidate = JSON.parse(value) as Partial<ConsentRecord>; const categories = candidate?.categories; if (candidate?.version !== CONSENT_VERSION || typeof candidate.timestamp !== 'string' || Number.isNaN(Date.parse(candidate.timestamp)) || !categories || categories.necessary !== true || typeof categories.functional !== 'boolean' || typeof categories.analytics !== 'boolean' || typeof categories.marketing !== 'boolean') return null; return candidate as ConsentRecord; } catch { return null; } }
export function initialPrompt(regionKnown: boolean, consent: ConsentRecord | null): 'welcome' | 'consent' | 'none' { return regionKnown ? (consent ? 'none' : 'consent') : 'welcome'; }
