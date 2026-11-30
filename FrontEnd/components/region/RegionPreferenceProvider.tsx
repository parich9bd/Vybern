'use client';

import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { usePathname, useRouter } from '@/i18n/navigation';
import type { Locale } from '@/i18n/routing';
import { CloseIcon } from '@/components/layout/icons';
import styles from './RegionPreferenceProvider.module.css';

type RegionPreferenceContextValue = Readonly<{ openRegionPreferences: () => void }>;
const RegionPreferenceContext = createContext<RegionPreferenceContextValue | null>(null);

const languages: ReadonlyArray<{ value: Locale; label: string }> = [
  { value: 'en', label: 'English' },
  { value: 'fa', label: 'فارسی' },
  { value: 'de', label: 'Deutsch' },
];
const cookieMaxAge = 60 * 60 * 24 * 180;

function readCookie(name: string) {
  return document.cookie.split('; ').find((item) => item.startsWith(`${name}=`))?.slice(name.length + 1) ?? null;
}

function writeCookie(name: string, value: string) {
  document.cookie = `${name}=${encodeURIComponent(value)}; Path=/; Max-Age=${cookieMaxAge}; SameSite=Lax`;
}

export function useRegionPreferences() {
  const context = useContext(RegionPreferenceContext);
  if (!context) throw new Error('useRegionPreferences must be used within RegionPreferenceProvider.');
  return context;
}

export function RegionPreferenceProvider({ children }: Readonly<{ children: ReactNode }>) {
  const t = useTranslations('RegionPreference');
  const locale = useLocale() as Locale;
  const pathname = usePathname();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [showConsent, setShowConsent] = useState(false);
  const [selectedLocale, setSelectedLocale] = useState<Locale>(locale);
  const dialogRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();
  const isAdministrativeRoute = pathname.includes('/admin');

  const close = useCallback((rememberDismissal: boolean) => {
    if (rememberDismissal) writeCookie('vybern_region_prompt_dismissed', '1');
    setIsOpen(false);
    if (process.env.NODE_ENV === 'development' || !readCookie('vybern_cookie_consent')) setShowConsent(true);
    window.setTimeout(() => returnFocusRef.current?.focus(), 0);
  }, []);

  const openRegionPreferences = useCallback(() => {
    returnFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setSelectedLocale(locale);
    setIsOpen(true);
  }, [locale]);

  useEffect(() => {
    const isDevelopment = process.env.NODE_ENV === 'development';
    if (isDevelopment && new URLSearchParams(window.location.search).has('reset-preferences')) {
      document.cookie = 'vybern_region_preference=; Path=/; Max-Age=0'; document.cookie = 'vybern_region_prompt_dismissed=; Path=/; Max-Age=0'; document.cookie = 'vybern_cookie_consent=; Path=/; Max-Age=0';
      sessionStorage.removeItem('vybern_welcome_seen');
    }
    if (isAdministrativeRoute) return;
    if (isDevelopment) {
      const timer = window.setTimeout(openRegionPreferences, 300);
      return () => window.clearTimeout(timer);
    }
    if (readCookie('vybern_region_preference') || readCookie('vybern_region_prompt_dismissed')) return;
    const timer = window.setTimeout(openRegionPreferences, 300);
    return () => window.clearTimeout(timer);
  }, [isAdministrativeRoute, openRegionPreferences]);

  useEffect(() => {
    if (!isOpen) return;
    const dialog = dialogRef.current;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const timer = window.setTimeout(() => dialog?.querySelector<HTMLElement>('select')?.focus(), 0);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close(true);
        return;
      }
      if (event.key !== 'Tab' || !dialog) return;
      const focusable = Array.from(dialog.querySelectorAll<HTMLElement>('button:not([disabled]), select:not([disabled]), [href]')).filter((element) => !element.hasAttribute('hidden'));
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', onKeyDown); document.body.style.overflow = previousOverflow; };
  }, [close, isOpen]);

  const finishWelcome = (dismissed: boolean) => { if (dismissed) writeCookie('vybern_region_prompt_dismissed', '1'); setIsOpen(false); if (process.env.NODE_ENV === 'development' || !readCookie('vybern_cookie_consent')) setShowConsent(true); };
  const confirm = () => {
    writeCookie('vybern_region_preference', `global:${selectedLocale}`);
    finishWelcome(false);
    if (selectedLocale !== locale) router.replace(pathname, { locale: selectedLocale });
  };

  return <RegionPreferenceContext.Provider value={{ openRegionPreferences }}>
    {children}
    {isOpen && <div className={styles.backdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) close(true); }}>
      <section aria-describedby={descriptionId} aria-labelledby={titleId} aria-modal="true" className={styles.dialog} dir={selectedLocale === 'fa' ? 'rtl' : 'ltr'} ref={dialogRef} role="dialog">
        <button aria-label={t('close')} className={styles.close} onClick={() => finishWelcome(true)} type="button"><CloseIcon /></button>
        <div className={styles.brandMark} aria-hidden="true">V</div>
        <p className={styles.brand}>VYBERN EYEWEAR</p>
        <h2 id={titleId}>{t('title')}</h2>
        <p className={styles.description} id={descriptionId}>{t('description')}</p>
        <div className={styles.fields}>
          <label>{t('countryLabel')}<select aria-describedby="region-currency-note" defaultValue="global"><option value="global">{t('globalStorefront')}</option></select></label>
          <label>{t('languageLabel')}<select onChange={(event) => setSelectedLocale(event.target.value as Locale)} value={selectedLocale}>{languages.map((language) => <option key={language.value} value={language.value}>{language.label}</option>)}</select></label>
        </div>
        <p className={styles.currency} id="region-currency-note">{t('currencyNotice')}</p>
        <button className={styles.confirm} onClick={confirm} type="button">{t('continue')}</button>
        <button className={styles.dismiss} onClick={() => finishWelcome(true)} type="button">{t('dismiss')}</button>
      </section>
    </div>}
    {showConsent && !isOpen && <aside className={styles.consent} aria-label="Cookie consent"><strong>YOUR PRIVACY MATTERS</strong><p>We use essential cookies to keep VYBERN working smoothly. Optional categories are disabled by default.</p><div><button onClick={() => { writeCookie('vybern_cookie_consent', 'all'); setShowConsent(false); }} type="button">ACCEPT ALL</button><button onClick={() => { writeCookie('vybern_cookie_consent', 'necessary'); setShowConsent(false); }} type="button">REJECT OPTIONAL</button></div></aside>}
  </RegionPreferenceContext.Provider>;
}
