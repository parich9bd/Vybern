import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CmsContentPage } from '@/components/content/CmsContentPage';
import { getCmsSection } from '@/lib/storefront-cms-server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> { const { locale } = await params; const [cms, t] = await Promise.all([getCmsSection(locale, 'legal'), getTranslations({ locale, namespace: 'Footer' })]); return { title: cms?.seoTitle ?? t('legal'), description: cms?.seoDescription ?? t('statement'), alternates: { canonical: `/${locale}/legal`, languages: { en: '/en/legal', fa: '/fa/legal', de: '/de/legal' } } }; }
export default async function LegalPage({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const [cms, t] = await Promise.all([getCmsSection(locale, 'legal'), getTranslations({ locale, namespace: 'Footer' })]); return <CmsContentPage content={cms} fallbackBody={t('statement')} fallbackTitle={t('legal')} locale={locale} />; }
