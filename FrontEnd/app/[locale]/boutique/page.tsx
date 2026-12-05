import Image from 'next/image';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { getCmsSection } from '@/lib/storefront-cms-server';
import styles from './page.module.css';

export async function generateMetadata({ params }: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await params;
  const [cms, t] = await Promise.all([getCmsSection(locale, 'boutique'), getTranslations({ locale, namespace: 'Boutique' })]);
  return { title: cms?.seoTitle ?? t('hero.title'), description: cms?.seoDescription ?? t('hero.body'), alternates: { canonical: `/${locale}/boutique`, languages: { en: '/en/boutique', fa: '/fa/boutique', de: '/de/boutique' } } };
}

export default async function BoutiquePage() {
  const [t, locale] = await Promise.all([getTranslations('Boutique'), getLocale()]);
  const cms = await getCmsSection(locale, 'boutique');
  const textDirection = locale === 'fa' ? 'rtl' : 'ltr';
  return <main className={styles.page} dir="ltr"><section className={styles.hero}><Image alt={cms?.heading ?? t('hero.alt')} fill priority sizes="100vw" src={cms?.imageUrl ?? '/images/boutique/boutique-editorial-v1.webp'} unoptimized={Boolean(cms?.imageUrl)}/><div className={styles.heroCopy} dir={textDirection}><p>{cms?.ctaLabel ?? t('hero.eyebrow')}</p><h1>{cms?.heading ?? t('hero.title')}</h1><span>{cms?.body ?? t('hero.body')}</span></div></section><section className={styles.intro} dir={textDirection}><p>{t('intro.eyebrow')}</p><h2>{t('intro.title')}</h2><span>{t('intro.body')}</span></section><section className={styles.consultation}><div className={styles.image}><Image alt={t('consultation.alt')} fill sizes="(max-width: 760px) 100vw, 50vw" src="/images/boutique/boutique-consultation-editorial-v1.webp"/></div><div className={styles.copy} dir={textDirection}><p>{t('consultation.eyebrow')}</p><h2>{t('consultation.title')}</h2><span>{t('consultation.body')}</span><dl><div><dt>{t('styling.title')}</dt><dd>{t('styling.body')}</dd></div><div><dt>{t('fitting.title')}</dt><dd>{t('fitting.body')}</dd></div><div><dt>{t('craft.title')}</dt><dd>{t('craft.body')}</dd></div></dl><Link href={cms?.ctaHref ?? '/collections'}>{cms?.ctaLabel ?? t('action')} <span aria-hidden="true">→</span></Link></div></section></main>;
}
