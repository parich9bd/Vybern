import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import Header from '@/components/layout/Header';
import { CollectionsExperience } from '@/components/collections/CollectionsExperience';

export async function generateMetadata({ params }: Readonly<{ params: Promise<{ locale: string }> }>): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'Collections' });
  return { title: t('metadata.title'), description: t('metadata.description'), alternates: { canonical: `/${locale}/collections`, languages: { en: '/en/collections', fa: '/fa/collections', de: '/de/collections' } } };
}

export default function CollectionsPage() { return <><Header /><CollectionsExperience /></>; }
