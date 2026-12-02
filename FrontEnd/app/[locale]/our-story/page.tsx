import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import { OurStory } from '@/components/story/OurStory';

export async function generateMetadata({ params }: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'OurStory' });
  return { title: t('metadata.title'), description: t('metadata.description'), alternates: { canonical: `/${locale}/our-story`, languages: { en: '/en/our-story', fa: '/fa/our-story', de: '/de/our-story' } } };
}

export default async function OurStoryPage({ params }: Readonly<{ params: Promise<{ locale: string }> }>) {
  const { locale } = await params;
  return <><Header /><OurStory locale={locale} /></>;
}
