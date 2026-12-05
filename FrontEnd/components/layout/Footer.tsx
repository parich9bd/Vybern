import Image from 'next/image';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { CookieSettingsButton, RegionPreferenceButton } from '@/components/region/RegionPreferenceButton';
import { FooterNavigation } from './FooterNavigation';
import { getCmsSections } from '@/lib/storefront-cms-server';
import styles from './Footer.module.css';

const paymentBrands = ['visa', 'mastercard', 'american-express', 'paypal', 'apple-pay', 'google-pay', 'shop-pay', 'klarna'] as const;
const socialProfiles = [
  ['Instagram', 'instagram'], ['TikTok', 'tiktok'], ['WhatsApp', 'whatsapp'], ['Telegram', 'telegram'], ['Pinterest', 'pinterest'], ['YouTube', 'youtube'], ['Facebook', 'facebook'], ['X', 'x'],
] as const;

function SocialIcon({ name }: { name: typeof socialProfiles[number][1] }) {
  const paths = {
    instagram: <><rect height="15" rx="4" width="15" x="4.5" y="4.5" /><circle cx="12" cy="12" r="3.25" /><circle cx="17.2" cy="6.8" r=".7" fill="currentColor" stroke="none" /></>,
    tiktok: <><path d="M14.5 4v10.1a3.7 3.7 0 1 1-3-3.64" /><path d="M14.5 4c.45 2.25 1.78 3.58 4 4" /></>,
    whatsapp: <><path d="M20 11.6a8 8 0 0 1-11.82 7.05L4 20l1.37-4.02A8 8 0 1 1 20 11.6Z" /><path d="M9 8.4c.2-.46.42-.47.62-.48h.53c.16 0 .38.06.5.36l.7 1.65c.08.2.05.4-.08.57l-.36.48c-.12.15-.25.3-.1.58.15.28.65 1.08 1.4 1.75.96.86 1.76 1.13 2.03 1.26.28.13.45.1.61-.1l.78-.9c.16-.2.34-.15.57-.08l1.56.74c.26.12.44.2.5.33" /></>,
    telegram: <path d="m21 4-3.2 16-5.45-4.2-2.8 2.7.45-4.05L17.3 7.8 8.4 13.35l-3.65-1.2L21 4Z" />,
    pinterest: <><circle cx="12" cy="12" r="8" /><path d="M10.1 20c.55-1.56.85-2.6 1.18-3.88m.2-1.06c1.55.92 4.02.15 4.02-2.53 0-2.2-1.88-3.67-4.13-3.67-2.88 0-4.5 2.05-4.5 4.28 0 1.02.38 2.28 1.58 2.68" /></>,
    youtube: <><path d="M20.2 8.1a2.3 2.3 0 0 0-1.62-1.62C17.14 6.1 12 6.1 12 6.1s-5.14 0-6.58.38A2.3 2.3 0 0 0 3.8 8.1C3.42 9.54 3.42 12 3.42 12s0 2.46.38 3.9a2.3 2.3 0 0 0 1.62 1.62c1.44.38 6.58.38 6.58.38s5.14 0 6.58-.38a2.3 2.3 0 0 0 1.62-1.62c.38-1.44.38-3.9.38-3.9s0-2.46-.38-3.9Z" /><path d="m10.2 15.25 4.25-3.25-4.25-3.25v6.5Z" fill="currentColor" stroke="none" /></>,
    facebook: <><circle cx="12" cy="12" r="8" /><path d="M13.4 20v-6.2h2.15l.32-2.48H13.4V9.74c0-.72.2-1.21 1.23-1.21H16V6.32a18 18 0 0 0-1.99-.1c-1.97 0-3.32 1.2-3.32 3.4v1.7H8.46v2.48h2.23V20" /></>,
    x: <path d="M5 4.5 19 19.5M19 4.5 5 19.5M7.2 4.5 19 19.5M5 4.5l11.8 15" />,
  } as const;
  return <svg aria-hidden="true" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.55">{paths[name]}</svg>;
}

export default async function Footer() {
  const locale = await getLocale();
  const [t, cms] = await Promise.all([getTranslations('Footer'), getCmsSections(locale)]);
  const section = (key: string) => cms.find((item) => item.key === key);
  const footer = section('footer');
  const social = section('social-links');
  const contact = section('contact');
  const legal = section('legal');
  const groups = [
    { title: t('explore'), items: [[t('optical'), '/shop?category=optical'], [t('sunglasses'), '/shop?category=sunglasses'], [t('collections'), '/collections'], [t('accessories'), '/shop?category=accessories'], [t('virtualTryOn'), '/virtual-try-on']] },
    { title: t('services'), items: [[t('eyewearCare'), '/eyewear-care'], [t('boutique'), '/boutique'], [t('eyeExam'), '/services/eye-exam'], [t('lensUpgrade'), '/services/lens-upgrade'], [t('account'), '/account']] },
    { title: t('about'), items: [[t('story'), '/our-story'], [t('collections'), '/collections'], [t('boutique'), '/boutique']] },
  ] as const;
  const previewPayments = process.env.NODE_ENV === 'development';
  const configuredProfiles = Object.fromEntries(socialProfiles.map(([, name]) => [name, process.env[`NEXT_PUBLIC_SOCIAL_${name.toUpperCase()}`]?.trim()]));
  const textDirection = locale === 'fa' ? 'rtl' : 'ltr';
  const visibleProfiles = social?.ctaHref ? [['CMS', 'instagram'] as const] : socialProfiles.filter(([, name]) => previewPayments || configuredProfiles[name]);
  return <footer className={styles.footer} dir="ltr"><div className={styles.inner}><div className={styles.top}><section className={styles.brandColumn} dir={textDirection}><Link className={styles.brand} href="/">VYBERN <i>EYEWEAR</i></Link><p>{footer?.body ?? t('statement')}</p><RegionPreferenceButton>{footer?.heading ?? t('region')} · {locale.toUpperCase()}</RegionPreferenceButton></section><FooterNavigation direction={textDirection} groups={groups} /><section className={styles.privacy} dir={textDirection}><h2>{legal?.heading ?? t('legal')}</h2><Link href="/faq">{section('faq')?.heading ?? 'FAQ'}</Link><Link href="/legal">{legal?.ctaLabel ?? t('privacy')}</Link><CookieSettingsButton>{t('cookieSettings')}</CookieSettingsButton>{contact && <address><strong>{contact.heading}</strong><a href={contact.ctaHref ?? undefined}>{contact.ctaLabel ?? contact.body}</a></address>}</section></div>{previewPayments && <section aria-label={t('payments')} className={styles.paymentPreview}><div dir={textDirection}><h2>{t('payments')}</h2><p>{t('paymentPreview')}</p></div><div className={styles.payments}>{paymentBrands.map((name) => <span key={name} style={{ background: '#fff' }}><Image alt={name.replaceAll('-', ' ')} height={24} src={`/icons/payments/${name}.svg`} width={48} /></span>)}</div></section>}{visibleProfiles.length > 0 && <nav aria-label={social?.heading ?? 'Social media'} className={styles.socials}>{visibleProfiles.map(([, name]) => { const href = social?.ctaHref ?? configuredProfiles[name]; const label = social?.ctaLabel ?? name; return href ? <a aria-label={label} className={`${styles.social} ${styles[name]}`} href={href} key={name} rel="noreferrer" target="_blank"><SocialIcon name={name} /></a> : <span aria-label={`${label} preview`} className={`${styles.social} ${styles[name]}`} key={name}><SocialIcon name={name} /></span>; })}</nav>}<div className={styles.legal} dir={textDirection}><span>© {new Date().getFullYear()} VYBERN EYEWEAR. {footer?.ctaLabel ?? t('rights')}</span></div></div></footer>;
}
