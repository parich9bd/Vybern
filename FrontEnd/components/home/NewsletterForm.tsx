'use client';

import { useState } from 'react';
import { apiUrl } from '@/lib/auth-client';
import { CONSENT_VERSION, parseConsent } from '@/lib/consent';
import { useToast } from '@/components/toast/ToastProvider';

type Copy = Readonly<{ email: string; action: string; consent: string; success: string; duplicate: string; failure: string }>;

export function NewsletterForm({ copy }: Readonly<{ copy: Copy }>) {
  const toast = useToast();
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const encoded = document.cookie.split('; ').find((item) => item.startsWith('vybern_cookie_consent='))?.split('=').slice(1).join('=');
    const consent = parseConsent(encoded ? decodeURIComponent(encoded) : null);
    if (!consent?.categories.marketing) { setMessage(copy.consent); return; }
    setPending(true); setMessage(null);
    try {
      const email = String(new FormData(form).get('email') ?? '');
      const response = await fetch(apiUrl('/newsletter/subscriptions'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, locale: document.documentElement.lang, consent: true, consentVersion: consent.version || CONSENT_VERSION }) });
      const payload = await response.json() as { data?: { status?: string } };
      if (!response.ok) throw new Error('Subscription failed');
      const duplicate = payload.data?.status === 'ALREADY_SUBSCRIBED';
      (duplicate ? toast.info : toast.success)(duplicate ? copy.duplicate : copy.success);
      setSubmitted(true);
      form.reset();
    } catch { setMessage(copy.failure); }
    finally { setPending(false); }
  };
  return <form onSubmit={submit}><label className="sr-only" htmlFor="vybern-newsletter">{copy.email}</label><input disabled={submitted} id="vybern-newsletter" name="email" placeholder={copy.email} required type="email"/><button disabled={pending || submitted} type="submit">{copy.action} →</button>{message && <output aria-live="polite">{message}</output>}</form>;
}
