import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import { OurStory } from '@/components/story/OurStory';
import { getCmsSection } from '@/lib/storefront-cms-server';

export async function generateMetadata({ params }: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await params;
  const [t, cms] = await Promise.all([getTranslations({ locale, namespace: 'OurStory' }), getCmsSection(locale, 'our-story')]);
  return { title: cms?.seoTitle ?? t('metadata.title'), description: cms?.seoDescription ?? t('metadata.description'), alternates: { canonical: `/${locale}/our-story`, languages: { en: '/en/our-story', fa: '/fa/our-story', de: '/de/our-story' } } };
}

export default async function OurStoryPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  return <><Header /><OurStory locale={locale} /></>;
}
