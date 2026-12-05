import Image from 'next/image';
import type { Metadata } from 'next';
import { getLocale, getTranslations } from 'next-intl/server';
import { CareGuide } from '@/components/care/CareGuide';
import { getCmsSection } from '@/lib/storefront-cms-server';
import styles from './page.module.css';

export async function generateMetadata({ params }: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> { const { locale } = await params; const [cms, t] = await Promise.all([getCmsSection(locale, 'eyewear-care'), getTranslations({ locale, namespace: 'EyewearCare' })]); return { title: cms?.seoTitle ?? t('hero.title'), description: cms?.seoDescription ?? t('hero.body'), alternates: { canonical: `/${locale}/eyewear-care`, languages: { en: '/en/eyewear-care', fa: '/fa/eyewear-care', de: '/de/eyewear-care' } } }; }

export default async function CarePage() { const [t, locale] = await Promise.all([getTranslations('EyewearCare'), getLocale()]); const cms = await getCmsSection(locale, 'eyewear-care'); return <main className={styles.page}><section className={styles.hero}><Image alt={cms?.heading ?? t('hero.alt')} fill priority sizes="100vw" src={cms?.imageUrl ?? '/images/eyewear-care/care-editorial-v1.webp'} unoptimized={Boolean(cms?.imageUrl)}/><div className={styles.heroContent} dir={locale === 'fa' ? 'rtl' : 'ltr'}><p>{cms?.ctaLabel ?? t('hero.eyebrow')}</p><h1>{cms?.heading ?? t('hero.title')}</h1><span>{cms?.body ?? t('hero.body')}</span></div></section><CareGuide actionHref={cms?.ctaHref} actionLabel={cms?.ctaLabel} /></main>; }
