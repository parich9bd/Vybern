import type { Metadata } from 'next';
import { FaqExperience } from '@/components/faq/FaqExperience';
import { faqCopy } from '@/components/faq/content';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> { const { locale } = await params; const copy = faqCopy(locale); return { title: copy.metadata.title, description: copy.metadata.description, alternates: { canonical: `/${locale}/faq`, languages: { en: '/en/faq', fa: '/fa/faq', de: '/de/faq' } } }; }
export default async function FaqPage() { return <FaqExperience />; }
