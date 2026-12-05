import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CmsContentPage } from '@/components/content/CmsContentPage';
import { getCmsSection } from '@/lib/storefront-cms-server';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> { const { locale } = await params; const [cms, t] = await Promise.all([getCmsSection(locale, 'faq'), getTranslations({ locale, namespace: 'Footer' })]); return { title: cms?.seoTitle ?? 'FAQ', description: cms?.seoDescription ?? t('statement'), alternates: { canonical: `/${locale}/faq`, languages: { en: '/en/faq', fa: '/fa/faq', de: '/de/faq' } } }; }
export default async function FaqPage({ params }: { params: Promise<{ locale: string }> }) { const { locale } = await params; const [cms, t] = await Promise.all([getCmsSection(locale, 'faq'), getTranslations({ locale, namespace: 'Footer' })]); return <CmsContentPage content={cms} fallbackBody={t('statement')} fallbackTitle="FAQ" locale={locale} />; }
